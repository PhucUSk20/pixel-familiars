import {Euler,Quaternion,type Object3D} from 'three'
import type {Slot} from '../spark-glb'
import {jointRole} from './rig-motion'
import {statureOf} from './stature'

const {sin,cos,max,min,PI}=Math
/** Which joints carry a wing, from the shoulder outwards, without `left`/`right` or `L`/`R`. */
type Wing={links:RegExp[]
  /** How far the wing goes up and down, in radians, and how many beats it makes in ten seconds. */
  beat:number;pace:number
  /** How far it is raised in flight, and swept back (+) or forward. */
  lift?:number;sweep?:number}
const wings:Partial<Record<Slot,Wing>>={
  // Reshiram and the great birds already beat theirs in `rig-motion`.
  Zekrom:{links:[/^Feeler1$/,/^Feeler2$/],beat:.52,pace:5},
  'White Kyurem':{links:[/^arm_01$/,/^arm_02$/,/^hand$/],beat:.36,pace:4.6},
  'Black Kyurem':{links:[/^wing_01$/,/^wing_02$/,/^wing_03$/],beat:.34,pace:4.6},
  Giratina:{links:[/^FeelerA1$/,/^FeelerA3$/,/^FeelerA4$/],beat:.5,pace:3.8},
  Palkia:{links:[/^Feeler$/],beat:.42,pace:4.4},
  'Palkia Origin':{links:[/^root_wing$/],beat:.2,pace:4},
  'Necrozma Dawn Wings':{links:[/^wing_01$/,/^wing_02$/],beat:.34,pace:3.8},
  Lunala:{links:[/^Arm$/,/^ForeArm$/],beat:.2,pace:3.2},
  'Mega Latias':{links:[/^Wing1?$/],beat:.2,pace:5},
  'Mega Latios':{links:[/^Wing1?$/],beat:.2,pace:5},
}
/** How the legs hang in flight: back for the hind ones, folded under the chest for the front ones of an animal on four. */
const TRAIL:Partial<Record<NonNullable<ReturnType<typeof jointRole>>,number>>={thigh:.5,shin:.42,foot:.4}
const TUCK={arm:-.3,forearm:.85,hand:.25}
const QUADS=new Set<Slot>(['Dialga','Dialga Origin','Palkia Origin','Giratina','Arceus','Koraidon','Miraidon'])
/** These stand upright on the ground and lean into their flight. */
const LEAN:Partial<Record<Slot,number>>={Zekrom:.34,Reshiram:.22,'White Kyurem':.3,'Black Kyurem':.3,Palkia:.26,Mewtwo:.24,'Mega Mewtwo X':.24,'Koraidon Apex Build':.34}
export const lean=(slot:Slot)=>LEAN[slot]??0
/** Pets whose wings have a beat of their own here. */
export const winged=Object.keys(wings) as Slot[]
const plain=(name:string)=>{
  // `left_arm_01` keeps its number: it tells the upper arm from the forearm.
  const numbered=/^(?:left|right)_(arm|wing)_(\d\d)(?:_\d+)?$/.exec(name)
  return numbered?numbered[1]+'_'+numbered[2]:/^(?:left|right|L|R)_?(.+?)(?:_\d+)?$/.exec(name)?.[1]
}
export type Wingbeat={reset():void;
  /** `air` 0..1: how far it is off the ground. `effort` 0..1: gliding, or climbing with full strokes. */
  apply(time:number,air:number,effort:number):void
  /** How far the stroke lifts the body now, -1..1. */
  heave:number}

/** Beats the wings on top of whatever the body does. Bends are given in the axes of the model, so the frames of the joints do not matter. */
export function wingbeat(slot:Slot,root:Object3D):Wingbeat|undefined{
  const wing=wings[slot],lands=statureOf(slot).habitat==='both',quad=QUADS.has(slot)
  if(!wing&&!lands)return
  root.updateMatrixWorld(true)
  type Joint={node:Object3D;axes:Quaternion;inverse:Quaternion;rest:Quaternion;side:number;link:number;leg:number}
  const joints:Joint[]=[],seen=new Set<string>(),x=(o:Object3D)=>o.matrixWorld.elements[12]
  root.traverse(node=>{
    const name=plain(node.name),link=wing&&name!==undefined?wing.links.findIndex(l=>l.test(name)):-1
    const role=lands&&link<0?jointRole(node.name):undefined,leg=!role?0:quad&&role in TUCK?TUCK[role as keyof typeof TUCK]:TRAIL[role]??0
    if(link<0&&!leg)return
    // The name of a side can be swapped in an export, so its place decides.
    let far=x(node)
    node.traverse(o=>{if(Math.abs(x(o))>Math.abs(far))far=x(o)})
    const side=far<0?-1:1,key=side+':'+link+':'+name
    // A skinning twin sits on its moving parent and goes along with it.
    if(link>=0&&seen.has(key)||role&&joints.some(j=>j.node===node.parent&&j.leg===leg))return
    seen.add(key)
    const axes=node.getWorldQuaternion(new Quaternion())
    joints.push({node,axes,inverse:axes.clone().invert(),rest:node.quaternion.clone(),side,link,leg})
  })
  if(!joints.length)return
  const q=new Quaternion(),e=new Euler(),{beat,pace,lift=0,sweep=0}=wing??{beat:0,pace:4},w=pace/10*PI*2
  let applied=false
  const self:Wingbeat={
    heave:0,
    reset(){if(applied)for(const j of joints)j.node.quaternion.copy(j.rest);applied=false},
    apply(time,air,effort){
      self.heave=0
      if(air<.001)return
      applied=true
      const open=air*air*(3-2*air),power=open*(.42+.58*effort)
      for(const [i,{node,axes,inverse,rest,side,link,leg}] of joints.entries()){
        rest.copy(node.quaternion)
        if(leg){
          e.set(open*(leg+.05*sin(time*1.6+i*.8)),0,0,'YXZ')
          node.quaternion.multiply(inverse).multiply(q.setFromEuler(e)).multiply(axes);continue
        }
        // The tip follows the shoulder, and the stroke down is quicker than the one up.
        const p=time*w-link*.62,share=[1,.62,.42][link]??.3,wave=sin(p)+.2*sin(2*p)
        e.set(-.16*beat*cos(p)*share*power,-side*sweep*open*share,side*(lift*open*share+beat*wave*share*power),'YXZ')
        node.quaternion.multiply(inverse).multiply(q.setFromEuler(e)).multiply(axes)
      }
      self.heave=beat?-cos(time*w)*power*min(1,max(0,air)):0
    },
  }
  return self
}
