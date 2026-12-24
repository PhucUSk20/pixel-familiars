import {Bone,Matrix4,Quaternion,SkinnedMesh,Vector3,type Object3D} from 'three'
import type {Creature} from './world'

type Link={bone:Bone;axes:Quaternion;rest:Vector3;s:number;next:number;front:boolean}
type Ribbon={parent:Object3D;offset:Vector3;links:{bone:Bone;axes:Quaternion;length:number}[];points:Vector3[];side:number;tail:boolean}

/**
 * Some exports lose the offsets of joints on the right side, so an arm or whisker hangs on one
 * point as a stiff board. Give those joints the mirrored places of their left twins, and bind
 * the skin to them again. Only the copy in memory changes.
 */
function mend(root:Object3D,parts:Map<string,Bone>){
  const at=(o:Object3D)=>o.getWorldPosition(new Vector3()),old=new Map<Bone,Matrix4>()
  for(const [name,bone] of parts){
    const twin=name[0]==='R'?parts.get('L'+name.slice(1)):undefined
    if(!twin||bone.position.lengthSq()>1e-8||twin.position.lengthSq()<1e-4)continue
    old.set(bone,bone.matrixWorld.clone())
  }
  for(const bone of old.keys()){
    const twin=parts.get('L'+[...parts].find(([,b])=>b===bone)![0].slice(1))!,to=at(twin)
    bone.parent!.updateWorldMatrix(true,false)
    bone.position.copy(bone.parent!.worldToLocal(to.setX(-to.x)))
    bone.updateMatrixWorld(true)
  }
  // All pieces of a model may share one list of bind matrices.
  const done=new Set<Matrix4[]>()
  if(old.size)root.traverse(o=>{
    if(!(o instanceof SkinnedMesh)||done.has(o.skeleton.boneInverses))return
    done.add(o.skeleton.boneInverses)
    o.skeleton.bones.forEach((bone,i)=>{
      const was=old.get(bone)
      if(was)o.skeleton.boneInverses[i]=bone.matrixWorld.clone().invert().multiply(was).multiply(o.skeleton.boneInverses[i])
    })
  })
}

