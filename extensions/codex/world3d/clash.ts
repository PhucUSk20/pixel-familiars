import type {Vec3} from './gl'
import {MOVES,TINT,type Kind,type Stage} from './moves'
import {BALL,CARD,PIPE,add,gap,mix,unit} from './vfx'
import {scaleOf} from './effects'
import {ramp} from './evolution'
import type {Creature} from './world'

const {sin,cos,min,max,PI,abs}=Math
const WHITE:Vec3=[1,1,1]
/** Moves that hold a beam on the target. Two of these can push against each other. */
export const BEAMS=new Set(['Ice Beam','Flamethrower','Aeroblast (Anime)','Hydro Pump','Dragon Pulse','Hyper Beam','Luster Purge','Roar of Time','Flash Cannon','Aurora Beam',
  'Oblivion Wing','Dark Pulse','Nihil Light','Moongeist Beam','Dynamax Cannon','Eternabeam'])
/** Everyone else sends the power of one of these as a stream. */
const STREAMS=['Thunderbolt','Thunder','Aura Sphere','Psychic','Shadow Ball']
/** Pairs whose fights the story is about. */
export const RIVALS=[['dialga','palkia'],['giratina','arceus'],['mewtwo-m','mewtwo-f'],['lugia','ho-oh'],['groudon','kyogre'],['rayquaza','deoxys'],['reshiram','zekrom'],
  ['xerneas','yveltal'],['zygarde','hoopa'],['solgaleo','lunala'],['zacian','zamazenta'],['eternatus','calyrex-shadow'],['calyrex-ice','calyrex-shadow'],['koraidon','miraidon'],['regigigas','heatran']]
/** The move a pet brings to a duel: a beam of its own, its signature first. */
export function duelMove(moves:readonly string[],random:()=>number){
  const beams=moves.filter(m=>BEAMS.has(m))
  if(beams.length)return beams[0]===moves[0]&&random()<.6?beams[0]:beams[Math.floor(random()*beams.length)]
  return STREAMS.find(m=>moves.includes(m))
}
type Fighter={id:string;move:string;since:number;power:number}
const CHARGE=1.15,LIMIT=5.2,SURGE=.42,AFTER=1

/** Two pets fire at each other, the beams meet, and the meeting point is pushed to and fro until one side gives way. */
export class Clash {
  t=0
  /** -1 the first side is overrun, 1 the second one. */
  push=0
  private speed=0
  private waited=0
  /** Time that passes while they still turn to each other. The first shot waits for it, but not forever. */
  waits(dt:number){return this.t<CHARGE-.15||this.t>CHARGE||(this.waited+=dt)>2.6?dt:0}
  /** Set when it is decided. `undefined` as winner means that both are thrown back. */
  end?:{at:number;winner?:0|1;landed:boolean}
  readonly sides:[Fighter[],Fighter[]]
  private hub:Vec3=[0,0,0]
  private seed:number
  private nextHelp:number
  constructor(a:Creature,b:Creature,moves:[string,string],private random:()=>number){
    const power=()=>.85+random()*.3
    this.sides=[[{id:a.id,move:moves[0],since:0,power:power()}],[{id:b.id,move:moves[1],since:0,power:power()}]]
    this.seed=random()*50;this.nextHelp=.5+random()*1.4
  }
  get members(){return this.sides.flat()}
  get over(){return !!this.end&&this.t>this.end.at+SURGE+AFTER}
  get firing(){return this.t>CHARGE&&(!this.end||this.t<this.end.at+SURGE)}
  /** Whether a friend may still step in, and on which side. */
  wantsHelp(){return !this.end&&this.t>this.nextHelp&&this.t<CHARGE+LIMIT-1.5&&this.members.length<6}
  join(side:0|1,pet:Creature,move:string){this.sides[side].push({id:pet.id,move,since:this.t,power:.5});this.nextHelp=this.t+.5+this.random()*1.6}
  /** Somebody comes between them: both beams end, and nobody has won. */
  part(){this.end??={at:this.t,landed:false}}
  skipHelp(){this.nextHelp=this.t+.25}
  /** Advances the struggle. Returns true in the moment the beam lands. */
  step(dt:number){
    this.t+=dt
    if(this.end){
      if(this.end.landed||this.t<this.end.at+SURGE)return false
      return this.end.landed=true
    }
    if(this.t<CHARGE+.45)return false
    const force=(s:Fighter[])=>s.reduce((n,f)=>n+f.power*ramp(this.t-f.since,.5,1.3),0)
    // Both sides surge in turn, so it is never clear from the start.
    const wave=1.5*sin(this.t*2.3+this.seed)+1.1*sin(this.t*3.7+this.seed*2)
    this.speed+=((force(this.sides[0])-force(this.sides[1]))*1.5+wave-this.speed*1.4)*dt
    this.push=max(-1,min(1,this.push+this.speed*dt))
    const late=this.t>CHARGE+LIMIT
    if(abs(this.push)>=1||late)this.end={at:this.t,winner:late&&abs(this.push)<.12?undefined:this.push>0?0:1,landed:false}
    return false
  }
  get heat(){return ramp(this.t,CHARGE,CHARGE+.6)*(this.end?1:.75+.25*abs(this.push))}
  /** Where the beams meet, for the light and the camera. */
  get at(){return this.hub}

