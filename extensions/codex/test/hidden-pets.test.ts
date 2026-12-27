import test from 'node:test'
import assert from 'node:assert/strict'
import {ArenaLife} from '../arena-life'
import {AVIAN_FORMS} from '../avian-life'
import {GALAR_FORMS} from '../galar-life'
import {KALOS_FORMS} from '../kalos-life'
import {UNOVA_FORMS} from '../unova-life'
import {RIDER_FORMS} from '../rider-life'
import {PORTAL_FORMS} from '../portal-paradox-life'
import {PET_CATALOG,blockedEncounters,catalogByGeneration,hiddenForms,isHiddenForm,readHiddenPets} from '../hidden-pets'

/** Every sprite name Spark can bring, as arena-webview loads them. */
const WORLD_FORMS=['regigigas','ray','groudon','kyogre','arceus','palkia','dialga','giratina','lunala','solgaleo',
  ...['normal','dawn','dusk','ultra'].map(form=>`necrozma-${form}`),...UNOVA_FORMS,...KALOS_FORMS,...GALAR_FORMS,...AVIAN_FORMS,...RIDER_FORMS,...PORTAL_FORMS,
  ...['normal','attack','defense','speed'].map(form=>`deoxys-${form}`)]

test('readHiddenPets keeps only known pets, once each, and ignores anything else',()=>{
  assert.deepEqual(readHiddenPets(['latias','heatran','latias','pikachu',3,null]),['latias','heatran'])
  assert.deepEqual(readHiddenPets('latias'),[])
  assert.deepEqual(readHiddenPets(undefined),[])
})

test('every world sprite belongs to exactly one catalog pet',()=>{
  for(const form of WORLD_FORMS){
    const owners=PET_CATALOG.filter(pet=>pet.forms.includes(form))
    assert.equal(owners.length,1,form)
  }
  assert.equal(PET_CATALOG.length,32)
})

test('hidden pets map to their Arena forms, including the renamed residents',()=>{
  const forms=hiddenForms(['heatran','latios','ray'])
  assert.equal(isHiddenForm('mega-heatran',forms),true)
  assert.equal(isHiddenForm('mega-latios',forms),true)
  assert.equal(isHiddenForm('ray',forms),true)
  assert.equal(isHiddenForm('mega-rayquaza',forms),true)
  assert.equal(isHiddenForm('mega-latias',forms),false)
  const deoxys=hiddenForms(['deoxys'])
  for(const form of ['deoxys-normal','deoxys-attack','deoxys-defense','deoxys-speed'])assert.equal(isHiddenForm(form,deoxys),true)
})

test('the picker lists generations in order and pets by power within each',()=>{
  const groups=catalogByGeneration()
  assert.deepEqual(groups.map(group=>group.generation),[1,2,3,4,5,6,7,8,9])
  for(const group of groups){
    const totals=group.pets.map(pet=>pet.bst)
    assert.deepEqual(totals,[...totals].sort((a,b)=>b-a),`Gen ${group.generation}`)
    for(const pet of group.pets){assert.equal(pet.generation,group.generation);assert.ok(pet.peak>=pet.bst,pet.id)}
  }
  assert.equal(groups.flatMap(group=>group.pets).length,PET_CATALOG.length)
})

test('an encounter is blocked when any of its cast is hidden',()=>{
  assert.deepEqual([...blockedEncounters([])],[])
  assert.deepEqual([...blockedEncounters(['heatran'])],['rider'])
  assert.deepEqual([...blockedEncounters(['latias'])],['hoopa'])
  assert.deepEqual([...blockedEncounters(['latios','heatran'])].sort(),['hoopa','rider'])
  assert.deepEqual([...blockedEncounters(['deoxys','ray','arceus'])],[])
})

test('blocked encounters are never summoned by hand, by Auto or by Summon All',()=>{
  const life=new ArenaLife(()=>.5)
  life.setBlocked(blockedEncounters(['heatran','latias']))
  assert.equal(life.summonRider(),false)
  assert.equal(life.summonPortal('hoopa'),false)
  assert.equal(life.summonPortal('paradox'),true)
  const all=new ArenaLife(()=>.5)
  all.setBlocked(blockedEncounters(['heatran','latias','latios']))
  assert.ok(all.summonAll())
  assert.equal(all.rider.active,false)
  assert.equal(all.hoopa.active,false)
  assert.equal(all.avian.hasMewtwo,false)
  assert.equal(all.paradox.active,true)
  const auto=new ArenaLife(()=>.5)
  auto.setBlocked(blockedEncounters(['heatran','latias']))
  for(let t=0;t<400000;t+=100){auto.advance(100);assert.equal(auto.rider.active,false);assert.equal(auto.hoopa.active,false)}
})

test('blocking an encounter that is on stage sends it away',()=>{
  const life=new ArenaLife(()=>.5)
  assert.ok(life.summonRider());assert.ok(life.summonPortal('hoopa'))
  life.setBlocked(blockedEncounters(['heatran','latios']))
  assert.equal(life.rider.active,false)
  assert.equal(life.hoopa.active,false)
})

test('the hiddenPets setting offers exactly the catalog pets',async()=>{
  const {readFile}=await import('node:fs/promises')
  const manifest=JSON.parse(await readFile(new URL('../../../package.json',import.meta.url),'utf8'))
  const setting=manifest.contributes.configuration.properties['pixelPet.hiddenPets']
  assert.deepEqual(setting.items.enum,PET_CATALOG.map(entry=>entry.id))
  const stay=manifest.contributes.configuration.properties['pixelPet.residentPets']
  assert.deepEqual(stay.items.enum,setting.items.enum);assert.equal(stay.maxItems,undefined,'any number may live there')
})
