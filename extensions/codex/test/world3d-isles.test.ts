import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {orthographic,project,type Vec3} from '../world3d/gl'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {ground} from '../world3d/lantern'
import {glance} from '../world3d/rig-motion'
import {moodOf,statureOf} from '../world3d/stature'
import {CHANGES,LINEUPS,formsOf} from '../world3d/evolution'
import {grown} from '../world3d/wilds'

const valley=(seed:number)=>{const random=seeded(seed),world=new World(random,false,shuffled(ARENA.members,random).slice(0,4),VALLEY);world.open(ARENA.members);return world}
const look=(world:World,x:number,z:number,half:number)=>{
  const yaw=.785,pitch=.524,at:Vec3=[x,world.place.surface(x,z),z],{matrix}=orthographic([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],at,half,half/1.25,100)
  Object.assign(world.effects.view,{x,z,half,reach:half/1.25/Math.sin(pitch)});world.frame={half,tall:half/1.25,yaw,rise:Math.tan(pitch),at:p=>project(matrix,p)}
}
const GROVE=ground(320,290,106)

test('the two floating islands are ground to stand on, and nobody walks off them',()=>{
  const {place}=valley(3)
  assert.equal(place.isles.length,2)
  for(const isle of place.isles){
    let room=0,wide=0
    for(let i=0;i<900;i++){
      const a=i*2.39996,r=isle.r*Math.sqrt(i/900),x=isle.x+Math.cos(a)*r,z=isle.z+Math.sin(a)*r
      // The outline is not a circle: outside it is the land below.
      if(place.isleAt(x,z)!==isle||!place.footing(x,z,.35))continue
      room++;if(place.footing(x,z,1.5))wide++
      assert.ok(Math.abs(place.surface(x,z)-isle.y)<1.5)
      assert.ok(place.within(x,z)>.5,'close to the edge')
    }
    assert.ok(room>300&&wide>120,room+' '+wide)
    // No way on foot leads there, and flyers rise well before they reach it.
    const net=place.trails(1,4),[sx,sz]=place.settle(isle.x,isle.z,(x,z)=>place.isleAt(x,z)===isle&&place.footing(x,z,1))
    assert.equal(net.route(...place.region.home,sx,sz,1500),undefined)
    const out=isle.r+1,k=Math.hypot(isle.x,isle.z),near=place.clearance(isle.x*(1-out/k),isle.z*(1-out/k))
    assert.ok(near>isle.y*.7,'a flyer would fly into the rock: '+near.toFixed(1)+' of '+isle.y.toFixed(1))
  }
})

test('spirits live in every part of the map, however the viewer looks at it',()=>{
  for(const seed of [2,5]){
    const world=valley(seed),{place}=world,corners:[string,number,number][]=[['shrine island',place.isles[0].x,place.isles[0].z],['garden island',place.isles[1].x,place.isles[1].z],['maple grove',...GROVE],
      ['village',...ground(140,520,30)],['rice',...ground(780,810,9)],['forest',...ground(1470,680,46)],['court',...ground(850,390,76)],['south',...ground(1300,850,10)]]
    // Close to one corner: the others keep theirs.
    look(world,...GROVE,8)
    const missing=new Map<string,number>();let checks=0
    for(let t=0;t<50;t+=.05){
      world.advance(50)
      if(Math.round(t*20)%20)continue
      checks++
      const all=world.wilds.troops.filter(t=>t.shown>.3).flatMap(t=>t.spirits)
      for(const [name,x,z] of corners)if(!all.some(s=>Math.hypot(s.x-x,s.z-z)<11))missing.set(name,(missing.get(name)??0)+1)
      for(const s of all)assert.ok(s.aloft||place.footing(s.x,s.z,.3),'a spirit stands nowhere')
    }
    for(const [name,n] of missing)assert.ok(n<checks*.3,seed+': nobody at the '+name+' '+n+'/'+checks)
  }
})

test('pets visit the floating islands and the maple grove by themselves, and at once when the viewer looks there',()=>{
  const world=valley(1),{place}=world,seen=new Set<string>(),old=new Map<string,Vec3>()
  // Where they go is up to them. Most often all three had a visitor within three minutes, now and then it takes twice as long.
  for(let t=0;t<700&&seen.size<3;t+=.05){
    world.advance(50)
    for(const c of world.creatures){
      const [x,,z]=c.position,isle=place.isleAt(x,z),o=old.get(c.id)
      if(isle)seen.add('isle'+place.isles.indexOf(isle));else if(Math.hypot(x-GROVE[0],z-GROVE[1])<9)seen.add('grove')
      // Walkers get there by light and never slide through the air.
      if(o&&!c.passage)assert.ok(Math.hypot(x-o[0],z-o[2])<1.3,c.name+' jumps')
      if(o&&!c.passage&&!c.leaping&&c.stature.habitat==='land')assert.ok(Math.abs(c.position[1]-o[1])<1.6,c.name+' falls '+(c.position[1]-o[1]).toFixed(1))
      old.set(c.id,[...c.position])
    }
  }
  assert.equal(seen.size,3,[...seen].join())
  for(const [x,z] of [[place.isles[0].x,place.isles[0].z],[place.isles[1].x,place.isles[1].z],GROVE]){
    look(world,x,z,11)
    let there=0
    for(let t=0;t<24;t+=.05){world.advance(50);if(t>9&&world.creatures.some(c=>Math.hypot(c.position[0]-x,c.position[2]-z)<11&&world.frame!.at(c.center).every(v=>Math.abs(v)<1)))there++}
    assert.ok(there>200,'pets in the picture '+there+'/300')
  }
})

