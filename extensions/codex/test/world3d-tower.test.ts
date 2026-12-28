import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {SealTower,relic} from '../world3d/seal-tower'
import {ARENA} from '../world3d/gathering'
import {POWERS,FORMS,powerOf,resistance,clashBeam} from '../world3d/seal-powers'
import {SIGILS,SIGIL_IDS,GRID,sigil} from '../world3d/sigils'
import {COURSE,FALL,LAST,RISE,masonry,settles,stones} from '../world3d/seal-stone'
import {GLOW} from '../world3d/afterglow'
import {CARD,Vfx,VFX_LIMIT} from '../world3d/vfx'

function setup(count:number){
  const w=new World(seeded(12),false,ARENA.members.slice(0,count),VALLEY)
  const t=w.tower=new SealTower(w.time)
  return {w,t}
}
function advance(w:World,n:number){for(let i=0;i<n*10;i++)w.advance(100)}
test('the automatic seal binds every pet and returns them with a single matching chart',()=>{
  for(const count of [1,5,16]){
    const {w,t}=setup(count)
    const before=[...w.creatures]
    advance(w,11)
    assert.equal(t.cells.length,count)
    assert.ok(before.every(c=>c.hold&&w.social.suspended.has(c.id)))
    assert.equal(new Set(t.cells.map(c=>c.at.join())).size,count)
    for(const c of before)assert.equal(c.swell,1)
    const normal=t.scale
    w.size=1.8;w.advance(100)
    assert.ok(t.scale>normal)
    for(const c of before)assert.equal(c.shown,c.stature.factor*w.size)
    for(const a of t.cells)for(const b of t.cells)if(a!==b){
      const dx=a.at[0]-b.at[0],dz=a.at[2]-b.at[2],dy=a.at[1]-b.at[1]
      assert.ok(Math.hypot((dx-dz)*Math.SQRT1_2,.866*dy)>=a.size+b.size-1e-6)
    }
    for(const layer of [t.vfx,t.back])for(const kind of ['pipe','card','gem','ball'] as const)assert.ok(layer.count[kind]<VFX_LIMIT&&layer.data[kind].every(Number.isFinite))
    advance(w,14)
    assert.equal(t.end,'won')
    assert.ok(w.afterglow)
    advance(w,FALL+1)
    assert.equal(t.end,'won')
    assert.equal(w.tower,undefined)
    assert.equal(w.sealMarks.size,count)
    for(const pet of before){
      assert.equal(w.find(pet.id),pet)
      assert.ok(!pet.hold&&!w.social.suspended.has(pet.id))
      assert.equal(pet.swell,1)
    }
  }
})
test('a busy pet waits with the herd, and cancellation never grants a partial prize',()=>{
  const {w,t}=setup(4)
  const pet=w.creatures[1]
  pet.hold=true
  advance(w,9)
  assert.equal(t.cells.length,0)
  pet.hold=false
  advance(w,3)
  assert.equal(t.cells.length,4)
  t.finish(w,'released')
  advance(w,5)
  assert.equal(w.tower,undefined)
  assert.equal(w.sealMarks.size,0)
  assert.ok(w.creatures.every(c=>!c.hold))
})
test('star charts ignore order and distinguish different rosters even within one family',()=>{
  const team=['dialga','palkia','giratina']
  const a=relic(team),b=relic([...team,'lugia'])
  assert.deepEqual(a,relic([...team].reverse()))
  assert.notEqual(a.key,b.key)
  assert.notDeepEqual(a.stars,b.stars)
  assert.equal(a.mark,b.mark)
})
test('nobody shares an emblem, an answer or a beam with another legend',()=>{
  const ids=ARENA.members.map(m=>m.id)
  assert.equal(ids.length,34)
  for(const id of ids)assert.ok(POWERS[id]&&SIGILS[id],id)
  assert.equal(new Set(ids.map(sigil)).size,ids.length)
  assert.equal(new Set(ids.map(id=>SIGILS[id].join())).size,ids.length)
  assert.ok(SIGIL_IDS.length<=GRID[0]*GRID[1])
  assert.equal(new Set(ids.map(id=>POWERS[id].ward.toString())).size,ids.length)
  assert.equal(new Set(ids.map(id=>POWERS[id].tone.join())).size,ids.length)
  const beams=ids.map(id=>[...POWERS[id].beam,POWERS[id].bead,...POWERS[id].other].join())
  assert.equal(new Set(beams).size,ids.length)
  // What is really drawn differs as well: the number, the kinds and the places of the shapes.
  const drawn=ids.map(id=>{
    const back=new Vfx(),fx=new Vfx(),pet={id,species:{name:'?'}} as never
    resistance(back,fx,[0,0,0],2,pet,3.1,1,.6,true)
    return (['pipe','card','gem','ball'] as const).map(k=>k+Array.from(fx.data[k].slice(0,fx.count[k]*20),v=>v.toFixed(2)).join()).join('|')
  })
  assert.equal(new Set(drawn).size,ids.length)
  for(const m of ARENA.members)for(const form of m.forms)if(FORMS[form]){
    const fx=new Vfx(),plain=new Vfx()
    resistance(new Vfx(),fx,[0,0,0],2,{id:m.id,species:{name:form}} as never,3.1,1,.6,true)
    resistance(new Vfx(),plain,[0,0,0],2,{id:m.id,species:{name:'?'}} as never,3.1,1,.6,true)
    assert.ok(fx.total>plain.total,form)
  }
})
test('the whole arena fits into the altar without losing a shape',()=>{
  const back=new Vfx(),fx=new Vfx()
  for(const m of ARENA.members){
    const pet={id:m.id,species:{name:m.forms[m.forms.length-1]}} as never
    resistance(back,fx,[0,0,0],2,pet,5,1,.6,false);clashBeam(fx,[9,9,9],[0,0,0],pet,2,.6,1,5)
    assert.equal(powerOf(pet),POWERS[m.id])
  }
  for(const layer of [back,fx])for(const k of ['pipe','card','gem','ball'] as const)assert.ok(layer.count[k]<VFX_LIMIT,k+' '+layer.count[k])
})
test('every stone of the altar flies by itself, in order, and turns around its own middle',()=>{
  const b=masonry(),{count,attributes}=stones(b),slot=attributes[3].data,at=attributes[0].data,middle=attributes[4].data
  assert.equal(new Set(slot).size,LAST+1)
  for(let i=1;i<=LAST;i++)assert.ok(settles(i)>settles(i-1)&&settles(i)<=RISE+1e-9)
  assert.ok(count<90000)
  for(let i=0;i<count;i+=97)if(slot[i]>=COURSE.ring&&slot[i]<COURSE.halo)
    assert.ok(Math.hypot(...[0,1,2].map(j=>at[i*3+j]-middle[i*3+j]))<2.2)
})
test('the altar goes in light, leaves its stars, gives each pet its own emblem, and then nothing',()=>{
  const {w,t}=setup(5)
  advance(w,RISE+18)
  while(!t.end)advance(w,.5)
  const glow=w.afterglow!,ids=t.cells.map(c=>c.pet.id)
  assert.equal(glow.worn(ids[0],w),0)
  assert.ok(glow.quiet(w)&&t.stand(w).gone<1)
  const fights=w.social.spells.length
  advance(w,FALL+.5)
  assert.equal(w.tower,undefined)
  const seeds=new Set<number>()
  for(let i=0;i<120;i++){
    w.advance(100)
    const {data,count}=glow.vfx
    for(let j=0;j<count.card;j++)if(data.card[j*20+16]===CARD.sigil)seeds.add(data.card[j*20+18])
    assert.ok(count.card<VFX_LIMIT&&count.pipe<VFX_LIMIT)
    if(glow.quiet(w))assert.ok(w.social.spells.length<=fights)
  }
  assert.deepEqual([...seeds].sort((a,b)=>a-b),ids.map(sigil).sort((a,b)=>a-b))
  for(const id of ids)assert.equal(glow.worn(id,w),1)
  advance(w,GLOW)
  assert.equal(w.afterglow,undefined)
})
test('with reduced motion the altar stands and goes without flying stones',()=>{
  const {w,t}=setup(3)
  w.skies.still=true
  assert.deepEqual(t.stand(w),{risen:1,gone:0})
  advance(w,9)
  t.finish(w,'won')
  assert.deepEqual(t.stand(w),{risen:0,gone:0})
  w.advance(100)
  assert.ok(w.afterglow)
})
