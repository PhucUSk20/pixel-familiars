import { test, mock } from 'node:test'
import fs from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, appendFile, rm, utimes } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { discoveryFields, Heads, TailShelf, matchesWorkspace, discoverSessions, SessionTail, CodexQuotaTail, CodexQuotaReader } from '../sessions'
const record = (type: string, payload: Record<string, unknown>) => JSON.stringify({ type, timestamp: new Date().toISOString(), payload }) + '\n'

test('workspace boundaries distinguish siblings and Windows case; Unix remains case sensitive', () => {
  assert.equal(matchesWorkspace('D:\\RND\\repo\\src', ['d:/rnd/repo']), true)
  assert.equal(matchesWorkspace('D:/rnd/repo-other', ['D:/rnd/repo']), false)
  assert.equal(matchesWorkspace('/Repo', ['/repo']), false)
})

test('discovery excludes other workspaces and CLI unless requested', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-discovery-'))
  try {
    const directory = join(home, 'sessions', '2026', '10', '03')
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'vscode.jsonl'), record('session_meta', { id: 'ide', cwd: 'D:/repo', source: 'vscode' }))
    await writeFile(join(directory, 'cli.jsonl'), record('session_meta', { id: 'cli', cwd: 'D:/repo', source: 'cli' }))
    await writeFile(join(directory, 'other.jsonl'), record('session_meta', { id: 'other', cwd: 'D:/repo2', source: 'vscode' }))
    assert.deepEqual((await discoverSessions(home, ['D:/repo'])).map(s => s.id), ['ide'])
    assert.equal((await discoverSessions(home, ['D:/repo'], true)).length, 2)
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('a session removed between directory listing and stat does not prevent other sessions from being discovered', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-rotation-'))
  const originalStat = fs.stat
  try {
    const directory = join(home, 'sessions', '2026', '10', '04')
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'removed.jsonl'), record('session_meta', { id: 'removed', cwd: 'D:/repo', source: 'vscode' }))
    await writeFile(join(directory, 'valid.jsonl'), record('session_meta', { id: 'valid', cwd: 'D:/repo', source: 'vscode' }))
    mock.method(fs, 'stat', async (path: string) => {
      if (path.endsWith('removed.jsonl')) throw Object.assign(new Error('session removed'), { code: 'ENOENT' })
      return originalStat(path)
    })
    syncBuiltinESMExports()
    assert.deepEqual((await discoverSessions(home, ['D:/repo'])).map(session => session.id), ['valid'])
  } finally { mock.restoreAll(); syncBuiltinESMExports(); await rm(home, { recursive: true, force: true }) }
})

