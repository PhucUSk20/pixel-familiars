import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'
import {World} from '../world3d/world'
import {Director,hidden,type Shot} from '../world3d/director'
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

test('the film glides without a jerk and keeps its subject in the picture',()=>{
  for(const [seed,gen,aspect] of [[1,VALLEY,.75],[2,0,1.8],[3,3,1],[4,7,.6]]){
    const {world,random}=island(seed,gen),director=new Director(start,random)
    let old:number[]|undefined,speed:number[]|undefined,inside=0,all=0,covered=0,takes=0,cast=''
    for(let t=0;t<75;t+=DT){
      world.advance(1000*DT)
      const {at,half,yaw,pitch}=director.update(world,DT,aspect)
      const now=[...at,Math.log(half),yaw,pitch]
      assert.ok(now.every(Number.isFinite))
      assert.ok(half>=3&&half<120&&pitch>.2&&pitch<1.3,`${half} ${pitch}`)
      if(old){
        const v=now.map((n,i)=>(n-old![i])/DT/(i<3?half:1))
        // Speeds are in half pictures per second; they may only change little from one frame to the next.
        if(speed)for(const [i,s] of v.entries())assert.ok(Math.abs(s-speed[i])<.2,`map ${gen}, ${t.toFixed(2)} s: value ${i} jumps by ${s-speed[i]}`)
        speed=v
      }
      old=now
      const key=director.cast.join();if(key!==cast){cast=key;takes++}
      for(const pet of director.cast.map(id=>world.find(id)))if(pet){
        const d=pet.center.map((v,i)=>v-at[i]),x=d[0]*Math.cos(yaw)-d[2]*Math.sin(yaw),y=-d[0]*Math.sin(yaw)*Math.sin(pitch)+d[1]*Math.cos(pitch)-d[2]*Math.cos(yaw)*Math.sin(pitch)
        all++;if(Math.abs(x)<half&&Math.abs(y)<half/aspect)inside++
        if(hidden(world.place,pet,yaw,pitch)>.9)covered++
      }
    }
    assert.ok(takes>5,'it finds new things to see: '+takes)
    assert.ok(inside/all>.72,`map ${gen}: in the picture ${(inside/all).toFixed(2)} of the time`)
    assert.ok(covered/all<.32,`map ${gen}: behind scenery ${(covered/all).toFixed(2)} of the time`)
  }
})

test('after the film the camera returns to exactly where it was',()=>{
  const {world,random}=island(5),director=new Director(start,random)
  for(let t=0;t<31;t+=DT){world.advance(1000*DT);director.update(world,DT,1)}
  const home:Shot={at:[4,1,-3],half:12,yaw:.72,pitch:.6};director.release(home)
  assert.ok(!director.done)
  for(let t=0;t<2;t+=DT)director.update(world,DT,1)
  assert.ok(director.done)
  const {at,half,yaw,pitch}=director.shot
  for(const [a,b] of [[at[0],4],[at[1],1],[at[2],-3],[half,12],[Math.cos(yaw),Math.cos(.72)],[Math.sin(yaw),Math.sin(.72)],[pitch,.6]])assert.ok(Math.abs(a-b)<1e-6,a+' '+b)
})

test('less motion: the camera changes places at once and never circles',()=>{
  const {world,random}=island(6),director=new Director(start,random,true),turns=new Set<string>()
  for(let t=0;t<40;t+=DT){world.advance(1000*DT);turns.add(director.update(world,DT,1).yaw.toFixed(6))}
  assert.ok(turns.size<24,String(turns.size))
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
