import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DAWN,MOON,passage,Sanctuary,altarPoint,raising} from '../world3d/mystery'
import {VALLEY,placeOf} from '../world3d/regions'
test('the temple lights have separate local windows with an exclusive closing time',()=>{
  const at=(h:number,m:number)=>passage(new Date(2026,11,27,h,m))
  for(const [h,id] of [[5,DAWN],[21,MOON]]){
    assert.equal(at(h,29),undefined)
    assert.equal(at(h,30),id)
    assert.equal(at(h,49),id)
    assert.equal(at(h,50),undefined)
  }
  assert.equal(at(12,30),undefined)
})

test('the shrine floats above the central lake without adding land',()=>{
  const place=placeOf(VALLEY)
  const [x,y,z]=altarPoint(0,-1.8,0)
  assert.equal(place.isles.length,2)
  assert.equal(place.wet(x,z),true)
  assert.ok(y>place.surface(x,z)+2)
})

test('three distinct beats open the seals and a missed beat keeps progress',()=>{
  const site=new Sanctuary(MOON,0)
  assert.ok(!site.strike(2,false))
  assert.ok(site.strike(7,false))
  assert.ok(!site.strike(7.1,false))
  assert.ok(!site.strike(8.4,false))
  assert.equal(site.seals,1)
  assert.ok(site.strike(9.4,false))
  assert.ok(site.strike(11.9,false))
  assert.equal(site.blessing(15),1)
  assert.ok(!site.strike(14.2,false))
  assert.equal(site.blessing(45),0)
  const calm=new Sanctuary(DAWN,0)
  for(let i=0;i<3;i++)assert.ok(calm.strike(i,true))
  assert.equal(calm.seals,3)
})

test('stone courses and bell rise in stages and recede without rebuilding the map',()=>{
  for(const aspect of [DAWN,MOON] as const){
    const site=new Sanctuary(aspect,10)
    const [positions,,,delays]=site.body.attributes().attributes
    assert.ok((positions.data as Float32Array).every(Number.isFinite))
    const pieces=new Set(delays.data as Uint8Array)
    assert.ok(pieces.size>20)
    assert.ok(Math.min(...pieces)>=0&&Math.max(...pieces)<=66)
    assert.equal(site.progress(10,false),0)
    assert.equal(site.progress(10,true),1)
    const mid=site.progress(10+raising/2,false)
    assert.ok(Math.abs(mid-.5)<1e-6)
    assert.equal(site.progress(16,false),1)
    site.dismiss(17)
    assert.equal(site.progress(17,true),0)
    assert.ok(site.progress(18,false)<1)
    site.dismiss(18)
    assert.equal(site.progress(19.5,false),0)
    const early=new Sanctuary(aspect,0)
    early.dismiss(1)
    assert.equal(early.progress(1,false),1/raising)
    assert.equal(early.progress(4,false),0)
  }
})

test('closing time preserves a final blessing and only the completed shrine ascends',()=>{
  for(const still of [true,false]){
    const site=new Sanctuary(DAWN,0)
    for(const t of [7,9.4,11.9])assert.ok(site.strike(t,still))
    site.dismiss(12)
    site.finish(39.8)
    assert.equal(site.fading,false)
    site.finish(40)
    assert.equal(site.fading,true)
    site.finish(42)
    assert.ok(site.ascent(42)>0&&site.ascent(42)<1)
    assert.equal(site.progress(42,still)===0,still)
    assert.equal(site.progress(44.5,still),0)
  }
  const unfinished=new Sanctuary(MOON,0)
  unfinished.dismiss(10)
  assert.equal(unfinished.ascent(11),0)
  assert.equal(unfinished.progress(13,false),0)
})
