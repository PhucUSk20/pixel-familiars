import {centre} from './core-vault'
import type {Vec3} from './gl'
import {Solids} from './solids'
import {PART,RUNE} from './colossus-body'
import type {Placed} from './colossus-pose'

/** Contact stays in the same rigid frame as the stones, even as the giant turns. */
const side=PART.shoulder+1
const vault=side+RUNE
const landing:Vec3=[35,19.25,14.8]
export function local(parts:Float32Array,id:number,[x,y,z]:Vec3):Vec3{
  const i=id*12,p=parts
  x-=p[i+3];y-=p[i+7];z-=p[i+11]
  const scale=p[i]**2+p[i+1]**2+p[i+2]**2
  const dot=(j:number)=>(p[j]*x+p[j+4]*y+p[j+8]*z)/scale
  return [dot(i),dot(i+1),dot(i+2)]
}
export function point(parts:Float32Array,id:number,[x,y,z]:Vec3):Vec3{
  const row=(i:number)=>parts[i]*x+parts[i+1]*y+parts[i+2]*z+parts[i+3],i=id*12
  return [row(i),row(i+4),row(i+8)]
}
export class Highlands{
  private surfaces=new Map<number,Solids>()
  private room:Solids
  constructor(pos:Float32Array,norm:Int8Array,slot:Uint8Array,public pose:Placed){
    const mesh=(id:number)=>{
      const mask=new Uint8Array(slot.length)
      for(let i=0;i<slot.length;i+=3)mask[i]=Number(slot[i]!==id)
      return new Solids(pos,norm,mask)
    }
    for(const id of [PART.torso,PART.shoulder,side,PART.head])this.surfaces.set(id,mesh(id))
    this.room=mesh(vault)
  }
  get gate(){return point(this.pose.parts,side,landing)}
  get core(){return point(this.pose.parts,side,centre)}
  inside(v:Vec3,depth=10){
    const [x,y,z]=local(this.pose.parts,side,v)
    return Math.abs(x-35)<4.65&&y>18.3&&y<24.9&&z>-9.7&&z<depth
  }
  floor(x:number,z:number,y:number){
    let height=-99,id=-1
    const parts=this.pose.parts
    for(const [key,mesh] of this.surfaces){
      const q=local(parts,key,[x,y,z])
      if(key===side&&Math.abs(q[0]-35)<4.7&&q[2]>-9.7&&q[2]<16&&q[1]<24.9&&q[1]>18.3){
        const h=this.room.under(q[0],q[2],q[1])
        if(h>-90){height=point(parts,key,[q[0],h,q[2]])[1];id=key}
        break
      }
      if(parts[key*12+5]<.45)continue
      const h=mesh.under(q[0],q[2],q[1])
      if(h<=-90)continue
      const top=point(parts,key,[q[0],h,q[2]])[1]
      if(top>height&&top<=y+.05){height=top;id=key}
    }
    return {height,id}
  }
  hit(a:Vec3,b:Vec3,walls=false){
    const parts=this.pose.parts
    let k=1
    for(const [id,mesh] of this.surfaces){
      const u=local(parts,id,a),v=local(parts,id,b)
      if(id===side){
        k=Math.min(k,this.room.hit(u,v,walls))
        if(this.inside(a,16)||this.inside(b,16))continue
      }
      k=Math.min(k,mesh.hit(u,v,walls))
    }
    return k
  }
}
