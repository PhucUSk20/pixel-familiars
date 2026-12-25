import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SPECIES,COSMIC,ORIGIN,visitors} from '../world3d/creatures'
import {seeded} from '../world3d/geometry'
import {LEVEL,METRE} from '../world3d/place'
import {REGIONS,placeOf} from '../world3d/regions'
import {statureNames,statureOf} from '../world3d/stature'
import {World} from '../world3d/world'
import {LINEUPS} from '../world3d/evolution'
import {slots} from '../spark-glb'

test('every generation has its own map, larger than the old island and within the triangle budget',()=>{
  assert.deepEqual(REGIONS.map(r=>r.gen),[1,2,3,4,5,6,7,8,9])
  assert.equal(new Set(REGIONS.map(r=>r.id)).size,9)
  for(const region of REGIONS){
    const place=placeOf(region.gen)
    assert.equal(place,placeOf(region.gen),'one layout is kept per map')
    assert.ok(region.radius>=22,region.name)
    const {land,props}=place.build(),liquid=place.buildLiquid()
    assert.ok(land.triangles+props.triangles+liquid.triangles<140000,region.name+' '+(land.triangles+props.triangles+liquid.triangles))
    for(const part of [land,props,liquid]){
      const {count,attributes:[positions,normals]}=part.attributes()
      assert.equal(positions.data.length,count*3)
      assert.ok((positions.data as Float32Array).every(Number.isFinite),region.name)
      for(let i=0;i<count;i+=211)assert.ok(Math.abs(Math.hypot(...normals.data.slice(i*4,i*4+3))-127)<3)
    }
    assert.ok(place.lamps.length<=4,region.name+' has more lamps than the shader')
    const [x,z]=region.home
    assert.ok(place.footing(x,z,2),region.name+' needs open ground where pets gather')
    assert.equal(place.footing(region.radius*1.2,0),false)
  }
})

test('pets keep the proportions of their official sizes',()=>{
  assert.deepEqual([...statureNames].sort(),[...slots].sort())
  const tall=(name:string)=>statureOf(name).body
  for(const name of slots)assert.ok(Math.abs(statureOf(name).body-statureOf(name).metres*METRE)<1e-9,name)
  assert.ok(Math.abs(tall('Mewtwo')-2*METRE)<1e-9)
  assert.ok(Math.abs(tall('Dialga')-5.4*METRE)<1e-9)
  assert.ok(Math.abs(tall('Regigigas')/tall('Heatran')-3.7/1.7)<1e-9)
  assert.ok(Math.abs(tall('Dialga')/tall('Mega Mewtwo Y')-5.4/1.5)<1e-9)
  assert.ok(Math.abs(statureOf('Eternatus').l-20*METRE)<1e-9)
  // Both riders are 2.4 m to the top of the crown. The ice lance rises above that and must not shrink the pet.
  assert.equal(tall('Calyrex Ice Rider'),tall('Calyrex Shadow Rider'))
  assert.ok(statureOf('Calyrex Ice Rider').h>1.7*statureOf('Calyrex Shadow Rider').h)
  assert.ok(Math.abs(statureOf('Mega Rayquaza').l-10.8*METRE)<1e-9)
  const biggest=(name:string)=>Math.max(statureOf(name).w,statureOf(name).h,statureOf(name).l)
  for(const name of slots)if(!name.startsWith('Eterna'))assert.ok(biggest(name)<biggest('Eternatus'),name)
  assert.ok(biggest('Eternatus')<biggest('Eternamax Eternatus'))
})

test('walkers stay on land or on the water, swimmers in the sea and flyers in the air on every map',()=>{
  const habitats=new Set<string>()
  // Once in their ordinary forms and once in their last ones, such as Eternamax.
  const casts=LINEUPS.flatMap(l=>[l,{...l,members:l.members.filter(m=>m.forms.length>1).map(m=>({...m,forms:m.forms.slice(-1)}))}]).filter(l=>l.members.length)
  for(const [i,party] of casts.entries()){
    const world=new World(seeded(i+3),false,party.members,party.gen)
    const {place}=world,moved=world.creatures.map(c=>[...c.position])
    let far=0
    for(let k=0;k<20*60;k++){
      world.advance(50)
      for(const [j,c] of world.creatures.entries()){
        const [x,y,z]=c.position,{habitat}=c.stature,bottom=y-(c.centered?c.height/2:0)
        habitats.add(habitat)
        if(!c.leaping&&!c.canStand(x,z))assert.fail(c.species.name+' strayed to '+c.position)
        if(habitat==='sea'){
          assert.ok(place.water(x,z)<0,c.species.name+' left the sea')
          assert.ok(Math.abs(y-LEVEL)<c.height,'stays at the surface')
        }else if(habitat==='land'){
          if(!c.leaping)assert.ok(place.lava(x,z)>0,c.species.name+' walked into lava')
          if(!c.leaping)assert.ok(Math.abs(y-place.surface(x,z))<.75,c.species.name+' left the ground')
        }else if(habitat!=='both')assert.ok(bottom>Math.max(LEVEL,place.height(x,z))-.35,c.species.name+' sank to '+bottom)
        far=Math.max(far,Math.hypot(x-moved[j][0],z-moved[j][2]))
        assert.ok(c.origin.every(Number.isFinite)&&c.muzzle.every(Number.isFinite))
      }
    }
    assert.ok(far>3,party.label+' should use the room it has')
  }
  assert.deepEqual([...habitats].sort(),['air','both','hover','land','sea','sky'])
})

