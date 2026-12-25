import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FRESH_MS, GRUDGE_MS, WorkMoods, onlyBell } from '../work-mood'
import { ProjectResults } from '../project-state'
import { ClaudeReducer } from '../claude'

test('checks become moments, and nothing but plain facts leaves the host', () => {
  const results = new ProjectResults(), moods = new WorkMoods(); results.configure(['build', 'test'])
  const share = (at: number) => { moods.project(results.state(), at); return moods.current(at) }
  assert.deepEqual(share(1000), { busy: false, running: false, failing: false, passed: 0, fresh: false, finished: 0, rung: false, asked: 0, sent: false })
  results.start('a', 'build'); results.start('b', 'test')
  assert.equal(share(2000).running, true)
  results.finish('a', 0)
  assert.equal(share(3000).passed, 0, 'waits for the other check')
  results.finish('b', 0)
  assert.deepEqual(share(4000), { busy: false, running: false, failing: false, passed: 1, fresh: true, finished: 0, rung: false, asked: 0, sent: false })
  assert.equal(moods.current(4000 + FRESH_MS).fresh, false)
  // An edit makes the results old, which is no event.
  results.edit(); assert.equal(share(5000).passed, 1)
  results.start('c', 'test'); share(6000); results.finish('c', 1)
  assert.equal(share(7000).failing, true)
  // The clouds stay while the mistake is being fixed, but not for ever.
  results.edit(); assert.equal(share(8000).failing, true)
  assert.equal(moods.current(7000 + GRUDGE_MS).failing, false)
  results.start('d', 'test'); assert.equal(share(9000).failing, true); results.finish('d', 0)
  const mood = share(10_000); assert.equal(mood.failing, false); assert.equal(mood.passed, 2)
  // A stopped check says nothing.
  results.start('e', 'test'); share(11_000); results.finish('e'); assert.equal(share(12_000).passed, 2)
  moods.assistant(true); assert.equal(moods.current().busy, true)
  // The bell rings even for a viewer who wants no other reactions.
  const plain = new WorkMoods(); plain.assistant(true); plain.finish(1, 1000); plain.ask(2, 1000)
  assert.deepEqual(onlyBell(plain.current(1500)), { busy: false, running: false, failing: false, passed: 0, fresh: false, finished: 1, rung: true, asked: 2, sent: true })
  moods.clear(); assert.deepEqual({ ...moods.current(), passed: 0 }, { busy: false, running: false, failing: false, passed: 0, fresh: false, finished: 0, rung: false, asked: 0, sent: false })
})

test('checks run by Claude are recognised without keeping the command', () => {
  const run = (command: string, result: Record<string, unknown>, input = {}, extra = {}) => {
    const reducer = new ClaudeReducer(), row = { sessionId: 's', cwd: '/work', timestamp: '2026-12-24T01:00:00.000Z' }
    reducer.apply({ ...row, type: 'assistant', message: { id: 'm', content: [{ type: 'tool_use', id: 't', name: 'Bash', input: { command, ...input } }] } })
    reducer.apply({ ...row, ...extra, timestamp: '2026-12-24T01:00:09.000Z', type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't', ...result }] } })
    return reducer.current().checkStates?.[0]
  }
  const passed = run('cd app && npm test', { content: 'secret output' })!
  assert.equal(passed.name, 'test'); assert.equal(passed.cwd.replace(/^[A-Z]:/, '').replace(/\\/g, '/'), '/work/app'); assert.equal(passed.exitCode, 0); assert.equal(passed.failed, false)
  assert.doesNotMatch(JSON.stringify(passed), /secret|npm/)
  assert.equal(run('npm run build', { is_error: true, content: 'Exit code 2\nsecret' })!.failed, true)
  assert.equal(run('npm run build', { is_error: true, content: [{ type: 'text', text: 'Exit code 1' }] })!.exitCode, 1)
  assert.equal(run('npm test', { is_error: true, content: "The user doesn't want to proceed" })!.cancelled, true, 'a refused command did not fail')
  assert.equal(run('npm test', { content: '' }, {}, { toolUseResult: { interrupted: true } })!.cancelled, true)
  assert.equal(run('npm test | tail -5', { content: '' }), undefined, 'a pipe hides the result')
  assert.equal(run('npm test', { content: '' }, { run_in_background: true }), undefined)
  assert.equal(run('ls', { content: '' }), undefined)
})
