import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bone,BoxGeometry,Group,Mesh,Object3D,Vector3} from 'three'
import {jointRole,rigMotion,swing} from '../world3d/rig-motion'
import {originRig} from '../world3d/origin-rig'

const rest={time:0,stride:0,pace:0,charge:0,roar:0,bank:0,release:0,hurt:0}
const add=(parent:Object3D,name:string,x=0,y=0,z=0)=>{
  const node=new Bone()
  node.name=name
  node.position.set(x,y,z)
  parent.add(node)
  return node
}
const at=(node:Object3D)=>node.getWorldPosition(new Vector3())
const get=(root:Object3D,name:string)=>root.getObjectByName(name)!

function deer(){
  const root=new Group(),waist=add(root,'Waist',0,4),hips=add(waist,'Hips'),spine=add(waist,'Spine1')
  for(const [side,x] of [['L',.5],['R',-.5]] as const){
    add(add(add(hips,side+'Thigh',x,0,-1),side+'Leg',0,-1.5,-.3),side+'Foot',0,-1.5,.3)
    add(add(add(spine,side+'Arm',x,0,1),side+'ForeArm',0,-1.5,0),side+'Hand',0,-1.5,0)
  }
  add(add(add(spine,'Neck1',0,.5,1.2),'Neck2',0,1,.2),'Head',0,.6,.4)
  add(add(hips,'Tail1',0,.3,-1.2),'Tail2',0,.2,-.6)
  root.updateMatrixWorld(true)
  return root
}

test('joint roles cover each export naming scheme and ignore helpers',()=>{
  const roles:Record<string,string|undefined>={
    LThigh_061:'thigh',L_Calf:'shin',L_UpperArm:'arm',RForeArm_057:'forearm',R_Forearm:'forearm',LHand1:'hand',
    left_leg_01_06:'thigh',left_leg_02_07:'shin',trright_arm_01_032:'arm',right_arm_02_034:'forearm',left_tail_b_03_022:'tail',
    Front_Leg_L_38:'arm',Front_Leg_L001_37:'forearm',Back_Leg_R_57:'thigh',Back_Leg_R002_55:'shin',Back_Foot_R_53:'toe',
    PG_Neck:'neck',Head_30:'head',head_0110:'head',Jaw_045:'jaw',jaw_01_20:'jaw',LowerJaw1:'jaw',UpperJaw:'upperjaw',Mouse_3:'jaw',
    Tail_01:'tail',center_tail_01_029:'tail',Mant001_16:'cloth',L_Wing1:'wing',LFeelerA10:'feeler',
    Front_Leg_IK_L_69:undefined,Hair_IK_60:undefined,Loc_Head_1:undefined,LFingerA1:undefined,pm0873_00_HeadSkin_089:undefined,
    CamTgtHead_46:undefined,Origin_02:undefined,left_upper_eyelid_90:undefined,Object_7:undefined}
  for(const [name,role] of Object.entries(roles))assert.equal(jointRole(name),role,name)
})

test('a strike starts from the current pose, peaks once and settles without a jump',()=>{
  assert.equal(swing(1),0)
  assert.equal(swing(0),0)
  assert.ok(swing(.78)>.999)
  for(let v=1;v>.01;v-=.01)assert.ok(Math.abs(swing(v)-swing(v-.01))<.08)
})

test('a walker moves diagonal legs together, keeps one foot on the ground and returns to rest',()=>{
  const root=deer(),names=['LFoot','RFoot','LHand','RHand']
  const start=names.map(n=>at(get(root,n)))
  const layer=rigMotion('Xerneas',root)!
  assert.ok(layer)
  let opposed=0,widest=0
  for(let i=0;i<60;i++){
    layer.reset()
    layer.apply({...rest,time:i/20,stride:i/20,pace:1},.6)
    root.updateMatrixWorld(true)
    const [lf,rf,lh,rh]=names.map((n,k)=>at(get(root,n)).sub(start[k]))
    assert.ok(Math.abs(Math.min(lf.y,rf.y,lh.y,rh.y))<1e-6)
    widest=Math.max(widest,Math.abs(lf.z-rf.z))
    if(lf.z*rh.z>-.01&&rf.z*lh.z>-.01&&lf.z*rf.z<.01)opposed++
  }
  assert.ok(widest>.7,String(widest))
  assert.ok(opposed>50,String(opposed))
  layer.reset()
  root.updateMatrixWorld(true)
  names.forEach((n,k)=>assert.ok(at(get(root,n)).distanceTo(start[k])<1e-6))
  assert.equal(root.position.y,0)
})

