import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
const browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try{
  const page=await browser.newPage({viewport:{width:356,height:605}})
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
    const labels=new Set()
    for(let i=0;i<frames;i++){
      window.step(window.now+=100)
      const l=document.querySelector('#arena-origin-callout')
      if(!l.hidden)labels.add(l.value)
    }
    return [...labels]
  },frames)
  const mode=()=>page.locator('#arena').getAttribute('data-mode')
  await advance(140)
  assert.equal(await mode(),'shrine')
  assert.equal(await page.locator('button[data-mode=shrine]').getAttribute('aria-pressed'),'true')
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&window.touchProbe().length>=4))
  await page.screenshot({path:'dist/shrine-sidebar.png'})
  await page.click('button[data-mode=play]')
  const labels=await advance(590)
  console.log(labels)
  assert.equal(await mode(),'play')
  assert.ok(labels.some(l=>l.includes('→')))
  assert.ok(!labels.some(l=>l.includes('Hydro Pump · Flash Cannon')))
  await page.click('button[data-mode=rest]')
  await page.click('button[data-mode=shrine]')
  await page.click('#arena-summon-menu')
  await page.click('#arena-origin')
  const manual=await advance(55)
  assert.equal(await mode(),'play')
  assert.ok(manual.some(s=>s.includes('Origin Forme')))
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
