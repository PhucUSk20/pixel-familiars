// Runs the built Spark 3D island in Chromium with the panel's own HTML and security policy.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {owl} from './spark3d-fixture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const require=createRequire(import.meta.url),origin='https://spark.test'
const host=buildSync({entryPoints:['extensions/codex/arena.ts'],platform:'node',bundle:true,external:['vscode'],write:false}).outputFiles[0].text
const mod={exports:{}}
new Function('require','module',host)(name=>name==='vscode'?{}:require(name),mod)
const names={'legendary':'legendary','groudon':'groudon-primal','kyogre':'kyogre-primal'}
const deoxys=['normal','attack','defense','speed'].map(form=>`${origin}/deoxys-${form}.png`)
const flat=mod.exports.arenaHtml(origin+'/arena.js',origin+'/legendary.png',origin+'/groudon.png',origin,'smoke',origin+'/kyogre.png',deoxys)
const html=mod.exports.with3D(flat,origin+'/spark3d.js').replace('<body ','<body data-spark3d="true" ')
const executablePath=process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const gpu=process.platform==='darwin'?['--use-angle=metal']:[]

async function open(browser,prepare='',tools='open'){
  const page=await browser.newPage({viewport:{width:388,height:520},deviceScaleFactor:2}),errors=[],sprites=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  await page.route(origin+'/**',async route=>{
    const name=new URL(route.request().url()).pathname.slice(1)
    if(!name)return route.fulfill({body:html,contentType:'text/html'})
    if(name.endsWith('.js'))return route.fulfill({path:'dist/'+name,contentType:'application/javascript'})
    if(!name.endsWith('.png'))return route.fulfill({status:404})
    sprites.push(name)
    const base=name.slice(0,-4)
    route.fulfill({contentType:'image/png',body:await readFile('extensions/codex/'+(base.startsWith('valley')?base:(names[base]??base)+'-128px-atlas')+'.png')})
  })
  // The host answers with the list of models. Without any, the drawn bodies stand in.
  await page.addInitScript('window.sent=[];window.acquireVsCodeApi=()=>({postMessage:m=>{window.sent.push(m);if(m.type==="spark-models-ready"){const answer=()=>window.hold?setTimeout(answer,50):window.postMessage({type:"spark-roster",available:[]},"*");setTimeout(answer,300)}}});'+prepare)
  if(tools)await page.addInitScript(tools=>{if(!localStorage.getItem('spark-3d-tools'))localStorage.setItem('spark-3d-tools',tools)},tools)
  await page.goto(origin+'/')
  return {page,errors,sprites}
}
const flatIsland=page=>page.waitForSelector('#arena[data-ready=true]',{timeout:30000})

