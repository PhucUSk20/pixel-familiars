import type {Vec3} from './gl'
import {hex,type Builder,type Color} from './geometry'
import {mix} from './place'

// Original low poly props. Sizes are in world units: 0.8 units to a metre.
const {sin,cos,PI}=Math
type Random=()=>number
const wood=hex('#5b4236')

export function tree(b:Builder,x:number,y:number,z:number,size:number,leaves:[string,string],random:Random,trunk=wood){
  const lean=(random()-.5)*.3*size,top=y+1.15*size,[dark,light]=leaves.map(hex)
  b.slot=0
  b.tube([x,y-.3,z],[x+lean,top,z],.13*size,.08*size,trunk,5)
  b.slot=60
  b.ellipsoid([x+lean,top+.35*size,z],[.72*size,.6*size,.72*size],dark,1,0,.12)
  for(let i=0;i<2;i++){
    const a=random()*PI*2
    b.slot=85
    b.ellipsoid([x+lean+cos(a)*.45*size,top+(.45+i*.3)*size,z+sin(a)*.45*size],[.46*size,.4*size,.46*size],light,1,0,.12)
  }
}
export function pine(b:Builder,x:number,y:number,z:number,size:number,leaves:[string,string],snow=0){
  b.tube([x,y-.3,z],[x,y+.9*size,z],.12*size,.09*size,wood,5)
  for(let i=0;i<3;i++){
    const low=y+(.5+i*.55)*size,high=low+.98*size,r=(.78-i*.19)*size
    b.slot=20+i*25
    b.tube([x,low,z],[x,high,z],r,0,hex(leaves[i&1]),7)
    if(snow)b.tube([x,low+.42*size,z],[x,high+.05*size,z],r*.62,0,hex('#eef5fb'),7)
  }
}
export function palm(b:Builder,x:number,y:number,z:number,size:number,random:Random){
  const a=random()*PI*2,bend=.55*size,at=(t:number):Vec3=>[x+cos(a)*bend*t*t,y-.2+t*2.5*size,z+sin(a)*bend*t*t]
  for(let i=0;i<4;i++)b.tube(at(i/4),at((i+1)/4),(.13-.015*i)*size,(.115-.015*i)*size,hex(i&1?'#8a6a48':'#9b7a54'),6)
  const [cx,cy,cz]=at(1)
  for(let i=0;i<8;i++){
    const f=i/8*PI*2+a,dx=cos(f),dz=sin(f),w=.17*size,color=hex(i&1?'#3f8f4f':'#5aab58')
    const p=(t:number,side:number,h:number):Vec3=>[cx+dx*t*size-dz*side*w,cy+h*size,cz+dz*t*size+dx*side*w]
    b.slot=95
    b.sheet([p(0,0,0),p(.55,1,.18),p(1.25,0,-.32),p(.55,-1,.18)],color,.03)
  }
  b.slot=0
  for(let i=0;i<3;i++)b.ellipsoid([cx+cos(i*2.1)*.13*size,cy-.12*size,cz+sin(i*2.1)*.13*size],[.09*size,.09*size,.09*size],hex('#6b4a30'),0)
}
export function bare(b:Builder,x:number,y:number,z:number,size:number,color:string,random:Random){
  const c=hex(color),grow=(from:Vec3,dir:Vec3,length:number,r:number,depth:number)=>{
    const to=from.map((v,i)=>v+dir[i]*length) as Vec3
    b.tube(from,to,r,r*.62,c,5)
    if(depth)for(let i=0;i<2;i++){
      const a=random()*PI*2,n=[dir[0]+cos(a)*.75,dir[1]*.8+.15,dir[2]+sin(a)*.75],l=Math.hypot(...n)
      grow(to,n.map(v=>v/l) as Vec3,length*.72,r*.6,depth-1)
    }
  }
  grow([x,y-.3,z],[0,1,0],1.25*size,.15*size,3)
}
export function rock(b:Builder,x:number,y:number,z:number,size:number,color:Color,random:Random,tall=1){
  b.ellipsoid([x,y+size*.32*tall,z],[size*(1+random()*.35),size*.72*tall,size*(.85+random()*.3)],color,1,0,.2)
}
/** A pointed six-sided crystal, leaning by `tilt` towards `angle`. */
export function crystal(b:Builder,x:number,y:number,z:number,height:number,r:number,color:Color,glow=.45,tilt=0,angle=0){
  const top=(k:number):Vec3=>[x+cos(angle)*tilt*height*k,y+height*k,z+sin(angle)*tilt*height*k]
  b.tube([x,y-.3,z],top(.72),r,r*.94,color,6,glow)
  b.tube(top(.72),top(1),r*.94,0,mix(color,[1,1,1],.3),6,glow)
}
export function cluster(b:Builder,x:number,y:number,z:number,size:number,colors:string[],random:Random,glow=.45){
  crystal(b,x,y,z,1.9*size,.3*size,hex(colors[0]),glow)
  for(let i=0;i<5;i++){
    const a=i/5*PI*2+random()*.6,h=(.7+random()*.7)*size
    crystal(b,x+cos(a)*.34*size,y,z+sin(a)*.34*size,h,.17*size,hex(colors[(i+1)%colors.length]),glow,.42+random()*.2,a)
  }
}
export function column(b:Builder,x:number,y:number,z:number,height:number,r:number,color:Color,whole=true){
  const dark=mix(color,[0,0,0],.18)
  b.box([x,y+.12,z],[r*2.9,.44,r*2.9],dark)
  b.tube([x,y+.3,z],[x,y+height,z],r,r*.88,color,9)
  for(const k of [.28,.62])if(whole||k<.4)b.tube([x,y+height*k,z],[x,y+height*k+.12,z],r*1.08,r*1.08,dark,9)
  if(whole)b.box([x,y+height+.14,z],[r*2.7,.34,r*2.7],dark)
  else b.ellipsoid([x+r*.2,y+height,z],[r*.8,.22,r*.72],mix(color,[1,1,1],.1),0,0,.3)
}
/** A flat paved circle with inlaid rings. */
export function plaza(b:Builder,x:number,y:number,z:number,r:number,colors:Color[],glow=0){
  const sides=48,at=(k:number,i:number):Vec3=>[x+cos(i/sides*PI*2)*k,y,z+sin(i/sides*PI*2)*k]
  const bands=[0,.16,.2,.46,.5,.78,.82,1]
  for(let k=0;k+1<bands.length;k++)for(let i=0;i<sides;i++){
    const line=k&1,color=line?colors[1]:mix(colors[0],colors[2]??colors[0],(i*5+k*3)%7/7)
    b.quad(at(bands[k]*r,i),at(bands[k+1]*r,i),at(bands[k+1]*r,i+1),at(bands[k]*r,i+1),color,[x,y-9,z],line?glow:0)
  }
  for(let i=0;i<sides;i++){
    const p=at(r,i),q=at(r,i+1)
    b.quad(p,q,[q[0],y-.5,q[2]],[p[0],y-.5,p[2]],colors[1],[x,y,z])
  }
}
/** Pagoda, stone or snow tower: square floors with sloping eaves. */
export function pagoda(b:Builder,x:number,y:number,z:number,floors:number,width:number,rise:number,wall:Color,roof:Color,trim:Color,ruined=false){
  let base=y+.3
  b.box([x,y+.1,z],[width*1.35,.9,width*1.35],hex('#8d8680'))
  for(let i=0;i<floors;i++){
    const w=width*(1-i/(floors+3.4)),next=width*(1-(i+1)/(floors+3.4)),h=rise*(1-i*.03)
    b.box([x,base+h*.42,z],[w*.78,h*.84,w*.78],wall)
    for(const sx of [-1,1])for(const sz of [-1,1])b.box([x+sx*w*.36,base+h*.42,z+sz*w*.36],[w*.07,h*.86,w*.07],trim)
    if(!ruined)for(const a of [0,PI/2])b.box([x,base+h*.4,z],a?[w*.8,h*.34,w*.2]:[w*.2,h*.34,w*.8],hex('#ffd486'),0,.9)
    base+=h*.84
    if(ruined&&i===floors-1){
      for(let k=0;k<4;k++)b.tube([x+(k&1?1:-1)*w*.32,base-.2,z+(k&2?1:-1)*w*.32],[x+(k&1?1:-1)*w*.22,base+h*(.3+k*.22),z+(k&2?1:-1)*w*.3],w*.045,w*.03,trim,5)
      break
    }
    const p=(sx:number,sz:number,k:number,lift:number):Vec3=>[x+sx*k,base+lift,z+sz*k]
    for(const [ax,az,bx,bz] of [[-1,1,1,1],[1,1,1,-1],[1,-1,-1,-1],[-1,-1,-1,1]]){
      b.quad(p(ax,az,w*.68,0),p(bx,bz,w*.68,0),p(bx,bz,next*.4,h*.36),p(ax,az,next*.4,h*.36),roof,[x,base-.4,z])
      b.quad(p(ax,az,w*.68,0),p(bx,bz,w*.68,0),p(bx,bz,w*.4,-.06),p(ax,az,w*.4,-.06),trim,[x,base+2,z])
    }
    base+=h*.2
  }
  if(!ruined){
    b.tube([x,base,z],[x,base+rise*1.5,z],.1,.05,hex('#e2b34e'),6,.3)
    for(let i=0;i<4;i++)b.tube([x,base+rise*(.35+i*.25),z],[x,base+rise*(.4+i*.25),z],.3-i*.045,.3-i*.045,hex('#e2b34e'),8,.3)
  }
  return base
}
/** A round tower whose ledge winds upwards. */
export function spiral(b:Builder,x:number,y:number,z:number,height:number,r:number,stone:Color,ledge:Color,broken=true){
  const floors=7,h=height/floors
  for(let i=0;i<floors;i++){
    const k=r*(1-i*.065)
    b.tube([x,y-.4+i*h,z],[x,y+(i+1)*h,z],k,k*.95,mix(stone,[0,0,0],i&1?.08:0),14)
    for(let j=0;j<5;j++){
      const a=j/5*PI*2+i*.5
      b.box([x+cos(a)*k*.97,y+(i+.55)*h,z+sin(a)*k*.97],[.34,h*.42,.34],hex('#2a3344'),-a)
    }
  }
  for(let i=0;i<floors*14;i++){
    const at=(j:number)=>{const a=j/14*PI*2,k=r*(1.13-j/(floors*14)*.4);return [x+cos(a)*k,y+j/14*h+.1,z+sin(a)*k] as Vec3}
    b.tube(at(i),at(i+1),.17,.17,ledge,4)
  }
  if(broken)for(let i=0;i<6;i++){
    const a=i/6*PI*2
    b.box([x+cos(a)*r*.5,y+height+.3+(i*7%4)*.22,z+sin(a)*r*.5],[.7,.9+(i*5%3)*.35,.45],stone,-a)
  }
}
/** Square terraces with a stair up the front (+Z turned by yaw). Returns the top height. */
export function terraces(b:Builder,x:number,y:number,z:number,width:number,steps:number,rise:number,color:Color,trim:Color,yaw=0){
  for(let i=0;i<steps;i++){
    const w=width*(1-i/(steps+1.4))
    b.box([x,y+rise*(i+.5)-.15,z],[w,rise+.3,w],mix(color,[0,0,0],i&1?.07:0),yaw)
    b.box([x,y+rise*(i+1)-.05,z],[w*1.03,.14,w*1.03],trim,yaw)
  }
  const treads=steps*4
  for(let i=0;i<treads;i++){
    const out=width*.5*(1.16-i/treads*.62),h=rise*steps*(i+1)/treads
    b.box([x+sin(yaw)*out,y+h/2,z+cos(yaw)*out],[width*.2,h,width*.055],mix(color,[1,1,1],.12),yaw)
  }
  return y+rise*steps
}
export function gate(b:Builder,x:number,y:number,z:number,size:number,yaw=0){
  const red=hex('#c4452f'),dark=hex('#38323a'),c=cos(yaw),s=sin(yaw)
  const p=(side:number,h:number):Vec3=>[x+c*side*size,y+h*size,z-s*side*size]
  for(const side of [-1,1])b.tube(p(side*.95,-.3),p(side*.86,2.25),.12*size,.1*size,red,7)
  b.box(p(0,1.8),[2.15*size,.14*size,.14*size],red,yaw)
  b.box(p(0,2.28),[2.7*size,.16*size,.22*size],red,yaw)
  b.box(p(0,2.41),[2.95*size,.1*size,.32*size],dark,yaw)
}
export function lantern(b:Builder,x:number,y:number,z:number,size=1,light='#ffcf7a'){
  b.tube([x,y-.1,z],[x,y+.75*size,z],.17*size,.11*size,hex('#8b8885'),6)
  b.box([x,y+.95*size,z],[.32*size,.34*size,.32*size],hex(light),0,1)
  b.tube([x,y+1.12*size,z],[x,y+1.42*size,z],.38*size,0,hex('#5e6068'),6)
}
/** A ring that stands on its edge and faces `yaw`. */
export function hoop(b:Builder,x:number,y:number,z:number,r:number,thick:number,color:Color,yaw=0,glow=.2,tilt=0){
  const n=26,at=(i:number):Vec3=>{const a=i/n*PI*2,u=cos(a)*r,v=sin(a)*r;return [x+cos(yaw)*u+sin(yaw)*sin(tilt)*v,y+cos(tilt)*v,z-sin(yaw)*u+cos(yaw)*sin(tilt)*v]}
  for(let i=0;i<n;i++)b.tube(at(i),at(i+1),thick,thick,color,5,glow)
}
/** A small floating rock. */
export function islet(b:Builder,x:number,y:number,z:number,size:number,top:string,side='#6f5d50',under='#4c4650'){
  const sides=11,at=(i:number,r:number,h:number):Vec3=>{
    const a=i%sides/sides*PI*2,k=r*(1+.16*sin(a*3+x))
    return [x+cos(a)*k*size,y+h*size,z+sin(a)*k*size]
  }
  b.slot=0
  for(let i=0;i<sides;i++){
    b.triangle([x,y+.12*size,z],at(i,1,0),at(i+1,1,0),hex(top),[x,y-9,z])
    b.quad(at(i,1,0),at(i+1,1,0),at(i+1,.72,-.6),at(i,.72,-.6),hex(side),[x,y,z])
    b.triangle(at(i,.72,-.6),at(i+1,.72,-.6),[x,y-1.7*size,z],hex(under),[x,y,z])
  }
}
export function tuft(b:Builder,x:number,y:number,z:number,color:string,random:Random,flower?:string){
  for(let i=0;i<4;i++){
    const a=random()*PI*2,u=x+cos(a)*.13,v=z+sin(a)*.13
    b.tube([u,y-.05,v],[u+cos(a)*.12,y+.2+random()*.2,v+sin(a)*.12],.05,0,mix(hex(color),[1,1,1],random()*.12),3)
  }
  if(flower)b.ellipsoid([x+.1,y+.22,z],[.09,.09,.09],hex(flower),0,.3)
}
