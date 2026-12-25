import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {World} from '../world3d/world'
import {Director,type Shot} from '../world3d/director'
import {Listener,voiceOf,type Cue} from '../world3d/listener'
import {LINEUPS} from '../world3d/evolution'
import type {Slot} from '../spark-glb'

const start:Shot={at:[0,2,0],half:20,yaw:.72,pitch:.54},DT=1/30
const island=(seed:number,gen=VALLEY)=>{
  const random=seeded(seed),shared=gen===VALLEY||gen===0,world=new World(random,false,shared?shuffled(ARENA.members,random).slice(0,3):LINEUPS.find(l=>l.gen===gen)!.members,gen)
  if(shared)world.open(ARENA.members)
  world.evolves=true
  return {world,random}
}

test('the tour glides over the whole island at a constant size, without a jerk',()=>{
  for(const [seed,gen,aspect,half] of [[1,VALLEY,.75,11],[2,0,1.8,16],[3,3,1,20],[4,7,.6,9]]){
    const {world,random}=island(seed,gen),{radius}=world.place,director=new Director({...start,half},random),visited=new Set<string>()
    let old:number[]|undefined,speed:number[]|undefined,turned=0,fastest=0
    for(let t=0;t<420;t+=DT){
      const {at,half:now,yaw,pitch}=director.update(world,DT,aspect),here=[...at,yaw,pitch]
      assert.ok(here.every(Number.isFinite))
      assert.ok(Math.abs(now-half)<1e-6,'nobody touched the zoom')
      if(old){
        const v=here.map((n,i)=>(n-old![i])/DT/(i<3?half:1))
        // Speeds are in half pictures per second; they may only change little from one frame to the next.
        for(const [i,s] of v.entries())assert.ok(Math.abs(s-(speed?.[i]??0))<.004,`map ${gen}, ${t.toFixed(2)} s: value ${i} jumps by ${s-(speed?.[i]??0)}`)
        speed=v;turned+=Math.abs(v[3])*DT;fastest=Math.max(fastest,Math.hypot(v[0],v[2]))
      }
      old=here
      // Which parts of the island, in squares, have been well inside the picture.
      if(Math.round(t/DT)%30===0)for(let x=-radius;x<=radius;x+=radius/4)for(let z=-radius;z<=radius;z+=radius/4){
        const dx=x-at[0],dz=z-at[2],u=dx*Math.cos(yaw)-dz*Math.sin(yaw),w=(dx*Math.sin(yaw)+dz*Math.cos(yaw))*Math.sin(pitch)
        if(Math.hypot(x,z)<radius*.9&&Math.abs(u)<half&&Math.abs(w)<half/aspect)visited.add(x+','+z)
      }
    }
    let squares=0;for(let x=-radius;x<=radius;x+=radius/4)for(let z=-radius;z<=radius;z+=radius/4)if(Math.hypot(x,z)<radius*.9)squares++
    assert.ok(visited.size/squares>.85,`map ${gen}: it showed ${visited.size} of ${squares}`)
    assert.ok(turned>Math.PI*2,'it looked from every side: '+turned.toFixed(1))
    assert.ok(fastest<.16,`map ${gen}: slow all the way: ${fastest.toFixed(3)}`)
  }
})

test('the zoom of the viewer goes on with the tour, and the tour ends at rest',()=>{
  const {world,random}=island(5),director=new Director({...start,half:12},random)
  for(let t=0;t<20;t+=DT)director.update(world,DT,1)
  director.half=7
  let last=director.shot.half
  for(let t=0;t<3;t+=DT){const {half}=director.update(world,DT,1);assert.ok(half<=last+1e-9);last=half}
  assert.ok(Math.abs(last-7)<.01)
  director.rest();assert.ok(!director.done)
  let step=0
  for(let t=0;t<3&&!director.done;t+=DT){const [x,,z]=director.shot.at;director.update(world,DT,1);step=Math.hypot(director.shot.at[0]-x,director.shot.at[2]-z)}
  assert.ok(director.done&&step<.002,String(step))
})

test('the camera glides home to exactly where it was',()=>{
  const {world,random}=island(5),director=new Director(start,random)
  for(let t=0;t<31;t+=DT){world.advance(1000*DT);director.update(world,DT,1)}
  const home:Shot={at:[4,1,-3],half:12,yaw:.72,pitch:.6};director.release(home)
  assert.ok(!director.done)
  for(let t=0;t<6;t+=DT)director.update(world,DT,1)
  assert.ok(director.done)
  const {at,half,yaw,pitch}=director.shot
  for(const [a,b] of [[at[0],4],[at[1],1],[at[2],-3],[half,12],[Math.cos(yaw),Math.cos(.72)],[Math.sin(yaw),Math.sin(.72)],[pitch,.6]])assert.ok(Math.abs(a-b)<1e-6,a+' '+b)
})

test('less motion: the camera does not travel or turn by itself',()=>{
  const {world,random}=island(6),director=new Director(start,random,true)
  for(let t=0;t<40;t+=DT)director.update(world,DT,1)
  const {at,yaw,half}=director.shot
  assert.deepEqual([...at,yaw,half].map(v=>+v.toFixed(6)),[...start.at,start.yaw,start.half])
})

test('every event is heard once, and a new map starts in silence',()=>{
  const {world}=island(9),listener=new Listener(),ear=()=>({x:.5,y:.5}),heard:Record<string,number>={}
  assert.deepEqual(listener.hear(world,ear),[])
  let casts=0;const ids=new Set<number>(),say=(cues:Cue[])=>{for(const c of cues){heard[c.kind]=(heard[c.kind]??0)+1;assert.ok(c.loud>0&&c.loud<=1&&Math.abs(c.pan)<=.8)}}
  for(let t=0;t<100;t+=DT){
    world.advance(1000*DT)
    for(const s of world.social.spells)if(!ids.has(s.id)){ids.add(s.id);casts++}
    say(listener.hear(world,ear))
    assert.deepEqual(listener.hear(world,ear).filter(c=>c.kind!=='step'),[],'the same moment twice')
  }
  assert.equal(heard.cast,casts)
  for(const kind of ['roar','hit','duel','blast','gate','change'])assert.ok(heard[kind]>0,kind+' '+JSON.stringify(heard))
  assert.ok(heard.roar<90,JSON.stringify(heard))
  world.vigil.tell({busy:false,running:false,failing:false,passed:0,fresh:false})
  world.vigil.tell({busy:false,running:false,failing:false,passed:1,fresh:true});world.advance(33)
  assert.equal(listener.hear(world,ear).filter(c=>c.kind==='passed').length,1)
  world.vigil.tell({busy:false,running:false,failing:true,passed:1,fresh:true})
  assert.equal(listener.hear(world,ear).filter(c=>c.kind==='failed').length,1)
  assert.equal(listener.hear(world,ear).length,0)
  assert.deepEqual(listener.hear(island(3).world,ear),[])
  // What is far outside of the picture is hardly heard.
  assert.equal(voiceOf('Groudon'as Slot),'beast');assert.equal(voiceOf('Mewtwo'),'mind');assert.equal(voiceOf('Miraidon'),'machine')
})
