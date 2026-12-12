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
    const labels=new Set()
    for(let i=0;i<frames;i++){
      window.step(window.now+=100)
      const l=document.querySelector('#arena-origin-callout')
      if(!l.hidden)labels.add(l.value)
    }
    return [...labels]
  },frames)
  const mode=()=>page.locator('#arena').getAttribute('data-mode')
  await advance(720)
  assert.equal(await mode(),'shrine')
  const pets=await page.evaluate(()=>window.touchProbe())
  console.log(pets.map(p=>[p.name,Math.round(p.x),Math.round(p.y)]))
  assert.ok(pets.length>=8)
  await page.screenshot({path:'dist/garden.png'})
  await page.setViewportSize({width:356,height:605})
  await advance(90)
  await page.screenshot({path:'dist/garden-narrow.png'})
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
