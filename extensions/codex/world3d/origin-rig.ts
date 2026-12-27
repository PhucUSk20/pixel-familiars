import {Bone,BufferAttribute,Mesh,Skeleton,SkinnedMesh,Quaternion,Vector3,Euler,type Object3D} from 'three'
import type {Slot} from '../spark-glb'
import {swing,wince,type Layer} from './rig-motion'
import type {Motion} from './motion'

const {sin,max,min}=Math
// Body center line from the tail to the face, read from the rigid export.
const line=[[-1.15,3,-1.35],[-.75,2.75,-1.8],[-.6,2.05,-1.8],[-.35,1.35,-1.45],[.02,.95,-.8],
  [.48,.82,0],[.85,1.15,.85],[1,1.85,1.38],[1.05,2.6,1.55],[1.15,3.15,1.95],[1.28,3.3,2.5]].map(p=>new Vector3(...p))
const BELLY=5,LINKS=7

/** Split a mesh into pieces that share vertices, joining the copies made for texture seams. */
function pieces(mesh:Mesh){
  const p=mesh.geometry.attributes.position,index=mesh.geometry.index!
  const points:Vector3[]=[],owner=new Int32Array(p.count),parent:number[]=[],known=new Map<string,number>()
  for(let i=0;i<p.count;i++){
    const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
    const key=Math.round(v.x*2000)+','+Math.round(v.y*2000)+','+Math.round(v.z*2000)
    let id=known.get(key)
    if(id===undefined){id=parent.length;known.set(key,id);parent.push(id)}
    points.push(v);owner[i]=id
  }
  const find=(a:number)=>{while(parent[a]!==a)a=parent[a]=parent[parent[a]];return a}
  for(let i=0;i<index.count;i+=3){
    const a=find(owner[index.getX(i)])
    parent[find(owner[index.getX(i+1)])]=a
    parent[find(owner[index.getX(i+2)])]=a
  }
  const groups=new Map<number,number[]>()
  owner.forEach((id,i)=>{const k=find(id);const g=groups.get(k);g?g.push(i):groups.set(k,[i])})
  return {points,groups:[...groups.values()]}
}

/**
 * Giratina's Origin Forme arrives as rigid meshes. Build joints along the body and the six
 * ghost wings in memory, then skin every mesh to them. The stored file does not change.
 */
