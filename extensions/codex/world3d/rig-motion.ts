import {Bone,Euler,Matrix4,Quaternion,Vector3,type Object3D} from 'three'
import type {Motion} from './motion'
import type {Slot} from '../spark-glb'

type Role='spine'|'neck'|'head'|'jaw'|'upperjaw'|'tail'|'arm'|'forearm'|'hand'|'thigh'|'shin'|'foot'|'toe'|'wing'|'feeler'|'cloth'
type Style={
  kind:'biped'|'quad'|'float'|'wing'|'glide'|'swim'
  /** Lowers arms that the file holds straight out to the sides. */
  drop?:number
  reach?:'cast'|'crush'|'claw'|'slash'
  /** Wings carried by the arm bones of an animal that also walks. */
  flap?:number;tempo?:number
  /** Legs that leave the body sideways swing around the vertical axis. */
  sprawl?:boolean
  rear?:number
  feelers?:'whip'|'fan'|'crest'
  /** How far the wings rise before a strike, and how far the neck follows it down. */
  raise?:number;nod?:number
  /** It runs in the air as it does on the ground. */
  gallops?:boolean
  /** The only clip of the file is a pose for a group picture. The body breathes, looks around and sways on top of it. */
  alive?:boolean
}
const styles:Partial<Record<Slot,Style>>={
  'Mega Mewtwo X':{kind:'biped',drop:1.13,reach:'cast'},
  'Mega Mewtwo Y':{kind:'float',drop:1.13,reach:'cast'},
  'Ho-Oh':{kind:'wing',flap:.36,tempo:2.8},
  'Mega Latias':{kind:'glide'},
  'Mega Latios':{kind:'glide'},
  Groudon:{kind:'biped',reach:'claw'},
  Kyogre:{kind:'swim',flap:.3,tempo:2.1},
  'Deoxys Attack':{kind:'float',feelers:'whip'},
  Arceus:{kind:'quad',rear:.24},
  'Dialga Origin':{kind:'quad',rear:.2,feelers:'fan'},
  'Palkia Origin':{kind:'quad',rear:.26},
  Regigigas:{kind:'biped',drop:.93,reach:'crush'},
  Heatran:{kind:'quad',sprawl:true,rear:.16},
  Hoopa:{kind:'float'},
  Reshiram:{kind:'biped',flap:.17,tempo:1.7,raise:.72},
  Kyurem:{kind:'biped',reach:'claw',nod:.1},
  Xerneas:{kind:'quad',rear:.2},
  Yveltal:{kind:'wing',flap:.36,tempo:2.4},
  Solgaleo:{kind:'quad',rear:.22,gallops:true},
  Lunala:{kind:'wing',flap:.32,tempo:2,raise:.5},
  Necrozma:{kind:'float',reach:'slash'},
  Zacian:{kind:'quad',rear:.24},
  Zamazenta:{kind:'quad',rear:.2},
}
// These exports hold one resting clip. Add steps and actions over it.
const extras:Partial<Record<Slot,Style>>={
  'Deoxys Normal':{kind:'float'},
  'Deoxys Defense':{kind:'float'},
  'Deoxys Speed':{kind:'float'},
  Zekrom:{kind:'biped',reach:'claw',nod:.5},
  'Calyrex Shadow Rider':{kind:'quad',rear:.16},
  Koraidon:{kind:'quad',rear:.18,feelers:'crest',alive:true},
  Miraidon:{kind:'quad',rear:.14,feelers:'crest',alive:true},
  'Koraidon Apex Build':{kind:'biped',reach:'claw',nod:.6,feelers:'crest',alive:true},
  'Miraidon Ultimate Mode':{kind:'float',feelers:'crest',alive:true},
}
const words:Record<string,Role>={upperarm:'arm',arm:'arm',forearm:'forearm',hand:'hand',thigh:'thigh',calf:'shin',leg:'shin',
  foot:'foot',wing:'wing',tail:'tail',feeler:'feeler',hair:'cloth'}

