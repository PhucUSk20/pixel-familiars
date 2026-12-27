import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {VALLEY,placeOf} from '../world3d/regions'
import {World} from '../world3d/world'
import {Listener} from '../world3d/listener'
import {LANTERNS} from '../world3d/wilds'
import {LINEUPS} from '../world3d/evolution'

const DT=1/30,member=LINEUPS[1].members
const run=(world:World,seconds:number,each?:()=>void)=>{for(let t=0;t<seconds;t+=DT){world.advance(1000*DT);each?.()}}

test('every map has a mountain with an altar that stands free on dry land',()=>{
  for(let gen=0;gen<=VALLEY;gen++){
    const place=placeOf(gen),t=place.temple
    assert.ok(t,'map '+gen)
    assert.ok(!place.wet(t.x,t.z)&&place.lava(t.x,t.z)>2)
    const own=place.obstacles.filter(o=>o.x===t.x&&o.z===t.z);assert.equal(own.length,1)
    for(const o of place.obstacles)if(o!==own[0]&&!o.aloft)assert.ok(Math.hypot(o.x-t.x,o.z-t.z)>Math.max(o.r,own[0].r),`map ${gen}: something stands in the mountain`)
    assert.ok(t.y>place.height(t.x,t.z)+5)
  }
})

test('a finished task gives one stroke and light over the whole island',()=>{
  const world=new World(seeded(3),false,member,VALLEY),{bell,place}=world,listener=new Listener(),ear=()=>({x:.5,y:.5}),work={busy:false,running:false,failing:false,passed:0,fresh:false}
  // What was finished before the island opened is not news, and neither is an old one.
  assert.ok(!bell.tell({...work,finished:4,rung:true}));assert.ok(!bell.tell({...work,finished:5,rung:false}))
  run(world,1);assert.ok(!bell.ringing);listener.hear(world,ear)
  // The page lets the circles open first; their wave rings the bell. Here it is rung right away.
  assert.equal(bell.tell({...work,finished:6,rung:true}),'done');assert.ok(!bell.ringing);bell.ring('done');assert.ok(!bell.tell({...work,finished:6,rung:true}))
  let heard=0,wide=0,lean=0,was=bell.lean,jump=0
  run(world,16,()=>{
    heard+=listener.hear(world,ear).filter(c=>c.kind==='bell').length
    for(let i=0;i<3;i++)if(bell.rings[i*4+3]>.02)wide=Math.max(wide,bell.rings[i*4+2])
    lean=Math.max(lean,Math.abs(bell.lean));jump=Math.max(jump,Math.abs(bell.lean-was));was=bell.lean
  })
  assert.equal(heard,1);assert.equal(bell.strokes,1);assert.ok(!bell.ringing)
  assert.ok(wide>place.radius+Math.hypot(place.temple!.x,place.temple!.z)-4,'the light reaches the far shore: '+wide)
  assert.ok(lean>.3&&lean<.6&&jump<.06,`${lean} ${jump}`)
  assert.ok(bell.rings.every(v=>v===0))
  // The next distinct completion still gets its own single stroke.
  assert.ok(bell.tell({...work,finished:7,rung:true}));bell.ring('done')
  run(world,10,()=>{heard+=listener.hear(world,ear).filter(c=>c.kind==='bell').length})
  assert.equal(heard,2);assert.equal(bell.strokes,2)
})

test('a prompt gives one soft stroke in blue without lanterns',()=>{
  const world=new World(seeded(6),false,member,VALLEY),{bell,wilds}=world,work={busy:false,running:false,failing:false,passed:0,fresh:false}
  bell.tell({...work,asked:3,sent:true});run(world,1);assert.ok(!bell.ringing)
  assert.equal(bell.tell({...work,asked:4,sent:true}),'asked');assert.equal(bell.tell({...work,asked:4,sent:true}),undefined)
  const kindled=()=>wilds.troops.filter(t=>t.game==='lanterns').length,before=kindled();wilds.hark(world,false);assert.equal(kindled(),before,'the lanterns wait for the end');run(world,2);assert.ok(wilds.troops.some(t=>t.hush))
  assert.ok(bell.tones[2]>bell.tones[0],'blue');assert.ok(bell.rings[3]>0&&bell.rings[3]<.8)
  // The task ends while the bell still swings: a second stroke, in gold.
  assert.equal(bell.tell({...work,asked:4,sent:true,finished:1,rung:true}),'done');bell.ring('done');run(world,3);assert.equal(bell.strokes,2);assert.ok(bell.tones[3]>bell.tones[5],'gold')
  run(world,14);assert.ok(!bell.ringing)
})

test('after the bell the spirits stop, bow and let lanterns go; there are never too many',()=>{
  const world=new World(seeded(8),false,member,VALLEY),{wilds,bell,place}=world
  run(world,4);bell.ring();run(world,2.2)
  assert.ok(wilds.troops.filter(t=>t.hush).length>8,'they listen')
  assert.ok(wilds.troops.filter(t=>t.hush).flatMap(t=>t.spirits).some(s=>s.bow>.3),'they bow')
  const before=wilds.lanterns.length;let most=0
  run(world,14,()=>{most=Math.max(most,wilds.lanterns.length)})
  assert.ok(most>before+20,'they fly: '+most)
  let sky=0,pond=0
  const height=new Map<object,number>()
  run(world,110,()=>{
    most=Math.max(most,wilds.lanterns.length)
    for(const l of wilds.lanterns){
      assert.ok([l.x,l.y,l.z].every(Number.isFinite))
      if(l.water){pond++;assert.ok(place.wet(l.x,l.z),'it left the water')}
      else{sky++;assert.ok(l.y>=(height.get(l)??-99)-1e-9,'a sky lantern sinks');height.set(l,l.y)}
    }
  })
  assert.ok(sky>0&&pond>0,`${sky} ${pond}`)
  assert.ok(most<=LANTERNS[1]+12,String(most))
})
