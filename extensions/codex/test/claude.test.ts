import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, appendFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ClaudeReducer, claudeContextWindow, contextTokens, describeAssistant, discoverClaudeSessions, encodeProjectPath, modelLabel } from '../claude'
import { SessionTail } from '../sessions'
import { arenaUsage } from '../arena-hud'

// Recent timestamps: rows older than ten minutes are stale by design.
const T0 = Math.floor(Date.now() / 1000) * 1000 - 60_000
const at = (seconds: number) => new Date(T0 + seconds * 1000).toISOString()
const base = (seconds: number) => ({ sessionId: 'abc12345-session', cwd: 'D:\\repo', entrypoint: 'claude-vscode', version: '2.1.339', isSidechain: false, timestamp: at(seconds) })
const prompt = (seconds: number, content: unknown = 'secret prompt text') => ({ ...base(seconds), type: 'user', promptId: 'turn-1', message: { role: 'user', content } })
const usage = { input_tokens: 2, cache_creation_input_tokens: 40_000, cache_read_input_tokens: 60_000, output_tokens: 500 }
const assistant = (seconds: number, content: unknown[], stop: string, id = 'msg_1', model = 'claude-sonnet-4-6') =>
  ({ ...base(seconds), type: 'assistant', message: { id, model, role: 'assistant', content, stop_reason: stop, usage } })
const toolUse = (id: string, name: string, input: Record<string, unknown>) => ({ type: 'tool_use', id, name, input })
const result = (seconds: number, id: string, isError = false) =>
  ({ ...base(seconds), type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error: isError, content: 'private output' }] } })

function replay(rows: unknown[], window = 0) {
  const reducer = new ClaudeReducer(window)
  for (const row of rows) reducer.apply(row)
  return reducer
}

test('project folders use Claude Code encoding', () => {
  assert.equal(encodeProjectPath('d:\\RnD\\Workspace\\Xiaozhi-KLH\\Blocky\\blockly'), 'd--RnD-Workspace-Xiaozhi-KLH-Blocky-blockly')
})

test('context counts fresh, cache-written and cache-read input tokens', () => {
  assert.equal(contextTokens(usage), 100_002)
  assert.equal(contextTokens({ input_tokens: -5, cache_read_input_tokens: 'x' }), 0)
})

test('context window: configured value, 1M hints, then 200k', () => {
  assert.equal(claudeContextWindow('claude-sonnet-4-6', 10, 500_000), 500_000)
  assert.equal(claudeContextWindow('claude-sonnet-4-6[1m]', 10), 1_000_000)
  assert.equal(claudeContextWindow('claude-opus-5-5', 10), 1_000_000)
  assert.equal(claudeContextWindow('claude-sonnet-4-6', 250_000), 1_000_000)
  assert.equal(claudeContextWindow('claude-haiku-4-5', 10), 200_000)
})

test('a turn with a tool: working, then the tool, then a cheer-ready idle', () => {
  const rows = [prompt(0), assistant(1, [{ type: 'thinking', thinking: 'private reasoning' }], 'tool_use'), assistant(2, [toolUse('toolu_1', 'Read', { file_path: 'src/app.ts' })], 'tool_use')]
  const reducer = replay(rows)
  let snapshot = reducer.current()
  assert.equal(snapshot.working, true)
  assert.equal(snapshot.tools, 1)
  assert.equal(snapshot.mode, 'read')
  assert.equal(snapshot.target, 'app.ts')
  assert.equal(snapshot.usage.hp, 50)

  reducer.apply(result(3, 'toolu_1'))
  reducer.apply(assistant(4, [{ type: 'text', text: 'private reply' }], 'end_turn', 'msg_2'))
  snapshot = reducer.current()
  assert.equal(snapshot.working, false)
  assert.equal(snapshot.tools, 0)
  assert.equal(snapshot.assistant?.turns, 1)
  assert.equal(snapshot.assistant?.toolCalls, 1)
  assert.equal(snapshot.assistant?.outputTokens, 1000)
})

test('one response split across rows counts its output tokens once', () => {
  const reducer = replay([prompt(0), assistant(1, [{ type: 'thinking' }], 'end_turn'), assistant(2, [{ type: 'text', text: 'x' }], 'end_turn')])
  assert.equal(reducer.current().assistant?.outputTokens, 500)
})

test('a failed tool result marks an error', () => {
  const reducer = replay([prompt(0), assistant(1, [toolUse('toolu_9', 'Bash', { command: 'npm test' })], 'tool_use'), result(2, 'toolu_9', true)])
  assert.equal(reducer.current().errorAt, T0 + 2000)
})

test('an Agent call becomes a subagent mini until its result', () => {
  const reducer = replay([prompt(0), assistant(1, [toolUse('toolu_a', 'Agent', { prompt: 'x' }), toolUse('toolu_b', 'Grep', { pattern: 'useState' })], 'tool_use')])
  let snapshot = reducer.current()
  assert.deepEqual(snapshot.agents, ['toolu_a'])
  assert.equal(snapshot.tools, 2)
  reducer.apply(result(2, 'toolu_a'))
  snapshot = reducer.current()
  assert.deepEqual(snapshot.agents, [])
  // Finished minis depart 1.5 s after their result; none is left running.
  assert.equal(snapshot.agentStates?.some(agent => !agent.doneAt), false)
})

