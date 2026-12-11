import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {startArenaFixture} from './arena-test-server.mjs'
export async function checkWorldTouch(browser,url){
 const page=await browser.newPage({viewport:{width:1100,height:620}}),errors=[];page.on('pageerror',error=>errors.push(String(error)))
 await page.addInitScript(()=>{window.messages=[];window.acquireVsCodeApi=()=>({postMessage:m=>window.messages.push(m)});window.now=1000;window.requestAnimationFrame=cb=>{window.touchTick=cb;return 1}})
 const advance=ms=>page.evaluate(ms=>{for(let i=0;i<ms;i+=50){window.now+=50;window.touchTick(window.now)}},ms)
 try{
  await page.goto(url);await page.waitForFunction(()=>document.querySelector('#arena')?.dataset.ready==='true');await advance(200)
  await page.locator('button[data-mode=rest]').click();await advance(1000)
  const point=async id=>(await page.evaluate(()=>window.touchProbe())).find(p=>p.id===id)
  const ray=await point('rayquaza');assert.ok(ray);await page.mouse.click(ray.x,ray.y);assert.ok((await page.evaluate(()=>window.touchEffects())).includes('wind'))
  await advance(500);await page.mouse.move(ray.x,ray.y);await page.mouse.down();await page.mouse.move(ray.x+18,ray.y+3,{steps:8});await page.mouse.up()
  const text=await page.locator('#arena-interaction').textContent();assert.match(text,/rayquaza/)
  for(const id of ['groudon','kyogre','deoxys']){const p=await point(id);assert.ok(p,id);await page.mouse.click(p.x,p.y);await advance(200)}
  assert.equal((await page.evaluate(()=>window.messages)).length,1,'Touch stays local and sends no host/model requests')
  // Ground and water use the actual letterboxed camera, not the CSS canvas width.
  const surface=await page.locator('#arena').evaluate(c=>{const r=c.getBoundingClientRect(),h=384,s=Math.min(r.width/480,r.height/h),w=Number(c.dataset.worldWidth);return{x:r.left+(r.width-w*s)/2,y:r.top+(r.height-h*s)/2+(h-12)*s,scale:s,width:w}})
  await page.mouse.click(surface.x+surface.width*.08*surface.scale,surface.y);assert.ok((await page.evaluate(()=>window.touchEffects())).includes('ripple'))
  await page.mouse.click(surface.x+surface.width*.85*surface.scale,surface.y);assert.ok((await page.evaluate(()=>window.touchEffects())).includes('dust'))
  for(const zoom of [50,150]){
   await page.locator('#arena-zoom-reset').click();const button=zoom===50?'#arena-zoom-out':'#arena-zoom-in';for(let i=0;i<5;i++)await page.locator(button).click()
   await page.evaluate(()=>window.forceTouchDirection(true));await advance(200);const p=await point('rayquaza');await page.mouse.click(p.x,p.y);assert.match(await page.locator('#arena-interaction').textContent(),/rayquaza/)
  }
  await page.locator('#arena-zoom-reset').click();await advance(200)
  await page.locator('#arena-desktop').click();const p=await point('rayquaza');await page.mouse.click(p.x,p.y)
  const messages=await page.evaluate(()=>window.messages),transfer=messages.find(m=>m.type==='desktop-transfer');assert.ok(transfer?.pet.frames.length);assert.equal(transfer.pet.id,'rayquaza');assert.equal(transfer.pet.mask.length,1024)
  const before=await page.locator('#arena').getAttribute('data-elapsed')
  await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-state',ids:['rayquaza']}})));await advance(1600)
  assert.ok(Number(await page.locator('#arena').getAttribute('data-elapsed'))>Number(before),'Arena keeps running during a desktop visit')
  await page.locator('#arena-desktop').click();assert.equal((await page.evaluate(()=>window.messages.at(-1))).type,'desktop-return-all')
  await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-state',ids:[]}})));await advance(1200)
  assert.equal(await page.locator('button[data-mode=play]').isEnabled(),true)
  await page.screenshot({path:'dist/world-touch.png'})
  for(const size of [{width:240,height:350},{width:1600,height:180},{width:1374,height:289}]){
   await page.setViewportSize(size);await advance(200)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const p=await point('rayquaza');await page.mouse.click(p.x,p.y)
   assert.match(await page.locator('#arena-interaction').textContent(),/rayquaza/)
   const stage=await page.locator('#arena').boundingBox()
   const wide = size.width > size.height
   assert.equal(await page.locator('#arena').getAttribute('data-layout'),wide?'panorama':'stage')
   if(!wide)continue
   assert.ok(stage.height>size.height*.55,'The stage occupies most of a short panel')
   const lineup=await page.evaluate(()=>window.touchProbe())
   assert.equal(lineup.length,4)
   assert.ok(Math.max(...lineup.map(p=>p.centerX))-Math.min(...lineup.map(p=>p.centerX))>stage.width*.65)
   const hudRows=await page.locator('#arena-hud > [data-provider]').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().y+el.getBoundingClientRect().height/2))
   assert.equal(hudRows.length,3)
   assert.ok(Math.max(...hudRows)-Math.min(...hudRows)<2,'Codex, Claude and Context share one HUD row')
   await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(p.x+35,p.y+12,{steps:5});await advance(100)
   assert.match(await page.locator('#arena-interaction').textContent(),/Drag to the edge/)
   await page.mouse.up()
   assert.equal(await page.evaluate(()=>window.messages.filter(m=>m.type==='desktop-transfer').length),1,'Releasing in panorama keeps the pet in the stage')
  }
  await page.evaluate(() => {
   document.querySelector('#arena-interaction').textContent=''
   window.dispatchEvent(new MessageEvent('message',{data:{type:'arena-usage',usage:{active:{hp:89,label:'Claude Code'},codex:{mp:13,st:87},claude:{mp:58,st:80},claudeEnabled:true}}}))
  })
  await advance(1700)
  await page.screenshot({path:'dist/spark-arena-panorama.png'})
  assert.equal(await page.locator('#arena').getAttribute('data-panorama-focus'),'1.00','a calm panorama keeps the enlarged lineup')
  await page.locator('button[data-mode=duel]').click();await advance(2500)
  assert.ok(Number(await page.locator('#arena').getAttribute('data-panorama-focus'))<.05,'skills return pets to their scene positions so effects stay attached')
  await page.screenshot({path:'dist/spark-arena-panorama-duel.png'})
  await page.locator('button[data-mode=rest]').click();await advance(3000)
  assert.equal(await page.locator('#arena').getAttribute('data-panorama-focus'),'1.00','the lineup returns once the stage is calm')
  await page.setViewportSize({width:430,height:620});await advance(200)
  assert.equal(await page.locator('#arena-desktop').evaluate(el=>getComputedStyle(el).fontSize==='0px'),false,'Desktop label stays visible in a narrow panel')
  const dragPoint=await point('rayquaza'),count=await page.evaluate(()=>window.messages.filter(m=>m.type==='desktop-transfer').length)
  await page.mouse.move(dragPoint.x,dragPoint.y);await page.mouse.down();await page.mouse.move(dragPoint.x+35,dragPoint.y+20,{steps:5});await advance(100)
  assert.match(await page.locator('#arena-interaction').textContent(),/Drag to the edge/)
  await page.locator('#arena').dispatchEvent('pointerup',{pointerId:999,pointerType:'touch'})
  await page.mouse.move(dragPoint.x+40,dragPoint.y+20);assert.match(await page.locator('#arena-interaction').textContent(),/Drag to the edge/,'another pointer cannot cancel an active drag')
  await page.screenshot({path:'dist/arena-drag-preview.png'})
  await page.mouse.up();assert.equal(await page.evaluate(()=>window.messages.filter(m=>m.type==='desktop-transfer').length),count,'release inside cancels the desktop drag')
  const edge=await page.locator('#arena').boundingBox(),again=await point('rayquaza')
  await page.mouse.move(again.x,again.y);await page.mouse.down();await page.mouse.move(edge.x+edge.width-3,again.y,{steps:12});await page.mouse.up()
  assert.equal(await page.evaluate(()=>window.messages.filter(m=>m.type==='desktop-transfer').length),count+1,'drag to edge sends pet without toggling Desktop')
  await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-error',message:'Test startup failure'}})));await advance(100)
  assert.equal(await page.locator('button[data-mode=play]').isEnabled(),true,'failed desktop drag retains Arena ownership')
  const retry=await point('rayquaza');await page.mouse.move(retry.x,retry.y);await page.mouse.down();await page.mouse.move(edge.x+edge.width+15,retry.y,{steps:12});await page.mouse.up()
  assert.equal(await page.evaluate(()=>window.messages.filter(m=>m.type==='desktop-transfer').length),count+2,'pointer capture supports crossing the canvas boundary')
  await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-state',ids:['rayquaza']}})));await advance(1000)
  assert.equal(await page.locator('#arena-desktop').textContent(),'Return (1)')
  await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{data:{type:'desktop-state',ids:[]}})));await advance(1000)
  assert.deepEqual(errors,[]);console.log('PASS: pet strokes, four personalities, water/land, mirrored 50–150% bodies, local-only interactions, portal export, acknowledged departure, preserved encounters, return, direct drag-out, cancel/retry and narrow Desktop label.')
  return transfer.pet
 }finally{await page.close()}
}
if(process.argv[1]?.endsWith('world-touch-smoke.mjs')){
 const server=await startArenaFixture(),executablePath=process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync),browser=await chromium.launch({executablePath,headless:true})
 try{await checkWorldTouch(browser,server.url)}finally{await browser.close();await server.close()}
}
