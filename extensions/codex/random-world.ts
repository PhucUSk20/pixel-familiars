import {drawTrail} from './strike-art'
import {pose,path,comboKick,recoverMs} from './strike-motion'
import {reaction,flinch} from './impact-reactions'
import {barrier} from './lore-art'
import {withPlate} from './judgment'
import {drawHeldBlade} from './combat-art'
import {spriteScaleX} from './skill-stage'
import {blessing} from './signature-art'
import {returnPose,stellarOrbit} from './combat-art'
import {flightTime} from './legend-art'
import {castPose} from './skill-stage'
import {SkillChoices} from './skill-choices'
import {titanPose} from './regigigas-skills'
import {visitorAura} from './visitor-aura'
import {drawContest} from './team-clash'
import {clashLight} from './clash-light'
import {SocialWorld,WORLD_COLORS,type Position} from './social-world'
import { drawOriginChange, islandOriginFrame, type OriginAtlases } from './origin-trio'
import type { LanternValley } from './lantern-valley'
import { Shrine, islandPoint } from './shrine'
import { islandMoves, islandPose, impact } from './island-skills'
import { orb, stroke, lerp, ring } from './free-skills'
import {beatWings,destination,habitat} from './garden-motion'
import {WorldTouch} from './world-touch'
import { drawWindup, lightCastFrame } from './cast-sprites'
import { MoveRotation } from './arena-repertoire'
import { ArenaField } from './arena-field'
import type { SocialActor } from './social-world'
const families=[
  ['calyrex-ice-rider','calyrex-shadow-rider'],
  ['mega-mewtwo-x','mega-mewtwo-y'],
  ['deoxys-normal','deoxys-attack','deoxys-speed','deoxys-defense'],
  ['kyurem','kyurem-white','kyurem-black'],
  ['necrozma-normal','necrozma-dawn','necrozma-dusk','necrozma-ultra'],
  ['eternatus','eternatus-eternamax'],
  ['zygarde-complete','mega-zygarde-complete'],
]
const family=(name:string)=>families.find(group=>group.includes(name))
const origins=['dialga','palkia','giratina']
export function sameVisitor(name:string,other:string){
  return name===other||!!family(name)?.includes(other)
}
export function canClash(move:ReturnType<typeof islandMoves>[number]){
  return !move.rush&&!move.art.area&&move.data?.category===3&&
    /beam|ball|sphere|cannon|blast|pulse|pump|breath|ray|flamethrower|bolt|laser|swift|water gun|psyshock|aeroblast|luster purge|spacial rend|roar of time|origin pulse|astral barrage/i.test(move.name)
}
// Five simulated three-second turns per visit, including idle time.
export const slowStart=(name:string,age:number)=>name==='regigigas'&&age<15000?.5:1
const counterMoves=new Set(['Metal Burst','Body Press','Close Combat'])
const selfTargets=new Set([4,5,7,12,13,14,15])
type Terrace={isle:number;u:number;v:number;next:number}
type Visitor={terrace?:Terrace;born:number;shifting?:number;flight:number;face:number;route?:{start:Position;end:Position;age:number;duration:number};blessed?:boolean;phase:number;shiftAt:number;changedAt?:number;id:string;name:string;x:number;y:number;z:number;tx:number;ty:number;until:number;image:HTMLImageElement;sprite:HTMLCanvasElement}
export class RandomWorld {
 origins?:OriginAtlases
 valley?:LanternValley
 shrine=false
 private garden=new Shrine()
 readonly field=new ArenaField()
 private rotation:MoveRotation
 private pending=new WeakMap<SocialActor,{form:string;index:number;dueling?:boolean}>()
 readonly skills=new SkillChoices()
 reloadSkills(){
   this.skills.reload()
   this.rotation=new MoveRotation(this.random)
   this.pending=new WeakMap()
 }
 setSkills(form:string,selection:ReadonlySet<string>){
   const saved=this.skills.set(form,selection)
   this.rotation.reset(form)
   this.pending=new WeakMap()
   return saved
 }
 private prepare(actor:SocialActor){
   const p=this.pets.find(pet=>pet.id===actor.id)
   const form=p?.changedAt!==undefined&&origins.includes(actor.name)?actor.name+'-origin':actor.name
   if(actor.counter){
     const counter=this.skills.get(form).find(m=>counterMoves.has(m.name))
     if(counter)return {form,index:islandMoves(form).indexOf(counter),dueling:false}
   }
   const previous=this.pending.get(actor)
   if(previous?.form===form&&previous.dueling===actor.dueling)return previous
   const moves=islandMoves(form)
   const ranged=this.skills.get(form)
   const projectiles=actor.dueling?ranged.filter(canClash):undefined
   const bank=projectiles?.length?projectiles:ranged
   const index=moves.indexOf(bank[this.rotation.next(form+(actor.dueling?'/clash':''),bank)])
   const choice={form,index,dueling:actor.dueling}
   this.pending.set(actor,choice)
   return choice
 }
 private move(name:string,index=0){
   const moves=islandMoves(name)
   return moves[index%moves.length]
 }
 get headline(){
   const scene=this.valley?'Spark':this.shrine?'Shrine':'Random'
   const duel=this.social.contest
   if(duel){
     const [a,b]=duel.teams
     return a.length+' vs '+b.length+'  '+this.move(a[0].caster,a[0].moveIndex).name+' vs '+this.move(b[0].caster,b[0].moveIndex).name
   }
   const pair=this.social.bursts.find(b=>b.collision&&b.age<940)?.collision
   if(pair)return pair.map(s=>this.move(s.caster!,s.moveIndex).name).join(' vs ')
   if(this.field.label)return scene+' · '+this.field.label
   if(this.pets.some(p=>p.name==='xerneas'&&this.skills.get(p.name).some(m=>m.name==='Geomancy')&&!p.blessed&&!this.social.actors.get(p.id)?.dueling&&this.social.actors.get(p.id)?.state==='charge'))return scene+' · Xerneas · Geomancy'
   const caster=[...this.social.actors.values()].find(a=>a.state==='charge')
   const spell=this.social.spells[0]
   const choice=caster&&this.prepare(caster)
   const burst=this.social.bursts.find(b=>b.caster&&b.age<700)
   const actor=choice?.form??spell?.caster??burst?.caster
   const move=actor?this.move(actor,choice?.index??spell?.moveIndex??burst?.moveIndex):undefined
   return scene+' · '+(move&&actor?actor.replace(/-/g,' ').replace(/\b\w/g,v=>v.toUpperCase())+' · '+move.name:this.pets.length+' visitors')
 }
 readonly social:SocialWorld
 pets:Visitor[]=[]
 private bag:HTMLImageElement[]=[]
 private next=0
 private clock=0
 private index=0
 private hidden:ReadonlySet<string>=new Set()
 constructor(private images:HTMLImageElement[],private random:()=>number=Math.random){
   this.social=new SocialWorld(random,580)
   this.rotation=new MoveRotation(random)
   this.social.canCounter=actor=>this.skills.get(actor.name).some(m=>counterMoves.has(m.name))
   this.social.resolveMove=actor=>{
     const choice=this.prepare(actor)
     this.pending.delete(actor)
     actor.counter=false
     const move=withPlate(this.move(choice.form,choice.index),this.skills.plate),data=move.data
     this.field.cast(move.name)
     const age=this.clock-(this.pets.find(p=>p.id===actor.id)?.born??this.clock)
     const physical=data?.category===2?slowStart(choice.form,age):1
     const strength=data&&data.category!==1?physical*this.field.strength(data.type,choice.form,data.category):1
     return {...choice,name:move.name,contact:!!move.art.strike,flight:flightTime(move),power:data?.power,kind:data?.type,support:data?.category===1,self:move.name==='Wide Guard'||selfTargets.has(data?.target??0),
       recharge:data?.flags.includes(3)??false,strength}
   }
 }
 private roam(name:string,others:Position[]){
   return this.valley?this.valley.destination(habitat(name),this.random,others):destination(name,this.random,others)
 }
 private vacantTerrace(name:string):Terrace|undefined{
   if(!this.valley||habitat(name)!=='land'||this.random()>.55)return
   const free=[0,2].filter(i=>!this.pets.some(p=>p.terrace?.isle===i))
   const isle=free[Math.floor(this.random()*free.length)]
   if(isle===undefined)return
   return {isle,u:isle===0?.38:.64,v:isle===0?.64:.53,next:this.clock+2000}
 }
 /** Hidden pets leave at their next step and are never picked again. */
 setHidden(forms:ReadonlySet<string>):void {
  this.hidden=new Set(forms)
  this.bag=this.bag.filter(image=>!this.hidden.has(image.id.slice(6)))
  for(const p of this.pets)if(this.hidden.has(p.name))p.until=0
 }
 private pick():HTMLImageElement {
  if(!this.bag.length){
    const shuffle=<T>(items:T[])=>{
      for(let i=items.length-1;i>0;i--){
        const j=Math.floor(this.random()*(i+1))
        ;[items[i],items[j]]=[items[j],items[i]]
      }
      return items
    }
    const available=shuffle(this.images.filter(image=>{
      const name=image.id.slice(6),group=family(name)
      return !this.hidden.has(name)&&(!group||(group[0]===name&&!name.includes('mewtwo')))
    }))
    const pull=(names:string[])=>available.filter(image=>names.includes(image.id.slice(6)))
    const portal=pull(['hoopa-unbound','mega-latias','mega-latios'])
    const space=pull(['palkia','dialga','giratina'])
    const mega=shuffle(this.images.filter(image=>image.id.startsWith('arena-mega-mewtwo-')&&!this.hidden.has(image.id.slice(6)))).slice(0,1)
    const titans=pull(['regigigas'])
    const groups=shuffle([portal,space,mega,titans])
    const others=available.filter(image=>!portal.includes(image)&&!space.includes(image)&&!titans.includes(image))
    this.bag=[...others.slice(4),...shuffle([...groups.flat(),...others.slice(0,4)])]
  }
  return this.bag.pop()!
 }
 advance(ms:number,retire:(id:string)=>void=()=>{}):void {
  const dt=Math.min(50,Math.max(0,ms));this.clock+=dt
  if(this.clock>=this.next&&this.pets.length<(this.shrine?9:12)&&this.images.length){this.next=this.clock+(this.pets.length<5?500+this.random()*750:2500+this.random()*3500);let image=this.pick();for(let i=0;i<this.images.length&&this.pets.some(p=>p.image===image||sameVisitor(p.name,image.id.slice(6)));i++)image=this.pick()
   if(!this.pets.some(p=>p.image===image||sameVisitor(p.name,image.id.slice(6)))){const name=image.id.replace('arena-','').replace(/^ray$/,'mega-rayquaza').replace(/^groudon$/,'primal-groudon').replace(/^kyogre$/,'primal-kyogre'),sprite=document.createElement('canvas');sprite.width=sprite.height=128
    const terrace=this.vacantTerrace(name)
    const landing=terrace&&this.valley?.landing(terrace.isle,terrace.u,terrace.v)
    const {x,y,z}=landing??this.roam(name,this.pets);this.pets.push({terrace,born:this.clock,face:x>y?-1:1,flight:this.index*1.83,shiftAt:origins.includes(name)&&this.random()>=.48?Infinity:this.clock+5000+this.random()*18000,phase:this.index*2.4,id:`random-${++this.index}`,name,x,y,z,tx:x,ty:y,until:this.clock+45000+this.random()*25000,image,sprite})}
  }
  this.pets=this.pets.filter(p=>{if(p.until>this.clock||this.social.contest?.members.some(m=>m.owner===p.id)||this.social.recoils.has(p.id))return true;retire(p.id);p.sprite.width=p.sprite.height=0;return false})
  for(const p of this.pets){const brain=this.social.actors.get(p.id)
   if(p.terrace&&(!this.valley||habitat(p.name)!=='land')){
     p.terrace=undefined;p.route=undefined
     Object.assign(p,this.roam(p.name,this.pets))
   }
   const hit=this.social.recoils.get(p.id)
   if(hit){
     p.route=undefined
     const ease=(age:number)=>1-(1-Math.min(1,Math.max(0,age/510)))**3
     const age=this.clock-hit.start,step=hit.force*(ease(age)-ease(age-dt))
     const dx=p.x-p.y-hit.from.x+hit.from.y,dy=(p.x+p.y-hit.from.x-hit.from.y)*.38-p.z+hit.from.z
     const length=Math.hypot(dx,dy)||1
     const u=Math.min(272,Math.max(-272,p.x-p.y+step*dx/length))
     const kind=habitat(p.name)
     const v=Math.max(this.valley?82:kind==='water'?350:kind==='land'?199:82,Math.min(this.valley?374:kind==='water'?374:kind==='land'?312:338,100+(p.x+p.y)*.38-p.z+step*dy/length))
     p.x=((v+p.z-100)/.38+u)/2;p.y=p.x-u
     if(age>=510)this.social.recoils.delete(p.id)
   }
   if(brain&&family(p.name)&&this.clock>=p.shiftAt&&p.shifting===undefined&&brain.state==='roam'&&!this.social.spells.some(s=>s.owner===p.id)){
     p.shifting=this.clock
     brain.state='recover';brain.until=this.clock+1450
   }
   const swap=p.shifting!==undefined&&this.clock-p.shifting>=720
   if(brain&&(swap||(!family(p.name)&&this.clock>=p.shiftAt&&brain.state==='roam'&&!this.social.spells.some(s=>s.owner===p.id)))){
     p.shifting=undefined
     const group=family(p.name)
     if(group){
       const choices=group.filter(name=>name!==p.name)
       const next=choices[Math.floor(this.random()*choices.length)]
       const alternate=this.images.find(image=>image.id==='arena-'+next)
       if(alternate){
         p.route=undefined;p.image=alternate;p.name=brain.name=next;p.changedAt=this.clock
         p.shiftAt=this.clock+6500+this.random()*4500
       }
     }else if(this.origins&&(p.name==='palkia'||p.name==='dialga'||p.name==='giratina')){
       p.changedAt=this.clock;p.shiftAt=Infinity
     }else if(!['palkia','dialga','giratina'].includes(p.name))p.shiftAt=Infinity
   }
   if(p.name==='xerneas'&&this.skills.get(p.name).some(m=>m.name==='Geomancy')&&!p.blessed&&!brain?.dueling&&brain?.state==='charge'&&brain.until<=this.clock){
     // Geomancy is a self buff. Complete it before winding up Moonblast.
     p.blessed=true
     const choice=this.prepare(brain)
     if(this.move(choice.form,choice.index).name!=='Geomancy'){
       const index=islandMoves(p.name).findIndex(m=>m.name==='Geomancy')
       this.social.bursts.push({...brain,caster:p.name,moveIndex:index,kind:'fairy',age:0})
       brain.until=this.clock+700
     }
   }
   if(p.terrace&&this.valley){
     const home=p.terrace
     if(brain?.state==='roam'&&!hit){
       if(this.clock>=home.next){
         p.face=this.random()<.5?-1:1
         home.next=this.clock+1600+this.random()*2700
       }
       const lo=home.isle===0?.25:.52,hi=home.isle===0?.67:.78
       home.u=Math.min(hi,Math.max(lo,home.u+p.face*dt*.000092*slowStart(p.name,this.clock-p.born)))
       if(home.u===lo||home.u===hi)p.face=-p.face
       home.v=home.isle===0?.67-.15*(home.u-.4):.55-.32*(home.u-.57)
       p.phase+=dt*.004
     }
     const at=this.valley.landing(home.isle,home.u,home.v)
     if(at)Object.assign(p,at)
     continue
   }
   if(brain?.state==='roam'||!brain){
     if(!p.route){
       const end=this.roam(p.name,this.pets.flatMap(b=>b.route?[b,b.route.end]:[b]))
       const dx=end.x-p.x,dy=end.y-p.y
       const from=this.valley?.actor(p),to=this.valley?.actor(end)
       const distance=from&&to?Math.hypot(to.x-from.x,to.y-from.y):Math.hypot(dx-dy,(dx+dy)*.38-end.z+p.z)
       const speed=(habitat(p.name)==='sky'?52:27)*(p.blessed?1.4:1)
       p.route={start:{x:p.x,y:p.y,z:p.z},end,age:0,duration:Math.max(2000,distance*1000/speed)}
       p.tx=end.x;p.ty=end.y
       if(Math.abs(dx-dy)>5)p.face=Math.sign(dx-dy)
     }
     const r=p.route
     const glide=p.name==='giratina'&&p.changedAt!==undefined
     r.age+=dt*(glide?1.35:slowStart(p.name,this.clock-p.born))
     const f=Math.min(1,r.age/r.duration),q=f*f*(3-2*f)
     const oldX=p.x,oldY=p.y
     const bank=glide?Math.sin(q*Math.PI*2)*17:habitat(p.name)==='sky'?Math.sin(Math.PI*q)*Math.sin(p.flight)*14:0
     p.x=r.start.x+(r.end.x-r.start.x)*q+bank
     p.y=r.start.y+(r.end.y-r.start.y)*q-bank
     p.z=r.start.z+(r.end.z-r.start.z)*q+(glide?Math.sin(Math.PI*q)*14:0)
     p.phase+=Math.hypot(p.x-oldX,p.y-oldY)/4
     if(f>=1)p.route=undefined
   }
  }
  // Yield to nearby bodies in screen space, including different altitude bands.
  for(const p of this.pets){
    if(p.terrace||this.social.actors.get(p.id)?.state!=='roam'||!p.route)continue
    for(const b of this.pets){
      if(b===p)continue
      const dx=p.x-p.y-b.x+b.y,dy=(p.x+p.y-b.x-b.y)*.38-p.z+b.z
      const a=this.valley?.actor(p),other=this.valley?.actor(b)
      const d=a&&other?Math.hypot(a.x-other.x,a.y-other.y):Math.hypot(dx*.75,dy)
      if(d>=62)continue
      const push=dt*.00068*(62-d)*Math.sign(dx||1)
      if(Math.abs(p.x-p.y+push*2)> (!this.valley&&habitat(p.name)==='land'?231:272))continue
      p.x+=push;p.y-=push
      p.route.start.x+=push;p.route.start.y-=push
      if(Math.abs(p.route.end.x-p.route.end.y+2*push)<(!this.valley&&habitat(p.name)==='land'?231:272)){p.route.end.x+=push;p.route.end.y-=push}
    }
  }
  this.social.sync(this.pets.map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,z:p.z,radius:9})))
  this.field.sync(this.social.actors.values(),this.clock)
  this.social.advance(dt)
 }
 project(p:Position,width:number):{x:number;y:number}{if(this.valley)return this.valley.actor(p);const at=islandPoint(p.x,p.y,width);return{x:at.x,y:at.y-p.z}}
 draw(ctx:CanvasRenderingContext2D,width:number,touch:WorldTouch,size:number):void {
  this.social.arenaWidth=width
  ctx.imageSmoothingEnabled=false
  this.social.camera=this.valley
  const density=this.valley?ctx.getTransform().a:1
  if(this.valley)this.valley.draw(ctx,this.clock,density)
  else if(this.shrine)this.garden.draw(ctx,width,this.clock)
  else {
  ctx.fillStyle='#101b22';ctx.fillRect(0,0,width,384)
  const corners=[{x:0,y:0,z:0},{x:320,y:0,z:0},{x:320,y:320,z:0},{x:0,y:320,z:0}].map(p=>this.project(p,width))
  ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle='#293b38';ctx.fill();ctx.strokeStyle='#45685b';ctx.stroke()
  for(let i=0;i<=320;i+=40)for(const swap of [false,true]){const a=this.project({x:swap?0:i,y:swap?i:0,z:0},width),b=this.project({x:swap?320:i,y:swap?i:320,z:0},width);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#345047';ctx.stroke()}
  }
  ctx.save();if(this.valley)ctx.scale(1,ctx.canvas.height/density/384);this.field.draw(ctx,width);ctx.restore()
  if(this.valley){
    for(const s of this.social.spells)if(s.caster)
      this.valley.skill(ctx,this.move(s.caster,s.moveIndex).name,s.to,s.from,s.age/s.duration,true)
    for(const b of this.social.bursts)if(b.caster)
      this.valley.skill(ctx,this.move(b.caster,b.moveIndex).name,b,b,b.age/1000,false)
  }
  const sorted=[...this.pets].sort((a,b)=>this.valley?this.valley.actor({...a,z:0}).y-this.valley.actor({...b,z:0}).y:a.x+a.y-b.x-b.y)

  const center=(p:Position)=>{
    const at=this.project(p,width)
    return {x:at.x,y:at.y-28}
  }
  for(const p of sorted){
    const brain=this.social.actors.get(p.id)
    if(!brain)continue
    const foot=this.project({...p,z:0},width),at=center(p)
    if(this.valley)foot.y+=28*(size-1)
    const incoming=this.social.spells.find(s=>s.aim===p.id&&s.caster&&this.move(s.caster,s.moveIndex).art.strike)
    if(incoming?.caster){
      const kick=comboKick(this.move(incoming.caster,incoming.moveIndex).name,incoming.age/incoming.duration)
      at.x+=Math.sign(at.x-center(incoming.from).x)*Math.abs(kick)*7*size
      at.y+=kick*4*size
    }
    const motion=islandPose(brain,this.clock,p.phase)
    const spell=this.social.spells.find(s=>s.owner===p.id&&!s.redirected)
    const choice=brain.state==='charge'?this.prepare(brain):undefined
    const move=withPlate(this.move(spell?.caster??choice?.form??p.name,spell?.moveIndex??choice?.index),spell?.kind??this.skills.plate)
    const progress=spell?spell.age/spell.duration:undefined
    const casting=brain.state==='charge'||!!spell
    const c=p.sprite.getContext('2d')!
    c.clearRect(0,0,128,128)
    const since=p.changedAt===undefined?Infinity:this.clock-p.changedAt
    const origin=this.origins&&p.changedAt!==undefined&&since>=675&&
      (p.name==='dialga'||p.name==='palkia'||p.name==='giratina')?this.origins[p.name]:undefined
    const signature=origin&&casting&&(move.name==='Roar of Time'||move.name==='Spacial Rend'||move.name==='Shadow Force')
    const image=signature?origin.skill:origin?.idle??p.image
    const columns=Math.max(1,Math.floor(image.naturalWidth/128))
    const count=columns*Math.max(1,Math.floor(image.naturalHeight/128))
    const frame=signature?islandOriginFrame(p.name as keyof OriginAtlases,motion.charge,progress):Math.floor(this.clock/50)%count
    const seconds=this.clock/1000+p.flight
    if(p.name==='terapagos-stellar')stellarOrbit(c,this.clock,false)
    if(p.name==='regigigas'&&casting)titanPose(c,image,frame%columns*128,Math.floor(frame/columns)*128,motion.charge,spell?.age)
    else if(origin||!beatWings(c,image,p.name,seconds))c.drawImage(image,frame%columns*128,Math.floor(frame/columns)*128,128,128,0,0,128,128)
    if(p.name==='terapagos-stellar')stellarOrbit(c,this.clock,true)
    if(!signature)lightCastFrame(c,move.name,progress===undefined?motion.charge:1-progress)
    const facing=brain.state==='roam'?p.face:Math.cos(brain.facing)-Math.sin(brain.facing)
    const aim=spell?.to??(brain.state==='roam'?p.route?.end:this.social.actors.get(brain.target??''))
    const facingX=aim&&(casting||this.valley)?center(aim).x-at.x:facing
    const sign=facingX>0?1:-1
    const recovery=!casting&&brain.state==='recover'?this.social.bursts.find(b=>b.staged&&!b.redirected&&b.owner===p.id&&b.age<recoverMs):undefined
    const returning=recovery?.caster?this.move(recovery.caster,recovery.moveIndex):undefined
    const strike=casting?move.art.strike: returning?.art.strike
    const goal=spell?.to??recovery
    if(strike&&goal){
      const shadow=path(strike,at,center(goal),progress??1,size*.7).foot
      const fade=recovery?Math.min(1,recovery.age/recoverMs):0
      foot.x+=(shadow.x-at.x)*(1-fade)
      foot.y+=(shadow.y-at.y)*(1-fade)
    }
    ctx.save()
    ctx.globalAlpha=Math.max(.1,1-p.z/130);ctx.fillStyle='#0b191b69';ctx.beginPath();ctx.ellipse(foot.x,foot.y,18*size,6*size,0,0,Math.PI*2);ctx.fill()
    if(habitat(p.name)==='water'){
      ctx.strokeStyle='#91d8dd88'
      ctx.beginPath();ctx.ellipse(foot.x,foot.y,25+3*Math.sin(seconds*4),5,0,0,Math.PI*2);ctx.stroke()
    }
    touch.identify(p.sprite,p.id,p.name)
    const entering=(this.clock-p.born)/1450
    const transform=p.shifting===undefined?.5+since/1440:(this.clock-p.shifting)/1440
    ctx.globalAlpha=1
    if(p.name==='regigigas'){
      const turns=(this.clock-p.born)/3000
      if(turns<5){
        for(let i=0;i<5;i++){
          ctx.fillStyle=turns>=i+1?'#fff393':'#4f5764'
          ctx.fillRect(at.x+(i-2)*6,foot.y+4,4,3)
        }
      }else if(turns<5.3){
        const t=(turns-5)/.3
        ctx.save();ctx.globalAlpha=1-t
        ring(ctx,foot,12+72*t,'#ffdf72',.35,3);ctx.restore()
      }
    }
    if(origin&&p.name==='giratina'&&brain.state==='roam'){
      ctx.save();ctx.globalAlpha=.38
      ring(ctx,at,28*size,'#ed76ee',.38,2,seconds)
      ctx.restore()
    }
    if(entering<1)visitorAura(ctx,p.name,at,entering,false)
    if(family(p.name)&&transform<1)visitorAura(ctx,p.name,at,transform,true)
    const hit=this.social.recoils.get(p.id)
    let tilt=0
    if(hit){
      const f=(this.clock-hit.start)/510
      const offset=flinch(hit.kind,f)
      at.x+=offset.x;at.y+=offset.y
      const incoming=center(hit.from)
      const angle=Math.atan2(at.y-incoming.y,at.x-incoming.x)
      const kick=Math.sin(Math.min(1,f*2.2)*Math.PI)*(1-f)
      tilt=Math.sign(Math.cos(angle))*(.37*kick-.095*Math.sin(f*Math.PI))
      at.x+=Math.cos(angle)*kick*(p.terrace?16:7)
      at.y+=Math.sin(angle)*kick*5
      ctx.save();ctx.translate(at.x,at.y);ctx.rotate(angle)
      for(let i=0;i<17;i++){
        const a=Math.sin(i*51)*.77,d=(14+i%5*6)*(1+f)
        const x=-Math.cos(a)*d,y=Math.sin(a)*d
        ctx.globalAlpha=(1-f)*.88
        stroke(ctx,{x,y},{x:x-8-14*(1-f),y:y+Math.sin(a)*8},i%3===0?2:1,i%2?'#ffb95e':'#fff6d8')
      }
      ctx.restore()
      ctx.globalAlpha=1-f;ctx.strokeStyle='#ffcd81';ctx.lineWidth=2
      ctx.beginPath();ctx.ellipse(foot.x,foot.y,10+f*34,4+f*8,0,0,Math.PI*2);ctx.stroke()
    }
    ctx.globalAlpha=Math.min(1,entering*2.3)
    if(!tilt&&strike&&spell&&progress!==undefined)drawTrail(ctx,p.sprite,spriteScaleX(p.name,sign),strike,at,center(spell.to),progress,size*.7)
    ctx.translate(at.x,at.y)
    if(tilt)ctx.rotate(tilt)
    else if(casting&&aim&&p.name!=='regigigas')castPose(ctx,move,at,center(aim),motion.charge,progress,size*.7)
    else if(recovery&&returning){
      if(strike)pose(ctx,strike,at,center(recovery),1,size*.7,recovery.age)
      else returnPose(ctx,returning.name,at,center(recovery),recovery.age)
    }
    ctx.scale(spriteScaleX(p.name,sign),1)
    touch.flash(p.sprite,hit?Math.max(0,1-(this.clock-hit.start)/230):family(p.name)?Math.max(0,1-Math.abs(transform-.5)*7):0)
    touch.paint(ctx,p.sprite,size*.7,-64,-64,64,64)
    if(hit)reaction(ctx,hit.kind,(this.clock-hit.start)/510,size*.74)
    if((brain.guardUntil??0)>this.clock)barrier(ctx,{x:16*size,y:0},'#60eaff',seconds)
    if((brain.portalUntil??0)>this.clock)barrier(ctx,{x:28*size,y:0},'#ffbc4a',seconds,true)
    if(casting&&move.name==='Behemoth Blade')drawHeldBlade(ctx,progress===undefined?motion.charge:1,progress,size*.7)
    ctx.restore()
    if(since<1350&&(p.name==='dialga'||p.name==='palkia'||p.name==='giratina'))
      drawOriginChange(ctx,p.name,at,since/1350,size*.7)
    if(brain.state==='charge'){
      const target=this.social.actors.get(brain.target??'')
      const source={x:at.x+sign*15*size,y:at.y}
      const cue={scale:size*.7,source,body:at,target:target?center(target):at,ground:foot.y}
      ctx.save()
      ctx.translate(at.x,at.y)
      ctx.scale(size,size)
      if(!move.art.strike)drawWindup(ctx,move.name,motion.charge,this.clock)
      ctx.restore()
      ctx.save()
      if(p.name==='xerneas'&&this.skills.get(p.name).some(m=>m.name==='Geomancy')&&!p.blessed&&!brain.dueling){
        blessing(ctx,at,motion.charge)
      }else move.art.charge(ctx,source,motion.charge,this.clock,cue)
      ctx.restore()
    }
  }
  for(const s of this.social.spells){
    const move=withPlate(this.move(s.caster!,s.moveIndex),s.kind),art=move.art
    const head=center(s),from=center(s.from),to=center(s.to),q=Math.min(1,s.age/s.duration)
    const cue={scale:size*.7,source:from,body:{...from},target:to,ground:to.y+28}
    ctx.save()
    if(s.caster==='regigigas'||flightTime(move)){
      const dx=Math.sign(to.x-from.x)||1
      const offset=dx*15*size
      from.x+=offset
      head.x+=offset*(1-q)
    }
    if(move.rush&&!flightTime(move)&&move.name!=='Dragon Ascent'){
      const direction=to.x>=from.x?1:-1
      art.rush?.(ctx,head,direction,this.clock,cue)
      stroke(ctx,lerp(from,head,.76),head,4,art.palette[0])
      stroke(ctx,lerp(from,head,.85),head,2,art.palette[2])
    }
    if(art.area)art.area(ctx,cue,q,0,this.clock,q*4100)
    else art.travel({ctx,head,from,to,q,ms:this.clock,cue})
    ctx.restore()
  }
  if(this.social.contest)drawContest(ctx,this.social.contest,this.clock,center,m=>this.move(m.caster,m.moveIndex).art)
  for(const b of this.social.bursts){
    const at=center(b),f=b.age/1000
    if(b.collision){
      const [a,d]=b.collision
      const color=(s:typeof a)=>this.move(s.caster!,s.moveIndex).art.palette[0]
      clashLight(ctx,at,[center(a.from),center(d.from)],[color(a),color(d)],b.kind,f)
      continue
    }
    const art=b.caster?withPlate(this.move(b.caster,b.moveIndex),b.kind).art:undefined
    ctx.save()
    if(art){
      if(art.strike){
        const body=b.from?center(b.from):at
        art.impact?.(ctx,at,f,this.clock,{body,source:body,target:at,ground:at.y+28,scale:size*.7})
      }else{
        if(this.move(b.caster!,b.moveIndex).data?.category!==1)impact(ctx,at,f,art.palette[0])
        else ctx.globalAlpha=1-f
        art.impact?.(ctx,at,f,this.clock)
      }
    }else if(['steam','merge','burst'].includes(b.kind))impact(ctx,at,f,WORLD_COLORS[b.kind])
    else{
      ctx.globalAlpha=1-f;ctx.strokeStyle=WORLD_COLORS[b.kind]??'#fff'
      ctx.beginPath();ctx.ellipse(at.x,at.y,4+f*24,3+f*14,0,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
  }
  ctx.save();if(this.valley)ctx.scale(1,ctx.canvas.height/density/384);this.field.foreground(ctx,width);ctx.restore()
 }
}
