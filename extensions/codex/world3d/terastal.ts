import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import type {Creature,World} from './world'
import {typesOf} from './lore'
import {UP,WHITE,orbit,ramp} from './brush'
import {BALL,CARD,PIPE,TAPER,add,gap,mix,unit,Vfx} from './vfx'

const {sin,cos,PI,min,max,hypot,floor}=Math
/** The eighteen types, in the order in which the jewels hang around Terapagos. */
export const EIGHTEEN=['normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy'] as const
export type Tera=typeof EIGHTEEN[number]
/** The light of a Tera Jewel. */
export const TONE:Record<Tera,Vec3>={normal:[.95,.92,.84],fire:[1,.46,.2],water:[.3,.62,1],electric:[1,.88,.28],grass:[.4,.92,.42],ice:[.6,.95,1],fighting:[1,.5,.3],poison:[.76,.4,.95],ground:[.93,.66,.36],
  flying:[.66,.8,1],psychic:[1,.45,.74],bug:[.72,.9,.3],rock:[.84,.74,.5],ghost:[.6,.42,.95],dragon:[.48,.46,1],dark:[.52,.4,.5],steel:[.72,.84,.95],fairy:[1,.66,.88]}
const hueOf=(i:number)=>TONE[EIGHTEEN[((i%18)+18)%18]]
/** Its first appearance, in seconds, and the moment when the crystal breaks open. */
export const ENTRANCE=6.6,BREAK=4.7
/** How fast the light then runs over the land, how far it can give its power, and to how many at once. */
export const SPEED=13,GIFT_REACH=26,MOST=4
/** How long a pet stays Terastallized, and how long the crystal needs to close around it. */
export const GIFT=32,CLOSE=1.7
/** The quiet between two gifts that it makes while it stays. */
export const PAUSE=[75,125] as const
export type Gift={type:Tera;t:number;life:number;from:Vec3;form:string;wait:number}
export const STELLAR='Terapagos Stellar'
const strength=(g:Gift)=>ramp(g.t,CLOSE-.12,CLOSE+.25)*(1-ramp(g.t,g.life-.5,g.life))

