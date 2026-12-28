import {Builder,hex,seeded} from './geometry'
import type {Attribute,Vec3} from './gl'

const {sin,cos,PI,SQRT1_2:k,max,min}=Math
const tau=2*PI
/** A point of the altar: to the side, up, and towards the viewer. It hangs over the western channel. */
export const point=(u:number,h:number,v=0):Vec3=>[(v+u+15)*k,h+11,(v-u+19)*k]
export const keystone=point(0,8)
/** The courses of the masonry, in the order in which they rise. Each number is one stone that flies by itself. */
export const LAST=127
export const COURSE={rock:0,dais:10,lotus:34,pillar:50,rope:62,ring:64,halo:100,inner:108,outer:112,slips:116,core:122}
/** Seconds until the altar stands, and until it is gone again. */
export const RISE=6.4,FALL=5
/** The part of `RISE` at which a stone sets off, and how long it flies. The shader uses the same numbers. */
const START=.64
export const settles=(slot:number)=>RISE*(slot/LAST*START+1-START)

const dusk=['#8d8799','#7d778c','#9a93a2','#6f6a80'].map(hex),deep=hex('#4c4861'),night=hex('#2c2b48')
const ivory=hex('#f1e6cd'),gold=hex('#f2c86c'),bronze=hex('#a87b48'),vermilion=hex('#d2452f'),jade=hex('#74d3b8'),rose=hex('#e7a9a2')
const moss=hex('#6c8660'),straw=hex('#d9bd83'),ember=hex('#ff9a5c')
const jewels=['#ff7d6a','#ffd36b','#6fe0b4','#7db4ff'].map(hex)

