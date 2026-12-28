import {Chorus} from './resonance'
import {Builder,hex,seeded,type Color} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {stoneLantern} from './garden'
import {CARD,PIPE,type Vfx} from './vfx'

export const DAWN=11, MOON=12
export type Aspect=typeof DAWN|typeof MOON
export function passage(date:Date):Aspect|undefined{
  const minute=date.getMinutes()
  if(minute<30||minute>=50)return
  if(date.getHours()===5)return DAWN
  if(date.getHours()===21)return MOON
}
const {sin,cos,PI,SQRT1_2:k,max,min}=Math
// The sleeping stone is at the waterline. The moving masonry lives only in
// the renderer, outside the Valley's pathfinding, camera and collision grids.
const local=(u:number,y:number,v:number):Vec3=>[(v+u)*k,y,(v-u)*k]
export const altar=local(0,.18,10)
export const altarPoint=(u:number,y:number,v:number):Vec3=>local(u,5+y,10+v)
export const crown=altarPoint(0,5.55,.5)
const amber=hex('#ffd183'),cream=hex('#fff3bf'),red=hex('#c44832'),bronze=hex('#9c723f')
const slate=hex('#323e48'),edge=hex('#515d60'),rope=hex('#bb9054'),moss=hex('#5c7846')
const stone=['#717976','#848985','#939993','#687271','#777e79'].map(hex)
const normal:Vec3=[k,0,k]
export const raising=6
const cycle=2.35,blessingDuration=28,ascentDuration=4.5
export class Sanctuary{
  readonly chorus=new Chorus()
  readonly body=new Builder(seeded(91),.074)
  readonly dawn:boolean
  readonly light:Color
  readonly name:string
  private ending?:number
  private height=0
  private lastBeat=-1
  private struck=-Infinity
  private source?:Vec3
  seals=0
  constructor(readonly aspect:Aspect,public since:number){
    this.dawn=aspect===DAWN
    this.light=this.dawn?amber:hex('#92ece2')
    this.name=this.dawn?'Sunwake':'Moonwell'
    const b=this.body,p=altarPoint,random=seeded(729)
    const line=(a:Vec3,z:Vec3,r:number,c:Color,g=0)=>b.tube(a,z,r,r,c,6,g)
    // Hand-hewn courses. Each stone keeps its chipped corners, lichen and
    // carved face together as it travels along its own arc.
    const rock=(x:number,y:number,z:number,w:number,h:number,d:number,delay:number,green=false,tone?:Color)=>{
      b.slot=delay
      const center=p(x,y,z),c=tone??stone[Math.floor(random()*stone.length)]
      const ring=(t:number,r:number)=>{
        const a=w*.5*r,v=d*.5*r,j=min(a,v)*.32
        return [[-a+j,-v],[a-j,-v],[a,-v+j],[a,v-j],[a-j,v],[-a+j,v],[-a,v-j],[-a,-v+j]].map(([u,q])=>
          p(x+u+(random()-.5)*j*.27,y+h*(t+.036*(random()-.5)),z+q+(random()-.5)*j*.27))
      }
      const rows=[ring(-.5,.86),ring(-.34,1),ring(.34,1),ring(.5,.87)]
      for(let i=0;i<8;i++){
        const j=(i+1)%8
        for(let l=0;l<3;l++)b.quad(rows[l][i],rows[l][j],rows[l+1][j],rows[l+1][i],green&&l===2?moss:c,center,.205)
        for(const t of [0,3])b.triangle(rows[t][i],rows[t][j],p(x,y+(t?.5:-.5)*h,z),green&&t?moss:c,center)
      }
      if(green)for(let j=0;j<8;j++){
        const a=random()*6.28
        b.ellipsoid(p(x+cos(a)*w*.38,y+h*.47,z+sin(a)*d*.4),[.17+random()*.27,.095+random()*.14,.23],j%2?moss:hex('#425f39'),0)
      }
    }
    for(let i=-2;i<=2;i++){
      rock(i*2.28,0,0,2.32,1.12,4.2,2+Math.abs(i)*4,true)
      rock(i*2.04,-.94,0,2.1,1,3.28,5+Math.abs(i)*4)
      rock(i*1.56,-1.54,0,1.65,.45,2.42,10+Math.abs(i)*2)
    }
    for(let i=0;i<3;i++)rock(0,.68+i*.34,1.16-i*.27,5.35-i*.72,.4,2.42,14+i)
    for(const s of [-1,1]){
      const x=s*3.76
      rock(x,1.06,0,2.92,1.14,3.3,15+s,true)
      for(let i=0;i<5;i++){
        rock(x,2.25+i*1.29,0,2.02-i*.092,1.33,2.06,20+i*5+s*2,i===2)
        if(i===1||i===3){
          const y=2.25+i*1.29
          for(const j of [-1,1])for(const t of [-1,1])line(p(x,y+t*.45,1.06),p(x+j*.32,y,1.06),.066,slate)
        }
      }
      rock(x,8.19,0,2.74,.97,2.78,45+s,true)
      b.slot=31+s
      stoneLantern(b,...p(s*4.54,1.56,1.54),1.38)
      for(let i=0;i<3;i++){
        rock(s*(1.41+i*1.9),9.04,0,1.99,.99,2.49,53-i*3+s)
        rock(s*(1.04+i*2.1),10.01+i*i*.12,0,2.18,.86,3.27,58-i*2+s,true,edge)
        // Individual ridged roof tiles follow the upward sweep of the lintel.
        b.slot=62-i*2+s
        for(let j=0;j<6;j++){
          const u=(i*6+j)*.428
          const tile=(w:number,z:number)=>p(s*w,11.43+1.82*(w/7.7)**3-1.2*Math.sqrt(Math.abs(z)/2.21),z)
          for(const side of [-1,1]){
            for(let n=0;n<3;n++){
              const v=side*[0,.45,1.22][n],q=side*[.45,1.22,2.21][n]
              b.quad(tile(u,v),tile(u+.43,v),tile(u+.43,q),tile(u,q),slate,p(s*u,8,0),.14)
              line(tile(u,v),tile(u,q),.078,edge,.19)
            }
            const a=tile(u,side*2.21),e=tile(u+.43,side*2.21)
            line(a,e,.17,slate);line([a[0],a[1]-.24,a[2]],[e[0],e[1]-.24,e[2]],.13,red,.24)
          }
          line(tile(u,0),tile(u+.43,0),.21,edge)
        }
      }
      b.slot=58+s
      const hook=s*5.64
      line(p(hook,10.28,1.26),p(hook,8.98,1.26),.07,rope)
      b.tube(p(hook,8.96,1.26),p(hook,8.07,1.26),.42,.43,amber,8,.97)
      for(const y of [8.07,8.96])b.tube(p(hook,y-.09,1.26),p(hook,y+.09,1.26),.46,.46,slate,8)
      for(const dx of [-.18,.18]){
        const at=(j:number,w:number)=>p(hook+dx+w+s*(.15*j+.31*sin(j*1.44)),8-.73*j,1.3+.41*sin(j*1.6))
        for(let j=0;j<5;j++)b.quad(at(j,-.16),at(j,.16),at(j+1,.16),at(j+1,-.16),j===3?bronze:red,p(hook,7,-2),.47)
      }
      // Braided rope, red tassels and folded paper offerings.
      const cord=(t:number)=>p(s*3.66*t,7.42+1.06*t*t,1.43)
      for(let i=0;i<18;i++){
        b.slot=56
        line(cord(i/18),cord((i+1)/18),.113,i%2?rope:bronze)
        if(i%6===3){
          const u=s*3.66*i/18,y=cord(i/18)[1]-5
          for(let j=0;j<4;j++)b.box(p(u+.105*(j%2),y-.14-.22*j,1.45),[.19,.29,.045],i===15?red:cream,PI/4,.16)
        }
      }
    }
    rock(0,9.26,.08,1.63,1.98,3.09,65,false)
    b.slot=65
    b.tube(p(0,9.25,1.62),p(0,9.25,1.73),.49,.48,bronze,12)
    b.tube(p(0,9.25,1.73),p(0,9.25,1.76),.32,.32,slate,12)
    // Patinated votive bell with a flared lip, two bands and a hanging red cord.
    b.slot=66
    const bell=(lo:number,hi:number,r:number,q:number,c:Color)=>b.tube(p(0,lo,0),p(0,hi,0),r,q,c,16,.14)
    const patina=hex('#38645c')
    bell(6.54,8.13,.118,.118,bronze)
    bell(6.1,6.72,1.09,.42,patina)
    bell(4.45,6.11,1.27,1.09,patina)
    bell(4.18,4.5,1.52,1.24,bronze)
    for(const y of [4.76,5.96,6.12])bell(y,y+.09,y<5?1.3:1.17,y<5?1.3:1.17,bronze)
    for(let i=0;i<12;i++)b.ellipsoid(p(1.18*cos(i*PI/6),5.44,1.18*sin(i*PI/6)),[.13,.14,.13],bronze,1)
    bell(2.9,4.26,.083,.083,red);bell(2.27,2.96,.25,.1,red)
  }
  get fading(){return this.ending!==undefined}
  dismiss(time:number){
    if(this.fading||this.seals===3&&this.age(time)<blessingDuration)return
    this.height=this.seals===3?1:this.progress(time,false)
    this.ending=time
  }
  progress(time:number,still:boolean){
    if(this.ending!==undefined){
      if(still)return 0
      return this.seals===3?1-this.ascent(time):this.height*max(0,1-(time-this.ending)/2.4)
    }
    return still?1:min(1,max(0,(time-this.since)/raising))
  }
  lift(time:number,still:boolean){return still?0:.26*sin((time-this.since)*1.3)}
  private beat(time:number){return (time-this.since-raising)/cycle}
  ready(time:number,still:boolean){
    const t=this.beat(time)
    return !this.fading&&this.seals<3&&(still||t>=0&&Math.floor(t)!==this.lastBeat&&Math.abs(t%1-.5)<.23)
  }
  strike(time:number,still:boolean,source?:Vec3){
    if(!this.ready(time,still))return false
    this.lastBeat=Math.floor(this.beat(time));this.struck=time;this.source=source
    this.seals++
    return true
  }
  age(time:number){return this.chorus.age(time-this.struck)}
  step(ms:number,time:number){return this.seals===3?this.chorus.step(ms,time-this.struck):ms}
  finish(time:number){
    if(this.seals===3&&this.age(time)>=blessingDuration)this.dismiss(time)
  }
  ascent(time:number){
    return this.ending!==undefined&&this.seals===3?min(1,max(0,(time-this.ending)/ascentDuration)):0
  }
  blessing(time:number){
    const age=this.age(time)
    return this.seals===3?smooth(.65,1.8,age)*(1-smooth(23,blessingDuration,age)):0
  }
  shine(fx:Vfx,time:number,still:boolean){
    const h=this.progress(time,still),t=still?0:time-this.since,lift=this.lift(time,still)
    const p=(u:number,y:number,v:number)=>altarPoint(u,y+lift,v)
    const age=this.age(time),ready=this.ready(time,still),blessing=this.blessing(time)*h
    const bell=p(0,5.38,1.46),light=this.light
    fx.card(altar,5,light,.42*h,CARD.circle,{flat:true,t:h,spin:t*.12,seed:4})
    fx.pipe(altar,p(0,-1.4,0),2.3,light,.27*h,PIPE.shaft)
    for(let i=0;i<17;i++){
      const a=i*2.4+t*.19,r=3.6+sin(i*5)*1.9,q=(i*.619+t*.17)%1
      fx.card(p(cos(a)*r,-4.7+q*5,sin(a)*r),.14,light,.81*sin(PI*q)*h,CARD.glow)
    }
    if(this.fading&&this.seals===3){
      const u=this.ascent(time)
      for(let i=0;i<64;i++){
        const q=(u-i%8*.044)*1.5
        if(q<=0||q>=1)continue
        const a=i*2.4+q*.88,r=(2+i%6)*(.7+q)
        const point=p(r*cos(a),i%10+q*q*17,r*sin(a))
        fx.card(point,.13+.14*sin(PI*q),i%2?light:amber,sin(q*PI),CARD.star,{spin:a})
      }
      return
    }
    if(h<.98)return
    for(const s of [-1,1]){
      fx.card(p(s*4.54,3.12,1.96),1.19,amber,.83,CARD.glow)
      fx.card(p(s*5.64,8.52,1.72),1.65,amber,.63,CARD.glow)
    }
    for(let i=0;i<3;i++){
      const at=p((i-1)*1.14,1.26,2.23)
      fx.gem(at,[0,1,0],.66,.28,i<this.seals?amber:slate,.86)
      if(i<this.seals)fx.card(at,1.03,amber,.83,CARD.glow)
    }
    if(this.seals<3&&!still){
      const q=max(0,this.beat(time))%1
      fx.card(bell,2.9-2.6*q,ready?cream:light,.8*sin(PI*q),CARD.ring,{normal})
    }
    fx.card(bell,2.15,amber,ready?.92:.16,CARD.glow)
    if(ready)fx.card(bell,.92,cream,.99,CARD.star)
    if(!still&&age<1.6){
      fx.card(bell,1+age*6,amber,1-age/1.6,CARD.ring,{normal})
      if(this.source)for(let i=0;i<14;i++){
        const q=age-i*.023
        if(q<0||q>1)continue
        const at=this.source.map((v,j)=>v+(bell[j]-v)*q+(j===1?sin(PI*q)*5:0)) as Vec3
        fx.card(at,.52-i*.024,amber,.96,CARD.glow)
      }
    }
    if(blessing)this.chorus.draw(fx,p,age,blessing,still)
    if(blessing)for(let i=0;i<44;i++){
      const q=(i*.619+(still?0:age*.085))%1,a=i*2.4,r=2+(i%9)*1.04+q*15
      const at=p(r*cos(a),-4.6+q*22,r*sin(a)),alpha=blessing*min(1,sin(q*PI)*3)
      fx.gem(at,[0,1,0],1.04,.47,this.chorus.voices[i%3]?.species.color??amber,1,alpha)
      fx.card(at,1.08,amber,alpha*.87,CARD.glow)
    }
  }
}
