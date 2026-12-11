import test from 'node:test'
import assert from 'node:assert/strict'
import {petPoint,drawPetSprite} from '../arena-pet-size'
test('pet size leaves each sprite centre fixed while scaling its mouth in either direction',()=>{
 const origin={x:320,y:-120},centre={x:416,y:-24}
 for(const size of [.5,1,1.5])for(const right of [false,true]){
  assert.deepEqual(petPoint(origin,{x:96,y:96},size,right),centre)
  const mouth=petPoint(origin,{x:60,y:70},size,right)
  assert.equal(mouth.x-centre.x,(right?36:-36)*size);assert.equal(mouth.y-centre.y,-26*size)
 }
})
test('wide sea and ground sprites preserve their native mirrored pivots',()=>{
 for(const width of [256,330])for(const right of [false,true])for(const size of [.5,1.5]){
  const at=petPoint({x:10,y:20},{x:128,y:96},size,right,width,128)
  assert.deepEqual(at,{x:10+(right?width-128:128),y:116})
 }
})
test('drawing pet size scopes the transform to the body instead of resizing the scene',()=>{
 const calls:unknown[]=[];const ctx={save(){calls.push('save')},translate(...p:number[]){calls.push(['translate',...p])},scale(...p:number[]){calls.push(['scale',...p])},drawImage(...p:unknown[]){calls.push(['draw',...p])},restore(){calls.push('restore')}} as unknown as CanvasRenderingContext2D
 const image={} as CanvasImageSource;drawPetSprite(ctx,image,.5,40,20)
 assert.deepEqual(calls,['save',['translate',136,116],['scale',.5,.5],['draw',image,-96,-96],'restore'])
})
