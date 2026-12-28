import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,Vfx,add,mix} from './vfx'
import type {World} from './world'
import {sigil} from './sigils'

const {sin,cos,PI,min,max,floor,hypot,exp,abs}=Math
const clamp=(v:number)=>max(0,min(1,v))
const ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const fract=(v:number)=>v-floor(v)
const roll=(i:number)=>fract(sin(i*91.7+4.3)*43758.5453)
const hue=(h:number):Vec3=>[0,.33,.67].map(o=>.6+.4*cos(PI*2*(h+o))) as Vec3
const WHITE:Vec3=[1,1,1]

/** One pet and one scene of its aura. */
type Brush={
  v:Vfx;t:number
  /** Whose aura it is. */
  id:string
  /** Strength, 0..1. */
  k:number
  /** The middle of the body, the ground below it, and half its size. */
  at:Vec3;foot:Vec3;b:number;r:number
  yaw:number;seed:number
  /** A point in the plane that faces the viewer, behind the body: angle and distance in half sizes. */
  frame(a:number,d:number,deep?:number):Vec3
  /** A point on a level circle around the body. */
  round(a:number,d:number,h?:number,tilt?:number):Vec3
}
export type Scene=(c:Brush)=>void
type Tone=Vec3|((i:number)=>Vec3)
const dye=(tone:Tone,i:number)=>typeof tone==='function'?tone(i):tone

