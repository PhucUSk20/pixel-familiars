import type {World} from './world'
import type {Ear} from './listener'
import {smooth} from './place'

export type Surroundings={forest:number;sea:number;temple:number;night:number;snow:number;cover:number;cave:number;waterPan:number;treePan:number;chimePan:number}
const {max,min,hypot,abs}=Math
const oceans=new Set(['johto','hoenn','alola','paldea'])
const wetness:Record<string,number>={valley:.5,hoenn:.6,johto:.45,kanto:.35,alola:.5,paldea:.45}
const near=(d:number,r:number)=>1-smooth(0,r,d)

/** Reuse the walker's collision mesh. Caves are scenery, so the mouth also reflects sound. */
export function environment(world:World,ear:Ear,walking:boolean){
  const {place,hero,skies}=world,id=place.region.id,night=smooth(.32,.85,place.dusk(world.time))
  const snow=max(skies.now.snow,world.seasons.snow)
  const base=wetness[id]??0
  const air={water:base,forest:.18,sea:oceans.has(id)?.15:0,temple:0,night,snow,cover:0,cave:0,waterPan:0,treePan:0,chimePan:0}
  if(!walking)return air
  const {x,z,y}=hero,pan=(u:number,h:number,v:number)=>max(-.72,min(.72,(ear([u,h,v]).x-.5)*1.45))
  air.forest=0;air.water=0
  const shrine=(u:number,h:number,v:number)=>{
    const f=near(hypot(x-u,z-v,(y-h)*.6),15)
    if(f>air.temple){air.temple=f;air.chimePan=pan(u,h,v)}
  }
  const water=(u:number,h:number,v:number)=>{
    const f=near(hypot(x-u,z-v,(y-h)*.72),17)
    if(f>air.water){air.water=f;air.waterPan=pan(u,h,v)}
  }
  for(const h of world.haunts.list){
    if(h.kind==='tree'||h.kind==='garden'){
      const f=near(hypot(x-h.x,z-h.z,max(0,y-h.y-h.top)),13)
      if(f>air.forest){air.forest=f;air.treePan=pan(h.x,h.y,h.z)}
    }else if(h.kind==='falls')water(h.x,h.y,h.z)
    else if(h.kind==='shrine')shrine(h.x,h.y,h.z)
  }
  for(const c of place.cascades)water(c.x,place.surface(c.x,c.z),c.z)
  if(place.temple){const [u,h,v]=place.temple.bell;shrine(u,h,v);shrine(place.temple.x,place.temple.top,place.temple.z)}
  const bank=near(max(0,place.water(x,z)),9)*near(abs(y-place.surface(x,z)),10)
  if(oceans.has(id))air.sea=bank
  else air.water=max(air.water,place.wet(x,z)?.8:bank*.72)
  // A ceiling at more than one sample avoids treating a thin beam as a house.
  if(place.solids){
    const eye=hero.eyes[1]
    for(const u of [-.6,0,.6])if(place.solids.hit([x+u,eye,z],[x+u,eye+8,z])<1)air.cover+=1/3
  }
  const mouth=(u:number,v:number)=>near(hypot(x-u,z-v,y-place.surface(u,v)),9)
  if(id==='kanto')air.cave=mouth(-6.6,-6.6)
  if(id==='johto')air.cave=max(mouth(18,-10),mouth(14,15),mouth(24,1))
  return air
}
