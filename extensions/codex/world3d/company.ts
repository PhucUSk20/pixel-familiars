import type {Vec3} from './gl'
import {covered} from './wilds'
import type {Creature,World} from './world'

const {sin,cos,PI,min,max,abs,hypot,atan2}=Math
/** What the camera shows. `at` answers where a point is in the picture, -1..1 from the left and from the bottom. */
export type Frame={/** Whether the pets keep to the picture. */pets?:boolean;at(p:Vec3):[number,number];half:number;tall:number;yaw:number;rise:number}
/** Whether a point is in the free part of the picture, clear of the buttons on the right and the line at the bottom. */
export const free=([u,v]:[number,number])=>u>-.93&&u<.8&&v>-.72&&v<.76

/** Keeps the pets where the viewer looks. When the camera moves on they follow: on foot or on the wing,
    from beyond the edge of the picture. Whoever finds no way in steps out of light. */
export class Company{
  /** Who belongs into the picture now. All of them, unless it is too small for so many bodies. */
  readonly wanted=new Set<string>()
  private last=[0,0,0]
  /** For how long the camera has stood still. */
  still=0
  private wait=0
  private fresh=true
  /** How long the picture has been empty. */
  private empty=0
  /** Pets for which there was no room a moment ago. */
  private later=new Map<string,number>()
  /** For how long somebody who belongs here has been out of the picture. */
  private out=new Map<string,number>()
  constructor(private random:()=>number=Math.random){}