  draw(stage:Stage,find:(id:string)=>Creature|undefined){
    const [a,b]=[find(this.sides[0][0].id),find(this.sides[1][0].id)]
    if(!a||!b)return
    const {vfx,random}=stage,{t,end}=this,size=.5*min(scaleOf(a),scaleOf(b))+.18*max(scaleOf(a),scaleOf(b))+.22,done=end?min(1,(t-end.at)/SURGE):0
    this.hub=mix(a.muzzle,b.muzzle,.5+.36*this.push)
    if(end?.landed)return this.aftermath(stage,a,b)
    const loser=end?.winner===undefined?undefined:end.winner===0?b:a
    const tip=loser?mix(this.hub,loser.center,ramp(done,0,1)):this.hub
    this.sides.forEach((side,i)=>{
      const beaten=end&&end.winner!==i&&end.winner!==undefined
      side.forEach((f,k)=>{
        const user=find(f.id)
        if(!user)return
        const age=t-(k?f.since-CHARGE*.45:0),fire=ramp(age,CHARGE,CHARGE+.4),p=beaten?.8+.2*min(1,done*2.4):age<CHARGE?.5*age/CHARGE*.6:.5+.27*fire
        // A helper's beam joins just behind the front.
        const to=k?mix(tip,user.muzzle,.07*k):tip
        const cast={...stage,from:user.muzzle,tips:user.tips,body:user.center,to,k:scaleOf(user)*(k?.75:1),foe:size,p,t:0,age,seed:this.seed+i*7+k}
        if(BEAMS.has(f.move))MOVES[f.move].fly(cast)
        else this.stream(stage,f.move,cast.from,to,cast.k,age,fire*(beaten?1-done:1),cast.seed)
      })
    })
    if(t<CHARGE+.2)return
    const kinds=this.sides.map(s=>MOVES[s[0].move].kind),[ca,cb]=kinds.map(k=>TINT[k]),q=ramp(t,CHARGE+.2,CHARGE+.6)*(1-(loser?done*.4:0)),beat=1+.09*sin(t*31)+.06*sin(t*47)
    const strong=mix(ca,cb,.5-.5*this.push),r=size*(.72+.07*this.members.length)*beat*q*(end&&!loser?1+done*1.6:1)
    vfx.ball(tip,r,strong,1);vfx.ball(tip,r*1.6,ca,.75,BALL.shell,1,this.seed);vfx.ball(tip,r*2.1,cb,.55,BALL.dome)
    vfx.card(tip,r*4,strong,.5,CARD.glow);vfx.card(tip,r*3.2,WHITE,.6*q,CARD.star,{spin:t*2.2})
    const across=unit(add(b.muzzle,a.muzzle,-1))
    for(let i=0;i<3;i++){const s=(t*1.6+i/3)%1;vfx.card(tip,r*(1.2+2.6*s),i&1?ca:cb,(1-s)*q*.8,CARD.ring,{normal:across})}
    for(let i=0;i<4;i++){const u=t*3+i*1.6;vfx.bolt(tip,add(tip,[cos(u)*r*3,sin(u*1.7)*r*2.4,sin(u)*r*3]),.05*size+.03,i&1?ca:cb,i+Math.floor(t*11),.9*q,false)}
    const low:Vec3=[tip[0],stage.ground(tip[0],tip[2])+.06,tip[2]]
    if(tip[1]-low[1]<9){const s=(t*1.1)%1;vfx.card(low,r*(1.5+4*s),strong,(1-s)*.7*q,CARD.ring,{flat:true});vfx.card(low,r*3.2,strong,.5*q,CARD.crack,{flat:true,t:min(1,(t-CHARGE)/2),seed:this.seed})}
    for(let i=0;i<4;i++){const w=random()*PI*2,side=(random()-.5)*2;stage.spark(tip,[cos(w)*5+across[0]*side*2,random()*5-.6,sin(w)*5+across[2]*side*2],i&1?ca:i?WHITE:cb,.13+.1*size,.55,-6)}
  }
  /** A beam for moves that are normally thrown or called from the sky. */
  private stream({vfx}:Stage,move:string,from:Vec3,to:Vec3,k:number,age:number,fire:number,seed:number){
    const kind:Kind=MOVES[move].kind,color=TINT[kind],glow=min(1,age/CHARGE)
    vfx.ball(from,k*(.12+.34*glow),color,.95);vfx.card(from,k*(.8+.7*glow),color,.6,CARD.glow)
    if(fire<=.01)return
    const tip=mix(from,to,fire),r=.3*k*(.85+.15*sin(age*35))
    if(kind==='electric'){for(let i=0;i<4;i++)vfx.bolt(from,tip,(.1-.015*i)*k+.03,i?color:WHITE,seed+i*3+Math.floor(age*14),1,i<2);vfx.pipe(from,tip,r*.55,color,.8,PIPE.beam,seed)}
    else{vfx.pipe(from,tip,r,color,1,kind==='ghost'||kind==='dark'?PIPE.dark:PIPE.coil,seed);vfx.pipe(from,tip,r*.55,color,1,PIPE.beam,seed)}
    const l=gap(from,tip);for(let i=0;i<4&&l>1;i++){const s=(age*1.4+i/4)%1;vfx.card(mix(from,tip,s),r*(1.6+2*s),color,1-s*.7,CARD.ring,{normal:add(to,from,-1)})}
  }
  private aftermath(stage:Stage,a:Creature,b:Creature){
    const {vfx,random}=stage,end=this.end!,q=min(1,(this.t-end.at-SURGE)/AFTER),out=1-(1-q)**3
    const colors=this.sides.map(s=>TINT[MOVES[s[0].move].kind]),color=end.winner===undefined?mix(colors[0],colors[1],.5):colors[end.winner]
    const at=end.winner===undefined?this.hub:(end.winner===0?b:a).center,r=end.winner===undefined?2.6:1.1+1.1*scaleOf(end.winner===0?b:a)
    this.hub=at
    vfx.ball(at,r*(.4+.9*out),color,(1-q)**1.4,q<.3?BALL.orb:BALL.shell,1,this.seed);vfx.ball(at,r*(.6+1.9*out),color,1-q,BALL.dome)
    vfx.card(at,r*2.6*(.5+.6*out),color,(1-q)**2,CARD.star,{spin:this.seed})
    const low:Vec3=[at[0],stage.ground(at[0],at[2])+.06,at[2]]
    for(let i=0;i<2;i++)vfx.card(low,r*(.7+(2.6+i)*out),i?WHITE:color,(1-q)*.9,CARD.ring,{flat:true})
    if(q<.3)for(let i=0;i<6;i++)stage.spark(at,[(random()-.5)*11,random()*7,(random()-.5)*11],i&1?WHITE:color,.24,.8,-6)
  }
}