/** Read a joint's role from the naming schemes used by the exports. Unknown names stay still. */
export function jointRole(raw:string):Role|undefined{
  // A 'tr' joint moves the chain; the plain joint beside it only carries skin.
  const name=raw.replace(/^tr(?=left_|right_|center_|spine_|tail_)/,'')
  if(/IK|Skin|mesh|^Loc_|Eye|Finger|_sub_/i.test(name))return
  const dog=/^(Front|Back)_(Leg|Foot)_[LR](\d{3})?(?:_\d+)?$/.exec(name)
  if(dog){
    if(dog[2]==='Foot')return 'toe'
    const n=Number(dog[3]??0)
    return (dog[1]==='Front'?['arm','forearm','hand']:['thigh',undefined,'shin','foot'])[n] as Role|undefined
  }
  const snake=/^(?:left|right)_(arm|leg|foot|hand|tail|wing|feeler)(?:_[a-z])?(?:_(\d\d))?(?:_\d+)?$/.exec(name)
  if(snake){
    const [,word,n]=snake
    return word==='arm'?(n==='02'?'forearm':'arm'):word==='leg'?(n==='02'?'shin':'thigh'):words[word]
  }
  const limb=/^[LR]_?(UpperArm|Fore[Aa]rm|Arm|Hand|Thigh|Calf|Leg|Foot|Wing|Tail|Feeler|Hair)[A-Z]?\d*(?:_\d+)?$/.exec(name)
  if(limb)return words[limb[1].toLowerCase()]
  if(/^(PG_)?Neck/i.test(name))return 'neck'
  if(/^Head(_\d+)?$/i.test(name))return 'head'
  if(/^(LowerJaw1|Jaw1?|jaw_01|Mouse)(_\d+)?$/i.test(name))return 'jaw'
  if(/^UpperJaw(_\d+)?$/.test(name))return 'upperjaw'
  if(/^(Spine|Stomach|Chest)/i.test(name))return 'spine'
  if(/^(center_)?Tail/i.test(name))return 'tail'
  if(/^(Mant|Hair)/.test(name))return 'cloth'
}

const {sin,cos,max,PI}=Math
/** Turn an instant 1 followed by decay into a quick, continuous swing and follow-through. */
export const swing=(v:number)=>{
  const k=v>.78?(1-v)/.22:max(0,v)/.78
  return k*k*(3-2*k)
}

/** Pain sets in quickly, stays as long as it lasts and goes softly. */
export const wince=(v:number)=>{const k=max(0,Math.min(1,v));return 1.7*k*k*(3-2*k)}

/** Where an animal looks when nothing calls: to one side, held for a while, then to another. -1..1, without a jump. */
export const glance=(t:number,seed=0)=>{
  const spot=(k:number)=>{const v=sin(k*127.1+seed*311.7)*43758.5453;return (v-Math.floor(v))*2-1}
  const u=t/3.4,k=Math.floor(u),go=Math.min(1,(u-k)/.42)
  return spot(k-1)+(spot(k)-spot(k-1))*go*go*(3-2*go)
}

type Joint={node:Object3D;frame:Matrix4;flip:number;rest:Quaternion;role:Role;side:number;index:number;length:number}
export type Layer={reset():void;apply(m:Motion,scale?:number):void}

/**
 * Full body motion for rigs that ship without clips. Bends are expressed in model axes
 * (+Y up, +Z forward, +X the animal's left), so arbitrary joint frames give the same pose.
 * With `overlay`, only actions are layered over a clip that already covers resting.
 */
