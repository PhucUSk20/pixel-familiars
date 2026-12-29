import type {RuinKind} from './choices'
import type {Attribute,Vec3} from './gl'
import {OPENING,smooth} from './place'
import {sigil} from './sigils'
import {powerOf} from './seal-powers'
import {masterOf,type Force} from './influence'
import {CARD,PIPE,TAPER,Vfx,add,cross,gap,mix,unit} from './vfx'
import {GOLD,TAU,WHITE,Wonder,bell,clamp,fract,roll} from './wonder'
import type {Creature,World} from './world'

const {sin,cos,PI,max,min,hypot,acos,abs,floor}=Math

// ---- Turning ----
export type Quat=[number,number,number,number]
export const STILL:Quat=[0,0,0,1]
export const about=([x,y,z]:Vec3,a:number):Quat=>{const s=sin(a/2);return [x*s,y*s,z*s,cos(a/2)]}
/** First `b`, then `a`. */
export const after=([a,b,c,d]:Quat,[x,y,z,w]:Quat):Quat=>[d*x+a*w+b*z-c*y,d*y-a*z+b*w+c*x,d*z+a*y-b*x+c*w,d*w-a*x-b*y-c*z]
export const turned=([a,b,c,d]:Quat,v:Vec3):Vec3=>{const t=add(cross([a,b,c],v),v,d),u=cross([a,b,c],t);return add(v,u,2)}
/** The shortest way from one direction to another. */
export const between=(a:Vec3,b:Vec3):Quat=>{
  const d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  if(d<-.9999)return about(unit(cross(abs(a[1])>.9?[1,0,0]:[0,1,0],a)),PI)
  return about(unit(cross(a,b),[0,1,0]),acos(min(1,d)))
}

/** Where the last two ruins of a world stood in the picture. */
const STOOD=new WeakMap<World,[number,number][]>()
/** A ruin is made of at most so many stones that move by themselves, and of so many links of chain. */
export const PARTS=48,LINKS=300
export type Pose={turn?:Quat;size?:number;/** How much of it is there. The rest is light. */shown?:number;/** How much it glows. */heat?:number;/** How far it has grown. */grow?:number;sway?:number}
export type Body={count:number;attributes:Attribute[]}
/** Seconds that the emblem of a legend needs to the ruin. */
export const SENDS=1.7

/**
 * One building of a lost age. It hangs in the air or stands in the lake, and nothing of the map changes for it.
 * Each kind knows its own story; here is what they share: the stones, the chains, the light, and the pets that take part.
 */
export abstract class Ruin extends Wonder{
  abstract readonly kind:RuinKind
  /** The place that everything is measured from, and the way it faces. */
  at:Vec3=[0,0,0]
  yaw=OPENING
  /** For each stone: place and size, turn, and what is shown of it. */
  readonly poses=new Float32Array(PARTS*12)
  /** For each link of chain the same. */
  readonly spots=new Float32Array(LINKS*4)
  readonly turns=new Float32Array(LINKS*4)
  readonly states=new Float32Array(LINKS*4)
  linked=0
  /** The colour in which its stones appear and go. */
  light:Vec3=GOLD
  /** The highest points, so the camera can make room. */
  tops:Vec3[]=[]
  constructor(world:World){super();this.yaw=world.frame?.yaw??OPENING}
  /**
   * Take a place of its own, as far as may be from where the last ones stood in the picture. `spots` are seen from the viewer:
   * to the side, up, and towards them, from the middle of the map. They move inwards until `reach`, half the width of the ruin, fits.
   * `lakes` are fixed places on the map. `low` is how far it hangs down, so no hill touches it.
   */
  protected settle(world:World,reach:number,low:number,spots:readonly Vec3[],lakes:readonly (readonly [x:number,y:number,z:number])[]=[]){
    const {place}=world,room=max(0,this.room(world)-reach*.92),s=sin(this.yaw),c=cos(this.yaw),all:Vec3[]=[]
    this.at=[0,0,0]
    for(const [u,y,v] of spots){
      const p=this.point(max(-room,min(room,u)),y,v);let ground=-99
      for(let i=0;i<13;i++){const a=i*TAU/12,r=i?reach*.6:0,x=p[0]+cos(a)*r,z=p[2]+sin(a)*r;if(hypot(x,z)<place.rim(Math.atan2(z,x)))ground=max(ground,place.surface(x,z))}
      all.push([p[0],max(y,ground+low),p[2]])
    }
    const seen=([x,y,z]:Vec3):[number,number]=>[x*c-z*s,y*.866-(x*s+z*c)*.5],wet=lakes.map(l=>[...l] as Vec3),near=wet.filter(l=>abs(seen(l)[0])<=room+2.5);all.push(...near.length||spots.length?near:wet.slice(0,1))
    const last=STOOD.get(world)??[],far=all.map(p=>{const [u,w]=seen(p);return last.length?min(...last.map(([a,b],i)=>hypot(u-a,w-b)*(i?1.5:1))):1}),best=max(...far),good=all.filter((_,i)=>far[i]>=best*.72)
    this.at=good[floor(world.random()*good.length)];STOOD.set(world,[seen(this.at),...last].slice(0,2))
  }
  /** Its stones. Every one is built around its own middle. */
  abstract body():Body
  update(world:World,dt:number){this.linked=0;super.update(world,dt)}
  /** Everybody is free again. */
  finish(world:World){for(const id of [...this.guests.keys()])this.release(world,id)}

