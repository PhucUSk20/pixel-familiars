import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,Vfx,add,mix} from './vfx'
import {thunderhead} from './thunderhead'
import {SPECTACLES} from './spectacle'
import type {Creature,World} from './world'

const {sin,cos,PI,min,max,floor,hypot,exp,abs}=Math
const clamp=(v:number)=>max(0,min(1,v))
const ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const fract=(v:number)=>v-floor(v)
const hue=(h:number):Vec3=>[0,.33,.67].map(o=>.58+.42*cos(PI*2*(h+o))) as Vec3
/** A fixed random number for this index. */
const roll=(i:number)=>fract(sin(i*127.1+11.7)*43758.5453)
const WHITE:Vec3=[1,1,1]

/** What grows, freezes or burns where a pet has been. */
type Growth='flower'|'fern'|'frost'|'ember'|'wither'|'crystal'
type Print={kind:Growth;at:Vec3;t:number;life:number;size:number;seed:number;color:Vec3}
type Brush={
  vfx:Vfx;time:number;dt:number;pet:Creature
  /** The middle of the body, and the ground below it. */
  at:Vec3;foot:Vec3
  /** Half the size of the body, the reach of its ground, and its strength, 0..1. */
  b:number;r:number;on:number
  /** 1 near the ground, 0 high above it. */
  low:number;wet:boolean;seed:number
  /** The viewer asked for less motion. */
  still:boolean
  /** Strength that does not fade in a fight. */
  stay:number
  /** One slow breath, 0..1. */
  breath:number
  /** Now and then: true about `rate` times a second. */
  often(rate:number):boolean
  /** A mote of light that drifts. Speeds are in units per second. */
  mote(at:Vec3,v:Vec3,color:Vec3,size:number,life:number,gravity?:number):void
  random():number
}
type Nature={
  /** The light it throws on its surroundings. */
  light:Vec3
  grows?:{kinds:Growth[];colors:Vec3[];life:number;size:number}
  draw(c:Brush):void
}

