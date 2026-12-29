import {DISASTERS,DISASTER_NAMES,type Disaster} from './choices'
import type {Vec3} from './gl'
import {LEVEL,smooth,type Place,type Sky} from './place'
import {sigil} from './sigils'
import {BALL,CARD,PIPE,Vfx,add,mix} from './vfx'
import type {Creature,World} from './world'

const {sin,cos,PI,max,min,abs,hypot,exp,floor,atan2,sqrt}=Math
const fract=(v:number)=>v-floor(v),clamp=(v:number)=>max(0,min(1,v)),bell=(v:number)=>sin(PI*clamp(v)),roll=(i:number)=>fract(sin(i*127.1+3.7)*43758.5453)
/** Up from a to b, and down again from c to d. */
const span=(v:number,a:number,b:number,c:number,d:number)=>smooth(a,b,v)*(1-smooth(c,d,v))
const WHITE:Vec3=[1,1,1],GOLD:Vec3=[1,.84,.46],BLUE:Vec3=[.42,.78,1],ROSE:Vec3=[1,.6,.9],LAVA:Vec3=[1,.42,.1],JADE:Vec3=[.4,1,.62],SEA:Vec3=[.6,.9,1]

type Step=readonly [at:number,act:string,line?:string]
/** What happens in each disaster, from which second on, and what is said below the picture. The last step is its end. */
export const STORIES:Readonly<Record<Disaster,readonly Step[]>>={
  time:[[0,'omen','Dialga lifts its head · the hours gather over the Valley'],[9,'stop','Time stands still'],[14.5,'back','Time runs backwards'],[23.6,'turn'],[24.2,'forward','The hours that were taken come back'],[28,'calm'],[30,'end']],
  space:[[0,'omen','Palkia draws lines through space'],[5,'split','Space is cut · the Valley drifts apart'],[12,'hold'],[28,'join','The pieces find their places again'],[34.5,'calm'],[36.5,'end']],
  mirror:[[0,'omen','A shadow passes over the sky'],[4,'open','The Distortion World opens · another Valley hangs upside down'],[13,'hold'],[32,'close','The mirror clouds over'],[39,'calm'],[41,'end']],
  magma:[[0,'omen','Groudon wakes the fire below the land'],[3.5,'crack','The ground splits open'],[11,'flow','Lava runs down to the lake'],[30,'cool','The lava turns to stone'],[38,'heal','The land closes over it'],[46,'end']],
  flood:[[0,'omen','Kyogre calls the sea'],[3.5,'rise','The water rises over the Valley'],[16,'hold','Only the high courts still stand above the sea'],[32,'fall','The sea goes back'],[43,'calm'],[45,'end']],
  storm:[[0,'omen','The wind turns around Rayquaza'],[3.5,'form','A great storm closes around the Valley'],[13,'hold','The Valley lies in the eye of the storm'],[31,'part','Rayquaza parts the clouds'],[38,'calm'],[41,'end']],
  genesis:[[0,'omen','Sacred light comes down'],[6,'unmake','The land goes back into light'],[13.5,'make','A thousand arms shape it anew'],[24,'bloom','The Valley is made new'],[37,'calm'],[43,'end']],
}
/** Before time stops, so many seconds are kept, to be played backwards. */
export const KEPT=8.4
const STOPS=[8.6,10] as const,BACK=[14.5,23.5] as const,AHEAD=[24.2,27.6] as const,STARTS=[27.6,28.8] as const
/** The highest point of the flood. The village, the islets and the lower courts lie below it. */
export const HIGH=3.15
/** So many pieces the Valley is cut into. */
export const PIECES=7
export type Cue={kind:'thunder'|'blast'|'crystal'|'duel'|'change'|'gate';at:Vec3;loud:number;seconds?:number}
/** A crack or a stream of lava: its points, how wide it is, and when the lava reaches each point, 0..1. */
export type Channel={points:Vec3[];wide:number;orders:number[]}
/** One piece of cut space. */
export type Shard={x:number;z:number;away:Vec3;axis:[number,number];tilt:number;pace:number}

/** Where the legend is, the highest dry ground close to it. */
const dry=(place:Place,x:number,z:number)=>place.settle(x,z,(u,v)=>place.within(u,v)>4&&!place.wet(u,v))
/** Lava looks for the lowest way to the lake, and flows around whatever stands there. */
export function stream(place:Place,x:number,z:number,random:()=>number,most=220):Vec3[]{
  const {chart}=place.region,stones=place.obstacles.filter(o=>!o.aloft&&!o.isle&&o.r<7)
  const cost=(u:number,v:number)=>{
    if(place.within(u,v)<1.2)return 99
    let c=place.surface(u,v)*1.6+.11*max(-3,chart?.lake(u,v)??0)
    for(const o of stones){const d=hypot(o.x-u,o.z-v)-o.r;if(d<1.1)c+=1.5*(1.1-d)}
    return c
  }
  const out:Vec3[]=[[x,place.surface(x,z),z]];let a=random()*PI*2,left=6
  for(let i=0;i<most;i++){
    let best=1e9,to=a
    for(let k=-7;k<=8;k++){const b=a+k*PI/8,c=cost(x+cos(b)*.9,z+sin(b)*.9)*.6+cost(x+cos(b)*2.2,z+sin(b)*2.2)*.4+.05*abs(k);if(c<best){best=c;to=b}}
    a+=atan2(sin(to-a),cos(to-a))*.6;x+=cos(a)*.55;z+=sin(a)*.55
    if(place.within(x,z)<1)break
    out.push([x,place.surface(x,z),z])
    // A little of it runs on under the water of the lake.
    if(place.wet(x,z)&&place.water(x,z)<0&&--left<0)break
  }
  return out
}
/** Cracks that run out from one place, and the streams that come out of them. */
export function channels(place:Place,at:[number,number],random:()=>number):Channel[]{
  const out:Channel[]=[],[x0,z0]=at,start=random()*PI*2
  const crack=(x:number,z:number,a:number,long:number,wide:number,from:number,deep:number)=>{
    const points:Vec3[]=[[x,place.surface(x,z),z]],orders=[from];let way=a
    for(let l=0;l<long;l+=.8){
      way+=(random()-.5)*.95+atan2(sin(a-way),cos(a-way))*.25;x+=cos(way)*.8;z+=sin(way)*.8
      if(place.within(x,z)<1.4||place.water(x,z)<.4)break
      points.push([x,place.surface(x,z),z]);orders.push(from+(points.length*.8)/90)
      if(deep&&random()<.13&&points.length>3)crack(x,z,way+(random()<.5?-1:1)*(.7+random()*.6),long*.42,wide*.62,orders.at(-1)!,deep-1)
    }
    if(points.length>3)out.push({points,wide,orders})
    return points
  }
  const ends:[Vec3,number][]=[]
  for(let i=0;i<7;i++){const p=crack(x0,z0,start+i/7*PI*2+(random()-.5)*.4,18+random()*24,.46+random()*.24,.0,2);if(p.length>8)ends.push([p[floor(p.length*(.45+.4*random()))],p.length*.6*.8/90])}
  // More of them open far away, so the whole land breaks and not one corner.
  for(let i=0;i<7;i++){const a=start+1+i*2.4,r=place.radius*(.3+.5*((i*.618)%1)),[x,z]=dry(place,cos(a)*r,sin(a)*r),from=min(.34,hypot(x-x0,z-z0)/110);for(let k=0;k<3;k++){const p=crack(x,z,a+k*2.1+random(),7+random()*11,.5+random()*.25,from,1);if(p.length>6&&k===0)ends.push([p[floor(p.length/2)],from+.05])}}
  for(const [p,from] of ends){const points=stream(place,p[0],p[2],random);if(points.length>9)out.push({points,wide:.72+random()*.42,orders:points.map((_,i)=>min(.96,from+.06+i*.55/75))})}
  return out
}