export function masonry(){
  const b=new Builder(seeded(494),.07),random=seeded(77)
  const line=(a:Vec3,z:Vec3,r:number,c:Vec3,g=0)=>b.tube(a,z,r,r,c,5,g)
  /** A curved block that lies flat: a piece of a round step. */
  const step=(a:number,z:number,r0:number,r1:number,y0:number,y1:number,c:Vec3)=>{
    const q=(a:number,r:number,h:number)=>point(r*cos(a),h,r*sin(a)),n=3,inside=q((a+z)/2,(r0+r1)/2,(y0+y1)/2)
    for(let i=0;i<n;i++){
      const u=a+(z-a)*i/n,v=a+(z-a)*(i+1)/n
      b.quad(q(u,r1,y0),q(v,r1,y0),q(v,r1,y1),q(u,r1,y1),c,inside)
      b.quad(q(u,r0,y1),q(v,r0,y1),q(v,r1,y1),q(u,r1,y1),c,inside)
      b.quad(q(u,r0,y0),q(v,r0,y0),q(v,r1,y0),q(u,r1,y0),deep,inside)
    }
    for(const u of [a,z])b.quad(q(u,r0,y0),q(u,r1,y0),q(u,r1,y1),q(u,r0,y1),c,inside)
  }
  // An island that was torn out of the ground, with crystals in its roots.
  b.tube(point(0,-6.4),point(0,-1.6),.3,5.3,deep,9)
  for(let i=1;i<10;i++){
    b.slot=COURSE.rock+i
    const a=tau*i/9+.3,r=3.1+i%3*.75,h=-2.5-(i*5%4)*.42
    b.ellipsoid(point(r*cos(a),h,r*sin(a)),[1.7+random()*.5,1.3+random()*.7,1.6+random()*.5],dusk[i%4],1,0,.24)
    b.ellipsoid(point((r+1)*cos(a),h+1,(r+1)*sin(a)),[.95,.32,.85],moss,1,0,.2)
    if(i%3!==2)for(const d of [0,.42])b.tube(point(r*cos(a)+d,h-.7,r*sin(a)),point(r*1.06*cos(a)+d*1.5,h-2.5+d*2,r*1.06*sin(a)),.27-d*.2,.01,i%2?jade:gold,5,.72)
  }
  // Three round steps of worn stone. Eight blocks each, with a seam of gold between them.
  for(let t=0;t<3;t++)for(let i=0;i<8;i++){
    b.slot=COURSE.dais+t*8+i
    const a=tau*(i+.5*t)/8+.012,z=tau*(i+1+.5*t)/8-.012,r=[6.7,5.7,4.6][t],y=[-1.35,-.45,.35][t],h=[.9,.8,.62][t]
    step(a,z,t<2?r-1.7:0,r,y,y+h,dusk[(i+t)%4])
    step(a+.02,z-.02,r-.2,r+.07,y+h-.2,y+h+.035,t===1?ivory:gold)
    const m=(a+z)/2
    if(t===2)step(a+.03,z-.03,1.7,1.95,y+h-.1,y+h+.03,gold)
    if(t===2)line(point(2.2*cos(m),1.01,2.2*sin(m)),point(4*cos(m),1.01,4*sin(m)),.07,gold,.7)
    else b.ellipsoid(point((r+.02)*cos(m),y+h*.42,(r+.02)*sin(m)),[.2,.2,.2],t?rose:jade,0,.8)
  }
  // The petals of a lotus around it.
  for(let i=0;i<16;i++){
    b.slot=COURSE.lotus+i
    const a=tau*i/16+.2,wide=i%2===0,q=(d:number,h:number,side=0)=>point(d*cos(a)-side*sin(a),h,d*sin(a)+side*cos(a))
    const root=q(5.8,-1.75),ridge=q(7.15,-1.15),tip=q(wide?8.7:8,wide?.9:.25),c=wide?ivory:rose
    for(const s of [-1,1]){
      const wing=q(7,-.75,s*(wide?1.25:1)),upper=q(7.95,-.15,s*(wide?.86:.6))
      b.triangle(root,wing,ridge,c,q(6,1));b.quad(wing,upper,tip,ridge,c,q(6,1.4))
      line(wing,upper,.045,gold,.5);line(upper,tip,.045,gold,.5)
    }
    line(root,ridge,.05,gold,.45);line(ridge,tip,.05,gold,.45)
  }
  // Four broken pillars. The upper drums have lost touch with the lower ones, and hang where they were.
  for(let i=0;i<4;i++){
    const side=i%2?1:-1,far=i>1,x=side*(far?14:11.35),z=far?-1.4:-.3,low=far?1:-1.6,tall=far?2.35:3.15
    for(let j=0;j<3;j++){
      b.slot=COURSE.pillar+i*3+j
      const y=low+j*(tall+.55+.35*j),lean=(j*.16+(far?.1:0))*(j%2?1:-1),r=(far?.72:.92)-j*.07
      const drum=(h0:number,h1:number,r0:number,r1:number,c:Vec3,g=0)=>b.tube(point(x+lean,y+h0,z),point(x+lean*(1+h1*.05),y+h1,z),r0,r1,c,8,g)
      if(!j)drum(-1.9,0,.04,r*1.2,deep)
      drum(0,.34,r*1.32,r*1.26,dusk[(i+j)%4])
      drum(.34,tall-.3,r,r*.94,dusk[(i+j+1)%4])
      if(j===1)drum(tall*.5-.13,tall*.5+.13,r*1.07,r*1.07,vermilion)
      for(const h of j===1?[tall*.5-.2,tall*.5+.14]:[tall-.36])drum(h,h+.07,r*1.12,r*1.12,gold,.5)
      drum(tall-.3,tall,r*1.18,r*(j<2?1.24:.5),j<2?ivory:dusk[2])
      // A word cut into the front of each drum, still warm.
      const f=(u:number,h:number)=>point(x+lean+u,y+h,z+r*1.02),c=j===1?jade:gold
      line(f(-.22,.62),f(0,.84),.055,c,.86);line(f(0,.84),f(.22,.62),.055,c,.86);line(f(-.22,.9),f(0,1.12),.055,c,.86);line(f(0,1.12),f(.22,.9),.055,c,.86)
      line(f(-.2,tall-.62),f(.2,tall-.95),.055,c,.86)
      if(j===2){
        b.tube(point(x+lean+.2,y+tall,z),point(x+lean-.1,y+tall+.95,z),r*.62,.05,dusk[1],5)
        b.ellipsoid(point(x+lean,y+tall+1.75,z),[.26,.42,.26],jewels[i],0,.9)
      }
    }
  }
  // The cord of a shrine between the pillars, with folded paper.
  for(const side of [-1,1]){
    b.slot=side<0?COURSE.rope:COURSE.rope+1
    const q=(t:number)=>point(side*(11.35+2.65*t),4.6+.7*t-1.25*sin(t*PI),-.3-1.1*t+.95)
    for(let i=0;i<10;i++){
      b.tube(q(i/10),q((i+1)/10),.2,.2,i%2?straw:ivory,6)
      if(i%4!==1)continue
      const [x,y,z]=q(i/10+.05),paper=(u:number,h:number):Vec3=>[x+u*k,y-h,z-u*k]
      for(let j=0;j<3;j++){const u=j%2?.16:-.16;b.quad(paper(u-.15,.12+j*.42),paper(u+.15,.12+j*.42),paper(u+.15,.6+j*.42),paper(u-.15,.6+j*.42),ivory,[x-1,y,z-1],.3)}
    }
  }
  // The great ring, thirty-six stones. They stand upright and never quite touch.
  const rim=(a:number,r:number,z=0)=>point(cos(a)*r,8+sin(a)*r,z-1.8)
  const block=(a:number,z:number,r0:number,r1:number,d:number,c:Vec3,g=0)=>{
    const inside=rim((a+z)/2,(r0+r1)/2)
    for(const s of [-d,d])b.quad(rim(a,r0,s),rim(z,r0,s),rim(z,r1,s),rim(a,r1,s),c,inside,g)
    for(const r of [r0,r1])b.quad(rim(a,r,-d),rim(z,r,-d),rim(z,r,d),rim(a,r,d),c,inside,g)
    for(const u of [a,z])b.quad(rim(u,r0,-d),rim(u,r1,-d),rim(u,r1,d),rim(u,r0,d),c,inside,g)
  }
  for(let i=0;i<36;i++){
    b.slot=COURSE.ring+i
    // From the top, down both sides at once.
    const order=i%2?-(i+1)/2:i/2,a=PI/2+tau*(order-.5)/36+.014,z=a+tau/36-.028,m=(a+z)/2,turn=((order%36)+36)%36,key=turn%9===0
    block(a,z,8.15,9.2,.42,turn%3?night:deep)
    for(const [r,d] of [[8.12,.5],[9.12,.5]])block(a,z,r,r+.13,d,gold,.42)
    block(a+.02,z-.02,7.78,7.92,.16,ivory,.75)
    if(key){
      b.ellipsoid(rim(m,8.68,.5),[.62,.62,.34],gold,1,.3);b.ellipsoid(rim(m,8.68,.72),[.42,.42,.3],jewels[turn/9],1,.92)
    }else if(turn%3===0)line(rim(m,8.36,.46),rim(m,9,.46),.1,ivory,.8)
    else{line(rim(m-.03,8.48,.46),rim(m+.03,8.86,.46),.055,ember,.85);if(turn%2)line(rim(m+.03,8.48,.46),rim(m-.03,8.7,.46),.055,ember,.85)}
  }
  // Blades of light behind it, long and short, like the halo of a statue.
  for(let i=0;i<24;i++){
    b.slot=COURSE.halo+i%8
    const a=tau*i/24+tau/48,l=i%6===1?3.1:i%2?1.35:2,w=i%6===1?.05:.036
    const root=rim(a,9.55,-.35),tip=rim(a,9.6+l,-.35)
    for(const s of [-1,1])b.triangle(root,rim(a+s*w,9.6+l*.32,-.35),tip,i%6===1?ivory:gold,rim(a,10,-3),.55)
  }
  // Two hoops that turn within one another, and slips of paper that keep watch around the seal.
  for(const [first,r,c] of [[COURSE.inner,3.35,gold],[COURSE.outer,2.65,bronze]] as const)for(let i=0;i<24;i++){
    b.slot=first+Math.floor(i/6)
    const q=(a:number,r:number)=>point(cos(a)*r,8+sin(a)*r)
    line(q(tau*i/24,r),q(tau*(i+1)/24,r),.085,c,.55)
    if(i%3===0)b.ellipsoid(q(tau*i/24,r),[.17,.17,.17],ivory,0,.85)
  }
  for(let i=0;i<6;i++){
    b.slot=COURSE.slips+i
    const a=tau*i/6,q=(s:number,h:number,out=0)=>point((4.75+out)*cos(a)-s*sin(a),8+h,(4.75+out)*sin(a)+s*cos(a)),inside=point(0,8)
    b.quad(q(-.34,-.8),q(.34,-.8),q(.34,.8),q(-.34,.8),ivory,inside,.42)
    b.quad(q(-.34,-.8,-.03),q(.34,-.8,-.03),q(.34,.8,-.03),q(-.34,.8,-.03),ivory,point(9*cos(a),8,9*sin(a)),.42)
    for(const o of [.05,-.08])for(const [s,h,t,j] of [[-.2,.6,.2,.6],[-.2,.36,.2,.36],[-.2,.12,.2,.12],[0,.6,0,.12],[-.19,-.12,.19,-.28],[.19,-.28,-.19,-.44],[-.19,-.44,.19,-.62]])line(q(s,h,o),q(t,j,o),.05,vermilion,.6)
  }
  // The seal: a clear stone with a light in it, in the hold of four golden leaves.
  const gem=(r:number,h:number,c:Vec3,g:number,sides:number)=>{b.tube(point(0,8-h),point(0,8),.01,r,c,sides,g);b.tube(point(0,8),point(0,8+h),r,.01,c,sides,g)}
  b.slot=COURSE.core;gem(1.12,1.95,ember,.62,6)
  b.slot=COURSE.core+1;for(let i=0;i<6;i++){const a=tau*i/6,q=(r:number,h:number)=>point(r*cos(a),8+h,r*sin(a));line(q(1.13,0),q(0,1.97),.04,ivory,.95);line(q(1.13,0),q(0,-1.97),.04,ivory,.95)}
  for(let i=0;i<4;i++){
    b.slot=COURSE.core+2+i
    const a=tau*(i+.5)/4,q=(r:number,h:number)=>point(r*cos(a),8+h,r*sin(a))
    for(const [r,h,o,j,w] of [[.25,-2.75,1.15,-1.95,.13],[1.15,-1.95,1.62,-.9,.12],[1.62,-.9,1.5,.1,.08],[1.5,.1,1.72,.5,.05]])b.tube(q(r,h),q(o,j),w,w*.8,gold,5,.5)
  }
  return b
}

