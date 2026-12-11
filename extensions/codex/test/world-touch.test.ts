import test from 'node:test'
import assert from 'node:assert/strict'
import {worldPointer,personality,desktopMotion} from '../world-touch'

test('touch coordinates retain letterboxing, added sky, and the same camera at narrow and wide sizes',()=>{
 assert.deepEqual(worldPointer({x:240,y:192},{width:480,height:384},{width:480,height:384}),{x:240,y:192})
 assert.deepEqual(worldPointer({x:240,y:250},{width:480,height:500},{width:480,height:384}),{x:240,y:192})
 assert.equal(worldPointer({x:5,y:5},{width:480,height:500},{width:480,height:384}),undefined)
 const result=worldPointer({x:600,y:192},{width:1200,height:384},{width:1200,height:384})!
 assert.equal(result.x,600);assert.equal(result.y,192)
})
test('native pets have different local reactions and suitable desktop movement',()=>{
 assert.equal(personality('primal-kyogre'),'water');assert.equal(personality('primal-groudon'),'fire')
 assert.equal(personality('mega-rayquaza'),'wind');assert.equal(personality('deoxys-normal'),'psychic')
 assert.equal(personality('necrozma-ultra'),'light');assert.equal(personality('calyrex-shadow-rider'),'shadow')
 assert.equal(desktopMotion('primal-groudon'),'walk');assert.equal(desktopMotion('mega-rayquaza'),'fly');assert.equal(desktopMotion('primal-kyogre'),'swim')
})
