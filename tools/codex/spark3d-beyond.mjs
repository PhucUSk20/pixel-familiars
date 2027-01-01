import assert from 'node:assert/strict'
import {launch,open} from './spark3d-browser.mjs'
const browser=await launch()
try{
  const {page,errors}=await open(browser)
  await page.clock.setFixedTime(new Date(2026,0,12,19,0))
  page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Spark 3D:'))errors.push(m.text().slice(0,220))})
  await page.setViewportSize({width:690,height:500})
  const c=page.locator('#arena-3d')
  const wait=async fn=>{
    try{await page.waitForFunction(fn,null,{timeout:95000})}
    catch(error){await report('failed');console.error(fn.toString());throw error}
  }
  const report=async name=>{
    console.log(name,await c.evaluate(c=>[c.dataset.hero,c.dataset.aboard,c.dataset.vault,c.dataset.ancient,c.dataset.sign]),errors.slice(0,2))
    await page.screenshot({path:'dist/beyond-'+name+'.png'})
  }
  await wait(()=>document.querySelector('#spark-loading')?.dataset.state==='done'&&document.querySelector('#arena-3d')?.dataset.map==='valley')
  await page.waitForTimeout(1200)
  await c.press('p')
  await wait(()=>document.querySelector('#arena-3d').dataset.walk==='eyes')
  await wait(()=>document.querySelector('#arena-3d').dataset.mountain==='true')
  await page.waitForTimeout(2400)
  await report('ready')
  await c.press('b')
  await wait(()=>document.querySelector('#arena-3d').dataset.guided==='true')
  await wait(()=>document.querySelector('#arena-3d').dataset.guided==='false')
  await page.waitForTimeout(950)
  await report('gate')
  assert.equal(await c.getAttribute('data-aboard'),'49')
  await c.press('b')
  await page.waitForTimeout(950)
  await page.keyboard.down('w')
  await wait(()=>document.querySelector('#arena-3d').dataset.vault==='true')
  await wait(()=>document.body.innerText.includes('Awaken the Stone Ancient'))
  await page.keyboard.up('w')
  await report('core')
  await c.press('g')
  await page.waitForTimeout(350)
  await report('awaken')
  await wait(()=>document.querySelector('#arena-3d').dataset.ancient==='omen')
  await c.press('h')
  await wait(()=>document.querySelector('#arena-3d').dataset.sign.startsWith('totality'))
  await wait(()=>document.querySelector('#arena-3d').dataset.ancient==='halo')
  await report('awake')
  assert.equal(await c.getAttribute('data-aboard'),'49')
  await c.press('g')
  await page.waitForTimeout(350)
  await wait(()=>document.querySelector('#arena-3d').dataset.ancient==='sink')
  assert.deepEqual(errors,[])
  console.log('PASS: vault, awakening, eclipse and peaceful return')
}finally{await browser.close()}
