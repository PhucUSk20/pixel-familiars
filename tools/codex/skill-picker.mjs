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
 await select.selectOption('mega-rayquaza')
 await page.getByRole('searchbox').fill('dragon ascent')
 await page.getByLabel('Use only Dragon Ascent').click()
 await page.getByRole('searchbox').fill('')
 await page.locator('#arena-pets').screenshot({path:join(tmpdir(),'spark-skills.png')})
 await page.reload()
 await page.waitForSelector('canvas[data-mode=valley]')
 await page.click('#arena-options')
 await page.click('#arena-pets-menu')
 await open()
 await select.selectOption('mega-rayquaza')
 assert.equal(await page.locator('.skill-row input:checked').count(),1)
 assert.ok(await page.getByRole('checkbox',{name:'Dragon Ascent'}).isChecked())
 const bundle=await build({stdin:{contents:`
   import {RandomWorld} from './extensions/codex/random-world'
   import {islandMoves} from './extensions/codex/island-skills'
   import {skillGroups,playable} from './extensions/codex/skill-choices'
   Object.assign(window,{RandomWorld,islandMoves,skillGroups,playable})
 `,resolveDir:process.cwd()},bundle:true,write:false})
 await page.evaluate(bundle.outputFiles[0].text)
 const stats=await page.evaluate(()=>{
   const w=new window.RandomWorld([])
   const actor={name:'mega-rayquaza',id:'a'}
   for(let i=0;i<12;i++){
     actor.dueling=i%2===0
     const {form,index}=w.social.resolveMove(actor)
     if(window.islandMoves(form)[index].name!=='Dragon Ascent')throw Error('Disabled move selected')
   }
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   const from={x:0,y:30},head={x:40,y:30},to={x:80,y:30},cue={source:from,target:to,body:from,ground:60}
   const names=new Set()
   for(const {forms} of window.skillGroups)for(const {form} of forms){
     const bank=window.playable(form)
     w.setSkills(form,new Set(bank.map(m=>m.name)))
     for(const {name,art,rush} of bank){
       if(names.has(name))continue
       names.add(name)
       ctx.save()
       art.charge(ctx,from,.5,350,cue)
       if(rush)art.rush?.(ctx,head,1,500,cue)
       if(art.area)art.area(ctx,cue,.5,0,500,2050)
       else art.travel({ctx,from,head,to,q:.5,ms:500,cue})
       art.impact?.(ctx,to,.2,700)
       ctx.restore()
     }
   }
   return names.size
 })
 console.log(stats,'unique moves rendered')
 await page.getByRole('button',{name:'Enable all'}).click()
 await select.selectOption('regigigas')
 assert.equal(await page.locator('.skill-row input:checked').count(),5)
 const dialog=page.locator('.skill-preview')
 await page.getByLabel('Preview Crush Grip').click()
 await dialog.waitFor({state:'visible'})
 assert.match(await dialog.innerText(),/Signature.*Unique/)
 await page.waitForTimeout(1650)
 await dialog.getByText('Pause').click()
 await dialog.screenshot({path:join(tmpdir(),'spark-preview.png')})
 await dialog.getByText(/^Next/).click()
 assert.match(await dialog.innerText(),/Hammer Arm/)
 await page.keyboard.press('Escape')
 await dialog.waitFor({state:'hidden'})
 await page.getByLabel('Preview Hyper Beam').click()
 assert.match(await dialog.innerText(),/Top power .*tie/)
 await dialog.getByText('Close').click()
 await page.getByLabel('Use only Crush Grip').click()
 await page.locator('.skills-list').evaluate(el=>el.scrollTop=0)
 await page.locator('#arena-pets').screenshot({path:join(tmpdir(),'spark-badges.png')})
 for(const form of await select.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value))){
   await select.selectOption(form)
   await page.locator('button[aria-label^="Preview "]').first().click()
   await dialog.getByText('Close').click()
 }
 await page.getByRole('button',{name:'‹ Pets'}).click()
 assert.ok(await page.locator('[data-pet="regigigas"]').count())
 assert.deepEqual(errors,[])
}finally{await browser.close();await app.close()}
