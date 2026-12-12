import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { startArenaFixture } from './arena-test-server.mjs'

const browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try {
  const page=await browser.newPage({viewport:{width:1000,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    let seed=18
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    window.now=100
    window.requestAnimationFrame=cb=>{window.tick=cb;return 1}
  })
  await page.goto(server.url)
  await page.waitForFunction(()=>document.querySelector('#arena').dataset.ready==='true',null,{polling:100})
  await page.waitForFunction(()=>!document.querySelector('#arena-origin').disabled,null,{polling:100})
  const images=await page.evaluate(()=>[...document.querySelectorAll('img[id^=arena-]')].map(p=>[p.id,p.naturalWidth,p.naturalHeight]))
  assert.ok(images.length>=40)
  assert.ok(!images.some(([name])=>name==='arena-mewtwo'))
  for(const [name,w,h] of images)assert.deepEqual([w,h],[2048,1280],name)
  for(const mode of ['play','shrine','random']){
    if(mode!=='play')await page.click('[data-mode='+mode+']')
    const seen=await page.evaluate(mode=>{
      const names=new Set(),labels=new Set()
      for(let i=0;i<(mode==='play'?610:1050);i++){
        window.tick(window.now+=mode==='play'?100:50)
        if(i%10===0){
          const pets=window.touchProbe()
          if(pets.filter(b=>b.name.includes('mewtwo')).length>1)throw Error('duplicate Mewtwo')
          pets.forEach(b=>names.add(b.name))
          labels.add(document.querySelector('#arena-origin-callout').value)
        }
      }
      return {names:[...names],labels:[...labels]}
    },mode)
    console.log(mode,seen)
    assert.ok(!seen.names.includes('mewtwo'))
    if(mode!=='random'){
      for(const name of ['mega-mewtwo-x','mega-mewtwo-y','hoopa-unbound','mega-latias','mega-latios','palkia','dialga','giratina'])
        assert.ok(seen.names.includes(name),mode+' '+name)
    }
    if(mode==='play')assert.ok(seen.labels.some(label=>label.includes('Hydro Pump')))
    if(mode==='shrine')await page.screenshot({path:'dist/auto-visitors.png'})
  }
  assert.deepEqual(errors,[])
} finally {await browser.close();await server.close()}
