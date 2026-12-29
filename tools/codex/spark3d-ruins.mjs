import assert from 'node:assert/strict'
import {open,launch} from './spark3d-browser.mjs'
const browser=await launch()
const ready=async({reduced=false,size,prepare=''}={})=>{
  const {page,errors}=await open(browser,"localStorage.setItem('spark-stone-bell-revealed','1');"+prepare)
  page.on('console',m=>{if(m.type()==='warning'&&/WebGL|GL_/.test(m.text()))errors.push(m.text().slice(0,300))})
  if(size)await page.setViewportSize(size)
  if(reduced)await page.emulateMedia({reducedMotion:'reduce'})
  await page.clock.setFixedTime(new Date(2026,5,12,19,0))
  await page.waitForFunction(()=>document.querySelector('#arena-3d')?.dataset.map==='valley'&&document.querySelector('#spark-loading')?.dataset.state==='done',null,{timeout:75000})
  await page.waitForTimeout(1000)
  const state=()=>page.evaluate(()=>{const {half,yaw,pitch,zoom,spot}=document.querySelector('#arena-3d').dataset;return {half:+half,view:[yaw,pitch,zoom,spot].join()}})
  const ruin=()=>page.evaluate(()=>document.querySelector('#arena-3d').dataset.ruin)
  const act=(name,timeout=150000)=>page.waitForFunction(name=>document.querySelector('#arena-3d').dataset.ruin===name,name,{timeout,polling:50})
  const tell=message=>page.evaluate(m=>window.postMessage(m,'*'),message)
  const call=kind=>tell({type:'spark-ruin',kind})
  // A fight, the Seal Tower or the Ancient may have come by itself meanwhile. The call waits, or is made again.
  const begin=async kind=>{
    for(const end=Date.now()+240000;Date.now()<end;){
      if(!await ruin())await call(kind)
      if(await act(kind+' omen',4000).then(()=>true,()=>false))return
    }
    assert.fail(kind+' did not begin')
  }
  const allow=on=>tell({type:'spark-spirits',count:100,size:100,aura:100,ruins:on})
  const glitch=()=>page.evaluate(()=>document.querySelector('#arena-3d').getContext('webgl2').getError())
  return {page,errors,state,ruin,act,tell,call,begin,allow,glitch}
}
/** One ruin after the other: its story up to its height, a picture, and the same view afterwards. */
async function stories(list,options){
  const {page,errors,state,act,begin,allow,glitch}=await ready(options),before=await state()
  for(const [kind,height,wait,short] of list){
    await begin(kind);await act(kind+' '+height);await page.waitForTimeout(wait)
    await page.screenshot({path:'dist/ruin-'+kind+'.png'})
    const {half,view}=await state();assert.equal(view,before.view,kind+' leaves the angle and the zoom alone');assert.ok(half>=before.half-.05)
    if(short)await allow(false)
    await act('');assert.equal(await glitch(),0,kind);await page.waitForTimeout(1500)
    const after=await state();assert.equal(after.view,before.view);assert.ok(Math.abs(after.half-before.half)<.06,'After '+kind+' the picture is the one from before: '+after.half+' and '+before.half)
    if(short)await allow(true)
  }
  assert.deepEqual(errors,[]);await page.close()
}
/** With reduced motion nothing of it happens, and unknown names are ignored. */
async function still(){
  const {page,errors,state,ruin,call}=await ready({reduced:true}),before=await state()
  for(const kind of ['gate','tree','unknown']){await call(kind);await page.waitForTimeout(700);assert.equal(await ruin(),'')}
  assert.deepEqual(await state(),before);assert.deepEqual(errors,[]);await page.close()
}
/** The option and the button in the settings speak to the extension. */
async function settings(){
  const {page,errors}=await ready({size:{width:420,height:760}})
  const sent=await page.evaluate(()=>{const o=document.querySelector('#spark-ruins-option'),k=document.querySelector('#spark-ruin-kind');const names=[...k.options].map(o=>o.textContent);o.checked=false;o.onchange();k.value='tomb';document.querySelector('#spark-raise-ruin').click();return {names,last:window.sent.slice(-2)}})
  assert.equal(sent.names.length,5);assert.match(sent.names.join(),/Celestial Gate.*World Tree/);assert.deepEqual(sent.last,[{type:'spark-spirits-set',ruins:false},{type:'spark-ruin-call',kind:'tomb'}])
  assert.deepEqual(errors,[]);await page.close()
}
try{
  // [kind, act, wait, switched off in the middle]
  await Promise.all([
    stories([['gate','bless',4000,true],['court','weigh',9200,true]]),
    stories([['tomb','breach',3500,true],['tree','fruit',3000,true]],{size:{width:420,height:760}}),
    stories([['stars','again',2500]],{size:{width:1300,height:700}}),
  ])
  await Promise.all([still(),settings()])
  console.log('PASS five ruins of the lost age appear, act and are gone without a trace')
}finally{await browser.close()}
