import type {Attribute,Vec3} from './gl'

export type Color=[number,number,number]
export const hex=(value:string):Color=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255) as Color
export function seeded(seed:number){return ()=>(seed=seed*16807%2147483647)/2147483647}

const icosphere=(()=>{
  const t=(1+Math.sqrt(5))/2,unit=(v:number[])=>{const l=Math.hypot(...v);return v.map(n=>n/l) as Vec3}
  const points=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(unit)
  const faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
  const levels=[faces.map(f=>f.map(i=>points[i]) as [Vec3,Vec3,Vec3])]
  for(let i=0;i<2;i++)levels.push(levels[i].flatMap(([a,b,c])=>{
    const mid=(p:Vec3,q:Vec3)=>unit(p.map((v,k)=>v+q[k]))
    const x=mid(a,b),y=mid(b,c),z=mid(c,a)
    return [[a,x,z],[b,y,x],[c,z,y],[x,y,z]] as [Vec3,Vec3,Vec3][]
  }))
  return levels
})()

export type Skin={
  vertices:{position:Vec3;normal:Vec3;joint:number;weight:number;chest:number;pattern?:Vec3}[]
  indices:number[]
}

/**
 * Collects flat-shaded triangles. `slot` is stored per vertex: a bone index for creatures,
 * or how far the vertex sways in the wind (0..255) for scenery.
 */
export class Builder {
  skin?:Skin
  slot=0
  /** Scenery taken from another map is drawn at its old place, then moved here: position = point * scale + shift. */
  shift:Vec3=[0,0,0]
  scale=1
  /** Vertices so far. The arrays below double when they are full, so a large map needs no lists of numbers. */
  private size=0
  private positions=new Float32Array(3072)
  private normals=new Int8Array(4096)
  private colors=new Uint8Array(4096)
  private slots=new Uint8Array(1024)
  constructor(private random=seeded(11),private grain=.05){}
  get triangles(){return (this.size+(this.skin?.indices.length??0))/3}