export function originRig(slot:Slot,root:Object3D):Layer|undefined{
  if(slot!=='Giratina Origin')return
  const meshes:Mesh[]=[]
  root.traverse(o=>{if(o instanceof Mesh)meshes.push(o)})
  const named=(id:string)=>meshes.find(m=>m.name.replace(/\W/g,'')===id)
  const body=named('Cube_Body_0'),wings=named('Cube_Material023_0')
  if(!body||!wings||meshes.some(m=>m instanceof SkinnedMesh||!m.geometry.index))return
  root.updateMatrixWorld(true)
  const parts=new Map(meshes.map(m=>[m,pieces(m)]))
  const arms=parts.get(wings)!.groups.filter(g=>g.length>500)
  if(arms.length!==6)return
  // The curve only fits this export. Leave any other mesh as a rigid pet.
  const probe=new Vector3(),skin=parts.get(body)!.points
  const reach=(v:Vector3)=>{
    let best=Infinity,where=0
    for(let i=0;i<line.length-1;i++){
      const a=line[i],d=probe.subVectors(line[i+1],a),u=max(0,min(1,(v.x-a.x)*d.x+(v.y-a.y)*d.y+(v.z-a.z)*d.z)/d.lengthSq())
      const k=min(1,u),far=Math.hypot(v.x-a.x-d.x*k,v.y-a.y-d.y*k,v.z-a.z-d.z*k)
      if(far<best){best=far;where=i+k}
    }
    return {best,where}
  }
  if(skin.some((v,i)=>i%9===0&&reach(v).best>1.15))return

  const bones:Bone[]=[],spots:Vector3[]=[]
  const bone=(spot:Vector3,parent?:number)=>{
    const b=new Bone()
    b.name='origin-'+bones.length
    b.position.copy(spot)
    if(parent===undefined)root.add(b)
    else{b.position.sub(spots[parent]);bones[parent].add(b)}
    spots.push(spot);bones.push(b)
    return bones.length-1
  }
  const spine:number[]=[]
  spine[BELLY]=bone(line[BELLY])
  for(let i=BELLY-1;i>=0;i--)spine[i]=bone(line[i],spine[i+1])
  for(let i=BELLY+1;i<line.length;i++)spine[i]=bone(line[i],spine[i-1])
  const joints:{bone:Bone;tail:number;head:number;wing:number;link:number;side:number}[]=
    spine.map((id,i)=>({bone:bones[id],tail:max(0,BELLY-i),head:max(0,i-BELLY),wing:-1,link:0,side:0}))
  const chains=arms.map((ids,wing)=>{
    const p=parts.get(wings)!.points
    // Each wing leaves the back at its front end and narrows there.
    const start=ids.reduce((a,b)=>p[b].z>p[a].z?b:a),from=p[start]
    const tip=p[ids.reduce((a,b)=>p[b].distanceTo(from)>p[a].distanceTo(from)?b:a)]
    const along=tip.clone().sub(from),length=along.length()
    along.divideScalar(length)
    const sum=Array.from({length:LINKS+1},()=>new Vector3()),count=Array(LINKS+1).fill(0)
    for(const i of ids){
      const k=Math.round(max(0,min(1,probe.subVectors(p[i],from).dot(along)/length))*LINKS)
      sum[k].add(p[i]);count[k]++
    }
    const centers=sum.map((v,k)=>k===0?from.clone():count[k]?v.divideScalar(count[k]):from.clone().addScaledVector(along,length*k/LINKS))
    let above=spine[Math.round(reach(from).where)]
    const side=tip.x<0?-1:1,links:number[]=[]
    for(let k=0;k<LINKS;k++){
      above=bone(centers[k],above)
      links.push(above)
      joints.push({bone:bones[above],tail:0,head:0,wing,link:k,side})
    }
    return {from,along,length,links,tip}
  })
  root.updateMatrixWorld(true)
  const skeleton=new Skeleton(bones)
  for(const mesh of meshes){
    const {points,groups}=parts.get(mesh)!,n=points.length
    const joint=new Uint16Array(n*4),weight=new Float32Array(n*4)
    const put=(i:number,ids:number[],where:number)=>{
      const k=min(ids.length-1,Math.floor(where)),next=min(ids.length-1,k+1),t=where-k
      joint[i*4]=ids[k];joint[i*4+1]=ids[next]
      weight[i*4]=1-t;weight[i*4+1]=t
    }
    const tips=named('Cube_Material026_0')===mesh
    for(const ids of groups){
      const arm=mesh===wings?arms.findIndex(a=>a.length===ids.length&&a[0]===ids[0]):
        tips?chains.map((c,i)=>[i,c.tip.distanceTo(points[ids[0]])]).sort((a,b)=>a[1]-b[1])[0][0]:-1
      const chain=chains[arm]
      for(const i of ids){
        if(chain)put(i,chain.links,max(0,min(LINKS-1,probe.subVectors(points[i],chain.from).dot(chain.along)/chain.length*LINKS-.5)))
        else put(i,spine,reach(points[i]).where)
      }
    }
    const geometry=mesh.geometry
    geometry.setAttribute('skinIndex',new BufferAttribute(joint,4))
    geometry.setAttribute('skinWeight',new BufferAttribute(weight,4))
    const next=new SkinnedMesh(geometry,mesh.material)
    next.name=mesh.name
    next.position.copy(mesh.position);next.quaternion.copy(mesh.quaternion);next.scale.copy(mesh.scale)
    mesh.parent!.add(next);mesh.removeFromParent()
    next.updateMatrixWorld(true)
    next.bind(skeleton,next.matrixWorld)
  }
  const q=new Quaternion(),e=new Euler()
  return {
    reset(){for(const b of bones)b.quaternion.identity()},
    apply(m:Motion){
      const {time:t,pace,bank,charge:up,roar}=m,hit=swing(m.release),hurt=wince(m.hurt)
      for(const {bone,tail,head,wing,link,side} of joints){
        let x=0,y=0,z=0
        if(wing>=0){
          const wave=t*1.9-link*.62+wing*1.05
          x=.075*sin(wave)*(1+.5*pace)+.05*pace
          y=.06*sin(wave*.8+1)
          // Draw the wings up and back, then stab past the face.
          x+=(link?.045:.26)*up+(link?.13:.8)*hit-(link?.05:.3)*hurt
          y-=side*((link?.03:.24)*up+(link?.05:.4)*hit)
          z=side*(link?.02:.16)*(roar-up)
        }else if(head){
          x=.018*sin(t*1.5-head*.6)-.075*up+.12*hit-.09*hurt-.09*roar
          y=.035*sin(t*1.1-head*.45)*(1-up)-.05*bank
        }else if(tail){
          y=.075*sin(t*1.7-tail*.7)*(1+.6*pace)+.05*bank
          x=.03*sin(t*1.3-tail*.5)+.07*up-.09*hit+.05*hurt
        }
        bone.quaternion.copy(q.setFromEuler(e.set(x,y,z,'YXZ')))
      }
    }
  }
}
