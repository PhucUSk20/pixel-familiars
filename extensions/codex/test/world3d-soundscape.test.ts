import {test} from 'node:test'
import assert from 'node:assert/strict'
import {balance,defaults,isMode,isBell} from '../spark-mix'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {VALLEY} from '../world3d/regions'
import {LINEUPS} from '../world3d/evolution'
import {environment} from '../world3d/acoustics'
import {Listener} from '../world3d/listener'

test('modes apply to trims without mutating them and old 300% bells are safe',()=>{
  const old={...defaults,all:.15,pets:.15,bell:3}
  assert.ok(balance(old).bell<.4)
  assert.equal(old.bell,3)
  assert.equal(balance({...old,events:'off'}).bell,0)
  const focus=balance({...defaults,mode:'focus'})
  assert.ok(focus.completeOnly);assert.equal(focus.pets+focus.battle+focus.nature,0)
  assert.ok(balance({...defaults,mode:'zen'}).gap>balance(defaults).gap)
  assert.ok(balance({...defaults,mode:'night'}).bell<balance(defaults).bell)
  assert.equal(isMode('constructor'),false);assert.equal(isBell('__proto__'),false)
})

const ear=()=>({x:.25,y:.4})
const worldOf=(gen:number)=>new World(seeded(12),false,LINEUPS[1].members,gen)
test('the walking listener follows real falls, trees, the temple and the season',()=>{
  const w=worldOf(VALLEY),at=()=>environment(w,ear,true)
  const falls=w.haunts.list.find(h=>h.kind==='falls')!
  Object.assign(w.hero,{x:falls.x,y:falls.y,z:falls.z})
  const close=at()
  assert.equal(close.water,1);assert.ok(close.waterPan<0)
  w.hero.y+=40;assert.ok(at().water<close.water)
  const tree=w.haunts.list.find(h=>h.kind==='tree'||h.kind==='garden')!
  Object.assign(w.hero,{x:tree.x,y:tree.y,z:tree.z})
  assert.equal(at().forest,1)
  const [x,y,z]=w.place.temple!.bell
  Object.assign(w.hero,{x,y,z});w.seasons.snow=.9
  assert.equal(at().temple,1);assert.ok(at().snow>=.9)
  assert.equal(environment(w,ear,false).temple,0)
})
test('ocean, cave and roof are different acoustic zones',()=>{
  const w=worldOf(2),at=()=>environment(w,ear,true)
  Object.assign(w.hero,{x:18,y:w.place.surface(18,-10),z:-10})
  assert.equal(at().cave,1)
  const shore=w.haunts.list.find(h=>h.kind==='shore')!
  Object.assign(w.hero,{x:shore.x,y:shore.y,z:shore.z})
  assert.ok(at().sea>.3)
  const before=w.place.solids
  w.place.solids={hit:()=>.45} as unknown as NonNullable<typeof before>
  try{assert.equal(at().cover,1)}finally{w.place.solids=before}
})
test('a stroke retains its cause, including when it was queued behind a prompt',()=>{
  const w=worldOf(VALLEY),l=new Listener(),calls=[]
  l.hear(w,ear)
  w.bell.ring('asked');w.bell.ring('done');w.bell.ring()
  for(let i=0;i<88;i++){
    w.bell.update(w,.08)
    for(const c of l.hear(w,ear))if(c.kind==='bell')calls.push(c.call)
  }
  assert.deepEqual(calls,['asked','done','called'])
})
