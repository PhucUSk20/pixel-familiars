import type {Spell,WorldBurst} from '../social-world'
import {MOVES} from './moves'
import {SIM_SCALE} from './effects'
import type {World} from './world'
import type {Vec3} from './gl'
import {gap,add} from './vfx'

const sim=([x,y,z]:Vec3)=>({x:x*SIM_SCALE,y:z*SIM_SCALE,z:y*SIM_SCALE})
/** The rider aims from the camera. Keep this shot separate from the autonomous duel planner. */
export class Mounted{
  private serial=0
  private next=0
  private target?:()=>Vec3
  private giant?:World['colossus']
  spell?:Spell
  burst?:WorldBurst
  ready(time:number){return Math.max(0,this.next-time)}
  cast(w:World,index:number,yaw:number,pitch:number){
    const ride=w.hero.ride
    if(!ride||ride.t<1)return 'Wait until you are seated'
    const {pet}=ride,name=pet.species.moves[index],move=MOVES[name]
    if(!move)return 'No move in this slot'
    if(this.spell||this.ready(w.time))return 'Recovering · '+this.ready(w.time).toFixed(1)+' s'
    const {sin,cos}=Math,dir:Vec3=[-sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch)]
    const eye=w.hero.eyes,from=sim(pet.muzzle),end=add(eye,dir,46)
    end[1]=Math.max(w.place.surface(end[0],end[2]),end[1])
    let best=.92,aim:string|undefined
    this.target=()=>end;this.giant=undefined
    const consider=(at:()=>Vec3,id?:string)=>{
      const p=at(),d=gap(p,eye)
      if(d<.5||d>145)return
      const v=add(p,eye,-1),score=(v[0]*dir[0]+v[1]*dir[1]+v[2]*dir[2])/d
      if(score<=best)return
      best=score;this.target=at;aim=id;this.giant=id?undefined:w.colossus
    }
    if(move.self)this.target=()=>pet.center
    else{
      for(const c of w.creatures)if(c!==pet&&!c.passage&&!c.hold)consider(()=>c.center,c.id)
      const g=w.colossus
      if(g?.risen){consider(()=>g.placed.eye);consider(()=>g.placed.heart)}
    }
    const to=sim(this.target()),duration=Math.max(250,move.ms)
    this.next=w.time+duration/1000+1.15
    this.spell={...from,from,to,aim,id:--this.serial,age:0,owner:pet.id,caster:pet.species.name,kind:move.kind,duration,radius:1,moveIndex:index}
    return name+(this.giant?' · Stone Ancient':aim?' · '+w.find(aim)?.name:'')
  }
  update(w:World,dt:number){
    this.burst=undefined
    const shot=this.spell
    if(!shot||!this.target)return
    const pet=w.find(shot.owner)
    if(!pet||pet.passage||pet.species.name!==shot.caster||this.giant&&this.giant!==w.colossus){
      this.clear();return
    }
    const p=this.target()
    shot.to=sim(p);shot.age+=dt*1000
    if(shot.age<shot.duration&&!MOVES[pet.species.moves[shot.moveIndex!]].self)return
    this.burst={...shot,...shot.to,age:0}
    if(this.giant)this.giant.answer(w,p)
    this.clear()
  }
  private clear(){this.spell=undefined;this.target=undefined;this.giant=undefined}
}