/** Every stone turns around its own middle, so each corner has to know where that is. */
export function stones(b:Builder):{count:number;attributes:Attribute[]}{
  const {count,attributes}=b.attributes(),at=attributes[0].data,slot=attributes[3].data,low=new Float32Array(768).fill(1e9),high=new Float32Array(768).fill(-1e9)
  for(let i=0;i<count;i++)for(let j=0;j<3;j++){const q=slot[i]*3+j,v=at[i*3+j];low[q]=min(low[q],v);high[q]=max(high[q],v)}
  const middle=new Float32Array(count*3)
  for(let i=0;i<count;i++)for(let j=0;j<3;j++){const q=slot[i]*3+j;middle[i*3+j]=(low[q]+high[q])/2}
  return {count,attributes:[...attributes,{data:middle,size:3}]}
}

const f=(v:number)=>v.toFixed(4)
/** The island below keeps its size when the ring grows for a large herd, and makes room for the lowest pets. */
export const BASE=1.75
export const drop=(scale:number)=>8.75*(scale-min(scale,BASE))+.9+2.6*(scale-1.37)
/**
 * Where a stone is. `monument`: how large the altar is, how much of it has risen, how much has gone, and the time for whatever turns.
 * The stones come out of the water in one wide whirl and glow until they rest; in the end they turn to light, from the seal outwards.
 */
