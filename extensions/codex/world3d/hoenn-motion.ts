import {Bone,Euler,Quaternion,type Object3D} from 'three'
import type {Motion} from './motion'
import type {Slot} from '../spark-glb'

// Convert a bend in model coordinates to the joint's bind frame. Tail bends
// accumulate down the chain, while each new frame starts from the rest pose.
export function hoennMotion(slot:Slot,root:Object3D){
  const ray=slot==='Mega Rayquaza'||slot==='Rayquaza',whale=slot==='Primal Kyogre'
  const code=ray?'0384':whale?'0382':slot==='Primal Groudon'?'0383':''
  if(!code||slot!=='Rayquaza'&&!root.getObjectByName('pm'+code+'_51_00_prefab_01')&&!root.getObjectByName('pm'+code+'_51_00_prefab_00'))return
  const joints:{bone:Bone;rest:Quaternion;axes:Quaternion;inverse:Quaternion;role:string;i:number;side:number}[]=[]
  root.traverse(bone=>{
    if(!(bone instanceof Bone))return
    const match=/^([LR]?)(Tail|Head|Neck|Jaw|Arm|ForeArm|Thigh|Leg|Feeler[ABC])(\d*)(?:_\d+)?$/.exec(bone.name)
    if(!match)return
    const axes=bone.getWorldQuaternion(new Quaternion())
    joints.push({bone,rest:bone.quaternion.clone(),axes,inverse:axes.clone().invert(),
      side:match[1]==='L'?1:-1,role:match[2],i:Number(match[3])})
  })
  if(!joints.length)return
  const turn=new Quaternion(),angles=new Euler()
  const solve=({time:t,pace,stride,charge,release,roar,bank}:Motion)=>{
    const wave=Math.sin(2.8*t),open=.45*release+.32*roar+.12*charge
    for(const {bone,rest,axes,inverse,role,i,side} of joints){
      let x=0,y=0,z=0
      if(role==='Tail'){
        const sweep=Math.sin(t*2.25-i*.55)
        if(ray){
          x=-.35*Math.cos(.57*i)+.075*sweep
          y=-.06+.065*Math.sin(2*t-i*.51)+.04*bank
        }else if(whale)x=.14*sweep
        else y=.09*sweep+.11*bank
      }else if(role==='Head'){
        x=.08*wave+.14*charge-.23*release
        y=.12*Math.sin(t*1.4)
      }else if(role==='Jaw')x=open
      else if(role==='Neck')x=(ray?-.15:.015*wave)+.042*charge-.07*release
      else if(role==='Arm'||role==='ForeArm'){
        if(whale)z=side*((role==='Arm'?.32:.18)*Math.sin(t*2.65-(role==='Arm'?0:.9))+.31*charge-.32*release)
        else x=-.28+.15*side*Math.sin(stride*4)*pace-.81*release-.21*roar
      }else if(role==='Thigh'||role==='Leg'){
        x=side*.24*pace*Math.sin(stride*4+(role==='Leg'?.7:0))*(role==='Leg'?-.65:1)
      }else if(ray){
        x=.022*Math.sin(2*t-i*.25)
        y=side*(.017+.021*Math.sin(1.7*t-i*.31))
      }
      turn.setFromEuler(angles.set(x,y,z))
      bone.quaternion.copy(rest).multiply(inverse).multiply(turn).multiply(axes)
    }
  }
  solve({time:0,pace:0,stride:0,bank:0,charge:0,release:0,roar:0,hurt:0})
  root.updateMatrixWorld(true)
  return solve
}
