import assert from 'node:assert/strict'
import {open,launch} from './spark3d-browser.mjs'
const browser=await launch()
const ready=async(reduced,prepare='')=>{
  const {page,errors}=await open(browser,"localStorage.setItem('spark-stone-bell-revealed','1');"+prepare)
  if(reduced)await page.emulateMedia({reducedMotion:'reduce'})
  await page.clock.setFixedTime(new Date(2026,0,12,19,0))
  await page.waitForFunction(()=>document.querySelector('#arena-3d')?.dataset.map==='valley'&&document.querySelector('#spark-loading')?.dataset.state==='done',null,{timeout:75000})
  await page.waitForTimeout(1200)
  const state=()=>page.evaluate(()=>{const {ancient,half,yaw,pitch,zoom,spot}=document.querySelector('#arena-3d').dataset;return {ancient,half:+half,view:[yaw,pitch,zoom,spot].join()}})
  // On a busy machine the story runs in slow motion.
  const act=(name,timeout=180000)=>page.waitForFunction(name=>document.querySelector('#arena-3d').dataset.ancient===name,name,{timeout})
  const tell=message=>page.evaluate(m=>window.postMessage(m,'*'),message)
  return {page,errors,state,act,tell}
}
/** The whole story, as somebody sees it who does not touch anything. */
async function story(){
  const {page,errors,state,act,tell}=await ready(false),before=await state(),photo=name=>page.screenshot({path:'dist/ancient-'+name+'.png'})
  assert.equal(before.ancient,'')
  await page.click('#spark-sound')
  await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.sound==='on')
  await tell({type:'spark-ancient-wake'})
  await act('omen');await act('hands');await page.waitForTimeout(5500);await photo('hands')
  // A second wonder has to wait.
  await page.click('#spark-seal');assert.equal(await page.locator('#spark-seals').isVisible(),false)
  await act('rise');await page.waitForTimeout(11500);await photo('rise')
  await act('halo');await page.waitForTimeout(3500);await photo('halo')
  await act('eye');await page.waitForTimeout(2300);await photo('eye')
  const wide=await state()
  assert.ok(wide.half>before.half*1.5,'The camera steps back, so the Ancient fits')
  assert.equal(wide.view,before.view,'It keeps its angle, and the zoom of the viewer')
  await act('battle');await page.waitForTimeout(7000);await photo('battle');await page.waitForTimeout(19500);await photo('strike')
  await act('seal');await page.waitForTimeout(8500);await photo('seal')
  await act('sink');await act('calm');await act('')
  await page.waitForTimeout(1500)
  assert.deepEqual(await state(),before,'Afterwards the picture is the one from before')
  assert.deepEqual(errors,[])
}
/** Called while the viewer looks closely at something else, the camera turns to it and comes back. Switched off in the middle, it leaves early, and the setting reaches the page. */
async function dismissed(){
  const {page,errors,state,act,tell}=await ready(false),box=await page.locator('#arena-3d').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2,opening=(await state()).view.split(',').map(Number)
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+150,y,{steps:8});await page.mouse.up()
  await page.keyboard.down('Control');for(let i=0;i<6;i++)await page.mouse.wheel(0,-60);await page.keyboard.up('Control');await page.waitForTimeout(1500)
  const before=await state(),[yaw,,zoom]=before.view.split(',').map(Number)
  assert.ok(Math.abs(yaw-opening[0])>.5&&zoom>1.3,'The view is turned and close: '+before.view)
  await tell({type:'spark-ancient-wake'});await act('rise')
  const seen=(await state()).view.split(',').map(Number)
  assert.ok(Math.abs(seen[0]-opening[0])<.1&&Math.abs(seen[2]-1)<.05,'The camera has turned to the mountains: '+seen+' from '+before.view+' opening '+opening)
  await page.screenshot({path:'dist/ancient-turned.png'})
  await tell({type:'spark-spirits',count:100,size:100,aura:100,ancients:false})
  await act('sink',15000);await act('');await page.waitForTimeout(6000)
  assert.deepEqual(await state(),before,'It goes back to where the viewer was')
  assert.equal(await page.locator('#spark-ancients-option').isChecked(),false)
  assert.deepEqual(errors,[])
}
/** With reduced motion it only stands there, and the picture around it is still. */
async function still(){
  const {page,errors,state,act,tell}=await ready(true),before=await state()
  await tell({type:'spark-ancient-wake'});await act('battle')
  await page.waitForTimeout(1500);const half=(await state()).half
  await page.waitForTimeout(3000);assert.equal((await state()).half,half)
  await page.screenshot({path:'dist/ancient-still.png'})
  await act('');await page.waitForTimeout(800)
  assert.deepEqual(await state(),before);assert.deepEqual(errors,[])
}
/** A machine that cannot draw it keeps its island. */
async function plain(){
  const {page,errors,act,tell}=await ready(false,"{const set=WebGL2RenderingContext.prototype.shaderSource;WebGL2RenderingContext.prototype.shaderSource=function(s,t){return set.call(this,s,t.includes('uniform vec4 parts[')?t+'broken':t)}}")
  await tell({type:'spark-ancient-wake'});await act('sink');await act('')
  const frames=()=>page.evaluate(()=>+document.querySelector('#arena-3d').dataset.frames),was=await frames()
  await page.waitForTimeout(1500);assert.ok(await frames()>was);assert.deepEqual(errors,[])
}
try{
  await Promise.all([story(),dismissed()])
  await Promise.all([still(),plain()])
  console.log('PASS an Ancient wakes, is sealed, can be sent away or not be drawn at all, and leaves the view as it was')
}finally{await browser.close()}