/**
 * A disaster of a legend that changes the whole Valley, and leaves it as it was. It only keeps time and numbers and fills lists of
 * shapes, so it runs in tests. The painter reads `omen`, `shift`, `pieces` and `replay`.
 */
export class Cataclysm {
  /** Seconds since it began, by a clock of its own: time itself may stand still meanwhile. */
  t=0
  private readonly story:readonly Step[]
  private leaving=false
  readonly number:number
  /** Shapes that glow, and those that follow the hours, which slow down, stop and run backwards. */
  readonly vfx=new Vfx()
  readonly hours=new Vfx()
  private hand=0
  readonly sounds:Cue[]=[]
  private rung=new Set<string>()
  /** Where it begins, and what the pieces, cracks and mouths of lava are. */
  readonly at:Vec3
  readonly shards:Shard[]=[]
  readonly channels:Channel[]=[]
  readonly mouths:Vec3[]=[]
  /** For the shaders: number, strength, front and clock, then the place it comes from. */
  readonly omen=new Float32Array(4)
  /** Whether the painter could get ready. Without it nothing may change. */
  flash=0
  private strike=0
  /** Where the last lightning was. */
  struck:Vec3=[0,20,0]
  private bolts:{from:Vec3;to:Vec3;t:number;seed:number;wide:number}[]=[]
  private owed=0
  /** The time of the world at the last step, so the legend can live on while it changes. */
  before=0
  /** The moment at which time stood still. */
  private halt?:number
  constructor(readonly kind:Disaster,readonly lord:string,world:World,private random:()=>number=world.random){
    this.story=STORIES[kind];this.number=DISASTERS.indexOf(kind)+1
    const pet=world.find(lord),[x,,z]=pet?.center??[0,0,0],{place}=world
    this.at=[x,place.surface(x,z),z]
    if(kind==='space')this.cut(place)
    if(kind==='magma'){
      const [u,v]=dry(place,x,z);this.at=[u,place.surface(u,v),v]
      this.channels.push(...channels(place,[u,v],random))
      for(const c of this.channels){const p=c.points.at(-1)!;if(place.wet(p[0],p[2]))this.mouths.push(c.points.find(q=>place.wet(q[0],q[2])&&place.water(q[0],q[2])<0)??p)}
    }
  }
  private cut(place:Place){
    const {random}=this,turn=random()*PI*2,r=place.radius
    for(let i=0;i<PIECES;i++){
      const a=turn+(i-1)/(PIECES-1)*PI*2+(random()-.5)*.45,d=i?r*(.5+.12*random()):r*.05,x=cos(a)*d,z=sin(a)*d*.92,b=random()*PI*2
      this.shards.push({x,z,away:[cos(a)*(i?7+3*random():0),i?-1.5+6.5*((i*.618)%1):2.2,sin(a)*(i?7+3*random():0)],axis:[cos(b),sin(b)],tilt:(i?.07+.07*random():.03),pace:.5+.4*random()})
    }
  }
  // ---- Where it is in its story ----
  get act(){let act='';for(const [at,name] of this.story)if(this.t>=at)act=name;return act}
  get line(){let line='';for(const [at,,says] of this.story)if(says&&this.t>=at)line=says;return line}
  get end(){return this.story.at(-1)![0]}
  get over(){return this.t>=this.end}
  /** While it lasts nobody begins a fight. */
  get active(){return this.t<this.end-2}
  /** The animals hide. */
  get dread(){return this.t>1.5&&this.t<this.end-6&&this.kind!=='genesis'}
  private from(act:string){return this.story.find(s=>s[1]===act)![0]}
  /** Told to go, it heals at once instead of waiting. */
  leave(){
    if(this.leaving)return
    this.leaving=true
    const heal:Partial<Record<Disaster,string>>={space:'join',mirror:'close',magma:'cool',flood:'fall',storm:'part'},act=heal[this.kind]
    // What still grows first grows to its full size. Then the quiet middle passes quickly. Time and creation are short and end by themselves.
    if(act)this.haste=this.from(act)
  }
  private haste=0

