import type {Vec3} from './gl'
import {Builder,hex,seeded,type Color} from './geometry'
import {LEVEL,mix,smooth} from './place'

const {sin,cos,hypot,min,max,floor,ceil,round,abs,sqrt,PI}=Math
export type Point=[number,number]
export type Ground='grass'|'moss'|'leaf'|'earth'|'rice'|'pave'|'rock'|'stairs'|'water'
/** A piece of land or water with one level. Later zones lie on top of earlier ones. */
export type Zone={
  ground:Ground
  /** The outline in world coordinates. */
  outline:Point[]
  /** Height of the surface. */
  y:number
  /** A slope: the height runs from `y` at `from` to `to.y` at `to.at`. */
  slope?:{from:Point;to:Point;y:number}
}
/** A strip or an area with another surface, at the height of what lies below. */
export type Cover={ground:Ground;outline?:Point[];line?:Point[];width?:number}
export type Fall={a:Point;b:Point;top:number;bottom:number}
type Box=[number,number,number,number]

const boxOf=(points:Point[],by=0):Box=>[min(...points.map(p=>p[0]))-by,min(...points.map(p=>p[1]))-by,max(...points.map(p=>p[0]))+by,max(...points.map(p=>p[1]))+by]
const inBox=(b:Box,x:number,z:number)=>x>=b[0]&&z>=b[1]&&x<=b[2]&&z<=b[3]
export function inside(points:Point[],x:number,z:number){
  let odd=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j]
    if(b>z!==d>z&&x<(c-a)*(z-b)/(d-b)+a)odd=!odd
  }
  return odd
}
/** The closest point of a segment. */
const onto=(a:Point,b:Point,x:number,z:number):Point=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return [a[0]+dx*t,a[1]+dz*t]
}
const hash=(x:number,z:number,k=0)=>{const v=sin(x*127.1+z*311.7+k*74.7)*43758.5453;return v-floor(v)}
/** Soft noise, 0..1. */
export const cloud=(x:number,z:number)=>{
  const i=floor(x),k=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-k)
  return (hash(i,k)*(1-u)+hash(i+1,k)*u)*(1-v)+(hash(i,k+1)*(1-u)+hash(i+1,k+1)*u)*v
}
const shades=(...c:string[])=>c.map(hex)
const GRASS=shades('#3f6139','#4a6e3c','#567c41','#658a48','#789a50'),MOSS=shades('#2b4a37','#365a3c','#446a42'),LEAVES=shades('#5e6236','#7a6434','#985636','#a96a3a','#6c7540')
const EARTH=shades('#5a4a38','#6b5840','#4d4234'),RICE=shades('#36562a','#3c5e2d','#426731'),PAVE=shades('#7d827c','#8d918a','#9a9d94','#6f756f'),ROCK=shades('#6d7274','#7d8182','#8d8f8e')
export const STONE=shades('#4d5853','#5a645e','#68706a','#424e4a','#59685a'),CLIFF=shades('#8d8c92','#9c9a9d','#81848b','#a8a5a8','#787c85'),VINES=shades('#587f3f','#739749','#46693a')
const PALETTE:Record<Ground,Color[]>={grass:GRASS,moss:MOSS,leaf:LEAVES,earth:EARTH,rice:RICE,pave:PAVE,rock:ROCK,stairs:PAVE,water:EARTH}

/** How the ground looks, by its kind. */
export function tint(ground:Ground,x:number,z:number,random:number):Color{
  const colors=PALETTE[ground],n=.65*cloud(x*.33+7,z*.33)+.35*cloud(x*1.3,z*1.3+4)+(random-.5)*.26
  return colors[max(0,min(colors.length-1,floor(n*colors.length)))]
}