// ---- Scenes. Each one is a slow piece of the story. ----
/** Long rays that open and close like the sun behind a mountain. */
const rays=(tone:Tone,n=11,long=.75,turn=.05,wide=.16):Scene=>c=>{
  for(let i=0;i<n;i++){const a=i/n*PI*2+c.t*turn+c.seed,l=long*(.6+.4*sin(c.t*.5+i*2.4));c.v.pipe(c.frame(a,1.5+l),c.frame(a,.75),c.b*wide*.5,dye(tone,i),.3*c.k,PIPE.streak+TAPER,i)}
}
/** A picture in the air behind it, and a ring that turns the other way. */
const sign=(style:number,tone:Vec3,ring:Vec3=tone,size=1.45,turn=.08):Scene=>c=>{
  const at=c.frame(0,0,.95),open=.92+.08*sin(c.t*.6)
  c.v.card(at,c.b*size*open,tone,.62*c.k,style,{spin:style===CARD.clock?0:c.t*turn,t:style===CARD.clock?.12:1,seed:c.seed,floor:[c.foot[1],.6*c.b]})
  c.v.card(at,c.b*size*1.2*(2-open),ring,.42*c.k,CARD.ring,{floor:[c.foot[1],.6*c.b]})
}
/** Lights that fly around it and draw their way through the air. */
const comets=(tone:Tone,n=3,pace=.55,tilt=.34,long=9,wide=.05):Scene=>c=>{
  for(let i=0;i<n;i++){
    const way=i%2?-1:1,from=c.t*pace*way*(1-.12*i)+i*PI*2/n+c.seed,d=1.15+.12*i,lean=tilt*(i%2?-1:1)*(1+.2*sin(c.t*.21+i)),p=(a:number)=>c.round(a,d,.12*sin(c.t*.4+i*2),lean)
    for(let j=0;j<long;j++)c.v.pipe(p(from-way*(j+1)*.15),p(from-way*j*.15),c.b*wide*(1-j/long),dye(tone,i),.7*(1-j/long)*c.k,PIPE.beam,i)
    c.v.card(p(from),.12+.1*c.b,mix(dye(tone,i),WHITE,.4),.9*c.k,CARD.glow)
  }
}
/** Fire that licks up around the body, low at the sides and high behind. */
const blaze=(tone:Tone,n=11,high=1.15,wide=.24):Scene=>c=>{
  for(let i=0;i<n;i++){
    const a=PI*(i+.5)/n,p=c.frame(a,1.02,.6);p[1]=max(c.foot[1],p[1]-c.b*.45)
    const l=c.b*high*(.45+.55*sin(a))*(.72+.28*sin(c.t*1.7+i*2.3))
    c.v.pipe(p,add(p,[.12*c.b*sin(c.t*.9+i),l,.12*c.b*cos(c.t*.7+i)]),c.b*wide,dye(tone,i),.46*c.k,PIPE.fire,i)
  }
}
/** Curtains of light that hang behind it. */
const veils=(tones:Vec3[],high=1.5):Scene=>c=>{
  for(const [i,tone] of tones.entries()){const p=c.frame(0,(i-(tones.length-1)/2)*.75+.18*sin(c.t*.17+i*2),.8+.2*i);p[1]+=c.b*.35;c.v.card(p,c.b*high,tone,.5*(.6+.4*sin(c.t*.42+i*2.1))*c.k,CARD.veil,{seed:i*3+c.seed,wide:.9})}
}
/** Small things that rise around it on a wide spiral. */
const swirl=(style:number,tone:Tone,n=12,size=.13,pace=.09,down=false):Scene=>c=>{
  for(let i=0;i<n;i++){
    const u=fract(c.t*pace+i/n),h=down?1-u:u,a=i*2.4+c.t*.32+u*2.6,p=c.round(a,1.35-.35*h+.1*sin(i),2.1*h-.85)
    c.v.card(p,(size+.035*c.b)*(.75+.5*roll(i)),dye(tone,i),.9*sin(u*PI)**.7*c.k,style,{spin:a+c.t*.4,seed:i})
  }
}
/** Crystals or stones that circle with their points outwards. */
const shards=(tone:Tone,n=8,glow=.45,long=.3,pace=.14):Scene=>c=>{
  for(let i=0;i<n;i++){const a=i/n*PI*2+c.t*pace,h=.32*sin(c.t*.5+i*1.9),p=c.round(a,1.3+.08*sin(c.t*.7+i),h);c.v.gem(p,[cos(a)*.6,1,sin(a)*.6],c.b*long*(.75+.5*roll(i)),c.b*long*.3,dye(tone,i),glow,.92*c.k)}
}
/** A ribbon of water that goes around it in waves. */
const tide=(tone:Vec3,n=2):Scene=>c=>{
  for(let j=0;j<n;j++)for(let i=0;i<14;i++){const w=(q:number)=>{const a=q/14*PI*2;return c.round(a+c.t*(j?-.16:.2),1.25+.12*j,-.35+.7*j+.16*sin(a*3+c.t*.9+j))};c.v.pipe(w(i),w(i+1.05),c.b*.075,tone,.5*c.k,PIPE.water,i)}
}
/** Stars that are joined to a picture, line after line, and go out again. */
const stars=(tone:Vec3,n=9,line:Vec3=tone):Scene=>c=>{
  const p=(i:number)=>c.frame(roll(i+c.seed)*.55+i/n*PI*2,1.12+.5*roll(i*3+1),.85),go=fract(c.t*.055+c.seed*.1)*(n+5)
  for(let i=0;i<n;i++){
    const show=ramp(go,i-.6,i+.4)*(1-ramp(go,n+2.5,n+5))
    c.v.card(p(i),.1+.075*c.b*(.7+.6*roll(i+9)),i%3?tone:WHITE,(.35+.65*show)*(.75+.25*sin(c.t*1.3+i*2))*c.k,CARD.star)
    if(i&&show>.02)c.v.pipe(p(i-1),mix(p(i-1),p(i),show),.014+.007*c.b,line,.5*show*c.k,PIPE.beam)
  }
}
/** Waves of thought or force: shells that leave the body without a sound. */
const shells=(tone:Tone,n=2,pace=.11,style=BALL.dome,inward=false):Scene=>c=>{
  for(let i=0;i<n;i++){const u=fract(c.t*pace+i/n),s=inward?1-u:u;c.v.ball(c.at,c.b*(.95+.95*s),dye(tone,i),.6*sin(u*PI)*c.k,style,.92,style===BALL.cells?0:i);c.v.card(c.frame(0,0,.6),c.b*(1+1.05*s),dye(tone,i),.38*sin(u*PI)*c.k,CARD.ring)}
}
/** Wings of light that breathe behind its back. */
const wings=(tone:Tone,tip:Vec3,n=6,long=1.15):Scene=>c=>{
  const beat=.12*sin(c.t*.75)
  for(const s of [-1,1])for(let i=0;i<n;i++){
    const a=PI/2-s*(.42+i*.2+beat*(1+i*.18)),l=long*(1-.07*i)*(.94+.06*sin(c.t*.6+i))
    c.v.pipe(c.frame(a,.55+l,.8),c.frame(a,.35,.8),c.b*.085,mix(dye(tone,i),tip,i/n),.42*c.k,PIPE.streak+TAPER,i)
    if(i%2===0)c.v.card(c.frame(a,.6+l,.8),.07+.05*c.b,tip,.6*c.k,CARD.feather,{spin:a})
  }
}
/** Quiet lightning that runs along the outline, one arc after another. */
const arcs=(tone:Vec3,n=3,pace=.33):Scene=>c=>{
  for(let i=0;i<n;i++){const beat=c.t*pace+i/n,k=floor(beat),show=max(0,sin(fract(beat)*PI))**4;if(show<.05)continue;const a=k*2.4+i*2.1+c.seed;c.v.bolt(c.frame(a,1.05,.3),c.frame(a+.8+.4*roll(k),1.18,.3),.012+.007*c.b,tone,k+i,.62*show*c.k,false)}
  c.v.card(c.frame(0,0,.8),c.b*1.45,tone,.22*(.7+.3*sin(c.t*.8))*c.k,CARD.glow)
}
/** Arms of shadow or plants that grow out of the ground behind it. */
const arms=(tone:Tone,style=PIPE.dark,n=6,long=1.35):Scene=>c=>{
  for(let i=0;i<n;i++){const a=PI*(i+.5)/n,from=c.frame(a,.9,.75);from[1]=max(c.foot[1],from[1]-c.b*.9);const to=c.frame(a,long+.12*sin(c.t*.4+i*1.7),.8);c.v.tendril(from,to,.05+.045*c.b,dye(tone,i),.62*c.k,style,i,.1)}
}
/** A round light behind the head: a sun, a moon or a dark star. */
const disc=(tone:Vec3,edge:Vec3,crescent=false):Scene=>c=>{
  const at=c.frame(PI/2,.55,1)
  c.v.card(at,c.b*1.5,edge,.42*c.k,CARD.glow);c.v.card(at,c.b*(crescent?.95:.8),tone,.62*(.85+.15*sin(c.t*.5))*c.k,crescent?CARD.blade:CARD.ring,{spin:.6+.05*sin(c.t*.2)})
  for(let i=0;i<9;i++){const a=i/9*PI*2+c.t*.045;c.v.card(add(at,add(c.frame(a,1.02+.1*sin(c.t*.4+i),1),c.frame(0,0,1),-1)),.06+.035*c.b,mix(edge,WHITE,.5),.7*(.5+.5*sin(c.t*.9+i*2))*c.k,CARD.star)}
}
/** An arc of seven colours. */
const bow=(size=1.35):Scene=>c=>{for(let i=0;i<7;i++)c.v.card(c.frame(0,0,.9),c.b*(size+.09*i),hue(i/7),.4*(.8+.2*sin(c.t*.4+i*.5))*c.k,CARD.ring)}
/** A pillar from the ground to the sky. */
const pillar=(tone:Vec3,wide=.75):Scene=>c=>{c.v.pipe(c.foot,add(c.foot,[0,c.b*3.4,0]),c.b*wide,tone,.34*(.8+.2*sin(c.t*.6))*c.k,PIPE.column);for(let i=0;i<7;i++){const u=fract(c.t*.1+i/7);c.v.card(c.round(i*2.4,.8,2.4*u-.9),.08+.04*c.b,mix(tone,WHITE,.4),.85*sin(u*PI)*c.k,CARD.glow)}}
/** Windows to somewhere else. */
const windows=(tone:Vec3,style:number,n=3,size=.42):Scene=>c=>{for(let i=0;i<n;i++){const u=fract(c.t*.06+i/n),p=c.frame(i*PI*2/n+.6+c.t*.03,1.3,.7);c.v.card(p,c.b*size*sin(u*PI)**.5,tone,.8*sin(u*PI)*c.k,style,{spin:.4+i,seed:i+c.seed})}}
/** Its own emblem in the air behind it, which nobody else has. */
const emblem=(tone:Vec3,ring:Vec3=tone,size=1.45):Scene=>c=>{
  const at=c.frame(0,0,.95),open=.95+.05*sin(c.t*.6),floor:[number,number]=[c.foot[1],.6*c.b]
  c.v.card(at,c.b*size*open,tone,.75*c.k,CARD.sigil,{seed:sigil(c.id),t:1,spin:.05*sin(c.t*.23+c.seed),floor})
  c.v.card(at,c.b*size*1.2*(2-open),ring,.34*c.k,CARD.ring,{floor})
}
/** Space tears beside it: the air cracks like glass, a gash opens on another sky, and all of it closes again. */
const wounds=(tone:Tone,n=3,size=.7):Scene=>c=>{
  for(let i=0;i<n;i++){const v=c.t*.055+i/n,u=fract(v),turn=v-u;c.v.wound(c.frame(i*PI*2/n+.6+turn*.9,1.3,.7),c.b*size,dye(tone,i),ramp(u,0,.34)*(1-ramp(u,.72,1)),{spin:.5+i*1.1+turn*.7,seed:i*3+turn%40+c.seed,alpha:c.k,floor:[c.foot[1],.5*c.b]})}
}
/** The two strands of a gene, upright behind it. */
const helix=(a:Vec3,b:Vec3,pace=.5):Scene=>c=>{for(let i=0;i<10;i++){const h=i/9*2.5-1.05,q=i*.6+c.t*pace,p=c.round(q,1.12,h),o=c.round(q+PI,1.12,h),k=sin((i+.7)/10.4*PI)*c.k;c.v.card(p,.08+.04*c.b,a,.85*k,CARD.glow);c.v.card(o,.08+.04*c.b,b,.85*k,CARD.glow);if(i%2)c.v.pipe(p,o,.008+.004*c.b,mix(a,b,.5),.22*k,PIPE.beam)}}
/** Several scenes at the same time. */
const both=(...list:Scene[]):Scene=>c=>{for(const s of list)s(c)}

