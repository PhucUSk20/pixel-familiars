import {test} from 'node:test'
import assert from 'node:assert/strict'
import {active,RETIRED,slots} from '../spark-glb'
import {visitors} from '../world3d/creatures'
import {LINEUPS} from '../world3d/evolution'
import {seeded} from '../world3d/geometry'
import {PET_CATALOG} from '../hidden-pets'
import {World} from '../world3d/world'

test('local slot numbers stay stable and every form has a place in a line-up',()=>{
  assert.deepEqual(slots.slice(0,12),['Dialga','Palkia','Giratina','Giratina Origin','Primal Groudon',
    'Primal Kyogre','Mega Rayquaza','Mewtwo','Lugia','Zygarde Complete','White Kyurem','Black Kyurem'])
  assert.equal(new Set(slots).size,55)
  assert.equal(new Set(visitors.map(v=>v.id)).size,visitors.length)
  assert.deepEqual([...new Set(LINEUPS.flatMap(p=>p.members.flatMap(m=>m.spare?[...m.forms,m.spare]:m.forms)))].sort(),[...active].sort())
  assert.deepEqual(RETIRED.map(name=>slots.indexOf(name)>=0),[true,true])
  for(const {members} of LINEUPS)assert.equal(new Set(members.map(m=>m.id)).size,members.length)
})

test('every local party fits the island and can be simulated with a partial collection',()=>{
  for(const [i,party] of LINEUPS.entries()){
    const {members}=party
    assert.ok(members.length>1&&members.length<=8,'the ground shader takes eight shadows')
    for(const roster of [members,members.slice(-1)]){
      const world=new World(seeded(i),false,roster,party.gen)
      for(let k=0;k<120;k++)world.advance(50)
      for(const pet of world.creatures){
        assert.ok(pet.origin.every(Number.isFinite))
        assert.ok(pet.muzzle.every(Number.isFinite))
        assert.equal(world.find(pet.id),pet)
      }
    }
  }
})

test('all forms stay with their original species across nine generations',()=>{
  for(const {gen,members} of LINEUPS)for(const name of members.flatMap(m=>m.forms)){
    const species=PET_CATALOG.find(p=>name.split(' ').includes(p.name))
    assert.equal(species?.generation,gen,name)
  }
  const sizes=Array(9).fill(0)
  for(const {gen,members} of LINEUPS)sizes[gen-1]+=members.length
  assert.deepEqual(sizes,[2,2,6,6,3,4,3,5,3])
})
