import type {Vec3} from './gl'
import {hex,type Builder,type Color} from './geometry'
import {mix} from './place'

// The scenery of Lantern Valley, modelled after the 2D island. Sizes are in world units.
const {sin,cos,min,max,floor,ceil,round,abs,hypot,PI}=Math
type Random=()=>number
const shades=(...c:string[])=>c.map(hex)
export const GREEN=shades('#1d3535','#27463d','#365a40','#4b7144','#66894a','#8aa655'),DEEP=shades('#172c2d','#1f3a36','#29493b','#365b40','#486f45','#60864b')
export const PINK=shades('#6d4c5c','#906373','#b57f8d','#d29ba6','#e6b7bc','#f6d6d3'),RED=shades('#4f2320','#752d28','#9a3b2d','#b85032','#cd6c3c','#e0924e'),AMBER=shades('#5f3621','#844c28','#a3672f','#bd8238','#cf9a47','#e2b75f')
const BARK=shades('#5a4336','#6d5242','#7d6150'),TIMBER=hex('#3a2c2a'),BEAM=hex('#4c3830'),LIT=hex('#ffd58a'),PAPER=hex('#f1ead6'),DARK=hex('#24262d')
export const TILE:[string,string]=['#37434f','#56646f'],RUST:[string,string]=['#6a382c','#9a5a3f'],STRAW:[string,string]=['#83704e','#a68f64']
const VERMILION=hex('#b0402f'),BRIGHT=hex('#c9533c'),GREY=shades('#6f7674','#828986','#959b96','#5d6563')

type Local=(u:number,h:number,w:number)=>Vec3
/** A local frame: u runs along the yaw, w across it, h up. */
const frame=(x:number,y:number,z:number,yaw:number,k=1):Local=>{const c=cos(yaw)*k,s=sin(yaw)*k;return (u,h,w)=>[x+u*c+w*s,y+h*k,z-u*s+w*c]}
const block=(b:Builder,at:Local,yaw:number,k:number,u:number,h:number,w:number,su:number,sh:number,sw:number,color:Color,glow=0)=>b.box(at(u,h,w),[su*k,sh*k,sw*k],color,yaw,glow)

