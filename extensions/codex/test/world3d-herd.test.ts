import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Herd,MOST,POSE,PLAIN,Shapes,bent,herdVertex} from '../world3d/herd'
import {SEAT,bodyOf} from '../world3d/bodies'
import type {GL,Vec3} from '../world3d/gl'

/** Notes what is drawn and which tables are sent. */
const fake=()=>{
  const drawn:{first:number;corners:number;bodies:number;from:number}[]=[],sent:Float32Array[]=[];let from=0
  const gl=new Proxy({},{get:(_,name)=>name==='drawArraysInstanced'?(_t:number,first:number,corners:number,bodies:number)=>drawn.push({first,corners,bodies,from}):name==='texSubImage2D'?(...all:unknown[])=>sent.push((all.at(-1) as Float32Array).slice()):/^[A-Z0-9_]+$/.test(String(name))?1:()=>({})}) as unknown as GL
  const shader={int:(name:string,v:number)=>{if(name==='first')from=v}}
  return {gl,drawn,sent,shader:shader as never}
}
const box=(size:number)=>bodyOf(b=>{b.box([0,.5,0],[size,size,size],[.5,.5,.5])}),ball=bodyOf(b=>{b.ellipsoid([0,.5,0],[.4,.4,.4],[1,0,0],1)})

test('bodies of one shape are drawn together, and each keeps its own place',()=>{
  const {gl,drawn,sent,shader}=fake(),shapes=new Shapes(gl),herd=new Herd(gl,shapes),a=box(1)
  herd.add(a,[1,0,0],0,1);herd.add(ball,[2,0,0],0,1);herd.add(a,[3,0,0],0,1);herd.add(a,[4,0,0],0,0);herd.send();herd.draw(shader)
  assert.equal(herd.count,3,'one without size is left out')
  assert.deepEqual(drawn,[{first:0,corners:a.count,bodies:2,from:0},{first:a.count,corners:ball.count,bodies:1,from:2}])
  assert.deepEqual([0,1,2].map(i=>sent[0][i*24]),[1,3,2])
  // The next picture starts empty, and the shapes are still there.
  herd.clear();herd.send();drawn.length=0;herd.draw(shader);assert.equal(drawn.length,0);assert.equal(shapes.length,2)
})
test('a crowd is never cut before the limit',()=>{
  const {gl,drawn,shader}=fake(),herd=new Herd(gl,new Shapes(gl))
  for(let i=0;i<MOST+50;i++)herd.add(i%2?ball:box(1),[i,0,0],0,1)
  herd.send();herd.draw(shader);assert.equal(drawn.reduce((n,d)=>n+d.bodies,0),MOST)
})
test('poses bend a body as they say, and the shader knows every one',()=>{
  const p:Vec3=[.2,.5,.3],near=(a:Vec3,b:Vec3)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-9,a+' '+b))
  near(bent(PLAIN,p),p)
  near(bent([POSE.spirit,0,0,0,0,0,1,1,0],p),p)
  near(bent([POSE.spirit,0,0,0,1,0,1,1,0],p),[.2,.5-SEAT,.3])
  // Eyes close towards their own height.
  near(bent([POSE.spirit,0,0,0,0,0,1,0,.4],p),[.2,.4,.3])
  near(bent([POSE.shear,.5,0],p),[.45,.5,.3]);near(bent([POSE.shift,1,2,3],p),[1.2,2.5,3.3]);near(bent([POSE.roll,0,1],p),[-.5,.2,.3])
  near(bent([POSE.limb,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0],p),p)
  for(const [name,kind] of Object.entries(POSE))if(kind)assert.ok(herdVertex.includes('kind=='+kind+')'),name)
})
