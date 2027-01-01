import {drawMarks,type SealTower} from './seal-tower'
import {catalogId} from './lore'
import {Rig} from './rig'
import {Magic} from './magic'
import {Prayer} from './prayer'
import {Relics,relicsOf} from './relics'
import {ADVENT,BORN,adventOf,herald} from './advents'
import {HANDED,fingertips,palmAt,reachOut,type Palm} from './palm'
import type {Vec3} from './gl'
import {SocialWorld,type SocialActor} from '../social-world'
import {COSMIC,SPECIES,speciesOf,type ActorSpecies as Species} from './creatures'
import {AWAKENINGS,CHANGES,SWAP,awaken,glowAt,perform,ramp,type Awakening,type Change,type Member} from './evolution'
import {EARTHBOUND,MOVES,TINT,UNFAILING,type Touch} from './moves'
import {Scars} from './scars'
import {Wilds} from './wilds'
import {Seasons} from './seasons'
import {Guides} from './guides'
import {Wayside} from './wayside'
import {Fauna} from './fauna'
import {Bell} from './bell'
import {Rift} from './rift'
import {Haunts} from './haunts'
import {Bonds} from './bonds'
import {Company,type Frame} from './company'
import {Mounted} from './mounted'
import {Hero} from './hero'
import {guess,type Rein} from './ride'
import type {Slot} from '../spark-glb'
import {LEVEL,type Place} from './place'
import {placeOf} from './regions'
import {Divine} from './divine'
import {Reel,strike} from './reel'
import {floats,serpentine,moodOf,statureOf,type Stature} from './stature'
import {Serpent} from './serpent'
import {Effects,SIM_SCALE,moveOf,scaleOf} from './effects'
import {Skies,Vigil} from './skies'
import {Presence} from './presence'
import {Auras} from './aura'
import {Feasts} from './feasts'
import {BREAK,ENTRANCE,Terastal} from './terastal'
import {Overdrive} from './overdrive'
import {BEAMS,Clash,RIVALS,duelMove} from './clash'
import {Gathering,carries} from './gathering'
import {tread,type Step} from './trails'
import {BALL,CARD,PIPE,add} from './vfx'

const {sin,cos,min,max,abs,hypot,sqrt,atan2,floor,PI}=Math
/** How long an awakening lasts, ceremony included. */
const AURA=15
/** How long a pet takes to enter or to leave the arena. */
const ENTER=1.9,LEAVE=1.6
const approach=(value:number,goal:number,rate:number)=>value+(goal-value)*min(1,rate)
const turnTo=(from:number,to:number,limit:number)=>{
  const d=((to-from+PI)%(PI*2)+PI*2)%(PI*2)-PI
  return from+max(-limit,min(limit,d))
}

/** A spring without overshoot: it starts and stops softly, however long a frame takes. */
const spring=(at:Vec3,speed:Vec3,goal:Vec3,k:number,dt:number)=>{
  const e=Math.exp(-k*dt)
  for(let i=0;i<3;i++){
    const off=at[i]-goal[i],pull=speed[i]+off*k
    at[i]=goal[i]+(off+pull*dt)*e;speed[i]=(speed[i]-pull*k*dt)*e
  }
}

/** What a strike aims at: a pet, or the place where one has just stood. */
export type Mark=Pick<Creature,'center'|'position'|'radius'|'centered'|'air'>
/** A move on its way: who it is meant for, and what it flies at when that one steps aside. */
export type Shot={user:string;foe:string;ghost?:Mark;way?:[number,number,number];begin:number;seen:boolean}

export class Creature {
  /** Who it is. It stays the same through every form. */
  id:string
  /** The forms it may take, the ordinary one first. */
  forms:Slot[]
  /** A name for the ordinary form, to tell two of the same species apart. */
  label?:string
  /** The imported model it uses. Two of a kind need one each, because a model holds a single pose. */
  copy=0
  /** When it took this form, in world seconds. */
  since=0
  /** Standing still for a transformation. */
  hold=false
  /** So many seconds it has lived while time stood still for everybody else. */
  ahead=0
  /** Scale on top of `size` while it changes or is absorbed. */
  swell=1
  /** 0 visible, 1 gone into a portal. */
  veil=0
  /** 0..1, how much of the body is pure light, and its colour. */
  glow=0
  glowColor:Vec3=[1,1,1]
  /** On its way into the arena or out of it. */
  passage?:{t:number;out:boolean;/** It goes to another part of the map, not home. */to?:[number,number];/** The great entrance of Terapagos. */grand?:boolean;/** It was called by a prayer, and comes in the way of its story. */advent?:boolean}
  /** Holding a beam in a duel. */
  firing=false
  /** Facing somebody in a duel, which needs a wider gap than an ordinary shot. */
  dueling=false
  /** How far a strike has carried it away from its place. */
  lunge:Vec3=[0,0,0]
  private lungeSpeed:Vec3=[0,0,0]
  private strike?:{touch:Touch|'aside';over:number;step?:[number,number];/** The speed that a blow gives it within a moment, not from one picture to the next. */push?:[number,number]}
  /** Look at somebody who calls. */
  notice(at:Vec3){this.lastSeen=[...at];this.lookOut=2.4}
  /** What it keeps its eyes on: the target of its move, or whoever aims at it. */
  focus?:Vec3
  private lookOut=0
  private lastSeen?:Vec3
  /** How far it looks up or down at that, in radians. */
  look=0
  private swing=0
  /** Held by a beam. */
  pressed=false
  aura?:{of:Awakening;t:number}
  readonly rig:Rig
  readonly stature:Stature
  /** Flyers and swimmers are held by their middle; the others stand on `origin`. */
  readonly centered:boolean
  origin:Vec3=[0,0,0]
  /** Scale of the rig: the pet's own size times the size slider. */
  size=1
  yaw=0
  position:Vec3
  /** 0 on the ground, 1 in the air. */
  air:number
  /** The flying body of a Rayquaza. */
  readonly serpent?:Serpent
  private aloft:boolean
  private turn:number
  private goal?:{x:number;z:number}
  /** The points of a walk still ahead, `goal` first. */
  private way:Step[]=[]
  private jump?:{from:Vec3;to:Vec3;t:number;time:number;arc:number}
  /** Set for one frame when a jump starts or ends. */
  hop?:'off'|'down'
  /** Where it wants to go and stay for a while. Flyers circle there. */
  private errand?:{x:number;z:number;orbit?:number;tries:number}
  /** On its way to a spot where it can take off or land. */
  private seeks=false
  /** How it stands at its goal: which way it looks, and how far it leans. */
  pose?:{yaw:number;tilt:number}
  /** Where it may choose to go on its own: the part of the map that is in the picture. */
  fence?:(x:number,z:number)=>boolean
  private wait=0
  private haste=1
  private stride=0
  pace=0
  private bank=0
  charge=0
  release=0
  roar=0
  private casts=0
  private kick=0
  private hurt=0
  /** How it takes a blow. */
  readonly reel=new Reel()
  /** The height it is heading for. It follows the scenery below without steps. */
  private level=0
  /** Where its hand points, for the one that fights with nothing but its hand. */
  readonly palm:Palm={yaw:0,pitch:0}
  get handed(){return this.species.name===HANDED}
  /** Its five fingertips, for moves that come out of the hand. */
  get tips(){return this.handed?fingertips(this.reaching,this.palm):undefined}
  private get reaching(){return {origin:this.origin,yaw:this.yaw,length:this.length*this.swell}}
  motion(time:number){
    const {stride,pace,bank,charge,release,roar,hurt}=this
    return {time,stride:stride/this.size,pace,bank,charge,release,roar,hurt,air:this.stature.habitat==='both'?this.air:0}
  }
  /** 0..1: full strokes of the wings while it climbs, turns or calls, and long glides in between. */
  effort=.5
  /** 0..1, how brightly a hit lights up the body. */
  flash=0
  constructor(readonly species:Species,x:number,z:number,private random:()=>number,readonly place:Place,private scale=1){
    this.id=species.id;this.forms=[species.name as Slot]
    this.rig=new Rig(species.id)
    this.stature=statureOf(species.name)
    this.centered=floats(this.stature.habitat)
    this.aloft=this.centered&&this.stature.habitat!=='sea'
    this.air=this.aloft?1:0
    // Winged pets take off soon.
    this.turn=moodOf(species.name).down[0]<10?1.5+random()*5:6+random()*22
    this.size=this.stature.factor*scale
    this.position=[x,0,z]
    this.position[1]=this.level=this.rest()
    if(serpentine(species.name))this.serpent=new Serpent(this.position,0,this.length,random)
  }
  get name(){return this.label&&this.species.name===this.forms[0]?this.label:this.species.name}
  get model(){return this.species.name+(this.copy?'#'+this.copy:'')}
  /** The scale that is on screen now. */
  get shown(){return this.size*max(.001,this.swell*(1-this.veil))}
  get width(){return this.stature.w*this.scale}
  get height(){return this.stature.h*this.scale}
  get length(){return this.stature.l*this.scale}
  /** How much room the body takes on the ground. */
  get radius(){return max(.45,.3*max(this.width,this.length))}
  /** How high it belongs here, looking a little ahead so it climbs before a tree. */
  private rest(){
    const [x,,z]=this.position,{place,height}=this,{habitat}=this.stature
    if(habitat==='sea')return LEVEL+.3*height
    const ground=place.surface(x,z)
    if(!this.centered&&!this.air)return ground
    const lead=this.pace*this.radius*1.4
    const top=max(ground,place.clearance(x+sin(this.yaw)*lead,z+cos(this.yaw)*lead,this.radius+.8))
    if(habitat==='sky')return max(top,2)+height*.5+13
    if(habitat==='hover')return top+height*.5+.35
    // A long serpent needs room below for its curls.
    const lift=1.3+.12*height+(this.serpent?this.length*.2:0)
    return this.centered?top+height*.5+lift:ground+(top+lift+.6-ground)*this.air*this.air*(3-2*this.air)
  }
  /** What the camera has to show. */
  get frame(){
    const {serpent}=this
    if(serpent)return {center:serpent.centre,across:serpent.across,tall:serpent.tall}
    return {center:this.center,across:hypot(this.width,this.length),tall:this.height}
  }
  /** The middle of the body, where moves aim. */
  get center():Vec3{
    if(this.serpent)return this.serpent.at(.3)
    const [x,y,z]=this.position,[u,v,w]=this.lunge
    return [x+u,y+v+(this.centered?0:.52*this.height),z+w]}
  // The feet climb a small step smoothly instead of within one frame.
  /** Follow a strike of its own: rush in, jump, dive or vanish. `p` is how far the move is. */
  /** Step out of the way of a shot. */
  sidestep([u,rise,w]:[number,number,number],dt:number){
    const [x,y,z]=this.position,low=this.centered||this.air?rise:this.place.surface(x+this.lunge[0],z+this.lunge[2])-y
    if(this.strike?.touch!=='aside')this.strike={touch:'aside',over:0}
    this.strike.over=0
    spring(this.lunge,this.lungeSpeed,[u,low,w],5.6,dt)
  }
  /** The line from its own body to a point: how far it has to turn, and how far away that is. */
  private toward(p:Vec3):[number,number]{
    const u=p[0]-this.position[0]-this.lunge[0],w=p[2]-this.position[2]-this.lunge[2]
    return [atan2(u,w),hypot(u,w)]
  }
  /** Whether it looks at a point well enough to hit it. */
  /** `slack`: how far it may look past the point, in radians. */
  faces(p:Vec3,slack=.16){
    if(this.serpent){
      const a=this.serpent.at(0),b=this.serpent.at(.05),u=[a[0]-b[0],a[2]-b[2]],v=[p[0]-a[0],p[2]-a[2]]
      return (u[0]*v[0]+u[1]*v[1])/((hypot(...u)||1)*(hypot(...v)||1))>.8
    }
    const [yaw,far]=this.toward(p)
    return far<.6||abs(turnTo(this.yaw,yaw,9)-this.yaw)<slack
  }
  lungeAt(touch:Touch,p:number,foe:Mark,dt:number){
    const step=this.strike?.touch==='back'?this.strike.step:undefined
    this.strike={touch,over:0,step}
    const [x,y,z]=this.position,[a,b,c]=foe.center,floor=(u:number,w:number)=>this.place.surface(u,w)
    // A foe that runs far away meanwhile does not draw the strike across the whole map.
    const flat=hypot(a-x,c-z)||1,stop=min(30,max(0,flat-(this.radius+foe.radius)*.75)),end=touch==='vanish'?min(34,flat+(this.radius+foe.radius)*.9):stop
    const half=this.centered?0:.5*this.height,far=(d:number):Vec3=>{const u=x+(a-x)/flat*d,w=z+(c-z)/flat*d;return [u-x,max(floor(u,w)+(this.centered?.35*this.height:0),foe.centered||foe.air>.5?b-half:-9)-y,w-z]}
    let goal:Vec3
    if(touch==='back'){
      // Shots need room. Give ground, but only to where it could stand.
      // It chooses the spot once: a foe that moves meanwhile must not drag it to and fro.
      if(!step){
        const [fx,,fz]=foe.position,far=hypot(x-fx,z-fz)||1,wide=this.radius+foe.radius,want=max(0,this.dueling?min(5,(wide*1.6+9-far)/2):min(8,wide*1.5+4.5-far)),dx=(x-fx)/far,dz=(z-fz)/far
        let need=0
        while(need<want&&this.canStand(x+dx*(need+.4),z+dz*(need+.4)))need+=.4
        this.strike.step=[dx*min(need,want),dz*min(need,want)]
      }
      const [u,w]=this.strike.step!,low=this.centered||this.air?0:floor(x+this.lunge[0],z+this.lunge[2])-y
      spring(this.lunge,this.lungeSpeed,[u,low,w],6,dt)
      if(!this.centered&&!this.air)this.lunge[1]+=max(0,low-this.lunge[1])*min(1,dt*9)
      return
    }
    if(touch==='vanish'){
      this.veil=ramp(p,.1,.26)*(1-ramp(p,.74,.84))
      const [u,v,w]=far(end),back=ramp(p,.82,1),near=far(flat+(stop-flat)*.2)
      goal=p<.45?[0,0,0]:[u+(near[0]-u)*back,v+(near[1]-v)*back,w+(near[2]-w)*back]
    }else if(touch==='dive'){
      const top=4+1.3*scaleOf(this),up=ramp(p,.02,.48),down=ramp(p,.55,1)**1.6,[u,v,w]=far(stop*.6)
      goal=[u*max(up*.25,down),top*up*(1-down)+v*down,w*max(up*.25,down)]
    }else{
      const go=ramp(p,.3,.98)**1.4-.07*ramp(p,.02,.2)*(1-ramp(p,.24,.4)),[u,v,w]=far(stop)
      goal=[u*go,v*max(0,go)+(touch==='leap'?sin(max(0,min(1,go))*PI)*(1.2+.16*flat):0),w*go]
      // Feet follow the ground between here and there.
      if(!this.centered&&!this.air)goal[1]=max(goal[1],floor(x+goal[0],z+goal[2])-y)
    }
    this.lungeSpeed=[0,0,0]
    this.lunge=touch==='vanish'?goal:this.lunge.map((v,i)=>v+(goal[i]-v)*min(1,dt*22)) as Vec3
  }
  /** Thrown back by a blow. */
  shove(dx:number,dz:number,power:number){
    const [x,,z]=this.position,l=hypot(dx,dz)||1,u=dx/l,v=dz/l
    if(this.canStand(x+u*power*.09,z+v*power*.09)){this.strike={touch:'back',over:0,push:[u*power-this.lungeSpeed[0],v*power-this.lungeSpeed[2]]}}
  }
  /** A move has hit it, coming from that point. */
  struck(from:Vec3,power:number,color:Vec3){
    if(this.hold)return
    const [x,,z]=this.center,u=x-from[0],v=z-from[2],way:[number,number]=hypot(u,v)<.05?[-sin(this.yaw),-cos(this.yaw)]:[u,v]
    if(this.reel.hit(way,this.yaw,scaleOf(this),power,color)&&(!this.strike||this.strike.touch==='back'))this.shove(...way,(this.handed?3:6.5)*power)
  }
  private comeBack(dt:number){
    if(!this.strike)return
    const {strike}=this;strike.over+=dt
    if(strike.push){const k=min(dt,max(0,.1-strike.over+dt))/.1;this.lungeSpeed[0]+=strike.push[0]*k;this.lungeSpeed[2]+=strike.push[1]*k;if(strike.over>=.1)strike.push=undefined}
    if(strike.over<=dt*1.5)return
    const t=strike.over
    if(strike.touch==='vanish'){
      // It sinks into its shadow again and returns to its place.
      this.veil=t<.45?0:t<.8?ramp(t,.45,.75):1-ramp(t,.85,1.2)
      if(t>.8)this.lunge=[0,0,0]
      if(t>1.2){this.veil=0;this.strike=undefined}
    }else if(t>.3||strike.touch==='back'||strike.touch==='aside'&&t>.18){
      spring(this.lunge,this.lungeSpeed,[0,0,0],4.5,dt)
      if(!this.centered&&!this.air){const [x,y,z]=this.position;this.lunge[1]+=max(0,this.place.surface(x+this.lunge[0],z+this.lunge[2])-y-this.lunge[1])*min(1,dt*9)}
      if(!strike.push&&hypot(...this.lunge)<.03){this.lunge=[0,0,0];this.strike=undefined}
    }
  }
  get muzzle():Vec3{
    if(this.serpent)return this.serpent.at(.01)
    if(this.handed)return palmAt(this.reaching,this.palm)
    if(this.species.id==='dialga')return this.rig.point(2,0,3.89,2.51)
    if(this.species.id==='palkia')return this.rig.point(2,0,3.8,2.56)
    if(this.species.id==='giratina')return this.centered?this.rig.point(2,0,.4,2.4):this.rig.point(2,0,3.8,1.73)
    if(this.species.build)return this.centered?this.rig.point(1,0,-.15,2.38):this.rig.point(1,0,2.57,2.8)
    const out=.38*this.length*cos(this.look),up=(this.centered?.12:.78)*this.height+sin(this.look)*.38*this.length
    return [this.origin[0]+sin(this.yaw)*out,this.origin[1]+up,this.origin[2]+cos(this.yaw)*out]
  }

