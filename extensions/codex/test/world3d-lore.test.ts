import {test} from 'node:test'
import assert from 'node:assert/strict'
import {slots,type Slot} from '../spark-glb'
import {PET_CATALOG} from '../hidden-pets'
import {LINEUPS} from '../world3d/evolution'
import {LEARNED} from '../world3d/moves'
import {ARENA,CROWD,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {World} from '../world3d/world'
import {STORIES,TYPE_COLOR,cardOf,catalogId,typesOf} from '../world3d/lore'

test('every pet and every form has a card',()=>{
  const members=LINEUPS.flatMap(l=>l.members),known=new Set(PET_CATALOG.map(p=>p.id))
  assert.deepEqual([...STORIES].sort(),members.map(m=>m.id).sort())
  for(const m of members){
    assert.ok(known.has(catalogId(m.id)),m.id+' can be switched off in the pet picker')
    for(const form of m.forms){
      const card=cardOf({id:m.id,name:form,forms:m.forms,species:{name:form}})
      assert.ok(card.types.length&&card.types.every(t=>TYPE_COLOR[t]),form)
      assert.ok(card.story.length>40&&card.story.length<190,form+' '+card.story.length)
      assert.match(card.size,/^\d+(\.\d)? m (tall|long)/,form)
      assert.ok(card.moves.length&&!card.moves.some(n=>n.includes('(')),form)
      assert.deepEqual(card.others,m.forms.filter(f=>f!==form))
      assert.ok(card.gen>=1&&card.gen<=9)
    }
  }
  assert.ok(slots.every((s:Slot)=>typesOf(s)&&LEARNED[s]))
  assert.match(cardOf({id:'eternatus',name:'Eternamax Eternatus',forms:['Eternatus','Eternamax Eternatus'],species:{name:'Eternamax Eternatus'}}).size,/^100 m long \(drawn at 40 m\)$/)
  // White text on the labels is readable: at least 4.5 to 1.
  for(const [type,color] of Object.entries(TYPE_COLOR)){
    const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    assert.ok(1.05/(.2126*r+.7152*g+.0722*b+.05)>=4.5,type)
  }
})

test('pets that are switched off walk away and do not come back',()=>{
  for(const seed of [1]){
    const random=seeded(seed),world=new World(random,false,shuffled(ARENA.members,random).slice(0,3),VALLEY)
    world.open(ARENA.members)
    for(let t=0;t<50;t+=1/20)world.advance(50)
    const here=world.creatures.map(c=>c.id),off=new Set(here.slice(0,3)),rest=ARENA.members.filter(m=>!off.has(m.id))
    world.gathering!.invite(rest)
    let gone=-1
    for(let t=0;t<110;t+=1/20){
      world.advance(50)
      const left=world.creatures.some(c=>off.has(c.id))
      if(!left&&gone<0)gone=t
      if(gone>=0)assert.ok(!left,'somebody came back')
      assert.ok(world.creatures.length>=2&&world.creatures.length<=CROWD+1)
    }
    assert.ok(gone>=0&&gone<100,'they left after '+gone)
    // Only three pets remain on the list.
    const few=rest.slice(0,3);world.gathering!.invite(few)
    for(let t=0;t<200&&!world.creatures.every(c=>few.some(m=>m.id===c.id));t+=1/20)world.advance(50)
    assert.ok(world.creatures.every(c=>few.some(m=>m.id===c.id)),world.creatures.map(c=>c.id).join())
  }
})