const CELL=.25,EDGE=.62
/** Terraced land. Every zone keeps its exact outline, so walls stand where they were drawn. */
export class Chart {
  readonly zones:(Zone&{box:Box})[]
  readonly covers:(Cover&{box:Box})[]
  readonly falls:Fall[]=[]
  private readonly box:Box
  private readonly wide:number
  private readonly deep:number
  private readonly map:Int16Array
  /** Distance to the closest shore, negative over water: of the lake at sea level, and of any water. */
  private readonly lakeShore:Float32Array
  private readonly anyShore:Float32Array
  /** Distance to the outer edge, negative outside. */
  private readonly rimShore:Float32Array
  constructor(zones:Zone[],covers:Cover[]=[],private readonly roll=.1){
    this.zones=zones.map(z=>({...z,box:boxOf(z.outline)}))
    this.covers=covers.map(c=>({...c,box:boxOf(c.outline??c.line!,c.width??0)}))
    const all=boxOf(zones.flatMap(z=>z.outline),2)
    this.box=all;this.wide=ceil((all[2]-all[0])/CELL);this.deep=ceil((all[3]-all[1])/CELL)
    this.map=new Int16Array(this.wide*this.deep).fill(-1)
    this.zones.forEach((zone,index)=>this.fill(zone,index))
    const lakes=new Set(this.zones.flatMap((z,i)=>z.ground==='water'&&abs(z.y-LEVEL)<.01?[i]:[])),waters=new Set(this.zones.flatMap((z,i)=>z.ground==='water'?[i]:[]))
    this.lakeShore=this.distances(i=>lakes.has(i));this.anyShore=this.distances(i=>waters.has(i));this.rimShore=this.distances(i=>i<0)
  }
  private fill(zone:Zone&{box:Box},index:number){
    const {outline,box}=zone,[x0,z0]=this.box
    for(let k=max(0,floor((box[1]-z0)/CELL));k<min(this.deep,ceil((box[3]-z0)/CELL));k++){
      const z=z0+(k+.5)*CELL,cuts:number[]=[]
      for(let i=0,j=outline.length-1;i<outline.length;j=i++){
        const [a,b]=outline[i],[c,d]=outline[j]
        if(b>z!==d>z)cuts.push((c-a)*(z-b)/(d-b)+a)
      }
      cuts.sort((a,b)=>a-b)
      for(let i=0;i+1<cuts.length;i+=2)
        for(let u=max(0,ceil((cuts[i]-x0)/CELL-.5));u<=min(this.wide-1,floor((cuts[i+1]-x0)/CELL-.5));u++)this.map[k*this.wide+u]=index
    }
  }
  /** Exact distances on the grid: positive outside the chosen cells, negative within. */
  private distances(chosen:(zone:number)=>boolean){
    const {wide,deep}=this,field=(want:boolean)=>{
      const far=1e6,out=new Float32Array(wide*deep)
      for(let i=0;i<out.length;i++)out[i]=chosen(this.map[i])===want?0:far
      const n=max(wide,deep),f=new Float32Array(n),v=new Int32Array(n),edge=new Float32Array(n+1)
      const pass=(count:number,read:(i:number)=>number)=>{
        for(let i=0;i<count;i++)f[i]=out[read(i)]
        let k=0;v[0]=0;edge[0]=-1e9;edge[1]=1e9
        for(let q=1;q<count;q++){
          let s=(f[q]+q*q-f[v[k]]-v[k]*v[k])/(2*(q-v[k]))
          while(s<=edge[k]){k--;s=(f[q]+q*q-f[v[k]]-v[k]*v[k])/(2*(q-v[k]))}
          k++;v[k]=q;edge[k]=s;edge[k+1]=1e9
        }
        k=0
        for(let q=0;q<count;q++){while(edge[k+1]<q)k++;out[read(q)]=min(far,(q-v[k])**2+f[v[k]])}
      }
      for(let u=0;u<wide;u++)pass(deep,i=>i*wide+u)
      for(let k=0;k<deep;k++)pass(wide,i=>k*wide+i)
      return out
    }
    const outside=field(true),within=field(false)
    return outside.map((d,i)=>(d?sqrt(d)-.5:.5-sqrt(within[i]))*CELL)
  }
  private sample(field:Float32Array,x:number,z:number){
    const u=max(0,min(this.wide-1.001,(x-this.box[0])/CELL-.5)),v=max(0,min(this.deep-1.001,(z-this.box[1])/CELL-.5)),i=floor(u),k=floor(v),a=u-i,b=v-k,at=k*this.wide+i
    return (field[at]*(1-a)+field[at+1]*a)*(1-b)+(field[at+this.wide]*(1-a)+field[at+this.wide+1]*a)*b
  }
  /** The zone at a point, or nothing beyond the edge. */
  zoneAt(x:number,z:number):Zone|undefined{
    const i=floor((x-this.box[0])/CELL),k=floor((z-this.box[1])/CELL)
    return i<0||k<0||i>=this.wide||k>=this.deep?undefined:this.zones[this.map[k*this.wide+i]]
  }
  private exact(x:number,z:number){
    for(let i=this.zones.length-1;i>=0;i--)if(inBox(this.zones[i].box,x,z)&&inside(this.zones[i].outline,x,z))return this.zones[i]
  }
  lake(x:number,z:number){return this.sample(this.lakeShore,x,z)}
  shore(x:number,z:number){return this.sample(this.anyShore,x,z)}
  /** How far a point is from the outer edge; negative beyond it. */
  within(x:number,z:number){return this.sample(this.rimShore,x,z)}
  /** The surface of a zone. The ground is never quite flat. */
  level(zone:Zone,x:number,z:number){
    if(zone.ground==='water')return zone.y
    if(zone.slope){
      const {from,to,y}=zone.slope,dx=to[0]-from[0],dz=to[1]-from[1]
      return zone.y+(y-zone.y)*max(0,min(1,((x-from[0])*dx+(z-from[1])*dz)/(dx*dx+dz*dz)))
    }
    return zone.y+this.roll*(cloud(x*.21,z*.21)*2-1)
  }
  height(x:number,z:number){
    const zone=this.zoneAt(x,z)
    if(!zone)return LEVEL-6
    // Swimmers need room under the surface; other water is shallow.
    return zone.ground==='water'?zone.y-(zone.y>LEVEL+.01||zone.y<LEVEL-.01?.3:1.1*smooth(0,-2.2,this.lake(x,z))):this.level(zone,x,z)
  }
  /** What a pet stands on. Water carries it. */
  surface(x:number,z:number){
    const zone=this.zoneAt(x,z)
    return !zone?LEVEL:zone.ground==='water'?zone.y:this.level(zone,x,z)
  }
  ground(x:number,z:number):Ground|undefined{
    for(let i=this.covers.length-1;i>=0;i--){
      const c=this.covers[i]
      if(!inBox(c.box,x,z))continue
      if(c.outline?inside(c.outline,x,z):c.line!.some((p,j,l)=>{if(!j)return false;const [u,v]=onto(l[j-1],p,x,z);return hypot(u-x,v-z)<c.width!/2}))return c.ground
    }
    return this.zoneAt(x,z)?.ground
  }

