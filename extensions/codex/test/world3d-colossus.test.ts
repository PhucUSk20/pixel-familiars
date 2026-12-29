import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {VALLEY} from '../world3d/regions'
import {seeded} from '../world3d/geometry'
import {ARENA} from '../world3d/gathering'
import {SealTower} from '../world3d/seal-tower'
import {ACT,ANCIENTS,BARRIERS,Colossus,LINES,distance} from '../world3d/colossus'
import {CHAINS,HALO,PART,PARTS,sculpt} from '../world3d/colossus-body'
import {asleep} from '../world3d/colossus-pose'
import {EVERY,FIRST,ancients} from '../world3d/ancient'
import {Listener} from '../world3d/listener'
import {VFX_LIMIT} from '../world3d/vfx'

const setup=(count:number)=>new World(seeded(12),false,ARENA.members.slice(0,count),VALLEY)
const run=(w:World,seconds:number,each?:()=>void)=>{for(let i=0;i<seconds*10;i++){w.advance(100);each?.()}}
const wake=(w:World)=>w.colossus=new Colossus(.72,w.place.radius,w.random)

test('the body is one mesh of known parts and stays small enough for a panel',()=>{
  const work=sculpt();let step=work.next(),slices=1
  while(!step.done){step=work.next();slices++}
  const body=step.value,{attributes:[at,normal,,slot]}=body.attributes()
  assert.ok(slices>=8,'It is made in slices, so no picture waits for all of it')
  assert.ok(body.triangles<118000,String(body.triangles))
  assert.ok((at.data as Float32Array).every(Number.isFinite)&&(normal.data as Int8Array).some(v=>v))
  const parts=new Set([...slot.data].map(s=>s&63))
  assert.equal(parts.size,PARTS+CHAINS)
  for(let k=0;k<HALO;k++)assert.ok(parts.has(PART.halo+k))
  assert.ok(ANCIENTS.length&&LINES.length>8)
})
test('it wakes, all pets fight it together, and everything is as it was before',()=>{
  for(const count of [1,5,16]){
    const w=setup(count),c=wake(w),ears=new Listener(),before=[...w.creatures],acts:string[]=[],heard:string[]=[]
    let last=JSON.parse(JSON.stringify(c.pose)) as typeof c.pose,bowed=0,shapes=0,speed=[[0,0,0],[0,0,0]]
    run(w,ACT.end+2,()=>{
      heard.push(...ears.hear(w,()=>({x:.5,y:.5})).map(q=>q.kind==='ancient'?q.effect:q.kind))
      if(!w.colossus)return
      if(acts.at(-1)!==c.act)acts.push(c.act)
      const p=c.pose
      // A mountain never jumps.
      for(const i of [0,1]){
        const now=p.hands[i].at.map((v,k)=>v-last.hands[i].at[k])
        // A hand may be quick, but it always starts and ends softly.
        assert.ok(Math.hypot(...now)<11&&Math.hypot(...now.map((v,k)=>v-speed[i][k]))<6,'hand at '+c.t);speed[i]=now
      }
      assert.ok(Math.abs(p.sunk-last.sunk)<1.2&&Math.abs(p.nod-last.nod)<.12&&Math.abs(p.gaze-last.gaze)<.08,'body at '+c.t)
      last=JSON.parse(JSON.stringify(p))
      assert.ok(c.placed.parts.every(Number.isFinite)&&c.placed.ends.every(Number.isFinite))
      for(const layer of [c.vfx,c.back])for(const kind of ['pipe','card','gem','ball','dome'] as const){
        shapes=Math.max(shapes,layer.count[kind]);assert.ok(layer.count[kind]<VFX_LIMIT)
        assert.ok(layer.data[kind].subarray(0,layer.count[kind]*20).every(Number.isFinite))
      }
      if(c.t>ACT.battle+6&&c.t<ACT.sink-2)for(const pet of before){assert.ok(pet.dueling&&w.social.suspended.has(pet.id),pet.id);assert.ok(pet.focus)}
      if(c.t>ACT.calm-2)bowed+=w.wilds.troops.filter(t=>t.awe?.bows).length
    })
    assert.deepEqual(acts,Object.keys(ACT).filter(a=>a!=='end'))
    assert.equal(c.fighters.size,count,'everybody takes part')
    assert.equal(w.colossus,undefined)
    assert.deepEqual(w.creatures,before)
    for(const pet of before)assert.ok(!pet.dueling&&!pet.firing&&!w.social.suspended.has(pet.id)&&pet.swell===1)
    for(const kind of ['rumble','grind','halo','shine','awaken','challenge','gaze','repel','strain','seal','sink','peace'])assert.ok(heard.includes(kind),kind)
    for(const [effect,total] of Object.entries({palm:2,lock:5,throw:2,rock:10,charge:2,fall:1,ward:5,shatter:4,chain:Math.min(8,count)}))
      assert.equal(heard.filter(e=>e===effect).length,total,effect)
    assert.ok(!heard.includes('bell'),'The bell belongs to finished tasks')
    assert.ok(bowed>0,'the spirits bow at the end')
  }
})
test('called off, it sinks from where it is and lets everybody go',()=>{
  const w=setup(5),c=wake(w)
  run(w,ACT.battle+8)
  assert.ok(w.creatures.every(p=>w.social.suspended.has(p.id)))
  const {sunk}=c.pose
  c.leave();w.advance(100)
  assert.deepEqual(c.sounds.map(s=>s.effect),['sink'])
  assert.ok(Math.abs(c.pose.sunk-sunk)<2.6)
  assert.ok(w.creatures.every(p=>!w.social.suspended.has(p.id)&&!p.dueling))
  run(w,ACT.end-ACT.sink+1)
  assert.equal(w.colossus,undefined)
})
test('an Ancient waits for a quiet moment, and never surprises who wants no motion',()=>{
  const w=setup(3),said:string[]=[],view={yaw:.72,wide:true},a=ancients(()=>w,()=>view,t=>said.push(t))
  w.time=FIRST-1;a.update(w,false);assert.equal(w.colossus,undefined)
  w.time=FIRST+1;a.update(w,true);assert.equal(w.colossus,undefined,'not while the viewer is busy')
  w.tower=new SealTower(w.time);a.update(w,false);assert.equal(w.colossus,undefined);assert.equal(a.call(),false);w.tower=undefined
  w.skies.still=true;w.time+=20;a.update(w,false);assert.equal(w.colossus,undefined);w.skies.still=false
  a.allow(false);a.update(w,false);assert.equal(w.colossus,undefined);a.allow(true)
  a.update(w,false);assert.ok(w.colossus);assert.equal(a.call(),false,'one at a time')
  a.update(w,false);assert.deepEqual(said,[LINES[0][1]])
  w.colossus=undefined;w.time+=EVERY-30;a.update(w,false);assert.equal(w.colossus,undefined)
  w.time+=40;a.update(w,false);assert.ok(w.colossus)
})
test('without motion it only stands there for a while',()=>{
  const w=setup(3);w.skies.still=true
  const c=wake(w);run(w,3)
  const pose=JSON.stringify(c.pose);run(w,4)
  assert.equal(JSON.stringify(c.pose),pose);assert.equal(c.pose.open>.9,true);assert.equal(c.sounds.length,0)
  run(w,28);assert.equal(w.colossus,undefined)
  assert.ok(w.creatures.every(p=>!w.social.suspended.has(p.id)))
})
test('asleep it is a range of mountains, and it can be looked at from every side',()=>{
  const w=setup(2),c=wake(w),start=JSON.stringify(c.pose)
  assert.equal(start,JSON.stringify(asleep(.72,distance(w.place.radius))),'the same stone stands up')
  run(w,ACT.end-.3)
  const now=JSON.parse(JSON.stringify(c.pose)) as typeof c.pose,was=JSON.parse(start) as typeof c.pose
  for(const k of ['sunk','lean','nod','tuck','open'] as const)assert.ok(Math.abs(now[k]-was[k])<.35,k+' '+now[k]+' '+was[k])
  // No side is open: each direction finds walls that look that way.
  const work=sculpt();let step=work.next();while(!step.done)step=work.next()
  const [,normal,,slot]=step.value.attributes().attributes,sides=new Map<number,Set<number>>()
  for(let i=0;i<slot.data.length;i++){const part=slot.data[i],x=normal.data[i*4],z=normal.data[i*4+2];if((part===PART.torso||part===PART.shoulder||part===PART.shoulder+1||part===PART.head)&&Math.hypot(x,z)>80){if(!sides.has(part))sides.set(part,new Set());sides.get(part)!.add(Math.floor((Math.atan2(z,x)+Math.PI)/(Math.PI/4))%8)}}
  assert.equal(sides.size,4);for(const s of sides.values())assert.equal(s.size,8)
})
test('the seal stands around the giant, not in front of the camera',()=>{
  const w=setup(4),c=wake(w);run(w,ACT.seal+9)
  const cards=()=>(['card','dome'] as const).flatMap(k=>Array.from(c.vfx.data[k].subarray(0,c.vfx.count[k]*20))),big=(d:number[])=>{const out:number[][]=[];for(let i=0;i<d.length;i+=20)if(Math.hypot(d[i],d[i+4],d[i+8])>20&&d[i+15]>.3)out.push(d.slice(i,i+12));return out}
  const {vfx}=w.effects;w.skies.still=false
  vfx.right=[1,0,0];vfx.up=[0,1,0];c.draw(w);const front=big(cards());vfx.right=[0,0,1];vfx.up=[0,1,0];c.draw(w)
  assert.ok(front.length>=3);assert.deepEqual(big(cards()),front,'it does not follow the view')
})
test('each barrier costs the hand time and speed, and the last one throws it back',()=>{
  let held=0
  for(const [k,b] of BARRIERS.entries()){
    if(k)assert.ok(b.met-BARRIERS[k-1].gone>(k>1?BARRIERS[k-1].met-BARRIERS[k-2].gone:0),'it needs longer to the next one')
    assert.ok(b.gone-b.met>held,'the next one holds longer');held=b.gone-b.met
    assert.ok(!k||b.r>BARRIERS[k-1].r&&b.kind!==BARRIERS[k-1].kind)
  }
  const w=setup(4),c=wake(w) as any,flat=(v:number[])=>Math.hypot(...v);let low=99,back=0,bent=0,other=0,last=c.placed.palms[1]
  run(w,68);last=[...c.placed.palms[1]];run(w,1.2);last=[...c.placed.palms[1]]
  run(w,ACT.seal-69.4,()=>{
    const now=c.t-70.7,[fist]=c.placed.palms,joint=c.placed.sockets[0],{yaw,pitch}=c.pose.hands[0]
    if(now>1.5&&now<7.9){
      // Shoulder, arm and fist are one straight line.
      const arm=fist.map((v:number,k:number)=>v-joint[k]),d=c.at(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      bent=Math.max(bent,Math.acos(arm.reduce((n:number,v:number,k:number)=>n+v*d[k],0)/flat(arm)));assert.ok(joint[1]>fist[1]+8,'it strikes from above')
      other=Math.max(other,flat(c.placed.palms[1].map((v:number,k:number)=>v-last[k])))
    }
    if(now>5&&now<8)low=Math.min(low,fist[1])
    if(now>8.2&&now<10)back=Math.max(back,fist[1])
  })
  assert.ok(bent<.16,'the arm is straight: '+bent);assert.ok(low<34&&low>14,'it comes down, but not through: '+low);assert.ok(back>low+15,'and it is thrown back: '+back)
  assert.ok(other<14,'the hand that throws rocks does not strike: '+other)
})
test('the rocks lie in its hand before it throws them, and fly ahead of it',()=>{
  // Its palm is about fourteen wide: what lies within that is still on its way out of it.
  const w=setup(4),c=wake(w) as any,gems=()=>{c.draw(w);const {data,count}=c.vfx,out:number[][]=[];for(let i=0;i<count.gem;i++)out.push([3,7,11].map(k=>data.gem[i*20+k]));return out}
  run(w,50.7);const palm=c.placed.palms[1],near=gems().filter(g=>Math.hypot(...g.map((v,k)=>v-palm[k]))<16)
  assert.equal(c.rocks.length,0);assert.ok(near.length>=20,'the hand is full: '+near.length)
  run(w,1.05);assert.equal(c.rocks.length,5)
  for(let i=0;i<8;i++){
    w.advance(100);const ahead=(p:number[])=>-c.from(p)[0],hand=ahead(c.placed.palms[1])
    for(const r of c.rocks)assert.ok(ahead(c.path(r,(c.t-r.t0)/r.life))>hand-7,'no rock is left behind at '+c.t)
  }
})