  /** The normal points away from `inside`. `glow` 0..1 ignores lighting. */
  triangle(a:Vec3,b:Vec3,c:Vec3,color:Color,inside:Vec3,glow=0){
    const {shift:[sx,sy,sz],scale:k}=this
    if(k!==1||sx||sy||sz)[a,b,c,inside]=[a,b,c,inside].map(([x,y,z]):Vec3=>[x*k+sx,y*k+sy,z*k+sz])
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
    let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]
    const length=Math.hypot(n[0],n[1],n[2])
    if(length<1e-9)return
    const side=n[0]*(a[0]+b[0]+c[0]-3*inside[0])+n[1]*(a[1]+b[1]+c[1]-3*inside[1])+n[2]*(a[2]+b[2]+c[2]-3*inside[2])
    const out=(side<0?-1:1)*127/length
    n=[Math.round(n[0]*out),Math.round(n[1]*out),Math.round(n[2]*out)]
    const shade=1+(this.random()-.5)*2*this.grain
    const tone=(value:number)=>Math.round(Math.max(0,Math.min(1,value*shade))*255),packed=[tone(color[0]),tone(color[1]),tone(color[2])]
    if(this.size+3>this.slots.length)this.grow()
    const light=Math.round(glow*255)
    for(const p of [a,b,c]){
      const i=this.size++,k=i*3,j=i*4
      this.positions[k]=p[0];this.positions[k+1]=p[1];this.positions[k+2]=p[2]
      this.normals[j]=n[0];this.normals[j+1]=n[1];this.normals[j+2]=n[2]
      this.colors[j]=packed[0];this.colors[j+1]=packed[1];this.colors[j+2]=packed[2];this.colors[j+3]=light
      this.slots[i]=this.slot
    }
  }
  private grow(){
    const larger=<T extends Float32Array|Int8Array|Uint8Array>(old:T,next:T)=>{next.set(old);return next},n=this.slots.length*2
    this.positions=larger(this.positions,new Float32Array(n*3));this.normals=larger(this.normals,new Int8Array(n*4))
    this.colors=larger(this.colors,new Uint8Array(n*4));this.slots=larger(this.slots,new Uint8Array(n))
  }
  /** Take over everything another builder has drawn. */
  append(other:Builder){
    while(this.size+other.size>this.slots.length)this.grow()
    this.positions.set(other.positions.subarray(0,other.size*3),this.size*3);this.normals.set(other.normals.subarray(0,other.size*4),this.size*4)
    this.colors.set(other.colors.subarray(0,other.size*4),this.size*4);this.slots.set(other.slots.subarray(0,other.size),this.size)
    this.size+=other.size
  }
  /** The same, as one part of a larger body: everything in it gets the slot `slot`. */
  stamp(other:Builder,slot:number){const from=this.size;this.append(other);this.slots.fill(slot,from,this.size)}
  /** How many corners are drawn. */
  get corners(){return this.size}
  /** Sets the alpha of all corners drawn since `from`, by where they are. */
  veil(from:number,of:(x:number,y:number,z:number)=>number){for(let i=from;i<this.size;i++)this.colors[i*4+3]=Math.round(255*of(this.positions[i*3],this.positions[i*3+1],this.positions[i*3+2]))}
  /** Rounded foliage: every leaf takes a colour from dark to bright by how much it looks up. `high` is its place in the crown, -1..1. */
  leaves(center:Vec3,radius:Vec3,colors:Color[],high:number,random:()=>number,detail=1){
    const at=(p:Vec3)=>{
      const swell=1+.13*Math.sin(p[0]*7.1+center[0]*5)*Math.sin(p[1]*6.3+center[1]*4)+.1*Math.cos(p[2]*9.7+center[2]*3)
      return p.map((v,i)=>center[i]+v*radius[i]*swell) as Vec3
    }
    for(const [a,b,c] of icosphere[detail]){
      const up=(a[1]+b[1]+c[1])/3,tone=(.44+.36*up+.2*high+(random()-.5)*.3)*colors.length
      this.triangle(at(a),at(b),at(c),colors[Math.max(0,Math.min(colors.length-1,Math.floor(tone)))],center)
    }
  }
  /** Store how much warm light each vertex gets from the lamps around it. It is only shown at dusk. */
  bake(lamps:{at:Vec3;radius:number;power:number}[]){
    const cell=6,near=new Map<number,typeof lamps>(),key=(x:number,z:number)=>(Math.floor(x/cell)+500)*1000+Math.floor(z/cell)+500
    for(const l of lamps){
      const n=Math.ceil(l.radius/cell)
      for(let i=-n;i<=n;i++)for(let k=-n;k<=n;k++){const q=key(l.at[0]+i*cell,l.at[2]+k*cell),list=near.get(q);if(list)list.push(l);else near.set(q,[l])}
    }
    for(let i=0;i<this.size;i++){
      const x=this.positions[i*3],y=this.positions[i*3+1],z=this.positions[i*3+2]
      let sum=0
      for(const {at,radius,power} of near.get(key(x,z))??[]){
        const dx=at[0]-x,dy=at[1]-y,dz=at[2]-z,d=Math.hypot(dx,dy,dz)
        if(d>=radius)continue
        const facing=(dx*this.normals[i*4]+dy*this.normals[i*4+1]+dz*this.normals[i*4+2])/(127*(d||1))
        sum+=power*(1-d/radius)**2*(.4+.6*Math.max(0,facing))
      }
      this.normals[i*4+3]=Math.round(127*Math.min(1,sum))
    }
    return this
  }
  quad(a:Vec3,b:Vec3,c:Vec3,d:Vec3,color:Color,inside:Vec3,glow=0){
    this.triangle(a,b,c,color,inside,glow);this.triangle(a,c,d,color,inside,glow)
  }
  ellipsoid(center:Vec3,radius:Vec3,color:Color,detail=1,glow=0,lumpy=0){
    // The same corner must move by the same amount in every face it belongs to.
    const at=(p:Vec3)=>{
      const swell=1+lumpy*Math.sin(p[0]*9.1+center[0]*7)*Math.sin(p[1]*7.3+center[2]*5)*Math.cos(p[2]*8.7)
      return p.map((v,i)=>center[i]+v*radius[i]*swell) as Vec3
    }
    for(const [a,b,c] of icosphere[detail])this.triangle(at(a),at(b),at(c),color,center,glow)
  }
  /** A tapered tube with closed ends; a radius of zero makes a cone. */
  tube(from:Vec3,to:Vec3,startRadius:number,endRadius:number,color:Color,sides=6,glow=0){
    const axis=to.map((v,i)=>v-from[i]) as Vec3,length=Math.hypot(...axis),w=axis.map(v=>v/length) as Vec3
    const side:Vec3=Math.abs(w[1])>.9?[1,0,0]:[0,1,0]
    const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
    const raw=cross(w,side),l=Math.hypot(...raw),u=raw.map(v=>v/l) as Vec3,v=cross(w,u)
    const ring=(base:Vec3,r:number,i:number)=>{
      const angle=i/sides*Math.PI*2
      return base.map((n,k)=>n+(u[k]*Math.cos(angle)+v[k]*Math.sin(angle))*r) as Vec3
    }
    const middle=from.map((n,i)=>(n+to[i])/2) as Vec3
    for(let i=0;i<sides;i++){
      const a=ring(from,startRadius,i),b=ring(from,startRadius,i+1),c=ring(to,endRadius,i+1),d=ring(to,endRadius,i)
      this.quad(a,b,c,d,color,middle,glow)
      this.triangle(a,b,from,color,middle,glow);this.triangle(c,d,to,color,middle,glow)
    }
  }
  box(center:Vec3,size:Vec3,color:Color,yaw=0,glow=0){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const p=(x:number,y:number,z:number):Vec3=>{
      const px=x*size[0]/2,pz=z*size[2]/2
      return [center[0]+px*c+pz*s,center[1]+y*size[1]/2,center[2]-px*s+pz*c]
    }
    for(const k of [-1,1]){
      this.quad(p(k,-1,-1),p(k,1,-1),p(k,1,1),p(k,-1,1),color,center,glow)
      this.quad(p(-1,k,-1),p(1,k,-1),p(1,k,1),p(-1,k,1),color,center,glow)
      this.quad(p(-1,-1,k),p(1,-1,k),p(1,1,k),p(-1,1,k),color,center,glow)
    }
  }
  /** A thin sheet, lit on both sides. */
  sheet(points:Vec3[],color:Color,thickness=.05,glow=0){
    const [first,...rest]=points
    const lift=(p:Vec3,y:number):Vec3=>[p[0],p[1]+y,p[2]]
    for(let i=0;i+1<rest.length;i++)for(const y of [thickness,-thickness])
      this.triangle(lift(first,y),lift(rest[i],y),lift(rest[i+1],y),color,lift(first,-y*20),glow)
  }
  /** Average coincident normals on round parts only. Keep creases, plate edges
   * and vertices attached to different joints separate. Called once on load. */
  smooth(){
    const points=new Map<string,number[]>(),src=this.normals.slice()
    for(let i=0;i<this.size;i++){
      const p=i*3,key=this.slots[i]+':'+Array.from(this.positions.subarray(p,p+3),x=>Math.round(x*10000)).join(',')
      const group=points.get(key)
      if(group)group.push(i*4)
      else points.set(key,[i*4])
    }
    for(const group of points.values())for(const i of group){
      let x=0,y=0,z=0
      for(const j of group){
        if(src[i]*src[j]+src[i+1]*src[j+1]+src[i+2]*src[j+2]<.68*127*127)continue
        x+=src[j];y+=src[j+1];z+=src[j+2]
      }
      const scale=127/Math.hypot(x,y,z)
      this.normals[i]=Math.round(x*scale)
      this.normals[i+1]=Math.round(y*scale)
      this.normals[i+2]=Math.round(z*scale)
    }
    return this
  }
  attributes():{count:number;attributes:Attribute[];indices?:Uint32Array}{
    const base=this.size,n=base+(this.skin?.vertices.length??0)
    const position=new Float32Array(n*3),normal=new Int8Array(n*4)
    const color=new Uint8Array(n*4),slot=new Uint8Array(n)
    position.set(this.positions.subarray(0,base*3));normal.set(this.normals.subarray(0,base*4));color.set(this.colors.subarray(0,base*4));slot.set(this.slots.subarray(0,base))
    const attributes:Attribute[]=[{data:position,size:3},{data:normal,size:4},{data:color,size:4},{data:slot,size:1}]
    if(!this.skin)return {count:base,attributes}
    const blend=new Float32Array(n*3),indices=new Uint32Array(base+this.skin.indices.length)
    for(let i=0;i<base;i++)indices[i]=i
    this.skin.indices.forEach((v,i)=>indices[base+i]=base+v)
    this.skin.vertices.forEach((v,i)=>{
      const j=base+i
      position.set(v.position,j*3)
      normal.set(v.normal.map(c=>Math.round(c*127)),j*4)
      if(v.pattern)color.set([...v.pattern.map(x=>Math.round(x*255)),255],j*4)
      else color.set([56,92,135,59],j*4)
      slot[j]=v.joint
      blend.set([v.weight,v.pattern?2:1,v.chest],j*3)
    })
    attributes.push({data:blend,size:3})
    return {count:indices.length,attributes,indices}
  }
}
