import type {Vec3} from './gl'
import {Pilgrims,type Climb} from './pilgrims'
import {CARD,Vfx} from './vfx'
import {seeded} from './geometry'
import {OPENING,type Place} from './place'
import type {Haunt,HauntKind} from './haunts'
import {free} from './company'
import {Trades,JOB,actsOf,type Act} from './trades'
import {Ferries,type Trip} from './ferry'
import {LOOKS,SOUL_STYLES,lightOf,type Look,type SoulStyle} from './souls'
import type {World} from './world'
import {Homage,awed,type Awe} from './homage'

const {sin,cos,PI,min,max,abs,hypot,exp,atan2,floor}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
/** A small pilgrim in a pale robe under a wide hat. `kind`: 0 plain, 1 with a lantern, 2 with a staff, 3 a little one under a leaf. */
export type Spirit={x:number;z:number;y:number;vx:number;vz:number;yaw:number;step:number;pace:number;hop:number;bow:number;kind:number;robe:number;ember:boolean;size:number;shy:number;wait:number;offset:number;goal?:[number,number];
  /** 0 standing, 1 sitting. */
  sit:number;
  /** Where it looks at its work, for whoever does not look at the middle. */
  face?:number;
  /** What it holds, one of `TOOL`. */
  tool:number;
  /** 0..1, how much it slides over ice instead of walking. */
  glide:number;
  /** Time at the piece of work in hand, and the pull of a fish on the line. */
  task:number;bite:number
  /** The step of its work, and the spot where it began. */
  stage?:number;seatAt?:[number,number]
  /** How far it is over a bridge, and how long it still looks at the water from there. */
  along?:number;gaze?:number;over?:boolean
  /** The bends of its way to a landing or a bridge. */
  way?:[number,number][]
  /** Where it steps on land after a flight. */
  landing?:[number,number]
  /** Off the ground: on a bridge, in the ferry or on the mountain of the altar. */
  aloft?:boolean
  /** On the stair to the altar, or kneeling before it. */
  rite?:'up'|'pray'|'down'
  /** How far it is with a paper lantern: 0..1 while it lights and lifts it. Not set without one. */
  lamp?:number}
/** A paper lantern that somebody has let go, up into the sky or out on the water. */
export type Lantern={x:number;y:number;z:number;vx:number;vz:number;yaw:number;water:boolean;age:number;life:number;size:number;seed:number;tone:number}
type Game='lanterns'|'stroll'|'tag'|'ring'|'rest'|'visit'|'work'|'travel'|'cross'|'near'|'altar'
type Span={path:Vec3[];from:[number,number];to:[number,number]}
export type Troop={spirits:Spirit[];game:Game;until:number;x:number;z:number;chaser:number;shown:number;gone:boolean;pet?:string;calm:number;
  /** Its own look, for viewers who like them mixed. */
  look:number;
  /** The middle of the corner where it lives. It never moves away. */
  home:[number,number];
  /** The viewer wants fewer of them. */
  leaves?:boolean;
  /** Where it stays while it visits another part of the map, and until when. */
  base?:[number,number];abroad?:number
  act?:Act;trip?:Trip;span?:Span;climb?:Climb
  post?:Haunt;last?:Haunt;grace:number;phase:number;
  /** It has stopped for something great. */
  awe?:Awe
  /** How long it still listens to the bell. */
  hush?:number}
/** From afar they are drawn a little larger, so they can still be made out. */
export const grown=(world:World)=>world.wilds.scale*max(1,min(1.55,world.effects.view.half/13))
/** How much lower the head is when it sits. */
export const SEAT=.24
/** How high the light over a spirit floats, in parts of its height. */
export const embered=(s:{offset:number;bow:number;sit:number},time:number)=>1.24+.04*sin(time*1.7+s.offset)-.45*s.bow-SEAT*s.sit
/** How much stands between a spot and the viewer, or the opening angle when nobody looks. */
export const covered=({place,frame}:World,x:number,z:number,yaw=frame?.yaw??OPENING,rise=frame?.rise??.6)=>{
  const u=sin(yaw),w=cos(yaw),y=place.surface(x,z)+.5
  let sum=0
  for(const o of place.obstacles){const dx=o.x-x,dz=o.z-z,far=dx*u+dz*w;if(!o.aloft&&far>0&&far<24&&abs(dx*w-dz*u)<o.r+1.2&&place.height(o.x,o.z)+o.top>y+far*rise)sum++}
  for(let d=1.5;d<20;d+=1.5)if(hypot(x+u*d,z+w*d)<place.radius&&place.surface(x+u*d,z+w*d)>y+d*rise)sum+=.5
  return sum
}
/** How bright a lantern burns: it is lit softly, and goes out softly at the end of its way. */
export const lit=(l:Lantern)=>ramp(l.age,-.4,.5)*(1-ramp(l.age,l.life-5,l.life))
/** Whether a small thing swims here, clear of the banks. */
const swims=(place:Place,x:number,z:number)=>hypot(x,z)<place.radius*.9&&[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([u,v])=>place.wet(x+u,z+v)&&place.lava(x+u,z+v)>0&&abs(place.surface(x+u,z+v)-place.surface(x,z))<.1)
export const SPIRITS=136
/** The choices of the viewer: how many spirits, and how large, in parts of the ordinary. */
export const CROWD=[0,2] as const,SCALE=[.6,2] as const
/** How far a troop strays from its home, and how much ground one spirit has for itself. */
const STRAY=8,ROOM=19
/** So many lanterns are on their way at once, and so many after the bell has rung. */
export const LANTERNS=[26,54] as const
type Swarm={x:number;z:number;vx:number;vz:number;tx:number;tz:number;r:number;age:number;life:number;seed:number;n:number;wait:number}

/** The small life of the island: spirits that wander, play and visit the shrines, and fireflies that drift where they like. */
export class Wilds {
  readonly vfx=new Vfx()
  /** The soft light around every spirit, apart from the many other lights. */
  readonly halo=new Vfx()
  readonly troops:Troop[]=[]
  readonly swarms:Swarm[]=[]
  readonly lanterns:Lantern[]=[]
  /** Where the troops live, the most distant corners first, so any number of them is spread evenly. They are the same each time. */
  private homes:[number,number][]=[]
  /** How large the viewer wants them. */
  scale=1
  private crowd=1
  readonly trades:Trades
  /** Greetings for the legends that go by, and company for those who rest. */
  readonly homage:Homage
  /** The lantern ferries between the islands. They are there once the map is known. */
  ferries?:Ferries
  /** Those who climb to the altar. */
  pilgrims?:Pilgrims
  /** What they look like. */
  style:SoulStyle='mixed'
  dress(style:unknown){if(SOUL_STYLES.includes(style as SoulStyle))this.style=style as SoulStyle}
  lookOf({look}:{look:number}):Look{return this.style==='mixed'?LOOKS[look%LOOKS.length]:this.style}
  /** How many the viewer wants. Those who stay keep their homes; others come or leave in light. */
  populate(crowd:number,scale:number){
    const clean=(v:number,[a,b]:readonly [number,number])=>Number.isFinite(v)?max(a,min(b,v)):1
    this.crowd=clean(crowd,CROWD);this.scale=clean(scale,SCALE)
  }
  constructor(private random:()=>number=Math.random){this.trades=new Trades(random);this.homage=new Homage(random)}

