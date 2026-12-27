import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AfterRain} from '../world3d/wayside'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {VALLEY} from '../world3d/regions'
import {FrameBudget} from '../world3d/graphics'
import {states,type SessionLight} from '../session-state'

test('a shower leaves drips and a fading bow, never on loading dry land or in snow',()=>{
  const wet=new AfterRain()
  wet.update(12,0,0);assert.equal(wet.rainbow+wet.drops,0)
  wet.update(1,.3,0);wet.update(1,0,0);assert.equal(wet.drops,0)
  wet.update(4,.3,0);wet.update(3,.01,0);assert.equal(wet.drops,1);assert.equal(wet.rainbow,1)
  wet.update(15,0,0);assert.equal(wet.drops,0);assert.ok(wet.rainbow>0)
  wet.update(15,0,0);assert.equal(wet.rainbow,0)
  wet.update(10,.14,1);wet.update(2,0,0);assert.equal(wet.drops,0)
})
test('a fixed graphics preset also sheds small details and recovers only after sustained headroom',()=>{
  const budget=new FrameBudget('high')
  for(let t=1;t<5000;t+=100)budget.sample(t,66)
  assert.equal(budget.density,.25);assert.equal(budget.quality,'high')
  for(let t=5001;t<22000;t+=33)budget.sample(t,1)
  assert.equal(budget.density,1);assert.equal(new FrameBudget('eco').density,.25)
})
test('Lantern Valley has stream segments on water, hearths and alternating prints only on snowy ground',()=>{
  const w=new World(seeded(36),false,[],VALLEY),{place,hero,seasons}=w
  assert.equal(place.chimneys.length,3)
  for(const [x,z,u,v] of place.currents)for(let i=0;i<=10;i++){
    const a=x+(u-x)*i/10,b=z+(v-z)*i/10
    assert.ok(place.wet(a,b),[x,z,u,v,i].join())
    assert.equal(place.surface(a,b),place.surface(x,z))
  }
  seasons.choose('winter');seasons.update(w,.1)
  const presses:number[][]=[],ground=seasons.ground!
  ground.press=(...args:number[])=>{if(args[2]<.24)presses.push(args)}
  hero.yaw=0;hero.pace=1;hero.y=place.surface(hero.x,hero.z)
  seasons.update(w,.1);seasons.update(w,.1);assert.equal(presses.length,2)
  hero.z+=.53;hero.y=place.surface(hero.x,hero.z);seasons.update(w,.1)
  assert.ok(presses[0][0]<hero.x&&presses[2][0]>hero.x)
  hero.ground=false;hero.z+=.55;seasons.update(w,.1);assert.equal(presses.length,4)
})
test('guides settle on land, move with work, wait near the temple, rest by the water and release only once',()=>{
  const w=new World(seeded(28),false,[],VALLEY),{guides,place,haunts}=w
  const rows:SessionLight[]=states.map((state,i)=>({kind:'claude',state,number:i+1,pulse:0}))
  guides.tell(w,rows);const [worker,waiting,,, ,idle]=guides.visitors
  assert.ok(guides.visitors.every(g=>!place.wet(g.x,g.z)))
  const x=worker.x,t=place.temple!
  assert.ok(Math.hypot(waiting.x-t.x,waiting.z-t.z)<t.wide+4)
  assert.ok(haunts.list.some(h=>h.kind==='shore'&&Math.hypot(h.x-idle.x,h.z-idle.z)<2))
  assert.equal(guides.visitors[3].lift,Infinity)
  guides.update(w,.1);assert.notEqual(worker.x,x)
  rows[0].state='completed';rows[0].pulse++
  guides.tell(w,rows);assert.equal(guides.visitors[0].lift,0)
  guides.update(w,1);guides.tell(w,rows);assert.equal(guides.visitors[0].lift,1)
  guides.tell(w,[]);assert.equal(guides.visitors.length,0)
})