/** Lays the spine and the long whiskers of a Rayquaza model along the flying body of its creature. */
export function serpentMotion(root:Object3D){
  const parts=new Map<string,Bone>()
  root.traverse(o=>{
    if(!(o instanceof Bone))return
    const name=o.name.replace(/_\d+$/,'').replace(/(Tail)0(\d)/,'$1$2')
    if(!parts.has(name))parts.set(name,o)
  })
  mend(root,parts)
  const waist=parts.get('Waist'),head=parts.get('Head')
  if(!waist?.parent||!head||!parts.has('Tail1')||!parts.has('Spine1'))return
  const place=(o:Object3D)=>o.getWorldPosition(new Vector3()),turnOf=(o:Object3D)=>o.getWorldQuaternion(new Quaternion())
  const tails=[...parts].filter(([n])=>/^Tail\d+$/.test(n)).sort((a,b)=>Number(a[0].slice(4))-Number(b[0].slice(4))).map(([,b])=>b)
  const forward=[waist,...['Spine1','Spine2','Spine3','Neck1','Neck2','Neck3','Head'].flatMap(n=>parts.get(n)??[])]
  // The body runs from the snout to the tip of the tail. Everything that hangs on a whisker joint is left out.
  let front=-Infinity,end=Infinity
  const point=new Vector3()
  root.traverse(o=>{
    if(!(o instanceof SkinnedMesh))return
    const {position,skinIndex,skinWeight}=o.geometry.attributes
    for(let i=0;i<position.count;i++){
      let best=0
      for(let k=1;k<4;k++)if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,best))best=k
      if(/Feeler/.test(o.skeleton.bones[skinIndex.getComponent(i,best)]?.name??''))continue
      const {z}=o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld)
      front=Math.max(front,z);end=Math.min(end,z)
    }
  })
  const length=front-end
  if(!(length>0&&Number.isFinite(length)))return
  const where=(o:Object3D)=>(front-place(o).z)/length
  const chain:Link[]=[
    ...forward.map((bone,i)=>({bone,axes:turnOf(bone),rest:place(bone),s:where(bone),next:i+1<forward.length?where(forward[i+1]):0,front:true})),
    ...['Hips'].flatMap(n=>parts.get(n)??[]).map(bone=>({bone,axes:turnOf(bone),rest:place(bone),s:where(bone),next:where(tails[0]),front:false})),
    ...tails.map((bone,i)=>({bone,axes:turnOf(bone),rest:place(bone),s:where(bone),next:i+1<tails.length?where(tails[i+1]):1,front:false})),
  ]
  // Two joints may share a spot. Give those the direction of the whole stretch.
  for(const l of chain)if(Math.abs(l.next-l.s)<.012)l.next=l.s+(l.front?-.05:.05)
  const base=turnOf(waist.parent),toBase=waist.parent.matrixWorld.clone().invert()
  const ribbons:Ribbon[]=[]
  for(const side of ['L','R'])for(const kind of 'ABC'){
    const list=[...parts].filter(([n])=>new RegExp('^'+side+'Feeler'+kind+'\\d+$').test(n)).sort((a,b)=>Number(a[0].slice(8))-Number(b[0].slice(8))).map(([,b])=>b)
    // The first joint of a whisker can lead sideways out of the cheek. The free part starts where it turns back.
    const from=list.findIndex((b,i)=>{const n=list[i+1];if(!n)return false;const d=place(n).sub(place(b));return d.length()>.05&&-d.z>d.length()*.9})
    if(from<0||list.length-from<3)continue
    const parent=kind==='C'?list[from].parent!:head
    ribbons.push({parent,offset:place(list[from]).sub(place(parent)),points:[],side:side==='L'?1:-1,tail:kind==='C',
      links:list.slice(from).map((bone,i,all)=>({bone,axes:turnOf(bone),length:all[i+1]?place(all[i+1]).distanceTo(place(bone)):0}))})
  }
  const x=new Vector3(),y=new Vector3(),z=new Vector3(),basis=new Matrix4(),p=new Vector3(),q=new Quaternion()
  const face=(dir:Vector3,up:Vector3)=>{
    z.copy(dir).normalize();x.crossVectors(up,z)
    if(x.lengthSq()<1e-8)x.set(1,0,0)
    x.normalize();y.crossVectors(z,x)
    return new Quaternion().setFromRotationMatrix(basis.makeBasis(x,y,z))
  }
  const turned=new Map<Object3D,Quaternion>()
  const set=(bone:Bone,world:Quaternion)=>{
    // Whatever stands between two driven joints keeps its own rest turn.
    let parent=bone.parent!
    const between=new Quaternion()
    while(!turned.has(parent)&&parent!==waist.parent){between.premultiply(parent.quaternion);parent=parent.parent!}
    q.copy(turned.get(parent)??base).multiply(between)
    bone.quaternion.copy(q.invert().multiply(world))
    turned.set(bone,world)
  }
  let before=0
  return {length,pose(c:Creature,time:number,scale:number){
    const body=c.serpent!,dt=Math.max(0,Math.min(.1,time-before))
    before=time;turned.clear()
    const local=(v:ArrayLike<number>)=>new Vector3(v[0],v[1],v[2]).sub(p.set(...c.origin)).divideScalar(scale)
    const frames=new Map<Object3D,{at:Vector3;turn:Quaternion}>()
    for(const l of chain){
      const a=local(body.at(l.s)),b=local(body.at(l.next)),dir=l.front?b.clone().sub(a):a.clone().sub(b)
      const turn=face(dir,new Vector3(...body.up(l.s)))
      if(l.bone===waist)waist.position.copy(a).applyMatrix4(toBase)
      frames.set(l.bone,{at:a,turn})
      set(l.bone,turn.clone().multiply(l.axes))
    }
    for(const r of ribbons){
      const hold=frames.get(r.parent)
      if(!hold)continue
      const start=r.offset.clone().applyQuaternion(hold.turn).add(hold.at).multiplyScalar(scale).add(p.set(...c.origin))
      const back=new Vector3(0,0,-1).applyQuaternion(hold.turn),up=new Vector3(0,1,0).applyQuaternion(hold.turn),side=new Vector3(1,0,0).applyQuaternion(hold.turn)
      if(!r.points.length||r.points[0].distanceTo(start)>c.length*.5){
        let d=0
        r.points=r.links.map(l=>{const v=start.clone().addScaledVector(back,d);d+=l.length*scale;return v})
      }
      // Whiskers are dragged through the air, stream backwards and ripple towards their tips.
      r.points[0].copy(start)
      let way=back.clone(),from=start.clone()
      const shown=start.clone()
      for(const [i,l] of r.links.entries()){
        const k=i/r.links.length
        if(i+1<r.links.length&&l.length>.01){
          const pull=r.points[i+1].clone().sub(from).normalize().lerp(back,Math.min(1,dt*(2.6-1.8*k)+(i?0:.25))).normalize()
          from=from.clone().addScaledVector(pull,l.length*scale)
          r.points[i+1].copy(from)
          way=pull.clone().addScaledVector(side,(.1+.3*k)*Math.sin(time*4.2-i*.62+r.side)).addScaledVector(up,(.08+.2*k)*Math.sin(time*3.1-i*.5+r.side*2)).normalize()
          shown.addScaledVector(way,l.length*scale)
        }else if(i+1<r.links.length)r.points[i+1].copy(from)
        set(l.bone,face(way.clone().negate(),up).multiply(l.axes))
      }
    }
  }}
}