  /** A dry and level spot near a point, on the same piece of land. */
  private spot(world:World,x:number,z:number,reach=2):[number,number]|undefined{
    const {place}=world,y=place.surface(x,z)
    for(let i=0;i<24;i++){
      const a=this.random()*PI*2,r=reach*Math.sqrt(this.random()),u=x+cos(a)*r,v=z+sin(a)*r
      if(this.stands(world,u,v)&&abs(place.surface(u,v)-y)<2.6)return [u,v]
    }
  }
  /** Dry ground, or ice that holds. */
  stands({place,seasons}:World,x:number,z:number){return place.reaches(x,z)&&(!place.wet(x,z)||seasons.ice>.5&&seasons.iced(x,z))&&place.footing(x,z,.35)}
  /** Whether small feet can walk straight from one point to another. */
  open(world:World,x:number,z:number,u:number,v:number){const n=Math.ceil(hypot(u-x,v-z)/.35);for(let i=1;i<n;i++)if(!this.stands(world,x+(u-x)*i/n,z+(v-z)*i/n))return false;return true}
  /** Great fires that burn at some of the homes in winter, for everybody around. */
  private bonfires:Haunt[]=[]
  private warm(world:World){
    const {seasons,place}=world,cold=seasons.now.winter*min(1,seasons.snow*2)
    if(cold<.35){this.bonfires=[];return}
    if(!this.bonfires.length&&cold>.5)for(let i=2;i<this.troops.length;i+=5){
      const at=this.spot(world,...this.homes[i],3)
      if(at&&!place.wet(...at)&&[0,1,2,3,4,5].filter(k=>this.stands(world,at[0]+cos(k*PI/3)*1.2,at[1]+sin(k*PI/3)*1.2)).length>4)this.bonfires.push({kind:'hearth',x:at[0],z:at[1],r:.45,y:place.surface(...at),top:.3,yaw:0})
    }
    for(const h of this.bonfires)this.trades.keep(h.x,h.y,h.z,cold)
  }
  /** How many troops are at work or at play around a place. */
  private company(troop:Troop,x:number,z:number,far=8){return this.troops.filter(t=>t!==troop&&hypot(t.x-x,t.z-z)<far).length}
  /** A troop appears at its home. */
  private settle(world:World,troop:Troop){
    const {home}=troop
    this.leave(troop);this.quit(troop);troop.last=undefined;troop.base=undefined;troop.grace=0;troop.shown=0
    Object.assign(troop,{x:home[0],z:home[1],game:'rest',until:world.time+1+this.random()*2.5,gone:false,calm:0})
    for(const s of troop.spirits){const near=this.spot(world,...home,2)??home;Object.assign(s,{x:near[0],z:near[1],y:world.place.surface(near[0],near[1]),vx:0,vz:0,shy:0,bow:0,sit:0,glide:0})}
  }
  /** Put the tools away. */
  quit(t:Troop){t.last=t.post??t.last;t.post=t.act=undefined;for(const s of t.spirits){s.stage=s.seatAt=undefined;s.goal=s.face=s.lamp=undefined;s.tool=0;s.task=0;s.bite=0}}
  /** Look for homes all over the land: each one as far as possible from all before it, and rather in the open. */
  private explore(world:World){
    const {place}=world,wide=place.radius*1.12,all=1500,meadows:{at:[number,number];hidden:number;far:number}[]=[]
    // One point stands for an equal share of the map, so their number tells how much land there is.
    for(let i=0;i<all;i++){const a=i*2.39996,r=wide*Math.sqrt((i+.5)/all),x=cos(a)*r,z=sin(a)*r;if(this.stands(world,x,z))meadows.push({at:[x,z],hidden:min(2,covered(world,x,z,OPENING,.6)),far:16})}
    this.many=max(30,min(SPIRITS,Math.round(meadows.length/all*PI*wide*wide/ROOM)))
    // Two troops live at the foot of the mountain with the altar.
    this.pilgrims=new Pilgrims(place)
    const {foot}=this.pilgrims
    for(let n=0;n<SPIRITS&&meadows.length;n++){
      const by=foot&&n<2?meadows.filter(m=>m.far>3&&hypot(m.at[0]-foot[0],m.at[1]-foot[1])<9):[]
      const next=by.length?by.reduce((a,b)=>hypot(b.at[0]-foot![0],b.at[1]-foot![1])<hypot(a.at[0]-foot![0],a.at[1]-foot![1])?b:a):meadows.reduce((a,b)=>b.far-b.hidden*.7>a.far-a.hidden*.7?b:a),[x,z]=next.at
      if(next.far<1.6)break
      this.homes.push(next.at)
      for(const m of meadows)m.far=min(m.far,hypot(m.at[0]-x,m.at[1]-z))
    }
    this.ferries=new Ferries(place,this.homes,seeded(place.region.seed))
  }
  private many=0
  /** Keeps as many spirits as the viewer wants. Who lives at a home depends on nothing but the map. */
  private people(world:World){
    if(!this.homes.length)this.explore(world)
    const want=Math.round(this.many*this.crowd),{troops,homes}=this
    let n=0
    for(const t of troops){t.leaves=n>=want;n+=t.spirits.length}
    for(let i=troops.length;n<want&&i<homes.length;i++){
      const random=seeded((world.place.region.seed*97+i)*7919);random();const size=1+floor(random()*3.4)
      const troop:Troop={spirits:Array.from({length:size},()=>{const kind=[0,0,0,1,2,3][floor(random()*6)];return {x:0,z:0,y:0,vx:0,vz:0,yaw:random()*6,step:random()*6,pace:0,hop:0,bow:0,kind,robe:floor(random()*5),ember:random()<.6,size:(kind===3?.46:.62)+random()*.1,shy:0,wait:random()*2,offset:random()*PI*2,sit:0,tool:0,glide:0,task:0,bite:0}}),
        game:'rest',until:0,x:0,z:0,look:i%LOOKS.length,home:homes[i],chaser:0,shown:0,gone:false,calm:0,grace:0,phase:random()}
      this.settle(world,troop);troops.push(troop);n+=size
      if(!i&&world.time<9&&this.keeper(troop)&&this.pilgrims!.room(troops,troop))this.pilgrims!.begin(world,troops,troop,true)
    }
  }
  /** What the map has now, for the panel and the tests. */
  get number(){return this.troops.reduce((n,t)=>n+(t.leaves?0:t.spirits.length),0)}
  private hatch(world:World,wait:number):Swarm{
    const {random}=this,a=random()*PI*2,r=world.place.radius*.88*Math.sqrt(random()),x=cos(a)*r,z=sin(a)*r
    return {x,z,vx:0,vz:0,tx:x,tz:z,r:1.3+random()*2.1,age:0,life:26+random()*26,seed:random()*90,n:6+floor(random()*8),wait}
  }
  update(world:World,dt:number,landed:readonly {at:Vec3;foe:number;user:number}[]){
    const {vfx}=this,{stage}=world.effects
    for(const v of [vfx,this.halo]){v.begin(world.time);v.right=stage.vfx.right;v.up=stage.vfx.up;v.eye=stage.vfx.eye}
    this.dark=this.night(world)
    this.people(world)
    if(!this.swarms.length){const swarms=max(3,min(7,Math.round(world.place.radius/5)));for(let i=0;i<swarms;i++)this.swarms.push(this.hatch(world,i*2.5))}
    this.giants=world.creatures.map(c=>{const [x,y,z]=c.center;return {x,y:c.centered?y-c.height*.5:-99,z,room:c.radius+.8}})
    this.homage.update(world,dt,this.troops)
    for(const t of this.troops)this.play(world,t,dt,landed)
    // The last ones of the list go first, so the homes that are left stay evenly spread.
    while(this.troops.length&&this.troops[this.troops.length-1].leaves&&this.troops[this.troops.length-1].shown<.03)this.leave(this.troops.pop()!)
    this.pilgrims!.shine(world,this.troops)
    this.warm(world);this.trades.update(world,dt,vfx);this.ferries!.update(world,dt)
    this.drift(world,dt)
    this.glow(world,dt,landed)
  }

