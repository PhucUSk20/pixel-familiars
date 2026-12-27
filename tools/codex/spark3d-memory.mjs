// Repeatedly load the same two maps, with the test owl in a different slot
// on each one. Count GL allocations independently of the renderer and collect
// JS heap + external array buffers only at comparable, settled checkpoints.
import assert from 'node:assert/strict'
import {open,launch} from './spark3d-browser.mjs'
import {owl} from './spark3d-fixture.mjs'
const cycles=Number(process.argv[2]??5)
assert.ok(Number.isInteger(cycles)&&cycles>=3)
const browser=await launch()
try{
  const {page,errors}=await open(browser,`
    window.hold=true
    window.live={}
    const proto=WebGL2RenderingContext.prototype
    for(const kind of ['Program','Buffer','VertexArray','Texture','Framebuffer']){
      live[kind]=0
      for(const op of ['create','delete']){
        const name=op+kind,original=proto[name]
        proto[name]=function(...args){
          const result=original.apply(this,args)
          if(op==='create'&&result)live[kind]++
          if(op==='delete'&&args[0])live[kind]--
          return result
        }
      }
    }
  `)
  const cdp=await page.context().newCDPSession(page)
  const texture=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/webp').split(',')[1])
  const data=owl(Buffer.from(texture,'base64')).toString('base64')
  await page.waitForFunction(()=>window.sent.some(m=>m.type==='spark-models-ready'))
  await page.evaluate(data=>{
    const send=window.sent.push.bind(window.sent)
    window.sent.push=m=>{
      if(m.type==='spark-load')window.postMessage({type:'spark-model',slot:m.slot,data},'*')
      return send(m)
    }
    window.postMessage({type:'spark-roster',available:['Palkia','Primal Kyogre']},'*')
  },data)
  const ready=async map=>{
    await page.waitForFunction(map=>{
      const el=document.querySelector('#arena-3d')
      return el?.dataset.map===map&&el.dataset.models==='1'&&document.querySelector('#spark-loading').dataset.state==='done'
    },map)
    await page.waitForTimeout(250)
  }
  await ready('sinnoh')
  for(const [mode,fps] of Object.entries({high:30,cinematic:60,adaptive:30,balanced:24,eco:12})){
    await page.evaluate(mode=>window.postMessage({type:'spark-graphics',mode},'*'),mode)
    await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.targetFps)===n,fps)
  }
  const target=async(message,fps)=>{
    await page.evaluate(m=>window.postMessage(m,'*'),message)
    await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.targetFps)===n,fps)
  }
  await target({type:'spark-graphics',mode:'adaptive'},30)
  await target({type:'spark-activity',edited:Date.now(),building:false},15)
  await target({type:'system',time:1,cpu:42,used:15.9*2**30,total:16*2**30,mac:true,pressure:2,own:{cpu:9.2,bytes:.032*16*2**30}},8)
  assert.equal(await page.locator('#cpu-own').innerText(),'9.2%')
  assert.equal(await page.locator('#ram-own').innerText(),'3.2%')
  assert.doesNotMatch(await page.locator('#spark-meter').innerText(),/Spark|✦/)
  assert.match(await page.locator('#fps-value').innerText(),/\/ 8$/)
  await target({type:'spark-graphics',mode:'eco'},12)
  for(const on of [false,true]){
    await page.evaluate(on=>window.postMessage({type:'spark-focus',on},'*'),on)
    await page.waitForFunction(fps=>Number(document.querySelector('#arena-3d').dataset.targetFps)===fps,on?12:5)
  }
  const samples=[]
  for(let n=0;n<cycles;n++){
    for(const [gen,map] of [['3','hoenn'],['4','sinnoh']]){
      await page.locator('#spark-party').selectOption(gen)
      await ready(map)
    }
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize,backingStorageSize=0}=await cdp.send('Runtime.getHeapUsage')
    const sample=await page.evaluate(()=>({live:window.live,error:document.querySelector('#arena-3d').getContext('webgl2').getError()}))
    assert.equal(sample.error,0)
    assert.deepEqual(errors,[])
    if(n>0)assert.deepEqual(sample.live,samples[0].live)
    samples.push({...sample,bytes:usedSize+backingStorageSize})
    console.log(n+1,samples.at(-1))
  }
  assert.ok(samples.at(-1).bytes-samples[1].bytes<12*1024*1024,'retained heap grew by 12 MiB or more after warmup')
}finally{await browser.close()}
