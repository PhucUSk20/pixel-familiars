import {test} from 'node:test'
import assert from 'node:assert/strict'
import {room,settle} from '../usage-bar'
import {memory,share,tokens} from '../usage-detail'
test('the drawer of the usage bar leaves the island its share of the panel',()=>{
  for(const panel of [178,260,360,460,900,1600])for(const natural of [26,66,90]){
    const most=room(panel,natural);assert.ok(most>=0)
    if(most)assert.ok(panel-natural-most>=Math.max(120,panel*.36)-1e-6,panel+' '+natural)
  }
  assert.equal(room(900,0),0);assert.equal(room(150,80),0,'a low panel has no room')
  assert.equal(settle(12),0);assert.equal(settle(200),200)
})
test('figures stay short, and small ones do not look like nothing',()=>{
  assert.deepEqual([999,1234,15826,329223,1e6,2943594].map(tokens),['999','1.2k','16k','329k','1M','2.94M'])
  assert.deepEqual([null,.4,9.96,45.2].map(share),['\u2014','0.4%','10%','45%'])
  assert.deepEqual([433e6,15.6*2**30].map(memory),['413 MB','15.6 GB'])
})
