import type {Vec3} from './gl'
import {BALL,CARD,PIPE,TAPER,Vfx,add,mix} from './vfx'
import {TINT,type Kind} from './brush'
import {typesOf} from './lore'
import type {Place} from './place'
import type {Slot} from '../spark-glb'
import type {Creature,World} from './world'

const {sin,cos,PI,min,max,abs,hypot,exp,atan2,floor,ceil,sqrt}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
export type HauntKind='hearth'|'shore'|'falls'|'field'|'garden'|'tree'|'shrine'|'crystal'|'ice'|'lava'|'ruin'|'open'
/** A spot of the island where something can be done. `top` is where its fire or light sits, `yaw` leads from the bank to the water. */
export type Haunt={kind:HauntKind;x:number;z:number;r:number;y:number;top:number;yaw:number}
/** What a pet does there, for the line at the bottom. Flyers circle over it instead. */
export const DOING:Record<HauntKind,[string,string]>={
  hearth:['rests by the fire','the fire'],shore:['drinks at the water','the water'],falls:['stands in the spray','the falls'],field:['watches over the fields','the fields'],
  garden:['lingers among the flowers','the flowers'],tree:['rests under the trees','the trees'],shrine:['blesses the shrine','the shrine'],crystal:['listens to the crystals','the crystals'],
  ice:['stands on the frozen pond','the frozen pond'],lava:['takes in the heat','the lava'],open:['looks out over the land','the land'],ruin:['remembers old days','the ruins']}
/** Where the nature of a pet draws it. */
const LIKES:Partial<Record<Kind|'poison',HauntKind[]>>={
  fire:['hearth','lava'],water:['shore','falls'],ice:['ice','falls','shore'],electric:['crystal','shrine'],psychic:['crystal','ruin','shrine'],dragon:['ruin','falls'],ghost:['shrine','ruin'],dark:['ruin','tree'],
  fairy:['garden','tree'],steel:['ruin','crystal'],fighting:['falls','hearth'],ground:['field','lava'],flying:['shrine','shore'],normal:['shrine','field'],poison:['ruin','lava'],grass:['garden']}
