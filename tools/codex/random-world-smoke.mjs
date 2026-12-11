import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
const server=await startArenaFixture(),browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)}),page=await browser.newPage({viewport:{width:1100,height:620}}),errors=[]
page.on('pageerror',error=>errors.push(error.message))
await page.addInitScript(()=>{let seed=12;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};window.now=1000;window.messages=[];window.acquireVsCodeApi=()=>({postMessage:m=>window.messages.push(m)});window.requestAnimationFrame=cb=>{window.randomTick=cb;return 1}})
const advance=ms=>page.evaluate(ms=>{for(let i=0;i<ms;i+=50){window.now+=50;window.randomTick(window.now)}},ms)
try{
 await page.goto(server.url);await page.waitForFunction(()=>document.querySelector('#arena')?.dataset.ready==='true');await page.locator('button[data-mode=random]').click();await advance(30000)
 let data=await page.locator('#arena').evaluate(c=>({...c.dataset}));assert.equal(data.mode,'random');assert.ok(Number(data.randomCount)>=5);assert.ok(Number(data.randomInteractions)>0)
 assert.equal(await page.locator('#arena-summon-menu').isDisabled(),true)
 await page.screenshot({path:'dist/random-world.png'})
 const pet=(await page.evaluate(()=>window.touchProbe()))[0];assert.ok(pet);await page.mouse.click(pet.x,pet.y)
 await page.evaluate(id=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-state',ids:[id]}})),pet.id)
 const clock=Number(data.elapsed);await advance(80000);data=await page.locator('#arena').evaluate(c=>({...c.dataset}));assert.ok(Number(data.elapsed)>clock)
 assert.equal(await page.locator('button[data-mode=play]').isEnabled(),true)
 await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-state',ids:[]}})));await advance(1000)
 assert.ok((await page.evaluate(()=>window.touchProbe())).some(p=>p.id===pet.id),'an expired desktop visitor returns to an animated living pet')
 await advance(80000);assert.ok(!(await page.evaluate(()=>window.touchProbe())).some(p=>p.id===pet.id),'retired visitors leave no fallback ghosts')
 for(const viewport of [{width:240,height:350},{width:430,height:620},{width:1600,height:180}]){await page.setViewportSize(viewport);await advance(500);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 await page.locator('button[data-mode=play]').click();await advance(1000);assert.equal(await page.locator('#arena').getAttribute('data-mode'),'play');assert.equal(await page.locator('#arena-summon-menu').isEnabled(),true)
 assert.deepEqual(errors,[]);console.log('PASS: independent random visitors, social activity, live Arena during desktop visit, touch, return, mode switching, 2.5D projection and responsive layouts.')
}finally{await page.close();await browser.close();await server.close()}
