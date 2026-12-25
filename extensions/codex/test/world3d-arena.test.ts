import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AnimationClip,Group,Object3D,QuaternionKeyframeTrack,VectorKeyframeTrack} from 'three'
import {SocialWorld} from '../social-world'
import {seeded} from '../world3d/geometry'
import {placeOf} from '../world3d/regions'
import {BAY,RING,SECTORS,sectorAt} from '../world3d/grand'
import {BEAMS,duelMove} from '../world3d/clash'
import {ARENA,CROWD,shuffled} from '../world3d/gathering'
import {LINEUPS} from '../world3d/evolution'
import {LEARNED,MOVES} from '../world3d/moves'
import {World} from '../world3d/world'
import {VFX_LIMIT} from '../world3d/vfx'
import {holdInPlace} from '../world3d/imported'

const {hypot}=Math
const arena=(seed:number,minutes:number,visit:(w:World)=>void,evolves=true)=>{
  const random=seeded(seed),world=new World(random,false,shuffled(ARENA.members,random).slice(0,3),0)
  world.open(ARENA.members);world.evolves=evolves
  for(let k=0;k<30*60*minutes;k++){world.advance(1000/30);visit(world)}
  return world
}

test('the arena joins the land and landmarks of all nine regions around open ground',()=>{
  const place=placeOf(0)
  assert.equal(place,placeOf(0))
  const {land,props}=place.build(),liquid=place.buildLiquid()
  for(const part of [land,props,liquid])assert.ok((part.attributes().attributes[0].data as Float32Array).every(Number.isFinite))
  assert.ok(land.triangles+props.triangles+liquid.triangles<110000,String(land.triangles+props.triangles+liquid.triangles))
  assert.ok(place.lamps.length<=4)
  assert.deepEqual(SECTORS.map(s=>s.gen).sort(),[1,2,3,4,5,6,7,8,9])
  // Every slice keeps at least one large landmark of its own map.
  const {drawings}=place as unknown as {drawings:{x:number;z:number;r:number;from?:{place:{region:{gen:number}}}}[]}
  for(const {gen} of SECTORS)assert.ok(drawings.some(d=>d.from?.place.region.gen===gen&&d.r>1.8),'landmark of gen '+gen)
  for(let a=0;a<48;a++)for(const r of [0,4,9,RING-2]){
    const x=Math.cos(a/48*Math.PI*2)*r,z=Math.sin(a/48*Math.PI*2)*r
    assert.ok(Math.abs(place.height(x,z)-.6)<1e-9,'the battleground is level');assert.ok(place.footing(x,z,1.5))
  }
  assert.ok(place.swimmable(BAY[0],BAY[1],3),'Kyogre has a bay')
  // No steps in the ground where two slices meet.
  for(let i=0;i<9;i++)for(let r=RING;r<38;r+=.5){
    const a=(SECTORS[i].angle+20)*Math.PI/180-.035*Math.sin(r*.55),h=(e:number)=>place.height(Math.cos(a+e)*r,Math.sin(a+e)*r)
    assert.ok(sectorAt(Math.cos(a)*r,Math.sin(a)*r).border<.05)
    assert.ok(Math.abs(h(.002)-h(-.002))<.35,'seam at '+SECTORS[i].angle+' '+r)
  }
})

test('pets come and go in the arena, everybody has a turn and nobody stays suspended',()=>{
  const seen=new Set<string>();let most=0,left=0,was=new Set<string>()
  arena(4,7,w=>{
    const ids=w.creatures.map(c=>c.id),busy=new Set([...w.clash&&!w.clash.end?.landed?w.clash.members.map(f=>f.id):[],...w.creatures.filter(c=>c.hold).map(c=>c.id)])
    assert.equal(new Set(ids).size,ids.length,'nobody is there twice')
    for(const id of was)if(!w.knows(id))left++
    was=new Set(ids);ids.forEach(id=>seen.add(id));most=Math.max(most,ids.length)
    if(w.time>30)assert.ok(ids.length>=3)
    for(const id of w.social.suspended)assert.ok(busy.has(id)||!w.find(id),'forgotten '+id)
    for(const c of w.creatures){
      assert.ok([...c.origin,...c.center,...c.muzzle].every(Number.isFinite),c.name)
      if(!c.hold)assert.ok(c.leaping||c.canStand(c.position[0],c.position[2]),c.name+' at '+c.position)
    }
    // Two Mewtwo need a model each.
    const pair=w.creatures.filter(c=>c.species.name==='Mewtwo');assert.equal(new Set(pair.map(c=>c.model)).size,pair.length)
  })
  assert.ok(most>=CROWD&&most<=CROWD+2,'crowd '+most);assert.ok(seen.size>=18,'guests '+seen.size);assert.ok(left>5,'left '+left)
})