export function rigMotion(slot:Slot,root:Object3D,overlay=false,custom?:Style):Layer|undefined{
  const style=custom??(overlay?extras:styles)[slot]
  if(!style)return
  const joints:Joint[]=[],roles=new Map<Object3D,Joint>()
  const at=(o:Object3D)=>o.getWorldPosition(new Vector3())
  root.traverse(node=>{
    if(!(node instanceof Bone))return
    const role=jointRole(node.name)
    if(!role)return
    let index=0
    for(let p=node.parent;p&&p!==root;p=p.parent){
      const above=roles.get(p)
      if(above?.role!==role)continue
      // The skinning twin sits exactly on its moving parent.
      if(p===node.parent&&at(p).distanceTo(at(node))<1e-5&&p.name.replace(/^tr|_\d+$/g,'')===node.name.replace(/_\d+$/,''))return
      index=above.index+1;break
    }
    // Some exports swap the left and right names, so take the side from the shape.
    let far=at(node).x
    node.traverse(o=>{const x=at(o).x;if(Math.abs(x)>Math.abs(far))far=x})
    // Mirrored exports have a negative scale, which a quaternion alone cannot hold.
    const joint={node,frame:node.matrixWorld.clone().invert(),flip:Math.sign(node.matrixWorld.determinant()),rest:node.quaternion.clone(),role,index,length:1,
      side:Math.abs(far)>1e-4?Math.sign(far):/^(R|right|.*_R)/.test(node.name)?-1:1}
    joints.push(joint);roles.set(node,joint)
  })
  if(joints.length<(slot==='Hoopa'?4:5))return
  for(const j of joints)for(const k of joints)if(j.role===k.role)j.length=max(j.length,k.index+1)

  const {kind}=style,quad=kind==='quad',walks=quad||kind==='biped'
  // The lowest joint of each leg shows how far a step or a crouch would lift the pet off the ground.
  const feet=(walks?joints.filter(j=>['toe','foot',...(quad?['hand']:[])].includes(j.role)):[])
    .filter((j,_,all)=>!all.some(k=>k!==j&&k.node.parent===j.node))
    .map(({node})=>({node,y:at(node).y}))
  const hips=joints.filter(j=>j.role==='thigh').map(j=>at(j.node).y)
  const leg=hips.length&&feet.length?max(.01,hips[0]-Math.min(...feet.map(f=>f.y))):0
  const home=root.position.y
  const q=new Quaternion(),angles=new Euler(),v=new Vector3(),axis=new Vector3()
  const rings=slot==='Hoopa'?hoopaArms(root):undefined

  const bend=(j:Joint,m:Motion,phase:number):[number,number,number]=>{
    const {time:t,bank,roar,charge:up}=m,air=m.air??0,pace=m.pace*(style.gallops?1:1-air)
    const {role,side:s,index:i,length:n}=j
    const hit=swing(m.release),hurt=wince(m.hurt),live=overlay&&!style.alive?0:1,calm=style.alive?(1-up)*(1-hit)*max(0,1-hurt)*(1-pace*.55):0
    const flap=style.flap??0,w=style.tempo??2
    const front=role==='arm'||role==='forearm'||role==='hand'
    // Diagonal pairs move together; two-legged pets swing the opposite arm.
    const step=phase+((s>0)===front?PI:0)
    const go=sin(step)*pace,lift=max(0,cos(step))*pace
    const crouch=walks?.2*up+.13*hurt:0
    let x=0,y=0,z=0
    switch(role){
      case 'spine':
        if(quad){
          if(i===0)x=-(style.rear??0)*roar*.7-.07*up+.05*hit-.06*hurt+.008*sin(t*1.9)*live
        }else if(kind==='biped'||kind==='float'){
          x=(.024*sin(t*1.9)*live-.2*up+.36*hit*(style.nod??1)-.26*hurt-.08*roar)/n
          y=(.09*pace*sin(phase)+(style.reach==='cast'?.34*hit-.18*up:0))/n
          z=.04*sin(t*1.1)*live/n
        }else{x=(-.13*up+.17*hit-.14*hurt)/n;z=-.1*bank/n}
        break
      case 'neck':
        x=(.03*sin(t*1.9-.5)*live+.05*pace*sin(phase*2)-(quad||kind==='wing'?.34:.18)*up+(.42*hit+.26*hurt)*(style.nod??1)-.24*roar)/n
        y=((style.alive?.62*glance(t):.2*sin(t*.7)*(1-up)*live*(1-pace*.6))*(style.alive?calm:1)-.25*bank)/n
        if(style.alive){x+=(.2*glance(t,1)*calm+.05*sin(t*1.9)+.06*pace*sin(phase*2))/n;z=-.1*glance(t-.2)*calm/n}
        break
      case 'head':
        x=.03*sin(t*1.9-1)*live+.2*up-.2*hit+.18*hurt-.1*roar
        y=.1*sin(t*.7-.4)*(1-up)*live
        // The head goes first, the neck follows, and it tilts a little when it is curious.
        if(style.alive){y=.36*glance(t+.22)*calm;x+=.13*glance(t+.2,1)*calm;z=.16*glance(t*.7,2)*calm}
        break
      case 'jaw':x=.08*up+.42*hit+.36*roar+.24*hurt;break
      case 'upperjaw':x=-.05*up-.24*hit-.16*roar;break
      case 'tail':{
        const wag=.26*sin(t*1.9-i*.55)*live+.14*pace*sin(phase-i*.5)
        if(kind==='swim'){x=(.42*sin(t*w*1.6-i*.8)*(.6+.5*pace)-.3*up+.45*hit)/n;y=.3*bank/n}
        else{y=1.5*wag/n;x=(.09*sin(t*1.3-i*.4)*live+.3*up-.34*hit+.22*roar+.22*hurt+(walks?0:.16*pace))/n}
        break
      }
      case 'thigh':
        if(style.sprawl){y=-s*.34*go;z=s*(.3*lift+.7*crouch)}
        else if(walks){
          x=-.36*go-.18*lift-1.05*crouch
          if(kind==='biped')x+=-s*.2*hit
        }else if(kind==='wing')x=.42*pace+.07*sin(t*w+.6)*live+.2*up-.85*hit
        else x=.12*sin(t*1.6+s*.9)*live+.2*pace-.5*up+.3*hit-.3*hurt+.12*roar
        break
      case 'shin':
        if(style.sprawl)z=-s*(.34*lift+.9*crouch)
        else if(walks)x=.62*lift+.1*max(0,-sin(step))*pace+2.1*crouch
        else x=kind==='wing'?.16*pace+.3*hit:.14*live+.3*pace+.6*up-.12*hit+.36*hurt+.1*sin(t*1.6+s*.9-.7)*live
        break
      case 'foot':
        if(style.sprawl)z=-s*(.1*lift-.2*crouch)
        else x=walks?.36*go-.32*lift-1.05*crouch:.2*pace+.4*hit
        break
      case 'arm':case 'forearm':case 'hand':
        if(quad){
          const fold=roar*.5
          if(style.sprawl){
            if(role==='arm'){y=-s*.34*go;z=s*(.3*lift+.7*crouch+.3*fold)}
            else z=-s*(role==='hand'?.1*lift-.2*crouch:.34*lift+.9*crouch)
          }else if(role==='arm')x=-.34*go-.2*lift-crouch-.7*fold-.16*hit
          else if(role==='forearm')x=.6*lift+2*crouch+1.15*fold
          else x=.34*go-.3*lift-crouch+.3*fold
        }else if(flap){
          const amp=flap*(kind==='biped'?.7+.8*up+2.4*air:.72+.4*pace)*live
          const lag=role==='arm'?0:role==='forearm'?.75:1.4,share=role==='arm'?1:role==='forearm'?.72:.5
          z=s*(share*(amp*sin(t*w-lag)+.46*(style.raise??1)*up-.6*hit-.36*hurt)+(role==='arm'?-.12*hurt:0))-.16*bank*share
          y=role==='arm'?-s*(.5*hit-.2*up):s*.14*max(0,cos(t*w-lag))*pace
          if(role==='arm')x=-.09*cos(t*w)*live
        }else if(style.drop){
          const {drop,reach}=style,lead=reach==='crush'?1:s<0?1:.4
          if(role==='arm'){
            z=-s*(drop-(reach==='crush'?1.5:.55)*up-(reach==='crush'?.72:.98)*lead*hit-.5*roar+.045*sin(t*1.9+s*.5)*live)
            y=-s*(.27+(reach==='crush'?1.12:1.3)*lead*hit+.2*up)
            x=-.42*go
          }else if(role==='forearm'){
            y=-s*(.16*live+.12*pace+.5*up-.12*hit+.3*roar)
          }else z=-s*(.12*sin(t*2+s)*live)
        }else if(kind==='glide'){
          if(role==='arm'){y=-s*(.62*hit-.22*up);z=s*(.06*sin(t*2.1)*live+.32*up)}
          else if(role==='forearm')y=-s*(.8*hit+.1*pace*sin(t*2.1)*live)
        }else if(kind==='swim'){/* fins use flap */}
        else if(style.reach){
          const slash=style.reach==='slash'
          if(role==='arm'){
            x=.24*go-(slash?.32:.95)*up-.55*hit-(slash?.3:.9)*roar+(slash?.07*sin(t*1.6+s)*live:0)
            y=-s*(slash?.75:.3)*hit
            z=s*((slash?.5:.22)*up+(slash?.4:.3)*roar+.04*sin(t*1.9)*live-(slash?.2:0)*hit)
          }else if(role==='forearm'||role==='hand')x=-.34*up-.2*hit-.2*roar+.05*sin(t*1.9-.8)*live
        }
        break
      case 'wing':
        // Upright wings on a walker open outward; the gliders' wings hang below the body.
        z=kind==='glide'?s*((i?.6:1)*(.17*sin(t*2.1-i*.7)*(1+.4*pace)*live+.42*up-.4*hit+.26*roar))-.2*bank
          :i?0:-s*(.07*sin(t*1.5)*live+.24*up-.16*hit+.24*roar)
        if(kind==='glide')y=s*.3*hit
        break
      case 'feeler':
        if(style.feelers==='crest'){
          // Long feathers and antennae give way to the wind, a little more towards their tips.
          const k=(.5+.5*i/n)/Math.sqrt(n)
          x=k*(.17*sin(t*1.7-i*.62+s*.4)+.05*sin(t*3.9-i)+.2*pace+.3*air+.22*hurt-.2*up);z=s*k*(.13*sin(t*1.25-i*.55+1)+.14*roar);y=k*(.1*sin(t*1.45-i*.5+s)-.2*bank)
        }else if(style.feelers==='fan'){if(i===0)z=-s*(.035*sin(t*1.5)*live+.16*up-.07*hit+.12*roar);x=i?0:-.1*up}
        else if(style.feelers==='whip'){
          if(i===0){
            z=-s*(.84-.95*up-.55*hit-.5*roar+.065*sin(t*2+s)*live)
            y=-s*(.27+1.15*hit-.75*up+.08*sin(t*2.5)*live)
          }else{
            z=s*(.11*sin(t*3-i*.54+s)*live+.05*up)
            y=s*(.08*cos(t*2.2-i*.48)*live-.07*hit+.06*up+.045*pace)
          }
        }
        break
      case 'cloth':
        x=(.24*sin(t*2.6-i*.7)*(1+pace)*live+.2*pace+.26*hit)/max(3,n)
        y=(.18*sin(t*1.9-i*.55+s)*live)/max(3,n)
    }
    return [x,y,z]
  }
  return {
    reset(){
      for(const j of joints)j.node.quaternion.copy(j.rest)
      root.position.y=home
    },
    apply(m:Motion,scale=1){
      // Match the planted foot to the distance walked, within a lively tempo.
      const tempo=leg?max(2,Math.min(4.6,1.6/(leg*scale*.36))):3
      const phase=m.stride*tempo
      if(overlay&&feet.length){
        // Keep any hop in the clip. Only correct the height that the added steps change.
        root.updateMatrixWorld(true)
        for(const f of feet)f.y=root.worldToLocal(f.node.getWorldPosition(v)).y
      }
      for(const j of joints){
        const {node,frame,flip,rest}=j
        rest.copy(node.quaternion)
        const [x,y,z]=bend(j,m,phase)
        q.setFromEuler(angles.set(x,y,z,'YXZ'))
        axis.set(q.x,q.y,q.z)
        const size=axis.length()
        if(size<1e-9)continue
        axis.transformDirection(frame).multiplyScalar(size*flip)
        node.quaternion.multiply(q.set(axis.x,axis.y,axis.z,q.w))
      }
      rings?.(m)
      if(!feet.length)return
      root.updateMatrixWorld(true)
      let sink=Infinity
      for(const f of feet)sink=Math.min(sink,root.worldToLocal(f.node.getWorldPosition(v)).y-f.y)
      root.position.y=home-sink
    }
  }
}

