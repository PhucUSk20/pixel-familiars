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
  const canvas=page.locator('#arena')
  let captured=false
  const counts=new Set();const moves=new Set()
  for(let i=0;i<150;i++){
    const labels=await advance(8)
    for(const label of labels)if(/^\d vs \d/.test(label)){
      moves.add(label);counts.add(label.slice(0,6))
      if(!captured&&/^[2-9] vs 1|^1 vs [2-9]/.test(label)){
        captured=true
        const frames=await page.evaluate(()=>{
          const c=document.querySelector('#arena')
          const images=[]
          for(let k=0;k<85;k++){
            images.push(c.toDataURL().split(',')[1])
            window.step(window.now+=50)
          }
          return images
        })
        const {writeFile}=await import('node:fs/promises')
        await Promise.all(frames.map((frame,k)=>writeFile('dist/straight-'+k+'.png',Buffer.from(frame,'base64'))))
      }
    }
  }
  console.log(moves,counts,await canvas.getAttribute('data-team-hits'))
  assert.equal(await mode(),'shrine')
  assert.ok(captured&&Number(await canvas.getAttribute('data-team-hits'))>0)
  await page.setViewportSize({width:356,height:605})
  await advance(22)
  await page.screenshot({path:'dist/straight-narrow.png'})
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
