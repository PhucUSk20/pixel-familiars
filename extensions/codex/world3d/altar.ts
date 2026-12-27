import type {Vec3} from './gl'
import {hex,type Builder,type Color} from './geometry'

const {sin,cos,PI,min,max,floor,abs}=Math
/** A rock with a stair that winds up around it. `wide` is its radius at the foot, `flat` the radius of the place on top, `path` the width of the stair, `turns` how often it goes round. */
export type Peak={wide:number;flat:number;high:number;path:number;turns:number;size:number}
export const GREAT:Peak={wide:3.42,flat:1.78,high:6.6,path:.66,turns:1.5,size:1.42},SMALL:Peak={wide:2.3,flat:1.16,high:3.9,path:.58,turns:1.12,size:.86}
/** Where it stands in Lantern Valley: on the hill behind the hall. No tree grows this near to it, so the stair and the altar can be seen. */
export const HILL:[x:number,z:number]=[-32.7,-16.9],GLADE=10.6
/** Steps in one round of the stair. */
const ROUND=26
/** How high the altar is, and the bell above it: parts of the size. */
export const ALTAR=.44,FLOATS=2.02
const mix=(a:Color,b:Color,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Color
/** For maps whose land has no bare rock of its own. */
const GRANITE=['#8b8f8c','#7b807f','#6b7173','#5b6167'].map(hex)
/** Pale marble. */
const HEWN=['#e9e4d8','#f4f0e6','#dcd6c9','#fbf8f0'].map(hex),MOSS=hex('#6d8a55'),RUNE=hex('#ffd98a'),DARK=hex('#4b4f57'),ROPE=hex('#e2bd5f'),GOLDEN=hex('#e9c35a')

/** How long the bell is, and how far from the middle of the mountain it hangs: parts of the size, besides the floor on top. */
export const BELL_LONG=1.25,ASIDE=2.35
/** A broken piece of the mountain that floats beside the altar. A frame of old wood stands on it, and the bell hangs in it. `at` is where the bell hangs, `side` the way along the beam. */
export function belfry(b:Builder,[x,y,z]:Vec3,yaw:number,K:number,rock:readonly Color[]){
  if(!rock.length)rock=GRANITE
  const RED=hex('#a8402f'),ROOF=hex('#3f4752'),u=cos(yaw),v=-sin(yaw),p=(a:number,h:number,d=0):Vec3=>[x+(a*u-d*v)*K,y+h*K,z+(a*v+d*u)*K],floor=-BELL_LONG*1.12-.16
  // The rock: flat above, splintered below.
  b.ellipsoid(p(0,floor-.2),[1.12*K,.24*K,.82*K],mix(rock[1]??rock[0],HEWN[2],.45),1,0,.3);b.ellipsoid(p(0,floor-.07),[.98*K,.12*K,.7*K],MOSS,1,0,.25)
  for(const [a,d,r,h] of [[0,0,.6,1.5],[.5,.16,.34,.95],[-.52,-.1,.38,1.12],[.12,-.36,.3,.8],[-.2,.36,.28,.7]] as const)b.tube(p(a,floor-.2,d),p(a*.6+.05,floor-.2-h,d*.6),r*K,.03,mix(rock[1]??rock[0],HEWN[0],.25+.2*h/1.5),6)
  // The gate: two posts, a tie, a beam and a small roof with golden ends.
  for(const a of [-.8,.8]){b.tube(p(a,floor-.02),p(a*.94,.2),.075*K,.06*K,RED,6);b.box(p(a,floor+.04),[.24*K,.12*K,.24*K],HEWN[2],yaw)}
  b.box(p(0,.06),[1.9*K,.09*K,.1*K],RED,yaw);b.box(p(0,.27),[2.3*K,.1*K,.17*K],RED,yaw);b.box(p(0,.35),[2.5*K,.07*K,.34*K],ROOF,yaw)
  for(const a of [-1.27,1.27])b.box(p(a,.37),[.08*K,.13*K,.36*K],GOLDEN,yaw,.3)
  for(const a of [-.5,.5])b.box(p(a,.05,.02),[.05*K,.2*K,.14*K],GOLDEN,yaw,.3)
}

/** One step of the stair: its height above the foot, and its inner and outer edge. `m` counts from the ground. */
export const stepAt=(k:Peak,m:number)=>{
  const all=round(k),s=min(1,(m+1)/all),out=k.wide+(k.flat+k.path*.78-k.wide)*s
  return {y:k.high*s,out,in:out-k.path}
}
export const round=(k:Peak)=>Math.round(k.turns*ROUND)
/** Where step `m` begins, as an angle. */
export const turnAt=(m:number)=>m/ROUND*PI*2

/** The mountain with its stair, the stones on top and the altar. `from` is the angle at which the stair leaves the ground. */
export function peak(b:Builder,x:number,y:number,z:number,k:Peak,from:number,rock:readonly Color[],random:()=>number){
  if(!rock.length)rock=GRANITE
  const all=round(k),at=(a:number,r:number,h:number):Vec3=>[x+cos(from+a)*r,y+h,z+sin(from+a)*r]
  const roll=(i:number,j:number)=>{const s=sin((i*12.9898+j*78.233)*1.7)*43758.5;return s-floor(s)}
  const stone=(h:number,i:number,j:number)=>{const q=roll(i,j+3),t=min(1,h/k.high),c=mix(rock[1+floor(q*2)]??rock[0],HEWN[floor(roll(i+5,j)*4)],.16+.72*t+.12*q);return mix(c,MOSS,max(0,.5-h/k.high*.5)*(roll(i+9,j)>.55?.8:.12))}
  /** A cliff between two edges. It is rough in the middle and exact where a step begins. */
  const cliff=(m:number,[r0,h0]:[number,number],[r1,h1]:[number,number],[u0,g0]:[number,number],[u1,g1]:[number,number])=>{
    const rows=max(1,Math.round((h1-h0)/.75)),bump=(i:number,j:number)=>j===0||j===rows?0:-.2*roll(i%ROUND,j)-.05
    const p=(j:number,next:boolean)=>{const t=j/rows,i=next?m+1:m,[r,h,u,g]=next?[u0,g0,u1,g1]:[r0,h0,r1,h1];return at(turnAt(i),r+(u-r)*t+bump(i,j),h+(g-h)*t+(j&&j<rows?.12*(roll(i%ROUND,j+20)-.5):0))}
    for(let j=0;j<rows;j++){const h=h0+(h1-h0)*(j+.5)/rows,c=stone(h,m%ROUND,j),[q,r,s,t]=[p(j,false),p(j,true),p(j+1,true),p(j+1,false)];b.triangle(q,r,s,c,[x,y+h-.6,z]);b.triangle(q,s,t,mix(c,[0,0,0],.06*roll(m,j+7)),[x,y+h-.6,z])}
  }
  for(let m=0;m<all;m++){
    const s=stepAt(k,m),next=stepAt(k,m+1),a=turnAt(m),e=turnAt(m+1),low=m>=ROUND?stepAt(k,m-ROUND):undefined,tone=mix(HEWN[m%4],MOSS,roll(m,1)>.7?.3:.05)
    // The tread, and the riser up to the next one.
    b.quad(at(a,s.in,s.y),at(e,s.in,s.y),at(e,s.out,s.y),at(a,s.out,s.y),tone,[x,y-99,z])
    const before=m?stepAt(k,m-1).y:-1.2;b.quad(at(a,s.in,before),at(a,s.out,before),at(a,s.out,s.y),at(a,s.in,s.y),mix(tone,[0,0,0],.22),at(e,(s.in+s.out)/2,s.y-.1))
    // A golden line runs along the edge, from the ground to the altar.
    b.quad(at(a,s.out-.075,s.y+.012),at(e,s.out-.075,s.y+.012),at(e,s.out-.02,s.y+.012),at(a,s.out-.02,s.y+.012),RUNE,[x,y-99,z],.7)
    // Below its outer edge the rock goes down to the round before, or into the ground.
    if(low)cliff(m,[low.in,low.y],[s.out,s.y],[low.in,low.y],[s.out,s.y]);else cliff(m,[s.out+.3+.12*roll(m,2),-1.4],[s.out,s.y],[s.out+.3+.12*roll(m+1,2),-1.4],[s.out,s.y])
    if(m>=all-ROUND&&k.high-s.y>.02)cliff(m,[s.in,s.y],[k.flat,k.high],[s.in,s.y],[k.flat,k.high]);void next
  }
  // The end of the stair is closed towards the open side.
  {const last=stepAt(k,all-1),a=turnAt(all),low=stepAt(k,all-ROUND);b.quad(at(a,k.flat*.9,low.y),at(a,last.out,low.y),at(a,last.out,last.y),at(a,k.flat*.9,last.y),stone(k.high,3,3),at(a-.3,last.in,last.y-1))}
  // The floor on top: a ring of slabs around a disc with an inlaid circle that glows.
  const K=k.size,ring=(r0:number,r1:number,h:number,color:(i:number)=>Color,glow=0)=>{for(let i=0;i<ROUND;i++)b.quad(at(turnAt(i),r0,h),at(turnAt(i+1),r0,h),at(turnAt(i+1),r1,h),at(turnAt(i),r1,h),color(i),[x,y-99,z],glow)}
  ring(.94*k.flat,k.flat,k.high,()=>GOLDEN,.2);ring(.88*k.flat,.94*k.flat,k.high,()=>RUNE,.55);ring(.5*k.flat,.88*k.flat,k.high,i=>HEWN[(i>>1)%4]);ring(0,.5*k.flat,k.high,()=>HEWN[1])
  for(let i=0;i<8;i++){const a=i*PI/4+.2,p=at(a,.69*k.flat,k.high+.008);b.box(p,[.05*K,.015,.2*K],RUNE,PI/2-from-a,.5)}
  // The altar: two steps, a waisted block and a slab, with a bowl of light.
  const top:Vec3=[x,y+k.high,z],up=(h:number):Vec3=>[x,top[1]+h*K,z],yaw=-from
  b.tube(up(-.02),up(.06),.44*K,.43*K,HEWN[3],10);b.tube(up(.05),up(.12),.34*K,.33*K,HEWN[1],10)
  b.box(up(.21),[.36*K,.2*K,.36*K],HEWN[2],yaw);b.box(up(.21),[.38*K,.03*K,.38*K],RUNE,yaw,.5);b.box(up(.36),[.52*K,.1*K,.52*K],HEWN[3],yaw);b.tube(up(.4),up(ALTAR),.14*K,.18*K,DARK,8);b.ellipsoid(up(ALTAR),[.13*K,.03*K,.13*K],RUNE,1,1)
  // Standing stones around it. The side of the stair stays open.
  const end=turnAt(all),stones=k.size>1?6:5
  for(let i=0;i<stones;i++){
    const a=end+PI*2*(i+1)/(stones+1),p=at(a,k.flat*.86,k.high-.05),h=(i%2?.95:.72)*K,lean=.05*(roll(i,40)-.5)
    b.box([p[0],p[1]+h*.5,p[2]],[.17*K,h,.12*K],HEWN[i%4],PI/2-from-a+lean);b.box([p[0],p[1]+h+.03*K,p[2]],[.21*K,.06*K,.16*K],GOLDEN,PI/2-from-a+lean,.25);b.ellipsoid([p[0],p[1]+h+.13*K,p[2]],[.06*K,.08*K,.06*K],RUNE,1,1)
    const inner=at(a,k.flat*.86-.065*K,k.high+h*.58);b.box(inner,[.05*K,h*.36,.012],RUNE,PI/2-from-a,.8)
    // Ropes hang from stone to stone.
    if(i){const q=at(a-PI*2/(stones+1),k.flat*.86,k.high+.62*K),r=at(a,k.flat*.86,k.high+.62*K);for(let j=0;j<5;j++){const v=(t:number):Vec3=>[q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t-.5*K*t*(1-t),q[2]+(r[2]-q[2])*t];b.tube(v(j/5),v((j+1)/5),.017,.017,ROPE,4)}}
  }
  // Crags rise at the back, and boulders lie at the foot, away from the first steps.
  for(let i=0;i<(k.size>1?5:3);i++){const m=floor(ROUND*(.3+.55*roll(i,50))),s=stepAt(k,m);const a=turnAt(m+.5),r=s.out+.42+.25*random(),h=(.7+.9*random())*K;b.ellipsoid(at(a,r,.02),[.42*K*(.6+.5*random()),h*.6,.36*K*(.6+.4*random())],stone(0,i,1),1,0,.35)}
  // Splintered rock leans against the outside, so it looks like the top of a mountain that broke through the land. It never reaches over the stair, nor onto the first round where the second one passes above.
  for(let i=0,n=k.size>1?34:20;i<n;i++){
    const m=ROUND*(.13+.85*(i+.6*roll(i,60))/n),s=stepAt(k,floor(m)),a=turnAt(m),room=m<ROUND-1?9:stepAt(k,max(0,floor(m)-ROUND)).in-s.out-.06,wide=min((.2+.3*roll(i,61))*(.55+.45*K),room/1.6),h=max(.25,s.y*(i%3?.35+.45*roll(i,62):.82+.22*roll(i,62))),q=a+.12*(roll(i,63)-.5)
    if(wide<.12)continue
    b.tube(at(a,s.out+wide*.55,-.7),at(q,s.out+wide*.1,h*.62),wide,wide*.66,stone(h*.4,i,2),5);b.tube(at(q,s.out+wide*.1,h*.62),at(q,s.out+.03,h),wide*.66,.03,stone(h,i,4),5)
  }
  // Small lamps show the way up.
  const lamps:Vec3[]=[]
  for(let m=2;m<all-2;m+=k.size>1?7:8){const s=stepAt(k,m),p=at(turnAt(m+.5),s.out-.045,s.y);b.tube(p,[p[0],p[1]+.36,p[2]],.022,.02,DARK,4);b.box([p[0],p[1]+.42,p[2]],[.1,.13,.1],hex('#ffdf9e'),0,1);b.tube([p[0],p[1]+.48,p[2]],[p[0],p[1]+.56,p[2]],.085,.01,DARK,4);lamps.push([p[0],p[1]+.42,p[2]])}
  void abs;return lamps
}
