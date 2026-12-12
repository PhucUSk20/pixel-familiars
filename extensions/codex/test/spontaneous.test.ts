import test from 'node:test'
import assert from 'node:assert/strict'
import {ArenaLife} from '../arena-life'
import {MoveRotation} from '../arena-repertoire'
import {islandMoves} from '../island-skills'
import {roamingOrigin} from '../origin-trio'

function rng(seed:number){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const trio=['dialga','palkia','giratina']
test('natural visits have independent forms, non-trio targets and no scripted timeline',()=>{
  const results=new Set<string>(),targets=new Set<string>(),attacks=new Set<string>()
  for(let i=1;i<=12;i++){
    const life=new ArenaLife(rng(i))
    const forms=new Set<string>()
    for(let j=0;j<890;j++){
      life.advance(100)
      assert.equal(life.creation.origin,false)
      for(const id of trio){
        if(life.originAge(id)!==undefined)forms.add(id)
        const c=life.free.castOf(id)
        if(c&&!trio.includes(c.target)){targets.add(c.target);attacks.add(c.skill.name)}
      }
    }
    results.add([...forms].sort().join(','))
  }
  console.log({results,targets,attacks:attacks.size})
  assert.ok(results.size>=3)
  assert.ok(targets.size>=4)
  assert.ok(attacks.size>=8)
})
test('the attack sheet follows the actual skill instead of elapsed visit time',()=>{
  assert.equal(roamingOrigin('dialga',12850).casting,false)
  assert.equal(roamingOrigin('dialga',12850,'Flash Cannon',.45).casting,false)
  assert.equal(roamingOrigin('dialga',23000,'Roar of Time',.45).casting,true)
  const life=new ArenaLife(rng(71))
  assert.ok(life.summonCreation(true,true))
  assert.equal(life.creation.origin,true)
})
test('neither normal nor counter attacks repeat a used move while fresh choices exist',()=>{
  const life=new ArenaLife(rng(35))
  const seen=new Set<string>()
  for(let i=0;i<15;i++){
    const cast=life.free.startCast('ray','groudon',undefined,i%2===0)!
    assert.ok(cast)
    assert.ok(!seen.has(cast.skill.name))
    seen.add(cast.skill.name)
    life.free.interrupt()
  }
})
test('island openers vary and each form cycles without replacement',()=>{
  const openers=new Set<string>()
  const moves=islandMoves('palkia')
  for(let i=1;i<=14;i++){
    const rotation=new MoveRotation(rng(i))
    const ids=moves.map(()=>rotation.next('palkia',moves))
    openers.add(moves[ids[0]].name)
    assert.equal(new Set(ids).size,moves.length)
  }
  assert.ok(openers.size>2)
})
