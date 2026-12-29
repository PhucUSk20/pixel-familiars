import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {DISASTERS,DISASTER_NAMES,type Disaster} from '../world3d/choices'
import {Cataclysm,HIGH,KEPT,PIECES,STORIES} from '../world3d/cataclysm'
import {Tape,type Track} from '../world3d/cataclysm-view'
import {EVERY,FIRST,PATIENCE,disasters} from '../world3d/disasters'
import {LEVEL} from '../world3d/place'
import {VFX_LIMIT} from '../world3d/vfx'

const LORDS=DISASTERS.map(k=>DISASTER_NAMES[k].id)
/** A Valley with the legend of a disaster and some others. */
const setup=(kind?:Disaster,count=5)=>{
  const first=ARENA.members.filter(m=>kind&&JSON.stringify(m).includes(DISASTER_NAMES[kind].id)),rest=ARENA.members.filter(m=>!first.includes(m)&&(kind||!LORDS.some(id=>JSON.stringify(m).includes(id))))
  return new World(seeded(12),false,[...first.slice(0,1),...rest].slice(0,count),VALLEY)
}
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*10;i++){w.advance(100);each?.()}}
const begin=(w:World,kind:Disaster)=>w.cataclysm=new Cataclysm(kind,DISASTER_NAMES[kind].id,w)
const finite=(c:Cataclysm)=>[c.vfx,c.hours].every(v=>(Object.keys(v.count) as (keyof typeof v.count)[]).every(s=>{for(let i=0;i<v.count[s]*20;i++)if(!Number.isFinite(v.data[s][i]))return false;return v.count[s]<VFX_LIMIT}))
const grounds=(w:World)=>{const out:number[]=[];for(let x=-46;x<=46;x+=4)for(let z=-46;z<=46;z+=4)out.push(w.place.surface(x,z),+w.place.wet(x,z));return out}

