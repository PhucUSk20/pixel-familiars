import {randomUUID} from 'node:crypto'
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {newSecret,servePhone} from './phone-server'
import type {PhoneSnapshot} from './phone-wire'

/** Encrypted storage of VS Code, shared by its windows. */
export type PhoneStore={get():PromiseLike<string|undefined>;set(value:string|undefined):PromiseLike<void>}
type Options={
  root:string
  /** Names this window. The same workspace keeps its name after a restart. */
  window:string
  store:PhoneStore
  read:(work:boolean)=>PhoneSnapshot
  connected:(on:boolean)=>void
  paired?:()=>void
  /** How long the port stays free for the window that the user chose. */
  patience?:number
}
/** No key is in this file. It tells the windows who answers, and on which port. */
type State={port:number;holder:string;claim:string}

const PHONES=4
const validSecret=(item:unknown):item is string=>typeof item==='string'&&/^[A-Za-z0-9+/]{43}=$/.test(item)

/** Remembers phones. Of all VS Code windows, one answers them: the chosen one while it is open. */
export class PhoneHome {
  private server?:Awaited<ReturnType<typeof servePhone>>
  private secrets:string[]=[]
  private pending?:string
  private claim=''
  private announced=false
  private free=Date.now()
  private closed=false
  private work:Promise<unknown>=Promise.resolve()
  private readonly file:string
  constructor(private options:Options){this.file=join(options.root,'phone-window.json')}

  get phones(){return this.secrets.length}
  get here(){return !!this.server}

  /** One change at a time. */
  private queue<T>(job:()=>Promise<T>){
    const next=this.work.then(job,job)
    this.work=next.catch(()=>{})
    return next
  }
  private async state():Promise<State|undefined>{
    try{
      const value=JSON.parse(await readFile(this.file,'utf8'))
      if(Number.isInteger(value.port)&&value.port>0&&value.port<65536&&typeof value.holder==='string'&&typeof value.claim==='string')return value
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT'&&!(error instanceof SyntaxError))throw error
    }
  }
  private async write(port:number,holder:string){
    this.claim=randomUUID()
    await mkdir(this.options.root,{recursive:true})
    const draft=this.file+'.'+this.claim
    await writeFile(draft,JSON.stringify({port,holder,claim:this.claim}))
    await rename(draft,this.file)
  }
  private async load(){
    try{
      const list=JSON.parse(await this.options.store.get()??'[]')
      this.secrets=Array.isArray(list)?list.filter(validSecret).slice(-PHONES):[]
    }catch{this.secrets=[]}
  }
  private async listen(port:number){
    this.server=await servePhone({
      port,read:this.options.read,connected:this.options.connected,
      secrets:()=>this.pending?[...this.secrets,this.pending]:this.secrets,
      seen:secret=>{if(secret===this.pending)void this.queue(()=>this.keep(secret)).catch(()=>{})},
      forget:secret=>this.queue(()=>this.drop(secret)),
    })
    if(this.closed)this.release()
  }
  private release(){
    this.server?.close()
    this.server=undefined
    this.free=Date.now()
  }
  private async keep(secret:string){
    if(secret!==this.pending||!this.server)return
    this.pending=undefined
    this.secrets=[...this.secrets,secret].slice(-PHONES)
    await this.options.store.set(JSON.stringify(this.secrets))
    await this.write(this.server.port,this.options.window)
    this.options.paired?.()
  }
  private async drop(secret:string){
    if(!this.secrets.includes(secret))return
    this.secrets=this.secrets.filter(item=>item!==secret)
    if(!this.secrets.length)return this.clear()
    await this.options.store.set(JSON.stringify(this.secrets))
    const state=await this.state()
    if(state)await this.write(state.port,state.holder)
  }
  private async clear(){
    this.secrets=[]
    await this.options.store.set(undefined)
    await rm(this.file,{force:true})
  }

  /** Called every two seconds. Without a remembered phone it only looks for the file. */
  tick(){return this.queue(()=>this.step())}
  private async step(){
    if(this.closed)return
    const {window,patience=12000}=this.options
    const state=await this.state()
    if(!state){
      if(!this.pending&&(this.server||this.secrets.length)){this.secrets=[];this.release()}
      return
    }
    const mine=state.holder===window
    if(state.claim!==this.claim){
      this.claim=state.claim
      await this.load()
      if(this.server&&!mine){this.pending=undefined;this.release()}
    }
    if(this.server||!this.secrets.length)return
    if(mine&&!this.announced)await this.write(state.port,window)
    this.announced=true
    if(!mine&&Date.now()-this.free<patience)return
    // Another window may still be closing the port.
    await this.listen(state.port).catch(()=>{})
  }

  /** Makes this window the one that answers, and returns what the code on screen must contain. */
  pair(){
    return this.queue(async()=>{
      await this.load()
      this.pending=newSecret()
      await this.take()
      return {port:this.server!.port,secret:this.pending}
    })
  }
  /** The remembered phones get the data of this window from now on. */
  move(){return this.queue(()=>this.take())}
  private async take(){
    const {window}=this.options,state=await this.state()
    this.announced=true
    if(this.server&&state?.holder===window)return
    if(state){
      await this.write(state.port,window)
      for(let attempt=0;!this.server&&attempt<14;attempt++){
        if(attempt)await new Promise(done=>setTimeout(done,300))
        await this.listen(state.port).catch(()=>{})
      }
    }
    if(!this.server){
      await this.listen(0)
      await this.write(this.server!.port,window)
    }
  }
  /** Ends an unused code. */
  cancel(){
    return this.queue(async()=>{
      if(!this.pending)return
      this.pending=undefined
      if(this.secrets.length)return
      this.release()
      await rm(this.file,{force:true})
    })
  }
  forget(){
    return this.queue(async()=>{
      this.pending=undefined
      this.release()
      await this.clear()
    })
  }
  dispose(){
    this.closed=true
    this.pending=undefined
    this.release()
  }
}
