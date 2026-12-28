import type {Slot} from '../spark-glb'
import {hex} from './geometry'
import type {Vec3} from './gl'
import {sigil} from './sigils'
import {BALL,CARD,PIPE,TAPER,add,gap,mix,type Vfx} from './vfx'
import type {Creature} from './world'

const {sin,cos,PI,floor,abs,max,min}=Math
const tau=2*PI
export const vermilion=hex('#ff5a3a'),gold=hex('#ffd27a')
const white:Vec3=[1,1,1],snow=hex('#e6fbff'),black=hex('#241c33')
const rainbow=['#ff7b6b','#ffb057','#ffe873','#7dffa4','#6fdcff','#8b9bff','#e08bff'].map(hex)
const types=Array.from({length:18},(_,i):Vec3=>[0,.33,.67].map(o=>.62+.38*cos(tau*(i/18+o))) as Vec3)

/** The space a pet has inside the altar, seen from the front. Lengths count in its radius. */
export type Stage={
  fx:Vfx;t:number;r:number
  /** How strongly it shows, and how far the pet pushes back, 0..1. */
  k:number;push:number
  /** Fewer parts for a large herd. */
  many(n:number):number
  /** A point to the right, up, and towards the viewer. */
  at(x:number,y:number,z?:number):Vec3
  /** The same by angle and distance. */
  turn(a:number,d:number,z?:number):Vec3
}
type Ward=(s:Stage)=>void

// The strokes the wards are made of. Widths count in the radius of the pet too.
const pipe=(s:Stage,a:Vec3,b:Vec3,w:number,c:Vec3,style:number=PIPE.beam,k=1,seed=0)=>s.fx.pipe(a,b,w*s.r,c,s.k*k,style,seed)
const card=(s:Stage,at:Vec3,w:number,c:Vec3,style:number,k=1,o:Parameters<Vfx['card']>[5]={})=>s.fx.card(at,w*s.r,c,s.k*k,style,o)
const each=(s:Stage,n:number,draw:(i:number,f:number)=>void)=>{const m=s.many(n);for(let i=0;i<m;i++)draw(i,i/m)}
/** A hoop in space, tilted towards the viewer. */
const hoop=(s:Stage,r:number,w:number,c:Vec3,{tilt=.3,lean=0,style=PIPE.beam as number,k=1,from=0,to=1,x=0,y=0}={})=>{
  const n=max(6,floor(s.many(14)*(to-from)+.5)),q=(f:number)=>{const a=tau*(from+(to-from)*f),u=cos(a)*r,v=sin(a)*r*tilt;return s.at(x+u*cos(lean)-v*sin(lean),y+u*sin(lean)+v*cos(lean),sin(a)*r*-(1-tilt))}
  for(let i=0;i<n;i++)pipe(s,q(i/n),q((i+1)/n),w,c,style,k,i)
}
const step=(t:number)=>{const n=floor(t),f=t-n;return n+min(1,f*4)*min(1,f*4)*(3-2*min(1,f*4))}
const fract=(v:number)=>v-floor(v)

export type Power={tone:Vec3;other:Vec3;/** The two layers of its beam. */beam:readonly [number,number];/** What runs along the beam. */bead:number;ward:Ward}
const power=(tone:string,other:string,beam:readonly [number,number],bead:number,ward:Ward):Power=>({tone:hex(tone),other:hex(other),beam,bead,ward})