test('tail handles split UTF-8, partial writes, corrupt lines, truncation and output deduplication', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pixel-pet-tail-'))
  const path = join(directory, 'session.jsonl')
  try {
    await writeFile(path, record('session_meta', { id: 'test' }))
    const tail = new SessionTail(path)
    assert.equal((await tail.poll()).sessionId, 'test')
    const data = Buffer.from(record('response_item', { type: 'function_call', name: 'read_file', call_id: 'one', arguments: JSON.stringify({ path: 'mèo.ts' }) }))
    const cut = data.indexOf(Buffer.from('è')) + 1
    await appendFile(path, data.subarray(0, cut)); assert.equal((await tail.poll()).tools, 0)
    await appendFile(path, data.subarray(cut)); assert.equal((await tail.poll()).target, 'mèo.ts')
    assert.equal((await tail.poll()).tools, 1)
    await appendFile(path, 'bad json\n' + record('response_item', { type: 'function_call_output', call_id: 'one' }))
    assert.equal((await tail.poll()).tools, 0); assert.equal(tail.malformed, 1)
    await writeFile(path, record('session_meta', { id: 'replacement' }))
    assert.equal((await tail.poll()).sessionId, 'replacement')
    assert.equal((await tail.poll()).working, false)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('oversized unfinished records are skipped without corrupting following events', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pixel-pet-large-'))
  const path = join(directory, 'session.jsonl')
  try {
    await writeFile(path, 'x'.repeat(3 * 1024 * 1024))
    const tail = new SessionTail(path)
    await tail.poll()
    await appendFile(path, '\n' + record('session_meta', { id: 'after-large' }))
    assert.equal((await tail.poll()).sessionId, 'after-large')
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('a record of many pieces is read whole, and one above the limit is left out', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pixel-pet-pieces-'))
  const path = join(directory, 'session.jsonl')
  try {
    const call = (id: string, size: number) => record('response_item', { type: 'function_call', name: 'read_file', call_id: id, arguments: JSON.stringify({ path: id + '.ts', more: 'x'.repeat(size) }) })
    await writeFile(path, record('session_meta', { id: 'test' }) + call('large', 1_800_000) + call('huge', 2_400_000))
    const tail = new SessionTail(path)
    for (let i = 0; i < 9 && !tail.caughtUp; i++) await tail.poll()
    const now = await tail.poll()
    assert.equal(now.target, 'large.ts'); assert.equal(now.tools, 1); assert.equal(tail.malformed, 1)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('sessions that write in turn keep their readers, and the oldest makes room', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pixel-pet-shelf-'))
  const path = (name: string) => join(directory, name)
  try {
    await writeFile(path('a'), record('session_meta', { id: 'a' })); await writeFile(path('b'), record('session_meta', { id: 'b' }))
    const shelf = new TailShelf(2), a = shelf.open(path('a')), b = shelf.open(path('b'))
    assert.equal((await a.poll()).sessionId, 'a'); assert.equal((await b.poll()).sessionId, 'b')
    assert.equal(shelf.open(path('a')), a, 'nothing is read again')
    shelf.open(path('c'))
    assert.equal(shelf.open(path('a')), a); assert.notEqual(shelf.open(path('b')), b, 'b was used longest ago')
    shelf.clear(); assert.notEqual(shelf.open(path('a')), a)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test('discovery caches only routing fields, including for another workspace and nested subagents', () => {
  const meta = {
    session_id: 'child', cwd: '/elsewhere', base_instructions: { text: 'private' },
    source: { subagent: { thread_spawn: { parent_thread_id: 'root', instructions: 'private' } } },
  }
  assert.deepEqual(discoveryFields(meta), { id: 'child', cwd: '/elsewhere', parent: 'root', vscode: false, cli: false })
  assert.equal(discoveryFields({ ...meta, id: { text: 'private' } })?.id, '')
})

test('a cached reader starts fresh after a larger log replaces a partly written one at the same path', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-replace-'))
  try {
    const directory = join(home, 'sessions', '2026', '12', '27')
    await mkdir(directory, { recursive: true })
    const path = join(directory, 'session.jsonl'), shelf = new TailShelf()
    const header = (id: string) => record('session_meta', { id, cwd: '/demo', source: 'vscode' })
    await writeFile(path, header('old') + 'bad\n{"partial":')
    const currentId = async () => (await discoverSessions(home, ['/demo']))[0].id
    assert.equal(await currentId(), 'old')
    const tail = shelf.open(path)
    assert.equal((await tail.poll()).sessionId, 'old')
    assert.equal(tail.caughtUp, false)
    shelf.open('other')
    await writeFile(path + '.next', header('replacement-with-a-longer-id'))
    await fs.rename(path + '.next', path)
    assert.equal(await currentId(), 'replacement-with-a-longer-id')
    assert.equal((await shelf.open(path).poll()).sessionId, await currentId())
    assert.equal(tail.malformed, 0)
    assert.equal(tail.caughtUp, true)
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('the head of a log is read once, unless the file is another one or was not ready', async () => {
  let reads = 0, ready: string | undefined
  const heads = new Heads(async () => { reads++; return ready })
  assert.equal(await heads.of('log', { inode: 1, size: 0 }), undefined)
  ready = 'one'
  assert.equal(await heads.of('log', { inode: 1, size: 9 }), 'one'); assert.equal(await heads.of('log', { inode: 1, size: 50 }), 'one'); assert.equal(reads, 2)
  ready = 'two'
  assert.equal(await heads.of('log', { inode: 1, size: 20 }), 'two', 'it was cut'); assert.equal(await heads.of('log', { inode: 2, size: 90 }), 'two'); assert.equal(reads, 4)
})

test('Codex quota reads the newest complete usage record without replaying a large transcript', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-quota-'))
  const path = join(home, 'session.jsonl')
  const quota = (percent: number) => record('event_msg', {
    type: 'token_count',
    rate_limits: { primary: { window_minutes: 300, used_percent: percent }, secondary: { window_minutes: 10080, used_percent: 5 } },
  })
  try {
    await writeFile(path, quota(99) + record('response_item', { content: 'x'.repeat(3 * 1024 * 1024) }) + quota(17))
    await appendFile(path, quota(24).slice(0, -1))
    const reader = new CodexQuotaTail(path)
    assert.deepEqual(await reader.poll(0), { hp: undefined, mp: 83, st: 95, mpReset: undefined, stReset: undefined })
    await appendFile(path, '\n')
    assert.equal((await reader.poll(1000)).mp, 76)
    await writeFile(path, record('session_meta', { id: 'replacement' }))
    assert.deepEqual(await reader.poll(2000), {})
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('Codex quota comes from the latest report even when an empty chat has a newer file time', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-quota-sessions-'))
  const directory = join(home, 'sessions', '2026', '12', '14')
  const quota = (timestamp: string, used: number) => JSON.stringify({ type: 'event_msg', timestamp, payload: {
    type: 'token_count',
    info: { model_context_window: 100, last_token_usage: { total_tokens: used } },
    rate_limits: { primary: { window_minutes: 300, used_percent: used }, secondary: { window_minutes: 10080, used_percent: used } },
  } }) + '\n'
  const add = async (id: string, modified: string, rows = '') => {
    const path = join(directory, `${id}.jsonl`)
    await writeFile(path, record('session_meta', { id, cwd: 'D:/repo', source: 'vscode' }) + rows)
    await utimes(path, new Date(modified), new Date(modified))
    return path
  }
  try {
    await mkdir(directory, { recursive: true })
    await add('empty', '2026-12-14T02:46:55Z')
    await add('older', '2026-12-14T02:46:00Z', quota('2026-12-14T02:40:00Z', 50))
    const active = await add('active', '2026-12-14T02:45:56Z', quota('2026-12-14T02:56:03Z', 9))
    const sessions = await discoverSessions(home, ['D:/repo'])
    assert.deepEqual(sessions.map(session => session.id), ['empty', 'older', 'active'])

    const reader = new CodexQuotaReader()
    const { hp, mp, st } = await reader.poll(sessions, 0)
    assert.deepEqual({ hp, mp, st }, { hp: 91, mp: 91, st: 91 })

    await rm(active)
    assert.equal((await reader.poll(sessions, 2000)).mp, 50)
    assert.deepEqual(await new CodexQuotaReader().poll(sessions.slice(0, 1)), {})
  } finally { await rm(home, { recursive: true, force: true }) }
})
