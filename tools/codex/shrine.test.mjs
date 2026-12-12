import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { startArenaFixture } from './arena-test-server.mjs'

const browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try {
  const page=await browser.newPage({viewport:{width:960,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    let seed=17
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    window.time=100
    window.requestAnimationFrame=cb=>{window.frame=cb;return 1}
  })
  await page.goto(server.url)
  await page.waitForFunction(()=>document.querySelector('#arena').dataset.ready==='true',null,{polling:100})
  const step=ms=>page.evaluate(ms=>{
    const seen=new Set()
    for(let i=0;i<ms;i+=50){
      window.frame(window.time+=50)
      seen.add(document.querySelector('#arena-status').textContent)
    }
    return [...seen]
  },ms)
  const mode=async name=>{
    await page.locator('button[data-mode='+name+']').click()
    await step(100)
    assert.equal(await page.locator('#arena').getAttribute('data-mode'),name)
  }
  await mode('shrine')
  const start=await page.evaluate(()=>window.touchProbe()[0])
  await step(500)
  const end=await page.evaluate(()=>window.touchProbe()[0])
  assert.ok(Math.abs(end.centerX-start.centerX)>1&&Math.abs(end.centerY-start.centerY)>1)
  await step(13500)
  await page.screenshot({path:'dist/shrine.png'})
  const seen=await step(45000)
  const moves=seen.filter(s=>!s.endsWith('visitors'))
  console.log(moves)
  assert.ok(moves.length>=3)
  for(const width of [240,380,490,1450]){
    await page.setViewportSize({width,height:width>1000?230:520})
    await step(150)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await mode('random')
  await mode('play')
  assert.deepEqual(errors,[])
  console.log('Shrine browser checks passed')
} finally {await browser.close();await server.close()}
