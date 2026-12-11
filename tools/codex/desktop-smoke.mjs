import assert from 'node:assert/strict'
import {chromium,_electron} from 'playwright'
import {existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createRequire} from 'node:module'
import {readFile,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {createServer} from 'node:net'
import {randomBytes} from 'node:crypto'
import {tmpdir} from 'node:os'
import {startArenaFixture} from './arena-test-server.mjs'
import {checkWorldTouch} from './world-touch-smoke.mjs'

const root=resolve('.'),require=createRequire(import.meta.url)
const executable=process.env.PIXEL_FAMILIARS_DESKTOP_TEST_EXECUTABLE||require(join(root,'desktop/node_modules/electron'))
const server=await startArenaFixture(),browser=await chromium.launch({executablePath:process.env.PIXEL_PET_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync),headless:true})
let app
try{
 const pet=await checkWorldTouch(browser,server.url)
 await writeFile(join(root,'dist/desktop-pet-fixture.json'),JSON.stringify(pet))
 await browser.close();await server.close()
 const env={...process.env,PIXEL_FAMILIARS_TEST:'1'};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS
 // Playwright launches with stdin ignored. Keep production EOF cleanup intact,
 // and supply a real in-process input stream only in this generated test entry.
 const entry=join(root,'dist/desktop-smoke-entry.mjs')
 await writeFile(entry,`import {PassThrough} from 'node:stream';const testInput=new PassThrough();globalThis.desktopTestInput=message=>testInput.write(JSON.stringify(message)+'\\n');\n`+(await readFile(join(root,'dist/desktop-main.mjs'),'utf8')).replaceAll('process.stdin','testInput'))
 console.log('Desktop UI: launching native app')
 app=await _electron.launch({executablePath:executable,args:[entry,'--arena-bridge'],env,timeout:30000,chromiumSandbox:true})
 console.log('Desktop UI: native app connected')
 let page=await app.firstWindow(),events=[],buffer=''
 page.setDefaultTimeout(10000);page.on('console',m=>{if(m.type()==='error')console.log('Desktop renderer:',m.text())});page.on('pageerror',e=>console.log('Desktop page:',e.message))
 app.process().stdout.on('data',chunk=>{buffer+=chunk;let at;while((at=buffer.indexOf('\n'))>=0){try{events.push(JSON.parse(buffer.slice(0,at)))}catch{}buffer=buffer.slice(at+1)}})
 const send=m=>app.evaluate((_electron,message)=>globalThis.desktopTestInput(message),m)
 await page.waitForFunction(()=>!!window.petDesktop)
 console.log('Desktop UI: preload ready')
 const prefs=await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0],p=w.webContents.getLastWebPreferences();return{alwaysOnTop:w.isAlwaysOnTop(),visible:w.isVisible(),background:w.getBackgroundColor(),contextIsolation:p.contextIsolation,sandbox:p.sandbox,nodeIntegration:p.nodeIntegration}})
 assert.equal(prefs.alwaysOnTop,true);assert.equal(prefs.visible,false);assert.equal(prefs.contextIsolation,true);assert.equal(prefs.sandbox,true);assert.equal(prefs.nodeIntegration,false);assert.match(prefs.background,/00$/)
 // Keep tests hidden and avoid moving the user's real pointer. Only the native
 // cursor source is adapted; the app's actual hit-testing and IPC still run.
 await app.evaluate(({screen,BrowserWindow})=>{
  globalThis.desktopTestCursor={x:-100000,y:-100000};globalThis.desktopHitModes=[]
  screen.getCursorScreenPoint=()=>({...globalThis.desktopTestCursor})
  for(const w of BrowserWindow.getAllWindows()){const original=w.setIgnoreMouseEvents.bind(w);w.setIgnoreMouseEvents=(ignore,options)=>{globalThis.desktopHitModes.push(ignore);return original(ignore,options)}}
 })
 await send({type:'transfer',pet});await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='1')
 console.log('Desktop UI: pet accepted and rendered')
 await page.waitForTimeout(1600)
 for(const candidate of app.windows()){
  const matches=await candidate.evaluate(async()=>{const s=await window.petDesktop.init(),p=s.pets[0],b=s.display.bounds;return p&&p.x>=b.x&&p.x<b.x+b.width})
  if(matches){page=candidate;break}
 }
 assert.ok(events.some(m=>m.type==='state'&&m.ids.includes(pet.id)))
 assert.ok(await page.evaluate(()=>{const c=document.querySelector('canvas'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let visible=0,transparent=0;for(let i=3;i<data.length;i+=4){if(data[i])visible++;else transparent++}return visible>100&&transparent>visible*5}))
 await page.screenshot({path:'dist/desktop-visit.png',omitBackground:true})
 console.log('Desktop UI: transparent pixels captured')
 const initial=await page.evaluate(()=>window.petDesktop.init()),first=initial.pets[0],index=first.mask.indexOf('1')
 const maskX=index%32,hitPoint={x:first.x+((first.flip!==(first.direction<0)?31-maskX:maskX)+.5)*first.width/32,y:first.y+(Math.floor(index/32)+.5)*first.height/32}
 await app.evaluate((_electron,point)=>{globalThis.desktopTestCursor=point},hitPoint)
 await page.waitForTimeout(80);assert.ok(await app.evaluate(()=>globalThis.desktopHitModes.includes(false)))
 await page.evaluate(id=>window.petDesktop.touch(id),pet.id)
 await page.waitForFunction(async()=>{const s=await window.petDesktop.init();return s.pets.some(p=>p.reaction>0&&p.socialState==='greet')})
 assert.ok((await page.evaluate(()=>window.petDesktop.init())).bursts.length>0,'native touch IPC produces a visible reaction')
 await page.evaluate(id=>window.petDesktop.dragStart(id),pet.id);await page.waitForTimeout(80)
 console.log('Desktop UI: dragging through native IPC')
 const portal=initial.portals.find(p=>p.x>=initial.display.bounds.x&&p.x<initial.display.bounds.x+initial.display.bounds.width);await app.evaluate((_electron,point)=>{globalThis.desktopTestCursor=point},{x:portal.x+portal.width/2,y:portal.y+portal.height/2})
 await page.waitForTimeout(80);await page.evaluate(()=>window.petDesktop.dragEnd());await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='0')
 await app.evaluate(()=>{globalThis.desktopTestCursor={x:-100000,y:-100000}});await page.waitForTimeout(80)
 assert.equal(await app.evaluate(()=>globalThis.desktopHitModes.at(-1)),true)
 await send({type:'transfer',pet});await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='1')
 // Rebuild the real native windows as a display/DPI notification would.
 const replacement=app.waitForEvent('window');await app.evaluate(({screen})=>screen.emit('display-metrics-changed',{},screen.getPrimaryDisplay(),['scaleFactor']));page=await replacement
 console.log('Desktop UI: display rebuilt')
 await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='1')
 await page.locator('#portal').click({force:true});await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='0')
 await page.waitForTimeout(100);assert.ok(events.some(m=>m.type==='state'&&m.ids.length===0))
 // A repeated visit must replace cached images and a malformed PNG must not detach a pet.
 await send({type:'transfer',pet:{...pet,name:'new-form',frames:[pet.frames.at(-1)]}});await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='1')
 await send({type:'transfer',pet:{...pet,id:'invalid',frames:['data:image/png;base64,AAAA']}});await page.waitForTimeout(150)
 assert.ok(events.some(m=>m.type==='error'));assert.equal(await page.locator('canvas').getAttribute('data-pet-count'),'1')
 await send({type:'return-all'});await page.waitForFunction(()=>document.querySelector('canvas').dataset.petCount==='0')
 await app.close();app=undefined
 // Verify the unmodified production entry with a genuine parent-owned pipe.
 const name=randomBytes(24).toString('hex'),pipePath=process.platform==='win32'?`\\\\.\\pipe\\pixel-familiars-test-${name}`:join(tmpdir(),`pixel-familiars-test-${name}.sock`),nativeEvents=[]
 let socket,nativeBuffer=''
 const pipeServer=createServer(connection=>{socket=connection;connection.setEncoding('utf8');connection.on('data',chunk=>{nativeBuffer+=chunk;let at;while((at=nativeBuffer.indexOf('\n'))>=0){try{nativeEvents.push(JSON.parse(nativeBuffer.slice(0,at)))}catch{}nativeBuffer=nativeBuffer.slice(at+1)}})})
 await new Promise(resolve=>pipeServer.listen(pipePath,resolve))
 const child=spawn(executable,[join(root,'dist/desktop-main.mjs'),'--arena-bridge'],{env:{...env,PIXEL_FAMILIARS_PIPE:pipePath},stdio:'pipe',windowsHide:true});child.stdout.resume();child.stderr.resume()
 const until=async predicate=>{const start=Date.now();while(!predicate()){if(Date.now()-start>15000)throw new Error('Native stdio verification timed out: '+JSON.stringify({events:nativeEvents,exit:child.exitCode}));await new Promise(resolve=>setTimeout(resolve,50))}}
 try{
  await until(()=>nativeEvents.some(m=>m.type==='ready'));console.log('Desktop pipe: ready');socket.write(JSON.stringify({type:'transfer',pet})+'\n')
  await until(()=>nativeEvents.some(m=>m.type==='state'&&m.ids.includes(pet.id)))
  socket.write(JSON.stringify({type:'return-all'})+'\n');await until(()=>nativeEvents.some(m=>m.type==='state'&&m.ids.length===0))
  socket.end();await until(()=>child.exitCode!==null)
 }finally{socket?.destroy();pipeServer.close();if(child.exitCode===null)child.kill()}
 console.log('PASS: real Electron sandbox, transparent always-on-top hidden native windows, exported animated pet pixels, display rebuild, return portal, repeat visit, malformed PNG rejection, private named-pipe transfer/return and disconnect cleanup.')
}finally{await app?.close();await browser.close();await server.close()}
