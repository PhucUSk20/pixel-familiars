import {Euler,Quaternion,type Object3D} from 'three'
import type {Motion} from './motion'
import type {Slot} from '../spark-glb'

// Layer joint bends over a decoded pose in model space. Remove the previous
// layer before the mixer runs, including on tracks that held a constant key.
export function visitorMotion(slot:Slot,root:Object3D,stepped=false){
  const mewtwo=slot.startsWith('Mega Mewtwo'),deoxys=slot.startsWith('Deoxys')
  const wing=['Ho-Oh','Yveltal','Lunala','Kyogre','Reshiram'].includes(slot)
  const quadruped=['Groudon','Solgaleo','Xerneas','Heatran','Arceus'].includes(slot)
  const glide=slot==='Mega Latias'||slot==='Mega Latios'
  const paldea=!stepped&&(slot==='Koraidon'||slot==='Miraidon')
  const joints:{node:Object3D;axes:Quaternion;inverse:Quaternion;rest:Quaternion;role:string;side:number;index:number}[]=[]
  root.traverse(node=>{
    const m=/^(tr)?([LR])?_?(UpperArm|Arm|Wing|Feeler[AB]?|Thigh|Tail)(\d*)(?:_\d+)?$/.exec(node.name)
    const leg=paldea&&/^(left|right)_(leg|arm)_01_\d+$/.exec(node.name)
    if(!m&&!leg)return
    const role=leg?leg[2]:m![3],index=leg?0:Number(m![4])
    const side=(leg?leg[1]==='left':m![2]==='L')?1:-1
    if(!(leg||mewtwo&&role==='UpperArm'||glide&&role==='Wing'||
      (wing||quadruped||slot==='Regigigas')&&role==='Arm'||
      deoxys&&slot!=='Deoxys Defense'&&(role==='Arm'||role.startsWith('Feeler')&&index>0&&
        (slot!=='Deoxys Normal'||m![1]))))return
    const axes=node.getWorldQuaternion(new Quaternion())
    joints.push({node,axes,inverse:axes.clone().invert(),rest:node.quaternion.clone(),role,index,side})
  })
  if(!joints.length)return
  const q=new Quaternion(),angles=new Euler()
  return {
    reset(){for(const j of joints)j.node.quaternion.copy(j.rest)},
    apply(m:Motion){
      const {time:t,release,charge,pace,stride}=m
      for(const {node,axes,inverse,rest,role,index,side} of joints){
        rest.copy(node.quaternion)
        let x=0,y=0,z=0
        if(wing||glide){
          const flap=Math.sin(t*(glide?2.1:2.8))
          z=side*((glide?.11:slot==='Reshiram'?.15:.32)*flap+.21*charge-.19*release)
        }else if(quadruped||paldea){
          x=side*.23*pace*Math.sin(4*stride)*(role==='leg'?-1:1)
        }else if(index<=1){
          z=-side*((mewtwo?1.13:deoxys?.84:.93)-.39*release+.065*Math.sin(t*2+side))
          y=-side*(.27+.72*release+.08*Math.sin(t*2.5))
        }else{
          z=side*.11*Math.sin(t*3-index*.54+side)
          y=side*.08*Math.cos(t*2.2-index*.48)
        }
        node.quaternion.multiply(inverse).multiply(q.setFromEuler(angles.set(x,y,z,'YXZ'))).multiply(axes)
      }
    }
  }
}