  // ---- Places and stones ----
  /** To the side, up, and towards whoever it faces. */
  point(u:number,y:number,v=0):Vec3{const s=sin(this.yaw),c=cos(this.yaw);return [this.at[0]+u*c+v*s,this.at[1]+y,this.at[2]-u*s+v*c]}
  /** A direction in the same frame. */
  way(u:number,y:number,v=0):Vec3{const s=sin(this.yaw),c=cos(this.yaw);return [u*c+v*s,y,-u*s+v*c]}
  protected set(part:number,at:Vec3,{turn=STILL,size=1,shown=1,heat=0,grow=1,sway=0}:Pose={}){this.stone(part,this.point(...at),after(about([0,1,0],this.yaw),turn),size,shown,heat,grow,sway)}
  /** The same in the frame of the map. */
  protected stone(part:number,at:Vec3,turn:Quat,size=1,shown=1,heat=0,grow=1,sway=0){this.poses.set([...at,size,...turn,shown,heat,grow,sway],part*12)}
  /** One link of a chain. */
  protected link(at:Vec3,turn:Quat,size:number,shown:number,heat:number){
    if(this.linked>=LINKS)return
    const i=this.linked++*4;this.spots.set([...at,size],i);this.turns.set(turn,i);this.states.set([shown,heat,0,0],i)
  }
  /** A chain through these points. */
  protected chain(points:readonly Vec3[],size:number,shown:number,heat:(i:number)=>number){
    for(let i=0;i+1<points.length;i++){
      const a=points[i],b=points[i+1],d=unit(add(b,a,-1))
      this.link(mix(a,b,.5),after(between([0,1,0],d),about([0,1,0],i%2?PI/2:0)),size*max(.4,gap(a,b)/LINK),shown,heat(i))
    }
  }

  // ---- What the legends do to it ----
  /** The powers that work on it: whose they are, since when, and how much of them shows. */
  readonly powers=new Map<Force,{id:string;from:number;q:number}>()
  /** How much of a power shows, 0..1. */
  power(force:Force){return this.powers.get(force)?.q??0}
  /**
   * From the second `at` on, whoever has this power on the map sends its emblem, and then the stone answers.
   * True once, when it does. `until`: when the power leaves it again.
   */
  protected answer(world:World,force:Force,at:number,dt:number,say:(name:string)=>string,until=1e9){
    let p=this.powers.get(force)
    if(!p){
      const pet=this.leaving||this.t<at||this.t>at+5||this.going?undefined:masterOf(world,force);if(!pet)return false
      this.powers.set(force,p={id:pet.id,from:this.t,q:0})
    }
    const pet=world.find(p.id),on=this.t>p.from+SENDS&&this.t<until&&!this.leaving
    p.q+=((on?1:0)-p.q)*(1-Math.exp(-dt*1.5));if(p.q<.004&&!on)p.q=0
    if(!pet||!this.once('answers '+force,p.from+SENDS)||this.leaving)return false
    this.line=say(pet.name);this.sound('ward',.55,force.length%5);return true
  }
  /** The emblems on their way to it. */
  protected sent(world:World,to:(force:Force)=>Vec3){
    for(const [force,p] of this.powers){const pet=world.find(p.id),q=(this.t-p.from)/SENDS;if(!pet||q>1.4)continue
      this.emblem(pet,to(force),q,1.5,7);const hit=(q-1)/.4;if(hit>0){const at=to(force),{tone}=powerOf(pet);this.vfx.card(at,2+9*hit,tone,1-hit,CARD.wave);this.vfx.card(at,5*(1-hit),WHITE,1-hit,CARD.star,{spin:hit})}}
  }

