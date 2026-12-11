import {app,BrowserWindow,ipcMain,screen,nativeImage,dialog,protocol} from 'electron'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile} from 'node:fs/promises'
import {createConnection} from 'node:net'
import {desktopPet} from '../extensions/codex/desktop-protocol'
import {DesktopWorld,contains,petHit,portalRect} from '../extensions/codex/desktop-world'

const directory=dirname(fileURLToPath(import.meta.url))
const windows=new Map(),ignored=new Map()
let world,dragging,clock=Date.now(),timer,closing=false,rebuilding=false
app.setName('Pixel Familiars Desktop')
protocol.registerSchemesAsPrivileged([{scheme:'pet-world',privileges:{standard:true,secure:true,supportFetchAPI:true}}])
let bridge
const emit=message=>(bridge??process.stdout).write(JSON.stringify(message)+'\n')
const state=()=>emit({type:'state',ids:world.pets.map(p=>p.id)})
const displays=()=>screen.getAllDisplays().map(d=>({id:d.id,bounds:d.bounds,workArea:d.workArea}))
function packet(pet){const {frames,...data}=pet,brain=world.social.actors.get(pet.id);return{...data,reaction:brain?.reaction??0,socialState:brain?.state??'roam'}}
function scene(display){return{display,pets:world.pets.map(packet),portals:world.displays.map(portalRect),spells:world.social.spells,bursts:world.social.bursts}}
function asset(p){return{id:p.id,frames:p.frames}}
function frameValid(url){
 const buffer=Buffer.from(url.slice('data:image/png;base64,'.length),'base64')
 return buffer.length>24&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&buffer.toString('ascii',12,16)==='IHDR'&&buffer.readUInt32BE(16)>0&&buffer.readUInt32BE(16)<=256&&buffer.readUInt32BE(20)>0&&buffer.readUInt32BE(20)<=256&&!nativeImage.createFromBuffer(buffer).isEmpty()
}
function trusted(event){return [...windows.values()].some(w=>!w.isDestroyed()&&w.webContents===event.sender)}
function broadcast(){for(const [id,win]of windows){if(!win.isDestroyed()){const d=world.displays.find(d=>d.id===id);if(d)win.webContents.send('desktop:scene',scene(d));if(!world.pets.length)win.hide()}}}
function rebuild(){
 rebuilding=true
 if(dragging){world.drop(dragging);dragging=undefined;state()}
 const previous=[...windows.values()];windows.clear();ignored.clear();for(const w of previous)w.destroy()
 world.resize(displays())
 for(const display of world.displays){
  const win=new BrowserWindow({...display.bounds,transparent:true,frame:false,hasShadow:false,resizable:false,skipTaskbar:true,alwaysOnTop:true,show:false,backgroundColor:'#00000000',title:'Pixel Familiars Desktop',webPreferences:{preload:join(directory,'desktop-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}})
  const documentUrl='pet-world://desktop/index.html'
  windows.set(display.id,win);win.setIgnoreMouseEvents(true,{forward:true});ignored.set(display.id,true)
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',(event,url)=>{if((url??event.url)!==documentUrl)event.preventDefault()})
  win.webContents.session.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false))
  win.once('ready-to-show',()=>{if(world.pets.length&&process.env.PIXEL_FAMILIARS_TEST!=='1')win.showInactive()})
  win.on('closed',()=>{if(windows.get(display.id)!==win)return;windows.delete(display.id);if(!closing&&!rebuilding){world.pets=[];state();app.quit()}})
  win.webContents.on('render-process-gone',()=>{if(!closing&&!rebuilding){emit({type:'error',message:'Desktop renderer closed. Pets returned to Arena.'});world.pets=[];state();app.quit()}})
  win.loadURL(documentUrl).catch(error=>{if(windows.get(display.id)===win&&!win.isDestroyed()){emit({type:'error',message:error.message});app.quit()}})
 }
 rebuilding=false
}
function accept(message){
 if(message?.type==='return-all'){world.pets=[];dragging=undefined;broadcast();state();return}
 if(message?.type!=='transfer')return
 const pet=desktopPet(message.pet)
 if(!pet||!pet.frames.every(frameValid)){emit({type:'error',message:'Invalid or oversized pet sprite.'});return}
 try{world.add(pet);for(const w of windows.values()){w.webContents.send('desktop:asset',asset(pet));if(process.env.PIXEL_FAMILIARS_TEST!=='1')w.showInactive()}state();broadcast()}catch(error){emit({type:'error',message:error.message})}
}
function setup(){
 const resources=new Map([['/index.html',['desktop.html','text/html']],['/desktop.css',['desktop.css','text/css']],['/desktop-renderer.js',['desktop-renderer.js','text/javascript']]])
 protocol.handle('pet-world',async request=>{
  const url=new URL(request.url),resource=resources.get(url.pathname)
  if(request.method!=='GET'||url.hostname!=='desktop'||!resource)return new Response('Not found',{status:404})
  try{return new Response(await readFile(join(directory,resource[0])),{headers:{'Content-Type':resource[1]}})}catch{return new Response('Resource unavailable',{status:500})}
 })
 world=new DesktopWorld(displays());rebuild()
 ipcMain.handle('desktop:init',event=>{if(!trusted(event))return;const d=world.displays.find(d=>windows.get(d.id)?.webContents===event.sender);return{...scene(d),assets:world.pets.map(asset)}})
 ipcMain.on('desktop:touch',(event,id)=>{if(trusted(event)&&typeof id==='string'){const pet=world.pets.find(p=>p.id===id);if(pet){world.social.sync(world.pets.map(p=>({id:p.id,name:p.name,x:p.x+p.width/2,y:p.y+p.height/2,radius:20})));world.social.touch(id);broadcast()}}})
 ipcMain.on('desktop:drag-start',(event,id)=>{if(!trusted(event)||typeof id!=='string')return;const p=world.pets.find(p=>p.id===id);if(p&&petHit(p,screen.getCursorScreenPoint())){dragging=id;world.drag(id,screen.getCursorScreenPoint())}})
 ipcMain.on('desktop:drag-end',event=>{if(!trusted(event)||!dragging)return;world.drag(dragging,screen.getCursorScreenPoint());const returned=world.drop(dragging);dragging=undefined;if(returned)state();broadcast()})
 ipcMain.on('desktop:return-all',event=>{if(trusted(event)){world.pets=[];dragging=undefined;state();broadcast()}})
 ipcMain.on('desktop:close',event=>{if(trusted(event)){world.pets=[];state();app.quit()}})
 let buffer=''
 const input=bridge??process.stdin
 input.setEncoding('utf8');input.on('data',chunk=>{
  buffer+=chunk;if(buffer.length>3000000){emit({type:'error',message:'Oversized desktop message.'});app.quit();return}
  let at;while((at=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,at);buffer=buffer.slice(at+1);try{accept(JSON.parse(line))}catch{emit({type:'error',message:'Malformed desktop message.'})}}
 })
 input.on('end',()=>app.quit());input.on('error',()=>app.quit());input.on('close',()=>app.quit())
 screen.on('display-added',rebuild);screen.on('display-removed',rebuild);screen.on('display-metrics-changed',rebuild)
 timer=setInterval(()=>{
  const now=Date.now(),cursor=screen.getCursorScreenPoint();world.advance(now-clock);clock=now
  if(dragging)world.drag(dragging,cursor)
  for(const d of world.displays){const win=windows.get(d.id);if(!win||win.isDestroyed())continue
   const interactive=!!dragging||world.pets.length>0&&(contains(portalRect(d),cursor)||world.pets.some(p=>petHit(p,cursor)))
   if(ignored.get(d.id)===interactive){win.setIgnoreMouseEvents(!interactive,{forward:true});ignored.set(d.id,!interactive)}
  }
  broadcast()
 },33)
 emit({type:'ready'})
}
app.on('before-quit',()=>{closing=true;clearInterval(timer)})
app.on('window-all-closed',()=>{if(!closing&&!rebuilding)app.quit()})
app.whenReady().then(()=>{
 if(!process.argv.includes('--arena-bridge')){dialog.showErrorBox('Pixel Familiars Desktop','Open Legendary Arena in VS Code, choose Desktop, then touch a pet.');app.quit();return}
 const pipe=process.env.PIXEL_FAMILIARS_PIPE
 if(pipe){bridge=createConnection(pipe);bridge.once('connect',setup);bridge.once('error',()=>app.quit())}
 else setup()
}).catch(error=>{emit({type:'error',message:error.message});app.quit()})