// The export lays the six arms, their wrist rings and one large ring on the floor.
// Float the arms around the body and open the large ring behind it for an attack.
function hoopaArms(root:Object3D){
  const inverse=new Matrix4()
  const read=(node:Object3D)=>({node,local:node.parent!.getWorldQuaternion(new Quaternion()).invert(),
    axes:node.getWorldQuaternion(new Quaternion()),spot:node.getWorldPosition(new Vector3())})
  const arms:{side:number;row:number;origin:Vector3;parts:ReturnType<typeof read>[]}[]=[]
  const find=(name:RegExp)=>{let found:Object3D|undefined;root.traverse(o=>{if(name.test(o.name))found??=o});return found}
  for(const [side,s] of [['left',1],['right',-1]] as const)for(let row=0;row<3;row++){
    const arm=find(new RegExp('^'+side+'_arm_'+'abc'[row]+'_01(_|$)'))
    if(!arm)return
    const ring=find(new RegExp('^'+side+'_feeler_'+'def'[row]+'_01(_|$)')),parts=[read(arm)]
    if(ring?.parent===arm.parent)parts.push(read(ring!))
    arms.push({side:s,row,origin:parts[0].spot.clone(),parts})
  }
  const portal=find(/^feeler_a_01(_|$)/),full=portal?.scale.clone()
  inverse.copy(arms[0].parts[0].node.parent!.matrixWorld).invert().multiply(root.matrixWorld)
  const spots=[[5.6,7.6,2.6],[7.2,12,.8],[5.8,16.6,-.8]],aims=[[.7,-.42,.62],[.92,.02,.4],[.68,.66,.3]]
  const p=new Vector3(),v=new Vector3(),aim=new Vector3(),ahead=new Vector3(0,0,1),q=new Quaternion()
  return (m:Motion)=>{
    const {time:t,charge,roar}=m,hit=swing(m.release),hurt=wince(m.hurt)
    for(const {side:s,row,origin,parts} of arms){
      const [x,y,z]=spots[row],[a,b,c]=aims[row],float=sin(t*1.7+row*1.3+s*.6)
      // The fists draw back, then punch forward one after another.
      const punch=max(0,Math.min(1,hit*1.5-.12*row))
      p.set(s*(x+.9*charge-2.1*punch+.8*hurt),y+.35*float+.8*roar,z-1.6*charge+3.4*punch-hurt)
      aim.set(s*a*(1-.9*punch),b*(1-.8*punch)+.12*float+.75*roar,c+1.6*punch).normalize()
      q.setFromUnitVectors(ahead,aim)
      for(const {node,local,axes,spot} of parts){
        node.position.copy(v.subVectors(spot,origin).applyQuaternion(q).add(p).applyMatrix4(inverse))
        node.quaternion.copy(local).multiply(q).multiply(axes)
      }
    }
    if(portal){
      portal.position.copy(p.set(0,11.5,-5).applyMatrix4(inverse))
      portal.scale.copy(full!).multiplyScalar(max(.02,Math.min(1,charge+hit)*2.1))
    }
  }
}