  canStand(x:number,z:number){
    if(this.stature.habitat==='sea')return this.place.swimmable(x,z,this.radius)
    // A pet that comes down to land already needs ground below.
    return this.aloft&&this.air>.02?this.place.open(x,z,this.radius):this.place.footing(x,z,tread(this.radius))
  }
  /** Whether a straight way there stays clear of cliffs, scenery and the wrong element. */
  private clear(x:number,z:number){
    const [fromX,,fromZ]=this.position,steps=Math.ceil(hypot(x-fromX,z-fromZ)/.35)
    for(let i=1;i<=steps;i++)if(!this.canStand(fromX+(x-fromX)*i/steps,fromZ+(z-fromZ)*i/steps))return false
    return true
  }
  /** Whether going there moves away from another pet. */
  private leaves(goal:{x:number;z:number},other:Creature){
    const [x,,z]=this.position,[u,,v]=other.position
    return (goal.x-x)*(u-x)+(goal.z-z)*(v-z)<0
  }
  // ---- With a rider ----
  /** What the rider asks for. Set while somebody sits on its back. */
  rein?:Rein
  /** The place of the rider in the frame of the body: sideways, up, ahead. The painter measures it on the model that moves. */
  seat?:Vec3
  /** How fast it carries its rider, in units per second. */
  gait=0
  private helm=0
  private rise=0
  private high=0
  private urge=0
  private leapt=false
  /** Follow a rider, or without one go its own way again. */
  take(rein?:Rein){
    if(rein&&!this.rein){this.helm=this.rise=this.urge=0;this.gait=0;this.high=this.position[1];this.seat=undefined;this.leapt=true;this.goal=undefined;this.way=[];this.errand=this.pose=undefined}
    if(!rein&&this.rein){this.wait=1.2;this.gait=0;this.level=this.position[1];if(this.stature.habitat==='both')this.turn=this.aloft?6+this.random()*6:14+this.random()*10}
    this.rein=rein
  }
  /** Where the rider sits, and which way that part of the body looks. */
  saddle():{at:Vec3;yaw:number}{
    if(this.serpent){
      const {serpent}=this,at=serpent.at(.15),a=serpent.at(.11),b=serpent.at(.19)
      at[1]+=.046*this.length;return {at,yaw:hypot(a[0]-b[0],a[2]-b[2])>.05?atan2(a[0]-b[0],a[2]-b[2]):this.yaw}
    }
    const [u,v,w]=this.seat??guess(this),[x,y,z]=this.origin,s=sin(this.yaw),c=cos(this.yaw)
    return {at:[x+u*c+w*s,y+v,z-u*s+w*c],yaw:this.yaw}
  }
  /** Whether a flyer can pass here at its height: over the map, and not through a tower. */
  private airy(x:number,z:number){
    const {place}=this
    if(!(place.region.id==='valley'&&hypot(x,z)<place.radius+85)&&!place.reaches(x,z,1.02)&&!place.isles.some(i=>hypot(x-i.x,z-i.z)<i.r+6))return false
    const foot=this.position[1]-(this.centered?this.height*.5:0)
    const terrain=this.rein?.range
    if(terrain&&hypot(x,z)>place.radius*.65){
      const [u,y,v]=this.center
      if(terrain.hit([u,y,v],[x,y,z])<1)return false
    }
    return !place.obstacles.some(o=>o.top>7.5&&hypot(o.x-x,o.z-z)<o.r+this.radius*.5&&foot<place.height(o.x,o.z)+o.top)
  }
  private carry(dt:number,time:number,actor:SocialActor,neighbors:Creature[]){
    const r=this.rein!,{place}=this,{habitat}=this.stature,sea=habitat==='sea',[x,,z]=this.position,before=this.yaw
    if(habitat==='both'){
      const ground=place.surface(x,z)
      if(!this.aloft&&r.lift&&!this.jump){this.aloft=true;this.high=ground+1.2}
      else if(this.aloft&&r.sink&&this.air>.95&&this.position[1]-ground<1.7+.12*this.height&&place.footing(x,z,tread(this.radius)))this.aloft=false
      this.air=max(0,min(1,this.air+(this.aloft?dt:-dt)/1.3));this.turn=9
    }
    const gliding=this.centered||this.air>.5,flies=gliding&&!sea,changing=habitat==='both'&&(this.aloft?this.air<.4:this.air>0)
    // Bigger bodies cover more ground.
    const big=sqrt(max(.6,max(this.length,this.height))),walk=flies?habitat==='hover'?5.2:5.4+1.1*big:sea?4+.9*big:2.1+1.1*big,top=walk*(r.run?flies?1.75:sea?1.7:1.95:1)
    // ---- Heading: it leans into a turn and comes out of it softly ----
    const off=turnTo(this.yaw,r.way,9)-this.yaw,rate=(gliding?1.5:2.3)*min(1.2,2/(1+.28*max(this.length,this.height)))
    this.helm=approach(this.helm,r.strength&&!this.jump?max(-1,min(1,off*2.4))*rate:0,dt*5);this.yaw+=this.helm*dt
    const want=changing?0:top*r.strength*(gliding?abs(off)>1.4?.45:1:max(.12,1-abs(off)*.75))
    this.gait+=max(-dt*walk*2.4,min(dt*walk*1.5,want-this.gait))
    const near=neighbors.filter(c=>c!==this&&!c.passage&&abs(c.center[1]-this.center[1])<(c.height+this.height)*.45)
    const free=(u:number,v:number)=>(sea?place.swimmable(u,v,this.radius):flies?this.airy(u,v):this.canStand(u,v))&&!near.some(c=>{const d=hypot(c.position[0]-u,c.position[2]-v);return d<(this.radius+c.radius)*.85&&d<hypot(c.position[0]-x,c.position[2]-z)})
    if(this.jump)this.bounce(dt)
    else if(!flies&&!this.canStand(x,z)){
      const [sx,sz]=place.settle(x,z,(u,v)=>this.canStand(u,v)),d=hypot(sx-x,sz-z)||1,step=min(d,dt*3);this.position[0]+=(sx-x)/d*step;this.position[2]+=(sz-z)/d*step
    }else{
      const step=this.gait*dt,s=sin(this.yaw),c=cos(this.yaw);let gone=step<1e-5
      if(!gone)for(const a of [0,.35,-.35,.7,-.7,1.05,-1.05,1.35,-1.35]){
        const k=cos(a),u=x+sin(this.yaw+a)*step*k,v=z+cos(this.yaw+a)*step*k
        // Look one stride ahead, so it stops before a wall and not in it.
        if(!free(u,v))continue
        this.position[0]=u;this.position[2]=v;this.stride+=step*k;gone=true;if(a)this.gait=min(this.gait,max(walk*.3,this.gait*(1-dt*4*(1-k))));this.urge=abs(a)>.6?this.urge+dt:0;break
      }
      if(!gone){this.gait*=max(0,1-dt*8);this.urge+=dt}
      if(!gliding&&!this.air&&!sea){
        // Terraces are taken with a leap, and Space makes it leap whenever the rider likes.
        const high=place.surface(x,z),leap=r.lift&&!this.leapt,reach=leap?2.4+this.radius+this.gait*.55:this.radius*2+5,climb=min(6.5,3.2+.8*this.height)
        if(leap||this.urge>.12&&r.strength>.4){
          let to:Step|undefined,wall=0
          for(let d=leap?reach:this.radius*.4+.8;leap?d>.8:d<reach;d+=leap?-.4:.4){
            const u=x+s*d,v=z+c*d,rise=place.surface(u,v)-high
            if(this.canStand(u,v)&&abs(rise)<=climb&&(leap||abs(rise)>.3)&&place.free(x,z,u,v,this.radius*.35)&&!near.some(o=>hypot(o.position[0]-u,o.position[2]-v)<o.radius+this.radius)){to={x:u,z:v};break}
          }
          // When the rider keeps asking, it looks a little to both sides and farther, and leaps over what is in between.
          if(!to&&!leap&&this.urge>.8)search:for(const a of [0,.35,-.35,.7,-.7,1.05,-1.05])for(let d=this.radius+1;d<this.radius*2+9;d+=.5){
            const u=x+sin(this.yaw+a)*d,v=z+cos(this.yaw+a)*d
            if(!this.canStand(u,v)||abs(place.surface(u,v)-high)>climb*1.25||near.some(o=>hypot(o.position[0]-u,o.position[2]-v)<o.radius+this.radius))continue
            // Nothing tall may stand in the way, and it has to lead out of here. An island that floats high above is not in the way.
            let over=0;for(let k=.5;k<d;k+=.5)over=max(over,place.clearance(x+(u-x)/d*k,z+(v-z)/d*k,this.radius*.35,false)-high)
            if(over<climb*1.25&&!this.clear(u,v)){to={x:u,z:v};wall=max(0,over-max(0,place.surface(u,v)-high));break search}
          }
          if(to||leap){this.leap(to??{x,z},wall);this.urge=0}
          else if(this.urge>1.1)this.urge=0
        }
      }
    }
    this.leapt=r.lift
    // ---- Height ----
    const lead=min(4,this.gait*.35),ahead=(u:number,v:number)=>max(place.surface(u,v),place.clearance(u,v,this.radius+.4)),ground=place.surface(this.position[0],this.position[2])
    if(!this.jump){
      if(flies){
        const mountain=r.range?.floor(this.position[0],this.position[2],this.position[1]+1).height??-99
        const low=max(mountain,ahead(this.position[0],this.position[2]),ahead(this.position[0]+sin(this.yaw)*lead,this.position[2]+cos(this.yaw)*lead))+(this.centered?this.height*.5+(this.serpent?this.length*.12:.4):.5)
        this.rise=approach(this.rise,(r.lift?1:0)-(r.sink?1:0),dt*2.6);this.high=max(low,min(place.region.id==='valley'?86:27,this.high+this.rise*(4.5+.5*big)*dt))
        const e=this.centered?1:this.air*this.air*(3-2*this.air),goal=ground+(this.high-ground)*e
        this.level=approach(this.level,goal,dt*3.4)
      }else this.level=habitat==='both'&&this.air?ground+max(0,this.level-ground)*max(0,1-dt*3):this.rest()
      this.position[1]=approach(this.position[1],this.level+(flies?sin(time*1.1)*.1:sea?sin(time*1.3)*.04*this.height:0),dt*(flies?6:sea?2.4:9))
      if(!this.centered)this.position[1]=max(this.position[1],ground-.25)
    }
    this.pace=approach(this.pace,min(1,this.gait/walk),dt*5)
    this.bank=approach(this.bank,gliding?max(-.4,min(.4,-(this.yaw-before)/max(dt,1e-3)*.4)):0,dt*3)
    this.look=approach(this.look,flies?this.rise*.2*min(1,this.gait/walk):0,dt*2)
    this.effort=approach(this.effort,r.lift||changing?1:max(0,.35+.45*sin(time*.42)+.3*Number(r.run)),dt*2)
    this.embody(dt,time,actor,gliding)
  }
  /** The ways that a body of this size can take. Taller pets leap higher. */
  get trails(){return this.place.trails(this.radius,min(6.5,3.2+.8*this.height))}
  /** In the middle of a jump, over ground where it could not stand. */
  get leaping(){return !!this.jump}
  /** Moves it at once to another place. */
  put(x:number,z:number){
    this.position[0]=x;this.position[2]=z;this.position[1]=this.level=this.rest()
    this.goal=undefined;this.way=[];this.errand=this.pose=undefined
    this.serpent?.lay(this.position,this.yaw)
  }
  /** Be in full flight at once, for so many seconds. */
  /** Come down as soon as there is ground to stand on. */
  alight(){if(this.aloft)this.turn=min(this.turn,.8)}
  wing(seconds:number){this.aloft=true;this.air=1;this.turn=seconds}
  /** Send it to a place on the map, or let it roam again. */
  visit(to?:{x:number;z:number;orbit?:number}){this.errand=to&&{...to,tries:0};this.pose=undefined;this.goal=undefined;if(to)this.wait=0;if(!this.jump)this.way=[]}
  /** No way leads to where it was sent. */
  get lost(){return (this.errand?.tries??0)>7}
  /** The next stretch towards its errand. */
  private follow(e:{x:number;z:number;orbit?:number;tries:number}){
    const [x,,z]=this.position,walks=!this.centered&&this.air<.5
    if(walks){
      const way=this.trails.route(x,z,e.x,e.z)
      if(way?.length){this.way=way;this.goal=way[0];return true}
    }else if(e.orbit&&hypot(e.x-x,e.z-z)<e.orbit+6){
      // Round and round, on a circle that is free.
      const a=atan2(z-e.z,x-e.x)
      for(const r of [1,1.35,1.8,.7])for(const step of [.75,1.2]){const u=e.x+cos(a+step)*e.orbit*r,v=e.z+sin(a+step)*e.orbit*r;if(this.canStand(u,v)&&this.clear(u,v)){this.goal={x:u,z:v};return true}}
    }else if(!e.orbit&&this.canStand(e.x,e.z)&&this.clear(e.x,e.z)){this.goal={x:e.x,z:e.z};return true}
    else{
      // As straight as it can, and round whatever stands in between.
      const a=atan2(e.x-x,e.z-z),d=min(9,hypot(e.x-x,e.z-z)),side=this.random()<.5?1:-1
      for(const step of [0,.35,-.35,.7,-.7,1.1,-1.1,1.6,-1.6]){const u=x+sin(a+step*side)*d,v=z+cos(a+step*side)*d;if(this.canStand(u,v)&&this.clear(u,v)){this.goal={x:u,z:v};return true}}
    }
    e.tries++
    return false
  }
  /** Choose where to go next. The whole map is theirs; now and then they look for company. */
  private pickGoal(neighbors:Creature[],avoid?:Creature){
    if(this.errand&&!avoid&&this.follow(this.errand))return
    const others=neighbors.filter(c=>c!==this),friend=this.random()<.25?others[Math.floor(this.random()*others.length)]:undefined
    const [x,,z]=this.position,walks=!this.centered&&this.air<.5,near=friend&&this.radius+friend.radius+3
    this.way=[]
    for(let i=0,tries=0;i<60;i++){
      const a=this.random()*PI*2,r=near?near*(.7+.6*this.random())+i*.3:3+(walks?26:30)*sqrt(this.random())*(1-i/75)**(this.fence?2:1)
      const u=(near?friend.position[0]:x)+cos(a)*r,v=(near?friend.position[2]:z)+sin(a)*r
      if(hypot(u-x,v-z)<(i<45?2:.4)||i<48&&this.fence&&!this.fence(u,v)||!this.canStand(u,v)||avoid&&!this.leaves({x:u,z:v},avoid))continue
      if(!walks){if(this.clear(u,v)){this.goal={x:u,z:v};return}continue}
      if(++tries>4)break
      const way=this.trails.route(x,z,u,v)
      if(!way?.length||avoid&&!this.leaves(way[0],avoid))continue
      this.way=way;this.goal=way[0];return
    }
    // Nothing found: look around again in a moment.
    if(walks)this.wait=.5+this.random()*.7
  }
  /** One step right towards the goal, or along the edge that is in between. False when even that leads nowhere. */
  private straight(move:number){
    const [x,,z]=this.position,dx=this.goal!.x-x,dz=this.goal!.z-z,step=min(hypot(dx,dz),max(move,.004)),a=atan2(dx,dz)
    for(const aside of [0,.3,-.3,.6,-.6,.9,-.9,1.2,-1.2]){
      const u=x+sin(a+aside)*step,v=z+cos(a+aside)*step
      if(!this.canStand(u,v))continue
      this.position[0]=u;this.position[2]=v;this.stride+=step
      return true
    }
    return false
  }
  /** `over`: how far something in between rises above both ends. */
  private leap(to:Step,over=0){
    const [x,y,z]=this.position,high=this.place.surface(to.x,to.z),far=hypot(to.x-x,to.z-z),rise=high-y,arc=max(over&&over+.4,.55+.1*far+.22*abs(rise))
    this.jump={from:[x,y,z],to:[to.x,high,to.z],t:0,arc,time:.62+.055*far+.07*abs(rise)};this.hop='off'
  }
  /** One moment of a jump. */
  private bounce(dt:number){
    const jump=this.jump!,t=jump.t=min(1,jump.t+dt/jump.time),e=t*t*(3-2*t)
    this.position=[0,1,2].map(i=>jump.from[i]+(jump.to[i]-jump.from[i])*e) as Vec3
    this.position[1]+=jump.arc*sin(PI*t);this.level=this.position[1]
    if(t>=1){this.jump=undefined;this.hop='down';this.way.shift();this.goal=this.way[0];if(!this.goal)this.wait=.6+this.random()*2}
  }
  update(dt:number,time:number,actor:SocialActor,target:Creature|undefined,scale:number,neighbors:Creature[]){
    this.hop=undefined
    this.comeBack(dt)
    this.scale=scale
    this.size=this.stature.factor*scale
    if(this.rein){this.carry(dt,time,actor,neighbors);return}
    const [x,,z]=this.position,// Once the pain is over it may walk on.
      busy=!this.hold&&(!!this.focus||actor.state!=='roam'&&!(actor.state==='recover'&&actor.reaction<.3&&!this.strike)),{habitat}=this.stature
    if(habitat==='both'){
      if(!this.hold)this.turn-=dt
      // Whoever fights a flyer likes to meet it up there.
      if(busy&&!this.aloft&&!this.hold&&this.turn>1&&target&&(target.centered||target.air>.9)&&moodOf(this.species.name).up[1]>40&&actor.state==='roam')this.turn=1
      if(this.turn<0&&!busy){
        // Fold the wings only over level ground with a way out, and rise only where a flyer has room.
        if(this.aloft?this.place.footing(x,z,tread(this.radius))&&this.trails.roomy(x,z):this.place.open(x,z,this.radius)){this.way=[];this.aloft=!this.aloft;this.goal=undefined;const mood=moodOf(this.species.name),[least,most]=this.aloft?mood.up:mood.down;this.turn=least+(most-least)*this.random();if(this.seeks){this.visit();this.seeks=false}}
        // No room here: it goes where there is some.
        else if(this.turn<-4&&!this.seeks&&!this.errand){const at=this.place.settle(x,z,(u,v)=>this.aloft?this.place.open(u,v,this.radius)&&this.place.footing(u,v,tread(this.radius))&&this.trails.roomy(u,v):this.canStand(u,v)&&this.place.open(u,v,this.radius));if(hypot(at[0]-x,at[1]-z)>.5){this.visit({x:at[0],z:at[1]});this.seeks=true}else this.turn=5}
        else if(this.seeks&&(this.turn<-18||this.lost)){this.visit();this.seeks=false;this.turn=6+this.random()*8}
      }
      this.air=max(0,min(1,this.air+(this.aloft?dt:-dt)/1.7))
    }
    const gliding=this.centered||this.air>.5,changing=habitat==='both'&&(this.aloft?this.air<.6:this.air>0)
    // Bigger pets take longer strides.
    const cruise=this.species.speed*sqrt(max(.2,this.size))*(this.serpent?1.6:1)*(habitat==='both'&&this.air>.5?1.5:1)*this.haste
    let speed=0,heading=this.yaw
    // Whoever attacked last is watched for another moment.
    if(this.focus){this.lookOut=.9;this.lastSeen=[...this.focus]}
    else if((this.lookOut-=dt)<=0)this.lastSeen=undefined
    const eyes=busy?this.lastSeen??target?.center:undefined
    if(eyes){
      const [yaw,far]=this.toward(eyes)
      if(far>.6)heading=yaw
      // Out of sight it may turn at once: it comes out of the shadow behind its target.
      if(this.veil>.9)this.yaw=heading
    }
    // Kyogre keeps gliding; a walker stops to act.
    if(!changing&&!this.hold&&!this.jump&&(!busy||gliding)){
      if(this.pose&&!busy){heading=this.pose.yaw;this.goal=undefined;this.way=[]}
      else if(this.wait>0&&!gliding)this.wait-=dt
      else{
        if(!this.goal)this.pickGoal(neighbors)
        if(this.goal){
          const dx=this.goal.x-x,dz=this.goal.z-z
          const last=this.way.length<2,step=this.way[0]
          if(!gliding&&step?.leap){
            // Face the ledge, make sure that nobody stands there, and jump.
            heading=atan2(dx,dz)
            if(abs(turnTo(this.yaw,heading,9)-this.yaw)<.15&&this.pace<.3&&!this.jump&&hypot(...this.lunge)<.05){
              if(neighbors.some(c=>c!==this&&hypot(c.position[0]-step.x,c.position[2]-step.z)<c.radius+this.radius)){this.goal=undefined;this.way=[];this.wait=.8}
              else this.leap(step)
            }
          }else if(hypot(dx,dz)<(gliding?.5+this.radius*.5:last?.25:.4)){
            this.way.shift();this.goal=gliding?undefined:this.way[0]
            if(!this.goal)this.wait=.6+this.random()*2.4
          }else{
            if(!busy)heading=atan2(dx,dz)
            speed=cruise*(busy?.16:1)
          }
        }
      }
    }
    // A long way calls for a brisk pace.
    const far=!busy&&(this.way.length>2||!!this.goal&&hypot(this.goal.x-x,this.goal.z-z)>(gliding?8:5))
    this.haste=approach(this.haste,far?gliding?1.5:1.9:1.15,dt*1.4)
    const before=this.yaw,nimble=min(1.25,1/sqrt(sqrt(max(.2,this.size))))
    // A turn towards somebody starts and ends softly.
    this.swing=approach(this.swing,busy?1:0,dt*6)
    const turn=busy?.35+4.4*this.swing*min(1,.12+1.5*abs(turnTo(this.yaw,heading,9)-this.yaw)):gliding?1.25:2.2
    this.yaw=turnTo(this.yaw,this.jump?this.yaw:heading,dt*turn*nimble)
    let tilt=this.pose&&!busy?this.pose.tilt:0
    if(this.focus&&!this.serpent){const [,far]=this.toward(this.focus),max=this.centered?.6:.16;tilt=Math.max(-max,min(max,atan2(this.focus[1]-this.center[1],Math.max(1,far))))}
    // The coiled body never bows. The hand alone follows the target.
    if(this.handed){reachOut(this.palm,this.reaching,this.focus,time,dt);tilt=0}
    this.look=approach(this.look,tilt,dt*(this.pose&&!busy?1.6:3.6))
    // Slow down in a bend and turn on the spot for a sharp one, so feet do not slide sideways.
    const off=abs(turnTo(this.yaw,heading,9)-this.yaw)
    if(!gliding)speed*=off>.8?0:max(.12,1-off*1.15)
    else if(gliding&&off>.9)speed*=.35
    this.pace=approach(this.pace,speed/cruise,dt*5)
    const move=this.pace*cruise*dt,nx=x+sin(this.yaw)*move,nz=z+cos(this.yaw)*move
    const blocker=neighbors.find(c=>{
      if(c===this||abs(c.center[1]-this.center[1])>(c.height+this.height)*.5)return false
      const [px,,pz]=c.position,d=hypot(nx-px,nz-pz)
      return d<this.radius+c.radius+.5&&d<hypot(x-px,z-pz)
    })
    const inside=this.canStand(x,z),{jump}=this
    if(jump){
      this.bounce(dt)
    }else if(!inside){
      // A larger size setting can leave a pet too close to an edge. Step back to safe ground.
      const [sx,sz]=this.place.settle(x,z,(u,v)=>this.canStand(u,v)),d=hypot(sx-x,sz-z)||1,step=min(d,dt*3)
      this.position[0]+=(sx-x)/d*step;this.position[2]+=(sz-z)/d*step;this.goal=undefined;this.way=[]
    }else if(blocker){
      // Wait and turn until the way leads apart. Two flyers that meet must not hold each other in place.
      if(!this.goal||!this.leaves(this.goal,blocker)){this.goal=undefined;this.pickGoal(neighbors,blocker)}
      this.pace*=.5
    }else if(this.canStand(nx,nz)){this.position[0]=nx;this.position[2]=nz;this.stride+=move}
    else if(!gliding&&off<=.1&&this.goal&&this.straight(move)){/* At an edge a degree makes the difference: it takes the way that was found, not the one it faces. */}
    else if(!gliding&&off>.1){
      // Cutting the corner of a bend does not work here. Finish the turn first.
      this.pace*=.4
    }else{
      // Never walk over a ledge or into trees: choose another way.
      this.goal=undefined;this.way=[];this.pace*=.5
      if(gliding){const [hx,hz]=this.place.region.home;this.yaw=turnTo(this.yaw,atan2(hx-x,hz-z),dt*2.5)}
    }
    // The long glide follows a shallow dive, with a higher arc on turns.
    const sway=min(1.5,this.size),glide=habitat==='air'||habitat==='sky'?(sin(time*1.1)*.36+.31*abs(this.bank)-.61*Math.pow(max(0,sin(time*.77)),4))*sway
      :habitat==='sea'?sin(time*1.3)*.06*this.height-.16*this.height*Math.pow(max(0,sin(time*.31)),6):habitat==='hover'?sin(time*1.4)*.1:0
    // Trees and hills below change the height it needs at once; the body answers slowly.
    const rest=this.rest(),afloat=this.centered||this.air>0
    if(!this.jump)this.level=afloat?approach(this.level,rest,dt*(this.serpent?9:habitat==='both'?4.5:3)):rest
    if(!this.jump&&!this.hop)this.position[1]=approach(this.position[1],this.level+glide,dt*(habitat==='both'?this.air?6:9:this.centered?2.4:9))
    this.bank=approach(this.bank,gliding&&dt?max(-.6,min(.6,-(this.yaw-before)/dt*.45)):0,dt*3)

    const climbing=max(0,this.level-this.position[1]),taking=habitat==='both'&&this.aloft&&this.air<.98
    this.effort=approach(this.effort,taking||busy?1:min(1,max(0,.45+.6*sin(time*.42+this.radius*7)+climbing*.6+(this.pace<.2?.35:0))),dt*1.6)
    this.embody(dt,time,actor,gliding,eyes)
  }
  /** What the body shows of all that: strokes, blows and calls. */
  private embody(dt:number,time:number,actor:SocialActor,gliding:boolean,eyes?:Vec3){
    const {habitat}=this.stature
    if((actor.casts??0)!==this.casts){this.casts=actor.casts??0;this.kick=1}
    if(this.firing)this.kick=max(this.kick,.85)
    this.charge=approach(this.charge,actor.state==='charge'?1:0,dt*(actor.state==='charge'?4:7))
    // A launch and a hit are quick, but a body never changes its pose within one frame.
    this.kick=max(0,this.kick-dt*2.2)
    this.release=min(this.kick,this.release+dt*9)
    const calling=actor.state==='greet'
    this.roar=approach(this.roar,calling?1:0,dt*5)
    const pain=max(this.pressed?.55+.1*sin(time*23):0,!calling&&actor.state==='recover'&&actor.reaction>.35?(actor.reaction-.35)/.65:0)
    const hurt=this.hurt+=max(-dt*5,min(dt*9,pain-this.hurt))
    this.reel.step(dt)
    this.flash=max(0,(hurt-.72)/.28,1.15*this.reel.flash)
    const {handed}=this,recoil=(hurt*(handed?.1:.3)+(handed?0:this.release*.14))*this.size
    const lift=gliding?habitat==='sea'?0:sin(time*4.092-.6)*.105:abs(sin(this.stride*5.04/this.size))*.054*this.pace
    const [u,v,w]=this.lunge
    this.origin=[this.position[0]+u-sin(this.yaw)*recoil,this.position[1]+v+(lift+(handed?0:this.charge*(this.centered?.34:0)))*this.size,this.position[2]+w-cos(this.yaw)*recoil]
    this.rig.solve(this.origin,this.yaw,this.shown,this.centered,this.motion(time))
    if(this.serpent){
      let aim:Vec3|undefined
      if(eyes){
        const [a,b,c]=eyes,[u,v,w]=this.serpent.at(0),l=hypot(a-u,b-v,c-w)||1
        aim=[(a-u)/l,(b-v)/l,(c-w)/l]
      }
      this.serpent.step(dt,[this.position[0]+u,this.position[1]+v,this.position[2]+w],this.yaw,this.length*this.swell,this,aim,(px,pz)=>this.place.surface(px,pz),hypot(u,v,w)>.4)
    }
  }
}

