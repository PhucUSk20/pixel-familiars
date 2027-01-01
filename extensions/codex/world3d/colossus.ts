import {crown as bellCrown} from './mystery'
import type {AncientSound} from './ancient-sound'
import {hex,type Color} from './geometry'
import type {Vec3} from './gl'
import {smooth,type Sky} from './place'
import {CHAINS,HALO} from './colossus-body'
import {ASLEEP,Weight,asleep,assemble,placed,type Grip,type Pose} from './colossus-pose'
import {Weathering} from './influence'
import {gold,powerOf,vermilion} from './seal-powers'
import {sigil} from './sigils'
import {CARD,PIPE,TAPER,Vfx,add,around,gap,mix,unit} from './vfx'
import type {Creature,Mark,World} from './world'

const {sin,cos,PI,max,min,floor,hypot,exp,abs}=Math
const tau=2*PI
const cream=hex('#fff3d2'),sunny=hex('#ffc65a'),ember=hex('#ff8a3c'),mist=hex('#a9a8d8'),water=hex('#9fe6ee'),crimson=hex('#ff5a4a'),white:Vec3=[1,1,1],stones=['#5d5b6b','#4d4b5b','#6b6877'].map(hex)
const fract=(v:number)=>v-floor(v),bell=(v:number)=>sin(PI*max(0,min(1,v)))
/** Up from a to b, and down again from c to d. */
const span=(v:number,a:number,b:number,c:number,d:number)=>smooth(a,b,v)*(1-smooth(c,d,v))

/** A god that sleeps behind the Valley. Each has a body, a name and a story of its own; more of them can join this list. */
export type Ancient={id:string;name:string;age:string}
export const ANCIENTS:readonly Ancient[]=[{id:'stone',name:'The Stone Ancient',age:'Age of Stone'}]
/** How far behind the middle of a map of this radius it lies. */
export const distance=(radius:number)=>radius+17

/** The seconds at which each part of the story begins. */
export const ACT={omen:0,hands:10,rise:17,halo:33,eye:41,battle:46,seal:83.5,sink:98.5,calm:111.5,end:116.5} as const
export type Act=keyof typeof ACT
const ACTS=Object.keys(ACT) as Act[]
/** What it does while they fight: it throws rocks, it looks, and its fist falls on the Valley. Then chains nail it down, the great seal falls, and lands. */
const THROWS=[48.5,53.2] as const,GAZE=58.6,STAMP=ACT.seal+6,SHUT=ACT.seal+10.4
/** When it opens its hand, and the rocks are free. */
const FREE=3.2
/** The hand that throws no rocks strikes, on the left of the picture. After `FALL` seconds of gathering the fist comes down. */
const STRIKE={i:0,T:68} as const,FALL=2.7,HIT=STRIKE.T+FALL
/**
 * The five barriers on its way: how large each is, how it is built, where it stands on the way down, and when it is met and broken, in
 * seconds of the fall. Each costs the hand speed, so the next one is met later and holds longer. The last one does not break.
 */
export const BARRIERS=[{r:12.5,kind:0,f:.5,met:.5,gone:.66},{r:15.5,kind:1,f:.61,met:1.05,gone:1.32},{r:18,kind:2,f:.72,met:1.85,gone:2.45},{r:22,kind:3,f:.82,met:3.2,gone:4.25},{r:29,kind:4,f:.92,met:5.2,gone:99}] as const
/** The last barrier finds its shape again, and throws the hand back. */
const TUNE=6.6,REPEL=8.1
/** What is said below the picture, from this second on. */
export const LINES:readonly (readonly [number,string])[]=[[0,'The seal on the mountains breaks'],[ACT.hands,'Two hands of stone take hold of the edge'],[ACT.rise,'The mountains stand up'],[ACT.halo,'Its broken halo finds its way back'],
  [ACT.eye,'The Stone Ancient opens its eye'],[ACT.battle,'It throws rocks · the legends break them'],[GAZE,'It looks at the Valley · all emblems become one shield'],[STRIKE.T,'Its fist falls like a star · five barriers rise'],[HIT+BARRIERS[4].met,'The last barrier holds'],[HIT+REPEL,'The legends throw the fist back'],
  [ACT.seal,'Every emblem drives a chain into the stone'],[STAMP,'It fights the chains · the great seal comes down'],[SHUT,'Sealed · its eye goes dark'],[ACT.sink,'Bound, it is forced back into the mountains'],[ACT.calm,'The seal stays on the mountain']]
/** So long it stands when nothing may move. */
const PORTRAIT=46.6,STILL=30

/** Where chains are nailed into it: right, up, towards the viewer. */
const NAILS:readonly Vec3[]=[[0,11,16],[-33,20,14],[34,20,14],[-15,3,17],[17,2,17],[-48,10,12],[48,10,12],[0,24,9]]
/** The mark of the seal: how large it is, and where it lies while the giant is a range of mountains. */
const MARK=9
export const resting=(yaw:number,radius:number)=>{const s=sin(yaw),c=cos(yaw),v=8-distance(radius);return {at:[v*s,15,v*c] as Vec3,normal:[s*.8,.6,c*.8] as Vec3}}
export const stamp=(fx:Vfx,at:Vec3,normal:Vec3,r:number,k:number,time:number)=>{
  const up=(h:number)=>add(at,normal,h)
  fx.dome(at,normal,r,r*.16,mix(gold,cream,.3),k,CARD.ward,{spin:time*.03,seed:4,t:1});fx.dome(up(r*.13),normal,r*.6,r*.1,crimson,.95*k,CARD.ward,{spin:-time*.05,seed:3,t:1});fx.dome(up(r*.24),normal,r*.3,r*.05,cream,.8*k,CARD.ward,{spin:time*.08,seed:1,t:1});fx.card(at,r*1.2,gold,.1*k,CARD.glow,{normal})
}
/** How the rocks lie in its hand. */
const HANDFUL:readonly Vec3[]=[[0,-5,0],[-4.2,-4,3],[4,-4.2,2.6],[-1.6,-8.4,-1.4],[2.2,-6.4,5]]
type Rock={from:Vec3;to:Vec3;t0:number;life:number;size:number;spin:number;hit?:string}
type Crack={points:Vec3[];t0:number}

/** The pieces of the halo come in pairs, from below upwards. When each of them is in its place: */
const LOCK=(k:number)=>ACT.halo+1.9+(abs(k-4.5)-.5)*.95
/** A hand at some moment: where it is, how it is turned, and how far its fingers are closed. */
const grip=(at:Vec3,yaw:number,pitch:number,roll:number,fold:number|number[],spread=1):Grip=>({at,yaw,pitch,roll,fold:typeof fold==='number'?Array(5).fill(fold):fold,spread})
const blend=(a:Grip,b:Grip,q:number):Grip=>{const to=(x:number,y:number)=>x+(y-x)*q;return {at:mix(a.at,b.at,q),yaw:to(a.yaw,b.yaw),pitch:to(a.pitch,b.pitch),roll:to(a.roll,b.roll),fold:a.fold.map((v,i)=>to(v,b.fold[i])),spread:to(a.spread,b.spread)}}
/** The hand between the moments of a list. */
const between=(t:number,list:readonly (readonly [number,Grip])[])=>{
  const k=list.findIndex(([at])=>at>t);if(k<0)return blend(list.at(-1)![1],list.at(-1)![1],0)
  if(!k)return blend(list[0][1],list[0][1],0)
  return blend(list[k-1][1],list[k][1],smooth(list[k-1][0],list[k][0],t))
}

/**
 * An Ancient wakes. The range of mountains behind the Valley trembles, takes hold of its edge and stands up; the legends hold it off
 * together, nail it down with chains, and let a great seal fall on it that turns it back into mountains. The seal stays on them.
 * Where it wants to be is a function of the age of the event. `Weight` lets the stone follow, so it can be called off at any moment.
 */
export class Colossus {
  readonly of=ANCIENTS[0]
  readonly vfx=new Vfx()
  /** What is painted behind the lights: the clouds around it, and the emblems. */
  readonly back=new Vfx()
  readonly placed=placed()
  readonly pose:Pose
  private readonly weight:Weight
  /** How bright the ban and the gold are, how much snow lies, and the time. */
  readonly spell=[.3,0,0,0]
  readonly iris=[0,0,0,0]
  irisColor:Vec3=[1.5,1.05,.5]
  readonly blaze=[0,0,0,0]
  /** Where its heart is, and how strongly its light runs through the cracks. */
  readonly heart=[0,0,0,0]
  /** The air in its chest, how much the rock works, how far the chains swing. */
  readonly life=[0,0,0,0]
  slack=18
  /** What rain, sun, frost and storm do to its stone. */
  readonly weather=new Weathering()
  /** How hard it pulls at the isles to which it is chained, 0..1. */
  strain=0
  /** Seconds since the first crack. */
  t=0
  act:Act='omen'
  /** How much of the light it takes, how far the camera steps back, 0..1. */
  shade=0
  away=0
  /** How far it has come out of the haze in which it sleeps, 0..1. */
  near=0
  /** What can be heard. The listener takes it from here. */
  readonly sounds:{effect:AncientSound;at:Vec3;loud:number;variant:number}[]=[]
  /** For the tests: who has fought. */
  readonly fighters=new Set<string>()
  private readonly held=new Set<string>()
  private readonly aims=new Map<string,Mark>()
  private readonly rocks:Rock[]=[]
  private cracks?:Crack[]
  private readonly once=new Set<string>()
  private readonly struck=new Set<string>()
  /** What it looks at, and since when. */
  watching=false
  private echoes=0
  private greeting=0
  /** Direct blows stagger the mask. An eclipse weakens the seal and a blood moon hardens it. */
  answer(w:World,at:Vec3,peace=false){
    if(this.t>=ACT.sink||w.skies.still)return 'The mountain rests'
    this.flinch(peace?1:0,at)
    this.flashes.push({at:[...at],t:this.t,r:peace?10:6})

    this.greeting=this.t+2
    if(peace){
      this.weight.push('nod',[.7])
      this.leave()
      this.sounds.push({effect:'shine',at,loud:.8,variant:0})
      return 'The Ancient accepts your vow and returns to sleep'
    }
    const need=this.required(w)
    if(++this.echoes>=need){
      this.leave()
      this.sounds.push({effect:'seal',at,loud:.94,variant:0})
      return 'The seal holds'
    }
    this.sounds.push({effect:'ward',at,loud:.85,variant:2})
    return 'Seal '+this.echoes+' / '+need
  }
  required(w:World){
    const base=w.sign?.kind==='totality'?2:w.sign?.kind==='bloodmoon'?5:w.sign?.kind==='souls'?2:3
    const bound=w.ruin?.kind==='tree'&&w.ruin.t>=18&&w.ruin.t<48
    return max(1,base-(w.sanctuary?.seals??0)-(bound?1:0))
  }
  get seals(){return this.echoes}
  private attention:{at:Vec3;t:number}={at:[0,4,0],t:0}
  private hurt=0
  private calling=0
  private shook=0
  private readonly R:number
  /** `wide`: the viewer sees the whole map, so the camera may step back for it. */
  constructor(readonly yaw:number,radius:number,private readonly random:()=>number=Math.random,readonly wide=true){
    this.R=radius;this.pose=asleep(yaw,distance(radius));this.weight=new Weight(this.pose)
  }
  /** A point seen from the middle of the map: right, up, towards the viewer. */
  at(u:number,h:number,v:number):Vec3{const s=sin(this.yaw),c=cos(this.yaw);return [u*c+v*s,h,v*c-u*s]}
  private from([x,y,z]:Vec3):Vec3{const s=sin(this.yaw),c=cos(this.yaw);return [x*c-z*s,y,x*s+z*c]}
  get over(){return this.t>=ACT.end}
  get risen(){return this.t>ACT.hands-3&&this.t<ACT.calm+2}
  /** While it lasts, nobody begins anything else. */
  get active(){return this.t<ACT.calm}
  /** Animals run while the earth moves. */
  get dread(){return this.t>1.5&&this.t<ACT.battle+1||this.t>GAZE&&this.t<GAZE+7||!!this.strike}
  get line(){
    const r=this.strike?.r??-1;if(r>BARRIERS[2].met&&r<BARRIERS[4].met&&this.weather.worn>.35)return this.weather.name+' wears the stone down \u00b7 its fist grows weak'
    return LINES.filter(([at])=>at<=this.t).at(-1)?.[1]??''
  }
  /** The height of the picture that it needs above the middle of the map, for a camera at this angle that looks from `turn` beside it. */
  top(pitch:number,turn=0){return 69*cos(pitch)+distance(this.R)*sin(pitch)*max(0,cos(turn))+4}
  /** Called off: it lies down from wherever it is. */
  leave(){if(this.t<ACT.sink){this.t=ACT.sink;this.sounds.length=0;this.rocks.length=0;this.once.add('called')}}