// ---- Plants ----
/** One rounded cloud of leaves, dark below and bright on top. */
function puff(b:Builder,at:Vec3,r:Vec3,colors:Color[],high:number,random:Random,detail=1){
  b.leaves(at,r,colors,high,random,detail)
}
export type Leaf='green'|'deep'|'pink'|'red'|'amber'
const LEAF:Record<Leaf,Color[]>={green:GREEN,deep:DEEP,pink:PINK,red:RED,amber:AMBER}
/** A tall old tree: a trunk with roots, forked limbs, and a crown of many clouds. `bloom` turns part of it pink. */
export function tree(b:Builder,x:number,y:number,z:number,height:number,spread:number,random:Random,leaf:Leaf='green',bloom=0){
  const thick=max(.16,height*.035+spread*.035),fork=height*(.36+random()*.08),lean=(random()-.5)*.12*height,bark=()=>BARK[floor(random()*3)]
  const waist:Vec3=[x+lean*.4,y+fork*.55,z-lean*.3],crotch:Vec3=[x+lean,y+fork,z-lean*.5]
  b.slot=0
  b.tube([x,y-.25,z],waist,thick*1.18,thick*.86,bark(),7);b.tube(waist,crotch,thick*.86,thick*.74,bark(),7)
  for(let i=0;i<5;i++){const a=i/5*PI*2+random()*.7,r=thick*(1.9+random()*.9);b.tube([x+cos(a)*thick*.5,y+thick*.9,z+sin(a)*thick*.5],[x+cos(a)*r,y-.12,z+sin(a)*r],thick*.42,thick*.1,bark(),4)}
  // The clouds sit on a flattened dome, larger inside and smaller at the edge.
  const middle=y+fork+(height-fork)*.42,tall=(height-fork)*.62,size=min(1.02,spread*.36),count=round(8+2.7*(spread/size)**2),puffs:{p:Vec3;r:number}[]=[]
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,a=i*2.39996+random()*.5,up=1-1.62*t,out=Math.sqrt(max(0,1-up*up*.92))*(.8+random()*.22),r=size*(.86+.34*random())*(1-.16*abs(up))
    puffs.push({p:[x+lean+cos(a)*spread*out*.78,middle+up*tall*.74,z-lean*.5+sin(a)*spread*out*.78],r})
  }
  for(let i=0;i<4;i++){const {p}=puffs[floor(count*(.45+i*.13))];b.tube(crotch,[crotch[0]+(p[0]-crotch[0])*.8,p[1]-.1,crotch[2]+(p[2]-crotch[2])*.8],thick*.5,thick*.2,bark(),5)}
  const side=random()*PI*2
  b.slot=52
  puff(b,[x+lean,middle-tall*.05,z-lean*.5],[spread*.66,tall*.62,spread*.66],LEAF[leaf].slice(0,4),.2,random)
  puffs.forEach(({p,r},i)=>{
    const high=(p[1]-middle)/tall
    b.slot=60+round(24*max(0,high))
    const pink=bloom&&high>-.35&&cos(i*2.39996-side)*.5+.5+(random()-.5)*.5>1-bloom*1.15
    puff(b,p,[r,r*.62,r],pink?PINK:LEAF[leaf],high,random)
  })
  b.slot=0
}
/** A pine trained by a gardener: a winding trunk that carries flat pads. */
export function bonsai(b:Builder,x:number,y:number,z:number,height:number,spread:number,random:Random,turn=0,leaf:Leaf='deep'){
  const at=(t:number):Vec3=>[x+cos(turn)*sin(t*5.2)*spread*.34*(.3+t),y+height*.86*t,z+sin(turn)*sin(t*5.2)*spread*.34*(.3+t)],r=height*.055+.06
  b.slot=0
  for(let i=0;i<7;i++)b.tube(at(i/7),at((i+1)/7),r*(1.5-i*.16),r*(1.36-i*.16),BARK[i%3],6)
  for(let i=0;i<4;i++){const a=i*1.6+turn;b.tube(at(.05),[x+cos(a)*r*3.4,y-.08,z+sin(a)*r*3.4],r*.8,r*.2,BARK[0],4)}
  for(let i=0;i<6;i++){
    const t=.42+i*.115,from=at(t),a=turn+i*2.3,out=spread*(i===5?.05:.62-.05*i),p:Vec3=[from[0]+cos(a)*out,from[1]+height*.1,from[2]+sin(a)*out],w=spread*(.5-.035*i)
    b.slot=0;b.tube(from,[p[0],p[1]-.08,p[2]],r*.6,r*.25,BARK[1],4)
    b.slot=50
    for(let k=0;k<4;k++){const q=k*1.57+i;puff(b,[p[0]+cos(q)*w*.5*(k?1:0),p[1]+(k?0:.12),p[2]+sin(q)*w*.5*(k?1:0)],[w*.62,w*.27,w*.62],LEAF[leaf],.15+i*.12,random)}
  }
  b.slot=0
}
export function bush(b:Builder,x:number,y:number,z:number,size:number,random:Random,leaf:Leaf='green',flowers?:string){
  b.slot=24
  for(let i=0;i<4;i++){const a=i*2.1+random(),d=i?size*.48:0;puff(b,[x+cos(a)*d,y+size*(i?.32:.5),z+sin(a)*d],[size*(i?.52:.66),size*(i?.42:.52),size*(i?.52:.66)],LEAF[leaf],i?-.1:.35,random)}
  if(flowers)for(let i=0;i<9;i++){const a=random()*PI*2,d=size*(.3+random()*.6);b.ellipsoid([x+cos(a)*d,y+size*(1-.5*d/size)+.02,z+sin(a)*d],[.1,.08,.1],mix(hex(flowers),[1,1,1],random()*.4),0,.12)}
  b.slot=0
}
/** Blades of grass, some with a flower. */
export function blades(b:Builder,x:number,y:number,z:number,tall:number,color:Color,random:Random,flower?:Color){
  b.slot=30
  for(let i=0;i<3;i++){
    const a=random()*PI*2,d=.05+random()*.12,u=x+cos(a)*d,v=z+sin(a)*d,h=tall*(.65+random()*.6),w=.045+tall*.03,lean=.35*h
    b.triangle([u-sin(a)*w,y-.04,v+cos(a)*w],[u+sin(a)*w,y-.04,v-cos(a)*w],[u+cos(a)*lean,y+h,v+sin(a)*lean],mix(color,[.9,1,.6],random()*.22),[x,y-1,z])
  }
  if(flower){b.slot=44;b.ellipsoid([x,y+tall*1.02,z],[.085,.1,.085],mix(flower,[1,1,1],random()*.35),0,.1);if(random()<.6)b.ellipsoid([x+.12,y+tall*.8,z+.07],[.07,.08,.07],flower,0,.08)}
  b.slot=0
}
export function bamboo(b:Builder,x:number,y:number,z:number,height:number,random:Random){
  const a=random()*PI*2,bend=height*.07,color=mix(hex('#5f8a44'),hex('#8fae55'),random())
  for(let i=0;i<4;i++){const p=(t:number):Vec3=>[x+cos(a)*bend*t*t,y+height*t,z+sin(a)*bend*t*t];b.tube(p(i/4),p((i+1)/4),.055,.045,color,4)}
  b.slot=70
  for(let i=0;i<6;i++){const t=.45+i*.1,q=i*2.4,c:Vec3=[x+cos(a)*bend*t*t,y+height*t,z+sin(a)*bend*t*t];b.sheet([c,[c[0]+cos(q)*.3-sin(q)*.1,c[1]+.02,c[2]+sin(q)*.3+cos(q)*.1],[c[0]+cos(q)*.72,c[1]-.2,c[2]+sin(q)*.72],[c[0]+cos(q)*.3+sin(q)*.1,c[1]+.02,c[2]+sin(q)*.3-cos(q)*.1]],GREEN[3+i%3],.02)}
  b.slot=0
}
export function lily(b:Builder,x:number,y:number,z:number,size:number,random:Random,flower=false){
  const turn=random()*6,n=9
  for(let i=0;i<n-1;i++){const p=(j:number):Vec3=>[x+cos(turn+j/n*PI*2)*size,y+.05,z+sin(turn+j/n*PI*2)*size];b.triangle([x,y+.05,z],p(i),p(i+1),i&1?hex('#4f8f4c'):hex('#62a355'),[x,y-9,z])}
  if(flower)for(let i=0;i<6;i++){const a=i/6*PI*2;b.tube([x,y+.08,z],[x+cos(a)*.16,y+.26,z+sin(a)*.16],.06,.01,mix(hex('#f29ab8'),[1,1,1],(i&1)*.4),4,.12)}
}

