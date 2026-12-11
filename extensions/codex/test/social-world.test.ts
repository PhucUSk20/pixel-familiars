import test from 'node:test'
import assert from 'node:assert/strict'
import {SocialWorld,clashKind,spellsMeet,type Spell} from '../social-world'

test('pending charge recovers when its target leaves and waits while held',()=>{
 const world=new SocialWorld(()=>.9,1000);world.sync([{id:'a',name:'kyogre',x:0,y:0},{id:'b',name:'groudon',x:100,y:0}])
 const a=world.actors.get('a')!;a.state='charge';a.target='b';a.until=0;a.next=100000
 world.suspended.add('a');world.advance(50);assert.equal(world.spells.length,0);assert.equal(a.state,'charge')
 world.suspended.clear();world.sync([{id:'a',name:'kyogre',x:0,y:0}]);world.advance(50);assert.equal(a.state,'roam');assert.equal(a.target,undefined)
 for(let i=0;i<100;i++)world.touch('a');assert.ok(world.bursts.length<=48)
})
test('all actors choose independent targets and actions without a group requirement',()=>{
 let seed=4;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},world=new SocialWorld(random,1000)
 world.sync([{id:'a',name:'kyogre',x:0,y:0},{id:'b',name:'groudon',x:100,y:0},{id:'c',name:'rayquaza',x:50,y:100}])
 for(let i=0;i<2000;i++)world.advance(50)
 assert.ok(world.interactions>10);assert.ok([...world.actors.values()].every(a=>a.target&&a.target!==a.id));assert.ok(world.spells.length<=32);assert.ok(world.bursts.length<=48)
})
test('swept spell collisions detect crossings between frames and respect height',()=>{
 const spell=(id:number,x:number,z=0):Spell=>({id,owner:String(id),kind:'fire',x,y:0,z,from:{x:0,y:0,z},to:{x:100,y:0,z},age:0,duration:500,radius:2})
 assert.equal(spellsMeet(spell(1,60),spell(2,40),{x:40,y:0,z:0},{x:60,y:0,z:0}),true)
 assert.equal(spellsMeet(spell(1,60,30),spell(2,40),{x:40,y:0,z:30},{x:60,y:0,z:0}),false)
 assert.equal(clashKind('water','fire'),'steam');assert.equal(clashKind('fire','fire'),'merge');assert.equal(clashKind('psychic','wind'),'burst')
})

test('opposing physical shots clash and create steam instead of hitting pets',()=>{
 const world=new SocialWorld(()=>0,1000);world.sync([{id:'water',name:'kyogre',x:0,y:0},{id:'fire',name:'groudon',x:100,y:0}])
 for(const actor of world.actors.values())actor.next=100000
 world.cast('water','fire','water');world.cast('fire','water','fire')
 for(let i=0;i<7;i++)world.advance(50)
 assert.equal(world.clashes,1);assert.equal(world.spells.length,0);assert.ok(world.bursts.some(b=>b.kind==='steam'))
 assert.ok([...world.actors.values()].every(a=>a.reaction===0))
})
test('removed actors and held actors cannot initiate social attacks',()=>{
 const world=new SocialWorld(()=>.9,1000);world.sync([{id:'a',name:'kyogre',x:0,y:0},{id:'b',name:'groudon',x:100,y:0}]);world.suspended.add('a')
 for(let i=0;i<200;i++)world.advance(50)
 assert.equal(world.interactions,0);world.sync([{id:'b',name:'groudon',x:100,y:0}]);assert.equal(world.actors.has('a'),false)
 world.touch('b');assert.equal(world.actors.get('b')!.state,'greet');assert.ok(world.actors.get('b')!.reaction>0)
})