test('duels meet beam against beam, always end, and helpers join both sides',()=>{
  for(const [form,moves] of Object.entries(LEARNED))assert.ok(duelMove(moves,Math.random),form+' needs a move for duels')
  for(const name of BEAMS)assert.ok(MOVES[name],name)
  let count=0,last:object|undefined,start=0,longest=0,helped=0,decided=0,landed:object|undefined,most=0
  arena(9,5,w=>{
    const {clash}=w
    most=Math.max(most,...Object.values(w.effects.vfx.count))
    assert.ok(!(clash&&w.morph),'one spectacle at a time')
    if(clash&&clash!==last){last=clash;count++;start=w.time}
    if(!clash)return
    longest=Math.max(longest,w.time-start)
    if(!clash.end)for(const f of clash.members)assert.equal(w.social.actors.get(f.id)?.state,'charge')
    if(clash.end?.landed&&landed!==clash){
      landed=clash;if(clash.members.length>2)helped++
      if(clash.end.winner!==undefined){
        decided++
        assert.equal(w.social.actors.get(clash.sides[clash.end.winner][0].id)!.state,'greet')
        assert.equal(w.social.actors.get(clash.sides[1-clash.end.winner][0].id)!.state,'recover')
      }
    }
  })
  assert.ok(count>=8,'duels '+count);
  // 7.8 s, and up to 2.6 s before the first shot while the two still turn to each other.
  assert.ok(longest<10.5,'longest '+longest);assert.ok(helped>0,'helped '+helped);assert.ok(decided>4);assert.ok(most<VFX_LIMIT,'shapes '+most)
})

test('a duel can be called, and the ordinary maps know none',()=>{
  const world=new World(seeded(2),false,ARENA.members.slice(0,2),0);world.open(ARENA.members.slice(0,2))
  world.duel();let met=false
  for(let k=0;k<30*14&&!met;k++){world.advance(1000/30);met=!!world.clash}
  assert.ok(met)
  const map=new World(seeded(2),false,LINEUPS[0].members,4)
  for(let k=0;k<30*60;k++){map.advance(1000/30);assert.equal(map.clash,undefined)}
})

test('a guest whose model is not there yet never enters',()=>{
  const random=seeded(6),world=new World(random,false,LINEUPS[0].members.slice(0,3),0)
  world.open(ARENA.members);world.ready=()=>false
  for(let k=0;k<30*40;k++)world.advance(1000/30)
  assert.equal(world.creatures.length,3);assert.ok(world.gathering!.wanted)
  world.gathering!.drop(world.gathering!.wanted!.id);world.ready=()=>true
  for(let k=0;k<30*20;k++)world.advance(1000/30)
  assert.ok(world.creatures.length>3)
})

test('mythical pets never play or dance: they stand and roar',()=>{
  const social=new SocialWorld(seeded(3),999);social.solemn=true
  const bodies=[0,1,2].map(i=>({id:'p'+i,name:'x',x:i*40,y:0}));let roars=0
  for(let k=0;k<20*600;k++){social.sync(bodies);social.advance(50);for(const a of social.actors.values()){assert.notEqual(a.state,'play');if(a.state==='greet')roars++}}
  assert.ok(roars>0)
  // A roar holds one height and one pose; nothing hops or swings.
  const world=new World(seeded(5),false,LINEUPS[1].members,4),pet=world.creatures[0]
  for(let k=0;k<60;k++){for(const a of world.social.actors.values())a.next=1e9;world.advance(33)}
  world.greet(pet.id);const heights:number[]=[]
  for(let k=0;k<30;k++){world.advance(33);if(k>12&&!pet.pace)heights.push(pet.origin[1]-pet.position[1])}
  assert.ok(Math.max(...heights,0)-Math.min(...heights,0)<.03,'hop '+heights)
})

test('no pet is thrown to and fro: speed changes stay within what a body can do',()=>{
  for(const [i,line] of LINEUPS.entries()){
    const world=new World(seeded(i+3),false,line.members,line.gen),before=new Map<string,{at:number[];v?:number[];veil:number;touch:string}>()
    for(let k=0;k<30*50;k++){
      world.advance(1000/30)
      for(const c of world.creatures){
        const p=before.get(c.id),v=p&&c.origin.map((n,a)=>n-p.at[a]),touch=(c as unknown as {strike?:{touch:string}}).strike?.touch??''
        // Rushing at a foe may stop hard, and vanishing is hidden. Walking, flying, stepping back and flinching may not jump.
        if(p?.v&&v&&!c.veil&&!p.veil&&(!touch||touch==='back')&&(!p.touch||p.touch==='back')){
          const jump=hypot(...v.map((n,a)=>n-p.v![a]))
          assert.ok(jump<.16*Math.max(1.4,c.height,c.length),c.name+' jumped '+jump.toFixed(2)+' at '+world.time.toFixed(1))
        }
        before.set(c.id,{at:[...c.origin],v,veil:c.veil,touch})
      }
    }
  }
})

test('a walking clip stays in place, so its loop cannot throw the pet back',()=>{
  const root=new Group(),origin=new Object3D();origin.name='origin';origin.scale.setScalar(1);root.scale.setScalar(2);root.add(origin);root.updateMatrixWorld(true)
  const step=new VectorKeyframeTrack('origin.position',[0,.5,1],[0,1,0, 0,1.4,1.5, 0,1,3]),turn=new QuaternionKeyframeTrack('origin.quaternion',[0,1],[0,0,0,1,0,0,0,1])
  const shared=step.values,clip=new AnimationClip('walk01_loop',1,[step,turn])
  assert.ok(Math.abs(holdInPlace(clip,root)-6)<1e-6,'it reports the way covered in units of the model')
  const v=clip.tracks[0].values
  assert.deepEqual([...v.slice(0,3)],[...v.slice(6)],'the loop closes')
  assert.ok(Math.abs(v[4]-1.4)<1e-6,'the bob of a step stays');assert.equal(shared[8],3,'other clips that share the data are untouched')
})