// ---- Stone ----
export function boulder(b:Builder,x:number,y:number,z:number,size:number,random:Random,moss=.4){
  const h=size*(.7+random()*.4)
  b.ellipsoid([x,y+h*.36,z],[size*(.9+random()*.3),h*.72,size*(.8+random()*.3)],GREY[floor(random()*4)],1,0,.24)
  if(random()<moss)b.ellipsoid([x,y+h*.86,z],[size*.62,h*.27,size*.58],hex('#5c8646'),1,0,.2)
}
/** Squared blocks, like the pale outcrops of the island. */
export function blocks(b:Builder,x:number,y:number,z:number,size:number,count:number,random:Random){
  for(let i=0;i<count;i++){
    const a=i*2.4+random()*.5,d=size*.56*Math.sqrt(i/count),s=size*(.34+random()*.26),h=s*(1.1+random()*1.5)*(1.25-d/size)
    const u=x+cos(a)*d,v=z+sin(a)*d,sides=4+floor(random()*3),lean=(random()-.5)*s*.4,grey=mix(hex('#85888a'),hex('#a6a6a2'),random())
    b.tube([u,y-.3,v],[u+lean*.6,y+h*.62,v],s*.86,s*.78,grey,sides);b.tube([u+lean*.6,y+h*.62,v],[u+lean,y+h*.9,v],s*.78,s*.56,mix(grey,[1,1,1],.1),sides)
    if(random()<.4)b.ellipsoid([u+lean,y+h*.9,v],[s*.6,.09,s*.56],hex('#6a8c48'),1,0,.2)
  }
}
export function steps(b:Builder,from:Vec3,to:Vec3,width:number,random:Random,color=hex('#8a908b')){
  const dx=to[0]-from[0],dz=to[2]-from[2],l=hypot(dx,dz)||1,n=max(2,ceil(abs(to[1]-from[1])/.26)),yaw=Math.atan2(-dz,dx)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,top=from[1]+(to[1]-from[1])*(i+(to[1]>from[1]?1:0))/n
    b.box([from[0]+dx*t,top-.3,from[2]+dz*t],[l/n*1.05,.66,width*(.94+random()*.1)],mix(color,[1,1,1],(i&1)*.07+random()*.05),yaw)
  }
}
export function stoneLantern(b:Builder,x:number,y:number,z:number,size:number,light=true){
  const grey=GREY[1],s=size
  b.tube([x,y-.08,z],[x,y+.14*s,z],.36*s,.3*s,GREY[0],6);b.tube([x,y+.1*s,z],[x,y+.82*s,z],.14*s,.12*s,grey,6)
  b.tube([x,y+.8*s,z],[x,y+.96*s,z],.2*s,.34*s,GREY[2],6);b.box([x,y+1.13*s,z],[.36*s,.34*s,.36*s],light?LIT:DARK,0,light?.95:0)
  for(const u of [-1,1])for(const w of [-1,1])b.box([x+u*.19*s,y+1.13*s,z+w*.19*s],[.07*s,.36*s,.07*s],grey)
  b.tube([x,y+1.28*s,z],[x,y+1.62*s,z],.5*s,.08*s,GREY[3],6);b.ellipsoid([x,y+1.68*s,z],[.1*s,.12*s,.1*s],grey,0)
}
/** The large black-roofed lamp in the middle of the court. */
export function beacon(b:Builder,x:number,y:number,z:number,size:number){
  const s=size
  b.box([x,y+.22*s,z],[1.5*s,.5*s,1.5*s],GREY[1]);b.box([x,y+.62*s,z],[1.05*s,.4*s,1.05*s],GREY[2]);b.tube([x,y+.75*s,z],[x,y+1.5*s,z],.34*s,.24*s,GREY[0],8)
  b.box([x,y+1.76*s,z],[.8*s,.5*s,.8*s],LIT,0,.95)
  for(const u of [-1,0,1])for(const w of [-1,1]){b.box([x+u*.4*s,y+1.76*s,z+w*.41*s],[.08*s,.54*s,.06*s],DARK);b.box([x+w*.41*s,y+1.76*s,z+u*.4*s],[.06*s,.54*s,.08*s],DARK)}
  for(let i=0;i<4;i++){const r=[1.15,.86,.52,.2][i]*s,h=[2.02,2.14,2.3,2.52][i]*s,q=[.86,.52,.2,.03][i]*s,g=[2.14,2.3,2.52,2.74][i]*s;b.tube([x,y+h,z],[x,y+g,z],r,q,hex(i&1?'#36424e':'#2b3540'),8)}
  b.ellipsoid([x,y+2.8*s,z],[.1*s,.14*s,.1*s],DARK,0)
}
/** A thin black post with a glowing ember bowl. */
export function torch(b:Builder,x:number,y:number,z:number,height:number){
  b.tube([x,y-.1,z],[x,y+height*.86,z],.075,.06,DARK,5);b.box([x,y+.08,z],[.26,.2,.26],GREY[3])
  b.box([x,y+height*.9,z],[.34,.1,.34],hex('#5d3527'));b.box([x,y+height*.97,z],[.22,.18,.22],hex('#ffb45c'),0,.95);b.box([x,y+height*1.05,z],[.4,.08,.4],hex('#6a3b2a'))
}
/** A square paper lamp in a black cage, standing on the ground. */
export function lamp(b:Builder,x:number,y:number,z:number,size=1){
  const s=size
  b.box([x,y+.1*s,z],[.44*s,.16*s,.44*s],DARK);b.box([x,y+.46*s,z],[.34*s,.52*s,.34*s],LIT,0,1)
  for(const u of [-1,1])for(const w of [-1,1])b.box([x+u*.18*s,y+.46*s,z+w*.18*s],[.06*s,.6*s,.06*s],DARK)
  b.tube([x,y+.76*s,z],[x,y+1*s,z],.36*s,.06*s,DARK,4)
}
export function floating(b:Builder,x:number,y:number,z:number,random:Random){
  b.slot=120
  for(let i=0;i<3;i++){const a=i*2.2+random(),d=i?.42:0,h=.34+random()*.12;b.box([x+cos(a)*d,y+.07,z+sin(a)*d],[.36,.08,.36],hex('#6d4630'),a);b.box([x+cos(a)*d,y+.11+h/2,z+sin(a)*d],[.26,h,.26],hex('#ffdf9e'),a,1)}
  b.slot=0
}
export function brazier(b:Builder,x:number,y:number,z:number,size:number){
  const s=size
  b.box([x,y+.3*s,z],[1.5*s,.66*s,1.5*s],GREY[1]);b.box([x,y+.68*s,z],[1.7*s,.14*s,1.7*s],GREY[2]);b.box([x,y+.77*s,z],[1.1*s,.08*s,1.1*s],DARK)
  for(let i=0;i<4;i++){const a=i*PI/2+.4;b.tube([x+cos(a)*.42*s,y+.78*s,z+sin(a)*.42*s],[x-cos(a)*.05*s,y+1.25*s,z-sin(a)*.05*s],.07*s,.05*s,hex('#4a3428'),4)}
  b.ellipsoid([x,y+.92*s,z],[.24*s,.2*s,.24*s],hex('#ff8a35'),0,1)
}
export function campfire(b:Builder,x:number,y:number,z:number,size=1){
  for(let i=0;i<9;i++){const a=i/9*PI*2;b.ellipsoid([x+cos(a)*.62*size,y+.08,z+sin(a)*.62*size],[.18*size,.15*size,.18*size],GREY[i%4],0,0,.2)}
  for(let i=0;i<4;i++){const a=i*PI/4+.2;b.tube([x+cos(a)*.42*size,y+.08,z+sin(a)*.42*size],[x-cos(a)*.42*size,y+.18,z-sin(a)*.42*size],.08*size,.07*size,hex('#4a3428'),5)}
  b.ellipsoid([x,y+.24*size,z],[.26*size,.16*size,.26*size],hex('#ff9a3c'),0,1)
}

