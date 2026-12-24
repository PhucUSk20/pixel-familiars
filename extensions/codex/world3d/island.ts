import type {Vec3} from './gl'
import {Builder,hex,seeded,type Color} from './geometry'

const {sin,cos,hypot,atan2,min,max,PI}=Math
const smooth=(a:number,b:number,v:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
const mix=(a:Color,b:Color,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Color

export const WATER_LEVEL=-.22
const POND={x:3.6,z:3.2,r:2.5}
/** The stream leaves the pond here and falls off the rim. */
const OUTLET=.62
const rim=(angle:number)=>10+.55*sin(angle*3+1)+.35*sin(angle*7)+.2*sin(angle*13+2)

function waterDistance(x:number,z:number){
  const pond=hypot(x-POND.x,z-POND.z)-POND.r*(1+.08*sin(atan2(z-POND.z,x-POND.x)*5))
  const along=x*cos(OUTLET)+z*sin(OUTLET),across=Math.abs(-x*sin(OUTLET)+z*cos(OUTLET))
  return min(pond,along>4?across-.75:9)
}
/** Height of the ground, in world units. */
export function groundHeight(x:number,z:number){
  const terrace=smooth(1.6,3.6,-x*.62-z*.78)*1.5+smooth(5.2,6.6,-x*.35-z*.94)*1.1
  const rolling=.12*sin(x*.9)*cos(z*.8)
  return (terrace+rolling)*smooth(0,1.6,waterDistance(x,z))-.75*smooth(.15,-.7,waterDistance(x,z))
}

type Circle={x:number;z:number;r:number}
const TORII={x:-1.7,z:-1.6},SHRINE={x:-3.9,z:-5.6}
export const LANTERNS:Vec3[]=[[-3.6,0,-.4],[.7,0,-2.9],[.9,0,4.9]].map(([x,,z])=>[x,groundHeight(x,z)+.98,z])
const landmarks:Circle[]=[{...SHRINE,r:2},...LANTERNS.map(([x,,z])=>({x,z,r:.6}))]
const trees=(()=>{
  const random=seeded(29),placed:(Circle&{kind:number;size:number})[]=[]
  for(let tries=0;tries<2600&&placed.length<74;tries++){
    const angle=random()*PI*2,r=random()<.86?7.1+random()*2.2:3+random()*4,x=cos(angle)*r,z=sin(angle)*r,size=.75+random()*.55
    if(r+.4>rim(angle)||waterDistance(x,z)<.8)continue
    // Leave the middle meadow open, and the near side low enough to see over.
    if(r<7&&x+z>-3)continue
    if(hypot(x-TORII.x,z-TORII.z)<1.9||landmarks.some(l=>hypot(l.x-x,l.z-z)<l.r+.7)||placed.some(p=>hypot(p.x-x,p.z-z)<.95))continue
    placed.push({x,z,r:.65,size:x+z>4?size*.72:size,kind:Math.floor(random()*5)})
  }
  return placed
})()
const obstacles:Circle[]=[...landmarks,...trees]

/** Whether something of this radius can stand here: on the island, dry, and clear of scenery. */
export function walkable(x:number,z:number,radius=.8){
  return hypot(x,z)<8.4-radius*.5&&waterDistance(x,z)>radius*.6&&!obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+radius*.75)
}

function tree(b:Builder,x:number,y:number,z:number,size:number,kind:number,random:()=>number){
  const leaves=[['#c4553d','#dc7a45'],['#d994ad','#edb8c6'],['#4e8a51','#6ea65c'],['#3d7350','#57935c'],['#d08a3c','#e4ad54']][kind].map(hex)
  const lean=(random()-.5)*.3*size,top=y+1.15*size
  b.slot=0
  b.tube([x,y-.2,z],[x+lean,top,z],.13*size,.08*size,hex('#5b4236'),5)
  if(kind===3){
    for(let i=0;i<3;i++){
      b.slot=30+i*35
      b.tube([x+lean,y+(.55+i*.55)*size,z],[x+lean,y+(1.5+i*.55)*size,z],(.78-i*.19)*size,0,leaves[i&1],7)
    }
    return
  }
  b.slot=70
  b.ellipsoid([x+lean,top+.35*size,z],[.72*size,.6*size,.72*size],leaves[0],1,0,.12)
  for(let i=0;i<2;i++){
    const angle=random()*PI*2
    b.slot=100
    b.ellipsoid([x+lean+cos(angle)*.45*size,top+(.45+i*.3)*size,z+sin(angle)*.45*size],[.46*size,.4*size,.46*size],leaves[1],1,0,.12)
  }
}

function islet(b:Builder,x:number,y:number,z:number,size:number,random:()=>number){
  b.slot=0
  const sides=11,at=(i:number,r:number,h:number):Vec3=>{
    const a=i%sides/sides*PI*2,k=r*(1+.16*sin(a*3+x))
    return [x+cos(a)*k*size,y+h*size,z+sin(a)*k*size]
  }
  for(let i=0;i<sides;i++){
    b.triangle([x,y+.12*size,z],at(i,1,0),at(i+1,1,0),hex('#5d8b50'),[x,y-9,z])
    b.quad(at(i,1,0),at(i+1,1,0),at(i+1,.72,-.6),at(i,.72,-.6),hex('#6f5d50'),[x,y,z])
    b.triangle(at(i,.72,-.6),at(i+1,.72,-.6),[x,y-1.7*size,z],hex('#4c4650'),[x,y,z])
  }
  tree(b,x-.2*size,y,z,size*.85,Math.floor(random()*3),random)
}

/** All scenery that never moves, apart from leaves in the wind. */
export function buildIsland(){
  const random=seeded(83),b=new Builder(random)
  const segments=72,rings=24
  const at=(ring:number,i:number):Vec3=>{
    const a=i%segments/segments*PI*2,r=rim(a)*(ring/rings)**.85,x=cos(a)*r,z=sin(a)*r
    return [x,groundHeight(x,z),z]
  }
  const grass=hex('#64934f'),meadow=hex('#86ab59'),sand=hex('#b7a578'),stone=hex('#7d7670'),path=hex('#b3a588')
  const surface=(p:Vec3,q:Vec3,r:Vec3)=>{
    const x=(p[0]+q[0]+r[0])/3,z=(p[2]+q[2]+r[2])/3,drop=max(p[1],q[1],r[1])-min(p[1],q[1],r[1])
    const water=waterDistance(x,z)
    let color=mix(grass,meadow,.5+.5*sin(x*.7+1)*cos(z*.6))
    if(water<.55)color=mix(sand,color,smooth(.1,.55,water))
    else if(drop>.42)color=stone
    // A path from the meadow through the gate to the shrine.
    const t=max(0,min(1,(z-2)/(SHRINE.z-2))),px=1.2+(SHRINE.x-1.2)*t
    if(z<2&&z>SHRINE.z&&Math.abs(x-px)<.55)color=path
    b.triangle(p,q,r,color,[x,-99,z])
  }
  for(let i=0;i<segments;i++){
    surface(at(0,i),at(1,i),at(1,i+1))
    for(let ring=1;ring<rings;ring++){
      surface(at(ring,i),at(ring+1,i),at(ring+1,i+1))
      surface(at(ring,i),at(ring+1,i+1),at(ring,i+1))
    }
  }
  // Rock below the rim narrows to uneven points.
  const depths=[0,.5,1.5,2.9,4.4,5.8],widths=[1,1.02,.93,.74,.46,.16],strata=['#6d7d4a','#7b6757','#665a57','#57505a','#474553'].map(hex)
  const rock=(level:number,i:number):Vec3=>{
    const k=i%segments,a=k/segments*PI*2,[x,y,z]=at(rings,i),wobble=level>1?1+.1*sin(k*2.4+level*1.7)+.05*sin(k*5.1):1
    return [x*widths[level]*wobble,(level?0:y)-depths[level]*(level>1?1+.18*sin(a*5+level):1)+(level===1?min(0,y):0),z*widths[level]*wobble]
  }
  for(let i=0;i<segments;i++)for(let level=0;level<5;level++)
    b.quad(rock(level,i),rock(level,i+1),rock(level+1,i+1),rock(level+1,i),strata[level],[0,-2,0])

  for(const t of trees)tree(b,t.x,groundHeight(t.x,t.z),t.z,t.size,t.kind,random)
  b.slot=0
  for(let i=0;i<46;i++){
    const a=random()*PI*2,r=2+random()*7,x=cos(a)*r,z=sin(a)*r,water=waterDistance(x,z)
    if(water<.05||water>2.4&&random()<.6||hypot(x-1.2,z)<1.4)continue
    const s=.1+random()*.2
    b.ellipsoid([x,groundHeight(x,z)+s*.3,z],[s*1.3,s,s],hex(random()<.5?'#8b8782':'#74726f'),0)
  }
  for(let i=0;i<150;i++){
    const a=random()*PI*2,r=random()*9,x=cos(a)*r,z=sin(a)*r
    if(waterDistance(x,z)<.5)continue
    const y=groundHeight(x,z),flower=random()<.3
    b.slot=0
    b.tube([x,y-.05,z],[x+(random()-.5)*.12,y+.24,z],.05,0,hex('#9dbb62'),3)
    if(flower)b.ellipsoid([x+.1,y+.17,z],[.07,.07,.07],hex(random()<.5?'#f2d2de':'#f6dd8b'),0,.25)
  }

  // Gate. It faces along the path.
  const red=hex('#c4452f'),dark=hex('#38323a'),ty=groundHeight(TORII.x,TORII.z)
  for(const side of [-1,1])b.tube([TORII.x+side*.95,ty-.4,TORII.z],[TORII.x+side*.86,ty+2.25,TORII.z],.12,.1,red,7)
  b.box([TORII.x,ty+1.8,TORII.z],[2.15,.14,.14],red)
  b.box([TORII.x,ty+2.28,TORII.z],[2.7,.16,.22],red)
  b.box([TORII.x,ty+2.41,TORII.z],[2.95,.1,.32],dark)

  // Shrine: plinth, lit doorway, two-tier roof.
  const sy=groundHeight(SHRINE.x,SHRINE.z)
  b.box([SHRINE.x,sy+.08,SHRINE.z],[3,.5,2.6],hex('#8d8680'))
  b.box([SHRINE.x,sy+.9,SHRINE.z],[2.1,1.2,1.7],hex('#e2d2b0'))
  for(const x of [-1,1])for(const z of [-.8,.8])b.tube([SHRINE.x+x,sy+.3,SHRINE.z+z],[SHRINE.x+x,sy+1.55,SHRINE.z+z],.08,.08,red,5)
  b.box([SHRINE.x,sy+.78,SHRINE.z+.87],[.75,.9,.06],hex('#ffd486'),0,1)
  const roof=(y:number,w:number,d:number,h:number)=>{
    const p=(x:number,z:number):Vec3=>[SHRINE.x+x*w,sy+y,SHRINE.z+z*d],inside:Vec3=[SHRINE.x,sy+y+.1,SHRINE.z]
    const left:Vec3=[SHRINE.x-w*.55,sy+y+h,SHRINE.z],right:Vec3=[SHRINE.x+w*.55,sy+y+h,SHRINE.z],tile=hex('#4b6178')
    b.quad(p(-1,1),p(1,1),right,left,tile,inside);b.quad(p(-1,-1),p(1,-1),right,left,tile,inside)
    b.triangle(p(-1,1),p(-1,-1),left,tile,inside);b.triangle(p(1,1),p(1,-1),right,tile,inside)
    b.quad(p(-1,1),p(1,1),p(1,-1),p(-1,-1),dark,[SHRINE.x,sy+9,SHRINE.z])
    b.tube([left[0]-.1,left[1],left[2]],[right[0]+.1,right[1],right[2]],.08,.08,dark,5)
  }
  roof(1.5,1.75,1.5,.75);roof(2.15,1.05,.9,.65)

  for(const [x,y,z] of LANTERNS){
    const ground=y-.98
    b.tube([x,ground-.1,z],[x,ground+.75,z],.17,.11,hex('#8b8885'),6)
    b.box([x,ground+.98,z],[.32,.34,.32],hex('#ffcf7a'),0,1)
    b.tube([x,ground+1.15,z],[x,ground+1.45,z],.38,0,hex('#5e6068'),6)
  }
  islet(b,-11.4,2.2,-7.4,1.4,random);islet(b,10.5,1.4,-9,1.15,random);islet(b,-10.6,-4.6,6.4,.95,random)
  return b
}

/** Pond, stream and waterfall. Color stores flow: red across, green along, blue 1 where it falls. */
export function buildWater(){
  const b=new Builder(undefined,0),segments=30
  for(let i=0;i<segments;i++){
    const p=(k:number):Vec3=>{const a=k/segments*PI*2;return [POND.x+cos(a)*(POND.r+.35),WATER_LEVEL,POND.z+sin(a)*(POND.r+.35)]}
    b.triangle([POND.x,WATER_LEVEL,POND.z],p(i),p(i+1),[.5,.2,0],[POND.x,-9,POND.z])
  }
  const edge=rim(OUTLET)+.12,at=(along:number,across:number,y:number):Vec3=>[along*cos(OUTLET)-across*sin(OUTLET),y,along*sin(OUTLET)+across*cos(OUTLET)]
  b.quad(at(5.5,-.72,WATER_LEVEL),at(5.5,.72,WATER_LEVEL),at(edge,.72,WATER_LEVEL),at(edge,-.72,WATER_LEVEL),[.5,.6,0],[0,-99,0])
  for(let i=0;i<7;i++){
    const y=(k:number)=>WATER_LEVEL-k*1.05,out=(k:number)=>edge+.5*Math.sqrt(k/7)
    b.quad(at(out(i),-.72+i*.03,y(i)),at(out(i),.72-i*.03,y(i)),at(out(i+1),.69-i*.03,y(i+1)),at(out(i+1),-.69+i*.03,y(i+1)),[.5,.8,1],[0,-3,0])
  }
  return b
}
export const FALL:Vec3=[(rim(OUTLET)+.5)*cos(OUTLET),-7.2,(rim(OUTLET)+.5)*sin(OUTLET)]
