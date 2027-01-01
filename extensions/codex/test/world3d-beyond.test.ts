import {ancients} from '../world3d/ancient'
import {ruins} from '../world3d/ruins'
import {DAWN,Sanctuary} from '../world3d/mystery'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {Highlands,local} from '../world3d/highlands'
import {sculpt} from '../world3d/colossus-body'
import {assemble,asleep,placed} from '../world3d/colossus-pose'
import {Colossus,distance} from '../world3d/colossus'
import {signs} from '../world3d/signs'
import {REST} from '../world3d/hero'
import {OPENING} from '../world3d/place'
const setup=()=>new World(seeded(12),false,ARENA.members.slice(0,5),VALLEY)
test('walk from the landing into the vault, stay on the moving shoulder and jump off',()=>{
  const w=setup(),h=w.hero,pose=placed(),work=sculpt()
  let s=work.next();while(!s.done)s=work.next()
  const [p,n,,k]=s.value.attributes().attributes
  const rest=asleep(OPENING,distance(w.place.radius))
  assemble(rest,pose)
  h.range=new Highlands(p.data as Float32Array,n.data as Int8Array,k.data as Uint8Array,pose)
  h.exploring=true
  h.guide()
  const where=()=>local(pose.parts,49,[h.x,h.y,h.z])
  for(let i=0;i<620;i++)h.update(w,1/30)
  assert.equal(h.aboard,49)
  for(let i=0;i<166;i++)h.update(w,1/30,{...REST,ahead:1},OPENING)
  for(let i=0;i<15;i++)h.update(w,1/30)
  const before=where()
  assert.ok(h.range.inside(h.eyes)&&before[2]<-1)
  for(let i=0;i<=180;i++){
    assemble({...rest,sunk:13-i*.1,twist:i*.002,sway:-i*.0016},pose)
    h.update(w,1/30)
    assert.equal(h.aboard,49)
  }
  assert.ok(Math.hypot(...where().map((x,i)=>x-before[i]))<.15)
  h.update(w,1/30,{...REST,lift:true})
  assert.equal(h.aboard,undefined)
})
test('a rider uses the mounted form, observes recovery and seals an eclipsed Ancient',()=>{
  const w=setup(),h=w.hero,c=w.creatures.find(c=>!h.mount(w,c))!
  assert.ok(c)
  h.update(w,2);h.exploring=true
  const g=w.colossus=new Colossus(OPENING,w.place.radius,w.random,true)
  g.t=50;g.update(w,.03)
  const sky=signs(()=>w,()=>{})
  assert.equal(sky.call('totality'),'begins')
  assert.equal(sky.call('bloodmoon'),'busy')
  const [x,y,z]=g.placed.eye
  h.x=x;h.y=y-1.184;h.z=z+8
  g.update(w,.03);assert.ok(g.watching)
  for(let i=0;i<2;i++){
    const name=w.mounted.cast(w,0,0,0)
    assert.ok(name.includes(c.species.moves[0]),name)
    assert.match(w.mounted.cast(w,0,0,0),/Recovering/)
    w.mounted.update(w,10)
    assert.ok(w.mounted.burst)
    w.time+=10
  }
  assert.equal(g.seals,2)
  assert.ok(g.t>98)
})
test('the vault can join the shrine and the World Tree without taking its guests',()=>{
  const w=setup(),giants=ancients(()=>w,()=>({yaw:OPENING,wide:false}),()=>{})
  w.sanctuary=new Sanctuary(DAWN,0)
  assert.equal(giants.call(),false)
  assert.ok(giants.call(true))
  const g=w.colossus!,woods=ruins(()=>w,()=>{})
  assert.equal(woods.call('tomb'),'busy')
  assert.equal(woods.call('tree'),'begins')
  assert.equal(signs(()=>w,()=>{}).call('totality'),'busy')
  assert.equal(g.required(w),3)
  w.ruin!.t=21;g.t=48
  for(let n=0;n<8;n++)w.advance(100)
  assert.equal(g.required(w),2)
  w.sanctuary.seals=1
  assert.equal(g.required(w),1)
  g.answer(w,g.placed.eye)
  w.advance(100)
  assert.equal(g.act,'sink')
  assert.equal(w.social.suspended.size,0)
})