// ---- Gates, flags and small things ----
/** A gate whose beam runs along the yaw. Red ones stand on black feet; dark ones carry a rope with paper streamers. */
export function torii(b:Builder,x:number,y:number,z:number,size:number,yaw:number,red:boolean,feet=true){
  const at=frame(x,y,z,yaw,size),main=red?VERMILION:hex('#3b322f'),light=red?BRIGHT:hex('#4d413b'),roof=red?DARK:hex('#2c2a2e'),half=.36
  for(const s of [-1,1]){
    b.tube(at(s*(half+.035),-.12,0),at(s*half,.8,0),.052*size,.044*size,main,8)
    if(feet)b.tube(at(s*(half+.037),-.14,0),at(s*(half+.03),.15,0),.066*size,.062*size,DARK,8)
    b.tube(at(s*(half+.004),.76,0),at(s*half,.8,0),.058*size,.058*size,DARK,8)
  }
  block(b,at,yaw,size,0,.6,0,.9,.055,.05,light);block(b,at,yaw,size,0,.7,0,.05,.16,.045,main)
  // The lintel bends upwards towards its ends.
  const rise=(u:number)=>.1*abs(u)**2.2*3.2
  for(let i=0;i<8;i++){
    const u=-.6+i*.15,v=u+.15,lay=(low:number,high:number,wide:number,color:Color,out=0)=>{
      const p=(s:number,h:number,w:number)=>at(s*(1+out),h+rise(s),w)
      for(const w of [-1,1])b.quad(p(u,low,w*wide),p(v,low,w*wide),p(v,high,w*wide),p(u,high,w*wide),color,at((u+v)/2,(low+high)/2,0))
      b.quad(p(u,high,-wide),p(v,high,-wide),p(v,high,wide),p(u,high,wide),color,at(u,-9,0));b.quad(p(u,low,-wide),p(v,low,-wide),p(v,low,wide),p(u,low,wide),color,at(u,9,0))
      if(!i||i===7)b.quad(p(i?v:u,low,-wide),p(i?v:u,high,-wide),p(i?v:u,high,wide),p(i?v:u,low,wide),color,at(0,(low+high)/2,0))
    }
    lay(.79,.865,.036,light);lay(.865,.93,.06,roof,.05)
  }
  if(!red){
    for(let i=0;i<8;i++){const h=(t:number)=>.535-.07*(1-(2*t-1)**2);b.tube(at(-.34+.085*i,h(i/8),.04),at(-.255+.085*i,h((i+1)/8),.04),.017*size,.017*size,hex('#c9a45c'),4)}
    b.slot=30
    for(let i=0;i<4;i++)block(b,at,yaw,size,-.24+i*.16,.4,.045,.035,.1,.008,PAPER)
    b.slot=0
  }
}
export function banner(b:Builder,x:number,y:number,z:number,height:number,yaw:number,color:string){
  const at=frame(x,y,z,yaw)
  b.tube([x,y-.1,z],[x,y+height,z],.06,.05,DARK,5);b.tube(at(0,height*.96,0),at(.72,height*.96,0),.035,.035,BEAM,4)
  for(let i=0;i<4;i++){
    b.slot=[20,40,150,200][i]
    const top=height*(.94-i*.155),low=height*(.94-(i+1)*.155)
    b.quad(at(.06,top,0),at(.68,top,0),at(.68,low,.0),at(.06,low,0),mix(hex(color),[0,0,0],i&1?.08:0),at(.3,top,-5));b.quad(at(.06,top,-.02),at(.68,top,-.02),at(.68,low,-.02),at(.06,low,-.02),hex(color),at(.3,top,5))
    if(i<3)b.quad(at(.24,top-.16,.02),at(.5,top-.16,.02),at(.5,top-.4,.02),at(.24,top-.4,.02),PAPER,at(.3,top,-5))
  }
  b.slot=0
}
export function scarecrow(b:Builder,x:number,y:number,z:number,yaw:number,blue:boolean){
  const at=frame(x,y,z,yaw),coat=hex(blue?'#33426b':'#8a3f30'),seam=hex(blue?'#52649a':'#b0664a'),straw=hex('#d8b06a')
  b.tube(at(0,-.1,0),at(0,1.25,0),.05,.05,BEAM,5);b.slot=14
  block(b,at,yaw,1,0,.86,0,1.3,.16,.18,coat);block(b,at,yaw,1,0,.7,0,.44,.56,.26,coat);block(b,at,yaw,1,-.06,.72,.14,.1,.46,.02,seam)
  for(const s of [-1,1])b.tube(at(s*.64,.86,0),at(s*.82,.84,0),.07,.02,straw,5)
  for(let i=0;i<5;i++)b.tube(at(-.16+i*.08,.44,0),at(-.2+i*.1,.2,0),.035,.01,straw,3)
  b.ellipsoid(at(0,1.16,0),[.17,.18,.17],hex('#c9a468'),1);b.tube(at(0,1.24,0),at(0,1.5,0),.42,.03,straw,9);b.slot=0
}
/** A water wheel. Its parts carry the slot 255, which the shader turns around `hub`. */
export function wheel(b:Builder,x:number,y:number,z:number,r:number,yaw:number,random:Random){
  const at=frame(x,y,z,yaw),wood=[hex('#4a4039'),hex('#5d5047'),hex('#38322f')],n=18
  for(const w of [-.62,.62]){
    b.tube(at(-.95,-1.5,w*1.35),at(0,.12,w*1.35),.09,.08,wood[2],5);b.tube(at(.95,-1.5,w*1.35),at(0,.12,w*1.35),.09,.08,wood[2],5)
  }
  b.slot=255
  b.tube(at(0,0,-.95),at(0,0,.95),.13,.13,wood[2],7)
  for(const w of [-.5,.5])for(let i=0;i<n;i++){
    const p=(j:number,k:number)=>at(cos(j/n*PI*2)*k,sin(j/n*PI*2)*k,w)
    b.tube(p(i,r),p(i+1,r),.085,.085,wood[i%2],5);if(i%3===0){b.tube(p(i,0),p(i,r),.065,.055,wood[1],4)}b.tube(p(i,r*.72),p(i+1,r*.72),.045,.045,wood[2],4)
  }
  for(let i=0;i<n;i++){const a=i/n*PI*2,c=cos(a),s=sin(a),q=(k:number,w:number)=>at(c*k,s*k,w);b.quad(q(r*.8,-.5),q(r*1.1,-.5),q(r*1.1,.5),q(r*.8,.5),wood[floor(random()*2)],at(c*r-s,s*r+c,0));b.quad(q(r*.8,-.5),q(r*1.1,-.5),q(r*1.1,.5),q(r*.8,.5),wood[1],at(c*r+s,s*r-c,0))}
  b.slot=0
}
export function fence(b:Builder,points:Vec3[],color=hex('#b79a5e'),height=.8){
  points.forEach((p,i)=>{
    if(!i)return
    const o=points[i-1],l=hypot(p[0]-o[0],p[2]-o[2]),n=max(1,round(l/.7)),at=(t:number,h:number):Vec3=>[o[0]+(p[0]-o[0])*t,o[1]+(p[1]-o[1])*t+h,o[2]+(p[2]-o[2])*t]
    for(let k=0;k<=n;k++)b.tube(at(k/n,-.1),at(k/n,height),.05,.05,color,4)
    for(const h of [.36,.8])b.tube(at(0,h*height),at(1,h*height),.035,.035,color,4)
  })
}

