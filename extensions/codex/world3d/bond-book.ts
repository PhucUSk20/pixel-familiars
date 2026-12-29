// What the legends feel for each other, as plain data. The host checks and keeps it too, so nothing of the 3D world is imported here.

/** `heart` -1 enemies .. 1 one heart. `wins` counts the fights that the first and the second of the pair have won, `last` who won the last one,
    and `aid` how often one of them came to help the other. */
export type Bond={heart:number;wins:[number,number];last?:0|1;aid:number}
/** `pairs` by the two ids in the order of the alphabet, `lands` the ground that somebody holds as its own, by map and place. */
export type BondBook={pairs:Record<string,Bond>;lands:Record<string,string>}
export const noBonds=():BondBook=>({pairs:{},lands:{}})

/** `rivals` fight whenever they meet, `kin` and `allies` stand by each other, `bane` is the harm that the first one did to the second, who keeps away,
    `maker` watches over the second, and `awe` is respect without friendship. */
export type Tie='rivals'|'kin'|'allies'|'bane'|'maker'|'awe'
const HEART:Record<Tie,number>={rivals:-.65,kin:.95,allies:.7,bane:-.85,maker:.6,awe:.15}
/** Out of their stories: who they are to each other before anything has happened here. */
export const TIES:readonly (readonly [string,string,Tie,string])[]=[
  ['dialga','palkia','rivals','Time and space have never agreed'],
  ['giratina','arceus','rivals','Arceus banished it to the Distortion World'],
  ['giratina','dialga','rivals','Time pulls at the world of its exile'],
  ['giratina','palkia','rivals','Space holds the walls of its exile'],
  ['arceus','dialga','maker','It gave shape to time'],
  ['arceus','palkia','maker','It gave shape to space'],
  ['mewtwo-m','mewtwo-f','allies','Made by people, and free of them'],
  ['ho-oh','lugia','awe','One keeps the sky, the other the sea'],
  ['groudon','kyogre','rivals','Land and sea have fought since the first age'],
  ['rayquaza','groudon','awe','It calms the one who raises the land'],
  ['rayquaza','kyogre','awe','It calms the one who raises the sea'],
  ['rayquaza','deoxys','rivals','It guards the sky against what falls from space'],
  ['latias','latios','kin','Brother and sister'],
  ['reshiram','zekrom','rivals','Truth and ideals, once one dragon'],
  ['kyurem','reshiram','bane','It longs to be filled with truth'],
  ['kyurem','zekrom','bane','It longs to be filled with ideals'],
  ['xerneas','yveltal','rivals','One gives life, the other takes it'],
  ['zygarde','xerneas','awe','It watches over the balance'],
  ['zygarde','yveltal','awe','It watches over the balance'],
  ['zygarde','hoopa','rivals','It guards the order that the rings undo'],
  ['solgaleo','lunala','kin','Sun and moon of one sky'],
  ['necrozma','solgaleo','bane','It hungers for the light of the sun'],
  ['necrozma','lunala','bane','It hungers for the light of the moon'],
  ['zacian','zamazenta','kin','Sword and shield of the Darkest Day'],
  ['eternatus','zacian','rivals','They fought in the Darkest Day'],
  ['eternatus','zamazenta','rivals','They fought in the Darkest Day'],
  ['calyrex-ice','calyrex-shadow','awe','One king, two steeds'],
  ['eternatus','calyrex-shadow','rivals','The king guards the land that it drains'],
  ['koraidon','miraidon','rivals','The past and the future share one valley'],
  ['terapagos','koraidon','allies','Its light fills the crater they come from'],
  ['terapagos','miraidon','allies','Its light fills the crater they come from'],
  ['heatran','regigigas','rivals','Fire below and the titan above'],
]
/** Who calms two that fight, by the story of the three. */
export const KEEPERS:readonly (readonly [string,string,string])[]=[['rayquaza','groudon','kyogre'],['zygarde','xerneas','yveltal'],['arceus','dialga','palkia']]
export const keyOf=(a:string,b:string)=>a<b?a+'+'+b:b+'+'+a
const known=new Map(TIES.map(t=>[keyOf(t[0],t[1]),t]))
export const tieOf=(a:string,b:string)=>known.get(keyOf(a,b))
/** Friends from here on, and enemies from there down. */
export const FRIEND=.5,FOE=-.5
/** So many pairs and places are kept at most. */
const MOST=1200
const {min,max,round}=Math
const word=(s:unknown)=>typeof s==='string'&&/^[a-z0-9-]{1,32}$/.test(s)
const count=(n:unknown)=>Number.isSafeInteger(n)&&(n as number)>=0&&(n as number)<1e6

