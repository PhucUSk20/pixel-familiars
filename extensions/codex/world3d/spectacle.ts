import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,add,type Vfx} from './vfx'
import {thunderhead} from './thunderhead'

const {sin,cos,PI,max,floor}=Math
const fract=(v:number)=>v-floor(v),roll=(i:number)=>fract(sin(i*91.7+3.1)*43758.5453)
const hue=(h:number):Vec3=>[0,.33,.67].map(o=>.58+.42*cos(PI*2*(h+o))) as Vec3
const WHITE:Vec3=[1,1,1],GOLD:Vec3=[1,.84,.44],ICE:Vec3=[.72,.92,1]
/** What a great scene around a legend has to know. */
export type View={v:Vfx;time:number;at:Vec3;foot:Vec3;/** Half the size of the body, and the reach of its ground. */b:number;r:number
  /** Strength now, 0..1. It swells and sinks slowly, and is full while the legend uses its power. */
  k:number
  /** 1 near the ground, 0 high above it. */
  low:number;seed:number;yaw:number;still:boolean}
type Scene=(s:View)=>void

const orbit=(s:View,r:number,a:number,h=0):Vec3=>[s.at[0]+cos(a)*r,s.at[1]+h,s.at[2]+sin(a)*r]
/** Behind the body, as the viewer sees it. */
const behind=(s:View,d=1.2):Vec3=>add(s.at,s.v.eye,-d*s.b)
/** Where light that stands behind it sinks into the ground. */
const sunk=(s:View):[number,number]=>[s.foot[1],.75*s.b]
const all=(...list:Scene[]):Scene=>s=>{for(const f of list)f(s)}
/** Clouds that turn around it, lit from below, with or without lightning. */
const clouds=(dark:Vec3,ember:Vec3,power:number,o:{bolt?:Vec3;bolts?:number;pace?:number;count?:number;lift?:number;wide?:number;strikes?:boolean}={}):Scene=>s=>
  thunderhead(s.v,{at:add(s.at,[0,(o.lift??0)*s.b,0]),b:s.b*(o.wide??1),time:s.time,k:Math.min(1,power*1.3)*s.k,seed:s.seed%40,bolts:o.bolts??0,pace:o.pace??.4,dark,ember,bolt:o.bolt,count:(o.count??12)+3,foot:s.foot,strikes:!!o.strikes,still:s.still})