// ---- Bridges ----
const HEWN=shades('#737b7d','#868d8c','#99a09c','#61696b')
/** A stone bridge on arches. `sea` is the level the piers stand in. */
export function bridge(b:Builder,from:Vec3,to:Vec3,width:number,arches:number,sea:number,random:Random,hump=0){
  const dx=to[0]-from[0],dz=to[2]-from[2],l=hypot(dx,dz),yaw=Math.atan2(-dz,dx),side=(t:number,h:number,w:number):Vec3=>[from[0]+dx*t-dz/l*w,from[1]+(to[1]-from[1])*t+hump*sin(t*PI)+h,from[2]+dz*t+dx/l*w]
  const n=max(arches*8,round(l/.9)),half=width/2
  for(let i=0;i<n;i++){
    const t=i/n,u=(i+1)/n,m=(t+u)/2,inside=side(m,-.5,0),color=HEWN[floor(random()*3)]
    b.quad(side(t,0,-half),side(u,0,-half),side(u,0,half),side(t,0,half),mix(color,[1,1,.95],.12),side(m,-9,0))
    if(i%2===0)b.box(side(m,.02,(random()-.5)*width*.4),[l/n*.8,.05,width*.34],HEWN[2],yaw)
    // The underside follows the arch; piers are what is left between two arches.
    const low=(s:number)=>{const a=abs((s*arches)%1-.5)/.36,deck=side(s,0,0)[1];return a<1?max(sea-.5,sea+(deck-.6-sea)*Math.sqrt(1-a*a)):sea-.5}
    for(const w of [-1,1]){
      const p=side(t,0,w*half),q=side(u,0,w*half),rows=3
      for(let k=0;k<rows;k++){
        const y=(c:Vec3,s:number,j:number)=>c[1]+(low(s)-c[1])*j/rows
        b.quad([p[0],y(p,t,k),p[2]],[q[0],y(q,u,k),q[2]],[q[0],y(q,u,k+1),q[2]],[p[0],y(p,t,k+1),p[2]],mix(HEWN[floor(random()*4)],hex('#4b6450'),.12+.2*k*random()),inside)
      }
      // The rim of the arch.
      if((t*arches)%1>.16&&(t*arches)%1<.84)b.quad([p[0]+(p[0]-side(t,0,0)[0])*.06,low(t),p[2]+(p[2]-side(t,0,0)[2])*.06],[q[0]+(q[0]-side(u,0,0)[0])*.06,low(u),q[2]+(q[2]-side(u,0,0)[2])*.06],[q[0]+(q[0]-side(u,0,0)[0])*.06,low(u)+.22,q[2]+(q[2]-side(u,0,0)[2])*.06],[p[0]+(p[0]-side(t,0,0)[0])*.06,low(t)+.22,p[2]+(p[2]-side(t,0,0)[2])*.06],HEWN[2],inside)
      // The parapet follows the slope: blocks below, a pale coping on top.
      const bar=(low_:number,high:number,a:number,z:number,tone:Color)=>{for(const [h0,w0,h1,w1] of [[low_,a,high,a],[high,a,high,z],[high,z,low_,z]])b.quad(side(t,h0,w*w0),side(u,h0,w*w0),side(u,h1,w*w1),side(t,h1,w*w1),tone,side(m,(low_+high)/2,w*(a+z)/2))}
      bar(-.02,.46,half-.24,half+.02,HEWN[i%3===0?0:1]);bar(.46,.57,half-.3,half+.08,mix(HEWN[2],[1,1,1],.08))
    }
    const a=side(t,0,-half),c=side(u,0,-half),d=side(u,0,half),e=side(t,0,half)
    b.quad([a[0],low(t),a[2]],[c[0],low(u),c[2]],[d[0],low(u),d[2]],[e[0],low(t),e[2]],HEWN[3],side(m,3,0))
  }
  // Round the piers off with a cutwater of dark, mossy stone.
  for(let i=1;i<arches;i++)for(const w of [-1,1]){const p=side(i/arches,0,w*(half+.05)),deck=p[1];for(let k=0;k<4;k++){const y=(j:number)=>sea-.4+(deck-1.05-sea+.4)*j/4;b.tube([p[0],y(k),p[2]],[p[0],y(k+1),p[2]],.62-.05*k,.6-.05*k,mix(HEWN[3],hex('#3f5a4a'),.25+.35*random()),8)}}
  for(const t of [0,1])for(const w of [-1,1]){const p=side(t,.3,w*(half-.08));b.box(p,[.42,.95,.42],HEWN[1],yaw);b.box([p[0],p[1]+.52,p[2]],[.52,.12,.52],HEWN[2],yaw)}
}
/** A small arched bridge of wood with rails. */
export function footbridge(b:Builder,from:Vec3,to:Vec3,width:number,hump:number){
  const dx=to[0]-from[0],dz=to[2]-from[2],l=hypot(dx,dz),yaw=Math.atan2(-dz,dx),at=(t:number,h:number,w:number):Vec3=>[from[0]+dx*t-dz/l*w,from[1]+(to[1]-from[1])*t+hump*sin(t*PI)+h,from[2]+dz*t+dx/l*w],n=12
  for(let i=0;i<n;i++)b.box(at((i+.5)/n,0,0),[l/n*.86,.09,width],hex(i&1?'#7b5236':'#8d6042'),yaw)
  for(const w of [-.5,.5]){
    for(let i=0;i<n;i++){b.tube(at(i/n,.62,w*width),at((i+1)/n,.62,w*width),.055,.055,hex('#6b4530'),5);b.tube(at(i/n,.34,w*width),at((i+1)/n,.34,w*width),.035,.035,hex('#6b4530'),4);b.tube(at(i/n,-.1,w*width),at((i+1)/n,-.1,w*width),.09,.09,hex('#53362a'),5)}
    for(let i=0;i<=4;i++){b.tube(at(i/4,-.15,w*width),at(i/4,.74,w*width),.075,.07,hex('#5c3b2b'),6);b.ellipsoid(at(i/4,.8,w*width),[.09,.1,.09],hex('#3a2c2a'),0)}
  }
}

