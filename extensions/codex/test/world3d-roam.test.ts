import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../world3d/world'
import {orthographic,project,type Vec3} from '../world3d/gl'
import {seeded} from '../world3d/geometry'
import {ARENA,shuffled} from '../world3d/gathering'
import {VALLEY} from '../world3d/regions'

/** Look at a small part of the map, the way the scene does. */
const look=(world:World)=>{
  const half=11,yaw=.72,pitch=.54,x=6,z=8,at:Vec3=[x,world.place.surface(x,z),z],{matrix}=orthographic([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],at,half,half/1.25,100)
  Object.assign(world.effects.view,{x,z,half,reach:half/1.25/Math.sin(pitch)})
  world.frame={pets:!world.roaming,half,tall:half/1.25,yaw,rise:Math.tan(pitch),at:p=>project(matrix,p)}
}
test('pets that may roam leave the picture and spread over the map, and come back when they are called',()=>{
  const random=seeded(8),world=new World(random,false,shuffled(ARENA.members,random).slice(0,6),VALLEY)
  const run=(seconds:number,from=0)=>{let inside=0,all=0,far=0;for(let t=0;t<seconds;t+=.05){look(world);world.advance(50);if(t>=from)for(const c of world.creatures){all++;if(world.frame!.at(c.center).every(v=>Math.abs(v)<1))inside++;far+=Math.hypot(c.position[0]-6,c.position[2]-8)}}return {inside:inside/all,far:far/all}}
  const kept=run(40,20);assert.ok(kept.inside>.6,'they keep to the picture: '+kept.inside)
  world.roam(true);const free=run(70,25)
  assert.ok(free.inside<.45&&free.inside<kept.inside*.6,'they leave it: '+free.inside);assert.ok(free.far>kept.far*1.7,free.far+' '+kept.far)
  world.roam(false);const back=run(45,25);assert.ok(back.inside>.6,'they are back: '+back.inside)
})
