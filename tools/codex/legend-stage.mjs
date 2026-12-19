import {chromium} from 'playwright'
import {build} from 'esbuild'
import {startArenaFixture} from './arena-test-server.mjs'
import {existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const combat=!!process.env.SPARK_COMBAT
const eclipse=!!process.env.SPARK_ECLIPSE
const signature=!!process.env.SPARK_SIGNATURE
const terrain=!!process.env.SPARK_TERRAIN
const cinema=!!process.env.SPARK_CINEMA
const dragons=!!process.env.SPARK_DRAGONS
const surge=!!process.env.SPARK_SURGE
const blade=!!process.env.SPARK_BLADE
const samples=blade?[
 ['primal-kyogre',0,'Origin Pulse'],['lugia',1,'Aeroblast (Anime)'],['zacian-crowned',0,'Behemoth Blade'],['zamazenta-crowned',0,'Behemoth Bash']
]:surge?[
 ['primal-kyogre',0,'Origin Pulse'],['mega-rayquaza',0,'Dragon Ascent'],['lugia',1,'Aeroblast (Anime)'],['lugia',0,'Aeroblast']
]:dragons?[
 ['reshiram',1,'Fusion Flare'],['reshiram',0,'Blue Flare'],['zekrom',1,'Fusion Bolt'],['zekrom',0,'Bolt Strike'],
 ['kyurem-white',1,'Ice Burn (Anime)'],['kyurem-black',1,'Freeze Shock (Anime)'],['zygarde-complete',1,'Thousand Arrows'],['mega-zygarde-complete',1,'Thousand Arrows']
]:cinema?[
 ['mega-mewtwo-x',0,'Psystrike'],['mega-mewtwo-y',0,'Psystrike'],['mega-mewtwo-x',1,'Psystrike (Anime)'],['lugia',1,'Aeroblast (Anime)'],
 ['ho-oh',0,'Sacred Fire'],['mega-rayquaza',0,'Dragon Ascent'],['primal-kyogre',0,'Origin Pulse'],['primal-groudon',0,'Precipice Blades']
]:terrain?[
 ['zygarde-complete',1,'Thousand Arrows'],['zygarde-complete',2,'Thousand Waves'],['zygarde-complete',3,'Land\u2019s Wrath'],['zamazenta-crowned',0,'Behemoth Bash'],
 ['zacian-crowned',0,'Behemoth Blade'],['regigigas',0,'Crush Grip'],['mega-mewtwo-x',2,'Aura Sphere'],['mega-mewtwo-x',3,'Shadow Ball'],
 ['koraidon',2,'Tera Blast'],['reshiram',2,'Dragon Pulse'],['primal-kyogre',1,'Hydro Pump'],['zacian-crowned',2,'Hyper Beam']
]:signature?[
 ['xerneas',0,'Geomancy'],['yveltal',0,'Oblivion Wing'],['hoopa-unbound',0,'Hyperspace Fury'],['mega-zygarde-complete',0,'Nihil Light'],
 ['zacian-crowned',0,'Behemoth Blade'],['xerneas',0,'Geomancy'],['yveltal',0,'Oblivion Wing'],['mega-zygarde-complete',0,'Nihil Light']
]:eclipse?[
 ['zacian-crowned',0,'Behemoth Blade'],['zamazenta-crowned',0,'Behemoth Bash'],['koraidon',0,'Collision Course'],['miraidon',0,'Electro Drift'],
 ['solgaleo',0,'Sunsteel Strike'],['lunala',0,'Moongeist Beam'],['necrozma-normal',0,'Prismatic Laser'],['necrozma-dusk',0,'Sunsteel Strike']
]:combat?[
 ['zacian-crowned',0,'Behemoth Blade'],['zamazenta-crowned',0,'Behemoth Bash'],['koraidon',0,'Collision Course'],['miraidon',0,'Electro Drift'],
 ['terapagos-stellar',0,'Tera Starstorm'],['eternatus',0,'Dynamax Cannon'],['eternatus-eternamax',0,'Eternabeam'],['koraidon',2,'Tera Blast'],
 ['mega-mewtwo-x',2,'Aura Sphere'],['mega-mewtwo-x',3,'Shadow Ball'],['kyurem',1,'Ice Beam'],['reshiram',3,'Flamethrower'],
 ['primal-kyogre',1,'Hydro Pump'],['miraidon',1,'Thunderbolt'],['zacian-crowned',2,'Hyper Beam'],['reshiram',2,'Dragon Pulse']
]:['necrozma-ultra','arceus','giratina','zygarde-complete','eternatus-eternamax','lugia','palkia','dialga'].map((form,i)=>[form,0,['Light That Burns the Sky','Judgment','Shadow Force','Core Enforcer','Eternabeam','Aeroblast','Spacial Rend','Roar of Time'][i]])
const app=await startArenaFixture()
const executablePath=process.env.PIXEL_PET_BROWSER || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath})
try{
 const page=await browser.newPage()
 const errors=[];page.on('response',r=>{if(r.status()>=400)console.warn(r.status(),r.url())})
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(app.url)
 await page.waitForSelector('canvas[data-mode=valley]')
 await page.evaluate(()=>Promise.all(['valley-image','valley-isles','valley-gardens'].map(id=>document.getElementById(id).decode())))
 await page.click('#arena-options')
 await page.waitForSelector('body[data-settings=true] #arena-skills')
 page.setDefaultTimeout(24000)
 const open=()=>page.click('#arena-skills')
 await open()
 const select=page.getByLabel('Pet form')
 assert.equal(await select.locator('option').count(),47)
 const bundle=await build({stdin:{contents:`
   import {skillGroups,playable,skillTags,SkillChoices} from './extensions/codex/skill-choices'
   import {previewSkill} from './extensions/codex/skill-preview'
   import {RandomWorld} from './extensions/codex/random-world'
   import {spriteScaleX} from './extensions/codex/skill-stage'
   Object.assign(window,{spriteScaleX,skillGroups,playable,skillTags,SkillChoices,previewSkill,RandomWorld})
 `,resolveDir:process.cwd()},bundle:true,write:false})
 await page.evaluate(bundle.outputFiles[0].text)
 await page.evaluate(samples=>{window.samples=samples},samples)
 const result=await page.evaluate(()=>{
   const w=new window.RandomWorld([])
   const canvas=document.createElement('canvas')
   canvas.width=960;canvas.height=224*window.samples.length/2
   const out=canvas.getContext('2d')
   const featured=window.samples
   const terrain=featured[0][0]==='zygarde-complete'
   const panel=document.getElementById('arena-pets')
   const raf=window.requestAnimationFrame
   const oldNow=performance.now
   let next
   performance.now=()=>0
   window.requestAnimationFrame=fn=>{next=fn;return 0}
   let n=0
   const areas=[]
   for(const direction of [-1,1]){
     if(window.spriteScaleX('zacian-crowned',direction)!==direction||
        window.spriteScaleX('zamazenta-crowned',direction)!==-direction)throw Error('Atlas facing')
   }
   for(const id of ['mega-mewtwo-x','mega-mewtwo-y','lugia','kyurem-white','kyurem-black']){
     const [main,alt]=window.playable(id)
     if(alt.name!==main.name+' (Anime)'||main.data!==alt.data||main.art===alt.art||!window.skillTags(id,alt).includes('Unique'))throw Error(id)
   }
   const social=w.social
   social.sync(['a','b','c'].map((id,i)=>({id,name:'arceus',x:50+i*90,y:80})))
   social.resolveMove=()=>({form:'arceus',index:0,flight:1200,strength:1})
   social.cast('a','c')
   for(let i=0;i<23;i++)social.advance(50)
   if(social.spells.length!==1||social.recoils.size)throw Error('Early contact')
   social.advance(50)
   if(!social.recoils.has('c')||social.recoils.has('b'))throw Error('Wrong target')
   for(const [form,index,name] of featured)if(window.playable(form)[index]?.name!==name)throw Error(name)
   try{
    for(const {forms} of window.skillGroups)for(const {form,label} of forms){
      const bank=window.playable(form)
      if(form==='necrozma-dawn'&&bank[0].name!=='Moongeist Beam')throw Error(form)
      if(!bank.length||!window.skillTags(form,bank[0]).includes('Ultimate'))throw Error(form)
      let basic=false
      for(const [index,m] of bank.entries()){
        const tags=window.skillTags(form,m)
        if(!tags.includes('Signature'))basic=true
        else if(basic)throw Error('Order '+form)
        if(m.art.area)areas.push(m.name)
        window.previewSkill(panel,w,form,label,index)
        const dlg=panel.querySelector('dialog[open]')
        for(const t of [360,745,1040,1260,1520,1450,1800,2110,2520]){
          next(t)
          const i=featured.findIndex(([f,j])=>form===f&&index===j)
          if(i>=0&&t===(m.name==='Geomancy'?360:terrain&&i>=6?1260:1520))out.drawImage(dlg.querySelector('canvas'),i%2*480,Math.floor(i/2)*224)
        }
        dlg.close();dlg.remove();n++
      }
    }
   }finally{window.requestAnimationFrame=raf;performance.now=oldNow}
   return {n,areas,png:canvas.toDataURL().split(',')[1]}
 })
 await writeFile(join(tmpdir(),blade?'spark-blade.png':surge?'spark-surge.png':dragons?'spark-dragons.png':cinema?'spark-cinema.png':terrain?'spark-terrain.png':signature?'spark-signatures.png':eclipse?'spark-eclipse.png':combat?'spark-combat.png':'spark-fusion.png'),Buffer.from(result.png,'base64'))
 console.log(result.n,'previews',result.areas)
 if(process.env.SPARK_REEL){
   const {mkdir}=await import('node:fs/promises')
   const folder=join(tmpdir(),blade?'spark-reel44':surge?'spark-reel43':dragons?'spark-reel42':cinema?'spark-reel41':terrain?'spark-reel40':signature?'spark-reel39':eclipse?'spark-reel38':combat?'spark-reel37':'spark-reel35')
   await mkdir(folder,{recursive:true})
   await page.evaluate(()=>{
     const forms=window.samples
     const panel=document.getElementById('arena-pets')
     const w=new window.RandomWorld([])
     const canvas=document.createElement('canvas')
     canvas.width=960;canvas.height=520
     const c=canvas.getContext('2d')
     const valley=document.getElementById('valley-image')
     const scene=document.createElement('canvas')
     scene.width=960;scene.height=896
     const view=scene.getContext('2d')
     forms.slice(0,8).forEach(([form,index],i)=>{
       const x=i%2*480,y=Math.floor(i/2)*224
       view.save();view.translate(x,y);view.beginPath();view.rect(0,0,480,224);view.clip()
       view.drawImage(valley,-260,-160,1000,640)
       const from={x:106,y:124},to={x:362,y:125},q=.77
       const art=window.playable(form)[index].art,cue={body:{x:82,y:125},source:from,target:to,ground:169}
       if(art.area)art.area(view,cue,q,0,1624,q*4100)
       else art.travel({ctx:view,from,to,q,ms:1624,head:{x:106+256*q,y:125},cue})
       view.restore()
     })
     window.valleySample=scene.toDataURL().split(',')[1]
     const raf=window.requestAnimationFrame,oldNow=performance.now
     let next
     window.reel=(group,t)=>{
       performance.now=()=>0
       window.requestAnimationFrame=fn=>{next=fn;return 0}
       try{
         for(let i=0;i<4;i++){
           const [form,index]=forms[group*4+i],move=window.playable(form)[index]
           window.previewSkill(panel,w,form,form,index)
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
   await writeFile(join(tmpdir(),'fusion-valley.png'),Buffer.from(await page.evaluate(()=>window.valleySample),'base64'))
   for(let i=0;i<samples.length/4*66;i++){
     const data=await page.evaluate(i=>window.reel(Math.floor(i/66),i%66*50),i)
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
