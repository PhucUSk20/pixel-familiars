import {Builder,hex,seeded} from './geometry'
import type {Vec3} from './gl'
import {CUT,GOLD,LINK,MOSS,Massif,ROCK,RUNE,WATER,dim,hall,hash,line,loft,pine,rock,rough,shrine} from './colossus-body'
import {MOORS} from './colossus-pose'
import {column,lantern} from './scenery'
import {terrace} from './ruin-stone'

const {sin,cos,PI,max,min,hypot,floor}=Math
const tau=PI*2
/**
 * The isles around the Valley. Four of them hold the Ancient: each of its chains is nailed to a stone with the old ban.
 * The others broke off the same land long ago. Nobody lives there, and no pet goes there; they are only looked at.
 * Seen from the Ancient's place: right, up, towards the viewer, with the middle of the map as zero.
 */
export type Isle={at:Vec3;r:number;kind:'moor'|'grove'|'gate'|'tower'|'arch'|'stone';/** Hangs free, and rises and sinks a little. */free?:boolean}
/** How far behind the middle of a map of radius 50 the Ancient lies. */
const BACK=67
/** The ring that a chain is nailed to, seen from the middle of its isle. */
const RING=(k:number):Vec3=>[k<2?4.2:-4.2,k%2?8.2:9.4,.6]
export const ISLES:readonly Isle[]=[
  ...MOORS.map(([x,y,z],k):Isle=>{const [u,v,w]=RING(k);return {at:[x-u,y-v,z-BACK-w],r:k%2?12.5:11,kind:'moor'}}),
  {at:[-73,-8,30],r:6.4,kind:'gate'},{at:[-84,11,-6],r:5.6,kind:'arch'},{at:[-80,-21,66],r:4.4,kind:'grove',free:true},{at:[70,-13,38],r:5,kind:'stone'},{at:[82,9,-2],r:7,kind:'grove'},{at:[90,-20,58],r:6.2,kind:'arch',free:true},
  {at:[-146,6,-52],r:9.5,kind:'tower'},{at:[-138,-19,34],r:7,kind:'stone'},{at:[-176,-7,8],r:8,kind:'grove',free:true},{at:[-168,40,-70],r:6.4,kind:'stone',free:true},{at:[-212,20,-44],r:8.6,kind:'gate',free:true},
  {at:[147,-1,-28],r:9.8,kind:'gate'},{at:[136,-25,36],r:6.4,kind:'grove',free:true},{at:[172,24,-60],r:8.4,kind:'tower'},{at:[188,-15,14],r:7.4,kind:'stone',free:true},{at:[218,34,-70],r:8,kind:'arch',free:true},
]
/** Chains from isle to isle, so the whole ring holds. */
export const TIES:readonly (readonly [from:number,to:number])[]=[[1,4],[1,5],[3,7],[3,8],[0,10],[1,11],[2,17],[3,15]]
/** The ties come after the isles, in one list of places. */
export const PLACES=ISLES.length+TIES.length

