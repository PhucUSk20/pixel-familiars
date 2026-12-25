import type {Vec3} from './gl'
import {OPENING,type Place} from './place'
import type {World} from './world'
import type {Spirit} from './wilds'

const {sin,cos,PI,min,max,hypot,exp,atan2}=Math
const ease=(t:number)=>t*t*t*(t*(t*6-15)+10)
/** How long it waits at a landing, and how fast it flies. */
export const WAIT=11,CRUISE=1.5
/** Its cloud rests on the ground, so the boat lies a little higher. */
const LIFT=.34
/** A small boat that sails the sky on a cloud. It goes to and fro between two landings, for spirits that want to see the other side. */
export type Ferry={docks:[Vec3,Vec3];side:0|1;t:number;flight:number;flying:boolean;at:Vec3;yaw:number;rise:number;crew:Spirit[];
  /** Which look its pilot has while all are mixed. */
  look:number}
/** Where before the little shrine a passenger sits. */
const SEATS:[number,number][]=[[0,.72],[-.19,.36],[.19,.36],[0,.0]]

export class Ferries {
  readonly list:Ferry[]=[]
  /** Lines to every floating island. On a map without any, one line crosses the land. */
  constructor(place:Place,homes:readonly [number,number][],random:()=>number=Math.random){
    const clear=(x:number,z:number,near:number)=>place.footing(x,z,.9)&&!place.wet(x,z)&&place.obstacles.every(o=>o.top<1.4||hypot(o.x-x,o.z-z)>o.r+near)
    // The viewer should see it lie at its landing, so trees in front of a spot count against it.
    const u=sin(OPENING),w=cos(OPENING),hidden=(x:number,z:number)=>place.obstacles.filter(o=>{const dx=o.x-x,dz=o.z-z,far=dx*u+dz*w;return !o.aloft&&far>0&&far<12&&Math.abs(dx*w-dz*u)<o.r+1.6&&place.height(o.x,o.z)+o.top>place.surface(x,z)+.6+far*.6}).length
    const land=(list:readonly [number,number][],to:[number,number])=>list.filter(([x,z])=>clear(x,z,1.5)).map(p=>({p,d:hypot(p[0]-to[0],p[1]-to[1])+3*hidden(...p)})).sort((a,b)=>a.d-b.d)[0]?.p
    const line=(a?:[number,number],b?:[number,number])=>{
      if(!a||!b)return
      const docks=[a,b].map(([x,z])=>[x,place.surface(x,z),z] as Vec3) as [Vec3,Vec3],far=hypot(a[0]-b[0],a[1]-b[1])
      // High enough for everything on the way: trees, roofs and the rim of the island.
      let rise=2.2
      for(let k=1;k<30;k++){
        const u=k/30,[e,h]=way(u,docks),x=a[0]+(b[0]-a[0])*e,z=a[1]+(b[1]-a[1])*e,level=docks[0][1]+(docks[1][1]-docks[0][1])*h
        let top=place.surface(x,z)+.7
        for(const o of place.obstacles)if(!o.aloft&&hypot(o.x-x,o.z-z)<o.r+1.4)top=max(top,place.height(o.x,o.z)+o.top+.6)
        rise=max(rise,(top-level)/max(.12,sin(u*PI)))
      }
      this.list.push({docks,side:0,t:WAIT*random(),flight:max(12,far/CRUISE+Math.abs(docks[1][1]-docks[0][1])*.6),flying:false,at:[...docks[0]],yaw:atan2(b[0]-a[0],b[1]-a[1]),rise:min(rise,9),crew:[],look:this.list.length*2+1})
    }
    const main=homes.filter(([x,z])=>!place.isleAt(x,z))
    for(const isle of place.isles)line(land(main,[isle.x,isle.z]),land(this.shore(place,isle.x,isle.z,isle.r),[0,0]))
    if(!place.isles.length){
      // The two landings that lie farthest apart, but not farther than a calm flight.
      const open=main.filter(p=>clear(...p,1.5)).slice(0,40);let best:[[number,number],[number,number]]|undefined,most=9
      for(const a of open)for(const b of open){const d=hypot(a[0]-b[0],a[1]-b[1]);if(d>most&&d<34){most=d;best=[a,b]}}
      if(best)line(...best)
    }
  }
  /** Points all over an island that floats. */
  private shore(place:Place,x:number,z:number,r:number){const list:[number,number][]=[];for(let i=0;i<260;i++){const a=i*2.39996,d=r*Math.sqrt(i/260),u=x+cos(a)*d,v=z+sin(a)*d;if(place.isleAt(u,v)&&place.within(u,v)>1.3)list.push([u,v])}return list}
  /** The landing where a troop near this point could get on. */
  near(place:Place,x:number,z:number,reach=12){
    for(const f of this.list)for(const side of [0,1] as const){const [dx,,dz]=f.docks[side];if(hypot(dx-x,dz-z)<reach&&place.isleAt(dx,dz)===place.isleAt(x,z))return {ferry:f,side}}
  }
  /** Whether it stands at that landing with room, and long enough to get on. */
  boards(f:Ferry,side:0|1,n:number){return !f.flying&&f.side===side&&f.crew.length===0&&n<=SEATS.length&&f.t<WAIT-2.5}
  seat(f:Ferry,i:number,size:number):Vec3{const [u,w]=SEATS[i%SEATS.length],s=sin(f.yaw),c=cos(f.yaw);return [f.at[0]+(u*c+w*s)*size,f.at[1]+.13*size,f.at[2]+(w*c-u*s)*size]}
  update(world:World,dt:number){
    for(const f of this.list){
      // Nobody is left behind with one foot on board.
      if(f.flying||f.t<WAIT||!f.crew.some(s=>s.landing))f.t+=dt
      if(!f.flying){
        const d=f.docks[f.side];f.at=[d[0],d[1]+LIFT+.04*sin(world.time*1.1),d[2]]
        if(f.t>WAIT){f.flying=true;f.t=0}
        continue
      }
      const u=min(1,f.t/f.flight),[a,b]=f.side?[f.docks[1],f.docks[0]]:f.docks,[e,h]=way(u,[a,b]),want=atan2(b[0]-a[0],b[2]-a[2]),off=((want-f.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI
      f.yaw+=off*(1-exp(-dt*.5))
      f.at=[a[0]+(b[0]-a[0])*e+.25*sin(world.time*.5)*sin(u*PI),a[1]+(b[1]-a[1])*h+f.rise*sin(u*PI)**.8+LIFT,a[2]+(b[2]-a[2])*e]
      if(u>=1){f.flying=false;f.t=0;f.side=f.side?0:1}
    }
  }
}
/** How much of the way lies behind it, over the ground and in height. To a high island it rises first and then glides in; on the way down it does the same backwards. */
const way=(u:number,[a,b]:[Vec3,Vec3]):[number,number]=>{
  const high=min(1,Math.abs(b[1]-a[1])/9),up=b[1]>=a[1],v=up?u:1-u,over=ease(max(0,(v-.38*high)/(1-.38*high))),rise=ease(min(1,v/(1-.42*high)))
  return up?[over,rise]:[1-over,1-rise]
}
export type Trip={ferry:Ferry;side:0|1;state:'queue'|'ride'|'land'}
