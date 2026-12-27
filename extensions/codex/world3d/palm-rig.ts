import {Bone,BufferAttribute,Mesh,Skeleton,SkinnedMesh,Vector3,type Material,type Object3D} from 'three'
import type {Motion} from './motion'
import {SHARE,type Palm} from './palm'

const {sin,cos,atan2,round,PI,max,min}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
/** Where the joints are in the file, seen from the front. */
const ELBOW=[13,18.3,3],WRIST=[13,18.5,15.5],KNUCKLE=28,MIDDLE=32.6,ROOT=5.4
/**
 * The export of Eternamax Eternatus is one stiff piece. This gives its hand joints: an elbow, a wrist and two for each of the
 * five fingers, so that it can aim, open and close while the body rests. Anything that does not look like that file is left alone.
 */
export function palmRig(root:Object3D){
  const body=root.getObjectByName('Sphere002')
  if(!(body instanceof Mesh)||body instanceof SkinnedMesh||!body.geometry.index)return
  root.updateMatrixWorld(true)
  const g=body.geometry,n=g.attributes.position.count,p=new Vector3(),spots=new Float32Array(n*3)
  // Pieces that touch belong together. Each one moves as a whole, so no finger can tear.
  const chief=Int32Array.from({length:n},(_,i)=>i),first=new Map<string,number>()
  const find=(i:number)=>{while(chief[i]!==i)i=chief[i]=chief[chief[i]];return i}
  for(let i=0;i<n;i++){
    body.getVertexPosition(i,p).applyMatrix4(body.matrixWorld).toArray(spots,i*3)
    const key=p.toArray().map(v=>round(v*500)).join(),same=first.get(key)
    if(same===undefined)first.set(key,i);else chief[find(i)]=find(same)
  }
  const index=g.index!.array
  for(let i=0;i<index.length;i+=3){chief[find(index[i])]=find(index[i+1]);chief[find(index[i+1])]=find(index[i+2])}
  type Piece={low:number[];high:number[]}
  const pieces=new Map<number,Piece>()
  for(let i=0;i<n;i++){
    const k=find(i);let piece=pieces.get(k);if(!piece)pieces.set(k,piece={low:[1e9,1e9,1e9],high:[-1e9,-1e9,-1e9]})
    for(let a=0;a<3;a++){const v=spots[i*3+a];piece.low[a]=min(piece.low[a],v);piece.high[a]=max(piece.high[a],v)}
  }
  // 0 the body, 1 the forearm, 2 the palm, then two for each finger.
  const joints=new Uint16Array(n*4),weights=new Float32Array(n*4),fingers=new Set<number>()
  for(let i=0;i<n;i++){
    const {low,high}=pieces.get(find(i))!,x=(low[0]+high[0])/2-13,y=(low[1]+high[1])/2-18.7,z=(low[2]+high[2])/2,wide=high[0]-low[0]
    if(z>23&&wide<9&&high[2]-low[2]>1.2&&Math.hypot(x,y)>4){
      const f=((round((atan2(y,x)-PI/2)/(PI*.4))%5)+5)%5
      joints[i*4]=3+f*2+(z>MIDDLE?1:0);weights[i*4]=1;fingers.add(f)
    }else if(wide>25||high[2]<4||low[1]>27)weights[i*4]=1
    else{
      const v=spots[i*3+2],fore=ramp(v,-4,9),hand=ramp(v,13.5,17.5)
      joints.set([0,1,2,0],i*4);weights.set([1-fore,fore*(1-hand),fore*hand,0],i*4)
    }
  }
  if(fingers.size!==5)return
  const bone=(name:string,at:number[],from?:{node:Bone;at:number[]})=>{
    const node=new Bone();node.name=name;node.position.set(at[0]-(from?.at[0]??0),at[1]-(from?.at[1]??0),at[2]-(from?.at[2]??0));(from?.node??root).add(node);return {node,at}
  }
  const still=bone('coil',[0,0,0]),fore=bone('fore',ELBOW,still),palm=bone('palm',WRIST,fore),digits=[0,1,2,3,4].map(i=>{
    const a=PI/2+i*PI*.4,at=(r:number,z:number)=>[13+cos(a)*r,18.7+sin(a)*r,z],low=bone('digit'+i,at(ROOT,KNUCKLE),palm)
    return {low,top:bone('digittip'+i,at(ROOT+.6,MIDDLE),low),axis:new Vector3(-sin(a),cos(a),0)}
  })
  const all=[still,fore,palm,...digits.flatMap(d=>[d.low,d.top])].map(b=>b.node)
  g.setAttribute('skinIndex',new BufferAttribute(joints,4));g.setAttribute('skinWeight',new BufferAttribute(weights,4))
  const skin=new SkinnedMesh(g,body.material as Material)
  skin.name=body.name;skin.position.copy(body.position);skin.quaternion.copy(body.quaternion);skin.scale.copy(body.scale)
  body.parent!.add(skin);body.removeFromParent()
  root.updateMatrixWorld(true);skin.bind(new Skeleton(all))
  return (m:Motion,{yaw,pitch}:Palm)=>{
    const {time:t,charge,release,roar,hurt}=m
    fore.node.rotation.set(-pitch*SHARE,yaw*SHARE,0,'YXZ');palm.node.rotation.set(-pitch*(1-SHARE),yaw*(1-SHARE),0,'YXZ')
    for(const [i,{low,top,axis}] of digits.entries()){
      // Above zero a finger closes over the palm. They close around the light, tremble, and spring open as it leaves.
      const idle=.07*sin(t*.9-i*1.1)+.05*sin(t*.53+i*2),strain=charge*(1-release)*.03*sin(t*31+i*2.3)
      const close=idle*(1-charge)*(1-release)+.34*charge*(1-release)-.42*release-.3*roar+.3*hurt+strain
      low.node.quaternion.setFromAxisAngle(axis,-close);top.node.quaternion.setFromAxisAngle(axis,-close*1.25-.05*sin(t*.9-i*1.1-.7)*(1-charge))
    }
  }
}