/** How each legend answers the seal, out of its own story. Nobody shares an answer with another. */
export const POWERS:Readonly<Record<string,Power>>={
  // Time stops, ticks, and runs backwards. What was there a moment ago is still seen.
  dialga:power('#58b8ff','#dff2ff',[PIPE.beam,PIPE.coil],CARD.clock,s=>{
    const a=-step(s.t*.9)*tau/12
    each(s,12,(i,f)=>pipe(s,s.turn(f*tau+a,.92),s.turn(f*tau+a,i%3?1.05:1.2),i%3?.035:.06,i%3?hex('#58b8ff'):white))
    for(let i=0;i<3;i++){const f=fract(-s.t*.22+i/3);card(s,s.at(0,0,-.4),.5+.75*f,hex('#58b8ff'),CARD.clock,.5*sin(PI*f),{spin:a*(i+1),t:.01})}
    pipe(s,s.at(0,0,-.3),s.turn(PI/2+a,1.12,-.3),.045,white);pipe(s,s.at(0,0,-.3),s.turn(PI/2+a/12,.8,-.3),.07,white)
  }),
  // Space folds: windows open on somewhere else, and two pearls hold the edges.
  palkia:power('#ff8fe0','#c9a4ff',[PIPE.coil,PIPE.shaft],CARD.rent,s=>{
    for(const o of [-1,1])s.fx.rend(s.at(-1.05,o*.74),s.at(1.05,o*.74+.3),s.r*.3,hex('#ff8fe0'),.9,o+2,s.k)
    card(s,s.at(0,0,-.5),1.12,hex('#ffc4f1'),CARD.shatter,.55,{t:.7+.3*s.push,seed:3})
    for(const o of [0,PI]){const p=s.turn(s.t*.55+o,1.08,.2);s.fx.ball(p,s.r*.17,hex('#ffd9f4'),s.k,BALL.orb);card(s,p,.42,hex('#ff8fe0'),CARD.glow,.7)}
  }),
  // The Distortion World: islands that hang upside down, and six arms with golden claws.
  giratina:power('#b4304c','#e9b757',[PIPE.dark,PIPE.dark],CARD.crack,s=>{
    for(const o of [-1,1])for(let i=0;i<3;i++){
      const a=o>0?.55-i*.5:PI-.55+i*.5,tip=s.turn(a+.12*sin(s.t+i),1.3)
      s.fx.tendril(s.turn(a,.45),tip,s.r*.1,hex('#8e1f3f'),s.k,PIPE.dark,i+o*4,.16);s.fx.gem(tip,add(tip,s.at(0,0),-1),s.r*.2,s.r*.045,hex('#e9b757'),.5,s.k)
    }
    each(s,5,(i,f)=>{const p=s.turn(f*tau-s.t*.12,1.12,-.35);s.fx.gem(p,[.1,-1,0],s.r*.3,s.r*.13,hex('#5a4d61'),.06,s.k);card(s,add(p,[0,.02*s.r,0]),.14,hex('#7a3b56'),CARD.ring,.8,{flat:true})})
  }),
  // The wheel of the one who made it all, with the plates of every type around it.
  arceus:power('#ffe7a0','#ffffff',[PIPE.shaft,PIPE.beam],CARD.seal,s=>{
    each(s,18,(i,f)=>card(s,s.turn(f*tau+s.t*.16,1.13+.04*sin(s.t+i)),.115,types[i%18],CARD.plate,1,{spin:f*tau+s.t*.16-PI/2}))
    for(let i=0;i<4;i++)s.fx.gem(s.turn(PI/4+i*PI/2,.72,-.4),add(s.turn(PI/4+i*PI/2,1),s.at(0,0),-1),s.r*.62,s.r*.05,gold,.75,s.k)
    hoop(s,.82,.03,gold,{tilt:1,k:.9})
  }),
  // It pulls against the seal with the ropes that moved continents. Seven lights wake in the stone, one by one.
  regigigas:power('#d9c27a','#8c8f7c',[PIPE.water,PIPE.coil],CARD.hex,s=>{
    for(let i=0;i<4;i++){
      const a=PI/4+i*PI/2,p=s.turn(a,1.16+.06*s.push*sin(s.t*2+i))
      s.fx.gem(add(p,[0,-.16*s.r,0]),[.2*cos(a),1,0],s.r*.42,s.r*.19,hex('#8b8674'),.05,s.k);pipe(s,p,s.turn(a+.1,.5),.05,hex('#cbb489'),PIPE.coil,1)
    }
    const awake=floor(s.t*1.5)%10
    for(let i=0;i<7;i++){const p=s.at(i<6?(i%2?.24:-.24):0,i<6?1.32-floor(i/2)*.17:1.15);card(s,p,.075,i<=awake?rainbow[i]:hex('#6d6a5e'),CARD.hex);if(i<=awake)card(s,p,.2,rainbow[i],CARD.glow,.8)}
  }),
  // Its cage of iron melts. Cross-shaped claws hold on, and the drops fall.
  heatran:power('#ff7a2e','#b9b2ac',[PIPE.fire,PIPE.water],CARD.glow,s=>{
    for(let i=0;i<4;i++){const a=PI/4+i*PI/2,o=s.turn(a,1.08);for(const d of [-.5,0,.5])s.fx.gem(o,add(s.turn(a+PI+d,1),s.at(0,0),-1),s.r*.34,s.r*.055,hex('#a59f9b'),.12,s.k);card(s,o,.24,hex('#ff7a2e'),CARD.glow,.8)}
    each(s,8,(i,f)=>{const g=fract(s.t*.42+f*3.7),x=1.9*(f-.45);s.fx.ball(s.at(x,.95-2*g*g,.1),s.r*(.05+.05*(1-g)),hex('#ffae3d'),s.k*(1-g*g),BALL.orb,1.5)})
    hoop(s,1.02,.07,hex('#ff5a1e'),{tilt:.24,style:PIPE.flame,y:-.72})
  }),
  // The gene that made it, wound tight, and a fist of thought.
  'mewtwo-m':power('#8f7bff','#5fb4ff',[PIPE.coil,PIPE.coil],CARD.mega,s=>{
    each(s,11,(_,f)=>{const y=2.3*f-1.15,a=y*3.1+s.t*1.3,l=s.at(.98*cos(a),y,.4*sin(a)),r=s.at(-.98*cos(a),y,-.4*sin(a));s.fx.ball(l,s.r*.07,hex('#8f7bff'),s.k);s.fx.ball(r,s.r*.07,hex('#5fb4ff'),s.k);pipe(s,l,r,.014,hex('#b8b0ff'),PIPE.beam,.45)})
    const f=fract(s.t*.8);card(s,s.at(0,0,-.5),.7+.7*f,hex('#8f7bff'),CARD.ring,.7*(1-f))
  }),
  // A shell of pure thought that breathes, with three thoughts in orbit.
  'mewtwo-f':power('#ff7fd0','#ffd2f0',[PIPE.beam,PIPE.shaft],CARD.star,s=>{
    s.fx.ball(s.at(0,0),s.r*(1.04+.07*s.push),hex('#ff9bdc'),s.k*.5,BALL.dome)
    for(let i=0;i<3;i++){const lean=i*PI/3+s.t*.1;hoop(s,1.18,.018,hex('#ff9bdc'),{tilt:.28,lean,k:.8});const a=s.t*1.4+i*2.1,u=1.18*cos(a),v=1.18*.28*sin(a),p=s.at(u*cos(lean)-v*sin(lean),u*sin(lean)+v*cos(lean),-.8*sin(a));s.fx.ball(p,s.r*.11,white,s.k);card(s,p,.32,hex('#ff7fd0'),CARD.glow)}
  }),
  // The storm of forty days, and the three treasures of fire, ice and lightning.
  lugia:power('#a9d8ff','#f4fbff',[PIPE.water,PIPE.streak],CARD.feather,s=>{
    for(let i=0;i<3;i++)hoop(s,.62+.24*i,.05,i%2?white:hex('#7cc0f5'),{tilt:.26,y:-.95+.2*i,style:PIPE.water,from:s.t*(.35-.07*i),to:s.t*(.35-.07*i)+.72,k:.9})
    for(let i=0;i<3;i++){const p=s.turn(PI/2+i*tau/3-s.t*.3,1.16,.1),c=[hex('#ff8a48'),hex('#9ff0ff'),hex('#ffe55e')][i];s.fx.ball(p,s.r*.13,c,s.k);card(s,p,.36,c,CARD.glow,.9)}
    each(s,6,(_,f)=>{const g=fract(s.t*.16+f);card(s,s.at(1.2*sin(g*7+f*9),1.2-2.3*g,.25),.13,white,CARD.feather,sin(PI*g),{spin:s.t+f*8})})
  }),
  // A rainbow over it, and a fire that gives life back.
  'ho-oh':power('#ffb63d','#ff6a4a',[PIPE.prism,PIPE.flame],CARD.feather,s=>{
    for(let j=0;j<s.many(7);j++){const r=.94+j*.062;for(let i=0;i<9;i++)pipe(s,s.turn(PI*i/9,r,-.3),s.turn(PI*(i+1)/9,r,-.3),.032,rainbow[j%7],PIPE.beam,.85)}
    each(s,7,(i,f)=>{const a=PI*(1.12+.76*f);pipe(s,s.turn(a,.8),s.turn(a,1.18+.1*sin(s.t*4+i*2)),.1,i%2?hex('#ffcf52'):hex('#ff7a3d'),PIPE.fire,1,i)})
  }),
  // The land rises through it, under a sun that lets no cloud pass.
  groudon:power('#ff9a2e','#c63a1f',[PIPE.flame,PIPE.fire],CARD.omega,s=>{
    each(s,9,(i,f)=>{const x=2.1*(f-.44),h=.42+.2*cos(i*7)+.12*s.push;s.fx.gem(s.at(x,-1.12,.15),[x*.25,1,0],s.r*h,s.r*.13,hex('#7a3d28'),.08,s.k);pipe(s,s.at(x,-1.08,.22),s.at(x*1.05,-1.1+h*.8,.22),.035,hex('#ffb23e'))})
    const sun=s.at(0,1.17,-.3);s.fx.ball(sun,s.r*.15,hex('#fff0b8'),s.k);card(s,sun,.62,hex('#ffb23e'),CARD.star,.9,{spin:s.t*.1})
  }),
  // Rain without end. The sea climbs around it.
  kyogre:power('#2f8dff','#8fe8ff',[PIPE.water,PIPE.water],CARD.alpha,s=>{
    each(s,14,(i,f)=>{const g=fract(s.t*.95+f*5.3),x=2.3*(f-.48),y=1.35-2.3*g;pipe(s,s.at(x,y,.2),s.at(x-.05,y+.24,.2),.014,hex('#bfeaff'),PIPE.beam,.8*sin(PI*g))})
    each(s,10,(i,f)=>{const x=-1.12+2.24*f,h=(u:number)=>-.86+.13*sin(u*5+s.t*2.4)+.06*s.push;pipe(s,s.at(x,h(x),.3),s.at(x+.25,h(x+.25),.3),.11,i%2?hex('#2f8dff'):hex('#59bfff'),PIPE.water)})
    hoop(s,1.08,.05,hex('#8fe8ff'),{tilt:.9,from:s.t*.3,to:s.t*.3+.4,style:PIPE.water})
  }),
  // The serpent of the ozone winds upwards, with meteors in its trail.
  rayquaza:power('#36e08a','#ffe45c',[PIPE.streak,PIPE.coil],CARD.delta,s=>{
    const q=(f:number)=>{const a=f*9+s.t*1.2;return s.at((1.18-.3*f)*cos(a),-1.15+2.4*f,.5*sin(a))},n=s.many(22)
    for(let i=0;i<n;i++)pipe(s,q(i/n),q((i+1)/n),.022+.055*sin(PI*i/n),i%4===0?hex('#ffe45c'):hex('#36e08a'))
    for(let i=0;i<3;i++){const g=fract(s.t*.35+i/3),p=s.at(1.3-2.4*g,1.25-1.5*g+i*.1,-.3),b=s.at(1.3-2.4*g+.4,1.25-1.5*g+i*.1+.25,-.3);pipe(s,b,p,.05,hex('#ffb86b'),PIPE.streak+TAPER,sin(PI*g));s.fx.gem(p,[1,1,.3],s.r*.12,s.r*.05,hex('#8d6d5c'),.35,s.k*sin(PI*g))}
  }),
  // She bends the light around her, until only the Soul Dew can be seen.
  latias:power('#ff6f86','#ffe1e6',[PIPE.streak,PIPE.shaft],CARD.blossom,s=>{
    for(let i=0;i<3;i++){const f=fract(s.t*.2+i/3);s.fx.ball(s.at(0,0),s.r*(.8+.4*f),hex('#ff9fb0'),s.k*.5*sin(PI*f),BALL.prism)}
    for(const o of [-1,1])for(let i=0;i<4;i++)pipe(s,s.at(o*.7,.25-i*.12,-.2),s.at(o*(1.28-.07*i),.72-i*.3+.06*sin(s.t*1.6+i),-.2),.05,i%2?white:hex('#ff6f86'),PIPE.streak+TAPER,.8)
    const p=s.at(0,1.2);s.fx.ball(p,s.r*.13,hex('#ffc6d2'),s.k,BALL.orb,1.35);card(s,p,.34,hex('#ff6f86'),CARD.glow)
  }),
  // He shows what he has seen: eyes open in the air, and two trails cross behind them.
  latios:power('#5b83ff','#cfe0ff',[PIPE.streak,PIPE.beam],CARD.ring,s=>{
    for(const o of [-1,1]){const f=fract(s.t*.5+(o>0?.5:0)),p=s.at(o*(1.3-2.6*f),-1+2*f,-.35);pipe(s,s.at(o*1.3,-1,-.35),p,.045,hex('#8fb0ff'),PIPE.streak+TAPER,1-f*f);card(s,p,.12,white,CARD.star,1-f)}
    for(let i=0;i<3;i++){const p=s.turn(PI/2+i*tau/3+.15*sin(s.t*.4),1.15),wide=.16+.84*min(1,abs(sin(s.t*.9+i*2))*3);card(s,p,.25*wide,hex('#5b83ff'),CARD.ring,1);card(s,p,.11,white,CARD.glow);for(const e of [-1,1])for(const u of [-1,1])pipe(s,add(p,s.fx.right,e*.34*s.r),add(p,s.fx.up,u*.2*wide*s.r),.022,hex('#cfe0ff'))}
  }),
  // It answers with four bodies: the gene rewrites itself, the crystal thinks, an aurora hangs around it.
  deoxys:power('#ff8a4c','#3fd8c4',[PIPE.prism,PIPE.coil],CARD.mega,s=>{
    for(const [o,c] of [[-1,hex('#ff8a4c')],[1,hex('#3fd8c4')]] as const)for(let i=0;i<s.many(12);i++){const q=(f:number)=>{const a=f*tau*.46+s.t*.5+(o>0?PI:0),d=1.12+.12*sin(f*14+s.t*3)*o;return s.turn(a,d,.1*cos(f*14))},n=s.many(12);pipe(s,q(i/n),q((i+1)/n),.045,c)}
    card(s,s.at(0,.25,-.55),1.25,hex('#59ffb0'),CARD.veil,.5,{seed:2});card(s,s.at(.2,.3,-.6),1.2,hex('#a86bff'),CARD.veil,.4,{seed:7})
    for(let i=0;i<4;i++)s.fx.gem(s.turn(i*PI/2+PI/4-s.t*.4,1.1,.2),add(s.turn(i*PI/2+PI/4-s.t*.4,2),s.at(0,0),-1),s.r*.24,s.r*.07,hex('#c08bff'),.7,s.k)
  }),
  // The turbine of its tail throws white fire: the bright half of the circle.
  reshiram:power('#ffd9b0','#ff7b3c',[PIPE.fire,PIPE.beam],CARD.feather,s=>{
    each(s,12,(i,f)=>{const a=PI/2+PI*f+.12*sin(s.t*2+i);pipe(s,s.turn(a,.86),s.turn(a+.28,1.2+.12*s.push),.09,i%3?hex('#ff9a50'):white,PIPE.fire,1,i)})
    for(let i=0;i<8;i++){const a=PI/2+PI*i/8;pipe(s,s.turn(a,.98,-.25),s.turn(a+PI/8,.98,-.25),.07,white,PIPE.beam,.9)}
    each(s,5,(_,f)=>{const g=fract(s.t*.14+f);card(s,s.at(.3+.9*sin(f*17),1.1-2.1*g,.3),.15,white,CARD.feather,sin(PI*g),{spin:s.t*.8+f*7})})
  }),
  // The dark half, and a generator that hums until it strikes.
  zekrom:power('#38a7ff','#1d2540',[PIPE.dark,PIPE.coil],CARD.crack,s=>{
    for(let i=0;i<8;i++){const a=-PI/2+PI*i/8;pipe(s,s.turn(a,.98,-.25),s.turn(a+PI/8,.98,-.25),.09,hex('#20304f'),PIPE.dark)}
    for(let i=0;i<4;i++)hoop(s,.3+.1*i,.03,hex('#38a7ff'),{tilt:.3,y:-1.05+i*.09,style:PIPE.coil,from:s.t*1.4,to:s.t*1.4+.8})
    for(let i=0;i<3;i++){const a=floor(s.t*2+i*.33)*2.4+i*2;s.fx.bolt(s.turn(a,.55),s.turn(a+.35,1.3),.022*s.r,i?hex('#7fd0ff'):white,i,s.k,s.many(2)>1)}
  }),
  // Emptiness, and a frost that grows on one side only.
  kyurem:power('#a8ecf5','#6d7f8e',[PIPE.prism,PIPE.streak],CARD.flake,s=>{
    each(s,9,(i,f)=>{const a=-.5+f*3.4,l=.22+.34*fract(sin(i*7.1)*9);s.fx.gem(s.turn(a,.92),add(s.turn(a+.2,1.5),s.at(0,0),-1),s.r*l*(1+.3*s.push),s.r*.075,i%2?snow:hex('#a8ecf5'),.4,s.k)})
    card(s,s.at(0,0,-.5),1.05,hex('#6d8fa0'),CARD.mist,.7,{seed:4});card(s,s.turn(PI*1.25,1.06),.36,snow,CARD.flake,1,{spin:s.t*.14})
    hoop(s,1.1,.02,hex('#d8f8ff'),{tilt:1,from:.62,to:.9})
  }),
  // The tree wakes. Vines close the ring, and every tip carries one of seven lights.
  xerneas:power('#7be38b','#ffe9a8',[PIPE.coil,PIPE.shaft],CARD.fern,s=>{
    for(const o of [-1,1])for(let i=0;i<3;i++){const a=PI/2-o*(.35+i*.42),b=s.turn(a,1.22+.04*sin(s.t+i)),m=s.turn(a+o*.22,.86);pipe(s,s.at(o*.12,.35,-.3),m,.045,hex('#b98a4e'));pipe(s,m,b,.03,hex('#d9b46a'));s.fx.ball(b,s.r*.075,rainbow[(i*2+(o>0?1:0)+floor(s.t))%7],s.k);card(s,b,.24,rainbow[(i*2+(o>0?1:0)+floor(s.t))%7],CARD.glow)}
    each(s,9,(i,f)=>{const a=PI+PI*f;card(s,s.turn(a,1.06),.16,i%3?hex('#5cc46e'):hex('#ffb7d6'),i%3?CARD.fern:CARD.blossom,1,{spin:i%3?0:s.t*.3+i})})
  }),
  // It opens its wings as a letter in the sky, and life runs from the ring into it.
  yveltal:power('#e0142c','#2a0d14',[PIPE.dark,PIPE.flame],CARD.claw,s=>{
    for(const o of [-1,1])for(let i=0;i<4;i++){const a=PI/2-o*(.5+i*.24+.05*sin(s.t*1.3));pipe(s,s.at(o*.15,-.05,-.35),s.turn(a,1.34-i*.12,-.35),.085,i%2?hex('#17080e'):hex('#e0142c'),i%2?PIPE.dark:PIPE.streak+TAPER)}
    pipe(s,s.at(0,-.05,-.35),s.at(0,-1.3,-.35),.1,hex('#e0142c'),PIPE.dark)
    each(s,12,(i,f)=>{const g=fract(s.t*.4+f*3.1),a=f*tau;card(s,s.turn(a+g*.9,1.3-1.05*g,.2),.07+.05*(1-g),i%3?hex('#ff4a55'):hex('#b6ff9a'),CARD.glow,sin(PI*g)*1.2)})
  }),
  // Cells crawl in from everywhere and close the wall, one by one.
  zygarde:power('#7be04a','#ff5b4d',[PIPE.beam,PIPE.streak],CARD.hex,s=>{
    each(s,16,(i,f)=>{const row=i%2,g=min(1,fract(s.t*.13+f*.61)*2.4),a=f*tau+row*.2,d=1.5-g*(.48-.17*row);card(s,s.turn(a,d,row?-.2:.1),.17,i%7===0?hex('#ff5b4d'):i%7===3?hex('#4f9dff'):hex('#7be04a'),CARD.hex,g)})
    for(let i=0;i<6;i++)pipe(s,s.turn(i*PI/3+PI/6,1.05,-.4),s.turn((i+1)*PI/3+PI/6,1.05,-.4),.03,hex('#c7ff9b'))
  }),
  // Three golden rings, each with another place behind it.
  hoopa:power('#f0a13e','#ff6fb5',[PIPE.shaft,PIPE.coil],CARD.portal,s=>{
    for(let i=0;i<3;i++){
      const a=PI/2+i*tau/3+s.t*.28,p=s.turn(a,1.03,.1),w=.33+.03*sin(s.t*1.7+i),c=[hex('#ff6fb5'),hex('#6fc8ff'),hex('#ffd36b')][i]
      card(s,p,w*.92,c,CARD.portal,.95,{seed:i});const x=cos(a)*1.03,y=sin(a)*1.03;hoop(s,w,.045,hex('#ffc355'),{tilt:1,x,y});card(s,add(p,s.fx.up,w*s.r),.09,hex('#ff6fb5'),CARD.hex)
    }
  }),
  // The mane opens like noon, and a white road leads out of the seal.
  solgaleo:power('#fff0b0','#ff8b2f',[PIPE.shaft,PIPE.streak],CARD.star,s=>{
    each(s,14,(i,f)=>{const a=f*tau+s.t*.07,l=1.18+(i%2?.2:.02)+.08*s.push*sin(s.t*3+i);pipe(s,s.turn(a,l,-.35),s.turn(a,.62,-.35),i%2?.09:.13,i%2?white:hex('#ffb347'),PIPE.streak+TAPER,.95)})
    for(let i=0;i<4;i++){const f=fract(s.t*.4+i/4);card(s,s.at(0,0,-.6),.25+1.05*f,hex('#fff0b0'),CARD.ring,.6*sin(PI*f))}
  }),
  // It drinks the light. The moon goes through all of her faces.
  lunala:power('#8f86ff','#f3efff',[PIPE.shaft,PIPE.dark],CARD.ring,s=>{
    const lit=s.t*.7
    for(let i=0;i<8;i++){const p=s.turn(PI/2-i*PI/4,1.12),phase=(i-4)/4,now=abs(((lit%8)+8)%8-i)<.6;s.fx.ball(p,s.r*.115,hex('#f3efff'),s.k);if(abs(phase)<1)s.fx.ball(add(add(p,s.fx.right,phase*.13*s.r),s.fx.eye,.07*s.r),s.r*.125,hex('#1a1638'),s.k*(1-abs(phase)*.2));if(now)card(s,p,.36,hex('#bdb5ff'),CARD.glow)}
    for(const o of [-1,1])for(let i=0;i<3;i++)pipe(s,s.at(o*.25,.1,-.4),s.turn(PI/2-o*(.75+i*.36),1.02,-.4),.1,hex('#4a3fae'),PIPE.streak+TAPER,.8)
  }),
  // Black crystal. A white ray goes in, and leaves in seven colours.
  necrozma:power('#cfd3ff','#1c1a2b',[PIPE.prism,PIPE.beam],CARD.shatter,s=>{
    pipe(s,s.at(-1.4,.35,-.2),s.at(-.5,.05,-.2),.05,white);for(let i=0;i<7;i++)pipe(s,s.at(.45,.05,-.2),s.at(1.4,.62-i*.2+.05*sin(s.t+i),-.2),.045,rainbow[i],PIPE.beam,.9)
    each(s,9,(i,f)=>{const a=f*tau+s.t*.1;s.fx.gem(s.turn(a,.95+.05*sin(s.t+i),i%2?.2:-.3),add(s.turn(a,2),s.at(0,0),-1),s.r*(.26+.12*(i%3)),s.r*.075,mix(black,rainbow[i%7],.16),.1,s.k)})
  }),
  // One stroke, and another. The sword stands behind it in the air.
  zacian:power('#63d4ff','#ff9fc4',[PIPE.beam,PIPE.streak],CARD.blade,s=>{
    pipe(s,s.at(0,-.95,-.5),s.at(0,1.38,-.5),.075,hex('#ffe3a1'),PIPE.beam);pipe(s,s.at(-.32,-.72,-.48),s.at(.32,-.72,-.48),.06,gold)
    for(let i=0;i<3;i++){const f=fract(s.t*.55+i/3),a=[.7,2.5,4.4][i];card(s,s.turn(a,.35+.55*f,.3),.72,i%2?hex('#ff9fc4'):hex('#63d4ff'),CARD.blade,sin(PI*f),{spin:a})}
    each(s,6,(i,f)=>card(s,s.turn(f*tau+s.t*.4,1.12),.08,i%2?hex('#ffb9d4'):hex('#a5e9ff'),CARD.blossom,1,{spin:s.t+i}))
  }),
  // The shield does not move. What hits it runs along the wall.
  zamazenta:power('#ff5a4c','#ffcf5e',[PIPE.beam,PIPE.water],CARD.shield,s=>{
    for(const [i,a] of [PI/2,PI/2+.95,PI/2-.95,PI+.75,-.75].entries()){const hit=max(0,sin(s.t*2.2-i*1.2))**6;card(s,s.turn(a,1.04,.12),.36+.05*hit,mix(hex('#ff5a4c'),white,.5*hit),CARD.shield,.95);card(s,s.turn(a,1.04,.1),.5,hex('#ffcf5e'),CARD.glow,.35+.6*hit)}
    hoop(s,1.24,.035,hex('#ffcf5e'),{tilt:1,from:.05,to:.45});hoop(s,1.24,.035,hex('#ffcf5e'),{tilt:1,from:.55,to:.95})
  }),
  // A hand closes around the core. Red weather turns above, as on the darkest day.
  eternatus:power('#ff2f7c','#5a1440',[PIPE.coil,PIPE.dark],CARD.mist,s=>{
    for(let i=0;i<5;i++){const a=PI/2+i*tau/5+s.t*.14,b=s.turn(a,1.28,.05),m=s.turn(a+.34,.98,.25),e=s.turn(a+.3,.62+.1*s.push,.3);pipe(s,b,m,.075,hex('#6e2350'),PIPE.dark);pipe(s,m,e,.05,hex('#ff2f7c'))}
    for(let i=0;i<4;i++)card(s,s.at(.75*cos(s.t*.3+i*1.6),1.12+.1*sin(i*2),-.4),.55,i%2?hex('#7c1231'):hex('#c01f4e'),CARD.mist,.8,{seed:i*3})
    const beat=max(0,sin(s.t*3.2))**4;card(s,s.at(0,0,-.55),.95+.25*beat,hex('#ff2f7c'),CARD.glow,.6+.4*beat)
  }),
  // Winter kneels before its king: a crown, and lances of ice in a guard of honour.
  'calyrex-ice':power('#dff6ff','#8be0b4',[PIPE.streak,PIPE.prism],CARD.flake,s=>{
    each(s,7,(i,f)=>{const o=i-3,x=o*.33;s.fx.gem(s.at(x,-1.18,-.1-abs(o)*.05),[-o*.05,1,0],s.r*(.95-.12*abs(o)),s.r*.05,i%2?snow:hex('#a9dcf5'),.45,s.k*(f>=0?1:0))})
    for(let i=0;i<5;i++)s.fx.gem(s.at((i-2)*.15,1.08,.1),[(i-2)*.12,1,0],s.r*(i===2?.36:.26),s.r*.05,hex('#8be0b4'),.6,s.k)
    each(s,7,(_,f)=>{const g=fract(s.t*.18+f*2.3);card(s,s.at(1.25*sin(f*23),1.2-2.3*g,.3),.09,white,CARD.flake,sin(PI*g),{spin:s.t*.5+f*5})})
  }),
  // The king of the graves: a crown over cold flames, and the reins of unity.
  'calyrex-shadow':power('#7a5cff','#58e0d0',[PIPE.flame,PIPE.dark],CARD.blossom,s=>{
    each(s,8,(i,f)=>{const a=f*tau+s.t*.35,p=s.turn(a,1.08);pipe(s,p,add(p,s.fx.up,s.r*(.3+.06*sin(s.t*5+i))),.09,i%2?hex('#7a5cff'):hex('#58e0d0'),PIPE.fire,1,i);s.fx.ball(p,s.r*.045,white,s.k)})
    for(const o of [-1,1])for(let i=0;i<5;i++){const q=(f:number)=>s.at(o*(.15+.95*sin(f*2)),.95-1.9*f,.2-.3*f);pipe(s,q(i/5),q((i+1)/5),.022,hex('#d8c9ff'))}
    for(let i=0;i<5;i++)s.fx.gem(s.at((i-2)*.15,1.1,.1),[(i-2)*.12,1,0],s.r*(i===2?.34:.24),s.r*.045,hex('#b39bff'),.55,s.k)
  }),
  // A crest of long feathers over a wheel as old as the hills.
  koraidon:power('#ff4f36','#ffb14a',[PIPE.flame,PIPE.streak],CARD.feather,s=>{
    each(s,8,(i,f)=>{const a=.35+(PI-.7)*f,sway=.06*sin(s.t*1.8+i);pipe(s,s.turn(a,.72,-.35),s.turn(a+sway,1.38-.12*abs(f-.5),-.35),.085,[hex('#ff4f36'),hex('#f5e2b0'),hex('#3d6fd0')][i%3],PIPE.streak+TAPER)})
    hoop(s,.92,.075,hex('#b5522e'),{tilt:1,from:s.t*.12,to:s.t*.12+1});for(let i=0;i<6;i++){const a=s.t*.12*tau+i*PI/3;s.fx.gem(s.turn(a,.9),add(s.turn(a,2),s.at(0,0),-1),s.r*.2,s.r*.09,hex('#ff8a3a'),.35,s.k)}
  }),
  // A current from a time to come runs along straight lines, and squares of light load around it.
  miraidon:power('#a06bff','#fff04f',[PIPE.coil,PIPE.beam],CARD.plate,s=>{
    for(let i=0;i<4;i++){const o=i%2?1:-1,y=i<2?.72:-.72,run=fract(s.t*.8+i/4),a=s.at(o*1.32,y),b=s.at(o*.86,y),c=s.at(o*.55,y*.55);pipe(s,a,b,.028,hex('#a06bff'));pipe(s,b,c,.028,hex('#a06bff'));card(s,run<.5?mix(a,b,run*2):mix(b,c,run*2-1),.16,hex('#fff04f'),CARD.star)}
    each(s,12,(i,f)=>{const on=floor(s.t*6+i*1.7)%5>0,p=s.turn(f*tau+.13,1.14);if(on)s.fx.gem(add(p,[0,-.05*s.r,0]),[0,1,0],s.r*.13,s.r*.06,i%3?hex('#a06bff'):hex('#fff04f'),.95,s.k)})
    s.fx.bolt(s.at(-.95,1.15),s.at(.95,1.15),.018*s.r,hex('#fff04f'),5,s.k,false)
  }),
  // The crystal of eighteen types closes over it like a shell.
  terapagos:power('#7fe9ff','#ffffff',[PIPE.prism,PIPE.shaft],CARD.hex,s=>{
    s.fx.ball(s.at(0,-.05),s.r*1.06,hex('#a5f1ff'),s.k*.45,BALL.cells,1,1)
    each(s,18,(i,f)=>{const a=f*tau-s.t*.1;s.fx.gem(s.turn(a,1.06,.05*(i%2)),add(s.turn(a,2),s.at(0,0),-1),s.r*(i%2?.2:.32),s.r*.06,types[i%18],.72,s.k)})
  }),
}

