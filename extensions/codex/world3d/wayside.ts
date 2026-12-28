import {Waterside} from './landscape'
import type {Vec3} from './gl'
import {smooth} from './place'
import {CARD} from './vfx'
import type {World} from './world'

const {sin,cos,hypot,min,max,floor}=Math
/** Require a real shower, not a change of map, mist or the last traces of melting snow. */
export class AfterRain {
  private wet=0
  private age=Infinity
  update(dt:number,rain:number,frozen:number){
    if(frozen>.5){this.wet=0;this.age=Infinity;return}
    if(rain>.055){
      this.wet=min(2,this.wet+dt)
      this.age=Infinity
    }else if(rain<.02){
      if(this.wet>=2)this.age=0
      this.wet=0
      this.age+=dt
    }
  }
  get drops(){return 1-smooth(4,16,this.age)}
  get rainbow(){return smooth(0,3,this.age)*(1-smooth(19,32,this.age))}
}

/** Reuse the haunt layer and the map clock. No new timers, buffers or random draws from gameplay. */
export class Wayside {
  readonly water=new Waterside()
  density=1
  readonly clearing=new AfterRain()
  update(world:World,dt:number){
    const {time,place,skies,seasons,haunts}=world,v=haunts.vfx,d=this.density
    this.clearing.update(dt,skies.falling,skies.frozen)
    const {x:cx,z:cz,reach,half}=world.effects.view
    const near=(x:number,z:number)=>hypot(x-cx,z-cz)<reach*1.5+6
    const wind=skies.wind
    this.water.draw(world,d,near)
    const dusk=place.region.cycle?skies.dim(place.dusk(time)):.75
    const glow=smooth(.25,.8,dusk)*(1-seasons.now.winter)*(1-min(1,skies.falling*3))
    if(glow>.01)for(const h of haunts.list){
      if(h.kind!=='shore'||!near(h.x,h.z))continue
      for(let j=0;j<floor(8*d);j++){
        const a=h.yaw+j*2.4,t=time*(.32+.025*j)+h.x+j*4.6
        const x=h.x+sin(a)*1.4+cos(t)*.65,z=h.z+cos(a)*1.4+sin(t*.8)*.56
        const at:Vec3=[x,place.surface(x,z)+.62+.31*sin(2*t),z]
        const k=glow*(.18+.82*max(0,sin(t*3.1+j))**2),r=min(.42,.19+half*.009)
        v.card(at,r,[.79,1,.36],k,CARD.glow)
        v.card(at,r*.25,[1,1,.76],k,CARD.glow)
      }
    }
    if(seasons.ice<.5)for(const [i,[x,z,u,w]] of place.currents.entries()){
      if(!near((x+u)/2,(z+w)/2))continue
      const len=hypot(x-u,z-w)
      for(let j=0;j<Math.ceil(4*d);j++){
        const a=(time*.44/len+i*.61+j*.25)%1,spin=time*.45+j*5+i
        const px=x+(u-x)*a+.16*sin(spin)+wind.x*.22,pz=z+(w-z)*a+.14*cos(spin)+wind.z*.22
        if(!place.wet(px,pz)||seasons.iced(px,pz))continue
        v.card([px,place.surface(px,pz)+.065,pz],.17+.03*sin(spin),j%2?[1,.67,.19]:[.82,.4,.15],
          min(1,a*8,(1-a)*8),CARD.feather,{flat:true,wide:1.6,spin})
      }
    }
    for(const [x,y,z] of place.chimneys)if(near(x,z)){
      const warmth=.2+.65*dusk+.15*sin(time*.09+x)
      const n=Math.ceil(7*d)
      for(let j=0;j<n;j++){
        const a=(time*.15+j/n+Math.abs(x))%1
        v.card([x+a*(wind.x*2+.3*sin(time*.6+a*4)),y+(1.8+1.6*warmth)*a,z+a*(wind.z*2+.25*cos(a*5+time*.54))],.28+.85*a,
          [.86,.86,.89],.42*warmth*sin(a*Math.PI)**.65,CARD.mist,{seed:j+z,wide:.78})
      }
    }
    const temple=place.temple,wet=this.clearing.drops
    if(temple&&wet>0&&near(temple.bell[0],temple.bell[2])){
      const {bell:[x,y,z],yaw,size}=temple
      for(let i=0;i<Math.ceil(8*d);i++){
        const a=(time/(1.38+.14*i)+.38197*i)%1,side=(i%2?1:-1)*(1.12-.25*floor(i/2)),edge=i%3?.17:-.17
        const u=x+(side*cos(yaw)+edge*sin(yaw))*size,w=z+(edge*cos(yaw)-side*sin(yaw))*size
        const t=max(0,(a-.28)/.56)
        if(t<1)v.ball([u,y+(.31-1.88*t*t)*size,w],.036*size,[.65,.91,1],wet*min(1,a*6),0,1+1.5*t)
        else v.card([u,y-1.56*size,w],(.05+(t-1)*.5)*size,[.85,.96,1],wet*max(0,1-(t-1)*3.5),CARD.ring,{flat:true})
      }
    }
  }
}
