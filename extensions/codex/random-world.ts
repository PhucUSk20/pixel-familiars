import {visitorAura} from './visitor-aura'
import {drawContest} from './team-clash'
import {clashLight} from './clash-light'
import {SocialWorld,WORLD_COLORS,type Position} from './social-world'
import { drawOriginChange, islandOriginFrame, type OriginAtlases } from './origin-trio'
import { Shrine, islandPoint } from './shrine'
import { islandMoves, islandPose, impact } from './island-skills'
import { orb, stroke, lerp } from './free-skills'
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
const selfTargets=new Set([4,5,7,12,13,14,15])
type Visitor={born:number;shifting?:number;flight:number;face:number;route?:{start:Position;end:Position;age:number;duration:number};blessed?:boolean;phase:number;shiftAt:number;changedAt?:number;id:string;name:string;x:number;y:number;z:number;tx:number;ty:number;until:number;image:HTMLImageElement;sprite:HTMLCanvasElement}
export class RandomWorld {
 origins?:OriginAtlases
 shrine=false
 private garden=new Shrine()
 readonly field=new ArenaField()
 private rotation:MoveRotation
 private pending=new WeakMap<SocialActor,{form:string;index:number;dueling?:boolean}>()
 private prepare(actor:SocialActor){
   const p=this.pets.find(pet=>pet.id===actor.id)
   const form=p?.changedAt!==undefined&&origins.includes(actor.name)?actor.name+'-origin':actor.name
   const previous=this.pending.get(actor)
   if(previous?.form===form&&previous.dueling===actor.dueling)return previous
   const moves=islandMoves(form)
   const ranged=moves.filter(m=>!m.rush&&!['Snore','Sleep Talk','Dream Eater'].includes(m.name))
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
   const scene=this.shrine?'Shrine':'Random'
   const duel=this.social.contest
   if(duel){
     const [a,b]=duel.teams
     return a.length+' vs '+b.length+'  '+this.move(a[0].caster,a[0].moveIndex).name+' vs '+this.move(b[0].caster,b[0].moveIndex).name
   }
   const pair=this.social.bursts.find(b=>b.collision&&b.age<940)?.collision
   if(pair)return pair.map(s=>this.move(s.caster!,s.moveIndex).name).join(' vs ')
   if(this.field.label)return scene+' · '+this.field.label
   if(this.pets.some(p=>p.name==='xerneas'&&!p.blessed&&!this.social.actors.get(p.id)?.dueling&&this.social.actors.get(p.id)?.state==='charge'))return scene+' · Xerneas · Geomancy'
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
 private visiting=new Set<string>()
 constructor(private images:HTMLImageElement[],private random:()=>number=Math.random){
   this.social=new SocialWorld(random,580)
   this.rotation=new MoveRotation(random)
   this.social.resolveMove=actor=>{
     const choice=this.prepare(actor)
     this.pending.delete(actor)
     const move=this.move(choice.form,choice.index),data=move.data
     this.field.cast(move.name)
     const strength=data&&data.category!==1?this.field.strength(data.type,choice.form,data.category):1
     return {...choice,power:data?.power,kind:data?.type,support:data?.category===1,self:selfTargets.has(data?.target??0),
       recharge:data?.flags.includes(3)??false,strength}
   }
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
      return !group||(group[0]===name&&!name.includes('mewtwo'))
    }))
    const pull=(names:string[])=>available.filter(image=>names.includes(image.id.slice(6)))
    const portal=pull(['hoopa-unbound','mega-latias','mega-latios'])
    const space=pull(['palkia','dialga','giratina'])
    const mega=shuffle(this.images.filter(image=>image.id.startsWith('arena-mega-mewtwo-'))).slice(0,1)
    const groups=shuffle([portal,space,mega])
    const others=available.filter(image=>!portal.includes(image)&&!space.includes(image))
    this.bag=[...others.slice(4),...shuffle([...groups.flat(),...others.slice(0,4)])]
  }
  return this.bag.pop()!
 }
 advance(ms:number,away:Set<string>,retire:(id:string)=>void=()=>{}):void {
  const dt=Math.min(50,Math.max(0,ms));this.clock+=dt
  for(const p of this.pets)if(this.visiting.has(p.id)&&!away.has(p.id))p.until=this.clock+45000+this.random()*25000
  this.visiting=new Set(away)
  if(this.clock>=this.next&&this.pets.length<(this.shrine?9:12)&&this.images.length){this.next=this.clock+(this.pets.length<5?500+this.random()*750:2500+this.random()*3500);let image=this.pick();for(let i=0;i<this.images.length&&this.pets.some(p=>p.image===image||sameVisitor(p.name,image.id.slice(6)));i++)image=this.pick()
   if(!this.pets.some(p=>p.image===image||sameVisitor(p.name,image.id.slice(6)))){const name=image.id.replace('arena-','').replace(/^ray$/,'mega-rayquaza').replace(/^groudon$/,'primal-groudon').replace(/^kyogre$/,'primal-kyogre'),sprite=document.createElement('canvas');sprite.width=sprite.height=128
    const {x,y,z}=destination(name,this.random,this.pets);this.pets.push({born:this.clock,face:x>y?-1:1,flight:this.index*1.83,shiftAt:origins.includes(name)&&this.random()>=.48?Infinity:this.clock+5000+this.random()*18000,phase:this.index*2.4,id:`random-${++this.index}`,name,x,y,z,tx:x,ty:y,until:this.clock+45000+this.random()*25000,image,sprite})}
  }
  this.pets=this.pets.filter(p=>{if(away.has(p.id)||p.until>this.clock||this.social.contest?.members.some(m=>m.owner===p.id)||this.social.recoils.has(p.id))return true;retire(p.id);p.sprite.width=p.sprite.height=0;return false})
  for(const p of this.pets){if(away.has(p.id))continue;const brain=this.social.actors.get(p.id)
   const hit=this.social.recoils.get(p.id)
   if(hit){
     p.route=undefined
     const ease=(age:number)=>1-(1-Math.min(1,Math.max(0,age/510)))**3
     const age=this.clock-hit.start,step=hit.force*(ease(age)-ease(age-dt))
     const dx=p.x-p.y-hit.from.x+hit.from.y,dy=(p.x+p.y-hit.from.x-hit.from.y)*.38-p.z+hit.from.z
     const length=Math.hypot(dx,dy)||1
     const u=Math.min(272,Math.max(-272,p.x-p.y+step*dx/length))
     const kind=habitat(p.name)
     const v=Math.max(kind==='water'?350:kind==='land'?199:82,Math.min(kind==='water'?374:kind==='land'?312:338,100+(p.x+p.y)*.38-p.z+step*dy/length))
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
   if(p.name==='xerneas'&&!p.blessed&&!brain?.dueling&&brain?.state==='charge'&&brain.until<=this.clock){
     // Geomancy is a self buff. Complete it before winding up Moonblast.
     p.blessed=true
     brain.until=this.clock+700
   }
   if(brain?.state==='roam'||!brain){
     if(!p.route){
       const end=destination(p.name,this.random,this.pets.flatMap(b=>b.route?[b,b.route.end]:[b]))
       const dx=end.x-p.x,dy=end.y-p.y
       const distance=Math.hypot(dx-dy,(dx+dy)*.38-end.z+p.z)
       const speed=(habitat(p.name)==='sky'?52:27)*(p.blessed?1.4:1)
       p.route={start:{x:p.x,y:p.y,z:p.z},end,age:0,duration:Math.max(2000,distance*1000/speed)}
       p.tx=end.x;p.ty=end.y
       if(Math.abs(dx-dy)>5)p.face=Math.sign(dx-dy)
     }
     const r=p.route
     r.age+=dt
     const f=Math.min(1,r.age/r.duration),q=f*f*(3-2*f)
     const oldX=p.x,oldY=p.y
     const bank=habitat(p.name)==='sky'?Math.sin(Math.PI*q)*Math.sin(p.flight)*14:0
     p.x=r.start.x+(r.end.x-r.start.x)*q+bank
     p.y=r.start.y+(r.end.y-r.start.y)*q-bank
     p.z=r.start.z+(r.end.z-r.start.z)*q
     p.phase+=Math.hypot(p.x-oldX,p.y-oldY)/4
     if(f>=1)p.route=undefined
   }
  }
  // Yield to nearby bodies in screen space, including different altitude bands.
  for(const p of this.pets){
    if(away.has(p.id)||this.social.actors.get(p.id)?.state!=='roam'||!p.route)continue
    for(const b of this.pets){
      if(b===p||away.has(b.id))continue
      const dx=p.x-p.y-b.x+b.y,dy=(p.x+p.y-b.x-b.y)*.38-p.z+b.z
      const d=Math.hypot(dx*.75,dy)
      if(d>=62)continue
      const push=dt*.00068*(62-d)*Math.sign(dx||1)
      if(Math.abs(p.x-p.y+push*2)> (habitat(p.name)==='land'?231:273))continue
      p.x+=push;p.y-=push
      p.route.start.x+=push;p.route.start.y-=push
      if(Math.abs(p.route.end.x-p.route.end.y+2*push)<(habitat(p.name)==='land'?231:273)){p.route.end.x+=push;p.route.end.y-=push}
    }
  }
  this.social.sync(this.pets.filter(p=>!away.has(p.id)).map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,z:p.z,radius:9})))
  this.field.sync(this.social.actors.values(),this.clock)
  this.social.advance(dt)
 }
 project(p:Position,width:number):{x:number;y:number}{const at=islandPoint(p.x,p.y,width);return{x:at.x,y:at.y-p.z}}
 draw(ctx:CanvasRenderingContext2D,width:number,touch:WorldTouch,size:number):void {
  this.social.arenaWidth=width
  ctx.imageSmoothingEnabled=false
  if(this.shrine)this.garden.draw(ctx,width,this.clock)
  else {
  ctx.fillStyle='#101b22';ctx.fillRect(0,0,width,384)
  const corners=[{x:0,y:0,z:0},{x:320,y:0,z:0},{x:320,y:320,z:0},{x:0,y:320,z:0}].map(p=>this.project(p,width))
  ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle='#293b38';ctx.fill();ctx.strokeStyle='#45685b';ctx.stroke()
  for(let i=0;i<=320;i+=40)for(const swap of [false,true]){const a=this.project({x:swap?0:i,y:swap?i:0,z:0},width),b=this.project({x:swap?320:i,y:swap?i:320,z:0},width);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#345047';ctx.stroke()}
  }
  this.field.draw(ctx,width)
  const sorted=[...this.pets].sort((a,b)=>a.x+a.y-b.x-b.y)

  const center=(p:Position)=>this.project({...p,z:p.z+28},width)
  for(const p of sorted){
    const brain=this.social.actors.get(p.id)
    if(touch.away.has(p.id)||!brain)continue
    const foot=this.project({...p,z:0},width),at=center(p)
    const motion=islandPose(brain,this.clock,p.phase)
    const spell=this.social.spells.find(s=>s.owner===p.id)
    const choice=brain.state==='charge'?this.prepare(brain):undefined
    const move=this.move(spell?.caster??choice?.form??p.name,spell?.moveIndex??choice?.index)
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
    if(origin||!beatWings(c,image,p.name,seconds))c.drawImage(image,frame%columns*128,Math.floor(frame/columns)*128,128,128,0,0,128,128)
    if(!signature)lightCastFrame(c,move.name,progress===undefined?motion.charge:1-progress)
    const facing=brain.state==='roam'?p.face:Math.cos(brain.facing)-Math.sin(brain.facing)
    const sign=facing>0?1:-1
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
    if(entering<1)visitorAura(ctx,p.name,at,entering,false)
    if(family(p.name)&&transform<1)visitorAura(ctx,p.name,at,transform,true)
    const hit=this.social.recoils.get(p.id)
    if(hit){
      const f=(this.clock-hit.start)/510
      at.y-=Math.sin(f*Math.PI)*11
      const incoming=center(hit.from)
      const angle=Math.atan2(at.y-incoming.y,at.x-incoming.x)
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
    ctx.translate(at.x,at.y)
    ctx.scale(-sign,1)
    touch.flash(p.sprite,hit?Math.max(0,1-(this.clock-hit.start)/230):family(p.name)?Math.max(0,1-Math.abs(transform-.5)*7):0)
    touch.paint(ctx,p.sprite,size*.7,-64,-64,64,64)
    ctx.restore()
    if(since<1350&&(p.name==='dialga'||p.name==='palkia'||p.name==='giratina'))
      drawOriginChange(ctx,p.name,at,since/1350,size*.7)
    if(brain.state==='charge'){
      const target=this.social.actors.get(brain.target??'')
      const source={x:at.x+sign*15*size,y:at.y}
      const cue={source,body:at,target:target?center(target):at,ground:foot.y}
      ctx.save()
      ctx.translate(at.x,at.y)
      ctx.scale(size,size)
      drawWindup(ctx,move.name,motion.charge,this.clock)
      ctx.restore()
      ctx.save()
      if(p.name==='xerneas'&&!p.blessed&&!brain.dueling){
        const colors=['#ffc095','#ff9bde','#b1fefa','#a7b6ff','#fff397','#c2ff92']
        colors.forEach((color,i)=>{
          const angle=i*Math.PI/3+this.clock*.006
          const bottom={x:foot.x+Math.cos(angle)*38,y:foot.y+Math.sin(angle)*12}
          const tip=lerp(bottom,{x:at.x+Math.cos(angle)*16,y:at.y-34},motion.charge)
          stroke(ctx,bottom,tip,2,color);orb(ctx,tip,3,color)
        })
      }else move.art.charge(ctx,source,motion.charge,this.clock,cue)
      ctx.restore()
    }
  }
  for(const s of this.social.spells){
    const move=this.move(s.caster!,s.moveIndex),art=move.art
    const head=center(s),from=center(s.from),to=center(s.to),q=Math.min(1,s.age/s.duration)
    const cue={source:from,body:from,target:to,ground:to.y+28}
    ctx.save()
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
    const art=b.caster?this.move(b.caster,b.moveIndex).art:undefined
    ctx.save()
    if(art){
      if(this.move(b.caster!,b.moveIndex).data?.category!==1)impact(ctx,at,f,art.palette[0])
      else ctx.globalAlpha=1-f
      art.impact?.(ctx,at,f,this.clock)
    }else if(['steam','merge','burst'].includes(b.kind))impact(ctx,at,f,WORLD_COLORS[b.kind])
    else{
      ctx.globalAlpha=1-f;ctx.strokeStyle=WORLD_COLORS[b.kind]??'#fff'
      ctx.beginPath();ctx.ellipse(at.x,at.y,4+f*24,3+f*14,0,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
  }
  this.field.foreground(ctx,width)
 }
}
