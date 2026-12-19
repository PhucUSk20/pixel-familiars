import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {startArenaFixture} from './arena-test-server.mjs'

const {outputFiles}=await build({stdin:{contents:`
import {LanternValley} from './extensions/codex/lantern-valley'
window.scene=new LanternValley(document.querySelector('#valley-image'))
`,resolveDir:process.cwd()},bundle:true,write:false})
const app=await startArenaFixture()
const executablePath=process.env.PIXEL_PET_BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(app.url)
  await page.waitForSelector('canvas[data-mode=shrine]')
  await page.click('#arena-options')
  await page.click('[data-mode=valley]')
  await page.waitForSelector('canvas[data-mode=valley]')
  await page.evaluate(()=>document.querySelector('#valley-image').decode())
  await page.evaluate(outputFiles[0].text)
  const result=await page.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=1586;canvas.height=992
    const c=canvas.getContext('2d',{willReadFrequently:true})
    const sample=(t,x,y,w=10,h=10)=>{
      window.scene.draw(c,t)
      return c.getImageData(x,y,w,h).data
    }
    const red=(t,x,y)=>sample(t,x,y)[0]
    const changed=(x,y,w,h)=>{
      const a=sample(900,x,y,w,h),b=sample(1700,x,y,w,h)
      return a.filter((v,i)=>v!==b[i]).length
    }
    const stats={sky:[red(0,0,0),red(33000,0,0)],door:[red(33000,612,231),red(33000,590,231)],
      pulse:[red(3000,635,236),red(3800,635,236)],tree:changed(540,100,60,36),
      flag:changed(656,224,22,38),falls:changed(394,412,20,22)}
    let seed=23
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const pets=[]
    for(let i=0;i<9;i++)pets.push(window.scene.destination('land',random,pets))
    const points=pets.map(p=>window.scene.actor(p))
    const span=k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))
    stats.spread=[span('x'),span('y')]
    stats.gap=Math.min(...points.flatMap((p,i)=>points.slice(i+1).map(q=>Math.hypot(q.x-p.x,q.y-p.y))))
    return stats
  })
  console.log(result)
  assert.ok(result.spread[0]>750&&result.spread[1]>280&&result.gap>90)
  assert.ok(result.sky[0]>result.sky[1]*2)
  assert.ok(result.door[0]>result.door[1])
  assert.ok(result.pulse[1]>result.pulse[0]+50)
  for(const count of [result.tree,result.flag,result.falls])assert.ok(count>50)
  if(process.env.SPARK_CAPTURE){
    const {writeFile}=await import('node:fs/promises')
    for(const t of [0,33000,40700]){
      const png=await page.evaluate(t=>{
        const c=document.createElement('canvas')
        c.width=940;c.height=588
        window.scene.draw(c.getContext('2d'),t)
        return c.toDataURL().split(',')[1]
      },t)
      await writeFile(join(tmpdir(),'spark-'+t+'.png'),Buffer.from(png,'base64'))
    }
  }
  await page.waitForFunction(()=>+document.querySelector('canvas').dataset.randomCount>=4)
  for(const [width,height] of [[340,610],[920,426],[1440,970]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>+document.querySelector('canvas').dataset.worldWidth===w,width)
    const canvas=page.locator('canvas').first()
    assert.ok(await canvas.evaluate(c=>c.height===+c.dataset.worldHeight))
    if(process.env.SPARK_CAPTURE)await canvas.screenshot({path:join(tmpdir(),'spark-live-'+width+'.png')})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