/** Shafts of light that fall on it from the sky. */
const shafts=(tone:(i:number)=>Vec3,n:number,power:number):Scene=>s=>{
  for(let i=0;i<n;i++){const a=i/n*PI*2+s.time*.05,r=s.b*(.5+.75*roll(i+s.seed)),p:Vec3=[s.at[0]+cos(a)*r,s.foot[1],s.at[2]+sin(a)*r],top=add(p,[-2.4,9+s.b*2,-2]),k=power*s.k*(.55+.45*sin(s.time*.5+i*2.1));s.v.pipe(p,top,s.b*(.22+.2*roll(i)),tone(i),k,PIPE.shaft,i);s.v.pipe(top,p,s.b*.16,WHITE,k*.6,PIPE.shaft,i+5)}
}
/** Rays that stand out behind it like those of a sun or a halo. */
const halo=(tone:Vec3,tips:Vec3,n:number,size:number,power:number,ring=true):Scene=>s=>{
  const c=behind(s),{right:u,up:v}=s.v,R=s.b*size,k=power*s.k,floor=sunk(s),at=(a:number,r:number):Vec3=>[0,1,2].map(i=>c[i]+(u[i]*cos(a)+v[i]*sin(a))*r) as Vec3
  s.v.card(c,R*1.5,tone,.5*k,CARD.glow,{floor});if(ring){s.v.card(c,R,tone,.75*k,CARD.ring,{floor});s.v.card(c,R*1.28,tips,.35*k,CARD.ring,{floor})}
  for(let i=0;i<n;i++){const a=i/n*PI*2+s.time*.05,l=R*((i%2?1.4:1.75)+.06*sin(s.time*1.4+i*2));s.v.pipe(at(a,l),at(a,R*.95),R*(i%2?.018:.032),i%2?tone:tips,.75*k,PIPE.beam+TAPER,i)}
}
/** A great sign of light behind it. */
const sign=(style:number,tone:Vec3,size:number,power:number,spin=0,t=0):Scene=>s=>s.v.card(behind(s,1.3),s.b*size*(1+.03*sin(s.time*.8)),tone,power*s.k,style,{spin,t,seed:s.seed%30,floor:sunk(s)})
/** Snow that a gale drives around it. */
const blizzard=(tone:Vec3,power:number,n=22):Scene=>s=>{
  for(let i=0;i<n;i++){const u=fract(s.time*(.16+.1*roll(i))+roll(i+5)),a=i*2.4+u*5.5,r=s.b*(1.05+.7*roll(i+2)),h=s.b*(1.25-2.3*u),p=orbit(s,r,a,h),q=orbit(s,r*1.02,a-.34,h+.12*s.b),k=power*sin(u*PI)*s.k;s.v.pipe(q,p,.02+.014*s.b,tone,.6*k,PIPE.streak);if(i%2)s.v.card(p,.09+.03*s.b,WHITE,k,CARD.flake,{spin:a})}
}
/** Rain that falls out of the clouds above it. */
const rain=(n:number,power:number):Scene=>s=>{
  for(let i=0;i<n;i++){const u=fract(s.time*(1.1+.4*roll(i))+roll(i+3)),a=i*2.4+floor(s.time*(1.1+.4*roll(i))+roll(i+3))*1.7,r=s.b*1.6*Math.sqrt(roll(i*3+1)),top=s.at[1]+1.5*s.b,y=top+(s.foot[1]-top)*u,x=s.at[0]+cos(a)*r,z=s.at[2]+sin(a)*r;s.v.pipe([x-.05,y+.55,z],[x,y,z],.016,[.72,.88,1],.6*power*s.k,PIPE.streak);if(u>.9)s.v.card([x,s.foot[1],z],.3*(u-.9)*10,[.8,.93,1],.5*power*s.k,CARD.ring,{flat:true})}
}
/** Fire that breaks out of the ground in cracks. */
const eruption=(tone:Vec3,n:number,power:number):Scene=>s=>{
  const k=power*s.k*s.low;if(k<.03)return
  s.v.card(s.foot,s.r*1.7,tone,.85*k,CARD.crack,{flat:true,t:.95,seed:s.seed%30})
  for(let i=0;i<n;i++){const beat=s.time*.3+i/n,u=fract(beat),a=i*2.4+floor(beat)*1.3,r=s.r*(.8+.5*roll(i+floor(beat))),p:Vec3=[s.foot[0]+cos(a)*r,s.foot[1],s.foot[2]+sin(a)*r];s.v.pipe(p,add(p,[0,s.b*(.45+.7*sin(u*PI)),0]),s.b*.17*sin(u*PI),i%3?tone:GOLD,.85*k*sin(u*PI),PIPE.fire,i)}
}
/** Light that it pulls out of the world. */
const devour=(tone:(i:number)=>Vec3,n:number,power:number):Scene=>s=>{
  for(let i=0;i<n;i++){const u=fract(s.time*.24+i/n),a=i*2.4,h=s.b*1.3*sin(i*1.7),far=(q:number)=>orbit(s,s.b*(.35+2.1*(1-q)),a+q*.9,h*(1-q));s.v.pipe(far(max(0,u-.16)),far(u),.02+.022*s.b,tone(i),power*s.k*sin(u*PI),PIPE.streak,i)}
}
/** Lightning between points on the ground. */
const current=(tone:Vec3,n:number,power:number):Scene=>s=>{
  if(s.still)return
  for(let i=0;i<n;i++){const beat=s.time*.7+i/n,u=fract(beat),m=floor(beat)*3+i;if(u>.22||s.low<.1)continue;const p=(q:number):Vec3=>[s.foot[0]+cos(m*2.4+q)*s.r*1.15,s.foot[1]+.1,s.foot[2]+sin(m*2.4+q)*s.r*1.15];s.v.bolt(p(0),p(1.1),.025+.008*s.b,tone,m,power*s.k*(1-u/.22)*s.low);s.v.card(p(0),.5*s.b,tone,.5*power*s.k*(1-u/.22),CARD.glow,{flat:true})}
}
/** Space that stands open behind it, now and then. */
const wound=(tone:Vec3,size:number,spin:number):Scene=>s=>s.v.wound(add(behind(s,1.25),[0,.25*s.b,0]),s.b*size,tone,max(0,(s.k-.3)/.7),{spin:spin+.25*sin(s.seed),seed:s.seed%30,alpha:.95,floor:[s.foot[1],.6*s.b]})