  /** The way the fist falls, seen from the middle of the map: from beside its head to the ground in front of it. */
  private way(){const {R}=this,from:Vec3=[-R*.9,74,-R*1.12],to:Vec3=[-R*.12,20,R*.06];return {from,to,d:unit(add(to,from,-1))}}
  /** How far along that way the front of the hand wants to be, `r` seconds after it began to fall. */
  private fallen(r:number){
    const keys:[number,number][]=[[0,0]]
    for(const [k,{f,met,gone}] of BARRIERS.entries()){keys.push([met,f-.03]);keys.push(k<4?[gone,f+.004]:[REPEL,f-.012])}
    const k=keys.findIndex(([at])=>at>r);if(k<0)return keys.at(-1)![1]
    if(!k)return 0
    const [a,p]=keys[k-1],[b,q]=keys[k],t=(r-a)/(b-a)
    return p+(q-p)*(k===1?t**1.7:k%2?.55*t+.45*t*t*(3-2*t):t)
  }
  /** Its strike: which hand, and the seconds since it fell. */
  private get strike(){const {t}=this;return t>=STRIKE.T&&t<HIT+REPEL+4.2&&!this.once.has('called')?{i:STRIKE.i,r:t-HIT}:undefined}
  /** The fist on its way. Shoulder, arm and fist are one line, so the whole weight of the mountain is behind it. */
  private struckWith(r:number,time:number):Grip{
    const {from,to}=this.way(),press=r>BARRIERS[4].met?.35*sin(time*7.3)*(1-smooth(REPEL-.5,REPEL,r)):0,front=add(mix(from,to,this.fallen(r)),[press*.4,press*.3,0]),d=unit(add(front,this.from(this.placed.sockets[0]),-1))
    return grip(add(front,d,-14.5*1.28),Math.atan2(d[0],d[2]),Math.asin(-d[1]),0,1,.35)
  }
  /** Where the hands want to be. */
  private hand(i:0|1,t:number,time:number,breath:number):Grip{
    const s=i?1:-1,{R}=this,t0=ACT.hands+i*2.6,called=this.once.has('called')
    const below=grip([s*46,-44,-46],-s*.16,-.2,0,.5),above=grip([s*R*.9,30,-R*.7],-s*.1,-.45,s*.1,.02,1.35),rim=grip([s*R*.81,9.5,-R*.56],-s*.16,.3,s*.06,.12)
    const hold=blend(rim,rim,0),bound=grip([s*R*1.06,6,-R*.66],-s*.3,.1,-s*.55,.95)
    // First the palm, then one finger after the other.
    hold.fold=hold.fold.map((v,f)=>v+.42*smooth(t0+3.2+f*.16,t0+3.7+f*.16,t)+.07*max(0,sin(time*.9-f*.6))**3)
    const push=span(t,ACT.rise-.4,ACT.rise+.6,ACT.rise+2.6,ACT.rise+3.4)+span(t,ACT.rise+5,ACT.rise+5.8,ACT.rise+7.6,ACT.rise+8.4)+span(t,ACT.rise+9.8,ACT.rise+10.6,ACT.rise+12.8,ACT.rise+13.6)
    hold.at=add(hold.at,[0,-1.3*push,.8*push]);hold.pitch+=.07*push;hold.fold=hold.fold.map(v=>v+.14*push)
    const start:[number,Grip][]=[[t0,below],[t0+2.3,above],[t0+2.6,above],[t0+3.1,rim],[t0+3.3,hold]],sleep:[number,Grip][]=[[ACT.sink+1.5+i,bound],[ACT.sink+7.5+i,below]]
    if(called)return blend(this.pose.hands[i],below,smooth(ACT.sink,ACT.sink+7,t))
    // The struggle against the chains.
    const pull=span(t,ACT.seal+2.4,ACT.seal+3.4,SHUT-1,SHUT+.6),strain=sin(time*2.7+i*2)*pull+.5*sin(time*6.1+i)*pull
    bound.at=add(bound.at,[-s*2.6*strain,2.4*strain,1.6*strain]);bound.roll+=.1*strain
    // The right one lets go of the edge and hangs open over the Valley.
    const open=grip([R*.82,28+1.3*breath,-R*.36],-1.3,-.28,1.05,[.62,.5,.36,.28,.1].map((v,f)=>v+.06*sin(time*.8-f*.7)),1.2),home=i?open:hold
    if(i){
      const list:[number,Grip][]=[...start,[ACT.eye-1.4,hold],[ACT.eye+1.8,open]]
      for(const T of THROWS)list.push([T,open],[T+1.2,grip([R*1.14,-3,-R*.42],-.5,.5,.1,.1,1.2)],[T+1.6,grip([R*1.12,-1,-R*.44],-.5,.2,.1,.8)],[T+2.4,grip([R*1.02,36,-R*.86],-.2,-1.55,.15,.5,1.2)],[T+2.8,grip([R*1.03,38,-R*.92],-.2,-1.75,.15,.5,1.2)],[T+3.25,grip([R*.74,37,-R*.42],-.5,-.8,.1,.4,1.2)],[T+3.8,grip([R*.75,32,-R*.52],-.55,-.45,.1,.02,1.4)],[T+4.6,open])
      // While the other one strikes, this one holds on to the edge.
      list.push([STRIKE.T-.8,open],[STRIKE.T+.3,above],[STRIKE.T+.9,hold],[ACT.seal+1.1,hold],[ACT.seal+2.9,bound],...sleep)
      return between(t,list)
    }
    const r=t-HIT,{T}=STRIKE
    if(r>=0&&r<REPEL)return this.struckWith(r,time)
    // It is drawn back beside the head and closes. In the end it is thrown far behind the shoulder.
    const high=grip([-R*.98,56,-R*1.36],.28,-.75,0,.95,.5),list:[number,Grip][]=[...start,[T-.6,hold],[T+1.3,high],[T+1.9,{...high,at:add(high.at,[-1.5,2,-5])}],[HIT,this.struckWith(0,time)],[HIT+REPEL,this.struckWith(REPEL-.01,time)],
      [HIT+REPEL+.8,grip([-R*1.2,50,-R*1.2],.5,-1,-.5,.05,1.5)],[HIT+REPEL+1.7,grip([-R*1.14,38,-R*.95],.4,-.7,-.4,.25,1.2)],[HIT+REPEL+3.4,hold],[ACT.seal+.8,hold],[ACT.seal+2.6,bound],...sleep]
    return between(t,list)
  }
  /** The pose that belongs to this moment. */
  private want(t:number,time:number):Pose{
    const {pose:{yaw,back,gaze}}=this,rest=asleep(yaw,back),{rise,halo,eye,battle,seal,sink}=ACT,called=this.once.has('called'),breath=sin(time*1.16)
    // It stands up in three heaves, and has to rest between them.
    const up=.34*smooth(rise+.3,rise+3,t)+.33*smooth(rise+5.4,rise+8,t)+.33*smooth(rise+10.2,rise+13.2,t),sag=2.4*span(t,rise-1.6,rise-.4,rise-.2,rise+.8)+1.6*span(t,rise+3.2,rise+4.8,rise+5,rise+6)+1.6*span(t,rise+8.2,rise+9.6,rise+9.8,rise+10.8)
    const down=.45*smooth(sink,sink+4,t)+.55*smooth(sink+5,sink+10,t),awake=smooth(rise,halo,t)*(1-down)
    const wind=span(t,GAZE,GAZE+1.2,GAZE+1.5,GAZE+2),glare=span(t,GAZE+1.6,GAZE+2.3,GAZE+6.8,GAZE+8),{T}=STRIKE,raised=span(t,T,T+1.5,T+2.3,HIT+.4),press=span(t,HIT-.35,HIT+.7,HIT+REPEL-.1,HIT+REPEL+.4)*(1-.35*this.weather.worn),reel=span(t,HIT+REPEL,HIT+REPEL+.6,HIT+REPEL+1.8,HIT+REPEL+3.4),deep=press*smooth(HIT+.4,HIT+BARRIERS[4].met,t)
    const fling=THROWS.reduce((n,T)=>n+span(t,T+1.8,T+2.6,T+2.8,T+3.2),0),thrown=THROWS.reduce((n,T)=>n+span(t,T+2.8,T+3.3,T+3.8,T+5),0),bound=span(t,seal+1.5,seal+3.5,sink+1,sink+5),fight=span(t,seal+2.4,seal+3.4,SHUT-1,SHUT+.6)
    // The head turns to what it looks at, and the eye is there first.
    const [u,h,v]=this.from(this.attention.at),watching=span(t,eye+2.5,eye+4,SHUT-2,SHUT),turn=max(-.36,min(.36,Math.atan2(u,v+back)*1.15))*watching*(1-glare)*(1-.7*press),low=(max(-.1,min(.16,.1-(h-8)*.012)))*watching
    // At first the head is one more peak. It rises out of the rock bowed, and only then it turns out to have a face.
    const bowed=smooth(rise+6,rise+11,t)*(1-smooth(halo-2.4,halo+2.4,t)*(1-smooth(SHUT-.15,SHUT+1.3,t)))*(1-smooth(sink+2,sink+8,t))
    const blink=1-(t>eye+4&&t<seal?.9*bell(((t-eye)%6.7-.1)/.3):0)
    return {yaw,back,sunk:called?rest.sunk+(this.pose.sunk-rest.sunk)*(1-smooth(sink,sink+8,t)):ASLEEP*(1-up*(1-down))+sag+.35*breath*awake-5*raised-9*press,
      lean:.06*(1-awake)+.02+.05*sag*.3-.05*wind+.07*glare+.1*press+.1*deep-.12*reel-.06*raised-.05*this.hurt+.09*bound+.03*fight*sin(time*2.7)-.03*fling+.05*thrown,
      sway:.012*sin(time*.43)*awake+.035*fight*sin(time*2.1+1)-.03*fling+.03*thrown-.24*raised-.3*press-.05*deep+.1*reel,twist:.02*sin(time*.31)*awake-.26*raised+.3*press+.14*deep-.2*reel+.16*fling-.18*thrown+.05*fight*sin(time*2.4),
      shrug:[0,.7].map((o,i)=>(.35+.6*awake)*sin(time*1.16-o)+(i?1.4*fling-2*press:5*raised+7*press)-1.5*bound),
      straight:[t<HIT+REPEL?smooth(HIT-.1,HIT+.45,t):1-smooth(HIT+REPEL,HIT+REPEL+.5,t),0],
      tuck:1-smooth(rise+8.4,rise+14,t)*(1-smooth(sink+3,sink+9.5,t)),nod:.8*bowed-.12*awake+.025*sin(time*1.16-.5)*awake+low-.2*wind+.17*glare+.06*press-.2*reel-.1*this.hurt+.12*bound*(1-bowed),gaze:turn,tilt:.03*sin(time*.37)*awake-turn*.18+.12*raised+.16*press-.09*reel+.06*fight*sin(time*1.9),
      open:smooth(eye,eye+1.6,t)*(1-smooth(SHUT,SHUT+.5,t))*(1-.28*wind+.0*glare)*(1-.4*reel)*(1-.35*bound)*blink,look:[max(-.5,min(.5,(turn-gaze)*4))*(watching?1:0),watching*(.12*sin(time*.7)-1.6*low)],
      ring:Array.from({length:HALO},(_,k)=>smooth(LOCK(k)-1.1,LOCK(k),t)*(1-smooth(SHUT+.6+k*.2,SHUT+2.6+k*.2,t))),spin:-1.1*(1-smooth(halo,halo+6.6,t))+.06*sin(time*.11)+.05*fight*sin(time*2),
      peaks:rest.peaks.map((v,k)=>v+17*smooth(rise+k*.8,rise+6+k*.8,t)*(1-smooth(sink+k*.5,sink+5+k*.5,t))),hands:[this.hand(0,t,time,breath),this.hand(1,t,time,breath)]}
  }
  private first(name:string,when:boolean){if(!when||this.once.has(name))return false;this.once.add(name);return true}

