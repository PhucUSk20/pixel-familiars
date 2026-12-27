import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import {UP,WHITE,clamp,hue,orbit,ramp,swell,type Stage} from './brush'
import {thunderhead} from './thunderhead'
import {BALL,CARD,PIPE,TAPER,add,mix} from './vfx'

const {sin,cos,PI,max,min,floor}=Math
/** How long a legend that was called needs to appear in the middle of the circles and to come down from there, and the moment when it is there, in seconds. */
export const ADVENT=7,BORN=3.5
/** The way in which each story lets its legend appear. */
export type Omen='time'|'space'|'distortion'|'creation'|'sea'|'land'|'ozone'|'gale'|'rainbow'|'mind'|'star'|'truth'|'ideal'|'frost'|'life'|'ruin'|'order'|'sun'|'moon'|'light'|'sword'|'shield'|'darkest'|'spectre'|'past'|'future'|'golem'|'rings'
/** `from`: where the body comes from, as heights of its own: up in the sky, below the ground, or right out of the middle. */
export type Advent={omen:Omen;color:Vec3;accent:Vec3;from:number;says:string}
const gold:Vec3=[1,.82,.36],pink:Vec3=[1,.48,.86],ice:Vec3=[.62,.92,1]
const of=(omen:Omen,color:Vec3,accent:Vec3,from:number,says:string):Advent=>({omen,color,accent,from,says})
const LIST:[RegExp,Advent][]=[
  [/^Dialga/,of('time',[.36,.68,1],[.86,.96,1],1.5,'Time stops · it steps out of the flow of time')],
  [/^Palkia/,of('space',pink,[.8,.6,1],0,'Space is torn open · it steps out of its own dimension')],
  [/^Giratina/,of('distortion',[.74,.14,.32],[.96,.76,.3],-1.25,'A shadow opens · it climbs out of the Distortion World')],
  [/^Arceus/,of('creation',gold,WHITE,1.6,'A thousand arms of light · the Original One descends')],
  [/Kyogre/,of('sea',[.24,.62,1],[.8,.96,1],-1.6,'The sea rises · it wakes from the deep')],
  [/Groudon/,of('land',[1,.36,.1],[1,.8,.3],-1.2,'The earth bursts · it wakes from the magma')],
  [/^Heatran/,of('land',[1,.42,.12],[1,.72,.3],-1.3,'The volcano answers · it climbs out of the lava')],
  [/Rayquaza/,of('ozone',[.3,1,.56],[1,.9,.42],0,'The clouds part · it dives from the ozone layer')],
  [/^Lugia/,of('gale',[.7,.88,1],[.34,.56,.95],2.2,'Water spouts rise · the guardian of the sea comes')],
  [/^Ho-Oh/,of('rainbow',[1,.6,.2],[1,.9,.5],2.2,'A rainbow forms · sacred fire falls from the sky')],
  [/^(Mega )?(Mewtwo|Lati)/,of('mind',[.76,.42,1],[.95,.8,1],.5,'The air bends · a great mind is near')],
  [/^Deoxys/,of('star',[1,.42,.3],[.3,.95,.85],0,'A meteor falls · something from space is inside')],
  [/^Reshiram/,of('truth',[1,.56,.2],[.7,.9,1],0,'The Light Stone burns · the dragon of truth awakens')],
  [/^Zekrom/,of('ideal',[.28,.68,1],[.85,.96,1],0,'The Dark Stone thunders · the dragon of ideals awakens')],
  [/^White Kyurem/,of('frost',ice,[1,.5,.2],0,'Ice and white fire · the boundary breaks')],
  [/^Black Kyurem/,of('frost',ice,[.3,.66,1],0,'Ice and thunder · the boundary breaks')],
  [/^Kyurem/,of('frost',ice,WHITE,0,'A meteor of ice · the cold walks out of it')],
  [/^Calyrex Ice/,of('frost',[.7,.94,1],gold,0,'Hooves on ice · the king rides again')],
  [/^Calyrex/,of('spectre',[.56,.3,1],[.8,.68,1],-1,'Hooves in the dark · the king rides again')],
  [/^Xerneas/,of('life',[.56,1,.72],[1,.72,.95],0,'A tree blossoms · life gives it back')],
  [/^Yveltal/,of('ruin',[1,.12,.26],[.3,.03,.12],0,'A cocoon beats · destruction spreads its wings')],
  [/Zygarde/,of('order',[.36,1,.42],[1,.36,.3],0,'All Cells gather · order takes its shape')],
  [/^(Solgaleo|Necrozma Dusk)/,of('sun',[1,.66,.24],WHITE,0,'An Ultra Wormhole opens · the sun leaps out')],
  [/^(Lunala|Necrozma Dawn)/,of('moon',[.56,.46,1],[.92,.88,1],0,'An Ultra Wormhole opens · the moon glides out')],
  [/Necrozma/,of('light',[1,.92,.5],[.5,.6,1],1.2,'The light is drawn together · it breaks out of the dark')],
  [/^Zacian/,of('sword',[.4,.8,1],gold,0,'Mist rises · the sword is drawn')],
  [/^Zamazenta/,of('shield',[1,.4,.32],gold,0,'Mist rises · the shield closes')],
  [/Eternatus/,of('darkest',[1,.18,.42],[.62,.2,.9],2,'The sky turns red · the Darkest Day begins')],
  [/^Koraidon/,of('past',[1,.44,.18],gold,1.3,'The time machine starts · out of the distant past')],
  [/^Miraidon/,of('future',[.6,.42,1],[.4,.95,1],1.3,'The time machine starts · out of the far future')],
  [/^Regigigas/,of('golem',[1,.86,.5],[.42,1,.6],-1.1,'The seal breaks · the colossus stands up')],
  [/^Hoopa/,of('rings',gold,[.92,.42,.86],0,'A golden ring opens · it reaches through')],
]
export const adventOf=(form:Slot|string):Advent=>LIST.find(([name])=>name.test(form))?.[1]??of('creation',gold,WHITE,1,'It answers the prayer')

