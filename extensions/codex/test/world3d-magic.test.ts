import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY,placeOf} from '../world3d/regions'
import {LINEUPS} from '../world3d/evolution'
import {World,type Creature} from '../world3d/world'
import {BORN} from '../world3d/advents'
import {LATEST} from '../world3d/magic'
import {RELICS,relicsOf} from '../world3d/relics'
import {VFX_LIMIT} from '../world3d/vfx'

const DT=1/30
const island=(seed:number,gen=VALLEY)=>{
  const random=seeded(seed),shared=gen===VALLEY||gen===0,world=new World(random,false,shared?shuffled(ARENA.members,random).slice(0,3):LINEUPS.find(l=>l.gen===gen)!.members,gen)
  if(shared)world.open(ARENA.members)
  return world
}
const run=(world:World,seconds:number,each?:()=>boolean|void)=>{for(let t=0;t<seconds;t+=DT){world.advance(1000*DT);if(each?.())return true}return false}
const arriving=(world:World)=>world.creatures.find(c=>c.passage?.advent&&!c.passage.out)

test('a finished task calls a legend, which is born in the middle of the circles; the wave then rings the bell once',()=>{
  const world=island(5),{magic,bell,place}=world,at=place.temple!;run(world,2);assert.ok(magic.open<.05)
  const before=new Set(world.creatures.map(c=>c.id));magic.tell(world,'done')
  let pet:Creature|undefined,early=0,most=0,jump=0,last:number[]|undefined,rang=-1
  assert.ok(run(world,40,()=>{
    const now=arriving(world);if(now)pet=now
    for(const [shape,n] of Object.entries(magic.vfx.count))assert.ok(n<VFX_LIMIT/4,n+' of '+shape)
    if(pet?.passage){
      const {t}=pet.passage;if(t<BORN){early+=bell.strokes;most=Math.max(most,magic.open)}
      // Until a moment after its birth it hangs right above the altar.
      if(t>1&&t<BORN+.8)assert.ok(Math.hypot(pet.position[0]+pet.lunge[0]-at.x,pet.position[2]+pet.lunge[2]-at.z)<.01,'not in the middle')
      const p=pet.position.map((v,i)=>v+pet!.lunge[i]);if(last&&t>.2)jump=Math.max(jump,Math.hypot(...p.map((v,i)=>v-last![i])));last=p
      if(bell.strokes&&rang<0)rang=t
    }
    return !!pet&&!pet.passage
  }),'somebody came')
  assert.ok(!before.has(pet!.id));assert.equal(early,0,'the bell waits for the wave');assert.ok(most>.9,'the circles were open: '+most)
  assert.ok(rang>BORN&&rang<BORN+2,'it rings soon after the birth: '+rang);assert.ok(jump<1.2,'it comes down in one arc: '+jump)
  run(world,16);assert.equal(bell.strokes,1);assert.ok(magic.open<.05,'they close again');assert.ok(!world.gathering!.answered.has(pet!.id),'a visitor')
})
test('the news of a finished task is never late, also when no model is ready',()=>{
  const world=island(6),{magic,bell}=world;world.ready=()=>false;run(world,1);for(const c of world.creatures)world.gathering!.answered.add(c.id)
  magic.tell(world,'done');let when=-1;run(world,LATEST+4,()=>{if(bell.strokes&&when<0)when=world.time});assert.equal(bell.strokes,1);assert.ok(when>0)
  // Several tasks at the same time ring one after the other.
  magic.tell(world,'done');magic.tell(world,'done');run(world,LATEST+20);assert.equal(bell.strokes,3)
})
test('on a small map one of the legends comes again, and a prompt calls nobody',()=>{
  const world=island(7,8),count=world.creatures.length;world.magic.tell(world,'asked');run(world,3);assert.ok(!arriving(world)&&!world.prayer.busy)
  world.magic.tell(world,'done');assert.ok(run(world,30,()=>!!arriving(world)));run(world,12);assert.equal(world.creatures.length,count);assert.equal(world.bell.strokes,1)
})

test('every legend has a relic, on dry open ground of its maps, away from the altar and from each other',()=>{
  const all=LINEUPS.flatMap(l=>l.members.map(m=>m.id));assert.deepEqual([...new Set(RELICS.map(r=>r.of))].sort(),[...new Set(all)].sort());assert.equal(new Set(RELICS.map(r=>r.id)).size,RELICS.length)
  for(let gen=0;gen<=VALLEY;gen++){
    const place=placeOf(gen),list=relicsOf(place),t=place.temple!,own=gen===0||gen===VALLEY?all:LINEUPS.filter(l=>l.gen===gen).flatMap(l=>l.members.map(m=>m.id))
    assert.equal(list.length,own.length,'map '+gen)
    for(const [i,s] of list.entries()){
      assert.ok(own.includes(s.relic.of));assert.ok(!place.wet(s.x,s.z)&&place.lava(s.x,s.z)>1,s.relic.id+' stands in water or lava on map '+gen);assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>t.peak.wide+2)
      for(const o of list.slice(i+1))assert.ok(Math.hypot(s.x-o.x,s.z-o.z)>4,`${s.relic.id} ${o.relic.id}`)
    }
  }
})
test('a relic wakes when the traveller stands at it, is remembered, and calls its legend',()=>{
  const world=island(9),{relics,hero}=world,kept:string[][]=[];relics.onFind=ids=>kept.push(ids);run(world,1)
  const spot=relics.spots.find(s=>!world.knows(s.relic.of))!;assert.ok(!relics.near(world)||relics.near(world)!==spot)
  Object.assign(hero,{x:spot.x+.8,z:spot.z,y:spot.y});assert.equal(relics.near(world),spot)
  assert.match(relics.hint([spot.x,spot.z]),new RegExp(spot.relic.name))
  const said=relics.wake(world,spot);assert.match(said,/1 of \d+ found/);assert.match(said,/circles call/);assert.match(relics.wake(world,spot),/awake already/);assert.deepEqual(kept,[[spot.relic.id]])
  assert.ok(run(world,40,()=>!!world.find(spot.relic.of)),'its legend comes');assert.ok(relics.power(spot.relic.id)>=0)
  run(world,16);assert.equal(relics.power(spot.relic.id),0,'it sleeps again');assert.ok(!/found/.test(relics.wake(world,spot)),'found only once');assert.equal(kept.length,1)
})
test('whoever finds the last relic lights all of them',()=>{
  const world=island(10),{relics}=world;run(world,1);for(const [i,s] of relics.spots.entries()){const said=relics.wake(world,s);if(i===relics.spots.length-1)assert.match(said,/all \d+ relics/);run(world,.1)}
  run(world,12);assert.ok(relics.spots.every(s=>relics.power(s.relic.id)>.5));for(const n of Object.values(relics.vfx.count))assert.ok(n<VFX_LIMIT);run(world,16);assert.ok(relics.spots.every(s=>relics.power(s.relic.id)===0))
})
