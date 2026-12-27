import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {LINEUPS} from '../world3d/evolution'
import {World} from '../world3d/world'
import {speciesOf} from '../world3d/creatures'
import {slots,type Slot} from '../spark-glb'
import {VFX_LIMIT,Vfx} from '../world3d/vfx'
import {SPECTACLES} from '../world3d/spectacle'
import {TURNS} from '../world3d/presence'
import {Reel} from '../world3d/reel'

const DT=1/30
const island=(seed:number,gen:number)=>{
  const random=seeded(seed),shared=gen===VALLEY||gen===0,world=new World(random,false,shared?shuffled(ARENA.members,random).slice(0,3):LINEUPS.find(l=>l.gen===gen)!.members,gen)
  if(shared)world.open(ARENA.members)
  return world
}

for(const gen of [VALLEY,0,1,2,3,4,5,6,7,8,9])test('the way to the altar is free on map '+gen+', and spirits climb it, pray and come down',()=>{
  const world=island(11,gen);world.advance(33);const {place,wilds}=world,at=place.temple!,{foot}=wilds.pilgrims!
  assert.ok(at,'there is an altar');assert.ok(foot,'there is a way up')
  for(let r=.3;r<3.2;r+=.4){const x=at.x+Math.cos(at.door-.35)*(at.peak.wide+r),z=at.z+Math.sin(at.door-.35)*(at.peak.wide+r);assert.ok(!place.obstacles.some(o=>o.r<1.3&&Math.hypot(o.x-x,o.z-z)<o.r),`something stands ${r.toFixed(1)} before the stair`)}
  const rites=new Set<string>(),last=new Map<object,[number,number,number]>();let bowed=0
  for(let t=0;t<170;t+=DT){
    world.advance(DT*1000)
    for(const troop of wilds.troops)for(const s of troop.spirits){
      const old=last.get(s)
      if(s.rite){rites.add(s.rite);if(s.rite==='pray')bowed=Math.max(bowed,s.bow);assert.ok(s.y>at.top-at.peak.high-.9&&s.y<at.top+.6,'on the stair or on top: '+s.y);if(old&&troop.shown>.9)assert.ok(Math.hypot(s.x-old[0],s.y-old[1],s.z-old[2])<.35,'no jump')}
      if(s.rite)last.set(s,[s.x,s.y,s.z]);else last.delete(s)
    }
    if(rites.size===3&&bowed>.5&&t>20)break
  }
  assert.deepEqual([...rites].sort(),['down','pray','up']);assert.ok(bowed>.5,'they bow')
})

test('a blow bends every body away from it, softly, and it comes to rest',()=>{
  for(const mass of [.6,2,6])for(const [way,axis,sign] of [[[0,1],0,1],[[0,-1],0,-1],[[1,0],1,-1],[[-1,0],1,1]] as [[number,number],0|1,1|-1][]){
    const reel=new Reel();let most=0,step=0;assert.ok(reel.hit(way,0,mass,1,[1,1,1]));assert.ok(!reel.hit(way,0,mass,1,[1,1,1]),'parts of one move are one blow')
    for(let t=0;t<4;t+=DT){const old=reel.lean[axis];reel.step(DT);step=Math.max(step,Math.abs(reel.lean[axis]-old));if(t<.25)most=Math.max(most,sign*reel.lean[axis])}
    assert.ok(most>.08,`mass ${mass} leans ${most}`);assert.ok(step<.16,'no jump: '+step);assert.ok(Math.abs(reel.lean[axis])<.01,'it stands still again');assert.equal(reel.blow,undefined)
  }
})
test('whoever is hit shows it',()=>{
  const world=new World(seeded(3),false,[speciesOf('Primal Groudon'),speciesOf('Zekrom'),speciesOf('Zacian')],0);world.advance(33)
  for(const pet of world.creatures){pet.struck([pet.center[0]+4,pet.center[1],pet.center[2]],1,[1,.5,.2]);let lean=0,light=0;for(let k=0;k<12;k++){world.advance(33);lean=Math.max(lean,Math.hypot(...pet.reel.lean));light=Math.max(light,pet.flash)}assert.ok(lean>.05,pet.species.name+' '+lean);assert.ok(light>.3,pet.species.name+' '+light)}
})

test('the great scene of every legend can be drawn, and stays small enough for a crowd',()=>{
  const v=new Vfx();v.right=[1,0,0];v.up=[0,.85,-.53];v.eye=[0,.53,.85]
  for(const [form,scene] of Object.entries(SPECTACLES)){
    assert.ok(slots.includes(form as Slot),form)
    let shown=0
    for(const time of [3,3.3,3.6,4.1,7.9,21])for(const still of [false,true]){
      v.begin(time);scene({v,time,at:[0,3,0],foot:[0,0,0],b:2,r:2,k:1,low:1,seed:4,yaw:0,still})
      shown=Math.max(shown,v.total);for(const [shape,n] of Object.entries(v.count))assert.ok(n<110,`${form}: ${n} of ${shape}`)
    }
    assert.ok(shown>0,form+' shows nothing')
  }
})
test('with all legends there the great scenes take turns, and everything fits',()=>{
  const world=new World(seeded(8),false,LINEUPS.flatMap(l=>l.members).filter((m,i,all)=>all.indexOf(m)===i),0),seen=new Set<string>()
  for(let t=0;t<60;t+=DT*2){
    world.advance(DT*2000);let open=0
    for(const pet of world.creatures){const s=(world.presence as unknown as {states:Map<string,{surge:number}>}).states.get(pet.id);if(!s||s.surge<.9||pet.firing||pet.dueling||world.social.actors.get(pet.id)?.state!=='roam')continue;seen.add(pet.id)}
    open=(world.presence as unknown as {open:Set<string>}).open.size;assert.ok(open<=TURNS,open+' at the same time')
    for(const [shape,n] of Object.entries(world.presence.vfx.count))assert.ok(n<VFX_LIMIT,`${n} of ${shape}`)
  }
  assert.ok(world.creatures.length>20);assert.ok(seen.size>TURNS,'they take turns: '+seen.size)
})
