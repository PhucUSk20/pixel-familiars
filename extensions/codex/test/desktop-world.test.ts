import test from 'node:test'
import assert from 'node:assert/strict'
import {desktopPet,desktopIds,type DesktopPet} from '../desktop-protocol'
import {DesktopWorld,portalRect,petHit,type Display} from '../desktop-world'
const pet:DesktopPet={id:'kyogre',name:'primal-kyogre',motion:'swim',frames:['data:image/png;base64,AAAA'],mask:'1'.repeat(1024),width:96,height:64,flip:false}
const display=(id:number,x=0,y=0,width=800,height=600):Display=>({id,bounds:{x,y,width,height},workArea:{x,y,width,height:height-40}})

test('desktop pets independently socialize after leaving their portals',()=>{
 const world=new DesktopWorld([display(1)]);world.add(pet);world.add({...pet,id:'groudon',name:'primal-groudon',motion:'walk'})
 for(let i=0;i<1200;i++)world.advance(50)
 assert.equal(world.social.actors.size,2);assert.ok(world.social.interactions>0)
 world.social.touch(pet.id);assert.equal(world.social.actors.get(pet.id)!.state,'greet')
})
test('desktop messages reject paths, malformed ids, non-pixel data and oversized allocations',()=>{
 assert.ok(desktopPet(pet));assert.equal(desktopPet({...pet,id:'../../file'}),undefined)
 for(const frames of [['file:///private.png'],Array(9).fill(pet.frames[0]),['data:image/svg+xml;base64,AAAA']])assert.equal(desktopPet({...pet,frames}),undefined)
 assert.equal(desktopPet({...pet,width:Infinity}),undefined);assert.equal(desktopPet({...pet,width:193}),undefined);assert.equal(desktopPet({...pet,mask:'1'}),undefined)
 assert.deepEqual(desktopIds(['kyogre','kyogre']),['kyogre']);assert.equal(desktopIds(['../path']),undefined)
})
test('a desktop pet leaves the portal, stays in work areas and bounces at physical edges',()=>{
 const world=new DesktopWorld([display(1)]);world.add(pet)
 const start=world.pets[0].x
 for(let i=0;i<3000;i++){world.advance(50);const p=world.pets[0];assert.ok(p.x>=0&&p.x+p.width<=800);assert.ok(p.y>=0&&p.y+p.height<=560)}
 assert.notEqual(world.pets[0].x,start);assert.ok(world.pets[0].age>0)
})
test('adjacent screens with negative origins share roaming; removed screens recover pets',()=>{
 const screens=[display(1),display(2,-800)],world=new DesktopWorld(screens);world.add(pet)
 Object.assign(world.pets[0],{x:1,y:480,age:2000,direction:-1})
 world.advance(100);assert.equal(world.pets[0].home,2);assert.ok(world.pets[0].x<0)
 world.resize([screens[0]]);assert.equal(world.pets[0].home,1);assert.ok(world.pets[0].x>=0)
})
test('dragging across screens returns only the pet dropped inside a portal',()=>{
 const screens=[display(1),display(2,800)],world=new DesktopWorld(screens);world.add(pet);world.add({...pet,id:'rayquaza',motion:'fly'})
 world.drag('kyogre',{x:1000,y:200});world.advance(100);assert.equal(world.pets[0].x,952)
 assert.equal(world.drop('kyogre'),false);assert.equal(world.pets[0].home,2)
 const portal=portalRect(screens[1]);world.drag('kyogre',{x:portal.x+portal.width/2,y:portal.y+portal.height/2})
 assert.equal(world.drop('kyogre'),true);assert.deepEqual(world.pets.map(p=>p.id),['rayquaza'])
})
test('transparent pet pixels pass through and mirrored masks follow direction',()=>{
 const world=new DesktopWorld([display(1)]);world.add({...pet,mask:'1'+'0'.repeat(1023)})
 const p=world.pets[0];Object.assign(p,{age:2000,x:100,y:100,direction:1})
 assert.equal(petHit(p,{x:100,y:100}),true);assert.equal(petHit(p,{x:130,y:130}),false)
 p.direction=-1;assert.equal(petHit(p,{x:100,y:100}),false);assert.equal(petHit(p,{x:195,y:100}),true)
})
