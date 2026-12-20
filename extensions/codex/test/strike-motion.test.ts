import test from 'node:test'
import assert from 'node:assert/strict'
import {playable,skillGroups} from '../skill-choices'
import {path,comboKick,strikes,type Strike} from '../strike-motion'
import {flightTime} from '../legend-art'

test('each new attack is timed in both the preview and the live cast',()=>{
  const moves=skillGroups.flatMap(g=>g.forms.flatMap(({form})=>playable(form))).filter(m=>m.art.strike)
  assert.equal(moves.length,14)
  assert.equal(new Set(moves.map(m=>m.name)).size,12)
  for(const m of moves)assert.equal(flightTime(m),strikes[m.art.strike!])
  for(const form of ['hoopa-unbound','giratina-origin','regigigas']){
    assert.ok(!playable(form).some(m=>m.art.strike))
  }
})

test('a charge flows into the first travel frame and the reach follows sprite scale',()=>{
  const origin={x:300,y:160}
  for(const name of Object.keys(strikes) as Strike[]){
    for(const scale of [.35,.7,1,1.75]){
      for(const end of [{x:20,y:110},{x:580,y:110},{x:301,y:163},{x:300,y:20},origin]){
        const windup=path(name,origin,end,-1,scale)
        const start=path(name,origin,end,0,scale)
        assert.ok(Math.hypot(windup.x-start.x,windup.y-start.y)<.001)
        for(let i=0;i<=24;i++){
          const frame=path(name,origin,end,i/24,scale)
          assert.ok([frame.x,frame.y,frame.angle,frame.squash].every(Number.isFinite))
        }
        const p=path(name,origin,end,1,scale)
        if(name==='Psycho Cut')assert.ok(Math.hypot(p.x-origin.x,p.y-origin.y)<.001)
        else assert.ok(Math.hypot(end.x-p.x,end.y-p.y)<=55*scale+.001)
      }
    }
  }
})

test('close combat and play rough have distinct hit rhythms',()=>{
  assert.equal(comboKick('Close Combat',.23),0)
  assert.equal(comboKick('Close Combat',1),0)
  assert.equal(comboKick('Shadow Claw',.6),0)
  assert.ok(Math.abs(comboKick('Play Rough',.505))<.0001)
  assert.ok(comboKick('Close Combat',.505)<-.99)
})
