import type {Vec3} from './gl'
import type {Sky} from './place'
import type {World} from './world'
import {FEASTS,FEAST_NAMES,type Feast} from './choices'
import {CARD,PIPE,TAPER,Vfx,add,mix} from './vfx'

const {cos,exp,floor,max,min,PI,sin}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
/** Nights on which the sky really is full of meteors: Quadrantids, Perseids and Geminids. Month and days. */
export const SHOWERS=[[1,3,4],[8,11,13],[12,13,14]] as const
/** How likely an ordinary night of the island is to be a rare one. A night comes every two and a half minutes, so this means once in about two hours, and once in little more than one in winter. */
export const CHANCE={meteors:.02,aurora:.035} as const
/** A rare night lasts longer than others, in seconds. */
export const LONG=160
/** How long a preview lasts, in seconds. */
export const PREVIEW=150
/** So many paper lanterns are in the air at once on a night of lanterns. */
export const MANY=110
export type Day={feasts:Feast[];
  /** The evening on which one year goes over into the next. */
  eve:boolean}
let moonDial:Intl.DateTimeFormat|undefined
/** Month and day of the lunar calendar that East Asia shares. */
export function lunar(date:Date){
  moonDial??=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'})
  const part=(type:string)=>moonDial!.formatToParts(date).find(p=>p.type===type)?.value??''
  return {month:part('month'),day:parseInt(part('day'))}
}
/** What the calendar holds for this moment. */
export function calendar(date:Date):Day{
  const month=date.getMonth()+1,day=date.getDate(),hour=date.getHours(),feasts:Feast[]=[],late=hour>=17,early=hour<2
  const shift=(n:number)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+n,12)
  const eve=late&&month===12&&day===31||early&&month===1&&day===1
  if(eve)feasts.push('newyear')
  const {month:m,day:d}=lunar(date),next=lunar(shift(1)),last=next.month==='1'&&next.day===1
  if(m==='1'&&d<=7||last)feasts.push('tet')
  if(m==='8'&&d===15&&late||early&&m==='8'&&d===16)feasts.push('moon')
  if(SHOWERS.some(([a,b,c])=>month===a&&day>=b&&day<=c))feasts.push('meteors')
  return {feasts,eve:eve||late&&last||early&&m==='1'&&d===1}
}
type Meteor={from:Vec3;to:Vec3;t:number;life:number;tone:Vec3;size:number}