/** What a ceremony may use: `at` the middle of the pet, `foot` the ground below, `k` about half its size, `t` in seconds. */
export type Scene=Stage&{at:Vec3;foot:Vec3;k:number;t:number;seed:number;still?:boolean}
const roll=(s:Scene,i:number)=>{const v=sin((s.seed+i*12.9)*78.2)*43758.5;return v-floor(v)}
/** Light, dust and wind run in; at BORN they run out over the land. */
const inflow=(s:Scene,color:(i:number)=>Vec3,q:number,n=14,far=4.4)=>{for(let i=0;i<n&&q>0;i++){const u=(s.t*.6+i/n)%1,a=i*2.4+u*2.4,r=(1-u)*far*s.k+.3,h=(1-u)*(roll(s,i)*3-.6)*s.k;s.vfx.pipe(orbit(s.at,r,a,h),orbit(s.at,r*.72,a+.4,h*.72),.09*s.k,color(i),q*sin(u*PI),PIPE.streak)}}
const quake=(s:Scene,color:Vec3,open:number,r:number,a:number)=>s.vfx.card(add(s.foot,UP,.03),r*s.k,color,a,CARD.crack,{flat:true,t:open,seed:s.seed})
/** Rocks that hang in the air, thrown up when it is born. */
const rubble=(s:Scene,color:Vec3,q:number,n=12)=>{for(let i=0;i<n&&q>0;i++){const a=i*2.4+s.seed,r=(1.1+1.6*roll(s,i))*s.k,h=(.2+2.2*roll(s,i+20))*s.k*q+.12*sin(s.t*2+i);s.vfx.gem(orbit(s.foot,r,a+s.t*.12,h),[sin(i+s.t*.5),1,cos(i*2+s.t*.4)],(.2+.3*roll(s,i+9))*s.k*min(1,q*3),.14*s.k*min(1,q*3),color,.08,min(1,q*2))}}
/** Pieces that fly apart from the middle. */
const shards=(s:Scene,color:(i:number)=>Vec3,q:number,n=20,far=4)=>{if(q>0&&q<1)for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,h=Math.sqrt(1-y*y),a=i*2.4+s.seed,r=s.k*(.8+far*(1-(1-q)**2.4));s.vfx.gem(add(s.at,[cos(a)*h*r,y*r*.8-q*q*1.6*s.k,sin(a)*h*r]),[cos(a+q*6),sin(i+q*7),sin(a+q*5)],.62*s.k*(1-q*.7),.2*s.k*(1-q*.7),color(i),.75,1-q*q)}}
/** The moment of its birth: the same strength for all, in the colours of each. */
const birth=(s:Scene,{color,accent}:Advent)=>{
  const q=clamp((s.t-BORN)/1.7),{vfx,at,foot,k}=s
  if(q<=0||q>=1)return
  const e=1-(1-q)**3
  vfx.ball(at,k*(1+4.6*e),color,(1-q)*.34,BALL.dome);vfx.card(at,k*(2.4+3.4*e),WHITE,(1-q)**3,CARD.star,{spin:s.seed});vfx.card(at,k*(3+2*e),color,.8*(1-q)**2,CARD.glow)
  for(let i=0;i<3;i++){const u=clamp(q*1.35-i*.13);if(u>0&&u<1)vfx.card(add(foot,UP,.05+.02*i),k*(.8+(6.4-i)*(1-(1-u)**2)),i===1?accent:color,(1-u)*.95,CARD.ring,{flat:true})}
  if(q<.3)for(let i=0;i<7;i++){const a=s.random()*PI*2,v=(3+s.random()*5)*Math.sqrt(k);s.spark(at,[cos(a)*v,s.random()*v*.8,sin(a)*v],i%3?color:i&1?WHITE:accent,.16*Math.sqrt(k)+.05,1.1,-3)}
}
/** An open gate that faces the viewer, with rings of light that run into its depth. */
const gate=(s:Scene,at:Vec3,r:number,color:Vec3,accent:Vec3,q:number,wide=1)=>{
  if(q<=0)return
  s.vfx.card(at,r*2.1*q,color,.55*q,CARD.glow);s.vfx.card(at,r*q,color,1,CARD.portal,{spin:s.t*.7,wide})
  for(let i=0;i<4;i++){const u=(s.t*.55+i/4)%1;s.vfx.card(at,r*q*(1.12-.95*u),i&1?accent:WHITE,sin(u*PI)*.75*q,CARD.ring,{wide})}
  s.vfx.card(at,r*1.12*q*(1+.03*sin(s.t*9)),accent,q,CARD.ring,{wide})
}
/** Draws one moment of an arrival. */
export function herald(s:Scene,a:Advent){
  const {vfx,at,foot,k,t}=s,{color,accent}=a,omen=ramp(t,0,1.1),full=ramp(t,.9,BORN-.2),rest=1-ramp(t,BORN+.9,ADVENT-.1),power=omen*rest,late=clamp((t-BORN)/(ADVENT-BORN)),sky=add(foot,UP,3.2*k+4.5)
  birth(s,a)
  switch(a.omen){
    case 'time':{
      // A clock as wide as the clearing hangs in the sky. Its hands race backwards, stop, and it comes down through the dial.
      const stop=t>BORN-.5?.02:-9*(1-full*.5);vfx.card(sky,3.4*k*power,color,power,CARD.clock,{normal:[.001,1,0],t:stop});vfx.card(add(sky,UP,.7),4.4*k*power,accent,.45*power,CARD.clock,{normal:[.001,1,0],t:1.4,spin:-t*.3});vfx.card(add(foot,UP,.06),2.6*k*full,color,.8*rest*full,CARD.clock,{flat:true,t:stop,spin:t*.1})
      vfx.pipe(sky,foot,.6*k*full,color,.16*full*rest,PIPE.prism);vfx.pipe(foot,sky,1.25*k*full,color,.42*full*rest,PIPE.column,s.seed)
      // Diamonds of time hang still in the air until it is there.
      for(let i=0;i<16;i++){const w=i*2.4+(t<BORN?t*.5:BORN*.5),r=(1.3+1.5*roll(s,i))*k,o=orbit(foot,r,w,(.4+2.6*roll(s,i+7))*k);vfx.gem(o,[0,1,0],.42*k*power,.11*k*power,i%3?color:accent,.8,power)}
      break
    }
    case 'space':{
      // One cut, then a second across it. Space hangs in splinters around the hole.
      const one=ramp(t,.5,.95),two=ramp(t,1.35,1.8),open=ramp(t,1.9,BORN)*(1-ramp(t,BORN+.7,ADVENT-.5)),shut=1-ramp(t,ADVENT-.9,ADVENT-.2)
      vfx.card(at,3.7*k,accent,.85*omen*shut,CARD.shatter,{t:.15+.85*full,seed:s.seed});vfx.card(at,2.7*k,color,1,CARD.rent,{spin:1.05,t:one*(.32+.68*open)*shut,seed:s.seed});if(two)vfx.card(at,2.5*k,color,1,CARD.rent,{spin:-.75,t:two*(.28+.6*open)*shut,seed:s.seed+7})
      for(const [q,spin] of [[clamp((t-.4)/.5),1.05],[clamp((t-1.25)/.5),-.75]] as const)if(q>0&&q<1)vfx.card(at,3.3*k,WHITE,sin(q*PI),CARD.blade,{spin:spin-1.2+2.4*q})
      if(open)gate(s,at,1.55*k,color,accent,open);for(let i=0;i<9;i++){const w=i*.7+t*.8,u=orbit(at,(1.7+.5*sin(i*3+t))*k,w,1.1*k*sin(i*2.2+t*.6));vfx.ball(u,(.12+.13*roll(s,i))*k,i&1?color:accent,power,BALL.prism,1,i)}
      shards(s,i=>i%3?color:WHITE,clamp((t-BORN)/1.6),22);break
    }
    case 'distortion':{
      vfx.card(add(foot,UP,.05),2.9*k*power,color,power,CARD.portal,{flat:true,spin:-t*.8});vfx.card(add(foot,UP,.09),3.2*k*power,accent,.7*power,CARD.ring,{flat:true});vfx.ball(at,2.3*k*full,color,.55*full*(1-ramp(t,BORN-.3,BORN+.2)),BALL.dark)
      // Six arms reach out of the ground, and stones fall upwards.
      for(let i=0;i<6;i++){const w=i*PI/3+.3,u=ramp(t,.7+.12*i,1.9+.12*i)*(1-ramp(t,BORN+.3,ADVENT-.4));if(u)vfx.tendril(orbit(foot,.9*k,w,-.2),orbit(foot,2.1*k,w+.5*sin(t+i),3.1*k*u),.24*k,color,u,PIPE.dark,i)}
      for(let i=0;i<14;i++){const u=(t*.33+i/14)%1,o=orbit(foot,(.8+2.2*roll(s,i))*k,i*2.4,u*5*k);vfx.gem(o,[sin(i+t),1,cos(i-t)],.34*k*sin(u*PI)*power,.16*k*sin(u*PI)*power,[.34,.27,.4],.06,power)}
      break
    }
    case 'creation':{
      vfx.pipe(foot,add(sky,UP,9),1.3*k*full,color,.9*full*rest,PIPE.column,s.seed);vfx.card(add(foot,UP,.06),2.8*k*omen,color,.9*power,CARD.seal,{flat:true,spin:t*.25});vfx.card(sky,3.6*k*omen,WHITE,.8*power,CARD.star,{spin:t*.1,normal:[.001,1,0]})
      // Its thousand arms: threads of light that weave the body, and all the Plates.
      for(let i=0;i<26;i++){const w=i*2.4,u=ramp(t,.6+.05*i,1.9+.05*i),o=orbit(at,(3.4-.8*roll(s,i))*k,w+t*.22,(roll(s,i+5)*3.4-1.2)*k);if(u&&t<BORN+.5)vfx.pipe(o,mix(o,at,u),.035*k,i%4?color:WHITE,.75*u*(1-ramp(t,BORN,BORN+.5)),PIPE.beam)}
      for(let i=0;i<18;i++){const w=i/18*PI*2+t*.6,r=(3-1.2*full+2.4*late)*k;vfx.card(orbit(at,r,w,.5*k*sin(i*2+t)),.32*k*omen,hue(i/18),power,CARD.plate,{spin:.2*sin(t+i)})}
      for(let i=0;i<2;i++)vfx.card(at,(1.7+.25*i)*k*full,gold,.8*full*rest,CARD.ring,{normal:[sin(t*(1+i)),i?.5:.2,cos(t*(1+i))]})
      break
    }
    case 'sea':{
      vfx.card(add(foot,UP,.07),3.4*k*power,color,power,CARD.portal,{flat:true,spin:-t*1.6});for(let i=0;i<4;i++){const u=(t*.5+i/4)%1;vfx.card(add(foot,UP,.1),(3.8-3*u)*k,accent,sin(u*PI)*power,CARD.ring,{flat:true})}
      // Walls of water turn around it and fall when it breaks the surface.
      const wall=full*(1-ramp(t,BORN+.1,BORN+1));vfx.pipe(foot,add(foot,UP,4.6*k*wall+.1),2.1*k,color,.9*wall,PIPE.funnel,s.seed);vfx.pipe(foot,add(foot,UP,3.4*k*wall+.1),1.35*k,accent,.85*wall,PIPE.water,s.seed+3)
      for(let i=0;i<7;i++){const w=i*.9+t*1.1,h=ramp(t,.8+.13*i,1.8+.13*i)*(1-ramp(t,BORN+.2,BORN+1.2)),o=orbit(foot,2.6*k,w);if(h)vfx.pipe(o,add(o,[0,2.7*k*h,0]),.3*k,color,h,PIPE.water,i)}
      if(t>BORN&&t<BORN+.8)for(let i=0;i<9;i++){const w=s.random()*PI*2,v=(2+s.random()*3)*Math.sqrt(k);s.spark(orbit(foot,k,w,.4),[cos(w)*v,v*1.6,sin(w)*v],i&1?accent:color,.15*Math.sqrt(k)+.05,1.2,-9)}
      break
    }
    case 'land':{
      quake(s,color,ramp(t,.1,2.2),4.2,power);vfx.card(add(foot,UP,.02),3.4*k,color,.6*full*rest,CARD.glow,{flat:true})
      for(let i=0;i<11;i++){const w=i*2.4+s.seed,h=ramp(t,1+.12*i,1.7+.12*i)*(1-ramp(t,BORN+1,ADVENT-.3)),o=orbit(foot,(1.5+.9*roll(s,i))*k,w,-.2);if(h)vfx.gem(o,[cos(w)*.55,1,sin(w)*.55],(1.1+1.1*roll(s,i+4))*k*h,.36*k,[.36,.27,.25],.04)}
      for(let i=0;i<8;i++){const w=i*.785+.3,h=swell(t,1.5+.16*i,BORN+1.1+.05*i),o=orbit(foot,(1.1+1.1*roll(s,i+13))*k,w);if(h)vfx.pipe(o,add(o,[.3*sin(t*5+i),(1.8+1.7*roll(s,i+2))*k*h,.3*cos(t*4+i)]),.42*k,i%3?color:accent,h,PIPE.fire,i)}
      const plume=swell(t,BORN-1,BORN+1.3);vfx.pipe(foot,add(foot,UP,6*k*plume+.1),1.5*k,color,plume,PIPE.fire,s.seed);rubble(s,[.4,.3,.27],ramp(t,1.6,BORN)*rest,14)
      break
    }
    case 'ozone':{
      // The clouds open in a ring, a green streak falls out of the stratosphere, and wind runs over the land.
      const high=add(foot,UP,15);for(let i=0;i<12;i++){const w=i/12*PI*2+t*.25;vfx.card(orbit(high,(1.6+4.4*omen)*Math.sqrt(k)*1.4,w,sin(i*3)*.6),2.3*k*omen,[.86,.92,.95],.7*power,CARD.mist,{seed:i})}
      vfx.card(high,6*k*omen,color,.75*power,CARD.glow);vfx.pipe(high,foot,1.1*k*full,color,.5*full*rest,PIPE.column+0,s.seed)
      const dive=clamp((t-1.6)/(BORN-1.6)),path=(u:number):Vec3=>{const w=u*11+s.seed,r=(1-u)*3.2*k+.9*k*u;return [foot[0]+cos(w)*r,high[1]+(at[1]-high[1])*u,foot[2]+sin(w)*r]}
      if(dive>0&&dive<1)for(let i=0;i<16;i++){const u=dive-i*.018,v=u-.02;if(v>0)vfx.pipe(path(v),path(u),.34*k*(1-i/17),i%4?color:accent,1-i/17,PIPE.beam)}
      for(let i=0;i<5;i++){const u=(t*.9+i/5)%1;vfx.card(add(foot,UP,(.3+i*.7)*k),(1.2+2.6*u)*k,i&1?accent:WHITE,sin(u*PI)*.7*full*rest,CARD.ring,{flat:true})}
      break
    }
    case 'gale':{
      for(let i=0;i<5;i++){const w=i*PI*.4+t*.55,h=ramp(t,.3+.2*i,1.5+.2*i)*(1-ramp(t,BORN+.8,ADVENT-.2)),o=orbit(foot,(3.1-.8*full)*k,w);if(h)vfx.pipe(o,add(o,[0,(4.2+sin(i*2))*k*h,0]),.72*k,i&1?color:accent,.9*h,PIPE.funnel,i)}
      vfx.pipe(add(foot,UP,7*k),foot,1.2*k*full,accent,.3*full*rest,PIPE.column);for(let i=0;i<8;i++){const u=(t*.5+i/8)%1,w=i*2.4+t*1.4;vfx.card(orbit(add(at,UP,(2.6-3.4*u)*k),(1.1+roll(s,i))*k,w),.4*k,i%3?WHITE:accent,sin(u*PI)*power,CARD.feather,{spin:w})}
      for(let i=0;i<3;i++)vfx.card(add(foot,UP,.08),(1.5+i*.9)*k*full,accent,.6*full*rest,CARD.ring,{flat:true});break
    }
    case 'rainbow':{
      // Seven bands stand over the place, and it comes down between them in a rain of golden feathers.
      const up=ramp(t,.2,1.9),n=16;for(let b=0;b<7;b++)for(let i=0;i<n*up;i++){const p=(q:number)=>add(add(foot,vfx.right,-cos(q/n*PI)*(4.6-b*.24)*k),UP,sin(q/n*PI)*(4.9-b*.24)*k);vfx.pipe(p(i),p(min(n*up,i+1.05)),.13*k,hue(.98-b*.13),.62*rest,PIPE.beam)}
      for(let i=0;i<14;i++){const u=(t*.36+i/14)%1,w=i*2.4+t;vfx.card(orbit(add(foot,UP,(4.8-4.6*u)*k),(.7+1.9*roll(s,i))*k,w),.36*k,i%3?gold:color,sin(u*PI)*power,CARD.feather,{spin:w+t})}
      for(let i=0;i<9;i++){const w=i*.7+t*.7,h=full*rest*(.7+.3*sin(t*7+i)),o=orbit(foot,1.7*k,w);vfx.pipe(o,add(o,UP,1.7*k*h+.05),.36*k,i&1?color:accent,h,PIPE.fire,i)}
      vfx.pipe(add(foot,UP,8*k),foot,k*full,gold,.75*full*rest,PIPE.column);break
    }
    case 'mind':{
      const close=ramp(t,.8,BORN);vfx.ball(at,(3.1-1.5*close)*k*omen,color,.95*(1-ramp(t,BORN,BORN+.4))*omen,BALL.cells,1,.25);vfx.ball(at,(2.2-.9*close)*k*omen,accent,.75*(1-ramp(t,BORN,BORN+.3))*omen,BALL.shell,1,s.seed)
      for(let i=0;i<5;i++){const u=(t*.8+i/5)%1;vfx.card(at,(3.8-3*u)*k,i&1?color:accent,sin(u*PI)*.8*omen*(1-ramp(t,BORN-.2,BORN)),CARD.ring,{normal:[sin(i*2+t),.6,cos(i*2+t)]})}
      rubble(s,[.45,.4,.52],full*rest*1.2,16);shards(s,i=>i%2?color:accent,clamp((t-BORN)/1.3),20,3.4);break
    }
    case 'star':{
      // It falls in along a slope, digs itself in, and what is inside stands up in the light of an aurora.
      const u=clamp((t-.5)/1.4),far:Vec3=add(add(foot,vfx.right,-9*k),UP,15*k),head=mix(far,add(foot,UP,.5*k),u*u*(.4+.6*u));if(u>0&&u<1){vfx.ball(head,.75*k,color);vfx.pipe(add(head,add(far,head,-1),.42),head,1.05*k,color,1,PIPE.flame+TAPER,s.seed);vfx.card(head,3*k,[1,.7,.4],.8,CARD.glow)}
      const hit=clamp((t-1.9)/1.1);if(hit>0){if(hit<1){vfx.ball(add(foot,UP,.4*k),k*(1+4*hit),[1,.6,.3],1-hit,BALL.dome);vfx.card(add(foot,UP,.05),k*(1+5*hit),[1,.7,.4],1-hit,CARD.ring,{flat:true})}quake(s,color,ramp(hit,0,.4),3.4,rest);rubble(s,[.38,.32,.36],ramp(t,1.9,2.5)*rest,14)}
      for(let i=0;i<4;i++)vfx.card(add(add(at,vfx.right,(i-1.5)*1.7*k),UP,2.4*k),2.5*k,i&1?accent:color,.8*ramp(t,2.1,3)*rest,CARD.veil,{seed:i*3})
      const born=ramp(t,2.1,BORN)*(1-ramp(t,BORN,BORN+.4));for(let i=0;i<22&&born;i++)for(const w of [0,PI])vfx.ball(orbit(add(foot,UP,(i/22*3.4)*k),.75*k*born,i*.52+t*3+w),.13*k,w?accent:color,born);break
    }
    case 'truth':case 'ideal':{
      // First only the stone in which it slept. Then fire, or thunder, breaks it.
      const light=a.omen==='truth',stone=omen*(1-ramp(t,BORN-.05,BORN+.05)),shake=.06*k*ramp(t,1.8,BORN)*sin(t*47),o=add(at,[shake,.2*sin(t*2)*k,0]);vfx.ball(o,.85*k*stone,light?[.95,.96,1]:[.12,.13,.2],stone,light?BALL.orb:BALL.dark);vfx.card(o,2.7*k*stone,color,.85*stone,CARD.glow)
      if(light){for(let i=0;i<14;i++){const w=i*.45+t*3.4,r=(2.6-1.1*full)*k,h=(i/14*3.6-1.2)*k;vfx.pipe(orbit(at,r,w,h),orbit(at,r*.93,w+.5,h+.5*k),.3*k*full,i%4?color:WHITE,full*rest,PIPE.flame,i)}const tower=swell(t,BORN-.7,ADVENT-.3);vfx.pipe(foot,add(foot,UP,7*k*tower+.05),1.9*k,color,tower,PIPE.fire,s.seed);vfx.pipe(foot,add(foot,UP,8*k*tower+.05),.95*k,accent,tower*.8,PIPE.fire,s.seed+4)}
      else{for(let i=0;i<5;i++)if(full)vfx.bolt(orbit(o,.7*k,i*1.3+t*2),orbit(o,2.5*k,i*1.3+t*2+.6,(roll(s,floor(t*9)+i)-.4)*3*k),.05*k,i&1?accent:color,i,full*rest);for(let i=0;i<5;i++){const q=(t-1.7-i*.36)/.34;if(q>0&&q<1&&!(s.still&&i%2)){const p=orbit(foot,i===4?0:(1.6+roll(s,i))*k,i*2.3);vfx.bolt(add(p,[2*sin(i),17,2*cos(i)]),p,(i===4?.13:.08)*k,i&1?accent:color,i,1-q);vfx.card(p,1.6*k,color,1-q,CARD.star,{flat:true})}}vfx.pipe(foot,add(foot,UP,8*k),1.5*k*full,color,.7*swell(t,BORN-.4,ADVENT-.4),PIPE.coil,s.seed)}
      shards(s,i=>light?i%2?WHITE:[1,.8,.6]:i%2?[.16,.18,.28]:color,clamp((t-BORN)/1.3),20);break
    }
    case 'frost':{
      vfx.card(add(foot,UP,.05),3.8*k*omen,[.86,.96,1],.8*power,CARD.patch,{flat:true,seed:s.seed});vfx.card(add(foot,UP,.08),3*k*full,color,.9*full*rest,CARD.flake,{flat:true,spin:.3})
      // Ice grows around the place until nothing can be seen, and then it bursts.
      const grow=ramp(t,.8,BORN-.3)*(1-ramp(t,BORN-.02,BORN+.1));for(let i=0;i<13&&grow;i++){const w=i*2.4+s.seed,r=(i?.75+.75*roll(s,i):0)*k;vfx.gem(orbit(foot,r,w,-.2),[cos(w)*.42*(r/k),1,sin(w)*.42*(r/k)],(2+1.7*roll(s,i+3))*k*grow*(i?.8:1.25),(.42+.24*roll(s,i+8))*k,i%4?color:WHITE,.42,.96)}
      shards(s,i=>i%3?color:i&1?WHITE:accent,clamp((t-BORN)/1.6),30,4.6);for(let i=0;i<3;i++){const w=s.random()*PI*2,o=orbit(at,(1+2.4*s.random())*k,w,(s.random()-.4)*3*k);if(power>.3)s.spark(o,[-sin(w)*3,-.5,cos(w)*3],WHITE,.09+.05*k,.7)}
      for(let i=0;i<4;i++)vfx.card(orbit(foot,2.5*k,i*1.6+t*.3,.6*k),2*k,[.88,.95,1],.55*power,CARD.mist,{seed:i});break
    }
    case 'life':{
      // A tree of light grows with all colours in its crown, and flowers open where its roots run.
      const grow=ramp(t,.5,BORN-.4),fade=1-ramp(t,BORN,BORN+1),top=add(foot,UP,3.1*k*grow);vfx.pipe(foot,top,.24*k*grow,[.85,1,.9],grow*fade,PIPE.beam);for(let i=0;i<9;i++){const w=i*.698+.2,g=ramp(t,1.1+.1*i,2.4+.1*i)*fade,u=mix(foot,top,.55+.05*(i%4)),v=add(u,[cos(w)*1.9*k*g,(1.2+.5*sin(i*2))*k*g,sin(w)*1.9*k*g]);if(!g)continue;vfx.pipe(u,v,.1*k,hue(i/9),g,PIPE.beam);for(let j=-1;j<2;j+=2)vfx.pipe(mix(u,v,.6),add(v,[cos(w+j*.8)*.7*k*g,.6*k*g,sin(w+j*.8)*.7*k*g]),.06*k,hue(i/9+.08*j),g,PIPE.beam);vfx.card(v,.8*k*g,hue(i/9),.7*g,CARD.star,{spin:t+i})}
      for(let i=0;i<22;i++){const g=ramp(t,.8+.09*i,1.4+.09*i)*rest,o=orbit(foot,(.6+.14*i)*k,i*2.4,.08);if(g)vfx.card(o,.3*k*g,hue(i*.13),g,CARD.blossom,{flat:true,spin:i,seed:i})}
      for(let i=0;i<3;i++){const u=(t*.4+i/3)%1;vfx.card(add(foot,UP,.06),(.5+4*u)*k,color,sin(u*PI)*.8*power,CARD.ring,{flat:true})}break
    }
    case 'ruin':{
      const shell=omen*(1-ramp(t,BORN-.05,BORN+.1)),beat=1+.09*Math.pow(max(0,sin(t*5.2)),6);vfx.ball(at,1.75*k*shell*beat,color,shell,BALL.dark,1.25);vfx.ball(at,1.95*k*shell*beat,color,.8*shell,BALL.shell,1.25,s.seed);vfx.card(add(foot,UP,.05),4.2*k*full,[.2,.03,.07],.9*full*rest,CARD.patch,{flat:true,seed:s.seed})
      // It draws the life out of everything around.
      for(let i=0;i<9;i++){const w=i*.698+s.seed,u=ramp(t,.5+.08*i,1.6+.08*i)*(1-ramp(t,BORN,BORN+.4));if(u)vfx.tendril(at,orbit(foot,3.4*k,w,.1),.13*k,color,u,PIPE.dark,i,.22)}inflow(s,i=>i%3?color:[.75,1,.6],full*(1-ramp(t,BORN-.2,BORN)),16)
      const spread=clamp((t-BORN)/1.5);if(spread>0)for(let i=0;i<20;i++){const w=i*2.4,r=(1+3.6*(1-(1-spread)**2))*k;vfx.card(orbit(at,r,w,(sin(i*2)*1.2-spread*1.6)*k),.42*k,i%3?[.24,.03,.08]:color,1-spread,CARD.feather,{spin:w+spread*4})}break
    }
    case 'order':{
      vfx.card(add(foot,UP,.05),3.1*k*omen,color,power,CARD.hex,{flat:true,spin:t*.12});
      for(let i=0;i<46;i++){const q=ramp(t,.3+.045*i,1.7+.04*i),y=1-2*(i+.5)/46,h=Math.sqrt(1-y*y),w=i*2.4,home=add(at,[cos(w)*h*1.15*k,y*1.5*k,sin(w)*h*1.15*k]),o=orbit(foot,(3+3*roll(s,i))*k,w+1.2,.12+.4*k*roll(s,i+30));if(t<BORN+.15)vfx.card(mix(o,home,q),(.2+.14*q)*k,i%11?color:accent,min(1,omen*1.4),CARD.hex,{spin:t+i})}
      for(let i=0;i<3;i++){const u=(t*.7+i/3)%1;vfx.card(add(foot,UP,u*4*k),1.7*k,color,sin(u*PI)*full*rest,CARD.hex,{flat:true,spin:u*2})}shards(s,i=>i%5?color:accent,clamp((t-BORN)/1.4),18,3.4);break
    }
    case 'sun':case 'moon':{
      const sun=a.omen==='sun',open=ramp(t,.5,1.9)*(1-ramp(t,BORN+1,ADVENT-.2)),hole=add(at,add([0,0,0],vfx.eye,-1.2*k));gate(s,hole,2.7*k,color,accent,open)
      for(let i=0;i<16;i++){const w=i/16*PI*2+t*.2,r=(2.8+.35*sin(t*3+i*2))*k*open,u=add(add(hole,vfx.right,cos(w)*r),vfx.up,sin(w)*r);if(open)vfx.pipe(u,add(add(hole,vfx.right,cos(w)*r*(sun?1.75:1.4)),vfx.up,sin(w)*r*(sun?1.75:1.4)),.2*k,i%2?color:accent,open*.9,sun?PIPE.fire:PIPE.column,i)}
      if(sun)vfx.card(hole,4.6*k*open,gold,.6*open,CARD.star,{spin:t*.25});else{vfx.card(add(hole,UP,.3*k),3.4*k*open,accent,.9*open,CARD.blade,{spin:.5+.1*sin(t)});for(let i=0;i<12;i++)vfx.card(orbit(at,(2+1.6*roll(s,i))*k,i*2.4+t*.2,(roll(s,i+3)*3-1)*k),.24*k,i%3?accent:WHITE,power*(.5+.5*sin(t*3+i)),CARD.star)}
      inflow(s,i=>i&1?color:accent,full*(1-ramp(t,BORN-.3,BORN)),12);break
    }
    case 'light':{
      const dark=full*(1-ramp(t,BORN-.05,BORN+.1));inflow(s,i=>hue(i*.17),omen*(1-ramp(t,BORN-.2,BORN)),22,5.4);vfx.ball(at,1.6*k*dark,accent,dark,BALL.dark);vfx.ball(at,1.8*k*dark,WHITE,.7*dark,BALL.prism)
      const out=ramp(t,BORN-.05,BORN+.35)*rest;for(let i=0;i<14&&out;i++){const y=1-2*(i+.5)/14,h=Math.sqrt(1-y*y),w=i*2.4+t*.35;vfx.pipe(at,add(at,[cos(w)*h*5.5*k*out,y*5.5*k*out,sin(w)*h*5.5*k*out]),.2*k,i%3?hue(i*.13):WHITE,.75*out,PIPE.prism+TAPER,i)}shards(s,i=>hue(i*.11),clamp((t-BORN)/1.4),20);break
    }
    case 'sword':case 'shield':{
      for(let i=0;i<9;i++)vfx.card(orbit(foot,(1.1+1.7*roll(s,i))*k,i*2.4+t*.16,(.3+.7*roll(s,i+2))*k),2.1*k,[.84,.9,.96],.62*omen*(1-ramp(t,BORN,BORN+1.2)),CARD.mist,{seed:i})
      if(a.omen==='sword'){const fall=ramp(t,1.1,1.75),h=(1-fall)*9*k,p=add(foot,UP,h),there=ramp(t,.9,1.3)*(1-ramp(t,BORN-.1,BORN+.2));if(there){vfx.gem(add(p,UP,2.9*k),[0,-1,0],3*k,.24*k,[.7,.92,1],.75,there,.35);vfx.gem(add(p,UP,2.9*k),[0,1,0],.9*k,.1*k,gold,.5,there);for(const w of [-1,1])vfx.gem(add(p,UP,2.9*k),add([0,.25,0],vfx.right,w),.8*k,.13*k,gold,.55,there);vfx.pipe(add(p,UP,7*k),p,.5*k,color,there*.8,PIPE.column)}
        const drive=clamp((t-1.75)/.8);if(drive>0&&drive<1)vfx.card(add(foot,UP,.06),(1+4*drive)*k,color,1-drive,CARD.ring,{flat:true});quake(s,color,ramp(t,1.75,2.1),2.6,ramp(t,1.75,1.9)*rest)
        for(let i=0;i<3;i++){const q=(t-BORN+.5-i*.22)/.42;if(q>0&&q<1)vfx.card(at,(2.7+.4*i)*k,i&1?gold:color,sin(q*PI),CARD.blade,{spin:[.6,-.9,2.4][i]-1.1+2.2*q})}
      }else{for(let i=0;i<6;i++){const w=i*PI/3+t*.5,q=ramp(t,.9+.16*i,1.7+.16*i),r=(4.2-2.4*q+2.6*late)*k,o=orbit(at,r,w);vfx.card(o,1.05*k*q,i&1?gold:color,q*rest,CARD.shield,{normal:[cos(w),.05,sin(w)]})}vfx.ball(at,1.95*k*full,gold,.8*full*rest,BALL.cells);vfx.card(at,2.3*k,gold,swell(t,BORN-.6,BORN+.9),CARD.shield)}
      break
    }
    case 'darkest':{
      const eye=add(foot,UP,12);vfx.card(eye,8*k*omen,color,.95*power,CARD.portal,{normal:[.001,1,0],spin:t*1.1});vfx.card(eye,9*k*omen,color,.22*power,CARD.glow);thunderhead(vfx,{at:mix(at,eye,.62),b:3*k,time:t*1.6+s.seed,k:power,seed:s.seed%40,bolts:4,pace:1.1,foot,still:s.still})
      vfx.pipe(foot,eye,2*k*full,color,.85*full*rest,PIPE.funnel,s.seed);for(let i=0;i<5;i++)if(full&&roll(s,floor(t*7)+i*3)>.45)vfx.bolt(orbit(eye,2.5*k,i*1.3),orbit(foot,2.6*k*roll(s,i),i*1.3),.08*k,i&1?accent:color,i,full*rest);vfx.ball(at,1.5*k*full,color,full*(1-ramp(t,BORN-.1,BORN+.3)),BALL.dark);rubble(s,[.32,.2,.28],full*rest,14);break
    }
    case 'spectre':{
      vfx.card(add(foot,UP,.06),2.8*k*power,color,power,CARD.portal,{flat:true,spin:t});for(let i=0;i<8;i++){const w=i*.785-t*2.1,r=(3.4-1.9*full+1.5*late)*k,o=orbit(foot,r,w,(.7+.35*Math.abs(sin(t*6+i)))*k);vfx.ball(o,.28*k*omen,accent,power);vfx.pipe(o,orbit(foot,r,w+.55,.6*k),.3*k,color,.9*power,PIPE.flame,i);vfx.card(orbit(foot,r,w,.08),.35*k,color,power,CARD.ring,{flat:true})}
      vfx.pipe(foot,add(foot,UP,5*k*full+.1),1.1*k,color,.42*full*rest,PIPE.dark,s.seed);for(let i=0;i<9;i++){const w=i/9*PI*2+t*.4;vfx.gem(orbit(add(at,UP,1.9*k),.8*k,w),[cos(w)*.4,1,sin(w)*.4],.55*k*full,.12*k,accent,.7,full*rest)}break
    }
    case 'past':case 'future':{
      // Rings of the time machine stand one over the other, crystals grow, and it drops through.
      for(let i=0;i<5;i++){const h=(.4+i*1.1)*k,g=ramp(t,.4+.22*i,1.2+.22*i)*rest;if(g){vfx.card(add(foot,UP,h),(1.9+.2*sin(t*4+i))*k,i&1?accent:color,g,CARD.ring,{flat:true});vfx.card(add(foot,UP,h),2.2*k,color,.75*g,a.omen==='past'?CARD.seal:CARD.hex,{flat:true,spin:(i&1?-1:1)*t*(1+full*3)})}}
      for(let i=0;i<10;i++){const w=i*2.4+s.seed,g=ramp(t,.9+.12*i,1.8+.12*i)*(1-ramp(t,BORN+1.2,ADVENT-.2));if(g)vfx.gem(orbit(foot,(2+.9*roll(s,i))*k,w,-.15),[cos(w)*.35,1,sin(w)*.35],(1+1.2*roll(s,i+5))*k*g,.25*k,hue(roll(s,i)*.8),.55,.95)}
      for(let i=0;i<16;i++){const u=(t*1.3+i/16)%1,w=i*2.4,o=orbit(foot,1.7*k,w,(a.omen==='past'?5.5*(1-u):5.5*u)*k);vfx.pipe(o,add(o,UP,.9*k),.07*k,i%3?color:accent,sin(u*PI)*full*rest,PIPE.beam)}
      vfx.pipe(foot,add(foot,UP,9*k),1.5*k*full,color,.8*full*rest,PIPE.column,s.seed);break
    }
    case 'golem':{
      quake(s,accent,ramp(t,.6,2.4),3.6,power);vfx.card(add(foot,UP,.05),2.9*k*omen,color,.9*power,CARD.seal,{flat:true});for(let i=0;i<6;i++){const w=i*PI/3,g=ramp(t,.6+.18*i,1.3+.18*i)*(1-ramp(t,BORN+1,ADVENT-.2)),o=orbit(foot,2.6*k,w,-.3);if(g){vfx.gem(o,[0,1,0],3.1*k*g,.42*k,[.72,.7,.62],.08);vfx.card(orbit(foot,2.6*k,w,1.8*k*g),.5*k,i%3===0?[1,.4,.3]:i%3===1?accent:[.5,.8,1],ramp(t,1.8+.16*i,2+.16*i)*g,CARD.star)}}
      rubble(s,[.6,.56,.48],full*rest,16);const rise=swell(t,BORN-.8,ADVENT-.4);vfx.pipe(foot,add(foot,UP,6*k),1.5*k,color,rise,PIPE.column);break
    }
    case 'rings':{
      const open=ramp(t,.6,2)*(1-ramp(t,BORN+1,ADVENT-.2)),hole=add(at,vfx.eye,-1.1*k);gate(s,hole,2.2*k,color,accent,open);for(let i=0;i<3;i++)vfx.card(hole,(2.25+.09*i)*k*open,gold,open,CARD.ring);for(let i=0;i<5;i++){const w=i*1.257+t*.7,q=ramp(t,.3+.2*i,1+.2*i)*rest,o=orbit(at,2.9*k,w,sin(t+i*2)*.9*k);if(q){vfx.card(o,.72*k*q,accent,q,CARD.portal,{spin:t});vfx.card(o,.78*k*q,gold,q,CARD.ring);vfx.card(o,.7*k*q,gold,q,CARD.ring)}}inflow(s,i=>i&1?gold:accent,full*(1-ramp(t,BORN-.2,BORN)),12);break
    }
  }
}
