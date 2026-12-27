import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
const server=await startArenaFixture(),browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)}),errors=[]
try{
 for(const density of [5/6,1,1.25,2]){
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
    const rect=c.getBoundingClientRect()
    return [c.width,c.height,rect.width,rect.height,window.sparkBuffer()]
  })
  const [w,h,x,y,buffer]=dims
  assert.deepEqual([w,h],[Math.round(x*density),Math.round(y*density)])
  assert.deepEqual(buffer,[w,h])
  assert.equal(await page.locator('#arena').evaluate(c=>getComputedStyle(c).imageRendering),'pixelated')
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
  await page.waitForFunction(()=>document.getElementById('cpu-value').textContent==='30%',null,{polling:50,timeout:15000})
  assert.equal(await page.locator('#ram-value').innerText(),'38%')
  assert.equal(await page.locator('#ram-size').innerText(),'6.0 / 16.0 GB')
  await page.click('#spark-pin')
  assert.equal(await page.evaluate(()=>window.messages.at(-1).type),'pin-spark')
  assert.equal(await page.locator('#spark-away').count(),0)
  await page.screenshot({path:'dist/meter-'+density+'.png'})
  await page.click('#arena-options')
  assert.equal(await page.evaluate(()=>window.messages.at(-1).type),'open-pets')
  await page.evaluate(()=>window.postMessage({type:'preferences',zoom:125,skills:'{}'},'*'))
  await page.waitForSelector('#arena[data-pet-zoom="125"]')
  await page.evaluate(()=>window.postMessage({type:'tasks',top:[{id:42,name:'Example',bytes:2**30},{id:91,name:'Other',bytes:202*2**20}]},'*'))
  await page.waitForSelector('main #top-task:not([hidden])')
  assert.equal(await page.locator('#spark-meter #top-task').count(),0)
  assert.equal(await page.locator('#top-task > output').count(),0)
  await page.locator('#top-task').focus()
  assert.match(await page.locator('#task-details').innerText(),/Example.*#42/)
  assert.equal(await page.locator('#top-task i').innerText(),'EX')
  await page.locator('#top-task').blur()
  for(const viewport of [{width:224,height:160},{width:240,height:350},{width:338,height:254},{width:380,height:290},{width:461,height:300},{width:1100,height:620},{width:1600,height:180}]){
   await page.setViewportSize(viewport)
   await page.evaluate(()=>window.randomTick(performance.now()+6000))
   await page.locator('#top-task').focus()
   const popup=await page.locator('#task-details').boundingBox()
   assert.ok(popup.x>=0&&popup.y>=0,JSON.stringify({viewport,popup}))
   await page.locator('#top-task').blur()
   assert.ok(await page.evaluate(()=>{
     const plots=['cpu-plot','ram-plot'].map(id=>document.getElementById(id).getBoundingClientRect().width)
     const size=document.getElementById('ram-size')
     return document.documentElement.scrollWidth<=innerWidth&&Math.abs(plots[0]-plots[1])<8&&Math.min(...plots)>(innerWidth<260?10:22)&&
       (size.offsetWidth>0)===(innerWidth>=220)&&document.getElementById('arena-hud').getBoundingClientRect().bottom<=innerHeight+1
   }),JSON.stringify(viewport))
  }
  const hud=page.locator('#arena-hud')
  const fullHeight=(await hud.boundingBox()).height
  for(const hiddenRows of [['google'],['codex','google'],['system','google','claude','codex'],[]]){
    await page.evaluate(hiddenRows=>window.postMessage({type:'preferences',zoom:125,skills:'{}',hiddenRows},'*'),hiddenRows)
    await page.waitForFunction(count=>document.querySelectorAll('.quota-provider:not([hidden])').length===count,
      3-hiddenRows.filter(id=>id!=='system').length,{polling:50,timeout:15000})
    assert.equal(await page.locator('#spark-meter').isVisible(),!hiddenRows.includes('system'))
    assert.equal(await page.locator('[data-provider=google]').isVisible(),!hiddenRows.includes('google'))
    assert.equal((await hud.boundingBox()).height<fullHeight,hiddenRows.length>0)
    assert.ok(await page.locator('#arena-options').isVisible())
  }
  let mode='data-mini="true"'
  await page.route(server.url,async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('<body ','<body '+mode+' ')
    await route.fulfill({response,body})
  })
  await page.reload()
  await page.waitForSelector('#arena[data-ready=true]')
  assert.equal(await page.evaluate(()=>window.messages.filter(m=>m.type==='arena-ready').length),1)
  await page.click('#spark-pin')
  assert.equal(await page.evaluate(()=>window.messages.at(-1).type),'return-spark')
  mode='data-settings="true" data-tasks="true"'
  await page.reload()
  await page.locator('#tab-activity').click()
  const gemini=page.locator('#spark-display input[value=google]')
  await gemini.uncheck()
  assert.deepEqual(await page.evaluate(()=>window.messages.at(-1).hiddenRows),['google'])
  await gemini.check()
  assert.deepEqual(await page.evaluate(()=>window.messages.at(-1).hiddenRows),[])
  await page.close()
  console.log('Spark passed at '+density+'x')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