/** What a stronger form adds to the answer of its own kind. */
export const FORMS:Partial<Record<Slot,Ward>>={
  'Dialga Origin':s=>{for(let i=0;i<4;i++)s.fx.gem(s.turn(PI/4+i*PI/2,1.12,-.3),add(s.turn(PI/4+i*PI/2,2),s.at(0,0),-1),s.r*.5,s.r*.06,hex('#8fd4ff'),.6,s.k)},
  'Palkia Origin':s=>{hoop(s,1.26,.035,hex('#ffb8ea'),{tilt:.34,lean:.4+s.t*.1});hoop(s,1.26,.035,hex('#c9a4ff'),{tilt:.34,lean:-.4-s.t*.1})},
  'Giratina Origin':s=>card(s,s.at(0,0,-.62),1.3,hex('#8e1f3f'),CARD.hole,.55,{seed:4}),
  'Primal Groudon':s=>hoop(s,1.16,.085,hex('#ff6a1e'),{tilt:1,style:PIPE.flame,k:.8}),
  'Primal Kyogre':s=>{for(let i=0;i<4;i++)card(s,s.at(0,-1.05+i*.02,.1),.5+.75*fract(s.t*.3+i/4),hex('#8fe8ff'),CARD.ring,.7*(1-fract(s.t*.3+i/4)),{flat:true})},
  'Mega Rayquaza':s=>{for(const o of [-1,1])pipe(s,s.at(o*.3,.85,.1),s.at(o*1.42,1.12+.12*sin(s.t*1.8+o),-.1),.05,hex('#ffd84a'),PIPE.streak+TAPER)},
  'Mega Mewtwo X':s=>{for(const o of [-1,1]){const f=fract(s.t*1.1+(o>0?.5:0));card(s,s.at(o*(.7+.55*f),-.1,.2),.2+.3*f,hex('#5fb4ff'),CARD.ring,1-f)}},
  'Mega Mewtwo Y':s=>{for(let i=0;i<4;i++)card(s,s.turn(s.t*2+i*PI/2,.5+.8*fract(s.t*.6+i/4),.2),.12,hex('#ff7fd0'),CARD.star,1-fract(s.t*.6+i/4))},
  'Deoxys Attack':s=>{for(let i=0;i<6;i++)s.fx.gem(s.turn(i*PI/3+s.t*.7,1.16),add(s.turn(i*PI/3+s.t*.7+.6,2),s.at(0,0),-1),s.r*.36,s.r*.04,hex('#ff4a3a'),.7,s.k)},
  'Deoxys Defense':s=>s.fx.ball(s.at(0,0),s.r*1.02,hex('#6dffa0'),s.k*.4,BALL.cells),
  'Deoxys Speed':s=>{for(let i=0;i<4;i++){const a=s.t*5+i*PI/2;pipe(s,s.turn(a,1.2),s.turn(a-.6,1.2),.03,hex('#6fd8ff'),PIPE.streak)}},
  'White Kyurem':s=>{for(let i=0;i<5;i++)pipe(s,s.turn(PI+.15+i*.35,.85),s.turn(PI+.3+i*.35,1.25),.09,i%2?hex('#ff8c42'):white,PIPE.fire,1,i)},
  'Black Kyurem':s=>{for(let i=0;i<3;i++)s.fx.bolt(s.turn(PI+.2+i*.5,.6),s.turn(PI+.35+i*.5,1.3),.022*s.r,hex('#53b6ff'),i+9,s.k,false)},
  'Mega Zygarde':s=>{for(let i=0;i<8;i++)pipe(s,s.turn(i*PI/4+s.t*.3,1.24),s.turn(i*PI/4+s.t*.3,1.46),.05,i%2?hex('#ff5b4d'):hex('#4f9dff'),PIPE.streak+TAPER)},
  'Necrozma Dusk Mane':s=>{for(let i=0;i<8;i++)pipe(s,s.turn(i*PI/4,1.36,-.4),s.turn(i*PI/4,.8,-.4),.07,hex('#ff9b3a'),PIPE.streak+TAPER)},
  'Necrozma Dawn Wings':s=>card(s,s.at(0,.1,-.6),1.25,hex('#8d9bff'),CARD.blade,.9,{spin:PI/2}),
  'Ultra Necrozma':s=>{for(let i=0;i<14;i++)pipe(s,s.turn(i*tau/14+s.t*.2,1.5,-.4),s.turn(i*tau/14+s.t*.2,.7,-.4),.06,rainbow[i%7],PIPE.streak+TAPER)},
  'Eternamax Eternatus':s=>{for(let i=0;i<3;i++)s.fx.bolt(s.turn(1+i*.6,1.45),s.turn(1+i*.6+.2,.75),.026*s.r,hex('#ff1830'),i+3,s.k)},
  'Koraidon Apex Build':s=>{const p=s.at(0,1.12);s.fx.ball(p,s.r*.17,hex('#fff0b8'),s.k);card(s,p,.55,hex('#ff7a2e'),CARD.star,.9,{spin:s.t*.2})},
  'Miraidon Ultimate Mode':s=>{hoop(s,1.3,.03,hex('#fff04f'),{tilt:.22,style:PIPE.coil,from:s.t*.6,to:s.t*.6+.7});hoop(s,1.3,.03,hex('#a06bff'),{tilt:.22,lean:PI/2,style:PIPE.coil,from:-s.t*.6,to:-s.t*.6+.7})},
  'Terapagos Stellar':s=>{for(let i=0;i<3;i++)hoop(s,1.24+.05*i,.022,types[(i*6+floor(s.t*2))%18],{tilt:.2,lean:.5+i*PI/3,k:.9})},
}

