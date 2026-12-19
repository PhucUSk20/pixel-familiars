import test from 'node:test'
import assert from 'node:assert/strict'
import {skillTags,playable,skillGroups} from '../skill-choices'
import {withPlate} from '../judgment'
import {plates} from '../plates'
import {slowStart} from '../random-world'
import {SocialWorld} from '../social-world'

const names=(form:string)=>playable(form).map(m=>m.name)
test('Spark keeps distinct form pools and one editorial lead per form',()=>{
  for(const {forms} of skillGroups)for(const {form} of forms){
    const pool=playable(form)
    assert.equal(pool.filter(m=>skillTags(form,m).includes('Ultimate')).length,1)
    for(const m of pool){
      const tags=skillTags(form,m)
      assert.ok(!tags.includes('Unique'))
      assert.ok(!tags.includes('Shared')||!tags.includes('Exclusive'))
      if(m.name.endsWith('(Anime)'))assert.ok(tags.includes('Anime')&&!tags.includes('Game'))
    }
  }
  const fire=playable('ho-oh').find(m=>m.name==='Sacred Fire')!
  assert.deepEqual(skillTags('ho-oh',fire),['Ultimate','Signature','Game','Shared'])
  assert.ok(names('mega-mewtwo-x').includes('Drain Punch'))
  assert.ok(names('mega-mewtwo-y').includes('Psyshock'))
  assert.notDeepEqual(names('giratina'),names('giratina-origin'))
  assert.ok(names('calyrex-ice-rider').includes('High Horsepower'))
  assert.ok(names('calyrex-shadow-rider').includes('Dark Pulse'))
  for(const n of ['Sacred Sword','Play Rough','Close Combat'])assert.ok(names('zacian-crowned').includes(n))
})
test('Plate casts retain their own type, artwork and unmodified base move',()=>{
  const base=playable('arceus')[0]
  for(const [,kind,color] of plates){
    const m=withPlate(base,kind)
    assert.equal(m.data?.type,kind)
    assert.equal(m.art.palette[0],color)
  }
  assert.equal(base.data?.type,'normal')
  assert.equal(withPlate(base,'bad value').data?.type,'normal')
})
test('Slow Start is relative to each visit',()=>{
  assert.equal(slowStart('regigigas',14999),.5)
  assert.equal(slowStart('regigigas',15000),1)
  assert.equal(slowStart('arceus',1),1)
})
function arena(name:string){
  const w=new SocialWorld(()=>.5)
  w.sync([{id:'a',name:'reshiram',x:0,y:0},{id:'b',name,x:140,y:0}])
  for(const a of w.actors.values())a.next=Infinity
  w.canCounter=()=>true
  w.resolveMove=a=>({form:a.name,index:0,kind:'fire',name:a.id==='a'?'Blue Flare':
    name==='hoopa-unbound'?'Hyperspace Fury':'Wide Guard',support:a.name==='zamazenta-crowned',
    self:true,strength:1,recharge:false,flight:a.id==='a'?300:1200})
  return w
}
test('Wide Guard absorbs one hit then targets the attacker',()=>{
  const w=arena('zamazenta-crowned')
  w.cast('b','a');w.cast('a','b')
  for(let i=0;i<6;i++)w.advance(50)
  const defender=w.actors.get('b')!
  assert.equal(defender.counter,true)
  assert.equal(defender.target,'a')
  assert.equal(w.recoils.size,0)
  w.cast('a','b')
  for(let i=0;i<6;i++)w.advance(50)
  assert.equal(w.recoils.get('b')?.kind,'fire')
})
test('a redirected projectile keeps the element and cannot loop',()=>{
  const w=arena('hoopa-unbound')
  w.cast('b','a');w.cast('a','b')
  for(let i=0;i<6;i++)w.advance(50)
  assert.equal(w.spells.find(s=>s.redirected)?.aim,'a')
  w.actors.get('a')!.portalUntil=5000
  for(let i=0;i<13;i++)w.advance(50)
  assert.equal(w.recoils.get('a')?.kind,'fire')
  assert.equal(w.spells.filter(s=>s.redirected).length,0)
})

test('a shield-only loadout does not queue a disabled counter',()=>{
  const w=arena('zamazenta-crowned')
  w.canCounter=()=>false
  w.cast('b','a');w.cast('a','b')
  for(let i=0;i<6;i++)w.advance(50)
  assert.ok(!w.actors.get('b')!.counter)
  assert.equal(w.recoils.size,0)
})
