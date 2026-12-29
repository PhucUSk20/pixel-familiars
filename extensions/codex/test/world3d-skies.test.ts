import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {seeded} from '../world3d/geometry'
import {BRINGERS,RESTING,TRIUMPH} from '../world3d/skies'
import {LINEUPS} from '../world3d/evolution'
import {chooseClips,trimClips} from '../world3d/imported'
import {slots,type Slot} from '../spark-glb'
import {VFX_LIMIT} from '../world3d/vfx'

const make=(...forms:Slot[])=>new World(seeded(4),false,forms.map((f,i)=>({id:'p'+i,name:f,forms:[f]})) as never,10)
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*25;i++){w.advance(40);each?.()}}
const sky=(w:World)=>w.skies.over(w.place.region.sky)

test('legends bring the weather of their stories, and the newest one decides',()=>{
  for(const name of Object.keys(BRINGERS))assert.ok(slots.includes(name as Slot),name)
  const w=make('Dialga','Kyogre');let step=0,last=w.skies.now.rain
  run(w,24,()=>{step=Math.max(step,Math.abs(w.skies.now.rain-last));last=w.skies.now.rain})
  // A shower to listen to, never a downpour that hides the island.
  assert.ok(w.skies.now.rain>.2&&w.skies.now.rain<.4&&w.skies.now.gloom>.18);assert.ok(step<.01,'the weather turns softly')
  assert.ok(sky(w).sun[0]<w.place.region.sky.sun[0]*.9,'clouds dim the sun')
  // Groudon comes later and drives the rain away.
  w.summon({id:'g',name:'Groudon',forms:['Groudon']} as never);run(w,30)
  // A signature move dims the light for a moment, so the brightest of the last seconds counts.
  let brightest=0;run(w,4,()=>{brightest=Math.max(brightest,sky(w).sun[0])})
  assert.ok(w.skies.now.sun>.35&&w.skies.now.rain<.02,JSON.stringify(w.skies.now))
  assert.ok(brightest>w.place.region.sky.sun[0])
  // In the third generation Rayquaza has the last word.
  const hoenn=new World(seeded(2),false,LINEUPS.find(l=>l.gen===3)!.members,3);run(hoenn,8)
  assert.deepEqual([hoenn.skies.now.rain,hoenn.skies.now.sun],[0,0])
  // Without such a legend the colours of the map stay exactly as they are.
  // Nobody uses a move meanwhile, because a signature move dims the light.
  const calm=make('Dialga','Palkia'),still=()=>{for(const a of calm.social.actors.values())a.next=1/0};still();run(calm,5,still);assert.equal(sky(calm),calm.place.region.sky)
})

test('lightning is rare, soft and optional',()=>{
  for(const still of [false,true]){
    const w=make('Zekrom','Dialga');w.skies.still=still
    let strikes=0,was=0,most=0
    run(w,90,()=>{if(w.skies.flash>was+.05)strikes++;was=w.skies.flash;most=Math.max(most,was)
      for(const n of Object.values(w.effects.vfx.count))assert.ok(n<=VFX_LIMIT)})
    if(still)assert.equal(most,0)
    else{assert.ok(strikes>=2&&strikes<=7,'strikes '+strikes);assert.ok(most<=.3)}
    for(const c of [sky(w).low,sky(w).high,sky(w).air])for(const v of c)assert.ok(Number.isFinite(v)&&v>=0)
  }
})

test('the island answers the work: clouds for a failure, light and roars for a success',()=>{
  const w=make('Dialga','Palkia','Giratina')
  // The first message only says how things stand. An old success is not celebrated.
  assert.equal(w.vigil.tell({...RESTING,passed:3,fresh:true}),false)
  w.skies.overcast=true;run(w,20);assert.ok(w.skies.now.gloom>.6)
  w.skies.overcast=false
  assert.equal(w.vigil.tell({...RESTING,passed:4,fresh:false}),false,'old news')
  assert.equal(w.vigil.tell({...RESTING,passed:5,fresh:true}),true)
  assert.equal(w.vigil.tell({...RESTING,passed:5,fresh:true}),false,'only once')
  const roared=new Set<string>(),spots=new Map(w.creatures.map(c=>[c.id,[...c.position]]))
  run(w,TRIUMPH+.2,()=>{for(const a of w.social.actors.values())if(a.state==='greet')roared.add(a.id)
    for(const c of w.creatures){const b=spots.get(c.id)!;assert.ok(Math.hypot(c.position[0]-b[0],c.position[2]-b[2])<1.5,'nobody is moved');spots.set(c.id,[...c.position])}})
  assert.ok(roared.size>=2,'roars '+roared.size);assert.equal(w.vigil.celebrating,false)
  run(w,26);assert.equal(w.skies.now.gloom,0)
  w.vigil.tell({...RESTING,busy:true,running:true,passed:5});const cards=()=>w.effects.vfx.count.card
  run(w,6);assert.ok(cards()>=4)
})

test('only the clips that a pet uses are read from a file',()=>{
  const names=['pm_turn','pm_defaultwait01_loop','pm_defaultidle01','pm_walk01_loop','pm_run01','pm_roar01','pm_attack01','pm_attack02','pm_tokusyu01','pm_damage01','pm_down','pm_sleep']
  const json={accessors:[{max:[2]},{max:[0]}],animations:[{name:'pm_idle_empty',samplers:[{input:1}]},...names.map(name=>({name,samplers:[{input:0}]}))]}
  const before=chooseClips('Dialga',names.map(name=>({name})))
  assert.equal(trimClips('Dialga',json),names.length)
  assert.deepEqual(chooseClips('Dialga',json.animations as {name:string}[]) && Object.fromEntries(Object.entries(chooseClips('Dialga',json.animations)).map(([k,c])=>[k,c?.name])),Object.fromEntries(Object.entries(before).map(([k,c])=>[k,c?.name])))
  assert.ok(json.animations.length<=6)
  // Short files, and files that do not say how long a clip is, stay as they are.
  const small={accessors:[{}],animations:[{name:'a',samplers:[{input:0}]}]};assert.equal(trimClips('Dialga',small),undefined);assert.equal(small.animations.length,1)
})
