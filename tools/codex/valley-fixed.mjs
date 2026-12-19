import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {startArenaFixture} from './arena-test-server.mjs'

const app=await startArenaFixture()
const executablePath=process.env.PIXEL_PET_BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath})
try {
  const page=await browser.newPage({viewport:{width:340,height:610}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.goto(app.url)
  const canvas=page.locator('canvas').first()
  await page.waitForSelector('canvas[data-mode=shrine]',{timeout:10000})
  async function mode(name){
    await page.click('#arena-options')
    await page.click('[data-mode='+name+']')
    await page.waitForSelector('canvas[data-mode='+name+']',{timeout:5000})
  }
  async function snap(name){
    if(process.env.SPARK_CAPTURE)await canvas.screenshot({path:join(tmpdir(),'valley-'+name+'.png')})
  }
  await mode('valley')
  for(const [width,height] of [[340,610],[560,560],[920,426]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>document.querySelector('canvas').width===w,width)
    const [w,h,a,b]=await canvas.evaluate(c=>[c.width,c.height,+c.dataset.worldWidth,+c.dataset.worldHeight])
    assert.ok(Math.abs(w/h-a/b)<.01)
    assert.ok(await page.locator('#arena-hud').evaluate(e=>e.clientHeight<=66))
    await snap(width)
  }
  assert.ok(await page.locator('#valley-image').evaluate(e=>e.naturalWidth>0))
  assert.equal(await page.locator('#valley-camera,#valley-style').count(),0)
  await page.mouse.move(5,10)
  await page.mouse.down()
  await page.mouse.move(90,95)
  await page.mouse.up()
  assert.equal(await canvas.getAttribute('data-yaw'),null)
  await page.reload()
  await page.waitForSelector('canvas[data-mode=valley]',{timeout:5000})
  await mode('shrine')
  await mode('valley')
  await page.waitForFunction(()=>+document.querySelector('canvas').dataset.randomCount>=4,null,{timeout:12000})
  await snap('live')
  console.log('median frame interval ms',await page.evaluate(async()=>{
    const c=document.querySelector('canvas'),times=[]
    const observer=new MutationObserver(()=>times.push(performance.now()))
    observer.observe(c,{attributes:true,attributeFilter:['data-elapsed']})
    await new Promise(r=>setTimeout(r,2500))
    observer.disconnect()
    const gaps=times.slice(1).map((x,i)=>x-times[i]).sort((a,b)=>a-b)
    return gaps[Math.floor(gaps.length/2)]
  }))
  assert.deepEqual(errors,[])
  console.log('Valley resize, restore, switch and live visitors passed')
}finally{await browser.close();await app.close()}