  // ---- Spirits ----
  /** Something to do right here, where the map itself offers nothing: a picnic around a lamp, flowers, a bank, a tree. */
  private invent(world:World,t:Troop):Haunt|undefined{
    const {random}=this,{place}=world,at=this.spot(world,t.x,t.z,4.5)
    if(!at)return
    const make=(kind:HauntKind,x:number,z:number,r:number,top=1):Haunt=>({kind,x,z,r,y:place.surface(x,z),top,yaw:0}),taken=(x:number,z:number)=>this.troops.some(o=>o!==t&&o.post&&hypot(o.post.x-x,o.post.z-z)<2.4)
    const roll=random(),{season}=world.seasons
    // Where a pond is frozen they skate on it.
    if(season==='winter'&&world.seasons.ice>.6&&random()<.6)for(let i=0;i<60;i++){
      const a=random()*PI*2,r=2+10*Math.sqrt(random()),x=t.x+cos(a)*r,z=t.z+sin(a)*r,on=(d:number)=>[0,1,2,3,4,5,6,7].every(k=>place.wet(x+cos(k*PI/4)*d,z+sin(k*PI/4)*d)&&this.stands(world,x+cos(k*PI/4)*d,z+sin(k*PI/4)*d))
      if(on(.3)&&on(1.3)&&!taken(x,z)&&this.open(world,t.x,t.z,x,z)&&abs(place.surface(x,z)-place.surface(t.x,t.z))<2.6)return make('ice',x,z,1.7)
    }
    // Under blossoms in spring, below red leaves in autumn.
    if((season==='spring'||season==='autumn')&&random()<.4){const o=place.obstacles.find(o=>!o.aloft&&o.top>=2&&o.top<9&&o.r<1.5&&hypot(o.x-t.x,o.z-t.z)<8&&place.isleAt(o.x,o.z)===place.isleAt(t.x,t.z)&&!taken(o.x,o.z));if(o)return make('tree',o.x,o.z,o.r,o.top)}
    if(roll<(season==='winter'?.16:.4))for(let i=0;i<26;i++){const a=random()*PI*2,r=7*Math.sqrt(random()),x=t.x+cos(a)*r,z=t.z+sin(a)*r;if(this.stands(world,x,z)&&this.bank(world,x,z)!==undefined&&!taken(x,z)&&abs(place.surface(x,z)-place.surface(t.x,t.z))<2.6)return make('shore',x,z,.5)}
    if(roll<.54&&!taken(...at)&&[[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]].every(([u,v])=>this.stands(world,at[0]+u,at[1]+v)))return make('field',at[0],at[1],1.9)
    if(roll<.66&&season!=='winter'){const o=place.obstacles.find(o=>!o.aloft&&o.top>=2&&o.top<9&&o.r<1.5&&hypot(o.x-t.x,o.z-t.z)<6&&place.isleAt(o.x,o.z)===place.isleAt(t.x,t.z)&&!taken(o.x,o.z));if(o)return make('tree',o.x,o.z,o.r,o.top)}
    if(taken(...at))return
    return roll<.78?make('garden',at[0],at[1],1.7):make('open',at[0],at[1],.35)
  }
  private next(world:World,t:Troop){
    const {random}=this,resting=world.creatures.filter(c=>!c.passage&&!c.focus&&c.pace<.2&&hypot(c.center[0]-t.x,c.center[2]-t.z)<13)
    t.pet=undefined
    if(t.post)this.quit(t)
    // Guests go home after a while, and some set out to see another part of the map.
    const back=!!t.base&&world.time>t.abroad!
    if((back||!t.base&&random()<.34)&&(random()<.5?this.embark(world,t)||this.cross(world,t):this.cross(world,t)||this.embark(world,t)))return
    // Those who live at the foot of the mountain climb to the altar most of the time, and neighbours come along.
    if(!t.base&&random()<(this.keeper(t)?.8:this.keeper(t,17)?.2:0)&&this.climb(world,t))return
    // After dark, and now and then by day, they let paper lanterns fly.
    if(random()<.13+.2*this.night(world)&&this.kindle(world,t))return
    if(random()<.78&&this.approach(world,t))return
    let roll=random()
    if(roll<.3&&!resting.length)roll=1
    if(roll<.3){t.game='visit';t.pet=resting[floor(random()*resting.length)].id;t.until=world.time+9+random()*6}
    else if(roll<.52){t.game='tag';t.chaser=floor(random()*t.spirits.length);t.until=world.time+8+random()*7}
    else if(roll<.66&&t.spirits.length>2){t.game='ring';t.until=world.time+7+random()*5}
    else if(roll<.74){t.game='rest';t.until=world.time+4+random()*4}
    else{
      let to:[number,number]|undefined,least=1/0
      for(let i=0;i<4;i++){const p=this.spot(world,...t.base??t.home,STRAY),cost=p?covered(world,...p)+this.company(t,...p,6):1/0;if(cost<least){least=cost;to=p}}
      t.game='stroll';t.until=world.time+11
      if(to)[t.x,t.z]=to
    }
  }
  private dark=0
  private night(world:World){const {place}=world;return place.region.cycle?world.skies.dim(place.dusk(world.time)):.4}
  /** Lanterns on their way, and those that are still held. */
  get aglow(){return this.lanterns.length+this.troops.reduce((n,t)=>n+t.spirits.filter(s=>s.lamp!==undefined).length,0)}
  /** Everybody of a troop lights a paper lantern. They stand in a circle, or along the bank when there is water. */
  private kindle(world:World,t:Troop,most:number=LANTERNS[0]){
    const {random}=this
    if(this.aglow+t.spirits.length>most)return false
    this.quit(t);t.game='lanterns';t.pet=undefined;t.until=world.time+13
    // Under open sky, where the viewer sees them go up.
    let least=covered(world,t.x,t.z)
    for(let i=0;i<10&&least>0;i++){const p=this.spot(world,t.x,t.z,5),cost=p?covered(world,...p):1/0;if(cost<least){least=cost;[t.x,t.z]=p!}}
    for(const s of t.spirits)s.lamp=-.25-random()*.5
    return true
  }
  /** A night of lanterns: troops all over the island light theirs, those far away as well. */
  festoon(world:World,most:number){
    const all=this.troops.filter(t=>!t.gone&&!t.leaves&&t.shown>.7&&t.game!=='lanterns'&&!t.awe&&t.spirits.every(s=>!s.aloft&&s.shy<=0)),{random}=this
    for(let i=all.length-1;i>0;i--){const k=floor(random()*(i+1));[all[i],all[k]]=[all[k],all[i]]}
    for(const t of all)if(!this.kindle(world,t,most))break
  }
  /** Terapagos comes: first they all look up at what comes down, and when it is there they bow, and lanterns rise everywhere. */
  marvel(world:World,at:Vec3,there:boolean,life=5.4){this.homage.gaze(this.troops,at,60,life,there?{bows:true,lamps:2,wait:1/13}:{})}
  /** The bell rings: they stop and bow towards it, and then, if something was finished, their lanterns go up everywhere. */
  hark(world:World,lanterns=true){
    // Those in the picture light theirs first, because there are not lanterns for everybody.
    const seen=(t:Troop)=>Number(!!world.frame&&free(world.frame.at([t.x,world.place.surface(t.x,t.z)+.5,t.z]))),shown=[...this.troops].filter(t=>!t.gone).sort((a,b)=>seen(b)-seen(a))
    for(const t of shown){t.hush=2.6+this.random()*.8;if(lanterns&&t.game!=='lanterns')this.kindle(world,t,LANTERNS[1])}
  }
  private free(world:World,s:Spirit,water?:[number,number]){
    const {random}=this,size=s.size*grown(world),ahead=.3*size,[x,z]=water??[s.x+sin(s.yaw)*ahead,s.z+cos(s.yaw)*ahead]
    this.lanterns.push({x,z,y:water?world.place.surface(x,z)+.03:s.y+1.12*size,vx:water?sin(s.yaw)*.28:0,vz:water?cos(s.yaw)*.28:0,yaw:random()*6,water:!!water,age:0,life:water?34+random()*16:22+random()*10,size:.9+random()*.25,seed:random()*90,tone:floor(random()*4)})
    if(water)world.ripple([x,world.place.surface(x,z)+.06,z],.08,.9,.6,1.8)
  }
  /** Lanterns rise with the warm air and sway, or drift along on the water. */
  private drift(world:World,dt:number){
    const {vfx,lanterns}=this,{place,time}=world,grow=grown(world),wind=[.16+.1*sin(time*.07),.1*cos(time*.05)]
    for(const b of world.haunts.boats)if(b.shown>.9&&this.random()<dt*(.012+.04*this.night(world))&&this.aglow<LANTERNS[0]){
      const x=b.x-sin(b.yaw)*1.5*grow,z=b.z-cos(b.yaw)*1.5*grow
      if(swims(place,x,z))this.lanterns.push({x,z,y:place.surface(x,z)+.03,vx:0,vz:0,yaw:b.yaw,water:true,age:0,life:34,size:1,seed:this.random()*90,tone:floor(this.random()*4)})
    }
    for(let i=lanterns.length-1;i>=0;i--){
      const l=lanterns[i],k=l.size*grow;l.age+=dt
      if(l.age>l.life){lanterns.splice(i,1);continue}
      const ease=1-exp(-dt*.6)
      if(l.water){
        // It keeps to the water, and turns away from the bank.
        const a=l.seed+time*.05,wx=cos(a)*.2+wind[0]*.4,wz=sin(a*1.3)*.2+wind[1]*.4
        l.vx+=(wx-l.vx)*ease;l.vz+=(wz-l.vz)*ease
        const x=l.x+l.vx*dt,z=l.z+l.vz*dt
        if(swims(place,x,z)){l.x=x;l.z=z}else{l.vx*=-.6;l.vz*=-.6;l.seed+=1.3}
        l.y=place.surface(l.x,l.z)+.03+.02*sin(time*1.4+l.seed)
      }else{
        l.vx+=(wind[0]+.16*sin(time*.5+l.seed)-l.vx)*ease;l.vz+=(wind[1]+.16*cos(time*.43+l.seed*2)-l.vz)*ease
        l.x+=l.vx*dt;l.z+=l.vz*dt;l.y+=dt*(.16+.62*ramp(l.age,0,4))
      }
      l.yaw+=dt*.12*sin(time*.3+l.seed)
      const show=lit(l),flick=.88+.12*sin(time*4+l.seed*3)
      if(l.water)vfx.card([l.x,l.y+.02,l.z],.75*k,[1,.66,.32],.34*show*flick,CARD.glow,{flat:true})
      vfx.card([l.x,l.y+.3*k,l.z],(l.water?.5:.7)*k,[1,.68,.34],(l.water?.42:.5)*show*flick,CARD.glow)
    }
  }
  /** Water right in front of a spot on the bank: which way to look at it. */
  private bank({place}:World,x:number,z:number){for(let k=0;k<8;k++){const a=k*PI/4;if(place.wet(x+sin(a)*.8,z+cos(a)*.8)&&place.wet(x+sin(a)*1.5,z+cos(a)*1.5)&&place.surface(x,z)-place.surface(x+sin(a)*.8,z+cos(a)*.8)<.8)return a}}
  /** Go to work at a place nearby where no other troop is, each on a spot of its own. */
  private approach(world:World,t:Troop){
    const {random}=this,own=this.invent(world,t),base=t.base??t.home,{season,snow}=world.seasons,open=[...this.bonfires,...world.haunts.list].filter(h=>actsOf(h.kind,season,snow).length&&(h.kind!=='tree'||season!=='winter'&&season!=='autumn'||random()<(season==='winter'?.2:.45))&&h!==t.last&&hypot(h.x-base[0],h.z-base[1])<h.r+STRAY+2&&world.place.isleAt(h.x,h.z)===world.place.isleAt(...base)&&!this.troops.some(o=>o!==t&&o.post===h)).sort((a,b)=>hypot(a.x-t.x,a.z-t.z)-hypot(b.x-t.x,b.z-t.z)+(random()-.5)*8+(covered(world,a.x,a.z)-covered(world,b.x,b.z))*2)
    for(const h of [...open.slice(0,2),...own&&actsOf(own.kind,season,snow).length?[own]:[]]){
      const act=t.act=this.trades.choose(h,t,this.night(world),covered(world,h.x,h.z)<1,season,snow),taken:[number,number,number?][]=[]
      for(const s of t.spirits){const spot=this.place(world,h,act,s,taken,atan2(t.z-h.z,t.x-h.x));if(spot)taken.push(spot)}
      if(taken.length<t.spirits.length)continue
      t.spirits.forEach((s,i)=>{const [x,z,face]=taken[i];s.goal=[x,z];s.face=face;s.task=random()*2;s.bite=0})
      t.game='work';t.post=h;t.until=world.time+(act==='camp'||act==='cairn'||act==='snowman'?48:act==='rake'?36:act==='farm'?38:24)+random()*14;this.trades.begin(t)
      t.x=taken.reduce((n,p)=>n+p[0],0)/taken.length;t.z=taken.reduce((n,p)=>n+p[1],0)/taken.length
      return true
    }
    t.act=undefined
    return false
  }
  /** A spot to work at, close to the spirit and on its level. */
  private place(world:World,h:Haunt,act:Act,s:Spirit,taken:readonly (readonly [number,number,number?])[],from:number):[number,number,number?]|undefined{
    const {random}=this,{place}=world,job=JOB[act],inside=h.kind==='field'||h.kind==='garden'||job.skate
    let best:[number,number,number?]|undefined,least=1/0
    for(let i=0;i<22;i++){
      const a=inside||job.roam||h.kind==='shore'?random()*PI*2:from+(random()-.5)*(2.2+i*.12)
      const d=inside?h.r*.92*Math.sqrt(random()):h.kind==='shore'?.3+random()*3.4:h.kind==='hearth'||h.kind==='open'?h.r+(job.ring??.75)+random()*.5:h.r+.8+random()*(job.roam?1.6:2.2)
      const x=h.x+cos(a)*d,z=h.z+sin(a)*d,near=hypot(x-s.x,z-s.z)*(job.roam?.4:1)+abs(place.surface(x,z)-s.y)*8
      if(near>=least||near>24||taken.some(p=>hypot(p[0]-x,p[1]-z)<.7)||!this.stands(world,x,z))continue
      const face=h.kind==='shore'?this.bank(world,x,z):undefined
      if(h.kind==='shore'&&face===undefined)continue
      // Where the viewer can see them, if there is a choice.
      const cost=near+covered(world,x,z)*5
      if(cost<least){least=cost;best=[x,z,face]}
    }
    return best
  }
  /** Where the pets are in this frame. */
  private giants:{x:number;y:number;z:number;room:number}[]=[]
  // ---- Journeys ----
  /** Everybody looks for a way to a point on foot: around houses, along terraces and up the stairs. */
  lead(world:World,t:Troop,x:number,z:number){
    const net=world.place.trails(.5,0),ways=t.spirits.map(s=>net.route(s.x,s.z,x,z,420)?.map(p=>[p.x,p.z] as [number,number]))
    if(ways.some(w=>!w||hypot(w[w.length-1][0]-x,w[w.length-1][1]-z)>1.6))return false
    t.spirits.forEach((s,i)=>{s.way=ways[i]});return true
  }
  /** Go to the landing of a ferry nearby, if nobody else waits for it. */
  private embark(world:World,t:Troop){
    const base=t.base??t.home,at=this.ferries!.near(world.place,...base)
    if(!at||this.troops.some(o=>o!==t&&o.trip?.ferry===at.ferry&&o.trip.side===at.side))return false
    const [x,,z]=at.ferry.docks[at.side]
    this.quit(t)
    if(!this.lead(world,t,x,z))return false
    for(const s of t.spirits)s.goal=this.spot(world,x,z,1.5*grown(world))??[x,z]
    t.pet=undefined;t.game='travel';t.trip={...at,state:'queue'};t.until=world.time+100
    return true
  }
  private keeper(t:Troop,near=9.5){const foot=this.pilgrims?.foot;return !!foot&&hypot(t.home[0]-foot[0],t.home[1]-foot[1])<near}
  /** Go up to the altar, if there is room to kneel. */
  private climb(world:World,t:Troop){
    const {foot}=this.pilgrims!
    if(!foot||!this.pilgrims!.room(this.troops,t))return false
    this.quit(t)
    if(!this.lead(world,t,...foot))return false
    this.pilgrims!.begin(world,this.troops,t);return true
  }
  /** Walk over a bridge nearby, with a stop in the middle to look at the water. */
  private cross(world:World,t:Troop){
    const {place}=world,base=t.base??t.home
    for(const b of place.bridges)for(const [a,c] of [[b.from,b.to],[b.to,b.from]] as const){
      if(hypot(a[0]-base[0],a[2]-base[1])>STRAY+3||this.troops.some(o=>o.span&&hypot(o.span.path[1][0]-a[0],o.span.path[1][2]-a[2])+hypot(o.span.path[1][0]-c[0],o.span.path[1][2]-c[2])<hypot(a[0]-c[0],a[2]-c[2])+.5))continue
      const from=this.foot(world,a,c),to=this.foot(world,c,a)
      if(!from||!to||place.isleAt(...from)!==place.isleAt(...base))continue
      this.quit(t)
      if(!this.lead(world,t,...from))continue
      const n=14,path:Vec3[]=[[from[0],place.surface(...from),from[1]]]
      for(let i=0;i<=n;i++){const u=i/n;const x=a[0]+(c[0]-a[0])*u,z=a[2]+(c[2]-a[2])*u;path.push([x,max(place.surface(x,z),a[1]+(c[1]-a[1])*u+b.hump*sin(u*PI)+.06),z])}
      path.push([to[0],place.surface(...to),to[1]])
      t.pet=undefined;t.game='cross';t.span={path,from,to};t.until=world.time+46
      return true
    }
    return false
  }
  /** Solid ground at the end of a bridge. */
  private foot(world:World,a:Vec3,c:Vec3):[number,number]|undefined{
    const l=hypot(a[0]-c[0],a[2]-c[2])||1,u=(a[0]-c[0])/l,v=(a[2]-c[2])/l
    for(let d=.4;d<2.6;d+=.4)for(const w of [0,.7,-.7,1.5,-1.5]){const x=a[0]+u*d-v*w,z=a[2]+v*d+u*w;if(this.stands(world,x,z)&&abs(world.place.surface(x,z)-a[1])<1.1)return [x,z]}
  }
  /** Give up a journey. */
  private leave(t:Troop){
    if(t.trip&&t.trip.state!=='queue')t.trip.ferry.crew=[]
    t.trip=t.span=t.climb=undefined
    for(const s of t.spirits){s.rite=s.along=s.gaze=s.way=s.landing=undefined;s.over=s.aloft=false}
  }
  /** They are on the other side now. Far from home they stay for a while as guests. */
  private arrive(world:World,t:Troop,x:number,z:number){
    this.leave(t)
    const home=hypot(x-t.home[0],z-t.home[1])<STRAY+4&&world.place.isleAt(x,z)===world.place.isleAt(...t.home)
    t.base=home?undefined:[x,z];t.abroad=world.time+55+this.random()*60;[t.x,t.z]=[x,z];t.game='rest';t.until=world.time+1.5+this.random()*2
  }
  /** Get on when the ferry is there, and get off on the other side. */
  private journey(world:World,t:Troop){
    const {trip,span}=t
    if(span&&t.spirits.every(s=>s.over&&!s.aloft)){this.arrive(world,t,...span.to);return}
    if(t.climb&&t.spirits.every(s=>s.over&&!s.aloft)){this.arrive(world,t,...this.pilgrims!.foot!);return}
    if(!trip)return
    const {ferry,side}=trip,[x,,z]=ferry.docks[side],size=grown(world)
    if(trip.state==='queue'){
      if(!t.hush&&this.ferries!.boards(ferry,side,t.spirits.length)&&t.spirits.every(s=>hypot(s.x-x,s.z-z)<2.1*size+.4&&s.shy<=0)){trip.state='ride';ferry.crew=[...t.spirits];for(const s of t.spirits){s.aloft=true;s.hop=1}}
    }else if(trip.state==='land'){
      if(t.spirits.every(s=>!s.landing)){const [u,,w]=ferry.docks[ferry.side];this.arrive(world,t,u,w)}
    }else if(!ferry.flying&&ferry.side!==side){
      const [u,,w]=ferry.docks[ferry.side]
      trip.state='land';for(const s of t.spirits){s.landing=this.spot(world,u,w,1.9*size)??[u,w];s.hop=1}
    }
  }
  /** One frame on a bridge or in the ferry. */
  private carry(world:World,t:Troop,s:Spirit,i:number,dt:number){
    if(s.rite){this.pilgrims!.carry(world,t,s,i,dt,s.size*grown(world));return}
    const {time}=world,ease=1-exp(-dt*4),{trip,span}=t
    s.vx=s.vz=0;s.shy=0;s.glide=0;s.hop=max(0,s.hop-dt*1.9);s.bow+=((t.hush?.7:0)-s.bow)*ease
    if(trip){
      // One step on board, one step on land: quick, but never a jump from place to place.
      const f=trip.ferry,to=s.landing,at:Vec3=to?[to[0],world.place.surface(...to),to[1]]:this.ferries!.seat(f,i,grown(world)),d=hypot(at[0]-s.x,at[1]-s.y,at[2]-s.z),k=min(1,(f.flying?7:2.6)*dt/(d||1))
      s.x+=(at[0]-s.x)*k;s.y+=(at[1]-s.y)*k;s.z+=(at[2]-s.z)*k;s.pace=d>.1&&!f.flying?1:0;s.step+=s.pace*dt*5
      if(to){s.sit*=1-ease;s.yaw=atan2(to[0]-f.at[0],to[1]-f.at[2]);if(d<.06)s.landing=undefined;return}
      s.sit+=(.55-s.sit)*ease;s.yaw=f.yaw+(i&1?1:-1)*(.8+.5*sin(time*.4+s.offset));return
    }
    if(!span||s.along===undefined){s.aloft=false;return}
    const {path}=span,all=path.length-1
    let left=s.along,k=0,l=1
    for(;k<all;k++){l=hypot(path[k+1][0]-path[k][0],path[k+1][2]-path[k][2])||.01;if(left<=l)break;left-=l}
    if(k>=all){
      // The last step brings it down on solid ground.
      const [x,y,z]=path[all];s.x+=(x-s.x)*ease;s.z+=(z-s.z)*ease;s.y+=(y-s.y)*ease;s.pace*=1-ease
      if(hypot(x-s.x,z-s.z)<.04){s.along=undefined;s.aloft=false;s.over=true}
      return
    }
    const u=left/l,[a,b]=[path[k],path[k+1]],w=(i&1?.34:-.34)*min(1,k,all-1-k),nx=(b[2]-a[2])/l,nz=-(b[0]-a[0])/l,looks=k===floor(all/2)&&(s.gaze??0)>0&&!t.hush
    if(looks)s.gaze!-=dt
    const go=looks||t.hush?0:1
    s.along+=dt*go;s.pace+=(go-s.pace)*ease;s.step+=s.pace*dt*5;s.sit*=1-ease
    s.x+=(a[0]+(b[0]-a[0])*u+nx*w-s.x)*ease;s.z+=(a[2]+(b[2]-a[2])*u+nz*w-s.z)*ease;s.y+=(max(a[1]+(b[1]-a[1])*u,world.place.surface(s.x,s.z))-s.y)*(1-exp(-dt*12))
    const want=looks?atan2(nx*w,nz*w):atan2(b[0]-a[0],b[2]-a[2]),off=((want-s.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI;s.yaw+=off*ease
    // Petals for the water.
    if(looks&&this.random()<dt*.8)world.effects.stage.spark([s.x+sin(s.yaw)*.4,s.y+.6,s.z+cos(s.yaw)*.4],[sin(s.yaw)*.5,.3,cos(s.yaw)*.5],[1,.74,.86],.07,1.7,-.9)
  }
  /** What a spirit does right now, in words. */
  say(world:World,s:Spirit){
    const t=this.troops.find(t=>t.spirits.includes(s))
    if(!t)return 'A spirit rows across the water.'
    const pet=world.find(t.pet)?.name
    return 'A spirit '+(t.hush?'listens to the bell':t.awe&&t.awe.t>0?(s.bow>.15?'bows to ':'looks up at ')+(world.find(t.awe.id)?.name??'the light'):t.game==='near'&&pet?'keeps '+pet+' company':t.trip?t.trip.state==='ride'?'sails in the cloud boat':'waits for the cloud boat':t.span?'crosses the bridge':t.climb?s.rite==='pray'?'prays at the altar below the bell':s.rite==='up'?'climbs to the altar':s.over||s.rite?'comes back from the altar':'is on its way to the altar':t.game==='work'&&t.act?t.act==='farm'?['hoes the field','plants rice','waters the seedlings','harvests ripe rice'][s.stage??0]:JOB[t.act].says:t.game==='tag'?'plays tag':t.game==='ring'?'dances in a ring':t.game==='lanterns'?'lets a paper lantern fly':t.game==='visit'?'looks up at '+(pet??'a legend'):t.game==='stroll'?'goes for a walk':'takes a rest')+'.'
  }
  private play(world:World,t:Troop,dt:number,landed:readonly {at:Vec3;foe:number;user:number}[]){
    const {time,place}=world,{random}=this
    t.shown+=((t.gone||t.leaves?0:1)-t.shown)*(1-exp(-dt*1.6))
    if(t.gone&&!t.leaves&&t.shown<.03)this.settle(world,t)
    // A blow nearby scatters them. They hide, and come back when it is quiet.
    for(const l of landed)for(const s of t.spirits){const d=hypot(s.x-l.at[0],s.z-l.at[2]);if(d<3.5+2*l.foe+l.user){s.shy=2.2+random();s.yaw=atan2(s.x-l.at[0],s.z-l.at[2])+(random()-.5)*.6}}
    // They run from a hole in the land, too.
    for(const s of t.spirits){const out=world.rift.flee(s.x,s.z);if(out){s.shy=max(s.shy,1.2);s.yaw=atan2(out[0],out[1])+.4*sin(s.offset)}}
    t.hush=max(0,(t.hush??0)-dt)
    if(time>t.until&&!t.spirits.some(s=>s.aloft)){
      // Whoever did not get over in time gives up. Half a troop on each side starts again at home.
      if(t.game==='cross'&&t.spirits.some(s=>s.over))t.gone=true
      this.leave(t);if(!t.gone)this.next(world,t)
    }
    this.journey(world,t)
    const pet=world.find(t.pet)
    if(pet)[t.x,t.z]=[pet.center[0],pet.center[2]]
    const post=t.game==='work'?t.post:undefined,job=post&&JOB[t.act!],guest=post&&world.haunts.guest(world,post)
    let stuck=0,here=0
    for(const [i,s] of t.spirits.entries()){
      if(s.aloft){this.carry(world,t,s,i,dt);this.light(world,s,t);continue}
      let gx=s.x,gz=s.z,pace=0
      const a=i/t.spirits.length*PI*2+s.offset*.2
      if((t.hush||t.awe&&t.awe.t>0)&&s.shy<=0){/* It stands still and listens, or looks. */}
      else if(s.shy>0){s.shy-=dt;gx=s.x+sin(s.yaw)*3;gz=s.z+cos(s.yaw)*3;pace=2.4}
      else if(s.lamp!==undefined&&t.game!=='lanterns'){/* It holds a lantern for somebody who has gone by. */}
      // On tiptoe: a few quick steps, a pause, and a few more.
      else if(t.game==='near'&&!s.way?.length){if(s.goal&&s.wait>s.offset*.35){[gx,gz]=s.goal;pace=hypot(gx-s.x,gz-s.z)>2.4?1:.95*max(.12,sin(time*2.3+s.offset))}}
      else if(s.way?.length){[gx,gz]=s.way[0];pace=1;if(hypot(gx-s.x,gz-s.z)<.5)s.way.shift()}
      else if(t.trip&&s.goal){[gx,gz]=s.goal;pace=.95}
      else if(t.span){const [x,z]=s.over?t.span.to:t.span.from;gx=x+(s.over?cos(a)*.9:0);gz=z+(s.over?sin(a)*.9:0);pace=.95;if(!s.over&&hypot(gx-s.x,gz-s.z)<.7&&t.spirits.every(o=>o===s||o.along===undefined||o.along>1.1)){s.aloft=true;s.along=0;s.gaze=3+random()*4}}
      else if(t.climb){const [x,z]=this.pilgrims!.foot!;gx=x+(s.over?cos(a)*1.1:0);gz=z+(s.over?sin(a)*1.1:0);pace=.95;if(!s.over)this.pilgrims!.enter(t,s,i,s.size*grown(world))}
      else if(t.game==='tag'&&t.spirits.length>1){
        const it=t.spirits[t.chaser%t.spirits.length]
        if(s===it){
          const prey=t.spirits.filter(o=>o!==s).reduce((p,o)=>hypot(o.x-s.x,o.z-s.z)<hypot(p.x-s.x,p.z-s.z)?o:p);gx=prey.x;gz=prey.z;pace=1.75
          if(hypot(prey.x-s.x,prey.z-s.z)<.62&&s.wait>.6){t.chaser=t.spirits.indexOf(prey);prey.hop=1;prey.wait=0}
        }else{
          // Run from the one that is after you, but not away from the meadow.
          const dx=s.x-it.x,dz=s.z-it.z,d=hypot(dx,dz)||1,home=hypot(s.x-t.x,s.z-t.z)/5,bend=sin(time*.8+s.offset)*.9
          gx=s.x+(dx-dz*bend)/d*2-(s.x-t.x)*home;gz=s.z+(dz+dx*bend)/d*2-(s.z-t.z)*home;pace=d<3.4?1.6:.45
        }
      }else if(t.game==='ring'){const turn=i/t.spirits.length*PI*2+time*.42;gx=t.x+cos(turn)*1.5;gz=t.z+sin(turn)*1.5;pace=1.1}
      else if(post&&job?.skate){const turn=(i&1?1:-1)*time*.42+i*2.1+s.offset,r=post.r*(.34+.42*((i*.618)%1));gx=post.x+cos(turn)*r;gz=post.z+sin(turn)*r;pace=1.7}
      else if(post&&s.goal){[gx,gz]=s.goal;pace=.85}
      else if(t.game==='visit'&&pet){const r=pet.radius+1.5;gx=t.x+cos(a+s.offset)*r;gz=t.z+sin(a+s.offset)*r;pace=.9}
      else if(t.game==='lanterns'){const r=.75+.16*t.spirits.length;if(s.lamp!==undefined&&s.lamp<0){gx=t.x+cos(a)*r;gz=t.z+sin(a)*r;pace=.9}}
      else if(t.game==='stroll'){gx=t.x+cos(a)*.95+sin(time*.5+s.offset)*.5;gz=t.z+sin(a)*.95+cos(time*.4+s.offset)*.5;pace=.8}
      const dx=gx-s.x,dz=gz-s.z,d=hypot(dx,dz),want=d<.22?0:min(pace,d*1.7),ease=1-exp(-dt*4.2)
      let wx=dx/(d||1)*want,wz=dz/(d||1)*want
      // Keep a little room to each other, and get out from under the feet of the great ones.
      for(const o of t.spirits)if(o!==s){const u=s.x-o.x,v=s.z-o.z,l=hypot(u,v)||1;if(l<.6){wx+=u/l*(.6-l)*2.4;wz+=v/l*(.6-l)*2.4}}
      for(const c of this.giants){if(c.y-s.y>1.4)continue;const u=s.x-c.x,v=s.z-c.z,l=hypot(u,v)||1,{room}=c;if(l<room){wx+=u/l*(room-l)*3.2;wz+=v/l*(room-l)*3.2}}
      s.vx+=(wx-s.vx)*ease;s.vz+=(wz-s.vz)*ease
      const nx=s.x+s.vx*dt,nz=s.z+s.vz*dt
      if(abs(s.vx)+abs(s.vz)<.004){/* It stands still. */}
      else if(this.stands(world,nx,nz)){s.x=nx;s.z=nz}
      else if(this.stands(world,nx,s.z)){s.x=nx;s.vz*=.5}
      else if(this.stands(world,s.x,nz)){s.z=nz;s.vx*=.5}
      else{s.vx*=.6;s.vz*=.6;if(pace&&d>.6)stuck++;if(s.shy>0)s.yaw+=1.1}
      const speed=hypot(s.vx,s.vz),temple=place.temple,look=speed>.12?atan2(s.vx,s.vz):t.hush&&temple?atan2(temple.x-s.x,temple.z-s.z):t.awe&&t.awe.t>0?atan2(t.awe.at[0]-s.x,t.awe.at[2]-s.z):s.lamp!==undefined&&t.game!=='lanterns'?s.yaw:t.game==='lanterns'?this.outward(world,t,s):post?guest&&!job?.sit?atan2(guest.center[0]-s.x,guest.center[2]-s.z):s.face??(t.act==='kite'?.6+.3*sin(time*.2):job?.roam&&post.kind!=='tree'?s.offset+(s.goal?.[0]??0)*2:atan2(post.x-s.x,post.z-s.z)):t.game==='rest'||t.game==='visit'||t.game==='near'||t.game==='ring'?atan2(t.x-s.x,t.z-s.z)+(t.game==='rest'?sin(time*.3+s.offset)*.8:0):s.yaw
      const off=((look-s.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI;s.yaw+=off*(1-exp(-dt*4.5))
      const there=!!post&&(job!.skate?hypot(s.x-post.x,s.z-post.z)<post.r:d<.55)&&s.shy<=0
      if(there&&!(t.awe&&t.awe.t>0)){here++;s.task+=dt;this.trades.work(world,t,s,i,dt,s.size*grown(world),()=>{const to=this.place(world,post!,t.act!,s,t.spirits.filter(o=>o!==s&&o.goal).map(o=>o.goal!),0);return to&&[to[0],to[1]]})}
      const sits=there&&this.trades.sits(t,s)||t.game==='near'&&!!s.goal&&hypot(s.goal[0]-s.x,s.goal[1]-s.z)<.32;s.sit+=((sits&&speed<.2?1:0)-s.sit)*(1-exp(-dt*3));s.glide+=((there&&job!.skate?1:0)-s.glide)*(1-exp(-dt*3))
      // Two slow bows to a great visitor; the rest depends on the work.
      const beat=(time*.12+s.offset*.05)%1,twice=ramp(beat,.05,.17)*(1-ramp(beat,.24,.36))+ramp(beat,.42,.54)*(1-ramp(beat,.61,.73))
      const bow=there?guest&&!sits&&!job!.skate?twice:this.trades.bow(t,s,time):t.game==='visit'&&speed<.1?.35*max(0,sin(time*.5+s.offset))**3:0
      s.bow+=((t.hush?.8*ramp(sin(min(1,(3.2-t.hush)/2.6)*PI),.1,.8):t.awe?awed(t.awe,s):t.game==='near'&&sits?-.34*max(0,sin(time*.33+s.offset))**4:bow)-s.bow)*(1-exp(-dt*4));s.pace=speed
      if(s.lamp!==undefined&&!t.hush&&s.shy<=0)this.lift(world,t,s,dt)
      s.step+=speed*dt*5*(1-s.glide);s.hop=max(0,s.hop-dt*1.9);s.wait+=dt
      s.y+=(place.surface(s.x,s.z)-s.y)*(1-exp(-dt*12))
      this.light(world,s,t)
    }
    if(post&&here)world.haunts.busy.add(post)
    this.bless(world,t,here)
    // No way on from here: fade, and appear at home again.
    t.calm=stuck>=t.spirits.length?t.calm+dt:0
    if(t.calm>4)t.gone=true
  }
  /** Which way a spirit holds its lantern: to the water if it stands at a bank, or else out of the circle. */
  private outward(world:World,t:Troop,s:Spirit){return this.bank(world,s.x,s.z)??atan2(s.x-t.x,s.z-t.z)}
  /** Light the lantern, hold it up, and let it go. */
  private lift(world:World,t:Troop,s:Spirit,dt:number){
    s.lamp!+=dt/(s.lamp!<0?4:3.4)
    if(s.lamp!<1)return
    const reach=1.1*s.size,x=s.x+sin(s.yaw)*reach,z=s.z+cos(s.yaw)*reach
    this.free(world,s,swims(world.place,x,z)?[x,z]:undefined)
    s.lamp=undefined;s.hop=max(s.hop,.6)
    // Once the last one is on its way they look after them for a while.
    if(t.game==='lanterns'&&t.spirits.every(o=>o.lamp===undefined))t.until=world.time+4.5+this.random()*2
  }
  /** The light that floats over a spirit, and the glow in which it comes and goes. The painter of the animals draws the body. */
  private light(world:World,s:Spirit,t:Troop){
    const {vfx}=this,{time}=world,size=s.size*grown(world),show=t.shown;this.trades.shine(t,s,time,size,show,vfx)
    const flick=.85+.15*sin(time*3.1+s.offset),tone=lightOf(this.lookOf(t),s.robe),{half,x,z,reach}=world.effects.view
    if(hypot(s.x-x,s.z-z)<reach*1.4+3){
      const breath=.9+.1*sin(time*1.3+s.offset);this.halo.card([s.x,s.y+.5*size,s.z],(.92+.1*breath)*size,tone,(.2+.24*this.dark)*breath*show,CARD.glow)
      // A few motes stay behind while it walks.
      if(half<16&&s.pace>.5&&this.random()<.045)world.effects.stage.spark([s.x,s.y+.25*size,s.z],[(this.random()-.5)*.2,.22,(this.random()-.5)*.2],tone,.05,1.5,0)
    }
    if(s.ember)vfx.card([s.x,s.y+embered(s,time)*size,s.z],.36*size,[1,.52,.26],.7*flick*show,CARD.glow)
    if(s.kind===1){const u=.3,w=.3;vfx.card([s.x+(cos(s.yaw)*u+sin(s.yaw)*w)*size,s.y+.36*size,s.z+(cos(s.yaw)*w-sin(s.yaw)*u)*size],.42*size,[1,.78,.4],.5*flick*show,CARD.glow)}
    const veil=show*(1-show)*4
    if(veil>.05)vfx.card([s.x,s.y+.5*size,s.z],1.1*size,[1,.93,.72],.5*veil,CARD.glow)
  }
  /** Where several of them bow, the ground answers with a slow ring of light. */
  private bless(world:World,t:Troop,here:number){
    const goal=t.game==='work'&&t.post?.kind==='shrine'?t.post:undefined
    t.grace+=((goal&&here>1?1:0)-t.grace)*.02
    if(!goal||t.grace<.03)return
    const {vfx}=this,{time,place}=world,y=place.surface(t.x,t.z)+.12
    for(let k=0;k<2;k++){const u=(time/6+k/2+t.phase)%1;vfx.card([t.x,y,t.z],.6+3.2*u,[1,.9,.6],.3*t.grace*sin(u*PI),CARD.ring,{flat:true})}
    for(let k=0;k<5;k++){const u=(time*.13+k*.2+t.phase)%1,a=k*2.4+t.phase*9;vfx.card([t.x+cos(a)*(.5+k*.26),y+u*2.3,t.z+sin(a)*(.5+k*.26)],.09,[1,.93,.66],.7*t.grace*sin(u*PI),CARD.glow)}
  }

  // ---- Fireflies ----
  private glow(world:World,dt:number,landed:readonly {at:Vec3}[]){
    const {vfx,random}=this,{time,place}=world,grow=max(1,min(2.2,world.effects.view.half/9)),hour=place.region.cycle?world.skies.dim(place.dusk(time)):.8,light=.5+.5*hour,{now}=world.seasons,many=1-.75*now.winter+.35*now.summer
    for(const [i,s] of this.swarms.entries()){
      if(s.wait>0){s.wait-=dt;continue}
      if((s.age+=dt)>s.life){this.swarms[i]=this.hatch(world,2+random()*9);continue}
      if(hypot(s.tx-s.x,s.tz-s.z)<1){const a=random()*PI*2,d=3+random()*8,k=min(1,place.radius*.9/(hypot(s.x+cos(a)*d,s.z+sin(a)*d)||1));s.tx=(s.x+cos(a)*d)*k;s.tz=(s.z+sin(a)*d)*k}
      const dx=s.tx-s.x,dz=s.tz-s.z,d=hypot(dx,dz)||1,ease=1-exp(-dt*.7)
      s.vx+=(dx/d*.55-s.vx)*ease;s.vz+=(dz/d*.55-s.vz)*ease
      for(const l of landed){const u=s.x-l.at[0],v=s.z-l.at[2],far=hypot(u,v)||1;if(far<7){s.vx+=u/far*2.4;s.vz+=v/far*2.4;s.tx=s.x+u/far*5;s.tz=s.z+v/far*5}}
      s.x+=s.vx*dt;s.z+=s.vz*dt
      const show=ramp(s.age,0,4)*(1-ramp(s.age,s.life-5,s.life))*light
      for(let j=0;j<s.n*many*world.wayside.density;j++){
        // Every one goes its own way within the swarm.
        const k=j*1.7+s.seed,w=.32+.2*((j*.618)%1),x=s.x+s.r*(sin(time*w+k)+.45*sin(time*w*2.3+k*3)),z=s.z+s.r*(cos(time*w*.83+k*1.3)+.45*sin(time*w*1.9+k*2)),blink=.12+.88*max(0,sin(time*(.8+.5*((j*.37)%1))+k*2))**1.6
        const p:Vec3=[x,place.surface(x,z)+.55+.75*(1+sin(time*w*1.6+k*2.1))+.25*s.r*((j*.73)%1),z],tone:Vec3=j%4?[.95,1,.5]:[1,.86,.45]
        vfx.card(p,.23*grow,tone,.6*blink*show,CARD.glow);vfx.card(p,.05*grow,[1,1,.86],blink*show,CARD.glow)
      }
    }
  }
}
