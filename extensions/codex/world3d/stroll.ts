import type {Vec3} from './gl'
import type {Shot} from './director'
import {EYES,type Hero,type Steer} from './hero'
import type {World} from './world'

const {sin,cos,PI,min,max,exp,log,sqrt,hypot,abs,atan2}=Math
const smooth=(t:number)=>{const v=max(0,min(1,t));return v*v*v*(v*(v*6-15)+10)}
/** So long a lens shows the map as the still camera does. A glide to the eyes of the traveller starts there. */
export const FLAT=.002
/** How far behind the traveller the camera may be. Closer than the first step means: through its eyes. */
export const NEAR=1.7,FAR=11

/** Sees the island through the eyes of the traveller, or from close behind. `yaw` and `pitch` are turned by the viewer. */
export class Stroll{
  readonly shot:Shot
  yaw:number
  pitch=.06
  /** 0 is through the eyes. */
  back=0
  private reach=0
  /** Where the camera stood before the ride, and how large the pet is that carries the traveller now. */
  private afoot?:number
  private girth=0
  private rush=0
  /** The angles on screen follow the hand closely, but without a step. */
  private turned:number
  private tilted:number
  private from:Shot
  private home?:Shot
  private age=0
  private head:Vec3
  /** What the viewer asks for now. */
  steer:Steer={ahead:0,side:0,run:false,lift:false}
  constructor(from:Shot,private hero:Hero,readonly still=false){
    this.from={...from,at:[...from.at],lens:from.lens??FLAT};this.shot={...this.from,at:[...from.at]}
    this.yaw=this.turned=from.yaw;this.tilted=this.pitch;this.head=hero.eyes;hero.yaw=from.yaw+PI
  }
  private get time(){return this.still?0:2.3}
  /** The glide in is over, and the traveller listens. */
  get awake(){return !this.home&&this.age>=this.time*.72}
  /** Whether the body would only be in the way of the view. */
  get inside(){return this.awake&&this.reach<1.05}
  get done(){return !!this.home&&this.age>=this.time}
  /** Fly back to the view of the map. */
  release(to:Shot){
    const turn=((to.yaw-this.shot.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI
    this.from={...this.shot,at:[...this.shot.at],yaw:to.yaw-turn};this.home={...to,at:[...to.at],lens:FLAT};this.age=0
  }
  /** Seconds in which the viewer turned the view, so nothing else does. */
  private hands=0
  /** A legend that answers a prayer draws the eyes, unless the viewer looks somewhere else. */
  private marvel(world:World,dt:number){
    this.hands=max(0,this.hands-dt)
    const id=world.prayer.guest,guest=id?world.find(id):undefined
    if(!guest?.passage||guest.passage.out&&!guest.passage.to||this.hands||!this.awake||this.steer.ahead||this.steer.side)return
    const [x,,z]=guest.position,y=guest.position[1]+(guest.centered?0:guest.height*.55),{hero}=this,u=x-hero.x,w=z-hero.z,want=atan2(u,w)+PI,tilt=max(-.3,min(.55,atan2(hero.y+EYES-y,hypot(u,w))+.12)),k=1-exp(-dt*1.8)
    this.yaw+=atan2(sin(want-this.yaw),cos(want-this.yaw))*k;this.pitch+=(tilt-this.pitch)*k
  }
  /** On the back of a pet the camera steps back far enough to show all of it, and afterwards returns. */
  private saddle(){
    const pet=this.hero.ride?.pet
    if(pet&&this.afoot===undefined){this.afoot=this.back;this.girth=max(pet.length,pet.width*.8,pet.height*1.2);this.back=3.4+this.girth*.95;this.pitch=max(.26,min(.6,this.pitch))}
    else if(!pet&&this.afoot!==undefined){this.back=this.afoot;this.afoot=undefined;this.girth=0;this.look(this.yaw,this.pitch)}
  }
  look(yaw:number,pitch:number){this.hands=3;this.yaw=yaw;this.pitch=max(this.back?-.35:-1.25,min(1.3,pitch))}
  /** Closer or farther: from behind into the eyes, and out again. */
  zoom(factor:number){
    if(!this.back){if(factor<1){this.back=2.6;this.pitch=max(.16,this.pitch)}}
    else{this.back/=factor;if(this.back<NEAR)this.back=0;else this.back=min(FAR+this.girth*1.6,this.back)}
    this.look(this.yaw,this.pitch)
  }
  toggle(){this.back=this.back?0:this.girth?3.4+this.girth*.95:4.2;if(this.back)this.pitch=max(.2,this.pitch);this.look(this.yaw,this.pitch)}
  /** How far the camera can stand back before a slope, a wall or a trunk is in between. */
  private room(world:World,dir:Vec3){
    const {place}=world,[x,y,z]=this.head,near=place.obstacles.filter(o=>!o.aloft&&o.r>.5&&!place.solids&&hypot(o.x-x,o.z-z)<o.r+this.back+1)
    const block=this.hero.range?.hit(this.head,[x+dir[0]*this.back,y+dir[1]*this.back,z+dir[2]*this.back])??1
    const {solids}=place,most=block<1?max(.4,this.back*block-.28):solids?max(.4,this.back*min(1,solids.hit(this.head,[x+dir[0]*this.back,y+dir[1]*this.back,z+dir[2]*this.back]))-.3):this.back
    for(let d=.5;d<this.back;d+=.25){
      const u=x+dir[0]*d,v=y+dir[1]*d,w=z+dir[2]*d
      if(this.hero.solid(u,w,v+1)>v-.25||near.some(o=>hypot(o.x-u,o.z-w)<o.r*.85&&v<place.height(o.x,o.z)+o.top&&hypot(o.x-x,o.z-z)>o.r*.9))return min(most,max(.4,d-.35))
    }
    return min(this.back,most)
  }
  update(world:World,dt:number,aspect:number){
    const {hero,shot,from}=this
    this.saddle();this.marvel(world,dt)
    // In the saddle the view turns with the pet.
    if(hero.ride&&this.awake&&this.steer.side&&this.steer.ahead>=0)this.yaw-=this.steer.side*dt*1.15
    hero.update(world,dt,this.awake&&!world.prayer.praying?this.steer:undefined,this.yaw,this.back>0)
    this.age+=dt
    // The eyes follow stairs and landings softly.
    this.head[0]=hero.x;this.head[2]=hero.z;const high=hero.y+EYES+.028*sin(hero.step*2)*min(1,hero.pace*2)*(this.still||this.back?0:1)
    this.head[1]+=(high-this.head[1])*(1-exp(-dt*(hero.ground?13:30)))
    if(hero.ride)this.head[1]=high;else if(abs(high-this.head[1])>1.2)this.head[1]=high-Math.sign(high-this.head[1])*1.2
    const hand=1-exp(-dt*20);this.turned+=(this.yaw-this.turned)*hand;this.tilted+=(this.pitch-this.tilted)*(1-exp(-dt*9))
    const yaw=this.turned,pitch=this.tilted,toward:Vec3=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)],room=this.back?this.room(world,toward):0
    // Out it swings softly. When something comes in between it has to be quick.
    {const k=this.back&&room<this.reach?9:3.1;this.rush+=((room-this.reach)*k*k-2*k*this.rush)*dt;this.reach+=this.rush*dt}
    if(this.reach<.02)this.reach=0
    // The picture is sharp six units ahead of the camera; a tall panel looks up and down, a wide one to the sides.
    const lens=max(.44,min(1,.68*sqrt(aspect))),focus=6,far=this.reach-focus,lift=.16*min(1,this.reach)
    const eyes:Shot={at:[this.head[0]+toward[0]*far,this.head[1]+lift+toward[1]*far,this.head[2]+toward[2]*far],half:focus*lens,yaw,pitch,lens}
    const to=this.home??eyes,s=this.time?smooth(this.age/this.time):1,mix=(a:number,b:number)=>a+(b-a)*s
    for(let i=0;i<3;i++)shot.at[i]=mix(from.at[i],to.at[i])
    shot.half=exp(mix(log(from.half),log(to.half)));shot.lens=exp(mix(log(from.lens!),log(to.lens!)));shot.yaw=mix(from.yaw,to.yaw);shot.pitch=mix(from.pitch,to.pitch)
    return shot
  }
}
