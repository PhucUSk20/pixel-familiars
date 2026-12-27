import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World,type Creature} from '../world3d/world'
import {orthographic,project,type Vec3} from '../world3d/gl'
import {seeded} from '../world3d/geometry'
import {LINEUPS} from '../world3d/evolution'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {VFX_LIMIT} from '../world3d/vfx'
import {free} from '../world3d/company'
import {survey,type HauntKind} from '../world3d/haunts'

const island=(seed:number,gen=VALLEY)=>{
  const random=seeded(seed),shared=gen===VALLEY||gen===0,world=new World(random,false,shared?shuffled(ARENA.members,random).slice(0,4):LINEUPS.find(l=>l.gen===gen)!.members,gen)
  if(shared)world.open(ARENA.members)
  return world
}
/** Look at a part of the map, the way the scene does. */
const look=(world:World,x:number,z:number,half:number,aspect=1.25)=>{
  const yaw=.72,pitch=.54,at:Vec3=[x,world.place.surface(x,z),z],{matrix}=orthographic([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],at,half,half/aspect,100)
  Object.assign(world.effects.view,{x,z,half,reach:half/aspect/Math.sin(pitch)})
  world.frame={half,tall:half/aspect,yaw,rise:Math.tan(pitch),at:p=>project(matrix,p)}
}
const seen=(world:World,c:Creature)=>world.frame!.at(c.center).every(v=>Math.abs(v)<1)

test('every map has places of several kinds where something can be done',()=>{
  const all=new Set<HauntKind>()
  for(const gen of [VALLEY,0,1,2,3,4,5,6,7,8,9]){
    const {place}=island(3,gen),list=survey(place),kinds=new Set(list.map(h=>h.kind))
    assert.ok(list.length>=7&&kinds.size>=3,gen+': '+list.map(h=>h.kind).join())
    for(const h of list){assert.ok([h.x,h.y,h.z,h.r].every(Number.isFinite));assert.ok(Math.hypot(h.x,h.z)<place.radius);all.add(h.kind)}
    assert.equal(survey(place),list,'it is worked out once')
  }
  assert.equal(all.size,12,[...all].join())
})

test('pets spread over the map, stay at different places, and the places answer within bounds',()=>{
  for(const gen of [VALLEY,3,5]){
    const world=island(gen+5,gen),visited=new Set<string>(),where=new Map<string,Vec3>();let most=0,together=0,moments=0,news=0
    for(let t=0;t<110;t+=.05){
      world.advance(50)
      const taken=world.creatures.map(c=>world.haunts.list.find(h=>world.haunts.guest(world,h)===c)).filter(Boolean)
      assert.equal(new Set(taken).size,taken.length,'two pets at one place')
      for(const h of taken)visited.add(h!.kind+h!.x)
      for(const [kind,n] of Object.entries(world.haunts.vfx.count)){most=Math.max(most,n);assert.ok(n<VFX_LIMIT,kind)}
      for(const c of world.creatures){const o=where.get(c.id);if(o&&!c.passage)assert.ok(Math.hypot(c.position[0]-o[0],c.position[2]-o[2])<1.3,c.name+' jumps');where.set(c.id,[...c.position])}
      if(t>30){moments++;const xs=world.creatures.map(c=>c.position);if(xs.every((a,i)=>xs.every((b,j)=>i===j||Math.hypot(a[0]-b[0],a[2]-b[2])<9)))together++}
      if(world.haunts.news(world))news++
    }
    assert.ok(visited.size>=4,gen+' visits '+visited.size);assert.ok(together<moments*.15,'huddled '+together+'/'+moments);assert.ok(most>8&&news>100,most+' '+news)
  }
})

test('the pets come to wherever the viewer looks',()=>{
  for(const gen of [VALLEY,2,6]){
    const world=island(gen+21,gen),random=seeded(gen+2);let empty=0,frames=0,present=0,wanted=0
    // The whole map first: everybody is in the picture from the start.
    look(world,0,0,world.place.radius);world.advance(50);world.advance(50)
    assert.ok(world.creatures.filter(c=>!c.passage).every(c=>seen(world,c)))
    for(const half of [14,8,6]){
      const a=random()*6.28,r=world.place.radius*.62*Math.sqrt(random());look(world,Math.cos(a)*r,Math.sin(a)*r,half)
      const old=new Map<string,Vec3>()
      for(let t=0;t<34;t+=.05){
        world.advance(50)
        const here=world.creatures.filter(c=>seen(world,c));if(t>7){frames++;if(!here.length)empty++;present+=here.length;wanted+=world.company.wanted.size}
        // Nobody jumps while it can be seen. New places are taken outside the picture.
        for(const c of here){const o=old.get(c.id);if(o&&!c.passage)assert.ok(Math.hypot(c.position[0]-o[0],c.position[2]-o[2])<1.3,c.name+' jumps in the picture')}
        old.clear();for(const c of here)old.set(c.id,[...c.position])
      }
    }
    assert.ok(empty<frames*.08,gen+' empty '+empty+'/'+frames);assert.ok(present>wanted*.45,gen+' present '+present+' of '+wanted)
    // A film or a watched pet needs none of this.
    world.frame=undefined;world.advance(50);assert.ok(world.creatures.every(c=>!c.fence))
  }
})