  // ---- Time ----
  /** How fast the time of the world runs, 0..1. */
  get pace(){return this.kind!=='time'?1:1-smooth(STOPS[0],STOPS[1],this.t)+smooth(STARTS[0],STARTS[1],this.t)}
  get frozen(){return this.kind==='time'&&this.t>=STOPS[1]&&this.t<STARTS[0]}
  /** The painter keeps what it draws, to play it backwards later. */
  get recording(){return this.kind==='time'&&!this.frozen&&this.t<STOPS[1]}
  /** So many seconds back the picture is, while time does not run by itself. */
  get replay(){
    if(!this.frozen)return
    const ease=(v:number)=>{const q=clamp(v);return q*q*q*(q*(q*6-15)+10)}
    return this.kept*(ease((this.t-BACK[0])/(BACK[1]-BACK[0]))-ease((this.t-AHEAD[0])/(AHEAD[1]-AHEAD[0])))
  }
  private kept=0
  /** Whether the painter has kept the moment in which time stopped. */
  sealed=false
  /** How grey the world is, and how far from the legend the greyness has come. */
  get grey(){return this.kind==='time'?span(this.t,STOPS[0],STOPS[1]+.4,AHEAD[0],AHEAD[1]):0}

  // ---- Space ----
  /** 0..1, how far the pieces are apart. */
  get split(){return this.kind==='space'?span(this.t,5,12.5,this.from('join'),this.from('calm')):0}
  /** The matrix of one piece. */
  private readonly matrices=Array.from({length:PIECES},()=>new Float32Array(16))
  get pieces(){return this.kind==='space'&&this.split>.0005?this.matrices:undefined}
  private drift(){
    const k=this.split
    this.shards.forEach((s,i)=>{
      const a=s.tilt*k*(1+.25*sin(this.t*s.pace*.5+i)),c=cos(a),q=sin(a),u=s.axis[0],w=s.axis[1],v=1-c
      const y0=2,up=k*(.55*sin(this.t*s.pace+i*2.1)),r=[c+u*u*v,w*q,-u*w*v,-w*q,c,u*q,-u*w*v,-u*q,c+w*w*v]
      // Turned around the middle of the piece, then carried away.
      const m=this.matrices[i],o:Vec3=[s.away[0]*k+s.x,s.away[1]*k+up+y0,s.away[2]*k+s.z]
      m.set([r[0],r[3],r[6],0,r[1],r[4],r[7],0,r[2],r[5],r[8],0,0,0,0,1])
      for(let j=0;j<3;j++)m[12+j]=o[j]-(m[j]*s.x+m[4+j]*y0+m[8+j]*s.z)
    })
  }
  /** Whether bodies stand somewhere else than the simulation says. */
  get moves(){return this.kind==='space'?this.split>.0005:this.kind==='genesis'&&this.t>6&&this.t<27}
  /** Where a point of the Valley is now. A body that crosses a gap glides over it. */
  shift(p:ArrayLike<number>):Vec3{
    const x=p[0],y=p[1],z=p[2]
    if(this.kind==='space'){
      const far=this.shards.map(s=>hypot(s.x-x,s.z-z)),least=min(...far);let sum=0;const out:Vec3=[0,0,0]
      for(let i=0;i<PIECES;i++){
        const w=exp(-(far[i]-least)*2.2);if(w<.004)continue
        const m=this.matrices[i];sum+=w
        for(let j=0;j<3;j++)out[j]+=w*(m[j]*x+m[4+j]*y+m[8+j]*z+m[12+j])
      }
      return [out[0]/sum,out[1]/sum,out[2]/sum]
    }
    if(this.kind==='genesis')return [x,y-max(0,this.ground(x,z)-LEVEL)*(1-this.shaped(x,z)),z]
    return [x,y,z]
  }
  private ground:(x:number,z:number)=>number=()=>LEVEL

  // ---- The mirror ----
  /** 0..1, how much of the other Valley is there, and how close it has come. */
  get mirrored(){return this.kind==='mirror'?span(this.t,4,10,this.from('close')+1,this.from('calm')):0}
  get near(){return this.kind==='mirror'?smooth(4,14,this.t)*(1-smooth(this.from('close'),this.from('calm'),this.t)):0}
  /** The sleeping mountains fade into the haze, so the sky belongs to the disaster. */
  get lone(){return this.kind==='mirror'?span(this.t,1.2,4.4,this.from('calm')-1.5,this.end):this.kind==='space'?span(this.t,2,6,this.from('calm')-3,this.end):this.kind==='storm'?span(this.t,2,8,this.from('calm')-2,this.end):this.kind==='genesis'?.8*span(this.t,1,6,28,36):0}
  /** How much farther the camera steps back, 0..1. */
  get away(){
    return this.kind==='mirror'?span(this.t,1.5,9,this.from('close')+2,this.end-.4):this.kind==='storm'?.75*span(this.t,2.5,11,this.from('part')+1,this.end-.6):0
  }

  // ---- Fire and water ----
  /** How far the lava has come, how hot it is, and how much of the land has healed. */
  get reach(){return this.kind==='magma'?1.04*smooth(3.2,20,this.t)**.9:0}
  get heat(){return this.kind==='magma'?1-smooth(30,38.5,this.t):0}
  get healed(){return this.kind==='magma'?smooth(37.5,45,this.t):0}
  /** The surface of the flood. */
  get level(){return this.kind==='flood'?LEVEL-.3+(HIGH-LEVEL+.3)*span(this.t,3.5,16.5,32,43):-99}

  // ---- Wind and light ----
  get might(){return this.kind==='storm'?span(this.t,2.5,12,this.from('part')+.5,this.from('calm')+1):0}
  /** How far the light has unmade the land, how far it is made again, and how green it is after that. */
  private get fronts(){return [-8+96*smooth(6,12,this.t),-8+96*smooth(13.5,23.5,this.t)] as const}
  shaped(x:number,z:number){
    if(this.kind!=='genesis')return 1
    const r=hypot(x,z),[u,m]=this.fronts;return clamp(1-smooth(0,15,u-r)+smooth(0,17,m-r))
  }
  /** The light that comes down. */
  get light(){return this.kind==='genesis'?span(this.t,.4,5,24,33):0}
  get bloom(){return this.kind==='genesis'?smooth(14,24,this.t)*(1-smooth(35,42.4,this.t)):0}

