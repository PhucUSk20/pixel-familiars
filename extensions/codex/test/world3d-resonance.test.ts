import {test} from 'node:test'
import assert from 'node:assert/strict'
import {choose,match,trios,type Voice} from '../world3d/resonance'
import {DAWN,Sanctuary} from '../world3d/mystery'
import {VALLEY} from '../world3d/regions'
import {World} from '../world3d/world'
import {ARENA} from '../world3d/gathering'
import {seeded} from '../world3d/geometry'
import {Vfx} from '../world3d/vfx'

const voice=(id:string):Voice=>({id,name:id+' Origin',center:[5,1,0],species:{color:[.8,.6,.3]}})
const ids=(team:Voice[])=>team.map(v=>v.id)
const everyone=trios.flatMap(t=>t.ids.map(voice))
test('the bell recognises actual Valley members across order and form changes',()=>{
  for(const trio of trios){
    for(const id of trio.ids)assert.ok(ARENA.members.some(m=>m.id===id))
    assert.equal(match([...trio.ids].reverse()).key,trio.key)
    assert.equal(match(ids(choose(everyone,[trio.ids[2]]))).key,trio.key)
    assert.equal(choose(everyone,[trio.ids[2]])[0].id,trio.ids[2])
  }
  assert.equal(match(['dialga','dialga','giratina']).key,'lanterns')
  assert.equal(match(ids(choose(everyone,['lugia','dialga']))).key,'lanterns')
  assert.equal(choose(everyone.slice(0,2),['unknown']).length,2)
})
test('all blessings have bounded finite effects, a fixed lifetime and independent snapshots',()=>{
  for(const recipe of [...trios,{key:'lanterns',ids:['groudon','dialga','lugia']}]){
    const s=new Sanctuary(DAWN,0),team=recipe.ids.map(voice)
    s.chorus.bind(team)
    team[0].id='gone';team[0].center[0]=44
    assert.equal(s.chorus.voices[0].id,recipe.ids[0])
    assert.equal(s.chorus.voices[0].center[0],5)
    const fx=new Vfx()
    for(const t of [7,9.4,11.9])assert.ok(s.strike(t,false))
    let time=11.9
    for(let i=0;i<281;i++){
      time+=s.step(100,time)/1000
      if(i%20===0)for(const still of [false,true]){
        fx.begin(time)
        s.shine(fx,time,still)
        for(const data of Object.values(fx.data))assert.ok(data.every(Number.isFinite))
        assert.ok(fx.total<480)
      }
    }
    assert.equal(time<39,recipe.key==='rift')
    s.finish(time)
    assert.ok(s.fading)
    assert.equal(s.progress(time+5,false),0)
    assert.equal(s.step(100,time+5),100)
  }
})
test('the shrine leaves room for the third invited pet, without changing residents',()=>{
  const members=ARENA.members.filter(m=>trios[0].ids.some(id=>id===m.id))
  const world=new World(seeded(9),false,members.slice(0,2),VALLEY)
  world.open(members)
  world.sanctuary=new Sanctuary(DAWN,0)
  world.gathering!.update()
  assert.equal(world.gathering!.wanted?.id,members[2].id)
  assert.equal(world.residents.size,0)
})
