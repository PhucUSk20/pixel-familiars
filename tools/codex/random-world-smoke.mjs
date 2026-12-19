import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
const server=await startArenaFixture(),browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)}),errors=[]
try{
 for(const density of [1,1.25,2]){
  const page=await browser.newPage({viewport:{width:490,height:372},deviceScaleFactor:density})
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
   let seed=12
   Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
   window.messages=[]
   window.acquireVsCodeApi=()=>({postMessage:m=>window.messages.push(m)})
   window.requestAnimationFrame=cb=>{window.randomTick=cb;return 1}
  })
  await page.goto(server.url)
  await page.waitForSelector('#arena[data-mode=valley]')
  await page.evaluate(()=>{for(let i=1;i<=54;i++)window.randomTick(i*100)})
  assert.equal(await page.locator('button[data-mode],#arena-summons').count(),0)
  const dims=await page.evaluate(()=>{
    const c=document.querySelector('#arena')
    return [c.width,c.height,c.clientWidth,c.clientHeight,window.sparkBuffer()]
  })
  const [w,h,x,y,buffer]=dims
  assert.deepEqual([w,h],[Math.round(x*density),Math.round(y*density)])
  assert.deepEqual(buffer,[x*2,y*2])
  await page.screenshot({path:'dist/spark-'+density+'.png'})
  const pets=await page.evaluate(()=>window.touchProbe())
  assert.ok(pets.length>0)
  const pet=pets.find(p=>p.x>24&&p.x<x-24&&p.y>0&&p.y<y)
  assert.ok(pet)
  await page.mouse.move(pet.x,pet.y)
  await page.mouse.down()
  assert.match(await page.locator('#arena-interaction').innerText(),/greets/)
  await page.mouse.move(pet.x+35,pet.y+2)
  assert.equal(await page.locator('#arena').evaluate(c=>c.style.cursor),'grabbing')
  await page.mouse.move(x-1,pet.y)
  await page.mouse.up()
  assert.equal(await page.evaluate(()=>window.messages.some(m=>m.type.startsWith('desktop-'))),false)
  await page.evaluate(()=>{
    for(let time=1;time<=30;time++)window.postMessage({type:'system',time,cpu:time,total:16*2**30,used:6*2**30},'*')
  })
  await page.waitForFunction(()=>document.getElementById('cpu-value').textContent==='30%',null,{polling:50,timeout:2500})
  assert.equal(await page.locator('#ram-value').innerText(),'38%')
  assert.equal(await page.locator('#ram-size').innerText(),'6.0 / 16.0 GB')
  await page.click('#spark-pin')
  assert.equal(await page.evaluate(()=>window.messages.at(-1).type),'pin-spark')
  await page.evaluate(()=>window.postMessage({type:'mini-state',active:true},'*'))
  await page.click('#spark-return')
  assert.equal(await page.evaluate(()=>window.messages.at(-1).type),'return-spark')
  await page.evaluate(()=>window.postMessage({type:'mini-state',active:false},'*'))
  await page.waitForSelector('#spark-away',{state:'hidden'})
  await page.screenshot({path:'dist/meter-'+density+'.png'})
  await page.click('#arena-options')
  assert.equal(await page.evaluate(()=>window.messages.at(-1).type),'open-pets')
  await page.evaluate(()=>window.postMessage({type:'preferences',zoom:125,skills:'{}'},'*'))
  await page.waitForSelector('#arena[data-pet-zoom="125"]')
  for(const viewport of [{width:240,height:350},{width:1100,height:620},{width:1600,height:180}]){
   await page.setViewportSize(viewport)
   await page.evaluate(()=>window.randomTick(performance.now()+6000))
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.close()
  console.log('Spark passed at '+density+'x')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
