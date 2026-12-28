import type {Vec3} from './gl'
import type {World} from './world'
import {CARD} from './vfx'
import {smooth} from './place'

const {sin,cos,PI,min,max,abs}=Math

/** World-space wind and mist share the island clock. No private animation loop. */
export function airAt(time:number,cycle:number|undefined,gloom:number,still:boolean){
  const heading=.65+sin(time*.027)*1.2+.29*sin(time*.081)
  const speed=still?.12:.5+.22*sin(time*.45)+.14*sin(time*.67)+.65*gloom
  const phase=cycle?(time/cycle)%1:0
  const mist=smooth(.65,.77,phase)*(1-smooth(.77,.96,phase))
  return {x:cos(heading)*speed,z:sin(heading)*speed,mist}
}

// Solve the view projection at a series of heights, from front to back.
// Each terrace can have a different water level, including the outer isles.
export function waterHit(world:World,m:Float32Array,u:number,v:number):Vec3|undefined{
  const a=2*u-1,b=1-2*v
  const xx=m[0]-a*m[3],xz=m[8]-a*m[11],zx=m[1]-b*m[3],zz=m[9]-b*m[11]
  const det=xx*zz-xz*zx
  if(abs(det)<1e-8)return
  const {place,seasons}=world
  for(let y=24;y>=-10;y-=.12){
    const p=a*m[15]-m[12]+y*(a*m[7]-m[4]),q=b*m[15]-m[13]+y*(b*m[7]-m[5])
    const x=(p*zz-q*xz)/det,z=(q*xx-p*zx)/det
    if(m[3]*x+m[7]*y+m[11]*z+m[15]<=.01||place.within(x,z)<0)continue
    const h=place.surface(x,z)
    if(h<y)continue
    if(place.wet(x,z)&&!seasons.iced(x,z))return [x,h+.045,z]
    return
  }
}

/** Small bounded effects. Everything is submitted to the existing haunt batch. */
export class Waterside {
  readonly rings:{at:Vec3;start:number}[]=[]
  readonly lights=new Map<Vec3,number>()
  private fishAt:number[]=[]
  splash(at:Vec3,time:number){
    if(this.rings.length>=24)this.rings.shift()
    this.rings.push({at,start:time})
  }
  light(at:Vec3,time:number){
    if(!this.lights.has(at)&&this.lights.size>=12)this.lights.delete(this.lights.keys().next().value!)
    this.lights.set(at,time)
  }
  draw(world:World,d:number,near:(x:number,z:number)=>boolean){
    const {place,time,fauna,seasons,haunts,skies,feasts}=world,v=haunts.vfx
    for(const [at,start] of this.lights){
      const age=time-start
      if(age>45){this.lights.delete(at);continue}
      if(!near(at[0],at[2]))continue
      const k=(1-smooth(40,45,age))*(.9+.1*sin(3*time+at[0]))
      v.card(at,1.65,[1,.54,.16],k,CARD.glow)
      v.card(at,.48,[1,.93,.57],k,CARD.glow)
      if(age<1)v.card(at,.4+age,[1,.78,.32],1-age,CARD.ring)
    }
    if(!skies.still)for(let i=0;i<fauna.fish.length*d;i++){
      const f=fauna.fish[i]
      if(f.shown<.4||f.deep||!near(f.x,f.z)||time<(this.fishAt[i]??i*.75))continue
      this.fishAt[i]=time+4+2*(1+sin(i*3.3+time*.7))
      if(place.wet(f.x,f.z)&&!seasons.iced(f.x,f.z))this.splash([f.x,place.surface(f.x,f.z)+.04,f.z],time)
    }
    for(let i=this.rings.length-1;i>=0;i--){
      const {at,start}=this.rings[i],age=time-start
      if(age>2.2){this.rings.splice(i,1);continue}
      if(!near(at[0],at[2]))continue
      for(let j=0;j<2;j++){
        const a=(age-j*.36)/1.84
        if(a>0&&a<1)v.card(at,.12+1.15*a,[.72,.94,1],.6*(1-a),CARD.ring,{flat:true})
      }
    }
    if(seasons.ice<.75)for(const [x,y,z] of place.mist){
      if(!near(x,z))continue
      const count=Math.ceil(4*d)
      for(let j=0;j<count;j++){
        const a=(time*.86+j/count+abs(x))%1,angle=j*2.4+z
        v.card([x+cos(angle)*a,y+.12*sin(a*PI),z+sin(angle)*a],.23+.51*a,
          [.84,.96,1],.7*sin(a*PI),CARD.mist,{seed:j,wide:1.35})
      }
    }
    const fog=max(skies.wind.mist*.44,feasts.clouds)
    if(fog>.01){
      const {x,z,reach}=world.effects.view,r=min(46,reach)
      for(let i=0;i<Math.ceil(22*d);i++){
        const a=i*2.4,t=time*.07+i
        v.card([x+r*cos(a)+sin(t)*2,1.2+sin(a*7)*.58,z+r*sin(a)+cos(t)*2],
          max(2,r*.32),[.82,.89,.96],.39*fog,CARD.mist,{seed:i,wide:2.8})
      }
    }
  }
}
