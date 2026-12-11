import assert from 'node:assert/strict'
import test from 'node:test'
import {PanoramaWarp,applyAffine,multiplyAffine,placeBeam,type Affine,type Point,type WarpBody} from '../panorama-warp'

/** A pet enlarged `grow` times around its own centre, optionally shifted to stay inside the panel. */
const enlarged=(x:number,y:number,grow:number,radius=40,shift=0):WarpBody=>({x,y,radius,map:[grow,0,0,grow,x-grow*x,y-grow*y+shift]})
const close=(actual:number,expected:number,tolerance=1e-6)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} ≈ ${expected}`)
/** Walk a straight scene line: how often it folds back, and how far it strays from the line between its mapped ends. */
function trace(warp:PanoramaWarp,a:Point,b:Point){
  const from=warp.point(a),to=warp.point(b),ux=to.x-from.x,uy=to.y-from.y,length=Math.hypot(ux,uy)
  let folds=0,last=-Infinity,stray=0
  for(let t=0;t<=1;t+=.002){
    const at=warp.point({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
    if(at.x<last-1e-9)folds++;last=at.x
    stray=Math.max(stray,Math.abs(((at.x-from.x)*uy-(at.y-from.y)*ux)/length))
  }
  return {folds,stray}
}

test('a point on an enlarged pet moves with that pet',()=>{
  const pet=enlarged(200,120,2.2,50,-6),warp=new PanoramaWarp([pet,enlarged(700,140,2.2)])
  const mouth={x:230,y:95},moved=applyAffine(pet.map,mouth),shown=warp.point(mouth)
  close(shown.x,moved.x,.05);close(shown.y,moved.y,.05)
  close(warp.sample(mouth).grow,2.2,1e-9)
})

test('effects between two pets keep their line, never fold back and stay as bold as the pets',()=>{
  for(const gap of [500,250,170]){
    const warp=new PanoramaWarp([enlarged(150,120,2),enlarged(150+gap,120,2)])
    assert.deepEqual(trace(warp,{x:150,y:120},{x:150+gap,y:120}),{folds:0,stray:0},`a ${gap} gap`)
    close(warp.sample({x:150+gap/2,y:120}).grow,2)
  }
  // A third pet beside the beam: the beam bends around its enlarged body instead of folding.
  assert.equal(trace(new PanoramaWarp([enlarged(150,120,2),enlarged(650,120,2),enlarged(400,40,2)]),{x:150,y:120},{x:650,y:120}).folds,0)
  // A row of four pets with room for their enlarged bodies.
  assert.equal(trace(new PanoramaWarp([100,350,600,850].map(x=>enlarged(x,120,2,50))),{x:100,y:150},{x:850,y:150}).folds,0)
})

test('a beam runs from the enlarged mouth to the enlarged target even when pets are pushed inside the panel',()=>{
  // Kyogre near the ground is pushed up 30 units, Arceus is not.
  const kyogre=enlarged(150,170,2,40,-30),arceus=enlarged(650,100,1.5,60),warp=new PanoramaWarp([kyogre,arceus])
  const mouth={x:180,y:152},barrier={x:595,y:115},path=trace(warp,mouth,barrier)
  assert.equal(path.folds,0);assert.ok(path.stray<10,`the beam stays close to straight (${path.stray})`)
  const from=warp.point(mouth),to=warp.point(barrier),expectedFrom=applyAffine(kyogre.map,mouth),expectedTo=applyAffine(arceus.map,barrier)
  close(from.x,expectedFrom.x,.1);close(from.y,expectedFrom.y,.1);close(to.x,expectedTo.x,.1);close(to.y,expectedTo.y,.1)
})

test('far from the pets the motion stays gentle while strokes still grow',()=>{
  const warp=new PanoramaWarp([enlarged(100,120,2),enlarged(900,120,2)]),far={x:500,y:40},at=warp.point(far)
  assert.ok(Math.hypot(at.x-far.x,at.y-far.y)<=40,'never more than one enlarged core edge')
  close(warp.sample(far).grow,2)
})

test('the local similarity matches the warp at its centre and scales by the local growth',()=>{
  const warp=new PanoramaWarp([enlarged(300,100,1.8),enlarged(900,130,2.4)])
  const q={x:350,y:60},local:Affine=warp.local(q),sample=warp.sample(q)
  const at=applyAffine(local,q);close(at.x,sample.x);close(at.y,sample.y)
  const step=applyAffine(local,{x:q.x+10,y:q.y});close(step.x-at.x,10*sample.grow)
  const twice=multiplyAffine(local,local);close(twice[0],sample.grow*sample.grow)
})

test('effects visible in the scene stay inside the panel; off-screen ones are left alone',()=>{
  // Arceus fills the panel: its sky orb and ground ring would be pushed past the edges.
  const arceus=enlarged(600,99,1.6,92,8),bounds={top:0,bottom:224},warp=new PanoramaWarp([arceus],bounds),free=new PanoramaWarp([arceus])
  const orb=warp.point({x:600,y:22}),raw=applyAffine(arceus.map,{x:600,y:22})
  assert.ok(raw.y<0,'the raw enlargement leaves the panel');assert.ok(orb.y>0&&orb.y<30,`orb eased inside (${orb.y})`)
  const ground=warp.point({x:600,y:189});assert.ok(applyAffine(arceus.map,{x:600,y:189}).y>224);assert.ok(ground.y<224&&ground.y>190,`ground eased inside (${ground.y})`)
  close(warp.point({x:600,y:-40}).y,free.point({x:600,y:-40}).y)
  close(warp.point({x:600,y:110}).y,applyAffine(arceus.map,{x:600,y:110}).y)
})

test('without enlarged pets the scene is unchanged',()=>{
  const warp=new PanoramaWarp([]),p={x:12,y:34}
  assert.deepEqual(warp.point(p),p);assert.equal(warp.sample(p).grow,1)
})

test('a stroke follows only the pets it touches, not the bystanders it passes',()=>{
  const left=enlarged(100,120,2),bystander=enlarged(400,120,3,40,-30),right=enlarged(700,120,2)
  const all=new PanoramaWarp([left,bystander,right]),pair=new PanoramaWarp([left,right])
  const focused=all.focus([110,690],[120,120])
  for(const x of [250,400,550])assert.deepEqual(focused.point({x,y:120}),pair.point({x,y:120}),`at ${x}`)
  assert.equal(all.focus([105,695],[118,122]),focused,'the same pets share one warp')
  assert.equal(all.focus([250],[20]),all,'a stroke that touches no pet keeps every pet')
})

test('a straight run of blocks is placed in one line between its enlarged ends; curves are left to the warp',()=>{
  const kyogre=enlarged(180,140,2.4,40,-30),arceus=enlarged(600,99,2.4,92,8),warp=new PanoramaWarp([kyogre,arceus])
  const count=40,xs=Float64Array.from({length:count},(_,i)=>190+i*10),ys=xs.map(x=>150-(x-190)*.04)
  const at=Array.from({length:count},(_,i)=>i),outX=new Float64Array(count),outY=new Float64Array(count),outGrow=new Float64Array(count)
  assert.ok(placeBeam(xs,ys,count,warp,outX,outY,outGrow,at))
  const from=warp.point({x:xs[0],y:ys[0]}),to=warp.point({x:xs[count-1],y:ys[count-1]})
  close(outX[0],from.x);close(outY[0],from.y);close(outX[count-1],to.x);close(outY[count-1],to.y)
  const ux=to.x-from.x,uy=to.y-from.y,length=Math.hypot(ux,uy)
  for(let i=0;i<count;i++){
    close(((outX[i]-from.x)*uy-(outY[i]-from.y)*ux)/length,0,1e-6)
    if(i)assert.ok(outX[i]>outX[i-1],'blocks keep their order along the beam')
    assert.ok(outGrow[i]>1,'beam blocks are enlarged')
  }
  const ring=Array.from({length:count},(_,i)=>i/count*Math.PI*2)
  assert.equal(placeBeam(ring.map(a=>400+Math.cos(a)*30),ring.map(a=>120+Math.sin(a)*30),count,warp,outX,outY,outGrow,at),false)
  assert.equal(placeBeam([190,192,194,196,198,200],[150,150,150,150,150,150],6,warp,outX,outY,outGrow,at),false,'too short to be a beam')
})
