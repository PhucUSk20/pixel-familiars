import {airAt} from './landscape'
import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import type {Sky} from './place'
import type {World} from './world'
import {CARD,PIPE} from './vfx'

const {min,max,exp,sin,cos,PI,hypot}=Math
/** How strongly each kind of weather shows, from 0 to 1. */
export type Climate={rain:number;snow:number;sun:number;gloom:number;storm:number;dark:number;rainbow:number}
const KINDS=['rain','snow','sun','gloom','storm','dark','rainbow'] as const
const CALM:Climate={rain:0,snow:0,sun:0,gloom:0,storm:0,dark:0,rainbow:0}
type Bringer=Partial<Climate>&{call:string;tint?:Vec3}
/** Legends that change the weather in their own stories. One without any values clears the sky. */
export const BRINGERS:Partial<Record<Slot,Bringer>>={
  'Kyogre':{rain:.32,gloom:.3,call:'brings the rain'},
  'Primal Kyogre':{rain:.5,gloom:.44,storm:.32,call:'calls the primordial sea'},
  'Groudon':{sun:.65,call:'drives the clouds away'},
  'Primal Groudon':{sun:1,call:'makes the sun blaze'},
  'Rayquaza':{call:'calms the sky'},
  'Mega Rayquaza':{call:'calms the sky'},
  'Lugia':{rain:.2,gloom:.32,storm:.26,call:'wakes the storm'},
  'Ho-Oh':{rainbow:1,sun:.35,call:'leaves a rainbow'},
  'Reshiram':{sun:.55,call:'warms the air'},
  'Zekrom':{gloom:.45,storm:.55,call:'gathers the thunderclouds'},
  'Kyurem':{snow:.5,gloom:.18,call:'brings the cold'},
  'White Kyurem':{snow:.5,gloom:.14,call:'brings the cold'},
  'Black Kyurem':{snow:.5,gloom:.28,call:'brings the cold'},
  'Calyrex Ice Rider':{snow:.45,gloom:.14,call:'brings the snow'},
  'Necrozma':{dark:.55,call:'drinks the light'},
  'Necrozma Dusk Mane':{dark:.75,call:'swallows the sun'},
  'Necrozma Dawn Wings':{dark:.75,call:'swallows the moon'},
  'Ultra Necrozma':{sun:.3,call:'gives the light back'},
  'Eternatus':{dark:.4,tint:[1,.42,.5],call:'darkens the day'},
  'Eternamax Eternatus':{dark:.7,storm:.8,tint:[1,.3,.42],call:'brings the Darkest Day'},
  'Terapagos Stellar':{call:'clears the sky with Teraform Zero'},
  'Koraidon':{sun:.75,call:'awakens the sun'},
  'Koraidon Apex Build':{sun:1,call:'awakens the sun'},
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Drop={at:Vec3;t:number}

/** The weather over the map. The legend that came or changed last decides it; a failing project covers the sky. */
export class Skies {
  readonly now:Climate={...CALM}
  /** 0..1, how much of the rain falls as snow in winter. */
  frozen=0
  wind=airAt(0,undefined,0,false)
  readonly drift={x:0,z:0}
  private gathering=0
  get falling(){return this.now.rain*(1-.9*this.frozen)}
  /** Set while the last check of the project failed. */
  overcast=false
  /** No lightning flashes for viewers who asked for less motion. */
  still=false
  /** Light of the last lightning, 0..1. */
  flash=0
  /** Who made the weather, for the caption. */
  news?:string
  private tint:Vec3=[1,1,1]
  private since=new Map<string,{form:string;at:number}>()
  private ruler=''
  private strike=6
  /** How many bolts have struck. */
  bolts=0
  private bolt?:{from:Vec3;to:Vec3;t:number;seed:number}
  private drops:Drop[]=[]
  private owed=0
  constructor(private random:()=>number=Math.random){}

  private bringer(world:World){
    const here=new Set<string>()
    let best:{id:string;at:number;name:string;of:Bringer}|undefined
    for(const c of world.creatures){
      const form=c.species.name,of=BRINGERS[form as Slot]
      here.add(c.id)
      let known=this.since.get(c.id)
      if(known?.form!==form)this.since.set(c.id,known={form,at:world.time})
      if(of&&!c.passage?.out&&(!best||known.at>=best.at))best={id:c.id+form,at:known.at,name:c.name,of}
    }
    for(const id of this.since.keys())if(!here.has(id))this.since.delete(id)
    return best
  }
  update(world:World,dt:number){
    const lead=this.bringer(world),{overcast}=this,{time}=world
    if((lead?.id??'')!==this.ruler){
      this.ruler=lead?.id??''
      if(lead&&!overcast&&time>2)this.news=lead.name+' '+lead.of.call
    }
    // Showers swell and thin out, so no weather stays the same for long.
    const swell=.78+.22*sin(time*.075),ease=1-exp(-dt*(world.terastal.clearing?.9:.26))
    this.gathering=lead?.of.rain?min(5,this.gathering+dt):0
    for(const kind of KINDS){
      let want=(lead?.of[kind]??0)*(kind==='rainbow'?1:swell)
      if(kind==='rain')want*=min(1,max(0,(this.gathering-2.5)/2.5))
      if(overcast)want=kind==='gloom'?max(want,.85):kind==='sun'||kind==='rainbow'?0:want
      this.now[kind]+=(want-this.now[kind])*ease
      if(this.now[kind]<.002&&!want)this.now[kind]=0
    }
    this.wind=airAt(time,world.place.region.cycle,this.now.gloom,this.still)
    this.drift.x+=dt*this.wind.x
    this.drift.z+=dt*this.wind.z
    const tint=lead?.of.tint??[1,1,1]
    this.tint=this.tint.map((v,i)=>v+(tint[i]-v)*ease) as Vec3
    // A signature move of the story, on its way.
    const great=world.social.spells.some(s=>s.moveIndex===0)||!!world.clash?.firing||!!world.terastal.rising||world.creatures.some(c=>c.passage?.advent&&!c.passage.out)
    this.awe+=((great?1:0)-this.awe)*(1-exp(-dt*(great?1.7:.8)));if(this.awe<.004&&!great)this.awe=0
    this.thunder(world,dt)
    this.wet(world,dt)
  }
  /** A far bolt behind the island and one soft glow of the clouds. */
  private thunder(world:World,dt:number){
    this.flash*=exp(-dt*2.2)
    if(this.flash<.004)this.flash=0
    const {vfx}=world.effects.stage,{radius}=world.place
    if(this.bolt){
      const b=this.bolt,p=(b.t+=dt)/.34
      if(p>=1)this.bolt=undefined
      else vfx.bolt(b.from,b.to,.1,this.tint[1]<.6?[1,.12,.18]:[.78,.86,1],b.seed,1-p)
    }
    if(this.now.storm<.12){this.strike=max(this.strike,world.time+4);return}
    if(world.time<this.strike)return
    this.strike=world.time+(12+this.random()*13)/max(.6,this.now.storm+.35)
    const {eye}=vfx,away=Math.atan2(-eye[0],-eye[2])+(this.random()-.5)*1.5,x=sin(away)*radius*1.12,z=cos(away)*radius*1.12
    this.bolt={from:[x+(this.random()-.5)*6,22+this.random()*5,z],to:[x,-3,z],t:0,seed:this.random()*50};this.bolts++
    if(!this.still)this.flash=.3*min(1,this.now.storm*1.5)
  }
  /** Where rain lands: rings on water, small drops on the ground. */
  private wet(world:World,dt:number){
    const {effects,place}=world,{vfx,spark,random}=effects.stage,{x,z,half,reach}=effects.view,wide=min(place.radius*2,max(half*2.6,reach*2.1))
    this.drops=this.drops.filter(d=>(d.t+=dt)<.75)
    this.owed=min(6,this.owed+dt*34*this.falling)
    for(;this.owed>=1;this.owed--){
      const u=x+(random()-.5)*wide,w=z+(random()-.5)*wide
      if(hypot(u,w)>place.radius*.97)continue
      const y=place.surface(u,w)+.07
      if(place.wet(u,w)){if(this.drops.length<30)this.drops.push({at:[u,y,w],t:0})}
      else spark([u,y,w],[(random()-.5)*.8,1.1+random()*.6,(random()-.5)*.8],[.72,.84,.95],.045+half*.0016,.22,-9)
    }
    for(const {at,t} of this.drops)vfx.card(at,.12+t*(.55+half*.012),[.82,.95,1],(1-t/.75)*.42,CARD.ring,{flat:true})
  }
  /** The light gives way while a great move is prepared, 0..1. */
  awe=0
  /** How much the lamps should shine for it, on top of the hour. */
  dim(dusk:number){return max(dusk,this.awe*.35,this.now.gloom*.6,this.now.dark*.95)}
  /** The sky of the map as this weather leaves it. */
  over(sky:Sky):Sky{
    const {gloom,sun,snow}=this.now,{flash,tint}=this,g=min(1,gloom+snow*.12),dark=max(this.now.dark,this.awe*.26)
    if(!g&&!sun&&!dark&&!flash)return sky
    const paint=(c:ArrayLike<number>,soft:number,hot:Vec3)=>{
      const grey=(c[0]*.3+c[1]*.55+c[2]*.15)*.74
      return [0,1,2].map(i=>{
        let v=mix(c[i],grey*[.92,1,1.12][i],g*.85*soft)
        v=mix(v,hot[i]*min(1,.35+grey*1.4),sun*.6)
        v=mix(v,(v*.42+(tint[1]<.9?.1:0))*tint[i],dark)
        return min(1,max(0,v+flash*.3))
      }) as Vec3
    }
    const light=(c:Vec3,cloudy:number,hot:number,night:number,add=0)=>c.map((v,i)=>v*mix(1,cloudy,g)*mix(1,hot*[1.05,1,.9][i],sun)*mix(1,night*mix(1,tint[i],.5),dark)+add*flash) as Vec3
    return {low:paint(sky.low,1,[1,.84,.62]) as Sky['low'],high:paint(sky.high,1,[.62,.78,.96]) as Sky['high'],cloud:paint(sky.cloud,.8,[1,.93,.78]) as Sky['cloud'],
      stars:mix(sky.stars*(1-g),max(sky.stars,.8),dark),swirl:sky.swirl,
      shade:light(sky.shade,.86,1,.7,.12),air:light(sky.air,.74,1.05,.62,.34),sun:light(sky.sun,.16,1.42,.3)}
  }
}

/** What the project is doing. Only these few facts reach the island: no names, no text. */
export type Work={sessions?: import('../session-state').SessionLight[];busy:boolean;running:boolean;failing:boolean;
  /** Counts up each time everything passed. */
  passed:number;
  /** Whether that was a moment ago. */
  fresh:boolean
  /** Counts the tasks that Claude and Codex have finished, and says whether the last one was a moment ago. */
  finished?:number;rung?:boolean;
  /** Counts the prompts that the user has sent, and says whether the last one was a moment ago. */
  asked?:number;sent?:boolean}
export const RESTING:Work={busy:false,running:false,failing:false,passed:0,fresh:false}
/** How long the light stands after a success, in seconds. */
export const TRIUMPH=5.5

/** Light over the middle of the map that follows the work: motes gather while an assistant works, a seal turns while checks run, and a pillar rises when they pass. */
export class Vigil {
  work:Work=RESTING
  private busy=0
  private running=0
  private triumph=-1
  private seen?:number
  private hails:{id:string;at:number}[]=[]
  private owed=0
  /** True once for each success that should be shown. */
  tell(work:Work){
    const won=this.seen!==undefined&&work.passed>this.seen&&work.fresh
    this.seen=work.passed;this.work=work
    if(won&&this.triumph<0)this.triumph=0
    return won
  }
  get celebrating(){return this.triumph>=0}
  update(world:World,dt:number){
    const {work}=this,{stage}=world.effects,{vfx,spark,random}=stage,[hx,hz]=world.place.region.home
    this.busy+=((work.busy?1:0)-this.busy)*(1-exp(-dt*1.4));this.running+=((work.running?1:0)-this.running)*(1-exp(-dt*2))
    const foot:Vec3=[hx,stage.ground(hx,hz)+.09,hz],{busy,running}=this,time=world.time
    // Seen from afar the light is larger, or nobody would notice it.
    const k=max(1,min(2.1,world.effects.view.half/11)),heart:Vec3=[foot[0],foot[1]+2.2+k+.12*sin(time*1.3),foot[2]]
    if(busy>.02){
      this.owed+=dt*15*busy
      for(;this.owed>=1;this.owed--){
        // Each mote drifts in from the ground around the middle and ends in the light.
        const a=random()*PI*2,r=(2.4+random()*2.2)*k,from:Vec3=[hx+cos(a)*r,foot[1]+.1+random()*.6,hz+sin(a)*r],life=1.7+random()*.7
        spark(from,[(heart[0]-from[0])/life-sin(a)*.5,(heart[1]-from[1])/life,(heart[2]-from[2])/life+cos(a)*.5],[1,.82,.46],(.12+random()*.06)*k,life,0)
      }
      vfx.card(heart,(1.15+.08*sin(time*2.1))*k,[1,.84,.5],.62*busy,CARD.glow)
      vfx.card(heart,.62*k,[1,.92,.68],.8*busy,CARD.star,{spin:time*.25})
    }
    if(running>.02){
      vfx.card(foot,2.4*k,[.56,.9,1],.75*running,CARD.seal,{flat:true,spin:time*.35})
      const s=(time*.45)%1
      vfx.card(foot,(2.4+1.7*s)*k,[.56,.9,1],.6*running*(1-s),CARD.ring,{flat:true})
    }
    this.rise(world,dt,foot)
  }
  /** Everybody who is free answers a success with one roar, one after the other. */
  private rise(world:World,dt:number,foot:Vec3){
    if(this.triumph<0)return
    if(!this.triumph)this.hails=[...world.creatures].sort((a,b)=>hypot(a.position[0]-foot[0],a.position[2]-foot[2])-hypot(b.position[0]-foot[0],b.position[2]-foot[2])).map((c,i)=>({id:c.id,at:.9+i*.5}))
    const t=this.triumph+=dt,{vfx,spark,random}=world.effects.stage
    // Whoever is still busy answers a little later.
    for(const h of [...this.hails])if(h.at<=t){if(world.hail(h.id))this.hails.splice(this.hails.indexOf(h),1);else h.at=t+.35}
    const show=min(1,t/.7)*min(1,max(0,(TRIUMPH-t)/1.6)),gold:Vec3=[1,.86,.52]
    if(t>=TRIUMPH){this.triumph=-1;return}
    vfx.pipe(foot,[foot[0],foot[1]+26*min(1,t/1.1),foot[2]],1.15+.12*sin(t*3),gold,.8*show,PIPE.column)
    vfx.card(foot,3.1,gold,.75*show,CARD.seal,{flat:true,spin:t*.5})
    for(let i=0;i<3;i++){const s=(t-.5-i*.8)/2.6;if(s>0&&s<1)vfx.card(foot,2+15*(1-(1-s)**1.7),gold,(1-s)*.6,CARD.ring,{flat:true})}
    if(show>.3&&random()<.7){const a=random()*PI*2,r=random()*1.3;spark([foot[0]+cos(a)*r,foot[1],foot[2]+sin(a)*r],[0,4+random()*4,0],gold,.14,1.5)}
    world.effects.light??={at:[foot[0],foot[1]+3,foot[2]],radius:13,color:gold.map(v=>v*.8*show) as Vec3}
  }
}
