import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AmbientDirector,crowdGain} from '../world3d/ambient'
import {seeded} from '../world3d/geometry'
import {balance,defaults} from '../spark-mix'

const air={rain:0,water:0,wind:.65,storm:0,beam:0,forest:1,temple:1,treePan:-.6}
const mix=balance(defaults)
test('eight hours of forest air leave rests, alternate calls and avoid repeats',()=>{
  const d=new AmbientDirector(seeded(41))
  let last=-10,variant=-1,rests=0,quiet=false,replies=0,caller=false
  for(let i=0;i<8*3600*5;i++){
    const t=i/5,s=d.update(air,mix,t,0)
    if(s.quiet&&!quiet)rests++
    if(s.quiet)assert.ok(!s.detail)
    quiet=s.quiet
    if(!s.detail)continue
    const event=s.detail
    assert.ok(t-last>=1)
    if(event.kind==='reply'){
      assert.ok(caller&&event.pan>0&&t-last>=1.59&&t-last<=3.21)
      replies++
    }
    caller=event.kind==='bird'
    if(caller||event.kind==='reply'){
      assert.notEqual(event.variant,variant)
      variant=event.variant
    }
    last=t
  }
  assert.ok(rests>250&&replies>200)
})
test('rain rises gradually and recedes more slowly',()=>{
  const d=new AmbientDirector()
  const level=(t:number,rain:number)=>d.update({...air,rain},mix,t,0).rain
  assert.equal(level(0,1),0)
  assert.ok(level(.2,1)<.1)
  for(let i=2;i<60;i++)level(i/5,1)
  assert.ok(level(12,1)>.98)
  assert.ok(level(12.2,0)>.9)
  for(let i=62;i<160;i++)level(i/5,0)
  assert.ok(level(32,0)<.01)
})
test('gusts drive chimes, calm air, muted wind and focus keep them silent',()=>{
  const count=(wind:number,m=mix)=>{
    const d=new AmbientDirector(seeded(8))
    let n=0
    for(let i=0;i<3000;i++){
      const s=d.update({...air,wind,forest:0},m,i/5,0)
      if(s.detail){assert.equal(s.detail.kind,'chime');assert.ok(s.wind>.32);n++}
    }
    return n
  }
  assert.equal(count(0),0)
  assert.equal(count(1,{...mix,wind:0}),0)
  assert.equal(count(1,balance({...defaults,mode:'focus'})),0)
  assert.ok(count(.9)>count(.35))
})
test('crowds suppress details and cancel pending replies, gain recovers for single events',()=>{
  const d=new AmbientDirector(()=>.25)
  assert.equal(d.update(air,mix,2,0).detail?.kind,'bird')
  for(let i=21;i<80;i++)assert.ok(!d.update(air,mix,i/10,4).detail)
  assert.notEqual(d.update(air,mix,8,0).detail?.kind,'reply')
  assert.equal(crowdGain(1),1)
  assert.ok(crowdGain(6)<crowdGain(3)&&crowdGain(3)<1)
})
