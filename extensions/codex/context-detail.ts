import {object} from './protocol'

/** What fills the context of a conversation. Only names of kinds and token counts, never any text. */
export const PARTS={
  system:['System, tools and memory','#8f9bb3'],
  summary:['Summary of earlier work','#b69cff'],
  prompts:['Your messages','#6eafff'],
  replies:['Replies and thinking','#54c4a5'],
  files:['Files read and edited','#ffb86b'],
  shell:['Commands','#f2d06b'],
  web:['Web','#7fd6f5'],
  agents:['Agents','#ff9ec4'],
  mcp:['Connected tools','#d58cf0'],
  other:['Other tools','#c0a58a'],
  images:['Pictures','#ff8a80'],
  cached:['Kept from before (cached)','#6eafff'],
  fresh:['New in the last request','#ffb86b'],
  reasoning:['Reasoning','#b69cff'],
  answer:['Last reply','#54c4a5'],
} as const
export type Part=keyof typeof PARTS
export type ContextDetail={
  used:number;window:number;parts:[Part,number][];
  /** The parts are measured by the length of the text, and add up to the reported total. */
  estimated?:boolean;
  model?:string;cached?:number;output?:number;turns?:number;tools?:number;
  /** How often the conversation was compacted, and how full it was the last time. */
  packed?:number;packedAt?:number
}
const count=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?Math.round(v):undefined

/** Checks what comes from the host, so nothing but numbers and a model name can reach the page. */
export function contextDetail(value:unknown):ContextDetail|undefined{
  const input=object(value),used=count(input.used),window=count(input.window)
  if(used===undefined||!window||!Array.isArray(input.parts))return
  const parts=input.parts.flatMap((p):[Part,number][]=>{
    const n=Array.isArray(p)?count(p[1]):undefined
    return n&&typeof p[0]==='string'&&Object.hasOwn(PARTS,p[0])?[[p[0] as Part,n]]:[]
  }).slice(0,Object.keys(PARTS).length)
  const detail:ContextDetail={used,window,parts}
  if(input.estimated===true)detail.estimated=true
  if(typeof input.model==='string'&&input.model)detail.model=input.model.replace(/[^\w .()-]/g,'').slice(0,40)
  for(const key of ['cached','output','turns','tools','packed','packedAt'] as const){const n=count(input[key]);if(n)detail[key]=n}
  return detail
}

/** The last request that Codex reported, in its own figures. */
export function codexContext(payload:Record<string,unknown>):ContextDetail|undefined{
  const info=object(payload.info),last=object(info.last_token_usage),window=count(info.model_context_window),used=count(last.total_tokens)
  if(!window||used===undefined)return
  const input=count(last.input_tokens)??0,cached=Math.min(input,count(last.cached_input_tokens)??0),output=count(last.output_tokens)??0,reasoning=Math.min(output,count(last.reasoning_output_tokens)??0)
  return contextDetail({used,window,cached,output:count(object(info.total_token_usage).output_tokens),parts:[['cached',cached],['fresh',input-cached],['reasoning',reasoning],['answer',output-reasoning]]})
}

/** About so many characters make a token, and a picture is worth so many tokens. */
const LETTERS=3.6,PICTURE=1500
type Weight={text:number;images:number}
/** How much a message weighs in tokens. Only lengths are looked at. */
export function weigh(value:unknown,into:Weight={text:0,images:0},depth=0):Weight{
  if(typeof value==='string')into.text+=value.length/LETTERS
  else if(typeof value==='number'||typeof value==='boolean')into.text+=1
  else if(depth>12)return into
  else if(Array.isArray(value))for(const v of value)weigh(v,into,depth+1)
  else if(value&&typeof value==='object'){
    const row=value as Record<string,unknown>
    if(row.type==='image'||row.type==='document'&&object(row.source).type==='base64'){into.images+=PICTURE;return into}
    for(const [k,v] of Object.entries(row))if(k!=='signature'&&k!=='cache_control'&&k!=='type'&&k!=='tool_use_id'&&k!=='id')weigh(v,into,depth+1)
  }
  return into
}
/** Which part a tool of Claude Code belongs to. */
export const kindOfTool=(name:string):Part=>/^mcp__/.test(name)?'mcp':/^(Read|Edit|MultiEdit|Write|NotebookEdit|Glob|Grep|LS)$/.test(name)?'files':/^(Bash|BashOutput|PowerShell|KillShell|Monitor)$/.test(name)?'shell':/^Web/.test(name)?'web':/^(Agent|Task|SendMessage)/.test(name)?'agents':'other'

/**
 * Follows what fills the context of a Claude Code conversation. The total of each request is exact. The parts are
 * weighed by their length: what is there before the first request and is not a message must be the system, its tools and memory.
 */
export class ContextMeter{
  private parts=new Map<Part,number>()
  private base?:number
  private calls=new Map<string,Part>()
  private reply?:{id:string;out:number;text:number;tools:number}
  private packed=0
  private packedAt=0
  private put(part:Part,value:unknown){const w=weigh(value);this.add(part,w.text);this.add('images',w.images)}
  private add(part:Part,n:number){if(n)this.parts.set(part,(this.parts.get(part)??0)+n)}
  private settle(){
    // What was written and is neither text nor a call must be thinking.
    if(this.reply)this.add('replies',Math.max(this.reply.text,this.reply.out-this.reply.tools))
    this.reply=undefined
  }
  prompt(content:unknown){this.put('prompts',content)}
  hidden(content:unknown){this.put('system',content)}
  summary(content:unknown){this.put('summary',content)}
  result(id:string,content:unknown){this.put(this.calls.get(id)??'other',content);this.calls.delete(id)}
  /** One row of a reply. All rows of one reply have the same id. It answers with the new state when a request was made. */
  message(id:string,blocks:readonly Record<string,unknown>[],used:number,window:number,output:number):ContextDetail|undefined{
    let detail:ContextDetail|undefined
    if(this.reply?.id!==id){
      this.settle()
      if(used>0){
        const known=[...this.parts.values()].reduce((a,b)=>a+b,0)
        this.base??=Math.max(0,used-known)
        const base=Math.min(used,this.base),scale=known?(used-base)/known:0,parts=[...this.parts].map(([k,n]):[Part,number]=>[k,n*scale])
        const own=parts.find(p=>p[0]==='system')
        if(own)own[1]+=known?base:used;else parts.push(['system',known?base:used])
        detail={used,window,estimated:true,parts:parts.map(([k,n]):[Part,number]=>[k,Math.round(n)]).filter(p=>p[1]>0).sort((a,b)=>b[1]-a[1])}
        if(this.packed)Object.assign(detail,{packed:this.packed,packedAt:this.packedAt})
      }
      this.reply={id,out:0,text:0,tools:0}
    }
    const reply=this.reply!
    reply.out=Math.max(reply.out,output)
    for(const b of blocks){
      if(b.type==='tool_use'){
        const part=kindOfTool(String(b.name??'')),{text}=weigh(b.input)
        this.add(part,text);reply.tools+=text
        if(typeof b.id==='string'){this.calls.set(b.id,part);if(this.calls.size>500)this.calls.delete(this.calls.keys().next().value!)}
      }else reply.text+=weigh(b.type==='text'?b.text:b.thinking).text
    }
    return detail
  }
  /** The conversation was compacted: everything but the summary is gone. */
  compact(before:unknown){this.parts.clear();this.calls.clear();this.reply=this.base=undefined;this.packed++;this.packedAt=count(before)??0}
}
