import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
const browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try{
  const page=await browser.newPage({viewport:{width:708,height:647}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    let seed=71
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    window.now=100
    window.requestAnimationFrame=cb=>{window.step=cb;return 1}
  })
  await page.goto(server.url)
  await page.waitForFunction(()=>document.querySelector('#arena').dataset.ready==='true',null,{polling:100})
  const advance=frames=>page.evaluate(frames=>{
    for(let i=0;i<frames;i++)window.step(window.now+=100)
  },frames)
  assert.equal(await page.locator('header,#arena-origin-callout').count(),0)
  await page.evaluate(()=>{
    const now=Date.now()/1000
    window.dispatchEvent(new MessageEvent('message',{data:{type:'arena-usage',usage:{
      codex:{mp:72,st:96,hp:31,mpReset:now+15720,stReset:now+580800},
      claude:{mp:100,st:92,hp:86,mpReset:now+17600,stReset:now+493200},claudeEnabled:true
    }}}))
  })
  for(const [width,height] of [[566,444],[356,605],[300,440],[820,540],[490,420],[346,444],[240,350],[300,268],[566,320],[1280,900],[285,490],[1520,1100]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(130)
    await page.screenshot({path:'dist/terrace-'+width+'.png'})
    const metrics=await page.evaluate(()=>({
      w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,
      footer:document.querySelector('#arena-hud').offsetHeight,
      times:[...document.querySelectorAll('#arena-hud .reset')].filter(e=>e.offsetHeight>0).length,
      contexts:[...document.querySelectorAll('[data-key=hp] output')].map(e=>e.textContent),
      overflow:[...document.querySelectorAll('#arena-hud .quota')].some(e=>e.scrollWidth>e.clientWidth+1)
    }))
    console.log(width,metrics)
    assert.equal(metrics.w,width)
    assert.equal(metrics.h,height)
    assert.equal(metrics.times,4)
    assert.deepEqual(metrics.contexts,['31%','86%'])
    assert.ok(metrics.footer<=66)
    assert.equal(metrics.footer,Math.round(Math.min(66,Math.max(width<285?56:42,height*.15))))
    assert.ok(await page.evaluate(()=>{
      const hud=document.querySelector('#arena-hud').getBoundingClientRect()
      return [...document.querySelectorAll('#arena-hud .meter,#arena-hud .reset,#arena-hud output')].filter(e=>e.offsetHeight).every(e=>{
        const r=e.getBoundingClientRect()
        return r.top>=hud.top&&r.bottom<=hud.bottom&&r.right<=hud.right
      })
    }))
    assert.equal(metrics.overflow,false)
  }
  await page.setViewportSize({width:566,height:444})
  await advance(390)
  await page.screenshot({path:'dist/terrace-live.png'})
  await page.click('#arena-options',{timeout:2000})
  await page.screenshot({path:'dist/terrace-tools.png'})
  await page.click('#arena-zoom-in',{timeout:2000})
  assert.equal(await page.locator('#arena-zoom-reset').textContent(),'110%')
  await page.click('#arena-summon-menu',{timeout:2000})
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#arena-controls').isHidden())
  await page.click('#arena-options')
  await page.click('button[data-mode=play]')
  assert.ok(await page.locator('#arena-controls').isHidden())
  assert.equal(await page.locator('#arena').getAttribute('data-mode'),'play')
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
