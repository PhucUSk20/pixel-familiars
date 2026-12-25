import {test} from 'node:test'
import assert from 'node:assert/strict'
import {slots} from '../spark-glb'
import {World,type Shot} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {LINEUPS} from '../world3d/evolution'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {EARTHBOUND,LEARNED,MOVES,UNFAILING} from '../world3d/moves'
import {LEGENDS} from '../world3d/legend'
import {NATURES} from '../world3d/presence'
import {SCARS} from '../world3d/scars'
import {VFX_LIMIT} from '../world3d/vfx'
import {perchesOf} from '../world3d/fauna'
import {hidden} from '../world3d/director'
import {covered,SPIRITS} from '../world3d/wilds'
import {Watch} from '../world3d/watch'

const DT=1/30
const island=(seed:number,gen=VALLEY)=>{
  const random=seeded(seed),shared=gen===VALLEY||gen===0,world=new World(random,false,shared?shuffled(ARENA.members,random).slice(0,4):LINEUPS.find(l=>l.gen===gen)!.members,gen)
  if(shared)world.open(ARENA.members)
  return world
}
const off=(world:World,s:Shot)=>{
  const user=world.find(s.user)!,at=s.ghost?.center??world.find(s.foe)!.center,want=Math.atan2(at[0]-user.center[0],at[2]-user.center[2])
  return Math.abs(((want-user.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI)
}

test('a pet looks at its target when it fires, and a shot that misses hurts nobody',()=>{
  let casts=0,missed=0
  for(const [seed,gen] of [[1,VALLEY],[2,0],[3,8],[4,1],[5,4]]){
    const world=island(seed,gen),seen=new Set<number>(),past:{foe:string;until:number}[]=[]
    for(let t=0;t<75;t+=DT){
      world.advance(1000*DT)
      for(const [id,shot] of world.shots){
        const user=world.find(shot.user)!,foe=world.find(shot.foe)!,spell=world.social.spells.find(s=>s.id===id)!
        assert.ok(user&&foe,'both stay until the move is over')
        if(!seen.has(id)){
          seen.add(id);casts++
          const name=user.species.moves[spell.moveIndex!]
          if(!user.serpent)assert.ok(off(world,shot)<.3,`${user.name} fires ${name} ${(off(world,shot)*57).toFixed()} degrees past its target`)
          if(EARTHBOUND.has(name))assert.ok(foe.center[1]-foe.height*.5-world.place.surface(foe.center[0],foe.center[2])<3,name+' cannot reach a flyer')
          if(shot.ghost){missed++;assert.ok(!UNFAILING.has(name),name+' never misses');assert.equal(spell.aim,undefined)}
        }
        if(shot.ghost){
          past.push({foe:foe.id,until:t+1})
          if(spell.age/spell.duration>.97&&!foe.hold)assert.ok(Math.hypot(foe.center[0]-shot.ghost.center[0],foe.center[2]-shot.ghost.center[2])>foe.width*.4,foe.name+' got out of the way')
        }
      }
      for(const p of past)if(p.until>t){const foe=world.find(p.foe) as unknown as {hurt:number}|undefined;if(foe&&!world.clash)assert.ok(foe.hurt<.1,p.foe+' flinches although nothing touched it')}
    }
  }
  assert.ok(casts>60&&missed>2&&missed<casts*.35,casts+' '+missed)
})

test('every form has a nature, every legend belongs to a move, and quiet effects stay bounded',()=>{
  assert.deepEqual(Object.keys(NATURES).sort(),[...slots].sort())
  for(const name of Object.keys(LEGENDS))assert.ok(MOVES[name],name)
  for(const slot of slots)assert.ok(LEARNED[slot].some(m=>LEGENDS[m]),slot+' has a move with its own story')
  const most={ball:0,pipe:0,card:0,gem:0}
  for(const [i,slot] of slots.entries()){
    const world=new World(seeded(i+3),false,[{id:'a',name:slot,forms:[slot]},{id:'b',name:'Lugia',forms:['Lugia']}] as never,10)
    let drawn=0,without=0
    // Terapagos needs longer, because it leaves a crystal first.
    for(let k=0;k<(slot==='Terapagos Stellar'?160:100);k++){
      world.advance(60)
      drawn+=world.presence.vfx.total
      for(const vfx of [world.presence.vfx,world.wilds.vfx])for(const [shape,n] of Object.entries(vfx.count)){
        assert.ok(n<VFX_LIMIT,slot+' fills '+shape);most[shape as 'ball']=Math.max(most[shape as 'ball'],n)
        if(!vfx.data[shape as 'ball'].subarray(0,n*20).every(Number.isFinite))assert.fail(slot+' draws a broken '+shape)
      }
    }
    assert.ok(drawn>600,slot+' has something around it: '+drawn)
    // A body that is still arriving, or changing, has none of it.
    for(const c of world.creatures)c.hold=true
    for(let k=0;k<60;k++)world.advance(60)
    without=(world.presence as unknown as {states:Map<string,{on:number}>}).states.get('a')!.on
    assert.ok(without<.02,slot+' '+without)
  }
})

test('moves mark the land, the elements answer each other, and everything heals',()=>{
  const world=new World(seeded(8),false,[{id:'a',name:'Dialga',forms:['Dialga']},{id:'b',name:'Palkia',forms:['Palkia']}] as never,10),{scars,place}=world
  const dry=(()=>{for(let r=2;r<12;r+=.5)for(let a=0;a<6.2;a+=.3)if(place.footing(Math.cos(a)*r,Math.sin(a)*r,1.5))return [Math.cos(a)*r,Math.sin(a)*r];throw Error('no land')})()
  const at=[dry[0],place.surface(dry[0],dry[1])+1,dry[1]] as [number,number,number],hit=(name:string,p=at)=>scars.land(world,{name,kind:MOVES[name].kind,at:p,user:1,foe:1,self:false}),kinds=()=>scars.list.map(s=>s.trace)
  hit('Flamethrower');assert.deepEqual(kinds(),['burn'])
  hit('Ice Beam');assert.deepEqual(kinds(),['burn','frost'])
  // Ice puts out the fire: its mark ends early.
  assert.ok(scars.list[0].t>scars.list[0].life-2)
  // Nobody goes for a walk meanwhile, because legends leave traces of their own at the places they visit.
  ;(world.haunts as unknown as {choose():void}).choose=()=>{}
  const count=()=>scars.list.length,pets=()=>{for(const a of world.social.actors.values())a.next=1/0};pets()
  for(let k=0;k<16*20;k++){pets();world.advance(50)}
  assert.equal(count(),0);assert.equal(scars.bits.length,0);assert.ok(scars.places.every(v=>v===0))
  // High above, only the wind reaches the ground.
  hit('Fire Blast',[at[0],at[1]+14,at[2]]);assert.equal(count(),0);pets();world.advance(50);assert.ok(scars.gusts.some(v=>v!==0))
  for(let k=0;k<30;k++)hit(['Flamethrower','Ice Beam','Thunder','Earthquake','Geomancy','Oblivion Wing'][k%6],[at[0]+k*.7,at[1],at[2]])
  assert.ok(count()<=SCARS);assert.ok(scars.bits.length<=56)
})

test('spirits play on dry land and fireflies come and go',()=>{
  const games=new Set<string>();let bows=0
  for(const gen of [VALLEY,2,7]){
    const world=island(gen+3,gen),{wilds}=world,far=new Map<object,[number,number]>()
    let shown=0,frames=0,most=0,works=0,open=0,checked=0
    for(let t=0;t<90;t+=DT*2){
      world.advance(2000*DT);frames++
      for(const troop of wilds.troops){
        games.add(troop.game)
        for(const s of troop.spirits){
          if(troop.post?.kind==='shrine'&&s.bow>.5)bows++;if(troop.post)works++
          assert.ok([s.x,s.y,s.z,s.yaw].every(Number.isFinite))
          assert.ok(s.aloft||!world.place.wet(s.x,s.z),'a spirit walks on water')
          const old=far.get(s);if(old&&troop.shown>.5)assert.ok(Math.hypot(s.x-old[0],s.z-old[1])<.6,'a spirit jumps');far.set(s,[s.x,s.z])
          most=Math.max(most,Math.hypot(s.vx,s.vz))
        }
      }
      if(frames%60===0)for(const s of wilds.troops.flatMap(t=>t.spirits)){checked++;if(!covered(world,s.x,s.z))open++}
      if(wilds.swarms.some(s=>s.wait<=0))shown++
    }
    const everybody=wilds.troops.flatMap(t=>t.spirits)
    assert.ok(wilds.troops.length>=6&&everybody.length>=24&&everybody.length<=SPIRITS+3,'spirits '+everybody.length)
    // Under the palms of Alola only four tenths of the ground can be seen at all.
    assert.ok(open>checked*.4,'many of them can be seen')
    assert.ok(works>300,gen+': nobody works');assert.ok(most>.8&&most<6,'speed '+most);assert.ok(shown>frames*.6)
  }
  assert.ok(bows>0,'nobody bows at a gate');assert.ok(games.size>=4,[...games].join())
})

test('koi stay in the water, frogs hop along its banks and birds sit on trees and roofs',()=>{
  let fish=0,plunges=0,flights=0,most=0
  for(const gen of [VALLEY,2,4]){
    const world=island(gen+11,gen),{fauna,place}=world,props=place.build().props.attributes().attributes
    fauna.perches=perchesOf(props[0].data as Float32Array,props[1].data as Int8Array,place,seeded(3))
    assert.ok(fauna.perches.length>25,gen+' perches '+fauna.perches.length)
    const last=new Map<object,number[]>(),wet=new Set<object>(),flying=new Set<object>()
    for(let t=0;t<80;t+=DT*2){
      world.advance(2000*DT)
      for(const f of fauna.fish){assert.ok(place.wet(f.x,f.z),'a koi on land');fish++;const o=last.get(f);if(o&&f.shown>.1)assert.ok(Math.hypot(f.x-o[0],f.z-o[1])<.3);last.set(f,[f.x,f.z])}
      for(const f of fauna.frogs){assert.ok(f.at.every(Number.isFinite));if(!f.hop&&!f.water)assert.ok(!place.wet(f.at[0],f.at[2]));if(f.water&&!wet.has(f)){wet.add(f);plunges++}else if(!f.water)wet.delete(f)}
      for(const b of fauna.birds)if(!b.away){assert.ok([...b.at,b.yaw].every(Number.isFinite));const o=last.get(b);if(o)assert.ok(Math.hypot(...b.at.map((v,i)=>v-o[i]))<1.4,'a bird jumps');last.set(b,[...b.at]);if(b.fly&&!flying.has(b)){flying.add(b);flights++}else if(!b.fly)flying.delete(b)}else last.delete(b)
    }
    most=Math.max(most,fauna.fish.length+fauna.frogs.length+fauna.birds.length)
  }
  assert.ok(fish>1000&&plunges>2&&flights>12&&most<=33,[fish,plunges,flights,most].join())
})

test('the camera that watches a pet stays with it and goes on when it leaves',()=>{
  const world=island(21),watch=new Watch({at:[0,2,0],half:20,yaw:.72,pitch:.54},world.creatures[0].id)
  watch.follow(world,world.creatures[0].id)
  let old:number[]|undefined,speed:number[]|undefined,inside=0,all=0,left=0
  const step=()=>{
    world.advance(1000*DT)
    const changed=watch.update(world,DT,1),{at,half,yaw,pitch}=watch.shot,pet=world.find(watch.id)
    assert.ok(pet&&!pet.passage?.out,'it always has somebody to watch')
    const now=[...at,Math.log(half),yaw,pitch]
    if(old&&!changed){const v=now.map((n,i)=>(n-old![i])/DT/(i<3?half:1));if(speed)for(const [i,s] of v.entries())assert.ok(Math.abs(s-speed[i])<.35,`value ${i} jumps by ${s-speed[i]}`);speed=v}else speed=undefined
    old=now;all++;if(Math.hypot(...pet.center.map((v,i)=>v-at[i]))<half)inside++
    return changed
  }
  for(let t=0;t<25;t+=DT)step()
  assert.ok(inside/all>.8,'in the picture '+inside/all)
  // Every pet can be chosen, in both directions.
  const ids=world.creatures.filter(c=>!c.passage?.out).map(c=>c.id),first=watch.id
  for(let i=0;i<ids.length;i++)watch.follow(world,watch.step(world,1)!)
  assert.equal(watch.id,first);watch.follow(world,watch.step(world,-1)!);assert.notEqual(watch.id,first)
  for(let t=0;t<120&&!left;t+=DT){const id=watch.id;world.dismiss(id);const now=step();if(now&&now!==id)left++}
  assert.equal(left,1,'the camera went over to somebody else')
})

test('the camera that watches a pet floats round a tree, slowly, and yields to the hand',()=>{
  let all=0,covered=0,top=0
  for(const seed of [3,8]){
    const world=island(seed),watch=new Watch({at:[0,2,0],half:20,yaw:.72,pitch:.54},world.creatures[1].id)
    watch.follow(world,world.creatures[1].id)
    let old=watch.shot.yaw
    for(let t=0;t<40;t+=DT){
      world.advance(1000*DT);const changed=watch.update(world,DT,.6)
      if(t>6&&!changed){top=Math.max(top,Math.abs(watch.shot.yaw-old)/DT);all++;if(hidden(world.place,world.find(watch.id)!,watch.shot.yaw,watch.shot.pitch)>.5)covered++}
      old=watch.shot.yaw
    }
    watch.yaw+=1;const held=watch.yaw
    for(let t=0;t<8;t+=DT){world.advance(1000*DT);if(watch.update(world,DT,.6))return}
    assert.equal(watch.yaw,held,'the view of the viewer stays')
  }
  assert.ok(covered/all<.35,'covered '+covered/all);assert.ok(top<.3,'turns '+top)
})
