import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SocialWorld} from '../social-world'

function arena(n:number){
  const world=new SocialWorld(()=>.1,800)
  world.resolveMove=a=>({form:a.name,index:0,kind:'water',support:false,self:false,recharge:false,strength:1})
  world.sync(Array.from({length:n},(_,i)=>({id:String(i),name:'pet'+i,x:i===0?0:i===1?240:25,y:i<2?0:70*i,z:0})))
  for(const a of world.actors.values())a.next=Infinity
  world.cast('0','1')
  world.cast('1','0')
  for(let i=0;i<60&&!world.contest;i++)world.advance(50)
  assert.ok(world.contest)
  return world
}
function finish(w:SocialWorld){
  for(let i=0;i<90&&w.contest;i++)w.advance(50)
  assert.ok(!w.contest)
}
test('a third pet can enter on contact and only the isolated defender recoils',()=>{
  const w=arena(3)
  assert.equal(w.contest!.members.length,3)
  const loser=1-w.contest!.leader!
  const id=w.contest!.teams[loser][0].owner
  finish(w)
  assert.deepEqual([...w.recoils.keys()],[id])
  assert.ok(w.recoils.get(id)!.force>40)
})
test('a late arrival may tie the sides and a second reinforcement may reverse the lead',()=>{
  const w=arena(5)
  const b=w.contest!
  const initial=b.leader!
  const own=b.teams[1-initial]
  for(const id of ['3','4']){
    const a=w.actors.get(id)!
    a.x=own[0].from.x;a.y=own[0].from.y+10
  }
  for(let i=0;i<15&&b.members.length<4;i++)w.advance(50)
  assert.equal(b.leader,undefined)
  for(let i=0;i<15&&b.members.length<5;i++)w.advance(50)
  assert.equal(b.leader,1-initial)
  finish(w)
  assert.equal(w.recoils.size,2)
})
test('equal sides cancel, disconnected helpers no longer count',()=>{
  const w=arena(3)
  w.actors.delete('2')
  finish(w)
  assert.equal(w.teamHits,0)
  assert.equal(w.recoils.size,0)
})
