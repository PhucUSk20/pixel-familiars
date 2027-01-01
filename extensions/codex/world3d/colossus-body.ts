import {carve} from './core-vault'
import {Builder,hex,seeded,type Color} from './geometry'
import type {Vec3} from './gl'
import {column,gate,lantern} from './scenery'

const {sin,cos,PI,abs,max,min,floor,hypot}=Math
const tau=2*PI
/**
 * The first Ancient: a range of mountains that wears a mask. It is modelled as rigid parts: x to the right, y up, z towards the viewer.
 * It is closed on every side, and its back carries what is left of a city. Each part has its own origin, and `colossus-pose.ts` puts
 * them together. A corner carries its part in the lower six bits of its slot, and what it is made of in the upper two.
 */
export const PART={torso:0,head:1,lid:2,halo:4,arm:14,hand:15,finger:16,side:17,shoulder:48,upper:50,ridge:52,chain:60}
/** So many parts have a place of their own; the four chains after them hang between two points. */
export const PARTS=60,HALO=10,CHAINS=4,RIDGES=8
export const RUNE=64,GOLD=128,WATER=192
/** Alpha says what a plain corner is: 0 a thing with its own colour, up to .45 living rock (more of it is more moss), .48 cut stone, and above that it shines. */
export const ROCK=.02,MOSS=.43,CUT=.48
/** Where the head sits on the body, and the shoulder that an arm hangs from. */
export const NECK:Vec3=[0,31,11],SHOULDER:Vec3=[46,15,3]
/** The two halves of an arm. */
export const FORE=23,UPPER=17
/** Lengths of the three stones of a finger. The thumb is a little shorter. */
export const BONES=[6,4.8,4] as const
/** Where the fingers sit on the hand, the thumb last. */
export const KNUCKLES:readonly Vec3[]=[[-6,.6,10.6],[-2,1.1,11.4],[2,1.1,11.2],[6,.5,10],[8.4,-1.4,3.4]]
/** Radius of the halo, and where its middle is, seen from the head. */
export const RING={r:23.4,at:[0,8.4,-10] as Vec3}
/** The peaks beside it: where they stand, how high they are, and how wide. */
export const PEAKS:readonly (readonly [x:number,z:number,height:number,wide:number])[]=[[-54,-25,43,5],[56,-26,48,5.2],[-68,-21,33,5.4],[71,-20,37,5.4],[-90,-24,24,5.6],[91,-26,20,5.8],[-108,-34,30,6],[110,-30,27,6]]
/** Length of one link along its chain, and how many there are. */
export const LINK=3.5,LINKS=32

export const rock=['#5b596a','#514f60','#656273','#494757'].map(hex),mask=['#d9d2c6','#cbc3b8','#bdb5ac','#e6dfd2'].map(hex),pale=['#9f999b','#938d92','#aaa4a4'].map(hex)
const horn=['#2f2d39','#393643','#262530'].map(hex),needles=['#1f3b38','#2b4d42','#3b6350','#4d7a5c'].map(hex)
const gold=hex('#e8a83c'),brass=hex('#a9813f'),sand=hex('#dcb673'),umber=hex('#6d4a26'),teal=['#3f605b','#4b6d63','#35524f'].map(hex),iron=hex('#474552'),red=hex('#ff4a34'),sun=hex('#ffd772')
const post=hex('#a83c2b'),slate=hex('#3c4560'),bark=hex('#4a3431'),lamp=hex('#ffcf7a'),paving=['#a8a2ab','#959099'].map(hex)

const fract=(v:number)=>v-floor(v),hash=(x:number,y:number)=>fract(sin(x*127.1+y*311.7)*43758.5453)
export {hash}
/** Soft hills between fixed random heights, 0..1. */
const noise=(x:number,y:number)=>{const i=floor(x),j=floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v),l=(p:number,q:number,t:number)=>p+(q-p)*t;return l(l(hash(i,j),hash(i+1,j),a),l(hash(i,j+1),hash(i+1,j+1),a),b)}
export const rough=(x:number,y:number)=>noise(x,y)*.6+noise(x*2.3+7,y*2.3+3)*.28+noise(x*5.1,y*5.1+9)*.12
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
export const dim=(c:Color,k:number)=>c.map(v=>min(1,v*k)) as Color

type Tint=(at:Vec3,normal:Vec3,i:number,j:number)=>Color
/** A skin between sections that all have the same number of corners. */
export function loft(b:Builder,sections:Vec3[][],tint:Tint,inside:(j:number)=>Vec3,o:{open?:boolean;caps?:boolean;glow?:number}={}){
  const n=sections[0].length,sides=o.open?n-1:n
  const face=(p:Vec3,q:Vec3,r:Vec3,i:number,j:number)=>{
    const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],v=[r[0]-p[0],r[1]-p[1],r[2]-p[2]],m:Vec3=[(p[0]+q[0]+r[0])/3,(p[1]+q[1]+r[1])/3,(p[2]+q[2]+r[2])/3],c=inside(j)
    let k:Vec3=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    const l=hypot(...k)||1,out=(k[0]*(m[0]-c[0])+k[1]*(m[1]-c[1])+k[2]*(m[2]-c[2])<0?-1:1)/l
    k=k.map(v=>v*out) as Vec3
    b.triangle(p,q,r,tint(m,k,i,j),c,o.glow??0)
  }
  for(let j=0;j+1<sections.length;j++)for(let i=0;i<sides;i++){
    const a=sections[j][i],c=sections[j][(i+1)%n],d=sections[j+1][(i+1)%n],e=sections[j+1][i]
    // The diagonal changes, so no pattern of stripes shows.
    if((i+j)%2){face(a,c,d,i,j);face(a,d,e,i,j)}else{face(a,c,e,i,j);face(c,d,e,i,j)}
  }
  if(o.caps)for(const [j,s] of [[0,sections[0]],[sections.length-2,sections.at(-1)!]] as const)for(let i=1;i+1<n;i++)face(s[0],s[i],s[i+1],i,j)
}
/** A cut stone with broken edges, along z from 0 to `long`. */
export function cut(b:Builder,wide:number,high:number,long:number,colors:Color[],taper=.9,seed=0){
  const ring=(z:number,k:number):Vec3[]=>{const w=wide/2*k,h=high/2*k,c=.3*min(w,h);return [[-w+c,-h,z],[w-c,-h,z],[w,-h+c,z],[w,h-c,z],[w-c,h,z],[-w+c,h,z],[-w,h-c,z],[-w,-h+c,z]]}
  loft(b,[ring(0,.8),ring(long*.1,1),ring(long*.86,taper),ring(long,taper*.76)],(_,n,i,j)=>dim(colors[(i+j+seed)%colors.length],n[1]<-.3?.72:1),()=>[0,0,long/2],{caps:true,glow:CUT})
}
/** A line on a face: a thin raised bar from point to point. */
export const line=(b:Builder,points:Vec3[],r:number,color:Color,glow=0)=>{for(let i=0;i+1<points.length;i++)b.tube(points[i],points[i+1],r,r,color,4,glow)}

