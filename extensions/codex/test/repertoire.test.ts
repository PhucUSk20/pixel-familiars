import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORM_DATA,MOVE_DATA} from '../arena-move-data'
import {islandMoves} from '../island-skills'
import {MoveRotation} from '../arena-repertoire'
import {autoSkills} from '../auto-repertoire'
import {ArenaLife,FREE_GROUP_IDS} from '../arena-life'
import {ArenaField} from '../arena-field'

test('all forms get an entire non-repeating learnset including form replacements',()=>{
  const rotation=new MoveRotation(()=>.37)
  assert.equal(Object.keys(FORM_DATA).length,46)
  assert.equal(Object.keys(MOVE_DATA).length,438)
  let count=0
  for(const [form,info] of Object.entries(FORM_DATA)){
    const expected=new Set(info.moves.map(id=>MOVE_DATA[id].name))
    if(form==='mega-zygarde-complete')expected.delete('Core Enforcer')
    if(form==='necrozma-ultra')expected.add('Light That Burns the Sky')
    const anime:Record<string,string>={'kyurem-white':'Ice Burn','kyurem-black':'Freeze Shock',lugia:'Aeroblast',
      'mega-mewtwo-x':'Psystrike','mega-mewtwo-y':'Psystrike'}
    if(anime[form])expected.add(anime[form]+' (Anime)')
    if(form.endsWith('-crowned')){
      expected.delete('Iron Head')
      expected.add(form.startsWith('zacian')?'Behemoth Blade':'Behemoth Bash')
    }
    const bank=islandMoves(form)
    const seen=new Set<string>()
    for(const _ of bank){
      const move=bank[rotation.next(form,bank)]
      assert.equal(typeof move.art.charge,'function');assert.equal(typeof move.art.travel,'function')
      seen.add(move.name)
    }
    assert.deepEqual(seen,expected,form)
    assert.equal(bank.length,expected.size)
    count+=bank.length
  }
  assert.equal(count,4117)
})
test('form-only attacks are separated and both Megas keep their shared attacks',()=>{
  for(const [form,yes,no] of [
    ['necrozma-dawn','Moongeist Beam','Sunsteel Strike'],['necrozma-dusk','Sunsteel Strike','Moongeist Beam'],
    ['kyurem-black','Freeze Shock','Ice Burn'],['kyurem-white','Ice Burn','Freeze Shock'],
    ['mega-zygarde-complete','Nihil Light','Core Enforcer'],['zygarde-complete','Core Enforcer','Nihil Light'],
  ]){
    const names=islandMoves(form).map(m=>m.name)
    assert.ok(names.includes(yes)&&!names.includes(no),form)
  }
  for(const form of ['mega-mewtwo-x','mega-mewtwo-y']){
    const names=islandMoves(form).map(m=>m.name)
    for(const move of ['Psystrike','Shadow Ball','Psychic','Aura Sphere'])assert.ok(names.includes(move))
  }
})
test('Auto selects damage moves and long running visitors never require a manual summon',()=>{
  let seed=4
  const life=new ArenaLife(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296))
  for(const id of ['ray','deoxys','groudon','kyogre',...Object.values(FREE_GROUP_IDS).flat()]){
    const skills=autoSkills(life,id)
    assert.ok(skills.length>10,id)
    assert.ok(skills.every(s=>s.caster===id&&s.power>0&&s.launch<s.impact))
  }
  const seen=new Set<string>()
  for(let i=0;i<6000;i++){
    life.advance(100)
    for(const cast of life.free.casts)seen.add(cast.skill.name)
  }
  assert.ok(seen.size>15)
})
test('weather, terrain, aura, and Stellar clearing are scoped to the current visitors',()=>{
  const field=new ArenaField()
  const sync=(...names:string[])=>field.sync(names.map(name=>({id:name,name})),100)
  sync('primal-kyogre')
  assert.equal(field.strength('fire','reshiram',3),0)
  sync('primal-kyogre','primal-groudon','miraidon')
  assert.equal(field.strength('water','palkia',3),0)
  assert.equal(field.terrain,'Electric Terrain')
  sync('primal-groudon','miraidon','terapagos-stellar','yveltal')
  assert.equal(field.weather,undefined)
  assert.equal(field.terrain,'')
  assert.ok(field.strength('dark','hoopa-unbound',3)>1)
  sync()
  assert.equal(field.strength('dark','hoopa-unbound',3),1)
})
