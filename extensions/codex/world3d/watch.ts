import type {Vec3} from './gl'
import type {Creature,World} from './world'
import {hidden,type Shot} from './director'

const {sin,min,max,hypot,exp,log,abs,PI}=Math
const smooth=(t:number)=>{const v=max(0,min(1,t));return v*v*v*(v*(v*6-15)+10)}
/** The middle of a pet without the jump of a strike, so the camera stays calm while it fights. */
const middle=(pet:Creature):Vec3=>pet.serpent?pet.frame.center:pet.frame.center.map((v,i)=>v-pet.lunge[i]*.6) as Vec3

/** Stays with one pet and drifts along wherever it goes, the way one watches a fish in a tank.
    The viewer may turn and zoom meanwhile. A change of pet is one slow glide. */
export class Watch {
  readonly shot:Shot
  /** How close the viewer wants to be; 1 leaves room around the pet. */
  zoom=1
  /** Set by the hand of the viewer. */
  yaw:number
  pitch:number
  private at:Vec3=[0,0,0]
  private speed:Vec3=[0,0,0]
  private half=8
  private from:Shot
  private age=0
  private time=0
  private index=0
  /** Where the camera drifts to by itself, how fast it does, and what it last set. */
  private wish={yaw:0,pitch:0}
  private drift={yaw:0,pitch:0}
  private own={yaw:0,pitch:0}
  private look=0
  private veiled=0
  private hands=0
  constructor(from:Shot,public id:string,readonly still=false){
    this.shot={...from,at:[...from.at]};this.from={...this.shot,at:[...from.at]};this.yaw=from.yaw;this.pitch=from.pitch
  }
  /** Go over to a pet. */
  follow(world:World,id:string){
    const pet=world.find(id)
    if(!pet)return
    this.id=id;this.index=world.creatures.indexOf(pet)
    this.at=middle(pet);this.speed=[0,0,0];this.half=this.room(pet)
    // Look from a side where nothing stands in front of it, but never swing far around.
    const {yaw,pitch}=this.clear(world,pet)
    this.yaw=yaw;this.pitch=pitch;this.wish={yaw,pitch};this.own={yaw,pitch};this.drift={yaw:0,pitch:0};this.look=this.veiled=this.hands=0
    const {shot}=this,way=hypot(...this.at.map((v,i)=>v-shot.at[i]))
    this.from={...shot,at:[...shot.at]};this.age=0;this.time=this.still?0:max(1.8,min(5,1.6+way/12+abs(yaw-shot.yaw)*3))
  }
  /** The nearest open view of a pet. */
  private clear(world:World,pet:Creature,turns=[0,.3,-.3,.6,-.6]){
    let least=1/0,yaw=this.yaw,pitch=this.pitch
    for(const turn of turns)for(const p of [.5,.66,.85,1.05,1.2]){
      const cost=hidden(world.place,pet,this.yaw+turn,p)*2+abs(turn)*.8+abs(p-.6)*.9
      if(cost<least){least=cost;yaw=this.yaw+turn;pitch=p}
    }
    return {yaw,pitch}
  }
  /** When a tree covers the pet for a while, the camera floats round to an open side.
      A viewer who turned it by hand keeps that view for some time. */
  private float(world:World,pet:Creature,dt:number){
    const {wish,drift,own}=this
    if(this.yaw!==own.yaw||this.pitch!==own.pitch){this.hands=10;wish.yaw=this.yaw;wish.pitch=this.pitch;drift.yaw=drift.pitch=0}
    this.hands=max(0,this.hands-dt);this.look-=dt
    if(this.look<=0&&!this.hands&&this.age>this.time){
      this.look=.5
      this.veiled=hidden(world.place,pet,this.yaw,this.pitch)>.5?this.veiled+.5:0
      if(this.veiled>=1){Object.assign(wish,this.clear(world,pet,[0,.3,-.3,.6,-.6,.95,-.95,1.3,-1.3]));this.veiled=-1.5}
    }
    for(const key of ['yaw','pitch'] as const){
      const pull=max(-.16,min(.16,(wish[key]-this[key])*.6-drift[key]*1.5))
      drift[key]=max(-.2,min(.2,drift[key]+pull*dt));this[key]+=drift[key]*dt
    }
    own.yaw=this.yaw;own.pitch=this.pitch
  }
  private room(pet:Creature){const {across,tall}=pet.frame;return max(3.2,max(across*.62,tall*.72)*1.75)}
  /** Who comes next, or who is left when this one is gone. */
  step(world:World,way:number){
    const here=world.creatures.filter(c=>!c.passage?.out)
    if(!here.length)return
    const now=here.findIndex(c=>c.id===this.id),at=now<0?min(this.index,here.length-1):(now+way+here.length)%here.length
    return here[at].id
  }
  /** Returns who is watched now when that changed by itself. */
  update(world:World,dt:number,aspect:number):string|undefined{
    let changed:string|undefined
    const seen=world.find(this.id)
    if(!seen||seen.passage?.out){
      // It joined the body of another one, or it left. Then somebody close by is next.
      const host=!seen&&world.morph?.pet,[x,,z]=this.at,rest=world.creatures.filter(c=>c!==seen&&!c.passage?.out).sort((a,b)=>hypot(a.center[0]-x,a.center[2]-z)-hypot(b.center[0]-x,b.center[2]-z))
      const next=host||rest[0]
      if(next){this.follow(world,next.id);changed=next.id}
    }
    const pet=world.find(this.id)
    if(!pet||dt<=0)return changed
    this.index=world.creatures.indexOf(pet);this.age+=dt
    if(!this.still)this.float(world,pet,dt)
    const goal=middle(pet),k=2.6
    for(let i=0;i<3;i++){this.speed[i]+=((goal[i]-this.at[i])*k*k-2*k*this.speed[i])*dt;this.at[i]+=this.speed[i]*dt}
    this.half+=(this.room(pet)-this.half)*(1-exp(-dt*1.1))
    const {shot,from}=this,s=this.time?smooth(this.age/this.time):1,half=this.half/this.zoom*max(1,.75*aspect+.25),mix=(a:number,b:number)=>a+(b-a)*s
    const way=hypot(...this.at.map((v,i)=>v-from.at[i])),back=1+min(.45,way/(max(from.half,half)*8))*(this.time?sin(PI*min(1,this.age/this.time))**2:0)
    for(let i=0;i<3;i++)shot.at[i]=mix(from.at[i],this.at[i])
    shot.half=exp(mix(log(from.half),log(half)))*back;shot.yaw=mix(from.yaw,this.yaw);shot.pitch=mix(from.pitch,this.pitch)
    return changed
  }
}