  // ---- Light over all ----
  /** How dark it is, so the lamps shine. */
  get shade(){const {t,kind}=this;return kind==='mirror'?.7*span(t,.5,8,34,40):kind==='storm'?.72*this.might:kind==='flood'?.3*span(t,1,8,32,42):kind==='magma'?.42*span(t,1,9,32,43):kind==='space'?.35*span(t,1,9,28,35):0}
  tint(sky:Sky):Sky{
    const {t,kind}=this,to=(c:ArrayLike<number>,want:Vec3,k:number)=>[0,1,2].map(i=>c[i]+(want[i]-c[i])*k) as Vec3,by=(c:ArrayLike<number>,m:Vec3,k:number)=>[0,1,2].map(i=>c[i]*(1+(m[i]-1)*k)) as Vec3
    const paint=(k:number,low:Vec3,high:Vec3,cloud:Vec3,sun:Vec3,air:Vec3,shade:Vec3,stars=sky.stars):Sky=>k<=0?sky:{...sky,low:to(sky.low,low,k) as Sky['low'],high:to(sky.high,high,k) as Sky['high'],cloud:to(sky.cloud,cloud,k) as Sky['cloud'],sun:by(sky.sun,sun,k),air:by(sky.air,air,k),shade:by(sky.shade,shade,k),stars:sky.stars+(stars-sky.stars)*k}
    if(kind==='space')return paint(span(t,1,9,28.5,35),[.3,.13,.36],[.05,.03,.14],[.5,.25,.52],[.78,.64,.86],[1,.82,1.1],[1.05,.85,1.15],2.4)
    if(kind==='mirror')return paint(span(t,.5,9,33,40),[.17,.12,.27],[.06,.045,.11],[.24,.17,.33],[.42,.42,.56],[.72,.7,.92],[.82,.76,1.02],.3)
    if(kind==='magma')return paint(.85*span(t,.8,9,31,43),[.33,.13,.1],[.12,.06,.09],[.42,.2,.17],[.72,.46,.34],[.92,.68,.58],[1.05,.74,.64])
    if(kind==='flood')return paint(.85*span(t,.6,10,32,43),[.38,.5,.6],[.15,.24,.36],[.46,.55,.63],[.4,.48,.58],[.78,.88,1],[.82,.92,1.06])
    if(kind==='storm'){const f=this.flash,s=paint(this.might,[.2,.27,.29],[.07,.1,.13],[.27,.34,.36],[.26,.34,.34],[.62,.76,.76],[.72,.86,.86],0);return f?{...s,air:s.air.map(v=>v+.5*f) as Vec3,sun:s.sun.map(v=>v+.35*f) as Vec3}:s}
    if(kind==='genesis')return paint(span(t,.5,7,25,39),[.93,.74,.46],[.42,.27,.27],[1,.86,.62],[1.05,.96,.76],[1.04,.96,.82],[1.02,.92,.78])
    return sky
  }

