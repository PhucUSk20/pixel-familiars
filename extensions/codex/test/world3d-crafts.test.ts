import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {orthographic,project} from '../world3d/gl'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {ACTS,JOB} from '../world3d/trades'
import {slots as SPARK_FORMS} from '../spark-glb'
import {AURAS,CROSS} from '../world3d/aura'
import {VFX_LIMIT} from '../world3d/vfx'

const island=(seed:number,gen=VALLEY,n=4)=>{const random=seeded(seed),world=new World(random,false,shuffled(ARENA.members,random).slice(0,n),gen);world.open(ARENA.members);return world}

test('spirits work the land, make fires, cross bridges and take the ferry to other islands and home again',()=>{
  const world=island(4),{place,wilds}=world,acts=new Set<string>(),words=new Set<string>(),old=new Map<object,[number,number,number]>(),away=new Set<object>(),home=new Set<object>()
  let green=0,gold=0,burning=0,tower=0,over=0,rides=0
  for(let t=0;t<230;t+=.05){
    world.advance(50)
    for(const troop of wilds.troops){
      if(troop.act)acts.add(troop.act)
      if(troop.trip?.state==='ride')rides++
      if(troop.base&&place.isleAt(...troop.base)!==place.isleAt(...troop.home))away.add(troop);else if(away.has(troop)&&!troop.trip)home.add(troop)
      for(const s of troop.spirits){
        const o=old.get(s)
        assert.ok([s.x,s.y,s.z,s.yaw].every(Number.isFinite))
        if(o&&troop.shown>.3)assert.ok(Math.hypot(s.x-o[0],s.z-o[2])<.6,'a spirit jumps while it '+wilds.say(world,s))
        if(!s.aloft)assert.ok(place.footing(s.x,s.z,.3),'nothing below: '+wilds.say(world,s));else if(s.along!==undefined){over++;assert.ok(s.y>place.surface(s.x,s.z)-1.5,'it wades '+[s.x,s.y,s.z,place.surface(s.x,s.z),s.along].map(v=>v.toFixed(1)))}
        old.set(s,[s.x,s.y,s.z])
      }
    }
    const {crops,fires,cairns}=wilds.trades
    green=Math.max(green,crops.length);gold=Math.max(gold,crops.filter(c=>c.age>70).length);burning=Math.max(burning,...fires.map(f=>f.heat));tower=Math.max(tower,...cairns.map(c=>c.n))
    assert.ok(crops.length<=90)
    if(Math.round(t*20)%30===0)for(const s of wilds.troops.flatMap(t=>t.spirits))words.add(wilds.say(world,s))
    // The ferries keep clear of the land.
    for(const f of wilds.ferries!.list)if(f.flying&&f.t>1.5&&f.t<f.flight-1.5)assert.ok(f.at[1]>place.surface(f.at[0],f.at[2])-.1,'it flies through the ground')
  }
  const all=[...new Set(Object.values(ACTS).flat())]
  assert.ok(all.filter(a=>acts.has(a)).length>=16,'only '+[...acts].join())
  assert.ok(green>20&&gold>4,green+' '+gold);assert.ok(burning>.95&&tower>=3,burning+' '+tower);assert.ok(over>50&&rides>50,over+' '+rides)
  assert.ok(away.size>0,'nobody visits another island')
  assert.ok(words.size>16,[...words].join(' '));for(const w of words)assert.ok(!w.includes('undefined'),w)
  for(const a of all)assert.ok(JOB[a].says)
})

test('every map has a ferry line, and its landings are open ground',()=>{
  for(const gen of [VALLEY,1,2,3,4,5,6,7,8,9,0]){
    const world=island(gen+2,gen,3);world.advance(50)
    const {list}=world.wilds.ferries!
    assert.equal(list.length,gen===VALLEY?2:1,'gen '+gen)
    for(const f of list){for(const [x,,z] of f.docks)assert.ok(world.place.footing(x,z,.8)&&!world.place.wet(x,z));assert.ok(Math.hypot(f.docks[0][0]-f.docks[1][0],f.docks[0][2]-f.docks[1][2])>8)}
  }
})

test('every form has an aura of its own that changes slowly, never the same way twice, and can be switched off',()=>{
  for(const name of SPARK_FORMS){assert.ok(AURAS[name]?.scenes.length>=3,name);assert.ok(AURAS[name].tone.every(v=>v>0&&v<=1))}
  assert.equal(new Set(Object.values(AURAS).map(a=>a.tone.join())).size>40,true)
  const world=island(9,VALLEY,4),{auras}=world,yaw=.785,pitch=.524
  const {matrix}=orthographic([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],[0,1,0],24,19,100)
  Object.assign(world.effects.view,{x:0,z:0,half:24,reach:60});world.frame={half:24,tall:19,yaw,rise:Math.tan(pitch),at:p=>project(matrix,p)}
  const scenes=new Map<string,number[]>();let lit=0,steps=0
  const was=new Map<string,number>()
  for(let t=0;t<130;t+=.05){
    world.advance(50);steps++
    for(const s of ['ball','pipe','card','gem'] as const)assert.ok(auras.vfx.count[s]<VFX_LIMIT,s+' are left out: '+auras.vfx.count[s])
    if(auras.vfx.total>8)lit++
    for(const c of world.creatures){
      const g=auras.of(c.id)!,list=scenes.get(c.id)??[];if(list[list.length-1]!==g.scene)list.push(g.scene);scenes.set(c.id,list)
      const [, , ,a]=auras.rim(c.id,c.species.name),before=was.get(c.id);if(before!==undefined)assert.ok(Math.abs(a-before)<.36,'the light flickers');was.set(c.id,a)
    }
  }
  assert.ok(lit>steps*.8);assert.ok([...scenes.values()].some(l=>l.length>=5),JSON.stringify([...scenes]));assert.ok(CROSS>=3)
  auras.power=0;world.advance(50);assert.equal(auras.vfx.total,0);assert.equal(auras.rim(world.creatures[0].id,world.creatures[0].species.name)[3],0)
})
