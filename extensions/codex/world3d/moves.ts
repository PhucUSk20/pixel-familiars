import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,add,around,cross,gap,mix,unit,type Vfx} from './vfx'

const {sin,cos,PI,min,max,floor,sqrt,hypot}=Math
const clamp=(v:number)=>max(0,min(1,v))
/** 0 before `a`, 1 after `b`, smooth between them. */
const ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
/** Rises to 1 in the middle of a..b and falls again. */
const swell=(v:number,a:number,b:number)=>v<=a||v>=b?0:sin((v-a)/(b-a)*PI)
const UP:Vec3=[0,1,0],WHITE:Vec3=[1,1,1]
const hue=(h:number):Vec3=>[0,.33,.67].map(o=>.55+.45*cos(PI*2*(h+o))) as Vec3

/** Everything a move may draw with. */
export type Stage={
  vfx:Vfx;random:()=>number
  spark(at:Vec3,v:Vec3,color:Vec3,size:number,life:number,gravity?:number):void
  ground(x:number,z:number):number
}
export type Cast=Stage&{
  /** The mouth or hand it leaves from, the middle of the user and the middle of the target. */
  from:Vec3;body:Vec3;to:Vec3
  /** Size of the user and of the target; 1 is a pet five units long. */
  k:number;foe:number
  /** 0 at the start of the move and 1 when it lands. After that `t` counts 0..1 through the aftermath. */
  p:number;t:number
  age:number;seed:number
}
/** How the user itself moves: rush in, jump, climb and dive, vanish and strike from behind, or step back to take aim. */
export type Touch='rush'|'leap'|'dive'|'vanish'|'back'
export type Move={
  kind:Kind;ms:number;touch?:Touch
  /** A move for the user itself. */
  self?:boolean
  fly(c:Cast):void
  hit?(c:Cast):void
}
export type Kind='fire'|'water'|'ice'|'electric'|'psychic'|'dragon'|'ghost'|'dark'|'fairy'|'steel'|'fighting'|'ground'|'flying'|'normal'|'light'|'grass'
export const TINT:Record<Kind,Vec3>={fire:[1,.42,.12],water:[.2,.6,1],ice:[.55,.88,1],electric:[1,.87,.22],psychic:[1,.36,.78],dragon:[.46,.36,1],
  ghost:[.56,.26,.86],dark:[.62,.1,.3],fairy:[1,.6,.84],steel:[.72,.84,.95],fighting:[1,.5,.24],ground:[.88,.55,.26],flying:[.7,.9,1],normal:[1,.86,.6],light:[1,.94,.62],grass:[.42,.92,.36]}

const foot=(c:Cast,p:Vec3=c.to):Vec3=>[p[0],c.ground(p[0],p[2])+.06,p[2]]
const rnd=(c:Stage,k=1)=>(c.random()-.5)*2*k
const near=(c:Stage,p:Vec3,r:number):Vec3=>[p[0]+rnd(c,r),p[1]+rnd(c,r),p[2]+rnd(c,r)]
/** A fixed number for part `i` of this use of the move. */
const chance=(c:Cast,i:number)=>{const s=sin((c.seed+i*12.9)*78.2)*43758.5;return s-floor(s)}
const orbit=(o:Vec3,r:number,a:number,h=0,tilt=0):Vec3=>[o[0]+cos(a)*r,o[1]+h+sin(a)*r*tilt,o[2]+sin(a)*r]
const reach=(c:Cast)=>1.15*c.foe+.35*c.k

// ---- Building blocks -------------------------------------------------------------------------

/** Light drawn into a point before a launch. */
function gather(c:Cast,at:Vec3,color:Vec3,q:number,r=1){
  if(q<=0)return
  c.vfx.ball(at,r*c.k*(.12+.4*q),color,.95)
  c.vfx.card(at,r*c.k*(.7+.7*q),color,.55,CARD.glow)
  for(let i=0;i<7;i++){const s=(c.age*1.9+i/7)%1,a=i*2.4+c.age*3,o=orbit(at,(1-s)*1.7*c.k*r,a,(1-s)*sin(i*4.1)*c.k,.4);c.vfx.pipe(o,mix(o,at,.38),.05*c.k,color,s*q,PIPE.streak)}
}
type BeamLook={w?:number;style?:number;core?:number;charge?:number;rings?:Vec3;trail?:Vec3}
/** Charge at the mouth, shoot out, then hold on the target. */
function beam(c:Cast,color:Vec3,{w=.3,style=PIPE.beam,core,charge=.32,rings,trail}:BeamLook={},from=c.from,to=c.to){
  const {vfx,p,k}=c
  if(p<charge)return gather(c,from,color,ramp(p,0,charge),w*2.6)
  const go=ramp(p,charge,charge+.24),fade=1-ramp(p,.93,1),tip=mix(from,to,go),r=w*k*(.82+.18*sin(c.age*34))*fade
  vfx.pipe(from,tip,r,color,1,style,c.seed)
  if(core!==undefined)vfx.pipe(from,tip,r*.55,color,1,core,c.seed)
  vfx.ball(from,r*1.35,color);vfx.ball(tip,r*(1.4+.25*sin(c.age*41)),color)
  vfx.card(tip,r*4.4,color,.7*fade,CARD.glow)
  if(rings){const l=gap(from,to);for(let i=0;i<5;i++){const s=(c.age*1.5+i/5)%1;if(s<go)vfx.card(mix(from,to,s),r*(1.6+s*2.6),rings,1-s*.7,CARD.ring,{normal:add(to,from,-1)})}void l}
  if(go>=1)for(let i=0;i<2;i++)c.spark(near(c,to,.3*c.foe),[rnd(c,2.6),1+c.random()*2,rnd(c,2.6)],trail??color,.13*k+.06,.4,-3)
}
type OrbLook={r?:number;style?:number;lob?:number;charge?:number;coat?:Vec3;coatStyle?:number;trail?:Vec3|((i:number)=>Vec3);from?:Vec3}
/** A ball that grows, then flies. Returns where it is. */
function orb(c:Cast,color:Vec3,{r=.42,style=BALL.orb,lob=0,charge=.42,coat,coatStyle=BALL.shell,trail,from=c.from}:OrbLook={}):Vec3{
  const {vfx,p,k}=c,q=ramp(p,0,charge),go=clamp((p-charge)/(1-charge))**1.35,at=mix(from,c.to,go)
  at[1]+=sin(go*PI)*lob*gap(from,c.to)
  const size=r*k*(.2+.8*q)*(1+.05*sin(c.age*24))
  if(q<1)gather(c,from,color,q*.7,r)
  vfx.ball(at,size,color,1,style)
  if(coat)vfx.ball(at,size*1.45,coat,.9,coatStyle,1,c.seed)
  vfx.card(at,size*2.6,coat??color,.5,CARD.glow)
  if(go>0)for(let i=0;i<3;i++)c.spark(near(c,at,size*.5),[rnd(c,.4),rnd(c,.4)+.2,rnd(c,.4)],typeof trail==='function'?trail(floor(c.random()*99)):trail??color,size*(.3+.3*c.random()),.5)
  return at
}
/** The common ending: a flash, a shell of light, a ring on the ground and flying bits. */
function blast(c:Cast,color:Vec3,size=1,at=c.to,ring=true){
  const {vfx,t}=c,r=size*(.75*c.k+.65*c.foe),q=1-(1-t)**3
  vfx.ball(at,r*(.35+.9*q),color,(1-t)**1.5,t<.3?BALL.orb:BALL.shell,1,c.seed)
  vfx.ball(at,r*(.5+1.7*q),color,1-t,BALL.dome)
  vfx.card(at,r*2.4*(.5+q*.6),color,(1-t)**2*.9,CARD.star,{spin:c.seed})
  if(ring)vfx.card(foot(c,at),r*(.6+2.5*q),color,(1-t)*.9,CARD.ring,{flat:true})
  if(t<.25)for(let i=0;i<4;i++)c.spark(near(c,at,r*.3),[rnd(c,4.4)*sqrt(size),c.random()*4*sqrt(size),rnd(c,4.4)*sqrt(size)],i&1?WHITE:color,.16*sqrt(r)+.05,.7,-5)
}
/** Flames that lick up from the ground around a point. */
function pyre(c:Cast,at:Vec3,r:number,h:number,color:Vec3,a:number,count=7){
  for(let i=0;i<count;i++){
    const o=orbit(at,r*(i?.75:0),i*2.4+c.seed),tall=h*(.6+.4*sin(c.age*13+i*2.1))*(i?.75:1.15)
    c.vfx.pipe(o,add(o,[.14*tall*sin(c.age*7+i),tall,.14*tall*cos(c.age*6+i)]),r*.5,color,a,PIPE.fire,i)
  }
}
/** Spikes that break the ground one after another from the user to the target. */
function row(c:Cast,color:Vec3,{count=9,h=1.5,w=.3,glow=.25,wide=.35,start=.15,end=.95,last=1.7}={},q=c.p){
  const a=foot(c,c.body),b=foot(c),flat=unit([b[0]-a[0],0,b[2]-a[2]],[0,0,1]),side:Vec3=[-flat[2],0,flat[0]]
  for(let i=0;i<count;i++){
    const s=(i+1)/count,rise=ramp(q,start+(end-start)*s*.82,start+(end-start)*s*.82+.13)
    if(rise<=0)continue
    const p=add(mix(a,b,s),side,(i%2?1:-1)*wide*c.k*(1-s*.4));p[1]=c.ground(p[0],p[2])-.12
    const lean=add(add(UP,flat,.32),side,(i%2?.18:-.18))
    c.vfx.gem(p,lean,h*c.k*(.6+s*last*.55)*rise,w*c.k*(.7+s*.6),color,glow*(1.35-rise*.35))
    if(rise<1)c.spark(add(p,UP,.2),[rnd(c,1.8),1.6+c.random()*2,rnd(c,1.8)],color,.16*c.k,.55,-6)
  }
}
/** Crystals or blades standing in a ring, pointing outwards. */
function crown(c:Cast,at:Vec3,color:Vec3,q:number,{count=9,r=1,h=1.2,w=.24,glow=.35,lean=.5}={}){
  for(let i=0;i<count;i++){const a=i/count*PI*2+c.seed,o=orbit(at,r*(i%2?.6:1),a);o[1]=c.ground(o[0],o[2])-.1;c.vfx.gem(o,[cos(a)*lean,1,sin(a)*lean],h*q*(i%2?1.35:.9),w,color,glow)}
}
/** A blade of light that sweeps across the target. */
function slash(c:Cast,color:Vec3,q:number,size:number,spin:number,at=c.to){
  if(q<=0||q>=1)return
  c.vfx.card(at,size*(.8+.35*q),color,swell(q,-.15,1.05),CARD.blade,{spin:spin-1.1+2.2*q})
}
/** Fists, claws and hooves: a star where it lands. */
function pow(c:Cast,color:Vec3,q:number,at:Vec3,size:number){
  if(q<=0||q>=1)return
  c.vfx.card(at,size*(.5+.8*q),color,(1-q)*1.2,CARD.star,{spin:q+at[0]});c.vfx.card(at,size*(.3+1.2*q),WHITE,1-q,CARD.ring)
}
function crackle(c:Cast,at:Vec3,r:number,color:Vec3,count=4,a=1){
  for(let i=0;i<count;i++){const w=c.age*2+i*2.4;c.vfx.bolt(orbit(at,r*.25,w,-.2*r),orbit(at,r*(.8+.3*sin(i*7)),w+.9,r*sin(i*5.1)*.8),.035*c.k+.02,color,i+floor(c.age*9),a,false)}
}
/** A strike of lightning from the sky. */
function sky(c:Cast,at:Vec3,color:Vec3,w:number,seed=0,a=1,h=11){
  c.vfx.bolt([at[0]+1.2*sin(seed*3),at[1]+h,at[2]+1.2*cos(seed*5)],at,w,color,seed,a)
}
/** Snow and wind across an area. */
function gale(c:Cast,at:Vec3,r:number,color:Vec3,a:number,snow=true){
  for(let i=0;i<3;i++)c.vfx.card(add(at,UP,(i-.8)*r*.42),r*(1-.12*i),color,a*.6,CARD.ring,{flat:true,spin:c.age*3})
  c.vfx.ball(at,r,color,a*.55,BALL.shell,.8,c.seed)
  for(let i=0;i<4;i++){const w=c.random()*PI*2,o=orbit(at,r*(.3+.7*c.random()),w,rnd(c,.6*r));c.spark(o,[-sin(w)*4,-.6,cos(w)*4],snow?WHITE:color,.1+.05*c.k,.5)}
}
/** Energy that cloaks a charging body, stretched behind it. */
function cloak(c:Cast,color:Vec3,q:number,style=PIPE.flame,size=1){
  if(q<=0)return
  const ahead=unit(add(c.to,c.body,-1),[0,0,1]),r=(.62*c.k+.12)*size
  c.vfx.ball(add(c.body,ahead,r*.6),r*1.25,color,.55*q,BALL.shell,1,c.seed);c.vfx.ball(c.body,r*1.6,color,.7*q,BALL.dome)
  c.vfx.pipe(add(c.body,ahead,-r*5*q),add(c.body,ahead,r),r*1.1,color,.8*q,style+TAPER,c.seed)
  for(let i=0;i<2;i++)c.spark(near(c,c.body,r),[rnd(c,.8),rnd(c,.8),rnd(c,.8)],color,.2*c.k+.05,.5)
}
const behind=(c:Cast,by:number)=>add(c.to,unit(add(c.to,c.body,-1),[0,0,1]),by)
const beamOf=(kind:Kind,color:Vec3,look:BeamLook,size=1,ms=1700):Move=>({kind,ms,fly:c=>beam(c,color,look),hit:c=>blast(c,color,size)})
const orbOf=(kind:Kind,color:Vec3,look:OrbLook,size=1,ms=1500):Move=>({kind,ms,fly:c=>{orb(c,color,look)},hit:c=>blast(c,color,size)})
/** Several quick blows on the target while the user is next to it. */
const flurry=(kind:Kind,color:Vec3,count:number,style:(c:Cast,q:number,at:Vec3,i:number)=>void,ms=1700,touch:Touch='rush'):Move=>({kind,ms,touch,
  fly(c){for(let i=0;i<count;i++){const q=(c.p-.58-.34*i/count)/.2;if(q>0&&q<1)style(c,q,add(c.to,[(chance(c,i)-.5)*1.3*c.foe,(chance(c,i+9)-.4)*c.foe,(chance(c,i+5)-.5)*1.3*c.foe]),i)}},
  hit:c=>blast(c,color,.9)})