// ---- Brushes ----
/** Light or shade that soaks the ground around it. */
const soak=(c:Brush,color:Vec3,alpha:number,size=1)=>{
  if(c.low<.02)return
  if(!c.wet)c.vfx.card(c.foot,c.r*1.5*size,color,alpha*c.on*c.low,CARD.patch,{flat:true,seed:c.seed})
}
const pool=(c:Brush,color:Vec3,alpha:number,size=1)=>{if(c.low>.02)c.vfx.card(c.foot,c.r*2*size,color,alpha*(.8+.2*c.breath)*c.on*c.low,CARD.glow,{flat:true})}
/** Rings that spread without haste. */
const ripples=(c:Brush,color:Vec3,alpha:number,n=2,pace=.13,size=1)=>{
  if(c.low<.02)return
  for(let i=0;i<n;i++){const s=fract(c.time*pace+i/n);c.vfx.card(c.foot,c.r*(.5+1.7*s)*size,color,alpha*sin(s*PI)*c.on*c.low,CARD.ring,{flat:true})}
}
/** Motes that rise from the ground around it. */
const rise=(c:Brush,color:Vec3|((i:number)=>Vec3),rate:number,size=.07,speed=.34,life=3)=>{
  if(!c.often(rate))return
  const a=c.random()*PI*2,r=c.r*(.5+.8*c.random()),low=c.low>.3?c.foot[1]+.1:c.at[1]-c.b*.9
  c.mote([c.at[0]+cos(a)*r,low+c.random()*.4,c.at[2]+sin(a)*r],[(c.random()-.5)*.16,speed*(.7+.6*c.random()),(c.random()-.5)*.16],typeof color==='function'?color(c.random()):color,size,life)
}
/** Light that it draws in from around. */
const drawIn=(c:Brush,color:Vec3|(()=>Vec3),rate:number,size=.075,from:'ground'|'air'='air')=>{
  if(!c.often(rate))return
  const a=c.random()*PI*2,r=c.r*1.7+c.b*.7,y=from==='ground'?c.foot[1]+.12:c.at[1]+(c.random()-.35)*c.b*1.7,life=2.6
  const start:Vec3=[c.at[0]+cos(a)*r,y,c.at[2]+sin(a)*r]
  c.mote(start,add(c.at,start,-1).map(v=>v/life*.86) as Vec3,typeof color==='function'?color():color,size,life)
}
/** Something light that sinks through the air: feathers, petals, snow. */
const sink=(c:Brush,n:number,style:number,color:(i:number)=>Vec3,size:number,alpha=.85,pace=.075)=>{
  for(let i=0;i<n;i++){
    const t=fract(c.time*pace*(.8+.4*roll(i+c.seed))+roll(i*3+c.seed)),a=i*2.4+c.seed+t*1.3,r=c.r*(.55+.75*roll(i+7)),sway=sin(c.time*.8+i*2.1)
    const top=c.at[1]+c.b*1.15,down=max(c.foot[1]+.1,c.at[1]-c.b*1.4)
    c.vfx.card([c.at[0]+cos(a)*r+sway*.18,top+(down-top)*t,c.at[2]+sin(a)*r],size,color(i),alpha*c.on*sin(t*PI)**.6,style,{spin:sway*.7+i})
  }
}
const circle=(c:Brush,r:number,a:number,h=0,tilt=0):Vec3=>[c.at[0]+cos(a)*r,c.at[1]+h+sin(a)*r*tilt,c.at[2]+sin(a)*r]
/** Stones that forget their weight. */
const stones=(c:Brush,n:number,color:Vec3,size:number,high=1,pace=.16)=>{
  for(let i=0;i<n;i++){
    const a=i*2.4+c.seed+c.time*pace*(i%2?1:.7),r=c.r*(.85+.4*roll(i)),y=max(c.foot[1]+.15,c.at[1]-c.b*.85)+c.b*high*(.25+.75*roll(i+5))+.12*sin(c.time*.7+i*1.9),s=size*(.6+.7*roll(i+9))
    c.vfx.gem([c.at[0]+cos(a)*r,y,c.at[2]+sin(a)*r],[sin(i+c.time*.2),.8,cos(i*2+c.time*.17)],s,s*.42,color,.04,c.on)
  }
}
/** Wind that can be seen: thin lines that circle slowly. */
const wind=(c:Brush,color:Vec3,alpha:number,n=3,pace=.5,size=1)=>{
  for(let i=0;i<n;i++){
    const a=c.time*pace*(i%2?.8:1)+i*2.1+c.seed,r=(c.r*.9+c.b*.45)*size*(.85+.2*i/n),h=c.b*(.9*(i+.5)/n-.35),show=alpha*(.45+.55*sin(c.time*.4+i*2)**2)*c.on
    for(let j=0;j<6;j++)c.vfx.pipe(circle(c,r,a+j*.17,h+j*.02),circle(c,r,a+j*.17+.175,h+j*.02+.02),.012+.005*j,color,show*(j+1)/6,PIPE.streak)
  }
}
/** Fog that lies on the ground or hangs around a body. */
const fog=(c:Brush,color:Vec3,alpha:number,n=5,high=0,size=1)=>{
  for(let i=0;i<n;i++){
    const a=i*2.4+c.seed+c.time*.045,r=c.r*(.5+.75*roll(i)),y=high?c.at[1]+c.b*high*(roll(i+3)-.3):c.foot[1]+.22+.2*roll(i+3)
    c.vfx.card([c.at[0]+cos(a)*r,y,c.at[2]+sin(a)*r],(.55+.35*roll(i+6))*max(.8,c.r*.62)*size,color,alpha*(.6+.4*sin(c.time*.35+i*1.7))*c.on*(high?1:c.low),CARD.mist,{seed:i+c.seed,wide:1.5})
  }
}
/** Twinkles that hang in the air. */
const glints=(c:Brush,n:number,color:(i:number)=>Vec3,size=.1,alpha=.9)=>{
  for(let i=0;i<n;i++){
    const blink=max(0,sin(c.time*(.55+.35*roll(i))+i*2.3))**3
    c.vfx.card(circle(c,(c.r+c.b*.35)*(.6+.65*roll(i+2)),i*2.4+c.seed+c.time*.06,c.b*(1.7*roll(i+4)-.7)),size*(.7+.6*roll(i+8)),color(i),alpha*blink*c.on,CARD.star)
  }
}
/** Six-sided cells that light up on the ground, one after the other. */
const cells=(c:Brush,n:number,color:(i:number)=>Vec3,alpha:number,inward=false)=>{
  if(c.low<.02)return
  for(let i=0;i<n;i++){
    const t=fract(c.time*(inward?.085:.11)+roll(i+c.seed)),a=i*2.4+c.seed,r=c.r*(inward?1.9*(1-ramp(t,0,.95))+.2:.4+1.2*roll(i+3))
    c.vfx.card([c.foot[0]+cos(a)*r,c.foot[1]+.02,c.foot[2]+sin(a)*r],(.13+.09*roll(i+6))*max(1,c.r*.55),color(i),alpha*sin(t*PI)*c.on*c.low,CARD.hex,{flat:true,spin:a})
  }
}
/** Curtains of northern light. */
const aurora=(c:Brush,colors:Vec3[],alpha:number)=>{
  for(const [i,color] of colors.entries()){
    const a=c.time*.07+i*2.1+c.seed,p=circle(c,c.r*1.05,a,c.b*.35)
    c.vfx.card(p,c.b*1.35,color,alpha*(.55+.45*sin(c.time*.5+i*1.9))*c.on,CARD.veil,{seed:i*3+c.seed,wide:.95})
  }
}
/** The two strands of a gene. */
const helix=(c:Brush,a:Vec3,b:Vec3,pace:number,width=1)=>{
  for(let i=0;i<9;i++)for(const side of [0,1]){
    const y=(i/8-.5)*c.b*2.1,turn=i*.62+c.time*pace+side*PI
    c.vfx.card(circle(c,c.r*.95*width,turn,y),.07+.02*c.b,side?a:b,.62*c.on*sin((i+.6)/9.2*PI),CARD.glow)
  }
}
const bubbles=(c:Brush,n:number,color:Vec3,size:number,alpha:number,style=BALL.shell)=>{
  for(let i=0;i<n;i++){
    const t=fract(c.time*.06*(.8+.4*roll(i))+roll(i+c.seed)),a=i*2.4+c.seed+c.time*.1,base=max(c.foot[1]+.2,c.at[1]-c.b)
    c.vfx.ball([c.at[0]+cos(a)*c.r*(.8+.45*roll(i+2)),base+t*c.b*1.9,c.at[2]+sin(a)*c.r*(.8+.45*roll(i+2))],size*(.6+.7*roll(i+5)),color,alpha*sin(t*PI)*c.on,style,1,i)
  }
}

const gold:Vec3=[1,.84,.42],ice:Vec3=[.68,.9,1],grass:Vec3=[.42,.78,.36],blaze:Vec3=[1,.5,.16]
const petals:Vec3[]=[[1,.7,.84],[1,.86,.45],[.72,.72,1],[1,1,1],[1,.55,.55],[.6,.88,1]]
/** The colours of the plates, one for each type. */
const PLATES:Vec3[]=[[1,.45,.2],[.3,.6,1],[1,.86,.25],[.45,.85,.35],[.6,.92,1],[.85,.3,.25],[.7,.4,.85],[.85,.68,.35],[.6,.72,1],[1,.42,.7],[.66,.76,.2],[.72,.62,.36],[.5,.4,.72],[.42,.4,1],[.42,.36,.36],[.7,.76,.84],[1,.68,.88]]