/** One step of a mountain: the height of its ground, how wide it is, where its middle lies, and how the ground leans. */
type Ledge={y:number;rx:number;rz:number;x?:number;z?:number;tx?:number;tz?:number}
/** Rock that stands in steps, each a wall with ground on top. It is closed all around, so it can be seen from everywhere. */
export class Massif {
  constructor(readonly ledges:readonly Ledge[],readonly seed:number,readonly o:{n?:number;floor?:number;/** How far its middle rises to a point. */point?:number;/** How steeply the ground climbs from the edge of each ledge. */climb?:number;/** How ragged its outline is. */wild?:number;/** Nothing reaches further to the front. */front?:number;drip?:number}={}){}
  /** A point above the outline of a ledge. `q` 1 is the edge, 0 the middle. */
  ring(l:number,a:number,q=1):[number,number]{
    const {rx,rz,x=0,z=0}=this.ledges[l],k=this.seed+l*7.3,c=cos(a),s=sin(a),r=q*(1+(this.o.wild??.4)*(rough(c*1.7+k,s*1.7+k*.7)-.5)+.09*(hash(floor((a+40)*4.2),k)-.5)),v=z+rz*s*r
    return [x+rx*c*r,min(v,this.o.front??1e9)]
  }
  top(l:number,x:number,z:number){const e=this.ledges[l];return e.y+(e.tx??0)*(x-(e.x??0))+(e.tz??0)*(z-(e.z??0))+2.2*(rough(x*.15+this.seed,z*.15)-.5)}
  /** The ground of a ledge. */
  at(l:number,a:number,q:number):Vec3{const [x,z]=this.ring(l,a,q);return [x,this.top(l,x,z)+(l?this.o.climb??3:(this.o.point??2))*(1-q),z]}
  *build(b:Builder){
    const {n=60,floor:deep=-34,drip=8.5}=this.o,{ledges,seed}=this,angle=(i:number)=>i/n*tau
    for(let l=0;l<ledges.length;l++){
      const {x:cx=0,z:cz=0}=ledges[l],low=l+1<ledges.length?ledges[l+1].y-7:deep,edge=Array.from({length:n},(_,i)=>this.at(l,angle(i),1)),walls:Vec3[][]=[]
      const groove=edge.map((_,i)=>.16*(hash(floor(i/2)+seed,l+3)-.5)+.07*(hash(i+seed,l+9)-.5))
      for(const d of [0,.5,1.7,4,.42,1])walls.push(edge.map(([x,y,z],i)=>{
        const tall=y-low,down=d<=1&&walls.length>3?d*tall:min(d,tall*.3),out=1+(down?.022:0)-.05*ramp(down,1,2.4)+.17*ramp(down,2,tall)+groove[i]*ramp(down,.6,4)
        return [cx+(x-cx)*out,y-down,min(cz+(z-cz)*out,this.o.front??1e9)]
      }))
      const from=b.corners,skin:Tint=(at,_,i,j)=>dim(rock[floor(hash(floor(i/2)+seed,l*3+floor(j/2))*4)],.86+.2*noise(at[0]*.3+at[2]*.2,at[1]*.2))
      loft(b,walls,skin,()=>[cx,low-30,cz])
      // More moss hangs near the edge.
      const lip=(x:number,z:number)=>{let best=1e9,y=0;for(const p of edge){const d=(p[0]-x)**2+(p[2]-z)**2;if(d<best){best=d;y=p[1]}}return y}
      b.veil(from,(x,y,z)=>ROCK+MOSS*max(0,1-max(0,lip(x,z)-y)/drip))
      const ground=b.corners
      loft(b,[1,.82,.58,.3,.001].map(q=>Array.from({length:n},(_,i)=>this.at(l,angle(i),q))),skin,()=>[cx,-90,cz])
      b.veil(ground,()=>ROCK+MOSS)
      yield
    }
  }
}
const shoulder=(s:number)=>new Massif([
  {y:27,rx:17,rz:11.5,x:s*41,z:-4,tx:s*.17,tz:-.05},{y:18.5,rx:22,rz:15,x:s*37,z:-3,tx:s*.24,tz:-.06},{y:9,rx:26,rz:17.5,x:s*33,z:-2,tx:s*.3},
  {y:-2,rx:29,rz:19.5,x:s*30,z:-1,tx:s*.24},{y:-14,rx:31,rz:21,x:s*29,z:0,tx:s*.1}],s<0?11.7:23.1)
const SHOULDERS=[shoulder(-1),shoulder(1)] as const
const CHEST=new Massif([{y:20,rx:15,rz:14,z:-9,tx:.24},{y:12,rx:19,rz:18,z:-8,tx:-.34},{y:2,rx:23,rz:21,z:-7,tx:.36},{y:-9,rx:27,rz:23,z:-6,tx:-.24},{y:-19,rx:30,rz:25,z:-5}],5.3,{climb:5})
const COWL=new Massif([{y:13.2,rx:3,rz:2.8,x:.4,z:-8.6,tx:.3},{y:10.4,rx:5,rz:4.6,x:-.7,z:-9,tx:-.42},{y:7,rx:7,rz:6.2,x:.6,z:-9.6,tx:.4},{y:2.6,rx:9,rz:7.8,x:-.4,z:-10.4,tx:-.36},{y:-3,rx:11,rz:9.4,x:.5,z:-11.4,tx:.34},{y:-10,rx:12.6,rz:11,z:-12.6,tx:-.2}],31.9,{n:36,floor:-30,point:5.4,front:-1,drip:4.5,climb:5,wild:.62})
/** What binds them into one range: a wide foot at the back, a saddle on each side, and the ridge that carries the head. */
const saddle=(s:number)=>new Massif([{y:18.5,rx:11,rz:7,x:s*20,z:-13,tx:s*.24},{y:10.5,rx:14.5,rz:10.5,x:s*20,z:-13,tx:-s*.14},{y:1,rx:17,rz:13.5,x:s*20,z:-13,tx:s*.22},{y:-9,rx:20,rz:16,x:s*20,z:-13}],s<0?61.3:67.9,{n:40})
const LINKS_=[new Massif([{y:-1,rx:50,rz:17,z:-15,tx:.03},{y:-11,rx:57,rz:21,z:-15}],71.7,{n:96,climb:6}),saddle(-1),saddle(1),new Massif([{y:26.5,rx:8.5,rz:6.5,z:-6.5,tx:-.2},{y:22.5,rx:11.5,rz:9,z:-8,tx:.24}],83.1,{n:36,floor:8,point:3})]
const MASSIFS=[CHEST,...SHOULDERS,...LINKS_]
/** How far a wall stands out at a place and a height, towards the viewer or away from them. */
const edges=new Map<string,number>()
function wall(x:number,y:number,way:number){
  let out=-1e9
  for(const [k,m] of MASSIFS.entries())for(let l=0;l<m.ledges.length;l++){
    const key=k+','+l+','+Math.round(x*4)+','+way
    let z=edges.get(key)
    if(z===undefined){
      z=-1e9;let last=m.ring(l,0)
      for(let i=1;i<=120;i++){const p=m.ring(l,i/120*tau);if((last[0]-x)*(p[0]-x)<=0){const t=(x-last[0])/(p[0]-last[0]||1);z=max(z,way*(last[1]+(p[1]-last[1])*t))}last=p}
      edges.set(key,z)
    }
    if(z>-1e8&&m.top(l,x,way*z)>y-.2)out=max(out,z+.9+.03*min(20,m.top(l,x,way*z)-y))
  }
  return way*out
}

