import * as vscode from 'vscode'
import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process'
import {existsSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomBytes} from 'node:crypto'
import {createServer,type Socket} from 'node:net'
import {DESKTOP_LIMIT,desktopPet,desktopIds,type DesktopPet} from './desktop-protocol'

/** A local child process with a private OS pipe; no listening network port. */
export class DesktopHost implements vscode.Disposable {
 private child?:ChildProcessWithoutNullStreams
 private pipe?:Socket
 private disposed=false
 private cancelStart?:()=>void
 private starting?:Promise<void>
 private listeners=new Set<(ids:string[])=>void>()
 private pending=new Map<string,{resolve:()=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>}>()
 private ids:string[]=[]
 get currentIds():string[]{return [...this.ids]}
 constructor(private root:string,private output:{appendLine:(text:string)=>void}){}
 subscribe(listener:(ids:string[])=>void):vscode.Disposable {this.listeners.add(listener);listener(this.ids);return{dispose:()=>{this.listeners.delete(listener)}}}
 private publish(ids:string[]):void {this.ids=ids;for(const listener of this.listeners)listener([...ids])}
 private executable():{file:string;args:string[]} {
  if(vscode.env.remoteName)throw new Error('The desktop portal currently requires a local VS Code window.')
  const configured=vscode.workspace.getConfiguration('pixelPet').get<string>('desktopExecutable','')
  const base=process.platform==='win32'?join(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'),'PixelFamiliarsDesktop'):join(homedir(),'.local','share','pixel-familiars-desktop')
  const executable=process.platform==='win32'?'PixelFamiliars.exe':process.platform==='darwin'?'Electron.app/Contents/MacOS/Electron':'electron'
  const installed=join(base,executable)
  if(configured||existsSync(installed))return{file:configured||installed,args:['--arena-bridge']}
  const runtime=join(this.root,'desktop','node_modules','electron','dist',process.platform==='win32'?'electron.exe':executable)
  if(existsSync(runtime))return{file:runtime,args:[join(this.root,'dist','desktop-main.mjs'),'--arena-bridge']}
  throw new Error('Desktop companion is not installed. Run npm run install:desktop from the Pixel Familiars source, or set Pixel Pet: Desktop Executable to the installed app.')
 }
 private start():Promise<void> {
  if(this.disposed)return Promise.reject(new Error('Arena closed'))
  if(this.starting)return this.starting
  this.starting=new Promise<void>((resolve,reject)=>{
   let command:{file:string;args:string[]}
   try{command=this.executable()}catch(error){reject(error);return}
   // Electron launched by VS Code must not inherit its "run as Node" switch.
   const name=randomBytes(24).toString('hex'),pipePath=process.platform==='win32'?`\\\\.\\pipe\\pixel-familiars-${name}`:join(tmpdir(),`pixel-familiars-${name}.sock`)
   const env:NodeJS.ProcessEnv={...process.env,PIXEL_FAMILIARS_PIPE:pipePath};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS
   let child:ChildProcessWithoutNullStreams|undefined
   const server=createServer(socket=>{
    if(this.pipe||this.disposed||failed){socket.destroy();return}
    this.pipe=socket;server.close();socket.setEncoding('utf8');socket.on('data',receive);socket.on('error',fail);socket.on('close',()=>fail(new Error('Desktop connection closed; pets returned to Arena.')))
   })
   let buffer='',ready=false
   const timer=setTimeout(()=>{fail(new Error('Desktop startup timed out.'));child?.kill()},15000)
   let failed=false
   const fail=(error:Error)=>{if(failed)return;failed=true;clearTimeout(timer);server.close();this.pipe?.destroy();this.pipe=undefined;if(!ready)reject(error);this.output.appendLine(`Desktop: ${error.message}`);this.starting=undefined;this.child=undefined;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error)}this.pending.clear();this.publish([])}
   this.cancelStart=()=>{fail(new Error('Arena closed'));child?.kill()}
   const receive=(chunk:string)=>{
    buffer+=chunk;if(buffer.length>100000){fail(new Error('Desktop sent an oversized response.'));child?.kill();return}
    let at:number;while((at=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,at);buffer=buffer.slice(at+1)
     let parsed:unknown;try{parsed=JSON.parse(line)}catch{continue}
     if(!parsed||typeof parsed!=='object')continue
     const m=parsed as {type?:unknown;ids?:unknown;message?:unknown}
     if(m.type==='ready'){ready=true;clearTimeout(timer);resolve()}
     if(m.type==='state'){const ids=desktopIds(m.ids);if(ids){this.publish(ids);for(const id of ids){const p=this.pending.get(id);if(p){clearTimeout(p.timer);this.pending.delete(id);p.resolve()}}}}
     if(m.type==='error'){const error=new Error(typeof m.message==='string'?m.message.slice(0,240):'Desktop could not accept this pet');for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error)}this.pending.clear()}
    }
   }
   server.once('error',fail)
   server.listen(pipePath,()=>{
    if(this.disposed||failed){server.close();return}
    child=spawn(command.file,command.args,{stdio:'pipe',windowsHide:true,env});this.child=child
    child.once('error',fail);child.once('exit',()=>fail(new Error('Desktop companion closed; pets returned to Arena.')))
    child.stdout.resume();child.stderr.on('data',data=>this.output.appendLine(String(data).slice(0,2000)))
   })
  }).catch(error=>{this.starting=undefined;throw error})
  return this.starting
 }
 async transfer(value:unknown):Promise<void> {
  const pet=desktopPet(value);if(!pet)throw new Error('Invalid desktop pet.')
  await this.start()
  if(this.disposed)throw new Error('Arena closed')
  if(this.ids.includes(pet.id))return
  if(this.pending.has(pet.id))throw new Error('This pet is already entering the desktop portal.')
  if(this.pending.size+this.ids.length>=DESKTOP_LIMIT)throw new Error('All desktop pet slots are occupied.')
  return new Promise<void>((resolve,reject)=>{
   const timer=setTimeout(()=>{this.pending.delete(pet.id);reject(new Error('Desktop did not accept the pet. Try again.'))},10000)
   this.pending.set(pet.id,{resolve,reject,timer});this.write({type:'transfer',pet})
  })
 }
 private write(message:{type:'transfer';pet:DesktopPet}|{type:'return-all'}):void {this.pipe?.write(JSON.stringify(message)+'\n')}
 returnAll():void {if(this.starting&&!this.pipe){this.cancelStart?.();return}this.write({type:'return-all'})}
 dispose():void {this.disposed=true;this.cancelStart?.();this.pipe?.end();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new Error('Arena closed'))}this.pending.clear();this.listeners.clear()}
}
