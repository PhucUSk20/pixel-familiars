import type {Vec3} from './gl'
import {CARD,PIPE,mix} from './vfx'
import {round,stepAt,turnAt} from './altar'
import {ramp} from './evolution'
import type {Place} from './place'
import type {World} from './world'
import type {Spirit,Troop} from './wilds'

const {sin,cos,PI,min,max,hypot,atan2,exp}=Math
/** How fast they climb, in units a second, and how far behind each other. */
const PACE=1.15,GAP=1
/** Spirits on their way to the altar, there, or on the way back. */
export type Climb={/** Until when they pray. Set when the last one is on top. */until?:number;seats:number[]}
const turn=(from:number,to:number)=>((to-from+PI)%(PI*2)+PI*2)%(PI*2)-PI

/** Spirits that climb the stair around the mountain, kneel around the altar below the bell, and come down again. Two troops live at its foot and do little else. */
export class Pilgrims {
  /** Where the way up begins on the ground. */
  readonly foot?:[number,number]
  private readonly path:Vec3[]=[]
  private readonly far:number[]=[0]
  private readonly seats:[number,number,number][]=[]
  constructor(place:Place){
    const at=place.temple
    if(!at)return
    const k=at.peak,base=at.top-k.high,all=round(k),dry=(x:number,z:number)=>place.reaches(x,z)&&!place.wet(x,z)&&place.footing(x,z,.35)
    // Before the first step, or beside it.
    for(const r of [.6,.95,1.3,1.7])for(const a of [-.3,-.12,-.5,.08,-.75]){const x=at.x+cos(at.door+a)*(k.wide+r),z=at.z+sin(at.door+a)*(k.wide+r);if(!this.foot&&dry(x,z)&&Math.abs(place.surface(x,z)-base)<.9)this.foot=[x,z]}
    if(!this.foot)return
    this.path.push([this.foot[0],place.surface(...this.foot),this.foot[1]])
    for(let m=0;m<all;m++){const s=stepAt(k,m),a=at.door+turnAt(m+.5),r=(s.in+s.out)/2;this.path.push([at.x+cos(a)*r,base+s.y,at.z+sin(a)*r])}
    const end=at.door+turnAt(all);this.path.push([at.x+cos(end)*k.flat*.8,at.top,at.z+sin(end)*k.flat*.8])
    for(let i=1;i<this.path.length;i++)this.far.push(this.far[i-1]+hypot(...this.path[i].map((v,j)=>v-this.path[i-1][j])))
    // They kneel in a circle. The side of the stair stays free.
    const n=k.size>1?9:5;for(let i=0;i<n;i++){const a=end+PI*2*(i+1)/(n+1);this.seats.push([at.x+cos(a)*k.flat*.62,at.top,at.z+sin(a)*k.flat*.62])}
  }
  get long(){return this.far[this.far.length-1]}
  private at(u:number):[Vec3,number]{
    const {path,far}=this;let i=1;while(i<path.length-1&&far[i]<u)i++
    const a=path[i-1],b=path[i];return [mix(a,b,max(0,min(1,(u-far[i-1])/(far[i]-far[i-1]||1)))),atan2(b[0]-a[0],b[2]-a[2])]
  }
  private free(troops:readonly Troop[]){const taken=new Set(troops.flatMap(t=>t.climb?.seats??[]));return this.seats.map((_,i)=>i).filter(i=>!taken.has(i))}
  /** Whether a troop finds room up there. */
  room(troops:readonly Troop[],t:Troop){return !!this.foot&&this.free(troops).length>=t.spirits.length}
  /** They set out. `there`: they have been on top for a while when the viewer arrives. */
  begin(world:World,troops:readonly Troop[],t:Troop,there=false){
    const seats=this.free(troops).slice(0,t.spirits.length)
    t.climb={seats,until:there?world.time+18+16*t.phase:undefined};t.game='altar';t.pet=undefined;t.until=world.time+400;[t.x,t.z]=this.foot!
    if(there)t.spirits.forEach((s,i)=>{[s.x,s.y,s.z]=this.seats[seats[i]];s.aloft=true;s.rite='pray'})
  }
  /** At the foot of the stair they go up one after the other. */
  enter(t:Troop,s:Spirit,i:number,size:number){
    const [x,z]=this.foot!,ahead=t.spirits[i-1]
    if(hypot(x-s.x,z-s.z)<.8&&(!ahead||ahead.rite&&(ahead.rite!=='up'||(ahead.along??0)>GAP*size))){s.aloft=true;s.rite='up';s.along=0}
  }
  /** One frame on the stair or on top. */
  carry(world:World,t:Troop,s:Spirit,i:number,dt:number,size:number){
    const {climb}=t,{time}=world,at=world.place.temple!,ease=1-exp(-dt*4),holy=world.prayer.praying||!!t.hush
    if(!climb)return
    s.vx=s.vz=0;s.shy=0;s.glide=0;s.hop=max(0,s.hop-dt*1.9)
    let to:Vec3,yaw:number,go=1
    if(s.rite==='pray'){
      to=this.seats[climb.seats[i]];yaw=atan2(at.x-to[0],at.z-to[2])
      const near=hypot(to[0]-s.x,to[2]-s.z)<.12,beat=(time*.085+s.offset*.03)%1
      if(near)go=0
      // They kneel, and bow twice and long. When the bell is struck all of them bow at once.
      s.sit+=((near?.62:0)-s.sit)*ease*.6
      s.bow+=((near?holy?.85:.75*(ramp(beat,.05,.17)*(1-ramp(beat,.27,.4))+ramp(beat,.46,.58)*(1-ramp(beat,.68,.82))):0)-s.bow)*ease
      if(climb.until===undefined&&t.spirits.every(o=>o.rite==='pray'))climb.until=time+24+20*t.phase
      if(climb.until!==undefined&&time>climb.until&&!holy&&!world.prayer.guest){const ahead=t.spirits[i-1];if(!ahead||ahead.rite!=='pray'&&(ahead.rite!=='down'||this.long-(ahead.along??0)>GAP*size)){s.rite='down';s.along=this.long}}
    }else{
      const up=s.rite==='up';if(t.hush)go=0
      // From its seat it walks to the stair first.
      const [q]=this.at(s.along??0),off=hypot(q[0]-s.x,q[2]-s.z)>.45
      s.along=(s.along??0)+(off?0:(up?1:-1)*PACE*dt*go);const [p,way]=this.at(s.along),side=(up?.1:-.1)*min(1,s.along,this.long-s.along)
      yaw=up?way:way+PI;to=[p[0]+cos(way)*side,p[1],p[2]-sin(way)*side]
      s.sit*=1-ease;s.bow+=((t.hush?.7:0)-s.bow)*ease
      if(up&&s.along>=this.long){s.rite='pray';s.along=undefined}
      else if(!up&&s.along<=0){s.rite=s.along=undefined;s.aloft=false;s.over=true}
    }
    const d=hypot(to[0]-s.x,to[2]-s.z),k=min(PACE*(s.rite==='pray'?.8:1.6)*dt/(d||1),s.rite==='pray'?1:1-exp(-dt*7))
    s.x+=(to[0]-s.x)*k;s.z+=(to[2]-s.z)*k;s.y+=(to[1]-s.y)*(1-exp(-dt*13))
    s.pace+=(go-s.pace)*ease;s.step+=s.pace*dt*5.4
    s.yaw+=turn(s.yaw,yaw)*ease
  }
  /** Light goes up from those who pray into the bell. */
  shine(world:World,troops:readonly Troop[]){
    const at=world.place.temple,{vfx}=world.wilds,{time}=world
    if(!at||!this.foot)return
    let n=0
    for(const t of troops)if(t.climb)for(const s of t.spirits)if(s.rite==='pray'&&s.sit>.3){
      n++
      const from:Vec3=[s.x,s.y+.5*s.size,s.z],heart:Vec3=[at.x,at.y-.75*at.size,at.z],k=t.shown*min(1,s.sit*2)
      for(let j=0;j<2;j++){const u=(time*.13+j/2+s.offset*.17)%1,p=mix(from,heart,u);p[1]+=.35*sin(u*PI)*at.size;vfx.card(p,.2+.1*sin(u*PI),[1,.9,.62],.85*sin(u*PI)*k,CARD.glow)}
      vfx.card([s.x,s.y+.03,s.z],.55*s.size+.1,[1,.88,.55],.4*k,CARD.ring,{flat:true})
    }
    // The more of them, the brighter the air over the altar.
    if(n)vfx.pipe([at.x,at.top+.05,at.z],[at.x,at.top+2.1*at.size,at.z],at.wide*.72,[1,.87,.55],min(.34,.06*n),PIPE.column)
  }
}
