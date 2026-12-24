import assert from 'node:assert/strict'
import test from 'node:test'
import { ArenaLife } from '../arena-life'
import { RiderLife } from '../rider-life'
import { islandMoves } from '../island-skills'
import { FREE_SKILLS } from '../free-life'
import { SKILL_ART } from '../free-skills'

test('Auto schedules portals, Mega changes and Origin without a summon',()=>{
  const arrivals=new Set<number>()
  for(let seed=1;seed<=5;seed++){
    let state=seed
    const life=new ArenaLife(()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296))
    const forms=new Set<string>()
    let portal=false,origin=false,paradox=false
    for(let i=0;i<2400;i++){
      life.advance(100)
      if(life.hoopa.active&&!portal){
        arrivals.add(life.clock)
        assert.deepEqual(life.hoopa.forms,['hoopa-unbound','mega-latias','mega-latios'])
        portal=true
      }
      if(life.rider.active)forms.add(life.rider.mewtwoForm)
      if(['palkia','dialga','giratina'].some(id=>(life.originAge(id)??-1)>=675))origin=true
      if(life.paradox.active)paradox=true
    }
    assert.ok(portal&&origin&&paradox,JSON.stringify({seed,portal,origin,paradox}))
    assert.deepEqual([...forms].sort(),['mega-mewtwo-x','mega-mewtwo-y'])
    life.select('rest')
    for(let i=0;i<1200;i++)life.advance(100)
    assert.ok(!life.hoopa.active&&!life.creation.active&&!life.rider.active&&!life.paradox.active)
  }
  assert.ok(arrivals.size>1)
})

test('both scripted transformations and held encounters stay Mega',()=>{
  for(const start of ['x','y'] as const){
    const rider=new RiderLife(()=>.5)
    rider.begin(start)
    assert.equal(rider.mewtwoForm,'mega-mewtwo-'+start)
    rider.advance(19750)
    assert.notEqual(rider.mewtwoForm,'mega-mewtwo-'+start)
    rider.hold()
    const before=rider.mewtwoForm
    rider.advance(15000,true,true)
    assert.equal(rider.mewtwoForm,before)
    rider.advance(50,true)
    assert.notEqual(rider.mewtwoForm,before)
  }
})

test('Mega forms share four attacks and the Origin visitors retain signature and additional attacks',()=>{
  for(const form of ['mega-mewtwo-x','mega-mewtwo-y']){
    const names=islandMoves(form).map(m=>m.name)
    for(const name of ['Aura Sphere','Psychic','Psystrike','Shadow Ball'])assert.ok(names.includes(name),form+' '+name)
  }
  for(const [name,extra] of [['palkia','Hydro Pump'],['dialga','Flash Cannon'],['giratina','Shadow Ball']]){
    assert.ok(islandMoves(name).some(move=>move.name===extra))
  }
  for(const skill of FREE_SKILLS.filter(s=>['mewtwo','palkia','dialga','giratina','hoopa'].includes(s.caster)))
    assert.ok(SKILL_ART[skill.id],skill.id)
})