/** Checks what was saved. A journal from before the bonds has none. */
export function bondBook(value:unknown):BondBook{
  if(value===undefined)return noBonds()
  const v=value as BondBook,out=noBonds(),plain=(o:unknown)=>!!o&&typeof o==='object'&&!Array.isArray(o)
  if(!plain(v)||!plain(v.pairs)||!plain(v.lands)||Object.keys(v.pairs).length>MOST||Object.keys(v.lands).length>MOST)throw Error('Invalid Spark bonds.')
  for(const [key,b] of Object.entries(v.pairs)){
    const ids=key.split('+')
    if(ids.length!==2||!ids.every(word)||!(ids[0]<ids[1])||!b||!Number.isFinite(b.heart)||Math.abs(b.heart)>1||!Array.isArray(b.wins)||b.wins.length!==2||!b.wins.every(count)||
      ![undefined,0,1].includes(b.last)||!count(b.aid))throw Error('Invalid Spark bond.')
    out.pairs[key]={heart:b.heart,wins:[b.wins[0],b.wins[1]],...b.last===undefined?{}:{last:b.last},aid:b.aid}
  }
  for(const [key,id] of Object.entries(v.lands)){
    if(!/^[a-z0-9]{1,16}(:[a-z0-9-]{1,12}){1,3}$/.test(key)||!word(id))throw Error('Invalid Spark land.')
    out.lands[key]=id
  }
  return out
}

/** Remembers, and answers what one feels for another. */
export class Memory{
  book:BondBook=noBonds()
  /** Set when there is something new to save. */
  dirty=false
  private seed(a:string,b:string):Bond{const tie=tieOf(a,b);return {heart:tie?HEART[tie[2]]:0,wins:[0,0],aid:0}}
  bond(a:string,b:string):Bond{return this.book.pairs[keyOf(a,b)]??this.seed(a,b)}
  private keep(a:string,b:string){return this.book.pairs[keyOf(a,b)]??=this.seed(a,b)}
  heart(a:string,b:string){return a===b?1:this.bond(a,b).heart}
  /** How often `a` has beaten `b`, and the other way round. */
  score(a:string,b:string):[number,number]{const {wins:[x,y]}=this.bond(a,b);return a<b?[x,y]:[y,x]}
  /** Who won their last fight. */
  victor(a:string,b:string){const {last}=this.bond(a,b);return last===undefined?undefined:(a<b)===(last===0)?a:b}
  /** Whether `a` has a score to settle with `b`: it lost the last time, and they are not friends. */
  grudge(a:string,b:string){return this.victor(a,b)===b&&this.heart(a,b)<FRIEND}
  /** Whether the first one of a story has harmed `a`. */
  harmed(a:string,by:string){const tie=tieOf(a,by);return tie?.[2]==='bane'&&tie[0]===by}
  /** Feelings change a little with all that happens, but never against the story. Returns what they have become, when that is new. */
  feel(a:string,b:string,by:number):'allies'|'rivals'|undefined{
    if(a===b||!word(a)||!word(b))return
    const bond=this.keep(a,b),tie=tieOf(a,b)?.[2],was=bond.heart
    const [low,high]=tie==='kin'?[.8,1]:tie==='allies'||tie==='maker'?[.3,1]:tie==='rivals'?[-1,-.2]:tie==='bane'?[-1,-.3]:[-.9,.9]
    bond.heart=round(max(low,min(high,was+by))*100)/100;this.dirty=true
    return was<FRIEND&&bond.heart>=FRIEND?'allies':was>FOE&&bond.heart<=FOE?'rivals':undefined
  }
  beat(winner:string,loser:string){
    if(winner===loser||!word(winner)||!word(loser))return
    const bond=this.keep(winner,loser),i=winner<loser?0:1
    bond.wins[i]=min(999999,bond.wins[i]+1);bond.last=i;this.dirty=true
  }
  helped(a:string,b:string){if(a===b||!word(a)||!word(b))return;const bond=this.keep(a,b);bond.aid=min(999999,bond.aid+1);this.dirty=true;return this.feel(a,b,.04)}
  holder(land:string):string|undefined{return this.book.lands[land]}
  hold(land:string,id:string){if(word(id)&&this.book.lands[land]!==id){this.book.lands[land]=id;this.dirty=true}}
  forget(){this.book=noBonds();this.dirty=true}
}

/** What the memories say about one pet, the strongest first: for its card and for the settings. */
export function relations(book:BondBook,id:string,name:(id:string)=>string|undefined){
  const memory=new Memory();memory.book=book
  const others=new Set([...Object.keys(book.pairs).filter(k=>k.split('+').includes(id)).map(k=>k.split('+').find(i=>i!==id)!),...TIES.filter(t=>t[0]===id||t[1]===id).map(t=>t[0]===id?t[1]:t[0])])
  const list=[...others].filter(o=>name(o)).map(o=>({id:o,name:name(o)!,heart:memory.heart(id,o),score:memory.score(id,o),grudge:memory.grudge(id,o),fled:memory.harmed(id,o)}))
  const tally=(o:typeof list[number])=>o.name+(o.score[0]+o.score[1]?' '+o.score[0]+'\u2013'+o.score[1]:'')
  const few=(l:typeof list,say:(o:typeof list[number])=>string)=>l.slice(0,4).map(say).join(', ')
  return {
    near:few(list.filter(o=>o.heart>=FRIEND).sort((a,b)=>b.heart-a.heart),o=>o.name),
    against:few(list.filter(o=>o.heart<=FOE).sort((a,b)=>a.heart-b.heart),tally),
    avenge:few(list.filter(o=>o.grudge),o=>o.name),
  }
}
