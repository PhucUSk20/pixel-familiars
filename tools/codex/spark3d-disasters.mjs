import assert from 'node:assert/strict'
import {open,launch} from './spark3d-browser.mjs'
import {owl} from './spark3d-fixture.mjs'
const browser=await launch()
const ready=async({reduced=false,prepare='',size,models}={})=>{
  const {page,errors}=await open(browser,"localStorage.setItem('spark-stone-bell-revealed','1');"+(models?'window.hold=true;':'')+prepare)
  if(size)await page.setViewportSize(size)
  if(reduced)await page.emulateMedia({reducedMotion:'reduce'})
  await page.clock.setFixedTime(new Date(2026,5,12,19,0))
  // The test owl stands in for legends that have no drawn body.
  if(models){
    const texture=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/webp').split(',')[1])
    await page.waitForFunction(()=>window.sent.some(m=>m.type==='spark-models-ready'))
    await page.evaluate(([data,available])=>{
      const send=window.sent.push.bind(window.sent)
      window.sent.push=m=>{if(m.type==='spark-load')window.postMessage({type:'spark-model',slot:m.slot,data},'*');return send(m)}
      window.postMessage({type:'spark-roster',available},'*')
    },[owl(Buffer.from(texture,'base64')).toString('base64'),models])
  }
  await page.waitForFunction(()=>document.querySelector('#arena-3d')?.dataset.map==='valley'&&document.querySelector('#spark-loading')?.dataset.state==='done',null,{timeout:75000})
  await page.waitForTimeout(1000)
  const state=()=>page.evaluate(()=>{const {half,yaw,pitch,zoom,spot}=document.querySelector('#arena-3d').dataset;return {half:+half,view:[yaw,pitch,zoom,spot].join()}})
  const doom=()=>page.evaluate(()=>document.querySelector('#arena-3d').dataset.disaster)
  // On a busy machine the story runs in slow motion. A legend that is not here is called first.
  const act=(name,timeout=150000)=>page.waitForFunction(name=>document.querySelector('#arena-3d').dataset.disaster===name,name,{timeout})
  const tell=message=>page.evaluate(m=>window.postMessage(m,'*'),message)
  const call=kind=>tell({type:'spark-disaster',kind})
  // The Seal Tower or the Ancient may have come by itself meanwhile. Then Spark says so, and the call is made again.
  const begin=async kind=>{
    for(const end=Date.now()+240000;Date.now()<end;){
      if(!await doom())await call(kind)
      if(await act(kind+' omen',4000).then(()=>true,()=>false))return
      const says=await page.evaluate(()=>[...document.querySelectorAll('[role=status],[aria-live]')].map(e=>e.textContent.trim()).join(' | '))
      if(/going on already/.test(says))console.log(kind+' waits: something great is going on already')
    }
    assert.fail(kind+' did not begin')
  }
  const allow=on=>tell({type:'spark-spirits',count:100,size:100,aura:100,disasters:on})
  const glitch=()=>page.evaluate(()=>document.querySelector('#arena-3d').getContext('webgl2').getError())
  return {page,errors,state,doom,act,tell,call,begin,allow,glitch}
}
/** One disaster after the other: the story in its order, a picture at its height, and the same view afterwards. */
async function stories(list,options){
  const {page,errors,state,act,begin,allow,glitch}=await ready(options),before=await state()
  for(const [kind,height,wait,wide,short] of list){
    await begin(kind);await act(kind+' '+height);await page.waitForTimeout(wait)
    await page.screenshot({path:'dist/disaster-'+kind+'.png'})
    const {half,view}=await state();assert.equal(view,before.view,kind+' leaves the angle and the zoom alone')
    if(wide)assert.ok(half>before.half*1.15,kind+' needs room: '+half)
    // Switched off in the middle, it heals early.
    if(short)await allow(false)
    await act('');assert.equal(await glitch(),0,kind);await page.waitForTimeout(1500)
    assert.deepEqual(await state(),before,'After '+kind+' the picture is the one from before')
  }
  assert.deepEqual(errors,[]);await page.close()
}
/** With reduced motion nothing of it happens. */
async function still(){
  const {page,errors,state,doom,call}=await ready({reduced:true}),before=await state()
  for(const kind of ['flood','time','unknown']){await call(kind);await page.waitForTimeout(700);assert.equal(await doom(),'')}
  assert.deepEqual(await state(),before);assert.deepEqual(errors,[])
}
/** A machine that cannot draw the sea keeps its island. */
async function plain(){
  const {page,errors,act,call}=await ready({prepare:"{const set=WebGL2RenderingContext.prototype.shaderSource;WebGL2RenderingContext.prototype.shaderSource=function(s,t){return set.call(this,s,t.includes('uniform float level,time;out vec3 world')?t+'broken':t)}}"})
  await call('flood');await act('flood omen');await act('',30000)
  const frames=()=>page.evaluate(()=>+document.querySelector('#arena-3d').dataset.frames),was=await frames()
  await page.waitForTimeout(1500);assert.ok(await frames()>was);assert.deepEqual(errors,[])
}
try{
  // [kind, act, wait, the camera steps back, switched off in the middle]
  await Promise.all([
    stories([['space','hold',800],['storm','hold',2500,true,true],['time','back',2500]],{size:{width:420,height:760},models:['Palkia','Mega Rayquaza','Dialga']}),
    stories([['flood','hold',500],['magma','flow',6000,false,true],['genesis','make',4500],['mirror','hold',1500,true,true]],{models:['Primal Kyogre','Primal Groudon','Arceus','Giratina']}),
  ])
  await Promise.all([still(),plain()])
  console.log('PASS seven disasters of the legends change the Valley and leave it as it was')
}finally{await browser.close()}