  // ---- Pets that take part ----
  /** Those that it has lifted, how far they are from the ground, 0..1, and where they are going. */
  protected readonly guests=new Map<string,{q:number;want:number;to:Vec3}>()
  /** Whether a pet may be lifted now. */
  protected free(world:World,pet:Creature|undefined):pet is Creature{return !!pet&&world.idle(pet)&&!pet.hold&&!pet.rein&&!world.social.suspended.has(pet.id)}
  protected take(world:World,pet:Creature,to:Vec3){pet.hold=true;pet.aura=undefined;world.social.suspended.add(pet.id);this.guests.set(pet.id,{q:0,want:1,to})}
  protected release(world:World,id:string){
    this.guests.delete(id);const pet=world.find(id);world.social.suspended.delete(id)
    if(pet){pet.hold=false;pet.lunge=[0,0,0]}
  }
  /** Carry them there and back. A pet keeps its size and its place on the map all the time. */
  protected carry(world:World,dt:number){
    for(const [id,g] of this.guests){
      const pet=world.find(id);if(!pet){this.guests.delete(id);world.social.suspended.delete(id);continue}
      g.q=max(0,min(1,g.q+(g.want?dt:-dt)/2.4))
      if(!g.want&&g.q<=0){this.release(world,id);continue}
      const e=smooth(0,1,g.q),[x,y,z]=pet.position
      pet.lunge=[(g.to[0]-x)*e,(g.to[1]+(pet.centered?pet.height*.55+.2:0)-y)*e+sin(e*PI)*4,(g.to[2]-z)*e]
      const off=Math.atan2(sin(this.yaw-pet.yaw),cos(this.yaw-pet.yaw));if(g.want)pet.yaw+=off*min(1,dt*1.6)
    }
  }
  /** The emblem of a pet on its way through the air, with light behind it. `q` 0..1. */
  protected emblem(pet:Creature,to:Vec3,q:number,r=1.1,high=6){
    if(q<=0||q>=1)return
    const {tone}=powerOf(pet),{center}=pet,p=(k:number):Vec3=>{const e=k*k*(3-2*k),at=mix(center,to,e);at[1]+=sin(PI*e)*high;return at},a=bell(q*.94+.03)
    for(let i=0;i<9;i++){const k=q-i*.022,l=q-(i+1)*.022;if(l>0)this.vfx.pipe(p(l),p(k),.14*(1-i/9),tone,.8*a*(1-i/9),PIPE.streak+(i===8?TAPER:0),i)}
    const at=p(q);this.vfx.card(at,r*2,tone,.5,CARD.glow);this.vfx.card(at,r,mix(tone,WHITE,.35),1,CARD.sigil,{seed:sigil(pet.id),t:1})
  }
  /** Half the width of the picture of the whole map, in world units. */
  protected room(world:World){const f=world.frame;return f?min(51,33*f.half/max(.1,f.tall)):40}
}
/** How long a link of size 1 reaches. */
export const LINK=.62
/** The points of a chain that hangs between two others. */
export const hang=(a:Vec3,b:Vec3,links:number,sag=0):Vec3[]=>Array.from({length:links+1},(_,i)=>{const k=i/links,p=mix(a,b,k);p[1]-=sin(k*PI)*sag;return p})
export const links=(a:Vec3,b:Vec3,size:number)=>max(2,Math.round(gap(a,b)/(LINK*size)))
export {add,cross,gap,mix,unit,hypot}
export {GOLD,TAU,WHITE,bell,clamp,fract,roll,span} from './wonder'