  // ---- What happens ----
  private ring(name:string,at:number,cue:Cue){if(this.t>=at&&!this.rung.has(name)){this.rung.add(name);if(this.t<at+2)this.sounds.push(cue)}}
  /** `dt` is real time. */
  update(w:World,dt:number){
    const {kind}=this;this.before=w.time
    // Told to leave, it hurries to the point where it heals, but only through the middle, where nothing grows any more.
    const full={space:12.5,mirror:14,magma:20,flood:16.5,storm:12} as Partial<Record<Disaster,number>>
    this.t+=dt*(this.leaving&&this.t<this.haste&&this.t>(full[kind]??99)?6:1)
    const {t}=this,{place}=w,pet=w.find(this.lord)
    this.ground=(x,z)=>place.surface(x,z)
    if(kind!=='space'&&kind!=='magma'&&pet){const [x,,z]=pet.center;this.at[0]=x;this.at[2]=z;this.at[1]=place.surface(x,z)}
    this.hold(w,pet)
    if(kind==='time'){
      if(this.frozen&&this.halt===undefined){this.halt=w.time;this.kept=min(KEPT,w.time-this.began)}
      if(this.halt!==undefined&&this.frozen)w.time=this.halt-this.replay!
      if(!this.frozen&&this.halt!==undefined){w.time=max(w.time,this.halt);this.halt=undefined}
      const pace=t<STOPS[1]?1-smooth(STOPS[0],STOPS[1],t):t<BACK[0]?0:t<BACK[1]+.3?-3.2*bell((t-BACK[0])/(BACK[1]+.3-BACK[0])):t<AHEAD[0]?0:t<AHEAD[1]?7*bell((t-AHEAD[0])/(AHEAD[1]-AHEAD[0])):smooth(STARTS[0],STARTS[1],t)
      this.hand+=dt*pace*2.2
    }
    if(kind==='space')this.drift()
    if(kind==='flood'){
      place.flood=t>=43?undefined:this.level
    }
    if(kind==='storm')this.lightning(w,dt,this.might)
    this.omen.set([this.number,this.strength,this.front,t])
    this.cues()
    if(this.over)this.finish(w)
  }
  /** What the weather makes of it, after the weather of the legends. */
  weather(w:World){
    const {t,kind}=this,{now}=w.skies
    if(kind==='flood'){const k=span(t,1,9,30,40);now.rain=max(now.rain,.85*k);now.gloom=max(now.gloom,.35*k)}
    if(kind!=='storm')return
    const k=this.might,a=t*.16;now.rain=max(now.rain,.7*k);now.rainbow*=1-k
    // The wind turns with the storm, and everything that can bend bends.
    w.skies.wind={...w.skies.wind,x:w.skies.wind.x*(1-k)+cos(a)*3.1*k,z:w.skies.wind.z*(1-k)+sin(a)*3.1*k}
  }
  private began=0
  /** How much of it the shaders show, and how far it has come. */
  private get strength(){const {t}=this;switch(this.kind){case 'time':return this.grey;case 'space':return span(t,.6,4.8,33.5,36);case 'mirror':return this.mirrored;case 'magma':return this.heat;case 'flood':return smooth(3.5,6,t)*(1-smooth(41,43,t));case 'storm':return this.might;case 'genesis':return this.bloom}}
  private get front(){switch(this.kind){case 'time':return 1.9*smooth(STOPS[0]-.2,STOPS[1]+.5,this.t);case 'space':return smooth(.6,4.8,this.t);case 'mirror':return 0;case 'magma':return this.reach;case 'flood':return this.level;case 'storm':return this.flash;case 'genesis':return this.fronts[0]}}
  /** The second front, or what else a shader has to know. */
  get second(){return this.kind==='genesis'?this.fronts[1]:this.kind==='magma'?this.healed:0}
  private held=false
  /** The legend stands where it is and calls, while it works. */
  private hold(w:World,pet:Creature|undefined){
    const {social}=w
    if(!this.held){this.held=true;this.began=w.time;if(pet)w.greet(pet.id)}
    if(!pet)return
    const free=this.t>this.end-3
    if(!free&&!pet.passage&&!pet.hold&&this.t>2.2){pet.hold=true;this.holds=pet.id;social.suspended.add(pet.id)}
    if(free&&this.holds===pet.id){pet.hold=false;social.suspended.delete(pet.id);this.holds=undefined}
  }
  private holds?:string
  /** Everything is as it was, whatever happened in between. */
  finish(w:World){
    if(this.halt!==undefined){w.time=max(w.time,this.halt);this.halt=undefined}
    if(this.kind==='flood')w.place.flood=undefined
    const pet=w.find(this.holds);if(pet){pet.hold=false;w.social.suspended.delete(pet.id)}
    this.holds=undefined;this.t=max(this.t,this.end)
  }
  private lightning(w:World,dt:number,k:number){
    this.flash*=exp(-dt*4.5);for(const b of this.bolts)b.t+=dt
    this.bolts=this.bolts.filter(b=>b.t<.4)
    if(k<.35||(this.strike-=dt)>0)return
    const {random}=this,{radius}=w.place,{eye}=w.effects.stage.vfx,back=atan2(-eye[0],-eye[2]),far=random()<.72,a=back+(random()-.5)*(far?2.6:5),r=radius*(far?1.16:.55)
    const x=sin(a)*r,z=cos(a)*r
    this.strike=.7+random()*1.9;this.flash=min(1,.55+.5*random());this.bolts.push({from:[x+(random()-.5)*8,30+random()*6,z],to:[x,far?-9:w.place.surface(x,z),z],t:0,seed:random()*50,wide:far?.2:.12})
    this.struck=[x,20,z];this.sounds.push({kind:'thunder',at:[x,5,z],loud:.35+.4*random()})
  }
  private cues(){
    const {at}=this,cue=(name:string,when:number,kind:Cue['kind'],loud:number,seconds?:number)=>this.ring(name,when,{kind,at,loud,seconds})
    switch(this.kind){
      case 'time':cue('gather',1,'change',.6,7.5);cue('stop',9.4,'crystal',.9);cue('back',BACK[0],'change',.55,8);cue('on',AHEAD[0],'gate',.8);cue('go',STARTS[0],'crystal',.6);break
      case 'space':cue('line',.8,'change',.5,4);cue('cut',5,'crystal',1);cue('cut2',5.6,'blast',.6);cue('join',28,'change',.5,6);cue('whole',34.2,'crystal',.8);break
      case 'mirror':cue('open',3.6,'gate',1);cue('thunder',6,'thunder',.5);cue('close',32,'gate',.7);break
      case 'magma':cue('quake',1.2,'blast',.6);cue('crack',3.6,'blast',1);cue('crack2',6,'blast',.7);cue('crack3',9,'thunder',.5);cue('lake',15,'duel',.35);break
      case 'flood':cue('call',1,'change',.5,5);cue('rise',4.5,'thunder',.8);cue('wave',9,'thunder',.5);cue('fall',32,'change',.4,6);break
      case 'storm':cue('wind',2,'change',.45,6);cue('part',31,'gate',.9);cue('light',33,'crystal',.6);break
      case 'genesis':cue('light',.6,'change',.6,5.5);cue('unmake',6,'gate',.8);cue('make',13.5,'crystal',1);cue('done',24,'crystal',.6)
    }
  }