const plain=power('#c9d6ff','#ffffff',[PIPE.beam,PIPE.streak],CARD.ring,s=>hoop(s,1.05,.05,hex('#c9d6ff'),{tilt:1}))
export const powerOf=(pet:Creature):Power=>POWERS[pet.id]??plain

/** The place of a pet in the altar: its emblem behind it, its own answer around it, and the cord that holds it. `back` is painted before `fx`. */
export function resistance(back:Vfx,fx:Vfx,at:Vec3,r:number,pet:Creature,t:number,q:number,push:number,detail:boolean){
  const {tone,ward}=powerOf(pet),k=min(1,q*(.62+.38*push))
  const local=(x:number,y:number,z=0)=>add(add(add(at,fx.right,x*r),fx.up,y*r),fx.eye,z*r)
  const behind=local(0,0,-.72)
  back.card(local(0,0,-.8),r*1.34,tone,q*.94,CARD.night,{seed:sigil(pet.id),t:.9})
  back.card(behind,r*(1.16+.05*push),mix(tone,white,.22),q*(.7+.3*push),CARD.sigil,{seed:sigil(pet.id),t:q})
  const stage:Stage={fx,t,r,k,push,at:local,turn:(a,d,z=.05)=>local(d*cos(a),d*sin(a),z),many:n=>detail?n:Math.ceil(n*.55)}
  ward(stage)
  FORMS[pet.species.name as Slot]?.(stage)
  // The cord of the altar gives way when the pet pushes, and draws tight again.
  back.card(local(0,0,-.68),r*(1.37+.06*push),mix(vermilion,gold,push*.7),q*.85,CARD.sigil,{seed:sigil('cord'),t:1,spin:-t*.12})
}