/** A gate with a roof of slate, like the ones in the Valley, but far older. */
export function hall(b:Builder,[x,y,z]:Vec3,size:number,yaw=0,lit=true){
  const c=cos(yaw),s=sin(yaw),p=(u:number,h:number,v:number):Vec3=>[x+(c*u+s*v)*size,y+h*size,z+(c*v-s*u)*size],core=p(0,1.6,0)
  for(const u of [-1,1])for(const v of [-.3,.3]){b.tube(p(u,-.5,v),p(u*.96,1.75,v),.12*size,.1*size,post,6);b.tube(p(u,-.5,v),p(u,.16,v),.19*size,.17*size,hex('#6d6a76'),6)}
  b.box(p(0,1.36,0),[2.35*size,.13*size,.74*size],post,yaw);b.box(p(0,1.72,0),[2.7*size,.17*size,.8*size],dim(post,.8),yaw)
  if(lit)b.box(p(0,1.54,.02),[.5*size,.26*size,.72*size],lamp,yaw,.9)
  // The eaves turn up at the corners.
  const eave=[[-1.75,.22,-.92],[-.8,0,-.98],[.8,0,-.98],[1.75,.22,-.92],[1.75,.22,.92],[.8,0,.98],[-.8,0,.98],[-1.75,.22,.92]].map(([u,h,v])=>p(u,1.84+h,v)),mid=[[-1.25,.3,-.45],[-.7,.3,-.45],[.7,.3,-.45],[1.25,.3,-.45],[1.25,.3,.45],[.7,.3,.45],[-.7,.3,.45],[-1.25,.3,.45]].map(([u,h,v])=>p(u,1.9+h,v))
  const ridge=[-1,-.6,.6,1,1,.6,-.6,-1].map((u,i)=>p(u,2.62,i<4?-.04:.04)),under=eave.map((_,i)=>{const e=eave[i];return [e[0],e[1]-.12*size,e[2]] as Vec3})
  loft(b,[under,eave,mid,ridge],(_,n,i,j)=>dim(slate,(n[1]<0?.5:1)*(i%2?.92:1.05)*(j?1:.7)),()=>core,{caps:true})
  line(b,[p(-1.12,2.68,0),p(1.12,2.68,0)],.09*size,dim(slate,.7));for(const u of [-1,1])b.tube(p(u*1.1,2.62,0),p(u*1.24,2.95,0),.1*size,.03*size,dim(slate,.7),5)
}
/** The tower at the back of the neck, where they once kept a fire. */
export function shrine(b:Builder,[x,y,z]:Vec3,size:number){
  b.tube([x,y-2.5,z],[x,y+.7*size,z],1.75*size,1.6*size,hex('#79747f'),8)
  let base=y+.7*size
  for(let i=0;i<3;i++){
    const w=(1.16-.25*i)*size,h=(1.15-.12*i)*size
    b.tube([x,base,z],[x,base+h,z],w*.92,w*.88,hex('#6b4038'),8)
    for(let k=0;k<8;k++){const a=(k+.5)/8*tau,at=(r:number,o:number,v:number):Vec3=>[x+cos(a)*r-sin(a)*o,base+v,z+sin(a)*r+cos(a)*o];b.quad(at(w*.93,-.2*w,h*.18),at(w*.93,.2*w,h*.18),at(w*.93,.2*w,h*.8),at(w*.93,-.2*w,h*.8),lamp,[x,base+h/2,z],.92)}
    const ring=(r:number,v:number,up:number)=>Array.from({length:16},(_,k):Vec3=>{const a=k/16*tau;return [x+r*cos(a),base+v+(k%2?0:up),z+r*sin(a)]})
    loft(b,[ring(w*1.6,h*.9,.24*size),ring(w*1.62,h*.98,.24*size),ring(w*1.15,h*1.16,.05*size),ring(w*.62,h*1.42,0)],(_,n,k)=>dim(slate,(n[1]<0?.5:1)*(k%2?.9:1.05)),()=>[x,base+h,z],{caps:true})
    base+=h*1.36
  }
  b.tube([x,base-.2,z],[x,base+1.1*size,z],.12*size,.02,brass,5);b.ellipsoid([x,base+.35*size,z],[.22*size,.22*size,.22*size],brass)
}
/** An old pine whose crown lies in flat clouds. */
export function pine(b:Builder,[x,y,z]:Vec3,size:number,random:()=>number){
  const a=random()*tau,lean=.5*size,knee:Vec3=[x+cos(a)*lean,y+1.25*size,z+sin(a)*lean],crown:Vec3=[x+cos(a)*lean*.5,y+2.5*size,z+sin(a)*lean*.5]
  b.tube([x,y-.8,z],knee,.24*size,.18*size,bark,6);b.tube(knee,crown,.18*size,.1*size,bark,6)
  for(let i=0;i<5;i++){
    const q=a+i*2.4,far=i===4?0:(.85-.1*i)*size,h=(1.35+.36*i)*size,at:Vec3=[knee[0]+cos(q)*far,y+h,knee[2]+sin(q)*far],r=(i===4?.95:1.02-.06*i)*size
    if(i<4)b.tube([knee[0],y+h-.35*size,knee[2]],at,.08*size,.05*size,bark,4)
    b.leaves(at,[r,.42*size,r*.9],needles,i/4*1.2-.5,random)
  }
}
/** A broken row of arches. */
function arches(b:Builder,l:Massif,ledge:number,q:number,from:number,to:number,n:number,size:number){
  const stone=hex('#7f7b88'),point=(i:number)=>l.at(ledge,from+(to-from)*i/n,q)
  for(let i=0;i<=n;i++){
    const [x,y,z]=point(i),whole=i<n&&hash(i+ledge,from)>.18
    column(b,x,y-.4,z,2.3*size,.36*size,i%2?stone:dim(stone,.88),false)
    if(!whole)continue
    const [u,v,w]=point(i+1),mid=6
    for(let k=0;k<mid;k++){const a=(k+.5)/mid*PI,t=.5-.5*cos(a);b.box([x+(u-x)*t,y+(v-y)*t+(2.2+.85*sin(a))*size,z+(w-z)*t],[1.1*size,.5*size,.72*size],k%2?stone:dim(stone,.9),-Math.atan2(w-z,u-x))}
    b.box([(x+u)/2,(y+v)/2+3.35*size,(z+w)/2],[hypot(u-x,w-z)*1.06,.42*size,.9*size],dim(stone,.95),-Math.atan2(w-z,u-x))
  }
}
/** A bridge on arches from one mountain to the next. */
function bridge(b:Builder,from:Vec3,to:Vec3,n:number,deep:number){
  const stone=hex('#7f7b88'),yaw=-Math.atan2(to[2]-from[2],to[0]-from[0]),far=hypot(to[0]-from[0],to[2]-from[2])/n,at=(t:number,h=0):Vec3=>[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t+h,from[2]+(to[2]-from[2])*t]
  for(let i=0;i<n;i++){
    b.box(at((i+.5)/n),[far*1.04,1.1,3],stone,yaw);b.box(at((i+.5)/n,.85),[far*.96,.7,3.3],dim(stone,1.14),yaw)
    for(let k=0;k<7;k++){const a=(k+.5)/7*PI;b.box(at((i+.5-.5*cos(a))/n,-far*.5+far*.46*sin(a)-.5),[far*.2,.9,2.4],k%2?stone:dim(stone,.88),yaw)}
    if(i){const [x,y,z]=at(i/n);b.box([x,y-deep/2,z],[1.7,deep,2.6],dim(stone,.8),yaw)}
  }
}
/** Stairs that lead along a wall from one ledge down to the next. */
function stairs(b:Builder,m:Massif,l:number,from:number,to:number,wide=2.6,out=.05){
  const start=m.at(l,from,.97),end=m.at(l+1,to,.93),arc=abs(to-from)*(m.ledges[l].rx+m.ledges[l].rz)/2,n=Math.ceil(max(arc/1.05,(start[1]-end[1])/.62))
  for(let i=0;i<=n;i++){
    const t=i/n,a=from+(to-from)*t,[x,z]=m.ring(l,a,1.03+out+.05*t),[u,w]=m.ring(l,a+.02,1.03+out+.05*t),y=start[1]+(end[1]-start[1])*t
    b.box([x,y-1.1,z],[1.35,2.7,wide],paving[i%2],-Math.atan2(w-z,u-x))
  }
}
/** What is left of the people who built on its back while it slept: at the front only their gates, at the back a whole city. */
function* ruins(b:Builder){
  let things=new Builder(seeded(41),.06)
  const random=seeded(913),grey=hex('#8a8591'),back=-PI/2
  const place=(l:Massif,ledge:number,a:number,q:number)=>l.at(ledge,a,q),done=(part:number)=>{b.stamp(things,part);things=new Builder(seeded(part),.06)}
  for(const [i,m] of SHOULDERS.entries()){
    const s=i?1:-1,turn=(a:number)=>s<0?PI-a:a,at=(ledge:number,a:number,q:number)=>place(m,ledge,turn(a),q),tilt=s*.22
    // Angles run from the outside (0) over the front (PI/2) to the neck (PI).
    hall(things,at(0,i?1.75:1.45,.42),i?3.1:3.7,-tilt);hall(things,at(1,i?1.35:1.95,.86),2.2,-tilt*.6);hall(things,at(0,-1.2,.55),3,PI+tilt)
    for(const [l,a,q,h,r] of [[0,2.35,.62,5.4,1.1],[0,2.75,.7,3.6,1],[0,.55,.8,6.6,1.15],[0,.25,.72,4.2,1],[0,3.05,.45,7,1.05],[1,2.6,.93,4.2,.95],[0,-2.3,.7,5.8,1.1],[0,-1.9,.86,3.4,.95]] as const){const [x,y,z]=at(l,a,q);column(things,x,y-.3,z,h,r,h>5?grey:dim(grey,.86),h>5.5)}
    arches(things,m,0,.78,turn(i?2.5:.95),turn(i?2:.45),2,1.7)
    stairs(things,m,0,turn(i?1.95:1.7),turn(i?2.75:2.5));stairs(things,m,0,turn(-1.55),turn(-2.2));stairs(things,m,1,turn(-2.25),turn(-2.8))
    for(const [l,a,q,h] of [[0,.05,.62,2.6],[0,.5,.55,2.1],[0,-.45,.6,2.9],[0,2.2,.3,1.7],[1,.7,.92,1.8],[0,-.95,.82,2.2],[1,-1.1,.93,1.9],[1,2.3,.94,1.5],[2,1.9,.95,1.7],[2,-1.9,.95,1.9]] as const)pine(things,at(l,a,q),h*(i?.94:1.06),random)
    for(const [l,a,q] of [[0,1.15,.8],[0,1.95,.8],[1,2.2,.95],[0,-1.4,.86],[1,-2,.95],[1,1.1,.95]] as const){const [x,y,z]=at(l,a,q);lantern(things,x,y,z,2)}
    done(PART.shoulder+i);yield
  }
  // The back of the chest: a tower, arches, and a way that turns five times on its way down.
  shrine(things,place(CHEST,0,back,.66),2.5)
  arches(things,CHEST,0,.93,back-.95,back-.42,2,1.9);arches(things,CHEST,0,.93,back+.42,back+.95,2,1.9)
  for(const [l,from,to] of [[0,back+.1,back-.62],[1,back-.66,back+.5],[2,back+.52,back-.6],[3,back-.62,back+.4]] as const)stairs(things,CHEST,l,from,to,3)
  for(const [l,a,size,yaw] of [[1,back-.9,1.7,.5],[2,back+.72,1.8,-.5],[3,back-.8,1.7,.4]] as const){const [x,y,z]=place(CHEST,l,a,.95);gate(things,x,y,z,size,yaw)}
  hall(things,place(CHEST,2,back-.05,.96),2.2,PI)
  for(const [l,a,q,h] of [[1,back+.95,.95,1.8],[2,back-.9,.95,2],[3,back+.75,.95,2],[3,back-.35,.95,1.7],[2,back+.35,.95,1.4]] as const)pine(things,place(CHEST,l,a,q),h,random)
  for(const [l,a] of [[0,back-.3],[0,back+.3],[1,back-.45],[1,back+.2],[2,back+.3],[2,back-.4],[3,back-.2]] as const){const [x,y,z]=place(CHEST,l,a,.95);lantern(things,x,y,z,1.9)}
  for(const s of [-1,1]){bridge(things,[s*12,20.5,-18],[s*30,22,-11.5],4,9);bridge(things,[s*17,3.6,-27],[s*36,2.2,-22.5],4,8);pine(things,LINKS_[s<0?1:2].at(0,back,.5),1.7,random);hall(things,LINKS_[s<0?1:2].at(1,back,.8),1.9,PI-s*.2)}
  done(PART.torso)
}
/** Rivers that spring on the ledges and fall from step to step into the mist. */
function* falls(b:Builder){
  for(const [x,w,way,part,l] of [[-27,3.4,1,48,1],[29,3,1,49,1],[-25,3,-1,48,1],[26,3,-1,49,1]] as const){
    b.slot=part+WATER
    const m=SHOULDERS[part-48],lip=wall(x,m.top(l,x,0)-.5,way),start=m.top(l,x,lip)
    const at=(side:number,j:number):Vec3=>{const u=x+side*w/2*(1+j*.008);if(j<4)return [u,start+.3,lip-way*(6-j*2)];const y=start-(j-4)*1.7;return [u,y,wall(x,y,way)]}
    for(let j=0;j<26;j++)for(const [q,r] of [[-1,0],[0,1]])b.quad(at(q,j),at(r,j),at(r,j+1),at(q,j+1),[.62,.9,.95],[x,at(0,j)[1]-1,-way*40],0)
    yield
  }
}
/** Pillars of rock that stand around it like the last teeth of an old range. */
function* peaks(b:Builder){
  for(const [k,[,,high,wide]] of PEAKS.entries()){
    b.slot=PART.ridge+k
    for(let i=0;i<5;i++){
      const a=i*2.4+k,r=i?wide*(1.05+.35*hash(i,k)):0,y=high-(i?2.5+9*hash(i,k+4):0),w=wide*(i?.62:.8)
      if(!i)yield* new Massif([{y:high-13,rx:wide*2.1,rz:wide*1.7,tx:.2*(k%2?-1:1)},{y:high-22,rx:wide*2.7,rz:wide*2.2,tx:-.2*(k%2?-1:1)},{y:high-33,rx:wide*3.2,rz:wide*2.6}],k*5.1+90,{n:22,floor:-44}).build(b)
      yield* new Massif([{y,rx:w,rz:w*.92,x:r*cos(a),z:r*sin(a),tx:.12*(hash(i,k+7)-.5)}],k*3.7+i*1.3+50,{n:12,floor:-44,drip:6}).build(b)
    }
  }
}
function* head(b:Builder){
  // The peak behind the mask, with the neck below it.
  b.slot=PART.head
  yield* COWL.build(b)
  const wood=new Builder(seeded(77),.06),random=seeded(5)
  for(const [l,a,q,h] of [[2,-2.3,.9,1.1],[3,-.75,.93,1.4],[4,-2.5,.95,1.7]] as const)pine(wood,COWL.at(l,a,q),h,random)
  b.stamp(wood,PART.head);b.slot=PART.head
  // The mask: two sides that meet in a sharp ridge, with a gap for the eye.
  const top:Vec3=[0,11,.6],chin:Vec3=[0,-11.6,1.6],e0:Vec3=[0,8.6,1.7],e2:Vec3=[0,-4.2,4],deep=-4.5
  for(const s of [-1,1]){
    const p=(x:number,y:number,z:number):Vec3=>[s*x,y,z],a=p(3.9,7.4,0),k=p(6.5,2.2,-.7),c=p(6.1,-1.2,-.5),d=p(4.5,-4.6,.2),inside:Vec3=[0,0,-9]
    // The gap is torn, not cut: its edge jumps in and out.
    const torn=[e0,p(.62,6.9,2.05),p(.95,5.9,2.3),p(1.5,4.3,2.65),p(1.32,3.5,2.95),p(1.8,2.2,3),p(1.45,.9,3.2),p(1.15,-.5,3.45),p(.55,-2.3,3.75),e2]
    const t=(x:Vec3,y:Vec3,z:Vec3,color:Color)=>b.triangle(x,y,z,color,inside,CUT)
    t(top,a,e0,mask[3]);for(let i=0;i<3;i++)t(a,torn[i+1],torn[i],mask[i%2?0:3]);t(a,k,torn[3],mask[0]);for(let i=3;i<6;i++)t(k,torn[i+1],torn[i],mask[1+i%2]);t(k,c,torn[6],mask[s<0?0:2]);for(let i=6;i<8;i++)t(c,torn[i+1],torn[i],mask[1])
    const b2=p(1.2,-3.7,3.7);t(c,b2,torn[8],mask[1]);t(torn[8],b2,e2,mask[3])
    // Below the brow the face steps back.
    t(c,p(5.9,-1.9,-.7),p(1.3,-4.5,2.9),dim(mask[2],.42));t(c,p(1.3,-4.5,2.9),b2,dim(mask[2],.36))
    t(p(5.9,-1.9,-.7),d,p(1.3,-4.5,2.9),mask[s<0?0:2]);t(d,chin,p(1.3,-4.5,2.9),mask[1]);t(p(1.3,-4.5,2.9),chin,[0,-4.8,3.2],mask[0]);t(b2,e2,[0,-4.8,3.2],mask[2]);t(b2,[0,-4.8,3.2],p(1.3,-4.5,2.9),mask[2])
    line(b,[p(5.7,-1.3,.1),p(3.4,-2.6,2),b2],.11,hex('#3a3440'))
    // The thickness of the stone, at its rim and in the gap.
    for(let i=0;i+1<torn.length;i++){const u=torn[i],v=torn[i+1];b.quad(u,v,[v[0]*.8,v[1],v[2]-1.5],[u[0]*.8,u[1],u[2]-1.5],hex('#4a3123'),[s*9,u[1],1],CUT)}
    const crack=dim(mask[2],.5)
    line(b,[p(1.8,2.2,3.02),p(2.7,2.7,2.35),p(3.3,2,1.95),p(4.4,2.5,1.1)],.07,crack);line(b,[p(3.9,6.9,.14),p(3.2,5.6,1.05),p(3.7,4.5,1.2),p(3.1,3.7,1.75)],.06,crack);line(b,[p(3,-6,1.35),p(2.2,-7.2,1.5),p(2.5,-8.3,1.1)],.06,crack);line(b,[p(.62,6.9,2.07),p(1.3,7.6,1.45),p(1.5,8.6,.95)],.06,crack)
    const rim=[top,a,k,c,d,chin];for(let i=0;i+1<rim.length;i++){const u=rim[i],v=rim[i+1];b.quad(u,v,[v[0]*.86,v[1]*.9,deep],[u[0]*.86,u[1]*.9,deep],dim(mask[2],.7),[0,0,-2],CUT)}
    // Lids of stone. They slide apart under the mask.
    const from=b.slot;b.slot=PART.lid+(s<0?0:1)
    const m=(x:number,y:number,z:number):Vec3=>[s*x,y,z];b.triangle(m(0,8.7,1.3),m(2.1,2.6,1.9),m(0,2.6,2.6),mask[0],inside,CUT);b.triangle(m(0,2.6,2.6),m(2.1,2.6,1.9),m(0,-4.3,3.5),mask[1],inside,CUT)
    line(b,[m(.04,8.2,1.4),m(.04,2.6,2.66),m(.04,-3.8,3.45)],.1,hex('#5b4a3c'));b.slot=from
  }
  // Behind the lids it is morning.
  b.slot=PART.head+GOLD
  b.quad([0,8.8,.2],[-2.5,2.4,.3],[0,-4.4,1.4],[2.5,2.4,.3],sun,[0,2,-9],1)
  for(const s of [-1,1])horns(b,s)
}
/** The outline of a horn from the tip down to the point beside the chin: the outer edge, the inner edge, how thick it is, and how far it stands to the front. */
const HORN=[[6.5,26.6,7.1,25.8,.3,-3.4],[9.7,23.4,7.5,20.4,1,-3.2],[12.6,18.9,8.3,17,1.5,-3],[14,16.4,8.6,15.4,1.6,-2.8],[11.8,14.4,8.3,13.4,1.5,-2.5],[16.8,10.7,8.5,9.4,2,-1.9],[16.3,7.8,8.4,6.8,2.1,-1.3],[13.7,4.8,7.4,3.4,1.9,-.5],[10.4,-.4,6.9,-1.6,1.5,.5],[7.6,-5,6.2,-5.6,.9,1.2],[5.9,-9.4,5.6,-9.6,.2,1.6]] as const
/** Two blades of black rock, broken at the edges, with an old script of gold. */
function horns(b:Builder,s:number){
  b.slot=PART.head
  // `q` leads from the outer edge (0) to the inner one (1). The outer edge lies further back.
  const spot=(j:number,q:number,z:number):Vec3=>{const [x,y,u,v,d,f]=HORN[j];return [s*(x+(u-x)*q),y+(v-y)*q,f-2.2*(1-q)*min(1,d)+z*d]}
  loft(b,HORN.map((_,j)=>[spot(j,0,0),spot(j,.3,.75),spot(j,.72,1),spot(j,1,.2),spot(j,.7,-.9),spot(j,.3,-1)]),(_,n,i,j)=>dim(horn[(i*2+j)%3],n[2]>.4?1.2:1),j=>[s*(HORN[j][0]+HORN[j][2])/2,(HORN[j][1]+HORN[j][3])/2-1,HORN[j][5]-1],{caps:true,glow:CUT})
  b.slot=PART.head+GOLD
  // A key pattern that climbs along the front of both edges.
  const on=(t:number,q:number):Vec3=>{const j=min(HORN.length-2,floor(t)),f=t-j,z=(q:number)=>q<.3?.75*q/.3:q<.72?.75+.25*(q-.3)/.42:1-.8*(q-.72)/.28,p=spot(j,q,z(q)),r=spot(j+1,q,z(q));return [p[0]+(r[0]-p[0])*f,p[1]+(r[1]-p[1])*f,p[2]+(r[2]-p[2])*f+.2]}
  line(b,Array.from({length:19},(_,i)=>on(.7+i*.5,.8)),.19,gold,.4);line(b,Array.from({length:9},(_,i)=>on(6.3+i*.44,.2)),.16,gold,.4)
  for(const t of [1.5,3,4.5,6]){line(b,[on(t,.8),on(t,.3),on(t+.85,.3),on(t+.85,.58),on(t+.42,.58)],.18,gold,.4)}
  line(b,[on(7.3,.2),on(7.3,.55),on(7.9,.55),on(7.9,.2)],.15,gold,.4)
}
function halo(b:Builder,k:number){
  // Each piece is made around its own middle, at the top of the ring.
  const {r}=RING,w=.232,at=(a:number,d:number,z:number):Vec3=>[(r+d)*sin(a),(r+d)*cos(a)-r,z],n=8,worn=(i:number)=>(hash(i+k*9,4)-.5)*.55
  b.slot=PART.halo+k
  const ring=(a:number,i:number,d:number,h:number):Vec3[]=>[at(a,-h+worn(i),-d),at(a,h+worn(i+20),-d),at(a,h+worn(i+20),d),at(a,-h+worn(i),d)]
  const sections=Array.from({length:n+1},(_,i)=>ring(-w+2*w*i/n+(i%n?0:worn(i+40)*.05),i,1.1,2.5)),tones=[sand,hex('#cfa562'),hex('#e6c78c')]
  loft(b,sections,(_,m,i,j)=>dim(tones[(i+j+k)%3],abs(m[2])>.7?1:.7),j=>at(-w+2*w*(j+.5)/n,0,0),{caps:true,glow:CUT})
  for(const z of [1,-1]){
    // A sunken field with words of a language that nobody reads any more: scrolls that lead into each other.
    const f=(a:number,d:number,e=0):Vec3=>at(a*w*z,d,(1.14+e)*z),field=Array.from({length:n+1},(_,i)=>-.84+1.68*i/n)
    for(let i=0;i<n;i++)b.quad(f(field[i],-1.55),f(field[i],1.55),f(field[i+1],1.55),f(field[i+1],-1.55),hex('#a97a40'),at(0,0,0),CUT)
    for(const d of [-1.6,1.6])line(b,field.map(a=>f(a,d)),.13,umber)
    for(const a of [-.84,.84])line(b,[f(a,-1.6),f(a,1.6)],.13,umber)
    for(const s of [-1,1]){
      const scroll=Array.from({length:13},(_,i)=>{const a=i*.54*s+k,q=1.12*(1-i/14);return f(s*.42+q*cos(a)/(r*w),q*sin(a),.03)})
      line(b,scroll,.2,umber);line(b,[scroll[0],f(s*.72,s*(k%2?-.9:.9),.03),f(s*.72,s*(k%2?.3:-.3),.03)],.18,umber)
    }
    line(b,[f(-.1,-1,.03),f(.02,-.2,.03),f(-.04,.5,.03),f(.1,1.1,.03)],.2,umber)
  }
}
/** The upper half of an arm: from the elbow at the origin up to the shoulder, along y. */
function upper(b:Builder,part:number){
  b.slot=part
  const n=20,ys=[-3,0,4,8,12,16,19,21],from=b.corners
  loft(b,ys.map((y,j)=>Array.from({length:n},(_,i)=>{const a=tau*i/n,q=(9.6+.16*y)*(.9+.2*hash(floor(i/2)+part,3)+.1*rough(i*.8,y*.2))*(j?1:.7);return [q*cos(a),y,q*sin(a)] as Vec3})),(_,__,i,j)=>dim(rock[(floor(i/2)*3+j)%4],.86),j=>[0,ys[j]+1,0],{caps:true})
  b.veil(from,(_,y)=>ROCK+MOSS*ramp(y,6,22)*.8)
}
/** The lower half, from the wrist at the origin up to the elbow. It wears the fetter. */
function arm(b:Builder,part:number,s:number){
  b.slot=part
  const n=20,ys=[-2,1,4,7,10,14,18,22,25,27.5],wide=(y:number)=>7.4+2.4*ramp(y,0,16),from=b.corners
  loft(b,ys.map((y,j)=>Array.from({length:n},(_,i)=>{const a=tau*i/n,q=wide(y)*(.9+.2*hash(floor(i/2)+part,1)+.1*rough(i*.8+part,y*.2))*(j===ys.length-1?.6:1);return [q*cos(a)*1.08,y,q*sin(a)*.94] as Vec3})),(_,__,i,j)=>dim(rock[(floor(i/2)*3+j)%4],.86),j=>[0,ys[j]+1.3,0],{caps:true})
  b.veil(from,(_,y,z)=>ROCK+MOSS*(.72*ramp(y,7,-2)+.2)*ramp(z,-6,5))
  // The fetter: bronze gone green, a rim of gold, and a plate with the ban.
  const y0=11,y1=20.5,r=10.9,at=(a:number,d:number,y:number):Vec3=>[(r+d)*cos(a)*1.06,y,(r+d)*sin(a)*.96],m=32,hoop=(low:number,high:number,d:number,c:Color[],glow=0)=>{
    const q=(y:number,e:number)=>Array.from({length:m},(_,i)=>at(tau*i/m,e,y))
    loft(b,[q(low,d-3),q(low,d),q(high,d),q(high,d-3)],(_,__,i,j)=>dim(c[(i+j)%c.length],j===1?1:.6),()=>[0,(low+high)/2,0],{glow})
  }
  hoop(y0,y1,0,teal);for(const [a,c] of [[y0-.7,y0+1.1],[y1-1.1,y1+.7]])hoop(a,c,.7,[brass,dim(brass,.85),dim(brass,1.1)])
  for(let i=0;i<16;i++){const a=tau*i/16+.1,e=.2,key=[at(a-.13,e,y0+2.2),at(a-.13,e,y1-2.2),at(a+.11,e,y1-2.2),at(a+.11,e,y0+3.6),at(a,e,y0+3.6),at(a,e,y1-3.6)];line(b,key,.24,brass)}
  // The ring that the chains are bound to.
  for(const h of [-2.6,2.6])b.ellipsoid(at(s<0?PI:0,.6,(y0+y1)/2+h*1.1),[1.9,1.5,1.9],iron,1)
  // The plate faces the viewer, a little to the inside.
  const mid=(y0+y1)/2,f=PI/2+s*.2,plate=(u:number,v:number,d:number):Vec3=>{const [x,,z]=at(f,d,0);return [x+u*sin(f),mid+v,z-u*cos(f)]}
  const slab=(u:number,v:number,d:number,c:Color)=>loft(b,[d-2.4,d].map(e=>[[-u+.8,-v],[u-.8,-v],[u,-v+.8],[u,v-.8],[u-.8,v],[-u+.8,v],[-u,v-.8],[-u,-v+.8]].map(([x,y])=>plate(x,y,e))),(_,__,i)=>dim(c,i%2?.9:1),()=>[0,mid,0],{caps:true})
  slab(3.6,6.9,2,brass);slab(2.7,5.8,2.35,hex('#4d3338'))
  b.slot=part+RUNE
  const e=2.6,ring=(v:number,q:number)=>line(b,Array.from({length:9},(_,i)=>plate(q*cos(tau*i/8),v+q*sin(tau*i/8),e)),.23,red,1)
  line(b,[plate(.2,5,e),plate(0,-5,e)],.25,red,1);ring(2.2,1.25);ring(-1.1,1.05)
  for(const [v,u] of [[4.4,1.1],[-3.1,1.6],[-4.2,1.1]])line(b,[plate(-u,v-.7,e),plate(0,v,e),plate(u,v-.7,e)],.23,red,1)
}
function hand(b:Builder,part:number){
  // The fingers lead along z, the back of the hand is up.
  b.slot=part
  const n=22,sections=[[-5,5.8,4.4],[-3,7,5.4],[-.5,7.6,5],[1,8.3,5.5],[3.4,8.4,4.5],[5,8.8,4.8],[7.6,8.7,3.6],[9.4,8.5,3.7],[11,7.7,2.5]] as const,from=b.corners
  loft(b,sections.map(([z,w,h],j)=>Array.from({length:n},(_,i)=>{const a=tau*i/n,q=.8+.34*hash(floor(i/2)+part,floor(j/2))*.6+.2*rough(i*.9+part,j*.8);return [w*q*cos(a),h*q*sin(a)*(sin(a)<0?.7:1),z+.6*sin(i*2.3)] as Vec3})),(_,__,i,j)=>dim(rock[(i+j*2)%4],1.05),j=>[0,0,sections[j][0]],{caps:true})
  b.veil(from,(x,y,z)=>ROCK+MOSS*ramp(y,1,4)*.7*rough(x*.3+part,z*.3))
  for(const [i,[x,y,z]] of KNUCKLES.slice(0,4).entries())b.ellipsoid([x,y+1,z-.6],[2.3,1.9,2.4],pale[i%3],1,CUT,.12)
}
function finger(b:Builder,first:number,f:number){
  const thick=[3.55,3.75,3.7,3.4,4][f],k=f===4?.92:f===3?.9:1
  for(const [i,l] of BONES.entries()){
    b.slot=first+i;cut(b,thick*(1-.08*i),thick*(.96-.07*i),l*k*.95,pale,i===2?.82:.95,f+i)
    if(i<2)b.ellipsoid([0,0,l*k*.98],[thick*.36,thick*.36,thick*.36],dim(pale[1],.5),0)
    if(i===2){const w=thick*.29,y=thick*.42;b.quad([-w,y,l*k*.42],[w,y,l*k*.42],[w*.85,y-.3,l*k*.88],[-w*.85,y-.3,l*k*.88],hex('#c9c2bb'),[0,-3,l*.6],CUT)}
  }
}
/** Links that stand upright and lie flat in turn. The shader hangs them between the fetter and the isle that they are nailed to. */
function chain(b:Builder,c:number){
  b.slot=PART.chain+c;links(b,LINKS)
}
/** So many links along x. */
export function links(b:Builder,n:number){
  for(let i=0;i<n;i++){
    const flat=i%2===0,x0=(i+.5)*LINK,at=(a:number,q:number,o:number):Vec3=>{const [u,v,w]=[(1.75+.5*q)*cos(a)*1.4,(1.75+.5*q)*sin(a)*.78,.55*o];return flat?[x0+u,w,v]:[x0+u,v,w]}
    const rings=Array.from({length:11},(_,k)=>{const a=tau*k/10;return [at(a,-1,0),at(a,0,1),at(a,1,0),at(a,0,-1)]})
    loft(b,rings,(_,__,j,k)=>dim(iron,.8+.12*((j+k+i)%4)),k=>{const a=tau*(k+.5)/10;return at(a,0,0)})
  }
}
/** The whole body, one piece at a time, so that no picture has to wait for all of it. */
export function* sculpt(b=new Builder(seeded(2207),.05)):Generator<void,Builder>{
  b.slot=PART.torso;yield* CHEST.build(b);for(const m of LINKS_)yield* m.build(b)
  for(const [i,m] of SHOULDERS.entries()){b.slot=PART.shoulder+i;yield* m.build(b)}
  yield* ruins(b);yield
  yield* falls(b)
  yield* head(b);yield
  for(let k=0;k<HALO;k++)halo(b,k)
  yield
  for(const [i,s] of [-1,1].entries()){
    const o=i*PART.side
    upper(b,PART.upper+i);arm(b,PART.arm+o,s);yield
    hand(b,PART.hand+o);for(let f=0;f<5;f++)finger(b,PART.finger+o+f*3,f)
    yield
  }
  carve(b,PART.shoulder+1+RUNE)
  yield* peaks(b)
  for(let c=0;c<CHAINS;c++)chain(b,c)
  return b
}

