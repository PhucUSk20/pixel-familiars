import {test} from 'node:test'
import assert from 'node:assert/strict'
import {OwnLoad,pagesOf,processes,seconds,threadsOf,type Probe} from '../own-load'
const app='/Applications/Visual Studio Code.app/Contents/',all=processes(`
  1 0 /sbin/launchd
 40 1 ${app}MacOS/Code
 41 40 ${app}Frameworks/Code Helper.app/Contents/MacOS/Code Helper --type=gpu-process
 42 40 ${app}Frameworks/Code Helper (Renderer).app/Contents/MacOS/Code Helper (Renderer) --type=renderer
 43 40 ${app}Frameworks/Code Helper (Renderer).app/Contents/MacOS/Code Helper (Renderer) --type=renderer
 44 40 ${app}Frameworks/Code Helper (Plugin).app/Contents/MacOS/Code Helper (Plugin) --type=utility
 60 1 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
 61 60 /Applications/Google Chrome.app/Contents/Frameworks/Helper --type=renderer
`)
test('the tables of the system are read',()=>{
  assert.equal(seconds('584:32.72'),35072.72);assert.equal(seconds('2-01:00:05'),176405)
  assert.deepEqual([...threadsOf('USER PID TT %CPU\nbap 42 ?? 0.0 a\n    42 0.0 b\nbap 43 ?? 0.0 c\n')],[[42,2],[43,1]])
  assert.deepEqual(pagesOf(all,44),{pages:[42,43],graphics:41},'only the pages of the same VS Code')
})
test('the page with the additional workers is the one that is measured',async()=>{
  let held=0,time=0;const asked:number[]=[]
  const probe:Probe={list:async()=>all,threads:async()=>new Map([[42,12+(held?1:0)],[43,15+held]]),use:async pids=>new Map(pids.map(p=>[p,{seconds:time*(p===43?.8:.4),bytes:p*1e6}]))}
  const load=new OwnLoad(async n=>{held=n;asked.push(n);return true},probe,44,8)
  const first=await load.sample();assert.equal(first!.own.cpu,null);assert.equal(first!.own.bytes,43e6);assert.equal(first!.graphics!.bytes,41e6);assert.deepEqual(asked,[7,0],'the workers are sent home')
  const real=Date.now;let now=real()+1000;Date.now=()=>now
  try{await load.sample();time=2;now+=2000;const s=await load.sample();assert.ok(Math.abs(s!.own.cpu!-10)<.01,'eight tenths of one core of eight');assert.ok(Math.abs(s!.graphics!.cpu!-5)<.01)}finally{Date.now=real}
})
test('without a clear answer nothing is claimed',async()=>{
  const probe:Probe={list:async()=>all,threads:async()=>new Map([[42,12],[43,15]]),use:async()=>new Map()}
  assert.equal(await new OwnLoad(async()=>true,probe,44,8).sample(),undefined)
  assert.equal(await new OwnLoad(async()=>false,probe,44,8).sample(),undefined)
})
