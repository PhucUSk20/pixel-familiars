import {execFile} from 'node:child_process'
import {readFile,readdir} from 'node:fs/promises'
import {cpus} from 'node:os'

export type Load={/** Percent of the whole processor, all cores together. */cpu:number|null;bytes:number}
export type OwnReading={own:Load;graphics?:Load}
type Process={pid:number;parent:number;command:string}
type Use={seconds:number;bytes:number}
/** How the system tells about processes. Only numbers and the command line of VS Code itself are looked at. */
export type Probe={list():Promise<Process[]>;threads(pids:number[]):Promise<Map<number,number>>;use(pids:number[]):Promise<Map<number,Use>>}

const ps=(...args:string[])=>new Promise<string>((done,fail)=>execFile('/bin/ps',args,{maxBuffer:16<<20,timeout:5000,env:{...process.env,LC_ALL:'C'}},(e,out)=>e&&!out?fail(e):done(out)))
/** `584:32.72`, `01:02:03` or `2-01:02:03` in seconds. */
export const seconds=(time:string)=>{const [clock,days]=time.split('-').reverse();return clock.split(':').reduce((s,n)=>s*60+Number(n),0)+Number(days??0)*86400}
export const processes=(out:string):Process[]=>out.split('\n').flatMap(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/);return m?[{pid:Number(m[1]),parent:Number(m[2]),command:m[3]}]:[]})
/** `ps -M` writes the process in the first line of each group and leaves it out in the others. */
export function threadsOf(out:string){
  const found=new Map<number,number>();let pid=0
  for(const line of out.split('\n').slice(1)){const m=line.match(/^\S+\s+(\d+)\s/);if(m)pid=Number(m[1]);if(line.trim()&&pid)found.set(pid,(found.get(pid)??0)+1)}
  return found
}
const mac:Probe={
  list:async()=>processes(await ps('-axww','-o','pid=,ppid=,command=')),
  threads:async pids=>threadsOf(await ps('-M','-p',pids.join())),
  use:async pids=>new Map((await ps('-o','pid=,time=,rss=','-p',pids.join())).split('\n').flatMap(line=>{const [pid,time,rss]=line.trim().split(/\s+/);return rss?[[Number(pid),{seconds:seconds(time),bytes:Number(rss)*1024}] as [number,Use]]:[]})),
}
const each=async<T>(pids:number[],read:(pid:number)=>Promise<T>)=>new Map((await Promise.all(pids.map(async pid=>{try{return [[pid,await read(pid)]] as [number,T][]}catch{return []}}))).flat())
const linux:Probe={
  list:mac.list,
  threads:pids=>each(pids,async pid=>(await readdir('/proc/'+pid+'/task')).length),
  use:pids=>each(pids,async pid=>{
    const [stat,pages]=await Promise.all([readFile('/proc/'+pid+'/stat','utf8'),readFile('/proc/'+pid+'/statm','utf8')]),f=stat.slice(stat.lastIndexOf(')')+2).split(' ')
    return {seconds:(Number(f[11])+Number(f[12]))/100,bytes:Number(pages.split(' ')[1])*4096}
  }),
}
export const systemProbe=():Probe|undefined=>process.platform==='darwin'?mac:process.platform==='linux'?linux:undefined

/** Pages of VS Code: everything below its main process that draws. */
export function pagesOf(all:readonly Process[],self:number){
  const by=new Map(all.map(p=>[p.pid,p])),home=(command:string)=>command.match(/^.*?\.app\//)?.[0]??command.match(/^(\/.*\/)[^/ ]+(?: |$)/)?.[1]
  let main=by.get(self);const root=main&&home(main.command)
  if(!main||!root)return
  for(let up=by.get(main.parent);up&&up.pid>1&&up.command.startsWith(root);up=by.get(main.parent))main=up
  const below=(p:Process|undefined,n=0):boolean=>!!p&&n<9&&(p.pid===main!.pid||below(by.get(p.parent),n+1)),ours=all.filter(p=>p.command.startsWith(root)&&below(p))
  return {pages:ours.filter(p=>p.command.includes('--type=renderer')).map(p=>p.pid),graphics:ours.find(p=>p.command.includes('--type=gpu-process'))?.pid}
}
const WORKERS=7
/**
 * Finds the process that draws Spark and tells how much it takes. VS Code gives no names to its pages, so the page starts a few
 * workers that do nothing for a moment: only one process has that many more threads, and loses them again.
 */
export class OwnLoad{
  private own?:number
  private graphics?:number
  private last=new Map<number,{at:number;seconds:number}>()
  private busy=false
  private next=0
  private tries=0
  constructor(private hold:(workers:number)=>Promise<boolean>,private probe=systemProbe(),private self=process.pid,private cores=cpus().length){}
  get found(){return this.own!==undefined}
  /** Start again: the page was loaded anew. */
  reset(now=Date.now()){this.own=undefined;this.last.clear();this.tries=0;this.next=now+5000}
  async find(){
    const {probe}=this,found=probe&&pagesOf(await probe.list(),this.self)
    if(!probe||!found?.pages.length)return false
    const before=await probe.threads(found.pages)
    let during:Map<number,number>|undefined,after:Map<number,number>|undefined
    try{if(await this.hold(WORKERS))during=await probe.threads(found.pages)}finally{if(await this.hold(0))after=await probe.threads(found.pages)}
    if(!during||!after)return false
    const more=found.pages.filter(p=>during.get(p)!-(before.get(p)??1e9)>=WORKERS-1&&during.get(p)!-(after.get(p)??1e9)>=WORKERS-2)
    if(more.length!==1)return false
    this.own=more[0];this.graphics=found.graphics;this.last.clear()
    return true
  }
  async sample(now=Date.now()):Promise<OwnReading|undefined>{
    if(this.busy||!this.probe)return
    this.busy=true
    try{
      if(this.own===undefined){
        if(now<this.next||this.tries>=5)return
        this.next=now+8000*++this.tries
        if(!await this.find())return
      }
      const pids=[this.own!,...this.graphics?[this.graphics]:[]],use=await this.probe.use(pids),at=Date.now()
      if(!use.has(this.own!)){this.reset(now);return}
      const load=(pid:number):Load=>{const u=use.get(pid)!,was=this.last.get(pid);this.last.set(pid,{at,seconds:u.seconds});return {cpu:was&&at>was.at?Math.max(0,Math.min(100,(u.seconds-was.seconds)*1e5/(at-was.at)/this.cores)):null,bytes:u.bytes}}
      return {own:load(this.own!),...(this.graphics&&use.has(this.graphics)?{graphics:load(this.graphics)}:{})}
    }catch{return}finally{this.busy=false}
  }
}
