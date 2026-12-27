import type {LightState,SessionLight} from '../session-state'
import type {Vec3} from './gl'
import type {World} from './world'
import {CARD} from './vfx'

const {sin,cos,atan2,min,max,hypot}=Math
const tone:Record<LightState,Vec3>={
  working:[.32,1,.64],testing:[.24,.63,1],approval:[1,.84,.22],
  completed:[1,.85,.56],failed:[1,.43,.16],idle:[.64,.78,.95]
}
type Guide=SessionLight & {x:number;y:number;z:number;yaw:number;phase:number;lift:number;size:number}
const key=(s:SessionLight)=>s.key??s.kind+s.number

/** A guide is a visual visitor only. It never competes with the player or NPCs for a path. */
export class Guides {
  visitors:Guide[]=[]
  private known=false
  tell(world:World,rows:readonly SessionLight[]){
    const {place,haunts}=world,[hx,hz]=place.region.home
    const shore=haunts.list.filter(h=>h.kind==='shore')
    const t=place.temple,shrine=haunts.list.find(h=>h.kind==='shrine')
    const next:Guide[]=[]
    for(const row of rows){
      const old=this.visitors.find(s=>key(s)===key(row))
      const slot=(row.number-1)*2+(row.kind==='codex'?1:0),phase=slot*2.4+.47
      const lift=this.known&&row.state==='completed'&&row.pulse>(old?.pulse??0)?0:Infinity
      if(old&&(old.state===row.state||row.state==='completed')){
        next.push({...old,...row,lift:lift===0?0:old.lift});continue
      }
      const bank=shore[slot%shore.length]
      let x=hx+sin(phase)*(3.8+slot%3),z=hz+cos(phase)*(3.8+slot%3),yaw=.72
      if(row.state==='approval'){
        if(t){
          const a=t.door+.38*(slot%2?1:-1)*(1+slot%5)
          x=t.x+cos(a)*(t.wide+.95);z=t.z+sin(a)*(t.wide+.95)
        }else if(shrine){x=shrine.x+sin(phase)*(shrine.r+1);z=shrine.z+cos(phase)*(shrine.r+1)}
      }else if(row.state==='idle'&&bank){
        x=bank.x+.52*sin(phase);z=bank.z+.52*cos(phase);yaw=bank.yaw
      }
      const [u,w]=place.settle(x,z,(a,b)=>place.footing(a,b,.32)&&!place.wet(a,b)&&next.every(s=>hypot(a-s.x,b-s.z)>1))
      next.push({...row,x:u,y:place.surface(u,w),z:w,yaw,phase,lift,size:1})
    }
    this.visitors=next;this.known=true
  }
  update(world:World,dt:number){
    const {time,place,haunts,skies}=world,v=haunts.vfx
    const {half,x:cx,z:cz,reach}=world.effects.view
    for(const g of this.visitors){
      const moving=g.state==='working'&&!skies.still
      if(moving){
        const a=g.phase+time*.49,dx=cos(a)*dt,dz=sin(a*2)*dt*.68
        const x=g.x+dx,z=g.z+dz
        if(place.footing(x,z,.28)&&!place.wet(x,z)&&Math.abs(place.surface(x,z)-g.y)<.48){
          g.x=x;g.z=z;g.y=place.surface(x,z)
          if(dt)g.yaw=atan2(dx,dz)
        }
      }
      g.lift+=dt
      const {x,z,yaw,state}=g
      g.size=max(1,min(2.3,half*.155))
      const k=g.size,y=g.y+(moving?.06+.05*sin(time*3+g.phase):.02)*k
      if(hypot(x-cx,z-cz)>reach*1.5+4)continue
      if(state==='testing'){
        v.card([x,y+.09*k,z],.78*k,tone.testing,.9,CARD.ring,{flat:true})
        v.card([x,y+.1*k,z],(.57+.06*sin(time*2))*k,tone.testing,.42,CARD.ring,{flat:true})
      }
      if(state==='idle')continue
      const t=state==='completed'?g.lift:0
      if(t>6)continue
      const h=skies.still?0:t
      const lamp:Vec3=[x+(.33*cos(yaw)+.31*sin(yaw)+.13*h*sin(h))*k,y+(.38+h*.92)*k,z+(.31*cos(yaw)-.33*sin(yaw)+.08*h)*k]
      const color=tone[state],fade=min(1,6-t)
      v.card(lamp,(.56+.045*sin(time*3+g.phase))*k,color,.84*fade,CARD.glow)
      v.ball(lamp,(t?.165:.093)*k,color,fade,0,1.28)
      if(t)v.card(lamp,.21*k,color,fade,CARD.plate)
    }
  }
}
