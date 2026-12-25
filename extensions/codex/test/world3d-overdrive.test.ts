import test from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {AWAKENINGS} from '../world3d/evolution'
import {VALLEY} from '../world3d/regions'
import {DRIVES,FUSED,LINGER,ROLES,TONES,heatOf,rolesOf,shows} from '../world3d/overdrive'
import {Overdrive} from '../world3d/overdrive'
import type {Slot} from '../spark-glb'

const five:Slot[]=['Reshiram','Zekrom','White Kyurem','Black Kyurem','Xerneas']
/** A stage with one pet that does only what the test says. */
const stage=(name:string)=>{
  const pet={id:'a',species:{name},aura:undefined as unknown,firing:false,dueling:false,charge:0,release:0,air:0,passage:undefined as unknown},actor={state:'roam'}
  const world={creatures:[pet],find:(id:string)=>id==='a'?pet:undefined,social:{actors:new Map([['a',actor]])}} as unknown as World,drive=new Overdrive()
  return {pet,actor,drive,run(seconds:number,each?:(p:number)=>void){for(let i=0;i<seconds*25;i++){drive.update(world,.04);each?.(drive.power('a'))}return drive.power('a')}}
}
test('five pets have a second state that can also be called',()=>{
  assert.deepEqual(Object.keys(DRIVES).sort(),[...five].sort());assert.deepEqual(Object.keys(ROLES).sort(),[...five].sort())
  for(const name of five)assert.match(AWAKENINGS[name]!.call,name==='Xerneas'?/Active Mode/:/Overdrive/)
})
test('the power wakes for an effort, stays a while and goes out without a step',()=>{
  for(const name of five){
    const s=stage(name);assert.equal(s.run(5),0,name+' rests dark')
    let last=0;const smooth=(p:number)=>{assert.ok(Math.abs(p-last)<.06,'no jump');last=p}
    s.actor.state='charge';assert.equal(s.run(2,smooth),1);s.actor.state='roam'
    assert.equal(s.run(LINGER-2,smooth),1);assert.equal(s.run(6,smooth),0)
    s.pet.aura={};assert.equal(s.run(2),1)
  }
})
test('the tail engine runs in flight, but Xerneas needs more than that',()=>{
  for(const [name,on] of [['Reshiram',1],['Zekrom',1],['Black Kyurem',1],['Xerneas',0]] as const){const s=stage(name);s.pet.air=1;assert.equal(s.run(3),on,name)}
  const s=stage('Lugia');s.pet.air=1;s.pet.firing=true;assert.equal(s.run(3),0)
})
test('a fusion shows its power at once, and parting ends it',()=>{
  const s=stage('Kyurem');s.run(2);s.pet.species.name='Black Kyurem'
  assert.equal(s.run(3),1);assert.equal(s.run(FUSED+2),0)
  s.pet.firing=true;s.run(2);s.pet.firing=false;s.pet.species.name='Kyurem';assert.equal(s.run(.1),0)
})
test('parts are only touched in the file they were written for',()=>{
  const corners=Object.keys(ROLES['Black Kyurem']!).map(Number)
  assert.equal(rolesOf('Black Kyurem',[1,...corners])!.filter(Boolean).length,corners.length)
  assert.equal(rolesOf('Black Kyurem',corners.slice(1)),undefined);assert.equal(rolesOf('Lugia',corners),undefined)
})
test('tubes and antlers belong to one state, spare tubes to none',()=>{
  const seen=(name:Slot,n:number,p:number)=>shows(ROLES[name]![n],p,1)
  for(const [name,tubes,spare] of [['White Kyurem',2880,3066],['Black Kyurem',2304,708]] as const){
    assert.ok(!seen(name,tubes,0)&&seen(name,tubes,1));assert.ok(!seen(name,spare,0)&&!seen(name,spare,1))
  }
  assert.ok(seen('Xerneas',11742,0)&&!seen('Xerneas',11742,1)&&!seen('Xerneas',11724,0)&&seen('Xerneas',11724,1))
  for(let t=0;t<9;t+=.05){const lit=[216,417,441,423,447,432].filter(n=>shows(ROLES['Black Kyurem']![n],1,t));assert.ok(lit.length<2)}
  assert.ok(shows(undefined,0,0))
})
test('light follows joints, areas and horn tips, and runs from front to back',()=>{
  const p={count:3,uv:[.1,-.9,.1,-.9,.9,-.1],joints:[0,0,0,0,1,0,0,0,1,0,0,0],weights:[1,0,0,0,1,0,0,0,1,0,0,0],names:['Tail2','head_5'],at:(i:number,o:number[])=>{o[0]=0;o[1]=i;o[2]=-i}}
  const h=heatOf({within:/^Tail2$/,areas:[[[0,0,.2,.2],'glow',1]],bones:[[/^head/,.5,'tint']]},p)
  assert.deepEqual([...h],[1,0,0,0, 0,.5,0,.5, 0,.5,0,1])
  const horn=heatOf({glow:1,dark:1,crest:/^head/},p);assert.deepEqual([horn[0],horn[4]],[1,0]);assert.ok(horn[8]>2&&horn[10]===0)
  for(const tone of Object.values(TONES))for(const c of Object.values(tone))assert.ok(c.every(v=>v>=0&&v<=1))
})
test('in the valley they light up for a while and rest dark for a while',()=>{
  const w=new World(seeded(5),false,['Zekrom','Xerneas','Lugia','Dialga'].map((n,i)=>({id:'p'+i,name:n as Slot,forms:[n as Slot]})),VALLEY,1),on=new Set<string>(),off=new Set<string>()
  for(let i=0;i<120*25;i++){w.advance(40);for(const c of w.creatures){const p=w.overdrive.power(c.id);if(p>.95)on.add(c.name);if(p<.05)off.add(c.name)}}
  assert.ok(on.has('Zekrom')&&on.has('Xerneas')&&!on.has('Lugia')&&!on.has('Dialga'),[...on].join());assert.ok(off.has('Xerneas'))
})
