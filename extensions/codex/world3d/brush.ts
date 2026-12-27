import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,add,around,cross,gap,mix,unit,type Vfx} from './vfx'

const {sin,cos,PI,min,max,floor,sqrt,hypot}=Math
export const clamp=(v:number)=>max(0,min(1,v))
/** 0 before `a`, 1 after `b`, smooth between them. */
export const ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
/** Rises to 1 in the middle of a..b and falls again. */
export const swell=(v:number,a:number,b:number)=>v<=a||v>=b?0:sin((v-a)/(b-a)*PI)
export const UP:Vec3=[0,1,0],WHITE:Vec3=[1,1,1]
export const hue=(h:number):Vec3=>[0,.33,.67].map(o=>.55+.45*cos(PI*2*(h+o))) as Vec3

/** Everything a move may draw with. */
export type Stage={
  vfx:Vfx;random:()=>number
  spark(at:Vec3,v:Vec3,color:Vec3,size:number,life:number,gravity?:number):void
  ground(x:number,z:number):number
  /** A beam holds on its target now. */
  reached?():void
  /** Where a beam runs in this frame, so the ground and the water below can answer. */
  path?(from:Vec3,to:Vec3,width:number,color:Vec3):void
}
export type Cast=Stage&{
  /** The mouth or hand it leaves from, the middle of the user and the middle of the target. */
  from:Vec3;body:Vec3;to:Vec3
  /** The five fingertips of a user that fights with its hand. */
  tips?:Vec3[]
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

/** Whether the target is so high that the ground below has no part in it. */
export const aloft=(c:Cast)=>c.to[1]-c.ground(c.to[0],c.to[2])>2.4+1.4*c.foe
/** The ground below a point. What happens to a flyer happens around it, not on the ground far below. */
export const foot=(c:Cast,p:Vec3=c.to):Vec3=>p===c.to&&aloft(c)?[p[0],p[1]-1.05*c.foe,p[2]]:[p[0],c.ground(p[0],p[2])+.06,p[2]]
/** Ground that breaks open. Air does not. */
export const split=(c:Cast,at:Vec3,r:number,color:Vec3,alpha:number,t:number)=>{if(at[1]-c.ground(at[0],at[2])<.5)c.vfx.card(at,r,color,alpha,CARD.crack,{flat:true,t,seed:c.seed})}
export const rnd=(c:Stage,k=1)=>(c.random()-.5)*2*k
export const near=(c:Stage,p:Vec3,r:number):Vec3=>[p[0]+rnd(c,r),p[1]+rnd(c,r),p[2]+rnd(c,r)]
/** A fixed number for part `i` of this use of the move. */
export const chance=(c:Cast,i:number)=>{const s=sin((c.seed+i*12.9)*78.2)*43758.5;return s-floor(s)}
export const orbit=(o:Vec3,r:number,a:number,h=0,tilt=0):Vec3=>[o[0]+cos(a)*r,o[1]+h+sin(a)*r*tilt,o[2]+sin(a)*r]
export const reach=(c:Cast)=>1.15*c.foe+.35*c.k

// ---- Building blocks -------------------------------------------------------------------------

/** Light drawn into a point before a launch. */
export function gather(c:Cast,at:Vec3,color:Vec3,q:number,r=1){
  if(q<=0)return
  c.vfx.ball(at,r*c.k*(.12+.4*q),color,.95)
  c.vfx.card(at,r*c.k*(.7+.7*q),color,.55,CARD.glow)
  for(let i=0;i<7;i++){const s=(c.age*1.9+i/7)%1,a=i*2.4+c.age*3,o=orbit(at,(1-s)*1.7*c.k*r,a,(1-s)*sin(i*4.1)*c.k,.4);c.vfx.pipe(o,mix(o,at,.38),.05*c.k,color,s*q,PIPE.streak)}
}
export type BeamLook={w?:number;style?:number;core?:number;charge?:number;rings?:Vec3;trail?:Vec3}
/** Charge at the mouth, shoot out, then hold on the target. */
export function beam(c:Cast,color:Vec3,{w=.3,style=PIPE.beam,core,charge=.32,rings,trail}:BeamLook={},from=c.from,to=c.to){
  const {vfx,p,k}=c
  if(p<charge)return gather(c,from,color,ramp(p,0,charge),w*2.6)
  const go=ramp(p,charge,charge+.24),fade=1-ramp(p,.93,1),tip=mix(from,to,go),r=w*k*(.82+.18*sin(c.age*34))*fade
  vfx.pipe(from,tip,r,color,1,style,c.seed)
  if(core!==undefined)vfx.pipe(from,tip,r*.55,color,1,core,c.seed)
  vfx.ball(from,r*1.35,color);vfx.ball(tip,r*(1.4+.25*sin(c.age*41)),color)
  vfx.card(tip,r*4.4,color,.7*fade,CARD.glow)
  if(rings){const l=gap(from,to);for(let i=0;i<5;i++){const s=(c.age*1.5+i/5)%1;if(s<go)vfx.card(mix(from,to,s),r*(1.6+s*2.6),rings,1-s*.7,CARD.ring,{normal:add(to,from,-1)})}void l}
  c.path?.(from,tip,r,trail??color)
  if(go>=1)c.reached?.()
  if(go>=1)for(let i=0;i<2;i++)c.spark(near(c,to,.3*c.foe),[rnd(c,2.6),1+c.random()*2,rnd(c,2.6)],trail??color,.13*k+.06,.4,-3)
}
export type OrbLook={r?:number;style?:number;lob?:number;charge?:number;coat?:Vec3;coatStyle?:number;trail?:Vec3|((i:number)=>Vec3);from?:Vec3}
/** A ball that grows, then flies. Returns where it is. */
export function orb(c:Cast,color:Vec3,{r=.42,style=BALL.orb,lob=0,charge=.42,coat,coatStyle=BALL.shell,trail,from=c.from}:OrbLook={}):Vec3{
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
export function blast(c:Cast,color:Vec3,size=1,at=c.to,ring=true){
  const {vfx,t}=c,r=size*(.75*c.k+.65*c.foe),q=1-(1-t)**3
  vfx.ball(at,r*(.35+.9*q),color,(1-t)**1.5,t<.3?BALL.orb:BALL.shell,1,c.seed)
  vfx.ball(at,r*(.5+1.7*q),color,1-t,BALL.dome)
  vfx.card(at,r*2.4*(.5+q*.6),color,(1-t)**2*.9,CARD.star,{spin:c.seed})
  if(ring)vfx.card(foot(c,at),r*(.6+2.5*q),color,(1-t)*.9,CARD.ring,{flat:true})
  if(t<.25)for(let i=0;i<4;i++)c.spark(near(c,at,r*.3),[rnd(c,4.4)*sqrt(size),c.random()*4*sqrt(size),rnd(c,4.4)*sqrt(size)],i&1?WHITE:color,.16*sqrt(r)+.05,.7,-5)
}
/** Flames that lick up from the ground around a point. */
export function pyre(c:Cast,at:Vec3,r:number,h:number,color:Vec3,a:number,count=7){
  for(let i=0;i<count;i++){
    const o=orbit(at,r*(i?.75:0),i*2.4+c.seed),tall=h*(.6+.4*sin(c.age*13+i*2.1))*(i?.75:1.15)
    c.vfx.pipe(o,add(o,[.14*tall*sin(c.age*7+i),tall,.14*tall*cos(c.age*6+i)]),r*.5,color,a,PIPE.fire,i)
  }
}
/** Spikes that break the ground one after another from the user to the target. */
export function row(c:Cast,color:Vec3,{count=9,h=1.5,w=.3,glow=.25,wide=.35,start=.15,end=.95,last=1.7}={},q=c.p){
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
export function crown(c:Cast,at:Vec3,color:Vec3,q:number,{count=9,r=1,h=1.2,w=.24,glow=.35,lean=.5}={}){
  for(let i=0;i<count;i++){const a=i/count*PI*2+c.seed,o=orbit(at,r*(i%2?.6:1),a);o[1]=at===c.to||at[1]-c.ground(at[0],at[2])>1?at[1]-.1:c.ground(o[0],o[2])-.1;c.vfx.gem(o,[cos(a)*lean,1,sin(a)*lean],h*q*(i%2?1.35:.9),w,color,glow)}
}
/** A blade of light that sweeps across the target. */
export function slash(c:Cast,color:Vec3,q:number,size:number,spin:number,at=c.to){
  if(q<=0||q>=1)return
  c.vfx.card(at,size*(.8+.35*q),color,swell(q,-.15,1.05),CARD.blade,{spin:spin-1.1+2.2*q})
}
/** Fists, claws and hooves: a star where it lands. */
export function pow(c:Cast,color:Vec3,q:number,at:Vec3,size:number){
  if(q<=0||q>=1)return
  c.vfx.card(at,size*(.5+.8*q),color,(1-q)*1.2,CARD.star,{spin:q+at[0]});c.vfx.card(at,size*(.3+1.2*q),WHITE,1-q,CARD.ring)
}
export function crackle(c:Cast,at:Vec3,r:number,color:Vec3,count=4,a=1){
  for(let i=0;i<count;i++){const w=c.age*2+i*2.4;c.vfx.bolt(orbit(at,r*.25,w,-.2*r),orbit(at,r*(.8+.3*sin(i*7)),w+.9,r*sin(i*5.1)*.8),.035*c.k+.02,color,i+floor(c.age*9),a,false)}
}
/** A strike of lightning from the sky. */
export function sky(c:Cast,at:Vec3,color:Vec3,w:number,seed=0,a=1,h=11){
  c.vfx.bolt([at[0]+1.2*sin(seed*3),at[1]+h,at[2]+1.2*cos(seed*5)],at,w,color,seed,a)
}
/** Snow and wind across an area. */
export function gale(c:Cast,at:Vec3,r:number,color:Vec3,a:number,snow=true){
  for(let i=0;i<3;i++)c.vfx.card(add(at,UP,(i-.8)*r*.42),r*(1-.12*i),color,a*.6,CARD.ring,{flat:true,spin:c.age*3})
  c.vfx.ball(at,r,color,a*.55,BALL.shell,.8,c.seed)
  for(let i=0;i<4;i++){const w=c.random()*PI*2,o=orbit(at,r*(.3+.7*c.random()),w,rnd(c,.6*r));c.spark(o,[-sin(w)*4,-.6,cos(w)*4],snow?WHITE:color,.1+.05*c.k,.5)}
}
/** Energy that cloaks a charging body, stretched behind it. */
export function cloak(c:Cast,color:Vec3,q:number,style=PIPE.flame,size=1){
  if(q<=0)return
  const ahead=unit(add(c.to,c.body,-1),[0,0,1]),r=(.62*c.k+.12)*size
  c.vfx.ball(add(c.body,ahead,r*.6),r*1.25,color,.55*q,BALL.shell,1,c.seed);c.vfx.ball(c.body,r*1.6,color,.7*q,BALL.dome)
  c.vfx.pipe(add(c.body,ahead,-r*5*q),add(c.body,ahead,r),r*1.1,color,.8*q,style+TAPER,c.seed)
  for(let i=0;i<2;i++)c.spark(near(c,c.body,r),[rnd(c,.8),rnd(c,.8),rnd(c,.8)],color,.2*c.k+.05,.5)
}
export const behind=(c:Cast,by:number)=>add(c.to,unit(add(c.to,c.body,-1),[0,0,1]),by)
export const beamOf=(kind:Kind,color:Vec3,look:BeamLook,size=1,ms=1700):Move=>({kind,ms,fly:c=>beam(c,color,look),hit:c=>blast(c,color,size)})
export const orbOf=(kind:Kind,color:Vec3,look:OrbLook,size=1,ms=1500):Move=>({kind,ms,fly:c=>{orb(c,color,look)},hit:c=>blast(c,color,size)})
/** Several quick blows on the target while the user is next to it. */
export const flurry=(kind:Kind,color:Vec3,count:number,style:(c:Cast,q:number,at:Vec3,i:number)=>void,ms=1700,touch:Touch='rush'):Move=>({kind,ms,touch,
  fly(c){for(let i=0;i<count;i++){const q=(c.p-.58-.34*i/count)/.2;if(q>0&&q<1)style(c,q,add(c.to,[(chance(c,i)-.5)*1.3*c.foe,(chance(c,i+9)-.4)*c.foe,(chance(c,i+5)-.5)*1.3*c.foe]),i)}},
  hit:c=>blast(c,color,.9)})
export const ghostfire:Vec3=[.62,.3,1],night:Vec3=[.45,.12,.7],aqua:Vec3=[.35,.86,1],emerald:Vec3=[.2,1,.5],gold:Vec3=[1,.82,.3],rose:Vec3=[1,.45,.8]

/** The green Z that Zygarde burns into the ground. */
export function zed(c:Cast,color:Vec3,q:number,a:number,size:number){
  const o=foot(c),f=unit([c.to[0]-c.body[0],0,c.to[2]-c.body[2]],[0,0,1]),s:Vec3=[-f[2],0,f[0]]
  const at=(u:number,v:number)=>{const p=add(add(o,s,u*size),f,v*size);p[1]=c.ground(p[0],p[2])+.1;return p}
  const way=[at(-1,1),at(1,1),at(-1,-1),at(1,-1)]
  for(let i=0;i<3;i++){const go=clamp(q*3-i);if(go>0)c.vfx.pipe(way[i],mix(way[i],way[i+1],go),.13*size,color,a)}
  const i=min(2,floor(q*3));return mix(way[i],way[i+1],clamp(q*3-i))
}
/** A small ghost: a pale head with a trailing tail. */
export function wisp(c:Cast,at:Vec3,back:Vec3,r:number,a=1){
  c.vfx.pipe(at,add(at,back,r*4),r*.75,ghostfire,a*.8,PIPE.flame,at[0]);c.vfx.ball(at,r,[.75,.55,1],a);c.vfx.card(at,r*3,ghostfire,a*.5,CARD.glow)
}
export const volley=(c:Cast,i:number,n:number,spread=.42)=>clamp((c.p-.3-spread*i/n)/(.7-spread))
