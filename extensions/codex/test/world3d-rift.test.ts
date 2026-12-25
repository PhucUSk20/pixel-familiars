import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded} from '../world3d/geometry'
import {World} from '../world3d/world'
import {HEALS,STAYS,tearOf} from '../world3d/rift'
import {RIVALS} from '../world3d/clash'
import {VFX_LIMIT} from '../world3d/vfx'

const duel=(names:[string,string],ids:[string,string],gen:number,seed=5)=>{
  const world=new World(seeded(seed),false,names.map((name,i)=>({id:ids[i],name,forms:[name]})) as never,gen)
  world.duels=true
  for(let i=0;i<6000&&!world.clash;i++){if(i%300===0)world.duel();world.advance(40)}
  assert.ok(world.clash,'no duel begins');return world
}

test('where time and space collide the land opens slowly, stays open and comes back whole',()=>{
  const world=duel(['Dialga','Palkia'],['dialga','palkia'],4),{rift}=world
  let most=0,was=0,jump=0,seconds=0,fled=0
  for(;seconds<60;seconds+=.04){
    world.advance(40);if(!world.clash)world.duels=false
    const [x,y,z,r]=rift.place
    assert.ok([x,y,z,r].every(Number.isFinite));jump=Math.max(jump,Math.abs(r-was));was=r;most=Math.max(most,r)
    for(const s of ['ball','pipe','card','gem'] as const)assert.ok(rift.vfx.count[s]<VFX_LIMIT/2)
    if(rift.open>.9)for(const s of world.wilds.troops.flatMap(t=>t.spirits))if(!s.aloft&&Math.hypot(s.x-x,s.z-z)<r*.6)fled++
    if(rift.open>.5){const sky=world.place.sky(world.time),now=rift.over(sky);assert.ok(now.stars>=sky.stars&&now.sun[0]<sky.sun[0])}
    if(most>1&&!rift.active)break
  }
  assert.ok(most>8,'it opens to '+most);assert.ok(jump<.6,'it jumps by '+jump)
  assert.ok(!rift.active&&rift.place[3]===0,'the land is whole again');assert.ok(seconds>STAYS+HEALS&&seconds<45,String(seconds))
  const sky=world.place.sky(0);assert.equal(rift.over(sky),sky)
  assert.ok(fled<4000,'the spirits stay in the hole: '+fled)
})

test('only legends with such a power tear the land, and others leave marks of both moves',()=>{
  for(const [a,b] of RIVALS)if(['dialga','giratina','solgaleo','zygarde','rayquaza','koraidon'].includes(a))assert.ok(tearOf(a,b),a+' '+b)
  assert.equal(tearOf('groudon','kyogre'),undefined);assert.equal(tearOf('palkia','dialga'),tearOf('dialga','palkia'))
  const world=duel(['Groudon','Kyogre'],['groudon','kyogre'],3);let marks=0
  for(let i=0;i<600;i++){world.advance(40);if(!world.clash)world.duels=false;assert.ok(!world.rift.active);marks=Math.max(marks,world.scars.list.length)}
  assert.ok(marks>=1,'nothing is left of the clash')
})