const mewtwo=(tint:Vec3,n:number,high:number):Nature['draw']=>c=>{
  // Its mind never rests: pebbles hang around it, and thought spreads over the ground.
  stones(c,n,[.5,.46,.58],.17+.03*c.b,high);ripples(c,tint,.34,2,.1);pool(c,tint,.26);rise(c,tint,2.2,.06,.25)
  c.vfx.ball(c.at,c.b*1.3,tint,.2*(.5+.5*c.breath)*c.on,BALL.dome)
}
const groudon=(primal:boolean):Nature['draw']=>c=>{
  // The land wakes under it: dry earth, and light from below in the cracks.
  soak(c,[.42,.26,.15],.5,1.1)
  if(!c.wet&&c.low>.02)c.vfx.card(add(c.foot,[0,.03,0]),c.r*(primal?1.75:1.4),primal?[1,.42,.1]:[1,.55,.2],(primal?.75:.42)*(.55+.45*c.breath)*c.on,CARD.crack,{flat:true,t:1,seed:3})
  else ripples(c,[1,.75,.5],.3)
  rise(c,[.8,.62,.42],2.5,.07,.2,2.6)
  if(primal){rise(c,blaze,4,.075,.5);pool(c,blaze,.3);bubbles(c,4,[1,.45,.12],.13,.8,BALL.orb)}
}
const kyogre=(primal:boolean):Nature['draw']=>c=>{
  // The sea follows it. Drops leave the surface and hang in the air.
  ripples(c,[.7,.92,1],.5,3,.1,1.15);pool(c,[.2,.5,1],.3);bubbles(c,primal?9:6,[.55,.82,1],.13+.02*c.b,.55,BALL.orb);rise(c,[.75,.93,1],2.5,.06,.4,2.4)
  if(primal)for(let i=0;i<16;i++){const a=i/16*PI*2+c.time*.12,w=(k:number)=>circle(c,c.r*1.15,a+k,-c.b*.1+.16*sin(a*3+c.time*.6));c.vfx.pipe(w(0),w(.41),.07,[.35,.7,1],.34*c.on,PIPE.water,i)}
}
const rayquaza=(mega:boolean):Nature['draw']=>c=>{
  // Wind and the green light of the upper air run along its body.
  const {serpent}=c.pet
  if(serpent)for(let i=0;i<9;i++){const t=fract(i/9+c.time*.03),p=serpent.at(t);c.vfx.card(p,.42+.04*c.b,i%3?[.35,1,.6]:[1,.9,.4],.3*sin(t*PI)*c.on,CARD.glow)}
  wind(c,mega?[1,.92,.6]:[.75,1,.86],.42,mega?4:3,.34,.8);fog(c,[.93,.97,1],.2,4,.7,.8)
  if(mega)glints(c,7,()=>[1,.9,.5],.16)
}
const eon=(color:Vec3):Nature['draw']=>c=>{
  // Glassy down bends the light around them.
  c.vfx.ball(c.at,c.b*1.1,color,.24*(.35+.65*c.breath)*c.on,BALL.prism,.62);sink(c,5,CARD.feather,()=>mix(color,WHITE,.45),.13);glints(c,5,i=>i%2?color:WHITE,.12)
}
const kyurem=(ember?:Vec3):Nature['draw']=>c=>{
  // Cold leaks out of the empty shell.
  soak(c,[.8,.93,1],.42,1.1);fog(c,[.86,.95,1],.27,6);sink(c,7,CARD.flake,()=>[.9,.98,1],.1,.8,.05)
  for(let i=0;i<5&&c.low>.3&&!c.wet;i++){const a=i*1.257+c.seed,s=.3+.35*roll(i);c.vfx.gem([c.foot[0]+cos(a)*c.r*1.15,c.foot[1]-.04,c.foot[2]+sin(a)*c.r*1.15],[cos(a)*.45,1,sin(a)*.45],s*(.8+.1*c.b),s*.24,ice,.28,.9*c.on)}
  if(ember)rise(c,ember,3,.07,.4)
}
const zygarde=(mega:boolean):Nature['draw']=>c=>{
  // Cells come home to it from all around.
  cells(c,mega?14:10,i=>mega&&i%5===0?[1,.4,.35]:mega&&i%5===1?[.4,.7,1]:[.4,1,.35],.75,true);pool(c,[.3,.9,.3],.2);rise(c,[.5,1,.45],2,.06)
  if(mega)ripples(c,[.6,1,.5],.4,2,.09,1.2)
}
const necrozma=(food:Vec3|undefined):Nature['draw']=>c=>{
  // It has lost its light, so it takes all that is near.
  drawIn(c,food??WHITE,4.5,.08);soak(c,[.05,.05,.1],.32)
  for(let i=0;i<5;i++)c.vfx.ball(circle(c,c.r*1.15,i*1.257+c.time*.1+c.seed,c.b*(.8*roll(i)-.2)),.13+.05*roll(i+3),food??[.8,.85,1],.5*c.on,BALL.prism,1,i)
}
const deoxys=(curtains:Vec3[],a:Vec3,b:Vec3,pace:number,more?:Nature['draw']):Nature['draw']=>c=>{
  // Northern lights appear wherever it comes down.
  aurora(c,curtains,.42);helix(c,a,b,pace);more?.(c)
}
const eternatus=(max:boolean):Nature['draw']=>c=>{
  // The core in its chest drinks the energy of the land.
  drawIn(c,[1,.3,.55],max?7:4.5,.09,'ground');soak(c,[.28,.05,.22],.34)
  // At its full power it hides in black clouds, and they never stop flashing red.
  thunderhead(c.vfx,{at:c.at,b:c.pet.length*c.pet.swell*.4,time:c.time,k:c.stay*(max?1:.62),bolts:max?5:2,seed:c.seed,foot:c.foot,still:c.still})
  if(!max)fog(c,[.55,.12,.38],.24,5,.5)
}

/** Crystals of the area below the crater stand around it, and a light of every type goes round. */
const tera=(full:number)=>(c:Brush)=>{
  pool(c,[.5,.9,.95],.3);ripples(c,[.7,.98,1],.3,2,.09,1.1)
  const n=Math.round(18*full)
  for(let i=0;i<n;i++){const a=i/n*PI*2+c.time*.12,p=circle(c,c.r*1.15,a,0);p[1]=c.foot[1]+.18+.16*c.b+.08*sin(c.time*.8+i*1.3);c.vfx.gem(p,[0,1,0],.16+.05*c.b,.05+.018*c.b,[.62+.38*cos(i/n*PI*2),.62+.38*cos(i/n*PI*2+2.1),.62+.38*cos(i/n*PI*2+4.2)],.7,.85*c.on)}
  sink(c,6,CARD.star,i=>i%2?[.75,1,.95]:[1,.95,.75],.09,.7)
}
const koraidon=(c:Brush)=>{
    // The pulse of an ancient sun beats in the ground, and old ferns answer it.
    ripples(c,[1,.62,.3],.42,2,.12,1.2);pool(c,[1,.6,.28],.36);sink(c,5,CARD.feather,i=>i%2?[1,.45,.25]:[.95,.8,.5],.15);rise(c,[1,.72,.35],3,.065,.35)}
