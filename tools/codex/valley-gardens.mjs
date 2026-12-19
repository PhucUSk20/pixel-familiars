import {chromium} from 'playwright'
import {build} from 'esbuild'
import {startArenaFixture} from './arena-test-server.mjs'
import {existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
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
 await page.evaluate(()=>Promise.all(['valley-image','valley-isles','valley-gardens'].map(id=>document.getElementById(id).decode())))
 const bundle=await build({stdin:{contents:`
   import {LanternValley} from './extensions/codex/lantern-valley'
   window.valleyScene=new LanternValley(document.getElementById('valley-image'))
 `,resolveDir:process.cwd()},bundle:true,write:false})
 await page.evaluate(bundle.outputFiles[0].text)
 for(const [width,height,time] of [[1586,992,33000],[960,600,79000],[958,599,33000],[855,410,79000],[340,570,79000]]){
   const png=await page.evaluate(([w,h,t])=>{
     const canvas=document.createElement('canvas')
     canvas.width=w;canvas.height=h
     const c=canvas.getContext('2d')
     window.valleyScene.draw(c,t)
     return canvas.toDataURL().split(',')[1]
   },[width,height,time])
   await writeFile(join(tmpdir(),'garden-'+width+'.png'),Buffer.from(png,'base64'))
 }
 const lamps=await page.evaluate(()=>{
   const canvas=document.createElement('canvas')
   canvas.width=1586;canvas.height=992
   const c=canvas.getContext('2d',{willReadFrequently:true})
   window.valleyScene.draw(c,33000)
   return [[790,818],[805,830]].map(([x,y])=>c.getImageData(x,y,1,1).data[0])
 })
 console.log('Field lamp red channels',lamps)
 assert.ok(lamps.every(v=>v>190))
 const changes=await page.evaluate(()=>{
   const canvas=document.createElement('canvas')
   canvas.width=1586;canvas.height=992
   const c=canvas.getContext('2d',{willReadFrequently:true})
   const sample=t=>{
     window.valleyScene.draw(c,t)
     return [[185,225,100,80],[110,742,100,80],[1210,65,120,90],[1255,366,16,104]]
       .map(box=>c.getImageData(...box).data)
   }
   const a=sample(79000),b=sample(79400)
   return a.map((pixels,i)=>({
     range:Math.max(...pixels)-Math.min(...pixels),
     changed:pixels.filter((v,j)=>v!==b[i][j]).length
   }))
 })
 for(const item of changes)assert.ok(item.range>130)
 assert.ok(changes[3].changed>100)
 console.log('Island details and moving waterfall passed',changes)
 assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
