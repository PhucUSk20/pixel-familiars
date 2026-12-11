import test from 'node:test'
import assert from 'node:assert/strict'
import {DirectionalRayTexture,directionalMouth,directionalAngle} from '../directional-rayquaza'
import {megaPose,MEGA_ACTIONS} from '../mega-rayquaza'

const texture=new DirectionalRayTexture()
function source():Uint8ClampedArray {
 const data=new Uint8ClampedArray(128*128*4)
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4;data.set([x,y,120,255],i)}
 return data
}
test('new directional rig preserves both real source views at rest without rescaling',()=>{
 const pixels=source()
 for(const direction of ['SE','SW'] as const){
  const output=texture.render(pixels,megaPose('original',0),direction)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++)assert.deepEqual(output.slice(((y+24)*192+x+32)*4,((y+24)*192+x+32)*4+4),pixels.slice((y*128+x)*4,(y*128+x)*4+4))
 }
})
test('all replacement actions deform the new anatomy and preserve source palette',()=>{
 const pixels=source(),palette=new Set(Array.from({length:128*128},(_,i)=>`${pixels[i*4]},${pixels[i*4+1]},120`))
 for(const direction of ['SE','SW'] as const){const frames=new Set<string>()
  for(const action of MEGA_ACTIONS){const output=texture.render(pixels,megaPose(action,2500),direction);let count=0
   for(let i=0;i<output.length;i+=4)if(output[i+3]){count++;assert.ok(palette.has(`${output[i]},${output[i+1]},${output[i+2]}`))}
   assert.ok(count>6000);frames.add(Buffer.from(output).toString('base64'))
  }
  assert.equal(frames.size,5)
 }
})
test('new mouth sockets and pulse aim follow head motion in both directions',()=>{
 const charge=megaPose('pulse',2600),recoil=megaPose('pulse',3000),sw=directionalMouth(charge,'SW'),se=directionalMouth(charge,'SE')
 assert.equal(sw.y,se.y);assert.equal(sw.x+se.x,192)
 assert.notDeepEqual(sw,directionalMouth(recoil,'SW'));assert.ok(Math.cos(directionalAngle(charge,'SW'))<0);assert.ok(Math.cos(directionalAngle(charge,'SE'))>0)
 assert.throws(()=>texture.render(new Uint8ClampedArray(1),charge,'SE'))
})

test('sleep covers the measured eye with source scales in both supplied views',()=>{
 const pixels=source(),pose=megaPose('original',0)
 for(const direction of ['SE','SW'] as const){
  const open=texture.render(pixels,pose,direction),closed=texture.render(pixels,{...pose,eyes:1},direction)
  assert.notDeepEqual(open,closed)
  let differences=0;for(let i=0;i<open.length;i+=4)if(open[i]!==closed[i]||open[i+1]!==closed[i+1])differences++
  assert.ok(differences>0&&differences<=16,'eyelid is local rather than repainting the face')
 }
})