for(const kind of DISASTERS)test('the disaster "'+kind+'" tells its whole story and leaves the Valley as it was',()=>{
  const w=setup(kind);run(w,3)
  const lord=w.find(DISASTER_NAMES[kind].id)!;assert.ok(lord)
  const before=grounds(w),ids=w.creatures.map(c=>c.id),seen:string[]=[],lines=new Set<string>()
  const c=begin(w,kind);let most=0,strongest=0
  for(let i=0;i<700&&w.cataclysm;i++){
    w.advance(100);if(w.cataclysm!==c)break
    if(seen.at(-1)!==c.act)seen.push(c.act)
    lines.add(c.line);assert.ok(finite(c),'shapes at '+c.t);strongest=Math.max(strongest,c.omen[1]);most=Math.max(most,c.vfx.count.card+c.vfx.count.pipe+c.hours.count.pipe)
    assert.ok([...c.omen].every(Number.isFinite)&&Number.isFinite(c.second))
    assert.ok(w.creatures.every(p=>p.center.every(Number.isFinite)))
  }
  assert.equal(w.cataclysm,undefined,'It ends by itself')
  assert.deepEqual(seen,STORIES[kind].map(s=>s[1]).filter(a=>a!=='end'))
  assert.equal(lines.size>=3,true);assert.ok(strongest>.95&&most>20)
  assert.deepEqual(grounds(w),before,'Land and water are the same');assert.equal(w.place.flood,undefined)
  assert.equal(lord.hold,false);assert.equal(w.social.suspended.has(lord.id),false)
  assert.deepEqual(w.creatures.map(p=>p.id),ids)
  const was=w.creatures.map(p=>p.center.slice());run(w,25);assert.ok(w.creatures.some((p,i)=>Math.hypot(p.center[0]-was[i][0],p.center[2]-was[i][2])>1),'Life goes on')
})
test('told to go, every disaster heals early, and none of them jumps',()=>{
  for(const kind of DISASTERS)for(const at of [1,14]){
    const w=setup(kind,3);run(w,2);const c=begin(w,kind);let steps=0
    while(c.t<at)w.advance(100)
    let last=[...c.omen],level=c.level
    c.leave();c.leave()
    while(w.cataclysm&&steps++<600){
      w.advance(100)
      assert.ok(Math.abs(c.omen[1]-last[1])<.2,kind+' strength at '+c.t);assert.ok(Math.abs(c.level-level)<.4,kind+' level at '+c.t)
      last=[...c.omen];level=c.level
    }
    assert.ok(steps/10<=STORIES[kind].at(-1)![0]-at+.5,kind);assert.equal(w.place.flood,undefined)
    if(at===14&&(kind==='mirror'||kind==='storm'||kind==='flood'))assert.ok(steps/10<STORIES[kind].at(-1)![0]-at-5,kind+' leaves early')
  }
})
test('time stands still, runs back and comes home, and no second is lost or played twice',()=>{
  const w=setup('time');run(w,12);const c=begin(w,'time');let stopped=0,least=1e9,last=w.time
  const others=()=>w.creatures.filter(p=>p.id!=='dialga').map(p=>p.center.slice())
  let there:number[][]|undefined
  while(w.cataclysm){
    w.advance(50)
    if(c.frozen){stopped||=w.time;there??=others();least=Math.min(least,w.time);assert.deepEqual(others(),there,'Nobody moves while time stands');assert.ok(c.replay!>=0&&c.replay!<=KEPT)}
    else assert.ok(w.time>=last-1e-6);last=w.time
  }
  assert.ok(stopped-least>7&&stopped-least<=KEPT+.01,'It ran back '+(stopped-least)+' s')
  assert.ok(w.time>=stopped,'It ends where time had stopped')
})
test('the pieces of space cover the island, carry what stands on them and come home',()=>{
  const w=setup('space');run(w,1);const c=begin(w,'space')
  assert.equal(c.shards.length,PIECES);assert.equal(c.pieces,undefined);assert.equal(c.moves,false)
  while(c.t<20)w.advance(100)
  assert.equal(c.pieces!.length,PIECES);const far=c.shards.map(s=>{const p=c.shift([s.x,0,s.z]);return Math.hypot(p[0]-s.x,p[1],p[2]-s.z)})
  assert.ok(far.filter(d=>d>4).length>=PIECES-2,far.join())
  // Somebody who walks over a cut glides, and never jumps.
  let last=c.shift([-40,0,3]);for(let x=-40;x<40;x+=.1){const p=c.shift([x,0,3]);assert.ok(Math.hypot(...p.map((v,i)=>v-last[i]))<2.5);last=p}
  while(c.t<35)w.advance(100)
  assert.equal(c.moves,false);assert.equal(c.pieces,undefined)
})
test('lava finds its way down to the lake, and the sea covers the low land only',()=>{
  for(const seed of [1,2,3]){
    const w=new World(seeded(seed),false,ARENA.members.slice(0,4),VALLEY),c=new Cataclysm('magma','groudon',w)
    assert.ok(c.channels.length>=14&&c.channels.length<90,String(c.channels.length));assert.ok(c.mouths.length>=3,'mouths '+c.mouths.length)
    for(const {points,orders} of c.channels){assert.equal(points.length,orders.length);assert.ok(orders.every((o,i)=>o>=0&&o<=1&&(!i||o>=orders[i-1])));assert.ok(points.every(p=>w.place.within(p[0],p[2])>0))}
  }
  const w=setup('flood');run(w,1);const all=grounds(w).filter((_,i)=>!(i%2)),c=begin(w,'flood');while(c.t<20)w.advance(100)
  assert.ok(Math.abs(c.level-HIGH)<.01&&w.place.flood===c.level)
  const under=all.filter(y=>y>LEVEL+.1&&y<HIGH).length,above=all.filter(y=>y>HIGH).length;assert.ok(under>20&&above>20,under+' under, '+above+' above')
})
test('the tape keeps its limit and shows the moments between two pictures',()=>{
  const tape=new Tape();let now=0,shown=NaN;const wide=5e5,track:Track={read:()=>new Float32Array(wide).fill(now),write:(a,b,share)=>{shown=a[0]+(b[0]-a[0])*share}}
  for(let i=0;i<120;i++){now=i/30;tape.keep(now,[track],8)}
  assert.ok(tape.size<=Tape.MOST+wide*4,String(tape.size));assert.ok(tape.length>2)
  tape.seal(now,[track]);tape.play(now,[track]);assert.ok(Math.abs(shown-now)<1e-4);tape.play(now-1,[track]);assert.ok(Math.abs(shown-(now-1))<.02)
  tape.clear();assert.equal(tape.size,0)
})
test('they come by themselves now and then, or when they are called, and never on top of something else',()=>{
  const w=setup('storm'),said:string[]=[],d=disasters(()=>w,t=>said.push(t))
  let first=0;for(let i=0;i<(FIRST+200)*10&&!first;i++){w.advance(100);d.update(w,false);if(w.cataclysm)first=w.time}
  assert.ok(first>=FIRST,'after '+first);assert.equal(d.call('storm'),'busy')
  const c:Cataclysm=w.cataclysm!;for(let i=0;i<700&&w.cataclysm;i++){w.advance(100);d.update(w,false)}
  assert.equal(w.cataclysm,undefined);assert.ok(said.includes(c['story'][0][2]!)&&said.length>=3)
  for(let i=0;i<300;i++){w.advance(100);d.update(w,false);assert.equal(w.cataclysm,undefined)}
  assert.ok(EVERY>FIRST&&PATIENCE>20)
  // Switched off, one that is under way heals.
  let answer=d.call('storm');for(let i=0;i<600&&!w.cataclysm;i++){w.advance(100);d.update(w,false)}
  assert.ok(answer==='begins'||answer==='coming');assert.ok(w.cataclysm)
  const again=w.cataclysm as unknown as Cataclysm;while(again.t<13)w.advance(100)
  d.allow(false);let left=0;while(w.cataclysm&&left++<400)w.advance(100);assert.ok(left<220,String(left))
  answer=d.call('storm');assert.ok(answer!=='still','A call still works when they do not come by themselves')
})
test('a legend that is not here is called first, and reduced motion keeps the Valley at rest',()=>{
  const w=setup(undefined,3),d=disasters(()=>w,()=>{});run(w,1)
  assert.equal(w.find('kyogre'),undefined);const answer=d.call('flood');assert.ok(answer==='coming'||answer==='absent',answer)
  if(answer==='coming'){for(let i=0;i<PATIENCE*10&&!w.cataclysm;i++){w.advance(100);d.update(w,false)}assert.equal(w.cataclysm?.kind,'flood');assert.ok(w.find('kyogre'))}
  const still=new World(seeded(3),true,ARENA.members.slice(0,4),VALLEY),e=disasters(()=>still,()=>{});still.advance(100);if(still.skies.still)assert.equal(e.call('storm'),'still')
})