test('Kyurem walks, and only the one it took in lends it flight',()=>{
  assert.equal(statureOf('Kyurem').habitat,'land');assert.ok(moodOf('White Kyurem').up[1]<moodOf('Zekrom').up[0])
  const world=new World(seeded(4),false,LINEUPS.find(l=>l.gen===5)!.members,5),kyurem=world.creatures.find(c=>c.name==='Kyurem')!
  for(let k=0;k<900;k++){world.advance(50);if(world.find(kyurem.id)===kyurem)assert.equal(kyurem.air,0)}
})

test('the pets of Paldea look around without a jerk, and have their battle forms',()=>{
  let most=0,low=0,high=0,still=0
  for(let t=0;t<120;t+=1/60){const a=glance(t),d=Math.abs(glance(t+1/60)-a)*60;most=Math.max(most,d);low=Math.min(low,a);high=Math.max(high,a);if(d<.001)still++}
  assert.ok(low<-.6&&high>.6);assert.ok(most<2.2,'too quick '+most);assert.ok(still>120*60*.45,'it never rests its eyes')
  const forms=LINEUPS.find(l=>l.gen===9)!.members
  // Koraidon and Miraidon arrive ready for battle and stay that way. Their other form only stands in when that model is missing.
  for(const [id,battle] of [['koraidon','Koraidon Apex Build'],['miraidon','Miraidon Ultimate Mode']] as const){
    const member=forms.find(m=>m.id===id)!
    assert.deepEqual(member.forms,[battle]);assert.deepEqual(formsOf(member,()=>true),[battle]);assert.deepEqual(formsOf(member,n=>n!==battle),[member.spare]);assert.deepEqual(formsOf(member,()=>false),[])
  }
  // Terapagos comes only in its strongest form, for which Spark has a model of its own.
  assert.deepEqual(forms.find(m=>m.id==='terapagos')!.forms,['Terapagos Stellar']);assert.ok(!CHANGES.some(c=>c.to.startsWith('Terapagos')))
})

test('spirits have fixed homes, and the viewer chooses how many there are and how large',()=>{
  const homes=(world:World)=>world.wilds.troops.map(t=>[...t.home,...t.spirits.map(s=>s.kind+s.robe*10+s.size)].join()),run=(world:World,s:number)=>{for(let t=0;t<s;t+=.05)world.advance(50)}
  const first=valley(1),again=valley(77);look(again,...GROVE,8)
  run(first,1);run(again,1)
  // Another day, another view: the same spirits live at the same places.
  assert.deepEqual(homes(again),homes(first))
  const usual=homes(first),{wilds}=first,count=wilds.number
  assert.ok(count>60,'only '+count)
  // Most of them have company, and they do not all look the same.
  assert.ok(wilds.troops.filter(t=>t.spirits.length>1).length>wilds.troops.length*.5,'they live alone');assert.equal(new Set(wilds.troops.flatMap(t=>t.spirits.map(s=>s.kind))).size,4)
  look(first,...GROVE,6);run(first,20)
  assert.deepEqual(homes(first),usual)
  // Only those on a journey are elsewhere.
  for(const t of wilds.troops)if(!t.trip&&!t.span&&!t.base)for(const s of t.spirits)assert.ok(Math.hypot(s.x-t.home[0],s.z-t.home[1])<16,'far from home')
  // More of them: everyone stays, and others join. Fewer: the last to come leave in light.
  wilds.populate(2,1);run(first,6)
  assert.ok(wilds.number>=count*1.8,wilds.number+' of '+count*2);assert.deepEqual(homes(first).slice(0,usual.length),usual)
  wilds.populate(.5,1);run(first,1);assert.ok(wilds.troops.length>usual.length,'they vanish at once')
  run(first,8);assert.ok(Math.abs(wilds.number-count/2)<5);assert.deepEqual(homes(first),usual.slice(0,wilds.troops.length))
  wilds.populate(0,1);run(first,8);assert.equal(wilds.troops.length,0)
  wilds.populate(1,1);run(first,2);assert.deepEqual(homes(first),usual)
  const plain=grown(first);wilds.populate(1,2);assert.equal(grown(first),plain*2)
  // Nonsense from outside changes nothing for the worse.
  wilds.populate(NaN,1e9);assert.equal(grown(first),plain*2);run(first,1);assert.equal(wilds.number,count)
})
