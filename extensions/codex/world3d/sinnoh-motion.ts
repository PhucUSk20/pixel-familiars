import {Euler,Quaternion,Vector3,type Object3D} from 'three'
import type {Slot} from '../spark-glb'
import type {Motion} from './motion'

// Original exports have two independent roots, arbitrary joint frames and
// widely splayed limbs. Express poses relative to the original model axes,
// then solve each local quaternion relative to its already posed parent.
export function sinnohMotion(slot:Slot,root:Object3D){
  const dial=slot==='Dialga',palk=slot==='Palkia',gira=slot==='Giratina'
  const marker=dial?'LHandSub':palk?'LArmB':gira?'LFeelerE6':''
  if(!marker||!root.getObjectByName(slot)||!root.getObjectByName(marker))return
  const links=new Map<string,{bone:Object3D;bind:Quaternion;inverse:Quaternion;delta:Quaternion}>()
  root.traverse(o=>{
    // The leg and forearm pivots may be unweighted nodes between two bones.
    if(o!==root&&o.name&&o.name!==slot)links.set(o.name,{bone:o,bind:o.quaternion.clone(),
      inverse:o.parent!.getWorldQuaternion(new Quaternion()).invert(),delta:new Quaternion()})
  })
  const expected=['Hips','Spine1','Head','LThigh','RThigh','LLeg','RLeg','Tail1']
  if(!expected.every(name=>links.has(name))||links.get('Jaw')?.bone.parent?.name!=='Head')return
  const euler=new Euler(),v=new Vector3(),target=new Vector3(),rotation=new Quaternion()
  const aim=(name:string,next:string,x:number,y:number,z:number)=>{
    const a=links.get(name)?.bone,b=root.getObjectByName(next)
    if(!a||!b)return new Quaternion()
    b.getWorldPosition(v).sub(a.getWorldPosition(target)).normalize()
    return new Quaternion().setFromUnitVectors(v,target.set(x,y,z).normalize())
  }
  const base=new Map<string,Quaternion>()
  for(const s of [1,-1]){
    const p=s===1?'L':'R'
    const point=(a:string,b:string,x:number,y:number,z:number)=>base.set(p+a,aim(p+a,p+b,s*x,y,z))
    if(dial){
      point('Thigh','Leg',.84,-1.78,-.78)
      point('Leg','FootSub',.21,-2.3,.08)
      point('Arm','ForeArm',.75,-1.82,s>0?.23:.69)
      point('ForeArm','HandSub',.095,-2.05,s>0?.013:.23)
    }else if(palk){
      point('Thigh','Leg',.81,-1.48,s>0?.89:1.46)
      point('Leg','FootSub',.16,-1.28,s>0?-1.37:-.87)
      point('FootSub','Toe',.17,-1.095,.91)
      point('ArmA','ForeArm',.43,-1.79,s>0?-.03:.81)
      point('ForeArm','Hand',.04,-.23,2.02)
    }else{
      for(const suffix of ['','2','3']){
        point('Thigh'+suffix,'Leg'+suffix,.29,-1.78,suffix==='3'?-.32:.24)
        point('Leg'+suffix,'Foot'+suffix,.08,-.98,-.1)
      }
    }
  }
  const tailBend=[0,.09,.348,.74,1.29,1.99,2.43]
  function pose(m:Motion){
    const {time:t,charge,roar,release,hurt}=m,pace=m.pace*(1-(m.air??0))
    const phase=m.stride*(palk?3.72:gira?4.54:3.27)
    const breath=Math.sin(t*(dial?1.99:gira?1.78:2.37))
    const bow=.13*charge-.21*release-.065*roar+.112*hurt
    const look=.128*Math.sin(t*1.24)*(1-charge)
    const q=(x=0,y=0,z=0)=>rotation.setFromEuler(euler.set(x,y,z,'YXZ'))
    for(const [name,link] of links){
      const {bone,bind,inverse,delta}=link
      const parent=links.get(bone.parent!.name)?.delta
      const side=name.startsWith('L')?1:-1
      const role=name.slice(1)
      const step=phase+(side===1?0:Math.PI)+(role.endsWith('2')||role.includes('Arm')?Math.PI:0)
      const reach=Math.sin(step)*pace,lift=Math.max(0,Math.cos(step))*pace
      const neutral=base.get(name)
      if(neutral){
        let x=0,y=0,z=0
        if(role.startsWith('Thigh')||dial&&role==='Arm'){
          x=-.16*reach-(palk?.15:.24)*lift
        }else if(role.startsWith('Leg')||dial&&role==='ForeArm'){
          x=-.15*reach+(palk?.21:.33)*lift
        }else if(role==='FootSub'){x=.106*lift;z=-side*.12}
        else if(role==='ArmA'){
          x=.147*reach+.12*charge-.89*release+.037*breath
          z=side*(.08+.23*release)
        }else if(role==='ForeArm'){
          x=(side>0?.096:.204)+.115*reach-.32*charge-.41*release+.042*breath
          y=-side*(.101+.39*release)
        }
        delta.copy(q(x,y,z)).multiply(neutral)
      }else if(name==='Head'){
        delta.copy(q((palk?.692:dial?.035:.029)+bow+.043*breath+.04*pace*Math.sin(phase),
          look,.103*roar))
      }else if(name==='Jaw'){
        delta.copy(q((palk?-.12:0)+.48*release+.21*roar+.13*charge)).multiply(parent!)
      }else if(/^Neck[1-4]$/.test(name)){
        const n=Number(name.slice(-1))
        delta.copy(q((palk?.335:dial?.028:.033)+bow*.68+breath*.022,look*n*.176))
      }else if(name==='Spine1'||name==='Spine2'){
        delta.copy(q((palk?.28:0)+.014*breath+bow*(gira?.13:.4),.04*pace*Math.sin(phase)))
      }else if(/^Tail[1-6]$/.test(name)){
        const i=Number(name.slice(4))
        const curl=palk?tailBend[i]:dial?.24+.085*i:.076
        delta.copy(q(curl+.072*Math.sin(t*2.1-i*.56),.052*i*Math.sin(t*1.75-i*.47)+m.bank*.31))
      }else if(gira&&role==='FeelerA1'){
        delta.copy(q(-.016+.093*breath,-side*(1.04+.125*Math.sin(t*2.21)+.256*release-.182*charge),-.28*side))
      }else if(gira&&/^FeelerA[3-5]$/.test(role)&&parent){
        const delay=Number(role.slice(-1))*.47
        delta.copy(q(.068*Math.sin(2.21*t-delay),-side*.065*Math.sin(2.21*t-delay+.6))).multiply(parent)
      }else if(palk&&role==='Feeler'){
        delta.copy(q(.294+.028*breath+.115*charge,-side*.112))
      }else if(parent)delta.copy(parent)
      else delta.identity()
      if(!neutral&&parent&&delta.equals(parent)){bone.quaternion.copy(bind);continue}
      const local=bone.quaternion.copy(inverse)
      if(parent)local.multiply(rotation.copy(parent).invert())
      local.multiply(delta).multiply(rotation.copy(inverse).invert()).multiply(bind)
    }
  }
  pose({time:0,stride:0,pace:0,bank:0,roar:0,release:0,charge:0,hurt:0})
  root.updateMatrixWorld(true)
  return pose
}
