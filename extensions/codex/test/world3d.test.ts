import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SPECIES} from '../world3d/creatures'
import {MAX_SPARKS} from '../world3d/effects'
import {VFX_LIMIT} from '../world3d/vfx'
import {LEARNED} from '../world3d/moves'
import {LINEUPS} from '../world3d/evolution'
import {seeded} from '../world3d/geometry'
import {orthographic,project} from '../world3d/gl'
import {LEVEL} from '../world3d/place'
import {placeOf} from '../world3d/regions'
import {World} from '../world3d/world'

test('meshes have volume and world yaw turns the muzzle without any camera input',()=>{
  const world=new World(seeded(25))
  for(const [i,s] of SPECIES.entries()){
    const {attributes}=s.build().attributes(),points=attributes[0].data
    assert.ok(points.every(Number.isFinite))
    for(let axis=0;axis<3;axis++){
      const coords=points.filter((_,j)=>j%3===axis)
      assert.ok(Math.max(...coords)-Math.min(...coords)>1)
    }
    const pet=world.creatures[i],slots=new Set(attributes[3].data)
    assert.equal(slots.size,s.flies?7:9)
    pet.rig.solve([0,0,0],0,1,s.flies,pet.motion(0))
    const front=pet.muzzle
    assert.ok(front[2]>1.8)
    pet.rig.solve([0,0,0],Math.PI/2,1,s.flies,pet.motion(0))
    assert.ok(Math.abs(pet.muzzle[0]-front[2])<.0001)
    assert.ok(Math.abs(pet.muzzle[2])<.0001)
  }
})

test('the camera centers its target with up on screen',()=>{
  const {matrix}=orthographic([1,.8,1],[1,2,3],10,10,40)
  const [x,y]=project(matrix,[1,2,3])
  assert.ok(Math.abs(x)<1e-6&&Math.abs(y)<1e-6)
  assert.ok(project(matrix,[1,3,3])[1]>0)
})

test('walkers cannot stand in lava, off the edge, or in a building',()=>{
  const hoenn=placeOf(3),johto=placeOf(2)
  assert.ok(hoenn.height(12,4)<-1)
  assert.equal(hoenn.footing(12,4),true,'water carries them')
  assert.equal(hoenn.surface(12,4),LEVEL)
  assert.equal(hoenn.footing(-20,9),false)
  assert.equal(hoenn.footing(-40,0),false)
  assert.equal(johto.footing(-12.6,-12.6),false)
  assert.equal(hoenn.footing(...hoenn.region.home),true)
  assert.equal(hoenn.swimmable(12,4),true)
  assert.equal(hoenn.swimmable(...hoenn.region.home),false)
})

test('thirty simulated minutes stay bounded, keep the walker on its feet and use every move',()=>{
  const world=new World(seeded(99)),[walker,flyer]=world.creatures,used=new Set<string>(),visited=new Set<string>()
  let still=0,longest=0,idle=0,idlest=0,last=[...walker.position]
  for(let i=0;i<30*60*30;i++){
    world.advance(1000/30)
    const {effects,social}=world
    if(effects.size>MAX_SPARKS||effects.sparkCount>MAX_SPARKS||Object.values(effects.vfx.count).some(n=>n>=VFX_LIMIT))assert.fail('effects grew without bound')
    for(const s of social.spells){const c=world.find(s.owner)!;used.add(c.species.moves[(s.moveIndex??0)%c.species.moves.length])}
    if(!walker.leaping&&!walker.canStand(walker.position[0],walker.position[2]))assert.fail('walker left the ground at '+walker.position)
    if(!world.place.swimmable(flyer.position[0],flyer.position[2],flyer.radius))assert.fail('swimmer left the sea at '+flyer.position)
    still=Math.hypot(walker.position[0]-last[0],walker.position[2]-last[2])<1e-4?still+1:0
    // It may stand and fight right after a rest. That is not the same as being stuck.
    idle=still?idle+(walker.focus?0:1):0;idlest=Math.max(idlest,idle)
    longest=Math.max(longest,still);last=[...walker.position]
    visited.add(Math.round(walker.position[0]/2)+','+Math.round(walker.position[2]/2))
  }
  assert.ok([...walker.origin,...flyer.origin,...walker.muzzle,...flyer.muzzle].every(Number.isFinite))
  assert.deepEqual([...used].sort(),[...new Set([...LEARNED['Primal Groudon'],...LEARNED['Primal Kyogre']])].sort())
  assert.ok(idlest<30*25,'walker was idle for '+(idlest/30).toFixed(0)+' s');assert.ok(longest<30*35,'walker was stuck for '+(longest/30).toFixed(0)+' s')
  assert.ok(visited.size>=8,'walker should explore, saw '+visited.size)
})

import {walkingPose,swimmingPose} from '../world3d/motion'

