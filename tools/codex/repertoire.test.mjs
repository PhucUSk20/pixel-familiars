import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {build} from 'esbuild'
import {startArenaFixture} from './arena-test-server.mjs'

const browser=await chromium.launch({headless:true,executablePath:process.env.PIXEL_PET_BROWSER||
  ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)})
const server=await startArenaFixture()
try{
  const page=await browser.newPage({viewport:{width:920,height:660}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const probe=await build({stdin:{contents:`
    import {islandMoves} from './extensions/codex/island-skills'
    import {FORM_DATA} from './extensions/codex/arena-move-data'
    window.probe=()=>{
      const canvas=document.createElement('canvas');canvas.width=320;canvas.height=260
      const ctx=canvas.getContext('2d')
      const from={x:80,y:150},to={x:220,y:150},head={x:150,y:150}
      const cue={body:from,source:from,target:to,ground:210}
      let count=0
      const unique=new Set()
      for(const name of Object.keys(FORM_DATA))for(const move of islandMoves(name)){
        count++
        if(unique.has(move.art))continue
        unique.add(move.art)
        ctx.clearRect(0,0,320,260);ctx.save()
        move.art.charge(ctx,from,.75,700,cue)
        move.art.travel({ctx,from,to,head,q:.5,ms:1200,cue})
        move.art.rush?.(ctx,head,1,1200,cue)
        move.art.area?.(ctx,cue,.8,0,1200,2900)
        move.art.impact?.(ctx,to,.25,1500,cue)
        ctx.restore()
        if(!ctx.getImageData(0,0,320,260).data.some(n=>n))throw Error(name+' '+move.name)
      }
      return {count,unique:unique.size}
    }`,resolveDir:process.cwd(),loader:'ts'},platform:'browser',bundle:true,write:false})
  await page.addScriptTag({content:probe.outputFiles[0].text})
  const result=await page.evaluate(()=>window.probe())
  console.log(result);assert.equal(result.count,4112)
  await page.addInitScript(()=>{
    let seed=923
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    window.now=100
    window.requestAnimationFrame=cb=>{window.step=cb;return 1}
  })
  await page.goto(server.url)
  await page.waitForFunction(()=>document.querySelector('#arena').dataset.ready==='true',null,{polling:100})
  const run=async(frames,dt)=>page.evaluate(({frames,dt})=>{
    const labels=new Set(),names=new Set()
    for(let i=0;i<frames;i++){
      window.step(window.now+=dt)
      if(i%20===0)window.touchProbe().forEach(b=>names.add(b.name))
      const label=document.querySelector('#arena-origin-callout')
      if(!label.hidden)labels.add(label.value)
    }
    return {labels:[...labels],names:[...names]}
  },{frames,dt})
  const auto=await run(250,100)
  assert.ok(auto.names.includes('hoopa-unbound'))
  await page.locator('[data-mode=shrine]').click()
  const island=await run(3300,50)
  console.log(island.names,island.labels.length)
  assert.ok(island.labels.length>15)
  assert.ok(island.names.some(n=>['deoxys-defense','deoxys-attack','kyurem-white','necrozma-dusk','mega-zygarde-complete','eternatus-eternamax'].includes(n)))
  assert.ok(!island.names.includes('mewtwo'))
  await page.screenshot({path:'dist/repertoire.png'})
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
