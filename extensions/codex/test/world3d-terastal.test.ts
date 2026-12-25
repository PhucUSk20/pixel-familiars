import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {LINEUPS} from '../world3d/evolution'
import {VALLEY} from '../world3d/regions'
import {typesOf} from '../world3d/lore'
import {Listener} from '../world3d/listener'
import {BREAK,CLOSE,EIGHTEEN,ENTRANCE,GIFT,MOST,STELLAR,TONE,jewel} from '../world3d/terastal'
import {OWN_MODELS,checkGLB,type Slot} from '../spark-glb'
import {Vfx} from '../world3d/vfx'

const party=(...names:Slot[])=>names.map((n,i)=>({id:n===STELLAR?'terapagos':'p'+i,name:n,forms:[n]}))
const steps=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*25;i++){w.advance(40);each?.()}}

test('Spark brings its own model of Terapagos in its Stellar form',()=>{
  const file=OWN_MODELS['Terapagos Stellar']!,{json}=checkGLB(readFileSync(new URL('../models/'+file,import.meta.url)))
  assert.deepEqual(json.animations.map((a:{name:string})=>a.name).sort(),['attack','charge','hurt','idle','roar','walk'])
  const jewels=json.nodes.filter((n:{name?:string})=>/^jewel\d+$/.test(n.name??''));assert.equal(jewels.length,18)
})
test('Terapagos arrives in crystal, clears the weather and Terastallizes who is near',()=>{
  const w=new World(seeded(3),false,party(STELLAR,'Dialga','Xerneas','Zacian'),VALLEY,1),ear=new Listener(),heard:string[]=[]
  w.skies.now.rain=.5;w.skies.now.storm=.4
  const listen=()=>{for(const c of ear.hear(w,()=>({x:.5,y:.5})))heard.push(c.kind)}
  listen();steps(w,1,listen)
  const pet=w.creatures.find(c=>c.name===STELLAR)!
  assert.equal(w.terastal.rising,pet);assert.ok(pet.swell<.1&&pet.hold);assert.equal(w.terastal.given,0)
  steps(w,BREAK-.8,listen);assert.ok(w.terastal.given>0&&w.terastal.given<=MOST);assert.ok(w.wilds.troops.some(t=>t.awe))
  assert.match(w.headline,/Teraform Zero|arrives|Terastallized/)
  steps(w,ENTRANCE-BREAK+.4,listen);assert.ok(!pet.passage&&!pet.hold&&pet.swell===1)
  steps(w,5,listen)
  assert.ok(w.skies.now.rain<.02&&w.skies.now.storm<.02,'the sky is clear')
  const gifted=w.creatures.filter(c=>w.terastal.of(c.id));assert.ok(gifted.length)
  for(const c of gifted){const g=w.terastal.of(c.id)!,[r,,,k]=w.terastal.skin(c.id);assert.ok((typesOf(c.name as Slot) as readonly string[]).includes(g.type),'one of its own types');assert.equal(r,TONE[g.type][0]);assert.ok(k>.95)}
  assert.ok(heard.includes('tera')&&heard.includes('crystal')&&heard.includes('roar'));assert.ok(!heard.includes('gate'))
  assert.equal(w.terastal.arrivals,1);assert.equal(w.terastal.of(pet.id),undefined,'it needs none itself')
  // It wears off, and everything drawn stays within bounds.
  steps(w,GIFT+16);for(const c of gifted)if(w.find(c.id)&&!w.terastal.of(c.id))assert.deepEqual(w.terastal.skin(c.id),[0,0,0,0])
  assert.equal(w.terastal.arrivals,1,'one entrance only')
})
test('another body breaks the crystal',()=>{
  const w=new World(seeded(2),false,LINEUPS.find(l=>l.gen===4)!.members,VALLEY,1);steps(w,.4)
  const dialga=w.creatures.find(c=>c.id==='dialga')!;assert.ok(w.terastal.give(w,dialga,[0,0,0]));assert.ok(!w.terastal.give(w,dialga,[0,0,0]))
  steps(w,CLOSE+.5);assert.ok(w.terastal.skin('dialga')[3]>.9)
  for(let i=0;i<20&&!w.morph;i++){w.evolve('dialga');steps(w,1)}
  assert.ok(w.morph);steps(w,1.6);assert.ok(w.terastal.skin('dialga')[3]<.05)
})
test('there is a jewel for each of the eighteen types',()=>{
  assert.equal(new Set(EIGHTEEN).size,18)
  for(const type of EIGHTEEN){const vfx=new Vfx();vfx.begin(0);jewel(vfx,type,[0,0,0],1,.4,1);const gems=(vfx as unknown as {counts?:Record<string,number>}).counts?.gem;if(gems!==undefined)assert.ok(gems>10&&gems<40,type)}
})
