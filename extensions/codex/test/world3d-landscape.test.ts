import {test} from 'node:test'
import assert from 'node:assert/strict'
import {airAt,waterHit,Waterside} from '../world3d/landscape'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {VALLEY} from '../world3d/regions'
import {FrameBudget} from '../world3d/graphics'

test('daybreak mist clears and a storm strengthens the prevailing breeze',()=>{
  const dawn=airAt(115,150,0,false),noon=airAt(150,150,0,false),storm=airAt(115,150,1,false)
  assert.ok(dawn.mist>.95)
  assert.equal(noon.mist,0)
  assert.ok(Math.hypot(storm.x,storm.z)>Math.hypot(dawn.x,dawn.z))
  assert.ok(Math.abs(dawn.x*storm.z-dawn.z*storm.x)<1e-6)
})
test('adaptive keeps high resolution and shadow size across all activity changes',()=>{
  const budget=new FrameBudget('adaptive'),high=new FrameBudget('high').profile
  for(const fps of [60,30,15,12,8,5]){
    budget.update(fps,true)
    assert.deepEqual(budget.profile,{...high,fps})
  }
})
test('real valley water picks, limited effects and expiry',()=>{
  const w=new World(seeded(46),false,[],VALLEY),p=w.place,water=new Waterside()
  w.seasons.choose('summer')
  const [x,z]=p.currents[0]
  const top=new Float32Array([.1,0,0,0,0,0,1,0,0,.1,0,0,-x*.1,-z*.1,0,1])
  const hit=waterHit(w,top,.5,.5)
  assert.ok(hit&&Math.hypot(hit[0]-x,hit[2]-z)<.001)
  assert.ok(p.lanterns.length>0)
  for(let i=0;i<100;i++){water.splash(hit,i);water.light([i,0,i],i)}
  assert.equal(water.lights.size,12)
  assert.equal(water.rings.length,24)
  w.time=150
  water.draw(w,1,()=>false)
  assert.equal(water.lights.size+water.rings.length,0)
})
test('eclipse, moon and cloud previews fade independently',()=>{
  const w=new World(seeded(45),false,[],VALLEY)
  for(const [key,level] of [['eclipse','eclipse'],['bloodmoon','blood'],['clouds','clouds']] as const){
    assert.ok(w.feasts.show(key))
    for(let i=0;i<120;i++)w.feasts.update(w,.1)
    assert.ok(w.feasts[level]>.95)
    assert.ok(w.feasts.eclipse+w.feasts.blood+w.feasts.clouds<1.01)
  }
})