const gold:Vec3=[1,.82,.4],sun:Vec3=[1,.68,.28],fire:Vec3=[1,.45,.14],ice:Vec3=[.66,.9,1],sea:Vec3=[.34,.7,1],volt:Vec3=[.45,.8,1],violet:Vec3=[.66,.42,1],rose:Vec3=[1,.58,.86],leaf:Vec3=[.5,.95,.45],blood:Vec3=[1,.16,.26],night:Vec3=[.3,.2,.62],steel:Vec3=[.78,.86,.95]
const petals:Vec3[]=[[1,.7,.84],[1,.86,.45],[.72,.72,1],[1,1,1],[.6,.88,1]]
const bloom=(i:number)=>petals[i%petals.length],spectrum=(i:number)=>hue(i/7),eighteen=(i:number)=>hue(i/18)

/** `tone` lines the body, `scenes` take turns. The first one is what the pet is best known for. */
type Aura={tone:Vec3;scenes:Scene[]}
/** The auras, one set for each form, after its story. */
export const AURAS:Record<Slot,Aura>={
  // Time: the clock, a sky that is drawn and forgotten, moments that return.
  'Dialga':{tone:[.45,.78,1],scenes:[sign(CARD.clock,[.55,.85,1],steel),stars([.7,.9,1],9,[.45,.75,1]),shells([.4,.75,1],2,.08),swirl(CARD.star,[.6,.88,1],12,.12,.06,true)]},
  'Dialga Origin':{tone:[.5,.8,1],scenes:[both(sign(CARD.clock,[.55,.85,1],gold,1.6),shards([.5,.85,1],6,.6,.22)),stars([.8,.92,1],11,gold),shells([.45,.8,1],3,.08),rays([.5,.82,1],12,.9,-.05)]},
  // Space: windows, pearls on their way, a world that breathes.
  'Palkia':{tone:[1,.62,.9],scenes:[wounds(rose),comets(rose,3,.42,.4),shells(rose,3,.09),emblem([.9,.55,.95],rose,1.3)]},
  'Palkia Origin':{tone:[1,.62,.92],scenes:[both(sign(CARD.portal,[.9,.5,.95],rose,1.5,.05),wounds(rose,2)),comets(rose,4,.42,.45),shells(rose,3,.09),veils([rose,violet],1.6)]},
  // The world behind the mirror: shadow with a red eye in it.
  'Giratina':{tone:[.78,.32,.5],scenes:[arms([.4,.12,.36],PIPE.dark,7),both(shells([.5,.16,.4],2,.07,BALL.dome,true),shards([.38,.3,.44],7,.05,.24,-.07)),wounds([.85,.2,.42],2,.6),comets([.85,.25,.4],3,.3,.6)]},
  'Giratina Origin':{tone:[.85,.3,.45],scenes:[wings([.5,.12,.34],[1,.3,.35],3,1.3),wounds([.9,.2,.42],3,.56),shards([.38,.28,.42],9,.05,.26,-.07),arms([.42,.1,.34],PIPE.dark,7)]},
  // The one that shaped all there is.
  'Arceus':{tone:[1,.88,.55],scenes:[both(emblem(gold,[1,.93,.7],1.55),rays([1,.9,.6],12,.8,.03)),pillar([1,.92,.66]),stars([1,.93,.7],12,gold),comets(spectrum,4,.34,.4)]},
  'Regigigas':{tone:[1,.86,.5],scenes:[both(emblem([1,.84,.45],gold,1.35),shards([.56,.52,.44],7,.05,.26,.05)),pillar([.95,.85,.5],.9),swirl(CARD.fern,leaf,11,.16,.06),shells(gold,2,.07)]},
  'Heatran':{tone:[1,.52,.2],scenes:[blaze(fire,11,1),swirl(CARD.glow,[1,.55,.2],14,.1,.11),shells([1,.4,.12],2,.08),shards([.32,.2,.16],7,.4,.22,.06)]},
  // A mind that asks who made it: thought, the gene, a will that bends the air.
  'Mewtwo':{tone:[.8,.62,1],scenes:[shells(violet,3,.12),helix([.8,.6,1],[1,.6,.85]),comets([.78,.58,1],3,.6),emblem([.8,.6,1],violet,1.2)]},
  'Mega Mewtwo X':{tone:[.5,.62,1],scenes:[blaze([.4,.55,1],11,1.2),helix([.45,.6,1],[.8,.6,1],.6),comets([.5,.65,1],4,.75,.5),shells([.45,.55,1],3,.14)]},
  'Mega Mewtwo Y':{tone:[1,.6,.88],scenes:[shells([1,.58,.88],4,.13),helix([1,.6,.88],[.8,.65,1],.6),windows([1,.55,.88],CARD.ring,4,.36),stars([1,.78,.95],10,rose)]},
  // The guardian who sleeps below, because one beat of its wings would be a storm.
  'Lugia':{tone:[.78,.9,1],scenes:[wings([.75,.88,1],WHITE,6,1.25),tide([.55,.85,1]),comets([.85,.95,1],3,.4,.5,12,.035),swirl(CARD.feather,[.95,.98,1],10,.16,.06,true)]},
  'Ho-Oh':{tone:[1,.8,.42],scenes:[both(bow(1.35),rays(gold,9,.6)),wings(i=>hue(i*.16),gold,7,1.3),blaze(i=>i%3?[1,.6,.2]:gold,11,1.1),swirl(CARD.feather,spectrum,11,.16,.06,true)]},
  // Land and sea, and the one who parts them.
  'Groudon':{tone:[1,.6,.28],scenes:[rays(sun,12,.85,.03,.2),both(shards([.45,.28,.18],8,.25,.28,.05),shells([1,.55,.2],1,.07)),blaze(i=>i%2?fire:sun,10,.95),disc([1,.85,.5],sun)]},
  'Primal Groudon':{tone:[1,.48,.16],scenes:[both(sign(CARD.omega,[1,.5,.16],fire,1.35,0),blaze(fire,9,1)),rays([1,.55,.18],13,1,.03,.22),blaze(i=>i%2?fire:sun,13,1.35,.27),shards([.4,.2,.14],9,.7,.32,.05)]},
  'Kyogre':{tone:[.42,.75,1],scenes:[tide(sea),swirl(CARD.glow,[.6,.88,1],14,.09,.12,true),shells([.35,.7,1],2,.08),veils([[.3,.6,1],[.4,.9,1]])]},
  'Primal Kyogre':{tone:[.42,.78,1],scenes:[both(sign(CARD.alpha,[.4,.75,1],sea,1.35,0),tide(sea,1)),tide([.4,.78,1],3),veils([[.3,.6,1],[.4,.9,1],[.5,.6,1]],1.7),shells([.35,.72,1],3,.09,BALL.shell)]},
  'Rayquaza':{tone:[.5,1,.66],scenes:[comets([.45,1,.65],4,.5,.45,12),veils([[.35,1,.6],[.9,1,.5]]),swirl(CARD.star,i=>i%2?[.5,1,.7]:gold,12,.11,.07),shells([.4,1,.62],2,.08)]},
  'Mega Rayquaza':{tone:[.55,1,.6],scenes:[both(sign(CARD.delta,[.45,1,.6],gold,1.25,0),comets(gold,3,.55,.5,12)),veils([[.35,1,.6],[1,.9,.45],[.4,1,.85]],1.7),comets(i=>i%2?gold:[.4,1,.6],5,.6,.5,12),rays([.6,1,.6],12,.9,.04)]},
  // Brother and sister who share what they see.
  'Mega Latias':{tone:[1,.6,.68],scenes:[wings([1,.55,.62],WHITE,5,1.1),shells([1,.6,.68],2,.1,BALL.prism),comets(i=>i?[.6,.72,1]:[1,.55,.62],2,.6,.3,12),swirl(CARD.feather,[1,.85,.88],9,.14,.06,true)]},
  'Mega Latios':{tone:[.55,.7,1],scenes:[shells([.55,.7,1],2,.1,BALL.prism),wings([.5,.65,1],WHITE,5,1.1),comets(i=>i?[1,.6,.68]:[.5,.68,1],2,.6,.3,12),windows([.6,.78,1],CARD.ring,3,.34)]},
  // A virus from the stars: northern lights and a gene that rewrites itself.
  'Deoxys Normal':{tone:[.5,.95,.85],scenes:[veils([[.35,1,.7],[.6,.45,1],[1,.5,.75]],1.6),helix([1,.55,.4],[.4,.85,1]),emblem([.5,1,.8],[1,.55,.6],1.2),stars([.6,1,.9],8,[.6,.5,1])]},
  'Deoxys Attack':{tone:[1,.55,.45],scenes:[helix([1,.4,.25],[1,.75,.4],.9),shards([1,.4,.35],9,.6,.3,.3),veils([[1,.45,.35],[.7,.35,1]],1.6),comets([1,.5,.35],4,.95,.55)]},
  'Deoxys Defense':{tone:[.5,1,.65],scenes:[shells([.45,1,.65],2,.08,BALL.cells),emblem([.45,1,.6],[.7,1,.8],1.35),veils([[.35,1,.6],[.4,.9,.9]],1.5),helix([.4,1,.55],[.8,1,.7],.3)]},
  'Deoxys Speed':{tone:[.55,.88,1],scenes:[comets([.5,.88,1],5,1.35,.5,13,.035),helix([.4,.9,1],WHITE,1.2),veils([[.35,.85,1],[.5,.6,1]],1.6),swirl(CARD.star,[.6,.9,1],13,.1,.2)]},
  // Truth, ideals, and the shell that both left behind.
  'Reshiram':{tone:[1,.85,.68],scenes:[wings([1,.93,.85],[1,.65,.35],7,1.3),blaze(i=>i%3?[1,.62,.3]:[.6,.8,1],11,1.15),swirl(CARD.feather,[1,.98,.94],12,.17,.06,true),rays([1,.8,.55],11,.8,.03)]},
  'Zekrom':{tone:[.45,.78,1],scenes:[arcs(volt,4),both(emblem(volt,[.3,.6,1],1.3),comets(volt,3,.9,.1)),wings([.2,.4,.8],volt,5,1.25),shells([.35,.7,1],2,.1)]},
  'Kyurem':{tone:[.72,.92,1],scenes:[emblem(ice,WHITE,1.45),shards(ice,9,.4,.32,.05),veils([[.6,.85,1],[.75,1,.95]],1.4),shells(ice,2,.06,BALL.dome,true)]},
  'White Kyurem':{tone:[1,.86,.78],scenes:[both(wings([1,.7,.4],ice,5,1.2),shards(ice,5,.4,.26)),emblem([1,.8,.6],ice,1.5),blaze(i=>i%2?[1,.6,.3]:ice,11,1.1),shells(i=>i?ice:[1,.65,.4],2,.08)]},
  'Black Kyurem':{tone:[.58,.8,1],scenes:[both(arcs(volt,4),shards(ice,5,.4,.26)),emblem(volt,ice,1.5),comets(i=>i%2?ice:volt,4,.7),shells(i=>i?ice:volt,2,.09)]},
  // Life that is given, life that is taken, and the order between them.
  'Xerneas':{tone:[.75,1,.85],scenes:[rays(spectrum,14,1,.02),swirl(CARD.blossom,bloom,14,.15,.06),arms([.4,.85,.4],PIPE.coil,7,1.3),both(bow(1.45),pillar([.8,1,.85],.6))]},
  'Yveltal':{tone:[1,.28,.34],scenes:[wings([.6,.05,.14],blood,7,1.35),swirl(CARD.feather,i=>i%2?blood:[.2,.08,.14],12,.16,.08,true),arms([.5,.04,.12],PIPE.dark,7),shells(blood,2,.08,BALL.dome,true)]},
  'Zygarde Complete':{tone:[.5,1,.5],scenes:[emblem([.45,1,.4],leaf,1.4),swirl(CARD.hex,i=>i%5===0?[1,.4,.35]:i%5===1?[.4,.7,1]:[.4,1,.35],15,.12,.08),shells([.4,1,.4],2,.09,BALL.cells),comets(i=>[[1,.4,.35],[.4,.7,1],[.4,1,.4]][i%3] as Vec3,3,.5)]},
  'Mega Zygarde':{tone:[.55,1,.5],scenes:[both(emblem([.45,1,.4],gold,1.6),rays(leaf,10,.8)),swirl(CARD.hex,i=>i%5===0?[1,.4,.35]:i%5===1?[.4,.7,1]:[.4,1,.35],18,.13,.09),shells([.45,1,.4],3,.1,BALL.cells),pillar([.5,1,.5])]},
  'Hoopa':{tone:[1,.72,.55],scenes:[windows([.8,.42,.95],CARD.portal,3,.46),both(emblem(gold,gold,1.3),sign(CARD.portal,[.7,.35,.9],gold,1.05,.1)),comets(gold,3,.6,.5),shells([.85,.45,.9],2,.09)]},
  // The day, the night, and the one who lost its light.
  'Solgaleo':{tone:[1,.82,.46],scenes:[both(rays(gold,14,1,.04,.2),disc([1,.92,.66],sun)),blaze(i=>i%3?sun:[1,.92,.7],11,1.1),pillar([1,.86,.5]),comets(gold,3,.45)]},
  'Lunala':{tone:[.74,.64,1],scenes:[disc([.93,.92,1],[.6,.5,1],true),stars([.88,.86,1],13,[.6,.5,1]),veils([[.45,.35,1],[.7,.45,1],[.4,.55,1]],1.6),wings([.42,.32,.9],[.9,.86,1],6,1.25)]},
  'Necrozma':{tone:[.7,.74,.95],scenes:[shells([.5,.5,.8],2,.08,BALL.prism,true),shards(i=>mix([.12,.12,.2],hue(i/8),.35),9,.3,.32,.08),arms([.18,.16,.34],PIPE.dark,6),comets(spectrum,3,.32)]},
  'Necrozma Dusk Mane':{tone:[1,.72,.36],scenes:[both(rays([1,.7,.3],10,.8),shards([.14,.13,.2],6,.2,.28)),blaze([1,.6,.24],10,1.05),shells(sun,2,.08,BALL.prism,true),disc([1,.85,.5],[1,.5,.16])]},
  'Necrozma Dawn Wings':{tone:[.7,.66,1],scenes:[both(disc([.9,.9,1],[.5,.5,1],true),shards([.14,.13,.2],6,.2,.28)),wings([.4,.4,1],[.85,.88,1],6,1.3),stars([.85,.86,1],11,[.5,.55,1]),shells([.55,.55,1],2,.08,BALL.prism,true)]},
  'Ultra Necrozma':{tone:[1,.93,.68],scenes:[both(rays(spectrum,14,1.15,.03,.2),emblem([1,.95,.75],gold,1.3)),bow(1.3),shards(eighteen,12,.8,.32,.12),wings(spectrum,WHITE,7,1.4)]},
  // The sword and the shield, out of the fog of an old forest.
  'Zacian':{tone:[.62,.86,1],scenes:[comets([.66,.92,1],4,.85,.6,12,.045),emblem([.6,.88,1],rose,1.2),swirl(CARD.blossom,i=>i%2?[1,.78,.9]:[.7,.9,1],11,.14,.06),rays([.65,.9,1],8,.9,.02,.1)]},
  'Zamazenta':{tone:[1,.66,.46],scenes:[emblem([1,.6,.4],gold,1.35),shells([1,.62,.4],2,.08,BALL.cells),swirl(CARD.star,i=>i%2?gold:[1,.55,.42],11,.12,.06),rays([1,.72,.42],8,.8,.02,.12)]},
  // The darkest day: a core that drinks what the land has.
  'Eternatus':{tone:[1,.36,.62],scenes:[shells([1,.25,.5],3,.1,BALL.dome,true),swirl(CARD.glow,[1,.3,.55],15,.1,.12,true),arms([.5,.08,.32],PIPE.dark,7),comets([1,.32,.6],4,.45,.55)]},
  'Eternamax Eternatus':{tone:[1,.2,.36],scenes:[arcs([1,.12,.2],4,.5),both(arms([.42,.03,.14],PIPE.dark,9,1.5),arcs([1,.12,.2],2)),swirl(CARD.glow,[1,.16,.28],14,.1,.1,true)]},
  // The king of harvests on the steed of snow, or on the one of the graves.
  'Calyrex Ice Rider':{tone:[.82,.95,1],scenes:[emblem(WHITE,[.6,1,.72],1.4),swirl(CARD.flake,WHITE,14,.13,.06,true),shards(ice,8,.4,.28,.06),both(swirl(CARD.blossom,bloom,8,.13,.05),swirl(CARD.fern,leaf,6,.13,.05))]},
  'Calyrex Shadow Rider':{tone:[.74,.5,1],scenes:[blaze([.55,.32,1],11,1.15),arms([.3,.14,.52],PIPE.dark,6),both(swirl(CARD.blossom,i=>i%2?violet:[.6,.85,.95],10,.13,.05),disc([.8,.75,1],night,true)),comets([.7,.45,1],4,.5,.5)]},
  // An ancient sun, and a current from a time to come.
  'Koraidon':{tone:[1,.62,.36],scenes:[both(rays(i=>i%2?[1,.4,.24]:sun,13,.9,.04,.2),disc([1,.85,.5],[1,.5,.2])),swirl(CARD.feather,i=>i%2?[1,.36,.24]:[.95,.85,.55],12,.17,.07),blaze(i=>i%2?fire:sun,10,1),arms([.55,.8,.3],PIPE.coil,6,1.2)]},
  'Koraidon Apex Build':{tone:[1,.56,.3],scenes:[both(emblem([1,.5,.22],sun,1.45),rays([1,.55,.24],13,1,.04,.2)),blaze(i=>i%2?fire:sun,13,1.3),swirl(CARD.feather,i=>i%2?[1,.36,.24]:[.95,.85,.55],14,.18,.09),shells(sun,3,.12)]},
  'Miraidon':{tone:[.7,.56,1],scenes:[both(emblem([.62,.46,1],[1,.92,.4],1.3),arcs([1,.92,.45],2)),swirl(CARD.plate,i=>i%3?[.62,.5,1]:[1,.92,.4],14,.09,.13),comets(i=>i%2?[1,.92,.4]:[.6,.45,1],4,.9,.4,12,.035),shells([.55,.4,1],2,.11,BALL.cells)]},
  'Miraidon Ultimate Mode':{tone:[.72,.55,1],scenes:[both(emblem([.62,.42,1],[1,.92,.4],1.55),comets([1,.92,.4],3,1.1,.4,12,.035)),arcs([.75,.6,1],5),swirl(CARD.plate,i=>i%3?[.62,.5,1]:[1,.92,.4],18,.1,.16),veils([[.5,.35,1],[1,.85,.35]],1.5)]},
  // The treasure of Area Zero: every type at once.
  'Terapagos':{tone:[.7,1,.95],scenes:[shards(eighteen,9,.7,.26,.1),shells([.6,1,.92],2,.08,BALL.prism),swirl(CARD.hex,eighteen,11,.1,.07),stars([.8,1,.95],8,[.55,.95,.9])]},
  'Terapagos Terastal':{tone:[.7,.98,1],scenes:[both(emblem([.65,.95,1],WHITE,1.35),shards(eighteen,12,.75,.26,.1)),shells([.62,.95,1],2,.08,BALL.prism),rays(eighteen,12,.8,.03),swirl(CARD.hex,eighteen,14,.11,.07)]},
  'Terapagos Stellar':{tone:[.8,.98,1],scenes:[both(rays(eighteen,18,1.1,.03),emblem(WHITE,[.7,.95,1],1.35)),both(bow(1.35),shards(eighteen,12,.8,.26,.1)),stars(WHITE,14,[.7,.95,1]),shells(eighteen,3,.09,BALL.prism)]},
}