/** One stone of a jewel: where it sits, where it points, its length and width, and how pale it is. All in parts of the jewel, with x to the side and z to the front. */
type Stone=readonly [x:number,y:number,z:number,dx:number,dy:number,dz:number,long:number,wide:number,pale?:number]
const round=(n:number,at:(a:number,i:number)=>Stone):Stone[]=>Array.from({length:n},(_,i)=>at(i/n*PI*2,i))
/** What stands on the crown, after the jewels of the games: candles for fire, a fountain for water, a light bulb for electricity, an eye for the mind, an axe for steel. */
const EMBLEM:Record<Tera,Stone[]>={
  normal:[[0,.3,0,0,1,0,.95,.34,.5],...round(5,a=>[cos(a)*.24,.3,sin(a)*.24,cos(a)*.5,1,sin(a)*.5,.5,.15,.3])],
  fire:[[0,.25,0,0,1,0,.95,.12,.7],[0,1.12,0,0,1,0,.34,.13],...round(4,a=>[cos(a)*.42,.3,sin(a)*.42,0,1,0,.55,.1,.7]),...round(4,a=>[cos(a)*.42,.82,sin(a)*.42,0,1,0,.28,.11])],
  water:[[0,.2,0,0,1,0,1.15,.14,.6],...round(6,a=>[cos(a)*.1,.95,sin(a)*.1,cos(a),.35,sin(a),.5,.09,.5]),...round(6,a=>[cos(a)*.56,1.08,sin(a)*.56,cos(a)*.35,-1,sin(a)*.35,.5,.08,.3])],
  electric:[[0,.24,0,0,1,0,.4,.17,.1],...round(7,a=>[cos(a)*.08,.5,sin(a)*.08,cos(a)*.62,1,sin(a)*.62,.6,.16,.55]),...round(7,a=>[cos(a)*.4,.98,sin(a)*.4,-cos(a)*.8,1,-sin(a)*.8,.46,.15,.7])],
  grass:[...round(7,a=>[cos(a)*.1,.35,sin(a)*.1,cos(a),.75,sin(a),.7,.17]),...round(5,a=>[cos(a+.4)*.06,.45,sin(a+.4)*.06,cos(a+.4)*.45,1,sin(a+.4)*.45,.62,.14,.4]),[0,.6,0,0,1,0,.4,.13,.9]],
  ice:[...round(6,a=>[0,.8,0,cos(a),sin(a),0,.62,.09,.75]),...round(6,a=>[cos(a)*.36,.8+sin(a)*.36,0,cos(a+.9),sin(a+.9),0,.24,.06,.6]),...round(6,a=>[cos(a)*.36,.8+sin(a)*.36,0,cos(a-.9),sin(a-.9),0,.24,.06,.6]),[0,.2,0,0,1,0,.4,.1,.5]],
  fighting:[...[-.3,-.1,.1,.3].flatMap((x):Stone[]=>[[x,.68,.22,0,.25,-1,.5,.13,.25],[x,.62,.24,0,1,0,.36,.12,.35]]),[.02,.25,0,0,1,0,.55,.27,.1],[-.36,.6,.16,1,.2,.2,.6,.11,.5]],
  poison:[[0,.35,0,0,1,0,.85,.33,.25],[-.16,.72,.26,0,0,1,.12,.12,-.7],[.16,.72,.26,0,0,1,.12,.12,-.7],...round(5,a=>[cos(a)*.3,.42,sin(a)*.3,cos(a),-.35,sin(a),.42,.1]),...round(3,a=>[cos(a)*.16,.4,sin(a)*.16+.12,0,-1,.2,.24,.07,.8])],
  ground:[[0,.2,0,0,1,0,1.1,.3,.1],...round(5,a=>[cos(a)*.3,.2,sin(a)*.3,cos(a)*.35,1,sin(a)*.35,.6,.18]),...round(5,a=>[cos(a+.6)*.46,.18,sin(a+.6)*.46,cos(a+.6)*.7,1,sin(a+.6)*.7,.34,.13,.3])],
  flying:[...round(5,a=>[cos(a)*.34,.72+.1*sin(a*2),sin(a)*.34,cos(a)*.3,1,sin(a)*.3,.46,.2,.35]),[0,.95,0,0,1,0,.52,.23,.6],...round(5,a=>[0,.22,0,cos(a)*.34,.6,sin(a)*.34,.5,.03,.8])],
  psychic:[...round(8,a=>[cos(a)*.24,.8+sin(a)*.17,0,cos(a),sin(a)*.8,0,.46-.16*Math.abs(sin(a)),.13,.15]),[0,.8,-.05,0,0,1,.3,.21,.9],[0,.8,.16,0,0,1,.16,.1,-.6],[0,.2,0,0,1,0,.4,.1,.4]],
  bug:[[0,.3,0,0,1,0,.6,.3,.2],...([-1,1] as const).flatMap((s):Stone[]=>[[s*.1,.75,.1,s*.55,1,.2,.62,.06,.3],[s*.42,1.28,.2,s*.9,.4,.2,.26,.08,.7],[s*.2,.5,.2,s*.4,.2,1,.22,.13,.8]])],
  rock:[[0,.2,0,.1,1,0,.8,.34],[.3,.2,.05,.4,1,.1,.6,.24,.25],[-.32,.2,0,-.3,1,.1,.66,.24,.15],[0,.2,.3,.1,1,.4,.5,.22,.3],[.05,.2,-.3,0,1,-.4,.55,.22]],
  ghost:[[0,.35,0,0,1,0,.95,.3,.3],[-.13,.86,.22,0,0,1,.12,.08,.95],[.13,.86,.22,0,0,1,.12,.08,.95],...([-1,1] as const).map((s):Stone=>[s*.22,.72,.05,s,.35,.2,.5,.1,.4]),...round(5,a=>[cos(a)*.18,.44,sin(a)*.18,cos(a)*.6,-.6,sin(a)*.6,.36,.09])],
  dragon:[[0,.25,0,0,1,0,.75,.3],[0,.78,.1,0,-.12,1,.58,.17,.25],[0,.66,.12,0,-.3,1,.42,.12],...([-1,1] as const).flatMap((s):Stone[]=>[[s*.16,.98,-.02,s*.45,.7,-1,.62,.1,.55],[s*.26,.7,-.05,s,.3,-.7,.4,.1,.3],[s*.13,.9,.2,s*.3,0,1,.1,.06,.95]])],
  dark:[[0,.3,0,0,1,0,.72,.31,-.1],...([-1,1] as const).flatMap((s):Stone[]=>[[s*.2,.78,0,s*.75,1,0,.42,.12,.1],[s*.44,1.12,0,-s*.12,1,0,.42,.09,.4],[s*.14,.72,.24,s*.2,-.2,1,.14,.09,.9]]),[0,.5,.24,0,-.3,1,.12,.13,.7]],
  steel:[[.05,.2,0,-.12,1,0,1.3,.07,.7],...([-1,1] as const).flatMap((s):Stone[]=>[[-.06,1.05,0,s,.32,0,.62,.17,.35],[-.06,1.05,0,s,-.32,0,.62,.17,.2],[s*.36-.06,1.05,0,s,0,0,.3,.24,.8]])],
  fairy:[...([-1,1] as const).flatMap((s):Stone[]=>[[0,.34,0,s*.62,1,0,.76,.18,.2],[s*.2,.78,0,s*.25,1,0,.44,.2,.45],[s*.42,.8,0,-s*.2,1,0,.36,.15,.6]]),[0,.5,.02,0,1,0,.44,.2,.85],...round(4,a=>[cos(a)*.5,.3,sin(a)*.4,cos(a),.6,sin(a),.24,.07,.8])],
}
const CROWN=round(9,a=>[cos(a)*.34,0,sin(a)*.34,cos(a)*.75,1,sin(a)*.75,.4,.11,.55] as Stone)
/** Draws a Tera Jewel. `yaw` is where its bearer looks; `k` lets it grow. */
export function jewel(vfx:Vfx,type:Tera,at:Vec3,r:number,yaw:number,k:number,alpha=1){
  if(k<.02)return
  const c=cos(yaw),s=sin(yaw),tone=TONE[type],q=r*k,turn=(x:number,y:number,z:number):Vec3=>[x*c+z*s,y,z*c-x*s]
  for(const [x,y,z,dx,dy,dz,long,wide,pale=0] of [...CROWN,...EMBLEM[type]]){
    const color=pale<0?tone.map(v=>v*(1+pale)) as Vec3:mix(tone,WHITE,pale*.5)
    vfx.gem(add(at,turn(x,y,z),q),turn(dx,dy,dz),long*q,wide*q,color,.5,alpha)
  }
  vfx.card(add(at,UP,.7*q),1.9*q,tone,.3*alpha*k,CARD.glow)
}

