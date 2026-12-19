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
   import {SocialWorld} from './extensions/codex/social-world'
   import {RandomWorld} from './extensions/codex/random-world'
   import * as breeze from './extensions/codex/valley-breeze'
   Object.assign(window,{SocialWorld,RandomWorld,breeze})
   window.valleyScene=new LanternValley(document.getElementById('valley-image'))
 `,resolveDir:process.cwd()},bundle:true,write:false})
 await page.evaluate(bundle.outputFiles[0].text)
 for(const [width,height,time] of [[1585,991,4560],[1586,992,33000],[960,600,79000],[958,599,33000],[855,410,79000],[340,570,79000]]){
   const png=await page.evaluate(([w,h,t])=>{
     const canvas=document.createElement('canvas')
     canvas.width=w;canvas.height=h
     const c=canvas.getContext('2d')
     window.valleyScene.draw(c,t)
     return canvas.toDataURL().split(',')[1]
   },[width,height,time])
   await writeFile(join(tmpdir(),'life-'+width+'.png'),Buffer.from(png,'base64'))
 }
 const result=await page.evaluate(()=>{
   const world=new window.RandomWorld([],()=>0)
   world.valley=window.valleyScene
   const slots=[]
   for(let i=0;i<3;i++){
     const terrace=world.vacantTerrace('groudon')
     if(!terrace)break
     const {isle,u,v}=terrace
     const point=world.valley.landing(isle,u,v)
     if(!Number.isFinite(point?.x+point?.y))throw Error('No landing')
     slots.push(isle)
     world.pets.push({terrace})
   }
   function shoot(support){
     const s=new window.SocialWorld(()=>.5)
     s.sync([{id:'a',name:'groudon',x:0,y:0},{id:'b',name:'mew',x:70,y:0}])
     s.resolveMove=()=>({form:'groudon',index:0,support,strength:1,power:90})
     const target=s.actors.get('b')
     s.cast('a','b')
     for(let i=0;i<14;i++){target.y+=4;s.advance(50)}
     return [s.recoils.has('b'),target.reaction>0,s.recoils.has('a')]
   }
   const canvas=document.createElement('canvas')
   canvas.width=1586;canvas.height=992
   const c=canvas.getContext('2d',{willReadFrequently:true})
   const counts=[]
   for(const [effect,n] of [['grass',4],['foliage',3],['miniShrine',1]]){
     for(let i=0;i<n;i++){
       const sample=t=>{
         c.clearRect(0,0,canvas.width,canvas.height)
         window.breeze[effect](c,t,i)
         return c.getImageData(0,0,canvas.width,canvas.height).data
       }
       const a=sample(3.2),b=sample(4.8)
       let changed=0
       for(let j=3;j<a.length;j+=4)if(a[j]!==b[j])changed++
       counts.push(changed)
     }
   }
   return {slots,hit:shoot(false),support:shoot(true),counts}
 })
 console.log(result)
 assert.deepEqual(result.slots,[0,2])
 assert.deepEqual(result.hit,[true,true,false])
 assert.deepEqual(result.support,[false,false,false])
 assert.ok(result.counts.every(n=>n>100))
 assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