  /** The surfaces with their walls, the cliffs of the outer edge, and the water. `depth` is how far the cliffs reach down. */
  build(land:Builder,liquid:Builder,depth=9,spill=true){
    this.falls.length=0
    const random=seeded(977),[x0,z0]=this.box,nx=ceil((this.box[2]-x0)/EDGE),nz=ceil((this.box[3]-z0)/EDGE)
    // Outlines pull the corners of the mesh onto them. Only edges that divide two zones count.
    const cells=new Map<number,[Point,Point][]>(),keep=(p:Point,q:Point)=>{
      const n=max(1,ceil(hypot(q[0]-p[0],q[1]-p[1])/EDGE))
      for(let i=0;i<n;i++){
        const a:Point=[p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n],b:Point=[p[0]+(q[0]-p[0])*(i+1)/n,p[1]+(q[1]-p[1])*(i+1)/n]
        const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,l=hypot(q[0]-p[0],q[1]-p[1])||1,ox=(q[1]-p[1])/l*.05,oz=-(q[0]-p[0])/l*.05
        if(this.exact(mx+ox,mz+oz)===this.exact(mx-ox,mz-oz))continue
        const u=floor((mx-x0)/EDGE),v=floor((mz-z0)/EDGE)
        for(let k=v-1;k<=v+1;k++)for(let j=u-1;j<=u+1;j++){const key=k*4096+j,list=cells.get(key);if(list)list.push([a,b]);else cells.set(key,[[a,b]])}
      }
    }
    for(const {outline} of this.zones)outline.forEach((p,i)=>keep(p,outline[(i+1)%outline.length]))
    const corners:Point[]=[]
    for(let k=0;k<=nz;k++)for(let i=0;i<=nx;i++){
      const x=x0+(i+(hash(i,k)-.5)*.5)*EDGE,z=z0+(k+(hash(i,k,3)-.5)*.5)*EDGE
      let best=.56*EDGE,at:Point=[x,z]
      for(const [a,b] of cells.get(floor((z-z0)/EDGE)*4096+floor((x-x0)/EDGE))??[]){const p=onto(a,b,x,z),d=hypot(p[0]-x,p[1]-z);if(d<best){best=d;at=p}}
      corners.push(at)
    }
    type Side={i:number;j:number;zone:Zone;middle:Point}
    const sides=new Map<number,Side>(),walls:{i:number;j:number;one:Zone;m1:Point;two:Zone;m2:Point}[]=[],id=(i:number,k:number)=>k*(nx+1)+i
    const meet=(i:number,j:number,zone:Zone,middle:Point)=>{
      const key=min(i,j)*400009+max(i,j),other=sides.get(key)
      if(!other){sides.set(key,{i,j,zone,middle});return}
      sides.delete(key)
      if(other.zone!==zone)walls.push({i,j,one:zone,m1:middle,two:other.zone,m2:other.middle})
    }
    /** Three corners pulled onto one line: the outer two first, then the one between them. */
    let flat:[number,number,number][]=[]
    const face=(a:number,b:number,c:number)=>{
      const [p,q,r]=[a,b,c].map(i=>corners[i]),x=(p[0]+q[0]+r[0])/3,z=(p[1]+q[1]+r[1])/3
      if(abs((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))<1e-5){
        const far=(i:number,j:number)=>hypot(corners[i][0]-corners[j][0],corners[i][1]-corners[j][1])
        flat.push(([[a,b,c],[b,c,a],[c,a,b]] as [number,number,number][]).reduce((m,t)=>far(t[0],t[1])>far(m[0],m[1])?t:m))
        return
      }
      const zone=this.exact(x,z)
      if(!zone)return
      if(zone.ground==='water'){
        const near=max(0,min(1,1+this.shore(x,z)/1.6))
        liquid.triangle([p[0],zone.y,p[1]],[q[0],zone.y,q[1]],[r[0],zone.y,r[1]],[0,near,0],[x,-99,z])
      }else{
        const ground=this.ground(x,z)??zone.ground,rough=ground==='pave'||ground==='stairs'?-.04:0
        land.triangle([p[0],this.level(zone,...p)+rough,p[1]],[q[0],this.level(zone,...q)+rough,q[1]],[r[0],this.level(zone,...r)+rough,r[1]],tint(ground==='pave'||ground==='stairs'?'moss':ground,x,z,random()),[x,-999,z])
      }
      for(const [i,j] of [[a,b],[b,c],[c,a]])meet(i,j,zone,[x,z])
    }
    for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
      const a=id(i,k),b=id(i+1,k),c=id(i+1,k+1),d=id(i,k+1)
      // Cut along the diagonal that follows a border, if there is one.
      const split=(i+k)&1
      if(split){face(a,b,c);face(a,c,d)}else{face(a,b,d);face(b,c,d)}
    }
    // A flat triangle covers nothing, but what lies on its two sides still has to meet.
    for(let left=-1;flat.length&&flat.length!==left;){
      left=flat.length
      flat=flat.filter(([i,j,m])=>{
        const key=min(i,j)*400009+max(i,j),side=sides.get(key)
        if(!side)return true
        sides.delete(key);meet(i,m,side.zone,side.middle);meet(m,j,side.zone,side.middle)
        return false
      })
    }
    // Neighbours lean the same way at the corner they share, or the wall would tear open there.
    const outward=()=>{
      const sums=new Map<number,Point>()
      return {
        add(i:number,j:number,from:Point,to?:Point){
          const p=corners[i],q=corners[j],l=hypot(q[0]-p[0],q[1]-p[1])
          if(l<.01)return
          let ox=(q[1]-p[1])/l,oz=-(q[0]-p[0])/l
          const [tx,tz]=to??[(p[0]+q[0])/2,(p[1]+q[1])/2]
          if(ox*(tx-from[0])+oz*(tz-from[1])<0){ox=-ox;oz=-oz}
          for(const k of [i,j]){const s=sums.get(k);if(s){s[0]+=ox;s[1]+=oz}else sums.set(k,[ox,oz])}
        },
        at(i:number):Point{const [x,z]=sums.get(i)??[0,0],l=hypot(x,z);return l>.2?[x/l,z/l]:[0,0]},
      }
    }
    // All cliffs end around the same depth, however high the land above them is.
    const sea=min(...this.zones.map(z=>z.y))
    const steps=outward(),rim=outward(),high=(w:typeof walls[number])=>this.level(w.one,...w.m1)>=this.level(w.two,...w.m2)
    for(const w of walls)if(abs(this.level(w.one,...w.m1)-this.level(w.two,...w.m2))>.05){if(high(w))steps.add(w.i,w.j,w.m1,w.m2);else steps.add(w.i,w.j,w.m2,w.m1)}
    for(const w of walls)this.wall(land,liquid,corners[w.i],corners[w.j],w.one,w.m1,w.two,w.m2,[steps.at(w.i),steps.at(w.j)],random)
    for(const s of sides.values())rim.add(s.i,s.j,s.middle)
    for(const s of sides.values())this.cliff(land,liquid,corners[s.i],corners[s.j],s.zone,s.middle,[rim.at(s.i),rim.at(s.j)],depth,sea,random,spill)
    // Where the edge changes its level, close the gap behind the slabs of the higher part.
    const tops=new Map<number,number>(),wet=new Map<number,boolean>()
    for(const s of sides.values())for(const i of [s.i,s.j]){
      const c=corners[i],y=this.level(s.zone,...c),other=tops.get(i)
      if(other===undefined){tops.set(i,y);wet.set(i,s.zone.ground==='water');continue}
      if(abs(other-y)<.05||wet.get(i)&&s.zone.ground==='water')continue
      const [ox,oz]=rim.at(i),out=this.slab(c),far=[c[0]+ox*out,c[1]+oz*out],near=[c[0]-ox*.1,c[1]-oz*.1],high=max(y,other),low=min(y,other)-.4
      for(const side of [1,-1])land.quad([near[0],high,near[1]],[far[0]+ox*.06,high-.4,far[1]+oz*.06],[far[0]+ox*.12,low,far[1]+oz*.12],[near[0],low,near[1]],CLIFF[2],[c[0]+oz*side,low,c[1]-ox*side])
      for(const side of [1,-1])land.quad([near[0],low,near[1]],[far[0]+ox*.12,low,far[1]+oz*.12],[c[0]+ox*(out*.75-.1),sea-depth*.6,c[1]+oz*(out*.75-.1)],[near[0]-ox*.5,sea-depth*.6,near[1]-oz*.5],CLIFF[4],[c[0]+oz*side,low,c[1]-ox*side])
    }
  }
  /** The step between two zones: rubble with moss, or falling water. */
  private wall(land:Builder,liquid:Builder,p:Point,q:Point,one:Zone,m1:Point,two:Zone,m2:Point,lean:[Point,Point],random:()=>number){
    const h=(z:Zone,c:Point)=>this.level(z,...c),up=h(one,p)+h(one,q)>=h(two,p)+h(two,q),high=up?one:two,low=up?two:one,[hx,hz]=up?m1:m2,[lx,lz]=up?m2:m1
    const top=[h(high,p),h(high,q)],foot=[h(low,p),h(low,q)],rise=max(top[0]-foot[0],top[1]-foot[1])
    if(rise<.02)return
    const l=hypot(q[0]-p[0],q[1]-p[1])||1
    if(l<.01)return
    let ox=(q[1]-p[1])/l,oz=-(q[0]-p[0])/l
    if(ox*(lx-hx)+oz*(lz-hz)<0){ox=-ox;oz=-oz}
    const sunk=low.ground==='water'?.35:.1,back:Vec3=[hx-ox*3,top[0]-rise*.5,hz-oz*3],mid:Point=[(p[0]+q[0])/2,(p[1]+q[1])/2]
    const wet=high.ground==='water'&&low.ground==='water'
    this.rubble(land,p,q,top,[foot[0]-sunk,foot[1]-sunk],lean,back,random,wet?-1:high.ground==='pave'||high.ground==='rice'||rise<.5?.25:.6)
    if(wet){
      // Rocks part the falls here and there.
      if(cloud(mid[0]*.9+3,mid[1]*.9)>.7)land.ellipsoid([mid[0]+ox*.1,top[0]-.1,mid[1]+oz*.1],[.42,.5,.42],mix(STONE[3],VINES[2],random()*.6),1,0,.3)
      else this.pour(liquid,p,q,top[0],foot[0],lean,[ox,oz],[hx,hz])
      return
    }
    if(high.ground!=='water'&&high.ground!=='pave'&&high.ground!=='stairs'&&rise>.35)this.fringe(land,p,q,top,rise,[ox,oz],back,random)
  }
  private pour(liquid:Builder,p:Point,q:Point,top:number,bottom:number,lean:[Point,Point],out:Point,from:Point){
    // Tall falls break on ledges. A crest, every ledge and the splash at the foot are white.
    const drop=top-bottom,tiers=drop<8?max(1,round(drop/.95)):1,cuts=tiers>1?1:max(1,min(9,ceil(drop/1.1))),profile:[number,number,number][]=[[0,.02,1]]
    let o=.07,y=0
    for(let t=0;t<tiers;t++){
      profile.push([o,y-.12,1])
      for(let k=1;k<=cuts;k++)profile.push([o+(tiers>1?.05:.34*sqrt(k/cuts)),y-drop/tiers*k/cuts+(t<tiers-1?.0:.05),0])
      y-=drop/tiers;o+=tiers>1?.2:.34
      profile.push([o,y+(t<tiers-1?0:.06),1])
    }
    if(drop<8)profile.push([o+.22,-drop+.05,1])
    const at=(c:Point,i:number,[d,h]:[number,number,number]):Vec3=>[c[0]+lean[i][0]*d,top+h,c[1]+lean[i][1]*d]
    for(let k=1;k<profile.length;k++)liquid.quad(at(p,0,profile[k-1]),at(q,1,profile[k-1]),at(q,1,profile[k]),at(p,0,profile[k]),[0,profile[k][2],1],[from[0]-out[0]*4,top-9,from[1]-out[1]*4])
    this.falls.push({a:p,b:q,top,bottom})
  }
  /** Rows of stones that stick out by different amounts. */
  private rubble(land:Builder,p:Point,q:Point,top:number[],foot:number[],lean:[Point,Point],inner:Vec3,random:()=>number,mossy:number){
    const rows=max(1,round(max(top[0]-foot[0],top[1]-foot[1])/.52))
    const at=(c:Point,i:number,k:number):Vec3=>{
      const y=top[i]+(foot[i]-top[i])*k/rows,o=mossy<0?-.04*min(k,2):k&&k<rows?.02+.16*hash(round(c[0]*20),round(c[1]*20),k):k?.12:0
      return [c[0]+lean[i][0]*o,y,c[1]+lean[i][1]*o]
    }
    for(let k=0;k<rows;k++){
      const n=random(),green=random()<mossy*(1-k/rows*.75),color=green?mix(MOSS[floor(n*3)],STONE[0],.25):mix(STONE[floor(n*5)],hex('#2f3c3a'),.22*k/rows)
      land.triangle(at(p,0,k),at(q,1,k),at(q,1,k+1),color,inner);land.triangle(at(p,0,k),at(q,1,k+1),at(p,0,k+1),random()<.25?mix(color,STONE[2],.4):color,inner)
    }
  }
  /** Grass that hangs over an edge, with long vines in places. */
  private fringe(land:Builder,p:Point,q:Point,top:number[],rise:number,[ox,oz]:Point,inner:Vec3,random:()=>number){
    const along=(t:number,o:number,y:number):Vec3=>[p[0]+(q[0]-p[0])*t+ox*o,y+top[0]+(top[1]-top[0])*t,p[1]+(q[1]-p[1])*t+oz*o]
    for(let i=0;i<3;i++){
      const t=i/3,drop=min(rise*.8,.16+random()*.42)
      land.triangle(along(t-.04,.0,.05),along(t+.38,.0,.05),along(t+.16+random()*.08,.24,-drop),GRASS[1+floor(random()*4)],inner)
    }
    if(rise>1.1&&cloud(p[0]*.55+20,p[1]*.55)>.52)for(let i=0;i<2;i++){
      const t=random(),long=min(rise*.92,.8+random()*2.4),w=.06+random()*.08,color=VINES[floor(random()*3)]
      for(let k=0;k<3;k++){
        const y=(n:number)=>-long*n/3,side=(n:number)=>w*(1-n*.22)
        land.quad(along(t-side(k),.2,y(k)),along(t+side(k),.2,y(k)),along(t+side(k+1),.24,y(k+1)),along(t-side(k+1),.24,y(k+1)),mix(color,GRASS[4],k?.0:.35),inner)
      }
    }
  }
  /** How far a slab of the outer edge sticks out. */
  private readonly slab=(c:Point)=>.55*cloud(c[0]*.62+31,c[1]*.62)+.3*hash(floor(c[0]*.8),floor(c[1]*.8))
  /** The outer edge: tall slabs of grey rock that end at different depths. */
  private cliff(land:Builder,liquid:Builder,p:Point,q:Point,zone:Zone,[mx,mz]:Point,lean:[Point,Point],depth:number,sea:number,random:()=>number,spill:boolean){
    const l=hypot(q[0]-p[0],q[1]-p[1])
    if(l<.01)return
    let ox=(q[1]-p[1])/l,oz=-(q[0]-p[0])/l
    if(ox*((p[0]+q[0])/2-mx)+oz*((p[1]+q[1])/2-mz)<0){ox=-ox;oz=-oz}
    const top=[this.level(zone,...p),this.level(zone,...q)],inner:Vec3=[mx-ox*3,top[0]-3,mz-oz*3]
    // Neighbouring pieces join into slabs about two units wide.
    const {slab}=this,long=(c:Point)=>depth*(.62+.55*cloud(c[0]*.5,c[1]*.5+9)+.16*hash(floor(c[0]*1.4),floor(c[1]*1.4)))+max(0,top[0]-sea)*.8
    const tone=CLIFF[floor(hash(floor((p[0]+q[0])*.42),floor((p[1]+q[1])*.42))*5)]
    const ks=[0,.05,.2,.42,.68,1],at=(c:Point,i:number,k:number):Vec3=>{const o=!k?0:zone.ground==='water'?-.12-ks[k]*.7:slab(c)*(1-.35*ks[k])-ks[k]*ks[k]*.8;return [c[0]+lean[i][0]*o,top[i]-(zone.ground==='water'?.05:0)-long(c)*ks[k],c[1]+lean[i][1]*o]}
    for(let k=0;k<5;k++)land.quad(at(p,0,k),at(q,1,k),at(q,1,k+1),at(p,0,k+1),k?mix(mix(tone,CLIFF[floor(random()*5)],.35),hex('#4a565a'),.07*k):zone.ground==='water'?STONE[1]:mix(GRASS[1],tone,.4),inner)
    if(zone.ground==='water'){if(spill)this.pour(liquid,p,q,zone.y,sea-depth*1.05,lean,[ox,oz],[mx,mz])}
    else this.fringe(land,p,q,top,depth*.5,[ox,oz],inner,random)
  }
}