/** Festivals and rare nights. They follow the real calendar and luck, and add light and custom, never another thing on the map. */
export class Feasts {
  readonly vfx=new Vfx()
  /** The viewer can turn all of it off. */
  on=true
  day:Day={feasts:[],eve:false}
  /** A rare night that luck has brought. */
  luck?:'meteors'|'aurora'|'bloodmoon'
  private morning?:'clouds'|'eclipse'
  eclipse=0
  blood=0
  clouds=0
  private left=0
  private preview?:{what:Feast;left:number}
  /** 0..1, how much shows of the northern lights, and how deep the evening is that a feast brings. */
  aurora=0
  dark=0
  private shower=0
  private look=0
  private dusk=0
  private wave=6
  private gaze=5
  private next=1
  private hour=-1
  private told=new Set<string>()
  private radiant=0
  readonly meteors:Meteor[]=[]
  /** For the tests: how many meteors have fallen and how many waves of lanterns have risen. */
  fallen=0;waves=0
  constructor(private random:()=>number=Math.random,private now:()=>Date=()=>new Date()){this.radiant=random()*PI*2}
  /** Whether this map has nights at all. */
  private nights(world:World){return !!world.place.region.cycle}
  holds(what:Feast){return this.on&&(this.preview?this.preview.what===what:this.day.feasts.includes(what)||this.luck===what||this.morning===what)||this.preview?.what===what}
  /** Show one of them now, for a while. */
  show(what:unknown){
    if(!FEASTS.includes(what as Feast))return false
    this.preview={what:what as Feast,left:PREVIEW};this.wave=3;this.gaze=4;this.next=.6;this.told.clear()
    return true
  }
  get blossom(){return this.holds('tet')}
  update(world:World,dt:number){
    const {random,vfx}=this,{stage,view}=world.effects,{time}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye
    if(this.preview&&(this.preview.left-=dt)<0)this.preview=undefined
    if((this.look-=dt)<=0){this.look=15;const date=this.now();this.day=calendar(date);this.midnight(world,date)}
    // Luck decides once, when night falls.
    const dusk=this.nights(world)?world.place.dusk(time):0
    if(dusk>.5&&this.dusk<=.5&&!this.preview&&!this.dark){
      this.morning=undefined
      const roll=random();this.luck=roll>.992?'bloodmoon':roll<CHANCE.meteors?'meteors':world.seasons.season==='winter'&&roll<CHANCE.meteors+CHANCE.aurora?'aurora':undefined;this.left=LONG
    }
    if(dusk<=.5&&this.dusk>.5&&!this.preview&&!this.luck&&this.on){
      const roll=random()
      this.morning=roll<.012?'eclipse':roll<.06?'clouds':undefined
    }
    if(this.luck&&(this.left-=dt)<0)this.luck=undefined
    this.dusk=dusk
    const lanterns=this.holds('newyear')||this.holds('moon')||this.holds('tet')&&(!!this.preview||this.day.eve||dusk>.5),ease=1-exp(-dt*.35)
    const daylight=this.holds('eclipse')||this.holds('clouds')
    const evening=!daylight&&this.nights(world)&&(!!this.preview&&!(this.preview.what==='tet'&&this.preview.left>PREVIEW*.6)||this.on&&(!!this.luck||this.day.eve||this.day.feasts.includes('moon')))
    this.dark+=((evening?1:0)-this.dark)*ease;if(this.dark<.004&&!evening)this.dark=0
    world.place.eve=this.dark;world.seasons.guest=this.blossom?'spring':undefined
    const night=max(dusk,this.dark),{gloom}=world.skies.now,clear=1-min(.8,gloom)
    this.eclipse+=((this.holds('eclipse')?1:0)-this.eclipse)*ease
    this.blood+=((this.holds('bloodmoon')?1:0)-this.blood)*ease
    this.clouds+=((this.holds('clouds')?1:0)-this.clouds)*ease
    this.aurora+=((this.holds('aurora')&&night>.45?clear:0)-this.aurora)*ease;if(this.aurora<.004&&!this.holds('aurora'))this.aurora=0
    this.shower+=((this.holds('meteors')&&night>.45?clear:0)-this.shower)*ease;if(this.shower<.01&&!this.holds('meteors'))this.shower=0
    for(const f of FEASTS)if(this.holds(f)&&!this.told.has(f)&&!world.sign&&(f==='tet'||daylight||night>.5)){
      this.told.add(f);world.skies.news={newyear:'New Year\u2019s Eve \u00b7 lanterns rise all over the island',tet:'Lunar New Year \u00b7 the peach trees are in bloom',moon:'Mid-Autumn night \u00b7 lanterns for the full moon',clouds:'A sea of clouds rolls in',bloodmoon:'A copper moon rises',eclipse:'A solar eclipse crosses the island',meteors:'A shower of meteors \u00b7 make a wish',aurora:'Northern lights over the island'}[f]
    }else if(!this.holds(f)&&this.told.has(f))this.told.delete(f)
    if(lanterns&&night>.5&&(this.wave-=dt)<0){this.wave=15+random()*9;this.waves++;world.wilds.festoon(world,MANY)}
    this.fall(world,dt)
    // Everybody looks up for a while.
    if((this.aurora>.4||this.shower>.4)&&(this.gaze-=dt)<0){this.gaze=26+random()*22;const {x,z}=view;world.wilds.homage.gaze(world.wilds.troops.filter(()=>random()<.55),[x-vfx.eye[0]*40,20,z-vfx.eye[2]*40],80,5+random()*4)}
  }
  /** The bell greets the new year in the minute in which it begins. */
  private midnight(world:World,date:Date){
    const hour=date.getHours(),was=this.hour;this.hour=hour
    if(!this.on||was!==23||hour!==0||!this.day.eve)return
    world.bell.ring();world.skies.news='A new year begins';this.wave=1.5
  }
  private fall(world:World,dt:number){
    const {random,vfx,meteors}=this,{view}=world.effects,{half}=view,{right}=vfx
    if(this.shower>.2&&(this.next-=dt)<0&&meteors.length<5){
      // Now and then a few follow each other closely.
      this.next=random()<.25?.15+random()*.3:.8+random()*1.8
      const u=(random()-.35)*half*2.2,deep=(random()-.7)*half,height=half*(.35+random()*.8)+4,go=half*(.9+random()*1.1),side=cos(this.radiant)>0?1:-1,slope=.42+.12*sin(this.radiant*3)
      const from:Vec3=[view.x+right[0]*u-vfx.eye[0]*-deep,world.place.surface(view.x,view.z)+height,view.z+right[2]*u-vfx.eye[2]*-deep]
      meteors.push({from,to:[from[0]+right[0]*go*side,from[1]-go*slope,from[2]+right[2]*go*side],t:0,life:.8+random()*.6,tone:random()<.7?[.8,.92,1]:random()<.5?[1,.9,.66]:[.66,1,.84],size:.5+random()*.9});this.fallen++
    }
    for(let i=meteors.length-1;i>=0;i--){
      const m=meteors[i];m.t+=dt;const p=m.t/m.life
      if(p>=1.35){meteors.splice(i,1);continue}
      const head=mix(m.from,m.to,min(1,p)),tail=mix(m.from,m.to,max(0,p-.42)),k=(.02+.006*half)*m.size,show=ramp(p,0,.18)*(1-ramp(p,.75,1.35))*this.shower
      vfx.pipe(tail,head,k*2.1,m.tone,show,PIPE.streak+TAPER)
      if(p<1){vfx.card(head,k*7,[1,1,1],show,CARD.star,{spin:.4});vfx.card(head,k*15,m.tone,show*.5,CARD.glow)}
    }
  }
  /** The light of the aurora lies on the land. */
  over(sky:Sky,time:number):Sky{
    if(this.eclipse>.001||this.blood>.001){
      const tint=(rgb:Vec3)=>rgb.map((v,i)=>v*(1-.62*this.eclipse)*(1-[0,.36,.45][i]*this.blood)+(i===0?.075*this.blood:0)) as Vec3
      sky={...sky,sun:tint(sky.sun),low:tint(sky.low),high:tint(sky.high),shade:tint(sky.shade),air:tint(sky.air)}
    }
    const a=this.aurora
    if(a<.01)return sky
    const wave=.5+.5*sin(time*.11),tone:Vec3=[.1+.16*wave,.34-.06*wave,.24+.12*wave],lift=(c:ArrayLike<number>,k:number)=>[0,1,2].map(i=>min(1,c[i]+tone[i]*k*a)) as Vec3
    return {...sky,shade:lift(sky.shade,.3),air:lift(sky.air,.42),stars:max(sky.stars,.9*a)}
  }
}
export {FEAST_NAMES,FEASTS,type Feast}