const miraidon=(c:Brush)=>{
    // The ground becomes a field of current from a time that has not come yet.
    cells(c,12,i=>i%3?[.58,.42,1]:[1,.92,.4],.8);pool(c,[.45,.35,1],.28)
    for(let i=0;i<8;i++){const t=fract(c.time*.13+i/8),a=i*2.4+c.seed;c.vfx.card([c.at[0]+cos(a)*c.r,c.foot[1]+.1+t*c.b*1.6,c.at[2]+sin(a)*c.r],.055+.01*c.b,i%3?[.65,.55,1]:[1,.92,.45],.85*sin(t*PI)*c.on,CARD.plate)}}
/** What surrounds each legend, taken from its story. Slow and quiet: moves are the loud part. */
export const NATURES:Record<Slot,Nature>={
  'Dialga':{light:[.35,.7,1],draw(c){
    // Time hesitates near it: motes rise, stop, and go back the way they came.
    if(c.low>.02)c.vfx.card(c.foot,c.r*1.45,[.5,.82,1],.4*c.on*c.low,CARD.clock,{flat:true,t:.16})
    for(let i=0;i<12;i++){const t=fract(c.time*.09+i/12),y=t<.42?ramp(t,0,.42):t<.62?1:1-ramp(t,.62,1),a=i*2.4+y*.8;c.vfx.card([c.at[0]+cos(a)*c.r*(.75+.4*roll(i)),c.foot[1]+.15+y*c.b*(.7+.9*roll(i+4)),c.at[2]+sin(a)*c.r*(.75+.4*roll(i))],.1,[.6,.9,1],.85*c.on*(t<.42||t>.62?.7:1),CARD.star)}
    pool(c,[.25,.55,1],.22)}},
  'Dialga Origin':{light:[.35,.7,1],draw(c){
    if(c.low>.02)for(const [i,s] of [1.7,1.05].entries())c.vfx.card(add(c.foot,[0,.03*i,0]),c.r*s,i?[1,.86,.5]:[.45,.8,1],.42*c.on*c.low,CARD.clock,{flat:true,t:i?.3:.1})
    for(let i=0;i<16;i++){const t=fract(c.time*.09+i/16),y=t<.42?ramp(t,0,.42):t<.62?1:1-ramp(t,.62,1),a=i*2.4-y*.8;c.vfx.card([c.at[0]+cos(a)*c.r*(.75+.5*roll(i)),c.foot[1]+.15+y*c.b*(.7+1.1*roll(i+4)),c.at[2]+sin(a)*c.r*(.75+.5*roll(i))],.12,i%4?[.6,.9,1]:gold,.85*c.on,CARD.star)}
    pool(c,[.25,.55,1],.28)}},
  'Palkia':{light:[1,.6,.9],draw(c){
    // Space ripples, and pearls of it drift by. Now and then a window opens to somewhere else.
    ripples(c,[1,.72,.93],.42,3,.09);bubbles(c,6,[1,.66,.92],.2+.02*c.b,.6);pool(c,[.9,.4,.8],.2)
    const turn=floor((c.time*.23+c.seed)/(PI*2)),gate=max(0,sin(c.time*.23+c.seed))**5;if(gate>.03)c.vfx.wound(circle(c,c.r*1.5,c.seed+turn*2.1,c.b*.4),c.b*.75,[1,.6,.9],gate,{seed:c.seed+turn%30,spin:.5+turn,alpha:.95*c.on,floor:[c.foot[1],.5*c.b]})}},
  'Palkia Origin':{light:[1,.6,.9],draw(c){
    ripples(c,[1,.72,.93],.5,4,.08,1.2);bubbles(c,9,[1,.66,.92],.24+.02*c.b,.62);pool(c,[.9,.4,.8],.26)
    for(let i=0;i<2;i++){const gate=max(0,sin(c.time*.2+c.seed+i*PI))**5;if(gate>.03)c.vfx.wound(circle(c,c.r*1.45,c.seed+i*2.6,c.b*.45),c.b*.8,[1,.6,.9],gate,{seed:i*7,spin:.5+i,alpha:.95*c.on,floor:[c.foot[1],.5*c.b]})}}},
  'Giratina':{light:[.5,.2,.45],draw(c){
    // The Distortion World shows through: shadow on the ground, and stones that fall upwards.
    soak(c,[.09,.03,.14],.62,1.15);stones(c,6,[.32,.26,.38],.24,1.7,.07);fog(c,[.2,.08,.28],.26,4)
    if(c.low>.3)for(let i=0;i<3;i++){const a=i*2.1+c.seed+c.time*.05;c.vfx.tendril([c.foot[0]+cos(a)*c.r*.9,c.foot[1],c.foot[2]+sin(a)*c.r*.9],[c.foot[0]+cos(a+.5)*c.r*1.3,c.foot[1]+c.b*(.7+.2*sin(c.time*.5+i)),c.foot[2]+sin(a+.5)*c.r*1.3],.1+.02*c.b,[.45,.12,.4],.5*c.on,PIPE.dark,i,.16)}}},
  'Giratina Origin':{light:[.6,.15,.3],draw(c){
    stones(c,9,[.32,.26,.38],.3,2,.06);fog(c,[.22,.06,.24],.28,6,.9,1.1);glints(c,5,()=>[1,.3,.4],.13,.8);soak(c,[.09,.03,.14],.5,1.2)}},
  'Arceus':{light:[1,.86,.55],draw(c){
    // The seventeen plates, each with the colour of its type, circle the one that shaped all.
    for(const [i,color] of PLATES.entries()){const a=i/PLATES.length*PI*2+c.time*.13;c.vfx.card(circle(c,c.r*1.35+c.b*.35,a,c.b*.25+.12*sin(c.time*.5+i*1.1),.16),.17+.05*c.b,color,c.on,CARD.plate,{normal:[cos(a),.15,sin(a)]})}
    pool(c,gold,.34);ripples(c,gold,.3,1,.07,1.3);rise(c,[1,.93,.7],2.5,.06,.24)}},
  'Regigigas':{light:[.9,.85,.5],grows:{kinds:['fern'],colors:[grass],life:13,size:.34},draw(c){
    // The ground remembers the hands that moved it, and seven lights wake one after another.
    stones(c,6,[.55,.52,.45],.3,.35,.05)
    if(c.low>.02)for(let i=0;i<7;i++){const a=i/7*PI*2,p:Vec3=[c.foot[0]+cos(a)*c.r*1.25,c.foot[1]+.05,c.foot[2]+sin(a)*c.r*1.25];c.vfx.card(p,.2+.03*c.b,i%2?[1,.75,.35]:[.5,.9,1],(.2+.75*max(0,sin(c.time*.7-i*.8))**4)*c.on*c.low,CARD.glow,{flat:true})}
    soak(c,[.3,.4,.2],.3)}},
  'Heatran':{light:[1,.45,.15],grows:{kinds:['ember'],colors:[blaze],life:8,size:.42},draw(c){
    // Its blood boils like magma: hot feet, and steam from its back.
    soak(c,[.24,.12,.08],.5,.9);pool(c,blaze,.36,.8);rise(c,blaze,3.5,.07,.45);fog(c,[.8,.78,.76],.17,3,.9,.7)}},
  'Mewtwo':{light:[.7,.5,1],draw:mewtwo([.74,.56,1],6,1.1)},
  'Mega Mewtwo X':{light:[.4,.5,1],draw(c){mewtwo([.42,.52,1],7,.6)(c);for(let i=0;i<4;i++){const a=i*PI/2+c.time*.25;c.vfx.pipe(circle(c,c.r*1.1,a,-c.b*.8),circle(c,c.r*1.1,a,-c.b*.8+.4+.1*sin(c.time+i)),.1,[.4,.55,1],.4*c.on,PIPE.fire,i)}}},
  'Mega Mewtwo Y':{light:[1,.5,.85],draw(c){mewtwo([1,.55,.88],9,1.9)(c);glints(c,5,()=>[1,.75,.95],.12)}},
  'Lugia':{light:[.6,.82,1],draw(c){
    // It holds back the storm in its wings. Around it the air only sighs, and silver feathers come down.
    wind(c,[.86,.95,1],.42,4,.3);sink(c,6,CARD.feather,()=>[.92,.96,1],.17);ripples(c,[.8,.95,1],.42,3,.08,1.2);bubbles(c,4,[.6,.85,1],.13,.5,BALL.orb)}},
  'Ho-Oh':{light:[1,.75,.4],grows:{kinds:['flower','fern'],colors:[...petals],life:14,size:.3},draw(c){
    // A rainbow streams from its wings, and life returns where its ashes fall.
    const back=c.pet.yaw+PI
    for(let i=0;i<7;i++)for(let j=0;j<4;j++){const x=(i-3)*.17,d=c.b*(.7+.42*j),wave=.16*sin(c.time*.8-j*.7);const p=(k:number):Vec3=>[c.at[0]+sin(back)*(d+k)+cos(back)*x,c.at[1]-.12*j+wave,c.at[2]+cos(back)*(d+k)-sin(back)*x];c.vfx.pipe(p(0),p(c.b*.46),.085,hue(i/7),.3*(1-j*.22)*c.on,PIPE.beam,i)}
    sink(c,5,CARD.feather,i=>hue(i*.19),.17);rise(c,()=>gold,3,.065,.25)}},
  'Groudon':{light:[1,.6,.3],draw:groudon(false)},
  'Primal Groudon':{light:[1,.45,.12],grows:{kinds:['ember'],colors:[blaze],life:9,size:.6},draw:groudon(true)},
  'Kyogre':{light:[.3,.6,1],draw:kyogre(false)},
  'Primal Kyogre':{light:[.3,.65,1],draw:kyogre(true)},
  'Rayquaza':{light:[.4,1,.6],draw:rayquaza(false)},
  'Mega Rayquaza':{light:[.5,1,.55],draw:rayquaza(true)},
  'Mega Latias':{light:[1,.55,.6],draw:eon([1,.42,.48])},
  'Mega Latios':{light:[.5,.65,1],draw(c){
    eon([.4,.58,1])(c)
    // He lets others see what he sees.
    const s=fract(c.time*.12);c.vfx.card(add(c.at,[0,c.b*.35,0]),c.b*(.3+.8*s),[.6,.78,1],.28*sin(s*PI)*c.on,CARD.ring)}},
  'Deoxys Normal':{light:[.45,.9,.75],draw:deoxys([[.35,1,.7],[.6,.45,1],[1,.5,.75]],[1,.5,.4],[.4,.85,1],.5)},
  'Deoxys Attack':{light:[1,.5,.4],draw:deoxys([[1,.45,.35],[1,.6,.8],[.7,.35,1]],[1,.4,.25],[1,.75,.4],.8)},
  'Deoxys Defense':{light:[.4,1,.6],draw:deoxys([[.35,1,.6],[.4,.9,.9]],[.4,1,.55],[.8,1,.7],.28,c=>c.vfx.ball(c.at,c.b*1.25,[.45,1,.65],.26*(.5+.5*c.breath)*c.on,BALL.cells))},
  'Deoxys Speed':{light:[.45,.8,1],draw:deoxys([[.35,.85,1],[.5,.6,1]],[.4,.9,1],WHITE,1.1,c=>wind(c,[.7,.95,1],.45,4,1.1))},
  'Reshiram':{light:[1,.75,.5],draw(c){
    // White feathers, and the warm draught of the fire in its tail.
    const tail:Vec3=[c.at[0]-sin(c.pet.yaw)*c.b*.9,c.at[1]-c.b*.15,c.at[2]-cos(c.pet.yaw)*c.b*.9]
    c.vfx.card(tail,c.b*.8,[1,.55,.25],.38*(.6+.4*c.breath)*c.on,CARD.glow)
    if(c.often(4.5))c.mote(add(tail,[(c.random()-.5)*.6,(c.random()-.5)*.4,(c.random()-.5)*.6]),[-sin(c.pet.yaw)*.25,.42+.3*c.random(),-cos(c.pet.yaw)*.25],c.random()<.3?[.5,.75,1]:[1,.6,.28],.08,2.6)
    sink(c,6,CARD.feather,()=>[1,.98,.94],.17);pool(c,[1,.62,.32],.26);ripples(c,[1,.8,.6],.24,1,.09)}},
  'Zekrom':{light:[.35,.65,1],draw(c){
    // The dark cloud it hides in, with quiet lightning inside.
    fog(c,[.17,.2,.3],.4,7,.55,1.05);rise(c,[.5,.85,1],3,.065,.3)
    const beat=c.time*.36+c.seed,show=max(0,sin(beat*PI*2))**6;if(show>.05){const a=floor(beat)*2.4;c.vfx.bolt(circle(c,c.r*.9,a,c.b*.5),circle(c,c.r*1.1,a+1.1,-c.b*.3),.022,[.6,.88,1],floor(beat),.55*show*c.on,false)}
    pool(c,[.25,.55,1],.3)}},
  'Kyurem':{light:[.6,.85,1],grows:{kinds:['frost'],colors:[ice],life:10,size:.6},draw:kyurem()},
  'White Kyurem':{light:[.9,.85,.8],grows:{kinds:['frost'],colors:[ice],life:10,size:.6},draw:kyurem([1,.6,.3])},
  'Black Kyurem':{light:[.5,.75,1],grows:{kinds:['frost'],colors:[ice],life:10,size:.6},draw:kyurem([.45,.75,1])},
  'Xerneas':{light:[.75,1,.75],grows:{kinds:['flower','flower','fern'],colors:petals,life:18,size:.36},draw(c){
    // Everlasting life: flowers open around it, and the seven colours of its horns drift up.
    soak(c,[.32,.62,.3],.42,1.2);pool(c,[.6,1,.65],.26);rise(c,h=>hue(floor(h*7)/7),5,.075,.3,3.4);glints(c,6,i=>hue(i/6),.12)}},
  'Yveltal':{light:[1,.2,.25],grows:{kinds:['wither'],colors:[[.32,.28,.28]],life:11,size:.7},draw(c){
    // What lives pales below it. Red light leaves the ground and goes to its wings.
    soak(c,[.17,.13,.14],.55,1.3);drawIn(c,[1,.16,.24],6,.085,'ground');sink(c,4,CARD.feather,i=>i%2?[.75,.08,.16]:[.12,.08,.12],.17);pool(c,[.8,.05,.15],.2)}},
  'Zygarde Complete':{light:[.4,1,.4],draw:zygarde(false)},
  'Mega Zygarde':{light:[.5,1,.45],draw:zygarde(true)},
  'Hoopa':{light:[1,.75,.4],draw(c){
    // Its rings go around it, and in each one lies another place.
    for(let i=0;i<4;i++){const a=i*PI/2+c.time*.16,p=circle(c,c.r*1.15+c.b*.2,a,c.b*(.3*sin(c.time*.4+i*1.7)+.1)),n:Vec3=[cos(a),.2*sin(c.time*.3+i),sin(a)],s=c.b*.2;c.vfx.card(p,s*.86,[.75,.4,.95],.8*c.on,CARD.portal,{normal:n});c.vfx.card(p,s*1.12,gold,.95*c.on,CARD.ring,{normal:n})}
    rise(c,gold,2,.06);pool(c,[.7,.3,.6],.2)}},
  'Solgaleo':{light:[1,.8,.42],draw(c){
    // It carries the day with it.
    c.vfx.card(c.at,c.b*2.1,[1,.76,.36],.24*(.7+.3*c.breath)*c.on,CARD.star,{spin:c.time*.05});pool(c,[1,.76,.38],.5,1.15);ripples(c,gold,.3,1,.08,1.3);rise(c,[1,.86,.5],4,.07,.35)}},
  'Lunala':{light:[.62,.5,1],draw(c){
    // It brings the night along: a dark pool of stars, and a moon that waxes and wanes.
    fog(c,[.12,.09,.3],.34,6,.6,1.15);glints(c,14,i=>i%3?[.85,.85,1]:[1,.9,.6],.1);c.vfx.card(add(c.at,[0,c.b*.95,0]),c.b*.32,[.95,.92,1],.5*(.4+.6*c.breath)*c.on,CARD.blade,{spin:.6});rise(c,[.7,.6,1],2.5,.06,.2)}},
  'Necrozma':{light:[.5,.5,.7],draw:necrozma(undefined)},
  'Necrozma Dusk Mane':{light:[1,.65,.3],draw:necrozma([1,.72,.3])},
  'Necrozma Dawn Wings':{light:[.55,.5,1],draw:necrozma([.66,.6,1])},
  'Ultra Necrozma':{light:[1,.92,.7],draw(c){
    // The light has come back, and it gives it away in every colour.
    for(let i=0;i<9;i++){const a=i/9*PI*2+c.time*.06,d=c.b*(1.15+.2*sin(c.time*.5+i*2));c.vfx.pipe(circle(c,c.r*.4,a,c.b*.1),circle(c,d,a,c.b*(.1+.35*sin(i*2.3))),.06,hue(i/9),.32*c.on,PIPE.streak+TAPER,i)}
    c.vfx.card(c.at,c.b*1.7,[1,.92,.66],.3*(.7+.3*c.breath)*c.on,CARD.glow);glints(c,9,i=>hue(i/9),.15);pool(c,[1,.9,.6],.34)}},
  'Zacian':{light:[.5,.8,1],draw(c){
    // The fog of the Slumbering Weald, and the gleam of a blade in it.
    fog(c,[.84,.92,1],.3,7);glints(c,7,i=>i%2?[.6,.86,1]:[1,.78,.92],.13)
    const a=c.time*.42+c.seed;for(let i=0;i<7;i++)c.vfx.pipe(circle(c,c.r*1.12,a+i*.16,-c.b*.15+i*.05),circle(c,c.r*1.12,a+i*.16+.17,-c.b*.15+i*.05+.05),.012+.006*i,[.75,.94,1],.6*(i+1)/7*c.on,PIPE.streak)}},
  'Zamazenta':{light:[1,.6,.4],draw(c){
    fog(c,[.98,.9,.86],.29,7);glints(c,7,i=>i%2?[1,.55,.42]:gold,.13)
    // Whoever stands behind it is safe.
    for(let i=0;i<3;i++){const a=i*2.094+c.time*.14;c.vfx.card(circle(c,c.r*1.25,a,0),c.b*.34,[1,.62,.4],.3*(.6+.4*sin(c.time*.6+i*2))*c.on,CARD.shield,{normal:[cos(a),0,sin(a)]})}}},
  'Eternatus':{light:[1,.3,.5],draw:eternatus(false)},
  'Eternamax Eternatus':{light:[1,.25,.45],draw:eternatus(true)},
  'Calyrex Ice Rider':{light:[.75,.92,1],grows:{kinds:['frost','flower','fern'],colors:[[.86,.95,1],[1,1,1],[.55,.85,.6]],life:15,size:.36},draw(c){
    // Hooves of ice, and behind them the green of the king of good harvests.
    soak(c,[.88,.96,1],.4,1.05);sink(c,8,CARD.flake,()=>WHITE,.1,.85,.05);fog(c,[.9,.97,1],.2,4);rise(c,[.6,1,.7],2,.06)}},
  'Calyrex Shadow Rider':{light:[.6,.35,1],grows:{kinds:['flower','fern'],colors:[[.7,.5,1],[.45,.6,.75]],life:15,size:.34},draw(c){
    // Ghost lights go with the horse. The king leaves flowers even in the dark.
    soak(c,[.13,.07,.24],.52,1.1);fog(c,[.3,.18,.5],.25,4)
    for(let i=0;i<5;i++){const a=i*1.257+c.time*.13,h=.38+.1*sin(c.time*.8+i),p=circle(c,c.r*1.1,a);p[1]=c.foot[1]+.25+.25*roll(i)+.1*sin(c.time*.6+i*2);c.vfx.pipe(p,add(p,[0,h+.05*c.b,0]),.1+.012*c.b,[.62,.36,1],.6*c.on,PIPE.fire,i)}}},
  'Koraidon':{light:[1,.6,.3],grows:{kinds:['fern'],colors:[[.62,.74,.3],[.85,.6,.25]],life:12,size:.5},draw:koraidon},
  'Koraidon Apex Build':{light:[1,.6,.3],grows:{kinds:['fern'],colors:[[.62,.74,.3],[.85,.6,.25]],life:12,size:.5},draw:koraidon},
  'Miraidon':{light:[.6,.45,1],draw:miraidon},
  'Terapagos':{light:[.6,.95,.9],draw:tera(.5)},
  'Terapagos Terastal':{light:[.65,.95,1],draw:tera(.75)},
  'Terapagos Stellar':{light:[.7,.95,1],draw:tera(1)},
  'Miraidon Ultimate Mode':{light:[.6,.45,1],draw:miraidon},
}