const pale:Vec3=[.86,.93,1],storm=(k:number):Scene=>clouds([.045,.055,.11],[.1,.32,.8],k,{bolt:[.5,.84,1],bolts:4,pace:.5,strikes:true})
const night:Vec3=[.05,.04,.16],distortion=all(clouds([.05,.02,.075],[.42,.04,.2],.78,{bolt:[.9,.16,.32],bolts:1,pace:.22}),wound([.9,.2,.42],1.15,.9))
const mind=(dark:Vec3,ember:Vec3,bolt:Vec3,k:number):Scene=>clouds(dark,ember,k,{bolt,bolts:2,pace:.35,count:10,wide:1.15})
/**
 * The great things that the stories tell of each legend, on the scale of the sky and the land. `presence.ts` draws the quiet details near the body.
 * Those that are not listed have theirs there already.
 */
export const SPECTACLES:Partial<Record<Slot,Scene>>={
  // Time stands before it like a clock, and moments break off and hang in the air.
  'Dialga':all(sign(CARD.clock,[.55,.85,1],1.9,.6,0,.5),sign(CARD.shatter,[.7,.9,1],2.1,.42,0,.9)),
  'Dialga Origin':all(sign(CARD.clock,[.55,.85,1],2.1,.65,0,.5),sign(CARD.clock,GOLD,1.35,.5,.4,.12),sign(CARD.shatter,[.7,.9,1],2.4,.5,0,.95)),
  'Palkia':wound([1,.6,.9],1.5,.65),
  'Palkia Origin':all(wound([1,.6,.92],1.7,.65),sign(CARD.shatter,[1,.82,.96],2.3,.4,0,.9)),
  'Giratina':distortion,'Giratina Origin':distortion,
  // The sky opens above the one who made it.
  'Arceus':all(halo(GOLD,WHITE,20,1.45,.85),shafts(()=>GOLD,4,.42)),
  // The one that pulled the continents wakes, and the ground lights up under it.
  'Regigigas':all(eruption([1,.82,.4],0,.7),shafts(()=>[1,.9,.6],3,.3)),
  'Heatran':all(eruption([1,.42,.1],6,.9),clouds([.12,.07,.055],[1,.34,.08],.5,{count:9,lift:.75})),
  // The night on New Island: a storm that was made by thought.
  'Mewtwo':mind([.12,.08,.24],[.5,.26,.95],[.82,.6,1],.62),
  'Mega Mewtwo X':mind([.06,.08,.22],[.2,.32,1],[.5,.72,1],.68),
  'Mega Mewtwo Y':mind([.2,.07,.2],[.95,.28,.72],[1,.66,.92],.62),
  // Its wings raise a storm that lasts for forty days.
  'Lugia':all(clouds([.34,.41,.54],[.5,.74,.98],.62,{bolt:[.88,.96,1],bolts:2,pace:.24,lift:.35,wide:1.12}),s=>{if(s.low>.05)s.v.pipe(s.foot,add(s.at,[0,.2*s.b,0]),s.b*1.05,[.66,.88,1],.34*s.k*s.low,PIPE.funnel,s.seed)}),
  'Ho-Oh':all(clouds([1,.84,.6],[1,.55,.25],.42,{count:10}),halo([1,.75,.35],WHITE,14,1.3,.5,false),shafts(i=>hue(i/7),7,.36)),
  // The heat of the sun below it, and the smoke of new land.
  'Groudon':all(eruption([1,.46,.14],4,.75),shafts(()=>[1,.86,.5],4,.4)),
  'Primal Groudon':all(eruption([1,.36,.08],8,1),clouds([.13,.055,.04],[1,.3,.06],.66,{count:12,lift:.3}),shafts(()=>[1,.7,.3],3,.34)),
  // It fills the sea with rain.
  'Kyogre':all(clouds([.2,.26,.36],[.24,.46,.78],.62,{bolt:[.8,.92,1],bolts:1,pace:.2,lift:1.35,wide:.95}),rain(16,.8)),
  'Primal Kyogre':all(clouds([.1,.14,.25],[.16,.42,.95],.8,{bolt:[.6,.86,1],bolts:3,pace:.36,lift:1.3,wide:1.05}),rain(26,1)),
  // It lives above the clouds, and they part around it.
  'Rayquaza':clouds([.84,.94,.92],[.45,.95,.66],.42,{count:13,lift:-.2,wide:1.8}),
  'Mega Rayquaza':all(clouds([.34,.46,.42],[.3,.95,.5],.6,{bolt:[.6,1,.7],bolts:3,pace:.4,wide:1.5}),halo([.45,1,.6],GOLD,12,1.2,.5,false)),
  // The fire that burns the world down for the truth, and the lightning for an ideal.
  'Reshiram':all(clouds([1,.88,.78],[1,.42,.14],.46,{count:11}),halo([1,.72,.4],WHITE,12,1.25,.45,false),eruption([1,.55,.22],5,.6)),
  'Zekrom':all(storm(.86),current([.55,.88,1],3,.9)),
  'Kyurem':all(clouds([.78,.88,.97],[.55,.8,1],.44,{count:10}),blizzard(ICE,.85)),
  'White Kyurem':all(blizzard(ICE,.75,18),clouds([.94,.9,.88],[1,.5,.2],.44,{count:10}),eruption([1,.55,.25],4,.5)),
  'Black Kyurem':all(blizzard(ICE,.75,16),storm(.7)),
  // Life in all colours, and the end of it.
  'Xerneas':all(shafts(i=>hue(i/8),8,.44),halo([.72,1,.8],WHITE,14,1.35,.45,false)),
  'Yveltal':all(clouds([.1,.018,.03],[.8,.035,.1],.84,{count:15}),devour(i=>i%3?[1,.14,.22]:[.45,.03,.08],12,.9)),
  'Zygarde Complete':all(sign(CARD.hex,[.42,1,.4],1.75,.27),shafts(()=>[.5,1,.45],4,.36)),
  'Mega Zygarde':all(sign(CARD.hex,[.42,1,.4],2,.3),halo([.5,1,.45],GOLD,12,1.5,.5),shafts(()=>[.5,1,.45],5,.4)),
  // The djinn's largest ring stands open behind it.
  'Hoopa':all(clouds([.1,.035,.12],[.65,.2,.6],.5,{count:9}),s=>{const c=behind(s,1.3),q=s.b*1.35*(.35+.65*s.k);s.v.card(c,q*.92,[.72,.36,.95],.95*s.k,CARD.portal,{spin:s.time*.3,floor:sunk(s)});s.v.card(c,q*1.1,GOLD,s.k,CARD.ring,{floor:sunk(s)})}),
  'Solgaleo':all(halo([1,.76,.32],WHITE,22,1.4,.85),shafts(()=>[1,.86,.5],4,.42)),
  'Lunala':all(clouds(night,[.32,.22,.85],.74,{count:13}),s=>{const c=add(behind(s,1.6),[0,.45*s.b,0]);s.v.card(c,1.6*s.b,[.72,.68,1],.5*s.k,CARD.glow);s.v.ball(c,.62*s.b,[.95,.93,1],.8*s.k,BALL.orb);s.v.card(c,.95*s.b,[.8,.76,1],.6*s.k,CARD.ring)}),
  // It has lost its light and takes that of others.
  'Necrozma':all(clouds([.02,.02,.045],[.26,.28,.5],.72,{count:12}),devour(i=>i%4?WHITE:hue(i/10),14,.85)),
  'Necrozma Dusk Mane':all(clouds([.03,.025,.045],[1,.45,.1],.62,{count:11}),devour(()=>[1,.76,.36],12,.85)),
  'Necrozma Dawn Wings':all(clouds([.025,.03,.07],[.4,.4,1],.62,{count:11}),devour(()=>[.76,.76,1],12,.85)),
  'Ultra Necrozma':all(halo([1,.9,.55],WHITE,26,1.55,1),s=>{for(let i=0;i<10;i++){const a=i/10*PI*2-s.time*.07,d=s.b*(2.2+.3*sin(s.time*.6+i));s.v.pipe(s.at,orbit(s,d,a,s.b*.9*sin(i*2.3)),.05*s.b,hue(i/10),.5*s.k,PIPE.prism,i)}}),
  // The sword and the shield that once saved Galar.
  'Zacian':all(sign(CARD.blade,[.6,.88,1],1.75,.6,1.2),halo([.6,.86,1],GOLD,12,1.3,.45,false),shafts(()=>[.7,.9,1],3,.32)),
  'Zamazenta':all(sign(CARD.shield,[1,.5,.36],1.6,.4),halo([1,.62,.42],GOLD,12,1.45,.45,false),shafts(()=>[1,.82,.6],3,.32)),
  'Calyrex Ice Rider':blizzard(pale,.7,18),
  'Calyrex Shadow Rider':all(clouds([.08,.045,.17],[.42,.18,.9],.62,{count:11}),devour(i=>i%2?[.7,.42,1]:[.5,.7,1],8,.55)),
  // The first sun and the last lightning.
  'Koraidon':shafts(()=>[1,.78,.42],4,.4),
  'Koraidon Apex Build':all(shafts(()=>[1,.78,.42],5,.42),halo([1,.55,.25],GOLD,12,1.35,.5)),
  'Miraidon':current([.7,.6,1],3,.8),
  'Miraidon Ultimate Mode':all(current([.72,.62,1],5,.95),sign(CARD.hex,[.6,.48,1],1.6,.2)),
}
