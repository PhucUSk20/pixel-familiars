// The real Spark webview with Demo data only. This fixture never looks at the user's workspace.
import assert from 'node:assert/strict'
import {launch,open} from './spark3d-browser.mjs'
const browser=await launch()
try {
  const {page,errors}=await open(browser,'','')
  await page.setViewportSize({width:840,height:574})
  await page.waitForFunction(()=>Number(document.querySelector('#arena-3d')?.dataset.frames)>2,null,{timeout:120000})
  const base=Date.now()
  const send=states=>page.evaluate(({states,base})=>window.postMessage({type:'spark-work',work:{
    sessions:states.map((state,i)=>({kind:i>=4?'codex':'claude',number:i%4+1,state,
      key:(i+1).toString().padStart(24,'0'),model:i>=4?'GPT-6.3 Astra':'Opus 5.6',effort:i>=4?'medium':'high',
      since:base-[12,2,4,1,3,6][i]*60000,ended:['completed','failed'].includes(state)?base:undefined,pulse:state==='completed'?1:0}))
  }},'*'),{states,base})
  const panel=page.locator('#spark-sessions')
  assert.ok(await panel.isHidden())
  await send(['working','approval','testing','working','failed','idle'])
  await panel.waitFor({state:'visible'})
  await send(['working','approval','testing','completed','failed','idle'])
  await panel.locator('[data-state=completed]').waitFor()
  assert.equal(await panel.locator('li').count(),6)
  assert.equal(await panel.locator('small').last().textContent(),'GPT-6.3 Astra Medium')
  assert.equal(await panel.locator('time').first().textContent(),'12m')
  for(const [i,text] of ['Audio System','Weather','Unit tests','Island','Build','Review'].entries()){
    await panel.locator('.nickname').nth(i).click()
    await panel.locator('input').fill(text)
    if(!i)await send(['working','approval','testing','completed','idle','idle'])
    await panel.locator('input').press('Enter')
  }
  await send(['working','approval','testing','completed','failed','idle'])
  await panel.locator('[data-state=failed]').waitFor()
  await panel.locator('.pin').nth(1).click()
  assert.equal(await panel.locator('.nickname').first().textContent(),'Weather')
  assert.equal(await panel.locator('.nickname').nth(1).textContent(),'Audio System')
  await panel.locator('.pin').first().click()
  await panel.locator('.pin').first().click()
  await panel.locator('summary').focus()
  await panel.locator('summary').evaluate(e=>e.blur())
  await page.evaluate(()=>{
    const demo=document.createElement('div');demo.textContent='Demo · AI Sessions'
    demo.style.cssText='position:absolute;bottom:12px;right:12px;padding:5px 10px;border-radius:7px;color:white;background:#142136;font:12px system-ui;z-index:5'
    document.querySelector('#spark-sessions').parentNode.append(demo)
  })
  const frame=await page.locator('#arena-3d').getAttribute('data-frames')
  await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.frames)>n+1,Number(frame),{timeout:120000})
  await page.screenshot({path:'dist/spark-sessions-demo.png'})
  await page.setViewportSize({width:390,height:660})
  await page.screenshot({path:'dist/spark-sessions-compact.png'})
  await page.setViewportSize({width:308,height:455})
  assert.ok(await panel.evaluate(p=>p.getBoundingClientRect().right<innerWidth-35 && p.scrollWidth<=p.clientWidth+1))
  await panel.locator('summary').click()
  assert.ok(await panel.locator('ul').isHidden())
  await send(['<unknown>'])
  await panel.waitFor({state:'hidden'})
  assert.equal(await page.locator('#arena-3d').evaluate(c=>c.getContext('webgl2').getError()),0)
  assert.deepEqual(errors,[])
  console.log('PASS: Demo session states, WebGL2, compact layout and empty state')
} finally {await browser.close()}
