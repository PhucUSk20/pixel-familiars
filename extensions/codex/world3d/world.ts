import {Rig} from './rig'
import type {Vec3} from './gl'
import {SocialWorld,type SocialActor} from '../social-world'
import {COSMIC,SPECIES,speciesOf,type ActorSpecies as Species} from './creatures'
import {AWAKENINGS,CHANGES,SWAP,awaken,glowAt,perform,ramp,type Awakening,type Change,type Member} from './evolution'
import {MOVES,TINT,type Touch} from './moves'
import type {Slot} from '../spark-glb'
import {LEVEL,type Place} from './place'
import {placeOf} from './regions'
import {floats,serpentine,statureOf,type Stature} from './stature'
import {Serpent} from './serpent'
import {Effects,SIM_SCALE,moveOf,scaleOf} from './effects'
import {Skies,Vigil} from './skies'
import {Clash,RIVALS,duelMove} from './clash'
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
  /** Scale on top of `size` while it changes or is absorbed. */
  swell=1
  /** 0 visible, 1 gone into a portal. */
  veil=0
  /** 0..1, how much of the body is pure light, and its colour. */
  glow=0
  glowColor:Vec3=[1,1,1]
  /** On its way into the arena or out of it. */
  passage?:{t:number;out:boolean}
  /** Holding a beam in a duel. */
  firing=false
  /** Facing somebody in a duel, which needs a wider gap than an ordinary shot. */
  dueling=false
  /** How far a strike has carried it away from its place. */
  lunge:Vec3=[0,0,0]
  private lungeSpeed:Vec3=[0,0,0]
  private strike?:{touch:Touch;over:number;step?:[number,number]}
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
  /** The height it is heading for. It follows the scenery below without steps. */
  private level=0
  motion(time:number){
    const {stride,pace,bank,charge,release,roar,hurt}=this
    return {time,stride:stride/this.size,pace,bank,charge,release,roar,hurt,air:this.stature.habitat==='both'?this.air:0}
  }
  /** 0..1, how brightly a hit lights up the body. */
  flash=0
  constructor(readonly species:Species,x:number,z:number,private random:()=>number,readonly place:Place,private scale=1){
    this.id=species.id;this.forms=[species.name as Slot]
    this.rig=new Rig(species.id)
    this.stature=statureOf(species.name)
    this.centered=floats(this.stature.habitat)
    this.aloft=this.centered&&this.stature.habitat!=='sea'
    this.air=this.aloft?1:0
    this.turn=9+random()*12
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
  lungeAt(touch:Touch,p:number,foe:Creature,dt:number){
    const step=this.strike?.touch==='back'?this.strike.step:undefined
    this.strike={touch,over:0,step}
    const [x,y,z]=this.position,[a,b,c]=foe.center,floor=(u:number,w:number)=>this.place.surface(u,w)
    const flat=hypot(a-x,c-z)||1,stop=max(0,flat-(this.radius+foe.radius)*.75),end=touch==='vanish'?flat+(this.radius+foe.radius)*.9:stop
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
    if(this.canStand(x+u*power*.09,z+v*power*.09)){this.strike={touch:'back',over:0};this.lungeSpeed=[u*power,0,v*power]}
  }
  private comeBack(dt:number){
    if(!this.strike)return
    const {strike}=this;strike.over+=dt
    if(strike.over<=dt*1.5)return
    const t=strike.over
    if(strike.touch==='vanish'){
      // It sinks into its shadow again and returns to its place.
      this.veil=t<.45?0:t<.8?ramp(t,.45,.75):1-ramp(t,.85,1.2)
      if(t>.8)this.lunge=[0,0,0]
      if(t>1.2){this.veil=0;this.strike=undefined}
    }else if(t>.3||strike.touch==='back'){
      spring(this.lunge,this.lungeSpeed,[0,0,0],4.5,dt)
      if(!this.centered&&!this.air){const [x,y,z]=this.position;this.lunge[1]+=max(0,this.place.surface(x+this.lunge[0],z+this.lunge[2])-y-this.lunge[1])*min(1,dt*9)}
      if(hypot(...this.lunge)<.03){this.lunge=[0,0,0];this.strike=undefined}
    }
  }
  get muzzle():Vec3{
    if(this.serpent)return this.serpent.at(.01)
    if(this.species.id==='dialga')return this.rig.point(2,0,3.89,2.51)
    if(this.species.id==='palkia')return this.rig.point(2,0,3.8,2.56)
    if(this.species.id==='giratina')return this.centered?this.rig.point(2,0,.4,2.4):this.rig.point(2,0,3.8,1.73)
    if(this.species.build)return this.centered?this.rig.point(1,0,-.15,2.38):this.rig.point(1,0,2.57,2.8)
    const out=.38*this.length,up=(this.centered?.12:.78)*this.height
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
  /** The ways that a body of this size can take. Taller pets leap higher. */
  get trails(){return this.place.trails(this.radius,min(6.5,3.2+.8*this.height))}
  /** In the middle of a jump, over ground where it could not stand. */
  get leaping(){return !!this.jump}
  /** Moves it at once to another place. */
  put(x:number,z:number){
    this.position[0]=x;this.position[2]=z;this.position[1]=this.level=this.rest()
    this.goal=undefined;this.way=[]
    this.serpent?.lay(this.position,this.yaw)
  }
  /** Choose where to go next. The whole map is theirs; now and then they look for company. */
  private pickGoal(neighbors:Creature[],avoid?:Creature){
    const others=neighbors.filter(c=>c!==this),friend=this.random()<.25?others[Math.floor(this.random()*others.length)]:undefined
    const [x,,z]=this.position,walks=!this.centered&&this.air<.5,near=friend&&this.radius+friend.radius+3
    this.way=[]
    for(let i=0,tries=0;i<60;i++){
      const a=this.random()*PI*2,r=near?near*(.7+.6*this.random())+i*.3:3+(walks?26:30)*sqrt(this.random())*(1-i/75)
      const u=(near?friend.position[0]:x)+cos(a)*r,v=(near?friend.position[2]:z)+sin(a)*r
      if(hypot(u-x,v-z)<(i<45?2:.4)||!this.canStand(u,v)||avoid&&!this.leaves({x:u,z:v},avoid))continue
      if(!walks){if(this.clear(u,v)){this.goal={x:u,z:v};return}continue}
      if(++tries>4)break
      const way=this.trails.route(x,z,u,v)
      if(!way?.length||avoid&&!this.leaves(way[0],avoid))continue
      this.way=way;this.goal=way[0];return
    }
    // Nothing found: look around again in a moment.
    if(walks)this.wait=.5+this.random()*.7
  }
  private leap(to:Step){
    const [x,y,z]=this.position,high=this.place.surface(to.x,to.z),far=hypot(to.x-x,to.z-z),rise=high-y,arc=.55+.1*far+.22*abs(rise)
    this.jump={from:[x,y,z],to:[to.x,high,to.z],t:0,arc,time:.62+.055*far+.07*abs(rise)};this.hop='off'
  }
  update(dt:number,time:number,actor:SocialActor,target:Creature|undefined,scale:number,neighbors:Creature[]){
    this.hop=undefined
    this.comeBack(dt)
    this.scale=scale
    this.size=this.stature.factor*scale
    const [x,,z]=this.position,// Once the pain is over it may walk on.
      busy=!this.hold&&actor.state!=='roam'&&!(actor.state==='recover'&&actor.reaction<.3&&!this.strike),{habitat}=this.stature
    if(habitat==='both'){
      if(!this.hold)this.turn-=dt
      if(this.turn<0&&!busy){
        // Fold the wings only over level ground with a way out.
        if(!this.aloft||this.place.footing(x,z,tread(this.radius))&&this.trails.roomy(x,z)){this.way=[];this.aloft=!this.aloft;this.goal=undefined;this.turn=(this.aloft?13:10)+this.random()*12}
      }
      this.air=max(0,min(1,this.air+(this.aloft?dt:-dt)/1.7))
    }
    const gliding=this.centered||this.air>.5,changing=habitat==='both'&&(this.aloft?this.air<.6:this.air>0)
    // Bigger pets take longer strides.
    const cruise=this.species.speed*sqrt(max(.2,this.size))*(this.serpent?1.6:1)*(habitat==='both'&&this.air>.5?1.5:1)*this.haste
    let speed=0,heading=this.yaw
    if(busy&&target)heading=atan2(target.position[0]-x,target.position[2]-z)
    // Kyogre keeps gliding; a walker stops to act.
    if(!changing&&!this.hold&&!this.jump&&(!busy||gliding)){
      if(this.wait>0&&!gliding)this.wait-=dt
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
    this.yaw=turnTo(this.yaw,this.jump?this.yaw:heading,dt*(busy?4:gliding?1.25:2.2)*nimble)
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
      const t=jump.t=min(1,jump.t+dt/jump.time),e=t*t*(3-2*t)
      this.position=[0,1,2].map(i=>jump.from[i]+(jump.to[i]-jump.from[i])*e) as Vec3
      this.position[1]+=jump.arc*sin(PI*t);this.level=this.position[1]
      if(t>=1){this.jump=undefined;this.hop='down';this.way.shift();this.goal=this.way[0];if(!this.goal)this.wait=.6+this.random()*2}
    }else if(!inside){
      // A larger size setting can leave a pet too close to an edge. Step back to safe ground.
      const [sx,sz]=this.place.settle(x,z,(u,v)=>this.canStand(u,v)),d=hypot(sx-x,sz-z)||1,step=min(d,dt*3)
      this.position[0]+=(sx-x)/d*step;this.position[2]+=(sz-z)/d*step;this.goal=undefined;this.way=[]
    }else if(blocker){
      // Wait and turn until the way leads apart. Two flyers that meet must not hold each other in place.
      if(!this.goal||!this.leaves(this.goal,blocker)){this.goal=undefined;this.pickGoal(neighbors,blocker)}
      this.pace*=.5
    }else if(this.canStand(nx,nz)){this.position[0]=nx;this.position[2]=nz;this.stride+=move}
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

    if((actor.casts??0)!==this.casts){this.casts=actor.casts??0;this.kick=1}
    if(this.firing)this.kick=max(this.kick,.85)
    this.charge=approach(this.charge,actor.state==='charge'?1:0,dt*(actor.state==='charge'?4:7))
    // A launch and a hit are quick, but a body never changes its pose within one frame.
    this.kick=max(0,this.kick-dt*2.2)
    this.release=min(this.kick,this.release+dt*9)
    const calling=actor.state==='greet'
    this.roar=approach(this.roar,calling?1:0,dt*5)
    const pain=!calling&&actor.state==='recover'&&actor.reaction>.35?(actor.reaction-.35)/.65:0
    const hurt=this.hurt+=max(-dt*5,min(dt*9,pain-this.hurt))
    this.flash=max(0,(hurt-.72)/.28)
    const recoil=(hurt*.3+this.release*.14)*this.size
    const lift=gliding?habitat==='sea'?0:sin(time*4.092-.6)*.105:abs(sin(this.stride*5.04/this.size))*.054*this.pace
    const [u,v,w]=this.lunge
    this.origin=[this.position[0]+u-sin(this.yaw)*recoil,this.position[1]+v+(lift+this.charge*(this.centered?.34:0))*this.size,this.position[2]+w-cos(this.yaw)*recoil]
    this.rig.solve(this.origin,this.yaw,this.shown,this.centered,this.motion(time))
    if(this.serpent){
      let aim:Vec3|undefined
      if(busy&&target){
        const [a,b,c]=target.center,[u,v,w]=this.serpent.at(0),l=hypot(a-u,b-v,c-w)||1
        aim=[(a-u)/l,(b-v)/l,(c-w)/l]
      }
      this.serpent.step(dt,[this.position[0]+u,this.position[1]+v,this.position[2]+w],this.yaw,this.length*this.swell,this,aim,(px,pz)=>this.place.surface(px,pz),hypot(u,v,w)>.4)
    }
  }
}

type Entry=Species|Member
/** A transformation in progress. */
export type Morph={pet:Creature;change:Change;to:Slot;t:number;back:boolean;swapped:boolean;host?:Creature;grow:number;seed:number
  /** Where it began, and where the new body has room. */
  from:[number,number];spot:[number,number]}

/** The simulation behind Spark 3D. It draws nothing, so it also runs in tests. */
export class World {
  readonly social:SocialWorld
  readonly effects:Effects
  readonly skies:Skies
  readonly vigil=new Vigil()
  readonly creatures:Creature[]=[]
  readonly place:Place
  size=1
  time=0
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
  private lastDuel=''
  private away=new Map<string,Creature>()
  private nextRite:number
  private lastRite=''
  /** Whether the next one should be a change of form. */
  private changing=true
  private wish?:{id?:string;until:number}
  private plans=new Map<string,number>()
  private lastMove=new Map<string,number>()
  constructor(private random:()=>number=Math.random,readonly cosmic=false,party?:Entry[],gen=cosmic?4:3,size=1){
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
  private plan(pet:Creature){
    let index=this.plans.get(pet.id)
    const {moves}=pet.species
    if(index===undefined||index>=moves.length){
      const last=this.lastMove.get(pet.id)
      index=last!==0&&this.random()<.4?0:floor(this.random()*moves.length)
      if(index===last&&moves.length>1)index=(index+1)%moves.length
      this.plans.set(pet.id,index)
    }
    return index
  }

  // ---- Transformations ----
  /** What this pet can do now: another form, the way back, or an awakening. */
  private options(pet:Creature):(()=>void)[]{
    const form=pet.species.name as Slot,base=pet.forms[0],list:(()=>void)[]=[]
    for(const change of CHANGES){
      if(change.from!==form||!pet.forms.includes(change.to)||!this.ready(change.to))continue
      const host=change.with?this.find(change.with):undefined
      if(change.with&&(!host||!this.idle(host)))continue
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
  private idle(pet:Creature){
    const actor=this.social.actors.get(pet.id)
    return actor?.state==='roam'&&!pet.hold&&!pet.leaping&&hypot(...pet.lunge)<.05&&!pet.veil&&!this.social.spells.some(s=>s.owner===pet.id||s.aim===pet.id)&&![...this.social.actors.values()].some(a=>a.state==='charge'&&a.target===pet.id)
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
    for(let i=0;i<60;i++){
      const a=this.random()*PI*2,r=sqrt(this.random())*this.place.radius,x=cos(a)*r,z=sin(a)*r
      if(pet.canStand(x,z)&&!taken(x,z)&&(!walks||pet.trails.roomy(x,z)))return [x,z]
    }
    return [pet.position[0],pet.position[2]]
  }
  /** Whether a pet is here, also when it is part of another one's body. */
  knows(id:string){return !!this.find(id)||this.away.has(id)}
  get busy(){return this.creatures.some(c=>c.passage)}
  /** Every form that has to stay loaded. */
  get needed(){return new Set<Slot>([...this.creatures,...this.away.values()].flatMap(c=>c.forms).concat(this.gathering?.wanted?.forms??[]))}
  summon(member:Member){
    if(this.knows(member.id))return
    const s=speciesOf(member.forms[0]),[hx,hz]=this.place.region.home,pet=this.enter(s,hx,hz)
    pet.put(...this.somewhere(pet))
    Object.assign(pet,{id:member.id,forms:member.forms,label:member.name,since:this.time,hold:true,passage:{t:0,out:false}})
    pet.copy=this.twin(pet);pet.yaw=atan2(hx-pet.position[0],hz-pet.position[2])+(this.random()-.5)*.7
    this.creatures.push(pet)
    this.travel(pet,0)
    pet.serpent?.lay([0,1,2].map(i=>pet.position[i]+pet.lunge[i]) as Vec3,pet.yaw)
    this.sync();this.social.suspended.add(pet.id)
    return pet
  }
  /** Sends a pet home. It answers no when that would tear something apart. */
  dismiss(id:string){
    const pet=this.find(id)
    if(!pet||!this.idle(pet)||this.creatures.length<3||carries(id,this.away))return false
    pet.passage={t:0,out:true};pet.hold=true;pet.aura=undefined;this.social.suspended.add(id)
    return true
  }
  /** Flyers come down from the sky, swimmers rise from the deep, and walkers step out of light. */
  private travel(pet:Creature,dt:number){
    const m=pet.passage!,p=min(1,(m.t+=dt)/(m.out?LEAVE:ENTER)),{habitat}=pet.stature,q=m.out?ramp(p,0,1):1-ramp(p,0,1),lead=m.out?1:-1
    pet.glowColor=[.75,.88,1]
    if(habitat==='sea')pet.lunge=[0,-(pet.height+1.6)*q,0]
    else if(pet.centered){
      const far=11+pet.length*.35
      pet.lunge=[sin(pet.yaw)*far*q*lead,(8+pet.height*.4)*q,cos(pet.yaw)*far*q*lead]
      pet.swell=max(.03,1-ramp(q,.72,1));pet.glow=ramp(q,.35,.8)
    }else{pet.swell=max(.03,1-ramp(q,.3,1));pet.glow=ramp(q,.05,.4)}
    if(p<1)return
    pet.passage=undefined;pet.hold=false;pet.lunge=[0,0,0];pet.glow=0;pet.swell=1
    this.social.suspended.delete(pet.id)
    if(m.out){this.creatures.splice(this.creatures.indexOf(pet),1);this.sync()}
    else this.greet(pet.id)
  }
  /** Ask for a duel now. */
  duel(){
    if(this.clash)return false
    this.duelWish=this.time+12
    return true
  }
  private fights(dt:number){
    const {clash}=this
    if(!this.duels&&!clash)return
    if(clash)return this.struggle(clash,dt)
    const wish=this.duelWish>this.time
    if(this.morph||this.busy||!wish&&this.time<this.nextDuel)return
    const free=this.creatures.filter(c=>this.idle(c)&&!c.aura),pairs:[Creature,Creature,number][]=[]
    free.forEach((a,i)=>free.slice(i+1).forEach(b=>{
      const d=hypot(a.center[0]-b.center[0],a.center[2]-b.center[2]),need=(a.radius+b.radius)*.9+3.5
      if(d<need||d>30)return
      pairs.push([a,b,RIVALS.some(r=>r.includes(a.id)&&r.includes(b.id))?6:[a.id,b.id].sort().join()===this.lastDuel?.2:1])
    }))
    let roll=this.random()*pairs.reduce((n,p)=>n+p[2],0)
    const pair=pairs.find(p=>(roll-=p[2])<=0)
    if(!pair){if(!wish)this.nextDuel=this.time+1;return}
    const [a,b]=pair,moves=[a,b].map(c=>duelMove(c.species.moves,this.random))
    if(!moves[0]||!moves[1]){this.nextDuel=this.time+1;return}
    this.clash=new Clash(a,b,moves as [string,string],this.random);this.duelWish=0;this.lastDuel=[a.id,b.id].sort().join()
    this.stand(a,moves[0],b.id);this.stand(b,moves[1],a.id)
  }
  /** Take a place in the duel: face the foe and gather power. */
  private stand(pet:Creature,move:string,foe:string){
    const actor=this.social.actors.get(pet.id)!
    pet.dueling=true;this.social.suspended.add(pet.id);this.plans.set(pet.id,pet.species.moves.indexOf(move))
    Object.assign(actor,{state:'charge',target:foe,reaction:0,dueling:false})
  }
  private struggle(clash:Clash,dt:number){
    const {social}=this,landed=clash.step(dt)
    // Everybody else watches.
    for(const a of social.actors.values())if(!social.suspended.has(a.id))a.next=max(a.next,social.clock+900)
    if(clash.wantsHelp()){
      const helper=this.creatures.filter(c=>this.idle(c)&&!c.aura&&duelMove(c.species.moves,()=>0)).find(()=>this.random()<.2)
      if(helper){
        const [a,b]=clash.sides,side:0|1=a.length===b.length?this.random()<.5?0:1:a.length<b.length?0:1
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
    clash.sides.forEach((side,i)=>side.forEach(f=>{
      const pet=this.find(f.id),actor=social.actors.get(f.id)
      if(!pet||!actor)return
      pet.firing=pet.dueling=false;social.suspended.delete(f.id);this.plans.delete(f.id);actor.target=undefined
      const lost=winner!==i
      Object.assign(actor,{state:lost?'recover':'greet',reaction:1,until:social.clock+(lost?1300:1500),next:social.clock+3200+this.random()*3000})
      if(lost){const [x,,z]=pet.center,[u,,v]=(winner===undefined?clash.at:this.find(clash.sides[winner][0].id)?.center)??clash.at;pet.shove(x-u,z-v,11+6*this.random())}
    }))
    this.nextDuel=this.time+9+this.random()*10
  }
  /** Rings that spread on the water, left behind by feet, landings and fins. */
  private readonly rings:{at:Vec3;r:number;grow:number;t:number;life:number;light:number}[]=[]
  private scout=0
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
    for(const c of this.creatures)if(c.passage){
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
    this.passages()
    const {clash}=this
    if(clash){
      clash.draw(stage,id=>this.find(id))
      effects.light={at:clash.at,radius:5+1.6*clash.members.length,color:TINT[MOVES[clash.sides[clash.push>0?0:1][0].move].kind].map(v=>v*.9*clash.heat) as Vec3}
      if(clash.over)this.clash=undefined
    }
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
    if(guest)return guest.name+(guest.passage!.out?' leaves':' arrives')
    const spell=this.social.spells[0],caster=this.find(spell?.owner),move=spell&&moveOf(spell)
    if(caster&&move)return caster.name+' \u00b7 '+move.replace(' (Anime)','')
    const awake=this.creatures.find(c=>c.aura&&c.aura.t<3.4)
    if(awake)return awake.name+' \u00b7 '+awake.aura!.of.call
    if(this.gathering)return this.place.region.name+' \u00b7 '+this.creatures.length+' legends'
    return 'Spark 3D \u00b7 '+this.creatures.map(c=>c.name).join(' & ')
  }
  advance(ms:number){
    const step=min(100,max(0,ms)),dt=step/1000
    this.time+=dt
    this.sync()
    // SocialWorld accepts at most 50 ms at a time.
    for(let left=step;left>0;left-=50){
      // Moves here are staged one by one, so nobody prepares a clash in mid-air.
      for(const a of this.social.actors.values())a.dueling=false
      this.social.advance(min(50,left))
    }
    // After a fight there is time to travel before the next one.
    for(const a of this.social.actors.values()){
      // Nobody starts a move in the middle of a jump.
      if(this.find(a.id)?.leaping)a.next=max(a.next,this.social.clock+300)
      if(a.state!=='roam')this.fought.add(a.id)
      else if(this.fought.delete(a.id))a.next=max(a.next,this.social.clock+3000+this.random()*5500)
    }
    this.rites(dt)
    this.fights(dt)
    this.gathering?.update()
    for(const c of [...this.creatures])if(c.passage)this.travel(c,dt)
    for(const c of this.creatures){
      const actor=this.social.actors.get(c.id)
      if(!actor)continue
      if(c.aura&&(c.aura.t+=dt)>AURA)c.aura=undefined
      const spell=this.social.spells.find(s=>s.owner===c.id),foe=this.find(spell?.aim??(actor.state==='charge'?actor.target:undefined))
      const move=MOVES[spell?moveOf(spell)??'':actor.state==='charge'?c.species.moves[this.plan(c)]:'']
      if(foe&&move&&!move.self&&!c.hold&&(spell||!move.touch))c.lungeAt(move.touch??'back',spell?min(1,spell.age/spell.duration):0,foe,dt)
      c.update(dt,this.time,actor,this.find(actor.target),this.size,this.creatures)
      if(actor.state==='charge'&&move&&!c.firing){
        this.effects.gather(c.muzzle,TINT[move.kind],.8,scaleOf(c))
      }
    }
    // One pet at a time learns a little more of the ways across the map.
    const walkers=this.creatures.filter(c=>!floats(c.stature.habitat));this.scout=(this.scout+1)%max(1,walkers.length)
    walkers[this.scout]?.trails.warm(24)
    this.wade(dt)
    this.effects.update(dt,this.time,this.social.spells,this.social.bursts,id=>id?.startsWith('species:')?this.creatures.find(c=>c.species.name===id.slice(8)):this.find(id))
    this.ceremony()
    this.skies.update(this,dt);this.vigil.update(this,dt)
    this.effects.weathered=this.skies
  }
  /** A roar from someone who has nothing else to do. */
  hail(id:string){const pet=this.find(id);if(pet&&this.idle(pet)&&!pet.passage)this.greet(id)}
  greet(id:string){this.social.touch(id)}
}
