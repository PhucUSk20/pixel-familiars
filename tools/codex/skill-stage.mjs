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
 page.setDefaultTimeout(24000)
 const open=()=>page.click('#arena-skills')
 await open()
 const select=page.getByLabel('Pet form')
 assert.equal(await select.locator('option').count(),47)
 const bundle=await build({stdin:{contents:`
   import {skillGroups,playable,skillTags,SkillChoices} from './extensions/codex/skill-choices'
   import {previewSkill} from './extensions/codex/skill-preview'
   import {RandomWorld} from './extensions/codex/random-world'
   Object.assign(window,{skillGroups,playable,skillTags,SkillChoices,previewSkill,RandomWorld})
 `,resolveDir:process.cwd()},bundle:true,write:false})
 await page.evaluate(bundle.outputFiles[0].text)
 const result=await page.evaluate(()=>{
   const w=new window.RandomWorld([])
   const canvas=document.createElement('canvas')
   canvas.width=960;canvas.height=224*4
   const out=canvas.getContext('2d')
   const featured=['mega-rayquaza','arceus','necrozma-ultra','giratina','kyurem-white','primal-groudon','palkia','dialga']
   const panel=document.getElementById('arena-pets')
   const raf=window.requestAnimationFrame
   const oldNow=performance.now
   let next
   performance.now=()=>0
   window.requestAnimationFrame=fn=>{next=fn;return 0}
   let n=0
   const areas=[]
   try{
    for(const {forms} of window.skillGroups)for(const {form,label} of forms){
      const bank=window.playable(form)
      if(!bank.length||!window.skillTags(form,bank[0]).includes('Ultimate'))throw Error(form)
      let basic=false
      for(const [index,m] of bank.entries()){
        const tags=window.skillTags(form,m)
        if(!tags.includes('Signature'))basic=true
        else if(basic)throw Error('Order '+form)
        if(m.art.area)areas.push(m.name)
        window.previewSkill(panel,w,form,label,index)
        const dlg=panel.querySelector('dialog[open]')
        for(const t of [360,745,1040,1260,1450,1680,1980]){
          next(t)
          const i=featured.indexOf(form)
          if(!index&&i>=0&&t===1260)out.drawImage(dlg.querySelector('canvas'),i%2*480,Math.floor(i/2)*224)
        }
        dlg.close();dlg.remove();n++
      }
    }
   }finally{window.requestAnimationFrame=raf;performance.now=oldNow}
   return {n,areas,png:canvas.toDataURL().split(',')[1]}
 })
 await writeFile(join(tmpdir(),'spark-ultimate.png'),Buffer.from(result.png,'base64'))
 console.log(result.n,'previews',result.areas)
 if(process.env.SPARK_REEL){
   const {mkdir}=await import('node:fs/promises')
   const folder=join(tmpdir(),'spark-reel33')
   await mkdir(folder,{recursive:true})
   await page.evaluate(()=>{
     const forms=['mega-rayquaza','arceus','necrozma-ultra','giratina','kyurem-white','primal-groudon','palkia','dialga']
     const panel=document.getElementById('arena-pets')
     const w=new window.RandomWorld([])
     const canvas=document.createElement('canvas')
     canvas.width=960;canvas.height=520
     const c=canvas.getContext('2d')
     const raf=window.requestAnimationFrame,oldNow=performance.now
     let next
     window.reel=(group,t)=>{
       performance.now=()=>0
       window.requestAnimationFrame=fn=>{next=fn;return 0}
       try{
         for(let i=0;i<4;i++){
           const form=forms[group*4+i],move=window.playable(form)[0]
           window.previewSkill(panel,w,form,form,0)
           const dlg=panel.querySelector('dialog[open]')
           next(t)
           const x=i%2*480,y=Math.floor(i/2)*260
           c.fillStyle='#0b1520';c.fillRect(x,y,480,260)
           c.fillStyle='#efd996';c.font='bold 15px sans-serif'
           c.fillText(move.name,x+18,y+24)
           c.drawImage(dlg.querySelector('canvas'),x,y+36)
           dlg.close();dlg.remove()
         }
         return canvas.toDataURL().split(',')[1]
       }finally{window.requestAnimationFrame=raf;performance.now=oldNow}
     }
   })
   for(let i=0;i<116;i++){
     const data=await page.evaluate(i=>window.reel(Math.floor(i/58),i%58*50),i)
     await writeFile(join(folder,i+'.png'),Buffer.from(data,'base64'))
   }
 }
 await select.selectOption('regigigas')
 await page.getByLabel('Use only Crush Grip').click()
 await page.getByLabel('Preview Crush Grip').click()
 assert.match(await page.locator('.skill-preview').innerText(),/Giratina and the Sky Warrior/)
 await page.keyboard.press('Escape')
 await page.getByRole('button',{name:'Enable all'}).click()
 await page.locator('#arena-pets').screenshot({path:join(tmpdir(),'spark-tiers.png')})
 assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
