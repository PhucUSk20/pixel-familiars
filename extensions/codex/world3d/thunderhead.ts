import type {Vec3} from './gl'
import {CARD,add,mix,type Vfx} from './vfx'

const {sin,cos,floor:whole,max}=Math
const fract=(v:number)=>v-whole(v),roll=(i:number)=>fract(sin(i*91.7+3.1)*43758.5453)
/** How many clouds there are. */
const CLOUDS=20
const BLACK:Vec3=[.045,.022,.05],EMBER:Vec3=[.62,.03,.09],RED:Vec3=[1,.1,.16]
export type Thunderhead={at:Vec3;/** Half the size of the body. */b:number;time:number;/** Strength, 0..1. */k:number;seed:number
  /** How many bolts there are at the same time, and how often they strike. */
  bolts?:number;pace?:number
  /** The ground below, for bolts that strike down. */
  foot?:Vec3;/** False if they only flash among the clouds. */strikes?:boolean
  /** The clouds, the light in them and the lightning. Black, dark red and red if nothing else is said. */
  dark?:Vec3;ember?:Vec3;bolt?:Vec3;count?:number
  /** For viewers who asked for less motion: a glow, and no flashes. */
  still?:boolean}
/** Clouds that turn around a body, with lightning in them: black and red ones for Eternatus. They stay thin in front of it, so it can be seen. */
export function thunderhead(v:Vfx,{at,b,time,k,seed,bolts=5,pace=.6,foot,strikes=true,still,dark=BLACK,ember=EMBER,bolt=RED,count=CLOUDS}:Thunderhead){
  if(k<.02)return
  const spot=(i:number,lift=0):Vec3=>{const a=i*2.4+seed+time*.07,r=b*(1.12+.5*roll(i+seed));return [at[0]+cos(a)*r,at[1]+b*((i%2?.42:-.3)+.3*(roll(i+9)-.5)+lift),at[2]+sin(a)*r]}
  const strike=(j:number)=>{const beat=time*pace+j/bolts,n=whole(beat),u=fract(beat);return {n:n*7+j*3,on:still?.22:u<.2?(.45+.55*Math.abs(sin(u*70+j)))*(1-u/.2*.6):0}}
  let lit=0
  const floor:[number,number]|undefined=foot&&[foot[1],b*.5]
  for(let j=0;j<bolts;j++)lit=max(lit,strike(j).on)
  for(let i=0;i<count;i++){
    const p=spot(i),toward=((p[0]-at[0])*v.eye[0]+(p[2]-at[2])*v.eye[2])/(b*1.6),thin=toward>0?1-.95*Math.min(1,toward*2.4):1,r=b*(.62+.4*roll(i+5)),a=k*thin*(.7+.16*sin(time*.3+i))
    v.card(p,r,dark,.95*a,CARD.mist,{seed:i+seed,wide:1.65,floor});v.card(add(p,[.1*r,.12*r,0]),r*.7,dark,.85*a,CARD.mist,{seed:i+seed+40,wide:1.5,floor})
    // The lightning inside shines through their lower side.
    v.card(add(p,[0,-.2*r,0]),r*.62,ember,a*(.16+.62*lit*(i%3===0?1:.4)),CARD.mist,{seed:i+seed+20,wide:1.6,floor})
  }
  for(let j=0;j<bolts;j++){
    const {n,on}=strike(j);if(on<.03)continue
    const from=spot(n%count),down=strikes&&foot&&n%4===0,to:Vec3=down?[foot[0]+(from[0]-at[0])*1.15,foot[1],foot[2]+(from[2]-at[2])*1.15]:spot((n+3+j)%count,.25*sin(n))
    v.bolt(from,to,.05+.016*b,bolt,n,on*k);if(!down)v.bolt(mix(from,to,.4),add(mix(from,to,.7),[0,-.5*b,0]),.03+.009*b,bolt,n+5,on*k*.8)
    v.card(from,b*.6,bolt,.5*on*k,CARD.glow);if(down)v.card(to,b*.5,bolt,.7*on*k,CARD.glow,{flat:true})
  }
}
