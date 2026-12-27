import type {Vec3} from './gl'
import type {Place} from './place'

const {floor,min,max,abs,hypot}=Math
/** Side of a square of the net. */
const CELL=2
/** How level a face must be to carry somebody, and how steep to stand in the way. Between the two one can land on it, but not walk up. Normals are bytes. */
const LEVEL_=.2*127,STEEP=.62*127

/** The finished scenery as something to walk on and to bump into: decks, beams, roofs, stones, posts and walls. Leaves and grass are left out, because they sway. */
export class Solids{
  private readonly at:Float32Array
  private readonly up:Int8Array
  private readonly low:[number,number]
  private readonly wide:number
  private readonly deep:number
  /** The faces over square `i` are `list` from `begin[i]` up to `begin[i+1]`. */
  private readonly begin:Uint32Array
  private readonly list:Uint32Array
  /** Things without a hard part of their own keep their round border. */
  readonly round:Set<object>
  constructor(position:Float32Array,normal:Int8Array,slot:Uint8Array,place?:Place){
    let n=0
    for(let i=0;i<slot.length;i+=3)if(!slot[i])n++
    const at=this.at=new Float32Array(n*9),up=this.up=new Int8Array(n);let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9
    for(let i=0,k=0;i<slot.length;i+=3)if(!slot[i]){
      at.set(position.subarray(i*3,i*3+9),k*9);up[k++]=normal[i*4+1]
      for(let c=0;c<9;c+=3){const x=position[i*3+c],z=position[i*3+c+2];x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)}
    }
    if(!n)x0=z0=x1=z1=0
    this.low=[x0,z0];this.wide=floor((x1-x0)/CELL)+1;this.deep=floor((z1-z0)/CELL)+1
    const begin=this.begin=new Uint32Array(this.wide*this.deep+1)
    const over=(k:number,visit:(cell:number)=>void)=>{
      const j=k*9,[u,v]=this.low,a=floor((min(at[j],at[j+3],at[j+6])-u)/CELL),b=floor((max(at[j],at[j+3],at[j+6])-u)/CELL),c=floor((min(at[j+2],at[j+5],at[j+8])-v)/CELL),d=floor((max(at[j+2],at[j+5],at[j+8])-v)/CELL)
      for(let r=c;r<=d;r++)for(let q=a;q<=b;q++)visit(r*this.wide+q)
    }
    for(let k=0;k<n;k++)over(k,c=>begin[c+1]++)
    for(let i=0;i<begin.length-1;i++)begin[i+1]+=begin[i]
    const next=begin.slice(),list=this.list=new Uint32Array(begin[begin.length-1])
    for(let k=0;k<n;k++)over(k,c=>{list[next[c]++]=k})
    this.round=new Set(place?.obstacles.filter(o=>{
      if(o.aloft)return false
      const y=place.height(o.x,o.z)
      // Under a bridge there is only water: its piers stand for themselves.
      return !place.bridges.some(b=>beside(b.from,b.to,o.x,o.z)<1)&&!this.standing(o.x,o.z,o.r+.25,y+.35,y+1.15)
    }))
  }
  /** Whether anything hard rises inside a circle, between two heights. */
  private standing(x:number,z:number,r:number,low:number,high:number){
    let found=false
    this.around(x-r,z-r,x+r,z+r,k=>{
      const j=k*9,{at}=this
      if(found||abs(this.up[k])>STEEP||max(at[j+1],at[j+4],at[j+7])<high-.35||min(at[j+1],at[j+4],at[j+7])>low+.35)return
      if(hypot((at[j]+at[j+3]+at[j+6])/3-x,(at[j+2]+at[j+5]+at[j+8])/3-z)<r)found=true
    })
    return found
  }
  private around(x0:number,z0:number,x1:number,z1:number,visit:(k:number)=>void){
    const [u,v]=this.low,a=max(0,floor((x0-u)/CELL)),b=min(this.wide-1,floor((x1-u)/CELL)),c=max(0,floor((z0-v)/CELL)),d=min(this.deep-1,floor((z1-v)/CELL))
    for(let r=c;r<=d;r++)for(let q=a;q<=b;q++){const i=r*this.wide+q;for(let k=this.begin[i];k<this.begin[i+1];k++)visit(this.list[k])}
  }
  /** The highest place to stand at a point that is not above `y`; -99 when there is none. */
  under(x:number,z:number,y:number){
    let top=-99
    const {at,up}=this
    this.around(x,z,x,z,k=>{
      if(up[k]<LEVEL_)return
      const j=k*9,ax=at[j]-x,az=at[j+2]-z,bx=at[j+3]-x,bz=at[j+5]-z,cx=at[j+6]-x,cz=at[j+8]-z
      const u=bx*cz-cx*bz,v=cx*az-ax*cz,w=ax*bz-bx*az,all=u+v+w
      if(abs(all)<1e-9||min(u,v,w)<-1e-4&&max(u,v,w)>1e-4)return
      const high=(at[j+1]*u+at[j+4]*v+at[j+7]*w)/all
      if(high<=y&&high>top)top=high
    })
    return top
  }
  /** How far a straight way is free, 0..1. `walls`: only what is too steep to walk on counts. */
  hit([x,y,z]:Vec3,[u,v,w]:Vec3,walls=false){
    const {at,up}=this,dx=u-x,dy=v-y,dz=w-z;let free=1
    this.around(min(x,u),min(z,w),max(x,u),max(z,w),k=>{
      if(walls&&abs(up[k])>STEEP)return
      const j=k*9,ex=at[j+3]-at[j],ey=at[j+4]-at[j+1],ez=at[j+5]-at[j+2],fx=at[j+6]-at[j],fy=at[j+7]-at[j+1],fz=at[j+8]-at[j+2]
      const px=dy*fz-dz*fy,py=dz*fx-dx*fz,pz=dx*fy-dy*fx,det=ex*px+ey*py+ez*pz
      if(abs(det)<1e-10)return
      const sx=x-at[j],sy=y-at[j+1],sz=z-at[j+2],a=(sx*px+sy*py+sz*pz)/det
      if(a<-1e-4||a>1.0001)return
      const qx=sy*ez-sz*ey,qy=sz*ex-sx*ez,qz=sx*ey-sy*ex,b=(dx*qx+dy*qy+dz*qz)/det
      if(b<-1e-4||a+b>1.0001)return
      const t=(fx*qx+fy*qy+fz*qz)/det
      if(t>=0&&t<free)free=t
    })
    return free
  }
}
/** How far a point is from the middle line of a bridge. */
const beside=(a:Vec3,b:Vec3,x:number,z:number)=>{
  const dx=b[0]-a[0],dz=b[2]-a[2],t=max(0,min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)))
  return hypot(a[0]+dx*t-x,a[2]+dz*t-z)
}
