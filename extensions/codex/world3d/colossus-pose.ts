import type {Vec3} from './gl'
import {BONES,CHAINS,FORE,HALO,KNUCKLES,NECK,PART,PARTS,PEAKS,RIDGES,RING,SHOULDER,UPPER} from './colossus-body'

const {sin,cos,PI,hypot,min,max,sqrt}=Math
const tau=2*PI
export type Matrix=Float32Array
/** a after b, both column by column. */
export const mul=(a:Matrix,b:Matrix,out:Matrix=new Float32Array(16))=>{
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]
  return out
}
export const move=(x:number,y:number,z:number)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1])
export const turnX=(a:number)=>new Float32Array([1,0,0,0,0,cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1])
export const turnY=(a:number)=>new Float32Array([cos(a),0,-sin(a),0,0,1,0,0,sin(a),0,cos(a),0,0,0,0,1])
export const turnZ=(a:number)=>new Float32Array([cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1,0,0,0,0,1])
export const grow=(k:number)=>new Float32Array([k,0,0,0,0,k,0,0,0,0,k,0,0,0,0,1])
/** How much larger the hands are than they were carved. */
const HANDS=1.28,HEAD=1.14
export const apply=(m:Matrix,[x,y,z]:Vec3):Vec3=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]
const chain=(...all:Matrix[])=>all.reduce((a,b)=>mul(a,b))

export type Grip={
  /** The wrist, seen from the middle of the map with the giant at the back: right, up, towards the viewer. */
  at:Vec3
  /** Which way the fingers lead, how far they point down, and how far the hand rolls. */
  yaw:number;pitch:number;roll:number
  /** For each finger, the thumb last: 0 is stretched, 1 closed. */
  fold:number[];spread:number}
export type Pose={
  /** Which way the giant looks over the map, and how far behind its middle it stands. */
  yaw:number;back:number
  /** How far the body is below its place, how it leans, rolls and turns. */
  sunk:number;lean:number;sway:number;twist:number
  /** How far the air in its chest lifts each shoulder. */
  shrug:number[]
  /** How far each arm is stretched into one straight line from the shoulder to the hand, 0..1. */
  straight:number[]
  nod:number;gaze:number;tilt:number
  /** How deep the head is drawn into the rock, 0..1: then only its peak looks out. */
  tuck:number
  /** The eye, 0..1, and where in its gap the light is. */
  open:number;look:number[]
  /** Each piece of the halo: 0 is lost in the dark, 1 is in its place. */
  ring:number[];spin:number
  /** How far each peak beside it stands out of the mist. */
  peaks:number[]
  hands:[Grip,Grip]}
/** How deep it sits while it is only a range of mountains, with its head drawn in. */
export const ASLEEP=13
export const asleep=(yaw:number,back:number):Pose=>({yaw,back,sunk:ASLEEP,lean:.06,sway:0,twist:0,shrug:[0,0],straight:[0,0],nod:0,gaze:0,tilt:0,tuck:1,open:0,look:[0,0],ring:Array(HALO).fill(0),spin:0,peaks:PEAKS.map(()=>-17),
  hands:[-1,1].map(s=>({at:[s*46,-44,-46] as Vec3,yaw:-s*.16,pitch:-.2,roll:0,fold:Array(5).fill(.5),spread:1})) as [Grip,Grip]})

