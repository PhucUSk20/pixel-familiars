import type {Vec3} from './gl'
import {Builder,seeded,type Color} from './geometry'

const {sin,cos,PI,abs}=Math
/** A small body, built once. It looks towards +Z and is about one unit long. */
export type Body={position:Float32Array;normal:Int8Array;color:Uint8Array;count:number}
/** How much lower the head of a spirit is when it sits. */
export const SEAT=.24
export const bodyOf=(draw:(b:Builder)=>void,shift:Vec3=[0,0,0],grain=.03):Body=>{
  const b=new Builder(seeded(5),grain);b.shift=shift;draw(b)
  const {count,attributes:[p,n,c]}=b.attributes()
  return {position:p.data as Float32Array,normal:n.data as Int8Array,color:c.data as Uint8Array,count}
}
/** An open shape turned around the upright axis: rings of height and radius from bottom to top. */
export const lathe=(b:Builder,rings:[number,number][],color:Vec3,n:number,glow=0)=>{
  for(let k=0;k+1<rings.length;k++)for(let i=0;i<n;i++){
    const at=([y,r]:[number,number],q:number):Vec3=>{const a=q/n*PI*2;return [sin(a)*r,y,cos(a)*r]},[p,q]=[rings[k],rings[k+1]],flat=p[1]!==q[1]&&abs(p[0]-q[0])<.02
    b.quad(at(p,i),at(p,i+1),at(q,i+1),at(q,i),color,[0,flat?p[0]+(p[1]<q[1]?1:-1):(p[0]+q[0])/2,0],glow)
  }
}
export type Ring=[y:number,r:number,dense:number]
/** Like `lathe`, for bodies one can look through: each ring says how dense it is there, and the axis may bend. */
export const veil=(b:Builder,rings:Ring[],tint:(y:number)=>Color,n:number,bend:(y:number)=>[number,number]=()=>[0,0])=>{
  for(let k=0;k+1<rings.length;k++)for(let i=0;i<n;i++){
    const [p,q]=[rings[k],rings[k+1]],at=([y,r]:Ring,j:number):Vec3=>{const a=j/n*PI*2,[u,w]=bend(y);return [sin(a)*r+u,y,cos(a)*r+w]},y=(p[0]+q[0])/2,[u,w]=bend(y)
    b.quad(at(p,i),at(p,i+1),at(q,i+1),at(q,i),tint(y),[u,y,w],(p[2]+q[2])/2)
  }
}
