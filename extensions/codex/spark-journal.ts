import type {View} from './world3d'

export type Journal={
  views:Record<string,View>
  relics:string[]
  memories:{relic:string;map:string;at:number}[]
  tools:boolean;lens:boolean;spin:boolean;card:boolean
}
export const blank=():Journal=>({views:{},relics:[],memories:[],tools:false,lens:false,spin:false,card:true})
const key=(name:string)=>'spark-3d-'+name
const id=(s:unknown)=>typeof s==='string'&&/^[a-z0-9-]{1,48}$/.test(s)
const map=(s:string)=>['valley','grand','sunwake','moonwell','kanto','johto','hoenn','sinnoh','unova','kalos','alola','galar','paldea'].includes(s)
export function journal(value:unknown):Journal{
  const v=value as Journal
  if(!v||!Array.isArray(v.relics)||v.relics.length>128||!v.relics.every(id)||new Set(v.relics).size!==v.relics.length||
    !Array.isArray(v.memories)||v.memories.length>128||!v.memories.every(m=>m&&v.relics.includes(m.relic)&&map(m.map)&&Number.isSafeInteger(m.at)&&m.at>0&&m.at<8640000000000000)||
    ![v.tools,v.lens,v.spin,v.card].every(b=>typeof b==='boolean')||
    !v.views||typeof v.views!=='object'||Array.isArray(v.views))throw Error('Invalid Spark journal.')
  const out=blank()
  for(const [name,view] of Object.entries(v.views)){
    if(!map(name)||!view||!Array.isArray(view.spot)||view.spot.length!==2||view.zoom<=0||
      ![view.zoom,view.yaw,view.pitch,...view.spot].every(n=>Number.isFinite(n)&&Math.abs(n)<1e6))throw Error('Invalid Spark camera.')
    const {zoom,yaw,pitch,spot}=view
    out.views[name]={zoom,yaw,pitch,spot}
  }
  return {...out,relics:v.relics,memories:v.memories.map(({relic,map,at})=>({relic,map,at})),tools:v.tools,lens:v.lens,spin:v.spin,card:v.card}
}

/** Migrate the previous per-webview storage on first open. */
export function readJournal():Journal{
  const v=blank()
  try{
    for(const name of ['views','relics','memories'] as const){
      const raw=localStorage.getItem(key(name))
      if(raw)try{Object.assign(v,journal({...v,[name]:JSON.parse(raw)}))}catch{}
    }
    v.tools=localStorage.getItem(key('tools'))==='open'
    v.lens=localStorage.getItem(key('lens'))==='open'
    v.spin=localStorage.getItem(key('spin'))==='on'
    v.card=localStorage.getItem(key('card'))!=='off'
  }catch{}
  return v
}
export function cacheJournal(v:Journal){
  try{
    for(const name of ['views','relics','memories'] as const)localStorage.setItem(key(name),JSON.stringify(v[name]))
    for(const name of ['tools','lens'] as const)localStorage.setItem(key(name),v[name]?'open':'folded')
    for(const name of ['spin','card'] as const)localStorage.setItem(key(name),v[name]?'on':'off')
  }catch{}
}