type Spring=readonly [quick:number,damp:number]
/** How quickly each part follows, and how much it swings: heavy things late and with weight behind them, the eye at once. */
const SPRINGS={sunk:[2.3,.72],lean:[2.6,.55],sway:[2.1,.5],twist:[2.4,.55],nod:[3,.62],gaze:[1.9,.8],tilt:[2.4,.55],tuck:[2.4,.7],open:[15,.95],spin:[2,1],shrug:[2.6,.5],straight:[7,.9],look:[13,.9],ring:[5.2,.5],peaks:[2,.6],at:[4.4,.6],yaw:[4.6,.6],pitch:[4.6,.6],roll:[4.6,.6],fold:[8,.6],spread:[6,.7]} satisfies Record<string,Spring>
type Key=keyof typeof SPRINGS
/** Moves a pose towards another one the way heavy stone moves: it needs time to start, and it swings past before it rests. */
export class Weight {
  private readonly speeds=new Map<string,number[]>()
  constructor(readonly pose:Pose){}
  /** A push: it changes the speed, not the place. */
  push(key:string,by:number[]){const v=this.of(key,by.length);by.forEach((n,i)=>{v[i]+=n})}
  private of(key:string,n:number){let v=this.speeds.get(key);if(!v)this.speeds.set(key,v=Array(n).fill(0));return v}
  private pull(id:string,kind:Key,is:number[],want:readonly number[],dt:number,quick:number){
    const v=this.of(id,is.length),[slow,z]=SPRINGS[kind],w=slow*quick,n=Math.ceil(dt/.017),h=dt/n
    for(let i=0;i<is.length;i++)for(let k=0;k<n;k++){v[i]=(v[i]+w*w*(want[i]-is[i])*h)/(1+2*z*w*h);is[i]+=v[i]*h}
  }
  /** `dt` 0 puts it there at once. `haste`: how much quicker than usual each hand is. */
  follow(want:Pose,dt:number,haste:readonly number[]=[1,1]){
    const {pose}=this,all=(id:string,kind:Key,is:number[],to:readonly number[],quick=1)=>{if(dt)this.pull(id,kind,is,to,dt,quick);else to.forEach((v,i)=>{is[i]=v})}
    for(const key of ['sunk','lean','sway','twist','nod','gaze','tilt','tuck','open','spin'] as const){const one=[pose[key]];all(key,key,one,[want[key]]);pose[key]=one[0]}
    for(const key of ['shrug','straight','look','ring','peaks'] as const)all(key,key,pose[key],want[key])
    want.hands.forEach((g,i)=>{
      const h=pose.hands[i];all('at'+i,'at',h.at,g.at,haste[i]);all('fold'+i,'fold',h.fold,g.fold)
      for(const key of ['yaw','pitch','roll','spread'] as const){const one=[h[key]];all(key+i,key,one,[g[key]],haste[i]);h[key]=one[0]}
    })
  }
}

/** Where the chains are nailed to the isles beside the Valley, right, up, towards the viewer, from its own place: the high and the low one of each side. */
export const MOORS:readonly Vec3[]=[-1,1].flatMap(s=>[[s*114,30,10],[s*101,-3,34]] as Vec3[])
export type Placed={
  /** Three rows of each matrix. */
  parts:Float32Array;ends:Float32Array;eye:Vec3;heart:Vec3;palms:[Vec3,Vec3];/** The joints of its shoulders. */sockets:[Vec3,Vec3];fetters:[Vec3,Vec3];crown:Vec3;pieces:Vec3[]
  /** Which way the mask looks. */
  face:Vec3}
export const placed=():Placed=>({parts:new Float32Array(PARTS*12),ends:new Float32Array(CHAINS*6),eye:[0,0,0],heart:[0,0,0],palms:[[0,0,0],[0,0,0]],sockets:[[0,0,0],[0,0,0]],fetters:[[0,0,0],[0,0,0]],crown:[0,0,0],pieces:Array.from({length:HALO},()=>[0,0,0] as Vec3),face:[0,0,1]})