/** The seal pulls, the pet answers. Where both meet the light stands still for a moment and is pushed on. */
export function clashBeam(fx:Vfx,core:Vec3,at:Vec3,pet:Creature,size:number,push:number,q:number,t:number){
  const {tone,other,beam:[style,coat],bead}=powerOf(pet),hit=mix(core,at,.66-.32*push),a=mix(core,hit,.16),b=mix(at,hit,min(.5,.75*size/max(.1,gap(at,hit))))
  fx.pipe(a,hit,.15,gold,q*.9,PIPE.beam)
  fx.pipe(a,hit,.27,vermilion,q*.5,PIPE.coil)
  fx.pipe(b,hit,.24,tone,q,style,3)
  fx.pipe(b,hit,.42,other,q*.55,coat,8)
  for(let i=0;i<3;i++){const f=fract(t*.6+i/3);fx.card(mix(b,hit,f),.4,mix(tone,white,.3),q*sin(PI*f),bead,{spin:bead===CARD.clock?0:t*.8+i,t:1})}
  const f=fract(t*.5);fx.card(mix(a,hit,f),.36,gold,q*sin(PI*f),CARD.sigil,{seed:sigil('slip'),t:1})
  fx.card(hit,1.7,tone,q*.8,CARD.glow)
  fx.card(hit,.72,mix(tone,white,.6),q,CARD.star,{spin:t})
}