const ghostfire:Vec3=[.62,.3,1],night:Vec3=[.45,.12,.7],aqua:Vec3=[.35,.86,1],emerald:Vec3=[.2,1,.5],gold:Vec3=[1,.82,.3],rose:Vec3=[1,.45,.8]

/** The green Z that Zygarde burns into the ground. */
function zed(c:Cast,color:Vec3,q:number,a:number,size:number){
  const o=foot(c),f=unit([c.to[0]-c.body[0],0,c.to[2]-c.body[2]],[0,0,1]),s:Vec3=[-f[2],0,f[0]]
  const at=(u:number,v:number)=>{const p=add(add(o,s,u*size),f,v*size);p[1]=c.ground(p[0],p[2])+.1;return p}
  const way=[at(-1,1),at(1,1),at(-1,-1),at(1,-1)]
  for(let i=0;i<3;i++){const go=clamp(q*3-i);if(go>0)c.vfx.pipe(way[i],mix(way[i],way[i+1],go),.13*size,color,a)}
  const i=min(2,floor(q*3));return mix(way[i],way[i+1],clamp(q*3-i))
}
/** A small ghost: a pale head with a trailing tail. */
function wisp(c:Cast,at:Vec3,back:Vec3,r:number,a=1){
  c.vfx.pipe(at,add(at,back,r*4),r*.75,ghostfire,a*.8,PIPE.flame,at[0]);c.vfx.ball(at,r,[.75,.55,1],a);c.vfx.card(at,r*3,ghostfire,a*.5,CARD.glow)
}
const volley=(c:Cast,i:number,n:number,spread=.42)=>clamp((c.p-.3-spread*i/n)/(.7-spread))

// ---- The moves -------------------------------------------------------------------------------

