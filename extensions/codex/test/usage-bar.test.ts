import {test} from 'node:test'
import assert from 'node:assert/strict'
import {letters,limit} from '../usage-bar'
test('the usage bar may grow, but the island keeps its share of the panel',()=>{
  for(const panel of [178,260,360,460,900,1600])for(const natural of [26,66,90]){
    const most=limit(panel,natural);assert.ok(most>=1&&most<=3.2)
    if(most>1)assert.ok(panel-natural*most>=Math.max(120,panel*.4)-1e-6,panel+' '+natural)
  }
  assert.equal(limit(900,0),1);assert.equal(limit(150,80),1,'a low panel has no room')
  assert.equal(letters(1),1);assert.ok(letters(2)<2);assert.ok(letters(9)<=1.9)
})