/** Where things stand that the maps were built around. */
const NAMED:Record<string,[HauntKind,number,number,number,number?][]>={
  kanto:[['ruin',-12.5,4.5,2.6],['crystal',6.5,-8,1.3],['crystal',-13.5,-2.2,1.2],['crystal',3.8,11.5,.9],['crystal',15,7.5,.9],['ruin',-6.6,-6.6,3.2]],
  johto:[['shrine',-6.6,-7.4,1],['hearth',-3.1,-7.8,.5,1.3],['ruin',-12.6,-12.6,3.6],['ruin',-17,5,3]],
  hoenn:[['ruin',23,13,1.5],['ruin',9,23,.9],['ruin',-5,-21,4.4]],
  sinnoh:[['shrine',1,1,2],['ruin',-14.6,-14.6,4.3],['ruin',-18,9,2.9],['ruin',14.5,-15,4]],
  unova:[['ice',5,3.4,4.7],['crystal',15,-13,3.4],['ruin',-9,1.8,1],['ruin',-1.5,-8.6,1]],
  kalos:[['ruin',-13,-13,3.2],['garden',-18,5.5,2.8],['ruin',5.5,-18,2.4],['ruin',14,7.5,1],['ruin',4,15.5,1],['garden',-6,8,2.4]],
  alola:[['shrine',-11,-11,5.4],['crystal',13,-12,2.6],['hearth',-3.4,-8.7,.5,1.8],['hearth',-8.7,-3.4,.5,1.8],['garden',4,9,2.4]],
  galar:[['shrine',-19,6,2.6],['ruin',-19,-17,5.8],['tree',12,-23,2.9],['ruin',25,-8,2.4],['garden',6,10,2.6]],
  paldea:[['crystal',-15.5,3.5,2.1],['crystal',2.5,-15,1.9],['crystal',-6,16.5,1.4],['crystal',17,8,1.3],['ruin',15,-13,4],['garden',6,7,2.6]],
  grand:[['shrine',0,0,2]],
  valley:[['falls',-14.1,1.9,1],['falls',-19.8,-12.3,1],['falls',-26.5,10.3,1],['falls',-11.4,5.7,1]],
}
const GAP=5.5
const known=new WeakMap<Place,Haunt[]>()
/** Every haunt of a map: the named ones, and banks, falls, trees and lava that are found by looking around. */
export function survey(place:Place):Haunt[]{
  const old=known.get(place)
  if(old)return old
  const list:Haunt[]=[],free=(x:number,z:number,gap=GAP)=>list.every(h=>hypot(h.x-x,h.z-z)>gap)
  const put=(kind:HauntKind,x:number,z:number,r:number,top=1,yaw=0)=>list.push({kind,x,z,r,y:place.surface(x,z),top,yaw})
  for(const h of place.haunts)if(free(h.x,h.z,3))put(h.kind,h.x,h.z,h.r,h.top)
  for(const [kind,x,z,r,top] of NAMED[place.region.id]??[])put(kind,x,z,r,top)
  for(const c of place.cascades)if(free(c.x,c.z,3))put('falls',c.x+1,c.z+1,1.2)
  if(place.region.id==='grand')for(const o of place.obstacles)if(o.r>=2&&o.top>=4&&!o.aloft&&free(o.x,o.z))put('ruin',o.x,o.z,o.r)
  // Look around on a wheel of points, which is the same every time.
  const {radius}=place,around=(want:number,gap:number,test:(x:number,z:number)=>(()=>void)|undefined)=>{
    for(let i=0,n=0;i<1400&&n<want;i++){const a=i*2.39996,r=radius*.9*sqrt(((i*37)%1400+.5)/1400),x=cos(a)*r,z=sin(a)*r,found=free(x,z,gap)?test(x,z):undefined;if(found){found();n++}}
  }
  const many=radius/8
  around(1+many*.35,9,(x,z)=>place.region.lava&&abs(place.lava(x,z)-1.1)<.3&&hypot(x,z)<radius*.85?()=>put('lava',x,z,.5):undefined)
  around(2+many,7.5,(x,z)=>{
    if(place.wet(x,z)||!place.footing(x,z,.5)||place.lava(x,z)<3)return
    for(let k=0;k<8;k++){const a=k*PI/4;if(place.wet(x+sin(a)*1.3,z+cos(a)*1.3)&&place.wet(x+sin(a)*3,z+cos(a)*3)&&abs(place.surface(x+sin(a)*1.3,z+cos(a)*1.3)-place.surface(x,z))<.75)return ()=>put('shore',x,z,.5,1,a)}
  })
  const crowns=place.obstacles.filter(o=>!o.aloft&&o.top>=2.6&&o.top<9&&o.r<1.5)
  for(let i=0,n=0;i<crowns.length&&n<1+many*.7;i++){
    const o=crowns[(i*13)%crowns.length]
    if(!free(o.x,o.z,7)||hypot(o.x,o.z)>radius*.84)continue
    let open=0
    for(let k=0;k<8;k++)if(place.footing(o.x+cos(k*PI/4)*(o.r+1.4),o.z+sin(k*PI/4)*(o.r+1.4),.8))open++
    if(open>=5){put('tree',o.x,o.z,o.r,o.top);n++}
  }
  known.set(place,list)
  return list
}

/** With company it stays a little longer, but never more than this. One troop after another must not hold it. */
const LONGEST=17
type Visit={haunt?:Haunt;stay:boolean;/** When it settled down. */since?:number;until:number;t:number;seen:Haunt[];tries?:number;spot?:[number,number];marked:boolean;called?:boolean;/** Whether it set out on the wing. */gliding?:boolean}
/** Two wings over a flower bed. */
export type Flutter={at:Vec3;yaw:number;beat:number;kind:number;home:Haunt;to:Vec3;wait:number}
/** A spirit out on the water in a small boat. */
export type Boat={look:number;x:number;z:number;yaw:number;vx:number;vz:number;to:[number,number];wait:number;ring:number;shown:number}

