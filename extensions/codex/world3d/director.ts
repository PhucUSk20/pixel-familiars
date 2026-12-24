import type {Vec3} from './gl'
import type {Place} from './place'
import type {Creature,World} from './world'

const {sin,cos,min,max,abs,hypot,exp,log,atan2,tan,PI}=Math
/** What the picture shows: its middle, half its width, and where the camera stands. */
export type Shot={at:Vec3;half:number;yaw:number;pitch:number}
type Take={key:unknown;rank:number;
  /** Who is in the picture. Nobody means the whole map. */
  cast:string[]
  /** The shortest and the longest time it is shown, in seconds. */
  least:number;most:number
  /** Room around them, and how fast the camera circles. */
  room:number;drift:number;
  /** Look across the line between the two sides. */
  across?:boolean}
const smooth=(t:number)=>{const v=max(0,min(1,t));return v*v*v*(v*(v*6-15)+10)}
/** The same direction as `to`, on the short way from `from`. */
const nearest=(from:number,to:number)=>from+((to-from+PI)%(PI*2)+PI*2)%(PI*2)-PI

/** Films the island when the viewer asks for it: it finds what is worth seeing and glides there.
    Every move starts and ends at rest, and a new one begins with the speed of the last, so nothing jerks. */
export class Director {
  readonly shot:Shot
  private take?:Take
  private age=0
  private time=2
  private from:Shot
  private speed:{at:Vec3;half:number;yaw:number;pitch:number}={at:[0,0,0],half:0,yaw:0,pitch:0}
  /** The live goal, smoothed, with its own speed. */
  private goal:{at:Vec3;half:number;v:Vec3;w:number}
  private aim={yaw:0,pitch:.5}
  private side=1
  private home?:Shot
  private quiet=0
  private aspect=1
  private step=0
  private last=''
  private random:()=>number
  constructor(from:Shot,random:()=>number=Math.random,readonly still=false){
    this.random=random
    this.shot={...from,at:[...from.at]};this.from={...from,at:[...from.at]}
    this.goal={at:[...from.at],half:from.half,v:[0,0,0],w:0}
  }
  /** What is in the picture now, for tests and the caption. */
  get cast(){return this.take?.cast??[]}
  /** Go back to where the viewer was. `done` tells when it is there. */
  release(to:Shot){this.home={...to,at:[...to.at],yaw:nearest(this.shot.yaw,to.yaw)};this.start(undefined,1.6)}
  get done(){return !!this.home&&this.age>=this.time}