test('a tap calls the closest free pet to a place',()=>{
  const world=island(4,3)
  for(let t=0;t<3;t+=.05)world.advance(50)
  const h=world.haunts.list.find(h=>!world.haunts.guest(world,h)&&h.kind!=='shore')!,pet=world.haunts.call(world,h)
  assert.ok(pet);assert.ok(Math.hypot(world.haunts.heading(pet.id)![0]-h.x,world.haunts.heading(pet.id)![1]-h.z)<h.r+pet.radius+14)
  let came=false
  // On the way it may be drawn into a fight. Then it sets out again.
  for(let t=0;t<120&&!came;t+=.05){world.advance(50);came=world.haunts.guest(world,h)===pet}
  assert.ok(came,pet.name+' comes')
})

test('spirits do the work of each place, boats stay on level water and butterflies near their flowers',()=>{
  const work=new Set<string>();let bites=0,sat=0,slid=0,sailed=0
  for(const gen of [VALLEY,1,5]){
    const world=island(gen+3,gen),start=world.haunts.boats.map(b=>[b.x,b.z])
    for(let t=0;t<80;t+=.05){
      world.advance(50)
      const posts=world.wilds.troops.filter(t=>t.post).map(t=>t.post);assert.equal(new Set(posts).size,posts.length,'two troops at one place')
      for(const t of world.wilds.troops)for(const s of t.spirits){
        assert.ok(t.post||!s.tool,'tools are put away')
        if(t.post&&(s.sit>.8||s.glide>.8||s.bow>.4||s.task>1))work.add(t.post.kind)
        assert.notEqual(t.post?.kind,'lava');if(s.bite>.9)bites++;if(s.sit>.8)sat++;if(s.glide>.8)slid++
      }
      for(const b of world.haunts.boats){assert.ok(world.place.wet(b.x,b.z));for(const [u,v] of [[.8,0],[-.8,0],[0,.8],[0,-.8]])assert.ok(Math.abs(world.place.surface(b.x+u,b.z+v)-world.place.surface(b.x,b.z))<.1,'a boat on a weir')}
      for(const f of world.haunts.flutters)assert.ok(f.at.every(Number.isFinite)&&Math.hypot(f.at[0]-f.home.x,f.at[2]-f.home.z)<f.home.r+9)
    }
    world.haunts.boats.forEach((b,i)=>{sailed=Math.max(sailed,Math.hypot(b.x-start[i][0],b.z-start[i][1]))})
  }
  assert.ok(work.size>=8,[...work].join());assert.ok(bites>3&&sat>200&&slid>200&&sailed>2,[bites,sat,slid,sailed].join())
})

test('spirits live all over every map, and stay where they are when the viewer moves on',()=>{
  for(const gen of [VALLEY,2,7]){
    const world=island(gen+31,gen),random=seeded(gen+4),old=new Map<object,[number,number]>();let empty=0,views=0
    for(let k=0;k<9;k++){
      const a=random()*6.28,r=world.place.radius*.65*Math.sqrt(random()),half=[14,11,9][k%3];look(world,Math.cos(a)*r,Math.sin(a)*r,half)
      let ground=0,seen=0;for(let i=0;i<300;i++){const x=world.effects.view.x+(random()-.5)*4*half,z=world.effects.view.z+(random()-.5)*4*half;if(free(world.frame!.at([x,world.place.surface(x,z)+.5,z]))&&!world.place.wet(x,z)&&world.place.footing(x,z,.35)&&world.place.reaches(x,z))ground++}
      for(let t=0;t<4;t+=.05){
        world.advance(50)
        // They come in light. Nobody who can be seen is taken away to another place.
        for(const troop of world.wilds.troops)for(const s of troop.spirits){const o=old.get(s);if(o&&troop.shown>.3)assert.ok(Math.hypot(s.x-o[0],s.z-o[1])<.6,'a spirit jumps');old.set(s,[s.x,s.z])}
      }
      seen=world.wilds.troops.filter(t=>t.shown>.4).flatMap(t=>t.spirits).filter(s=>world.frame!.at([s.x,s.y+.5,s.z]).every(v=>Math.abs(v)<1)).length
      if(ground>=30){views++;if(seen<2)empty++}
    }
    assert.ok(views>=3&&empty<=1,gen+' empty views '+empty+'/'+views)
    // Homes keep their distance: nobody crowds, and no large part stays without anybody.
    const homes=world.wilds.troops.map(t=>t.home),near=homes.map((h,i)=>Math.min(...homes.map((o,j)=>i===j?99:Math.hypot(h[0]-o[0],h[1]-o[1]))))
    assert.ok(near.reduce((a,b)=>a+b,0)/near.length>3,gen+' crowded')
  }
})