  update(w:World,dt:number){
    const still=w.skies.still
    this.weather.update(w,still?9:dt)
    // Worn stone gives way sooner: the last barrier needs less time to throw the fist back.
    const held=this.strike?.r??-1;if(!still)this.t+=dt*(held>BARRIERS[4].met+.3&&held<TUNE?1+1.1*this.weather.worn:1)
    else{
      // Nothing may move: it simply stands there for a while, and is gone.
      this.calling+=dt;this.t=this.calling<STILL&&!this.once.has('called')?PORTRAIT:ACT.end
      if(this.over){this.shade=this.away=0;this.free(w);return}
    }
    const {t}=this,{hands,rise,halo,eye,battle,seal,sink,calm,end}=ACT;this.act=ACTS.filter(a=>ACT[a]<=t).at(-1)??'omen'
    const time=still?0:w.time;this.attend(w);const blow=this.strike,rush=(i:number)=>blow?.i===i&&blow.r>-.1&&blow.r<REPEL+.3?3.4:1;this.weight.follow(this.want(t,time),still?0:dt,[rush(0),rush(1)])
    this.shade=still?1:smooth(0,hands,t)*(1-smooth(sink+3,end-1,t));this.near=still?1:smooth(4,rise+3,t)*(1-smooth(sink+5,end,t))
    this.away=this.wide?still?1:smooth(1.5,rise+2,t)*(1-smooth(sink+4,end-.4,t)):0
    this.hurt+=((!!blow&&blow.r>REPEL&&blow.r<REPEL+2.4||t>seal-1&&t<seal+2?1:0)-this.hurt)*(1-exp(-dt*2))
    assemble(this.pose,this.placed)
    const {open}=this.pose,{eye:look,heart}=this.placed,awake=span(t,rise,halo,SHUT,sink+2)
    this.spell[0]=.3+.3*span(t,rise,rise+4,eye,battle)+.2*this.hurt+1.1*this.lit(w)*(1-.6*smooth(sink+4,calm,t))+.08*sin(time*2.2)
    this.spell[1]=max(.16*smooth(halo,eye,t)*(1-smooth(SHUT+2,sink,t)),open);this.spell[2]=w.seasons.snow;this.spell[3]=time
    const omen=w.sign?.kind
    this.irisColor=omen==='bloodmoon'?[1.9,.16,.09]:omen==='totality'?[.42,.8,2]:omen==='souls'?[.3,1.6,1.1]:[1.5,1.05,.5]
    this.iris.splice(0,4,...look,open*(1+.12*sin(time*1.7)+.7*span(t,GAZE+1.6,GAZE+2.3,GAZE+6.4,GAZE+7.5)))
    this.heart.splice(0,4,...heart,.75*span(t,2,hands,rise+1,halo)+.5*smooth(halo,eye,t)*(1-smooth(SHUT,SHUT+.6,t))+.7*span(t,STAMP,STAMP+1,SHUT-.3,SHUT+.2)+.4*span(t,GAZE,GAZE+1.5,GAZE+7,GAZE+8))
    this.life.splice(0,3,still?0:sin(time*1.16)*(.3+.9*awake),still?0:.1+.3*span(t,2,rise,halo,eye)+.12*awake,still?0:3+5*span(t,seal+2.4,seal+3.4,SHUT-1,SHUT+1))
    this.slack=18*(1-.94*span(t,seal+1.2,seal+2.8,sink+1,sink+5))
    this.strain=still?0:max(.45*span(t,hands,rise,halo,battle),...[.4,5.5,10.3].map(a=>span(t,rise+a-.4,rise+a+.4,rise+a+2,rise+a+3.4)),.85*span(t,STRIKE.T,STRIKE.T+1.5,HIT+REPEL,HIT+REPEL+2),span(t,seal+2.4,seal+3.4,SHUT-1,SHUT+1),.5*span(t,sink,sink+2,sink+7,sink+10))
    if(!still)this.story(w,dt)
    this.lead(w)
  }
  /** How much of the old ban the legends have lit, 0..1. */
  private lit(w:World){const n=max(1,w.creatures.length);let sum=0;for(let i=0;i<n;i++)sum+=smooth(0,.3,this.t-this.lands(i,n));return sum/n}
  /** When the emblem of a pet reaches the chains. */
  private lands(i:number,n:number){return ACT.seal+1.9+i*min(.5,2.6/n)}
  /** It looks at whoever attacks it, or at whoever is near the rocks it throws; and sometimes at you. */
  private attend(w:World){
    const {t,attention}=this
    this.watching=w.hero.exploring&&!w.skies.still&&t>ACT.eye&&t<SHUT&&gap(this.placed.eye,w.hero.eyes)<62
    if(this.watching){
      this.attention={at:w.hero.eyes,t}
      if(this.first('noticed',gap(this.placed.eye,w.hero.eyes)<22)){
        this.weight.push('nod',[.45])
        this.sounds.push({effect:'challenge',at:this.placed.eye,loud:.57,variant:0})
        this.greeting=t+2
      }
      return
    }
    if(t-attention.t<2.1)return
    const busy=w.creatures.filter((c,i)=>this.held.has(c.id)&&this.fires(c,i,w)>.4),c=busy[floor(this.random()*busy.length)]
    this.attention={at:c?[...c.center] as Vec3:this.random()<.3?this.at(0,-4,this.R*2):this.at((this.random()-.5)*this.R,3,(this.random()-.5)*this.R),t}
  }
  /** What happens once: the shocks, the sounds, the answers of the island. */
  private story(w:World,dt:number){
    const {t,placed:p}=this,hear=(effect:AncientSound,at:Vec3,loud:number,variant=0)=>{
      this.sounds.push({effect,at,loud,variant})
      if(this.sounds.length>8)this.sounds.shift()
    }
    const deep=this.at(0,0,-this.R)
    // Dismissal jumps to the descent. Do not replay every skipped impact at once.
    if(this.once.has('called')){
      if(this.first('retreat',true))hear('sink',deep,.42)
      return
    }
    // The lake trembles as long as something moves below it.
    if((t<ACT.halo+2||t>ACT.sink&&t<ACT.calm-2)&&(this.shook-=dt)<0){
      this.shook=.12+.12*this.random()
      for(let i=0;i<6;i++){const a=this.random()*tau,d=this.R*.9*this.random()**.5,x=d*cos(a),z=d*sin(a);if(w.place.wet(x,z)){w.ripple([x,w.place.surface(x,z)+.06,z],.2,1.6+this.random()*2.2,.75,1.3);break}}
    }
    if(this.first('gather',t>3))w.wilds.homage.gaze(w.wilds.troops,add(deep,[0,26,0]),400,ACT.hands+3,{wait:.02})
    if(this.first('rumble',t>.6))hear('rumble',deep,.8)
    if(this.first('fracture',t>6.2))hear('grind',deep,.52)
    for(const i of [0,1] as const)if(this.first('slam'+i,t>ACT.hands+3.1+i*2.6)){
      const at=p.palms[i];hear('palm',at,1,i);this.dust(w,at,26)
      const [x,,z]=at,k=min(1,this.R*.93/hypot(x,z));w.scars.mark(w,x*k,z*k,5,'crack',sunny)
    }
    for(const [i,at] of [.4,5.5,10.3].entries())if(this.first('heave'+i,t>ACT.rise+at)){hear('grind',deep,.92-.08*i,i);for(const u of [-46,-24,24,46])this.dust(w,this.at(u,16-this.pose.sunk,-distance(this.R)+17),7)}
    if(this.first('pieces',t>ACT.halo))hear('halo',p.crown,.82)
    for(let k=5;k<HALO;k++)if(this.first('lock'+k,t>LOCK(k))){hear('lock',p.pieces[k],.64+.07*(k-5),k-5);this.weight.push('nod',[.05]);this.weight.push('lean',[.02])}
    if(this.first('whole',t>LOCK(9)+.5))hear('shine',p.crown,.78)
    if(this.first('eye',t>ACT.eye+.5)){hear('awaken',p.eye,1);for(const c of w.creatures.slice(0,3))w.hail(c.id)}
    if(this.first('battle',t>ACT.battle))hear('challenge',p.eye,.8)
    // What it dug out breaks into five as the hand opens. Each piece leaves with the speed of the hand.
    for(const [j,T] of THROWS.entries())if(this.first('throw'+j,t>T+FREE)){
      hear('throw',p.palms[1],.85,j);this.dust(w,p.palms[1],14)
      for(let i=0;i<5;i++){
        const a=this.random()*tau,d=this.R*(.12+.34*this.random()),o=HANDFUL[i]
        this.rocks.push({from:this.cupped(o),to:[d*cos(a),0,d*sin(a)],t0:t,life:1.9+i*.3,size:2.8+1.4*this.random(),spin:this.random()*6})
      }
    }
    for(const r of [...this.rocks]){
      const q=(t-r.t0)/r.life;if(q<.74)continue
      hear('rock',this.path(r,q),.6);this.burst(w,this.path(r,.74),r.size);this.rocks.splice(this.rocks.indexOf(r),1)
    }
    if(this.first('focus',t>GAZE))hear('charge',p.eye,.7)
    if(this.first('sun',t>GAZE+1.7))hear('gaze',p.eye,.87)
    const front=this.wards(),fist=p.palms[0]
    if(this.first('gathers',t>STRIKE.T+.4))hear('charge',fist,.83,1)
    if(this.first('falls',t>HIT))hear('fall',fist,.93)
    for(const [k,{at,normal}] of front.entries()){
      const {met,gone}=BARRIERS[k]
      if(this.first('met'+k,t>HIT+met)){hear('ward',at,.69+.07*k,k);this.spray(w,at,normal,16)}
      if(k<4&&this.first('gone'+k,t>HIT+gone)){hear('shatter',at,.77,k);this.spray(w,at,normal,30)}
    }
    if(this.first('tune',t>HIT+TUNE))hear('shine',front[4].at,.82)
    if(this.first('driven',t>HIT+REPEL)){
      hear('repel',front[4].at,1);this.dust(w,fist,24)
      this.weight.push('lean',[-.3]);this.weight.push('nod',[-.5]);this.weight.push('twist',[-.4]);this.weight.push('sway',[.14]);this.weight.push('shrug',[3,0])
    }
    if(this.first('seal',t>ACT.seal+.5))hear('halo',p.eye,.75)
    const n=w.creatures.length
    for(let i=0;i<n;i++)if(this.first('nail'+i,t>this.lands(i,n))){
      const nail=this.nails()[i%NAILS.length];if(i<8)hear('chain',nail,.83,i);this.flashes.push({at:nail,t,r:7});this.weight.push('sway',[(i%2?-1:1)*.05]);this.weight.push('twist',[(i%2?1:-1)*.05])
    }
    if(this.first('fights',t>STAMP))hear('strain',deep,.9)
    if(this.first('shut',t>SHUT)){
      hear('seal',p.eye,1);this.weight.push('sunk',[7]);this.weight.push('lean',[.12])
      for(const u of [-50,-30,-10,10,30,50])this.dust(w,this.at(u,18,-this.R-2),9)
    }
    if(this.first('sinks',t>ACT.sink+1))hear('sink',deep,.89)
    if(this.first('echo',t>ACT.sink+5.8))hear('grind',deep,.5,2)
    if(this.first('calm',t>ACT.calm))hear('peace',p.crown,.55)
    if(this.first('peace',t>ACT.calm-3))w.wilds.homage.gaze(w.wilds.troops,add(deep,[0,14,0]),400,5.5,{bows:true,lamps:1,wait:.03})
  }
  private dust(w:World,[x,y,z]:Vec3,n:number){
    const {random}=this,{spark}=w.effects.stage
    for(let i=0;i<n;i++){const a=random()*tau,d=6*random();spark([x+d*cos(a),y-1,z+d*sin(a)],[cos(a)*3,2+3*random(),sin(a)*3],i%3?[.62,.6,.68]:[1,.8,.45],.35+.4*random(),1.2+random(),-3)}
  }
  /** Light that sprays off a barrier. */
  private spray(w:World,at:Vec3,n:Vec3,count:number){
    const {random}=this,{spark}=w.effects.stage
    for(let i=0;i<count;i++){const v=unit([random()-.5,random()-.5,random()-.5]),k=6+13*random();spark(add(at,v,3),[v[0]*k+n[0]*9,v[1]*k+n[1]*9,v[2]*k+n[2]*9],i%3?[1,.82,.5]:[.8,.95,1],.22+.3*random(),.5+.7*random(),-5)}
  }
  private burst(w:World,at:Vec3,size:number){
    const {random}=this,{spark}=w.effects.stage
    for(let i=0;i<22;i++){const a=random()*tau,b=random()*PI,v=4+6*random();spark(at,[v*cos(a)*sin(b),v*cos(b),v*sin(a)*sin(b)],i%3?[.66,.62,.7]:[1,.82,.5],.25+.12*size,.8+.5*random(),-7)}
    this.flashes.push({at,t:this.t,r:size*2.4})
  }
  private readonly flashes:{at:Vec3;t:number;r:number}[]=[]
  private path(r:Rock,q:number):Vec3{q=1-(1-min(1,q))**2.7;const p=mix(r.from,r.to,q);return [p[0],r.from[1]*(1-q)+16*sin(PI*min(1,q*.86))+2*q,p[2]]}