/** Gives every pet a corner of the island for a while, so they are spread over all of it, and lets the place answer to whoever is there. */
export class Haunts {
  readonly vfx=new Vfx()
  readonly list:Haunt[]
  readonly flutters:Flutter[]=[]
  readonly boats:Boat[]=[]
  private visits=new Map<string,Visit>()
  private power=new Map<Haunt,number>()
  private flash=new Map<Haunt,number>()
  /** When somebody was last seen near each haunt. The places that nobody has visited for long call the loudest. */
  private lonely=new Map<Haunt,number>()
  /** Haunts where spirits are at work now. Filled by them. */
  readonly busy=new Set<Haunt>()
  constructor(place:Place,private random:()=>number=Math.random){
    this.list=survey(place)
    const beds=this.list.filter(h=>h.kind==='garden')
    for(const home of beds)for(let i=0;i<min(4,ceil(16/beds.length));i++)this.flutters.push({at:[home.x,home.y+1,home.z],yaw:0,beat:random()*6,kind:floor(random()*4),home,to:[home.x,home.y+1,home.z],wait:0})
    for(let i=0,n=0;i<160&&n<(place.radius>40?8:3);i++){
      const a=random()*PI*2,r=place.radius*.8*sqrt(random()),x=cos(a)*r,z=sin(a)*r
      if(afloat(place,x,z,2.2)&&this.boats.every(b=>hypot(b.x-x,b.z-z)>9)){this.boats.push({look:this.boats.length*2+1,x,z,yaw:a,vx:0,vz:0,to:[x,z],wait:0,ring:0,shown:1});n++}
    }
  }
  /** Who is at a haunt right now. */
  guest(world:World,h:Haunt){for(const [id,v] of this.visits)if(v.haunt===h&&v.stay)return world.find(id)}
  /** What the visitors are doing, for the line at the bottom: the one who arrived last. */
  news(world:World){
    let best:[Visit,Creature]|undefined
    for(const [id,v] of this.visits){const pet=world.find(id);if(pet&&v.stay&&v.haunt&&(!best||v.t<best[0].t))best=[v,pet]}
    if(best)return best[1].name+' '+(glides(best[1])?'circles over '+DOING[best[0].haunt!.kind][1]:DOING[best[0].haunt!.kind][0])
  }
  /** The viewer touched this place: it lights up, and the pet that can be there soonest comes over. */
  call(world:World,h:Haunt){
    this.flash.set(h,1)
    if(this.guest(world,h))return this.guest(world,h)
    const near=world.creatures.filter(c=>this.may(c,h)&&world.idle(c)).map(c=>({c,spot:this.spot(world,c,h)})).filter(e=>e.spot).sort((a,b)=>hypot(a.c.position[0]-h.x,a.c.position[2]-h.z)-hypot(b.c.position[0]-h.x,b.c.position[2]-h.z))[0]
    if(!near)return
    this.send(world,near.c,h,near.spot!);Object.assign(this.visits.get(near.c.id)!,{called:true,tries:0})
    return near.c
  }
  private visitOf(id:string,time:number){let v=this.visits.get(id);if(!v)this.visits.set(id,v={stay:false,until:time+.5+this.random()*2.5,t:0,seen:[],marked:false});return v}
  private may(c:Creature,h:Haunt){
    const {habitat}=c.stature
    if(c.passage||c.hold||habitat==='sky')return false
    const over=c.place.isleAt(h.x,h.z)!==c.place.isleAt(c.position[0],c.position[2])
    // The floating islands: flyers land there, and walkers get there by light. Whoever can fly waits for its wings.
    if(over&&(habitat==='sea'||habitat==='both'&&!glides(c)))return false
    return habitat!=='sea'||h.kind==='shore'||h.kind==='falls'
  }
  /** A place to stand at a haunt, close to it and free. Flyers get its middle and circle there. */
  private spot(world:World,c:Creature,h:Haunt):[number,number]|undefined{
    if(glides(c)&&c.stature.habitat!=='sea')return [h.x,h.z]
    const inside=h.kind==='ice'||h.kind==='field'||h.kind==='garden'||h.kind==='shore'&&c.stature.habitat!=='sea',from=atan2(c.position[2]-h.z,c.position[0]-h.x)
    for(const more of inside?[0,.4,.8,1.4,2.2,3.2]:[.5,1.1,1.8,2.8,4,5.5])for(let k=0;k<12;k++){
      const a=from+(k&1?1:-1)*ceil(k/2)*PI/6,d=(inside?0:h.r+c.radius)+more*(1+.35*c.radius),x=h.x+cos(a)*d,z=h.z+sin(a)*d
      if(c.canStand(x,z)&&world.creatures.every(o=>o===c||hypot(o.position[0]-x,o.position[2]-z)>o.radius+c.radius+1))return [x,z]
    }
  }
  /** Whether the viewer has sent it somewhere and it is not there yet. */
  called(id:string){const v=this.visits.get(id);return !!v?.called&&!!v.haunt&&!v.stay}
  /** Where a pet is on its way to, or stays. */
  heading(id:string){const v=this.visits.get(id);return v?.haunt&&v.spot}
  send(world:World,c:Creature,h:Haunt,spot:[number,number]){
    const v=this.visitOf(c.id,world.time)
    Object.assign(v,{haunt:h,stay:false,until:world.time+max(42,20+hypot(c.position[0]-spot[0],c.position[2]-spot[1])*.8),t:0,spot,marked:false,called:false,gliding:glides(c)});v.seen.push(h);if(v.seen.length>5)v.seen.shift()
    c.visit(glides(c)?{x:spot[0],z:spot[1],orbit:max(2.4+h.r*.5,c.radius*1.25)}:{x:spot[0],z:spot[1]})
  }
  /** It sets out for another one. False when there is no way or no room. */
  join(world:World,c:Creature,to:Creature){
    if(c.passage||c.hold||c.stature.habitat==='sky')return false
    const [x,,z]=to.position,h:Haunt={kind:'open',x,z,r:to.radius,y:world.place.surface(x,z),top:1,yaw:0},spot=this.spot(world,c,h)
    if(spot)this.send(world,c,h,spot)
    return !!spot
  }
  /** Two pets that are to meet set out for each other. False when neither can. */
  bring(world:World,a:Creature,b:Creature){
    const first=this.join(world,a,b),second=this.join(world,b,a)
    return first||second
  }
  /** It leaves for a place away from somebody. False when there is none that is farther away. */
  retreat(world:World,c:Creature,from:Creature){
    if(c.passage||c.hold||c.stature.habitat==='sky')return false
    const next=this.choice(world,c,false,from),[x,,z]=from.position
    if(!next||this.apart(c,...next.spot)||hypot(next.spot[0]-x,next.spot[1]-z)<hypot(c.position[0]-x,c.position[2]-z)+2)return false
    c.pose=undefined;this.send(world,c,next.haunt,next.spot)
    return true
  }
  /** Whether a place is to the liking of a pet. */
  fond(c:Creature,h:Haunt){return typesOf(c.species.name as Slot).some(t=>LIKES[t]?.includes(h.kind))}
  /** The next corner: far from the others, to the liking of the pet, and not where it has just been. */
  private choose(world:World,c:Creature,v:Visit){
    const next=this.choice(world,c)
    if(!next){v.until=world.time+4;return}
    if(this.apart(c,...next.spot)){world.shift(c,...next.spot);v.until=world.time+5;return}
    this.send(world,c,next.haunt,next.spot)
  }
  /** Whether nothing but light leads there: walkers cannot reach an island that floats. */
  apart(c:Creature,x:number,z:number){return c.stature.habitat==='land'&&c.place.isleAt(x,z)!==c.place.isleAt(c.position[0],c.position[2])}
  /** `here`: only inside the picture. */
  choice(world:World,c:Creature,here=false,from?:Creature):{haunt:Haunt;spot:[number,number]}|undefined{
    const v=this.visitOf(c.id,world.time),{company}=world,near=!!world.frame&&(here||company.wanted.has(c.id))
    const likes=typesOf(c.species.name as Slot).flatMap(t=>LIKES[t]??[]),where=(o:Creature)=>{const h=this.visits.get(o.id)?.haunt;return h?[h.x,h.z]:[o.position[0],o.position[2]]},rest=world.creatures.filter(o=>o!==c),others=rest.map(where),close=rest.map(o=>world.bonds.friends(c,o))
    const taken=new Set([...this.visits.values()].map(o=>o.haunt)),rated=this.list.filter(h=>!taken.has(h)&&this.may(c,h)&&(!near||company.within(world,c,h.x,h.z))).map(h=>{
      const alone=min(20,...others.filter((_,i)=>!close[i]).map(([x,z])=>hypot(h.x-x,h.z-z))),far=hypot(h.x-c.position[0],h.z-c.position[2]),i=likes.indexOf(h.kind)
      return {h,score:alone*.75+(i<0?0:7-min(3,i))+(world.roaming?min(far,45)*.16:-max(0,far-14)*.12)-(v.seen.includes(h)?11:0)-(this.apart(c,h.x,h.z)?4:0)+world.bonds.pull(world,c,h,where)-(from?max(0,16-hypot(h.x-from.position[0],h.z-from.position[2]))*2:0)+min(14,(world.time-(this.lonely.get(h)??-40-20*this.random()))*.11)+this.random()*5}
    }).sort((a,b)=>b.score-a.score)
    for(const {h} of rated.slice(0,5)){const spot=this.spot(world,c,h);if(spot&&(!near||company.within(world,c,...spot)))return {haunt:h,spot}}
    // Nothing of note here: some open ground in the picture will do.
    const spot=near?company.clearing(world,c):undefined
    if(spot)return {haunt:{kind:'open',x:spot[0],z:spot[1],r:.6,y:world.place.surface(...spot),top:1,yaw:0},spot}
  }
  update(world:World,dt:number){
    const {vfx,visits}=this,{stage}=world.effects,{time}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye;vfx.magnify=max(1,min(2,world.effects.view.half/8))
    for(const id of visits.keys())if(!world.find(id))visits.delete(id)
    for(const c of world.creatures){
      if(c.passage||c.hold||c.rein){const v=visits.get(c.id);if(v?.called&&v.haunt&&!v.stay&&c.hold){v.until=time+.5;continue}if(v?.haunt){c.visit();v.haunt=undefined;v.stay=false;v.until=time+3}continue}
      this.stroll(world,c,this.visitOf(c.id,time),dt)
    }
    if((this.watch-=dt)<0){this.watch=1;for(const h of this.list)if(world.creatures.some(c=>!c.passage&&hypot(c.position[0]-h.x,c.position[2]-h.z)<7+c.radius))this.lonely.set(h,time)}
    for(const h of this.list){
      const pet=this.guest(world,h),was=this.power.get(h)??0,flash=max(0,(this.flash.get(h)??0)-dt*.4),want=max(pet?1:0,this.busy.has(h)?.34:0,flash)
      this.flash.set(h,flash)
      const p=was+(want-was)*(1-exp(-dt*1.5))
      this.power.set(h,p)
      if(p>.02)this.answer(world,h,p,dt,pet)
    }
    this.busy.clear()
    this.flutter(world,dt);this.sail(world,dt)
  }
  /** For how many more seconds a pet stays at the place it has come to. */
  settled(id:string,time:number){const v=this.visits.get(id);return v?.stay?max(0,v.until-time):0}
  /** It has company, so it stays a little longer. */
  linger(id:string,until:number){const v=this.visits.get(id);if(v?.stay)v.until=max(v.until,min(until,(v.since??0)+LONGEST))}
  private stroll(world:World,c:Creature,v:Visit,dt:number){
    const {time}=world,free=world.social.actors.get(c.id)?.state==='roam'&&!c.focus
    if(!v.haunt){if(free&&time>v.until)this.choose(world,c,v);return}
    if(v.gliding!==glides(c)){
      // It took off or came down on the way: a flyer circles, a walker needs ground to stand on.
      const h=v.haunt,{called,tries}=v,spot=called?this.spot(world,c,h):undefined
      c.visit();c.pose=undefined
      if(spot){this.send(world,c,h,spot);Object.assign(v,{called,tries})}
      else{v.haunt=undefined;v.stay=false;v.until=time+.4}
      return
    }
    const h=v.haunt,[x,,z]=c.position,[sx,sz]=v.spot!,gliding=glides(c),orbit=max(2.4+h.r*.5,c.radius*1.25)
    if(!v.stay){
      // A duel on the way holds it up. It does not give up its journey for that.
      if(!free&&!v.called)v.until+=dt
      if(free&&hypot(x-sx,z-sz)<(gliding?orbit+2.2:.9+.2*c.radius)){
        v.stay=true;v.since=time;v.t=0;v.until=time+11+this.random()*9
        // On a floating island it comes down and has a look around.
        if(gliding&&c.stature.habitat==='both'&&c.place.isleAt(h.x,h.z))c.alight()
        if(!gliding){const [lx,lz]=h.kind==='shore'?[h.x+sin(h.yaw)*4,h.z+cos(h.yaw)*4]:hypot(h.x-sx,h.z-sz)>.8?[h.x,h.z]:[sx+sin(c.yaw),sz+cos(c.yaw)];c.pose={yaw:atan2(lx-sx,lz-sz),tilt:0}}
      }else if((time>v.until||c.lost)&&v.called&&(v.tries=(v.tries??0)+1)<4){
        // The viewer waits for it: something held it up, so it sets out again.
        const {tries}=v,spot=this.spot(world,c,h)
        if(spot){this.send(world,c,h,spot);Object.assign(v,{called:true,tries})}else v.until=time+1
      }else if(time>v.until||c.lost){c.visit();v.haunt=undefined;v.until=time+1+this.random()*2}
      return
    }
    v.t+=dt
    if(c.pose){
      // Drinking and greeting: the whole body leans, slowly, and comes up again.
      const wave=.5-.5*cos(v.t*.9),low=h.kind==='shore'||h.kind==='garden'||h.kind==='shrine'?-.15*wave:h.kind==='ruin'||h.kind==='falls'?.1*wave:-.05*wave
      c.pose.tilt=low
    }
    if(!v.marked&&v.t>2.4){v.marked=true;this.leave(world,h,c)}
    if(time>v.until){c.visit();c.pose=undefined;v.haunt=undefined;v.stay=false;v.until=time+1.5+this.random()*4}
  }
  /** What stays behind for a while: flowers, frost, a scorch, by the nature of the visitor. */
  private leave(world:World,h:Haunt,c:Creature){
    const types=typesOf(c.species.name as Slot),[x,,z]=c.position,r=max(1.6,min(3.6,c.radius*1.5)),has=(t:string)=>(types as readonly string[]).includes(t)
    const trace=has('ice')?'frost':has('fairy')?'bloom':has('dark')?'wither':h.kind==='field'||h.kind==='garden'||h.kind==='tree'?'bloom':has('electric')?'charge':h.kind==='shrine'||h.kind==='crystal'||h.kind==='ruin'?'glow':undefined
    if(trace)world.scars.mark(world,x,z,r,trace,TINT[(types[0] as Kind)]??TINT.dragon)
  }