test('each action moves a clear distance and an overlay leaves the resting clip alone',()=>{
  for(const action of ['charge','release','roar','hurt'] as const){
    const root=deer(),layer=rigMotion('Xerneas',root)!,head=at(get(root,'Head'))
    layer.apply({...rest,[action]:.78})
    root.updateMatrixWorld(true)
    assert.ok(at(get(root,'Head')).distanceTo(head)>.12,action)
  }
  const root=deer(),hand=at(get(root,'LHand')),head=at(get(root,'Head'))
  const overlay=rigMotion('Calyrex Shadow Rider',root,true)!
  overlay.apply({...rest,time:3})
  root.updateMatrixWorld(true)
  assert.ok(at(get(root,'Head')).distanceTo(head)<1e-9&&at(get(root,'LHand')).distanceTo(hand)<1e-9)
})

test('wings rise on both sides whatever the joint frames, names or mirroring say',()=>{
  for(const mirror of [1,-1]){
    const root=new Group(),flip=new Group()
    flip.scale.x=mirror
    root.add(flip)
    const spine=add(flip,'Spine1',0,2)
    add(spine,'Head',0,1)
    for(const [side,x] of [['L',1],['R',-1]] as const){
      const arm=add(spine,side+'Arm',x*.4)
      arm.rotation.set(.7,.3*x,1.1)
      const hand=add(arm,side+'Hand')
      root.updateMatrixWorld(true)
      hand.position.copy(arm.worldToLocal(new Vector3(x*mirror*2,2,0)))
    }
    root.updateMatrixWorld(true)
    const layer=rigMotion('Yveltal',root)!
    layer.apply({...rest,charge:1})
    root.updateMatrixWorld(true)
    const [l,r]=['LHand','RHand'].map(n=>at(get(root,n)))
    assert.ok(l.y>2.4&&r.y>2.4,`${mirror}: ${l.y} ${r.y}`)
    assert.ok(Math.abs(l.y-r.y)<.02)
    assert.ok(l.x*r.x<0)
  }
})

test('Hoopa lifts its six arms off the floor and opens the large ring only to attack',()=>{
  const root=new Group(),waist=add(root,'waist_140',0,9.5)
  add(add(waist,'spine_01_113'),'head_97',0,6)
  add(waist,'tail_01_130',0,-2)
  add(waist,'left_leg_01_118',1,-1)
  const ring=add(waist,'feeler_a_01_1',0,-9.5)
  for(const [side,x] of [['left',1],['right',-1]] as const)['a','b','c'].forEach((row,i)=>{
    add(waist,`${side}_arm_${row}_01_${i}`,x*(2+4*i),-9.5,6.5)
    add(waist,`${side}_feeler_${'def'[i]}_01_${i}`,x*(2+4*i),-9.5,9.9)
  })
  root.updateMatrixWorld(true)
  const layer=rigMotion('Hoopa',root)!
  layer.apply(rest)
  root.updateMatrixWorld(true)
  root.traverse(o=>{if(/_(arm|feeler)_[a-f]_01_\d$/.test(o.name)&&o!==ring)assert.ok(at(o).y>5,o.name)})
  const arm=get(root,'left_arm_b_01_1'),wrist=get(root,'left_feeler_e_01_1')
  assert.ok(Math.abs(at(arm).distanceTo(at(wrist))-3.4)<1e-6)
  assert.ok(ring.scale.x<.1)
  layer.reset()
  layer.apply({...rest,release:.78})
  assert.ok(ring.scale.x>1)
})

test('unknown rigs and other Giratina files keep their existing path',()=>{
  const root=new Group()
  add(root,'Bone001')
  assert.equal(rigMotion('Arceus',root),undefined)
  assert.equal(rigMotion('Mewtwo',deer()),undefined)
  const rigid=new Group(),body=new Mesh(new BoxGeometry())
  body.name='Cube_Body_0'
  rigid.add(body)
  assert.equal(originRig('Giratina Origin',rigid),undefined)
  assert.equal(rigid.children[0],body)
  assert.equal(originRig('Arceus',rigid),undefined)
})