/** Terapagos and what it brings: its arrival, Teraform Zero, and the Terastal phenomenon that it wakes in the pets around it. */
export class Terastal {
  readonly vfx=new Vfx()
  private readonly gifts=new Map<string,Gift>()
  private met=new Set<string>()
  private again=0
  /** The light that runs over the land once the crystal has broken. */
  wave?:{at:Vec3;t:number}
  /** Every spirit that the light has reached carries a stone for a while. */
  private tokens=new Map<object,{t:number;tone:Vec3}>()
  /** How often it has arrived, and how many gifts it has made, for whoever listens. */
  arrivals=0;given=0;broken=0
  /** Set while the weather goes back to nothing. */
  clearing=0
  news?:{text:string;t:number}
  constructor(private random:()=>number=Math.random){}
  of(id:string){return this.gifts.get(id)}
  /** 0..1, how much of this pet is crystal now, with the colour of its type. */
  skin(id:string):[number,number,number,number]{const g=this.gifts.get(id);return g?[...TONE[g.type],strength(g)]:[0,0,0,0]}
  /** Whether it is on its way in. */
  get rising(){return this.host?.passage?.grand?this.host:undefined}
  private host?:Creature
  /** Lets it make its entrance once more. */
  welcome(id:string){this.met.delete(id)}
  /** Give a pet the power of one of its own types. */
  give(world:World,pet:Creature,from:Vec3,wait=0){
    if(this.gifts.has(pet.id)||pet.species.name.startsWith('Terapagos')||pet.passage||world.morph?.pet===pet)return false
    const own=typesOf(pet.species.name as Slot) as readonly Tera[]
    this.gifts.set(pet.id,{type:own[floor(this.random()*own.length)],t:-wait,life:GIFT+this.random()*8,from,form:pet.species.name,wait});this.given++
    return true
  }
  private near(world:World,at:Vec3,far:number){
    return world.creatures.filter(c=>c!==this.host&&!c.passage&&!this.gifts.has(c.id)).map(c=>({c,d:hypot(c.center[0]-at[0],c.center[2]-at[2])})).filter(o=>o.d<far).sort((a,b)=>a.d-b.d)
  }
  update(world:World,dt:number){
    const {vfx,random}=this,{stage}=world.effects
    vfx.begin(world.time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye
    this.host=world.creatures.find(c=>c.species.name===STELLAR)
    const {host}=this
    for(const id of this.met)if(!world.find(id))this.met.delete(id)
    // In the first moment everybody still takes a place, so it waits for that.
    if(host&&!this.met.has(host.id)&&!host.passage?.out&&world.time>.12){
      this.met.add(host.id);world.enterGrand(host);world.wilds.marvel(world,host.center,false,BREAK-.2);this.arrivals++;this.again=world.time+ENTRANCE+PAUSE[0]
    }
    this.clearing=max(0,this.clearing-dt)
    if(this.news&&(this.news.t-=dt)<0)this.news=undefined
    if(host?.passage?.grand)this.rise(world,host,dt)
    // Its own awakening is Teraform Zero once more.
    if(host?.aura&&host.aura.t<.9&&!this.wave&&!this.clearing)this.release(world,host)
    if(host&&this.met.has(host.id)&&!host.passage&&world.time>this.again){
      // While it stays, its light wakes a jewel in somebody who has come near.
      const next=world.creatures.length>1&&!world.clash?this.near(world,host.center,15)[0]:undefined
      this.again=next&&this.give(world,next.c,host.center)?world.time+PAUSE[0]+random()*(PAUSE[1]-PAUSE[0]):world.time+4
    }
    this.spread(world,dt)
    for(const [id,g] of [...this.gifts]){
      const pet=world.find(id)
      if(!pet||pet.passage){this.gifts.delete(id);continue}
      // Another body breaks the crystal.
      if((pet.species.name!==g.form||world.morph?.pet===pet)&&g.life>g.t+.6)g.life=max(g.t+.6,0)
      const was=g.t;g.t+=dt
      if(was<CLOSE&&g.t>=CLOSE){this.broken++;this.news={text:pet.name+' \u00b7 Terastallized \u00b7 '+g.type[0].toUpperCase()+g.type.slice(1),t:4.5}}
      if(g.t>g.life+1.1){this.gifts.delete(id);continue}
      this.dress(world,pet,g)
    }
    this.carry(world,dt)
  }
  /** The great entrance. Eighteen jewels come down from the sky, crystal grows out of the ground around them and breaks open. */
  private rise(world:World,pet:Creature,dt:number){
    const {vfx,random}=this,{stage}=world.effects,t=pet.passage!.t,[x,,z]=pet.position,y=stage.ground(x,z)+.08,foot:Vec3=[x,y,z],at=pet.center,h=max(3,pet.height),r=max(1.6,pet.radius),age=world.time
    const call=ramp(t,0,.9),fade=1-ramp(t,BREAK+.6,ENTRANCE),shell=ramp(t,2.1,3.7)*(1-ramp(t,BREAK-.06,BREAK+.06)),open=ramp(t,BREAK,BREAK+1.3)
    // A star opens high over the place, and its light looks for the ground.
    const sky:Vec3=[x,at[1]+h*1.3+7*(1-ramp(t,0,2.2)),z]
    vfx.card(sky,(1.5+.2*sin(age*2))*call*r*.7,[.86,.97,1],call*(1-ramp(t,BREAK-.4,BREAK)),CARD.star,{spin:age*.3})
    vfx.card(sky,3.4*call*r*.7,[.6,.85,1],.6*call*(1-ramp(t,BREAK-.4,BREAK)),CARD.glow)
    vfx.pipe(foot,add(sky,UP,.4),r*(.24+.5*ramp(t,1.6,BREAK)),[.76,.94,1],.55*call*(1-ramp(t,BREAK,BREAK+.8)),PIPE.column)
    vfx.card(foot,r*(1.1+1.5*call),[.62,.92,1],.8*call*fade,CARD.seal,{flat:true,spin:age*.22});vfx.card(foot,r*1.25*call,[.95,.8,1],.6*call*fade,CARD.hex,{flat:true,spin:-age*.15})
    for(let i=0;i<18;i++){
      // One after the other they come down, and turn around it until it takes them as its own.
      const q=ramp(t,.35+i*.12,1.75+i*.12),a=i/18*PI*2+age*.55,in_=ramp(t,BREAK-.55,BREAK-.05),wide=r*(1.75-.95*in_),p=orbit([x,at[1]-h*.18+(1-q)*(h+7+2*sin(i*2.4)),z],wide+(1-q)*2.5,a+(1-q)*2.2,.12*sin(age*1.4+i))
      if(q<=0||in_>=1)continue
      const tone=hueOf(i),k=.15*h*.55+.12
      vfx.gem(add(p,UP,-k*.75),UP,k*1.5,k*.55,tone,.75,q);vfx.card(p,k*1.5,tone,.5*q,CARD.hex,{normal:[cos(a),0,sin(a)]})
      if(q<1)vfx.pipe(add(p,UP,1.8+2*(1-q)),p,k*.35,tone,.8*sin(q*PI),PIPE.streak+TAPER)
      // Each one lends it a thread of its light.
      else vfx.pipe(p,at,.03+.015*h*.3,tone,.7*shell,PIPE.beam)
    }
    // Spires of crystal, tall ones behind and low ones in front.
    for(let i=0;i<14;i++){const a=i*2.4,d=r*(.95+.4*((i*.618)%1)),q=ramp(t,1.5+i*.09,2.5+i*.09)*(1-ramp(t,BREAK+.15,BREAK+.9)),px=x+cos(a)*d,pz=z+sin(a)*d;if(q>.01)vfx.gem([px,stage.ground(px,pz)-.15,pz],[cos(a)*.42,1,sin(a)*.42],h*(.3+.35*((i*.37)%1))*q,.07*h*q+.04,mix(hueOf(i*5),[.8,.96,1],.45),.42)}
    if(shell>.01){vfx.ball(at,h*.6*(.5+.5*shell),[.72,.94,1],shell*.9,BALL.cells,1,1);vfx.ball(at,h*.66*(.5+.5*shell),WHITE,shell*.95,BALL.prism);vfx.ball(at,h*.3*shell,[1,.98,.94],shell*ramp(t,3.4,BREAK),BALL.orb)}
    if(open>0&&open<1)for(let i=0;i<30;i++){const s=1-(1-open)**2,a=i*2.39996,e=((i*.618)%1)*1.6-.35,d=h*(.45+1.5*s);vfx.gem([at[0]+cos(a)*d,at[1]+e*d*.75-s*s*h*.25,at[2]+sin(a)*d],[cos(a+age*2),e+.4,sin(a+age*1.7)],.24*h*(1-open)+.05,.07*h*(1-open)+.02,hueOf(i),.85,1-open)}
    if(t>1&&t<BREAK&&random()<dt*26){const a=random()*PI*2,d=r*(1.4+random()*1.6);stage.spark([x+cos(a)*d,y+random()*h*.5,z+sin(a)*d],[-cos(a)*1.3,1.6,-sin(a)*1.3],hueOf(floor(random()*18)),.16,1.1,0)}
    world.effects.light??={at,radius:7+h*2,color:([.7,.92,1] as Vec3).map(v=>v*(.4*call+1.1*ramp(t,3,BREAK))*fade) as Vec3}
    if(t>=BREAK&&t-dt<BREAK){
      this.release(world,pet)
      for(let i=0;i<46;i++){const a=random()*PI*2,v=3+random()*7;stage.spark(at,[cos(a)*v,2+random()*6,sin(a)*v],hueOf(i),.2,1.5,-5)}
    }
  }
  /** The weather and all fields go back to nothing, and the pets nearby turn into cut stone. */
  private release(world:World,pet:Creature){
    const [x,,z]=pet.position,at=pet.center,foot:Vec3=[x,world.effects.stage.ground(x,z)+.08,z]
    this.wave={at:foot,t:0};this.clearing=9;this.news={text:pet.name+' \u00b7 Teraform Zero',t:4};this.again=world.time+PAUSE[0]
    for(const [i,{c,d}] of this.near(world,at,GIFT_REACH).slice(0,MOST).entries())this.give(world,c,at,d/SPEED+i*.18)
    world.wilds.marvel(world,foot,true)
  }
  /** Teraform Zero: rings of light run over the island and leave a clear sky behind them. */
  private spread(world:World,dt:number){
    const {wave:w,vfx}=this;if(!w)return
    const far=world.place.radius*1.7,d=(w.t+=dt)*SPEED,p=d/far
    if(p>=1){this.wave=undefined;return}
    for(let i=0;i<3;i++){const r=d-i*1.5;if(r>.2)vfx.card(add(w.at,UP,.1+.03*i),r,([[.8,.98,1],[1,.82,.96],[1,.95,.74]] as Vec3[])[i],(1-p)**1.5*(.85-.2*i),CARD.ring,{flat:true})}
    // Small stones stand up along the front and sink again.
    for(let i=0;i<30;i++){const a=i/30*PI*2+w.t*.2,x=w.at[0]+cos(a)*(d-.4),z=w.at[2]+sin(a)*(d-.4);if(hypot(x,z)>world.place.radius*1.15||world.place.wet(x,z))continue;vfx.gem([x,world.place.surface(x,z)-.05,z],[cos(a)*.6,1,sin(a)*.6],.75*(1-p),.13,hueOf(i),.7,1-p)}
    for(const t of world.wilds.troops)for(const s of t.spirits)if(!this.tokens.has(s)&&Math.abs(hypot(s.x-w.at[0],s.z-w.at[2])-d)<1.2)this.tokens.set(s,{t:0,tone:hueOf(floor(this.random()*18))})
  }
  /** A spirit that the light has touched keeps a little stone over its head, and it slowly fades. */
  private carry(world:World,dt:number){
    if(!this.tokens.size)return
    const {vfx}=this,{view}=world.effects,alive=new Set<object>(world.wilds.troops.flatMap(t=>t.spirits)),grow=world.wilds.scale*max(1,min(1.55,view.half/13))
    let n=0
    for(const [o,g] of [...this.tokens]){
      if((g.t+=dt)>24||!alive.has(o)){this.tokens.delete(o);continue}
      const s=o as {x:number;y:number;z:number;size:number;bow:number;sit:number;offset:number}
      if(n>70||hypot(s.x-view.x,s.z-view.z)>view.reach*1.4+3)continue
      n++
      const k=s.size*grow,q=ramp(g.t,0,.5)*(1-ramp(g.t,20,24)),at:Vec3=[s.x,s.y+(1.2+.05*sin(world.time*2+s.offset)-.45*max(0,s.bow)-.24*s.sit)*k,s.z]
      vfx.gem(at,UP,.3*k*q,.09*k,g.tone,.8);vfx.gem(at,[0,-1,0],.14*k*q,.09*k,g.tone,.8);vfx.card(add(at,UP,.08*k),.42*k,g.tone,.55*q,CARD.glow)
    }
  }
  /** Where the jewel of a pet stands: over its head. */
  static crown(pet:Creature):{at:Vec3;r:number}{
    const m=pet.muzzle,c=pet.center,b=max(.7,min(4.6,max(pet.height,pet.length*.6)*.5)),r=.3+.2*b,back=min(.28*b,gap([m[0],0,m[2]],[c[0],0,c[2]])*.45),d=unit([c[0]-m[0],0,c[2]-m[2]],[0,0,1])
    return {at:[m[0]+d[0]*back,max(m[1]+.3*b,min((pet.centered?c[1]+pet.height*.5:c[1]+.48*pet.height)-.1*b,m[1]+.62*b)),m[2]+d[2]*back],r}
  }
  private dress(world:World,pet:Creature,g:Gift){
    const {vfx,random}=this,{stage}=world.effects,tone=TONE[g.type],{t}=g,at=pet.center,b=max(.7,min(4.6,max(pet.height,pet.length*.6)*.5)),age=world.time,x=at[0],z=at[2],foot:Vec3=[x,stage.ground(x,z)+.07,z]
    if(t<0){
      // Its stone is on the way.
      const q=1+t/max(.01,g.wait);if(q>0&&g.wait){const p=mix(g.from,at,q);p[1]+=sin(q*PI)*2.4;vfx.gem(p,UP,.4,.13,tone,.9);vfx.card(p,.8,tone,.6,CARD.star,{spin:age*3})}
      return
    }
    if(t<CLOSE+.9){
      const close=ramp(t,0,CLOSE*.85)*(1-ramp(t,CLOSE-.06,CLOSE+.04)),out=ramp(t,CLOSE,CLOSE+.85)
      vfx.card(foot,2.2*b,tone,ramp(t,0,.4)*(1-ramp(t,CLOSE,CLOSE+.8)),CARD.hex,{flat:true,spin:age*.4})
      if(close>.01){
        for(let i=0;i<16;i++){const a=i*2.4+age*.8,e=((i*.618)%1)*1.7-.75,d=b*(2.6-1.35*close);vfx.gem([x+cos(a)*d,at[1]+e*b,z+sin(a)*d],[-cos(a),-e*.5,-sin(a)],.75*b*close,.15*b,i%3?tone:mix(tone,WHITE,.6),.7,close)}
        vfx.ball(at,1.35*b,tone,close*.85,BALL.cells,1,1);vfx.ball(at,1.45*b,WHITE,close*.7,BALL.prism)
        vfx.pipe(foot,add(foot,UP,b*4),b*.7,tone,close*.6,PIPE.column)
      }
      if(out>0&&out<1){this.shatter(at,b,tone,out,age);vfx.card(at,(1.2+2.6*out)*b,mix(tone,WHITE,.5),1-out,CARD.star,{spin:age*.4})}
    }
    const on=strength(g)
    if(on>.01){
      const {at:top,r}=Terastal.crown(pet)
      jewel(vfx,g.type,add(top,UP,.05*sin(age*1.3)),r*(1+.12*(1-ramp(t,CLOSE,CLOSE+.8))),pet.yaw,on)
      // Glints of cut stone, and a quiet field of crystal light below.
      vfx.card(foot,(1.35+.06*sin(age*1.1))*b,tone,.38*on,CARD.hex,{flat:true,spin:age*.12})
      for(let i=0;i<6;i++){const s=(age*.34+i*.29)%1,a=floor(age*.34+i*.29)*2.4+i*1.7,p:Vec3=[x+cos(a)*b*.95,at[1]+b*(.9*((i*.618)%1)-.35),z+sin(a)*b*.95];vfx.card(p,.24*b,mix(tone,WHITE,.6),sin(s*PI)**3*on,CARD.star,{spin:a})}
      if(random()<.05)stage.spark([x+(random()-.5)*b*1.6,at[1]+(random()-.3)*b,z+(random()-.5)*b*1.6],[0,.35,0],tone,.1,1.4,0)
    }
    if(t>g.life-.1){const out=ramp(t,g.life-.1,g.life+1);if(out<1){this.shatter(at,b,tone,out,age);this.shatter(Terastal.crown(pet).at,b*.35,mix(tone,WHITE,.4),out,age,8)}}
  }
  private shatter(at:Vec3,b:number,tone:Vec3,out:number,age:number,n=18){
    for(let i=0;i<n;i++){const s=1-(1-out)**2,a=i*2.39996,e=((i*.618)%1)*1.6-.5,d=b*(.8+1.5*s);this.vfx.gem([at[0]+cos(a)*d,at[1]+e*d*.8-s*s*b*.5,at[2]+sin(a)*d],[cos(a+age*2),e+.3,sin(a+age*1.6)],.36*b*(1-out)+.02,.1*b*(1-out)+.01,i%3?tone:mix(tone,WHITE,.7),.85,1-out)}
  }
}