/** Whether a move makes sense against this target: nothing on the ground against a flyer, and no charge on foot at somebody far above. */
const suits=(pet:Creature,name:string,foe:Creature)=>{
  const move=MOVES[name],[x,y,z]=foe.center,high=y-foe.height*.5-foe.place.surface(x,z)
  if(move.self)return true
  if(EARTHBOUND.has(name)&&high>1.6)return false
  return !move.touch||move.touch==='back'||pet.centered||pet.air>.5||high<3.5
}
type Entry=Species|Member
/** A transformation in progress. */
export type Morph={pet:Creature;change:Change;to:Slot;t:number;back:boolean;swapped:boolean;host?:Creature;grow:number;seed:number
  /** Where it began, and where the new body has room. */
  from:[number,number];spot:[number,number]}

/** The simulation behind Spark 3D. It draws nothing, so it also runs in tests. */
export class World {
  tower?:SealTower
  /** An Ancient that has woken below the map. */
  colossus?:import('./colossus').Colossus
  /** A rare sign in the sky. */
  sign?:import('./sign').Sign
  /** A disaster of a legend that changes the whole map for a while. */
  cataclysm?:import('./cataclysm').Cataclysm
  /** A ruin of a lost age that is here for a minute. */
  ruin?:import('./ruin').Ruin
  /** What an altar leaves behind when it has gone. */
  afterglow?:import('./afterglow').Afterglow
  readonly sealMarks=new Map<string,number>()
  sanctuary?:import('./mystery').Sanctuary
  readonly social:SocialWorld
  readonly effects:Effects
  readonly skies:Skies
  readonly vigil=new Vigil()
  readonly bell:Bell
  /** The light of the gods over the map and its altar. */
  readonly divine=new Divine()
  /** Where two legends have torn the land. */
  readonly rift:Rift
  readonly presence:Presence
  readonly auras:Auras
  readonly terastal:Terastal
  readonly overdrive=new Overdrive()
  readonly feasts:Feasts
  readonly scars:Scars
  readonly wilds:Wilds
  readonly seasons=new Seasons()
  readonly guides=new Guides()
  readonly wayside=new Wayside()
  readonly fauna:Fauna
  readonly haunts:Haunts
  /** What they feel for each other, and what comes of it. */
  readonly bonds:Bonds
  readonly company:Company
  /** What the viewer sees now. Not set while a film runs or one pet is watched. */
  frame?:Frame
  /** Set while the traveller looks around: what is in the picture, and how far away it is. */
  gaze?:{far(p:Vec3):number;sees(p:Vec3):boolean}
  /** The small person whom the viewer can be. */
  readonly mounted=new Mounted()
  readonly hero:Hero
  /** Whether the pets have the whole map to themselves, because the viewer walks among them or wants it so. */
  roaming=false
  /** Who still stands where the still camera had gathered them. */
  private crowd:string[]=[]
  private nextShift=0
  /** The moves in the air, by the number of their spell. */
  readonly shots=new Map<number,Shot>()
  /** Since when each pet takes aim. */
  private aims=new Map<string,number>()
  readonly creatures:Creature[]=[]
  readonly place:Place
  size=1
  time=0
  /** Runs on while time itself stands still, for the camera and whoever is not held. */
  clock=0
  /** Whether pets change form by themselves. */
  evolves=false
  /** Whether a form can be drawn yet. The page answers no while its model is loading. */
  ready:(form:Slot)=>boolean=()=>true
  morph?:Morph
  /** Whether pets settle things beam against beam. */
  duels=false
  clash?:Clash
  gathering?:Gathering
  private nextDuel=6
  private duelWish=0
  /** The called rivals are on their way to each other. */
  private summoned=false
  private lastDuel=''
  private away=new Map<string,Creature>()
  /** Pets that never go away, by their id in the pet picker: they do not travel home, nor merge into another one. */
  residents:ReadonlySet<string>=new Set()
  stays(id:string){return this.residents.has(catalogId(id))}
  private nextRite:number
  private lastRite=''
  /** Whether the next one should be a change of form. */
  private changing=true
  private wish?:{id?:string;until:number}
  private plans=new Map<string,number>()
  private lastMove=new Map<string,number>()
  readonly prayer=new Prayer()
  /** The circles above the altar. */
  readonly magic=new Magic()
  readonly relics:Relics
  private beat=0
  constructor(readonly random:()=>number=Math.random,readonly cosmic=false,party?:Entry[],gen=cosmic?4:3,size=1){
    this.size=size
    this.nextRite=7+random()*6
    this.place=placeOf(gen)
    this.social=new SocialWorld(random,260)
    this.social.solemn=true
    this.social.resolveMove=actor=>{
      const pet=this.find(actor.id)!,index=this.plan(pet),name=pet.species.moves[index],move=MOVES[name]
      this.plans.delete(pet.id);this.lastMove.set(pet.id,index)
      return {form:pet.species.name,index,name,kind:move.kind,support:!!move.self,self:!!move.self,recharge:false,strength:1,power:90,flight:move.ms,contact:!!move.touch}
    }
    this.effects=new Effects(this.place,random)
    this.skies=new Skies(random)
    this.bell=new Bell(random);this.rift=new Rift(random)
    this.presence=new Presence(random);this.auras=new Auras(random);this.terastal=new Terastal(random);this.feasts=new Feasts(random);this.place.eve=0
    this.scars=new Scars(random)
    this.wilds=new Wilds(random)
    this.fauna=new Fauna(random)
    this.relics=new Relics(relicsOf(this.place))
    this.haunts=new Haunts(this.place,random);this.bonds=new Bonds(random)
    this.company=new Company(random);this.hero=new Hero(this.place)
    const members=party??(cosmic?COSMIC:SPECIES),[hx,hz]=this.place.region.home
    const seen=new Map<string,number>()
    members.forEach((entry,i)=>{
      const s='forms' in entry?speciesOf(entry.forms[0]):entry
      const a=i/members.length*PI*2+.6,r=members.length>1?1.5+.55*statureOf(s.name).l*size:0
      const pet=this.enter(s,hx+cos(a)*r,hz+sin(a)*r)
      if('forms' in entry){
        pet.id=entry.id;pet.forms=entry.forms;pet.label=entry.name
        pet.copy=seen.get(s.name)??0;seen.set(s.name,pet.copy+1)
      }
      pet.yaw=atan2(hx-pet.position[0],hz-pet.position[2])+.5
      this.creatures.push(pet)
    })
    this.sync()
  }
  /** Bring a pet in at the closest free spot that suits it. */
  private enter(s:Species,x:number,z:number,skip?:Creature){
    const probe=new Creature(s,x,z,this.random,this.place,this.size)
    const free=(u:number,v:number,gap:number)=>probe.canStand(u,v)&&this.creatures.every(c=>c===skip||hypot(c.position[0]-u,c.position[2]-v)>(c.radius+probe.radius)*gap+.6)
    let [px,pz]=this.place.settle(x,z,(u,v)=>free(u,v,1))
    if(!probe.canStand(px,pz))[px,pz]=this.place.settle(x,z,(u,v)=>probe.canStand(u,v))
    return new Creature(s,px,pz,this.random,this.place,this.size)
  }