const browser=await chromium.launch({executablePath,args:[...gpu,'--enable-gpu','--ignore-gpu-blocklist']})
try{
  await Promise.all([
    (async()=>{
      // The host answers only when this test lets it, however slow the computer is.
      const {page,errors,sprites}=await open(browser,'window.hold=true;','')
      // Nothing but the loading screen shows until the host has answered.
      const loading=page.locator('#spark-loading'),state=()=>loading.getAttribute('data-state')
      await loading.waitFor()
      assert.equal(await state(),'busy')
      assert.equal(await page.locator('#arena-3d').evaluate(c=>c.dataset.frames),undefined)
      await page.screenshot({path:'dist/spark3d-loading.png'})
      await page.evaluate(()=>{window.hold=false})
      await page.waitForFunction(()=>Number(document.querySelector('#arena-3d')?.dataset.frames)>20)
      assert.equal(await state(),'done')
      const view=page.locator('#arena-3d')
      assert.equal(await view.getAttribute('data-map'),'valley')
      assert.equal(await page.locator('#spark-party').inputValue(),'10')
      // The tools start folded away behind one button, which remembers what the viewer chose. The keys work either way.
      const fold=page.locator('#spark-fold'),shown=()=>Promise.all(['#spark-party','#spark-duel','#spark-extras','#spark-3d'].map(id=>page.locator(id).isVisible()))
      assert.deepEqual([await fold.getAttribute('aria-expanded'),...await shown()],['false',false,false,false,false])
      await page.screenshot({path:'dist/spark3d-folded.png'})
      await fold.click();await page.waitForTimeout(350)
      assert.deepEqual([await fold.getAttribute('aria-expanded'),...await shown()],['true',true,true,true,true])
      assert.equal(await page.evaluate(()=>localStorage.getItem('spark-3d-tools')),'open')
      // The buttons fade; a busy computer needs more than the usual quarter of a second for it.
      const settles=async want=>{for(let i=0;i<20&&(await shown()).some(v=>v!==want);i++)await page.waitForTimeout(250);assert.deepEqual(await shown(),[want,want,want,want])}
      await view.press('t');await settles(false)
      await view.press('t');await settles(true)
      await page.screenshot({path:'dist/spark3d-unfolded.png'})
      // The camera buttons fold on their own, and stay when the other tools go.
      const lens=page.locator('#spark-lens'),rig=page.locator('#spark-camera')
      assert.deepEqual([await lens.isVisible(),await lens.getAttribute('aria-expanded'),await rig.isVisible()],[true,'false',false])
      await lens.click();await rig.waitFor();assert.equal(await rig.getByRole('button').count(),12)
      assert.equal(await page.evaluate(()=>localStorage.getItem('spark-3d-lens')),'open')
      await view.press('k');await rig.waitFor({state:'hidden'});await view.press('k');await rig.waitFor()
      await page.screenshot({path:'dist/spark3d-lens.png'})
      for(const width of [180,215,216,245,290,291,388]){
        await page.setViewportSize({width,height:520});await page.waitForTimeout(80)
        const boxes=(await Promise.all(['#spark-fold','#spark-3d','#spark-party','#spark-form','#spark-duel','#spark-lens','#spark-camera','#spark-extras'].map(async id=>({id,b:await page.locator(id).boundingBox()})))).filter(e=>e.b)
        for(const [i,{id,b}] of boxes.entries()){
          assert.ok(b.x>=0&&b.x+b.width<=width,id+' is cut off at '+width)
          for(const o of boxes.slice(i+1))assert.ok(b.x+b.width<=o.b.x||o.b.x+o.b.width<=b.x||b.y+b.height<=o.b.y||o.b.y+o.b.height<=b.y,id+' lies over '+o.id+' at '+width)
        }
      }
      await page.setViewportSize({width:388,height:520});await page.waitForTimeout(200)
      assert.equal(await page.locator('#spark-duel').isVisible(),true)
      await view.screenshot({path:'dist/spark3d-valley.png'})
      await page.locator('#spark-party').selectOption('4')
      await page.waitForFunction(()=>/Dialga.*Palkia.*Giratina/.test(document.querySelector('#arena-status').textContent))
      await view.screenshot({path:'dist/cosmic-island.png'})
      // Two fingers move the camera, a pinch zooms, and the page itself must not scroll. The pets never move the camera.
      // Waits for pictures instead of time, so a busy computer does not matter.
      const drawn=(count=4)=>view.evaluate((c,count)=>new Promise(done=>{const from=Number(c.dataset.frames),look=()=>Number(c.dataset.frames)>=from+count?done():setTimeout(look,16);look()}),count)
      const camera=()=>view.evaluate(c=>({zoom:Number(c.dataset.zoom),half:Number(c.dataset.half),map:c.dataset.map,spot:c.dataset.spot.split(',').map(Number)}))
      await page.waitForTimeout(700)
      const rested=await camera()
      assert.equal(rested.map,'sinnoh')
      await page.waitForTimeout(1500)
      assert.deepEqual(await camera(),rested,'the camera stands still while the pets roam')
      const turn=(x,y,count=1,ctrlKey=false)=>view.evaluate((c,[deltaX,deltaY,count,ctrlKey])=>{
        let free=false
        for(let i=0;i<count;i++)free||=c.dispatchEvent(new WheelEvent('wheel',{deltaX,deltaY,ctrlKey,bubbles:true,cancelable:true,clientX:c.clientWidth/2,clientY:c.clientHeight/2}))
        return free
      },[x,y,count,ctrlKey])
      assert.equal(await turn(-30,0,4),false,'the canvas handles the swipe itself')
      await page.waitForTimeout(400)
      const right=await camera(),along=([x,z],[u,w])=>(u-x)*Math.cos(.72)-(w-z)*Math.sin(.72)
      assert.equal(right.zoom,1);assert.ok(along(rested.spot,right.spot)>4,'fingers to the right move the camera to the right '+JSON.stringify([rested,right]))
      await turn(0,-30,3);await page.waitForTimeout(400)
      const down=await camera()
      assert.ok((down.spot[0]-right.spot[0])*Math.sin(.72)+(down.spot[1]-right.spot[1])*Math.cos(.72)>4,'fingers down move it towards the viewer')
      await view.press('0');await page.waitForTimeout(400)
      assert.deepEqual(await camera(),rested)
      await turn(0,-10,12,true);await page.waitForTimeout(700)
      const closer=await camera()
      assert.ok(closer.zoom>2&&closer.half<rested.half*.5,JSON.stringify([rested,closer]))
      await view.screenshot({path:'dist/spark3d-close.png'})
      assert.equal(await turn(0,12,40,true),false,'the canvas handles the pinch itself')
      await page.waitForTimeout(900)
      const whole=await camera()
      assert.ok(whole.half>25,'the whole map fits: '+JSON.stringify(whole))
      await view.screenshot({path:'dist/spark3d-map.png'})
      await turn(0,12,40,true);await turn(0,-12,10,true)
      await page.waitForTimeout(700)
      assert.ok((await camera()).half<whole.half*.8,'zooming in answers at once after the end stop')
      await view.press('0');await drawn()
      assert.equal((await camera()).zoom,1)
      await view.press('+');await drawn()
      assert.ok((await camera()).zoom>1.2)
      // The notch of a mouse wheel zooms. A close-up returns to the view it came from.
      await view.evaluate(c=>c.dispatchEvent(Object.defineProperty(new WheelEvent('wheel',{deltaY:-100,bubbles:true,cancelable:true}),'wheelDeltaY',{value:120})))
      await page.waitForTimeout(600)
      const notched=await camera();assert.ok(notched.zoom>1.5)
      await view.press('1');await drawn();await view.press('Escape');await drawn()
      assert.equal((await camera()).zoom,notched.zoom)
      // W travels into the picture and then on over the map; S backs out. It stops when the key is let go.
      await view.press('0');await page.waitForTimeout(300)
      const outside=await camera(),yaw=()=>view.evaluate(c=>Number(c.dataset.yaw)),turned=await yaw()
      const ahead=(a,b)=>-(b.spot[0]-a.spot[0])*Math.sin(turned)-(b.spot[1]-a.spot[1])*Math.cos(turned)
      await view.focus();await page.keyboard.down('w');await page.waitForTimeout(2400);await page.keyboard.up('w');await page.waitForTimeout(900)
      const inside=await camera()
      assert.ok(inside.zoom>2&&ahead(outside,inside)>2,'forward '+JSON.stringify([outside,inside]))
      await view.screenshot({path:'dist/spark3d-forward.png'})
      await page.waitForTimeout(400);assert.deepEqual(await camera(),inside,'the camera rests when the key is up')
      const press=async(name,time)=>{const b=await page.getByRole('button',{name}).boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(time);await page.mouse.up();await page.waitForTimeout(900)}
      await press(/^Move back/,900)
      const behind=await camera();assert.ok(behind.zoom<inside.zoom*.8,'back '+JSON.stringify([inside,behind]))
      await press(/^Move forward/,600);assert.ok((await camera()).zoom>behind.zoom*1.15)
      assert.equal(await yaw(),turned,'nothing turns by itself')
      // The slow turn is a choice. It keeps the spot and the zoom, and waits for the hand.
      await drawn(12);const parked=await camera()
      await view.press('r');await page.waitForTimeout(2500)
      const later=await yaw();assert.ok(later-turned>.05&&later-turned<.25,'slow turn '+(later-turned))
      assert.deepEqual(await camera(),parked,'turning does not zoom')
      assert.equal(await page.locator('#spark-spin').getAttribute('aria-pressed'),'true')
      assert.equal(await page.evaluate(()=>localStorage.getItem('spark-3d-spin')),'on')
      await page.locator('#spark-spin').click();await page.waitForTimeout(2600)
      const halt=await yaw();await page.waitForTimeout(600);assert.ok(Math.abs(await yaw()-halt)<.002,'it stands still again')
      await view.press('0');await page.waitForTimeout(300)
      // Turn, tilt and zoom work by button, too, and stop when it is let go.
      const angle=()=>view.evaluate(c=>[Number(c.dataset.yaw),Number(c.dataset.pitch)]),straight=await angle()
      await press(/^Turn left/,600);const bent=await angle();assert.ok(bent[0]>straight[0]+.2,'turn '+JSON.stringify([straight,bent]))
      await press(/^Turn right/,600);assert.ok(Math.abs((await angle())[0]-straight[0])<.25)
      await press(/^Look from higher/,500);assert.ok((await angle())[1]>bent[1]+.1);await press(/^Look from lower/,500)
      const wide0=await camera();await press(/^Zoom in/,500);assert.ok((await camera()).zoom>wide0.zoom*1.2);await press(/^Zoom out/,500)
      const still0=await angle();await page.waitForTimeout(400);assert.deepEqual(await angle(),still0,'it stops')
      await view.press('0');await page.waitForTimeout(300)
      // The island answers the work of the project.
      const job=work=>page.evaluate(work=>window.postMessage({type:'spark-work',work:{busy:false,running:false,failing:false,passed:0,fresh:false,...work}},'*'),work)
      const showing=(key,value)=>page.waitForFunction(([key,value])=>document.querySelector('#arena-3d').dataset[key]===value,[key,value])
      await job({});await job({busy:true});await showing('work','busy')
      await job({busy:true,running:true});await showing('work','running')
      await job({failing:true});await page.waitForFunction(()=>Number(document.querySelector('#arena-3d').dataset.gloom)>.4)
      await view.screenshot({path:'dist/spark3d-clouds.png'})
      await job({passed:1,fresh:true});await showing('work','passed');await page.waitForTimeout(1800)
      await view.screenshot({path:'dist/spark3d-passed.png'})
      // Somebody finished a task: the bell rings once, and it is heard although all other sound is off.
      const strokes=Number(await view.getAttribute('data-bell')),tolled=Number(await view.getAttribute('data-tolled'))
      await job({passed:1,finished:3,rung:true})
      await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.bell)===n+1,strokes);await page.waitForTimeout(900)
      await view.screenshot({path:'dist/spark3d-bell.png'})
      await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.tolled)===n+1,tolled)
      assert.equal(await view.getAttribute('data-sound'),'off')
      await page.waitForFunction(()=>Number(document.querySelector('#arena-3d').dataset.lanterns)>8);await view.screenshot({path:'dist/spark3d-lanterns.png'})
      // The tour glides and turns only while the viewer wants it. It never zooms by itself.
      await view.press('0');await page.waitForTimeout(500)
      assert.equal(Number(await view.getAttribute('data-bell')),strokes+1)
      // A prompt is answered with one stroke as well. The bell cannot be switched off, only made softer, and a new level is heard at once.
      await job({passed:1,finished:3,asked:1,sent:true});await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.bell)===n+2,strokes);await page.waitForTimeout(700)
      await view.screenshot({path:'dist/spark3d-prompt.png'})
      const choose=(id,value)=>page.evaluate(([id,value])=>{const e=document.querySelector(id);if(typeof value==='boolean')e.checked=value;else e.value=value;e.dispatchEvent(new Event('change'))},[id,value]),last=()=>page.evaluate(()=>window.sent.at(-1))
      assert.equal(await page.locator('input[type=checkbox][id*=bell]').count(),0);await choose('#spark-bell-volume','0');assert.deepEqual(await last(),{type:'spark-sound-set',bell:10})
      await page.evaluate(()=>window.postMessage({type:'spark-sound',on:false,volume:50,bell:80,pets:true,petVolume:100},'*'));await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.tolled)===n+3,tolled)
      await job({passed:1,finished:3,asked:2,sent:true});await page.waitForFunction(n=>Number(document.querySelector('#arena-3d').dataset.tolled)===n+4,tolled)
      // The season and the look of the spirits change at once, and the host saves them.
      await choose('#spark-season-option','winter');assert.deepEqual(await last(),{type:'spark-spirits-set',season:'winter'});await page.waitForFunction(()=>{const {season,snow}=document.querySelector('#arena-3d').dataset;return season==='winter'&&Number(snow)>.6},null,{timeout:60000})
      await choose('#spark-spirit-style-option','fox');assert.deepEqual(await last(),{type:'spark-spirits-set',style:'fox'});await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.spirits==='fox')
      await view.screenshot({path:'dist/spark3d-winter.png'})
      await choose('#spark-season-option','off');await page.waitForFunction(()=>Number(document.querySelector('#arena-3d').dataset.snow)<.4,null,{timeout:60000})
      assert.equal(Number(await view.getAttribute('data-tolled')),tolled+4)
      const film=value=>page.waitForFunction(value=>document.querySelector('#arena-3d').dataset.film===value,value),framed=await camera()
      assert.equal(await view.getAttribute('data-film'),'off')
      await view.press('c');await film('on');await page.waitForTimeout(6500)
      const under=await yaw();assert.equal((await camera()).half,framed.half,'the tour does not zoom')
      await view.screenshot({path:'dist/spark3d-film.png'})
      await page.waitForTimeout(2500);assert.ok(Math.abs(await yaw()-under)>.02,'it turns slowly')
      await view.press('+');await page.waitForTimeout(500);assert.ok((await camera()).half<framed.half*.9);assert.equal(await view.getAttribute('data-film'),'on','zooming does not end the tour')
      await page.locator('#spark-film').click();await film('off');await drawn(12)
      const settled=[await camera(),await yaw()];await page.waitForTimeout(700);assert.deepEqual([await camera(),await yaw()],settled,'it comes to rest where it is')
      await view.press('0');await page.waitForTimeout(500)
      await view.press('c');await film('on');await page.waitForTimeout(1200)
      await view.press('ArrowLeft');await film('off');await drawn(12)
      const taken=await camera();await page.waitForTimeout(800);assert.deepEqual(await camera(),taken,'a hand on the camera ends the tour')
      await view.press('0')
      // One pet can be watched. The viewer goes from pet to pet, and gets the old view back.
      let wide,calm;do{calm=wide;await page.waitForTimeout(700);wide=await camera()}while(JSON.stringify(calm)!==JSON.stringify(wide))
      const bar=page.locator('#spark-watching'),seen=()=>view.getAttribute('data-watch')
      assert.equal(await bar.isVisible(),false)
      await view.press('v');await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.watch);await bar.waitFor()
      const first=await seen();assert.match(await bar.textContent(),/1\/3|2\/3|3\/3/)
      await page.waitForTimeout(2500);assert.ok((await camera()).half<wide.half*.8,'the camera comes to the pet')
      await view.screenshot({path:'dist/spark3d-watch.png'})
      await view.press('n');await page.waitForFunction(id=>document.querySelector('#arena-3d').dataset.watch!==id,first)
      await bar.getByRole('button',{name:/^Previous pet/}).click();await page.waitForFunction(id=>document.querySelector('#arena-3d').dataset.watch===id,first)
      const near=await camera();await view.press('+');await page.waitForTimeout(1500);assert.ok((await camera()).half<near.half,'the viewer can zoom')
      await view.press('Escape');await page.waitForFunction(()=>!document.querySelector('#arena-3d').dataset.watch)
      assert.equal(await bar.isVisible(),false);await page.waitForTimeout(3500)
      assert.deepEqual(await camera(),wide,'the view from before is back')
      // Sound starts with a key or a click, and the switch is saved.
      assert.equal(await view.getAttribute('data-sound'),'off')
      await view.press('m');await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.sound==='on')
      assert.deepEqual(await page.evaluate(()=>window.sent.at(-1)),{type:'spark-sound-set',on:true})
      assert.deepEqual(await page.evaluate(()=>['#spark-pet-sound-option','#spark-pet-volume'].map(id=>document.querySelector(id).disabled)),[false,false])
      await choose('#spark-pet-sound-option',false);assert.deepEqual(await last(),{type:'spark-sound-set',pets:false});assert.equal(await page.evaluate(()=>document.querySelector('#spark-pet-volume').disabled),true)
      await page.evaluate(()=>window.postMessage({type:'spark-sound',on:false,volume:30,bell:80,pets:false,petVolume:100},'*'))
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.sound==='off')
      // The card tells about the pet in the close-up and stays clear of the camera buttons.
      const about=page.locator('#spark-card')
      await view.press('1');await about.waitFor();assert.match(await about.textContent(),/Dialga.*Gen 4.*Steel.*Dragon.*5\.4 m tall.*Roar of Time/)
      // A pet can be asked to stay for good. The host stores it, and the card says so.
      await about.getByRole('button',{name:/^Keep it on the island/}).click()
      assert.equal((await page.evaluate(()=>window.sent.at(-1))).type,'resident-pets-set');assert.equal((await page.evaluate(()=>window.sent.at(-1).ids)).length,1)
      const lives=about.getByRole('button',{name:/^It never leaves/});assert.equal(await lives.getAttribute('aria-pressed'),'true')
      await view.screenshot({path:'dist/spark3d-resident.png'})
      await lives.click();assert.deepEqual(await page.evaluate(()=>window.sent.at(-1)),{type:'resident-pets-set',ids:[]})
      await about.getByRole('button',{name:'Next pet'}).click();await page.waitForFunction(()=>/Palkia/.test(document.querySelector('#spark-card').textContent))
      await page.waitForTimeout(500);await page.screenshot({path:'dist/spark3d-card.png'})
      for(const width of [250,388]){
        await page.setViewportSize({width,height:520});await drawn()
        const [a,b]=await Promise.all([about.boundingBox(),page.locator('#spark-side').boundingBox()])
        assert.ok(a.x+a.width<=b.x||a.y>=b.y+b.height,'the card covers the buttons at '+width)
      }
      await view.press('i');assert.equal(await about.isVisible(),false);await view.press('i');await about.waitFor()
      await view.press('Escape');await page.waitForFunction(()=>document.querySelector('#spark-card').hidden)
      // The pet picker works here too. A map without anybody closes.
      const pick=ids=>page.evaluate(ids=>window.postMessage({type:'hidden-pets',ids},'*'),ids),ready=()=>page.waitForFunction(()=>document.querySelector('#spark-loading').dataset.state==='done')
      await pick(['palkia']);await page.waitForFunction(()=>!/Palkia/.test(document.querySelector('#arena-status').textContent)&&document.querySelector('#arena-3d').dataset.crowd!=='3'&&document.querySelector('#spark-loading').dataset.state==='done')
      assert.equal(await view.getAttribute('data-map'),'sinnoh')
      await pick([]);await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.crowd==='3');await ready();await page.waitForTimeout(400)
      // Scenery hides a pet unless the viewer wants to see through it.
      assert.equal(await view.getAttribute('data-through'),'false')
      for(const on of [true,false]){
        await page.evaluate(on=>window.postMessage({type:'spark-through',on},'*'),on)
        await page.waitForFunction(on=>document.querySelector('#arena-3d').dataset.through===String(on),on)
      }
      await view.press('Escape')
      for(const [key,id] of [['1','dialga'],['2','palkia'],['3','giratina']]){
        await view.press(key)
        await page.waitForFunction(id=>document.querySelector('#arena-3d').dataset.focus===id,id)
      }
      const texture=await page.evaluate(()=>{
        const c=document.createElement('canvas')
        c.width=c.height=32
        const ctx=c.getContext('2d')
        ctx.fillStyle='#367885';ctx.fillRect(0,0,32,32)
        ctx.fillStyle='#4ba59e';ctx.fillRect(0,10,32,7)
        return c.toDataURL('image/webp').split(',')[1]
      })
      const glb=owl(Buffer.from(texture,'base64'))
      await writeFile('dist/spark-owl.glb',glb)
      // VS Code delivers files as buffers; the native miniplayer sends text. Both must work.
      let binary=false
      const replace=data=>page.evaluate(([data,binary])=>window.postMessage({type:'spark-model',slot:'Palkia',data:binary&&data?Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer:data},'*'),[data,binary=!binary])
      const roster=names=>page.evaluate(available=>window.postMessage({type:'spark-roster',available},'*'),names)
      const asked=slot=>page.waitForFunction(slot=>window.sent.at(-1).type==='spark-load'&&window.sent.at(-1).slot===slot,slot)
      // With a collection only its models appear: the loading screen stays until the file is there.
      await roster(['Palkia']);await asked('Palkia')
      assert.equal(await state(),'busy')
      assert.match(await loading.textContent(),/Spear Pillar.*Loading Palkia/)
      const still=await view.getAttribute('data-frames')
      await page.waitForTimeout(300)
      assert.equal(await view.getAttribute('data-frames'),still,'nothing is drawn behind the loading screen')
      await replace(glb.toString('base64'))
      await page.waitForFunction(()=>document.querySelector('#spark-loading').dataset.state==='done')
      assert.equal(await view.getAttribute('data-glb1'),'4',errors.join('\n'))
      await page.waitForTimeout(500)
      assert.equal(await view.getAttribute('data-crowd'),'1','no drawn body beside the model')
      assert.match(await page.locator('#arena-status').textContent(),/· Palkia$/)
      await view.screenshot({path:'dist/spark-owl-island.png'})
      await view.press('1')
      await page.waitForTimeout(420)
      assert.equal(await view.evaluate(c=>c.getContext('webgl2').getError()),0)
      await view.screenshot({path:'dist/spark-owl.png'})
      // Exercise the no-clip path with the same skin and texture.
      const noClip=Buffer.from(glb)
      noClip.write('otherClips',noClip.indexOf('"animations"')+1)
      await roster(['Palkia']);await asked('Palkia');await replace(noClip.toString('base64'))
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.glb1==='0')
      // A broken file leaves nobody. The screen says so instead of showing another body.
      await page.waitForFunction(()=>document.querySelector('#spark-loading').dataset.state==='done')
      await roster(['Palkia']);await asked('Palkia');await replace('AAAA')
      await page.waitForFunction(()=>document.querySelector('#spark-loading').dataset.state==='stopped')
      assert.equal(await view.getAttribute('data-glb1'),'error')
      assert.match(await loading.textContent(),/No 3D model could be loaded/)
      await page.screenshot({path:'dist/spark3d-stopped.png'})
      await roster([])
      await page.waitForFunction(()=>document.querySelector('#spark-loading').dataset.state==='done')
      await page.locator('#spark-party').selectOption('4')
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.map==='sinnoh')
      const form=page.locator('#spark-form')
      assert.equal(await form.textContent(),'Evolve')
      // A transformation of the pet in view, started by hand. The camera stays with it.
      await view.press('3')
      await form.click()
      await page.waitForFunction(()=>/Origin Forme/.test(document.querySelector('#arena-status').textContent),undefined,{timeout:15000})
      await page.waitForTimeout(2200)
      await view.screenshot({path:'dist/spark3d-evolve.png'})
      await page.waitForFunction(()=>document.querySelector('#arena-status').textContent.includes('Giratina Origin'),undefined,{timeout:15000})
      assert.equal(await view.getAttribute('data-focus'),'giratina')
      assert.equal(await view.evaluate(c=>c.getContext('webgl2').getError()),0)
      await view.press('Escape')
      assert.equal(await page.locator('#spark-party').inputValue(),'4')
      await page.locator('#spark-party').selectOption('3')
      assert.equal(await form.isVisible(),false)
      await page.waitForFunction(()=>document.querySelector('#arena-status').textContent.includes('Primal'))
      assert.match(await page.locator('#arena-status').textContent(),/Primal Groudon.*Primal Kyogre/)
      assert.equal(await view.getAttribute('data-map'),'hoenn')
      assert.ok(Number(await view.getAttribute('data-triangles'))>0,'geometry should be drawn')
      assert.deepEqual(sprites,[])
      assert.equal(await page.evaluate(()=>window.sent.some(m=>m.type==='arena-ready')),true)
      const shot=await view.screenshot({path:'dist/spark3d.png'})
      const box=await view.boundingBox()
      await page.mouse.move(box.x+20,box.y+20);await page.mouse.down();await page.mouse.move(box.x+130,box.y+20,{steps:4});await page.mouse.up()
      await page.waitForTimeout(200)
      assert.notDeepEqual(await view.screenshot({path:'dist/spark3d-turned.png'}),shot)
      for(const [key,id] of [['1','groudon'],['2','kyogre'],['Escape','island']]){
        await view.press(key)
        await page.waitForFunction(id=>document.querySelector('#arena-3d').dataset.focus===id,id)
        await view.screenshot({path:'dist/spark3d-'+id+'.png'})
      }
      assert.equal(await page.locator('#spark-duel').isVisible(),false)
      // The arena opens with a few guests; a duel can be called and is announced.
      await page.locator('#spark-party').selectOption('0')
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.map==='grand')
      await page.waitForTimeout(400)
      await view.screenshot({path:'dist/spark3d-arena.png'})
      await page.locator('#spark-duel').click();await page.waitForTimeout(120)
      assert.ok(await page.evaluate(()=>document.querySelector('#spark-duel').getAttribute('aria-busy')==='true'||document.querySelector('#arena-3d').dataset.clash==='yes'),'the button shows that it was heard')
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.clash==='yes',undefined,{timeout:25000})
      await page.waitForFunction(()=>/ \u00d7 /.test(document.querySelector('#arena-interaction').textContent))
      await page.waitForTimeout(2600)
      await view.screenshot({path:'dist/spark3d-duel.png'})
      assert.equal(await view.evaluate(c=>c.getContext('webgl2').getError()),0)
      assert.ok(Number(await view.getAttribute('data-crowd'))>=3)
      await page.locator('#spark-party').selectOption('3')
      await page.waitForFunction(()=>document.querySelector('#arena-3d').dataset.map==='hoenn')
      assert.equal(await page.locator('#spark-duel').isVisible(),false)
      await view.press('Enter')
      await page.waitForFunction(()=>/answers with a roar/.test(document.querySelector('#arena-interaction').textContent))
      // Usage rows keep working below the island.
      await page.evaluate(()=>window.postMessage({type:'arena-usage',usage:{claude:{mp:87,mpReset:Date.now()/1000+9000},claudeEnabled:true}}))
      await page.waitForFunction(()=>document.querySelector('[data-provider=claude] [data-key=mp] output').textContent==='87%')
      // The switch sits above the island and asks the host to change the setting.
      const toggle=page.locator('#spark-3d')
      assert.equal(await toggle.getAttribute('aria-pressed'),'true')
      await toggle.click()
      assert.deepEqual(await page.evaluate(()=>window.sent.at(-1)),{type:'spark-3d-set',on:false})
      await page.screenshot({path:'dist/spark3d-panel.png'})
      // While the usage bar is dragged, the island is drawn anew at each size and never goes blank.
      const edge=await page.evaluate(()=>{const r=document.querySelector('#spark-grip').getBoundingClientRect();return [r.left+r.width/2,r.top]}),tall=await view.evaluate(c=>c.clientHeight)
      const lit=async()=>{const shot=(await view.screenshot()).toString('base64');return page.evaluate(async shot=>{const b=await createImageBitmap(new Blob([Uint8Array.from(atob(shot),c=>c.charCodeAt(0))])),t=document.createElement('canvas');t.width=t.height=24;const x=t.getContext('2d');x.drawImage(b,0,0,24,24);const d=x.getImageData(0,0,24,24).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>30)n++;return n/576},shot)}
      await page.mouse.move(...edge);await page.mouse.down();const seen3D=[]
      for(let i=1;i<=10;i++){await page.mouse.move(edge[0],edge[1]-i*9);seen3D.push(await lit())}
      await page.screenshot({path:'dist/spark3d-usage-bar.png'});await page.mouse.up()
      assert.ok(tall-await view.evaluate(c=>c.clientHeight)>70,'the bar takes the room it is given');assert.ok(Math.min(...seen3D)>.5,'the island stays in the picture: '+seen3D)
      await page.locator('#spark-grip').dispatchEvent('dblclick');assert.equal(await view.evaluate(c=>c.clientHeight),tall)
      const before=await view.evaluate(c=>[c.width,c.height])
      await page.setViewportSize({width:260,height:360})
      await page.waitForFunction(([w,h])=>{const c=document.querySelector('#arena-3d');return c.width!==w||c.height!==h},before)
      assert.deepEqual(errors,[])
      console.log('3D:',await view.evaluate(c=>({...c.dataset})))
      // Losing the GPU brings back the 2D island in the same page.
      await view.evaluate(c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
      await flatIsland(page)
      assert.equal(await view.count(),0)
    })(),
    (async()=>{
      const {page,sprites}=await open(browser,"const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...rest){return kind.startsWith('webgl')?null:real.call(this,kind,...rest)}")
      await flatIsland(page)
      assert.equal(await page.locator('#arena-3d').count(),0)
      assert.ok(await page.locator('#arena').isVisible())
      assert.ok(sprites.length>40)
      await page.evaluate(()=>window.postMessage({type:'spark-3d',on:false}))
      await page.waitForFunction(()=>document.querySelector('#spark-3d').getAttribute('aria-pressed')==='false')
      await page.locator('#spark-3d').click()
      assert.deepEqual(await page.evaluate(()=>window.sent.at(-1)),{type:'spark-3d-set',on:true})
      await page.screenshot({path:'dist/spark2d-panel.png'})
      console.log('Without WebGL2: 2D island')
    })(),
  ])
}finally{await browser.close()}
