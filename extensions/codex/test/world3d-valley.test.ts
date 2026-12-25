import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {VALLEY,placeOf,regionOf} from '../world3d/regions'
import {FLOATING,GARDEN,SHRINE,STAIRS,ground,level,painted} from '../world3d/lantern'
import {ARENA,CROWD,shuffled} from '../world3d/gathering'
import {World} from '../world3d/world'
import {VFX_LIMIT} from '../world3d/vfx'

const {abs,hypot}=Math,place=placeOf(VALLEY)
const valley=(seed:number,minutes:number,visit:(w:World)=>void)=>{
  const random=seeded(seed),world=new World(random,false,shuffled(ARENA.members,random).slice(0,3),VALLEY)
  world.open(ARENA.members);world.evolves=true
  for(let k=0;k<30*60*minutes;k++){world.advance(1000/30);visit(world)}
  return world
}

test('the valley follows the 2D painting, point for point',()=>{
  assert.equal(regionOf(VALLEY).name,'Lantern Valley');assert.equal(place,placeOf(VALLEY))
  for(const [px,py,up] of [[793,496,0],[600,170,120],[1390,180,262]]){
    const [x,z]=ground(px,py,up),[a,b]=painted(x,level(up),z)
    assert.ok(hypot(a-px,b-py)<1e-6,'there and back '+[px,py,up])
  }
  // Paper lanterns drift on water that lies exactly as high as in the painting.
  for(const [px,py,up] of FLOATING){const [x,z]=ground(px,py,up);assert.equal(place.region.chart!.zoneAt(x,z)?.ground,'water','water under '+[px,py]);assert.ok(abs(place.height(x,z)-level(up))<2.4,'level at '+[px,py]+' '+place.height(x,z))}
  // Each staircase joins two terraces.
  for(const {from,to} of STAIRS)for(const [px,py,up] of [from,to]){const [x,z]=ground(px,py,up);assert.ok(abs(place.height(x,z)-level(up))<1.3,'stairs at '+[px,py]+' '+(place.height(x,z)-level(up)))}
  for(const {px,py,up} of [GARDEN,SHRINE])assert.ok(!place.footing(...ground(px,py,up)),'the floating isles are not part of the ground')
})

test('the valley stays within its triangle budget and closes at every edge',()=>{
  const {land,props}=place.build(),liquid=place.buildLiquid(),total=land.triangles+props.triangles+liquid.triangles
  for(const part of [land,props,liquid])assert.ok((part.attributes().attributes[0].data as Float32Array).every(Number.isFinite))
  assert.ok(total>200000&&total<520000,String(total));assert.ok(place.glims.length>30&&place.lamps.length<=4)
  // Cliffs reach the mist wherever the land above them ends.
  const {mist}=place.region;assert.ok(mist&&mist.to<mist.from)
})

test('daylight fades, the lanterns take over, and morning returns',()=>{
  const {cycle}=place.region;assert.ok(cycle)
  const light=Array.from({length:200},(_,i)=>place.dusk(i/200*cycle))
  assert.ok(Math.min(...light)<.05&&Math.max(...light)>.95)
  for(let i=1;i<200;i++)assert.ok(abs(light[i]-light[i-1])<.12,'no sudden change')
  assert.ok(abs(place.dusk(0)-place.dusk(cycle))<1e-6)
})

