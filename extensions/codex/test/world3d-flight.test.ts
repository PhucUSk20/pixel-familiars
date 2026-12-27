import assert from 'node:assert/strict'
import test from 'node:test'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {LINEUPS} from '../world3d/evolution'
import {catalogId} from '../world3d/lore'
import {readResidents} from '../hidden-pets'

const member=(id:string)=>ARENA.members.find(m=>m.id===id)!

test('winged pets spend most of their time in the air, others rise now and then, and all of them land',()=>{
  const share=(ids:string[],gen:number)=>{
    const world=new World(seeded(7),false,ids.map(member),gen),up=new Map(ids.map(id=>[id,0])),down=new Map(ids.map(id=>[id,0]))
    let n=0,still=0
    for(let k=0;k<30*300;k++){
      world.advance(1000/30)
      if(k<30*20)continue
      n++
      for(const c of world.creatures){
        assert.ok(c.origin.every(Number.isFinite))
        if(c.air>.9)up.set(c.id,up.get(c.id)!+1);if(c.air<.1)down.set(c.id,down.get(c.id)!+1)
        if(c.air>.9&&c.pace<.05&&world.idle(c))still++
      }
    }
    return {up:ids.map(id=>up.get(id)!/n),down:ids.map(id=>down.get(id)!/n),still:still/n/ids.length}
  }
  const unova=share(['reshiram','zekrom'],5)
  for(const [i,part] of unova.up.entries()){assert.ok(part>.5,'in the air '+JSON.stringify(unova));assert.ok(unova.down[i]>.03,'lands too '+JSON.stringify(unova))}
  assert.ok(unova.still<.2,'they fly about instead of hanging in one place '+unova.still)
  const sinnoh=share(['dialga','palkia'],4)
  for(const part of sinnoh.up)assert.ok(part>.2&&part<.85,JSON.stringify(sinnoh))
})

test('residents come first and never leave the valley, and no other pet swallows them',()=>{
  const world=new World(seeded(4),false,ARENA.members.slice(0,3),10)
  world.residents=new Set(['zekrom','kyurem','hooh']);world.evolves=true;world.open(ARENA.members)
  const homes=[...world.residents]
  let settled=-1,visitors=new Set<string>()
  for(let k=0;k<20*700;k++){
    world.advance(50)
    const all=homes.every(id=>world.creatures.some(c=>catalogId(c.id)===id))
    if(settled<0&&all)settled=k/20
    if(settled>=0)assert.ok(all,'a resident is gone after '+k/20+' s')
    for(const c of world.creatures)visitors.add(c.id)
  }
  assert.ok(settled>=0&&settled<60,'they arrive soon: '+settled)
  assert.ok(visitors.size>8,'others still come and go: '+visitors.size)
})

test('the setting takes known pets that are shown, and any number of them',()=>{
  assert.deepEqual(readResidents(['zekrom','zekrom','nobody',3,'lugia'],['lugia']),['zekrom'])
  const all=[...new Set(LINEUPS.flatMap(l=>l.members.map(m=>catalogId(m.id))))]
  assert.deepEqual(readResidents(all),all)
  assert.deepEqual(readResidents('zekrom'),[])
})

test('everybody can live on the island at the same time, and the map still works',()=>{
  const world=new World(seeded(9),false,ARENA.members.slice(0,3),10)
  world.residents=new Set(ARENA.members.map(m=>catalogId(m.id)));world.open(ARENA.members)
  let full=-1
  for(let k=0;k<20*240;k++){
    world.advance(50)
    if(full<0&&world.creatures.length===ARENA.members.length)full=k/20
    if(k%20===0)for(const c of world.creatures){assert.ok(c.origin.every(Number.isFinite),c.name);assert.ok(Math.hypot(c.position[0],c.position[2])<world.place.radius*1.15,c.name+' left the map')}
    if(full>=0&&k/20>full+25)break
  }
  assert.ok(full>0&&full<200,'all '+ARENA.members.length+' are there after '+full+' s, now '+world.creatures.length)
})
