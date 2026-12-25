import test from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {VALLEY} from '../world3d/regions'
import {Feasts,PREVIEW,calendar} from '../world3d/feasts'
import {FEASTS} from '../world3d/choices'
import {LANTERNS} from '../world3d/wilds'
import {awed,GREET} from '../world3d/homage'

const at=(...d:[number,number,number,number?])=>calendar(new Date(d[0],d[1]-1,d[2],d[3]??12))
const make=(seed=3,date=new Date(2026,5,10,12))=>{const w=new World(seeded(seed),false,[{id:'lugia',name:'Lugia',forms:['Lugia']},{id:'dialga',name:'Dialga',forms:['Dialga']},{id:'zacian',name:'Zacian',forms:['Zacian']}],VALLEY,1);(w as {feasts:Feasts}).feasts=new Feasts(seeded(seed+1),()=>date);return w}
const steps=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*25;i++){w.advance(40);each?.()}}

test('festivals follow the calendar',()=>{
  assert.deepEqual(at(2026,12,31,12).feasts,[]);assert.deepEqual(at(2026,12,31,20),{feasts:['newyear'],eve:true});assert.deepEqual(at(2027,1,1,1),{feasts:['newyear'],eve:true});assert.deepEqual(at(2027,1,1,9).feasts,[])
  // The Lunar New Year of 2026 is 17 February, that of 2027 is 6 February.
  assert.deepEqual(at(2026,2,15,20).feasts,[]);assert.deepEqual(at(2026,2,16,20),{feasts:['tet'],eve:true});assert.deepEqual(at(2026,2,17),{feasts:['tet'],eve:false});assert.deepEqual(at(2026,2,23).feasts,['tet']);assert.deepEqual(at(2026,2,24).feasts,[]);assert.deepEqual(at(2027,2,6).feasts,['tet'])
  assert.deepEqual(at(2026,9,25,20).feasts,['moon']);assert.deepEqual(at(2026,12,13).feasts,['meteors']);assert.deepEqual(at(2026,8,12).feasts,['meteors'])
})
test('on New Year\u2019s Eve lanterns rise all over the island, and the bell greets the year',()=>{
  let date=new Date(2026,11,31,23,59,50);const w=make();(w as {feasts:Feasts}).feasts=new Feasts(seeded(9),()=>date)
  const most=LANTERNS[1];let high=0;steps(w,30,()=>{high=Math.max(high,w.wilds.lanterns.length)})
  assert.ok(w.feasts.dark>.95);assert.ok(high>most,'more than after the bell: '+high)
  const xs=w.wilds.lanterns.map(l=>l.x);assert.ok(Math.max(...xs)-Math.min(...xs)>w.place.radius,'over the whole island')
  const {strokes}=w.bell;date=new Date(2027,0,1,0,0,4);steps(w,18);assert.ok(w.bell.strokes>strokes)
  date=new Date(2027,0,1,9);steps(w,30);assert.ok(w.feasts.dark<.05);w.feasts.on=false
})
test('the Lunar New Year brings blossoms in the middle of winter',()=>{
  const w=make(3,new Date(2026,1,18,10));w.seasons.choose('calendar');steps(w,12);assert.equal(w.seasons.season,'spring');assert.ok(w.seasons.bloom>.9)
  w.feasts.on=false;steps(w,16);assert.notEqual(w.seasons.guest,'spring');assert.ok(w.seasons.bloom<.05)
  const off=make(3,new Date(2026,1,18,10));off.seasons.choose('off');steps(off,3);assert.equal(off.seasons.season,undefined,'a map as painted stays so')
})
test('rare nights are rare, last a while, and can be shown',()=>{
  const w=make(5);assert.equal(w.feasts.show('nonsense'),false)
  for(const f of FEASTS){assert.ok(w.feasts.show(f));assert.ok(w.feasts.holds(f));steps(w,2)}
  assert.ok(w.feasts.holds('aurora'));steps(w,20);assert.ok(w.feasts.aurora>.5)
  w.feasts.show('meteors');steps(w,24);assert.ok(w.feasts.fallen>5);assert.ok(w.feasts.meteors.length<=6)
  steps(w,PREVIEW-20);assert.ok(!w.feasts.holds('meteors'));steps(w,20);assert.equal(w.feasts.aurora,0)
  // Many nights with an even draw: about one in fifty has meteors.
  const {random}={random:seeded(77)};let rare=0;const f=new Feasts(random,()=>new Date(2026,5,10,12)),fake=w as World
  let dusk=0;const {place}=fake,real=place.dusk;place.dusk=()=>dusk
  for(let n=0;n<1500;n++){(f as unknown as {luck?:string}).luck=undefined;f.dark=0;dusk=.2;f.update(fake,.01);dusk=.7;f.dark=0;f.update(fake,.01);if(f.luck)rare++}
  place.dusk=real;assert.ok(rare>10&&rare<60,'rare nights: '+rare)
})
test('spirits greet the legends that go by and keep resting ones company',()=>{
  let bowed=0,up=0,near=0,sat=0
  for(const seed of [3,11]){
    const w=make(seed);w.seasons.choose('summer');const {homage}=w.wilds
    for(let i=0;i<90*25;i++){w.advance(40);if(i%10)continue
      for(const t of w.wilds.troops){if(t.awe&&t.awe.t>0)for(const s of t.spirits){if(s.bow>.4)bowed++;if(s.bow<-.3)up++}if(t.game==='near'){near++;sat+=t.spirits.filter(s=>s.sit>.8).length;const c=w.find(t.pet);if(c)for(const s of t.spirits)assert.ok(Math.hypot(s.x-c.center[0],s.z-c.center[2])>c.radius*.6,'nobody sits inside a pet')}}}
    assert.ok(homage.greeted>4,'greetings '+homage.greeted);assert.ok(w.wilds.aglow<=LANTERNS[1]+6)
  }
  assert.ok(bowed>20&&up>20,'they look up and bow '+[bowed,up]);assert.ok(near>0&&sat>0,'and sit down beside them '+[near,sat])
  const a={at:[0,0,0] as [number,number,number],t:0,life:GREET,bows:true,lamps:0},s={offset:0}
  let last=0;for(let t=0;t<GREET;t+=.04){const v=awed({...a,t},s);assert.ok(Math.abs(v-last)<.12,'no jerk');last=v}
})
