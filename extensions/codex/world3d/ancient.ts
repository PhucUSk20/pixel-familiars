import {Colossus} from './colossus'
import {OPENING} from './place'
import type {World} from './world'

/** The first Ancient wakes after four minutes, the next ones about every twenty-five. */
export const FIRST=240,EVERY=1500
/** Decides when an Ancient wakes, and tells the viewer what happens. */
export function ancients(current:()=>World,view:()=>{yaw:number;wide:boolean},say:(text:string)=>void){
  let on=true,next=FIRST,owner=current(),site:Colossus|undefined,line=''
  const wake=(w:World,wide:boolean)=>{w.colossus=new Colossus(OPENING,w.place.radius,w.random,wide);next=w.time+EVERY}
  return {
    get on(){return on},
    allow(value:boolean){on=value;if(!on)current().colossus?.leave()},
    /** Asked for by hand. Says no while something else has the island. */
    call(fromVault=false){
      const w=current()
      if(w.colossus||w.cataclysm||w.ruin||w.sign||w.tower||w.sanctuary&&!fromVault||!w.creatures.length)return false
      wake(w,true);return true
    },
    update(w:World,busy:boolean){
      if(owner!==w){owner=w;next=FIRST;site=undefined}
      // It waits for a quiet moment, and never comes by itself when nothing may move.
      if(on&&!busy&&!w.skies.still&&!w.colossus&&w.time>=next&&w.creatures.length>1){
        if(w.ruin||w.sign||w.tower||w.sanctuary||w.clash||w.morph||w.afterglow||w.creatures.some(c=>c.passage))next=w.time+15
        else{
          // The mountains lie at the back of the Valley. It wakes when somebody can see them.
          const {yaw,wide}=view()
          if(Math.cos(yaw-OPENING)<.4)next=w.time+15;else wake(w,wide)
        }
      }
      const c=w.colossus
      if(c!==site){site=c;line=''}
      if(c&&c.line!==line){line=c.line;if(line)say(line)}
    },
  }
}
