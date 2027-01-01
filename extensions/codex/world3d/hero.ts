import {point,local,type Highlands} from './highlands'
import type {Vec3} from './gl'
import {LEVEL,METRE,type Isle,type Place} from './place'
import type {Creature,World} from './world'
import {refusal} from './ride'

const {sin,cos,min,max,abs,hypot,exp,sqrt,atan2,PI}=Math
/** What the viewer asks for: along the view and across it, -1..1. */
export type Steer={ahead:number;side:number;run:boolean;/** Jump, and rise under the umbrella while it is held. */lift:boolean;/** Down, on the back of a pet that flies. */sink?:boolean}
export const REST:Steer={ahead:0,side:0,run:false,lift:false}
/** How tall the traveller is, and where the eyes are. A person of 1.6 metres, on the scale of the pets. */
export const TALL=1.6*METRE,EYES=1.48*METRE
const WALK=3.1,RUN=6.2,SWIM=2.2,GLIDE=5.6,PULL=13
/** Steps that need no jump, ledges that it climbs by itself, and how deep it sinks into water. */
const STEP=.42,LEDGE=3.4,DEEP=.62*TALL,GIRTH=.24
/** Low walls that it hops onto when the viewer keeps walking against them, and how long that takes. */
const HOP=1.25,PRESS=.24
/** Where its seat is, above its feet. */
const HIP=.4

