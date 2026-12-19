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
 await page.click('#arena-options')
 await page.click('#arena-pets-menu',{timeout:4000})
 const button=page.locator('[data-pet="regigigas"]')
 assert.match(await button.innerText({timeout:3000}),/Regigigas/)
 await button.click()
 await button.click()
 const bundle=await build({stdin:{contents:`
   import {RandomWorld} from './extensions/codex/random-world'
   import {islandMoves} from './extensions/codex/island-skills'
   import {habitat} from './extensions/codex/garden-motion'
   import {movementKind} from './extensions/codex/world-touch'
   Object.assign(window,{RandomWorld,islandMoves,habitat,movementKind})
 `,resolveDir:process.cwd()},bundle:true,write:false})
 await page.evaluate(bundle.outputFiles[0].text)
 const result=await page.evaluate(()=>{
   const image=document.getElementById('arena-regigigas')
   const w=new window.RandomWorld([image],()=>.4)
   for(let i=0;i<60;i++)w.advance(50)
   const pet=w.pets[0],actor=w.social.actors.get(pet.id)
   const canvas=document.createElement('canvas')
   canvas.width=480;canvas.height=384
   const c=canvas.getContext('2d')
   const sheet=document.createElement('canvas')
   sheet.width=960;sheet.height=600
   const out=sheet.getContext('2d')
   const facing=[]
   const touch={away:new Set(),identify(){},flash(){},paint(ctx,sprite,size){
     facing.push(Math.sign(ctx.getTransform().a))
     ctx.drawImage(sprite,-64*size,-64*size,128*size,128*size)
   }}
   Object.assign(pet,{x:160,y:160,z:0,born:-10000})
   for(const direction of [1,-1]){
     const target={id:'target',name:'test',x:160+direction*78,y:160-direction*78,z:0}
     w.social.sync([pet,target])
     Object.assign(actor,{target:target.id,state:'charge',until:w.clock+120,dueling:false})
     w.pending.set(actor,{form:pet.name,index:0,dueling:false})
     w.social.spells=[];w.social.bursts=[]
     for(let i=0;i<4;i++){
       if(i===1){
         w.social.cast(pet.id,target.id)
         for(let k=0;k<5;k++)w.social.advance(50)
       }
       if(i===2)for(let k=0;k<6;k++)w.social.advance(50)
       if(i===3)for(let k=0;k<7;k++)w.social.advance(50)
       w.clock=w.social.clock
       w.draw(c,480,touch,1)
       out.drawImage(canvas,0,50,480,200,direction===1?0:480,i*200,480,200)
     }
   }
   return {facing,png:sheet.toDataURL().split(',')[1]}
 })
 await writeFile(join(tmpdir(),'spark-grip.png'),Buffer.from(result.png,'base64'))
 console.log(result.facing)
 assert.deepEqual(result.facing,[-1,-1,-1,-1,1,1,1,1])
 assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
