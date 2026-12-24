import {recoverMs} from './strike-motion'
import {TeamClash,type Recoil} from './team-clash'
import {personality} from './world-touch'
export type Position={x:number;y:number;z:number}
export type SocialActor=Position&{guardUntil?:number;portalUntil?:number;counter?:boolean;dueling?:boolean;casts?:number;id:string;name:string;radius:number;state:'roam'|'greet'|'play'|'charge'|'recover';until:number;next:number;target?:string;reaction:number;facing:number}
export type Spell=Position&{redirected?:boolean;aim?:string;staged?:boolean;power?:number;strength?:number;moveIndex?:number;caster?:string;id:number;owner:string;kind:string;pattern?:'orb'|'bolt'|'wave';from:Position;to:Position;age:number;duration:number;radius:number}
export type WorldBurst=Position&{from?:Position;redirected?:boolean;owner?:string;staged?:boolean;collision?:[Spell,Spell];moveIndex?:number;caster?:string;kind:string;age:number}
const distance=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const WORLD_COLORS:Record<string,string>={water:'#8feeff',fire:'#ff9b63',wind:'#a4ffd5',psychic:'#dfafff',light:'#fff3a4',electric:'#aff8ff',ice:'#b4dcff',leaf:'#b0f29a',shadow:'#b996ed',steam:'#c0d9dc',merge:'#fff8de',burst:'#ffe4c6'}
function segmentDistance(point:Position,a:Position,b:Position):number{
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=dx*dx+dy*dy+dz*dz,t=length?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy+(point.z-a.z)*dz)/length)):0
 return distance(point,{x:a.x+dx*t,y:a.y+dy*t,z:a.z+dz*t})
}
export function clashKind(a:string,b:string):string {return a===b?'merge':(a==='water'&&b==='fire'||a==='fire'&&b==='water')?'steam':'burst'}
/** Swept collision in relative space catches projectiles crossing between ticks. */
export function firstContact(a:Spell,b:Spell,oldA:Position,oldB:Position):Position|undefined {
 const dx=oldA.x-oldB.x,dy=oldA.y-oldB.y,dz=oldA.z-oldB.z
 const vx=a.x-b.x-dx,vy=a.y-b.y-dy,vz=a.z-b.z-dz
 const radius=a.radius+b.radius
 const gap=dx*dx+dy*dy+dz*dz-radius*radius
 const speed=vx*vx+vy*vy+vz*vz,approach=dx*vx+dy*vy+dz*vz
 const discriminant=approach*approach-speed*gap
 if(gap>0&&(!speed||approach>=0||discriminant<0))return
 const f=gap<=0?0:gap/(-approach+Math.sqrt(discriminant))
 if(f>1)return
 const axis=(k:keyof Position)=>{
   const x=oldA[k]+(a[k]-oldA[k])*f,y=oldB[k]+(b[k]-oldB[k])*f
   return x+(y-x)*(radius?a.radius/radius:.5)
 }
 return {x:axis('x'),y:axis('y'),z:axis('z')}
}
export function spellsMeet(a:Spell,b:Spell,oldA:Position,oldB:Position):boolean {
 return !!firstContact(a,b,oldA,oldB)
}
/** Independent cooldowns and physical effects, shared by Arena and desktop. */
export class SocialWorld {
 canCounter?:(actor:SocialActor)=>boolean
 resolveMove?:(actor:SocialActor)=>{contact?:boolean;name?:string;flight?:number;form:string;index:number;kind?:string;support:boolean;self:boolean;recharge:boolean;strength:number;power?:number}
 /** Mythical pets keep their dignity: they never play, and now and then they roar. */
 solemn=false
 clock=0
 actors=new Map<string,SocialActor>()
 suspended=new Set<string>()
 spells:Spell[]=[]
 bursts:WorldBurst[]=[]
 interactions=0
 clashes=0
 camera?:{actor:(p:Position)=>{x:number,y:number}}
 arenaWidth=640
 contest?:TeamClash
 readonly recoils=new Map<string,Recoil>()
 teamHits=0
 private advanceContest(dt:number){
   const b=this.contest
   if(!b||!this.resolveMove)return
   if(b.tick(this.clock,dt,this.actors,this.suspended,this.resolveMove,this.arenaWidth,this.camera))return
   this.contest=undefined
   if(b.teams.some(t=>!t.length))return
   if(b.leader===undefined){
     this.bursts.push({...b.point,kind:b.kind,age:0})
     return
   }
   const winners=b.teams[b.leader],losers=b.teams[1-b.leader]
   this.teamHits++
   for(const m of losers){
     const a=this.actors.get(m.owner)!
     a.reaction=1;a.until=this.clock+1180;a.next=a.until+600
     this.recoils.set(m.owner,{kind:winners[0].kind,from:b.point,start:this.clock,force:38+Math.min(3,winners.length-losers.length)*13})
     this.bursts.push({...m.from,kind:'burst',age:0})
   }
 }
 private serial=0
 constructor(private random:()=>number=Math.random,public range=180){}
 sync(bodies:{id:string;name:string;x:number;y:number;z?:number;radius?:number}[]):void {
  const ids=new Set(bodies.map(b=>b.id));for(const id of this.actors.keys())if(!ids.has(id))this.actors.delete(id)
  for(const b of bodies){const current=this.actors.get(b.id);if(current){current.x=b.x;current.y=b.y;current.z=b.z??0}else this.actors.set(b.id,{...b,z:b.z??0,radius:b.radius??8,state:'roam',until:0,next:this.clock+1000+this.random()*2500,reaction:0,facing:0})}
  this.spells=this.spells.filter(s=>ids.has(s.owner))
  for(const id of this.recoils.keys())if(!ids.has(id))this.recoils.delete(id)
 }
 touch(id:string):void {const a=this.actors.get(id);if(a){a.state='greet';a.until=this.clock+1200;a.reaction=1;this.bursts.push({...a,kind:personality(a.name),age:0});this.bursts=this.bursts.slice(-48)}}
 cast(owner:string,target:string,kind?:string):void {
  const a=this.actors.get(owner),b=this.actors.get(target);if(!a||!b||a===b||this.spells.length>=32)return
  const selected=this.resolveMove?.(a)
  const dueling=a.dueling&&!selected?.contact;a.dueling=false
  const element=kind??selected?.kind??personality(a.name),from={x:a.x,y:a.y,z:a.z},to={x:b.x,y:b.y,z:b.z}
  const pattern=(['orb','bolt','wave'] as const)[Math.min(2,Math.floor(this.random()*3))]
  a.facing=Math.atan2(b.y-a.y,b.x-a.x);a.state='recover';a.until=this.clock+800
  const moveIndex=selected?.index??a.casts??0,caster=selected?.form??a.name
  a.casts=(a.casts??0)+1
  if(selected?.recharge)a.until+=1200
  if(selected?.name==='Wide Guard')a.guardUntil=this.clock+4500
  if(caster==='hoopa-unbound'&&selected?.name==='Hyperspace Fury')a.portalUntil=this.clock+3800
  if(selected?.support){
    this.bursts.push({...(selected.self?from:to),moveIndex,caster,kind:element,age:0})
    return
  }
  const strength=selected?.strength??1
  if(!strength){this.bursts.push({...from,kind:'steam',age:0});return}
  const power=Math.sqrt(Math.max(.25,(selected?.power||80)*strength/80))
  const flight=dueling?0:selected?.flight??0
  const staged=flight>0
  const duration=staged?flight:dueling?Math.max(650,Math.min(1900,distance(from,to)*5.6))/(.78+.22*power):Math.max(400,distance(from,to)*(pattern==='bolt'?4:7))
  if(staged)a.until=Math.max(a.until,this.clock+duration+(selected?.contact?recoverMs:0))
  if(selected?.form==='regigigas')a.until=Math.max(a.until,this.clock+duration+510)
  this.spells.push({...from,staged,aim:selected&&!dueling?target:undefined,power,moveIndex,caster,strength,id:++this.serial,owner,kind:element,pattern,from,to,age:0,duration,radius:dueling?5+power*3:(pattern==='wave'?9:5)*strength})
 }
 advance(ms:number):void {
  const dt=Math.max(0,Math.min(50,ms));this.clock+=dt
  for(const a of this.actors.values()){
   a.reaction=Math.max(0,a.reaction-dt/1500)
   if(this.suspended.has(a.id))continue
   if(a.state==='charge'&&this.clock>=a.until){if(a.target&&this.actors.has(a.target))this.cast(a.id,a.target);else {a.state='roam';a.target=undefined;a.counter=false}}
   else if(a.state!=='roam'&&this.clock>=a.until)a.state='roam'
   if(this.suspended.has(a.id)||a.state!=='roam'||this.clock<a.next)continue
   if(this.contest)continue
   if(this.resolveMove&&this.spells.length+[...this.actors.values()].filter(p=>p.state==='charge').length>=2){
     a.next=this.clock+500+this.random()*1200
     continue
   }
   a.next=this.clock+3500+this.random()*6000
   const candidates=[...this.actors.values()].filter(b=>b.id!==a.id&&!this.suspended.has(b.id)&&distance(a,b)<this.range)
   if(!candidates.length)continue
   const others=this.resolveMove?candidates.filter(b=>b.id!==a.target):[]
   const pool=others.length?others:candidates
   const b=pool[Math.min(pool.length-1,Math.floor(this.random()*pool.length))];a.target=b.id;a.facing=Math.atan2(b.y-a.y,b.x-a.x)
   const choice=this.random(),social=this.solemn?.24:this.resolveMove?.38:.6
   a.state=choice<social/2?'greet':choice<social&&!this.solemn?'play':'charge';a.until=this.clock+(a.state==='charge'?700:1600);this.interactions++
   a.dueling=false
   if(this.resolveMove&&a.state==='charge'&&b.state==='roam'&&!this.spells.length&&
      ![...this.actors.values()].some(p=>p!==a&&p.state==='charge')&&
      Math.hypot(a.x-a.y-b.x+b.y,(a.x+a.y-b.x-b.y)*.38-a.z+b.z)>90&&this.random()<.64){
     a.dueling=b.dueling=true
     b.target=a.id;b.facing=Math.atan2(a.y-b.y,a.x-b.x)
     b.state='charge';b.until=a.until;b.next=this.clock+3700+this.random()*5000
   }
   if(a.state!=='charge'){a.reaction=1;if(!this.solemn)b.reaction=1;this.bursts.push({...a,kind:personality(a.name),age:0})}
  }
  this.advanceContest(dt)
  const previous=new Map<number,Position>(),removed=new Set<number>()
  for(const s of this.spells){previous.set(s.id,{x:s.x,y:s.y,z:s.z})
    const aim=s.aim&&!this.suspended.has(s.aim)?this.actors.get(s.aim):undefined
    if(aim){
      s.to.x=aim.x;s.to.y=aim.y;s.to.z=aim.z
    }
    s.age+=dt;const p=Math.min(1,s.age/s.duration);s.x=s.from.x+(s.to.x-s.from.x)*p;s.y=s.from.y+(s.to.y-s.from.y)*p;s.z=s.from.z+(s.to.z-s.from.z)*p}
  for(let i=0;i<this.spells.length;i++)for(let j=i+1;j<this.spells.length;j++){
   const a=this.spells[i],b=this.spells[j];if(a.staged||b.staged||a.owner===b.owner||removed.has(a.id)||removed.has(b.id))continue
   const contact=firstContact(a,b,previous.get(a.id)!,previous.get(b.id)!)
   if(contact){
     removed.add(a.id);removed.add(b.id);this.clashes++
     if(this.resolveMove&&!this.contest){
       this.contest=new TeamClash(contact,[a,b],clashKind(a.kind,b.kind),this.clock,this.random)
       this.advanceContest(0)
     }else this.bursts.push({...contact,collision:[a,b],kind:clashKind(a.kind,b.kind),age:0})
     for(const s of [a,b]){
       const actor=this.actors.get(s.owner)
       if(actor&&actor.state==='recover')actor.until=Math.max(actor.until,this.clock+560)
     }
   }
  }
  const reflected:Spell[]=[]
  for(const s of this.spells){if(removed.has(s.id))continue;const old=previous.get(s.id)!
   for(const a of this.actors.values()){
     if(s.staged&&(s.age<s.duration||a.id!==s.aim))continue
     if(a.id===s.owner||this.suspended.has(a.id)||segmentDistance(a,old,s)>a.radius+s.radius)continue
     const source=this.actors.get(s.owner)
     if(!s.redirected&&source&&(a.portalUntil??0)>this.clock){
       a.portalUntil=0
       const exit={x:a.x,y:a.y,z:a.z}
       this.bursts.push({...exit,kind:'shadow',age:0})
       // Queue a fresh flight after collision checks. Never reflect it twice.
       reflected.push({...s,...exit,from:exit,to:{x:source.x,y:source.y,z:source.z},aim:s.owner,
         id:++this.serial,owner:a.id,age:0,redirected:true,staged:true,duration:640})
       removed.add(s.id);break
     }
     if((a.guardUntil??0)>this.clock){
       a.guardUntil=0
       this.bursts.push({x:a.x,y:a.y,z:a.z,kind:'light',age:0})
       if(source&&this.canCounter?.(a)&&!this.contest?.members.some(m=>m.owner===a.id)){
         a.target=source.id;a.counter=true;a.state='charge';a.dueling=false;a.until=this.clock+380
         a.facing=Math.atan2(source.y-a.y,source.x-a.x)
       }
       removed.add(s.id);break
     }
     a.facing=Math.atan2(s.from.y-a.y,s.from.x-a.x)
     a.reaction=1;a.state='recover'
     const defense=this.resolveMove&&a.name==='zamazenta-crowned'?1.3:1
     a.until=this.clock+700*(s.strength??1)/defense
     if(this.resolveMove&&!this.contest?.members.some(m=>m.owner===a.id)){
       const force=Math.max(13,Math.min(36,23*(s.power??1)/defense))
       this.recoils.set(a.id,{kind:s.kind,from:s.from,start:this.clock,force:force*(s.kind==='water'?1.5:s.kind==='fighting'?1.3:1)})
       a.until=Math.max(a.until,this.clock+540)
       a.dueling=false
     }
     removed.add(s.id);this.bursts.push({...s,x:a.x,y:a.y,z:a.z,kind:s.kind,age:0});break
   }
   if(!removed.has(s.id)&&s.age>=s.duration){removed.add(s.id);this.bursts.push({...s,kind:s.kind,age:0})}
  }
  this.spells=this.spells.filter(s=>!removed.has(s.id)).concat(reflected);for(const b of this.bursts)b.age+=dt;this.bursts=this.bursts.filter(b=>b.age<1000).slice(-48)
 }
}