/** The traveller: a small person who walks wherever the viewer goes. It draws nothing, so it also runs in tests. */
export class Hero{
  x=0;y=0;z=0
  yaw=0
  /** How fast it moves over the ground, 0..1 of a run. */
  pace=0
  /** The phase of its steps. */
  step=0
  /** 0..1: the umbrella is open. */
  shade=0
  swims=false
  ground=true
  private vx=0
  private vy=0
  exploring=false
  private route?:{from:Vec3;t:number;duration:number}
  get guided(){return !!this.route}
  cancelFlight(){this.route=undefined}
  /** A current of air carries a visitor to the outer edge of the sanctuary. */
  guide(){
    if(!this.range||this.ride)return
    const [x,,z]=this.range.gate
    this.route={from:[this.x,this.y,this.z],t:0,duration:Math.max(4,hypot(x-this.x,z-this.z)/9+3)}
    this.ground=false;this.anchor=undefined;this.vx=this.vy=this.vz=0
  }
  private soar(dt:number){
    const path=this.route!,{from,duration}=path
    const q=min(1,(path.t+=dt)/duration),[x,y,z]=this.range!.gate
    const ease=(t:number)=>{const v=max(0,min(1,t));return v*v*(3-2*v)}
    const fly=ease((q-.14)/.82),rise=ease(q/.32),land=ease((q-.61)/.39),peak=max(from[1]+7,y+10,27)
    this.x=from[0]+(x-from[0])*fly;this.z=from[2]+(z-from[2])*fly
    this.y=from[1]+(peak-from[1])*rise+(y-peak)*land
    this.shade=min(1,q*6);this.swims=false
    const [u,,v]=this.range!.core
    this.yaw=atan2(u-this.x,v-this.z)
    if(q>=1)this.route=undefined
  }
  range?:Highlands
  private anchor?:{id:number;feet:Vec3}
  get aboard(){return this.anchor?.id}
  get beyond(){return this.place.region.id==='valley'&&hypot(this.x,this.z)>this.place.radius*.72}
  private vz=0
  private held=false
  private ring=0
  private climb=0
  private press=0
  private bump=0
  private caught=0
  /** The pet it rides, and how far it has got up there: 0..1. */
  ride?:{pet:Creature;t:number;time:number;from:Vec3}
  /** 0..1: sitting. */
  sits=0
  /** 0..1: kneeling, with folded hands. */
  kneels=0
  constructor(readonly place:Place){this.settle(...place.region.home)}
  /** Stand on dry and open land close to a point. */
  settle(x:number,z:number){
    this.anchor=undefined
    const {place}=this
    ;[this.x,this.z]=place.settle(x+2.4,z+2.4,(u,v)=>place.footing(u,v,.5)&&!place.wet(u,v)&&!place.isleAt(u,v))
    this.y=this.floor(this.x,this.z,99);this.vx=this.vy=this.vz=0
  }
  get eyes():Vec3{return [this.x,this.y+EYES,this.z]}
  /** The floating island this point belongs to. Whoever is well below it is on the map. */
  private isle(x:number,z:number,y:number):Isle|undefined{
    const isle=this.place.isles.length?this.place.isleAt(x,z):undefined
    return isle&&y>isle.y-2.2?isle:undefined
  }
  /** How far a point is from the edge of the land; negative over the void. */
  private inland(x:number,z:number,y:number){
    const {place}=this,isle=this.isle(x,z,y)
    return isle?isle.chart.within(x-isle.x,z-isle.z):place.region.chart?.within(x,z)??place.rim(atan2(z,x))-hypot(x,z)
  }
  /** The land as it is drawn at a point; -99 over the void and where nothing is known about it. */
  private drawn(x:number,z:number){return this.place.earth?.under(x,z,99)??-99}
  /** The height of the land or of the water. */
  solid(x:number,z:number,y:number){
    const {place}=this,isle=this.isle(x,z,y)
    if(isle)return isle.y+isle.chart.surface(x-isle.x,z-isle.z)
    return max(place.region.chart?.surface(x,z)??max(LEVEL,place.height(x,z)),this.drawn(x,z))
  }
  private damp(x:number,z:number,y:number){
    const {place}=this,isle=this.isle(x,z,y)
    if(isle)return isle.chart.zoneAt(x-isle.x,z-isle.z)?.ground==='water'
    if(!(place.region.chart?place.region.chart.zoneAt(x,z)?.ground==='water':place.water(x,z)<0))return false
    // A bank that leans out over the water is dry.
    return this.drawn(x,z)<(place.region.chart?.surface(x,z)??LEVEL)+.03
  }
  /** The deck of a bridge at a point. */
  private deck(x:number,z:number){
    let top=-99
    for(const {from:a,to:b,hump} of this.place.bridges){
      const dx=b[0]-a[0],dz=b[2]-a[2],l=hypot(dx,dz)||1,u=((x-a[0])*dx+(z-a[2])*dz)/(l*l),off=abs((x-a[0])*dz-(z-a[2])*dx)/l
      if(u>=-.03&&u<=1.03&&off<.75)top=max(top,a[1]+(b[1]-a[1])*u+hump*sin(max(0,min(1,u))*PI)+.06)
    }
    return top
  }
  private ice?:(x:number,z:number)=>boolean
  /** The top of whatever stands here, no higher than `y`: a deck, a beam, a roof. */
  private top(x:number,z:number,y:number){
    const h=this.range&&hypot(x,z)>this.place.radius*.65?this.range.floor(x,z,y).height:-99
    if(h>0)return h
    const {solids}=this.place
    if(!solids){const deck=this.deck(x,z);return deck<=y?deck:-99}
    // Feet are not a point: the edge of a beam still carries them.
    return max(solids.under(x,z,y),solids.under(x+.13,z,y),solids.under(x-.13,z,y),solids.under(x,z+.13,y),solids.under(x,z-.13,y))
  }
  /** The land alone, or the depth to which it sinks in water. */
  private land(x:number,z:number,y:number){const base=this.solid(x,z,y);return this.damp(x,z,y)&&!this.ice?.(x,z)?base-DEEP:base}
  /** Where the feet rest at a point, for somebody at the height `y`. */
  floor(x:number,z:number,y:number){
    const base=this.solid(x,z,y),top=this.top(x,z,y+STEP+(this.place.solids?0:.1))
    return top>base-.3?max(top,base):this.land(x,z,y)
  }
  /** Over the void and over lava the air carries it, so nobody can fall off the map. Bridges and beams hold it there. */
  private carried(x:number,z:number,y:number){return (this.inland(x,z,y)<.35||this.place.lava(x,z)<.25)&&this.top(x,z,y+STEP)<y-3}
  /** Over the void it rises until the wind can carry it home over the edge of the land. */
  private haven(){
    const [hx,hz]=this.place.region.home,d=hypot(hx-this.x,hz-this.z)||1;let top=LEVEL
    for(const k of [0,1.2,2.4,3.6]){const u=this.x+(hx-this.x)/d*k,w=this.z+(hz-this.z)/d*k;if(this.inland(u,w,this.y)>-.1)top=max(top,this.solid(u,w,this.y))}
    return top+1.3
  }
  /** Whether a wall, a post or a rail is in the way of a step. */
  private barred(u:number,w:number){
    const {solids,earth}=this.place,l=hypot(u,w)
    if(l<1e-6)return false
    if(this.range&&this.beyond){
      const k=1+GIRTH/l
      if(this.range.hit(this.eyes,[this.x+u*k,this.y+EYES,this.z+w*k],true)<1)return true
    }
    if(!solids)return false
    const {x,y,z}=this,a=u+u/l*GIRTH,b=w+w/l*GIRTH
    for(const s of [0,1,-1]){const px=x-w/l*GIRTH*.7*s,pz=z+u/l*GIRTH*.7*s;for(const h of [.48,.66,1.05])if(solids.hit([px,y+h,pz],[px+a,y+h,pz+b],true)<1||!s&&earth&&earth.hit([px,y+h,pz],[px+a,y+h,pz+b],true)<1)return true}
    return false
  }
  private free(x:number,z:number){
    const {place}=this,{y}=this
    if(hypot(x,z)>(place.region.id==='valley'?place.radius+85:place.radius*1.12)&&!place.isles.some(i=>hypot(x-i.x,z-i.z)<i.r+5))return false
    const under=place.isles.length?place.isleAt(x,z):undefined
    // The rock of a floating island.
    if(under&&y<under.y-.6&&y+TALL>under.y-6)return false
    // Out over the void there is nothing but the wall of the island, and that nobody can enter.
    if(this.carried(x,z,y))return !this.ground&&(under?true:this.drawn(x,z)<=y+STEP)
    return this.floor(x,z,y)-y<=STEP
  }
  update(world:World,dt:number,steer:Steer=REST,view=this.yaw+PI,behind=false){
    if(dt<=0)return
    if(this.anchor&&this.ground&&!this.ride&&this.range){
      const [x,y,z]=point(this.range.pose.parts,this.anchor.id,this.anchor.feet)
      this.x=x;this.y=y;this.z=z
    }
    this.anchor=undefined
    if(this.route){
      if(!this.range||this.ride||steer.ahead||steer.side||steer.lift||steer.sink)this.cancelFlight()
      else return this.soar(dt)
    }
    if(this.ride&&this.sit(world,dt,steer,view,behind))return
    this.sits*=exp(-dt*9);if(this.sits<.01)this.sits=0
    const {place}=this
    this.ice=(x,z)=>world.seasons.ice>.5&&world.seasons.iced(x,z)
    const strength=min(1,hypot(steer.ahead,steer.side)),l=hypot(steer.ahead,steer.side)||1
    const dx=(-sin(view)*steer.ahead+cos(view)*steer.side)/l,dz=(-cos(view)*steer.ahead-sin(view)*steer.side)/l
    const top=(this.shade>.4&&!this.ground?GLIDE*(steer.run?1.35:1):this.swims?SWIM*(steer.run?1.5:1):steer.run?RUN:WALK)*strength,ease=1-exp(-dt*(this.ground?10:3.2))
    this.vx+=(dx*top-this.vx)*ease;this.vz+=(dz*top-this.vz)*ease

    // ---- Over the ground ----
    const press=steer.lift&&!this.held;this.held=steer.lift
    let mx=this.vx*dt,mz=this.vz*dt
    const far=hypot(mx,mz),k=far>1e-6?GIRTH/far:0
    // The body needs a little room ahead, so the eyes never come into a wall.
    const open=(u:number,w:number)=>this.free(this.x+u,this.z+w)&&this.free(this.x+u*(1+k),this.z+w*(1+k))&&!this.barred(u,w)
    if(far>1e-6&&!open(mx,mz)){
      // A ledge ahead: up it goes, if there is something to stand on. Onto a wall only when the viewer means it.
      this.press+=dt
      const u=this.x+dx*.55,w=this.z+dz*.55,may=strength>.3&&this.ground&&!this.carried(u,w,this.y),cliff=may?this.land(u,w,this.y)-this.y:0,wall=may&&this.press>PRESS?this.floor(u,w,this.y+HOP-STEP)-this.y:0
      const rise=cliff>STEP&&cliff<LEDGE?cliff:wall>STEP&&wall<HOP?wall:0
      if(rise){this.vy=sqrt(2*PULL*(rise+.3));this.ground=false;this.climb=.9;this.press=0}
      // Along whatever is in the way, on the side that leads on.
      let slide=[0,0]
      for(const a of [.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4]){const c=cos(a),s=sin(a),u=(mx*c-mz*s)*c,w=(mz*c+mx*s)*c;if(open(u,w)){slide=[u,w];break}}
      // Between shapes that leave no way out at all it is lifted onto the top of them after a moment.
      if(!slide[0]&&!slide[1]&&strength>.3&&this.ground&&![0,1,2,3,4,5,6,7].some(i=>open(cos(i*PI/4)*far,sin(i*PI/4)*far))){if((this.caught+=dt)>1.2){this.vy=sqrt(2*PULL*(max(0,this.floor(this.x,this.z,this.y+6)-this.y)+.3));this.ground=false;this.climb=.9;this.bump=2;this.caught=0}}
      else this.caught=0
      ;[mx,mz]=slide
      // In a leap up a wall the wish to go on stays, so it lands on top.
      if(this.climb<=0){this.vx=mx/dt;this.vz=mz/dt}
    }else this.press=this.caught=0
    this.climb-=dt
    this.x+=mx;this.z+=mz
    this.part(world,dt)

    // ---- Up and down ----
    const floor=this.floor(this.x,this.z,this.y),lost=this.carried(this.x,this.z,this.y),wet=!lost&&floor<this.solid(this.x,this.z,this.y)-.3
    if(press&&this.ground){this.vy=this.swims?4.4:5.2;this.ground=false}
    if(this.ground&&floor<this.y-STEP*1.6)this.ground=false
    let open_=0
    if(this.ground&&!lost){
      this.y+=max(-dt*11,min(dt*11,(floor-this.y)*(1-exp(-dt*(wet?6:17)))));this.vy=0
    }else{
      const under=place.isles.length?place.isleAt(this.x,this.z):undefined
      const roof=under&&this.y<under.y-2?under.y-6.2-TALL:max(place.region.id==='valley'?86:24,...place.isles.map(i=>i.y+9)),low=lost?this.haven():floor
      const rising=steer.lift&&this.vy<2.4&&this.climb<=0,high=this.y-low
      open_=rising||this.shade>.05&&high>.5||this.vy<-4&&high>1.5||lost?1:0
      if(rising)this.vy+=((this.y>roof?-.4:steer.run&&this.beyond?8:3.6)-this.vy)*(1-exp(-dt*3))
      else if(open_)this.vy+=(-2.3-this.vy)*(1-exp(-dt*(this.vy<-2.3?7:2.2)))
      else this.vy-=PULL*dt
      if(steer.sink&&!rising&&this.beyond)this.vy=max(-8,this.vy-dt*15)
      if(lost){
        // It hovers there, and a light wind blows it home.
        this.vy+=max(0,low-this.y)*dt*22;if(this.y<low+.4)this.vy=min(4.5,max(this.vy,-(this.y-low)*2))
        if(strength<.1){const [hx,hz]=place.region.home,d=hypot(hx-this.x,hz-this.z)||1;this.vx+=(hx-this.x)/d*dt*5;this.vz+=(hz-this.z)/d*dt*5}
      }
      // Eaves and beams overhead stop it. Whoever is caught under something still gets out after a moment.
      if(this.vy>0&&place.solids&&place.solids.hit([this.x,this.y+TALL-.25,this.z],[this.x,this.y+TALL+.08+this.vy*dt,this.z])<1){if((this.bump+=dt)<1.1)this.vy=0}
      else this.bump=max(0,this.bump-dt*.4)
      if(this.vy>0&&this.range&&this.beyond&&this.range.hit(this.eyes,[this.x,this.y+TALL+.1+this.vy*dt,this.z])<1)this.vy=0
      this.y+=this.vy*dt
      if(!lost&&this.y<=floor&&this.vy<=0){if(wet)this.splash(world,-this.vy);this.y=max(floor-STEP,this.y);this.ground=true;this.vy=0}
    }
    if(this.range&&this.ground&&this.beyond){
      const {height,id}=this.range.floor(this.x,this.z,this.y+STEP)
      if(id>=0&&height>0&&Math.abs(this.y-height)<.7){
        this.y=height
        this.anchor={id,feet:local(this.range.pose.parts,id,[this.x,this.y,this.z])}
      }
    }
    this.shade+=(open_-this.shade)*(1-exp(-dt*7))
    this.swims=this.ground&&wet

    // ---- The body ----
    const speed=hypot(this.vx,this.vz);this.pace+=(min(1,speed/RUN)-this.pace)*(1-exp(-dt*9))
    this.step+=dt*(this.swims?3.2:2.6+speed*1.7)*min(1,speed*1.5)
    const want=behind?speed>.35?atan2(this.vx,this.vz):this.yaw:view+PI
    this.yaw+=((((want-this.yaw+PI)%(PI*2))+PI*2)%(PI*2)-PI)*(1-exp(-dt*(behind?9:14)))
    if(this.swims&&(this.ring-=dt*(.5+speed))<0){this.ring=.7;world.ripple([this.x,this.y+DEEP+.06,this.z],.2,1.1,.5,1.7)}
  }
  /** Trunks, walls and pets are round, so it slides past them. Pets push gently, never at once. */
  private part(world:World,dt:number){
    const away=(x:number,z:number,room:number,most:number)=>{
      const u=this.x-x,w=this.z-z,d=hypot(u,w)
      if(d>=room)return
      const go=min(room-d,most),nx=this.x+(d>.01?u/d:1)*go,nz=this.z+(d>.01?w/d:0)*go
      if(this.free(nx,nz)&&!this.barred(nx-this.x,nz-this.z)){this.x=nx;this.z=nz}
    }
    const {solids}=this.place
    for(const o of this.place.obstacles){
      // What has a hard shape blocks with that, so one can walk through a gate and stand on a roof.
      if(o.aloft||solids&&!solids.round.has(o)||abs(o.x-this.x)>o.r+1||abs(o.z-this.z)>o.r+1||o.isle!==this.isle(this.x,this.z,this.y))continue
      if(this.y<this.solid(o.x,o.z,this.y)+o.top-.1)away(o.x,o.z,o.r+GIRTH,dt*6)
    }
    for(const c of world.creatures)if(!c.passage&&abs(c.center[1]-this.y-TALL/2)<(c.height+TALL)*.5)away(c.center[0],c.center[2],c.radius*.8+GIRTH,dt*3.5)
  }
  private splash(world:World,fall:number){
    const at:Vec3=[this.x,this.solid(this.x,this.z,this.y)+.06,this.z],{spark,random}=world.effects.stage
    for(let i=0;i<3;i++)world.ripple(at,.2+.2*i,1.4+.4*i,.8-.2*i,1.2+.3*i)
    for(let i=0;i<4+min(8,fall*2);i++){const a=random()*6.3;spark(at,[cos(a)*.9,1.4+random()*1.6,sin(a)*.9],[.82,.96,1],.08,.6,-7)}
  }
  /** One step for a press of a button without a pointer. */
  nudge(view:number,way:number){this.vx-=sin(view)*way*7;this.vz-=cos(view)*way*7}
  // ---- On the back of a pet ----
  /** Who can be mounted from here. Whoever is in front of the viewer comes first. */
  steed(world:World,view?:number){
    let best:Creature|undefined,least=1/0
    if(this.ride)return
    for(const c of world.creatures){
      if(!this.reaches(c))continue
      const u=c.center[0]-this.x,w=c.center[2]-this.z,off=view===undefined?0:abs(((atan2(u,w)-view+PI)%(PI*2)+PI*2)%(PI*2)-PI),cost=hypot(u,w)-c.radius*.8+off*1.4+(refusal(c)?6:0)
      if(cost<least){least=cost;best=c}
    }
    return best
  }
  /** Whether a pet is close enough to get on: a few steps away, or not too high overhead. */
  reaches(c:Creature){
    const [x,y,z]=c.center
    return !c.passage&&c.veil<.5&&hypot(x-this.x,z-this.z)-max(c.radius*.8,c.width*.3)<3.4&&y-c.height*.5-this.y<8&&this.y-y<c.height+3
  }
  /** Get on. It answers why not, when a pet will not have it. */
  mount(world:World,pet:Creature){
    const no=refusal(pet)
    if(no)return no
    if(!world.idle(pet)||pet.passage)return pet.name+' is busy right now'
    const {at}=pet.saddle(),from:Vec3=[this.x,this.y,this.z],far=hypot(at[0]-this.x,at[1]-this.y,at[2]-this.z)
    this.ride={pet,t:0,time:min(1.5,.55+.075*far),from};this.vx=this.vy=this.vz=0;this.ground=this.swims=false
    pet.take({way:pet.yaw,strength:0,run:false,lift:false,sink:false})
  }
  /** Get off, to the side that has room. Under the umbrella when it is a long way down. */
  dismount(){
    const {ride}=this
    if(!ride)return
    const {pet}=ride,{yaw}=pet;this.ride=undefined;pet.take()
    const out=max(.8,pet.width*.3),side=[1,-1].find(s=>{const u=this.x+cos(yaw)*out*s,w=this.z-sin(yaw)*out*s;return this.inland(u,w,this.y)>.6&&!this.barred(u-this.x,w-this.z)})??1
    this.vx=cos(yaw)*side*4.4;this.vz=-sin(yaw)*side*4.4;this.vy=2.6;this.ground=false
  }
  /** Hold on. False when the pet is gone. */
  private sit(world:World,dt:number,steer:Steer,view:number,behind:boolean){
    const ride=this.ride!,{pet}=ride
    if(!world.creatures.includes(pet)||pet.passage||pet.hold){this.dismount();return false}
    ride.t=min(1,ride.t+dt/ride.time)
    const {ahead,side}=steer,up=ride.t>=1
    // The pet goes where the viewer looks, and bends to the side. Backwards means: turn round, or halt when the view cannot turn.
    if(up)pet.take({range:this.range,way:view+PI+(ahead<0?PI:0)-side*.75*(ahead<0?-1:1),strength:ahead>0?1:ahead<0?behind?1:0:side?.5:0,run:steer.run,lift:steer.lift,sink:!!steer.sink})
    const {at,yaw}=pet.saddle(),e=ride.t*ride.t*(3-2*ride.t),{from}=ride,high=at[1]-HIP-from[1],arc=sin(ride.t*PI)*(.45+.12*max(0,high))
    this.x=from[0]+(at[0]-from[0])*e;this.y=from[1]+high*e+arc;this.z=from[2]+(at[2]-from[2])*e
    const want=up?yaw:atan2(at[0]-from[0],at[2]-from[2])*(1-e)+yaw*e
    this.yaw+=((((want-this.yaw+PI)%(PI*2))+PI*2)%(PI*2)-PI)*(1-exp(-dt*(up?22:9)))
    this.sits+=((ride.t>.55?1:0)-this.sits)*(1-exp(-dt*10));this.shade+=((high>4&&!up?1:0)-this.shade)*(1-exp(-dt*7));this.pace+=(min(1,pet.gait/9)-this.pace)*(1-exp(-dt*3))
    this.step+=dt*pet.gait*.5;this.swims=this.ground=false
    return true
  }
  /** Who is closest, and how far away in metres. */
  nearest(world:World){
    let best:{pet:World['creatures'][number];far:number}|undefined
    for(const pet of world.creatures){
      if(pet.passage||pet.veil>.5)continue
      const [x,y,z]=pet.center,far=max(0,hypot(x-this.x,y-this.y-TALL/2,z-this.z)-pet.radius*.8)/METRE
      if(!best||far<best.far)best={pet,far}
    }
    return best
  }
}
