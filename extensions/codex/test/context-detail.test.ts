import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ContextMeter,codexContext,contextDetail,weigh} from '../context-detail'
import {ClaudeReducer} from '../claude'
import {arenaHudState} from '../arena-hud'
const sum=(d:{parts:[string,number][]})=>d.parts.reduce((n,p)=>n+p[1],0)

test('the parts of a Claude context add up to the reported total, and start again after it was compacted',()=>{
  const m=new ContextMeter(),word='x'.repeat(3600)
  m.prompt(word)
  const first=m.message('a',[{type:'tool_use',id:'1',name:'Bash',input:{command:word}}],21000,2e5,1500)!
  assert.deepEqual(Object.fromEntries(first.parts),{system:20000,prompts:1000})
  // The other rows of the same reply are not another request.
  assert.equal(m.message('a',[{type:'tool_use',id:'2',name:'Read',input:{}}],21000,2e5,1500),undefined)
  m.result('1',word.repeat(4));m.result('2',[{type:'text',text:word.repeat(2)},{type:'image',source:{data:word.repeat(99)}}])
  const second=m.message('b',[],31000,2e5,10)!,parts=Object.fromEntries(second.parts)
  assert.ok(Math.abs(sum(second)-31000)<5);assert.equal(parts.system,20000)
  assert.ok(parts.shell>parts.files&&parts.files>parts.images&&parts.images>parts.replies,JSON.stringify(parts))
  m.compact(31000);m.summary(word.repeat(3))
  const third=m.message('c',[],24000,2e5,5)!
  assert.deepEqual(Object.fromEntries(third.parts),{system:21000,summary:3000});assert.equal(third.packed,1);assert.equal(third.packedAt,31000)
})
test('the Claude reader passes figures on, and never text',()=>{
  const r=new ClaudeReducer(),at={timestamp:'2026-01-01T00:00:00Z',sessionId:'s'}
  r.apply({...at,type:'user',message:{role:'user',content:'my secret question'}})
  r.apply({...at,type:'assistant',message:{id:'m',model:'claude-opus-5-6',stop_reason:'end_turn',content:[{type:'text',text:'my secret answer'}],usage:{input_tokens:10,cache_read_input_tokens:30000,cache_creation_input_tokens:90,output_tokens:40}}})
  const {context}=r.current().assistant!
  assert.equal(context!.used,30100);assert.equal(context!.model,'Opus 5.6');assert.equal(context!.cached,30000);assert.equal(context!.turns,1)
  assert.ok(!JSON.stringify(context).includes('secret'))
})
test('Codex reports its last request, and the page takes nothing but known figures',()=>{
  const c=codexContext({info:{model_context_window:258400,last_token_usage:{input_tokens:40039,cached_input_tokens:39759,output_tokens:90,reasoning_output_tokens:20,total_tokens:40129},total_token_usage:{output_tokens:65924}}})!
  assert.deepEqual(c.parts,[['cached',39759],['fresh',280],['reasoning',20],['answer',70]]);assert.equal(sum(c),c.used)
  assert.equal(codexContext({}),undefined)
  const state=arenaHudState({detail:{claude:{used:5,window:10,parts:[['shell',3],['constructor',2],['prompts',-1],'x'],model:'Opus <b>5</b>',prompt:'private'},codex:{used:1}}})
  assert.deepEqual(state.detail!.claude,{used:5,window:10,parts:[['shell',3]],model:'Opus b5b'});assert.equal(state.detail!.codex,undefined)
  assert.equal(contextDetail(null),undefined);assert.equal('detail' in arenaHudState({}),false)
})
test('a picture weighs the same whatever its file is',()=>{
  assert.deepEqual(weigh([{type:'image',source:{data:'a'.repeat(9e5)}}]),{text:0,images:1500})
})
