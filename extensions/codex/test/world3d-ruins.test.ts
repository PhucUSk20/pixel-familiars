import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {RUINS,RUIN_NAMES,type RuinKind} from '../world3d/choices'
import {LINKS,PARTS,type Ruin} from '../world3d/ruin'
import {raise} from '../world3d/ruins'
import {VFX_LIMIT} from '../world3d/vfx'

const setup=(count=5,seed=12)=>new World(seeded(seed),false,ARENA.members.slice(0,count),VALLEY)
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*10;i++){w.advance(100);each?.()}}
const begin=<T extends Ruin=Ruin>(w:World,kind:RuinKind)=>w.ruin=raise(w,kind) as T
/** Every number that goes to the graphics card is a number, and nothing exceeds its room there. */
const sound=(r:Ruin)=>[r.poses,r.spots,r.turns,r.states].every(list=>list.every(Number.isFinite))&&r.linked<=LINKS&&[r.vfx,r.back].every(v=>(Object.keys(v.count) as (keyof typeof v.count)[]).every(s=>{for(let i=0;i<v.count[s]*20;i++)if(!Number.isFinite(v.data[s][i]))return false;return v.count[s]<VFX_LIMIT}))

for(const kind of RUINS)test(RUIN_NAMES[kind].name+' tells its story and is gone without a trace',()=>{
  const w=setup();run(w,4)
  const {obstacles}=w.place,stones=obstacles.length,ids=w.creatures.map(c=>c.id),sizes=w.creatures.map(c=>c.height),r=begin(w,kind),acts:string[]=[],lines=new Set<string>();let most=0,seen=0
  const body=r.body();assert.ok(body.count%3===0&&body.count/3<145000,'triangles: '+body.count/3)
  const slot=body.attributes[3].data;assert.ok(slot.every(v=>v<PARTS));for(const {data,size} of body.attributes){assert.equal(data.length,body.count*size);assert.ok(data.every(Number.isFinite))}
  for(let i=0;i<900&&w.ruin;i++){
    w.advance(100);if(!w.ruin)break
    if(acts.at(-1)!==r.act)acts.push(r.act)
    lines.add(r.line);assert.ok(sound(r),'numbers at '+r.t);most=Math.max(most,r.vfx.count.card+r.back.count.card);seen=Math.max(seen,...Array.from({length:PARTS},(_,j)=>r.poses[j*12+8]))
    assert.ok(w.creatures.every(p=>p.center.every(Number.isFinite)))
  }
  assert.equal(w.ruin,undefined,'It ends by itself');assert.ok(r.t<=66,'about a minute: '+r.t)
  assert.ok(acts.length>=4&&lines.size>=4&&most>20&&seen===1);assert.ok(r.sounds.length<200)
  assert.equal(obstacles.length,stones,'The map is as it was');assert.deepEqual(w.creatures.map(c=>c.id),ids);assert.deepEqual(w.creatures.map(c=>c.height),sizes)
  assert.ok(w.creatures.every(c=>!w.social.suspended.has(c.id)));run(w,3);assert.ok(w.creatures.every(c=>Math.hypot(...c.lunge)<20))
})
test('sent away at any moment, a ruin hurries to its end and lets everybody go',()=>{
  for(const kind of RUINS)for(const at of [1,17,30]){
    const w=setup(4);run(w,2);const stones=w.place.obstacles.length,r=begin(w,kind);while(r.t<at)w.advance(100)
    r.leave();r.leave();let steps=0;while(w.ruin&&steps<260){w.advance(100);steps++;assert.ok(sound(r))}
    assert.equal(w.ruin,undefined,kind+' after '+steps/10+' s');assert.equal(w.place.obstacles.length,stones);assert.ok(w.creatures.every(c=>!c.hold&&!w.social.suspended.has(c.id)),kind+' at '+at)
  }
})
test('a ruin gets along with one pet, with none, and with a pet that leaves',()=>{
  for(const kind of RUINS){
    const one=setup(1);run(one,2);const a=begin(one,kind);run(one,a.end+1,()=>assert.ok(sound(a)));assert.equal(one.ruin,undefined)
    const w=setup(4);run(w,2);const b=begin(w,kind);run(w,16);w.creatures.splice(0,2);run(w,b.end-14,()=>assert.ok(sound(b)));assert.equal(w.ruin,undefined,kind)
  }
})
