import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const pacific = new Intl.DateTimeFormat('en-US', {timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'})
// Daily Gemini limits roll over at midnight Pacific, including DST changes.
export function dailyWindow(now:number) {
  const day = pacific.format(now)
  function boundary(direction:1|-1) {
    let lo=0, hi=26*3600000
    while (hi-lo>1) {
      const mid=Math.floor((lo+hi)/2)
      if (pacific.format(now+direction*mid)===day) lo=mid
      else hi=mid
    }
    return direction===1 ? now+hi : now-lo
  }
  return {start:boundary(-1), reset:boundary(1)/1000}
}

type Turn = {time:number, context?:number}
type Request = {timestamp?:number, modelId?:string, result?:Result}
type Result = {usage?:{prompt_tokens?:number},metadata?:{usage?:{prompt_tokens?:number}}}

// Replay only request headers and usage patches. Never retain messages or summaries.
export function hydrogenTurns(data:string) {
  const turns:(Turn|undefined)[]=[]
  function update(index:number,result?:Result) {
    const turn=turns[index]
    const tokens=result?.usage?.prompt_tokens ?? result?.metadata?.usage?.prompt_tokens
    if(turn && typeof tokens==='number' && Number.isFinite(tokens) && tokens>=0)
      turn.context=Math.max(0,100-100*tokens/1_000_000)
  }
  function add(r:Request,index:number) {
    turns[index]=typeof r?.modelId==='string' && /(?:^|\/)gemini-4-hydrogen$/i.test(r.modelId)
      && /^(?:gemini\/|gemini-4-hydrogen$)/i.test(r.modelId) && typeof r.timestamp==='number' ? {time:r.timestamp} : undefined
    update(index,r?.result)
  }
  for(const line of data.split('\n')){
    if(!line.includes('"requests"') || (!line.includes('"modelId"') && !line.includes('"result"') && !line.includes('"k":["requests"]') && !line.includes('"kind":0'))) continue
    try {
      const {kind,k,v,i}=JSON.parse(line)
      if(kind===0 && Array.isArray(v?.requests)){
        turns.length=0
        v.requests.forEach(add)
      } else if(k?.[0]==='requests'){
        if(k.length===1 && Array.isArray(v)){
          if(kind===1) turns.length=0
          else if(Number.isInteger(i) && i>=0 && i<=turns.length) turns.length=i
          for(const request of v) add(request,turns.length)
        } else if(Number.isInteger(k[1]) && k[1]>=0 && k[1]<turns.length){
          if(k.length===2 && v) add(v,k[1])
          else if(k.length===3 && k[2]==='result') update(k[1],v)
        }
      }
    } catch { /* Copilot may still be writing the final record. */ }
  }
  return turns.filter((t):t is Turn=>!!t)
}

export class HydrogenMonitor {
  private cache=new Map<string,{stamp:string,turns:Turn[]}>()
  constructor(private folder:string){}
  async sample(now=Date.now()){
    const {start,reset}=dailyWindow(now)
    let count=0,latest:Turn|undefined,partial=false
    const next=new Map<string,{stamp:string,turns:Turn[]}>()
    for(const file of await readdir(this.folder)){
      if(!/^[a-f0-9-]+\.jsonl$/i.test(file)) continue
      try {
        const path=join(this.folder,file)
        const info=await stat(path)
        if(info.mtimeMs<start) continue
        if(info.size>16*1024*1024){partial=true;continue}
        const stamp=info.mtimeMs+'-'+info.size
        let entry=this.cache.get(file)
        if(entry?.stamp!==stamp) entry={stamp,turns:hydrogenTurns(await readFile(path,'utf8'))}
        next.set(file,entry)
        for(const turn of entry.turns) if(turn.time>=start && turn.time<=now){
          count++
          if(!latest || latest.time<turn.time) latest=turn
        }
      } catch {partial=true}
    }
    this.cache=next
    return {count,reset,context:latest?.context,partial}
  }
}
