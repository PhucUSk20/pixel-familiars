import {createServer,type Socket} from 'node:net'
import {createSocket} from 'node:dgram'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {findTag,localAddress,openFrame,requestTag,seal,sessionKey,type PhoneSnapshot} from './phone-wire'

export function addresses(){
  return Object.entries(networkInterfaces()).flatMap(([name,entries])=>
    (entries??[]).filter(entry=>entry.family==='IPv4'&&!entry.internal&&localAddress(entry.address))
      .map(entry=>({name,host:entry.address})))
}
export const newSecret=()=>randomBytes(32).toString('base64')
export const pairingCode=(host:string,port:number,secret:string)=>'spark://'+host+':'+port+'/'+secret

/** A phone that sends nothing for this long is away. Its key stays valid. */
const AWAY=30000
type Options={
  /** 0 lets the system choose a free port. */
  port:number
  /** Keys of the remembered phones and of the code on screen. */
  secrets:()=>string[]
  /** `work`: the phone also wants to know when a task is done. */
  read:(work:boolean)=>PhoneSnapshot
  connected:(on:boolean)=>void
  /** The phone with this key sent its first valid request. */
  seen?:(secret:string)=>void
  forget?:(secret:string)=>void|Promise<void>
}

export async function servePhone({port,secrets,read,connected,seen,forget}:Options){
  let closed=false,paired=false
  let away:ReturnType<typeof setTimeout>|undefined
  const sockets=new Set<Socket>()
  const keys=new Map<string,Promise<CryptoKey>>()
  const last=new Map<string,{seq:number;at:number}>()
  const local=(host?:string)=>!!host&&(localAddress(host)||host==='127.0.0.1')
  async function open(frame:string,tag:string){
    const current=secrets()
    for(const secret of keys.keys())if(!current.includes(secret)){keys.delete(secret);last.delete(secret)}
    for(const secret of current){
      if(!keys.has(secret))keys.set(secret,sessionKey(secret))
      const key=await keys.get(secret)!
      const value=await openFrame(key,frame,tag).catch(()=>undefined) as {seq?:number;forget?:boolean;find?:boolean;work?:boolean}|undefined
      if(value)return {secret,key,value}
    }
    throw Error('Unknown phone')
  }
  const server=createServer(socket=>{
    if(!local(socket.remoteAddress)){socket.destroy();return}
    sockets.add(socket)
    socket.on('close',()=>sockets.delete(socket))
    socket.on('error',()=>socket.destroy())
    socket.setTimeout(4000,()=>socket.destroy())
    socket.setEncoding('ascii')
    let data=''
    socket.on('data',chunk=>{
      data+=chunk
      if(data.length>512){socket.destroy();return}
      if(!data.endsWith('\n'))return
      socket.pause()
      void reply(data.trim(),socket).catch(()=>socket.destroy())
    })
  })
  const finder=createSocket('udp4')
  function leave(){
    clearTimeout(away)
    if(!paired)return
    paired=false
    connected(false)
  }
  function close(){
    if(closed)return
    closed=true
    for(const socket of sockets)socket.destroy()
    server.close()
    try{finder.close()}catch{/* It never opened. */}
    leave()
  }
  async function reply(frame:string,socket:Socket){
    const {secret,key,value}=await open(frame,requestTag)
    const before=last.get(secret),now=Date.now()
    // A clock that was set back must not lock out a phone that returns later.
    if(closed||!Number.isSafeInteger(value.seq)||before&&value.seq!<=before.seq&&now-before.at<AWAY)throw Error('Invalid request')
    last.set(secret,{seq:value.seq!,at:now})
    if(value.forget===true){
      await forget?.(secret)
      const result=await seal(key,{forgotten:true},frame)
      if(!closed)socket.end(result+'\n')
      if(!secrets().length)leave()
      return
    }
    if(!before)seen?.(secret)
    clearTimeout(away)
    away=setTimeout(leave,AWAY)
    if(!paired){paired=true;connected(true)}
    const result=await seal(key,read(value.work===true),frame)
    if(!closed)socket.end(result+'\n')
  }
  server.maxConnections=8
  await new Promise<void>((resolve,reject)=>{
    server.once('error',reject)
    server.listen(port,'0.0.0.0',()=>{server.off('error',reject);resolve()})
  })
  server.on('error',close)
  const address=server.address()
  if(!address||typeof address==='string'){close();throw Error('Network unavailable')}
  const listening=address.port
  finder.on('message',(data,from)=>{
    if(closed||data.length>512||!local(from.address))return
    const frame=data.toString('ascii')
    void open(frame,findTag).then(async({key})=>{
      const result=await seal(key,{port:listening},frame)
      if(!closed)finder.send(result,from.port,from.address)
    }).catch(()=>{})
  })
  // Without the finder, the phone still reaches the address it knows.
  finder.on('error',()=>{try{finder.close()}catch{/* Already closed. */}})
  finder.bind(listening,'0.0.0.0')
  return {port:listening,close,get paired(){return paired}}
}
