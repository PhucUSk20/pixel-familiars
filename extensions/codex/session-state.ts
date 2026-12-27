export const states = ['working','approval','testing','completed','failed','idle'] as const
export type LightState = typeof states[number]
export type SessionLight = { kind:'claude'|'codex'; number:number; state:LightState; pulse:number; key?:string; model?:string; effort?:Effort; since?:number; ended?:number }

export const efforts=['minimal','low','medium','high','xhigh','max'] as const
export type Effort=typeof efforts[number]
export function readEffort(raw:unknown):Effort|undefined{
  const value=typeof raw==='string'?raw.toLowerCase():undefined
  return efforts.find(v=>v===value)
}
export function modelName(raw:unknown):string|undefined{
  if(typeof raw!=='string'||raw.length>64)return
  const claude=/^claude-(opus|sonnet|haiku)-(\d+)(?:[-.](\d{1,2}))?(?:-\d{8})?(?:\[1m\])?$/i.exec(raw)
  if(claude)return claude[1][0].toUpperCase()+claude[1].slice(1).toLowerCase()+' '+claude[2]+(claude[3]?'.'+claude[3]:'')
  if(/^(gpt-\d+(?:\.\d+)?|o[1-9]|codex)(?:-[a-z0-9.]+)*$/i.test(raw))
    return raw.replace(/^gpt-/i,'GPT-').replace(/(^codex)|-([a-z][a-z0-9.]*)/gi,(_,first:string,next:string)=>{
      const word=first||next
      return (first?'':' ')+word[0].toUpperCase()+word.slice(1)
    })
}