test('interruption ends tools; slash commands and meta rows do not start turns', () => {
  const reducer = replay([
    prompt(0, '<command-name>/compact</command-name>'),
    { ...prompt(1, 'caveat'), isMeta: true },
  ])
  assert.equal(reducer.current().working, false)
  assert.equal(reducer.current().assistant?.turns, 0)
  reducer.apply(prompt(2))
  reducer.apply(assistant(3, [toolUse('toolu_1', 'Bash', { command: 'sleep 100' })], 'tool_use'))
  reducer.apply(prompt(4, [{ type: 'text', text: '[Request interrupted by user for tool use]' }]))
  const snapshot = reducer.current()
  assert.equal(snapshot.working, false)
  assert.equal(snapshot.tools, 0)
})

test('sidechain rows, synthetic messages and API errors', () => {
  const reducer = replay([
    prompt(0),
    { ...assistant(1, [toolUse('toolu_s', 'Read', { file_path: 'x' })], 'tool_use'), isSidechain: true },
    { ...assistant(2, [{ type: 'text', text: 'API Error' }], 'stop_sequence', 'msg_e', '<synthetic>'), isApiErrorMessage: true },
  ])
  const snapshot = reducer.current()
  assert.equal(snapshot.tools, 0)
  assert.equal(snapshot.working, false)
  assert.equal(snapshot.errorAt, T0 + 2000)
  assert.equal(snapshot.assistant?.model, undefined)
})

test('the snapshot never retains prompts, replies, reasoning or tool output', () => {
  const reducer = replay([
    { type: 'ai-title', sessionId: 'abc', aiTitle: 'Fix login' },
    prompt(0), assistant(1, [{ type: 'thinking', thinking: 'private reasoning' }, toolUse('toolu_1', 'Bash', { command: 'echo hi' })], 'tool_use'), result(2, 'toolu_1'),
    assistant(3, [{ type: 'text', text: 'private reply' }], 'end_turn', 'msg_2'),
  ])
  const raw = JSON.stringify(reducer.current())
  assert.equal(/secret|private/.test(raw), false)
  assert.equal(reducer.current().assistant?.title, 'Fix login')
})

test('labels name the model, context and activity', () => {
  assert.equal(modelLabel('claude-opus-5-5'), 'Opus 5.5')
  assert.equal(modelLabel('claude-sonnet-4-6[1m]'), 'Sonnet 4.6 1M')
  assert.equal(modelLabel('claude-haiku-4-5-20251001'), 'Haiku 4.5')
  assert.equal(modelLabel('gpt-5'), 'gpt-5')
  assert.equal(describeAssistant({ name: 'Claude Code', model: 'claude-opus-5-5', contextTokens: 245_000, contextWindow: 1_000_000, outputTokens: 12_400, turns: 3, toolCalls: 1 }),
    'Claude Code · Opus 5.5 · ctx 245k/1M · out 12k · 3 turns · 1 tool')
  assert.equal(describeAssistant(undefined), '')
})

test('the Arena receives a sanitized label alongside numeric usage', () => {
  assert.deepEqual(arenaUsage({ hp: 40, label: 'Claude Code\u0007 · Opus 5.5', turns: 3 }), { hp: 40, label: 'Claude Code  · Opus 5.5' })
})

test('discovery keeps this workspace, IDE sessions unless CLI is requested, newest first', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-claude-'))
  try {
    const row = (id: string, cwd: string, entrypoint: string) => JSON.stringify({ type: 'queue-operation', sessionId: id }) + '\n' + JSON.stringify({ ...base(0), sessionId: id, cwd, entrypoint, type: 'attachment' }) + '\n'
    const repo = join(home, 'projects', encodeProjectPath('D:\\repo'))
    const sub = join(home, 'projects', encodeProjectPath('D:\\repo\\packages\\web'))
    const sibling = join(home, 'projects', encodeProjectPath('D:\\repo-other'))
    for (const dir of [repo, sub, sibling]) await mkdir(dir, { recursive: true })
    await writeFile(join(repo, 'ide.jsonl'), row('ide', 'D:\\repo', 'claude-vscode'))
    await new Promise(resolve => setTimeout(resolve, 20))
    await writeFile(join(sub, 'nested.jsonl'), row('nested', 'D:\\repo\\packages\\web', 'claude-vscode'))
    await writeFile(join(repo, 'cli.jsonl'), row('cli', 'D:\\repo', 'cli'))
    await writeFile(join(sibling, 'other.jsonl'), row('other', 'D:\\repo-other', 'claude-vscode'))
    assert.deepEqual((await discoverClaudeSessions(home, ['d:/repo'])).map(s => s.id).sort(), ['ide', 'nested'])
    assert.deepEqual((await discoverClaudeSessions(home, ['D:/repo'], true)).map(s => s.id).sort(), ['cli', 'ide', 'nested'])
    assert.ok((await discoverClaudeSessions(home, ['D:/repo'])).every(s => s.kind === 'claude'))
    assert.deepEqual(await discoverClaudeSessions(join(home, 'missing'), ['D:/repo']), [])
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('SessionTail follows a growing Claude transcript incrementally', async () => {
  const home = await mkdtemp(join(tmpdir(), 'pixel-pet-claude-tail-'))
  try {
    const path = join(home, 's.jsonl')
    await writeFile(path, JSON.stringify(prompt(0)) + '\n')
    const tail = new SessionTail(path, () => new ClaudeReducer())
    assert.equal((await tail.poll()).working, true)
    await appendFile(path, JSON.stringify(assistant(1, [toolUse('toolu_1', 'WebFetch', { url: 'https://docs.anthropic.com/x' })], 'tool_use')) + '\n')
    const snapshot = await tail.poll()
    assert.equal(snapshot.mode, 'web')
    assert.equal(snapshot.target, 'docs.anthropic.com')
    assert.equal(snapshot.assistant?.name, 'Claude Code')
  } finally { await rm(home, { recursive: true, force: true }) }
})