test('pets meet in the valley, stay on their ground, and nobody is thrown to and fro',()=>{
  const seen=new Set<string>(),habitats=new Set<string>();let duels=0,last:object|undefined,most=0,shapes=0,ground=0,wet=0,leaps=0,steps=0;const trodden=new Set<string>()
  const before=new Map<string,{at:number[];v?:number[];free:boolean}>(),far=new Map<string,number>()
  valley(7,8,w=>{
    if(w.clash&&w.clash!==last){last=w.clash;duels++}
    most=Math.max(most,w.creatures.length);shapes=Math.max(shapes,...Object.values(w.effects.vfx.count))
    for(const id of before.keys())if(!w.find(id))before.delete(id)
    for(const c of w.creatures){
      seen.add(c.id);habitats.add(c.stature.habitat)
      const [x,,z]=c.position
      assert.ok([...c.origin,...c.muzzle].every(Number.isFinite),c.name)
      if(!c.hold){
        assert.ok(c.leaping||c.canStand(x,z),c.name+' at '+c.position)
        if(c.stature.habitat==='sea')assert.ok(place.water(x,z)<0,c.name+' left the water')
        // Feet rest on the ground or on the water. Only while they climb a step is there a gap, for a few frames.
        if(c.stature.habitat==='land'&&!c.leaping){ground++;if(place.wet(x,z))wet++;const gap=abs(c.position[1]-place.surface(x,z));if(gap>.5)steps++;assert.ok(gap<1.1,c.name+' floats '+gap)}
        if(c.leaping)leaps++
        if(c.stature.habitat==='land')trodden.add(Math.round(x/4)+','+Math.round(z/4))
      }
      const p=before.get(c.id),v=p&&c.origin.map((n,a)=>n-p.at[a]),touch=(c as unknown as {strike?:{touch:string}}).strike?.touch??''
      // The blast that ends a duel throws the losers back at once, as it should.
      const free=!w.clash?.end&&!c.veil&&!c.hold&&(!touch||touch==='back')
      if(p?.v&&v&&free&&p.free){
        const jump=hypot(...v.map((n,a)=>n-p.v![a]))
        assert.ok(jump<.16*Math.max(1.4,c.height,c.length),c.name+' jumped '+jump.toFixed(2)+' at '+w.time.toFixed(1))
        far.set(c.id,(far.get(c.id)??0)+hypot(v[0],v[2]))
      }
      before.set(c.id,{at:[...c.origin],v,free})
    }
  })
  assert.ok(most>=CROWD&&most<=CROWD+2,'crowd '+most);assert.ok(seen.size>=18,'guests '+seen.size)
  assert.ok(duels>=8,'duels '+duels);assert.ok(shapes<VFX_LIMIT,'shapes '+shapes)
  assert.ok([...far.values()].filter(d=>d>8).length>=seen.size*.7,'most pets use the room: '+[...far].map(([a,b])=>a+' '+b.toFixed(0)))
  assert.ok(steps<ground*.002,'off the ground '+steps+' of '+ground)
  // They use the whole island: water, terraces and all, not only the court in the middle.
  assert.ok(trodden.size>80,'squares '+trodden.size);assert.ok(wet>ground*.1&&wet<ground*.8,'on water '+wet+' of '+ground);assert.ok(leaps>100,'leaps '+leaps)
  for(const h of ['land','air','hover'])assert.ok(habitats.has(h),h)
})

test('every pet of the collection finds a place in the valley',()=>{
  for(const [i,member] of ARENA.members.entries())for(const form of member.forms){
    const world=new World(seeded(i+1),false,[{...member,forms:[form]}],VALLEY),[pet]=world.creatures
    for(let k=0;k<90;k++)world.advance(50)
    assert.ok(pet.leaping||pet.canStand(pet.position[0],pet.position[2]),form+' at '+pet.position)
  }
})

test('ways lead over the whole valley for pets of every size, and never through a wall',()=>{
  for(const radius of [.5,1,1.5,2,2.5]){
    const net=place.trails(radius,5),near=(p:[number,number])=>place.settle(...p,(x,z)=>net.stands(x,z)&&net.roomy(x,z)),court=ground(1000,440,57),from=near(court)
    assert.ok(hypot(from[0]-court[0],from[1]-court[1])<5,'the court has room for '+radius)
    // The lake, the forest in the east, the maple grove, the village, the shrine hill and the bank in the south.
    for(const [px,py,up] of [[900,690,0],[1430,660,46],[250,300,106],[200,520,30],[1000,300,102],[1150,800,10]]){
      const goal=near(ground(px,py,up)),way=net.route(...from,...goal,4000)
      assert.ok(hypot(goal[0]-ground(px,py,up)[0],goal[1]-ground(px,py,up)[1])<8,'room near '+[px,py])
      assert.ok(way?.length,'a way for '+radius+' to '+[px,py])
      let [x,z]=from
      for(const step of way!){
        assert.ok(net.stands(step.x,step.z))
        if(step.leap)assert.ok(abs(place.surface(step.x,step.z)-place.surface(x,z))<=6&&hypot(step.x-x,step.z-z)<radius*2+8,'a leap within reach')
        else assert.ok(net.clear(x,z,step.x,step.z),'a free way')
        x=step.x;z=step.z
      }
    }
  }
})

test('turning the view never zooms: the size of the picture comes from the map, the tilt and the panel',()=>{
  for(let gen=0;gen<=VALLEY;gen++)for(const pitch of [.08,.3,.54,1,1.28])for(const aspect of [.6,1.2,2.4]){
    const place=placeOf(gen),{top,bottom,fit,all}=place.framing(pitch,aspect),middle=(top+bottom)/2,high=all/aspect
    assert.ok(all>=fit&&all>=place.radius,place.region.id)
    for(let i=0;i<24;i++){
      const yaw=i*Math.PI/12
      for(const [x,y,z] of place.peaks)assert.ok(y*Math.cos(pitch)-(x*Math.sin(yaw)+z*Math.cos(yaw))*Math.sin(pitch)-middle<=high,`${place.region.id}: zoomed out, a peak is cut off at ${yaw}`)
    }
  }
})