  // ---- Shapes ----
  draw(w:World){
    const {vfx,hours,t}=this,{stage}=w.effects
    for(const v of [vfx,hours]){v.begin(v===hours?this.hand:t);v.right=stage.vfx.right;v.up=stage.vfx.up;v.eye=stage.vfx.eye;v.magnify=stage.vfx.magnify}
    if(this.over)return
    this[this.kind](w)
  }
  /** A sign over the legend that has called it. */
  private herald(w:World,color:Vec3,accent:Vec3,k:number,id=DISASTER_NAMES[this.kind].id){
    const pet=w.find(this.lord);if(!pet||k<=.01)return
    const [x,,z]=pet.center,y=this.shift([x,w.place.surface(x,z)+.1,z]),r=max(2.2,pet.radius*1.9),{vfx,t}=this
    vfx.card(y,r,color,.85*k,CARD.circle,{flat:true,spin:t*.22,t:min(1,k*1.3),seed:this.number});vfx.card(add(y,[0,.12,0]),r*.55,accent,.7*k,CARD.sigil,{flat:true,seed:sigil(id),t:min(1,k*1.2)})
    w.effects.light??={at:[y[0],y[1]+2.5,y[2]],radius:9+pet.height*1.5,color:color.map(v=>v*.75*k) as Vec3}
  }
  private time(w:World){
    const {t,hours,vfx,at}=this,show=span(t,1,6,27.8,29.8),k=show*(.74+.26*this.grey),r=w.place.radius
    this.herald(w,BLUE,WHITE,span(t,.4,2.4,27,29.6))
    if(show>.01){
      // The dial hangs over the Valley, built of bars of light: two rims, the minutes and the hours, and a lower ring that gives it depth.
      const big=r*.56,on=(q:number,y:number,a:number):Vec3=>[sin(a)*q,y,-cos(a)*q]
      const rim=(q:number,y:number,wide:number,color:Vec3,alpha:number,n=72)=>{for(let i=0;i<n;i++){const s=clamp(show*1.25*n-i);if(s>0)hours.pipe(on(q,y,i/n*PI*2),on(q,y,(i+1)/n*PI*2),wide,color,alpha*s,PIPE.beam)}}
      rim(big,14.5,.2,WHITE,.85*k);rim(big*.88,14.5,.1,BLUE,.8*k);rim(big*1.06,10.5,.12,[.5,.75,1],.5*k,48);rim(big*.42,16.4,.09,[.8,.93,1],.6*k,36)
      for(let i=0;i<60;i++){
        const a=i*PI/30,hour=i%5===0,s=clamp(show*1.25*60-i)*k;if(s<=0)continue
        hours.pipe(on(big*(hour?.8:.92),14.5,a),on(big*.985,14.5,a),hour?.3:.07,hour?WHITE:BLUE,(hour?.95:.7)*s,PIPE.beam)
        if(i%15===0)hours.gem(on(big*1.13,14.3,a),[sin(a),.35,-cos(a)],2.6,.75,[.5,.82,1],.85,.95*s)
      }
      hours.card([0,14.4,0],big*.86,BLUE,.42*k,CARD.circle,{flat:true,t:show,seed:4,spin:this.hand*.04})
      // The hands are bars of light in space, not lines on a picture.
      for(const [pace,l,wide,color] of [[.36,.84,.24,WHITE],[.36/6,.56,.4,[.6,.86,1]]] as const){const a=-this.hand*pace,d:Vec3=[cos(a),0,-sin(a)],o:Vec3=[0,15.4,0];hours.pipe(add(o,d,-big*.14),add(o,d,big*l),wide,color as Vec3,.95*k,PIPE.beam);hours.gem(add(o,d,big*l),d,1.9,.42,color as Vec3,.9,.95*k)}
      hours.ball([0,15.4,0],.9,WHITE,.8*k,BALL.orb)
      vfx.pipe([at[0],at[1]+1,at[2]],[0,15.4,0],.5,BLUE,.5*k*(1-.4*this.grey),PIPE.streak)
    }
    // Rings of light run out when time stops, and come home while it runs backwards.
    const wave=(q:number,alpha:number)=>{if(q>0&&q<1){vfx.card([at[0],at[1]+.5,at[2]],2+92*q,[.8,.95,1],alpha*(1-q*.6),CARD.ring,{flat:true});vfx.dome([at[0],at[1],at[2]],[0,1,0],2+58*q,16*q,BLUE,.32*alpha*(1-q),CARD.ward,{seed:2,t:1})}}
    wave((t-STOPS[0]+.1)/1.9,1);wave((t-STOPS[1])/2.6,.5)
    for(let i=0;i<3;i++)wave(1-(t-BACK[0]-i*2.7)/3.4,.55)
    wave((t-STARTS[0])/1.6,.7)
    // Hours that hang in the air as crystals. They turn with the hands.
    if(show>.05)for(let i=0;i<26;i++){const a=roll(i)*PI*2+this.hand*.16,d=r*(.24+.7*sqrt(roll(i+40))),y=7+7*roll(i+80);hours.gem([cos(a)*d,y,sin(a)*d],[sin(this.hand*.5+i),1.4,cos(this.hand*.4+i)],.6+.5*roll(i+9),.2,[.62,.88,1],.7,.8*show)}
  }
  /** Points along the cuts, for whatever shines there. */
  private edges:{at:Vec3;i:number;j:number}[]=[]
  private space(w:World){
    const {t,vfx,shards,split:k}=this,{place}=w
    this.herald(w,ROSE,WHITE,span(t,.4,2.4,33,35.6))
    if(!this.edges.length)for(let i=0;i<5200&&this.edges.length<190;i++){
      const x=(roll(i)-.5)*2*place.radius,z=(roll(i+.5)-.5)*2*place.radius;if(place.within(x,z)<.5)continue
      const near=shards.map((s,n)=>[hypot(s.x-x,s.z-z),n]).sort((a,b)=>a[0]-b[0]);if(near[1][0]-near[0][0]<.5)this.edges.push({at:[x,place.surface(x,z),z],i:near[0][1],j:near[1][1]})
    }
    // A blade of light runs along each cut before the land lets go.
    if(t<7)for(const [n,e] of this.edges.entries()){const on=bell((t-.8-3.8*roll(n))/1.5);if(on>.02)vfx.pipe(add(e.at,[0,-.5,0]),add(e.at,[0,6+5*roll(n+7),0]),.16,n%3?ROSE:WHITE,.75*on,PIPE.shaft)}
    if(k>.02)for(const [n,e] of this.edges.entries()){
      // Splinters of space float in the gaps and show other places in their faces.
      const a=this.point(e.i,e.at),b=this.point(e.j,e.at),q=.5+.3*sin(t*.4+n),deep=-7*roll(n+3),at=add(mix(a,b,q),[0,deep*k+.5*sin(t*.7+n),0]);
      if(n%2===0)vfx.gem(at,[sin(t*.5+n),1,cos(t*.43+n)],(.5+1.1*roll(n+5))*k,.24+.22*roll(n+6),n%4?[1,.72,.93]:[.78,.72,1],.65,.85*k,.28)
      if(n%9===0)vfx.card(add(mix(a,b,.5),[0,-2,0]),2.6,ROSE,.3*k,CARD.glow)
    }
    const whole=(t-34)/1.6;if(whole>0&&whole<1)vfx.card([0,3,0],8+70*whole,[1,.86,.97],(1-whole)*.9,CARD.ring,{flat:true})
  }
  private point(i:number,p:Vec3):Vec3{const m=this.matrices[i];return [0,1,2].map(j=>m[j]*p[0]+m[4+j]*p[1]+m[8+j]*p[2]+m[12+j]) as Vec3}
  private mirror(w:World){
    const {t,vfx,at}=this,k=this.mirrored,{place}=w,dusk:Vec3=[.62,.3,.72],red:Vec3=[.95,.3,.42]
    this.herald(w,[.72,.3,.6],[1,.8,.4],span(t,.4,2.4,36,39.8))
    const dark=span(t,.6,4,36,39.5)
    for(let i=0;i<9;i++){const a=i*.7+t*.12,d=1+4*fract(t*.07+i*.31),u=fract(t*.11+i*.37);vfx.card([at[0]+cos(a)*d,at[1]+1+u*17,at[2]+sin(a)*d],2+u*3,[.17,.08,.24],.42*dark*bell(u),CARD.mist,{seed:i,wide:1.3})}
    if(k<.02)return
    // Between the two worlds nothing knows which way is down: stones and water rise, others fall.
    const {up}=vfx,top=this.brink
    for(let i=0;i<34;i++){
      const a=roll(i)*PI*2,d=place.radius*(.2+.75*sqrt(roll(i+30))),x=cos(a)*d,z=sin(a)*d,u=fract(t*(.022+.02*roll(i+60))+roll(i+90)),low=place.surface(x,z)+1,far=max(8,top-(low*up[1]+x*up[0]+z*up[2])),q=i&1?u:1-u,p=add([x,low,z],up,far*q*1.05),s=(.45+1.15*roll(i+11))*bell(u)**.35
      vfx.gem(p,[sin(t*.3+i),1,cos(t*.23+i)],s*1.5,s*.85,([[.35,.3,.44],[.44,.36,.46],[.27,.27,.38]] as Vec3[])[i%3],.08,k)
      if(i%4===0)vfx.card(p,s*2.6,i&4?dusk:red,.26*k,CARD.glow)
    }
    for(let i=0;i<7;i++){const a=i*2.4,d=place.radius*(.25+.09*i),x=cos(a)*d,z=sin(a)*d,p:Vec3=[x,place.surface(x,z),z],l=max(6,top-(p[1]*up[1]+x*up[0]+z*up[2]));vfx.pipe(p,add(p,up,l),.2,[.6,.55,.95],.32*k*(.6+.4*sin(t*.8+i)),PIPE.water,i)}
  }
  /** How high above the middle the two Valleys meet, along the picture. The camera knows it. */
  brink=30
  private magma(w:World){
    const {t,vfx,heat,reach,random}=this,{spark}=w.effects.stage,seen=heat*(1-this.healed)
    this.herald(w,LAVA,[1,.86,.4],span(t,.4,2.4,36,43))
    const on=(c:Channel,i:number)=>smooth(c.orders[i],c.orders[i]+.05,reach)
    // Fire stands where the land has just opened, and embers rise from the streams.
    let n=0
    for(const [j,c] of this.channels.entries()){
      const i=floor(roll(j)*(c.points.length-1)),open=on(c,i)*seen,p=c.points[i]
      if(open>.05&&n++<26){
        const fresh=max(.28,1-smooth(c.orders[i]+.1,c.orders[i]+.42,reach)),beat=.75+.25*sin(t*2.3+j)
        vfx.pipe(add(p,[0,-.3,0]),add(p,[0,(1.4+3.6*fresh)*beat*(.6+.4*roll(j+5)),0]),.5+.45*c.wide,j%3?LAVA:[1,.62,.16],.85*open*fresh**.5,PIPE.fire,j)
        vfx.card(add(p,[0,.5,0]),2.2+c.wide,LAVA,.2*open,CARD.glow)
        const u=fract(t*.09+roll(j+2));vfx.card(add(p,[u*2.4,1+u*9,-u*1.6]),1.3+u*3.4,[.2,.15,.15],.34*open*bell(u),CARD.mist,{seed:j,wide:1.25})
      }
    }
    for(this.owed+=1.1*seen;this.owed>=1;this.owed--){
      const c=this.channels[floor(random()*this.channels.length)];if(!c)break
      const i=floor(random()*c.points.length);if(on(c,i)>.4){const p=c.points[i];spark(add(p,[(random()-.5)*c.wide,.2,(random()-.5)*c.wide]),[(random()-.5)*1.1,1.4+random()*2.6,(random()-.5)*1.1],random()<.6?LAVA:[1,.8,.3],.13+.1*random(),1.3+random(),-.7)}
    }
    // Where it meets the lake, the water boils and steam rises.
    for(const [j,p] of this.mouths.slice(0,9).entries()){
      const k=smooth(.55,.8,reach)*(1-smooth(33,41,t));if(k<.02)continue
      for(let i=0;i<5;i++){const u=fract(t*.13+i/5+roll(j)),a=i*2.4+j;vfx.card([p[0]+cos(a)*(.4+u*2)+u*1.6,p[1]+.3+u*6.5,p[2]+sin(a)*(.4+u*2)],1.1+u*2.9,[.9,.92,.95],.42*k*bell(u),CARD.mist,{seed:i+j*3,wide:1.35})}
      if(heat>.3)for(let i=0;i<2;i++){const u=fract(t*.6+i/2+roll(j+3));vfx.card([p[0],p[1]+.07,p[2]],.6+2.6*u,[1,.86,.7],.5*k*(1-u),CARD.ring,{flat:true})}
    }
    if(seen>.1)w.effects.light={at:[this.at[0],this.at[1]+3,this.at[2]],radius:26,color:[1.15*seen*smooth(.02,.2,reach),.42*seen,.1*seen]}
  }
  private flood(w:World){
    const {t,vfx,random,level}=this,{place}=w,{spark}=w.effects.stage,k=span(t,3.5,8,38,43)
    this.herald(w,SEA,WHITE,span(t,.4,2.4,38,43))
    if(k<.02)return
    for(this.owed+=1.6*k;this.owed>=1;this.owed--){
      const a=random()*PI*2,r=place.radius*(.5+.5*random()),x=cos(a)*r,z=sin(a)*r;if(place.within(x,z)<.5||place.region.chart!.surface(x,z)>level)continue
      spark([x,level+.1,z],[(random()-.5)*.8,.8+random()*1.6,(random()-.5)*.8],SEA,.09+.07*random(),.8,-5)
    }
    // The water that falls over the edge of the island ends in mist.
    for(let i=0;i<22;i++){const a=i/22*PI*2+t*.02,r=place.rim(a)*1.02,x=cos(a)*r,z=sin(a)*r,u=fract(t*.16+roll(i));vfx.card([x,-12+u*3,z],3+u*3,[.84,.92,.97],.3*k*bell(u),CARD.mist,{seed:i,wide:1.5})}
  }
  private storm(w:World){
    const {t,vfx,might:k}=this,{place}=w,r=place.radius,pet=w.find(this.lord)
    this.herald(w,JADE,GOLD,span(t,.4,2.4,37,40.6))
    for(const b of this.bolts)vfx.bolt(b.from,b.to,b.wide*1.6,[.8,1,.92],b.seed,1-b.t/.4)
    if(k>.02)for(let i=0;i<70;i++){
      // Leaves, petals and spray go round with the wind, faster near the wall of the eye.
      const d=r*(.35+.75*sqrt(roll(i))),a=roll(i+50)*PI*2-t*(1.05-.35*roll(i+20)),y=place.surface(cos(a)*min(d,r*.9),sin(a)*min(d,r*.9))+.8+9*roll(i+70)+.7*sin(t*2+i),p:Vec3=[cos(a)*d,y,sin(a)*d]
      if(i%3)vfx.card(p,.26+.14*roll(i+3),i%2?[.5,.68,.38]:[.8,.62,.36],.9*k,CARD.feather,{spin:t*4+i});else vfx.pipe([cos(a+.09)*d,y-.2,sin(a+.09)*d],p,.05,[.8,.95,.92],.42*k,PIPE.streak)
    }
    // It opens the way out of the storm: a ring of emerald light runs upwards and the clouds follow it.
    const out=(t-31)/6;if(out>0&&out<1){
      const [x,y,z]=pet?.center??this.at;for(let i=0;i<4;i++){const u=clamp(out*1.5-i*.13);if(u>0&&u<1)vfx.card([x*(1-u),y+u*34,z*(1-u)],3+38*u,i&1?GOLD:JADE,.85*(1-u),CARD.ring,{flat:true})}
      vfx.pipe([x,y,z],[x*.6,y+46*smooth(0,.4,out),z*.6],1.9,JADE,.75*bell(out),PIPE.shaft);vfx.card([x*.8,y+20*smooth(0,.5,out),z*.8],9*smooth(0,.5,out),JADE,.6*bell(out),CARD.delta,{flat:true})
    }
  }
  private genesis(w:World){
    const {t,vfx}=this,{place}=w,light=span(t,.4,5,24,33),r=place.radius,[u,m]=this.fronts,foot:Vec3=[0,LEVEL,0]
    this.herald(w,GOLD,WHITE,span(t,.4,2.4,36,42))
    if(light>.01){
      // The wheel of the Original One comes down in the light, ring by ring.
      const drop=smooth(.5,6.5,t),y=40-24*drop
      vfx.pipe([0,62,0],[0,62-64*smooth(.2,3.2,t),0],7.5,[1,.95,.78],.62*light,PIPE.shaft);vfx.pipe([0,62,0],[0,62-64*smooth(.6,3.6,t),0],2.6,WHITE,.8*light,PIPE.shaft)
      for(const [i,s] of [1,.74,.5].entries()){const spin=t*(.12+.07*i)*(i&1?-1:1);vfx.dome([0,y+i*3.4,0],[0,1,0],17*s,1.6,i&1?WHITE:GOLD,.8*light,CARD.ward,{spin,seed:i===0?4:i,t:drop})}
      vfx.card([0,y-1.5,0],12,GOLD,.75*light*drop,CARD.sigil,{flat:true,seed:sigil('arceus'),t:drop,spin:0})
      for(let i=0;i<4;i++){const a=i*PI/2+PI/4+t*.05,d=(q:number,h:number):Vec3=>[cos(a)*q,y+h,sin(a)*q];vfx.gem(d(15.5,-.6),[cos(a),.12,sin(a)],7.5*drop,1.1,GOLD,.75,light);vfx.pipe(d(4,0),d(16,0),.24,GOLD,.8*light,PIPE.beam)}
    }
    for(const [front,color] of [[u,[1,.92,.66]],[m,[1,.98,.86]]] as [number,Vec3][])if(front>1&&front<r*1.3){const on=1-smooth(r*.95,r*1.3,front);vfx.card([0,LEVEL+.3,0],front/.86,color,.8*on,CARD.ring,{flat:true});vfx.card([0,LEVEL+2.4,0],front/.86*.985,GOLD,.35*on,CARD.ring,{flat:true})}
    // The thousand arms: each comes from the light and touches the place that it shapes.
    if(m>0&&m<r*1.15)for(let i=0;i<54;i++){
      const a=roll(i+floor(t*1.6+roll(i))*7)*PI*2,q=fract(t*1.6+roll(i)),d=max(2,m-7+9*roll(i+4));if(d>r)continue
      const x=cos(a)*d,z=sin(a)*d,p=this.shift([x,place.surface(x,z),z]),on=bell(q),top:Vec3=[cos(a)*5,17,sin(a)*5],mid=add(mix(top,p,.45),[0,7,0])
      vfx.pipe(top,mid,.1,GOLD,.45*on,PIPE.beam);vfx.pipe(mid,p,.13,[1,.95,.74],.75*on,PIPE.beam);vfx.card(add(p,[0,.3,0]),.6+1.5*q,WHITE,.8*on,CARD.star,{spin:t+i})
    }
    if(this.bloom>.02)for(let i=0;i<46;i++){const q=fract(t*.05*(1+roll(i))+roll(i+5)),a=roll(i+9)*PI*2+t*.03,d=r*sqrt(roll(i+13))*.92,x=cos(a)*d,z=sin(a)*d;if(m-d<6)continue;vfx.card([x,place.surface(x,z)+.6+q*8,z],.15+.1*roll(i+2),i%3?GOLD:WHITE,.9*bell(q)*this.bloom,CARD.star,{spin:t*.5+i})}
    if(light>.05)w.effects.light={at:add(foot,[0,9,0]),radius:40,color:[1*light,.85*light,.5*light]}
  }
}
export {DISASTERS,DISASTER_NAMES,type Disaster}
