// Local benchmark. OS process CPU seconds normalized by logical processor count.
// Usage: node tools/codex/spark3d-performance.mjs [folder with the imported models]
// Without models the island is almost empty and takes much less than it does for a viewer who has imported some. The folder is only read.
import {cpus} from 'node:os'
import {open,launch} from './spark3d-browser.mjs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFile,readdir} from 'node:fs/promises'
import {buildSync} from 'esbuild'
const [folder]=process.argv.slice(2),host={exports:{}}
new Function('require','module',buildSync({entryPoints:['extensions/codex/spark-glb.ts'],platform:'node',format:'cjs',bundle:true,external:['vscode'],write:false}).outputFiles[0].text)(createRequire(import.meta.url),host)
const {slots}=host.exports,roster=folder?(await readdir(folder)).filter(f=>/^\d+\.glb$/.test(f)).map(f=>slots[parseInt(f)]).filter(Boolean):[]
const browser=await launch()
try{
  // The page asks for one model after the other, as it does in VS Code.
  const {page,errors}=await open(browser,`window.hold=true;{const made=window.acquireVsCodeApi;window.acquireVsCodeApi=()=>{const api=made();return {postMessage:m=>{api.postMessage(m);if(m.type==='spark-load')void window.modelOf(m.slot).then(data=>window.postMessage({type:'spark-model',slot:m.slot,data},'*'))}}}}`)
  await page.exposeFunction('modelOf',async slot=>(await readFile(folder+'/'+slots.indexOf(slot)+'.glb')).toString('base64'))
  await page.evaluate(roster=>{const ask=()=>window.sent.some(m=>m.type==='spark-models-ready')?window.postMessage({type:'spark-roster',available:roster},'*'):setTimeout(ask,50);ask()},roster)
  const cdp=await browser.newBrowserCDPSession(),cores=cpus().length
  const snapshot=async()=>{
    const {processInfo}=await cdp.send('SystemInfo.getProcessInfo')
    const state=await page.evaluate(()=>({
      frames:+document.querySelector('#arena-3d').dataset.frames,
      models:+document.querySelector('#arena-3d').dataset.models,
      script:document.querySelector('#arena-3d').dataset.milliseconds*document.querySelector('#arena-3d').dataset.frames,
      fps:document.querySelector('#fps-value').textContent
    }))
    return {...state,time:performance.now(),processInfo}
  }
  const send=m=>page.evaluate(m=>window.postMessage(m,'*'),m)
  const rate=n=>page.waitForFunction(n=>+document.querySelector('#arena-3d')?.dataset.targetFps===n,n)
  await page.waitForFunction(()=>+document.querySelector('#arena-3d')?.dataset.frames>20,null,{timeout:60000})
  if(folder)await page.waitForFunction(()=>+document.querySelector('#arena-3d').dataset.models>=6,null,{timeout:60000})
  await rate(30)
  await send({type:'spark-graphics',mode:'adaptive'})
  await send({type:'spark-focus',on:true})
  await send({type:'spark-work',work:{busy:true}})
  await rate(12)
  await send({type:'spark-work',work:{busy:false}})
  await rate(30)
  await page.locator('#arena-3d').dispatchEvent('wheel',{deltaY:1})
  await rate(60)
  for(const coding of [false,true]){
    const edit=()=>send({type:'spark-activity',edited:Date.now(),building:false})
    await send({type:'spark-graphics',mode:coding?'adaptive':'high'})
    if(coding)await edit()
    await rate(coding?15:30)
    await page.waitForTimeout(1800)
    const start=await snapshot()
    for(let i=0;i<15;i++){
      if(coding)await edit()
      await page.waitForTimeout(1000)
    }
    const end=await snapshot(),seconds=(end.time-start.time)/1000
    const cpu=type=>end.processInfo.filter(p=>p.type===type).reduce((sum,p)=>{
      const before=start.processInfo.find(q=>q.id===p.id)
      assert.ok(before)
      return sum+(p.cpuTime-before.cpuTime)*100/seconds/cores
    },0)
    assert.ok(cpu('renderer')>0)
    console.log({coding,cores,seconds,renderer:cpu('renderer'),gpuProcessCPU:cpu('GPU'),actual:(end.frames-start.frames)/seconds,scriptPerFrame:(end.script-start.script)/(end.frames-start.frames),models:end.models,display:end.fps})
  }
  await send({type:'system',time:1,cpu:90,total:1e9,used:1e8})
  await rate(8)
  await send({type:'spark-focus',on:false})
  await rate(5)
  await page.waitForTimeout(1500)
  {const from=await snapshot();await page.waitForTimeout(12000);const to=await snapshot(),seconds=(to.time-from.time)/1000
  const cpu=type=>to.processInfo.filter(p=>p.type===type).reduce((sum,p)=>sum+(p.cpuTime-(from.processInfo.find(q=>q.id===p.id)?.cpuTime??p.cpuTime))*100/seconds/cores,0)
  console.log({behind:true,renderer:cpu('renderer'),gpuProcessCPU:cpu('GPU'),actual:(to.frames-from.frames)/seconds})
  assert.ok((to.frames-from.frames)/seconds>4.2,'it keeps its rate behind another program')}
  assert.deepEqual(errors,[])
}finally{await browser.close()}
