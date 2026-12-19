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
   const moves=window.islandMoves(pet.name)
   const rotation=moves.map(()=>w.social.resolveMove(actor).index)
   actor.dueling=true
   const clash=w.social.resolveMove(actor).index
   const canvas=document.createElement('canvas')
   canvas.width=410;canvas.height=5*128
   const c=canvas.getContext('2d')
   c.fillStyle='#192638';c.fillRect(0,0,410,640)
   moves.forEach(({art,name},i)=>{
     c.save();c.translate(0,i*128)
     c.drawImage(image,i*128,0,128,128,0,0,128,128)
     const from={x:94,y:74},to={x:350,y:74},head={x:250,y:74}
     art.charge(c,from,.7,500)
     art.travel({ctx:c,from,head,to,q:.62,ms:500})
     art.impact?.(c,to,.4,500)
     c.fillStyle='white';c.fillText(name,140,116)
     c.restore()
   })
   return {name:pet.name,rotation,clash,land:window.habitat(pet.name),mode:window.movementKind(pet.name),png:canvas.toDataURL().split(',')[1]}
 })
 await writeFile(join(tmpdir(),'spark-regigigas.png'),Buffer.from(result.png,'base64'))
 assert.equal(result.name,'regigigas')
 assert.equal(result.land,'land')
 assert.equal(result.mode,'walk')
 assert.equal(new Set(result.rotation).size,5)
 assert.equal(result.clash,4)
 assert.deepEqual(errors,[])
 console.log('Regigigas spawn, picker, rotation, clash and art passed')
}finally{await browser.close();await app.close()}
