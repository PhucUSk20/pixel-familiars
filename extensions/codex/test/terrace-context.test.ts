import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {CodexQuotaTail} from '../sessions'
import {ClaudeReducer} from '../claude'
import {arenaHudState,arenaUsageRows} from '../arena-hud'

test('latest Codex context and older quota reports stay separate from Claude',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'arena-context-'))
  const path=join(dir,'sample.jsonl')
  try{
    const events=[
      {rate_limits:{primary:{window_minutes:300,used_percent:29,resets_at:7200},secondary:{window_minutes:10080,used_percent:8,resets_at:150000}}},
      {info:{model_context_window:10000,last_token_usage:{total_tokens:4500}}}
    ]
    await writeFile(path,events.map(data=>JSON.stringify({type:'event_msg',payload:{type:'token_count',...data}})+'\n').join(''))
    const codex=await new CodexQuotaTail(path).poll()
    const claude=new ClaudeReducer(10000)
    claude.apply({type:'assistant',timestamp:new Date().toISOString(),message:{id:'m',model:'claude-test',content:[],usage:{input_tokens:1100,cache_read_input_tokens:900}}})
    const rows=arenaUsageRows(arenaHudState({codex,claude:claude.current().usage}),0)
    assert.deepEqual(rows.map(r=>r.value),[71,92,undefined,undefined,55,80])
    assert.equal(rows[0].reset,'reset 2h 0m')
    assert.equal(rows[1].reset,'reset 1d 17h')
  }finally{await unlink(path);await rmdir(dir)}
})
test('unknown context is never inherited from another assistant',()=>{
  const usage=arenaHudState({active:{hp:16},codex:{hp:0},claude:{mp:90}})
  const rows=arenaUsageRows(usage,0)
  assert.deepEqual(rows.filter(r=>r.key==='hp').map(r=>r.value),[0,undefined])
})
