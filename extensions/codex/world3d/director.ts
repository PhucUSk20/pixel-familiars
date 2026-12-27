import type {Vec3} from './gl'
import type {Place} from './place'
import type {Creature,World} from './world'

const {sin,cos,min,max,abs,hypot,exp,log,tan,PI}=Math
/** What the picture shows: its middle, half its width, and where the camera stands. */
export type Shot={at:Vec3;half:number;yaw:number;pitch:number;/** Half the width of the picture for each unit of distance. Without it things far away are as large as near ones. */lens?:number}
const smooth=(t:number)=>{const v=max(0,min(1,t));return v*v*v*(v*(v*6-15)+10)}
/** The same direction as `to`, on the short way from `from`. */
const nearest=(from:number,to:number)=>from+((to-from+PI)%(PI*2)+PI*2)%(PI*2)-PI
/** One turn of the camera takes about five minutes. */
const TURN=.021
/** How far it travels in a second, in half widths of the picture. */
const PACE=.06

/** Takes the viewer on a slow tour: it glides over the whole island and turns as it goes. The size of things never
    changes by itself; only the hand of the viewer zooms. At the end it comes to rest where it is, or glides home. */
export class Director {
  readonly shot:Shot
  /** What the viewer asked for with the zoom. */
  half:number
  private speed:Shot={at:[0,0,0],half:0,yaw:0,pitch:0}
  /** Where on its way over the island it is, how fast it goes (0..1), and for how long. */
  private way?:number
  private pace=0
  private age=0
  private ending=false
  /** From the start of the tour to its path. It melts away. */
  private offset:Vec3=[0,0,0]
  private height=0
  private lift=0
  private side:number
  private home?:{to:Shot;from:Shot;lead:Shot;time:number;age:number}
  constructor(from:Shot,random:()=>number=Math.random,readonly still=false){
    this.shot={...from,at:[...from.at]};this.half=from.half;this.side=random()<.5?1:-1
  }
  /** Go back to where the viewer was. `done` tells when it is there. */
  release(to:Shot){
    const {shot,speed}=this,yaw=nearest(shot.yaw,to.yaw),far=hypot(...to.at.map((v,i)=>v-shot.at[i]))
    this.home={to:{...to,at:[...to.at],yaw},from:{...shot,at:[...shot.at]},lead:{...speed,at:[...speed.at]},age:0,time:this.still?0:2.4+min(4,far/14)+1.4*min(2,abs(yaw-shot.yaw))}
  }
  /** Slow down and stay. */
  rest(){this.ending=true}
  get done(){return this.home?this.home.age>=this.home.time:this.ending&&this.pace<.02}
  /** The path: a wide rosette, so the middle and the shores all pass by. In a view of the whole island there is little left to travel. */
  private point(world:World,way:number):[number,number]{
    const {radius}=world.place,reach=max(radius*.12,radius*.86-this.reach*.62),r=reach*(.6+.4*sin(way*.62+.9))
    return [this.side*cos(way)*r,sin(way)*r]
  }
  private reach=10
  update(world:World,dt:number,aspect:number){
    if(dt<=0)return this.shot
    const {shot,speed}=this,old={...shot,at:[...shot.at] as Vec3}
    if(this.home)this.glide(dt)
    else this.travel(world,dt,aspect)
    speed.at=shot.at.map((v,i)=>(v-old.at[i])/dt) as Vec3;speed.half=log(shot.half/old.half)/dt
    speed.yaw=(shot.yaw-old.yaw)/dt;speed.pitch=(shot.pitch-old.pitch)/dt
    return shot
  }
  private travel(world:World,dt:number,aspect:number){
    const {shot}=this,ground=(x:number,z:number)=>{let sum=0;for(let i=0;i<9;i++){const a=i*2.4,r=i*.09*this.reach;sum+=max(-1,min(9,world.place.surface(x+cos(a)*r,z+sin(a)*r)))}return sum/9*.55}
    if(this.way===undefined){
      // Join the path where it is closest.
      this.reach=min(this.half,this.half/aspect*1.3);let least=1/0
      for(let i=0;i<60;i++){const a=i/60*PI*2/.62,[x,z]=this.point(world,a),d=hypot(x-shot.at[0],z-shot.at[2]);if(d<least){least=d;this.way=a}}
      const [x,z]=this.point(world,this.way!);this.height=ground(x,z)
      this.offset=[shot.at[0]-x,shot.at[1]-this.height,shot.at[2]-z]
    }
    this.age+=dt
    // The speed grows from nothing within some seconds, and goes the same way.
    this.pace=max(0,min(1,this.pace+dt*(this.ending?-.8:.22)));const pace=smooth(this.pace)
    this.reach+=(min(this.half,this.half/aspect*1.3)-this.reach)*(1-exp(-dt*.3))*pace
    shot.half*=exp(log(this.half/shot.half)*(1-exp(-dt*9)))
    const here=this.point(world,this.way!),next=this.point(world,this.way!+.01),long=hypot(next[0]-here[0],next[1]-here[1])/.01
    // With less motion it does not travel by itself.
    this.way!+=this.still?0:min(.05,PACE*max(5,this.reach)/max(4,long))*pace*dt
    const [x,z]=this.point(world,this.way!),goal=ground(x,z)
    this.lift+=((goal-this.height)*.3-1.1*this.lift)*dt*pace;this.height+=this.lift*dt*pace
    const left=this.still?1:1-smooth(this.melt+=dt*pace/this.long)
    shot.at=[x+this.offset[0]*left,this.height+this.offset[1]*left,z+this.offset[2]*left]
    shot.yaw+=this.still?0:this.side*TURN*pace*dt
    const pitch=max(.42,min(.95,shot.pitch));shot.pitch+=(pitch-shot.pitch)*(1-exp(-dt*.5))*pace
  }
  private melt=0
  private get long(){return max(9,hypot(...this.offset)/(PACE*max(5,this.reach))*1.5)}
  /** One soft glide that begins with the speed the camera has. */
  private glide(dt:number){
    const {shot}=this,h=this.home!,{to,from,lead,time}=h
    h.age+=dt
    const s=time?smooth(h.age/time):1,coast=time?(1-exp(-h.age*3))/3:0,mix=(a:number,v:number,b:number)=>{const start=a+v*coast;return start+(b-start)*s}
    for(let i=0;i<3;i++)shot.at[i]=mix(from.at[i],lead.at[i],to.at[i])
    shot.half=exp(mix(log(from.half),lead.half,log(to.half)));shot.yaw=mix(from.yaw,lead.yaw,to.yaw);shot.pitch=mix(from.pitch,lead.pitch,to.pitch)
  }
}
const stands=(pet:Creature):Vec3=>pet.serpent?pet.frame.center:pet.frame.center.map((v,i)=>v-pet.lunge[i]) as Vec3
/** How much stands between the camera and this pet: trees, buildings and hills. */
export function hidden(place:Place,pet:Creature,yaw:number,pitch:number){
  const [x,y,z]=stands(pet),u=sin(yaw),w=cos(yaw),climb=tan(pitch),wide=pet.radius*.6
  let count=0
  for(const o of place.obstacles){
    if(o.aloft)continue
    const dx=o.x-x,dz=o.z-z,far=dx*u+dz*w
    if(far<=0||far>40||abs(dx*w-dz*u)>o.r+wide+.4)continue
    // How far it rises above the line of sight, compared with the body.
    const over=place.height(o.x,o.z)+o.top-(y-pet.height*.3+(far-o.r)*climb)
    if(over>0)count+=min(1,.35+over/max(.8,pet.height))
  }
  for(let d=pet.radius+.8;d<30;d+=1.5)if(hypot(x+u*d,z+w*d)<place.radius&&place.surface(x+u*d,z+w*d)>y+d*climb)count+=.7
  return min(4,count)
}