  private start(take:Take|undefined,time:number){
    this.take=take;this.age=0;this.time=this.still?0:time
    this.from={...this.shot,at:[...this.shot.at]};this.lead={...this.speed,at:[...this.speed.at]}
  }
  update(world:World,dt:number,aspect:number){
    if(dt<=0)return this.shot
    this.aspect=aspect;this.step=dt
    this.age+=dt
    if(this.home)return this.move({...this.home},dt)
    const wish=this.choose(world),{take}=this
    if(wish&&wish.key!==take?.key)this.cut(world,wish,aspect)
    else{
      const here=this.pets(world,take!).map(p=>p.id).join()
      if(here!==this.present){
        // A friend joined a duel, or one became part of another. Move over without changing sides.
        this.aim.yaw+=this.side*take!.drift*this.age*(this.still?0:1);this.glide(world,take!,aspect)
      }else this.dodge(world,dt)
    }
    const now=this.take!,frame=this.frame(world,now,aspect)
    // The goal follows moving bodies softly. It must not leave them behind, so it reacts faster than the camera travels.
    // Its pull has a limit, or a pet that dashes across the map would tear the camera along.
    const k=4.5,g=this.goal,pull=g.at.map((v,i)=>(frame.at[i]-v)*k*k-2*k*g.v[i]),ease=min(1,4*g.half/(hypot(...pull)||1))
    for(let i=0;i<3;i++){g.v[i]+=pull[i]*ease*dt;g.at[i]+=g.v[i]*dt}
    g.w+=max(-2.4*g.half,min(2.4*g.half,(frame.half-g.half)*4.8-4.4*g.w))*dt;g.half=max(3,g.half+g.w*dt)
    return this.move({at:g.at,half:g.half,yaw:this.aim.yaw+(this.still?0:this.side*now.drift*this.age),pitch:this.aim.pitch},dt)
  }
  private move(to:Shot,dt:number){
    const {shot,from,speed,age,time}=this,s=time?smooth(age/time):1,coast=time?(1-exp(-age*3))/3:0
    const old={...shot,at:[...shot.at] as Vec3}
    const way=hypot(to.at[0]-from.at[0],to.at[1]-from.at[1],to.at[2]-from.at[2])
    // On a long way it steps back, so the map does not rush past, and rises over the trees.
    const far=min(1.1,way/(max(from.half,to.half)*4))*(time?sin(PI*min(1,age/time))**2:0),back=1+far
    const mix=(a:number,v:number,b:number)=>{const start=a+v*coast;return start+(b-start)*s}
    for(let i=0;i<3;i++)shot.at[i]=mix(from.at[i],this.lead.at[i],to.at[i])
    shot.half=exp(mix(log(from.half),this.lead.half,log(to.half)))*back
    shot.yaw=mix(from.yaw,this.lead.yaw,to.yaw);shot.pitch=min(1.25,mix(from.pitch,this.lead.pitch,to.pitch)+far*.22)
    speed.at=shot.at.map((v,i)=>(v-old.at[i])/dt) as Vec3;speed.half=log(shot.half/old.half)/dt
    speed.yaw=(shot.yaw-old.yaw)/dt;speed.pitch=(shot.pitch-old.pitch)/dt
    return shot
  }
  /** The speed of the camera when this move began. */
  private lead={at:[0,0,0] as Vec3,half:0,yaw:0,pitch:0}
  private cut(world:World,take:Take,aspect:number){
    this.stand(world,take)
    this.glide(world,take,aspect)
  }
  /** Set out for the picture of this take. A longer way takes more time. */
  private glide(world:World,take:Take,aspect:number){
    this.present=this.pets(world,take).map(p=>p.id).join()
    const {at,half}=this.frame(world,take,aspect),{shot}=this,[x,y,z]=shot.at,way=hypot(at[0]-x,at[1]-y,at[2]-z)
    this.goal={at,half,v:[0,0,0],w:0}
    this.start(take,max(2,min(4.8,1.7+way/13+min(1.3,way/(max(half,shot.half)*3))+abs(this.aim.yaw-shot.yaw)*.4)))
    // The first frame of a move is already under way, or the camera would stop for one frame.
    this.age=this.step
  }
  /** Finds a side from which nothing hides them. */
  private stand(world:World,take:Take){
    const pets=this.pets(world,take),{yaw}=this.shot
    this.side=this.random()<.5?1:-1
    if(!pets.length){this.aim={yaw:yaw+this.side*.5,pitch:.5};return}
    const wishes:number[]=[]
    if(take.across&&pets.length>1){
      const [a,,c]=pets[0].center,[u,,w]=pets[1].center,line=atan2(u-a,w-c)
      wishes.push(line+PI/2,line-PI/2,line+PI/2-.5,line-PI/2+.5,line+PI/2+.5,line-PI/2-.5,line+PI/2-.9,line-PI/2+.9)
    }else for(const turn of [.6,-.6,.25,-.25,1.05,-1.05,1.6,-1.6,2.3,-2.3])wishes.push(pets[0].yaw+turn)
    let best={yaw,pitch:.5},least=1/0
    for(const [i,wish] of wishes.entries())for(const pitch of [.38,.54,.74,.97,1.2]){
      const to=nearest(yaw,wish),cost=pets.reduce((n,p)=>n+hidden(world.place,p,to,pitch),0)*4/pets.length+abs(to-yaw)*.3+(pitch-.38)*1.3+i*.06
      if(cost<least){least=cost;best={yaw:to,pitch}}
    }
    this.aim=best
  }
  private lost=0
  /** Who of the cast could be seen when this move began. */
  private present=''
  /** Somebody walked behind the scenery: look from another side. */
  private dodge(world:World,dt:number){
    const take=this.take!,pets=this.pets(world,take)
    if(!pets.length||this.age<max(2.4,this.time))return
    const {yaw,pitch}=this.shot
    this.lost=pets.some(p=>hidden(world.place,p,yaw,pitch)>.9)?this.lost+dt:0
    if(this.lost<.7)return
    this.lost=0
    const old={...this.aim},{side}=this,from=this.aim.yaw+this.side*take.drift*this.age*(this.still?0:1)
    this.stand(world,take)
    // No better side: stay, and do not start to wander.
    if(abs(this.aim.yaw-from)<.2&&abs(this.aim.pitch-old.pitch)<.05){this.aim=old;this.side=side;this.lost=-3;return}
    this.glide(world,take,this.aspect)
  }
  private pets(world:World,take:Take){return take.cast.map(id=>world.find(id)).filter((c):c is Creature=>!!c)}
  /** The picture that holds everybody in the cast. */
  private frame(world:World,take:Take,aspect:number):{at:Vec3;half:number}{
    const pets=this.pets(world,take),{yaw,pitch}=this.aim,{place}=world
    if(!pets.length)return {at:[0,1.5,0],half:max(place.framing(pitch,aspect).fit*.7,min(place.radius*.8,9))}
    const right:Vec3=[cos(yaw),0,-sin(yaw)],up:Vec3=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)]
    const edge=[1/0,-1/0,1/0,-1/0],dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
    let depth=0
    const toward:Vec3=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)]
    for(const pet of pets){
      // A strike carries a body far away and back within a moment. The camera keeps to its place instead.
      const {across,tall}=pet.frame,center=stands(pet),x=dot(center,right),y=dot(center,up),w=across*.5,h=tall*.5*cos(pitch)+across*.4*sin(pitch)
      edge[0]=min(edge[0],x-w);edge[1]=max(edge[1],x+w);edge[2]=min(edge[2],y-h);edge[3]=max(edge[3],y+h)
      depth+=dot(center,toward)/pets.length
    }
    const x=(edge[0]+edge[1])/2,y=(edge[2]+edge[3])/2
    return {at:[0,1,2].map(i=>right[i]*x+up[i]*y+toward[i]*depth) as Vec3,half:max(3.4,max((edge[1]-edge[0])/2,(edge[3]-edge[2])/2*aspect)*take.room)}
  }
  /** Decides whether to go on filming the same thing. */
  private choose(world:World):Take|undefined{
    const {take,age}=this,best=this.event(world)
    if(take&&take.cast.length&&!this.pets(world,take).length)return best??this.calm(world)
    if(best&&best.key===take?.key){
      take!.cast=best.cast
      return
    }
    if(best&&(!take||age>(best.rank>take.rank?min(take.least,2.2):take.least)&&best.rank>=take.rank))return best
    if(!take||age>take.most||take.rank&&!this.lasts(world,take)&&age>take.least)return best??this.calm(world)
  }
  private lasts(world:World,take:Take){return take.key===world.clash||take.key===world.morph||world.creatures.some(c=>c.passage===take.key||c.aura===take.key)||world.social.spells.some(s=>s.id===take.key)}
  private event(world:World):Take|undefined{
    const {clash,morph,creatures,social,vigil}=world
    if(clash)return {key:clash,rank:5,cast:clash.members.map(f=>f.id),least:4,most:40,room:1.25,drift:.05,across:true}
    if(morph)return {key:morph,rank:5,cast:[morph.pet.id,...morph.host?[morph.host.id]:[]],least:5,most:30,room:1.9,drift:.13}
    if(vigil.celebrating)return {key:'vigil',rank:4,cast:[],least:5,most:9,room:1,drift:.05}
    const guest=creatures.find(c=>c.passage&&!c.passage.out)
    if(guest)return {key:guest.passage,rank:3,cast:[guest.id],least:4,most:9,room:2,drift:.07}
    const spell=social.spells.find(s=>s.owner&&world.find(s.owner))
    if(spell)return {key:spell.id,rank:2,cast:[spell.owner,...spell.aim&&spell.aim!==spell.owner&&world.find(spell.aim)?[spell.aim]:[]],least:5,most:9,room:1.45,drift:.06,across:true}
    const star=creatures.find(c=>c.aura&&c.aura.t<4)
    if(star)return {key:star.aura,rank:2,cast:[star.id],least:5,most:9,room:1.8,drift:.1}
  }
  /** Between events: one legend after the other, and now and then the whole map. */
  private calm(world:World):Take{
    const free=world.creatures.filter(c=>!c.passage),others=free.filter(c=>c.id!==this.last)
    if(++this.quiet%4===0||!free.length)return {key:'map'+this.quiet,rank:0,cast:[],least:6,most:10,room:1,drift:.045}
    const list=others.length?others:free,pick=()=>list[Math.floor(this.random()*list.length)]
    // Of three, take the one that stands most in the open.
    const open=(p:Creature)=>min(...[0,1,2,3,4,5].map(i=>hidden(world.place,p,i*PI/3,.5))),pet=[pick(),pick(),pick()].map(p=>({p,o:open(p)})).reduce((a,b)=>b.o<a.o-.2?b:a).p
    this.last=pet.id
    return {key:'pet'+this.quiet,rank:0,cast:[pet.id],least:7,most:11,room:1.75,drift:.06}
  }
}
const stands=(pet:Creature):Vec3=>pet.serpent?pet.frame.center:pet.frame.center.map((v,i)=>v-pet.lunge[i]) as Vec3
/** How much stands between the camera and this pet: trees, buildings and hills. */
export function hidden(place:Place,pet:Creature,yaw:number,pitch:number){
  const [x,y,z]=stands(pet),u=sin(yaw),w=cos(yaw),climb=tan(pitch),wide=pet.radius*.6
  let count=0
  for(const o of place.obstacles){
    if(o.aloft)continue
    const dx=o.x-x,dz=o.z-z,far=dx*u+dz*w
    if(far<=0||far>40||abs(dx*w-dz*u)>o.r+wide+.4)continue
    // How far it rises above the line of sight, compared with the body.
    const over=place.height(o.x,o.z)+o.top-(y-pet.height*.3+(far-o.r)*climb)
    if(over>0)count+=min(1,.35+over/max(.8,pet.height))
  }
  for(let d=pet.radius+.8;d<30;d+=1.5)if(hypot(x+u*d,z+w*d)<place.radius&&place.surface(x+u*d,z+w*d)>y+d*climb)count+=.7
  return min(4,count)
}