  /** How a place answers. `p` 0..1 grows with who is there. */
  private answer(world:World,h:Haunt,p:number,dt:number,pet?:Creature){
    const {vfx,random}=this,{time}=world,{spark}=world.effects.stage,often=(n:number)=>random()<n*dt*p
    const kind=pet?typesOf(pet.species.name as Slot)[0]:undefined,tint:Vec3=kind&&kind in TINT?TINT[kind as Kind]:[1,.9,.62],foot:Vec3=[h.x,h.y+.1,h.z],strong=ramp(p,.4,1)
    switch(h.kind){
      case 'hearth':{
        const y=h.y+h.top,cold=kind==='ice',fire:Vec3=cold?[.5,.82,1]:kind==='fire'?[1,.36,.1]:kind==='ghost'||kind==='dark'?[.62,.36,1]:[1,.55,.2],tall=(.35+1.15*strong*(kind==='fire'?1.5:1))*(.92+.08*sin(time*7))
        vfx.pipe([h.x,y+tall,h.z],[h.x,y-.15,h.z],.2+.26*strong,fire,.85*min(1,p*2.5),PIPE.fire+TAPER);vfx.card([h.x,y+.3,h.z],1.1+1.3*strong,fire,.4*p,CARD.glow)
        if(often(9)){const a=random()*6.3;spark([h.x+cos(a)*.2,y+.2,h.z+sin(a)*.2],[cos(a)*.35,1.3+random()*1.2,sin(a)*.35],fire,.07+.05*random(),1.3,.25)}
        break
      }
      case 'shore':{
        const wx=h.x+sin(h.yaw)*1.7,wz=h.z+cos(h.yaw)*1.7,y=world.place.surface(wx,wz)
        if(often(.75))world.ripple([wx+(random()-.5)*.8,y+.06,wz+(random()-.5)*.8],.15,1.1+1.3*strong,.5,1.8)
        if(strong>.3&&often(3))spark([wx,y+.1,wz],[(random()-.5)*.7,1+random(),(random()-.5)*.7],kind==='electric'?[1,.92,.4]:[.8,.96,1],.07,.6,-5)
        if(kind==='water'){for(let i=0;i<4;i++){const a=time*.7+i*PI/2,r=.9+.2*sin(time+i);vfx.ball([wx+cos(a)*r,y+.5+.25*sin(time*1.3+i*2),wz+sin(a)*r],.11,[.45,.8,1],.8*strong,BALL.shell)}}
        break
      }
      case 'falls':{
        if(often(16))spark([h.x+(random()-.5)*2,h.y+.2,h.z+(random()-.5)*2],[(random()-.5)*.8,1.2+random()*1.4,(random()-.5)*.8],[.88,.98,1],.16+.12*random(),1.1,-1.4)
        for(let i=0;i<5;i++)vfx.card([h.x,h.y+.2,h.z],2.1+.16*i,[[1,.4,.4],[1,.8,.35],[.45,1,.55],[.4,.75,1],[.75,.5,1]][i] as Vec3,.3*strong,CARD.ring,{normal:[sin(.72),.12,cos(.72)]})
        break
      }
      case 'field':{
        if(often(5)){const a=random()*6.3,d=h.r*sqrt(random());spark([h.x+cos(a)*d,h.y+.35,h.z+sin(a)*d],[.15,.5+random()*.4,.1],[1,.9,.45],.08,1.7,.05)}
        for(let i=0;i<2;i++){const u=(time*.16+i/2)%1;vfx.card(foot,h.r*(.3+u),[1,.88,.42],.26*strong*sin(u*PI),CARD.ring,{flat:true})}
        break
      }
      case 'garden':{
        const n=3+floor(6*strong)
        for(let i=0;i<n;i++){const u=(time*.11+i/n)%1,a=i*2.4+u*5,d=h.r*(.35+.55*u);vfx.card([h.x+cos(a)*d,h.y+.25+u*2.2,h.z+sin(a)*d],.1,kind==='dark'?[.55,.2,.28]:([[1,.74,.86],[.78,.74,1],[1,.95,.75]] as Vec3[])[i%3],p*sin(u*PI),CARD.blossom,{spin:time+i,seed:i})}
        break
      }
      case 'tree':{
        const n=2+floor(7*strong)
        for(let i=0;i<n;i++){const u=(time*(.09+.02*(i%3))+i*.618)%1,a=i*2.4,d=h.r+.4+.9*((i*.37)%1),y=h.y+h.top*.8*(1-u)+.1;vfx.card([h.x+cos(a+.5*sin(time*.8+i))*d,y,h.z+sin(a+.5*sin(time*.8+i))*d],.11,([[1,.76,.86],[.66,.86,.42],[.95,.82,.42]] as Vec3[])[i%3],p*ramp(u,0,.1)*(1-ramp(u,.9,1)),CARD.blossom,{spin:time*1.3+i,seed:i})}
        break
      }
      case 'shrine':{
        if(!pet&&p<.4)break
        const r=max(1.5,min(4,h.r+1));vfx.card(foot,r,tint,.55*strong,CARD.seal,{flat:true,spin:time*.12});vfx.pipe(foot,add(foot,[0,1,0],4.5),r*.55,mix(tint,[1,1,1],.45),.24*strong,PIPE.column)
        for(let i=0;i<5;i++){const u=(time*.12+i/5)%1,a=i*2.4+time*.15;vfx.card([h.x+cos(a)*r*.7,h.y+u*3.6,h.z+sin(a)*r*.7],.09,[1,.93,.7],strong*sin(u*PI),CARD.glow)}
        break
      }
      case 'crystal':{
        const beat=.6+.4*sin(time*1.6);vfx.card([h.x,h.y+h.r,h.z],h.r*(1.5+.5*beat),pet?tint:[.6,.9,1],.36*p*beat,CARD.glow)
        for(let i=0;i<4;i++){const u=(time*.2+i/4)%1,a=i*1.7;vfx.card([h.x+cos(a)*h.r*.8,h.y+.4+u*2.4,h.z+sin(a)*h.r*.8],.13,pet?tint:[.8,.96,1],p*sin(u*PI),CARD.star,{spin:time+i})}
        if(pet){const c=pet.center;for(let i=0;i<3;i++){const u=(time*.35+i/3)%1;vfx.ball(add(mix([h.x,h.y+h.r,h.z],c,u),[0,1,0],.5*sin(u*PI)),.08,tint,strong*sin(u*PI),BALL.orb)}}
        break
      }
      case 'ice':{
        for(let i=0;i<5;i++){const u=(time*.1+i/5)%1,a=i*2.4;vfx.card([h.x+cos(a)*h.r*.6,h.y+.2+u*2.2,h.z+sin(a)*h.r*.6],.14,[.86,.97,1],p*sin(u*PI),CARD.flake,{spin:time*.5+i})}
        if(kind==='ice'||kind==='dragon')vfx.card(foot,h.r*.8,[.72,.94,1],.3*strong,CARD.flake,{flat:true,spin:time*.05})
        break
      }
      case 'lava':{
        if(often(5)){const a=random()*6.3;spark([h.x+cos(a),h.y+.1,h.z+sin(a)],[(random()-.5)*.4,1.4+random()*1.4,(random()-.5)*.4],[1,.5,.16],.12,1.1,-.6)}
        if(pet)for(let i=0;i<4;i++){const u=(time*.3+i/4)%1,a=i*1.9;vfx.ball(add(mix([h.x+cos(a),h.y,h.z+sin(a)],pet.center,u),[0,1,0],.6*sin(u*PI)),.1,[1,.45,.14],strong*sin(u*PI),BALL.orb)}
        break
      }
      case 'ruin':{
        const n=6,r=max(1.3,h.r*.75)
        for(let i=0;i<n;i++){const a=i/n*PI*2+time*.14;vfx.card([h.x+cos(a)*r,h.y+1.1+.25*sin(time*.9+i),h.z+sin(a)*r],.2,tint,.8*strong,i&1?CARD.hex:CARD.plate,{normal:[cos(a),.1,sin(a)]})}
        vfx.card(foot,r*1.25,tint,.4*strong,CARD.ring,{flat:true})
      }
    }
  }