export const monumentVertex=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;in vec3 blend;uniform mat4 view;uniform vec4 monument;
out vec3 world,facing;out vec4 tint;out float near,leafy,fade;
vec3 about(vec3 v,vec3 axis,float a){float c=cos(a),s=sin(a);return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);}
void main(){
  const vec3 core=vec3(${keystone.map(f).join(',')}),up=vec3(0.,1.,0.),face=vec3(${f(k)},0.,${f(k)}),side=vec3(${f(k)},0.,-${f(k)});
  float order=slot/${f(LAST)},scale=monument.x,time=monument.w;
  float s=clamp((monument.y-order*${f(START)})/${f(1-START)},0.,1.),rest=1.-(1.-s)*(1.-s)*(1.-s),away=1.-rest;
  float q=clamp((monument.z-(1.-order)*.52)/.48,0.,1.);
  vec3 m=blend-core,d=position-blend,n=normal.xyz,axis=normalize(vec3(sin(slot*2.1),.7,cos(slot*3.7)));
  // What moves for as long as it stands.
  float a=0.;vec3 spin=up;
  if(slot<${f(COURSE.ring)}){if(slot>=${f(COURSE.pillar)}&&slot<${f(COURSE.rope)})m.y+=.16*sin(time*.6+slot*1.3)*mod(slot-${f(COURSE.pillar)},3.);}
  else if(slot<${f(COURSE.halo)}){a=time*.035;spin=face;}
  else if(slot<${f(COURSE.inner)}){a=-time*.05;spin=face;}
  else if(slot<${f(COURSE.outer)})a=time*.5;
  else if(slot<${f(COURSE.slips)}){a=time*.42;spin=side;}
  else if(slot<${f(COURSE.core)}){a=-time*.24;m.y+=.22*sin(time*.9+slot*2.);}
  else{a=time*.35;m.y+=.14*sin(time*.8);}
  if(a!=0.){m=about(m,spin,a);d=about(d,spin,a);n=about(n,spin,a);}
  // The way up, and the way out.
  float roll=(slot<.5?0.:1.)*(away*(2.4+mod(slot,3.))*1.1+q*(1.+mod(slot,4.)*.6));
  d=about(d,axis,roll);n=about(n,axis,roll);
  m=about(m,up,-away*2.7-q*.55);
  m.xz*=1.+away*.75+q*(.3+.1*mod(slot,5.));
  m.y+=-away*away*(17.+mod(slot,6.)*1.6)+sin(rest*3.14159)*1.6+q*q*(5.+mod(slot,7.)*1.3);
  bool base=slot<${f(COURSE.pillar)};float body=base?min(scale,${f(BASE)}):scale;
  float shown=smoothstep(.0,.22,s)*(1.-smoothstep(.5,1.,q));
  world=core+m*body-vec3(0.,base?8.75*(scale-body)+.9+2.6*(scale-1.37):0.,0.)+d*body*shown;
  facing=n;near=leafy=0.;fade=q;
  float heat=max(1.-smoothstep(.62,1.,s),smoothstep(0.,.4,q));
  tint=mix(color,vec4(color.rgb*.55+vec3(.52,.36,.14),.42),heat);
  gl_Position=view*vec4(world,1.);
}`
/** Turns a fragment shader of the scenery into one whose stones burn away in small squares of light. */
export const dissolving=(fragment:string)=>fragment.replace('void main(){',`in float fade;
void main(){
  if(fade>.05){vec3 g=floor(world*5.);if(fract(sin(dot(g,vec3(12.9898,78.233,37.719)))*43758.5453)<smoothstep(.05,.85,fade))discard;}
  `)