/**
 * Puts every part in its place. `parts`: three rows for each. `ends`: where the chains begin and end. `spell`: how bright the ban and
 * the gold are, how much snow lies, and the time. `life`: how far the chest is filled with air, and how much the rock works.
 */
export const colossusVertex=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;
uniform mat4 view;uniform vec4 parts[${PARTS*3}];uniform vec3 ends[${CHAINS*2}];uniform float slack;uniform vec4 spell,life;
out vec3 world,facing,own,grain,vaultAt;out vec4 tint;flat out int kind;flat out float piece;
void main(){
  int s=int(slot+.5),part=s&63;kind=s>>6;piece=float(part);own=position;tint=color;grain=normal.xyz;
  if(part<${PARTS}){
    vec3 p=position;
    // The mountain breathes, and slow waves run through the rock like muscles below a skin.
    if(part==0||part==48||part==49){
      p.xz*=1.+.022*life.x*smoothstep(-22.,14.,p.y);
      p+=life.y*vec3(sin(p.y*.17+p.z*.1+spell.w*1.3),.7*sin(p.x*.13+spell.w*1.1),sin(p.x*.11-p.y*.15+spell.w*1.5));
    }
    vec4 a=parts[part*3],b=parts[part*3+1],c=parts[part*3+2],q=vec4(p,1.);
    world=vec3(dot(a,q),dot(b,q),dot(c,q));facing=vec3(dot(a.xyz,normal.xyz),dot(b.xyz,normal.xyz),dot(c.xyz,normal.xyz));
  }else{
    vec3 a=ends[(part-${PARTS})*2],d=ends[(part-${PARTS})*2+1]-a;float l=length(d),on=max(0.,l-position.x),t=on/l;d/=l;
    vec3 side=normalize(cross(d,vec3(0.,1.,0.))),up=cross(side,d);
    float sway=sin(t*5.-spell.w*2.1+piece)*life.z*t*(1.-t);
    // It is counted from the isle. What is left over lies in the fetter.
    float left=step(.01,on);world=a+d*on+up*position.y*left+side*(position.z*left+sway)-vec3(0.,(slack+sway)*t*(1.-t),0.);facing=-d*normal.x+up*normal.y+side*normal.z;
  }
  vec4 ax=parts[147],ay=parts[148],az=parts[149];
  vaultAt=mat3(ax.xyz,ay.xyz,az.xyz)*(world-vec3(ax.w,ay.w,az.w));
  gl_Position=view*vec4(world,1.);
}`
/** Needs `lighting` and the mist of the map in front of it. `heart`: where the light in the cracks comes from, and how strong it is. `look`: where in its gap the eye is. */
export const colossusFragment=`
in vec3 world,facing,own,grain,vaultAt;in vec4 tint;flat in int kind;flat in float piece;uniform vec4 spell,iris,blaze,low,high,heart;uniform vec3 irisColor;uniform vec2 look;uniform float veil;/** How wet, hot, frozen and charged the stone is. */uniform vec4 climate;out vec4 result;
float dice(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float dice(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float hills(vec3 p){
  vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
  vec4 a=vec4(dice(i),dice(i+vec3(1,0,0)),dice(i+vec3(0,1,0)),dice(i+vec3(1,1,0))),b=vec4(dice(i+vec3(0,0,1)),dice(i+vec3(1,0,1)),dice(i+vec3(0,1,1)),dice(i+vec3(1,1,1)));
  vec4 c=mix(a,b,f.z);vec2 d=mix(c.xz,c.yw,f.x);return mix(d.x,d.y,f.y);
}
void main(){
  if(!(piece==49.&&kind==1)&&abs(vaultAt.x-35.)<4.75&&vaultAt.y>18.7&&vaultAt.y<25.&&vaultAt.z> -9.7&&vaultAt.z<16.)discard;
  float f=depths.x>depths.y?smoothstep(depths.x+7.,depths.y-3.,world.y+2.2*sin(world.x*.21)+1.7*sin(world.z*.17+1.)):0.;
  if(piece>51.5&&piece<59.5)f=max(f,smoothstep(9.,-13.,world.y));
  // It stands in the mist: first it takes its colour, then it ends in it.
  // Behind it is the sky of this very height of the picture.
  f=1.-(1.-f)*(1.-veil);
  if(f>.985)discard;
  // Outlines are drawn where the depth jumps, so in the mist it moves away to the depth of the sky.
  gl_FragDepth=mix(gl_FragCoord.z,.9999,smoothstep(.45,.75,f));
  vec3 far_=mix(low.rgb,high.rgb,smoothstep(0.,1.,gl_FragCoord.y/low.w));
  vec3 n=normalize(facing),c=tint.rgb;
  // The grain of the stone belongs to the stone, so it does not swim when the giant moves.
  vec3 g=floor(own*3.2+.01);float a=dice(g+piece),b=dice(floor(g*.5)+piece*3.),ember=0.;
  if(kind==3){
    float lane=floor(own.x*3.),run=sin(own.y*(1.1+mod(lane*1.7,.9))+spell.w*(5.+mod(lane*2.3,2.6))+lane*2.1)+.6*sin(own.y*2.6+spell.w*7.+lane*4.7);
    float white=clamp(.42+.3*run+.2*sin(lane*2.7),0.,1.);
    result=vec4(lit(mix(vec3(.26,.66,.74),vec3(.9,.98,1.),floor(white*4.+.5)/4.*.9),world,vec3(0.,1.,0.),false),1.);result=vec4(mix(result.rgb,far_,f),1.-f);return;
  }
  float glow=kind==0?tint.a>.52?tint.a:0.:tint.a,frost=0.;
  if(kind==0&&tint.a>.012&&tint.a<.456){
    // Living rock: tall slabs with dark gaps between them, moss that hangs over each edge in threads, and green ground above.
    float moss=(tint.a-${ROCK})/${MOSS},level=normalize(grain).y,wall=1.-smoothstep(.42,.66,level);
    float u=abs(grain.x)>abs(grain.z)?own.z:own.x,v=own.y,U=u*.58+.45*sin(v*.13+floor(u*.3))+.12*sin(v*.71),id=floor(U),edge=fract(U),row=v*.13+dice(vec2(id,piece))*7.;
    float slab=dice(vec2(id,floor(row))),gap=max(step(edge,.2),step(fract(row),.07)*step(.35,slab));
    c*=mix(1.,mix(.74,1.2,floor(slab*4.)/3.)*(1.-.12*step(.78,edge)),wall);c*=1.-.45*gap*wall;c*=1.+.13*(floor(a*4.)/3.-.5);
    ember=gap*wall*step(.45,dice(vec2(id,3.)));
    float thread=dice(vec2(floor(u*1.35),piece+7.)),long_=1.-(.14+.86*thread*thread),fringe=step(long_,moss-.1*(a-.5));
    float patch_=hills(own*.32+piece),green=max(wall*fringe,(1.-wall)*step(.36,patch_*.72+moss*.3+.1*(b-.5)));
    vec3 leaf=mix(vec3(.16,.23,.12),vec3(.4,.48,.2),floor((.55*b+.3*a+.25*(1.-wall))*4.)/3.);
    c=mix(c,leaf*mix(.82+.3*thread,1.,1.-wall),green);ember*=1.-green;
    frost=(1.-wall)*smoothstep(.3,.42,patch_+.25*(a-.5))+wall*step(.93+.05*thread,moss)*.8;
  }else if(kind==0&&tint.a>=.456&&tint.a<.52){
    // Cut stone: worn smooth, with hair cracks.
    float line=abs(hills(own*.42+piece*1.7)-.5),fine=abs(hills(own*.9+piece)-.52);
    c*=1.+.1*(floor(a*4.)/3.-.5)+.08*(b-.5);c*=1.-.42*step(line,.018)-.2*step(fine,.012);
    ember=step(line,.018)*(piece==1.?1.:.6);frost=piece<1.5?.55*step(5.,own.y)*step(4.,abs(own.x)):piece<4.?0.:(piece<14.?.9:.75)*smoothstep(.78,.92,n.y+.25*(b-.5));
    if(piece>=4.&&piece<14.)glow=.1+.3*spell.y;
  }else if(kind==0&&glow==0.){c*=1.+.15*(floor(a*4.)/3.-.5)+.13*(b-.5);frost=piece==14.||piece==31.?0.:1.;}
  if(kind==0&&glow==0.){
    // Rain darkens it and runs down its walls; under a hard sun it turns pale and red; storms run through its cracks.
    float wall=1.-smoothstep(.35,.7,n.y),u=abs(grain.x)>abs(grain.z)?own.z:own.x,rill=step(.8,dice(vec2(floor(u*2.2),piece)))*step(.45,fract(own.y*.16+spell.w*.9+dice(vec2(floor(u*2.2),3.))));
    c=mix(c,c*vec3(.5,.6,.78),climate.x*.85);c+=vec3(.26,.4,.52)*climate.x*wall*rill;
    c=mix(c,(c*.7+dot(c,vec3(.33))*vec3(.62,.36,.2))*1.22,climate.y*.72);
  }
  c=mix(c,vec3(.7,.74,.88)+.07*(b-.5),max(spell.z,.9*climate.z)*.94*min(1.,frost)*smoothstep(.45,.6,n.y+.3*(b-.5)+.14*(a-.5)+.9*step(.79,frost)*step(frost,.81)));
  if(kind==1){c*=.25+spell.x;glow*=min(1.,.3+spell.x);}
  else if(kind==2){
    // Behind the lids: amber at the edge, and in the middle the sun itself.
    if(piece==1.&&abs(own.x)<2.8&&own.y>-5.&&own.y<9.2&&own.z<2.4){vec2 e=vec2(own.x*1.25,own.y-2.2)-look;float r=length(e);c=mix(vec3(.3,.1,.03),mix(vec3(1.,.5,.1),vec3(1.,.93,.7),smoothstep(1.7,1.15,r)),max(smoothstep(4.6,1.4,r+.6*a),.4*step(abs(e.x)-.06,.0)))*(.15+.85*spell.y);glow=1.;}
    else{c=mix(vec3(.3,.22,.14),c*vec3(.92,.8,.62)*(.65+.4*spell.y),clamp(spell.y+.12,0.,1.));glow*=spell.y;}
  }
  if(piece>51.5&&piece<59.5)f=max(f,.34);
  vec3 light=mix(lit(c,world,n,false),c*1.12,glow);
  if(piece==49.&&kind==1){
    float pulse=.5+.5*sin(spell.w*3.8-length(own-vec3(35.,21.5,-5.))*.8);
    vec3 d=own-vec3(35.,21.5,-5.);
    if(abs(d.z)<1.&&length(d.xy)<1.8){
      float facet=floor(5.*fract(dot(n,vec3(.42,.77,.32))+.22*d.y+.14*pulse))*.2;
      light=mix(vec3(.03,.4,.49),vec3(.93,1.,.86),facet)+vec3(.38,.6,.41)*pulse;
    }else{
      float seam=step(.93,fract(own.y*1.6+.025*b));
      light+=vec3(.18,.19,.32)*(.25+.7*b+.4*a)*(1.-seam);
      light+=vec3(.42,.21,.06)*smoothstep(6.,0.,length(d))*pulse;
    }
    light+=vec3(.2,.85,.78)*(.18+.82*pulse)*(.55*glow+.35*max(0.,1.-length(own-vec3(35.,21.5,-5.))/7.));
  }
  // Its heart beats: light runs out through the gaps of the rock.
  if(ember>0.&&heart.w>0.){float away=length(world-heart.xyz),beat=pow(.5+.5*sin(away*.16-spell.w*2.2),5.);light+=vec3(1.,.52,.16)*ember*heart.w*(.1+beat)*smoothstep(75.,8.,away);}
  if(ember>0.){
    light+=vec3(1.,.34,.08)*ember*climate.y*(.35+.25*sin(spell.w*1.3+own.y*.3));
    float run=dice(vec2(floor(spell.w*9.),floor(own.y*.2)+piece));light+=vec3(.5,.66,1.)*ember*climate.w*step(.72,run)*(.5+.9*run);
  }
  // The eye lights its own face and its hands.
  vec3 to=iris.xyz-world;float far=length(to);light+=c*irisColor*iris.w*pow(max(0.,1.-far/52.),2.)*.62*(.35+.65*max(0.,dot(n,to/max(far,.01))));
  // Where the powers of the legends strike, the stone is hot for a moment.
  float hit=blaze.w*smoothstep(11.,1.,length(world-blaze.xyz));light+=vec3(1.,.72,.42)*hit*(.35+.5*a);
  result=vec4(mix(mix(light,haze,.34*smoothstep(12.,-6.,world.y)),far_,f),1.-f);
}`
