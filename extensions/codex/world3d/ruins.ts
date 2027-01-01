import {RUINS,RUIN_NAMES,type RuinKind} from './choices'
import type {Ruin} from './ruin'
import {Gate} from './ruin-gate'
import {Court} from './ruin-court'
import {Tomb} from './ruin-tomb'
import {Observatory} from './ruin-stars'
import {Tree} from './ruin-tree'
import type {World} from './world'

const MAKERS:Record<RuinKind,new(world:World)=>Ruin>={gate:Gate,court:Court,tomb:Tomb,stars:Observatory,tree:Tree}
/** The first ruin comes after six minutes, the next ones about every twenty. */
export const FIRST=360,EVERY=1200
export type Answer='begins'|'coming'|'busy'|'still'
/** So long a ruin that was called waits for a quiet moment, in seconds. */
export const PATIENCE=60
export const raise=(world:World,kind:RuinKind)=>new MAKERS[kind](world)
/** Decides when a ruin appears, and tells the viewer what happens. */
export function ruins(current:()=>World,say:(text:string)=>void){
  let on=true,next=FIRST,owner=current(),site:Ruin|undefined,line='',wish:{kind:RuinKind;until:number}|undefined
  /** Those that have not been there yet come first. */
  let rest:RuinKind[]=[]
  const taken=(w:World)=>!!(w.ruin||w.cataclysm||w.colossus||w.sign||w.tower||w.sanctuary)
  const calm=(w:World)=>!w.clash&&!w.morph&&!w.afterglow&&!w.creatures.some(c=>c.passage||c.hold)&&!w.rift.open&&!w.prayer.praying
  const begin=(w:World,kind:RuinKind)=>{w.ruin=raise(w,kind);rest=rest.filter(k=>k!==kind);wish=undefined;next=w.time+EVERY}
  return {
    get on(){return on},
    get waiting(){return wish?.kind},
    allow(value:boolean){on=value;if(!on){wish=undefined;current().ruin?.leave()}},
    /** Asked for by hand. */
    call(kind:RuinKind):Answer{
      const w=current()
      if(w.skies.still)return 'still'
      // The tree never takes a rider or reserves combatants. Its roots can bind the two wrists.
      if(kind==='tree'&&w.colossus?.active&&!wish&&!w.ruin&&!w.sign&&!w.cataclysm&&!w.tower){
        begin(w,kind);return 'begins'
      }
      if(taken(w)||wish||!w.creatures.length)return 'busy'
      if(calm(w)){begin(w,kind);return 'begins'}
      wish={kind,until:w.time+PATIENCE};return 'coming'
    },
    update(w:World,busy:boolean){
      if(owner!==w){owner=w;next=FIRST;site=wish=undefined}
      if(wish&&!busy){
        // Fights end first. Nobody begins a new one meanwhile.
        for(const a of w.social.actors.values())if(a.state==='roam')a.next=Math.max(a.next,w.social.clock+900)
        if(!taken(w)&&calm(w))begin(w,wish.kind)
        else if(w.time>wish.until){say(RUIN_NAMES[wish.kind].name+' did not come this time');wish=undefined}
      }else if(on&&!busy&&!w.skies.still&&!w.ruin&&w.time>=next){
        if(taken(w)||!calm(w)||w.creatures.length<2)next=w.time+15
        else{if(!rest.length)rest=[...RUINS];begin(w,rest[Math.floor(w.random()*rest.length)])}
      }
      const c=w.ruin
      if(c!==site){site=c;line=''}
      if(c&&c.line!==line){line=c.line;if(line)say(line)}
    },
  }
}
