import {personality} from './world-touch'
export type Position={x:number;y:number;z:number}
export type SocialActor=Position&{id:string;name:string;radius:number;state:'roam'|'greet'|'play'|'charge'|'recover';until:number;next:number;target?:string;reaction:number;facing:number}
export type Spell=Position&{id:number;owner:string;kind:string;pattern?:'orb'|'bolt'|'wave';from:Position;to:Position;age:number;duration:number;radius:number}
export type WorldBurst=Position&{kind:string;age:number}
const distance=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const WORLD_COLORS:Record<string,string>={water:'#8feeff',fire:'#ff9b63',wind:'#a4ffd5',psychic:'#dfafff',light:'#fff3a4',electric:'#aff8ff',ice:'#b4dcff',leaf:'#b0f29a',shadow:'#b996ed',steam:'#c0d9dc',merge:'#fff8de',burst:'#ffe4c6'}
function segmentDistance(point:Position,a:Position,b:Position):number{
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=dx*dx+dy*dy+dz*dz,t=length?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy+(point.z-a.z)*dz)/length)):0
 return distance(point,{x:a.x+dx*t,y:a.y+dy*t,z:a.z+dz*t})
}
export function clashKind(a:string,b:string):string {return a===b?'merge':(a==='water'&&b==='fire'||a==='fire'&&b==='water')?'steam':'burst'}
/** Swept collision in relative space catches projectiles crossing between ticks. */
export function spellsMeet(a:Spell,b:Spell,oldA:Position,oldB:Position):boolean {
 return segmentDistance({x:0,y:0,z:0},{x:oldA.x-oldB.x,y:oldA.y-oldB.y,z:oldA.z-oldB.z},{x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})<=a.radius+b.radius
}
/** Independent cooldowns and physical effects, shared by Arena and desktop. */
export class SocialWorld {
 clock=0
 actors=new Map<string,SocialActor>()
 suspended=new Set<string>()
 spells:Spell[]=[]
 bursts:WorldBurst[]=[]
 interactions=0
 clashes=0
 private serial=0
 constructor(private random:()=>number=Math.random,public range=180){}
 sync(bodies:{id:string;name:string;x:number;y:number;z?:number;radius?:number}[]):void {
  const ids=new Set(bodies.map(b=>b.id));for(const id of this.actors.keys())if(!ids.has(id))this.actors.delete(id)
  for(const b of bodies){const current=this.actors.get(b.id);if(current){current.x=b.x;current.y=b.y;current.z=b.z??0}else this.actors.set(b.id,{...b,z:b.z??0,radius:b.radius??8,state:'roam',until:0,next:this.clock+1000+this.random()*2500,reaction:0,facing:0})}
  this.spells=this.spells.filter(s=>ids.has(s.owner))
 }
 touch(id:string):void {const a=this.actors.get(id);if(a){a.state='greet';a.until=this.clock+1200;a.reaction=1;this.bursts.push({...a,kind:personality(a.name),age:0});this.bursts=this.bursts.slice(-48)}}
 cast(owner:string,target:string,kind?:string):void {
  const a=this.actors.get(owner),b=this.actors.get(target);if(!a||!b||a===b||this.spells.length>=32)return
  const element=kind??personality(a.name),from={x:a.x,y:a.y,z:a.z},to={x:b.x,y:b.y,z:b.z}
  const pattern=(['orb','bolt','wave'] as const)[Math.min(2,Math.floor(this.random()*3))]
  a.facing=Math.atan2(b.y-a.y,b.x-a.x);a.state='recover';a.until=this.clock+800
  this.spells.push({...from,id:++this.serial,owner,kind:element,pattern,from,to,age:0,duration:Math.max(400,distance(from,to)*(pattern==='bolt'?4:7)),radius:pattern==='wave'?9:5})
 }
 advance(ms:number):void {
  const dt=Math.max(0,Math.min(50,ms));this.clock+=dt
  for(const a of this.actors.values()){
   a.reaction=Math.max(0,a.reaction-dt/1500)
   if(this.suspended.has(a.id))continue
   if(a.state==='charge'&&this.clock>=a.until){if(a.target&&this.actors.has(a.target))this.cast(a.id,a.target);else {a.state='roam';a.target=undefined}}
   else if(a.state!=='roam'&&this.clock>=a.until)a.state='roam'
   if(this.suspended.has(a.id)||a.state!=='roam'||this.clock<a.next)continue
   a.next=this.clock+3500+this.random()*6000
   const candidates=[...this.actors.values()].filter(b=>b.id!==a.id&&!this.suspended.has(b.id)&&distance(a,b)<this.range)
   if(!candidates.length)continue
   const b=candidates[Math.min(candidates.length-1,Math.floor(this.random()*candidates.length))];a.target=b.id;a.facing=Math.atan2(b.y-a.y,b.x-a.x)
   const choice=this.random();a.state=choice<.3?'greet':choice<.6?'play':'charge';a.until=this.clock+(a.state==='charge'?700:1600);this.interactions++
   if(a.state!=='charge'){a.reaction=b.reaction=1;this.bursts.push({...a,kind:personality(a.name),age:0})}
  }
  const previous=new Map<number,Position>(),removed=new Set<number>()
  for(const s of this.spells){previous.set(s.id,{x:s.x,y:s.y,z:s.z});s.age+=dt;const p=Math.min(1,s.age/s.duration);s.x=s.from.x+(s.to.x-s.from.x)*p;s.y=s.from.y+(s.to.y-s.from.y)*p;s.z=s.from.z+(s.to.z-s.from.z)*p}
  for(let i=0;i<this.spells.length;i++)for(let j=i+1;j<this.spells.length;j++){
   const a=this.spells[i],b=this.spells[j];if(a.owner===b.owner||removed.has(a.id)||removed.has(b.id))continue
   if(spellsMeet(a,b,previous.get(a.id)!,previous.get(b.id)!)){removed.add(a.id);removed.add(b.id);this.clashes++;this.bursts.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,kind:clashKind(a.kind,b.kind),age:0})}
  }
  for(const s of this.spells){if(removed.has(s.id))continue;const old=previous.get(s.id)!
   for(const a of this.actors.values()){if(a.id===s.owner)continue;if(segmentDistance(a,old,s)<=a.radius+s.radius){a.reaction=1;a.state='recover';a.until=this.clock+700;removed.add(s.id);this.bursts.push({...s,kind:s.kind,age:0});break}}
   if(s.age>=s.duration){removed.add(s.id);this.bursts.push({...s,kind:s.kind,age:0})}
  }
  this.spells=this.spells.filter(s=>!removed.has(s.id));for(const b of this.bursts)b.age+=dt;this.bursts=this.bursts.filter(b=>b.age<1000).slice(-48)
 }
}