test('footfalls follow travel and the fins respond to turns and launches',()=>{
  const still={time:1,stride:.3,pace:0,bank:0,roar:0,charge:0,release:0,hurt:0}
  assert.equal(walkingPose(still).leftLift,0)
  assert.ok(walkingPose({...still,pace:1}).leftLift>4)
  assert.ok(walkingPose({...still,pace:1,stride:.93}).rightLift>4)
  assert.ok(swimmingPose({...still,bank:.5}).angle>swimmingPose(still).angle)
  assert.ok(swimmingPose({...still,charge:1}).leftFin>swimmingPose({...still,release:1}).leftFin)
})

test('a greeting opens the jaw, then settles without another tap',()=>{
  const w=new World(seeded(20)),[walker]=w.creatures
  for(const actor of w.social.actors.values())actor.next=10000 // isolate the tap from autonomous play
  w.greet(walker.species.id)
  for(let i=0;i<10;i++)w.advance(33)
  assert.ok(walkingPose(walker.motion(w.time)).jaw>.15)
  for(let i=0;i<48;i++)w.advance(33)
  assert.ok(walkingPose(walker.motion(w.time)).jaw<.05)
})

test('tail tips and flippers have independent motion and charge lights the markings',()=>{
  const world=new World(seeded(99))
  for(const pet of world.creatures){
    const m=pet.motion(.65),rig=pet.rig
    rig.solve([0,0,0],0,1,pet.species.flies,m)
    const idle=rig.pulse
    assert.notDeepEqual(rig.point(5,.4,0,-3.6),rig.point(10,.4,0,-3.6))
    if(pet.species.flies)assert.notDeepEqual(rig.point(3,-3,0,0),rig.point(8,-3,0,0))
    rig.solve([0,0,0],0,1,pet.species.flies,{...m,charge:1})
    assert.ok(rig.pulse>idle+.4)
    assert.ok(rig.bones.every(Number.isFinite))
  }
})

test('eyes blink independently of the head and all curved surface normals stay unit length',()=>{
  const world=new World(seeded(40))
  for(const pet of world.creatures){
    assert.ok(pet.species.build)
    const {attributes}=pet.species.build().attributes(),n=attributes[1].data
    for(let i=0;i<n.length;i+=4)assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-127)<2)
    const aperture=(t:number)=>{
      pet.rig.solve([0,0,0],0,1,pet.species.flies,pet.motion(t))
      return Math.hypot(...pet.rig.bones.slice(12*16+4,12*16+7))
    }
    assert.ok(aperture(0)>.99)
    assert.ok(aperture(pet.species.flies?.93:2.1)<.02)
  }
})

test('Sinnoh pets have articulated solid geometry and all three cast during play',()=>{
  const w=new World(seeded(183),true),casters=new Set<string>()
  assert.deepEqual(w.creatures.map(c=>c.species.id),['dialga','palkia','giratina'])
  for(const pet of w.creatures){
    assert.ok(pet.species.build)
    const {attributes}=pet.species.build().attributes()
    assert.ok(attributes[0].data.every(Number.isFinite))
    const slots=new Set(attributes[3].data)
    for(const i of [1,2,3,4,5,6,7,11,12])assert.ok(slots.has(i))
    const pose=(t:number)=>{
      pet.rig.solve([0,0,0],0,1,pet.species.flies,{...pet.motion(t),stride:t,pace:1})
      for(const slot of slots)assert.equal(pet.rig.bones[slot*16+15],1)
      return [3,5,11].map(i=>pet.rig.point(i,-2,0,-2))
    }
    const a=pose(0),b=pose(.8)
    for(let i=0;i<a.length;i++)assert.notDeepEqual(a[i],b[i])
  }
  for(let i=0;i<3600;i++){
    w.advance(50)
    for(const s of w.social.spells)casters.add(s.owner)
    for(const c of w.creatures){assert.ok(c.muzzle.every(Number.isFinite));assert.ok(c.leaping||c.canStand(c.position[0],c.position[2]))}
  }
  assert.equal(casters.size,3)
})

test('Giratina takes its Origin Forme and returns without changing the others or its actor',()=>{
  const members=LINEUPS[0].members.slice(0,3),w=new World(seeded(42),false,members,4),actor=w.social.actors.get('giratina')
  const pet=()=>w.find('giratina')!,until=(name:string)=>{
    for(let i=0;i<30*90&&(pet().species.name!==name||w.morph);i++){if(!w.morph)w.evolve('giratina');w.advance(33)}
    assert.equal(pet().species.name,name)
  }
  until('Giratina Origin')
  const origin=pet()
  assert.ok(origin.species.flies)
  assert.ok(origin.species.build)
  const slots=new Set(origin.species.build().attributes().attributes[3].data)
  for(const [i,root] of [3,4,13,14,15,16].entries()){
    assert.ok(slots.has(i+17))
    assert.notDeepEqual(origin.rig.point(root,2,1,-3),origin.rig.point(i+17,2,1,-3))
  }
  for(let i=0;i<600;i++)w.advance(33)
  assert.ok(origin.rig.bones.every(Number.isFinite))
  until('Giratina')
  assert.equal(pet().species.flies,false)
  assert.ok(pet().canStand(pet().position[0],pet().position[2]))
  assert.deepEqual(w.creatures.map(c=>c.id),['dialga','palkia','giratina'])
  assert.deepEqual(w.creatures.slice(0,2).map(c=>c.species.name),['Dialga','Palkia'])
  assert.equal(w.social.actors.get('giratina'),actor)
})

