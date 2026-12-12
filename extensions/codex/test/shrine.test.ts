import { ArenaLife } from '../arena-life'
import test from 'node:test'
import assert from 'node:assert/strict'
import { islandMoves,islandPose } from '../island-skills'
import { islandOriginFrame } from '../origin-trio'
import { islandPoint } from '../shrine'
import { SocialWorld } from '../social-world'

const roster:Record<string,string>={
  'mega-rayquaza':'Dragon Ascent','primal-groudon':'Precipice Blades','primal-kyogre':'Origin Pulse',
  'deoxys-normal':'Psycho Boost',arceus:'Judgment',palkia:'Spacial Rend',dialga:'Roar of Time',
  giratina:'Shadow Force',lunala:'Moongeist Beam',solgaleo:'Sunsteel Strike','necrozma-ultra':'Light That Burns the Sky',
  reshiram:'Blue Flare',zekrom:'Bolt Strike',kyurem:'Glaciate',xerneas:'Moonblast',yveltal:'Oblivion Wing',
  'zygarde-complete':'Core Enforcer','zacian-crowned':'Behemoth Blade','zamazenta-crowned':'Behemoth Bash',
  eternatus:'Eternabeam','ho-oh':'Sacred Fire',lugia:'Aeroblast',mewtwo:'Psystrike',
  'calyrex-ice-rider':'Glacial Lance','calyrex-shadow-rider':'Astral Barrage','mega-heatran':'Magma Storm',
  'terapagos-stellar':'Tera Starstorm','hoopa-unbound':'Hyperspace Fury','mega-latias':'Mist Ball',
  'mega-latios':'Luster Purge',koraidon:'Collision Course',miraidon:'Electro Drift'
}
test('all island forms lead with a named attack with artwork',()=>{
  for(const [form,name] of Object.entries(roster)){
    const moves=islandMoves(form)
    assert.equal(moves[0].name,name,form)
    for(const move of moves){
      assert.equal(typeof move.art.charge,'function',form)
      assert.equal(typeof move.art.travel,'function',form)
    }
  }
})
test('both tile axes give diagonal screen movement',()=>{
  for(const w of [480,900]){
    const p=islandPoint(100,100,w)
    for(const [x,y] of [[99,100],[101,100],[100,99],[100,101]]){
      const q=islandPoint(x,y,w)
      assert.ok(p.x!==q.x&&p.y!==q.y)
    }
  }
})
test('release frames align to the end of charge and stay in the supplied sheets',()=>{
  for(const [name,release,last] of [['dialga',7,15],['palkia',36,75],['giratina',9,15]] as const){
    assert.equal(islandOriginFrame(name,1),release)
    assert.equal(islandOriginFrame(name,0,0),release)
    assert.equal(islandOriginFrame(name,0,1),last)
  }
})
test('windup, release, and impact preserve caster and skill',()=>{
  const world=new SocialWorld(()=>.9)
  world.sync([{id:'a',name:'primal-kyogre',x:0,y:0},{id:'b',name:'lugia',x:120,y:0}])
  const a=world.actors.get('a')!
  a.state='charge';a.until=700;a.target='b'
  assert.ok(islandPose(a,600,0).forward<islandPose(a,50,0).forward)
  for(let i=0;i<14;i++)world.advance(50)
  assert.equal(world.spells[0].moveIndex,0)
  for(let i=0;i<16;i++)world.advance(50)
  assert.equal(world.bursts[0].caster,a.name)
  assert.equal(world.bursts[0].moveIndex,0)
})

test('Auto walkers can change depth while advancing and return to duel lanes',()=>{
  let seed=11
  const life=new ArenaLife(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296))
  let diagonal=false
  for(let i=0;i<1600&&!diagonal;i++){
    const {x,y}=life.groudon
    life.advance(50)
    diagonal=life.groudon.x!==x&&life.groudon.y!==y
  }
  assert.ok(diagonal)
  assert.ok(Math.abs(life.groudon.y-44)<=6)
  life.select('duel')
  assert.equal(life.groudon.targetY,44)
})