  private point(world:World,c:Creature,x:number,z:number):[number,number]{
    const {place}=world,y=place.surface(x,z)+c.center[1]-place.surface(c.position[0],c.position[2])
    return world.frame!.at([x,y,z])
  }
  /** Whether a pet would be well inside the picture at this place. */
  within(world:World,c:Creature,x:number,z:number){
    const {frame}=world
    if(!frame)return true
    const {across,tall}=c.frame,[u,v]=this.point(world,c,x,z)
    return abs(u)<max(.35,.9-across*.35/frame.half)&&abs(v)<max(.3,.76-(tall+across*.5)*.3/frame.tall)
  }
  /** Whether nothing of a pet could be seen at this place. */
  private beyond(world:World,c:Creature,x:number,z:number){
    const {across,tall}=c.frame,frame=world.frame!,[u,v]=this.point(world,c,x,z)
    return abs(u)>1+(across*.62+.6)/frame.half||abs(v)>1+(tall*.6+across*.4+.6)/frame.tall
  }
  private shown(world:World,c:Creature){const [u,v]=this.point(world,c,c.position[0],c.position[2]);return abs(u)<.94&&abs(v)<.94}
  /** Whether a pet that belongs into the picture is not there yet. */
  late(id:string){return this.wanted.has(id)&&(this.out.get(id)??0)>.3}
  /** Open ground in the picture: far from the others, and with nothing in front of it. */
  clearing(world:World,c:Creature):[number,number]|undefined{
    const {x,z,reach}=world.effects.view,{random}=this,walks=!c.centered&&c.air<.5,found:{at:[number,number];score:number}[]=[]
    for(let i=0;i<140&&found.length<14;i++){
      // A floating island may be in the picture while the ground below it is far away.
      const {isles}=world.place,isle=i%4===3?isles[Math.floor(random()*isles.length)]:undefined,a=random()*PI*2,r=(isle?isle.r*.9:reach*1.25)*Math.sqrt(random()),u=(isle?.x??x)+cos(a)*r,v=(isle?.z??z)+sin(a)*r
      if(!this.within(world,c,u,v)||!c.canStand(u,v))continue
      let alone=14
      for(const o of world.creatures)if(o!==c)alone=min(alone,hypot(o.position[0]-u,o.position[2]-v)-o.radius-c.radius)
      if(alone<.8)continue
      found.push({at:[u,v],score:alone-(c.centered?0:covered(world,u,v)*3)+random()*2})
    }
    return found.sort((a,b)=>b.score-a.score).slice(0,5).find(f=>!walks||c.trails.roomy(...f.at,40))?.at
  }
  /** A place outside the picture from which it can come to `to`, on the side where it is now. */
  private entry(world:World,c:Creature,to:[number,number]):[number,number]|undefined{
    const from=atan2(c.position[2]-to[1],c.position[0]-to[0]),walks=!c.centered&&c.air<.5,edge=world.place.radius*.93
    let ways=0
    for(let k=0;k<14&&ways<2;k++){
      const a=from+(k&1?1:-1)*Math.ceil(k/2)*PI/7
      for(let d=2;d<90;d+=1.3){
        const x=to[0]+cos(a)*d,z=to[1]+sin(a)*d
        if(hypot(x,z)>edge)break
        if(!this.beyond(world,c,x,z)||!c.canStand(x,z)||world.creatures.some(o=>o!==c&&hypot(o.position[0]-x,o.position[2]-z)<o.radius+c.radius+1))continue
        if(!walks)return [x,z]
        ways++
        if(c.trails.route(x,z,...to,320)?.length)return [x,z]
        break
      }
    }
  }
  private invite(world:World){
    const frame=world.frame!,room=4*frame.half*frame.tall*1.15,middle=world.effects.view
    const line=world.creatures.map(c=>({c,here:this.shown(world,c),far:hypot(c.position[0]-middle.x,c.position[2]-middle.z),size:(c.frame.across+1)*(c.frame.tall+1)}))
      // In a close view the giants would hide everything, so they come last.
      .sort((a,b)=>Number(a.c.frame.across>frame.half*1.7)-Number(b.c.frame.across>frame.half*1.7)||Number(b.here)-Number(a.here)||a.far-b.far)
    let full=0
    this.wanted.clear()
    for(const {c,size} of line)if(this.wanted.size<2||full+size<room){this.wanted.add(c.id);full+=size}
  }
  update(world:World,dt:number){
    const {frame}=world
    if(frame){
      // A slow tour counts as standing still.
      const [u,v]=frame.at([0,0,0]),now=[u,v,frame.half]
      this.still=now.every((n,i)=>abs(n-this.last[i])<.004*max(1,frame.half))?this.still+dt:0;this.last=now
    }
    if(!frame||frame.pets===false){this.wanted.clear();for(const c of world.creatures)c.fence=undefined;return}
    this.invite(world)
    for(const c of world.creatures)c.fence=this.wanted.has(c.id)?(x,z)=>this.within(world,c,x,z):undefined
    if(this.fresh){
      // The curtain is still closed: everybody takes a place in the picture at once.
      this.fresh=false
      for(const c of world.creatures)if(this.wanted.has(c.id)&&!c.passage&&!c.hold){const at=this.clearing(world,c);if(at)c.put(...at)}
      return
    }
    for(const id of this.out.keys())if(!world.find(id))this.out.delete(id)
    for(const c of world.creatures)this.out.set(c.id,this.shown(world,c)?0:(this.out.get(c.id)??0)+dt)
    this.empty=world.creatures.some(c=>this.shown(world,c))?0:this.empty+dt
    if(this.still<.5||(this.wait-=dt)>0)return
    // Nobody there at all: the first one does not walk in but appears.
    const alone=this.empty>1.4
    const absent=world.creatures.find(c=>(alone||this.wanted.has(c.id))&&!this.shown(world,c)&&world.idle(c)&&!c.passage&&!c.leaping&&world.time>(this.later.get(c.id)??0)&&(alone&&this.empty<3||!this.comes(world,c)))
    if(!absent)return
    this.wait=.25+this.random()*.35
    this.fetch(world,absent,alone)
  }
  /** Whether it is on its way into the picture, and near enough to be there soon. */
  private comes(world:World,c:Creature){
    const to=world.haunts.heading(c.id)
    // Something holds it up, so it tries another way.
    if((this.out.get(c.id)??0)>11)return false
    return !!to&&this.within(world,c,...to)&&hypot(to[0]-c.position[0],to[1]-c.position[2])<8+world.frame!.half*1.6&&!c.lost
  }
  private fetch(world:World,c:Creature,now:boolean){
    const next=world.haunts.choice(world,c,true)
    now||=(this.out.get(c.id)??0)>11
    this.later.set(c.id,world.time+2);this.out.set(c.id,0)
    if(!next)return
    const [x,,z]=c.position,[u,v]=next.spot
    if(this.beyond(world,c,x,z)){
      const at=now?undefined:this.entry(world,c,next.spot)
      if(!at){world.appear(c,u,v);return}
      c.put(...at)
      // Above high trees it flies higher, and may be seen there after all.
      if(!this.beyond(world,c,...at)){world.appear(c,u,v);return}
      c.yaw=atan2(u-at[0],v-at[1])
    }
    if(world.haunts.apart(c,u,v)){world.shift(c,u,v);return}
    world.haunts.send(world,c,next.haunt,next.spot)
  }
}
