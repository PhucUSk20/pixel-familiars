import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Group,Object3D,Vector3} from 'three'
import {sinnohMotion} from '../world3d/sinnoh-motion'

const rest={time:0,stride:0,pace:0,charge:0,roar:0,bank:0,release:0,hurt:0}
const add=(parent:Object3D,name:string,x=0,y=0,z=0,node:Object3D=new Bone())=>{
  node.name=name
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

test('an unrelated or incomplete named model keeps the generic animation path',()=>{
  const scene=new Group()
  add(scene,'Dialga')
  add(scene,'LHandSub')
  assert.equal(sinnohMotion('Dialga',scene),undefined)
  assert.equal(sinnohMotion('Giratina Origin',scene),undefined)
})

for(const slot of ['Dialga','Palkia','Giratina'] as const){
  test(slot+' restores the stance after walking and casting on separate hip and spine trees',()=>{
    const scene=new Group()
    add(scene,slot)
    const hips=add(scene,'Hips'),spine=add(scene,'Spine1')
    const head=add(spine,'Head',0,2,2)
    add(head,'Jaw',0,0,1)
    add(hips,'Tail1',0,0,-1)
    add(spine,slot==='Dialga'?'LHandSub':slot==='Palkia'?'LArmB':'LFeelerE6')
    for(const side of ['L','R']){
      const thigh=add(hips,side+'Thigh',side==='L'?1:-1)
      thigh.rotateY(.5)
      const leg=add(thigh,side+'Leg',1,-1,0,new Object3D())
      add(leg,side+(slot==='Giratina'?'Foot':'FootSub'),1,0,0)
    }
    const solve=sinnohMotion(slot,scene)
    assert.ok(solve)
    const foot=scene.getObjectByName(slot==='Giratina'?'LFoot':'LFootSub')!
    const pos=(node:Object3D)=>node.getWorldPosition(new Vector3())
    const start=pos(foot),face=head.quaternion.clone()
    assert.ok(start.y<pos(foot.parent!).y)
    for(let i=0;i<80;i++)solve({...rest,time:i/10,stride:i/10,pace:1,release:1})
    assert.ok(start.distanceTo(pos(foot))>.01)
    assert.ok(head.quaternion.angleTo(face)>.01)
    solve(rest)
    assert.ok(start.distanceTo(pos(foot))<1e-6)
    assert.ok(head.quaternion.angleTo(face)<1e-6)
  })
}