  /** Everybody turns to it, gathers power, and goes back to a life of their own when it is over. */
  private lead(w:World){
    const {t}=this,on=t>=ACT.eye+2.6&&t<ACT.sink-1
    this.aims.clear();const blow=this.strike,fronts=blow&&this.wards()
    if(!on)return this.free(w)
    const {eye,heart,palms,fetters}=this.placed,places=[eye,heart,fetters[0],palms[1],fetters[1],palms[0]]
    for(const [i,c] of w.creatures.entries()){
      if(!this.held.has(c.id)){
        if(!w.idle(c)||c.passage||w.social.suspended.has(c.id))continue
        this.held.add(c.id);w.social.suspended.add(c.id);c.dueling=true
        Object.assign(w.social.actors.get(c.id)!,{state:'charge',target:undefined,reaction:0,dueling:false})
      }
      const at=blow?blow.r<REPEL?fronts![this.duty(i,blow.r)].at:palms[blow.i]:t>STAMP?eye:t>ACT.seal-1?heart:places[i%places.length],rock=this.rocks.find(r=>r.hit===c.id)
      const center=rock?this.path(rock,(t-rock.t0)/rock.life):at
      this.aims.set(c.id,{center,position:center,radius:4,centered:true,air:1})
      const force=this.fires(c,i,w);c.firing=force>.15
      // It feels each attack where it lands.
      if(force<.2)this.struck.delete(c.id)
      else if(force>.85&&!rock&&!this.struck.has(c.id)){this.struck.add(c.id);this.flinch(places.indexOf(at),at)}
    }
    // Each stone is met by somebody who has not much else to do.
    for(const r of this.rocks)if(!r.hit){const free=w.creatures.filter(c=>this.held.has(c.id)&&!this.rocks.some(o=>o.hit===c.id));r.hit=free[floor(this.random()*free.length)]?.id}
    for(const id of this.held)if(!w.find(id))this.held.delete(id)
  }
  /** The five barriers in front of a hand: where each stands, and which way it bulges: towards the fist. */
  private wards(){const {from,to,d}=this.way(),normal=this.at(...unit([-d[0]*.75,.72,-d[2]*.75+.3]));return BARRIERS.map(({f})=>({at:this.at(...mix(from,to,f)),normal}))}
  /** Which barrier a pet holds. When it breaks, it helps with the next one. */
  private duty(i:number,r:number){const first=BARRIERS.findIndex(b=>r<b.gone);return r>TUNE-.8?4:max(first,i%5)}
  private flinch(place:number,at:Vec3){
    const s=this.random()<.5?-1:1
    if(place===0){this.weight.push('nod',[-.34]);this.weight.push('tilt',[.22*s])}
    else if(place===1){this.weight.push('lean',[-.14]);this.weight.push('shrug',[1.6,1.6])}
    else{const i=at===this.placed.palms[1]||at===this.placed.fetters[1]?1:0;this.weight.push('at'+i,[(i?1:-1)*5,5,-7]);this.weight.push('fold'+i,[1.6,1.4,1.2,1,1.3]);this.weight.push('twist',[(i?1:-1)*.12])}
  }
  /** What a pet looks at. */
  foe(id:string){return this.aims.get(id)}
  private free(w:World){
    for(const id of this.held){
      const c=w.find(id),a=w.social.actors.get(id);w.social.suspended.delete(id)
      if(c)c.firing=c.dueling=false
      if(a)Object.assign(a,{state:'roam',target:undefined,reaction:0,next:w.social.clock+9000+this.random()*7000})
    }
    this.held.clear()
  }
  /** How strongly a pet attacks now, 0..1. They take turns, so that each power can be seen. */
  private fires(c:Creature,i:number,w:World){
    const {t}=this,n=w.creatures.length
    if(w.skies.still)return i<6?1:0
    if(!this.held.has(c.id)||t<ACT.battle)return 0
    const rock=this.rocks.find(r=>r.hit===c.id)
    if(rock){const q=(t-rock.t0)/rock.life;return smooth(.42,.6,q)}
    // Against the look of the sun, and at the end, all of them act as one.
    if(t>GAZE&&t<GAZE+8.5||t>=ACT.seal-.5&&t<STAMP+.6||t>SHUT-.2)return 0
    // While it fights the chains, everybody holds it down.
    if(t>=STAMP+.6)return smooth(STAMP+.6+i%6*.2,STAMP+1.6+i%6*.2,t)*(1-smooth(SHUT-.7,SHUT-.2,t))
    if(t>STRIKE.T-.6&&t<ACT.seal-.5)return 0
    const round=max(5.6,n*.62),q=(t-ACT.battle)/round-i/n,f=fract(q)*round
    return q<0?0:span(f,0,.5,2.5,3)
  }

  /** The sky while it is awake: late dusk above a sea of cloud, and warm where the eye looks. */
  tint(sky:Sky):Sky{
    const k=this.shade;if(!k)return sky
    const {t}=this,dim=k*max(span(t,STRIKE.T,HIT-.4,HIT+REPEL+.4,HIT+REPEL+2.4),.8*span(t,ACT.seal+2,STAMP,SHUT+1,SHUT+3.5))
    const warm=this.pose.open*.16,to=(c:ArrayLike<number>,t:Vec3,q:number)=>[0,1,2].map(i=>c[i]+(t[i]-c[i])*q) as Vec3
    return {...sky,low:to(sky.low,[.55+warm,.55+warm*.6,.8],.82*k) as Color,high:to(sky.high,[.1+warm*.3,.1+warm*.1,.31],.9*k) as Color,cloud:to(sky.cloud,[.6+warm,.59+warm*.5,.83],.7*k) as Color,stars:max(sky.stars,1.1*k),
      shade:to(to(sky.shade,[.36,.37,.56],.6*k),[.2,.21,.38],.62*dim),air:to(sky.air,[.6+warm,.6+warm*.5,.8],.6*k),sun:to(to(sky.sun,[.42+warm*2,.42+warm,.56],.72*k),[.2,.21,.36],.7*dim)}
  }

