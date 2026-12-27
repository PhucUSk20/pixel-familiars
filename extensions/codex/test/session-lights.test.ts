import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile,appendFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {TurnWatch} from '../turns'
import {duration,sessionRows} from '../world3d/session-panel'

const now=Date.now()
const line=(s:number,data:object)=>JSON.stringify({...data,timestamp:new Date(now+s*1000).toISOString()})+'\n'
const codex=(s:number,type:string,more:object={})=>line(s,{type:'event_msg',payload:{type,turn_id:'t',...more}})
const claude=(s:number,cmd:string)=>line(s,{type:'assistant',message:{content:[{type:'tool_use',id:'check',name:'Bash',input:{command:cmd}}]}})
const hook=(s:number,event:string,turnId='t')=>line(s,{type:'pixel_pet_hook',payload:{event,turnId}})
const root=async()=>mkdtemp(join(tmpdir(),'spark-lights-'))

test('five independent sessions, no duplicate, no initial ring, anonymous rows and no replay after a rewrite',async t=>{
  const folder=await root();t.after(()=>rm(folder,{recursive:true,force:true}))
  const logs=[line(0,{type:'user',message:{content:'private prompt'}}),line(0,{type:'system',subtype:'permission_request'}),
    claude(0,'cd app && npm run test:ui'),line(0,{type:'assistant',message:{id:'done',stop_reason:'end_turn'}}),codex(0,'task_started')]
  const list=logs.map((_,i)=>({path:join(folder,'log'+i),kind:i<4?'claude' as const:'codex' as const,cwd:folder,id:'secret'+i,modified:6-i}))
  await Promise.all(list.map((s,i)=>writeFile(s.path,logs[i])))
  const watch=new TurnWatch()
  assert.deepEqual(await watch.poll([...list,list[0]],now),{finished:0,asked:0})
  assert.deepEqual(watch.lights.map(s=>s.state),['working','approval','testing','completed','working'])
  assert.ok(watch.lights.every(r=>!r.pulse))
  assert.doesNotMatch(JSON.stringify(watch.lights),/private|secret|prompt|check|npm|log|tmp/)
  await appendFile(list[2].path,line(1,{type:'user',message:{content:[{type:'tool_result',tool_use_id:'check',is_error:true}]}}))
  await appendFile(list[4].path,codex(1,'task_complete'))
  assert.equal((await watch.poll(list.reverse(),now+1000)).finished,1)
  assert.equal(watch.lights[2].state,'failed')
  assert.equal(watch.lights[4].pulse,1)
  await writeFile(list[0].path,codex(2,'turn_aborted'))
  assert.equal((await watch.poll(list,now+2000)).finished,0)
  assert.equal(watch.lights.at(-1)?.state,'idle')
  await watch.poll(list,now+305000);assert.equal(watch.lights.length,0)
})
test('a test requires command evidence and approval requires a matching request, never a pause',async t=>{
  const dir=await root();t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'log'),events=join(dir,'events'),list=[{path,cwd:dir,id:'c',modified:0}]
  const watch=new TurnWatch(()=>events)
  await writeFile(path,codex(0,'turn_started')+codex(0,'item_started',{item:{type:'CommandExecution',id:'x',command:'npm run build'}}))
  await writeFile(events,hook(1,'PermissionRequest','other'))
  const current=async(s:number)=>{await watch.poll(list,now+s*1000);return watch.lights[0]?.state}
  assert.equal(await current(1),'working')
  await appendFile(events,hook(2,'PermissionRequest'))
  assert.equal(await current(2),'approval')
  await appendFile(events,hook(3,'PostToolUse'))
  assert.equal(await current(3),'working')
  await appendFile(path,codex(4,'item_started',{item:{type:'command_execution',id:'t',command:['bash','-lc','pytest']}}))
  assert.equal(await current(4),'testing')
  await appendFile(path,codex(5,'item_completed',{item:{id:'t',exit_code:0}}))
  assert.equal(await current(5),'working')
  await appendFile(path,codex(6,'turn_failed'))
  assert.equal(await current(6),'failed')
  await rm(path);assert.equal(await current(7),undefined)
})
test('uncertain records, background tests, subagents and untrusted panel labels',async t=>{
  const dir=await root();t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'log'),watch=new TurnWatch(),list=[{path,cwd:dir,kind:'claude' as const,id:'s',modified:0}]
  await writeFile(path,line(0,{type:'assistant',isSidechain:true,message:{stop_reason:'end_turn'}})+line(0,{type:'progress'}))
  await watch.poll(list,now);assert.equal(watch.lights.length,0)
  await appendFile(path,line(1,{type:'assistant',message:{content:[{type:'tool_use',id:'bg',name:'Bash',input:{command:'npm test',run_in_background:true}}]}}))
  await watch.poll(list,now+1000);assert.equal(watch.lights.at(0)?.state,'working')
  await appendFile(path,claude(1,'npm test --help'))
  await watch.poll(list,now+1000);assert.equal(watch.lights.at(0)?.state,'working')
  const row={kind:'codex',state:'working',pulse:0,number:1}
  assert.deepEqual(sessionRows([null,{...row,state:'<html>'},{...row,number:2.1},{...row,text:'secret'},row]),[row])
})