test('Rayquaza flies head first and its whole body follows',()=>{
  const world=new World(seeded(8),false,visitors.filter(v=>v.name==='Mega Rayquaza').concat(SPECIES),3)
  const pet=world.creatures.find(c=>c.serpent)!,snake=pet.serpent!,length=10.8*METRE
  let loops=0,was=false,deepest=9,bends=0,least=9,travelled=0,last=snake.at(0)
  for(let k=0;k<30*120;k++){
    world.advance(1000/30)
    const {body}=snake
    let sum=0,sharp=0
    for(let i=1;i<body.length;i++){
      sum+=Math.hypot(...body[i].map((v,a)=>v-body[i-1][a]))
      assert.ok(body[i].every(Number.isFinite))
      if(i>1){
        const u=body[i].map((v,a)=>v-body[i-1][a]),w=body[i-1].map((v,a)=>v-body[i-2][a])
        sharp=Math.max(sharp,Math.acos(Math.min(1,u.reduce((s,v,a)=>s+v*w[a],0)/Math.hypot(...u)/Math.hypot(...w))))
      }
    }
    assert.ok(Math.abs(sum-length)<.01,'the body keeps its length')
    assert.ok(sharp<.37,'the spine folded by '+sharp)
    if(k>60)for(const p of body)deepest=Math.min(deepest,p[1]-world.place.height(p[0],p[2]))
    const head=snake.at(0),step=Math.hypot(...head.map((v,a)=>v-last[a]))
    assert.ok(step<length*(Math.hypot(...pet.lunge)>.05?.24:.12),'the head jumped '+step);travelled+=step;last=head
    assert.ok(head[1]>world.place.height(head[0],head[2]),'above the ground')
    const reach=Math.hypot(...head.map((v,a)=>v-snake.at(1)[a]))/length
    if(reach<.7)bends++
    least=Math.min(least,reach)
    if(snake.looping&&!was)loops++
    was=snake.looping
  }
  assert.ok(deepest>0,'the body stays above the ground: '+deepest)
  assert.ok(bends>60&&least<.6,'the body curls: '+bends+' '+least)
  assert.ok(loops>=3,'loops '+loops)
  assert.ok(travelled>100,'never hangs still: '+travelled)
})

test('Reshiram and Zekrom take off, fly and land on level ground',()=>{
  const party=LINEUPS.find(p=>p.gen===5)!,world=new World(seeded(11),false,party.members,party.gen)
  for(const name of ['Reshiram','Zekrom']){
    const pet=world.creatures.find(c=>c.species.name===name)!
    let up=0,down=0,was=pet.air
    for(let i=0;i<20*240;i++){
      world.advance(50)
      if(pet.air===1&&was<1){up++;assert.ok(pet.position[1]>world.place.height(pet.position[0],pet.position[2])+1)}
      if(pet.air===0&&was>0){down++;assert.ok(pet.canStand(pet.position[0],pet.position[2]))}
      was=pet.air
    }
    assert.ok(up>1&&down>1,name+' '+up+' '+down)
  }
})

test('a larger size setting never leaves a pet stuck at an edge',()=>{
  for(const [i,party] of LINEUPS.entries()){
    const world=new World(seeded(i),false,party.members,party.gen,.5)
    for(let k=0;k<400;k++)world.advance(50)
    world.size=1.8
    for(let k=0;k<400;k++)world.advance(50)
    for(const c of world.creatures)assert.ok(c.leaping||c.canStand(...[c.position[0],c.position[2]] as [number,number]),c.species.name)
  }
})

test('all pets find a place on their own map',()=>{
  for(const pet of [...SPECIES,...COSMIC,ORIGIN,...visitors])assert.ok(slots.includes(pet.name as typeof slots[number]))
})