  draw(w:World){
    const fx=this.vfx,{back,placed:p,pose,t,R}=this,view=w.effects.vfx,still=w.skies.still,time=still?0:w.time
    for(const v of [back,fx]){v.begin(time);v.right=view.right;v.up=view.up;v.eye=view.eye;v.magnify=view.magnify}
    this.fissures(w,time)
    if(this.risen)this.clouds(time)
    if(still){this.volley(w,time);this.gleam(time);return}
    if(this.watching&&this.greeting>t)fx.card(p.eye,7+3*(this.greeting-t),sunny,.65,CARD.ring,{normal:p.face})
    if(w.ruin?.kind==='tree'&&this.risen){
      const tree=w.ruin,growth=span(tree.t,8,18,48,54)*span(t,ACT.hands,ACT.rise,ACT.sink,ACT.calm)
      const bark:Vec3=[.37,.21,.08],leaf:Vec3=tree.t>41?[1,.72,.24]:[.39,.97,.56]
      if(growth>0)for(const [side,wrist] of p.fetters.entries()){
        const from=add(tree.at,[0,5,0])
        let last=from
        for(let i=1;i<=32;i++){
          const progress=growth*i/32,u=min(1,progress*1.5),wrap=max(0,progress*3-2),a=side*PI+progress*15+wrap*10
          const r=2*sin(u*PI)+4*wrap
          const end=add(mix(from,wrist,u),[cos(a)*r,12*sin(u*PI)+sin(a)*r,wrap*4])
          fx.pipe(last,end,.83-.37*progress,bark,.96,PIPE.column,i)
          fx.pipe(add(last,[0,.51,0]),add(end,[0,.51,0]),.12,leaf,.88,PIPE.beam,i)
          if(i%3===0)fx.gem(end,[cos(a),.6,sin(a)],1.8,.64,leaf,.6,1,.32)
          last=end
        }
      }
    }
    if(w.sanctuary&&this.risen){
      const site=w.sanctuary,strength=site.progress(w.time,false)*span(t,ACT.hands,ACT.rise,ACT.sink,ACT.calm)
      for(const [i,at] of p.sockets.entries()){
        const pulse=(time*.34+i*.5)%1
        fx.pipe(bellCrown,at,.14+.09*site.seals,site.light,.58*strength,PIPE.beam,i)
        fx.card(mix(bellCrown,at,pulse),3.7,site.light,strength*bell(pulse),CARD.star)
      }
    }
    if(w.sign&&pose.open>.1){
      const tone=this.irisColor
      for(let j=0;j<HALO;j+=2){
        const at=p.pieces[j],to=p.pieces[(j+2)%HALO]
        fx.pipe(at,to,.31,tone,.68*pose.open,PIPE.beam,j)
        fx.card(at,3.5,tone,.86*pose.open,CARD.star,{spin:time+j})
      }
    }
    this.torrents(time);this.join(time);this.gleam(time)
    for(const r of this.rocks){
      const q=(t-r.t0)/r.life,at=this.path(r,q),d:Vec3=[sin(q*7+r.spin),cos(q*5+r.spin),sin(q*4)+.3]
      this.stone(at,d,r.size)
      // It glows where the air rubs it.
      const tail=this.path(r,max(0,q-.12));if(q>.02){fx.pipe(tail,at,r.size*.75,ember,.7,PIPE.fire+TAPER,r.spin);fx.pipe(tail,at,r.size*.4,sunny,.6,PIPE.flame+TAPER,r.spin+3)}
      fx.card(at,r.size*1.7,ember,.35,CARD.glow)
    }
    this.dig(time);this.meteor(w,time);this.guard(w,time)
    for(const f of [...this.flashes]){
      const q=(t-f.t)/.9;if(q>=1){this.flashes.splice(this.flashes.indexOf(f),1);continue}
      fx.card(f.at,f.r*(.6+1.5*q),cream,.8*(1-q),CARD.wave,{normal:[sin(f.t*7)*.5,1,cos(f.t*7)*.5]});fx.card(f.at,f.r*1.9*(1-q*.4),sunny,(1-q)**2,CARD.flare);fx.card(f.at,f.r*2,ember,.6*(1-q),CARD.glow)
    }
    this.volley(w,time);this.stare(w,time);this.close(w,time)
    const {open}=pose
    if(open>.05&&t<SHUT+1){const q=span(t,GAZE+1,GAZE+2,GAZE+6.4,GAZE+7.6);w.effects.light={at:mix(p.eye,[0,16,0],.62),radius:46+14*q,color:[.6*open*(.7+.5*q),.4*open*(.7+.5*q),.2*open]}}
    // After it, gold dust rises from the closed ground.
    const calm=span(t,ACT.sink+6,ACT.calm,ACT.end-3,ACT.end)
    if(calm)for(let i=0;i<60;i++){const f=fract(time*.07+i*.618),a=i*2.4+f,d=R*.95*fract(i*.377)**.5;fx.card([d*cos(a),2+f*24,d*sin(a)],.35+.2*(i%3),i%3?gold:cream,calm*bell(f),i%4?CARD.glow:CARD.star,{spin:a})}
  }
  /** Cracks that run over the land from the side where it sleeps. They follow the ground step by step. */
  private open(w:World){
    const {random,R}=this,list:Crack[]=[],{place}=w
    for(let i=0;i<13;i++){
      let a=PI/2-this.yaw+PI+(i/12-.5)*2.7,x=0,z=0
      const d=R*(i%3===2?.5:.93);x=d*cos(a);z=d*sin(a);a+=PI
      const points:Vec3[]=[];let bend=0
      for(let k=0;k<26;k++){
        const y=place.surface(x,z);points.push([x,y+.16,z])
        bend=bend*.4+(random()-.5)*1.5;x+=1.35*cos(a+bend);z+=1.35*sin(a+bend)
        if(hypot(x,z)>R*.97)break
      }
      list.push({points,t0:i*.38+(i%3===2?1.4:0)})
    }
    return list
  }
  private fissures(w:World,time:number){
    const fx=this.vfx,{t}=this,cracks=this.cracks??=this.open(w),fade=(1-smooth(ACT.sink,ACT.calm,t))*(1-.45*smooth(ACT.eye,ACT.battle,t))
    if(!fade)return
    for(const [i,{points,t0}] of cracks.entries()){
      const long=min(points.length-1,(t-t0-.4)*5)
      for(let k=0;k<long;k++){
        const a=points[k],b=mix(a,points[k+1],min(1,long-k)),wide=(.34+.16*sin(k*2.3+i))*(1-k/points.length*.7)
        // Nothing hangs in the air where the land steps, and below water it is only a glow.
        if(abs(points[k+1][1]-a[1])>1.6||w.place.wet(a[0],a[2])){if(k%3===0&&w.place.wet(a[0],a[2]))fx.card(a,2,sunny,.35*fade,CARD.glow,{flat:true});continue}
        const beat=.75+.25*sin(time*2.6-k*.5+i)
        fx.pipe(a,b,wide,cream,fade*beat,PIPE.beam,i);fx.pipe(a,b,wide*2.6,ember,.55*fade*beat,PIPE.beam,i)
        if(k%4===1)fx.pipe(a,add(a,[0,3.4+1.6*sin(i+k),0]),.8,sunny,.3*fade*beat,PIPE.shaft)
      }
      if(long>0){const k=fract(time*.35+i*.37),q=points[floor(k*long)];if(q)fx.card(add(q,[0,k*5,0]),.4,sunny,fade*bell(k),CARD.star,{spin:i})}
    }
  }
  /** It stands in a sea of cloud, which hides where the mountain ends. */
  private clouds(time:number){
    const {back,pose,t}=this,k=smooth(ACT.hands-1,ACT.rise,t)*(1-smooth(ACT.sink+7,ACT.calm+1.5,t))
    for(let i=0;i<22;i++){
      const u=(i/21-.5)*2.5*this.R+4*sin(time*.07+i*2),near=i%3,h=-9+2.4*sin(i*1.9+time*.13)+near*1.5
      back.card(this.at(u,h,-this.R*1.02-12+near*5),15+4*sin(i*3.1),mist,.62*k,CARD.mist,{seed:i,wide:1.7})
    }
    for(const [i,g] of pose.hands.entries()){const [u,,v]=g.at;for(let j=0;j<2;j++)back.card(this.at(u+(i?1:-1)*(6+j*7),-7+j*2,v-9+j*4),12,mist,.5*k,CARD.mist,{seed:i*5+j,wide:1.5})}
  }
  /** Earth and water run down from its shoulders as it stands up. */
  private torrents(time:number){
    const fx=this.vfx,{t,pose}=this,k=span(t,ACT.rise,ACT.rise+2,ACT.halo+1,ACT.halo+6)+.8*span(t,ACT.sink-1,ACT.sink+1,ACT.sink+7,ACT.calm)
    if(k<=0)return
    const {back:b,sunk}=pose
    for(let i=0;i<54;i++){
      const life=1.5+(i%5)*.22,f=fract(time/life+i*.618),s=i%2?1:-1,u=s*(5+46*fract(i*.377)),top=24-sunk,h=top-3-46*f*f-4*f,at=this.at(u+1.5*sin(i),h,-b+16+5*f+3*sin(i*1.7))
      if(h<-14)continue
      if(i%3)fx.gem(at,[sin(time*3+i),cos(time*2.6+i),.4],(1.1+.9*(i%4)*.5)*k,(.5+.28*(i%3))*k,stones[i%3],.05,min(1,k))
      else{fx.pipe(add(at,[0,5,0]),at,.5+.3*(i%2),water,.7*k*(1-f*.5),PIPE.water,i);fx.card(at,2.4,water,.3*k,CARD.glow)}
    }
    for(let i=0;i<16;i++){const f=fract(time*.3+i*.382),u=(i/15-.5)*104;this.back.card(this.at(u,22-sunk-30*f,-b+20),5+7*f,[.62,.6,.7],.42*k*bell(f),CARD.mist,{seed:i})}
  }
  /** A great circle is written behind the head, and the pieces of the halo take shape on it out of splinters and light, two by two from below. */
  private join(time:number){
    const fx=this.vfx,{t,pose,placed:p}=this,{halo}=ACT
    if(t<halo-.6||t>ACT.sink+4)return
    const n=p.face,[side,up]=around(n),on=(a:number,r:number,h=0)=>add(add(add(p.crown,side,r*cos(a)),up,r*sin(a)),n,h),angle=(k:number)=>{const d=add(p.pieces[k],p.crown,-1);return Math.atan2(d[0]*up[0]+d[1]*up[1]+d[2]*up[2],d[0]*side[0]+d[1]*side[1]+d[2]*side[2])}
    const last=LOCK(HALO-1),drawn=smooth(halo-.4,halo+2.2,t),show=drawn*(1-smooth(last+.9,last+2.6,t)),r=gap(p.pieces[0],p.crown)
    if(show>.01){
      const behind=add(p.crown,n,-2.5)
      fx.card(behind,r*1.34,cream,.95*show,CARD.ward,{normal:n,spin:.5*(1-drawn)+time*.03,seed:4,t:drawn});fx.card(add(p.crown,n,-6),r*1.72,mix(gold,ember,.35),.65*show,CARD.ward,{normal:n,spin:-time*.05,seed:3,t:smooth(halo+.6,halo+3,t)})
    }
    for(const [k,q] of pose.ring.entries()){
      const at=p.pieces[k],lock=LOCK(k),near=(t-lock+1.7)/1.7
      if(near>0&&near<1)for(let i=0;i<14;i++){
        // Splinters fly in on curved ways, faster and faster, and become one stone.
        const g=max(0,min(1,near*1.35-i*.025)),far=(1-g*g)*(9+7*fract(i*.618)),a=i*2.4+g*2.6,o=add(add(add(at,side,far*cos(a)),up,far*sin(a)),n,far*.5*sin(i*1.7)),s=(.5+.5*fract(i*.377))*bell(g*.94+.03)
        fx.gem(o,[cos(a+g*4),sin(a+g*3),sin(i)],2.6*s,.95*s,stones[i%3],.12);if(i%2)fx.card(o,1.5*s,sunny,.7*s,CARD.glow)
      }
      if(q>.02&&q<.99)fx.card(at,7,sunny,.5*bell(q),CARD.glow)
      const hit=(t-lock)/.9;if(hit<=0||hit>=1)continue
      // It locks into its place, and the light runs on to its neighbours along the ring.
      fx.card(at,15*(1-hit*.5),cream,(1-hit)**2,CARD.flare);fx.card(at,9,ember,.6*(1-hit),CARD.glow)
      const a=angle(k);for(const d of [-1,1])for(let j=0;j<7;j++){const f=j/7*.62*min(1,hit*2.4),g=(j+1)/7*.62*min(1,hit*2.4);fx.pipe(on(a+d*f,r,.8),on(a+d*g,r,.8),.4*(1-j/9),j<3?cream:sunny,(1-hit)*(1-j/8),PIPE.beam,j)}
    }
    const whole=(t-last-.7)/2.4
    if(whole>0&&whole<1){
      // Complete: one light runs all the way round, and the air behind the head flares up.
      const o=1-whole,run=whole**.7*tau
      for(let j=0;j<26;j++){const a=-PI/2+run-j*.075,b=a-.08;if(j*.075<run)for(const d of [1,-1])fx.pipe(on(d*a+(d<0?PI:0),r,.9),on(d*b+(d<0?PI:0),r,.9),.55*(1-j/28),j<5?cream:sunny,bell(whole*.9+.08)*(1-j/26),PIPE.beam,j)}
      for(let i=0;i<2;i++){const g=whole-i*.1;if(g>0)fx.card(p.crown,r*(1+.9*g),i?gold:cream,.8*o*o,CARD.wave,{normal:n})}
    }
    const {open}=pose
    if(open>.02)fx.card(p.crown,27,sunny,.13*open*(1+.1*sin(time)),CARD.glow)
  }
  /** A point in the palm of its right hand: across, away from the palm (negative), towards the fingers. */
  private cupped([x,y,z]:Vec3):Vec3{const {yaw,pitch}=this.pose.hands[1],h=y*cos(pitch)-z*sin(pitch),v=y*sin(pitch)+z*cos(pitch);return add(this.placed.palms[1],this.at(x*cos(yaw)+v*sin(yaw),h,v*cos(yaw)-x*sin(yaw)))}
  /** One rock: rough, dark, and hot where it has just been torn out. */
  private stone(at:Vec3,d:Vec3,size:number,heat=.8){
    const fx=this.vfx,[u,v]=around(unit(d))
    for(let i=0;i<4;i++){const e=unit(add(add(d,u,.55*cos(i*1.6)),v,.55*sin(i*1.6)));fx.gem(add(add(at,e,-size*.8),u,.22*size*cos(i*2.4)),e,size*(1.75-.16*i),size*(.66-.07*i),stones[i%3],.05)}
    for(let i=0;i<3;i++){const e=unit(add(add(d,u,cos(i*2.1)),v,sin(i*2.1)));fx.gem(add(at,e,-size*.75),e,size*1.5,size*.13,i%2?ember:sunny,.9,heat)}
  }
  /** Below the mist its hand digs out a lump of rock. It holds it while it winds up, so that it can be seen what it is going to throw. */
  private dig(time:number){
    const fx=this.vfx,{t}=this,T=THROWS.find(T=>t>T+.9&&t<T+FREE&&!this.once.has('throw'+THROWS.indexOf(T)))
    if(T===undefined)return
    const k=smooth(T+.9,T+1.5,t),at=this.cupped([0,-4,0])
    for(const [i,o] of HANDFUL.entries())this.stone(this.cupped(o),[sin(i*2.1),cos(i*1.7),sin(i+1)],4.2*k,.6+.4*k)
    fx.card(at,9,ember,.3*k,CARD.glow)
    // Earth runs out between its fingers.
    for(let i=0;i<14;i++){const f=fract(time*1.1+i*.618);fx.gem(add(at,this.at(4*sin(i*2.4),-3-16*f*f,4*cos(i*2.4))),[sin(time*4+i),1,cos(i)],.9*k*(1-f),.4*k*(1-f),stones[i%3],.05)}
  }
  /** What falls out of the sky burns: a bow of white heat in front of the hand, and a long tail of fire behind it. */
  private meteor(w:World,time:number){
    const blow=this.strike;if(!blow||blow.r>REPEL+.4)return
    const fx=this.vfx,{back}=this,{i,r}=blow,g=this.pose.hands[i],d=this.at(sin(g.yaw)*cos(g.pitch),-sin(g.pitch),cos(g.yaw)*cos(g.pitch)),[u,v]=around(d),palm=this.placed.palms[i]
    const speed=(this.fallen(r+.1)-this.fallen(r-.35))/.45,charge=smooth(-FALL+.6,-.2,r),heat=(r<0?.5*charge:min(1,.6+speed*.9))*(1-smooth(REPEL-.1,REPEL+.35,r)),size=13.5,front=add(palm,d,9)
    if(heat<=.02)return
    if(r<.1){
      // It gathers: light and stone stream into the closing hand.
      const g=charge*(1-smooth(-.15,.1,r))
      for(let j=0;j<22;j++){const f=fract(time*.8+j*.618),a=j*2.4+f*2,far=30*(1-f)**1.4,o=add(add(add(palm,u,far*cos(a)),v,far*sin(a)),d,far*.4*sin(j)),p=add(add(add(palm,u,far*1.2*cos(a-.22)),v,far*1.2*sin(a-.22)),d,far*.48*sin(j));fx.pipe(p,o,.32,j%3?sunny:cream,.85*g*bell(f),PIPE.streak+TAPER,j);if(j%3===0)fx.gem(o,[sin(a),cos(a),f],1.4*bell(f)*g,.6*bell(f)*g,stones[j%3],.15)}
      fx.card(palm,17*g,ember,.6*g,CARD.glow);fx.card(palm,24*g*(.8+.2*sin(time*13)),cream,.6*g*g,CARD.flare)
    }
    if(r>-.12&&r<REPEL+.4){
      const long=(24+46*max(0,speed))*smooth(-.1,.25,r),tail=add(front,d,-long-size)
      for(let j=0;j<7;j++){const f=fract(time*.5+j/7);back.card(add(add(add(front,d,-long*(.35+.9*f)-size),u,5*sin(j*2.4)),v,5*cos(j*2.4)),size*(.8+1.1*f),[.24,.19,.27],.5*heat*bell(f),CARD.mist,{seed:j})}
      for(const [w,l,c,o,style] of [[1.35,1,crimson,.6,PIPE.fire],[1.1,.8,ember,.9,PIPE.fire],[.8,.5,sunny,.8,PIPE.flame]] as const)fx.pipe(mix(front,tail,l),add(front,d,-1),size*w,c,o*heat,style+TAPER,w*7)
      // Tongues of fire part at the front of the hand, wrap around it, and are torn off behind it.
      for(let j=0;j<30;j++){
        const a=j*tau/30+.3*sin(time*1.6+j),beat=.7+.3*sin(time*(12+j%5)+j*2.4),wide=size*(1.12+.14*(j%3)),trail=(.45+.75*fract(j*.618))*(long*.9+size)*beat,curl=.35+.25*sin(time*5+j)
        const nose=add(add(add(front,u,size*.5*cos(a)),v,size*.5*sin(a)),d,1),hip=add(add(add(front,u,wide*cos(a+.12)),v,wide*sin(a+.12)),d,-size*.8),waist=add(add(add(front,u,wide*.92*cos(a+curl)),v,wide*.92*sin(a+curl)),d,-size*.8-trail*.45),end=add(add(add(front,u,wide*.62*cos(a+curl*2)),v,wide*.62*sin(a+curl*2)),d,-size-trail)
        fx.pipe(hip,nose,.8,j%3?sunny:cream,.5*heat*beat,PIPE.streak,j);fx.pipe(waist,hip,2,j%2?sunny:ember,.5*heat*beat,PIPE.fire,j+5);fx.pipe(end,waist,2,j%2?ember:crimson,.5*heat*beat,PIPE.fire+TAPER,j+9)
      }
      // Streaks that leave the bow and are left behind.
      for(let j=0;j<26;j++){const a=j*2.4+.4*sin(time+j),f=fract(time*(1.7+.5*fract(j*.377))+j*.618),o=size*(.75+.5*f**.6),at=add(add(add(front,u,o*cos(a)),v,o*sin(a)),d,-f*(long+10)*.8);fx.pipe(add(at,d,-(3+long*.16)),at,.16+.14*fract(j*.77),j%3?sunny:cream,heat*bell(f*.9+.1),PIPE.streak+TAPER,j)}
      // The air in front of it is pressed together until it shines.
      for(let j=0;j<4;j++)fx.card(add(front,d,1.6-j*2.8),size*(.55+.3*j),j?sunny:cream,(.95-.18*j)*heat,CARD.wave,{normal:d})
      fx.card(front,size*1.7,sunny,.22*heat,CARD.glow);fx.card(front,size*2.5,ember,.4*heat,CARD.glow);fx.card(front,size*(2.4+.3*sin(time*17)),cream,.4*heat*heat,CARD.flare)
      w.effects.light={at:mix(front,[0,12,0],.35),radius:44,color:[.75*heat,.36*heat,.14*heat]}
    }
    const {blaze}=this;blaze[0]=front[0];blaze[1]=front[1];blaze[2]=front[2];blaze[3]=max(blaze[3],1.5*heat)
  }
  /** Five barriers in its way, each built differently. The pets hold them; four break, and the last one throws the hand back. */
  private guard(w:World,time:number){
    const blow=this.strike;if(!blow||blow.r>REPEL+2.6)return
    const fx=this.vfx,{back}=this,{i,r}=blow,walls=this.wards(),n=walls[0].normal,d=this.at(...this.way().d),[u,v]=around(n),all=w.creatures.filter(c=>this.held.has(c.id)),tune=smooth(TUNE-.5,REPEL-.3,r),after=(r-REPEL)/2.6
    const on=(at:Vec3,a:number,o:number,h=0)=>add(add(add(at,u,o*cos(a)),v,o*sin(a)),n,h),tones=[hex('#3fb0ff'),hex('#ffab2a'),hex('#b06cff'),hex('#35dd9c'),gold]
    for(const [k,b] of BARRIERS.entries()){
      const last=k===4,opens=-FALL+.5+k*.32,born=smooth(opens,opens+1,r)
      if(!born)continue
      const own=all.length?powerOf(all[(k+i*2)%all.length]).tone:tones[k],tone=mix(mix(tones[k],own as Vec3,last?.08:.12),white,.4*(last?tune:0)),{normal}=walls[k],met=r-b.met,gone=(r-b.gone)/.85
      const press=met<0?0:last?smooth(0,TUNE-b.met-.3,met)*(1-tune):min(1,met/(b.gone-b.met)),bump=met<0?0:exp(-met*5)*sin(met*26)*1.1,high=b.r*[.3,.46,.36,.62,.5][k]*(1+(last?.25*tune:0)),at=add(add(walls[k].at,normal,-high),d,met<0?0:1.4*press+bump-(last?3.5*tune:0))
      if(gone>=1||last&&after>=1)continue
      const broke=max(0,gone),left=last?1-smooth(0,1,after):(1-broke)**2,grown=last?1+.16*tune+(after>0?.9*after**.6:0):1+.22*broke,size=b.r*grown,a=born*left,shine=met>0?.25*exp(-met*3)+.3*press*(.5+.5*sin(time*31)):0,front=max(0,BARRIERS.findIndex(q=>r<q.gone)),o=min(1,((k===front?.95:.55)+shine+(last?.3*tune:0))*a)
      const turn=(q:number)=>q*time*.25*(1-(last?tune:0))
      // A bowl of light over the pets, in layers. `skin` is a part of it around its top, lifted by `h`.
      const skin=(q:number,h:number,color:Vec3,alpha:number,style:number,more:{seed?:number;t?:number;spin?:number}={})=>fx.dome(add(at,normal,high*(1-q*q)+h),normal,size*q,max(.4,high*q*q),color,alpha,style,more)
      const ward=(q:number,h:number,seed:number,c:Vec3,alpha:number,spin:number)=>skin(q,h*(1+3*broke)*(1-(last?.6*tune:0)),c,o*alpha,CARD.ward,{seed:seed+(h?0:.5),t:born,spin:turn(spin)})
      const out=(q:number,tilt:number)=>unit(add(add(add([0,0,0],u,cos(q)),v,sin(q)),normal,tilt))
      if(k===0){ward(1,0,0,tone,1,.3);ward(.6,1.6,0,mix(tone,white,.4),.85,-.5)}
      else if(k===1){ward(1,0,1,tone,1,.3);ward(.7,1.8,1,mix(tone,crimson,.4),.9,-.6);fx.card(at,size*1.16,mix(tone,white,.2),.6*o,CARD.ward,{normal,seed:3,t:born,spin:turn(-.2)})}
      else if(k===2){ward(1,0,2,tone,1,.2);ward(.44,2.2,1,mix(tone,white,.4),.95,-.7);for(let j=0;j<6;j++){const q=j*tau/6+turn(.35);fx.dome(on(at,q,size*1.02,0),out(q,.7),size*.25,size*.07,mix(tone,white,.25),.95*o,CARD.ward,{seed:0,t:born,spin:-turn(.8)})}}
      else if(k===3){ward(1,0,3,tone,1,.25);ward(.74,2.2,3,mix(tone,white,.3),.9,-.5);ward(.46,4.4,3,mix(tone,gold,.4),.9,.8);for(let j=0;j<8;j++){const q=j*tau/8+turn(.25);for(let g=0;g<4;g++)fx.pipe(on(at,q+g*.05,size*(1-g*.18),high*(1-(1-g*.18)**2)),on(at,q+g*.05+.05,size*(.82-g*.18),high*(1-(.82-g*.18)**2)),.13,tone,.7*o,PIPE.beam,j)}}
      else{
        ward(1,0,4,tone,1,.12);ward(.55,2,1,mix(tone,white,.45),.85,-.4);ward(.84,-1.4,2,mix(tone,white,.3),.35,.2);fx.card(at,size*1.24,mix(tone,crimson,.4*(1-tune)),.7*o,CARD.ward,{normal,seed:3,t:born,spin:turn(-.18)})
        const m=min(10,all.length);for(let j=0;j<m;j++){const q=j*tau/m+turn(-.3)+PI/2;fx.card(on(at,q,size*1.1,2.4),2.8,mix(powerOf(all[j]).tone,white,.35),a,CARD.sigil,{seed:sigil(all[j].id),t:born,normal:out(q,.5)})}
        // While they set it right, light runs from its rim up to its top.
        if(tune>0&&after<0)for(let j=0;j<24;j++){const f=fract(time*1.4+j*.618),q=j*tau/24,p=1-f,z=max(0,.86-f);fx.pipe(on(at,q+f*.5,size*p,high*(1-p*p)+.4),on(at,q+f*.5+.05,size*z,high*(1-z*z)+.4),.24,j%3?gold:white,tune*bell(f),PIPE.streak,j)}
      }
      // Crystals stand around its rim and carry it.
      const posts=8+k*2;for(let j=0;j<posts;j++){const q=j*tau/posts+turn(k%2?-.3:.3),foot=on(at,q,size*(1.04+.5*broke),-.8-6*broke);fx.gem(foot,out(q,1.6),(1.7+.35*k)*born*(1-broke),(.42+.07*k)*born*(1-broke),mix(tone,white,j%2?.1:.45),.7,min(1,1.2*a))}
      if(met>0){
        // Rings run down the bowl from where it is hit, and the glass begins to crack.
        const hit=add(at,normal,high+.8),wide=last?8:5
        for(let j=0;j<3;j++){const f=(met-j*.13)/.8;if(f>0&&f<1)skin(.12+.88*f,.3,j?tone:white,(1-f)*a,CARD.wave)}
        if(gone<0||last&&after<0){for(let j=0;j<2;j++){const f=fract(time*1.6+j/2);skin(.1+.75*f,.3,tone,.55*(1-f)*(last?1-.5*tune:1)*a,CARD.wave)}fx.card(hit,wide*(2+.3*sin(time*23)),white,.5*a,CARD.flare);fx.card(hit,wide*1.1,sunny,.22*a,CARD.glow)}
        const crack=last?.62*press:.25+.75*press;if(crack>.01&&after<0)skin(.35+.62*crack,.4,mix(tone,white,.6),.95*a*(last?min(1,press*4):1),CARD.shatter,{t:crack,seed:k*3})
      }
      if(broke>0&&!last)for(let j=0;j<34;j++){
        const q=j*2.4,far=size*(.2+.8*fract(j*.618)**.5)*(1+.55*broke),e=add(on(at,q,far,high*max(0,1-(far/size)**2)),d,(5+13*fract(j*.377))*broke);e[1]-=9*broke*broke
        fx.gem(e,[sin(q+broke*5),cos(q*1.7+broke*4),sin(j)],(1.2+2.4*fract(j*.77))*(1-broke),(.6+.9*fract(j*.29))*(1-broke),j%3?tone:white,.75,.9*(1-broke*.6),.14)
      }
      if(broke>0&&!last){fx.card(at,size*(.5+1.5*broke**.6),mix(tone,white,.4),(1-broke)**1.5,CARD.wave,{normal});fx.card(at,size*1.5*(1-broke*.6),white,(1-broke)**3,CARD.flare)}
      // Everybody holds the wall that is theirs.
      if(after<0||!last)for(const [j,c] of all.entries())if(this.duty(j,r)===k&&broke<=0){
        const {tone:own,other,beam:[style]}=powerOf(c),end=on(at,j*2.4+time*.1,size*(last?1.02:1)),force=min(1,.45+press*.5+(last?.6*tune:0))*born
        this.fighters.add(c.id);fx.pipe(c.muzzle,end,.2+(last?.3*tune:0),own,force,style,j);if(last&&tune>0)fx.pipe(c.muzzle,end,.6*tune,other,.5*tune,PIPE.beam,j)
        fx.card(c.muzzle,1.3+1.6*(last?tune:0),own,force,CARD.glow);fx.card(end,1.8,mix(own,white,.4),force,CARD.glow)
      }
    }
    if(after>0&&after<1){
      // Its own force comes back at it.
      const at=walls[4].at,palm=this.placed.palms[i],o=1-after,ray=1-smooth(.1,.5,after),tip=mix(at,palm,min(1,after*9))
      fx.pipe(at,tip,3.2*ray,white,ray,PIPE.beam,1);fx.pipe(at,tip,6*ray,gold,.7*ray,PIPE.coil,2);fx.pipe(at,tip,9*ray,sunny,.4*ray,PIPE.shaft,3)
      for(let j=0;j<4;j++){const f=after*1.3-j*.07;if(f>0&&f<1)fx.card(add(at,n,f*34),BARRIERS[4].r*(.4+1.7*f),j%2?gold:white,(1-f)*(1-.15*j),CARD.wave,{normal:n})}
      fx.card(at,58*o,white,o**2,CARD.flare);fx.card(palm,40*o,cream,o**3,CARD.flare)
      if(after<.75)for(let j=0;j<18;j++){const q=j*2.4,f=after/.75;fx.gem(add(palm,this.at(16*f*cos(q),9*f*sin(q)-22*f*f,8*f*sin(j))),[sin(q+f*4),cos(q),.4],(1.6+1.8*fract(j*.618))*(1-f),(.7+.8*fract(j*.377))*(1-f),stones[j%3],.06)}
    }
  }
  /** The sun behind the mask. */
  private gleam(time:number){
    const fx=this.vfx,{pose:{open},placed:{eye},t}=this
    if(open<.03)return
    const beat=1+.06*sin(time*2.1)
    fx.card(eye,1.5*open*beat,cream,.9*open,CARD.glow);fx.card(eye,5*open*beat,sunny,.36*open,CARD.glow);fx.card(eye,15*open,ember,.11*open,CARD.glow)
    fx.card(eye,8*open*beat,cream,.7*open,CARD.flare)
    const f=(t-ACT.eye-.5)/3.4
    if(f>0&&f<1){
      // Its first look goes out over the whole Valley.
      for(let i=0;i<3;i++){const g=f*1.15-i*.08;if(g>0&&g<1)fx.card(eye,6+62*g**.7,i?sunny:cream,(1-g)**1.6*(1-.25*i),CARD.wave,{normal:this.placed.face})}
      fx.card(eye,44*(1-f*.5),cream,(1-f)**2,CARD.flare)
      for(let i=0;i<2;i++)fx.card(this.at(0,1.2+i*.4,-this.R*.6),this.R*(.2+1.7*max(0,f-i*.1)),i?ember:sunny,.75*(1-f),CARD.wave,{flat:true})
    }
  }
  /** The legends attack, each with the power of its own story. */
  private volley(w:World,time:number){
    const fx=this.vfx,{blaze}=this;let best=0
    for(const [i,c] of w.creatures.entries()){
      const q=this.fires(c,i,w),aim=this.aims.get(c.id)
      if(q<=.01||!aim)continue
      this.fighters.add(c.id)
      const {tone,other,beam:[style,coat],bead}=powerOf(c),from=c.muzzle,size=max(.55,min(1.5,.4+.16*max(c.height,c.length*.5))),rock=this.rocks.some(r=>r.hit===c.id)
      const to=rock?aim.center:add(aim.center,[sin(time*1.3+i)*1.4,cos(time*1.1+i*2)*1.4,0]),far=gap(from,to),tip=mix(from,to,min(1,q*1.35))
      fx.pipe(from,tip,.34*size,cream,.75*q,PIPE.beam,i);fx.pipe(from,tip,.62*size,tone,q,style,i+3);fx.pipe(from,tip,1.15*size,other,.5*q,coat,i+8)
      fx.card(from,1.9*size,tone,q,CARD.glow)
      const n=max(3,min(7,floor(far/12)))
      for(let k=0;k<n;k++){const f=fract(time*.8+k/n);fx.card(mix(from,tip,f),1.15*size,mix(tone,[1,1,1],.35),q*bell(f),bead,{spin:bead===CARD.clock?0:time*.8+k,t:1})}
      if(q<.7)continue
      const hit=(q-.7)/.3
      fx.card(tip,6*size,tone,.85*hit,CARD.glow);fx.card(tip,(3+.5*sin(time*9+i))*size,mix(tone,[1,1,1],.6),hit,CARD.star,{spin:time*.7+i})
      const f=fract(time*1.4+i*.3);fx.card(tip,(1.5+6*f)*size,tone,hit*(1-f),CARD.wave,{normal:add(tip,from,-1)})
      if(!rock){for(let k=0;k<3;k++){const f=fract(time*1.1+k/3+i*.2);fx.gem(add(tip,[sin(k*2.1+i)*6*f,3*f-9*f*f,cos(k*2.1+i)*6*f]),[sin(time*4+k),1,.3],1*(1-f),.45*(1-f),stones[k],.1)}}
      if(!rock&&hit>=best){best=hit;blaze[0]=tip[0];blaze[1]=tip[1];blaze[2]=tip[2]}
    }
    blaze[3]+=(best-blaze[3])*.16
  }
  /** It looks at the Valley, and they hold a shield of all their emblems against the light. */
  private stare(w:World,time:number){
    const {t,back,placed:{eye}}=this,fx=this.vfx,k=span(t,GAZE-.2,GAZE+1.3,GAZE+7.2,GAZE+8.4)
    if(!k)return
    const beam=span(t,GAZE+1.6,GAZE+2.2,GAZE+6.6,GAZE+7.4),middle=this.at(0,17,-this.R*.22),face=add(eye,middle,-1),l=hypot(...face),n=face.map(v=>v/l) as Vec3
    const side:Vec3=[cos(this.yaw),0,-sin(this.yaw)],up:Vec3=[n[1]*side[2]-n[2]*side[1],n[2]*side[0]-n[0]*side[2],n[0]*side[1]-n[1]*side[0]],r=13.5
    fx.dome(add(middle,n,-3),n,r*1.12*(.6+.4*k),5,gold,k,CARD.ward,{spin:time*.1,seed:4,t:k});fx.dome(add(middle,n,1.4),n,r*.62,2.2,cream,.9*k,CARD.ward,{spin:-time*.16,seed:1,t:k});fx.card(add(middle,n,-1.4),r*1.4*(.6+.4*k),mix(gold,crimson,.5),.7*k,CARD.ward,{normal:n,spin:-time*.05,seed:3,t:k});fx.card(middle,r*1.1,sunny,.12*k*(.6+beam),CARD.glow)
    const all=w.creatures.filter(c=>this.held.has(c.id)),m=min(16,all.length)
    for(const [i,c] of all.entries()){
      const a=i*tau/max(1,all.length)+time*.12,at=add(add(middle,side,r*.86*cos(a)),up,r*.86*sin(a)),{tone,beam:[style]}=powerOf(c)
      if(i<m)back.card(at,2.1,mix(tone,[1,1,1],.3),k,CARD.sigil,{seed:sigil(c.id),t:k})
      this.fighters.add(c.id);fx.pipe(c.muzzle,mix(c.muzzle,at,k),.2,tone,.8*k,style,i);fx.card(c.muzzle,1.3,tone,.8*k,CARD.glow)
    }
    if(!beam)return
    const hit=add(middle,n,.6)
    fx.pipe(eye,hit,1.25*beam,cream,beam,PIPE.beam);fx.pipe(eye,hit,2.6*beam,sunny,.55*beam,PIPE.beam);fx.pipe(eye,hit,4.4*beam,ember,.3*beam,PIPE.shaft)
    fx.card(hit,15+sin(time*8),cream,.9*beam,CARD.flare);for(let i=0;i<3;i++){const f=fract(time*.9+i/3);fx.card(hit,3+15*f,i%2?sunny:cream,.7*beam*(1-f),CARD.wave,{normal:n})};fx.card(hit,8,sunny,.4*beam,CARD.glow)
    for(let i=0;i<14;i++){const f=fract(time*.9+i*.618),a=i*2.4;const d=add(add(add(hit,side,cos(a)*22*f),up,sin(a)*22*f),n,4*f);fx.pipe(mix(hit,d,.6),d,.32,i%2?sunny:cream,beam*(1-f),PIPE.streak+TAPER,i)}
  }
  /** The places where chains are nailed into it, on its chest and its shoulders. They move with it. */
  private nails():Vec3[]{const {sunk,lean}=this.pose,b=-distance(this.R);return NAILS.map(([u,h,v])=>this.at(u,h-sunk,b+v+h*lean))}
  /** Emblems fly out and nail chains of light into the stone. Then the great seal falls on it, and it is mountains again. */
  private close(w:World,time:number){
    const {t,back,placed:p}=this,fx=this.vfx,{seal,sink,calm}=ACT
    const {R}=this
    if(t<6){
      // The old seal breaks first.
      const {at,normal}=resting(this.yaw,R),k=1-smooth(3,5.5,t),crack=smooth(.4,2.6,t);stamp(back,at,normal,MARK*(1+.12*crack),.55*k,time)
      fx.card(at,MARK*1.5*crack,cream,.9*k*crack,CARD.shatter,{normal,t:crack,seed:3});fx.card(at,MARK*2,ember,.4*k*crack,CARD.glow)
      return
    }
    if(t<seal)return
    const n=w.creatures.length,nails=this.nails(),z=this.at(0,0,1),gone=1-smooth(sink+5,calm,t),tight=1-smooth(sink,sink+7,t)
    for(const [i,c] of w.creatures.entries()){
      const lands=this.lands(i,n),q=smooth(lands-1.5,lands,t),k=i%nails.length,home=add(nails[k],this.at((i/nails.length|0)*2.4,(i/nails.length|0)*1.2,1.2)),{tone,other,beam:[style]}=powerOf(c),light=mix(tone,[1,1,1],.35)
      if(!q)continue
      this.fighters.add(c.id)
      const way=(f:number)=>add(mix(c.center,home,f),[0,15*sin(PI*f),0]),at=way(q),s=max(2.4,min(4.2,34/n))
      if(q<1)for(let j=1;j<9;j++)fx.card(way(max(0,q-j*.022)),s*(.75-.07*j),j%2?tone:other,.6-.06*j,CARD.glow)
      back.card(at,s*1.6,tone,.6*gone,CARD.glow);back.card(at,s,light,gone,CARD.sigil,{seed:sigil(c.id),t:1})
      const hold=smooth(lands,lands+.6,t)*tight
      if(hold>.03&&this.held.has(c.id)&&t<SHUT)fx.pipe(c.muzzle,at,.17,tone,.5*hold,style,i)
      // From the nail a chain of light runs down on both sides, into the abyss.
      if(i<nails.length&&hold>.01){
        const [u]=NAILS[k],s=u<0||!u&&k%2?-1:1
        for(const [to,late] of [[this.at(u+s*34,-16,-this.R+6),0],[this.at(-s*(26+abs(u)*.4),-16,-this.R+2),.25]] as const){
          const f=smooth(lands+late,lands+late+.7,t),end=mix(home,to,f);if(!f)continue
          const links=floor(gap(home,end)/2.6),d=unit(add(end,home,-1)),side=unit([d[1]*z[2]-d[2]*z[1],d[2]*z[0]-d[0]*z[2],d[0]*z[1]-d[1]*z[0]]),wave=(1-smooth(SHUT-1,SHUT,t))*smooth(STAMP-1.5,STAMP,t)
          for(let j=0;j<links;j++){
            const g=(j+.5)/links,o=1.1*wave*sin(PI*g)*sin(time*9-j*.7+i),a=add(mix(home,end,g),side,o),b=add(a,d,1.25),e=add(a,d,-1.25)
            if(j%2)fx.pipe(e,b,.42,light,.95*hold,PIPE.beam,j);else{fx.pipe(add(e,side,.62),add(b,side,.62),.3,tone,.95*hold,PIPE.beam,j);fx.pipe(add(e,side,-.62),add(b,side,-.62),.3,tone,.95*hold,PIPE.beam,j)}
          }
          fx.pipe(home,end,1.5,tone,.16*hold,PIPE.beam,i)
        }
      }
    }
    // The ban runs along the old chains into the fetters.
    const ban=span(t,seal+1.5,seal+3,sink+5,calm)
    if(ban)for(let c=0;c<CHAINS;c++){
      const a=[0,1,2].map(i=>p.ends[c*6+i]) as Vec3,b=[3,4,5].map(i=>p.ends[c*6+i]) as Vec3
      for(let i=0;i<4;i++){const f=fract(time*.5+i/4);fx.card(mix(b,a,f),3,vermilion,ban*bell(f),CARD.glow)}
      fx.pipe(b,a,.5,vermilion,.4*ban*tight,PIPE.coil,c);if(c%2===0)fx.card(a,9,vermilion,.5*ban,CARD.glow)
    }
    // The great seal: it opens in the sky above the mountain, and falls around it.
    const born=smooth(seal+3.2,STAMP+.8,t),fall=smooth(STAMP+1.2,SHUT,t)**2.2,middle=this.at(0,88-62*fall-this.pose.sunk*smooth(SHUT,sink+6,t),-distance(this.R)+5),r=(26+34*born)*(1-.12*fall),show=born*(1-smooth(sink+1,sink+7,t))
    if(show>.01){
      for(const [q,h,tone,seed,turn] of [[1,0,gold,4,.06],[.8,4,crimson,3,-.1],[.56,8,cream,2,.14],[.32,12,gold,1,-.2]] as const){const k=add(middle,[0,h*(1-fall),0]);fx.dome(k,[0,1,0],r*q,r*q*.16,tone,show,CARD.ward,{spin:time*turn,seed,t:born})}
      fx.card(middle,r*1.1,gold,.07*show,CARD.glow,{flat:true})
      // Light falls from its rim like a cage.
      const cage=show*(1-smooth(SHUT,SHUT+1.5,t))
      for(let i=0;i<24;i++){const a=i/24*tau+time*.06,top=add(middle,[r*cos(a),0,r*sin(a)]),foot=add(top,[0,-(10+34*fall),0]);fx.pipe(top,foot,.16,i%3?cream:crimson,.8*cage*(.7+.3*sin(time*3+i)),PIPE.beam);if(i%3===0)fx.pipe(top,foot,1.1,gold,.22*cage,PIPE.shaft)}
    }
    // Where it lands, the ban is stamped on the mask.
    const lock=smooth(SHUT-.5,SHUT,t),lies=smooth(sink,sink+7,t),rest=resting(this.yaw,this.R),mark=mix(add(p.eye,p.face,2.6),rest.at,lies)
    if(lock)stamp(fx,mark,unit(mix(p.face,rest.normal,lies)),MARK+7*(1-lock),lock*(1-.45*lies),time)
    const shut=(t-SHUT)/2.6
    if(shut>0&&shut<1){
      const o=1-shut
      for(let i=0;i<3;i++){const g=shut-i*.09;if(g>0)fx.card(mark,8+70*g**.7,i?gold:cream,o*(1-.25*i),CARD.wave,{normal:p.face})}
      fx.card(mark,60*o,cream,o**2,CARD.flare);fx.card(mark,44,sunny,.7*o**2,CARD.glow)
      for(let i=0;i<3;i++)fx.card(this.at(0,1.4+i*.4,-this.R*.8),this.R*(.2+2.1*max(0,shut-i*.09)),i?gold:cream,.9*o,CARD.wave,{flat:true})
      for(let i=0;i<26;i++){const a=i*2.4,d=6+40*shut**.6*(.5+fract(i*.618));fx.gem(add(mark,this.at(d*cos(a),d*sin(a)*.8-16*shut*shut,6*fract(i*.37))),[cos(a),sin(a),.3],1.5*o,.5*o,i%3?gold:cream,.8,o)}
    }
  }
}
