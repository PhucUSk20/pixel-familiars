import {arenaHudState, type ArenaUsage} from './arena-hud'
import {sessionRows} from './world3d/session-panel'
import type {WorkMood} from './work-mood'

export type PhoneLoad={cpu:number|null;bytes:number}
export type PhoneMachine={cpu:number|null;used:number;total:number;own?:PhoneLoad;graphics?:PhoneLoad}
export type PhoneGemini={count:number;reset:number;context?:number;partial?:boolean}
export type PhoneSnapshot=Pick<ArenaUsage,'codex'|'claude'|'detail'|'claudeEnabled'> & {
  busy:boolean;machine?:PhoneMachine;gemini?:PhoneGemini
  /** What the island on the computer hears. Older phones do not ask for it. */
  work?:WorkMood
}
const percent=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100?n:null
const load=(item?:PhoneLoad)=>item&&Number.isSafeInteger(item.bytes)&&item.bytes>=0?{cpu:percent(item.cpu),bytes:item.bytes}:undefined
const count=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0
/** Facts, counters and session states. Never names, commands or text. */
export function phoneWork(value:unknown):WorkMood|undefined{
  if(!value||typeof value!=='object')return
  const w=value as WorkMood
  return {busy:w.busy===true,running:w.running===true,failing:w.failing===true,passed:count(w.passed),fresh:w.fresh===true,
    finished:count(w.finished),rung:w.rung===true,asked:count(w.asked),sent:w.sent===true,sessions:sessionRows(w.sessions)}
}
export function phoneSnapshot(usage:ArenaUsage,busy:boolean,machine?:PhoneMachine,gemini?:PhoneGemini,work?:unknown):PhoneSnapshot {
  const clean=arenaHudState(usage)
  const result:PhoneSnapshot={codex:clean.codex,claude:clean.claude,claudeEnabled:clean.claudeEnabled,busy:busy===true}
  if(clean.detail)result.detail=clean.detail
  if(machine&&Number.isSafeInteger(machine.total)&&machine.total>0&&Number.isSafeInteger(machine.used)&&machine.used>=0&&machine.used<=machine.total){
    result.machine={cpu:percent(machine.cpu),used:machine.used,total:machine.total,own:load(machine.own),graphics:load(machine.graphics)}
  }
  if(gemini&&Number.isSafeInteger(gemini.count)&&gemini.count>=0&&Number.isSafeInteger(gemini.reset)&&gemini.reset>0&&gemini.reset<8640000000000){
    result.gemini={count:gemini.count,reset:gemini.reset,context:percent(gemini.context)??undefined,partial:gemini.partial===true}
  }
  const mood=phoneWork(work)
  if(mood)result.work=mood
  return result
}
export const localAddress=(host:string)=>{
  const parts=host.split('.')
  if(parts.length!==4||!parts.every(p=>/^\d{1,3}$/.test(p)&&Number(p)<=255))return false
  const [a,b]=parts.map(Number)
  return a===10||a===192&&b===168||a===172&&b>=16&&b<=31
}
export const encode=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes))
const decode=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0))
export const sessionKey=(secret:string)=>crypto.subtle.importKey('raw',decode(secret),'AES-GCM',false,['encrypt','decrypt'])
const utf8=new TextEncoder()
/** Longest frame that either side reads. */
export const FRAME=16384

// Each request is authenticated. The response is bound to its exact request.
export async function seal(key:CryptoKey,value:unknown,context:string){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(context)},key,utf8.encode(JSON.stringify(value)))
  return encode(new Uint8Array([...iv,...new Uint8Array(data)]))
}
export async function openFrame(key:CryptoKey,frame:string,context:string):Promise<unknown>{
  if(frame.length>FRAME)throw Error('Frame too large')
  const data=decode(frame)
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:utf8.encode(context)},key,data.slice(12))
  return JSON.parse(new TextDecoder().decode(plain))
}
export const requestTag='spark-usage-v1'
/** A broadcast that asks where the paired Mac is now. */
export const findTag='spark-find-v1'
export type Send=(frame:string)=>Promise<string>
export type Found={host:string;port:number}
async function ask(key:CryptoKey,value:object,send:Send){
  const request=await seal(key,value,requestTag)
  return openFrame(key,await send(request),request)
}
export async function requestUsage(key:CryptoKey,seq:number,send:Send){
  const value=await ask(key,{seq,work:true},send) as PhoneSnapshot
  return phoneSnapshot(arenaHudState(value),value.busy,value.machine,value.gemini,value.work)
}
/** Asks the Mac to drop this key. */
export async function requestForget(key:CryptoKey,seq:number,send:Send){
  return (await ask(key,{seq,forget:true},send) as {forgotten?:boolean}).forgotten===true
}
/** Only the Mac that holds the key can answer. Its address is the sender of the valid reply. */
export async function findMac(key:CryptoKey,send:(frame:string)=>Promise<{host:string;frame:string}[]>):Promise<Found|undefined>{
  const request=await seal(key,{find:true},findTag)
  for(const {host,frame} of await send(request)){
    if(!localAddress(host))continue
    try{
      const {port}=await openFrame(key,frame,request) as {port?:number}
      if(Number.isInteger(port)&&port!>0&&port!<65536)return {host,port:port!}
    }catch{/* Another device answered. */}
  }
}
