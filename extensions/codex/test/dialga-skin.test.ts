import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dialgaSkin} from '../world3d/dialga-skin'
import {palkiaSkin} from '../world3d/palkia-skin'
import {Rig} from '../world3d/rig'

const dialga=dialgaSkin()
for(const [id,{vertices,indices}] of [['dialga',dialga],['palkia',palkiaSkin()]] as const){
  test(id+' has one connected closed skin with consistently wound faces',()=>{
    const neighbors=vertices.map(()=>new Set<number>())
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3]
      assert.ok(!neighbors[a].has(b))
      neighbors[a].add(b)
    }
    const seen=new Set([0])
    for(const a of seen)for(const b of neighbors[a]){
      assert.ok(neighbors[b].has(a))
      seen.add(b)
    }
    assert.equal(seen.size,vertices.length)
    assert.equal(vertices.length-indices.length/2+indices.length/3,2)
  })

  function normal(a:number[],b:number[],c:number[]){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2]
    return [y*w-z*v,z*u-x*w,x*v-y*u]
  }
  const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

  test(id+' skin keeps its orientation and area while stepping, roaring and attacking',()=>{
    const rig=new Rig(id)
    for(let f=0;f<(id==="palkia"?96:32);f++){
      rig.solve([0,0,0],0,1,false,{time:f*.131,stride:f*.114,pace:1,bank:0,
        roar:f===25?1:0,charge:(id==="palkia"?f%3===1:f>=26&&f<=28)?1:0,release:(id==="palkia"?f%3===2:f>28)?1:0,hurt:0})
      // Mirror the skin and tail blends in the vertex shader.
      const points=vertices.map(({position:p,joint,weight,chest})=>{
        const root=rig.point(0,...p)
        const torso=rig.point(11,...p).map((x,i)=>x*chest+root[i]*(1-chest))
        const limb=rig.point(joint,...p)
        if(joint===5){
          const end=rig.point(10,...p)
          const d=Math.min(1,Math.max(0,(-p[2]-1.5)/1.3))
          for(let k=0;k<3;k++)limb[k]+=(end[k]-limb[k])*d*d*(3-2*d)
        }
        return torso.map((x,i)=>x+(limb[i]-x)*weight)
      })
      for(let i=0;i<indices.length;i+=3){
        const a=indices[i],b=indices[i+1],c=indices[i+2]
        const posed=normal(points[a],points[b],points[c])
        const rest=normal(vertices[a].position,vertices[b].position,vertices[c].position)
        if(!(dot(rest,posed)>0 && dot(posed,posed)>.15**2*dot(rest,rest)))
          assert.fail(`Folded or collapsed triangle ${i/3} in pose ${f}`)
      }
    }
  })

}

test('Dialga keeps sole contact during stance and the dorsal saddle against the spine during recoil',()=>{
  const rig=new Rig('dialga')
  // Compare the underside of the saddle to the actual nearest dorsal vertex.
  const dorsal=dialga.vertices.filter(v=>Math.abs(v.position[0])<.04&&v.position[1]>2.5)
    .sort((a,b)=>Math.abs(a.position[2]+.687)-Math.abs(b.position[2]+.687))[0]
  const planted=new Set<number>(),lifted=new Set<number>()
  for(let f=0;f<48;f++){
    const stride=f*Math.PI/24/3.54
    rig.solve([0,0,0],0,1,false,{time:f*.09,stride,pace:1,bank:0,
      roar:0,charge:f<16?1:0,release:f>=32?1:0,hurt:0})
    const root=rig.point(0,...dorsal.position),chest=rig.point(11,...dorsal.position)
    const height=root[1]+dorsal.chest*(chest[1]-root[1])
    assert.ok(rig.point(13,0,2.48,-.687)[1]<height)
    assert.ok(rig.point(13,0,2.944,-.687)[1]>height)
    for(const slot of [3,4,6,7]){
      const z=slot<5?1.8:-1.6
      const heel=rig.point(slot,0,0,z-.32),toe=rig.point(slot,0,0,z+.52)
      assert.ok(Math.min(heel[1],toe[1])>=-1e-6)
      if(Math.max(heel[1],toe[1])<1e-6)planted.add(slot)
      if(Math.min(heel[1],toe[1])>.08)lifted.add(slot)
    }
  }
  assert.equal(planted.size,4)
  assert.equal(lifted.size,4)
})