export const MOVES:Record<string,Move>={
  // Gen 1
  'Psystrike':{kind:'psychic',ms:2000,
    fly(c){
      // Psychic waves turn solid as a sphere of orbs, then close in on the target.
      const n=16,close=ramp(c.p,.55,.97),r=reach(c)*1.9*(1-close*.9)
      gather(c,c.from,rose,1-ramp(c.p,.2,.45),.6)
      for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,s=sqrt(1-y*y),a=i*2.4+c.age*2.6,on=ramp(c.p,.1+.022*i,.2+.022*i),o=add(c.to,[cos(a)*s*r,y*r,sin(a)*s*r]);c.vfx.ball(mix(c.from,o,on),(.13+.1*c.foe)*on,i%3?rose:[.62,.4,1],on);if(on===1)c.vfx.card(o,.34*c.foe,rose,.4,CARD.glow)}
      if(c.p>.4)c.vfx.ball(c.to,r*1.02,[.8,.45,1],.5*ramp(c.p,.4,.6),BALL.shell,1,c.seed)
    },hit:c=>{blast(c,rose,1.15);c.vfx.ball(c.to,reach(c)*(.4+2*c.t),[.7,.45,1],1-c.t,BALL.prism)}},
  'Psystrike (Anime)':{kind:'psychic',ms:1900,
    fly(c){const at=orb(c,[.55,.45,1],{r:.72,charge:.5,coat:[.75,.4,1]});c.vfx.ball(at,.5*c.k,night,.65,BALL.dark);crackle(c,at,1.15*c.k,[.85,.7,1],3)},hit:c=>{blast(c,[.7,.45,1],1.35);for(let i=0;i<3;i++)c.vfx.ball(c.to,reach(c)*(.3+c.t*(1+i*.6)),rose,(1-c.t)*.8,BALL.dome)}},
  'Psychic':{kind:'psychic',ms:1700,fly(c){
    gather(c,c.from,rose,1-ramp(c.p,.35,.6),.5)
    for(let i=0;i<5;i++){const s=(c.age*1.1+i/5)%1;c.vfx.card(mix(c.from,c.to,s*ramp(c.p,.05,.35)),(.35+s*1.1)*c.k,rose,(1-s)*.8,CARD.ring,{normal:add(c.to,c.from,-1)})}
    c.vfx.ball(c.to,reach(c)*(1.25+.12*sin(c.age*22)),rose,ramp(c.p,.3,.6)*.9,BALL.shell,1,c.seed)
  },hit:c=>blast(c,rose,1)},
  'Psyshock':{kind:'psychic',ms:1700,fly(c){
    for(let i=0;i<9;i++){const q=volley(c,i,9),a=i/9*PI*2,o=add(orbit(c.body,1.1*c.k+.4,a+c.age,.6*c.k,.5),UP,.4),at=mix(o,c.to,q*q);if(q<1)c.vfx.gem(at,q?add(c.to,o,-1):UP,.5*c.k+.15,.12*c.k+.05,[1,.5,.9],.8)}
  },hit:c=>blast(c,rose,.95)},
  'Drain Punch':{kind:'fighting',ms:1400,touch:'rush',fly(c){const at=mix(c.body,c.to,.3);c.vfx.ball(at,.3*c.k+.1,[.5,1,.45],ramp(c.p,.1,.4),BALL.shell);pow(c,[.6,1,.4],(c.p-.86)/.14,c.to,reach(c))},
    hit(c){blast(c,[.6,1,.4],.7);for(let i=0;i<8;i++){const q=clamp(c.t*1.6-i*.07),o=orbit(c.to,.6*c.foe,i*.8,.4);if(q>0&&q<1)c.vfx.ball(mix(o,c.body,q),.11*c.k+.05,[.5,1,.45])}}},
  'Psycho Cut':{kind:'psychic',ms:1300,fly(c){for(let i=0;i<3;i++){const q=volley(c,i,3,.3);if(q>0&&q<1)c.vfx.card(mix(c.from,c.to,q),.8*c.k+.25,[.95,.5,1],1,CARD.blade,{spin:(i-1)*.9+c.age*5})}gather(c,c.from,rose,1-ramp(c.p,.25,.35),.5)},hit:c=>{blast(c,rose,.8);slash(c,rose,c.t*2,reach(c)*1.5,.6)}},
  'Brick Break':{kind:'fighting',ms:1250,touch:'leap',fly(c){pow(c,TINT.fighting,(c.p-.84)/.16,c.to,reach(c)*1.2)},hit(c){blast(c,TINT.fighting,.8);for(let i=0;i<8;i++){const a=i*.8,r=reach(c)*c.t*2;c.vfx.gem(add(c.to,[cos(a)*r,r*(.7-c.t*1.4)+.2*sin(i*3),sin(a)*r]),[cos(a+c.t*9),1,sin(a)],.3*c.foe+.1,.12*c.foe+.05,[.8,.92,1],.4,1-c.t)}}},
  'Ice Punch':{kind:'ice',ms:1300,touch:'rush',fly(c){c.vfx.ball(mix(c.body,c.to,.25),.3*c.k+.1,TINT.ice,ramp(c.p,.1,.4),BALL.shell);pow(c,TINT.ice,(c.p-.85)/.15,c.to,reach(c))},hit(c){blast(c,TINT.ice,.8);crown(c,foot(c),[.7,.93,1],ramp(c.t,0,.15)*(1-ramp(c.t,.7,1)),{r:.8*c.foe,h:1.1*c.foe,w:.18*c.foe})}},
  'Aura Sphere':{kind:'fighting',ms:1350,fly(c){const at=orb(c,[.3,.65,1],{r:.4,charge:.45,coat:[.45,.8,1]});c.vfx.card(at,.8*c.k,[.5,.85,1],.8,CARD.ring,{spin:c.age*9,normal:[cos(c.age*7),sin(c.age*9),.5]})},hit:c=>blast(c,[.4,.75,1],1)},
  'Shadow Ball':{kind:'ghost',ms:1450,fly(c){const at=orb(c,ghostfire,{r:.42,style:BALL.dark,coat:night,trail:night});crackle(c,at,.62*c.k,ghostfire,2)},hit:c=>{blast(c,ghostfire,.95);c.vfx.ball(c.to,reach(c)*(1-c.t)*.9,night,1-c.t,BALL.dark)}},
  'Ice Beam':{kind:'ice',ms:1600,fly:c=>{beam(c,[.5,.86,1],{w:.2,core:PIPE.coil,trail:WHITE});const o=mix(c.from,c.to,.5);if(c.p>.55)crackle(c,o,.4*c.k,WHITE,2,.6)},hit(c){blast(c,TINT.ice,.75);crown(c,foot(c),[.7,.94,1],ramp(c.t,0,.18)*(1-ramp(c.t,.75,1)),{r:.95*c.foe,h:1.4*c.foe,w:.2*c.foe})}},

  // Gen 2
  'Sacred Fire':{kind:'fire',ms:2100,fly(c){
    // A burning wheel in Ho-Oh's rainbow colours rolls out, then rises as a pillar.
    const go=ramp(c.p,.3,.8),at=mix(c.from,c.to,go)
    gather(c,c.from,gold,1-ramp(c.p,.3,.4),.9)
    for(let i=0;i<10;i++){const a=i/10*PI*2+c.age*9,o=add(at,[cos(a)*.75*c.k,sin(a)*.75*c.k,.2*sin(a*2)]);c.vfx.pipe(o,add(o,[-sin(a)*.6*c.k,cos(a)*.6*c.k,0]),.17*c.k,i%5<3?[1,.5,.12]:hue(i/10),ramp(c.p,.1,.3),PIPE.flame,i)}
    c.vfx.ball(at,.36*c.k,gold,ramp(c.p,.1,.3))
    if(c.p>.72)pyre(c,foot(c),.8*c.foe,2.6*c.foe*ramp(c.p,.72,1),[1,.6,.15],1)
  },hit(c){blast(c,[1,.55,.15],1.2);pyre(c,foot(c),1.1*c.foe,3.6*c.foe*(1-c.t*.6),[1,.6,.18],1-c.t,9);for(let i=0;i<3;i++)c.spark(near(c,c.to,.8*c.foe),[rnd(c,1),2+c.random()*2,rnd(c,1)],hue(c.random()),.18,1)}},
  'Fire Blast':{kind:'fire',ms:1700,fly(c){
    // Five arms, like the character for "great".
    const go=ramp(c.p,.38,1),at=mix(c.from,c.to,go*go),r=(.35+.85*ramp(c.p,.2,.9))*c.k
    gather(c,c.from,TINT.fire,1-ramp(c.p,.38,.45),.8)
    if(c.p>.25){const {right,up}=c.vfx;c.vfx.ball(at,r*.34,gold);for(const a of [PI/2,.15,PI-.15,-PI*.3,-PI*.7])c.vfx.pipe(at,add(add(at,right,cos(a)*r*1.5),up,sin(a)*r*1.5),r*.42,TINT.fire,1,PIPE.fire,a)}
  },hit(c){blast(c,TINT.fire,1.15);pyre(c,foot(c),.9*c.foe,2*c.foe,TINT.fire,1-c.t)}},
  'Flamethrower':{kind:'fire',ms:1700,fly:c=>beam(c,TINT.fire,{w:.42,style:PIPE.flame,core:PIPE.flame,charge:.22,trail:gold}),hit(c){blast(c,TINT.fire,.8);pyre(c,foot(c),.7*c.foe,1.4*c.foe,TINT.fire,1-c.t,5)}},
  'Aeroblast':{kind:'flying',ms:1900,fly(c){const at=orb(c,[.72,.93,1],{r:.55,charge:.45,coat:WHITE,trail:WHITE}),d=add(c.to,c.from,-1);for(let i=0;i<4;i++)c.vfx.card(add(at,unit(d),-i*.55*c.k),(.95-.14*i)*c.k,[.7,.95,1],.95-.2*i,CARD.ring,{normal:d,spin:c.age*8+i});if(c.p>.45)c.vfx.pipe(add(at,unit(d),-2.6*c.k),at,.5*c.k,[.7,.93,1],.75,PIPE.coil)},
    hit(c){blast(c,[.75,.95,1],1.2);const o=foot(c);c.vfx.pipe(o,add(o,UP,4*c.foe),1.7*c.foe,[.75,.95,1],1-c.t,PIPE.funnel,c.seed)}},
  'Aeroblast (Anime)':{kind:'flying',ms:2000,fly:c=>beam(c,[.62,.82,1],{w:.42,style:PIPE.coil,core:PIPE.beam,charge:.36,rings:WHITE,trail:WHITE}),hit:c=>blast(c,[.7,.9,1],1.25)},
  'Hydro Pump':{kind:'water',ms:1700,fly:c=>beam(c,TINT.water,{w:.4,style:PIPE.water,charge:.24,rings:[.75,.95,1],trail:[.75,.95,1]}),hit(c){blast(c,TINT.water,.95);for(let i=0;i<3;i++)c.spark(c.to,[rnd(c,3),3+c.random()*2,rnd(c,3)],[.8,.96,1],.2,.7,-8)}},
  'Blizzard':{kind:'ice',ms:2100,fly(c){const q=ramp(c.p,.1,.5);gale(c,mix(c.body,c.to,ramp(c.p,.15,.6)),reach(c)*(1+1.1*q),TINT.ice,q);for(let i=0;i<7;i++){const s=(c.age*.9+i/7)%1;c.vfx.card(add(mix(c.from,c.to,s),[sin(i*3)*1.1*c.k,cos(i*2)*.7*c.k,cos(i*4)*c.k]),.28*c.k+.08,WHITE,q*sin(s*PI),CARD.flake,{spin:c.age*4+i})}},hit(c){blast(c,TINT.ice,1);crown(c,foot(c),[.75,.95,1],ramp(c.t,0,.15)*(1-ramp(c.t,.8,1)),{count:11,r:1.3*c.foe,h:1.5*c.foe,w:.22*c.foe})}},

  // Gen 3
  'Dragon Ascent':{kind:'flying',ms:2700,touch:'dive',fly(c){
    // Climb with the wind, then fall on the target wrapped in emerald light.
    cloak(c,emerald,ramp(c.p,.08,.4),PIPE.coil,1.15)
    if(c.p>.55){const top=add(c.body,UP,.4);c.vfx.pipe(add(top,UP,5*c.k),c.body,.95*c.k,emerald,ramp(c.p,.55,.7)*.8,PIPE.coil+TAPER);c.vfx.card(c.body,2.4*c.k,[1,.9,.4],.6,CARD.glow)}
    else for(let i=0;i<3;i++)c.vfx.card([c.body[0],c.ground(c.body[0],c.body[2])+i*1.1,c.body[2]],(1.2+.4*i)*c.k,[.6,1,.8],.6*(1-c.p),CARD.ring,{flat:true,spin:c.age*5})
  },hit(c){blast(c,emerald,1.7);c.vfx.card(foot(c),2.6*c.foe+c.k,[.5,1,.6],1-c.t,CARD.crack,{flat:true,t:ramp(c.t,0,.2),seed:c.seed});const o=foot(c);c.vfx.pipe(o,add(o,UP,6*c.foe),1.1*c.foe,emerald,1-c.t,PIPE.column)}},
  'Extreme Speed':{kind:'normal',ms:950,touch:'rush',fly(c){const d=unit(add(c.to,c.body,-1),[0,0,1]),[u,v]=around(d);for(let i=0;i<8;i++){const a=i*.8,o=add(add(c.body,u,cos(a)*.8*c.k),v,sin(a)*.8*c.k);c.vfx.pipe(add(o,d,-3.2*c.k*ramp(c.p,.25,.7)),o,.03*c.k+.015,WHITE,.8)}cloak(c,[.85,.97,1],ramp(c.p,.25,.5)*.7,PIPE.beam,.5)},hit:c=>blast(c,[.9,.97,1],.8)},
  'Dragon Pulse':{kind:'dragon',ms:1700,fly:c=>{beam(c,[.4,.62,1],{w:.34,style:PIPE.coil,core:PIPE.flame,rings:[.7,.5,1],trail:[.6,.45,1]});if(c.p>.32){const at=mix(c.from,c.to,ramp(c.p,.32,.56)),d=unit(add(c.to,c.from,-1));for(const s of [-1,1])c.vfx.gem(add(at,UP,.2*s*c.k),add(d,UP,.5*s),.75*c.k,.16*c.k,[.55,.6,1],.9)}},hit:c=>blast(c,[.5,.5,1],1)},
  'Hyper Beam':{kind:'normal',ms:2000,fly:c=>beam(c,[1,.62,.24],{w:.5,charge:.42,rings:[1,.85,.5],trail:gold}),hit:c=>blast(c,[1,.66,.28],1.4)},
  'Precipice Blades':{kind:'ground',ms:2200,fly(c){c.vfx.card(foot(c,c.body),2.6*c.k,[1,.36,.08],1-ramp(c.p,.7,1),CARD.crack,{flat:true,t:ramp(c.p,0,.25),seed:c.seed});row(c,[.62,.2,.12],{count:14,h:2.1,w:.34,glow:.5,wide:.62,last:2.1})},hit(c){blast(c,[1,.4,.1],1.2);crown(c,foot(c),[.7,.24,.13],1-ramp(c.t,.6,1),{count:7,r:1*c.foe,h:3.4*c.foe,w:.34*c.foe,glow:.45,lean:.3})}},
  'Earth Power':{kind:'ground',ms:1600,fly(c){const o=foot(c);c.vfx.card(o,2.1*c.foe,[1,.45,.12],ramp(c.p,.15,.5),CARD.crack,{flat:true,t:ramp(c.p,.15,.75),seed:c.seed});if(c.p>.6)for(let i=0;i<4;i++)c.spark(orbit(o,c.foe*c.random(),c.random()*7),[0,3+c.random()*2,0],[1,.6,.25],.18,.6,-5)},hit(c){blast(c,[1,.5,.16],1);const o=foot(c);for(let i=0;i<5;i++){const a=orbit(o,i?.9*c.foe:0,i*1.6+c.seed);c.vfx.pipe(a,add(a,UP,(i?2:3.6)*c.foe*sin(min(1,c.t*1.4)*PI)),.42*c.foe,[1,.5,.15],1,PIPE.fire,i)}}},
  'Origin Pulse':{kind:'water',ms:2300,fly(c){
    // A ring of glowing orbs above the user, each firing its own blue ray.
    const n=11,hub=add(c.body,UP,1.7*c.k)
    c.vfx.card(hub,1.75*c.k,aqua,ramp(c.p,.05,.3)*(1-ramp(c.p,.9,1)),CARD.seal,{flat:true})
    for(let i=0;i<n;i++){const a=i/n*PI*2+c.age*.8,on=ramp(c.p,.05+.02*i,.2+.02*i),o=orbit(hub,1.6*c.k,a);c.vfx.ball(o,.2*c.k*on,[.2,.65,1]);const q=volley(c,i,n,.3);if(q>0){const goal=add(c.to,[cos(i*2.4)*.55*c.foe,sin(i*1.7)*.4*c.foe,sin(i*2.4)*.55*c.foe]);c.vfx.pipe(o,mix(o,goal,min(1,q*2.2)),.15*c.k*(1-ramp(q,.85,1)),[.2,.62,1])}}
  },hit(c){blast(c,[.25,.7,1],1.4);const o=foot(c);c.vfx.pipe(o,add(o,UP,5*c.foe),1.2*c.foe,[.35,.8,1],1-c.t,PIPE.water)}},
  'Thunder':{kind:'electric',ms:1700,fly(c){const h=add(c.to,UP,6+2*c.foe);for(let i=0;i<5;i++)c.vfx.ball(orbit(h,1.1*c.foe,i*1.3+c.age*.4),(.7+.25*sin(i))*c.foe+.3,[.35,.36,.5],ramp(c.p,0,.35)*.95,BALL.dark,.6);if(c.p>.4&&(c.age*9%1)<.45)crackle(c,h,1.5*c.foe,TINT.electric,3)},hit(c){if(c.t<.55)for(let i=0;i<3;i++)sky(c,foot(c),i?[1,.95,.6]:TINT.electric,(.1+.06*c.foe)*(1-c.t),i,1-c.t,8);blast(c,TINT.electric,1.1)}},
  'Psycho Boost':{kind:'psychic',ms:2100,fly(c){const at=orb(c,[.95,.35,.85],{r:.8,charge:.55,coat:[.45,.55,1],coatStyle:BALL.prism,trail:hue});for(let i=0;i<3;i++)c.vfx.card(at,(1+.25*i)*c.k,hue(c.age+i/3),.8,CARD.ring,{normal:[sin(c.age*4+i*2),1,cos(c.age*3+i)]})},hit:c=>{blast(c,[1,.45,.9],1.5);c.vfx.ball(c.to,reach(c)*(.5+1.7*c.t),WHITE,1-c.t,BALL.prism)}},
  'Mist Ball':{kind:'psychic',ms:1700,fly(c){const at=orb(c,[1,.78,.92],{r:.5,coat:WHITE,trail:i=>i&1?WHITE:[1,.75,.9]});for(let i=0;i<5;i++)c.vfx.ball(orbit(at,.5*c.k,i*1.26+c.age*3,0,.6),.3*c.k,[1,.86,.95],.35,BALL.dome)},hit(c){blast(c,[1,.75,.9],.95);for(let i=0;i<7;i++)c.vfx.ball(orbit(c.to,reach(c)*c.t*1.3,i*.9),.7*c.foe*(1-c.t*.4),[1,.88,.96],(1-c.t)*.55,BALL.shell)}},
  'Luster Purge':{kind:'psychic',ms:1700,fly(c){beam(c,[.72,.78,1],{w:.4,charge:.42,rings:[.9,.75,1]});c.vfx.card(c.from,2.2*c.k*ramp(c.p,.1,.4),[.75,.8,1],.8*(1-ramp(c.p,.8,1)),CARD.star,{spin:c.age})},hit:c=>{blast(c,[.8,.84,1],1.3);c.vfx.card(c.to,reach(c)*3,WHITE,(1-c.t)**2,CARD.star,{spin:c.t})}},

  // Gen 4
  'Judgment':{kind:'light',ms:2700,fly(c){
    // One sphere climbs from Arceus, bursts high above, and light rains down.
    const top=add(mix(c.body,c.to,.6),UP,8),go=ramp(c.p,.22,.5),at=mix(add(c.body,UP,1.2*c.k),top,go)
    if(c.p<.55){c.vfx.ball(at,.6*c.k*ramp(c.p,0,.25),gold);c.vfx.card(at,2*c.k,gold,.7,CARD.star,{spin:c.age*2});c.vfx.card(c.body,2*c.k,gold,.8*(1-go),CARD.seal)}
    else{c.vfx.card(top,3*c.k*swell(c.p,.5,.75)+1.2,[1,.95,.7],1-ramp(c.p,.85,1),CARD.star,{spin:c.age});for(let i=0;i<26;i++){const s=(c.p-.55-.015*i)/.2;if(s<=0||s>=1)continue;const a=i*2.4,r=sqrt(i/26)*(2.8+1.8*c.foe),b=[c.to[0]+cos(a)*r,0,c.to[2]+sin(a)*r] as Vec3;b[1]=c.ground(b[0],b[2]);const h=mix(top,b,s*s);c.vfx.pipe(add(h,unit(add(top,b,-1)),2.6),h,.24,hue(i/26),1,PIPE.beam+TAPER);c.vfx.ball(h,.27,[1,.93,.6]);if(s>.93)c.spark(b,[rnd(c,2),2,rnd(c,2)],gold,.22,.5,-3)}}
  },hit:c=>{blast(c,gold,1.6);const o=foot(c);c.vfx.pipe(o,add(o,UP,8),.9*c.foe,[1,.95,.7],1-c.t,PIPE.column)}},
  'Roar of Time':{kind:'dragon',ms:2500,fly(c){
    const o=foot(c),turn=ramp(c.p,.05,.3)
    c.vfx.card(o,2.5*c.foe+.8,[.45,.78,1],turn*.95,CARD.clock,{flat:true});c.vfx.card(add(c.body,UP,.7*c.k),2.1*c.k,[.45,.78,1],turn*(1-ramp(c.p,.5,.7)),CARD.clock)
    beam(c,[.42,.7,1],{w:.55,charge:.46,core:PIPE.coil,rings:WHITE,trail:WHITE})
  },hit(c){blast(c,[.5,.78,1],1.6);c.vfx.card(foot(c),(2.5+3*c.t)*c.foe+.8,[.6,.86,1],1-c.t,CARD.clock,{flat:true});for(let i=0;i<9;i++){const a=i*.7+c.seed,r=reach(c)*2.4*(1-(1-c.t)**2);c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2.3)*r*.5,sin(a)*r]),[cos(a),sin(i),sin(a)],.55*c.foe,.14*c.foe,[.55,.82,1],.7,1-c.t)}}},
  'Flash Cannon':beamOf('steel',[.85,.93,1],{w:.32,charge:.4,rings:[.95,.98,1],trail:WHITE},1.05),
  'Spacial Rend':{kind:'dragon',ms:1900,fly(c){
    const q=ramp(c.p,.42,1),at=mix(c.from,c.to,q),d=add(c.to,c.from,-1)
    c.vfx.ball(add(c.body,UP,.5*c.k),.4*c.k*ramp(c.p,0,.35)*(1-q),[1,.5,.85]);gather(c,c.from,[1,.45,.85],1-ramp(c.p,.38,.46),.7)
    if(q>0){c.vfx.card(at,(1.1+1.2*q)*c.k,[1,.42,.86],1,CARD.blade,{spin:.5+.5*q});c.vfx.card(add(at,unit(d),-.5*c.k),(.9+.8*q)*c.k,[.72,.35,1],.7,CARD.blade,{spin:.7+.5*q});for(let i=0;i<3;i++)c.spark(near(c,at,.7*c.k),[rnd(c,.6),rnd(c,.6),rnd(c,.6)],i?[1,.6,.9]:WHITE,.17*c.k,.6)}
  },hit(c){blast(c,[1,.45,.85],1.1);for(let i=0;i<3;i++)c.vfx.card(add(c.to,[(chance(c,i)-.5)*c.foe,(i-1)*.5*c.foe,(chance(c,i+4)-.5)*c.foe]),(2.1-.4*i)*c.foe*swell(c.t,-.35,1),[1,.45,.9],1-c.t*.3,CARD.rift,{spin:.7+i*1.05,seed:i})}},
  'Shadow Force':{kind:'ghost',ms:2300,touch:'vanish',fly(c){const o=foot(c,c.body),b=foot(c,behind(c,1.3*c.foe));c.vfx.card(o,1.7*c.k,[.62,.1,.35],swell(c.p,0,.5),CARD.portal,{flat:true});c.vfx.card(b,1.9*c.k,[.72,.12,.4],ramp(c.p,.4,.6),CARD.portal,{flat:true});if(c.p>.2&&c.p<.8){const s=mix(o,b,ramp(c.p,.25,.65));c.vfx.card(s,1*c.k,night,.95,CARD.portal,{flat:true})}if(c.p>.75)cloak(c,[.7,.1,.4],ramp(c.p,.75,.95),PIPE.dark)},
    hit(c){blast(c,[.75,.14,.42],1.35);c.vfx.ball(c.to,reach(c)*1.5*(1-c.t),night,1-c.t,BALL.dark);for(let i=0;i<6;i++){const a=i*1.05+c.seed;c.vfx.tendril(c.to,add(c.to,[cos(a)*2.3*c.foe*c.t,sin(i*2)*c.foe*c.t,sin(a)*2.3*c.foe*c.t]),.16*c.foe,[.7,.1,.4],1-c.t,PIPE.dark,i)}}},
  'Shadow Claw':flurry('ghost',ghostfire,2,(c,q,at,i)=>c.vfx.card(at,reach(c)*1.1,ghostfire,1-q*.6,CARD.claw,{spin:i?.7:-.7,t:ramp(q,0,.5)}),1350),
  'Earthquake':{kind:'ground',ms:1700,fly(c){const o=foot(c,c.body);for(let i=0;i<3;i++){const s=clamp(c.p*1.5-i*.18);if(s>0&&s<1)c.vfx.card(o,gap(o,foot(c))*1.25*s+.3,[.9,.62,.32],1-s,CARD.ring,{flat:true})}c.vfx.card(o,gap(o,foot(c))*1.15,[.85,.42,.14],.9*(1-ramp(c.p,.85,1)),CARD.crack,{flat:true,t:c.p,seed:c.seed});row(c,[.55,.42,.32],{count:10,h:.8,w:.34,glow:.05,wide:.6,last:1})},hit(c){blast(c,[.9,.62,.32],1);crown(c,foot(c),[.56,.43,.33],1-ramp(c.t,.5,1),{r:1*c.foe,h:1*c.foe,w:.3*c.foe,glow:.05})}},
  'Phantom Force':{kind:'ghost',ms:2000,touch:'vanish',fly(c){const b=add(behind(c,1.4*c.foe),UP,.3);c.vfx.card(c.body,1.6*c.k,ghostfire,swell(c.p,0,.42),CARD.portal);c.vfx.card(b,1.8*c.k,ghostfire,ramp(c.p,.5,.7),CARD.portal);if(c.p>.75)cloak(c,ghostfire,ramp(c.p,.75,.9),PIPE.dark,.8)},hit:c=>blast(c,ghostfire,1.1)},
  'Shadow Sneak':{kind:'ghost',ms:1250,fly(c){const a=foot(c,c.body),b=foot(c);for(let i=0;i<9;i++){const s=ramp(c.p,.05,.9)-i*.045;if(s<=0)continue;const p=mix(a,b,s);p[0]+=.35*sin(s*13)*c.k;p[1]=c.ground(p[0],p[2])+.07;c.vfx.card(p,(.62-.045*i)*c.k,[.4,.12,.55],.95,CARD.portal,{flat:true})}},hit(c){blast(c,ghostfire,.8);crown(c,foot(c),[.2,.08,.3],sin(min(1,c.t*1.2)*PI),{count:7,r:.8*c.foe,h:2*c.foe,w:.18*c.foe,glow:.12,lean:-.3})}},
  'Crush Grip':{kind:'normal',ms:2000,touch:'rush',fly(c){
    // Two huge hands of force close on the target.
    const q=ramp(c.p,.55,.98),d=unit(add(c.to,c.body,-1),[0,0,1]),s=unit(cross(UP,d)),r=reach(c)
    if(c.p>.35)for(const k of [-1,1])for(let i=0;i<4;i++){const palm=add(add(c.to,s,k*r*(2-1.15*q)),UP,(i-1.4)*.5*r);c.vfx.gem(add(palm,s,k*.3*r),add([s[0]*-k,0,s[2]*-k],d,i%2?.25:-.1),1.25*r,.26*r,[1,.8,.42],.6,ramp(c.p,.35,.55))}
    cloak(c,gold,ramp(c.p,.1,.4)*.6,PIPE.beam,.8)
  },hit(c){blast(c,gold,1.4);c.vfx.card(foot(c),2.4*c.foe,gold,1-c.t,CARD.crack,{flat:true,t:1,seed:c.seed})}},
  'Giga Impact':{kind:'normal',ms:1500,touch:'rush',fly(c){cloak(c,[.75,.45,1],ramp(c.p,.1,.45),PIPE.coil,1.2);cloak(c,gold,ramp(c.p,.4,.7)*.6,PIPE.flame,.8)},hit:c=>blast(c,[1,.75,.4],1.7)},
  'Hammer Arm':{kind:'fighting',ms:1500,touch:'leap',fly(c){const q=ramp(c.p,.8,1);if(c.p>.4)c.vfx.gem(add(c.to,UP,(3-2.2*q)*c.foe+.6),[0,-1,0],1.3*c.k,.62*c.k,[1,.85,.55],.35,ramp(c.p,.4,.6))},hit(c){blast(c,TINT.fighting,1.2);c.vfx.card(foot(c),2*c.foe,[1,.6,.3],1-c.t,CARD.crack,{flat:true,t:1,seed:c.seed})}},
  'Heavy Slam':{kind:'steel',ms:1700,touch:'leap',fly(c){cloak(c,TINT.steel,ramp(c.p,.3,.6)*.8,PIPE.beam,.9);c.vfx.card(foot(c),2*c.foe*ramp(c.p,.4,1),[.1,.1,.15],.5,CARD.portal,{flat:true})},hit(c){blast(c,TINT.steel,1.5);crown(c,foot(c),[.5,.5,.55],1-ramp(c.t,.5,1),{r:1.5*c.foe,h:.9*c.foe,w:.26*c.foe,glow:.1,lean:1})}},
  'Magma Storm':{kind:'fire',ms:2300,fly(c){const q=ramp(c.p,.3,.7),o=foot(c);beam({...c,p:min(1,c.p*1.9)},TINT.fire,{w:.3,style:PIPE.flame,charge:.25});if(q>0){c.vfx.pipe(o,add(o,UP,4.6*c.foe*q),1.9*c.foe,[1,.36,.08],1,PIPE.funnel,c.seed);c.vfx.pipe(o,add(o,UP,3.6*c.foe*q),1.3*c.foe,[1,.7,.2],1,PIPE.funnel,c.seed+2);c.vfx.card(o,2.2*c.foe,[1,.4,.1],q,CARD.crack,{flat:true,t:q,seed:c.seed});for(let i=0;i<3;i++){const a=c.random()*7;c.spark(orbit(o,1.5*c.foe,a),[-sin(a)*3,3,cos(a)*3],gold,.2,.7)}}},hit(c){blast(c,TINT.fire,1.4);const o=foot(c);c.vfx.pipe(o,add(o,UP,5*c.foe),(2+c.t)*c.foe,[1,.4,.1],1-c.t,PIPE.funnel,c.seed)}},

  // Gen 5
  'Blue Flare':{kind:'fire',ms:2100,fly(c){const at=orb(c,[.2,.5,1],{r:.85,charge:.55,coat:[.3,.75,1],trail:[.35,.75,1],from:add(c.from,UP,.9*c.k)});for(let i=0;i<5;i++)c.vfx.pipe(at,add(at,[sin(i*2+c.age*4)*.7*c.k,(.9+.3*sin(i+c.age*9))*c.k,cos(i*2+c.age*4)*.7*c.k]),.42*c.k,[.25,.6,1],1,PIPE.fire,i)},hit(c){blast(c,[.25,.6,1],1.6);pyre(c,foot(c),1.3*c.foe,3.4*c.foe*(1-c.t*.5),[.2,.55,1],1-c.t,10)}},
  'Fusion Flare':{kind:'fire',ms:2000,fly(c){const at=orb(c,[1,.45,.12],{r:.9,charge:.55,coat:[1,.75,.25],trail:gold,from:add(c.from,UP,1.3*c.k)});c.vfx.card(at,2.4*c.k,[1,.6,.2],.7,CARD.star,{spin:c.age});c.vfx.card(at,1.35*c.k,gold,.8,CARD.ring,{normal:[sin(c.age*3),1,cos(c.age*3)]})},hit(c){blast(c,[1,.45,.12],1.7);pyre(c,foot(c),1.2*c.foe,2.8*c.foe,[1,.5,.14],1-c.t,8)}},
  'Bolt Strike':{kind:'electric',ms:1700,touch:'rush',fly(c){cloak(c,[.3,.7,1],ramp(c.p,.08,.45),PIPE.beam,1.15);crackle(c,c.body,1.3*c.k,[.55,.88,1],5,ramp(c.p,.05,.3));if(c.p<.35)sky(c,c.body,[.5,.85,1],.07*c.k,floor(c.p*20),1,8)},hit(c){blast(c,[.4,.78,1],1.5);crackle(c,c.to,reach(c)*(1.2+c.t),[.65,.92,1],6,1-c.t)}},
  'Fusion Bolt':{kind:'electric',ms:1900,touch:'dive',fly(c){const q=ramp(c.p,.1,.5);c.vfx.ball(c.body,1.25*c.k*q+.05,[.25,.55,1],.75*q,BALL.shell,1,c.seed);c.vfx.ball(c.body,1.5*c.k*q,[.6,.9,1],.8*q,BALL.dome);crackle(c,c.body,1.5*c.k*q,[.7,.94,1],6);for(let i=0;i<2;i++)c.vfx.card(c.body,1.7*c.k*q,[.4,.75,1],.8,CARD.ring,{normal:[sin(c.age*6+i*2),1,cos(c.age*5)]})},hit(c){blast(c,[.3,.65,1],1.7);for(let i=0;i<5;i++)c.vfx.bolt(c.to,orbit(foot(c),2.4*c.foe,i*1.26+c.seed),.08*c.foe,[.6,.9,1],i,1-c.t)}},
  'Thunderbolt':{kind:'electric',ms:1300,fly(c){gather(c,c.from,TINT.electric,1-ramp(c.p,.35,.5),.7);crackle(c,c.body,1*c.k,TINT.electric,3,1-ramp(c.p,.5,.8));if(c.p>.38){const tip=mix(c.from,c.to,ramp(c.p,.38,.6));for(let i=0;i<3;i++)c.vfx.bolt(c.from,tip,(.08-.018*i)*c.k+.015,i?[1,.96,.65]:TINT.electric,i)}},hit(c){blast(c,TINT.electric,.9);crackle(c,c.to,reach(c),TINT.electric,5,1-c.t)}},
  'Glaciate':{kind:'ice',ms:2300,fly(c){const o=foot(c,c.body),l=gap(o,foot(c));for(let i=0;i<3;i++){const s=clamp(c.p*1.35-i*.15);if(s>0&&s<1)c.vfx.card(o,(l+1.4*c.foe)*s,[.6,.93,1],1-s*.4,CARD.ring,{flat:true})}gale(c,add(mix(c.body,c.to,ramp(c.p,.2,.8)),UP,.2),reach(c)*1.7,TINT.ice,ramp(c.p,.1,.4)*.8);row(c,[.42,.82,1],{count:13,h:1.7,w:.3,glow:.6,wide:.9,last:1.8})},hit(c){blast(c,TINT.ice,1.2);crown(c,foot(c),[.72,.95,1],1-ramp(c.t,.7,1),{count:13,r:1.6*c.foe,h:2.5*c.foe,w:.3*c.foe,glow:.4})}},
  'Ice Burn':{kind:'ice',ms:2300,fly(c){const q=ramp(c.p,.1,.55);gather(c,add(c.body,UP,1.5*c.k),[1,.8,.62],q*(1-ramp(c.p,.55,.65)),1.4);for(let i=0;i<4;i++)c.vfx.card(add(c.to,UP,(i-1.4)*.55*c.foe),reach(c)*(2.4-1.3*q),i&1?[1,.62,.34]:[.72,.95,1],q,CARD.ring,{flat:true,spin:c.age*4});if(c.p>.5)c.vfx.ball(c.to,reach(c)*1.3,[.85,.96,1],ramp(c.p,.5,.8),BALL.shell,1,c.seed)},hit(c){blast(c,[1,.72,.45],1.4);crown(c,foot(c),[.86,.97,1],1-ramp(c.t,.6,1),{count:11,r:1.3*c.foe,h:2.4*c.foe,w:.26*c.foe,glow:.5});pyre(c,foot(c),1*c.foe,2.2*c.foe,[1,.55,.25],(1-c.t)*.8,6)}},
  'Ice Burn (Anime)':{kind:'ice',ms:2200,fly(c){const at=orb(c,[.8,.95,1],{r:.95,charge:.6,coat:[1,.6,.3],trail:i=>i&1?[1,.7,.4]:WHITE,from:add(c.from,UP,1.5*c.k)});crown({...c,seed:c.age},at,[.8,.96,1],0);for(let i=0;i<8;i++){const a=i*.785+c.age*3;c.vfx.gem(orbit(at,.8*c.k,a,0,.4),[cos(a),.4*sin(a),sin(a)],.7*c.k,.13*c.k,[.82,.96,1],.6)}},hit:c=>MOVES['Ice Burn'].hit!(c)},
  'Freeze Shock':{kind:'ice',ms:2200,fly(c){
    // A block of ice full of lightning, thrown from above.
    const from=add(c.from,UP,1.8*c.k),q=ramp(c.p,0,.5),go=clamp((c.p-.55)/.45)**1.6,at=mix(from,c.to,go),d=add(c.to,from,-1)
    c.vfx.gem(add(at,unit(d),-1.2*c.k*q),d,2.4*c.k*q,.6*c.k*q,[.42,.76,1],.45);crackle(c,at,1.3*c.k*q,[.7,.92,1],5)
    for(let i=0;i<4;i++)c.vfx.gem(orbit(at,.9*c.k*q,i*1.57+c.age*4,0,.5),d,.7*c.k*q,.14*c.k,[.6,.88,1],.5)
  },hit(c){blast(c,[.4,.75,1],1.4);crackle(c,c.to,reach(c)*1.5,[.7,.93,1],6,1-c.t);crown(c,foot(c),[.5,.82,1],1-ramp(c.t,.6,1),{count:11,r:1.3*c.foe,h:2.5*c.foe,w:.28*c.foe,glow:.4})}},
  'Freeze Shock (Anime)':{kind:'ice',ms:2200,fly(c){const at=orb(c,[.35,.7,1],{r:.95,charge:.6,coat:[.7,.95,1],coatStyle:BALL.prism,trail:WHITE,from:add(c.from,UP,1.5*c.k)});crackle(c,at,1.5*c.k,[.65,.92,1],6)},hit:c=>MOVES['Freeze Shock'].hit!(c)},

  // Gen 6
  'Geomancy':{kind:'fairy',ms:2300,self:true,fly(c){
    // Colours of life rise out of the ground into the antlers.
    const o=foot(c,c.body),crownAt=add(c.body,UP,1.2*c.k),q=ramp(c.p,.05,.4)
    c.vfx.card(o,3*c.k*q,[.6,1,.7],q*(1-ramp(c.p,.85,1)),CARD.seal,{flat:true})
    for(let i=0;i<10;i++){const s=(c.age*.7+i/10)%1,a=i*.628+s*4.5,r=(2.6-1.9*s)*c.k,p=orbit(o,r,a,s*2.7*c.k);c.vfx.ball(p,.13*c.k,hue(i/10),q);c.vfx.pipe(orbit(o,r+.2*c.k,a-.35,(s-.09)*2.7*c.k),p,.06*c.k,hue(i/10),q*.9)}
    c.vfx.card(crownAt,2.6*c.k*ramp(c.p,.4,.9),[1,.85,.95],.8*ramp(c.p,.4,.8),CARD.star,{spin:c.age*.6});for(let i=0;i<8;i++){const a=i/8*PI*2;c.vfx.ball(orbit(crownAt,1*c.k,a,.3*c.k),.12*c.k,hue(i/8),ramp(c.p,.45,.7))}
  },hit(c){const a={...c,to:c.body,foe:c.k};blast(a,[.9,.8,1],1.3)}},
  'Moonblast':{kind:'fairy',ms:1900,fly(c){const moon=add(c.body,UP,2.2*c.k);c.vfx.ball(moon,.85*c.k*ramp(c.p,0,.35),[1,.9,.97],1-ramp(c.p,.85,1));c.vfx.card(moon,2.1*c.k,TINT.fairy,.7*ramp(c.p,0,.35)*(1-ramp(c.p,.85,1)),CARD.glow);orb(c,[1,.66,.86],{r:.5,charge:.5,coat:WHITE,trail:i=>i&1?WHITE:[1,.7,.9]})},hit(c){blast(c,TINT.fairy,1.15);for(let i=0;i<2;i++)c.spark(near(c,c.to,.5),[rnd(c,1.5),1,rnd(c,1.5)],[1,.85,.95],.2,1)}},
  'Aurora Beam':{kind:'ice',ms:1600,fly:c=>beam(c,[.7,1,.9],{w:.28,style:PIPE.prism,charge:.3,rings:[.8,1,.95],trail:hue(c.age)}),hit:c=>blast(c,[.65,1,.9],.85)},
  'Oblivion Wing':{kind:'dark',ms:2300,fly(c){
    // Wings of red light, a beam from above, and the life it takes flows back.
    const top=add(c.from,UP,2.4*c.k),q=ramp(c.p,.05,.35);c.vfx.card(c.body,2.6*c.k*q,[1,.12,.25],q*.8*(1-ramp(c.p,.8,1)),CARD.glow);for(let i=0;i<6;i++){const a=i*1.05+c.seed;c.vfx.tendril(c.body,orbit(c.body,2.1*c.k*q,a,.9*c.k),.13*c.k,[1,.14,.26],q*(1-ramp(c.p,.8,1)),PIPE.dark,i)};beam(c,[1,.1,.22],{w:.5,style:PIPE.dark,charge:.42,rings:[1,.2,.3],trail:[1,.2,.3]},mix(c.from,top,ramp(c.p,.1,.4)))
  },hit(c){blast(c,[1,.12,.25],1.3);c.vfx.ball(c.to,reach(c)*1.4*(1-c.t),[1,.1,.2],1-c.t,BALL.dark);for(let i=0;i<10;i++){const q=clamp(c.t*1.7-i*.06),o=orbit(c.to,.7*c.foe,i*.7,.2);if(q>0&&q<1)c.vfx.ball(add(mix(o,c.body,q),UP,sin(q*PI)*1.2),.13*c.k+.04,[1,.25,.35])}}},
  'Hyperspace Fury':{kind:'dark',ms:2400,fly(c){
    // Hoopa's arms reach through rings that open around the target.
    c={...c,foe:max(c.foe,.62*c.k)}
    for(let i=0;i<6;i++){const a=i*1.05+c.seed,on=ramp(c.p,.1+.06*i,.22+.06*i),o=add(c.to,[cos(a)*2.5*c.foe,(.7+.9*sin(i*2.2))*c.foe,sin(a)*2.5*c.foe]);o[1]=max(o[1],c.ground(o[0],o[2])+.5*c.foe);const d=add(c.to,o,-1);c.vfx.card(o,.85*c.foe*on,gold,on,CARD.portal,{normal:d});c.vfx.card(o,.95*c.foe*on,gold,on,CARD.ring,{normal:d});const hit=clamp((c.p-.42-.08*i)/.12),q=sin(hit*PI*.9);if(hit>0){const fist=mix(o,c.to,.75*q);c.vfx.pipe(o,fist,.2*c.foe,[.72,.35,.85],1,PIPE.dark);c.vfx.ball(fist,.34*c.foe,[.62,.4,.72]);pow(c,rose,(c.p-.49-.08*i)/.1,fist,1*c.foe)}}
  },hit:c=>{blast(c,[.9,.35,.75],1.4);c.vfx.card(c.to,reach(c)*(1+2*c.t),gold,1-c.t,CARD.ring)}},
  'Dark Pulse':{kind:'dark',ms:1500,fly(c){beam(c,[.5,.2,.75],{w:.32,style:PIPE.dark,charge:.3});for(let i=0;i<5;i++){const s=(c.age*1.3+i/5)%1;if(c.p>.3)c.vfx.card(mix(c.from,c.to,s),(.4+s*.9)*c.k,[.55,.2,.8],1-s*.5,CARD.ring,{normal:add(c.to,c.from,-1)})}},hit:c=>{blast(c,[.5,.2,.75],1);c.vfx.ball(c.to,reach(c)*(1-c.t),night,1-c.t,BALL.dark)}},
  'Core Enforcer':{kind:'dragon',ms:2300,fly(c){gather(c,c.body,[.45,1,.3],1-ramp(c.p,.4,.55),1);if(c.p>.35){const tip=zed(c,[.45,1,.3],clamp((c.p-.38)/.5),1,2.1*c.foe);c.vfx.pipe(c.body,tip,.2*c.k,[.5,1,.35],1-ramp(c.p,.9,1));c.vfx.ball(tip,.4*c.k,[.6,1,.45])}},hit(c){zed(c,[.6,1,.4],1,1-c.t,2.1*c.foe);blast(c,[.45,1,.3],1.6);const o=foot(c);for(let i=0;i<5;i++){const a=orbit(o,1.5*c.foe,i*1.26);c.vfx.pipe(a,add(a,UP,3.2*c.foe),.4*c.foe,[.45,1,.3],1-c.t,PIPE.column)}}},
  'Thousand Arrows':{kind:'ground',ms:2200,fly(c){const n=26,top=add(mix(c.body,c.to,.45),UP,6);for(let i=0;i<n;i++){const s=clamp((c.p-.12-.3*i/n)/.56);if(s<=0||s>=1)continue;const o=orbit(top,1.8*c.k*chance(c,i),i*2.4),goal=add(foot(c),[(chance(c,i+30)-.5)*2.6*c.foe,0,(chance(c,i+60)-.5)*2.6*c.foe]),at=(q:number)=>q<.45?mix(c.body,o,ramp(q,0,.45)):mix(o,goal,((q-.45)/.55)**1.6),p=at(s),d=add(p,at(max(0,s-.03)),-1);c.vfx.gem(p,d,.75*c.k+.15,.085*c.k+.03,[.5,1,.35],.9);c.vfx.pipe(add(p,unit(d),-.9*c.k),p,.035*c.k,[.5,1,.35],.7)}gather(c,c.body,[.5,1,.35],1-ramp(c.p,.2,.5),1)},hit:c=>blast(c,[.5,1,.35],1.15)},
  'Thousand Waves':{kind:'ground',ms:2000,fly(c){const o=foot(c,c.body),l=gap(o,foot(c))+c.foe;for(let i=0;i<7;i++){const s=clamp(c.p*1.55-i*.09);if(s<=0||s>=1)continue;c.vfx.card(add(o,UP,.05*i),l*s,[.4,1,.45],1-s*.5,CARD.ring,{flat:true});for(let j=0;j<4;j++){const a=j*1.57+i*.5+c.seed,p=orbit(o,l*s,a);p[1]=c.ground(p[0],p[2])+.25;c.vfx.ball(p,.2*c.k,[.5,1,.5],1-s)}}},hit:c=>blast(c,[.45,1,.45],1.1)},
  'Land’s Wrath':{kind:'ground',ms:2000,fly(c){row(c,[.36,.62,.3],{count:12,h:1.3,w:.32,glow:.45,wide:.8,last:1.7});c.vfx.card(foot(c,c.body),2.4*c.k,[.5,1,.35],1-ramp(c.p,.7,1),CARD.seal,{flat:true});c.vfx.card(foot(c),2.4*c.foe,[.5,1,.35],ramp(c.p,.4,.9),CARD.crack,{flat:true,t:c.p,seed:c.seed})},hit(c){blast(c,[.5,1,.35],1.2);crown(c,foot(c),[.36,.62,.3],1-ramp(c.t,.6,1),{r:1.2*c.foe,h:2*c.foe,w:.32*c.foe,glow:.4})}},
  'Nihil Light':{kind:'dragon',ms:2700,fly(c){
    // Light that wipes everything out: every core opens at once, then one wide ray.
    const q=ramp(c.p,.05,.45);c.vfx.card(c.body,3.4*c.k*q,[.75,1,.7],q*(1-ramp(c.p,.9,1)),CARD.star,{spin:c.age*.5});c.vfx.ball(c.body,1.2*c.k*q,[.7,1,.6],.7*(1-ramp(c.p,.55,.7)),BALL.cells);beam(c,[.75,1,.65],{w:.85,charge:.5,rings:[.4,1,.4],trail:WHITE},c.body);if(c.p>.5)for(let i=0;i<4;i++){const a=i*1.57+c.age*2,s=.7*c.k;c.vfx.pipe(orbit(c.body,s,a,0,1),orbit(c.to,s*1.2,a,0,1),.09*c.k,[.45,1,.4],1-ramp(c.p,.92,1))}
  },hit(c){zed(c,[.7,1,.6],1,1-c.t,3*c.foe);blast(c,[.8,1,.7],2.1);const o=foot(c);c.vfx.pipe(o,add(o,UP,9),1.6*c.foe,[.8,1,.7],1-c.t,PIPE.column)}},

  // Gen 7
  'Moongeist Beam':{kind:'ghost',ms:2200,fly(c){const o=add(c.body,UP,.6*c.k);c.vfx.card(o,2*c.k*ramp(c.p,0,.35),[.6,.4,1],1-ramp(c.p,.9,1),CARD.portal);c.vfx.ball(add(o,unit(add(c.to,c.body,-1)),.4*c.k),.6*c.k*ramp(c.p,.1,.4),[.85,.75,1],1-ramp(c.p,.9,1));beam(c,[.6,.35,1],{w:.5,style:PIPE.coil,core:PIPE.beam,charge:.42,rings:[.85,.6,1],trail:[.9,.7,1]},o)},hit(c){blast(c,[.65,.4,1],1.5);c.vfx.card(c.to,reach(c)*2*(1-c.t*.4),[.6,.4,1],1-c.t,CARD.portal)}},
  'Sunsteel Strike':{kind:'steel',ms:2200,touch:'dive',fly(c){cloak(c,[1,.62,.16],ramp(c.p,.1,.5),PIPE.flame,1.5);c.vfx.card(c.body,(2.2+.8*ramp(c.p,.5,.9))*c.k,gold,.85*ramp(c.p,.1,.4),CARD.star,{spin:c.age*2});c.vfx.ball(c.body,1.4*c.k*ramp(c.p,.4,.7),[1,.75,.3],.6,BALL.shell,1,c.seed)},hit(c){blast(c,[1,.65,.2],1.9);c.vfx.card(foot(c),2.8*c.foe+c.k,[1,.55,.15],1-c.t,CARD.crack,{flat:true,t:ramp(c.t,0,.15),seed:c.seed});pyre(c,foot(c),1.6*c.foe,2*c.foe,[1,.6,.2],1-c.t,8)}},
  'Prismatic Laser':{kind:'psychic',ms:2200,fly(c){const o=add(c.body,UP,.4*c.k),q=ramp(c.p,.05,.35);c.vfx.gem(add(o,UP,-.55*c.k),UP,1.3*c.k*q,.42*c.k*q,[.85,.95,1],.8,.9);const n=9;for(let i=0;i<n;i++){const s=volley(c,i,n,.18);if(s<=0)continue;const a=i/n*PI*2+c.age*1.6,goal=add(c.to,[cos(a)*.75*c.foe,sin(a)*.55*c.foe,sin(a)*.75*c.foe]);c.vfx.pipe(o,mix(o,goal,ramp(s,0,.35)),.17*c.k*(1-ramp(s,.9,1)),hue(i/n),1)}if(c.p<.4)gather(c,o,WHITE,q,.8)},hit:c=>{blast(c,WHITE,1.2);c.vfx.ball(c.to,reach(c)*(.6+1.6*c.t),WHITE,1-c.t,BALL.prism)}},
  'Photon Geyser':{kind:'psychic',ms:2200,fly(c){const o=foot(c),q=ramp(c.p,.1,.6);gather(c,add(c.body,UP,c.k),gold,1-ramp(c.p,.3,.5),1);c.vfx.card(o,2*c.foe*q,gold,q,CARD.seal,{flat:true});for(let i=0;i<8;i++){const a=i*.785+c.age*2,p=orbit(o,1.7*c.foe*(1-q*.7),a);c.vfx.pipe(p,add(p,UP,(.4+1.4*q)*c.foe),.09*c.foe,hue(i/8),q,PIPE.column)}},hit(c){const o=foot(c),q=ramp(c.t,0,.12)*(1-ramp(c.t,.7,1));c.vfx.pipe(add(o,UP,-.2),add(o,UP,13),1*c.foe*q,[1,.93,.6],1);c.vfx.pipe(o,add(o,UP,12),1.6*c.foe*q,WHITE,.75,PIPE.coil);blast(c,gold,1.5)}},
  'Light That Burns the Sky':{kind:'light',ms:3400,fly(c){
    // Rays gather in the chest, a sun forms high above, and the whole sky falls.
    const top=add(mix(c.body,c.to,.5),UP,6.5),grow=ramp(c.p,.25,.68),fall=clamp((c.p-.74)/.26)**2,at=mix(top,c.to,fall),r=(2.5*grow+.02)*(.6*c.k+.5)
    gather(c,c.body,gold,1-ramp(c.p,.3,.55),1.6);if(c.p>.2&&c.p<.74)c.vfx.pipe(c.body,mix(c.body,at,ramp(c.p,.2,.32)),.3*c.k,[1,.9,.55],1)
    c.vfx.ball(at,r,[1,.86,.45]);c.vfx.ball(at,r*1.22,WHITE,.6*grow,BALL.prism);c.vfx.card(at,r*2.7,gold,.85*grow,CARD.star,{spin:c.age*.4})
    for(let i=0;i<14;i++){const s=(c.age*.8+i/14)%1,a=i*2.4,o=add(at,[cos(a)*(1-s)*6,(1-s)*3*sin(i*3),sin(a)*(1-s)*6]);if(c.p<.74)c.vfx.pipe(o,mix(o,at,.2),.05,hue(i/14),s*grow)}
  },hit(c){blast(c,[1,.88,.5],2.7);const o=foot(c),q=1-ramp(c.t,.5,1);c.vfx.pipe(add(o,UP,-.3),add(o,UP,15),2*c.foe*q,[1,.92,.6],1);c.vfx.pipe(o,add(o,UP,14),3*c.foe*q,WHITE,.6,PIPE.coil);for(let i=0;i<3;i++)c.vfx.card(o,(2+i*2+7*c.t)*c.foe,gold,1-c.t,CARD.ring,{flat:true})}},

  // Gen 8
  'Dynamax Cannon':{kind:'dragon',ms:2200,fly:c=>{beam(c,[1,.16,.42],{w:.6,charge:.5,core:PIPE.coil,rings:[1,.4,.7],trail:[1,.5,.7]});if(c.p<.55)for(let i=0;i<4;i++)c.vfx.card(c.from,(1.8-i*.35)*c.k*ramp(c.p,0,.4),[1,.2,.5],.9,CARD.ring,{normal:[sin(c.age*5+i),.6,cos(c.age*4+i)]})},hit(c){blast(c,[1,.2,.45],1.6);const o=foot(c);c.vfx.pipe(o,add(o,UP,7),1.1*c.foe,[1,.2,.5],1-c.t,PIPE.column)}},
  'Eternabeam':{kind:'dragon',ms:2900,fly(c){gather(c,c.from,[.85,.2,1],1-ramp(c.p,.42,.5),1.8);beam(c,[.75,.18,1],{w:.95,charge:.44,core:PIPE.coil,rings:[1,.3,.6],trail:[1,.4,.8]});if(c.p>.44)for(let i=0;i<5;i++){const a=i*1.26+c.age*5,go=ramp(c.p,.44,.68),e=mix(c.from,c.to,go);c.vfx.pipe(orbit(c.from,.4*c.k,a,0,1),orbit(e,1*c.k,a+1.4,0,1),.08*c.k,[1,.25,.5],1-ramp(c.p,.93,1))}},hit(c){blast(c,[.8,.2,1],2.3);c.vfx.card(foot(c),3*c.foe+c.k,[1,.25,.5],1-c.t,CARD.crack,{flat:true,t:ramp(c.t,0,.15),seed:c.seed})}},
  'Behemoth Blade':{kind:'steel',ms:2300,touch:'leap',fly(c){
    // The sword grows until it is taller than anything around, then comes down.
    const q=ramp(c.p,.12,.55),down=ramp(c.p,.8,1),d=unit([c.to[0]-c.body[0],0,c.to[2]-c.body[2]],[0,0,1]),a=PI/2+.5-down*1.55,dir:Vec3=[d[0]*cos(a),sin(a),d[2]*cos(a)],hilt=add(c.body,UP,.4*c.k),l=(2+4.6*q)*c.k+.6
    c.vfx.gem(hilt,dir,l*q+.02,.34*c.k*q+.05,[1,.82,.35],.65,1,.25);c.vfx.pipe(hilt,add(hilt,dir,l*q),.14*c.k,[.6,.9,1],q);c.vfx.card(add(hilt,dir,l*.55*q),l*.75,[1,.85,.4],.5*q,CARD.glow)
    if(down>.05)c.vfx.card(add(hilt,d,1.4*c.k),l*.95,[.7,.92,1],1-down*.4,CARD.blade,{normal:cross(d,UP),spin:.6-down})
  },hit(c){blast(c,[1,.85,.42],1.6);slash(c,[.7,.93,1],c.t*1.3,reach(c)*2.6,.4);c.vfx.card(foot(c),2.6*c.foe,gold,1-c.t,CARD.crack,{flat:true,t:1,seed:c.seed})}},
  'Sacred Sword':flurry('fighting',[.55,.85,1],1,(c,q,at)=>{slash(c,[.6,.9,1],q,reach(c)*1.9,.5,at);c.vfx.pipe(add(at,[-1.2*c.foe,1.4*c.foe,0]),add(at,[1.2*c.foe*q,-1.2*c.foe*q,0]),.07*c.foe,WHITE,1-q)},1350),
  'Play Rough':flurry('fairy',TINT.fairy,6,(c,q,at,i)=>{pow(c,i&1?TINT.fairy:[1,.9,.5],q,at,reach(c)*.75);c.spark(at,[rnd(c,2),2,rnd(c,2)],TINT.fairy,.16,.6)}),
  'Close Combat':flurry('fighting',TINT.fighting,9,(c,q,at)=>pow(c,TINT.fighting,q,at,reach(c)*.7),1700),
  'Behemoth Bash':{kind:'steel',ms:2100,touch:'rush',fly(c){const q=ramp(c.p,.1,.55),d=unit(add(c.to,c.body,-1),[0,0,1]),at=add(c.body,d,1.1*c.k);c.vfx.card(at,(1+1.5*q)*c.k,[1,.4,.36],q,CARD.shield);c.vfx.card(add(at,d,.15),(1.1+1.7*q)*c.k,gold,.7*q,CARD.ring);cloak(c,[1,.45,.35],ramp(c.p,.5,.75)*.7,PIPE.beam,1)},hit(c){blast(c,[1,.5,.38],1.6);c.vfx.card(c.to,reach(c)*(1.4+1.4*c.t),[1,.55,.4],1-c.t,CARD.shield)}},
  'Wide Guard':{kind:'light',ms:1300,self:true,fly(c){const q=ramp(c.p,0,.3);c.vfx.ball(c.body,2.1*c.k*q,[1,.6,.45],.8,BALL.cells);c.vfx.card(add(c.body,UP,.2),1.7*c.k*q,[1,.75,.45],.9,CARD.shield);c.vfx.card(foot(c,c.body),2.3*c.k*q,gold,.9,CARD.ring,{flat:true})},hit(c){c.vfx.ball(c.body,2.1*c.k,[1,.65,.45],1-c.t,BALL.cells)}},
  'Metal Burst':{kind:'steel',ms:1400,fly(c){const q=ramp(c.p,0,.45);c.vfx.ball(c.body,1.4*c.k*q,TINT.steel,1-ramp(c.p,.6,.7),BALL.shell);for(let i=0;i<16;i++){const s=clamp((c.p-.45)/.5),y=1-2*(i+.5)/16,h=hypot(1,y),a=i*2.4,o=add(c.body,[cos(a)/h*c.k*1.2*q,y*c.k*q,sin(a)/h*c.k*1.2*q]);c.vfx.gem(mix(o,c.to,s*s),s?add(c.to,o,-1):add(o,c.body,-1),.5*c.k,.09*c.k+.03,[.85,.93,1],.5)}},hit:c=>blast(c,TINT.steel,1.1)},
  'Body Press':{kind:'fighting',ms:1500,touch:'leap',fly(c){c.vfx.card(foot(c),1.9*c.foe*ramp(c.p,.3,1),[.1,.08,.1],.5,CARD.portal,{flat:true})},hit(c){blast(c,TINT.fighting,1.2);for(let i=0;i<2;i++)c.vfx.card(foot(c),(1+3.5*c.t+i)*c.foe,[.9,.75,.55],1-c.t,CARD.ring,{flat:true})}},
  'Glacial Lance':{kind:'ice',ms:2400,fly(c){
    // Three lances of ice wrapped in a blizzard.
    const d=unit(add(c.to,c.body,-1),[0,0,1]),s=unit(cross(UP,d));gale(c,add(c.body,UP,c.k),1.6*c.k*ramp(c.p,0,.35),TINT.ice,.8*(1-ramp(c.p,.55,.75)))
    for(let i=0;i<3;i++){const from=add(add(add(c.body,UP,(2.4+(i===1?.7:0))*c.k+.3),s,(i-1)*1.4*c.k),d,-.4*c.k),on=ramp(c.p,.05+.08*i,.35+.08*i),go=clamp((c.p-.56-.05*i)/.32)**1.7,at=mix(from,c.to,go),way=add(c.to,from,-1);if(go<1){c.vfx.gem(add(at,unit(way),-1.9*c.k*on),way,3*c.k*on+.02,.32*c.k*on,[.4,.8,1],.75);c.vfx.pipe(add(at,unit(way),-2.6*c.k*on),at,.42*c.k*on,WHITE,.4,PIPE.coil)}}
  },hit(c){blast(c,TINT.ice,1.6);gale(c,c.to,reach(c)*2,TINT.ice,1-c.t);crown(c,foot(c),[.68,.94,1],1-ramp(c.t,.7,1),{count:12,r:1.4*c.foe,h:2.9*c.foe,w:.3*c.foe,glow:.45})}},
  'High Horsepower':{kind:'ground',ms:1300,touch:'rush',fly(c){cloak(c,TINT.ground,ramp(c.p,.2,.5)*.6,PIPE.beam,.7);const o=foot(c,c.body);if(c.p>.25)for(let i=0;i<3;i++)c.spark(near(c,o,.4*c.k),[rnd(c,1),1.5,rnd(c,1)],[.75,.6,.42],.26*c.k,.7,-3)},hit(c){blast(c,TINT.ground,1.05);pow(c,[1,.8,.5],c.t*1.6,c.to,reach(c)*1.4)}},
  'Stomp':{kind:'normal',ms:1200,touch:'leap',fly(){},hit(c){blast(c,TINT.normal,.85);c.vfx.card(foot(c),1.7*c.foe,[.8,.6,.4],1-c.t,CARD.crack,{flat:true,t:1,seed:c.seed})}},
  'Astral Barrage':{kind:'ghost',ms:2400,fly(c){const n=18;c.vfx.card(add(c.body,UP,1.4*c.k),1.9*c.k*ramp(c.p,0,.25),ghostfire,1-ramp(c.p,.75,.95),CARD.portal);for(let i=0;i<n;i++){const on=ramp(c.p,.03+.012*i,.15+.012*i),a=i*2.4+c.age*1.5,o=orbit(add(c.body,UP,1.5*c.k),(.6+1.3*chance(c,i))*c.k,a,.6*c.k*sin(i*3)),q=volley(c,i,n,.4)**1.4,at=mix(o,c.to,q);at[1]+=sin(q*PI)*(.5+chance(c,i+7))*1.4;at[0]+=sin(q*9+i)*.35*sin(q*PI);if(on>0&&q<1)wisp(c,at,q?unit(add(o,c.to,-1)):UP,.15*c.k+.05,on)}},hit(c){blast(c,ghostfire,1.6);for(let i=0;i<8;i++){const a=i*.785+c.t*3;wisp(c,orbit(c.to,reach(c)*(.5+1.5*c.t),a,c.t*2),[-cos(a),-.6,-sin(a)],.15*c.foe,1-c.t)}}},
  'Expanding Force':{kind:'psychic',ms:1700,fly(c){const q=ramp(c.p,.05,.95);for(let i=0;i<4;i++){const s=clamp(q*1.4-i*.13);if(s>0)c.vfx.ball(c.body,gap(c.body,c.to)*s,i&1?rose:[.7,.45,1],(1-s)*.8+.1,BALL.dome)}c.vfx.card(foot(c,c.body),2.2*c.k,rose,1-ramp(c.p,.8,1),CARD.seal,{flat:true})},hit:c=>blast(c,rose,1.2)},

  // Gen 9
  'Collision Course':{kind:'fighting',ms:2000,touch:'dive',fly(c){cloak(c,[1,.36,.16],ramp(c.p,.1,.45),PIPE.flame,1.25);const d=unit(add(c.to,c.body,-1),[0,0,1]);for(let i=0;i<4;i++)c.vfx.card(add(c.body,d,-i*.8*c.k),(1+.3*i)*c.k,i&1?gold:[1,.4,.2],ramp(c.p,.45,.7)*(1-.2*i),CARD.ring,{normal:d})},hit(c){blast(c,[1,.42,.18],1.9);c.vfx.card(foot(c),3*c.foe+.5,[1,.5,.18],1-c.t,CARD.crack,{flat:true,t:ramp(c.t,0,.12),seed:c.seed});crown(c,foot(c),[.55,.36,.3],1-ramp(c.t,.5,1),{r:1.7*c.foe,h:1.5*c.foe,w:.3*c.foe,glow:.2,lean:.9})}},
  'Tera Blast':{kind:'normal',ms:1800,fly(c){const at=orb(c,[.9,.95,1],{r:.5,charge:.5,coat:WHITE,coatStyle:BALL.prism,trail:hue});for(let i=0;i<6;i++){const a=i*1.05+c.age*4;c.vfx.gem(orbit(at,.7*c.k,a,0,.5),UP,.45*c.k,.13*c.k,hue(i/6),.7)}},hit(c){blast(c,[.85,.95,1],1.2);for(let i=0;i<9;i++){const a=i*.7,r=reach(c)*2*(1-(1-c.t)**2);c.vfx.gem(add(c.to,[cos(a)*r,sin(i*2)*r*.6,sin(a)*r]),[cos(a),1,sin(a)],.5*c.foe,.14*c.foe,hue(i/9),.7,1-c.t)}}},
  'Electro Drift':{kind:'electric',ms:1700,touch:'rush',fly(c){cloak(c,[.6,.4,1],ramp(c.p,.1,.4),PIPE.beam,1);crackle(c,c.body,1.3*c.k,[1,.9,.4],4,ramp(c.p,.1,.3));const d=unit(add(c.to,c.body,-1),[0,0,1]),s=unit(cross(UP,d));for(const k of [-1,1]){const o=add(c.body,s,k*.5*c.k);c.vfx.bolt(add(add(o,d,-3.4*c.k*ramp(c.p,.3,.7)),s,k*.7*c.k),o,.06*c.k,k>0?[.65,.5,1]:[1,.88,.35],k+3)}},hit(c){blast(c,[.7,.5,1],1.5);crackle(c,c.to,reach(c)*1.5,[1,.9,.4],6,1-c.t);slash(c,[.8,.7,1],c.t*1.5,reach(c)*2,.3)}},
}