test('models, effort and clocks follow their own turn, including approvals and completion',async t=>{
  const dir=await root();t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'log'),events=join(dir,'events'),list=[{path,cwd:dir,id:'secret-id',modified:0}]
  const watch=new TurnWatch(()=>events)
  await writeFile(path,codex(0,'task_started')+line(1,{type:'turn_context',payload:{model:'gpt-6.3-astra',effort:'medium'}}))
  const read=async(s:number)=>{await watch.poll(list,now+s*1000);return watch.lights[0]}
  const row=await read(10)
  assert.match(row.key!,/^[a-f0-9]{24}$/)
  assert.deepEqual([row.model,row.effort,row.since],['GPT-6.3 Astra','medium',now])
  await writeFile(events,hook(20,'PermissionRequest'))
  assert.equal((await read(140)).since,now+20000)
  await appendFile(path,codex(160,'task_complete'))
  const done=await read(170)
  assert.deepEqual([done.state,done.since,done.ended],['completed',now,now+160000])
  assert.equal(duration(done,now+250000),'2m')
  await appendFile(path,codex(180,'task_started',{turn_id:'new'}))
  const next=await read(181)
  assert.equal(next.key,row.key);assert.equal(next.model,undefined);assert.equal(next.effort,undefined)
})
test('Claude effort comes from metadata only, never an inferred title or a previous turn',async t=>{
  const dir=await root();t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'log'),watch=new TurnWatch(),list=[{path,cwd:dir,id:'a',kind:'claude' as const,modified:0}]
  await writeFile(path,line(0,{type:'user',message:{content:'Secret task'}})+line(1,{type:'assistant',effort:'high',message:{model:'claude-opus-5-6'}}))
  await watch.poll(list,now+1000)
  assert.deepEqual([watch.lights[0].model,watch.lights[0].effort],['Opus 5.6','high'])
  assert.equal(duration(watch.lights[0],now+720000),'12m')
  await appendFile(path,line(5,{type:'user',message:{content:'Secret task 2'}})+line(6,{type:'assistant',message:{model:'<synthetic>'}}))
  await watch.poll(list,now+7000)
  assert.doesNotMatch(JSON.stringify(watch.lights),/Opus|high|secret|synthetic/i)
})
test('opening in a long running turn restores the model and start without replaying a prompt',async t=>{
  const dir=await root();t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'log'),watch=new TurnWatch(),list=[{path,cwd:dir,id:'a',modified:now}]
  await writeFile(path,codex(-720,'task_started')+line(-719,{type:'turn_context',payload:{model:'gpt-6.3-astra',effort:'medium'}})+line(-300,{type:'response_item',payload:{type:'message',content:'x'.repeat(300000)}})+codex(0,'agent_message'))
  assert.deepEqual(await watch.poll(list,now),{asked:0,finished:0})
  assert.equal(duration(watch.lights[0],now),'12m')
  assert.equal(watch.lights[0].model,'GPT-6.3 Astra')
})
