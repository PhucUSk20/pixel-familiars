import {test} from 'node:test'
import assert from 'node:assert/strict'
import {arenaUsage,arenaReset,arenaHudState,arenaUsageRows} from '../arena-hud'

test('Arena retains only bounded numeric usage and reset timestamps',()=>{
 assert.deepEqual(arenaUsage({hp:180,mp:-5,st:NaN,mpReset:7200,stReset:Infinity,prompt:'private',tools:3}),{hp:100,mpReset:7200})
 assert.deepEqual(arenaUsage(null),{})
})
test('Arena separates provider limits and expires each window without changing active context', () => {
 const state = arenaHudState({ active: { hp: 75, label: 'Claude Code', mp: 1 }, codex: { hp: 41, mp: 80, st: 63, mpReset: 10800 }, claude: { mp: 19, st: 93, stReset: 1200, label: 'private' }, claudeEnabled: true })
 const rows = arenaUsageRows(state, 3_600_000)
 assert.deepEqual(rows.map(r=>r.provider), ['codex','codex','claude','claude','codex','claude'])
 assert.deepEqual(rows.map(r=>r.value), [80,63,19,undefined,41,undefined])
 assert.equal(rows[0].reset, 'reset 2h 0m')
 assert.deepEqual(state.active, { hp: 75, label: 'Claude Code' })
 assert.equal(Object.hasOwn(state.claude, 'label'),false)
 assert.ok(arenaUsageRows(arenaHudState(null),0).every(r=>r.value===undefined))
})
test('Arena reset countdown advances independently of pet animation and never goes negative',()=>{
 assert.equal(arenaReset(7200,3600000),'reset 1h 0m');assert.equal(arenaReset(7200,7140000),'reset 1m');assert.equal(arenaReset(7200,7300000),'reset 0m');assert.equal(arenaReset(undefined,0),'reset —')
})
