import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appendFile, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { TurnWatch, finishedTurn, sentPrompt } from '../turns'
import { WorkMoods } from '../work-mood'

const now = Date.parse('2026-12-24T10:00:00Z'), at = (seconds: number) => new Date(now + seconds * 1000).toISOString()
const claude = (id: string, reason: string | null, when = 0, extra: object = {}, content: object[] = [{ type: 'text', text: 'Done — xong rồi' }]) => JSON.stringify({ type: 'assistant', timestamp: at(when), message: { id, stop_reason: reason, content }, ...extra }) + '\n'
const codex = (type: string, turn: string, when = 0) => JSON.stringify({ type: 'event_msg', timestamp: at(when), payload: { type, turn_id: turn } }) + '\n'

test('only a turn that was completed counts', () => {
  const ends = (kind: 'claude' | 'codex', line: string) => !!finishedTurn(kind, JSON.parse(line))
  assert.ok(ends('claude', claude('a', 'end_turn')))
  assert.ok(!ends('claude', claude('a', null)), 'still writing')
  assert.ok(!ends('claude', claude('a', 'tool_use', 0, {}, [{ type: 'tool_use', id: 'x' }])))
  assert.ok(!ends('claude', claude('a', 'end_turn', 0, { isSidechain: true })), 'a subagent')
  assert.ok(!ends('claude', claude('a', 'end_turn', 0, { isApiErrorMessage: true })))
  assert.ok(ends('codex', codex('task_complete', '1')))
  assert.ok(!ends('codex', codex('turn_aborted', '1')))
  assert.ok(!ends('codex', codex('task_started', '1')))
})

test('every session is heard once, and nothing from before', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'turns-')), a = join(folder, 'a.jsonl'), b = join(folder, 'b.jsonl'), c = join(folder, 'c.jsonl')
  await writeFile(a, claude('old', 'end_turn')); await writeFile(b, codex('task_complete', 'old'))
  const list = [{ path: a, id: 'a', cwd: '/', modified: 2, kind: 'claude' as const }, { path: b, id: 'b', cwd: '/', modified: 1, kind: 'codex' as const }], watch = new TurnWatch()
  assert.equal((await watch.poll(list, now)).finished, 0)
  // Two rows of one answer, and half a line that is completed later.
  const line = claude('n1', 'end_turn', 1), half = claude('n2', 'end_turn', 2)
  await appendFile(a, claude('n1', 'end_turn', 1, {}, [{ type: 'thinking' }]) + line + half.slice(0, 40)); await appendFile(b, codex('task_complete', 't1', 1))
  assert.equal((await watch.poll(list, now)).finished, 2)
  assert.equal((await watch.poll(list, now)).finished, 0)
  await appendFile(a, half.slice(40))
  assert.equal((await watch.poll(list, now)).finished, 1)
  // A session that starts while Spark watches is new from its first line. An end from long ago is not news.
  await writeFile(c, claude('c1', 'end_turn', 3) + claude('c0', 'end_turn', -600))
  assert.equal((await watch.poll([...list, { path: c, id: 'c', cwd: '/', modified: 3, kind: 'claude' }, { path: join(folder, 'gone'), id: 'd', cwd: '/', modified: 0, kind: 'claude' }], now)).finished, 1)
})

const prompt = (id: string, content: unknown, when = 0, extra: object = {}) => JSON.stringify({ type: 'user', uuid: id, timestamp: at(when), message: { role: 'user', content }, ...extra }) + '\n'
test('only what a person sends is a prompt', () => {
  const asks = (kind: 'claude' | 'codex', line: string) => !!sentPrompt(kind, JSON.parse(line)), text = (t: string) => [{ type: 'text', text: t }]
  assert.ok(asks('claude', prompt('a', 'chào bạn'))); assert.ok(asks('claude', prompt('a', text('chào'), 0, { origin: { kind: 'human' } })))
  assert.ok(asks('claude', prompt('a', [{ type: 'image' }])), 'a picture alone')
  assert.ok(asks('claude', prompt('a', [...text('<ide_opened_file>x</ide_opened_file>'), ...text('sửa đi')])))
  assert.ok(!asks('claude', prompt('a', [{ type: 'tool_result', content: 'ok' }]))); assert.ok(!asks('claude', prompt('a', 'x', 0, { isMeta: true })))
  assert.ok(!asks('claude', prompt('a', 'x', 0, { isSidechain: true })), 'the task of a subagent'); assert.ok(!asks('claude', prompt('a', 'summary', 0, { isCompactSummary: true })))
  assert.ok(!asks('claude', prompt('a', '<task-notification>done</task-notification>'))); assert.ok(!asks('claude', prompt('a', 'x', 0, { origin: { kind: 'task-notification' } })))
  assert.ok(!asks('claude', prompt('a', text('[Request interrupted by user]'))))
  const queued = (mode: string, kind: string) => JSON.stringify({ type: 'attachment', uuid: 'q', timestamp: at(0), attachment: { type: 'queued_command', commandMode: mode, origin: { kind }, prompt: [] } })
  assert.ok(asks('claude', queued('prompt', 'human')), 'sent while Claude works'); assert.ok(!asks('claude', queued('task-notification', 'task-notification')))
  assert.ok(asks('codex', codex('task_started', '1'))); assert.ok(!asks('codex', codex('task_complete', '1')))
  assert.ok(!asks('codex', JSON.stringify({ type: 'event_msg', timestamp: at(0), payload: { type: 'task_started', turn_id: '2', root_turn_id: '1' } })))
})

test('a prompt and the end of its turn are counted apart', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'asks-')), a = join(folder, 'a.jsonl'); await writeFile(a, prompt('old', 'x'))
  const list = [{ path: a, id: 'a', cwd: '/', modified: 1, kind: 'claude' as const }], watch = new TurnWatch()
  assert.deepEqual(await watch.poll(list, now), { finished: 0, asked: 0 })
  await appendFile(a, prompt('p1', 'x', 1)); assert.deepEqual(await watch.poll(list, now), { finished: 0, asked: 1 })
  await appendFile(a, claude('n1', 'end_turn', 2)); assert.deepEqual(await watch.poll(list, now), { finished: 1, asked: 0 })
  await appendFile(a, prompt('p0', 'x', -600)); assert.deepEqual(await watch.poll(list, now), { finished: 0, asked: 0 })
})

test('the mood carries the count and forgets the news', () => {
  const moods = new WorkMoods()
  assert.deepEqual([moods.current(now).finished, moods.current(now).rung], [0, false])
  moods.finish(0, now); assert.equal(moods.current(now).rung, false)
  moods.finish(2, now); assert.deepEqual([moods.current(now).finished, moods.current(now).rung], [2, true])
  assert.equal(moods.current(now + 16_000).rung, false)
  moods.ask(0, now); assert.equal(moods.current(now).sent, false)
  moods.ask(1, now); assert.deepEqual([moods.current(now).asked, moods.current(now).sent, moods.current(now + 16_000).sent], [1, true, false])
})
