import {ODDS,SIGNS,SIGN_NAMES,type SignKind} from './choices'
import {Sign,type Sequel} from './sign'
import type {World} from './world'

/** Luck is asked for the first time after eight minutes, and then every five. */
export const FIRST=480,LOOK=300
/** So long a sign that was called waits for a quiet moment, in seconds. */
export const PATIENCE=60
/** Legends whose story belongs to a sign make it three times as likely. */
const KIN:Record<SignKind,readonly string[]>={souls:['xerneas','ho-oh','latias','latios','calyrex-shadow'],bloodmoon:['yveltal','giratina'],totality:['solgaleo','lunala','necrozma'],twins:['lunala','lugia','kyogre'],
  nine:['arceus','deoxys','terapagos'],rent:['palkia','giratina','hoopa'],lastday:['eternatus','deoxys','rayquaza']}
/** How likely a sign is each time that luck is asked. */
export const chance=(kind:SignKind,here:(id:string)=>boolean)=>ODDS[SIGN_NAMES[kind].rarity]*LOOK/3600*(KIN[kind].some(here)?3:1)
export type Answer='begins'|'coming'|'busy'|'still'
/** Decides when a sign comes, tells the viewer what happens, and calls what follows. */
export function signs(current:()=>World,say:(text:string)=>void,o:{/** A sign has been seen to its end. */seen?(kind:SignKind):void;/** Calls the next event. False: it may be asked again. */follow?(next:Sequel):boolean}={}){
  let on=true,next=FIRST,owner=current(),site:Sign|undefined,line='',wish:{kind:SignKind;until:number}|undefined,after:{what:Sequel;at:number;until:number}|undefined,certain=false
  const taken=(w:World)=>!!(w.sign||w.ruin||w.cataclysm||w.colossus||w.tower||w.sanctuary)
  const calm=(w:World)=>!w.clash&&!w.morph&&!w.afterglow&&!w.creatures.some(c=>c.passage||c.hold)&&!w.rift.open&&!w.prayer.praying
  const begin=(w:World,kind:SignKind,sure:boolean)=>{w.sign=new Sign(kind);certain=sure;wish=undefined;next=w.time+LOOK}
  return {
    get on(){return on},
    /** Something is on its way: a sign that was called, or what the last one has called. */
    get waiting(){return wish?.kind??after?.what.kind},
    allow(value:boolean){on=value;if(!on){wish=after=undefined;current().sign?.leave()}},
    /** Asked for by hand. */
    call(kind:SignKind):Answer{
      const w=current()
      if(w.skies.still)return 'still'
      if(w.colossus?.active&&!wish&&!w.sign&&!w.ruin&&!w.cataclysm&&!w.tower&&['totality','souls','bloodmoon'].includes(kind)){
        after=undefined;begin(w,kind,false);return 'begins'
      }
      if(taken(w)||wish||!w.creatures.length)return 'busy'
      after=undefined
      if(calm(w)){begin(w,kind,true);return 'begins'}
      wish={kind,until:w.time+PATIENCE};return 'coming'
    },
    update(w:World,busy:boolean){
      if(owner!==w){owner=w;next=FIRST;site=wish=after=undefined}
      if(after&&!busy&&w.time>after.at){if(taken(w)||w.time>after.until||o.follow?.(after.what)!==false)after=undefined;else after.at=w.time+1}
      if(wish&&!busy){
        // Fights end first. Nobody begins a new one meanwhile.
        for(const a of w.social.actors.values())if(a.state==='roam')a.next=Math.max(a.next,w.social.clock+900)
        if(!taken(w)&&calm(w))begin(w,wish.kind,true)
        else if(w.time>wish.until){say(SIGN_NAMES[wish.kind].name+' did not come this time');wish=undefined}
      }else if(on&&!busy&&!w.skies.still&&!w.sign&&w.time>=next){
        if(taken(w)||!calm(w)||w.creatures.length<2)next=w.time+15
        else{
          next=w.time+LOOK;let luck=w.random()
          for(const kind of SIGNS){luck-=chance(kind,id=>!!w.find(id));if(luck<0){begin(w,kind,false);break}}
        }
      }
      const s=w.sign
      if(s!==site){
        // It has gone in its own time: it counts, and it may bring something with it.
        if(site&&!s&&site.over&&!site.left){o.seen?.(site.kind);if(certain||SIGN_NAMES[site.kind].rarity!=='Rare'||w.random()<.6)after={what:site.sequel(w),at:w.time+4,until:w.time+45}}
        site=s;line=''
      }
      if(s&&s.line!==line){line=s.line;if(line)say(line)}
    },
  }
}
