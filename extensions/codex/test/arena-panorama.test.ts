import test from 'node:test'
import assert from 'node:assert/strict'
import {PANORAMA_HOLD_MS,blendTransform,panoramaFocus, sceneMagnify } from '../arena-panorama'

test('panorama focus eases toward the lineup only after the action has been calm for a while',()=>{
 let state={focus:1,calmFor:0}
 state=panoramaFocus(state,true,16)
 assert.ok(state.focus<1&&state.focus>0,'an active skill starts gliding pets back to their scene positions')
 assert.equal(state.calmFor,0)
 for(let t=0;t<1000;t+=16)state=panoramaFocus(state,true,16)
 assert.ok(state.focus<.01,'during a skill the pets stay attached to their effects')
 for(let t=0;t<PANORAMA_HOLD_MS-100;t+=16)state=panoramaFocus(state,false,16)
 assert.ok(state.focus<.01,'brief pauses between skills do not bounce the lineup')
 for(let t=0;t<1500;t+=16)state=panoramaFocus(state,false,16)
 assert.ok(state.focus>.99,'a calm stage returns to the enlarged lineup')
})

test('panorama focus never overshoots and ignores invalid frame gaps',()=>{
 const state=panoramaFocus({focus:.4,calmFor:0},true,10_000)
 assert.equal(state.focus,0)
 assert.deepEqual(panoramaFocus({focus:.4,calmFor:0},true,Number.NaN),{focus:.4,calmFor:0})
})

test('blended transforms interpolate scale and position between scene and lineup',()=>{
 const scene=[1,0,0,1,10,20] as const,lineup=[3,0,0,3,110,40] as const
 assert.deepEqual(blendTransform(scene,lineup,0),[...scene])
 assert.deepEqual(blendTransform(scene,lineup,1),[...lineup])
 assert.deepEqual(blendTransform(scene,lineup,.5),[2,0,0,2,60,30])
 assert.deepEqual(blendTransform([-1,0,0,1,0,0],[-3,0,0,3,0,0],.5),[-2,0,0,2,0,0],'mirrored pets stay mirrored mid-glide')
})

test('short wide panels enlarge pets around their scene spots, tall panels keep the scene size', () => {
  // A 85 px panel showing the 584 unit tall Auto scene.
  const short = sceneMagnify(85, 85 / 584)
  assert.ok(short > 4 && short <= 6, String(short))
  assert.ok(80 * (85 / 584) * short >= 59, 'a typical pet fills most of the panel height')
  // The 260 px panel leaves about 180 px of stage: a typical pet is at least 125 px tall.
  assert.ok(80 * (180 / 584) * sceneMagnify(180, 180 / 584) >= 125)
  assert.ok(80 * (500 / 584) * sceneMagnify(500, 500 / 584) <= 220, 'tall panels stop at a fixed pet size')
  assert.equal(sceneMagnify(600, 3), 1, 'an already large scene is left alone')
  assert.equal(sceneMagnify(0, 1), 1)
  assert.equal(sceneMagnify(85, 0), 1)
  assert.ok(sceneMagnify(30, .01) <= 6, 'never blows pets up without bound')
})
