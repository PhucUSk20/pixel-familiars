import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TeamClash,supportSide,drawContest} from '../team-clash'
import type {SocialActor,Spell} from '../social-world'
import type {SkillArt} from '../free-skills'
import {islandPoint} from '../shrine'

const pos=(u:number,v=0,z=0)=>({x:(u+v/.38)/2,y:(v/.38-u)/2,z})
const left=pos(-130),right=pos(130),hub=pos(0)
const project=(p:typeof hub)=>islandPoint(p.x,p.y,640)
test('support uses the live front, not the closest pet or a random team',()=>{
  for(const w of [480,640,1100]){
    assert.equal(supportSide(pos(25,100),pos(60),left,right,w),0)
    assert.equal(supportSide(pos(25,100),hub,left,right,w),1)
    assert.equal(supportSide(pos(25,100),hub,right,left,w),0)
    assert.equal(supportSide(pos(0,130),hub,left,right,w),undefined)
    assert.equal(supportSide(pos(15),hub,left,right,w),undefined)
    assert.equal(supportSide(pos(100),hub,left,left,w),undefined)
  }
})
test('altitude and diagonal shots use the projected axis',()=>{
  assert.equal(supportSide(pos(85,50,150),hub,pos(0,-100),pos(0,100),640),0)
  assert.equal(supportSide(pos(-30,110),hub,pos(-120,-120),pos(120,120),640),1)
})
const shot=(owner:string,from:typeof hub)=>({owner,from,moveIndex:0,caster:owner} as Spell)
test('straight support follows a moving contact and both opening skills keep painting',()=>{
  const b=new TeamClash(hub,[shot('a',left),shot('b',right)],'burst',0,()=>.1)
  const helper=pos(-92,92)
  const actors=new Map<string,SocialActor>()
  for(const [id,at] of [['a',left],['b',right],['c',helper]] as const)
    actors.set(id,{id,name:id,...at,state:'roam',until:0,next:0,facing:0,radius:8,reaction:0})
  const tick=(now:number)=>b.tick(now,50,actors,new Set(),a=>({form:a.name,index:0}))
  tick(0)
  assert.deepEqual(b.teams[0].map(m=>m.owner),['a','c'])
  const calls:string[]=[]
  const lines:number[][]=[]
  let start=[0,0]
  const c=new Proxy({
    createRadialGradient:()=>({addColorStop(){}}),
    moveTo:(x:number,y:number)=>{start=[x,y]},
    lineTo:(x:number,y:number)=>lines.push([...start,x,y])
  },{get:(o,k)=>Reflect.get(o,k)??(()=>{})}) as unknown as CanvasRenderingContext2D
  const from=project(helper)
  for(const t of [400,450,500]){
    lines.length=0
    const old=b.point.x
    tick(t)
    assert.ok(b.point.x>old)
    const target=project(b.point)
    drawContest(c,b,t,project,m=>({palette:['#fff','#aaa','#777'],charge(){},travel({head}){
      calls.push(m.owner)
      assert.deepEqual(head,target)
    }} as SkillArt))
    assert.ok(lines.some(([x,y,u,v])=>Math.hypot(u-target.x,v-target.y)<1e-6&&
      Math.abs((x-from.x)*(v-from.y)-(y-from.y)*(u-from.x))<1e-6&&
      Math.abs(Math.hypot(x-from.x,y-from.y)-12)<1e-6))
  }
  assert.deepEqual(calls,['a','b','a','b','a','b'])
  b.point=pos(-105)
  tick(550)
  assert.equal(b.members.length,2)
})