const minus=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dots=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],over=(a:Vec3,k:number):Vec3=>[a[0]*k,a[1]*k,a[2]*k],plus=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
/** `v` without what it has along `y`, one long. */
const square=(v:Vec3,y:Vec3)=>{const w=minus(v,over(y,dots(v,y)));return over(w,1/(hypot(...w)||1))}
/** A frame at `from` whose y leads to `to`, stretched by `k`, and whose z looks towards `front`. */
const limb=(from:Vec3,to:Vec3,front:Vec3,k:number)=>{
  const d=minus(to,from),y=over(d,1/(hypot(...d)||1)),z=square(front,y),x:Vec3=[y[1]*z[2]-y[2]*z[1],y[2]*z[0]-y[0]*z[2],y[0]*z[1]-y[1]*z[0]]
  return new Float32Array([...x,0,...over(y,k),0,...z,0,...from,1])
}
/** Puts the parts of the giant together. */
export function assemble(p:Pose,out:Placed){
  const {parts}=out,put=(part:number,m:Matrix)=>{for(let r=0;r<3;r++)for(let c=0;c<4;c++)parts[part*12+r*4+c]=m[c*4+r];return m}
  const map=turnY(p.yaw),body=put(PART.torso,chain(map,move(0,-p.sunk,-p.back),turnY(p.twist),turnX(p.lean),turnZ(p.sway)))
  const head=put(PART.head,chain(body,move(NECK[0],NECK[1]-24*p.tuck,NECK[2]-14*p.tuck),turnY(p.gaze),turnX(p.nod),turnZ(p.tilt),grow(HEAD)))
  for(const s of [-1,1])put(PART.lid+(s<0?0:1),mul(head,move(s*1.75*p.open,0,-1.9*p.open)))
  out.eye=apply(head,[0,2.4,2.4]);out.heart=apply(body,[0,11,14]);out.crown=apply(head,RING.at);out.face=over(minus(apply(head,[0,2.4,3.4]),out.eye),1/HEAD)
  for(let k=0;k<RIDGES;k++)put(PART.ridge+k,chain(map,move(PEAKS[k][0],p.peaks[k],PEAKS[k][1]-p.back)))
  const middle=mul(head,move(...RING.at))
  for(let k=0;k<HALO;k++){
    // Each piece grows out of its own dust a little further out, turns to the front, and is pressed into its place.
    const q=max(0,p.ring[k]),far=1-q,a=tau*(k+.5)/HALO+p.spin
    const m=chain(middle,turnZ(-a),move(0,RING.r*(1+far*.42),-max(0,far)*5),turnX(far*.5),turnY(max(0,far)*(k%2?1.1:-1.1)),grow(q<.02?0:min(1,.25+q*.9)))
    put(PART.halo+k,m);out.pieces[k]=[m[12],m[13],m[14]]
  }
  const front:Vec3=[sin(p.yaw)*.75,.66,cos(p.yaw)*.75]
  for(const [i,s] of [-1,1].entries()){
    const g=p.hands[i],o=i*PART.side,wrist=chain(map,move(...g.at)),hand=put(PART.hand+o,chain(wrist,turnY(g.yaw),turnX(g.pitch),turnZ(g.roll),grow(HANDS)))
    const side=put(PART.shoulder+i,chain(body,move(s*p.shrug[i]*.35,p.shrug[i],0),turnZ(s*p.shrug[i]*.012)))
    out.palms[i]=apply(hand,[0,-2,9])
    out.sockets[i]=apply(side,[s*SHOULDER[0],SHOULDER[1],SHOULDER[2]])
    // The elbow lies where both halves of the arm meet, to the outside. Out of reach, the stone stretches a little.
    const from=apply(hand,[0,0,-3]),to=apply(side,[s*SHOULDER[0],SHOULDER[1],SHOULDER[2]]),d=minus(to,from),l=hypot(...d)||1,slack=max(1,l/((FORE+UPPER)*.985)),k=slack+(max(.74,l/((FORE+UPPER)*.9997))-slack)*max(0,min(1,p.straight[i])),fore=FORE*k,up=UPPER*k,y=over(d,1/l)
    const along=(fore*fore-up*up+l*l)/(2*l),off=sqrt(max(0,fore*fore-along*along)),pole=square([s*cos(p.yaw)+.2*sin(p.yaw),.12,-s*sin(p.yaw)+.2*cos(p.yaw)],y),elbow=plus(plus(from,over(y,along)),over(pole,off))
    const arm=put(PART.arm+o,limb(from,elbow,front,k));put(PART.upper+i,limb(elbow,to,front,k))
    out.fetters[i]=apply(arm,[s*3,15.7,10.5])
    for(const [c,h] of [2.8,-2.8].entries()){
      const k=(i*2+c)*6;out.ends.set(apply(arm,[s*11.6,15.7+h,0]),k);out.ends.set(apply(map,plus(MOORS[i*2+c],[0,0,-p.back])),k+3)
    }
    for(const [k,at] of KNUCKLES.entries()){
      const thumb=k===4,curl=g.fold[k],fan=thumb?-s*(1+.25*g.spread):((k-1.5)*.13+.04)*g.spread,bend=thumb?[.15+.35*curl,.2+.6*curl,.15+.6*curl]:[-.12+(.75+.05*k)*curl,.1+1.15*curl,.08+.85*curl]
      // The thumb is on the inside: on the left hand to the right, and the other way round.
      let m=chain(hand,move(thumb?-s*at[0]:at[0],at[1],at[2]),turnY(fan))
      for(const [j,l] of BONES.entries()){
        m=mul(m,turnX(bend[j]));put(PART.finger+o+k*3+j,m)
        m=mul(m,move(0,0,l*(thumb?.92:k===3?.9:1)*.96))
      }
    }
  }
  return out
}