  /** The move a pet will use next. Its signature comes up most often, and no move twice in a row. */
  private plan(pet:Creature,foe?:Creature){
    let index=this.plans.get(pet.id)
    const {moves}=pet.species
    if(index===undefined||index>=moves.length){
      const last=this.lastMove.get(pet.id),all=moves.map((_,i)=>i),able=foe?all.filter(i=>suits(pet,moves[i],foe)):all
      const list=able.length?able:all,fresh=list.length>1?list.filter(i=>i!==last):list
      index=fresh.includes(0)&&this.random()<.4?0:fresh[floor(this.random()*fresh.length)]
      this.plans.set(pet.id,index)
    }
    return index
  }

  // ---- Aiming, and stepping aside ----
  /** Whoever charges a move picks somebody it can reach, looks at them, and only then lets go. */
  private takeAim(ms:number){
    const {social,aims}=this
    for(const [id,actor] of social.actors){
      const pet=this.find(id)
      if(!pet||social.suspended.has(id)||actor.state!=='charge'){aims.delete(id);continue}
      if(!aims.has(id)){
        // While the island celebrates, nobody starts a fight.
        const foe=this.vigil.celebrating?undefined:this.chooseFoe(pet,actor.target)
        if(!foe){this.giveUp(actor);continue}
        actor.target=foe.id;aims.set(id,social.clock);this.plans.delete(id);this.plan(pet,foe)
      }
      const foe=this.find(actor.target)
      if(!foe||foe.hold||foe.passage){aims.delete(id);this.giveUp(actor);continue}
      // It may have risen out of reach in the meantime. Then another move is called for.
      if(!suits(pet,pet.species.moves[this.plan(pet)],foe)){this.plans.delete(id);this.plan(pet,foe)}
      const own=MOVES[pet.species.moves[this.plan(pet)]].self
      if(own||pet.faces(foe.center))continue
      // A heavy body turns slowly. After a while less precision will do, but it never fires past its target.
      const aimed=social.clock-aims.get(id)!
      if(aimed>7000){aims.delete(id);this.giveUp(actor)}
      else if(aimed<3200||!pet.faces(foe.center,.26))actor.until=max(actor.until,social.clock+ms+90)
    }
  }
  private giveUp(actor:SocialActor){actor.state='roam';actor.target=undefined;actor.next=this.social.clock+900+this.random()*1800}
  /** On the way to where the viewer looks or points. It does not stop for a fight, and nobody starts one with it. */
  private bound(id:string){return !!this.find(id)?.rein||this.company.late(id)||this.haunts.called(id)}
  private chooseFoe(pet:Creature,first?:string){
    const taken=new Set([...this.shots.values()].flatMap(s=>[s.user,s.foe]))
    for(const [id,a] of this.social.actors)if(id!==pet.id&&a.state==='charge'){taken.add(id);if(a.target&&this.aims.has(id))taken.add(a.target)}
    let best:Creature|undefined,least=1/0
    for(const c of this.creatures){
      if(c===pet||this.bound(c.id)||c.hold||c.passage||c.veil>.02||taken.has(c.id)||this.social.suspended.has(c.id)||!this.sight(pet,c))continue
      const d=hypot(c.center[0]-pet.center[0],c.center[2]-pet.center[2]),turn=abs(turnTo(pet.yaw,atan2(c.center[0]-pet.center[0],c.center[2]-pet.center[2]),9)-pet.yaw)
      const cost=(c.id===first?0:.9)+turn*.35+max(0,d-22)*.12+(c.leaping?1:0)+this.random()*.6+this.bonds.reluctance(this,pet,c)
      if(d<27&&cost<least){least=cost;best=c}
    }
    // Friends spar only when nobody else is here.
    return best&&this.creatures.length>2&&this.bonds.friends(pet,best)?undefined:best
  }
  /** Whether no hill and no large building stands between two pets. */
  private sight(a:Creature,b:Creature){
    const [x,y,z]=a.muzzle,[u,v,w]=b.center,n=Math.ceil(hypot(u-x,w-z)/1.2),{place}=this,big=place.obstacles.filter(o=>!o.aloft&&o.r>1.3&&o.top>3)
    for(let i=1;i<n;i++){
      const t=i/n,px=x+(u-x)*t,py=y+(v-y)*t,pz=z+(w-z)*t
      if(place.surface(px,pz)>py-.1||big.some(o=>hypot(o.x-px,o.z-pz)<o.r&&place.height(o.x,o.z)+o.top>py))return false
    }
    return true
  }
  /** Follow every move in the air. When one starts it is decided whether its target gets out of the way. */
  private followShots(dt:number){
    const {social,shots}=this
    for(const s of shots.values())s.seen=false
    for(const spell of social.spells){
      let shot=shots.get(spell.id)
      if(!shot){
        const user=this.find(spell.owner),foe=this.find(spell.aim),name=moveOf(spell)
        if(!user||!foe||!name)continue
        shots.set(spell.id,shot={user:user.id,foe:foe.id,begin:BEAMS.has(name)?.16:MOVES[name].touch?.46:.42,seen:true})
        const way=UNFAILING.has(name)||this.random()>(foe.species.name==='Deoxys Speed'?.5:.24)?undefined:this.wayOut(user,foe)
        if(way){
          // From now on the move flies at the place, not at the pet. It hits what is behind it.
          shot.way=way;shot.ghost={center:foe.center,position:[...foe.position],radius:foe.radius,centered:foe.centered,air:foe.air}
          const at=this.beyond(user,shot.ghost,!!MOVES[name].touch);spell.aim=undefined
          Object.assign(spell.to,{x:at[0]*SIM_SCALE,y:at[2]*SIM_SCALE,z:at[1]*SIM_SCALE})
        }else if(!MOVES[name].self)this.bonds.shield(this,user,foe,spell.duration/1000)
      }
      shot.seen=true
      const left=spell.duration-spell.age,user=social.actors.get(shot.user),foe=social.actors.get(shot.foe)
      // Nobody walks away from a move of its own, not even when it is hit in the meantime.
      if(user){if(user.state!=='recover')user.state='recover';user.until=max(user.until,social.clock+left+60)}
      if(foe){foe.next=max(foe.next,social.clock+left+1100)}
    }
    for(const [id,s] of shots)if(!s.seen)shots.delete(id)
    for(const s of shots.values())if(s.way){
      const spell=social.spells.find(p=>shots.get(p.id)===s),pet=this.find(s.foe)
      if(spell&&pet&&!pet.hold&&spell.age/spell.duration>=s.begin)pet.sidestep(s.way,dt)
    }
  }
  /** Where a pet can step to so that a shot goes past it. Long serpents and giants stay and take it. */
  private wayOut(user:Creature,foe:Creature):[number,number,number]|undefined{
    const actor=this.social.actors.get(foe.id),far=foe.width*.5+foe.radius*.3+.75*scaleOf(user)+.5
    if(foe.serpent||far>5.2||foe.leaping||foe.dueling||actor?.state==='charge')return
    const [x,y,z]=foe.position,u=x-user.center[0],w=z-user.center[2],l=hypot(u,w)||1,first=this.random()<.5?1:-1
    for(const k of [first,-first]){
      const nx=-w/l*k,nz=u/l*k
      let free=true
      for(let d=.5;free&&d<far+.5;d+=.5){
        const s=min(d,far),px=x+nx*s,pz=z+nz*s
        free=foe.canStand(px,pz)&&(foe.centered||abs(this.place.surface(px,pz)-y)<.9)&&this.creatures.every(c=>c===foe||hypot(c.position[0]-px,c.position[2]-pz)>c.radius+foe.radius*.8)
      }
      if(free)return [nx*far,foe.centered&&foe.stature.habitat!=='sea'?far*.22:0,nz*far]
    }
  }
  /** What a shot hits when nobody is there any more: a tree, a slope, the water. */
  private beyond(user:Creature,ghost:Mark,strikes:boolean):Vec3{
    const {place}=this,[x,y,z]=ghost.center,[a,,c]=user.muzzle,l=hypot(x-a,z-c)||1,u=(x-a)/l,w=(z-c)/l
    if(strikes)return [x,max(place.surface(x,z)+.1,ghost.centered?y:0),z]
    const high=y-place.surface(x,z)>6
    let far=ghost.radius+2.4+this.random()*2
    if(high)return [x+u*(far+5),y,z+w*(far+5)]
    for(const o of place.obstacles){
      const along=(o.x-x)*u+(o.z-z)*w,side=abs((o.x-x)*w-(o.z-z)*u)
      if(!o.aloft&&side<o.r&&along>ghost.radius+.4&&along<ghost.radius+8)far=min(far+9,max(.6,along-o.r*.7))
    }
    while(far>.6&&hypot(x+u*far,z+w*far)>place.radius*.95)far-=.5
    const px=x+u*far,pz=z+w*far
    return [px,place.surface(px,pz)+.12,pz]
  }

