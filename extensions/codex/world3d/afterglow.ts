import {hex} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {keystone} from './seal-stone'
import {gold,powerOf} from './seal-powers'
import {colors,ground,symbols,type relic} from './seal-tower'
import {sigil} from './sigils'
import {CARD,PIPE,TAPER,Vfx,mix} from './vfx'
import type {World} from './world'

const {sin,cos,PI,min,max}=Math
const tau=2*PI
const cream=hex('#fff3d2')
export const GLOW=21
/** When the light for a pet leaves the stars, and how long it is on its way. */
const SENT=4.2,WAY=1.5

/**
 * What stays when the altar has gone. The seal opens into a column of light, the stones go up in it as sparks and petals,
 * the chart hangs over the Valley as real stars, and each pet gets its own emblem back from them. Nobody is hurried.
 */
export class Afterglow {
  readonly vfx=new Vfx()
  readonly back=new Vfx()
  private water?:number
  constructor(readonly since:number,private chart:ReturnType<typeof relic>,private pets:string[],private scale:number){}
  /** The pets rest for a while under the new stars. */
  quiet(w:World){return w.time-this.since<14}
  private sent(id:string){const i=this.pets.indexOf(id);return i<0?undefined:SENT+i*min(.4,5/this.pets.length)}
  /** How much of its mark a pet wears already, 0..1. */
  worn(id:string,w:World){
    const sent=this.sent(id)
    return sent===undefined||w.skies.still?1:smooth(sent+WAY+1.6,sent+WAY+3,w.time-this.since)
  }
  update(w:World){if(w.time-this.since>GLOW)w.afterglow=undefined}
  draw(w:World){
    const fx=this.vfx,view=w.effects.vfx,still=w.skies.still,t=w.time-this.since,time=still?0:w.time
    for(const v of [this.back,fx]){v.begin(time);v.right=view.right;v.up=view.up;v.eye=view.eye;v.magnify=view.magnify}
    const {mark,stars}=this.chart,color=colors[mark],[x,y,z]=keystone,water=this.water??=ground(w)
    const sky=(u:number,v:number):Vec3=>[x+fx.right[0]*u,y+4+5*smooth(0,7,t)+v,z+fx.right[2]*u]
    if(!still){
      // The seal opens: one breath of light, then the column it leaves behind.
      const burst=t/2.6
      if(burst<1)for(let i=0;i<3;i++){const f=max(0,burst-i*.13);fx.card(keystone,(2+17*f)*this.scale/1.37,[cream,gold,color][i],.8*(1-burst)*(f>0?1:0),CARD.ring)}
      if(burst<1)fx.card(keystone,9*(1-.4*burst),cream,1-burst,CARD.star,{spin:time*.15})
      const column=smooth(.2,1.4,t)*(1-smooth(5,9,t))
      fx.pipe([x,water,z],[x,y+26,z],3.6,gold,.4*column,PIPE.shaft);fx.pipe([x,water,z],[x,y+20,z],1.3,cream,.45*column,PIPE.shaft)
      // The stones become sparks, and the sparks become petals that take their time.
      for(let i=0;i<70;i++){
        const life=5+i%5,f=(t-.4-(i*.618%1)*3.4)/life;if(f<=0||f>=1)continue
        const a=i*2.4+f*1.6,d=(3+i%9)*(1+f*.7)*this.scale/1.37,rise=(i%11)*1.7+f*(9+i%6)
        fx.card([x+d*cos(a),water+2+rise,z+d*sin(a)],.2+.14*(i%3),i%3?gold:cream,sin(PI*f),i%4?CARD.glow:CARD.star,{spin:a})
      }
      for(let i=0;i<40;i++){
        const f=(t-3-(i*.618%1)*9)/(8+i%4);if(f<=0||f>=1)continue
        const a=i*2.4,d=4+i%13*1.35,sway=sin(t*.8+i)*.9
        fx.card([x+d*cos(a)+sway,y+9-(y+9-water)*f,z+d*sin(a)+sway*.5],.3+.1*(i%3),i%4?color:cream,.9*min(1,sin(PI*f)*2),symbols[mark],{spin:time*.5+i,t:1})
      }
      // The circle on the water remembers it longest. Small lights drift away on the current.
      const memory=smooth(1,3,t)*(1-smooth(GLOW-6,GLOW,t))
      fx.card([x,water,z],8.6,mix(gold,color,smooth(2,9,t)),.6*memory,CARD.circle,{flat:true,seed:2,t:1,spin:time*.06})
      for(let i=0;i<3;i++){const f=(t*.16+i/3)%1;fx.card([x,water+.04,z],2+13*f,color,.4*memory*sin(PI*f),CARD.ring,{flat:true})}
      for(let i=0;i<9;i++){const a=i*tau/9+time*.03,d=3.5+t*.33+i%3;fx.card([x+d*cos(a),water+.3+.06*sin(time+i),z+d*sin(a)],.42,i%2?gold:color,memory,CARD.glow);fx.card([x+d*cos(a),water+.08,z+d*sin(a)],.34,cream,memory,CARD.blossom,{flat:true,spin:a})}
    }
    // The chart, as stars.
    const shown=still?1:smooth(1.2,3.4,t)*(1-smooth(GLOW-6,GLOW-1,t)),n=stars.length,at=(i:number)=>{const [u,v]=stars[i%n];return sky(u*1.35,v*1.35)}
    // A piece of the night stays open around the chart, so it can be read at noon and over snow.
    this.back.card(sky(0,0),8.8,mix(hex('#6a7cff'),color,.4),.78*shown,CARD.night,{seed:3,t:1})
    for(let i=0;i<n;i++){
      const twinkle=still?1:.75+.25*sin(time*1.7+i*2.3)
      fx.pipe(at(i),at(i+2),.05,color,.65*shown);fx.card(at(i),.62*twinkle,cream,shown,CARD.star,{spin:i});fx.card(at(i),1.5,color,.5*shown*twinkle,CARD.glow)
    }
    if(still)return
    for(const id of this.pets){
      const pet=w.find(id),since=t-(this.sent(id)??0);if(!pet||pet.veil||since<=0||since>WAY+3)continue
      const {tone}=powerOf(pet),[px,py,pz]=pet.center,goal:Vec3=[px,py+pet.height*.56+.75,pz],from=sky(0,0)
      const way=(f:number):Vec3=>{const p=mix(from,goal,f);p[1]+=sin(PI*f)*3;return p}
      if(since<WAY){
        const f=smooth(0,WAY,since);fx.pipe(way(max(0,f-.16)),way(f),.13,tone,1,PIPE.streak+TAPER);fx.card(way(f),.8,cream,1,CARD.star,{spin:since*2});fx.card(way(f),1.5,tone,.8,CARD.glow);continue
      }
      // Large behind the pet at first, then small above it, where it stays.
      const g=since-WAY,small=smooth(1.1,2.6,g),big=max(1.8,pet.height*.8,pet.radius*1.2),middle:Vec3=[px-fx.eye[0]*big*.6,py-fx.eye[1]*big*.6,pz-fx.eye[2]*big*.6]
      fx.card(mix(middle,goal,small),big+(.78-big)*small,mix(tone,cream,.25),1-smooth(2.5,3,g),CARD.sigil,{seed:sigil(id),t:smooth(0,.8,g)})
      if(g<1.3)fx.card(middle,big*(.8+.9*g),tone,.6*(1-g/1.3),CARD.ring)
    }
  }
}