// ---- Houses ----
/** A gabled roof with curved slopes and rows of tiles. The ridge runs along the yaw. */
function gable(b:Builder,at:Local,k:number,yaw:number,long:number,deep:number,base:number,rise:number,[dark,light]:[string,string],wall:Color,thick=.12){
  const cols=max(6,round(long*k/.27)),rows=4,a=hex(dark),c=hex(light),half=long/2
  const p=(u:number,t:number,s:number,lift=0):Vec3=>at(u,base+rise*(1-t)**1.32+.1*rise*t**6+.16*rise*abs(u/half)**4*t+lift,s*deep/2*t)
  for(const s of [-1,1]){
    for(let i=0;i<cols;i++)for(let r=0;r<rows;r++){
      const u=-half+long*i/cols,v=-half+long*(i+1)/cols,t=r/rows,w=(r+1)/rows,up=i&1?.045:0
      b.quad(p(u,t,s,up),p(v,t,s,up),p(v,w,s,up),p(u,w,s,up),mix(i&1?c:a,[0,0,0],(r&1)*.06),at((u+v)/2,base-6,0))
    }
    // The lining follows the curve and the rising corners, or it would stick out through the tiles.
    for(let i=0;i<8;i++)for(let r=0;r<rows;r++){const u=-half+long*i/8,v=-half+long*(i+1)/8,t=r/rows,w=(r+1)/rows;b.quad(p(u,t,s,-thick),p(v,t,s,-thick),p(v,w,s,-thick),p(u,w,s,-thick),TIMBER,at(0,base+9,0))}
    for(let i=0;i<cols;i+=1){const u=-half+long*i/cols,v=-half+long*(i+1)/cols;b.quad(p(u,1,s,.02),p(v,1,s,.02),p(v,1,s,-thick),p(u,1,s,-thick),i&1?c:a,at((u+v)/2,base,0))}
    for(const e of [-1,1])for(let r=0;r<rows;r++)b.quad(p(e*half,r/rows,s,.05),p(e*half,(r+1)/rows,s,.05),p(e*half,(r+1)/rows,s,-thick*1.5),p(e*half,r/rows,s,-thick*1.5),mix(c,[1,1,1],.12),at(0,base,0))
  }
  for(const e of [-1,1])b.triangle(at(e*(half-.32),base-.02,-deep*.4),at(e*(half-.32),base-.02,deep*.4),at(e*(half-.32),base+rise*.86,0),wall,at(0,base,0))
  block(b,at,yaw,k,0,base+rise+.06,0,long*1.02,.2,.24,a);block(b,at,yaw,k,0,base+rise+.18,0,long*1.04,.08,.3,c)
  for(const e of [-1,1]){block(b,at,yaw,k,e*half*1.02,base+rise+.2,0,.2,.42,.34,a);b.tube(at(e*half*1.02,base+rise+.36,0),at(e*half*1.1,base+rise+.68,0),.09*k,.02*k,c,5)}
}
/** Eaves all round a storey. */
function skirt(b:Builder,at:Local,long:number,deep:number,out:number,base:number,rise:number,[dark,light]:[string,string],k:number){
  const a=hex(dark),c=hex(light)
  for(const [length,offset,flip] of [[long,deep/2,0],[deep,long/2,1]] as const)for(const s of [-1,1]){
    const n=max(5,round((length+out*2)*k/.27)),p=(i:number,t:number,lift=0):Vec3=>{const f=i/n*2-1,u=f*(length/2+out*t),w=s*(offset+out*t),h=base+rise*(1-t)**1.25+.1*abs(f)**6*t+lift;return flip?at(w,h,u):at(u,h,w)}
    for(let i=0;i<n;i++){const up=i&1?.04:0;for(const [t,w] of [[0,.5],[.5,1]])b.quad(p(i,t,up),p(i+1,t,up),p(i+1,w,up),p(i,w,up),i&1?c:a,at(0,base-7,0));b.quad(p(i,1,up),p(i+1,1,up),p(i+1,1,-.1),p(i,1,-.1),i&1?c:a,at(0,base,0))}
    b.quad(p(0,0,-.1),p(n,0,-.1),p(n,1,-.1),p(0,1,-.1),TIMBER,at(0,base+9,0))
  }
}
/** Posts, boards and lit paper windows around a room. `open` sides glow like a doorway. */
function room(b:Builder,at:Local,yaw:number,k:number,long:number,deep:number,base:number,high:number,wall:Color,lit:number[],random:Random,trim=TIMBER){
  block(b,at,yaw,k,0,base+high/2,0,long,high,deep,wall)
  const side=(face:number,u:number,h:number,su:number,sh:number,color:Color,glow=0,out=.03)=>{
    const s=face<2?1:-1
    if(face%2)block(b,at,yaw,k,s*(long/2+out),base+h,u,.06,sh,su,color,glow)
    else block(b,at,yaw,k,u,base+h,s*(deep/2+out),su,sh,.06,color,glow)
  }
  for(let face=0;face<4;face++){
    const l=face%2?deep:long,n=max(2,round(l/.85))
    for(let i=0;i<=n;i++)side(face,-l/2+l*i/n,high/2,.12,high,trim,0,.06)
    side(face,0,high-.06,l+.1,.14,trim,0,.07);side(face,0,.08,l+.1,.16,trim,0,.07)
    for(let i=0;i<n;i++){
      const u=-l/2+l*(i+.5)/n
      if(lit.includes(face)&&(random()<.75||n<3)){
        side(face,u,high*.52,l/n*.72,high*.56,LIT,.92)
        for(const o of [-.17,.17])side(face,u+o*l/n*1.4,high*.52,.035,high*.56,trim,0,.07);side(face,u,high*.52,l/n*.72,.035,trim,0,.07)
      }else for(let j=0;j<3;j++)side(face,u,high*(.3+j*.22),l/n*.8,.05,mix(trim,wall,.4))
    }
  }
}
/** The main shrine: two halls behind each other on a stone base. The front looks along +w. */
export function shrineHall(b:Builder,x:number,y:number,z:number,yaw:number,k:number,random:Random,roof=RUST){
  const at=frame(x,y,z,yaw,k)
  block(b,at,yaw,k,0,.2,-.2,5.2,.5,6.3,GREY[3]);block(b,at,yaw,k,0,.47,-.2,5,.1,6.1,GREY[2])
  room(b,at,yaw,k,3.7,2,.55,1.7,hex('#4a3b35'),[],random);gable(b,at2(at,0,0,-2),k,yaw,5,3.5,2.2,1.45,roof,hex('#4a3b35'))
  const front=at2(at,0,0,1)
  room(b,front,yaw,k,4,2.2,.55,1.8,hex('#40332f'),[0],random);gable(b,front,k,yaw,5.6,4.2,2.35,1.6,roof,hex('#53423a'))
  // The back hall needs its own room behind the front one.
  room(b,at2(at,0,0,-2),yaw,k,3.7,1.9,.55,1.7,hex('#4a3b35'),[1,3],random)
  porch(b,front,yaw,k,3.6,1.75,2.3)
  for(const s of [-1,1]){b.tube(front(s*1.5,1.15,1.95),front(s*1.5,1.62,1.95),.17*k,.17*k,hex('#ffcf7d'),8,1);b.tube(front(s*1.5,1.6,1.95),front(s*1.5,2.2,1.95),.02,.02,DARK,3)}
}
const at2=(at:Local,u:number,h:number,w:number):Local=>(a,c,d)=>at(a+u,c+h,d+w)
/** Pillars, a thick rope and paper streamers before a door. */
function porch(b:Builder,at:Local,yaw:number,k:number,long:number,out:number,high:number){
  for(const s of [-1,1]){b.tube(at(s*long/2,.5,out),at(s*long/2,high,out),.1*k,.09*k,hex('#6a3a2c'),7);block(b,at,yaw,k,s*long/2,.56,out,.32,.16,.32,GREY[1])}
  block(b,at,yaw,k,0,high-.1,out,long+.3,.16,.16,hex('#5a3327'))
  const n=10,h=(t:number)=>high-.34-.22*(1-(2*t-1)**2)
  for(let i=0;i<n;i++)b.tube(at(long*(i/n-.5),h(i/n),out+.06),at(long*((i+1)/n-.5),h((i+1)/n),out+.06),(.06+.05*sin((i+.5)/n*PI))*k,(.06+.05*sin((i+.5)/n*PI))*k,hex(i&1?'#c79f57':'#dcbb77'),6)
  b.slot=30
  for(let i=0;i<4;i++){const t=(i+.5)/4;block(b,at,yaw,k,long*(t-.5),h(t)-.26,out+.08,.13,.34,.02,PAPER,.1)}
  b.slot=0
}
/** A small shrine: one room, black tiles, a red rail and an open front along +w. */
export function shrine(b:Builder,x:number,y:number,z:number,yaw:number,k:number,random:Random,roof=TILE,wall=hex('#d9d2c2')){
  const at=frame(x,y,z,yaw,k)
  block(b,at,yaw,k,0,.12,.1,3,.36,2.9,GREY[1])
  for(const u of [-1,1])for(const w of [-1,1])b.tube(at(u*1.05,.2,w*.85),at(u*1.05,.75,w*.85),.1*k,.1*k,TIMBER,6)
  block(b,at,yaw,k,0,.72,.15,2.8,.12,2.5,hex('#6d4030'))
  room(b,at,yaw,k,2,1.5,.78,1.35,wall,[0],random,hex('#5c2f28'));gable(b,at,k,yaw,3.2,3.2,2.1,1.3,roof,wall);porch(b,at2(at,0,.1,0),yaw,k,1.9,1.15,2.05)
  for(const s of [-1,1]){b.tube(at(s*1.32,.78,-1),at(s*1.32,1.12,1.3),.04*k,.04*k,VERMILION,4);b.tube(at(s*1.32,1.12,-1),at(s*1.32,1.12,1.3),.05*k,.05*k,VERMILION,4)}
  steps(b,at(0,.05,2.35),at(0,.76,1.45),1.3*k,random)
}
/** A town house with two storeys, black tiles and lit windows. */
export function townhouse(b:Builder,x:number,y:number,z:number,yaw:number,k:number,random:Random){
  const at=frame(x,y,z,yaw,k)
  block(b,at,yaw,k,0,.06,0,4.7,.3,3.5,GREY[3]);room(b,at,yaw,k,4.3,3.1,.2,1.75,hex('#54443b'),[0,1],random)
  skirt(b,at,4,2.8,.95,1.85,.62,TILE,k);room(b,at2(at,0,0,0),yaw,k,3.6,2.4,2.3,1.15,hex('#cfc8b8'),[0,1,3],random);gable(b,at,k,yaw,5,3.9,3.4,1.35,TILE,hex('#cfc8b8'))
}
/** A white storehouse with two roofs, one behind the other. */
export function storehouse(b:Builder,x:number,y:number,z:number,yaw:number,k:number,random:Random){
  const at=frame(x,y,z,yaw,k),white=hex('#d5d6d6')
  for(const [u,w,h,l] of [[.9,-1.2,2.5,4.6],[-.9,1.4,2,4.2]]){
    const part=at2(at,u,0,w);block(b,part,yaw,k,0,h/2,0,l-.6,h,2.5,white);block(b,part,yaw,k,0,.55,0,l-.5,1.1,2.6,hex('#4b3a33'))
    gable(b,part,k,yaw,l+.5,3.5,h,1.25,TILE,white);block(b,part,yaw,k,l/2-.29,h*.8,.3,.06,.26,.34,DARK)
  }
  const door=at2(at,-.9,0,1.4);block(b,door,yaw,k,.3,.62,1.32,.9,1.1,.05,LIT,.95);for(const u of [-.2,.1,.5,.8])block(b,door,yaw,k,u,.62,1.35,.06,1.14,.05,TIMBER)
  block(b,at,yaw,k,2.95,.7,-.9,.05,.7,.9,LIT,.9);for(const w of [-1.25,-.9,-.55])block(b,at,yaw,k,2.99,.7,w,.05,.74,.05,TIMBER);void random
}
/** A cottage with a deep roof of straw. */
export function cottage(b:Builder,x:number,y:number,z:number,yaw:number,k:number,random:Random,floors=1){
  const at=frame(x,y,z,yaw,k)
  block(b,at,yaw,k,0,.14,.2,5.2,.32,4.2,GREY[0]);block(b,at,yaw,k,0,.36,.25,4.9,.12,3.8,hex('#7a5a40'))
  room(b,at,yaw,k,4,2.6,.42,1.75,hex('#6b5444'),[0,1,3],random,hex('#4a3428'))
  let base=2.15
  if(floors>1){skirt(b,at,3.8,2.4,1.05,base,.8,STRAW,k);room(b,at,yaw,k,3.2,1.9,base+.75,.7,hex('#6b5444'),[0,1],random,hex('#4a3428'));base+=1.4}
  gable(b,at,k,yaw,floors>1?4.6:5.6,floors>1?3.6:4.6,base,floors>1?1.5:2.15,STRAW,hex('#6b5444'),.3)
  for(let i=-2;i<=2;i++)b.tube(at(i*.8,base+(floors>1?1.5:2.15)+.1,-.35),at(i*.8+.1,base+(floors>1?1.5:2.15)+.32,.35),.07*k,.07*k,hex('#5d4a34'),4)
}
/** The temple tower: two storeys under deep eaves, and an open belfry on top. The bell itself moves, so `fauna.ts` draws it. */
export function pagoda(b:Builder,x:number,y:number,z:number,yaw:number,k:number,random:Random,roof=RUST){
  const at=frame(x,y,z,yaw,k),wall=hex('#8a3a2c'),gold=hex('#e0b050')
  block(b,at,yaw,k,0,-.35,0,3.7,1.1,3.7,GREY[3]);block(b,at,yaw,k,0,.28,0,3.3,.22,3.3,GREY[1])
  room(b,at,yaw,k,2.2,2.2,.38,1.6,wall,[0,1,2,3],random,hex('#5c2f28'));skirt(b,at,1.9,1.9,1.15,1.86,.72,roof,k)
  room(b,at,yaw,k,1.7,1.7,2.4,1.05,wall,[0,1,2,3],random,hex('#5c2f28'));skirt(b,at,1.5,1.5,1.02,3.3,.6,roof,k)
  // The belfry: a floor with a rail, four posts, and a roof like a tent.
  block(b,at,yaw,k,0,3.86,0,1.95,.16,1.95,hex('#6d4030'))
  for(const u of [-1,1]){
    for(const w of [-1,1]){b.tube(at(u*.76,3.9,w*.76),at(u*.76,6.62,w*.76),.095*k,.085*k,VERMILION,7);b.ellipsoid(at(u*.93,4.36,w*.93),[.06*k,.08*k,.06*k],gold,0,.3)}
    for(const h of [4.08,4.3]){block(b,at,yaw,k,u*.93,h,0,.05,.05,1.9,BRIGHT);block(b,at,yaw,k,0,h,u*.93,1.9,.05,.05,BRIGHT)}
    block(b,at,yaw,k,u*.76,6.4,0,.14,.18,1.75,TIMBER);block(b,at,yaw,k,0,6.4,u*.76,1.75,.18,.14,TIMBER)
  }
  block(b,at,yaw,k,0,6.4,0,1.6,.12,.14,TIMBER)
  skirt(b,at,.24,.24,1.24,6.46,1.05,roof,k)
  // A mast of golden rings.
  b.tube(at(0,7.45,0),at(0,8.7,0),.05*k,.03*k,gold,6,.2);for(let i=0;i<5;i++)b.tube(at(0,7.7+i*.17,0),at(0,7.76+i*.17,0),(.2-.025*i)*k,(.2-.025*i)*k,gold,8,.25)
  b.ellipsoid(at(0,8.73,0),[.08*k,.12*k,.08*k],gold,0,.4);b.ellipsoid(at(0,7.51,0),[.19*k,.12*k,.19*k],gold,1,.2)
  // Small paper lamps under the eaves.
  for(const u of [-1,1])for(const w of [-1,1])b.ellipsoid(at(u*1.72,1.66,w*1.72),[.11*k,.15*k,.11*k],hex('#ffcf74'),0,.95)
  steps(b,at(0,-.1,2.5),at(0,.42,1.5),1*k,random)
}