  private flutter(world:World,dt:number){
    const {random}=this
    for(const [i,f] of this.flutters.entries()){
      if(i%4>=4*world.wayside.density)continue
      const [x,y,z]=f.at,d=hypot(f.to[0]-x,f.to[1]-y,f.to[2]-z)
      f.beat+=dt*(d<.15?5:17)
      if(d<.15){
        if((f.wait-=dt)>0)continue
        // Over the flowers of its bed, or around whoever visits them, but never far away.
        const pet=this.guest(world,f.home),a=random()*6.3,r=pet&&random()<.6?pet.radius+.5:f.home.r*(.2+random()),[cx,cz]=pet&&r>pet.radius?[pet.position[0],pet.position[2]]:[f.home.x,f.home.z],p=cx+cos(a)*r-f.home.x,q=cz+sin(a)*r-f.home.z,near=min(1,(f.home.r+8)/max(.1,hypot(p,q))),u=f.home.x+p*near,v=f.home.z+q*near
        f.to=[u,world.place.surface(u,v)+.45+random()*1.1,v];f.wait=random()*2.2
        continue
      }
      const go=min(d,dt*(.7+.35*sin(f.beat*.21)))/d;f.yaw=atan2(f.to[0]-x,f.to[2]-z)
      f.at=[x+(f.to[0]-x)*go,y+(f.to[1]-y)*go+.012*sin(f.beat*.6),z+(f.to[2]-z)*go]
    }
  }
  private watch=0
  private sail(world:World,dt:number){
    const {random}=this,{place}=world
    for(const b of this.boats){
      b.shown=min(1,b.shown+dt*.8)
      if((b.wait-=dt)>0){b.vx*=exp(-dt);b.vz*=exp(-dt)}
      else if(hypot(b.to[0]-b.x,b.to[1]-b.z)<.8){
        for(let i=0;i<12;i++){
          const a=b.yaw+(random()-.5)*3.4,d=3+random()*9,x=b.x+sin(a)*d,z=b.z+cos(a)*d
          let open=true
          for(let k=1;k<=8&&open;k++)open=afloat(place,b.x+(x-b.x)*k/8,b.z+(z-b.z)*k/8,1)
          if(open){b.to=[x,z];break}
          if(i===11)b.yaw+=1
        }
        b.wait=random()<.4?2+random()*5:0
      }else{
        const dx=b.to[0]-b.x,dz=b.to[1]-b.z,d=hypot(dx,dz),k=1-exp(-dt*.8);b.vx+=(dx/d*.5-b.vx)*k;b.vz+=(dz/d*.5-b.vz)*k
      }
      // Make way for whoever is large.
      for(const c of world.creatures){const u=b.x-c.position[0],v=b.z-c.position[2],l=hypot(u,v)||1,room=c.radius+1.6;if(l<room){b.vx+=u/l*(room-l)*dt*2;b.vz+=v/l*(room-l)*dt*2}}
      const x=b.x+b.vx*dt,z=b.z+b.vz*dt,speed=hypot(b.vx,b.vz)
      if(afloat(place,x,z,.8)){b.x=x;b.z=z}else{b.vx*=-.3;b.vz*=-.3;b.to=[b.x,b.z]}
      if(speed>.06){const want=atan2(b.vx,b.vz);b.yaw+=(((want-b.yaw+PI)%(PI*2)+PI*2)%(PI*2)-PI)*(1-exp(-dt*1.6))}
      if((b.ring-=dt*(.3+speed))<0){b.ring=.6;world.ripple([b.x-sin(b.yaw)*.5,place.surface(b.x,b.z)+.05,b.z-cos(b.yaw)*.5],.2,.9,.34,2)}
      this.vfx.card([b.x+sin(b.yaw)*.62,place.surface(b.x,b.z)+.62,b.z+cos(b.yaw)*.62],.45,[1,.76,.38],.5*b.shown,CARD.glow)
    }
  }
}
/** Open and level water, away from the edges of falls and weirs. */
const afloat=(place:Place,x:number,z:number,r:number)=>{if(!place.wet(x,z)||hypot(x,z)>place.radius*.9)return false;const y=place.surface(x,z);for(let k=0;k<8;k++)for(const d of [r,r+.7]){const u=x+cos(k*PI/4)*d,v=z+sin(k*PI/4)*d;if(!place.wet(u,v)||abs(place.surface(u,v)-y)>.08)return false}return place.obstacles.every(o=>o.aloft||hypot(o.x-x,o.z-z)>o.r+r*.8)}
/** Whether it is in the air or the water, where it cannot stand still. */
const glides=(c:Creature)=>c.stature.habitat!=='hover'&&(c.centered||c.air>.5)