test('Palkia unfolds the guarding elbow independently of the shoulder on release',()=>{
  const pet=new World(seeded(119),true).find('palkia')!
  assert.ok(pet.species.build)
  const slots=new Set(pet.species.build().attributes().attributes[3].data)
  assert.ok(slots.has(13)&&slots.has(14))
  const bend=(release:number)=>{
    pet.rig.solve([0,0,0],0,1,false,{...pet.motion(0),release})
    const arm=pet.rig.point(4,1.436,1.97,2.068),hand=pet.rig.point(14,1.436,1.97,2.068)
    const elbow=pet.rig.point(4,1.342,2.472,1.053)
    const hinge=pet.rig.point(14,1.342,2.472,1.053)
    assert.ok(Math.hypot(...elbow.map((v,i)=>v-hinge[i]))<1e-5)
    return Math.hypot(...hand.map((v,i)=>v-arm[i]))
  }
  assert.ok(bend(0)>bend(1)+.7)
})

test('both Dialga crest rails are connected silver surfaces reaching below the moving jaw',()=>{
  const pet=new World(seeded(314),true).find('dialga')!
  assert.ok(pet.species.build)
  const {attributes}=pet.species.build().attributes()
  const [p,,colors,slots]=attributes.map(a=>a.data)
  let chin=Infinity
  for(let i=0;i<slots.length;i++)if(slots[i]===2)chin=Math.min(chin,p[i*3+1])
  assert.ok(Number.isFinite(chin))
  for(const side of [-1,1]){
    const edges=new Map<string,Set<string>>(),tips:string[]=[],low=new Set<string>()
    for(let i=0;i<slots.length;i+=3){
      if(slots[i]!==1||colors[i*4]<130||colors[i*4+1]<160||colors[i*4+2]<190)continue
      const tri=[i,i+1,i+2].map(j=>{
        const [x,y,z]=p.slice(j*3,j*3+3)
        if(x*side<.15)return ''
        const key=[x,y,z].join(',')
        if(y>5.8)tips.push(key)
        if(y<chin-.12&&z>2.2)low.add(key)
        return key
      })
      for(const a of tri)if(a){
        const adjacent=edges.get(a)??new Set<string>()
        for(const b of tri)if(b)adjacent.add(b)
        edges.set(a,adjacent)
      }
    }
    const seen=new Set(tips)
    for(const a of seen)for(const b of edges.get(a)??[])seen.add(b)
    assert.ok([...low].some(key=>seen.has(key)), 'broken crest on side '+side)
  }
})

test('Palkia carries its cuffs on the forearms and clears the curled tail with both wings',()=>{
  const pet=new World(seeded(417),true).find('palkia')!
  assert.ok(pet.species.build)
  const mesh=pet.species.build()
  const [pos,,colors,slots]=mesh.attributes().attributes.map(a=>a.data)
  const wings=new Map<string,[number,number,number]>()
  const cuffs=new Set<number>()
  for(let i=0;i<slots.length;i++){
    const p:[number,number,number]=[pos[3*i],pos[3*i+1],pos[3*i+2]]
    if(slots[i]===11&&p[2]<-.55)wings.set(p.join(','),p)
    if((slots[i]===13||slots[i]===14)&&colors[4*i+1]<108&&colors[4*i]>160)cuffs.add(slots[i])
  }
  assert.equal(cuffs.size,2)
  const tail=mesh.skin!.vertices.filter(v=>v.position[1]>1.75&&v.position[2]<-2.8)
  assert.ok(wings.size>40&&tail.length>40)
  const rig=pet.rig
  for(let f=0;f<96;f++){
    rig.solve([0,0,0],0,1,false,{...pet.motion(0),time:f*.109,stride:f*.106,pace:1,
      charge:f%3===1?1:0,release:f%3===2?1:0})
    const tips=tail.map(v=>rig.point(10,...v.position))
    for(const p of wings.values()){
      const [x,y,z]=rig.point(11,...p)
      for(const [a,b,c] of tips){
        if((x-a)**2+(y-b)**2+(z-c)**2<.04)assert.fail('Tail too close to wing in pose '+f)
      }
    }
  }
})