  // ---- Transformations ----
  /** What this pet can do now: another form, the way back, or an awakening. */
  private options(pet:Creature):(()=>void)[]{
    const form=pet.species.name as Slot,base=pet.forms[0],list:(()=>void)[]=[]
    for(const change of CHANGES){
      if(change.from!==form||!pet.forms.includes(change.to)||!this.ready(change.to))continue
      const host=change.with?this.find(change.with):undefined
      if(change.with&&(!host||!this.idle(host)||this.stays(host.id)))continue
      if(this.fits(pet,change.to))list.push(()=>this.begin(pet,change,change.to,false,host))
    }
    // Deoxys moves freely between its forms; everyone else returns after a while.
    if(form!==base&&!form.startsWith('Deoxys')&&this.ready(base)&&this.fits(pet,base)&&(this.time-pet.since>34||this.wish)){
      const change=CHANGES.find(c=>c.to===form&&(c.from===base||this.away.has(c.with??'')||form==='Ultra Necrozma'))
      if(change)list.push(()=>this.begin(pet,change,base,true))
    }
    const of=AWAKENINGS[form]
    if(of&&!pet.aura)list.push(()=>{pet.aura={of,t:0};this.greet(pet.id)})
    return list
  }
  idle(pet:Creature){
    const actor=this.social.actors.get(pet.id)
    return actor?.state==='roam'&&!pet.rein&&!pet.hold&&!pet.leaping&&hypot(...pet.lunge)<.05&&!pet.veil&&![...this.shots.values()].some(s=>s.user===pet.id||s.foe===pet.id)&&!this.social.spells.some(s=>s.owner===pet.id||s.aim===pet.id)&&![...this.social.actors.values()].some(a=>a.state==='charge'&&a.target===pet.id)
  }
  /** Where the new body has room: here, or a short way off. */
  private fits(pet:Creature,form:Slot):[number,number]|undefined{
    const [x,,z]=pet.position,probe=new Creature(speciesOf(form),x,z,this.random,this.place,this.size)
    if(probe.canStand(x,z))return [x,z]
    const spot=this.place.settle(x,z,(u,v)=>probe.canStand(u,v))
    return probe.canStand(...spot)&&hypot(spot[0]-x,spot[1]-z)<(pet.centered?7:2.5)?[...spot]:undefined
  }
  private begin(pet:Creature,change:Change,to:Slot,back:boolean,host?:Creature){
    const next=statureOf(to),now=pet.stature,[x,,z]=pet.position
    this.morph={pet,from:[x,z],spot:this.fits(pet,to)??[x,z],change,to,back,host,t:0,swapped:false,grow:max(next.h,next.l*.6)/max(now.h,now.l*.6),seed:this.random()*50}
    for(const c of [pet,host])if(c){c.hold=true;c.aura=undefined;c.glowColor=change.color;this.social.suspended.add(c.id)}
  }
  /** Ask for a transformation now, of one pet or of anyone. */
  /** What the viewer has asked for and still waits for. */
  get asked(){return {evolve:!!this.wish,duel:!this.clash&&this.duelWish>this.time}}
  evolve(id?:string){if(!this.morph)this.wish={id,until:this.time+9}}
  private rites(dt:number){
    if(this.morph)return this.advanceMorph(this.morph,dt)
    if(this.clash)return
    if(!this.wish&&(!this.evolves||this.time<this.nextRite))return
    const {wish}=this,ready=this.creatures.filter(c=>!c.hold&&(!wish?.id||c.id===wish.id)&&this.idle(c))
    const fresh=ready.filter(c=>c.id!==this.lastRite),pool=fresh.length&&!wish?.id?fresh:ready
    // Real changes of form are the show, so wait a little until such a pet is free. Awakenings fill the gaps.
    const picks=pool.map(c=>({c,list:this.options(c)})).filter(p=>p.list.length),bodies=picks.filter(p=>p.c.forms.length>1)
    if(!wish&&!bodies.length&&this.changing&&this.time<this.nextRite+12&&this.creatures.some(c=>c.forms.length>1))return
    const from=bodies.length&&(wish||this.changing)?bodies:picks,pick=from[floor(this.random()*from.length)]
    if(pick){
      pick.list[floor(this.random()*pick.list.length)]()
      this.lastRite=pick.c.id;this.wish=undefined;this.changing=this.random()<.75;this.nextRite=this.time+15+this.random()*15
    }
    else if(wish&&this.time>wish.until)this.wish=undefined
    else if(!wish)this.nextRite=this.time+1.2
  }
  private advanceMorph(m:Morph,dt:number){
    const total=(m.back?2600:m.change.ms)/1000,p=min(1,(m.t+=dt)/total),{change}=m
    if(!m.swapped){
      const t=ramp(p,.12,.5)
      m.pet.position[0]=m.from[0]+(m.spot[0]-m.from[0])*t;m.pet.position[2]=m.from[1]+(m.spot[1]-m.from[1])*t
    }
    if(!m.swapped&&p>=SWAP){
      m.swapped=true
      const old=m.pet,next=new Creature(speciesOf(m.to),old.position[0],old.position[2],this.random,this.place,this.size)
      Object.assign(next,{id:old.id,forms:old.forms,label:old.label,yaw:old.yaw,since:this.time,hold:true,glowColor:change.color})
      next.copy=m.to===old.forms[0]?this.twin(old):0
      // Whoever changes in the air stays there.
      if(next.stature.habitat==='both'&&old.air>.5)next.wing(14+this.random()*14)
      // Start where the old body was and settle from there.
      next.position[1]=next.centered?old.center[1]:old.centered||old.air?old.center[1]-next.height*.5:next.position[1]
      if(!next.centered)next.position[1]=max(next.position[1],this.place.surface(next.position[0],next.position[2]))
      this.creatures[this.creatures.indexOf(old)]=next
      if(m.host){this.creatures.splice(this.creatures.indexOf(m.host),1);this.away.set(m.host.id,m.host);this.social.suspended.delete(m.host.id)}
      if(m.back)for(const [id,gone] of this.away){
        // The partner steps out of the light next to it.
        const freed=this.enter(gone.species,next.position[0]+3,next.position[2]+2,next)
        Object.assign(freed,{id,forms:gone.forms,label:gone.label,yaw:next.yaw,hold:true,glowColor:change.color,swell:.05})
        this.creatures.push(freed);this.away.delete(id);m.host=freed
      }
      m.pet=next;m.grow=1/m.grow
    }
    const glow=glowAt(p),k=m.grow**(m.swapped?.5*(1-ramp(p,SWAP,.7)):.5*ramp(p,.3,SWAP))
    m.pet.glow=glow;m.pet.swell=k
    if(m.host){
      if(m.back){m.host.glow=1-ramp(p,.7,.95);m.host.swell=ramp(p,SWAP,.8)*.95+.05}
      else if(!m.swapped){
        // Drawn into the other body as light.
        const pull=ramp(p,.24,.5),to=m.pet.center,from=m.host.position
        m.host.glow=ramp(p,.06,.2);m.host.swell=1-.94*pull
        m.host.lunge=[(to[0]-from[0])*pull,(to[1]-from[1])*pull,(to[2]-from[2])*pull]
      }
    }
    if(p<1)return
    for(const c of [m.pet,m.host])if(c&&this.creatures.includes(c)){c.hold=false;c.glow=0;c.swell=1}
    this.social.suspended.delete(m.pet.id);if(m.host)this.social.suspended.delete(m.host.id)
    this.morph=undefined;this.nextRite=max(this.nextRite,this.time+9)
    this.sync();this.greet(m.pet.id)
  }
  private twin(pet:Creature){
    // The same model as before, or the first one no other pet is using.
    const taken=this.creatures.filter(c=>c!==pet&&c.species.name===pet.forms[0]).map(c=>c.copy)
    let copy=0;while(taken.includes(copy))copy++
    return copy
  }
  // ---- The arena: arrivals, farewells and duels ----
  /** Fill the arena with a changing crowd. */
  open(cast:Member[]){
    this.duels=true;this.gathering=new Gathering(this,cast,this.random)
    // They start all over the map.
    for(const pet of this.creatures)pet.put(...this.somewhere(pet))
    this.sync()
  }
  /** Any place that suits this pet and is not taken. */
  private somewhere(pet:Creature):[number,number]{
    const walks=!pet.centered&&!pet.air,taken=(x:number,z:number)=>this.creatures.some(c=>c!==pet&&hypot(c.position[0]-x,c.position[2]-z)<c.radius+pet.radius+1.5)
    if(this.roaming){const at=this.lonely(pet);if(at)return at}
    const seen=this.frame&&this.company.clearing(this,pet)
    if(seen)return seen
    for(let i=0;i<60;i++){
      const a=this.random()*PI*2,r=sqrt(this.random())*this.place.radius,x=cos(a)*r,z=sin(a)*r
      if(pet.canStand(x,z)&&!taken(x,z)&&(!walks||pet.trails.roomy(x,z)))return [x,z]
    }
    return [pet.position[0],pet.position[2]]
  }
  /** Of many places all over the map, the one farthest from everybody else. */
  private lonely(pet:Creature):[number,number]|undefined{
    // Two of them should always be near enough to be met on a short walk.
    const {hero}=this,near=(x:number,z:number)=>hypot(x-hero.x,z-hero.z),meet=!!this.gaze&&this.creatures.filter(c=>c!==pet&&c.passage?.to?near(...c.passage.to)<24:c!==pet&&!c.passage&&near(c.position[0],c.position[2])<24).length<2
    const walks=!pet.centered&&!pet.air;let best:[number,number]|undefined,most=0
    for(let i=0,n=0;i<240&&n<14;i++){
      const a=this.random()*PI*2,r=meet?pet.radius+6+12*this.random():sqrt(this.random())*this.place.radius*.94,x=cos(a)*r+(meet?hero.x:0),z=sin(a)*r+(meet?hero.z:0)
      if(!pet.canStand(x,z)||walks&&!pet.trails.roomy(x,z))continue
      n++
      // Not on top of the traveller either.
      const alone=min(...this.creatures.map(c=>c===pet?99:hypot(c.position[0]-x,c.position[2]-z)-c.radius-pet.radius),hypot(this.hero.x-x,this.hero.z-z)-pet.radius-2)*(.7+.6*this.random())
      if(alone>most){most=alone;best=[x,z]}
    }
    return best
  }
  /** The pets leave the picture of the still camera and spread over the whole map, one after the other. Without it they come back to the picture. */
  roam(on:boolean){
    if(on===this.roaming)return
    this.roaming=on;this.crowd=on?this.creatures.map(c=>c.id):[];this.nextShift=this.time+.8
  }
  private scatter(){
    if(!this.roaming||!this.crowd.length||this.time<this.nextShift)return
    const pet=this.crowd.map(id=>this.find(id)).find(c=>c&&!c.passage&&this.idle(c))
    this.crowd=this.crowd.filter(id=>this.knows(id))
    if(!pet)return
    this.crowd=this.crowd.filter(id=>id!==pet.id);this.nextShift=this.time+.5+this.random()*.9
    const at=this.lonely(pet)
    if(at)this.shift(pet,...at)
  }
  /** Whether a pet is here, also when it is part of another one's body. */
  knows(id:string){return !!this.find(id)||this.away.has(id)}
  get busy(){return this.creatures.some(c=>c.passage)}
  /** Every form that has to stay loaded. */
  get needed(){return new Set<Slot>([...this.creatures,...this.away.values()].flatMap(c=>c.forms).concat(this.gathering?.wanted?.forms??[]))}
  /** Let a pet that is out of sight step out of light, or come down, at another place. */
  appear(pet:Creature,x:number,z:number,advent=false){
    pet.put(x,z);pet.hold=true;if(advent){this.regard(pet);this.terastal.welcome(pet.id)}pet.passage={t:0,out:false,advent};this.travel(pet,0)
    pet.serpent?.lay([0,1,2].map(i=>pet.position[i]+pet.lunge[i]) as Vec3,pet.yaw)
    this.sync();this.social.suspended.add(pet.id)
  }
  /** Step into light here, and out of it at a place where no way leads. */
  shift(pet:Creature,x:number,z:number,advent=false){pet.visit();pet.hold=true;pet.aura=undefined;pet.passage={t:0,out:true,to:[x,z],advent};this.social.suspended.add(pet.id)}
  /** Let a pet that is here come in again, in the way that its story tells. */
  enterGrand(pet:Creature){pet.hold=true;pet.aura=undefined;pet.glow=0;pet.passage={t:0,out:false,grand:true};this.travel(pet,0);this.social.suspended.add(pet.id)}
  /** A pet that was called looks the way it comes: out of the circles, over the land. */
  private regard(pet:Creature){const at=this.place.temple;if(at)pet.yaw=atan2(pet.position[0]-at.x,pet.position[2]-at.z)}
  summon(member:Member,advent=false){
    if(this.knows(member.id))return
    const s=speciesOf(member.forms[0]),[hx,hz]=this.place.region.home,pet=this.enter(s,hx,hz)
    pet.put(...advent&&this.prayer.spot(this,pet)||this.somewhere(pet))
    Object.assign(pet,{id:member.id,forms:member.forms,label:member.name,since:this.time,hold:true,passage:{t:0,out:false,advent}})
    pet.copy=this.twin(pet);pet.yaw=atan2(hx-pet.position[0],hz-pet.position[2])+(this.random()-.5)*.7
    if(advent){this.regard(pet);this.prayer.answer(this,pet)}
    this.creatures.push(pet)
    this.travel(pet,0)
    pet.serpent?.lay([0,1,2].map(i=>pet.position[i]+pet.lunge[i]) as Vec3,pet.yaw)
    this.sync();this.social.suspended.add(pet.id)
    return pet
  }
  /** Sends a pet home. It answers no when that would tear something apart. */
  dismiss(id:string){
    const pet=this.find(id)
    if(!pet||!this.idle(pet)||this.creatures.length<3||carries(id,this.away)||this.stays(id)&&this.gathering?.invited(id))return false
    pet.passage={t:0,out:true};pet.hold=true;pet.aura=undefined;this.social.suspended.add(id)
    return true
  }
  /** Flyers come down from the sky, swimmers rise from the deep, and walkers step out of light. */
  private travel(pet:Creature,dt:number){
    const m=pet.passage!,p=min(1,(m.t+=dt)/(m.out?LEAVE:ENTER)),{habitat}=pet.stature,q=m.out?ramp(p,0,1):1-ramp(p,0,1),lead=m.out?1:-1
    if(m.grand){
      // It is inside the crystal, and there when that breaks.
      const born=ramp(m.t,BREAK-1.5,BREAK);pet.lunge=[0,0,0];pet.swell=max(.03,born);pet.glow=1-ramp(m.t,BREAK,BREAK+.7);pet.glowColor=[.86,.97,1]
      if(m.t<ENTRANCE)return
      pet.passage=undefined;pet.hold=false;pet.glow=0;pet.swell=1;this.social.suspended.delete(pet.id);this.greet(pet.id)
      return
    }
    if(m.advent&&!m.out){
      const {from,color}=adventOf(pet.species.name),[x,y,z]=pet.position,up=ramp(m.t,BORN-.25,BORN+.2),cradle=this.magic.cradle(this,pet);pet.glowColor=color
      if(cradle){
        // It is born in the middle of the circles, hangs there for a moment, and comes down in one long arc.
        const go=ramp(m.t,BORN+.9,ADVENT-.05),far=hypot(cradle[0]-x,cradle[2]-z),mid=y+(pet.centered?0:pet.height*.5);pet.swell=max(.03,up);pet.glow=1-ramp(m.t,BORN+.05,BORN+.9)
        pet.lunge=[(cradle[0]-x)*(1-go),(cradle[1]-mid)*(1-go*go)+sin(go*PI)*min(1.6,.1*far),(cradle[2]-z)*(1-go)]
      }else if(from<0){
        // Out of the ground or the sea, so the body is whole before anybody can see it.
        const rise=ramp(m.t,BORN-1,BORN+.5);pet.swell=m.t>BORN-1.1?1:.03;pet.lunge=[0,-(y-this.place.surface(x,z)+pet.height*(pet.centered?.6:1.05)+.4)*(1-rise),0];pet.glow=1-ramp(m.t,BORN-.1,BORN+.9)
      }else{pet.swell=max(.03,up);pet.lunge=[0,from*pet.height*(1-ramp(m.t,BORN-.2,BORN+1.5)),0];pet.glow=1-ramp(m.t,BORN+.05,BORN+.9)}
      if(m.t<ADVENT)return
      pet.passage=undefined;pet.hold=false;pet.glow=0;pet.swell=1;pet.lunge=[0,0,0];this.social.suspended.delete(pet.id);this.greet(pet.id)
      return
    }
    pet.glowColor=[.75,.88,1]
    if(habitat==='sea')pet.lunge=[0,-(pet.height+1.6)*q,0]
    else if(pet.centered){
      const far=11+pet.length*.35
      pet.lunge=[sin(pet.yaw)*far*q*lead,(8+pet.height*.4)*q,cos(pet.yaw)*far*q*lead]
      pet.swell=max(.03,1-ramp(q,.72,1));pet.glow=ramp(q,.35,.8)
    }else{pet.swell=max(.03,1-ramp(q,.3,1));pet.glow=ramp(q,.05,.4)}
    if(p<1)return
    if(m.to){pet.lunge=[0,0,0];this.appear(pet,...m.to,m.advent);return}
    pet.passage=undefined;pet.hold=false;pet.lunge=[0,0,0];pet.glow=0;pet.swell=1
    this.social.suspended.delete(pet.id)
    if(m.out){this.creatures.splice(this.creatures.indexOf(pet),1);this.sync()}
    else this.greet(pet.id)
  }
  /** Ask for a duel now. */
  duel(){
    if(this.clash)return false
    this.duelWish=this.time+12;this.summoned=false
    return true
  }
  private fights(dt:number){
    const {clash}=this
    if(!this.duels&&!clash)return
    if(clash)return this.struggle(clash,dt)
    const wish=this.duelWish>this.time
    if(this.morph||this.busy||!wish&&this.time<this.nextDuel)return
    const free=this.creatures.filter(c=>this.idle(c)&&!c.aura&&!this.bound(c.id)),pairs:[Creature,Creature,number][]=[]
    free.forEach((a,i)=>free.slice(i+1).forEach(b=>{
      const d=hypot(a.center[0]-b.center[0],a.center[2]-b.center[2]),need=(a.radius+b.radius)*.9+3.5
      if(d<need||d>30||this.creatures.length>2&&!wish&&this.bonds.friends(a,b))return
      pairs.push([a,b,(RIVALS.some(r=>r.includes(a.id)&&r.includes(b.id))?6:[a.id,b.id].sort().join()===this.lastDuel?.2:1)*this.bonds.eager(this,a,b)])
    }))
    let roll=this.random()*pairs.reduce((n,p)=>n+p[2],0)
    const pair=pairs.find(p=>(roll-=p[2])<=0)
    if(!pair){
      if(!wish)this.nextDuel=this.time+1
      else if(!this.summoned){
        // Everybody is too far apart: the two closest walk up to each other.
        const apart=free.flatMap((a,i)=>free.slice(i+1).map(b=>({a,b,d:hypot(a.center[0]-b.center[0],a.center[2]-b.center[2])}))).filter(p=>p.d>30).sort((p,q)=>p.d-q.d)
        if(apart.some(p=>this.haunts.bring(this,p.a,p.b))){this.summoned=true;this.duelWish=this.time+40}
      }
      return
    }
    if(!this.meet(pair[0],pair[1]))this.nextDuel=this.time+1
  }
  /** These two begin a clash now, if both have a power for it and stand well for it. */
  meet(a:Creature,b:Creature){
    const d=hypot(a.center[0]-b.center[0],a.center[2]-b.center[2])
    if(!this.duels||this.clash||this.morph||d<(a.radius+b.radius)*.9+3.5||d>30)return false
    const moves=[a,b].map(c=>duelMove(c.species.moves,this.random))
    if(!moves[0]||!moves[1])return false
    this.clash=new Clash(a,b,moves as [string,string],this.random);this.duelWish=0;this.lastDuel=[a.id,b.id].sort().join()
    this.stand(a,moves[0],b.id);this.stand(b,moves[1],a.id)
    return true
  }
  /** Take a place in the duel: face the foe and gather power. */
  private stand(pet:Creature,move:string,foe:string){
    const actor=this.social.actors.get(pet.id)!
    pet.dueling=true;this.social.suspended.add(pet.id);this.plans.set(pet.id,pet.species.moves.indexOf(move))
    Object.assign(actor,{state:'charge',target:foe,reaction:0,dueling:false})
  }
  private struggle(clash:Clash,dt:number){
    // Nobody fires before both sides look at each other.
    const ready=clash.members.every(f=>{const pet=this.find(f.id),foe=this.find(this.social.actors.get(f.id)?.target);// Whoever swims or flies keeps gliding while it aims, so it is never quite still.
      return !pet||!foe||pet.faces(foe.center,pet.centered?.24:.16)})
    const {social}=this,landed=clash.step(ready?dt:clash.waits(dt))
    // Everybody else watches.
    for(const a of social.actors.values())if(!social.suspended.has(a.id))a.next=max(a.next,social.clock+900)
    if(clash.wantsHelp()){
      const able=this.creatures.filter(c=>this.idle(c)&&!c.aura&&duelMove(c.species.moves,()=>0)),friend=this.bonds.helper(this,clash.sides,able)
      const helper=friend?.[0]??able.filter(c=>!clash.members.some(f=>this.bonds.friends(c,this.find(f.id)??c)&&f.id!==c.id)).find(()=>this.random()<.2)
      if(helper){
        const [a,b]=clash.sides,side:0|1=friend?friend[1]:a.length===b.length?this.random()<.5?0:1:a.length<b.length?0:1
        if(clash.sides[side].length<3){
          const move=duelMove(helper.species.moves,this.random)!
          clash.join(side,helper,move);this.stand(helper,move,clash.sides[1-side][0].id)
        }
      }else clash.skipHelp()
    }
    clash.sides.forEach((side,i)=>side.forEach(f=>{
      const pet=this.find(f.id)
      if(pet)pet.firing=clash.firing&&(f.since?clash.t>f.since+.6:true)&&!(clash.end&&clash.end.winner!==i)
    }))
    if(!landed)return
    const {winner}=clash.end!
    this.rift.land(this,clash)
    // The ground below the loser, or between the two, keeps the marks of both.
    for(const [i,s] of clash.sides.entries())if(winner===undefined||winner===i){
      const user=this.find(s[0].id),foe=winner===undefined?undefined:this.find(clash.sides[1-i][0].id)
      if(user)this.scars.land(this,{name:s[0].move,kind:MOVES[s[0].move].kind,at:foe?.center??clash.at,user:scaleOf(user),foe:foe?scaleOf(foe):1.4,self:false})
    }
    // Below the place where the beams met, both powers have worked on the land all the time.
    const [mx,my,mz]=clash.at,low=this.place.surface(mx,mz)
    if(winner!==undefined&&my-low<9)for(const s of clash.sides)this.scars.land(this,{name:s[0].move,kind:MOVES[s[0].move].kind,at:[mx,low,mz],user:1,foe:1.5,self:true})
    clash.sides.forEach((side,i)=>side.forEach(f=>{
      const pet=this.find(f.id),actor=social.actors.get(f.id)
      if(!pet||!actor)return
      pet.firing=pet.dueling=false;social.suspended.delete(f.id);this.plans.delete(f.id);actor.target=undefined
      const lost=winner!==i
      Object.assign(actor,{state:lost?'recover':'greet',reaction:1,until:social.clock+(lost?1300:1500),next:social.clock+3200+this.random()*3000})
      if(lost){const [x,,z]=pet.center,[u,,v]=(winner===undefined?clash.at:this.find(clash.sides[winner][0].id)?.center)??clash.at,win=clash.sides[winner===undefined?1-i:winner][0];pet.struck([u,pet.center[1],v],1.4,TINT[MOVES[win.move].kind]);pet.shove(x-u,z-v,11+6*this.random())}
    }))
    this.nextDuel=this.time+(this.sign?.wrath?3+this.random()*3:9+this.random()*10)
    this.bonds.settled(this,clash.sides,winner)
  }
  /** Rings that spread on the water, left behind by feet, landings and fins. */
  private readonly rings:{at:Vec3;r:number;grow:number;t:number;life:number;light:number}[]=[]
  private scout=0
  /** A ring on the water, for whatever touches it. */
  ripple(at:Vec3,r:number,grow:number,light:number,life=1.5){if(!this.seasons.iced(at[0],at[2]))this.rings.push({at,r,grow,t:0,life,light})}
  private readonly fought=new Set<string>()
  private lastRing=new Map<string,number>()
  private wade(dt:number){
    const {spark,random}=this.effects.stage,{rings,place,lastRing}=this
    for(const g of rings)g.t+=dt
    while(rings.length&&(rings[0].t>=rings[0].life||rings.length>44))rings.shift()
    const ring=(x:number,z:number,r:number,grow:number,light:number,life=1.5)=>rings.push({at:[x,place.surface(x,z)+.06,z],r,grow,t:0,life,light})
    const drops=(x:number,z:number,r:number,n:number,up:number,color:Vec3=[.8,.96,1])=>{
      const y=place.surface(x,z)+.08
      for(let i=0;i<n;i++){const a=random()*PI*2,d=r*(.6+.5*random());spark([x+cos(a)*d,y,z+sin(a)*d],[cos(a)*up*.45,up*(.5+.6*random()),sin(a)*up*.45],color,.09+.05*r*random(),.55+.25*random(),-9)}
    }
    for(const id of lastRing.keys())if(!this.find(id))lastRing.delete(id)
    for(const c of this.creatures){
      if(c.veil>.5||c.passage)continue
      const [x,,z]=c.center,wet=place.wet(x,z),r=max(.35,c.radius*.75),{habitat}=c.stature,low=!c.centered&&c.air<.1
      if(c.hop){
        // Water splashes where it takes off and lands; on land a little dust rises.
        if(wet){for(let i=0;i<3;i++)ring(x,z,r*(.4+.35*i),r*(1.6+.5*i)+.8,.75-.15*i,1.2+.3*i);drops(x,z,r,c.hop==='down'?16:7,2.6+r)}
        else drops(x,z,r,c.hop==='down'?9:4,1.1,[.62,.58,.46])
        lastRing.set(c.id,this.time);continue
      }
      if(!wet||c.leaping)continue
      const above=c.center[1]-c.height*.5-place.surface(x,z)
      if(!low&&habitat!=='sea'&&above>1.6)continue
      const moving=c.pace>.25,wait=low?moving?.32:1.5:habitat==='sea'?moving?.42:1.6:.8
      if(this.time-(lastRing.get(c.id)??-9)<wait)continue
      lastRing.set(c.id,this.time)
      if(low){
        // Left and right feet touch the water in turn.
        const side=(floor(this.time/.32)&1?1:-1)*c.width*.18*(moving?1:0)
        ring(x+cos(c.yaw)*side,z-sin(c.yaw)*side,r*.45,r*1.5+.5,moving?.7:.4)
        if(moving)drops(x+cos(c.yaw)*side,z-sin(c.yaw)*side,r*.5,3,1.3+.4*r)
      }else if(habitat==='sea'){
        ring(x-sin(c.yaw)*c.length*.3,z-cos(c.yaw)*c.length*.3,r*.6,r*1.5+.8,moving?.5:.3,2)
        if(moving)drops(x+sin(c.yaw)*c.length*.35,z+cos(c.yaw)*c.length*.35,r*.6,2,1.6)
      }else ring(x,z,r*.5,r*1.3+.6,.28)
    }
  }
  private passages(){
    for(const g of this.rings){const s=g.t/g.life;if(s<1)this.effects.stage.vfx.card(g.at,g.r+g.grow*(1-(1-s)**1.6),[.82,.97,1],(1-s)*g.light*min(1,g.t*8),CARD.ring,{flat:true})}

    const {vfx,ground,spark,random}=this.effects.stage
    for(const c of this.creatures)if(c.passage?.advent&&!c.passage.out){
      const {t}=c.passage,[x,y,z]=c.position,a=adventOf(c.species.name),k=max(.95,min(4.2,max(c.height,c.length*.55,c.width*.5)*.5)),cradle=this.magic.cradle(this,c),at:Vec3=cradle??[x,c.centered?y:y+c.height*.5,z]
      // The story of its arrival is told where it is born, on the great circle as if that were the ground.
      const foot:Vec3=cradle?[cradle[0],cradle[1]-c.height*.5-.3,cradle[2]]:[x,ground(x,z)+.05,z]
      herald({...this.effects.stage,at,foot,k,t,seed:c.id.length*3+c.id.charCodeAt(0),still:this.skies.still},a)
      if(cradle&&t>ADVENT-.35){const q=max(0,min(1,(t-ADVENT+.35)/.35));for(let i=0;i<2;i++)vfx.card([x,ground(x,z)+.06,z],max(.9,c.radius)*(.5+(1.5+i)*q),i?a.accent:a.color,1-q,CARD.ring,{flat:true})}
      const g=t<BORN?.25+.5*t/BORN:1.6*(1-min(1,(t-BORN)/2));this.effects.light={at,radius:5+4*k,color:a.color.map(v=>v*g) as Vec3}
    }
    for(const c of this.creatures)if(c.passage&&!c.passage.grand&&!(c.passage.advent&&!c.passage.out)){
      const {t,out}=c.passage,p=min(1,t/(out?LEAVE:ENTER)),show=sin(p*PI),r=max(.9,c.radius),[x,,z]=c.position,foot:Vec3=[x,ground(x,z)+.07,z],color:Vec3=[.7,.86,1]
      if(c.stature.habitat==='sea'){
        for(let i=0;i<3;i++){const s=(t*1.1+i/3)%1;vfx.card(foot,r*(.6+1.8*s),[.75,.95,1],(1-s)*show,CARD.ring,{flat:true})}
        for(let i=0;i<4;i++){const a=random()*PI*2;spark([x+cos(a)*r,foot[1],z+sin(a)*r],[cos(a)*1.4,3+random()*4*show,sin(a)*1.4],[.75,.95,1],.2,.8,-8)}
      }else if(c.centered){
        const far=11+c.length*.35,lead=out?1:-1,gate:Vec3=[x+sin(c.yaw)*far*lead,c.position[1]+8+c.height*.4,z+cos(c.yaw)*far*lead],q=out?ramp(p,.25,.7):1-ramp(p,.35,.8),size=max(1.5,min(5,c.height*.75+c.width*.2))*q
        vfx.card(gate,size,color,q,CARD.portal,{normal:[sin(c.yaw),.35,cos(c.yaw)],spin:t*2});vfx.card(gate,size*2,color,q*.5,CARD.glow)
        for(let i=0;i<2;i++)spark(c.center,[(random()-.5)*2,(random()-.5)*2,(random()-.5)*2],color,.18,.5)
      }else{
        const q=out?ramp(p,.1,.45)*(1-ramp(p,.85,1)):ramp(p,0,.15)*(1-ramp(p,.55,1))
        vfx.pipe(foot,add(foot,[0,1,0],c.height*2.2+3),r*.85,color,q*.85,PIPE.column);vfx.card(foot,r*1.7,color,q,CARD.seal,{flat:true,spin:t});vfx.ball(c.center,r*1.2,color,q*.4,BALL.dome)
        for(let i=0;i<2;i++){const a=random()*PI*2;spark([x+cos(a)*r,foot[1],z+sin(a)*r],[0,2.5+random()*2,0],color,.15,.8)}
      }
    }
  }
  private ceremony(){
    const {morph:m,effects}=this,sizeOf=(c:Creature)=>max(.55,min(5.5,.44*max(c.stature.h*this.size,.62*hypot(c.stature.w,c.stature.l)*this.size)))
    const {stage}=effects,at=(c:Creature)=>c.center,foot=(c:Creature):Vec3=>{const [x,,z]=c.center;return [x,stage.ground(x,z)+.05,z]}
    if(m){
      const total=(m.back?2600:m.change.ms)/1000,p=min(1,m.t/total),size=sizeOf(m.pet)*m.pet.swell
      const show=m.host&&(m.back||!m.swapped)?m.host:undefined
      perform({...stage,at:at(m.pet),foot:foot(m.pet),size,p,age:m.t,seed:m.seed,back:m.back,host:show&&at(show),hostSize:show&&sizeOf(show)},m.change)
      const g=glowAt(p)
      effects.light={at:at(m.pet),radius:4+size*3,color:m.change.color.map(v=>v*(.5+1.1*g)) as Vec3}
    }
    this.passages();this.prayer.update(this,this.beat)
    const {clash}=this
    if(clash){
      clash.draw(stage,id=>this.find(id))
      effects.light={at:clash.at,radius:5+1.6*clash.members.length,color:TINT[MOVES[clash.sides[clash.push>0?0:1][0].move].kind].map(v=>v*.9*clash.heat) as Vec3}
      if(clash.over)this.clash=undefined
    }
    for(const c of this.creatures)if(c.reel.blow&&!c.passage&&!c.veil)strike(stage.vfx,c.reel.blow,c.center,[max(c.width,c.length*.5)*.8,c.height],c.centered||c.air>.2?undefined:foot(c))
    for(const c of this.creatures)if(c.aura){
      const p=c.aura.t/AURA
      awaken({...stage,at:at(c),foot:foot(c),size:sizeOf(c),p,age:c.aura.t,seed:3,back:false},c.aura.of)
    }
  }
  private sync(){
    this.social.sync(this.creatures.map(c=>{
      const [x,y,z]=c.center
      return {id:c.id,name:c.species.id,x:x*SIM_SCALE,y:z*SIM_SCALE,z:y*SIM_SCALE,radius:9}
    }))
    for(const c of this.creatures)this.social.actors.get(c.id)!.radius=max(6,c.radius*8)
  }
  find(id:string|undefined){return this.creatures.find(c=>c.id===id)}
  get headline(){
    const {morph:m}=this
    if(m)return m.pet.name+' \u00b7 '+(m.back?'returns to '+(m.pet.label??m.pet.forms[0]):m.change.call)
    const {clash}=this
    if(clash){
      const team=clash.sides.map(s=>s.map(f=>this.find(f.id)?.name).filter(Boolean).join(' & ')),{end}=clash
      if(end?.landed)return end.winner===undefined?'Neither side gives way':team[end.winner]+(clash.sides[end.winner].length>1?' win':' wins')+' the clash'
      return team.join(' \u00d7 ')+' \u00b7 '+clash.sides.map(s=>s[0].move.replace(' (Anime)','')).join(' vs ')
    }
    const guest=this.creatures.find(c=>c.passage)
    if(guest?.passage!.advent&&!guest.passage!.out)return guest.name+' · '+adventOf(guest.species.name).says
    if(guest)return guest.name+(guest.passage!.to?' steps into the light':guest.passage!.out?' leaves':' arrives')
    if(this.terastal.news)return this.terastal.news.text
    const bond=this.bonds.line(this)
    if(bond)return bond
    const spell=this.social.spells[0],caster=this.find(spell?.owner),move=spell&&moveOf(spell)
    if(caster&&move)return caster.name+' \u00b7 '+move.replace(' (Anime)','')
    const awake=this.creatures.find(c=>c.aura&&c.aura.t<3.4)
    if(awake)return awake.name+' \u00b7 '+awake.aura!.of.call
    const news=this.haunts.news(this)
    if(news)return news
    if(this.gathering)return this.place.region.name+' \u00b7 '+this.creatures.length+' legends'
    return 'Spark 3D \u00b7 '+this.creatures.map(c=>c.name).join(' & ')
  }
  advance(ms:number){
    const elapsed=min(100,max(0,ms))
    this.clock+=elapsed/1000
    const {cataclysm}=this
    if(cataclysm){
      cataclysm.update(this,elapsed/1000)
      if(cataclysm.over)this.cataclysm=undefined
      if(cataclysm.frozen){this.suspend(cataclysm,elapsed/1000);return}
    }
    const step=(this.sanctuary&&!this.skies.still&&!this.gaze?this.sanctuary.step(elapsed,this.time):elapsed)*(this.cataclysm?.pace??1),dt=step/1000
    this.time+=dt;this.beat=dt
    this.sync()
    this.takeAim(step)
    // SocialWorld accepts at most 50 ms at a time.
    for(let left=step;left>0;left-=50){
      // Moves here are staged one by one, so nobody prepares a clash in mid-air.
      for(const a of this.social.actors.values()){
        a.dueling=false
        if(this.tower&&!this.tower.end||this.colossus?.active||this.cataclysm?.active||this.ruin?.active||this.sign?.active)a.next=max(a.next,this.social.clock+300)
      }
      this.social.advance(min(50,left))
    }
    this.followShots(dt)
    // After a fight there is time to travel before the next one.
    for(const a of this.social.actors.values()){
      // Nobody starts a move in the middle of a jump.
      if(this.find(a.id)?.leaping)a.next=max(a.next,this.social.clock+300)
      if(this.bound(a.id))a.next=max(a.next,this.social.clock+700)
      if(a.state!=='roam')this.fought.add(a.id)
      else if(this.fought.delete(a.id))a.next=max(a.next,this.social.clock+3000+this.random()*5500)
    }
    // Let current actions finish, without starting a new fight or rotating the roster.
    const gathering=!!this.tower&&!this.tower.end||!!this.colossus?.active||!!this.cataclysm?.active||!!this.ruin?.active||!!this.sign?.active
    const rest=gathering||!!this.afterglow?.quiet(this)
    if(!rest||this.morph)this.rites(dt)
    if(!rest||this.clash)this.fights(dt)
    this.tower?.update(this)
    this.colossus?.update(this,dt)
    if(this.colossus?.over)this.colossus=undefined
    if(this.sign){this.sign.update(this,dt);if(this.sign.over)this.sign=undefined}
    if(this.ruin){this.ruin.update(this,dt);if(this.ruin.over){this.ruin.finish(this);this.ruin=undefined}}
    if(!gathering)this.gathering?.update()
    for(const c of [...this.creatures])if(c.passage)this.travel(c,dt)
    for(const c of this.creatures){
      const actor=this.social.actors.get(c.id)
      if(!actor)continue
      if(c.aura&&(c.aura.t+=dt)>AURA)c.aura=undefined
      const spell=this.social.spells.find(s=>s.owner===c.id),shot=spell&&this.shots.get(spell.id)
      const foe:Mark|undefined=shot?.ghost??this.colossus?.foe(c.id)??this.find(spell?.aim??(actor.state==='charge'?actor.target:undefined))
      // Whoever is aimed at looks back at the one who aims.
      const hunter=[...this.shots.values()].find(s=>s.foe===c.id)?.user??[...this.aims.keys()].find(id=>this.social.actors.get(id)?.target===c.id)
      c.focus=c.hold?undefined:foe?.center??this.find(hunter)?.center
      c.pressed=this.effects.pressed.has(c.id)
      const move=MOVES[spell?moveOf(spell)??'':actor.state==='charge'?c.species.moves[this.plan(c)]:'']
      if(foe&&move&&!move.self&&!c.hold&&!c.handed&&(spell||!move.touch))c.lungeAt(move.touch??'back',spell?min(1,spell.age/spell.duration):0,foe,dt)
      c.update(dt,this.time+c.ahead,actor,this.find(actor.target),this.size,this.creatures)
      if(actor.state==='charge'&&move&&!c.firing){
        this.effects.gather(c.muzzle,TINT[move.kind],.8,scaleOf(c))
      }
    }
    // One pet at a time learns a little more of the ways across the map.
    const walkers=this.creatures.filter(c=>!floats(c.stature.habitat));this.scout=(this.scout+1)%max(1,walkers.length)
    walkers[this.scout]?.trails.warm(24)
    this.wade(dt)
    this.mounted.update(this,dt)
    const {spell:manual,burst:impact}=this.mounted
    this.effects.update(dt,this.time,manual?[...this.social.spells,manual]:this.social.spells,impact?[...this.social.bursts,impact]:this.social.bursts,id=>id?.startsWith('species:')?this.creatures.find(c=>c.species.name===id.slice(8)):this.find(id))
    this.ceremony()
    this.tower?.draw(this)
    this.colossus?.draw(this)
    this.cataclysm?.draw(this)
    this.ruin?.draw(this);this.sign?.draw(this);this.bonds.draw(this)
    this.afterglow?.update(this);this.afterglow?.draw(this)
    if(this.sealMarks.size&&this.auras.power)drawMarks(this)
    this.feasts.update(this,dt);this.skies.update(this,dt);this.cataclysm?.weather(this);this.vigil.update(this,dt);this.seasons.update(this,dt)
    this.magic.update(this,dt);this.bell.update(this,dt);this.divine.update(this,dt);this.relics.update(this,dt);this.rift.update(this,dt)
    this.effects.weathered=this.skies
    this.presence.update(this,dt);this.auras.update(this,dt);this.terastal.update(this,dt);this.overdrive.update(this,dt)
    for(const l of this.effects.landed)if(l.hit&&l.from)this.find(l.hit)?.struck(l.from,max(.8,min(1.35,(.6+.4*l.user/l.foe)))*this.bonds.softens(l.hit),TINT[l.kind])
    this.scars.update(this,dt,this.effects.landed,this.effects.streams)
    this.wilds.update(this,dt,this.effects.landed)
    if(!gathering){this.company.update(this,dt);this.scatter()}
    this.haunts.update(this,dt)
    this.bonds.update(this,dt,gathering)
    this.guides.update(this,dt)
    this.wayside.update(this,dt)
    this.fauna.update(this,dt,this.effects.landed)
    // Moves and rites have brighter lights, so they go first.
    this.effects.light??=this.presence.light
  }
  /** Time stands still. Nothing lives on but the one who holds it. */
  private suspend(c:NonNullable<World['cataclysm']>,dt:number){
    const pet=this.find(c.lord),actor=pet&&this.social.actors.get(pet.id)
    if(pet&&actor){pet.ahead+=dt-(this.time-c.before);pet.update(dt,this.time+pet.ahead,actor,undefined,this.size,this.creatures)}
    c.draw(this)
  }
  /** A roar from someone who has nothing else to do. */
  hail(id:string){const pet=this.find(id),free=!!pet&&this.idle(pet)&&!pet.passage;if(free)this.greet(id);return free||!pet}
  greet(id:string){this.social.touch(id)}
  /** It shows its power without a fight, as far as it has one of that kind. */
  exalt(pet:Creature){const of=AWAKENINGS[pet.species.name as Slot];if(of&&!pet.aura&&!pet.hold&&!pet.passage)pet.aura={of,t:0};this.greet(pet.id)}
}