/** At most this many prints of one pet, and of all together. */
const PRINTS=10,ALL=54
/** How many great scenes are open at the same time while nobody fights. */
export const TURNS=3
type State={on:number;/** How much of its great scene shows. */surge:number;/** The same without the pause for fights. */stay:number;rest:number;last:Vec3;next:number;prints:Print[];seen:boolean}

/** The quiet part of a legend: what surrounds its body, what it does to the ground it stands on, and what it leaves behind.
    It fades while a move is made, so the two never compete. */
export class Presence {
  /** Shapes of its own, so moves always have room for theirs. */
  readonly vfx=new Vfx()
  /** The light of the pet closest to the middle of the picture. */
  light?:{at:Vec3;radius:number;color:Vec3}
  private readonly states=new Map<string,State>()
  private shining?:{id:string;power:number}
  /** Those whose great scene is open while nobody fights. They take turns, so the island stays calm and light to draw. */
  private readonly open=new Set<string>()
  private turn(id:string,wants:boolean){
    if(!wants)this.open.delete(id);else if(this.open.size<TURNS)this.open.add(id)
    return this.open.has(id)
  }
  constructor(private random:()=>number=Math.random){}
  get prints(){let n=0;for(const s of this.states.values())n+=s.prints.length;return n}

  update(world:World,dt:number){
    const {time,place}=world,{stage,view}=world.effects,{vfx,random}=this,wet=(x:number,z:number)=>place.wet(x,z)
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye;vfx.magnify=max(1,min(2.5,view.half/6.5))
    for(const s of this.states.values())s.seen=false
    let closest:{pet:Creature;d:number;on:number}|undefined
    for(const pet of world.creatures){
      const form=pet.species.name as Slot,nature=NATURES[form],actor=world.social.actors.get(pet.id)
      let state=this.states.get(pet.id)
      if(!state)this.states.set(pet.id,state={on:0,stay:0,surge:0,rest:0,last:[...pet.position],next:time+1+random()*2,prints:[],seen:true})
      state.seen=true
      const busy=pet.hold||!!pet.passage||pet.glow>.05||pet.veil>.05,fights=pet.firing||pet.dueling||!!actor&&actor.state!=='roam'&&actor.state!=='greet'
      state.on+=((busy?0:fights?.35:1)-state.on)*(1-exp(-dt*(busy?3:.9)))
      state.stay+=((busy?0:1)-state.stay)*(1-exp(-dt*(busy?3:.9)))
      state.rest+=((pet.pace<.15?1:.55)-state.rest)*(1-exp(-dt*.7))
      const {frame}=pet,at=frame.center,x=at[0],z=at[2],ground=place.surface(x,z),b=max(.8,min(6.5,max(pet.height,pet.serpent?frame.tall:pet.length*.62,pet.width*.55)*.5)),low=1-ramp(at[1]-pet.height*.5-ground,1.2,7.5)
      const r=max(.9,min(7,pet.radius*1.7))*(.82+.3*state.rest)
      if(state.on>.02&&nature)nature.draw({vfx,time,dt,pet,still:world.skies.still,stay:state.stay,at,foot:[x,ground+.07,z],b,r,on:state.on,low,wet:wet(x,z),seed:floor(roll(pet.id.length+pet.id.charCodeAt(0)+pet.id.charCodeAt(pet.id.length-1)*3)*40),
        breath:.5+.5*sin(time*.9+pet.id.length),random,often:rate=>random()<rate*dt*state!.on,
        // Seen from afar the motes are larger, or they would vanish.
        mote:(p,v,color,size,life,gravity=0)=>stage.spark(p,v,color,size*max(1.4,min(3,view.half/6.5)),life,gravity)})
      // Its great sign in the sky comes and goes slowly. When it uses its power it is there at once.
      const great=SPECTACLES[form]
      const mine=great&&this.turn(pet.id,!busy&&!fights&&sin(time*(.17+.03*roll(pet.id.length))+roll(pet.id.charCodeAt(1)+pet.id.length)*6.28)>(this.open.has(pet.id)?-.1:.2))
      const goal=busy?0:fights||pet.charge>.2||pet.roar>.3?1:mine?1:world.creatures.length>TURNS*2?0:.16
      state.surge+=(goal-state.surge)*(1-exp(-dt*(busy?3:fights?1.8:.6)))
      if(great&&state.surge>.03)great({v:vfx,time,at,foot:[x,ground+.09,z],b,r,k:state.surge*state.stay,low,seed:floor(roll(pet.id.length+pet.id.charCodeAt(0))*90),yaw:pet.yaw,still:world.skies.still})
      this.grow(world,pet,nature,state,low,dt)
      const d=hypot(x-view.x,z-view.z);if(!closest||d<closest.d)closest={pet,d,on:state.on}
    }
    let all=0
    for(const [id,state] of this.states){
      state.prints=state.prints.filter(p=>(p.t+=dt)<p.life)
      if(!state.seen)this.open.delete(id)
      if(!state.seen&&!state.prints.length){this.states.delete(id);continue}
      for(const p of state.prints)if(all++<ALL)this.print(p)
    }
    this.shine(world,closest,dt)
  }
  /** Leave something behind: with every few steps, and now and then around it while it rests. */
  private grow(world:World,pet:Creature,nature:Nature|undefined,state:State,low:number,dt:number){
    const {grows}=nature??{},{place,time}=world,{random}=this
    if(!grows||state.on<.5||low<.35||pet.leaping)return
    const [x,,z]=pet.center,far=hypot(x-state.last[0],z-state.last[2]),stride=max(1.1,pet.radius*1.2)
    if(far<stride&&time<state.next)return
    state.last=[x,0,z];state.next=time+1.5+random()*1.8
    const a=random()*PI*2,r=pet.radius*(far<stride?.9+random()*.9:.25+random()*.6),u=x+cos(a)*r,v=z+sin(a)*r
    if(hypot(u,v)>place.radius*.97||place.wet(u,v)&&!grows.kinds.includes('flower'))return
    const kind=grows.kinds[floor(random()*grows.kinds.length)]
    if(place.wet(u,v)&&kind!=='flower')return
    if(state.prints.length>=PRINTS)state.prints.sort((p,q)=>q.t/q.life-p.t/p.life).shift()
    state.prints.push({kind,at:[u,place.surface(u,v)+.06,v],t:0,life:grows.life*(.8+.4*random()),size:grows.size*(.75+.5*random())*max(1,min(1.7,pet.radius*.6)),seed:floor(random()*99),color:grows.colors[floor(random()*grows.colors.length)]})
  }
  private print({kind,at,t,life,size,seed,color}:Print){
    const {vfx}=this,open=ramp(t,0,1.8),show=open*(1-ramp(t,life-3.2,life)),s=size*(.35+.65*open)
    if(kind==='flower'){
      // A small bunch, not one large bloom.
      for(let i=0;i<3;i++){const a=i*2.1+seed,d=s*.62*(i?1:0),p:Vec3=[at[0]+cos(a)*d,at[1]+s*(.55+.25*roll(seed+i)),at[2]+sin(a)*d];vfx.card(p,s*(.46-.07*i),i===1?mix(color,WHITE,.35):color,show,CARD.blossom,{spin:seed+i+.12*sin(vfx.time*.8+seed)})}
      vfx.card([at[0],at[1]+s*.3,at[2]],s*.6,[.36,.66,.32],show,CARD.fern,{seed})
    }else if(kind==='fern')vfx.card([at[0],at[1]+s*.55,at[2]],s,color,show,CARD.fern,{seed,spin:.05*sin(vfx.time*.7+seed)})
    else if(kind==='frost'){vfx.card(at,s*1.5,[.84,.95,1],.55*show,CARD.patch,{flat:true,seed});vfx.card([at[0],at[1]+.02,at[2]],s*.95,WHITE,.6*show,CARD.flake,{flat:true,spin:seed})}
    else if(kind==='ember'){vfx.card(at,s*1.3,[.16,.08,.06],.55*show,CARD.patch,{flat:true,seed});vfx.card([at[0],at[1]+.02,at[2]],s,color,(.45+.25*sin(vfx.time*1.1+seed))*show*(1-.6*t/life),CARD.crack,{flat:true,t:1,seed})}
    else if(kind==='wither')vfx.card(at,s*1.6,color,.5*show,CARD.patch,{flat:true,seed})
    else vfx.gem(at,[sin(seed),2.4,cos(seed)],s*open,s*.25,color,.35,show)
  }
  /** One soft light may move with a pet. It fades out before it changes to another. */
  private shine(world:World,closest:{pet:Creature;on:number}|undefined,dt:number){
    const now=this.shining,same=now&&closest?.pet.id===now.id
    if(!now||!same&&now.power<.03)this.shining=closest&&{id:closest.pet.id,power:0}
    const s=this.shining,pet=world.find(s?.id)
    this.light=undefined
    if(!s||!pet){this.shining=undefined;return}
    s.power+=((same?closest!.on:0)-s.power)*(1-exp(-dt*1.1))
    const color=NATURES[pet.species.name as Slot]?.light
    if(color&&abs(s.power)>.02)this.light={at:pet.frame.center,radius:3.5+pet.radius*2.2,color:color.map(v=>v*.42*s.power*(.88+.12*sin(world.time*.9))) as Vec3}
  }
}
