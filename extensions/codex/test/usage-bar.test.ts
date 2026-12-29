import {test} from 'node:test'
import assert from 'node:assert/strict'
import {room,settle} from '../usage-bar'
import {memory,share,tokens} from '../usage-detail'
import {below,beside,ISLAND,LEAST,narrowest,readDock,readPlace,readSize,shareOf,SMALLER,twoPanels,usual,widest} from '../usage-dock'
test('the sizes of the usage and the context stay where they can be read and fit',()=>{
  assert.deepEqual([undefined,'2',NaN,10,80,123.4,900].map(readSize),[100,100,100,80,80,123,160])
  for(let panel=448;panel<2000;panel+=9)for(const size of [.8,1,1.3,1.6]){const n=narrowest(panel,size,1);assert.ok(n>=LEAST&&n<=widest(panel))}
  for(let width=160;width<1400;width+=7)for(const size of [.8,1,1.6]){const z=below(size,width,500,89);assert.ok(z<=size&&z>=Math.min(1,size));if(width>=491&&z>1)assert.ok(width/z>=490.9)}
  assert.equal(below(1.6,1200,900,89),1.6);assert.ok(below(1.6,1200,200,89)<1.13)
})
test('usage and context as two panels always leave the island its room',()=>{
  assert.deepEqual([undefined,'x','beside'].map(readPlace),['under','under','beside'])
  assert.deepEqual([shareOf(.5,200,148),shareOf(.9,400,100),shareOf(.1,400,100),shareOf(.6,400,100)],[.5,.75,.25,.6])
  assert.equal(twoPanels(535,{usage:0,context:0},1,1),undefined)
  for(let panel=536;panel<2400;panel+=13)for(const usage of [.8,1,1.6])for(const context of [.8,1,1.6])for(const wish of [{usage:0,context:0},{usage:9e3,context:9e3},{usage:1,context:1},{usage:200,context:9e3}]){
    const t=twoPanels(panel,wish,usage,context)!,at=[panel,usage,context,JSON.stringify(wish)].join(' ')
    assert.ok(panel-t.usage-t.context>=SMALLER-1e-6,at);assert.ok(t.usage>=t.least.usage-1e-6&&t.context>=t.least.context-1e-6&&t.least.usage>=LEAST&&t.least.context>=LEAST,at)
    assert.ok(t.usage/t.zoom>=LEAST-1e-6&&t.context/t.type>=LEAST-1e-6,at+' the letters fit')
  }
})
test('beside the island the usage takes only what the island can spare',()=>{
  assert.deepEqual([undefined,'left','right','auto'].map(readDock),['bottom','bottom','right','auto'])
  for(let panel=200;panel<2400;panel+=7){
    assert.equal(beside('bottom',panel,300),false)
    if(!beside('right',panel,300)){assert.ok(panel<ISLAND+LEAST);continue}
    assert.ok(usual(panel)>=LEAST&&usual(panel)<=widest(panel),'panel '+panel);assert.ok(panel-widest(panel)>=ISLAND)
  }
  assert.ok(beside('auto',812,307)&&!beside('auto',812,700)&&!beside('auto',440,200),'automatic: only wide and low')
})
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
