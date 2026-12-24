import {test} from 'node:test'
import assert from 'node:assert/strict'
import {firstContact,SocialWorld,type Spell} from '../social-world'
import {sameVisitor,canClash} from '../random-world'
import {FORM_DATA} from '../arena-move-data'
import {islandMoves} from '../island-skills'

const pt=(x:number,z=0)=>({x,y:0,z})
const shot=(from:number,to:number,radius:number,z=0):Spell=>({
  ...pt(to,z),from:pt(from,z),to:pt(to,z),id:from,owner:String(from),kind:'water',age:1,duration:1,radius
})
test('first contact is the surface shared by unequal spheres, even between frames',()=>{
  const a=shot(0,100,5),b=shot(100,40,15)
  assert.deepEqual(firstContact(a,b,a.from,b.from),pt(55))
  const high=shot(100,40,15,21)
  assert.equal(firstContact(a,high,a.from,high.from),undefined)
  const away=shot(100,250,5)
  assert.equal(firstContact(a,away,a.from,away.from),undefined)
})
test('forms share one slot and every form retains a non-rushing counter',()=>{
  assert.ok(sameVisitor('calyrex-shadow-rider','calyrex-ice-rider'))
  assert.ok(sameVisitor('mega-mewtwo-y','mega-mewtwo-x'))
  assert.ok(!sameVisitor('mega-latios','mega-latias'))
  for(const name of Object.keys(FORM_DATA)){
    assert.ok(islandMoves(name).some(canClash),name)
  }
})
test('paired launches start exactly one steam contest at the same point and end in one burst',()=>{
  for(const dt of [10,25,50]){
    const world=new SocialWorld(()=>.5,500)
    world.sync([{...pt(0),id:'a',name:'a'},{...pt(240),id:'b',name:'b'}])
    world.resolveMove=a=>({form:a.name,index:0,kind:a.id==='a'?'fire':'water',power:a.id==='a'?140:45,support:false,self:false,recharge:false,strength:1})
    let launched:Spell[]=[]
    for(let i=0;i<5000&&!world.clashes;i+=dt){
      world.advance(dt)
      if(world.spells.length===2)launched=[...world.spells].sort((p,q)=>p.owner<q.owner?-1:1)
    }
    assert.equal(world.clashes,1)
    assert.equal(world.spells.length,0)
    const contest=world.contest!
    assert.equal(contest.kind,'steam')
    assert.equal(contest.members.length,2)
    const [a,d]=launched
    const expected=(240-a.radius-d.radius)*d.duration/(a.duration+d.duration)+a.radius
    assert.ok(Math.abs(contest.origin.x-expected)<.001)
    for(let i=0;i<5000&&world.contest;i+=dt)world.advance(dt)
    assert.equal(world.contest,undefined)
    assert.deepEqual(world.bursts.map(b=>b.kind),['steam'])
    assert.equal(world.clashes,1)
  }
})