const iron=hex('#4b4956'),red=hex('#ff4a34'),brass=hex('#b08a45'),stone=['#8a8591','#7b7683','#97919c','#6e6a77'].map(hex),slate=['#565264','#4a4658','#625d70'].map(hex)
/** The torn underside of an isle: crags that hang down to a few points. */
function crag(b:Builder,r:number,deep:number,seed:number){
  const n=22,levels=[[.9,.6],[1.04,-.5],[1,-2],[.86,-.22*deep],[.72,-.38*deep],[.5,-.56*deep],[.32,-.74*deep],[.13,-.9*deep],[.02,-deep]] as const,from=b.corners,lean=[(hash(seed,1)-.5)*r*.5,(hash(seed,2)-.5)*r*.5]
  loft(b,levels.map(([q,y],j)=>Array.from({length:n},(_,i):Vec3=>{const a=tau*i/n,k=r*q*(1+.34*(rough(cos(a)*1.7+seed,sin(a)*1.7+j*.35)-.5)+.16*(hash(floor(i/2)+seed,floor(j/2)+3)-.5)),d=(-y/deep)**2;return [k*cos(a)+lean[0]*d,y-(j>2?2.4*hash(floor(i/2),j+seed):0),k*sin(a)+lean[1]*d]})),
    (_,__,i,j)=>dim(rock[floor(hash(floor(i/2)+seed,floor(j/2))*4)],1.02-.05*j),j=>[0,(levels[min(j+1,8)][1]+levels[j][1])/2,0],{caps:true})
  b.veil(from,(_,y)=>ROCK+MOSS*max(0,min(1,1+(y+.4)/5.5)))
  for(let i=0;i<5;i++){
    const a=tau*i/5+seed,d=r*(.42+.24*hash(i,seed)),l=deep*(.3+.32*hash(i,seed+3)),x=cos(a)*d,z=sin(a)*d,start=b.corners
    b.tube([x,-deep*.2,z],[x*.92,-deep*.2-l,z*.92],r*.17,.05,rock[i%4],7);b.veil(start,()=>ROCK)
  }
}
/** Chain from point to point, sagging in between. */
function hung(b:Builder,from:Vec3,to:Vec3,size:number,sag:number){
  const far=hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2]),n=Math.ceil(far*1.04/(LINK*size)),at=(t:number):Vec3=>[0,1,2].map(i=>from[i]+(to[i]-from[i])*t-(i===1?sag*4*t*(1-t):0)) as Vec3
  for(let i=0;i<n;i++)link(b,at(i/n),at((i+1)/n),i,size)
}
function link(b:Builder,p:Vec3,q:Vec3,i:number,size:number){
  const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],l=hypot(...d)||1,w=d.map(v=>v/l) as Vec3,f=hypot(w[0],w[2])||1,side:Vec3=[-w[2]/f,0,w[0]/f],up:Vec3=[side[1]*w[2]-side[2]*w[1],side[2]*w[0]-side[0]*w[2],side[0]*w[1]-side[1]*w[0]],m=[0,1,2].map(k=>(p[k]+q[k])/2) as Vec3,[across,out]=i%2?[side,up]:[up,side]
  const at=(a:number,k:number,o:number)=>[0,1,2].map(j=>m[j]+size*(w[j]*(1.75+.5*k)*cos(a)*1.4+across[j]*(1.75+.5*k)*sin(a)*.78+out[j]*.55*o)) as Vec3
  loft(b,Array.from({length:9},(_,k)=>{const a=tau*k/8;return [at(a,-1,0),at(a,0,1),at(a,1,0),at(a,0,-1)]}),(_,__,j,k)=>dim(iron,.8+.12*((j+k+i)%4)),k=>at(tau*(k+.5)/8,0,0))
}
/** A tall stone with four faces and cut edges, leaning by `lean` to the side. The top is broken off, and hangs above it. */
function monolith(b:Builder,piece:number,high:number,wide:number,lean:number,key:number){
  const at=(x:number,y:number,z:number):Vec3=>[x+lean*y,y,z],ring=(y:number,k:number,slope=0):Vec3[]=>{const w=wide*k,c=w*.26;return [[-w+c,-w],[w-c,-w],[w,-w+c],[w,w-c],[w-c,w],[-w+c,w],[-w,w-c],[-w,-w+c]].map(([x,z])=>at(x,y+slope*x,z*.72))}
  const skin=(_:Vec3,n:Vec3,i:number,j:number)=>dim(slate[(i+j)%3],n[1]<-.3?.7:1)
  b.slot=piece
  loft(b,[ring(-1.4,1.2),ring(.4,1.2),ring(.9,1),ring(high*.5,.9),ring(high*.8,.8,.35)],skin,j=>at(0,high*.2*j,0),{caps:true,glow:CUT})
  loft(b,[ring(high*.86,.72,.35),ring(high*.96,.66),ring(high*1.14,.04)],skin,j=>at(0,high*(.9+.1*j),0),{caps:true,glow:CUT})
  // Bands of bronze, and the iron that carries the ring.
  for(const [y,k] of [[high*.16,1.05],[high*.74,.88]] as const)loft(b,[ring(y,k),ring(y+.7,k)],(_,__,i)=>dim(brass,i%2?.8:1),()=>at(0,y,0),{caps:true})
  b.slot=piece+RUNE
  const e=.09,w=wide*.72
  for(const face of [1,-1])for(let i=0;i<4;i++){
    const y=high*(.25+.125*i),z=face*(w*(1.02-.1*i/3)+.12),k=(n:number)=>hash(key*7+i,n+(face>0?0:9)),u=wide*.42,h=high*.045,q=(x:number,v:number)=>at(x*u,y+v*h,z)
    line(b,[q(0,-1),q(0,1)],e,red,1);line(b,[q(-1,k(1)*1.4-.7),q(1,k(2)*1.4-.7)],e,red,1);if(k(3)>.4)line(b,[q(-.9,-.9),q(-.1,k(4)-.5)],e,red,1);if(k(5)>.4)line(b,[q(.9,.9),q(.1,k(6)-.5)],e,red,1)
  }
  // What was broken still glows.
  loft(b,[ring(high*.8+.05,.74,.35),ring(high*.86-.05,.68,.35)],()=>red,()=>at(0,high*.83,0),{caps:true,glow:1})

}
/** A stone of the ban, as high as a gate. */
function warden(b:Builder,piece:number,[x,y,z]:Vec3,high:number,yaw:number,key:number,broken:boolean){
  const c=cos(yaw),s=sin(yaw),p=(u:number,h:number,v:number):Vec3=>[x+c*u+s*v,y+h,z+c*v-s*u],w=high*.2,top=broken?high*.6:high
  b.slot=piece;loft(b,[[-.3,1.15],[.25,1.1],[.3,1],[top,.8],[top+(broken?0:w*.9),broken?.7:.05]].map(([h,k],j)=>[[-1,-.55],[1,-.55],[1,.55],[-1,.55]].map(([u,v])=>p(u*w*k,h+(broken&&j>2?u*w*.6:0),v*w*k))),(_,__,i)=>dim(slate[(i+key)%3],1),j=>p(0,top*.25*j,0),{caps:true,glow:CUT})
  b.slot=piece+RUNE;for(const f of [1,-1]){const v=f*(w*.56);line(b,[p(0,high*.16,v),p(0,high*.52,v*.92)],.07,red,1);for(let i=0;i<2;i++){const h=high*(.24+.16*i);line(b,[p(-w*.5,h+w*(hash(key,i)-.5),v),p(w*.5,h+w*(hash(key,i+4)-.5),v)],.07,red,1)}}
  b.slot=piece
}
/** Water that runs over the edge and is lost in the air. */
function spill(b:Builder,piece:number,m:Massif,a:number,wide:number,long:number){
  const [x,z]=m.ring(0,a,1.05),y=m.top(0,x,z),l=hypot(x,z),ox=x/l,oz=z/l,p=(j:number,q:number):Vec3=>{const out=j?min(1.4,.5+j*.12):-2.4,w=wide*(.5+.03*j);return [x+ox*out-oz*q*w,j?y+.2-(j-1)*long/9:y+.35,z+oz*out+ox*q*w]}
  b.slot=piece+WATER;for(let j=0;j<9;j++)for(const [q,r] of [[-1,0],[0,1]])b.quad(p(j,q),p(j,r),p(j+1,r),p(j+1,q),[.62,.9,.95],[0,p(j,0)[1]-1,0],0);b.slot=piece
}
function isle(b:Builder,piece:number,{r,kind}:Isle){
  const random=seeded(300+piece*17),seed=piece*3.7+1.3,moor=kind==='moor',s=piece<2?-1:piece<4?1:ISLES[piece].at[0]<0?-1:1
  b.slot=piece;crag(b,r,r*(1.15+.35*hash(piece,2)),seed)
  const m=new Massif(moor?[{y:.9,rx:r*.98,rz:r*.92}]:[{y:1.9,rx:r*.5,rz:r*.46,x:-s*r*.28,z:-r*.3,tx:.05*s},{y:.7,rx:r*.98,rz:r*.92}],seed,{n:24,floor:-2.4,point:.4,climb:.8,wild:.3,drip:3.4}),low=moor?0:1
  return {m,low,s,random}
}
/** All isles, a slice at a time. */
export function* carve(b=new Builder(seeded(811),.05)):Generator<void,Builder>{
  for(const [k,of] of ISLES.entries()){
    const {m,low,s,random}=isle(b,k,of),{r,kind}=of;yield* m.build(b)
    let wood=new Builder(seeded(60+k),.06)
    const at=(a:number,q:number)=>m.at(low,a,q),put=()=>{b.stamp(wood,k);wood=new Builder(seeded(90+k),.06)}
    if(kind==='moor'){
      // The stone of the ban, leaning against the pull, with the chain around it.
      const high=k%2?16:18.5,wide=k%2?2.3:2.5,lean=s*.13,ground=1.1
      terrace(wood,[0,ground,0],0,r*.56,-.6,.3,stone,14);terrace(wood,[0,ground,0],0,r*.4,.2,.9,stone,10,.2)
      const tower=new Builder(seeded(5+k),.05);monolith(tower,k,high,wide,lean,k);b.append(tower)
      b.slot=k
      const [u,v,w]=RING(k),core=lean*v
      for(let i=0;i<30;i++){const p=(j:number):Vec3=>{const a=j/30*tau*2.6+(s<0?0:PI),y=v-3.4+j/30*4.6;return [lean*y+cos(a)*wide*1.24,y,sin(a)*wide*1.02]};link(b,p(i),p(i+1),i,.44)}
      loft(b,Array.from({length:13},(_,i)=>{const a=tau*i/12;return [[1.5,-.4],[1.9,0],[1.5,.4],[1.1,0]].map(([q,o]):Vec3=>[u-s*-.2+cos(a)*q*.8,v+sin(a)*q,w+o])}),(_,__,i)=>dim(iron,.8+.1*i),i=>[u+s*.2+cos(tau*(i+.5)/12)*1.2,v+sin(tau*(i+.5)/12)*1.5,w])
      b.tube([core-s*wide*.7,v,w*.4],[u+s*.9,v,w],.62,.5,iron,6)
      for(let i=0;i<7;i++){const a=tau*i/7+.45,[x,y,z]=at(a,.76);warden(b,k,[x,y-.3,z],3.6+1.3*hash(i,k),PI/2-a,k*9+i,i%3===1)}
      // A square of the ban on the ground, between the stones.
      b.slot=k+RUNE;for(const q of [.46,.66])line(b,Array.from({length:25},(_,i):Vec3=>{const a=tau*i/24;return [cos(a)*r*q,ground+.42-(q>.5?.32:0),sin(a)*r*q]}),.07,red,1)
      b.slot=k+GOLD;line(b,Array.from({length:7},(_,i):Vec3=>{const a=tau*i/6+.2;return [cos(a)*r*.53,ground+.36,sin(a)*r*.53]}),.07,brass,1);b.slot=k
      for(const [a,q,h] of [[2.2,.94,1.5],[3.7,.92,1.9],[5.5,.93,1.3]] as const)pine(wood,at(a+k,q),h,random)
      hall(wood,at(s<0?2.75:.4,.86),1.35,0);for(const a of [1.15,2])lantern(wood,...at(a,.88),1.5)
      for(let i=0;i<4;i++){const [x,y,z]=at(4+i*.42+k,.88);column(wood,x,y-.3,z,1.6+3.4*hash(i,k+2),.42,stone[i%4],false)}
      put();spill(b,k,m,s<0?.75:PI-.75,2.1,13)
    }else{
      const top=m.at(0,1,.1)
      if(kind==='gate'){hall(wood,[top[0],top[1]-.2,top[2]],r*.26,s*.3);for(const a of [.7,1.9])lantern(wood,...at(a,.82),1.3);for(let i=0;i<4;i++)pine(wood,at(3+i*.8,.85),1+.7*random(),random)}
      else if(kind==='tower'){shrine(wood,[top[0],top[1],top[2]],r*.17);for(let i=0;i<6;i++)pine(wood,at(i*1.05,.84),1.1+.9*random(),random);for(const a of [1.2,2.1])lantern(wood,...at(a,.8),1.4)}
      else if(kind==='grove'){for(let i=0;i<8;i++)pine(wood,i<2?m.at(0,i*3,.5):at(i*1.03,.5+.36*random()),r*(.17+.14*random()),random);lantern(wood,...at(1.3,.7),1.3)}
      else if(kind==='arch'){for(let i=0;i<7;i++){const [x,y,z]=at(i*.9+.3,.72);column(wood,x,y-.3,z,r*(.35+.55*hash(i,k)),r*.07,stone[i%4],i%3===0)}for(let i=0;i<3;i++)pine(wood,at(2.4+i*1.7,.4),1+.6*random(),random)}
      else{b.slot=k;warden(b,k,[top[0],top[1]-.4,top[2]],r*1.05,s*.35,k*5,false);for(let i=0;i<4;i++){const a=.5+i*1.5,[x,y,z]=at(a,.74);warden(b,k,[x,y-.3,z],r*(.36+.2*hash(i,k)),PI/2-a,k*5+i+1,i%2===1)}for(let i=0;i<3;i++)pine(wood,at(1.2+i*2.1,.9),1+.6*random(),random)}
      put();if(r>6.2)spill(b,k,m,s<0?.9:2.2,r*.17,r*1.1)
    }
    yield
  }
  for(const [j,[from,to]] of TIES.entries()){
    b.slot=ISLES.length+j
    const a=ISLES[from],c=ISLES[to],side=(p:Isle,q:Isle):Vec3=>{const dx=q.at[0]-p.at[0],dz=q.at[2]-p.at[2],l=hypot(dx,dz);return [p.at[0]+dx/l*p.r*.96,p.at[1]-.8,p.at[2]+dz/l*p.r*.9]},p=side(a,c),q=side(c,a)
    hung(b,p,q,.42,max(1.5,hypot(q[0]-p[0],q[2]-p[2])*.13));yield
  }
  return b
}
