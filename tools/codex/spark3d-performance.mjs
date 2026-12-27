// Local benchmark. OS process CPU seconds normalized by logical processor count.
import {cpus} from 'node:os'
import {open,launch} from './spark3d-browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch()
try{
  const {page,errors}=await open(browser)
  const cdp=await browser.newBrowserCDPSession(),cores=cpus().length
  const snapshot=async()=>{
    const {processInfo}=await cdp.send('SystemInfo.getProcessInfo')
    const state=await page.evaluate(()=>({
      frames:+document.querySelector('#arena-3d').dataset.frames,
      fps:document.querySelector('#fps-value').textContent
    }))
    return {...state,time:performance.now(),processInfo}
  }
  const send=m=>page.evaluate(m=>window.postMessage(m,'*'),m)
  const rate=n=>page.waitForFunction(n=>+document.querySelector('#arena-3d')?.dataset.targetFps===n,n)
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
    console.log({coding,cores,seconds,renderer:cpu('renderer'),gpuProcessCPU:cpu('GPU'),actual:(end.frames-start.frames)/seconds,display:end.fps})
  }
  await send({type:'system',time:1,cpu:90,total:1e9,used:1e8})
  await rate(8)
  await send({type:'spark-focus',on:false})
  await rate(5)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
