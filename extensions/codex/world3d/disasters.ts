import {Cataclysm} from './cataclysm'
import {DISASTERS,DISASTER_NAMES,type Disaster} from './choices'
import type {World} from './world'

/** The first disaster comes after nine minutes, the next ones about every half hour. */
export const FIRST=540,EVERY=1800
/** So long a legend that was called may take to arrive, in seconds. */
export const PATIENCE=70
export type Answer='begins'|'coming'|'absent'|'busy'|'still'
/** Decides when a legend changes the whole Valley, and tells the viewer what happens. */
export function disasters(current:()=>World,say:(text:string)=>void){
  let on=true,next=FIRST,owner=current(),site:Cataclysm|undefined,line='',last:Disaster|undefined,wish:{kind:Disaster;until:number}|undefined
  const here=(w:World,kind:Disaster)=>{const pet=w.find(DISASTER_NAMES[kind].id);return pet&&!pet.passage&&!pet.rein&&!pet.veil?pet:undefined}
  const taken=(w:World)=>!!(w.cataclysm||w.colossus||w.ruin||w.sign||w.tower||w.sanctuary)
  /** Nobody is in the middle of something. */
  const calm=(w:World)=>!w.clash&&!w.morph&&!w.afterglow&&!w.creatures.some(c=>c.passage||c.hold)&&!w.rift.open
  const begin=(w:World,kind:Disaster)=>{w.cataclysm=new Cataclysm(kind,DISASTER_NAMES[kind].id,w);last=kind;wish=undefined;next=w.time+EVERY}
  return {
    get on(){return on},
    get waiting(){return wish?.kind},
    allow(value:boolean){on=value;if(!on){wish=undefined;current().cataclysm?.leave()}},
    /** Asked for by hand. A legend that is not here is called first, by the circles above the altar. */
    call(kind:Disaster):Answer{
      const w=current(),{id}=DISASTER_NAMES[kind]
      if(w.skies.still)return 'still'
      if(taken(w)||wish)return 'busy'
      if(here(w,kind)&&calm(w)){begin(w,kind);return 'begins'}
      if(!w.find(id)){if(!w.gathering?.absent(id))return 'absent';w.prayer.call(w,false,id)}
      wish={kind,until:w.time+PATIENCE};return 'coming'
    },
    update(w:World,busy:boolean){
      if(owner!==w){owner=w;next=FIRST;site=wish=undefined}
      if(wish&&!busy){
        // Fights end first. Nobody begins a new one meanwhile.
        for(const a of w.social.actors.values())if(a.state==='roam')a.next=Math.max(a.next,w.social.clock+900)
        if(taken(w)&&!w.cataclysm)wish=undefined
        else if(here(w,wish.kind)&&calm(w))begin(w,wish.kind)
        else if(w.time>wish.until){say(DISASTER_NAMES[wish.kind].legend+' did not come this time');wish=undefined}
      }else if(on&&!busy&&!w.skies.still&&!w.cataclysm&&w.time>=next){
        const able=DISASTERS.filter(k=>here(w,k)),fresh=able.filter(k=>k!==last),list=fresh.length?fresh:able
        if(taken(w)||!calm(w)||!list.length||w.creatures.length<2)next=w.time+15;else begin(w,list[Math.floor(w.random()*list.length)])
      }
      const c=w.cataclysm
      if(c!==site){site=c;line=''}
      if(c&&c.line!==line){line=c.line;if(line)say(line)}
    },
  }
}