const same=(names:string[],list:string[])=>Object.fromEntries(names.map(n=>[n,list]))
/** The skills of 2D Spark (docs/SPARK-SKILLS.md), signature first. Regular forms use the same species' list. */
export const LEARNED:Record<string,string[]>={
  'Mewtwo':['Psystrike','Psystrike (Anime)','Psychic','Aura Sphere','Shadow Ball','Ice Beam'],
  'Mega Mewtwo X':['Psystrike','Psystrike (Anime)','Drain Punch','Psycho Cut','Brick Break','Ice Punch','Aura Sphere'],
  'Mega Mewtwo Y':['Psystrike','Psystrike (Anime)','Psychic','Psyshock','Aura Sphere','Shadow Ball','Ice Beam'],
  'Ho-Oh':['Sacred Fire','Fire Blast','Flamethrower'],
  'Lugia':['Aeroblast','Aeroblast (Anime)','Hydro Pump','Blizzard'],
  ...same(['Rayquaza','Mega Rayquaza'],['Dragon Ascent','Extreme Speed','Dragon Pulse','Hyper Beam']),
  ...same(['Groudon','Primal Groudon'],['Precipice Blades','Earth Power','Fire Blast','Flamethrower']),
  ...same(['Kyogre','Primal Kyogre'],['Origin Pulse','Hydro Pump','Blizzard','Thunder']),
  ...same(['Deoxys Normal','Deoxys Attack','Deoxys Defense','Deoxys Speed'],['Psycho Boost','Shadow Ball','Ice Beam','Hyper Beam']),
  'Mega Latias':['Mist Ball','Dragon Pulse','Ice Beam'],
  'Mega Latios':['Luster Purge','Dragon Pulse','Ice Beam'],
  'Arceus':['Judgment','Hyper Beam','Blizzard','Thunder'],
  ...same(['Dialga','Dialga Origin'],['Roar of Time','Flash Cannon','Dragon Pulse','Aura Sphere']),
  ...same(['Palkia','Palkia Origin'],['Spacial Rend','Hydro Pump','Aura Sphere','Dragon Pulse']),
  'Giratina':['Shadow Force','Shadow Claw','Dragon Pulse','Earthquake','Shadow Ball'],
  'Giratina Origin':['Shadow Force','Phantom Force','Shadow Sneak','Aura Sphere','Shadow Ball','Dragon Pulse'],
  'Regigigas':['Crush Grip','Giga Impact','Hammer Arm','Heavy Slam','Hyper Beam'],
  'Heatran':['Magma Storm','Earth Power','Flash Cannon','Flamethrower'],
  'Reshiram':['Blue Flare','Fusion Flare','Dragon Pulse','Flamethrower'],
  'Zekrom':['Bolt Strike','Fusion Bolt','Thunder','Thunderbolt'],
  'Kyurem':['Glaciate','Ice Beam','Blizzard','Dragon Pulse'],
  'White Kyurem':['Ice Burn','Ice Burn (Anime)','Fusion Flare','Ice Beam','Blizzard','Dragon Pulse'],
  'Black Kyurem':['Freeze Shock','Freeze Shock (Anime)','Fusion Bolt','Ice Beam','Blizzard','Dragon Pulse'],
  'Xerneas':['Geomancy','Moonblast','Thunderbolt','Aurora Beam'],
  'Yveltal':['Oblivion Wing','Shadow Ball','Hyper Beam'],
  'Hoopa':['Hyperspace Fury','Phantom Force','Dark Pulse','Shadow Ball','Thunderbolt'],
  'Zygarde Complete':['Core Enforcer','Thousand Arrows','Thousand Waves','Land’s Wrath','Dragon Pulse','Hyper Beam'],
  'Mega Zygarde':['Nihil Light','Thousand Arrows','Thousand Waves','Land’s Wrath','Dragon Pulse','Hyper Beam'],
  'Lunala':['Moongeist Beam','Shadow Ball','Ice Beam'],
  'Solgaleo':['Sunsteel Strike','Flash Cannon','Flamethrower'],
  'Necrozma':['Prismatic Laser','Photon Geyser','Flash Cannon','Dragon Pulse'],
  'Necrozma Dawn Wings':['Moongeist Beam','Photon Geyser','Prismatic Laser','Flash Cannon','Dragon Pulse'],
  'Necrozma Dusk Mane':['Sunsteel Strike','Photon Geyser','Prismatic Laser','Flash Cannon','Dragon Pulse'],
  'Ultra Necrozma':['Light That Burns the Sky','Photon Geyser','Prismatic Laser','Flash Cannon','Dragon Pulse'],
  'Eternatus':['Dynamax Cannon','Eternabeam','Dragon Pulse','Flamethrower'],
  'Eternamax Eternatus':['Eternabeam','Dynamax Cannon','Dragon Pulse','Flamethrower'],
  'Zacian':['Behemoth Blade','Sacred Sword','Play Rough','Close Combat','Flash Cannon','Hyper Beam'],
  'Zamazenta':['Behemoth Bash','Wide Guard','Metal Burst','Body Press','Close Combat','Flash Cannon','Hyper Beam'],
  'Calyrex Ice Rider':['Glacial Lance','High Horsepower','Stomp','Heavy Slam','Close Combat','Ice Beam','Blizzard'],
  'Calyrex Shadow Rider':['Astral Barrage','Psychic','Expanding Force','Dark Pulse','Phantom Force','Shadow Ball'],
  'Koraidon':['Collision Course','Flamethrower','Tera Blast'],
  'Miraidon':['Electro Drift','Thunderbolt','Dragon Pulse'],
}
