import {clickSummon} from './arena-ui-actions.mjs'
import assert from 'node:assert/strict'
/** Short bottom panels: enlarged pets cast enlarged skills that leave and reach the enlarged bodies. */
export async function checkPanoramaSkills(browser,url){
 const page=await browser.newPage({viewport:{width:1568,height:178}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.addInitScript(()=>{let seed=11;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};window.now=1000;window.requestAnimationFrame=cb=>{window.arenaTick=cb;return 1}})
 const data=()=>page.locator('#arena').evaluate(c=>({...c.dataset})),advance=ms=>page.evaluate(ms=>{for(let i=0;i<ms;i+=50){window.now+=50;window.arenaTick(window.now)}},ms)
 try{
  await page.goto(url+'/arena');await page.waitForFunction(()=>document.querySelector('#arena')?.dataset.ready==='true');await advance(100)
  assert.equal((await data()).layout,'panorama')
  await clickSummon(page,'#arena-kalos');await advance(4000);await clickSummon(page,'#arena-rider');await advance(4000)
  const seen=new Set()
  for(let i=0;i<240&&seen.size<3;i++){
   await advance(250)
   const d=await data()
   if(Number(d.freeCasts)>0&&['projectile','clash','impact'].includes(d.phase)&&!seen.has(d.phase)){seen.add(d.phase);await page.screenshot({path:`dist/arena-panorama-${d.phase}.png`})}
  }
  assert.ok(seen.has('projectile'),`a free skill flies across the short panel (${[...seen]})`)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
/** Short bottom panels: Arceus's descent and Judgment are recorded and replayed around the enlarged pets. */
export async function checkPanoramaArceus(browser,url){
 const page=await browser.newPage({viewport:{width:1568,height:178}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.addInitScript(()=>{let seed=5;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};window.now=1000;window.requestAnimationFrame=cb=>{window.arenaTick=cb;return 1}})
 const data=()=>page.locator('#arena').evaluate(c=>({...c.dataset})),advance=ms=>page.evaluate(ms=>{for(let i=0;i<ms;i+=50){window.now+=50;window.arenaTick(window.now)}},ms)
 try{
  await page.goto(url+'/arena');await page.waitForFunction(()=>document.querySelector('#arena')?.dataset.ready==='true');await advance(100)
  assert.equal((await data()).layout,'panorama')
  await clickSummon(page,'#arena-all')
  const stages=new Set()
  for(let i=0;i<160&&!stages.has('assault');i++){
   await advance(250)
   const stage=(await data()).arceusStage
   if(stage&&!stages.has(stage)){stages.add(stage);if(stage==='awe'||stage==='assault')await page.screenshot({path:`dist/arena-panorama-arceus-${stage}.png`})}
  }
  assert.ok(stages.has('awe')&&stages.has('assault'),`Arceus descends and casts in the short panel (${[...stages]})`)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
