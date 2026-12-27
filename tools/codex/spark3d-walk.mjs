// Walks over the built Spark 3D island like a viewer does, and takes pictures on the way.
// Usage: node tools/codex/spark3d-walk.mjs [models dir] [party] [season]. Without models the drawn bodies stand in. It never writes to that folder.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {readFile,readdir} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const require=createRequire(import.meta.url),origin='https://spark.test',[dir='',party='',season='']=process.argv.slice(2)
const load=code=>{const mod={exports:{}};new Function('require','module',code)(name=>name==='vscode'?{}:require(name),mod);return mod.exports}
const bundle=file=>load(buildSync({entryPoints:[file],platform:'node',format:'cjs',bundle:true,external:['vscode'],write:false}).outputFiles[0].text)
const host=bundle('extensions/codex/arena.ts'),{slots}=bundle('extensions/codex/spark-glb.ts')
const images=['normal','attack','defense','speed'].map(form=>`${origin}/deoxys-${form}.png`)
const html=host.with3D(host.arenaHtml(origin+'/arena.js',origin+'/a.png',origin+'/b.png',origin,'walk',origin+'/c.png',images),origin+'/spark3d.js').replace('<body ','<body data-spark3d="true" ')
const roster=dir?(await readdir(dir)).filter(f=>/^\d+\.glb$/.test(f)).map(f=>slots[parseInt(f)]).filter(Boolean):[]
const executablePath=process.env.PIXEL_PET_BROWSER||['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
  const page=await browser.newPage({viewport:{width:900,height:620},deviceScaleFactor:2}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>m.type()==='error'&&errors.push(m.text()))
  await page.route(origin+'/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)
    if(!name)return route.fulfill({body:html,contentType:'text/html'})
    if(name.endsWith('.js'))return route.fulfill({path:'dist/'+name,contentType:'application/javascript'})
    return route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64')})
  })
  // The page may not fetch files itself, so they come in the way the host sends them.
  if(dir)await page.exposeFunction('modelOf',async i=>(await readFile(dir+'/'+Number(i)+'.glb')).toString('base64'))
  await page.addInitScript(([slots,roster])=>{window.sent=[];window.acquireVsCodeApi=()=>({postMessage:m=>{
    window.sent.push(m)
    if(m.type==='spark-models-ready')setTimeout(()=>window.postMessage({type:'spark-roster',available:roster},'*'),100)
    if(m.type==='spark-load')void window.modelOf(slots.indexOf(m.slot)).then(data=>window.postMessage({type:'spark-model',slot:m.slot,data},'*'))
  }})},[slots,roster])
  await page.goto(origin+'/')
  const view=page.locator('#arena-3d'),shot=name=>page.screenshot({path:'dist/walk-'+name+'.png'}),data=()=>view.evaluate(c=>({...c.dataset}))
  const where=async()=>(await data()).hero.split(',').map(Number),far=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
  await page.waitForFunction(()=>document.querySelector('#spark-loading')?.dataset.state==='done'&&Number(document.querySelector('#arena-3d')?.dataset.frames)>20,null,{timeout:45000}).catch(async e=>{console.error(errors,await page.evaluate(()=>[document.querySelector('#spark-loading')?.outerHTML.slice(0,500),window.sent?.slice(-4)]));throw e})
  if(party){await page.evaluate(value=>{const s=document.querySelector('#spark-party');s.value=value;s.dispatchEvent(new Event('change'))},party);await page.waitForTimeout(300);await page.waitForFunction(()=>document.querySelector('#spark-loading').dataset.state==='done',null,{timeout:60000})}
  if(season)await page.evaluate(v=>{const e=document.querySelector('#spark-season-option');e.value=v;e.dispatchEvent(new Event('change'))},season)
  await page.waitForTimeout(1500);await shot('0-map')
  const outside=await data()
  // A and D carry the view over the map to the left and to the right, and both ways cancel out.
  await view.focus();const spots=[outside.spot.split(',').map(Number)]
  for(const key of ['a','d']){await page.keyboard.down(key);await page.waitForTimeout(700);await page.keyboard.up(key);await page.waitForTimeout(700);spots.push((await data()).spot.split(',').map(Number))}
  const right=[Math.cos(Number(outside.yaw)),-Math.sin(Number(outside.yaw))],along=(a,b)=>(b[0]-a[0])*right[0]+(b.at(-1)-a.at(-1))*right[1]
  assert.ok(along(spots[0],spots[1])<-1,'A goes left '+spots.join(' | '));assert.ok(along(spots[1],spots[2])>1,'D goes right '+spots.join(' | '))
  await page.keyboard.press('0');await page.waitForTimeout(1800);Object.assign(outside,await data())
  await view.focus();await page.keyboard.press('p');await page.waitForTimeout(900);await shot('1-down')
  await page.waitForTimeout(2000);await shot('2-eyes')
  assert.equal((await data()).walk,'eyes');assert.ok(await page.locator('#spark-walking').isVisible())
  const begin=await where()
  await page.keyboard.down('w');await page.waitForTimeout(1600);await page.keyboard.up('w');await page.waitForTimeout(300)
  const on=await where();assert.ok(far(begin,on)>1.5,'it walks '+[begin,on])
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(700);await page.keyboard.up('ArrowRight');await page.waitForTimeout(400)
  assert.ok(Number((await data()).yaw)<Number(outside.yaw)-.5,'the head turns to the right')
  await shot('3-turned')
  // The camera buttons walk and turn as well.
  await page.keyboard.press('k');const press=async(id,time)=>{const b=await page.locator(id).boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(time);await page.mouse.up();await page.waitForTimeout(500)}
  const facing=Number((await data()).yaw);await press('#spark-turn-left',500);assert.ok(Number((await data()).yaw)>facing+.3,'the button turns')
  const spot=await where();await press('#spark-camera [aria-label^="Move back"]',700);assert.ok(far(spot,await where())>.8,'the button walks')
  await view.focus();await page.keyboard.press('k')
  await page.keyboard.press('f');await page.waitForTimeout(1200);assert.equal((await data()).walk,'behind');await shot('4-behind')
  await page.keyboard.down('Shift');await page.keyboard.down('w');await page.waitForTimeout(900);await shot('5-run')
  await page.keyboard.up('Shift');const low=(await where())[1]
  await page.keyboard.down(' ');await page.waitForTimeout(2600);await shot('6-fly');const high=(await where())[1];assert.ok(high>low+3,'it flies '+[low,high])
  await page.keyboard.press('f');await page.waitForTimeout(900);await shot('7-above');await page.keyboard.up(' ');await page.keyboard.up('w')
  await page.waitForTimeout(2500)
  // Turn towards the closest pet and walk up to it.
  const plate=()=>page.locator('#spark-walking span').textContent()
  const towards=async(close=9)=>{
    for(let i=0;i<70;i++){
      const text=await plate(),arrow=text.at(-1),metres=Number(text.match(/(\d+) m/)?.[1]??0)
      if(!/ · /.test(text)||/W A S D/.test(text)){await page.waitForTimeout(250);continue}
      if(metres<close)break
      if(arrow==='↑'){await page.keyboard.down('w');await page.keyboard.down('Shift');if(i%4===3)await page.keyboard.press(' ');await page.waitForTimeout(260);continue}
      const key='↗→↘↓'.includes(arrow)?'ArrowRight':'ArrowLeft';await page.keyboard.down(key);await page.waitForTimeout(150);await page.keyboard.up(key)
    }
    await page.keyboard.up('w');await page.keyboard.up('Shift');await page.waitForTimeout(500)
  }
  await towards();console.log('met',await plate());await shot('pet');await page.keyboard.press('e');await page.waitForTimeout(700);await shot('pet-call')
  await page.keyboard.press('f');await page.waitForTimeout(1200);await shot('pet-behind');await page.keyboard.press('f');await page.waitForTimeout(800)
  // Far from the altar a prayer only says where to go.
  await page.keyboard.press('g');await page.waitForTimeout(200);assert.match(await page.locator('#arena-interaction').textContent(),/altar/)
  // Up on its back, if it carries anybody, and down again. The tool says when no pet came close enough.
  const seat=page.locator('#spark-walking button.wide').first();for(let i=0;i<4&&!await seat.isVisible();i++)await towards(3)
  if(await seat.isVisible()){
    await page.keyboard.press('r');await page.waitForTimeout(1900);const up=(await data()).ride;console.log('rides',up||'nobody:',up?'':await page.locator('#arena-interaction').textContent())
    if(up){
      await page.waitForTimeout(1500);await shot('ride');const from=await where();await page.keyboard.down('w');await page.waitForTimeout(2200);await page.keyboard.up('w')
      assert.ok(far(from,await where())>1.5,'the pet carries it');await shot('ride-on');await page.keyboard.press('r');await page.waitForTimeout(2500);assert.equal((await data()).ride,'')
    }
  }
  else console.log('nobody came close enough to ride')
  const box=await view.boundingBox();await page.mouse.move(box.x+300,box.y+300);await page.mouse.down();await page.mouse.move(box.x+520,box.y+240,{steps:6});await page.mouse.up()
  await page.waitForTimeout(3500);await shot('8-down')
  const far_=await page.locator('#spark-walking span').textContent()
  await page.keyboard.press('e');await page.waitForTimeout(400)
  // The frame may not become much heavier than the map from above.
  console.log('ms per frame',outside.milliseconds,(await data()).milliseconds,'· closest:',far_,'·',await page.locator('#arena-interaction').textContent())
  await page.setViewportSize({width:300,height:560});await page.waitForTimeout(500);await shot('9-narrow')
  await page.setViewportSize({width:900,height:620});await page.keyboard.press('Escape');await page.waitForTimeout(3200)
  const after=await data();assert.equal(after.walk,'off');for(const key of ['zoom','yaw','pitch','spot'])assert.equal(after[key],outside[key],key+' is as before')
  await shot('10-back')
  assert.equal(await view.evaluate(c=>c.getContext('webgl2').getError()),0);assert.deepEqual(errors,[])
  console.log('Walk passed on',after.map)
}finally{await browser.close()}