/** How long two scenes overlap. */
export const CROSS=4.5
export type Glow={form:string;scene:number;last:number;since:number;until:number;on:number;swell:number;surge:number;calm:number}
/** The light around a legend. It rises and falls, and changes from one scene of its story to the next, so it never looks the same for long. */
export class Auras {
  readonly vfx=new Vfx()
  /** What the viewer wants: 0 none, 1 ordinary. */
  power=1
  /** From afar the light is stronger, or small pets would be lost among the trees. */
  private far=1
  private readonly states=new Map<string,Glow>()
  constructor(private random:()=>number=Math.random){}
  of(id:string){return this.states.get(id)}
  /** The light along the outline of a body: its colour and strength. */
  rim(id:string,form:string):[number,number,number,number]{const g=this.states.get(id),tone=AURAS[form as Slot]?.tone;return g&&tone?[...tone,g.on*this.power*this.far*(.45+.3*g.swell+.5*g.surge)]:[0,0,0,0]}
  update(world:World,dt:number){
    const {vfx,random,states}=this,{time}=world,{stage,view}=world.effects
    this.far=1+.75*ramp(view.half,9,24)
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye;vfx.magnify=max(1,min(2,view.half/8))
    for(const id of states.keys())if(!world.find(id))states.delete(id)
    const dusk=world.place.region.cycle?world.skies.dim(world.place.dusk(time)):.5
    for(const pet of world.creatures){
      const form=pet.species.name,aura=AURAS[form as Slot];if(!aura)continue
      let g=states.get(pet.id)
      if(!g||g.form!==form)states.set(pet.id,g={form,scene:0,last:-1,since:time,until:time+14+random()*8,on:g?.on??0,swell:.5,surge:0,calm:time+20+random()*30})
      const away=pet.hold||!!pet.passage||pet.glow>.05||pet.veil>.05,fights=pet.firing||pet.dueling
      g.on+=((away?0:fights?.55:1)-g.on)*(1-exp(-dt*(away?2.5:.8)))
      if(time>g.until){
        // Another scene, not one of the last two if there is a choice.
        const free=aura.scenes.map((_,i)=>i).filter(i=>i!==g.scene&&(aura.scenes.length<3||i!==g.last))
        g.last=g.scene;g.scene=free[floor(random()*free.length)]??0;g.since=time;g.until=time+15+random()*13
      }
      // Slow tides of different lengths never meet in the same way twice. Now and then it lights up for a moment.
      const id=pet.id.charCodeAt(0)+pet.id.length;g.swell=clamp(.5+.27*sin(time*.23+id)+.23*sin(time*.137+id*2.1))
      if(time>g.calm)g.calm=time+34+random()*40
      g.surge=max(0,sin(clamp((time-g.calm+6)/6)*PI))*.9
      const {frame}=pet,at=frame.center,b=max(.55,min(6,max(pet.height,pet.serpent?frame.tall*.8:pet.length*.6,pet.width*.5)*.5)),k=g.on*this.power*(.6+.32*g.swell+.35*g.surge)*(.92+.2*dusk)*(.75+.25*this.far)
      if(k<.02||hypot(at[0]-view.x,at[2]-view.z)>view.reach*1.6+b*2)continue
      const {right,up,eye}=vfx,foot:Vec3=[at[0],world.place.surface(at[0],at[2])+.07,at[2]],c:Brush={v:vfx,id:pet.id,t:time,k,at,foot,b,r:pet.radius,yaw:pet.yaw,seed:id%7,
        frame:(a,d,deep=.55)=>{const u=cos(a)*d*b,w=sin(a)*d*b,q=deep*b;return [at[0]+right[0]*u+up[0]*w-eye[0]*q,at[1]+right[1]*u+up[1]*w-eye[1]*q,at[2]+right[2]*u+up[2]*w-eye[2]*q]},
        round:(a,d,h=0,tilt=0)=>[at[0]+cos(a)*d*b,at[1]+(h+sin(a+id)*d*tilt)*b,at[2]+sin(a)*d*b]}
      // A soft light behind the body lifts it off the land.
      vfx.card(c.frame(0,0,.9),b*(1.75+.2*g.swell)*(.6+.4*this.far),aura.tone,min(.8,.36*k*this.far),CARD.glow)
      const go=ramp(time-g.since,0,CROSS)
      aura.scenes[g.scene]({...c,k:k*go})
      if(g.last>=0&&go<1)aura.scenes[g.last]({...c,k:k*(1-go)})
      if(g.surge>.03)vfx.card(c.frame(0,0,.7),b*(1.1+1.5*g.surge),aura.tone,.4*g.surge*(1-g.surge*.6)*g.on*this.power,CARD.ring)
    }
  }
}
