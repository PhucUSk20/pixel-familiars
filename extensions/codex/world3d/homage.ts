import type {Vec3} from './gl'
import type {Creature,World} from './world'
import {LANTERNS,type Spirit,type Troop} from './wilds'
import {free} from './company'

const {PI,cos,hypot,max,min,sin}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
/** A troop that has stopped for something great: a legend that goes by, or a light in the sky. It looks up, bows, and may send a lantern after it. */
export type Awe={id?:string;at:Vec3;t:number;life:number;bows:boolean;lamps:number}
/** How long they look up, and how long the whole greeting takes. */
export const LOOK=2.3,GREET=5.2
/** So long the same troop does not greet the same legend again, and nobody at all. */
export const AGAIN=[70,120] as const,REST=16
/** How far beside a legend they sit, and how many troops do so at once. */
const BESIDE=1.25,GUESTS=2

/** How the spirits live with the legends of the island. */
export class Homage {
  private readonly paid=new WeakMap<Troop,Map<string,number>>()
  private readonly calm=new Map<string,number>()
  private pause=0
  /** For the tests: greetings, welcome lanterns, and troops that sat down beside somebody. */
  greeted=0;welcomed=0;kept=0
  constructor(private random:()=>number=Math.random){}
  /** Somebody who can take part: not on a bridge or in the ferry, not hiding, and not at something else that is holy. */
  private free(t:Troop){return !t.awe&&!t.hush&&!t.gone&&!t.leaves&&t.shown>.7&&t.spirits.every(s=>!s.aloft&&s.shy<=0&&s.lamp===undefined)}
  /** Everybody within `far` looks at a point. `wait` lets it begin later the farther away they are. */
  gaze(troops:readonly Troop[],at:Vec3,far:number,life:number,o:{bows?:boolean;lamps?:number;wait?:number}={}){
    for(const t of troops){
      const [s]=t.spirits,d=hypot(s.x-at[0],s.z-at[2])
      if(d>far||t.gone||t.leaves||t.spirits.some(s=>s.aloft))continue
      t.awe={at,t:-d*(o.wait??0)-this.random()*.5,life:life+this.random()*.6,bows:!!o.bows,lamps:o.lamps??0}
      if(t.game!=='lanterns')t.until=max(t.until,0)+life
    }
  }
  /** Whether a legend is on its way past here. */
  private passes(c:Creature,s:Spirit){
    if(c.passage||c.hold||c.firing||c.pace<.22)return false
    const [x,y,z]=c.center,d=hypot(x-s.x,z-s.z)
    return y-s.y<17&&d<c.radius+5.5&&d>c.radius+.5
  }
  private rests(world:World,c:Creature){return !c.passage&&!c.hold&&!c.firing&&!c.dueling&&!c.leaping&&c.pace<.12&&c.center[1]-c.height*.5-world.place.surface(c.center[0],c.center[2])<1.9&&c.stature.habitat!=='sea'}
  update(world:World,dt:number,troops:Troop[]){
    const {random}=this,{time}=world
    for(const c of world.creatures)this.calm.set(c.id,this.rests(world,c)?(this.calm.get(c.id)??0)+dt:0)
    for(const id of this.calm.keys())if(!world.find(id))this.calm.delete(id)
    for(const t of troops)if(t.awe){
      const a=t.awe,was=a.t,pet=world.find(a.id);a.t+=dt
      if(pet)a.at=pet.center
      // The lanterns go up once they have bowed.
      if(a.lamps&&was<a.life-1&&a.t>=a.life-1){
        const lit=world.wilds.aglow
        for(const s of t.spirits.slice(0,a.lamps))if(world.wilds.aglow<LANTERNS[1]&&s.shy<=0&&!s.aloft&&(lit<LANTERNS[0]||a.lamps>1)){s.lamp=0;this.welcomed++}
      }
      if(a.t>a.life||t.spirits.some(s=>s.shy>0))t.awe=undefined
    }
    for(const t of troops)if(t.game==='near')this.keep(world,t)
    if((this.pause-=dt)>0)return
    this.pause=.27
    for(const t of troops){
      if(!this.free(t)||t.game==='near')continue
      const paid=this.paid.get(t)??new Map<string,number>(),[s]=t.spirits
      if((paid.get('')??0)>time)continue
      const c=world.creatures.find(c=>(paid.get(c.id)??0)<time&&this.passes(c,s))
      if(!c)continue
      paid.set(c.id,time+AGAIN[0]+random()*(AGAIN[1]-AGAIN[0]));paid.set('',time+REST);this.paid.set(t,paid)
      t.awe={id:c.id,at:c.center,t:-random()*.6,life:GREET+random()*.8,bows:true,lamps:random()<.45?1:0};t.until+=GREET;this.greeted++
    }
    // Whoever lies still for a while gets quiet company.
    for(const [id,quiet] of this.calm){
      const c=quiet>1.2&&world.haunts.settled(id,time)>4?world.find(id):undefined
      if(!c||troops.filter(t=>t.game==='near'&&t.pet===id).length>=GUESTS||random()>.3)continue
      const near=troops.filter(t=>this.free(t)&&['rest','stroll','tag','ring','visit','work'].includes(t.game)&&hypot(t.spirits[0].x-c.center[0],t.spirits[0].z-c.center[2])<c.radius+10)
        .sort((a,b)=>hypot(a.spirits[0].x-c.center[0],a.spirits[0].z-c.center[2])-hypot(b.spirits[0].x-c.center[0],b.spirits[0].z-c.center[2]))
      for(const t of near.slice(0,3))if(this.join(world,t,c))break
    }
  }
  /** Find each of them a place beside the legend, on the side where they are and where the viewer can see them. */
  private join(world:World,t:Troop,c:Creature){
    const [x,,z]=c.center,{wilds,place}=world,[s0]=t.spirits,own=Math.atan2(s0.x-x,s0.z-z),view=world.frame?.yaw??own
    const spots:[number,number][]=[],y=place.surface(s0.x,s0.z)
    for(const s of t.spirits){
      let best:[number,number]|undefined,least=1/0
      for(let i=0;i<32;i++){
        const a=this.random()*PI*2,r=c.radius+BESIDE+this.random()*1.1,u=x+sin(a)*r,v=z+cos(a)*r
        if(!wilds.stands(world,u,v)||Math.abs(place.surface(u,v)-y)>2||spots.some(p=>hypot(p[0]-u,p[1]-v)<.62))continue
        const cost=hypot(u-s.x,v-s.z)+2.6*(1-cos(a-view))+(free(world.frame?.at([u,y+.4,v])??[0,0])?0:4)
        if(cost<least){least=cost;best=[u,v]}
      }
      if(!best)return false
      spots.push(best)
    }
    // Around a house or up some stairs they take the way that is there.
    const straight=t.spirits.every((s,i)=>wilds.open(world,s.x,s.z,...spots[i]))
    if(!straight&&!wilds.lead(world,t,...spots[0]))return false
    wilds.quit(t);if(straight)for(const s of t.spirits)s.way=undefined
    t.game='near';t.pet=c.id;t.until=world.time+24+this.random()*12;world.haunts.linger(c.id,t.until-3);t.spirits.forEach((s,i)=>{s.goal=spots[i]});this.kept++
    return true
  }
  /** As soon as it stirs they get up, bow and make room. */
  private keep(world:World,t:Troop){
    const c=world.find(t.pet),[s]=t.spirits
    if(c&&this.rests(world,c)&&c.roar<.25&&hypot(c.center[0]-(s.goal?.[0]??s.x),c.center[2]-(s.goal?.[1]??s.z))<c.radius+BESIDE+2.3)return
    for(const s of t.spirits){s.goal=s.way=undefined;s.hop=max(s.hop,.7)}
    t.game='rest';t.pet=undefined;t.until=world.time+GREET+1
    if(c)t.awe={id:c.id,at:c.center,t:LOOK-1,life:GREET,bows:true,lamps:0}
  }
}
/** How far a spirit leans in awe: back while it looks up, forward in its bow. */
export function awed(a:Awe,s:{offset:number}){
  const t=a.t-.12*(s.offset%2),end=a.life
  if(t<0)return 0
  const look=a.bows?LOOK+max(0,end-GREET-.8):end
  return -.62*ramp(t,.1,.7)*(1-ramp(t,look-.4,look))+(a.bows?.85*ramp(t,look,look+.6)*(1-ramp(t,look+1.3,look+2)):0)
}
