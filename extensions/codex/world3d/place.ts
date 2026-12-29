import {Trails,tread} from './trails'
import type {HauntKind} from './haunts'
import type {Temple} from './bell'
import type {Vec3} from './gl'
import {Builder,seeded,type Color} from './geometry'
import type {Chart} from './chart'
import type {Solids} from './solids'

const {sin,cos,hypot,min,max,abs,sqrt,PI}=Math
export const smooth=(a:number,b:number,v:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
export const mix=(a:Color,b:Color,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Color
/** One metre in world units. Pets, trees and buildings all use it. */
export const METRE=.8

export type Lamp={at:Vec3;color:Vec3;radius:number}
/** A small lamp whose light is stored in the map itself, so there may be many. */
export type Glim={at:Vec3;radius:number;power:number}
export type Weather='snow'|'leaf'|'petal'|'ember'|'firefly'|'mist'|'spark'
export type Sky={
  low:Color;high:Color;cloud:Color;stars:number
  /** A slow spiral in the sky: an Ultra Wormhole or the storm of the Darkest Day. */
  swirl?:Color
  /** Light from below, light from above and direct sun. */
  shade:Vec3;air:Vec3;sun:Vec3
}
type Obstacle={x:number;z:number;r:number;top:number;
  /** Hangs in the air: it stops flyers only. */
  aloft?:boolean
  /** The floating island it stands on. */
  isle?:Isle}
/** Land that floats beside or above the map, `y` high. It is a small map of its own, whose middle is at `x`, `z`. */
export type Isle={x:number;z:number;y:number;r:number;chart:Chart}
type Draw=(b:Builder,x:number,y:number,z:number,random:()=>number)=>void
/** Water that pours off a cliff inside the map. */
export type Cascade={x:number;z:number;yaw:number;width:number;top:number;bottom:number}

export interface Region{
  id:string;name:string;gen:number;radius:number;seed:number
  /** The open middle, where pets gather and the camera starts. */
  home:[number,number]
  base(x:number,z:number):number
  /** Signed distance to the shore, negative over the liquid. */
  water?(x:number,z:number):number
  lava?(x:number,z:number):number
  paint(x:number,z:number,y:number,drop:number,shore:number):Color
  decorate(stage:Place):void
  rock:Color[]
  sea:{deep:Color;shallow:Color;foam:Color}
  /** The weather differs from place to place, and may be missing. */
  weatherAt?(x:number,z:number):Weather|undefined
  /** How far from the middle pets wander. */
  roam?:number
  /** A whirlpool: x, z and radius. */
  whirl?:Vec3
  sky:Sky;weather:Weather;shoreWidth?:number
  /** Terraced land with exact outlines. It replaces `base`, `water` and `paint`. */
  chart?:Chart
  /** The camera of the opening view. */
  view?:{yaw:number;pitch:number;half:number}
  /** The sky after dark. The map moves between the two, `cycle` seconds for a whole day. */
  dusk?:Sky;cycle?:number
  /** Mist that swallows the foot of the cliffs, from the first height down to the second. */
  mist?:{color:Color;from:number;to:number}
  /** Small tiles of tone on leaves, stones and soil. */
  grain?:number
  /** Drawn-out white lines on calm water. */
  ripples?:number
  /** A turning water wheel: its hub and the way its rim points. */
  wheel?:{hub:Vec3;yaw:number;speed:number}
}
/** The angle every map opens with. */
export const OPENING=.72
export const LEVEL=-.2
/** Lists of nearby obstacles serve questions up to this reach. */
const NEAR=4

/** One region map. The layout exists without a GPU, so pets can be simulated in tests. */
export class Place {
  readonly lamps:Lamp[]=[]
  readonly lanterns:Vec3[]=[]
  readonly chimneys:Vec3[]=[]
  readonly currents:[number,number,number,number][]=[]
  readonly cascades:Cascade[]=[]
  /** Decks that only light feet can use: spirits walk over them, pets go through the water. */
  readonly bridges:{from:Vec3;to:Vec3;hump:number}[]=[]
  readonly mist:Vec3[]=[]
  readonly random:()=>number
  readonly obstacles:Obstacle[]=[]
  private readonly drawings:{x:number;z:number;lift:number;draw:Draw;r:number;top:number;own?:boolean;from?:{place:Place;x:number;z:number;size:number}}[]=[]
  readonly isles:Isle[]=[]
  /** The hard parts of the finished scenery. The painter hands them in, because it has built the map anyway. */
  solids?:Solids
  /** The land as it is drawn. Its slopes lean out a little over the exact outlines of the chart, and nobody may get below them. */
  earth?:Solids
  constructor(readonly region:Region){
    this.random=seeded(region.seed)
    region.decorate(this)
    for(const o of this.obstacles)if(o.top>5&&!o.aloft&&!o.isle)this.peaks.push([o.x,this.height(o.x,o.z)+o.top,o.z])
    if(!region.chart)for(let i=0;i<48;i++)for(const k of [.72,.98]){
      const a=i/48*PI*2,r=this.rim(a)*k,y=this.height(cos(a)*r,sin(a)*r)
      if(y>2.5)this.peaks.push([cos(a)*r,y,sin(a)*r])
    }
  }
  get radius(){return this.region.radius}
  rim(angle:number){const r=this.radius;return r*(1+.045*sin(angle*3+1)+.03*sin(angle*7+this.region.gen)+.014*sin(angle*13+2))}
  /** The floating island at this point, if there is one. What lies below it is out of reach. */
  isleAt(x:number,z:number){for(const i of this.isles)if(hypot(x-i.x,z-i.z)<i.r&&i.chart.zoneAt(x-i.x,z-i.z))return i}
  /** Whether a point is on the map at all: well inside its circle, or on a floating island. */
  reaches(x:number,z:number,share=.92){return hypot(x,z)<this.radius*share||!!this.isles.length&&!!this.isleAt(x,z)}
  /** How far a point is from the outer edge. */
  within(x:number,z:number){const isle=this.isles.length?this.isleAt(x,z):undefined;return isle?isle.chart.within(x-isle.x,z-isle.z):this.region.chart?.within(x,z)??this.rim(Math.atan2(z,x))-hypot(x,z)}
  water(x:number,z:number){return this.isles.length&&this.isleAt(x,z)?99:this.region.chart?this.region.chart.lake(x,z): this.region.water?.(x,z)??99}
  lava(x:number,z:number){return this.region.lava?.(x,z)??99}
  shore(x:number,z:number){return this.region.chart?.shore(x,z)??min(this.water(x,z),this.lava(x,z))}
  height(x:number,z:number){
    const isle=this.isles.length?this.isleAt(x,z):undefined
    if(isle)return isle.y+isle.chart.height(x-isle.x,z-isle.z)
    if(this.region.chart)return this.region.chart.height(x,z)
    const d=this.shore(x,z)
    if(d<=0)return LEVEL-1.1*smooth(0,-2.2,d)
    const beach=LEVEL+.3*min(1,d/.7)
    return beach+(this.region.base(x,z)-beach)*smooth(.25,this.region.shoreWidth??2.6,d)
  }
  private blocked(x:number,z:number,reach:number,above=0){
    const isle=this.isles.length?this.isleAt(x,z):undefined
    for(const o of reach>NEAR?this.obstacles:this.around(x,z)){if(o.isle!==isle&&!o.aloft)continue;const u=o.x-x,v=o.z-z,d=o.r+reach;if(u*u+v*v<d*d&&o.top>above&&(!o.aloft||above>5))return true}
    return false
  }
  /** Obstacles near a point, kept in squares of four units, because walkers ask thousands of times. */
  private squares?:{count:number;lists:Map<number,Obstacle[]>}
  private around(x:number,z:number){
    if(this.squares?.count!==this.obstacles.length)this.squares={count:this.obstacles.length,lists:new Map()}
    const i=Math.floor(x/4),k=Math.floor(z/4),key=i*4096+k,{lists}=this.squares!
    let list=lists.get(key)
    if(!list)lists.set(key,list=this.obstacles.filter(o=>hypot(max(0,abs(o.x-i*4-2)-2),max(0,abs(o.z-k*4-2)-2))<o.r+NEAR))
    return list
  }
  /** What a pet stands on: the ground, or the surface of the water. */
  surface(x:number,z:number){const y=this.bed(x,z);return this.flood!==undefined&&y<this.flood?this.flood:y}
  /** The same without a flood. The ways over the land are made for this one. */
  bed(x:number,z:number){const isle=this.isles.length?this.isleAt(x,z):undefined;return isle?isle.y+isle.chart.surface(x-isle.x,z-isle.z):this.region.chart?.surface(x,z)??max(LEVEL,this.height(x,z))}
  /** How high the sea stands over the land, while it does. */
  flood?:number
  wet(x:number,z:number){if(this.flood!==undefined&&this.flood>this.height(x,z)+.1&&!(this.isles.length&&this.isleAt(x,z)))return true;const isle=this.isles.length?this.isleAt(x,z):undefined;return isle?isle.chart.zoneAt(x-isle.x,z-isle.z)?.ground==='water':this.region.chart?this.region.chart.zoneAt(x,z)?.ground==='water':this.water(x,z)<0}
  /** Where a walker can stand. These pets walk on water too, but not on lava, over a ledge or through scenery. */
  footing(x:number,z:number,radius=.8){
    const {chart}=this.region
    if(!(chart?this.within(x,z)>radius*.7+.5:hypot(x,z)<this.radius*.9-radius)||this.lava(x,z)<radius*.55+.15)return false
    // Stairs are steep by nature, and narrower than a large body.
    const stairs=chart?.zoneAt(x,z)?.ground==='stairs'&&!(this.isles.length&&this.isleAt(x,z)),r=stairs?.3:max(.6,radius*.5)
    if(hypot(this.bed(x+r,z)-this.bed(x-r,z),this.bed(x,z+r)-this.bed(x,z-r))/(2*r)>(stairs?1:.62))return false
    return !this.blocked(x,z,radius*.55)
  }
  /** Whether a jump from one point to the other stays over the map and clear of anything tall. */
  free(x:number,z:number,u:number,v:number,reach:number){
    const l=hypot(u-x,v-z)||1,n=Math.ceil(l)
    for(let i=1;i<n;i++)if(this.within(x+(u-x)*i/n,z+(v-z)*i/n)<.3)return false
    return !this.obstacles.some(o=>{
      if(o.aloft||o.top<2)return false
      const t=max(0,min(1,((o.x-x)*(u-x)+(o.z-z)*(v-z))/(l*l)))
      return hypot(x+(u-x)*t-o.x,z+(v-z)*t-o.z)<o.r+reach
    })
  }
  private readonly nets=new Map<string,Trails>()
  trails(radius:number,climb:number){
    const r=tread(radius),c=Math.ceil(climb/2)*2,key=r+'/'+c;let net=this.nets.get(key)
    if(!net){if(this.nets.size>=24)this.nets.clear();this.nets.set(key,net=new Trails(this,r,c))}
    return net
  }
  swimmable(x:number,z:number,radius=1){
    return (this.region.chart?this.within(x,z)>radius+1:hypot(x,z)<this.radius*.93-radius)&&this.water(x,z)<-max(.8,radius*1.3)&&!this.blocked(x,z,radius*.7)
  }
  /** Pets fly over trees, and around anything taller. */
  open(x:number,z:number,radius=1){return (hypot(x,z)<this.radius*.86-radius*.4||this.isles.some(i=>hypot(x-i.x,z-i.z)<i.r+3))&&!this.blocked(x,z,radius*.8,7.5)}
  /** The highest thing a flyer has to clear here. */
  clearance(x:number,z:number,radius=1,isles=true){
    let top=max(LEVEL,this.height(x,z))
    // They begin to climb a good way before they reach a floating island.
    if(isles)for(const i of this.isles){const near=max(4,i.y*.95);top=max(top,(i.y+1)*(1-smooth(i.r,i.r+near,hypot(x-i.x,z-i.z))))}
    for(const o of this.obstacles)if(o.top<=7.5&&!o.aloft&&hypot(o.x-x,o.z-z)<o.r+radius)top=max(top,this.height(o.x,o.z)+o.top*.8)
    return top
  }
  /** The closest spot that passes the test, or the start when there is none. */
  settle(x:number,z:number,ok:(x:number,z:number)=>boolean):[number,number]{
    for(let r=0;r<this.radius*2;r+=.6)for(let i=0,n=max(1,Math.ceil(r*5));i<n;i++){
      const a=i/n*PI*2+r,px=x+cos(a)*r,pz=z+sin(a)*r
      if(ok(px,pz))return [px,pz]
    }
    return [x,z]
  }
  /** Add scenery. `r` blocks pets; zero is only decoration. */
  /** A festival can bring the evening early, 0..1. */
  eve=0
  /** 0 by day, 1 after dark. */
  dusk(time:number){
    const {cycle}=this.region
    if(!cycle)return 0
    const f=max(0,min(1,.42-.9*cos(time/cycle*PI*2)))
    return max(this.eve,f*f*(3-2*f))
  }
  /** The light and the sky at this time. */
  sky(time:number):Sky{
    const {sky,dusk}=this.region,t=this.dusk(time)
    if(!dusk||!t)return sky
    const v=(k:'low'|'high'|'cloud'|'shade'|'air'|'sun')=>mix(sky[k] as Color,dusk[k] as Color,t)
    return {low:v('low'),high:v('high'),cloud:v('cloud'),shade:v('shade'),air:v('air'),sun:v('sun'),stars:sky.stars+(dusk.stars-sky.stars)*t,swirl:sky.swirl}
  }
  /** An island that floats. Pets that fly land on it, and spirits live there. */
  float(x:number,z:number,y:number,r:number,chart:Chart){const isle:Isle={x,z,y,r,chart};this.isles.push(isle);return isle}
  /** While this is on, what is put down belongs to this map alone and is not copied to another. */
  apart=false
  put(x:number,z:number,r:number,top:number,draw:Draw,lift=0){
    if(r)this.obstacles.push({x,z,r,top})
    this.drawings.push({x,z,lift,draw,r,top,own:this.apart})
  }
  /** Takes away the scenery that is in the way of something greater. */
  clear(gone:(o:{x:number;z:number;r:number;top:number})=>boolean){
    for(const list of [this.obstacles,this.drawings] as {x:number;z:number;r:number;top:number;aloft?:boolean;isle?:Isle}[][])for(let i=list.length;i--;)if(!list[i].aloft&&!list[i].isle&&gone(list[i]))list.splice(i,1)
  }
  /** How much of a small thing at this point is hidden behind scenery, as the camera opens. Trees are far wider above than what blocks the way. */
  cover(x:number,z:number){
    const u=sin(OPENING),w=cos(OPENING);let much=0
    for(const d of this.drawings){
      const p=d.x-x,q=d.z-z,near=p*u+q*w,side=abs(p*w-q*u),wide=d.top>2.2&&d.r<1.3?.75+.42*d.top:max(.35,d.r+.2)
      if(near>-wide*.8&&near<d.top*1.75+2&&side<wide&&d.top>.7+.55*max(0,near-wide*.5))much+=1-.4*side/wide
    }
    // Land that rises on the way to the viewer hides it as well.
    const y=this.surface(x,z)+.45;for(let i=1;i<=20;i++){const l=i*.8;if(this.surface(x+u*l,z+w*l)>y+l*.58){much+=1.5;break}}
    return much
  }
  /** The tower with the bell. Every map has its own. */
  temple?:Temple
  /** Copy scenery of another map. `move` answers where something goes and how large it is there, or nothing to leave it out. */
  graft(place:Place,move:(x:number,z:number,r:number,top:number)=>{x:number;z:number;size:number}|undefined){
    for(const d of place.drawings){
      if(d.own)continue
      const to=move(d.x,d.z,d.r,d.top)
      if(!to)continue
      if(d.r)this.obstacles.push({x:to.x,z:to.z,r:d.r*to.size,top:d.top*to.size})
      this.drawings.push({...d,x:to.x,z:to.z,lift:d.lift*to.size,r:d.r*to.size,top:d.top*to.size,from:{place,x:d.x,z:d.z,size:to.size}})
    }
  }
  /** Keep an area free of scattered scenery without blocking pets. */
  private readonly lawns:{x:number;z:number;r:number}[]=[]
  lawn(x:number,z:number,r:number){this.lawns.push({x,z,r})}
  scatter(count:number,from:number,to:number,gap:number,r:number,top:number,draw:(size:number)=>Draw,where:(x:number,z:number)=>boolean=()=>true){
    const placed:{x:number;z:number}[]=[]
    for(let tries=0;tries<count*30&&placed.length<count;tries++){
      const a=this.random()*PI*2,d=sqrt(from*from+this.random()*(to*to-from*from)),x=cos(a)*d,z=sin(a)*d
      if(d>this.rim(a)-1||this.shore(x,z)<.7||!where(x,z)||r&&this.lawns.some(l=>hypot(l.x-x,l.z-z)<l.r)||
        placed.some(p=>hypot(p.x-x,p.z-z)<gap)||r&&this.blocked(x,z,r+.4))continue
      // The near side stays low enough to see over.
      const size=(.8+this.random()*.45)*(x+z>this.radius*.5?.72:1)
      placed.push({x,z})
      this.put(x,z,r*size,top*size,draw(size))
    }
  }
  /** Tops of the landmarks, so a view of the whole map can include them. */
  readonly peaks:Vec3[]=[]
  /** How much of the map a picture of this shape shows. The size never depends on where the viewer has turned to:
      it follows the peaks as they stand at the opening angle, or a turn would zoom in and out by itself.
      Zoomed out all the way (`all`), every peak fits at every angle. */
  framing(pitch:number,aspect:number){
    const {sin,cos,max,min,hypot}=Math,ground=this.radius*sin(pitch),bottom=-ground-7*cos(pitch)
    let top=ground,far=ground
    for(const [x,y,z] of this.peaks){
      const rise=y*cos(pitch)+.5
      top=max(top,rise-(x*sin(OPENING)+z*cos(OPENING))*sin(pitch));far=max(far,rise+hypot(x,z)*sin(pitch))
    }
    // Like the 2D island: as high as the panel. A narrow panel cuts the sides off.
    const tall=(top-bottom)*.5*aspect,fit=min(this.radius*1.02,tall)
    return {top,bottom,fit,all:max(this.radius*1.1,(far-(top+bottom)/2)*aspect*1.06)}
  }
  readonly glims:Glim[]=[]
  /** Places of this map where pets and spirits find something to do. `haunts.ts` adds banks, falls and trees. */
  readonly haunts:{kind:HauntKind;x:number;z:number;r:number;top:number}[]=[]
  haunt(kind:HauntKind,x:number,z:number,r:number,top=1){this.haunts.push({kind,x,z,r,top})}
  glim(at:Vec3,radius=5,power=1){this.glims.push({at,radius,power})}
  lamp(x:number,z:number,lift:number,color:Vec3,radius=5){this.lamps.push({at:[x,this.height(x,z)+lift,z],color,radius})}

  /** Water outside the chart, such as the falls of a floating island, and where it lands. */
  readonly pours:((b:Builder)=>void)[]=[]
  readonly spray:Vec3[]=[]
  /** An even mesh of rings: ring k has 6k corners, moved a little so no pattern shows. */
  private disc(face:(a:[number,number],b:[number,number],c:[number,number])=>void){
    const n=Math.round(20+this.radius),noise=(i:number,k:number)=>{const v=sin(i*127.1+k*311.7)*43758.5;return v-Math.floor(v)-.5}
    // Every corner is shared by six faces. Handing out the same pair each time lets callers remember its height.
    const known:[number,number][][]=[]
    const at=(k:number,i:number):[number,number]=>{
      const j=k?(i%(6*k)+6*k)%(6*k):0
      return (known[k]??=[])[j]??=corner(k,j)
    }
    const corner=(k:number,j:number):[number,number]=>{
      if(!k)return [0,0]
      const free=k<n?.55:0,a=(j+noise(j,k)*free)/(6*k)*PI*2,r=this.rim(a)*(k+noise(k,j+.5)*free)/n
      return [cos(a)*r,sin(a)*r]
    }
    for(let k=1;k<=n;k++)for(let side=0;side<6;side++)for(let i=0;i<k;i++){
      const o=side*k+i,q=side*(k-1)+i
      face(at(k-1,q),at(k,o),at(k,o+1))
      if(i<k-1)face(at(k-1,q),at(k,o+1),at(k-1,q+1))
    }
    return 6*n
  }
  /** The terrain with the rock below it, and all scenery in a mesh of its own. */
  build(){
    const random=seeded(this.region.seed+54),b=new Builder(random),{chart}=this.region
    if(chart){
      const liquid=new Builder(undefined,0),props=this.scenery(random)
      chart.build(b,liquid)
      this.liquid=liquid
      return {land:b.bake(this.glims),props:props.bake(this.glims)}
    }
    const surface=(p:Vec3,q:Vec3,r:Vec3)=>{
      const x=(p[0]+q[0]+r[0])/3,z=(p[2]+q[2]+r[2])/3,y=(p[1]+q[1]+r[1])/3
      const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],v=[r[0]-p[0],r[1]-p[1],r[2]-p[2]]
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      const slope=hypot(n[0],n[2])/max(1e-6,Math.abs(n[1]))
      b.triangle(p,q,r,this.region.paint(x,z,y,slope,this.shore(x,z)),[x,-999,z])
    }
    const lifted=new Map<[number,number],Vec3>()
    const lift=(p:[number,number]):Vec3=>{
      let v=lifted.get(p)
      if(!v)lifted.set(p,v=[p[0],this.height(...p),p[1]])
      return v
    }
    const segments=this.disc((p,q,r)=>surface(lift(p),lift(q),lift(r)))
    const k=this.radius/10,depths=[0,.5,1.5,2.9,4.4,5.8],widths=[1,1.015,.94,.76,.47,.14]
    const wall=(level:number,i:number):Vec3=>{
      const j=i%segments,a=j/segments*PI*2,rim=this.rim(a),[x,y,z]=lift([cos(a)*rim,sin(a)*rim]),wet=level>1&&this.shore(x,z)<0?.9:1,wobble=level>1?1+.09*sin(a*27.5+level*1.7)+.05*sin(a*61):1
      const drop=depths[level]*(level>1?k*(1+.18*sin(a*5+level)):1)
      return [x*widths[level]*wobble*wet,(level?min(0,y):y)-drop,z*widths[level]*wobble*wet]
    }
    for(let i=0;i<segments;i++)for(let level=0;level<5;level++)
      b.quad(wall(level,i),wall(level,i+1),wall(level+1,i+1),wall(level+1,i),this.region.rock[level],[0,-2*k,0])
    return {land:b,props:this.scenery(random)}
  }
  private liquid?:Builder
  private scenery(random:()=>number){
    const props=new Builder(random)
    for(const {x,z,lift,draw,from} of this.drawings){
      props.slot=0
      const y=this.height(x,z)+lift
      if(!from){draw(props,x,y,z,random);continue}
      // Its drawing may ask its own map for heights, so let it work there and move the result.
      const {size:k,place}=from,old=place.height(from.x,from.z)+lift/k
      props.scale=k;props.shift=[x-from.x*k,y-old*k,z-from.z*k]
      draw(props,from.x,old,from.z,random)
      props.scale=1;props.shift=[0,0,0]
    }
    return props
  }
  /** Water and lava. Red marks lava, green the distance to the shore, blue water that falls. */
  buildLiquid(){
    if(this.region.chart){
      if(!this.liquid)this.build()
      const b=this.liquid!;this.liquid=undefined
      // Spray at the foot of the falls: a few spots, far enough apart.
      const spots:Vec3[]=[]
      for(const f of this.region.chart.falls){const p:Vec3=[(f.a[0]+f.b[0])/2,f.bottom+.1,(f.a[1]+f.b[1])/2];if(spots.every(s=>hypot(s[0]-p[0],s[2]-p[2])>1.3))spots.push(p)}
      this.mist.splice(0,this.mist.length,...spots,...this.spray)
      this.pours.forEach(pour=>pour(b))
      return b.bake(this.glims)
    }
    const b=new Builder(undefined,0),falls:Vec3[]=[],shade=(x:number,z:number):Color=>[this.lava(x,z)<this.water(x,z)?1:0,max(0,min(1,1+this.shore(x,z)/1.6)),0]
    const known=new Map<[number,number],number>()
    const dry=(p:[number,number])=>{let d=known.get(p);if(d===undefined)known.set(p,d=this.shore(...p));return d>.5}
    const segments=this.disc((p,q,r)=>{
      if(dry(p)&&dry(q)&&dry(r))return
      const x=(p[0]+q[0]+r[0])/3,z=(p[1]+q[1]+r[1])/3
      b.triangle([p[0],LEVEL,p[1]],[q[0],LEVEL,q[1]],[r[0],LEVEL,r[1]],shade(x,z),[x,-99,z])
    })
    const edge=(i:number):Vec3=>{const a=i%segments/segments*PI*2,r=this.rim(a);return [cos(a)*r,LEVEL,sin(a)*r]}
    for(let i=0;i<segments;i++){
      const p=edge(i),q=edge(i+1),d=max(this.shore(p[0],p[2]),this.shore(q[0],q[2]))
      if(d>0)continue
      const kind=this.lava(p[0],p[2])<this.water(p[0],p[2])?1:0,long=8+1.4*sin(i*.9)
      const step=(v:Vec3,k:number):Vec3=>{const out=1+(k?.4+.7*sqrt(k/8):.01)/hypot(v[0],v[2]);return [v[0]*out,LEVEL-long*k/8,v[2]*out]}
      for(let k=0;k<8;k++)b.quad(step(p,k),step(q,k),step(q,k+1),step(p,k+1),[kind,0,1],[0,-4,0])
      if(i%6===0)falls.push(step(p,8))
    }
    for(const c of this.cascades){
      const s=sin(c.yaw),o=cos(c.yaw),p=(side:number,k:number):Vec3=>{
        const out=.25+.9*sqrt(k/6)
        return [c.x+o*side*c.width/2+s*out,c.top+(c.bottom-c.top)*k/6,c.z-s*side*c.width/2+o*out]
      }
      for(let k=0;k<6;k++)b.quad(p(-1,k),p(1,k),p(1,k+1),p(-1,k+1),[0,0,1],[c.x-s*4,c.top,c.z-o*4])
      falls.push(p(-.5,6),p(.5,6))
    }
    this.mist.splice(0,this.mist.length,...falls)
    return b
  }
}
