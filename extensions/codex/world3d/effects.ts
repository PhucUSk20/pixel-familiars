import type {Vec3} from './gl'
import {LEVEL,type Place,type Weather} from './place'
import type {Spell,WorldBurst} from '../social-world'
import {LEARNED,MOVES,TINT,type Cast,type Move,type Stage} from './moves'
import {Vfx} from './vfx'
import type {Creature} from './world'
import type {Skies} from './skies'
import type {Landing,Stream} from './scars'

/** SocialWorld counts in smaller units, with height on Z. */
export const SIM_SCALE=10
export const fromSim=(p:{x:number;y:number;z:number}):Vec3=>[p.x/SIM_SCALE,p.z/SIM_SCALE,p.y/SIM_SCALE]

export const MAX_SPARKS=900
/** How long the mark of a move stays, in seconds. */
const AFTER=1.15
type Spark={p:Vec3;v:Vec3;size:number;color:Vec3;age:number;life:number;gravity:number}
export type Light={at:Vec3;radius:number;color:Vec3}
const {sin,cos,PI,min,max}=Math
/** Size for the light of a pet's moves. Small pets get a little more, so their moves stay visible. */
export const scaleOf=(c:Creature)=>max(.62,min(2.8,max(c.height,c.length*.85,c.width*.6)/3.6))
/** The move of a spell or a hit. `caster` holds the form that used it. */
export const moveOf=(s:{caster?:string;moveIndex?:number})=>s.moveIndex===undefined?undefined:LEARNED[s.caster??'']?.[s.moveIndex]
const lerp=(a:Vec3,b:Vec3,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Vec3

/** Bounded glow particles, the shapes of moves, and the moving light they throw. */
export class Effects {
  /** x, y, z, size, r, g, b, strength */
  readonly sparkData=new Float32Array(MAX_SPARKS*8)
  sparkCount=0
  readonly vfx=new Vfx()
  /** The move that was drawn last. */
  current?:{id:number;name:string}
  private after:{name:string;move:Move;user:string;to:Vec3;foe:number;age:number;seed:number;wait:number}[]=[]
  light?:Light
  private sparks:Spark[]=[]
  private seen=new WeakSet<object>()
  /** Who has a beam on the body now, the moves that landed in this frame, and the beams in the air. */
  readonly pressed=new Set<string>()
  readonly landed:Landing[]=[]
  readonly streams:Stream[]=[]
  /** The part of the map on screen, where weather is drawn. */
  view={x:0,z:0,half:9,reach:9}
  /** The weather that legends bring, on top of that of the map. */
  weathered?:Skies
  constructor(private place:Place,private random:()=>number=Math.random){}
  get size(){return this.sparks.length}

  private emit(p:Vec3,v:Vec3,color:Vec3,size:number,life:number,gravity=0){
    if(this.sparks.length>=MAX_SPARKS-240)this.sparks.shift()
    this.sparks.push({p:[...p],v,color,size,life,age:0,gravity})
  }
  burst(at:Vec3,color:Vec3,count:number,speed:number,gravity=-4,k=1){
    for(let i=0;i<count;i++){
      const a=this.random()*PI*2,up=this.random()*1.6-.4,s=speed*k*(.4+this.random()*.8)
      this.emit(at,[cos(a)*s,up*s,sin(a)*s],color,(.1+this.random()*.17)*k,.45+this.random()*.5,gravity)
    }
  }
  /** Sparks drawn into the mouth while a move is gathering. */
  gather(at:Vec3,color:Vec3,amount:number,size=1){
    if(this.random()>amount)return
    const a=this.random()*PI*2,h=this.random()*2-1,k=max(.4,min(2.6,size)),r=1.1*k,offset:Vec3=[cos(a)*r,h*r*.7,sin(a)*r],life=.4
    this.emit(at.map((v,i)=>v+offset[i]) as Vec3,offset.map(v=>-v/life) as Vec3,color,.12*k,life)
  }

  /** What choreography may draw with. */
  get stage():Stage{
    return {vfx:this.vfx,random:this.random,spark:(at,v,color,size,life,gravity=0)=>this.emit(at,v,color,size,life,gravity),
      ground:(x,z)=>this.place.surface(x,z)}
  }
  update(dt:number,time:number,spells:Spell[],bursts:WorldBurst[],find:(id?:string)=>Creature|undefined){
    for(const s of this.sparks){
      s.age+=dt;s.v[1]+=s.gravity*dt
      for(let i=0;i<3;i++)s.p[i]+=s.v[i]*dt
    }
    this.sparks=this.sparks.filter(s=>s.age<s.life)
    this.sparkCount=0
    this.light=undefined
    this.pressed.clear();this.landed.length=this.streams.length=0
    this.vfx.begin(time)
    for(const s of this.sparks)this.spark(s.p,s.size*(1-s.age/s.life*.6),s.color,1-(s.age/s.life)**2)

    const {stage}=this
    const cast=(user:Creature,to:Vec3,foe:number,p:number,t:number,age:number,seed:number):Cast=>
      ({...stage,from:user.muzzle,tips:user.tips,body:user.center,to,k:scaleOf(user),foe,p,t,age,seed})
    const glare=(at:Vec3,k:number,color:Vec3,strength=1)=>{this.light={at,radius:3+2.2*k,color:color.map(v=>v*1.25*strength) as Vec3}}
    for(const spell of spells){
      const user=find(spell.owner),target=find(spell.aim),name=moveOf(spell)
      if(!user||!name)continue
      const move=MOVES[name],p=min(1,spell.age/spell.duration),to=target?.center??fromSim(spell.to)
      this.current={id:spell.id,name}
      move.fly({...cast(user,to,target?scaleOf(target):1,p,0,spell.age/1000,spell.id*1.7),
        reached:()=>{if(target)this.pressed.add(target.id)},path:(from,to,width,color)=>this.streams.push({from,to,width,color})})
      glare(p<.5?user.muzzle:lerp(user.muzzle,to,p),scaleOf(user),TINT[move.kind])
    }
    for(const b of bursts){
      if(this.seen.has(b))continue
      this.seen.add(b)
      const name=moveOf(b),user=find(b.owner??b.caster)??this.userOf(b,find)
      if(name&&user){
        const move=MOVES[name],target=find((b as Spell).aim)
        this.after.push({name,move,user:user.id,to:move.self?user.center:fromSim(b),foe:move.self?scaleOf(user):target?scaleOf(target):1,age:0,seed:this.after.length+time,wait:move.self?move.ms/1000:0})
        if(this.after.length>8)this.after.shift()
        if(!move.self)this.landed.push({name,kind:move.kind,at:fromSim(b),user:scaleOf(user),foe:target?scaleOf(target):1,self:false,hit:target?.id,from:user.center})
      }else this.burst(fromSim(b),b.kind==='light'?[1,.8,.5]:[1,.86,.6],b.kind==='light'?26:12,b.kind==='light'?2.4:1.3,.6)
    }
    // A move for the user itself plays here; every other one has landed and leaves its mark.
    this.after=this.after.filter(a=>(a.age+=dt)<a.wait+AFTER)
    for(const a of this.after){
      const user=find(a.user)
      if(!user)continue
      const c=cast(user,a.move.self?user.center:a.to,a.foe,a.wait?min(1,a.age/a.wait):1,max(0,(a.age-a.wait)/AFTER),a.age,a.seed)
      if(a.age<a.wait)a.move.fly(c)
      else{
        a.move.hit?.(c)
        if(a.wait){this.landed.push({name:a.name,kind:a.move.kind,at:c.to,user:c.k,foe:a.foe,self:true});a.wait=0;a.age=0}
      }
      glare(c.to,a.foe*1.4,TINT[a.move.kind],1.3*(1-c.t))
    }
    this.ambient(time)
  }
  /** Moves for the user itself name only its species. */
  private userOf(b:WorldBurst,find:(id?:string)=>Creature|undefined){return find('species:'+b.caster)}

  private spark(p:Vec3,size:number,color:Vec3,strength:number){
    if(this.sparkCount>=MAX_SPARKS)return
    this.sparkData.set([p[0],p[1],p[2],size,color[0],color[1],color[2],strength],this.sparkCount++*8)
  }
  private ambient(time:number){
    const {place}=this,{x,z,half}=this.view
    const hour=place.dusk(time),dusk=place.region.cycle?.25+.75*(this.weathered?.dim(hour)??hour):1
    for(const {at,color,radius} of place.lamps)this.spark(at,radius*(.2+.012*sin(time*7+at[0])),color,.3*dusk)
    for(const {at,radius,power} of place.glims)if(Math.hypot(at[0]-x,at[2]-z)<half*2)this.spark(at,radius*(.15+.008*sin(time*6+at[0]*3)),[1,.72,.34],.34*power*dusk)
    // Spray where water lands. The closest falls are enough.
    for(const [i,at] of place.mist.entries()){
      if(Math.hypot(at[0]-x,at[2]-z)>half*1.8)continue
      const t=(time*.6+i*.37)%1,a=i*2.1
      this.spark([at[0]+cos(a)*(.3+t*.7),at[1]+t*1.2,at[2]+sin(a)*(.3+t*.7)],.5*(1-t)+.1,[.7,.88,1],.4*(1-t))
    }
    const {region}=place
    if(region.weatherAt)for(const kind of ['snow','leaf','petal','ember','firefly','mist','spark'] as const)this.weather(kind,time)
    else this.weather(region.weather,time)
    const snow=this.weathered?.now.snow??0
    if(snow>.03)this.weather('snow',time,snow)
    this.glints(time)
  }
  /** Particles are anchored to the world and wrap around the view, so moving the camera does not drag them along. */
  private weather(kind:Weather,time:number,brought=0){
    const {x,z,half,reach}=this.view,wide=max(10,min(this.place.radius*2,max(half*2.8,reach*2.1))),high=9+half*.35
    const offset=this.weathered?.drift
    const count=kind==='mist'?26:kind==='firefly'||kind==='spark'?54:brought?220:96
    const wrap=(v:number,c:number,l:number)=>c+(((v-c)%l+l)%l)-l/2
    const grow=max(.8,min(2.2,half/11))
    for(let i=0;i<count;i++){
      const a=(i*.61803)%1,b=(i*.75488)%1,c=(i*.56984)%1,s=sin(time*(.5+a)+i)
      const speed=kind==='snow'?.9+.5*a:kind==='leaf'||kind==='petal'?.55+.4*a:kind==='ember'?-.6-.5*a:0
      const drift=kind==='snow'?.35:kind==='leaf'||kind==='petal'?.8:kind==='mist'?.25:.1
      const px=wrap(a*97+(offset?.x??time)*drift+s*.5,x,wide),pz=wrap(b*89+(offset?.z??time*.4)*drift+s*.4,z,wide)
      if(Math.hypot(px,pz)>this.place.radius||!brought&&this.place.region.weatherAt&&this.place.region.weatherAt(px,pz)!==kind)continue
      const ground=max(LEVEL,this.place.height(px,pz))
      if(kind==='firefly'||kind==='spark'){
        const blink=max(0,sin(time*(.9+i%3*.3)+i*1.7)),tone=i%3
        this.spark([px,ground+.5+c*(kind==='spark'?4:1.6)+.4*sin(time*.7+i*2),pz],.12*grow,kind==='firefly'?[.95,.95,.5]:tone?tone>1?[.7,.9,1]:[1,.78,.95]:[.75,1,.85],blink*.85)
      }else if(kind==='mist')this.spark([px,ground+.5+c*1.2,pz],2.4+a*1.4,[.62,.7,.8],.055+.03*s)
      else{
        const y=ground+(((c*high-time*speed)%high+high)%high),fade=min(1,(y-ground)*2,(high-(y-ground))*1.2)
        const color:Vec3=kind==='snow'?[.95,.98,1]:kind==='leaf'?(i%3?[.95,.5,.22]:[.98,.76,.3]):kind==='petal'?(px-z>x-pz+4?[.62,.4,.46]:[1,.72,.85]):[1,.48+.2*a,.18]
        this.spark([px,y,pz],(kind==='snow'?brought?.14:.085:.1)*grow*(.8+b*.5),color,fade*(brought||1)*(kind==='ember'?.75*(.6+.4*s):.9))
      }
    }
  }
  /** Glints on open water. */
  private glints(time:number){
    const {x,z,half}=this.view,wide=max(10,min(this.place.radius*2,half*2.8)),grow=max(.8,min(2.2,half/11))
    const wrap=(v:number,c:number,l:number)=>c+(((v-c)%l+l)%l)-l/2
    for(let i=0;i<9;i++){
      const px=wrap(i*7.7,x,wide),pz=wrap(i*11.3,z,wide)
      if(this.place.water(px,pz)<-.4&&Math.hypot(px,pz)<this.place.radius)this.spark([px,LEVEL+.05,pz],.13*grow,[.8,.95,1],max(0,sin(time*.8+i*2))*.7)
    }
  }
}
