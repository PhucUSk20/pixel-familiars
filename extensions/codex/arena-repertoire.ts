import {gardenArt} from './garden-skills'
import { FORM_DATA, MOVE_DATA, type RecordedMove } from './arena-move-data'
import { bolt, disc, lerp, orb, ring, sparks, stroke, type SkillArt } from './free-skills'

export interface ArenaMove {
  name:string
  art:SkillArt
  rush:boolean
  data?:RecordedMove
}
const shades:Record<string,string>={
  normal:'#e8dfc7',fighting:'#ff814e',flying:'#cbdfff',poison:'#c88aff',ground:'#dc9961',
  rock:'#dec185',bug:'#b4dc4a',ghost:'#a08af6',steel:'#cadcf7',fire:'#ff7645',water:'#4acaff',
  grass:'#78de65',electric:'#ffe448',psychic:'#ff90cc',ice:'#98f4ff',dragon:'#9486ff',
  dark:'#ad84ae',fairy:'#ffa4db',stellar:'#fffbd2',
}

/** Visual motifs for moves whose descriptions specify the path or shape of the attack. */
const featured:Record<string,string[]>={
  reshiram:['Blue Flare','Fusion Flare'],zekrom:['Bolt Strike','Fusion Bolt'],
  'kyurem-white':['Ice Burn','Fusion Flare'],'kyurem-black':['Freeze Shock','Fusion Bolt'],
  'necrozma-normal':['Photon Geyser','Prismatic Laser'],
  'necrozma-dawn':['Moongeist Beam','Photon Geyser','Prismatic Laser'],
  'necrozma-dusk':['Sunsteel Strike','Photon Geyser','Prismatic Laser'],
  'necrozma-ultra':['Light That Burns the Sky','Photon Geyser','Prismatic Laser'],
  'zygarde-complete':['Core Enforcer','Thousand Arrows','Thousand Waves',"Land’s Wrath"],
  'mega-zygarde-complete':['Nihil Light','Thousand Arrows','Thousand Waves'],
  'deoxys-attack':['Psycho Boost','Superpower'],'deoxys-defense':['Iron Defense','Recover','Psycho Boost'],
  'deoxys-speed':['Extreme Speed','Agility','Psycho Boost'],
  'eternatus-eternamax':['Eternabeam','Dynamax Cannon'],
}
const cache=new Map<number,ArenaMove>()
const special=new Set(['Fusion Flare','Fusion Bolt','Ice Burn','Freeze Shock','Photon Geyser','Prismatic Laser','Nihil Light','Thousand Arrows','Thousand Waves'])

export function recordedArt(id:number):ArenaMove {
  const saved=cache.get(id)
  if(saved)return saved
  const data=MOVE_DATA[id],{name,category,type,flags,power}=data
  const color=shades[type]??'#fff',light='#fffced',deep='#30315c'
  const physical=category===2,status=category===1
  const radius=4+Math.min(200,power)/25
  const rush=!status&&flags.includes(1)
  const art:SkillArt={
    palette:[color,deep,light],
    charge(c,p,q,ms){
      if(flags.includes(2))ring(c,p,30*(1-q)+6,light,.8,2)
      sparks(c,p,27-19*q,color,7,ms)
      if(status)ring(c,p,6+q*14,color,.45,2)
      else orb(c,p,2+radius*q,color,deep)
    },
    travel({ctx:c,from,head,to,q,ms}){
      const angle=Math.atan2(to.y-from.y,to.x-from.x)
      if(name==='Swift'){
        for(let i=0;i<6;i++){
          const t=Math.max(0,q-i*.055),p=lerp(from,to,t)
          const sway=Math.sin(t*Math.PI)*(i%2?1:-1)*(8+i*4)
          c.save();c.translate(p.x-Math.sin(angle)*sway,p.y+Math.cos(angle)*sway)
          c.rotate(ms*.009+i);c.fillStyle=i%2?'#fff8b3':'#ffc340';c.beginPath()
          for(let k=0;k<10;k++){
            const r=k%2?3:8
            c.lineTo(Math.cos(k*Math.PI/5)*r,Math.sin(k*Math.PI/5)*r)
          }
          c.closePath();c.fill();c.restore()
        }
      }else if(name==='Ice Beam'){
        stroke(c,from,head,6,'#64bbff')
        bolt(c,from,head,light,ms,3,2,4)
        for(let i=0;i<7;i++){
          const p=lerp(from,head,(i/7+ms*.002)%1)
          for(let j=0;j<3;j++){
            const dx=5*Math.cos(j*Math.PI/3),dy=5*Math.sin(j*Math.PI/3)
            stroke(c,{x:p.x-dx,y:p.y-dy},{x:p.x+dx,y:p.y+dy},1,'#ceffff')
          }
        }
      }else if(name==='Blizzard'){
        for(let i=0;i<48;i++){
          const t=(i*.618+ms*.0016)%1,p=lerp(from,head,t)
          const r=Math.sin(ms*.007+i*2.4)*t*35
          const a={x:p.x-r*Math.sin(angle),y:p.y+r*Math.cos(angle)}
          stroke(c,a,{x:a.x-9*Math.cos(angle),y:a.y-9*Math.sin(angle)},i%3+1,i%2?'#affaff':light)
        }
      }else if(name==='Thunderbolt'){
        bolt(c,from,head,'#ffbd38',ms,0,5,14)
        sparks(c,head,19,'#fff9bb',9,ms)
      }else if(name==='Thunder'){
        const sky={x:to.x+27,y:Math.max(-16,to.y-244)}
        const tip=lerp(sky,to,Math.min(1,q*2.5))
        bolt(c,sky,tip,'#819cff',ms,9,7,22)
        if(q>.4){
          ring(c,to,12+(q-.4)*60,'#ffe881',.36,2)
          sparks(c,to,32,'#cbf8ff',16,ms)
        }
      }else if(name==='Electro Ball'||name==='Zap Cannon'){
        const r=name==='Zap Cannon'?20:13
        orb(c,head,r,'#59cfff','#4930a8')
        for(let i=0;i<6;i++){
          const a=ms*.006+i*Math.PI/3
          bolt(c,head,{x:head.x+Math.cos(a)*r*1.65,y:head.y+Math.sin(a)*r*1.65},'#fff78e',ms,i,2,5)
        }
        disc(c,head,r*.44,'#fffdeb')
      }else if(name==='Flamethrower'){
        for(let i=0;i<30;i++){
          const t=i/30,p=lerp(from,head,t)
          p.y+=Math.sin(i*1.3-ms*.015)*t*7
          disc(c,p,4+t*7,'#ff6328');disc(c,p,2+t*4,'#ffdf62')
        }
      }else if(name==='Hyper Beam'){
        stroke(c,from,head,16+Math.sin(ms*.05)*3,'#f97c40')
        stroke(c,from,head,11,'#ffce75');stroke(c,from,head,6,light)
        for(let i=0;i<4;i++)ring(c,lerp(from,head,(ms*.003+i*.25)%1),15,light,.32,2,angle+Math.PI/2)
      }else if(name==='Thousand Arrows'){
        for(let i=0;i<17;i++){
          const x=to.x+Math.sin(i*2.4)*36,y=to.y-105+110*((q*1.5+i*.17)%1)
          stroke(c,{x:x+4,y:y-16},{x,y},2,'#94ff88')
          stroke(c,{x:x-3,y:y-6},{x,y},2,light)
        }
      }else if(name==='Thousand Waves'){
        for(let i=0;i<6;i++)ring(c,lerp({...from,y:from.y+32},{...head,y:head.y+32},1-i*.12),12+i*2,'#8aff85',.32,2)
      }else if(name==='Photon Geyser'){
        for(const [width,tint] of [[32,'#ffc458'],[18,'#ff95c8'],[9,light]] as const)
          stroke(c,{x:to.x,y:to.y-145},{x:to.x,y:to.y+27},width*Math.sin(Math.PI*q),tint)
      }else if(name==='Prismatic Laser'||name==='Nihil Light'){
        for(let i=-3;i<=3;i++){
          const spread=i*Math.sin(q*Math.PI)*6
          const a=lerp(from,head,.5)
          a.x-=Math.sin(angle)*spread;a.y+=Math.cos(angle)*spread
          const tint=name==='Nihil Light'?(i%2?'#7efbad':light):['#ff7777','#ffbb56','#fbff68','#9fff97','#7eeaff','#a6a5ff','#ff9bfa'][i+3]
          stroke(c,from,a,3,tint);stroke(c,a,head,3,tint)
        }
      }else if(name==='Ice Burn'||name==='Freeze Shock'){
        for(let i=0;i<5;i++)ring(c,{x:head.x,y:head.y+12-i*6},9+i*3,'#aeedff',.42,2,Math.sin(ms*.006+i)*.35)
        if(name==='Freeze Shock')bolt(c,from,head,'#ffe967',ms,2,3,12)
        else sparks(c,head,20,'#ff9655',10,ms)
      }else if(name==='Fusion Bolt'||name==='Fusion Flare'){
        const sky={x:to.x,y:to.y-115},end=lerp(sky,to,q)
        if(name==='Fusion Bolt'){
          bolt(c,sky,end,'#67ceff',ms,1,9,13);bolt(c,sky,end,light,ms,1,3,13)
        }else for(let i=0;i<7;i++)orb(c,{x:end.x+Math.sin(i+ms*.01)*i,y:end.y-i*4},17-i*2,'#ff633a','#ffd754')
      }else if(status){
        ring(c,head,9+q*18,color,.5,2,ms*.002)
        sparks(c,head,11+q*12,light,7,ms)
      }else if(flags.includes(9)||flags.includes(17)){
        for(let i=0;i<4;i++)ring(c,lerp(from,head,1-i*.2),radius+3*i,color,.4,2,angle+Math.PI/2)
      }else if(rush){
        stroke(c,lerp(from,head,.5),head,4,color);sparks(c,head,12,color,8,ms)
      }else if(type==='electric'){
        const tint=power>=90?'#a5a4ff':'#72e7ff'
        const tail=lerp(from,head,.52)
        bolt(c,tail,head,tint,ms,id,4,13)
        sparks(c,head,13,color,7,ms)
      }
      else if(physical||flags.includes(18)||data.hits>1){
        for(let i=0;i<Math.min(6,data.hits);i++)orb(c,lerp(from,head,1-i*.12),radius,color,deep)
      }else{
        for(let i=1;i<=8;i++){
          const a=lerp(from,head,1-i*.045),b=lerp(from,head,1-(i-1)*.045)
          stroke(c,a,b,radius*(1-i/9),color)
        }
        orb(c,head,radius*.85,color,deep,light)
      }
    },
    impact(c,p,f,ms){
      if(name==='Protect'){
        ring(c,p,32,'#61ffc8',1,3)
        for(let i=0;i<3;i++)ring(c,p,32,'#b5ffe2',.45,1,i*Math.PI/3+f)
      }else if(name==='Shadow Claw'){
        for(let i=-1;i<=1;i++){
          const a={x:p.x-18+i*8,y:p.y+19},b={x:p.x+18+i*8,y:p.y-19}
          stroke(c,a,b,6*(1-f),'#351f57');stroke(c,a,b,2*(1-f),'#dfa9ff')
        }
      }else if(status){
        ring(c,p,10+f*23,color,.4,2)
        if(data.heal||flags.includes(13)){
          for(let i=0;i<4;i++){
            const x=p.x+Math.sin(i*2.4)*17,y=p.y+15-f*35-i*3
            stroke(c,{x:x-3,y},{x:x+3,y},2,'#9effb8');stroke(c,{x,y:y-3},{x,y:y+3},2,'#9effb8')
          }
        }else sparks(c,p,20,color,7,ms)
      }else if(special.has(name))disc(c,p,Math.max(1,18*(1-f)),light)
    },
  }
  const move={name,art,rush,data}
  cache.set(id,move)
  return move
}

export function repertoire(form:string,authored:ArenaMove[]):ArenaMove[]{
  const info=FORM_DATA[form]
  if(!info)return authored
  const pool=new Map<string,ArenaMove>()
  for(const id of info.moves){
    const move=recordedArt(id)
    if(form==='mega-zygarde-complete'&&move.name==='Core Enforcer')continue
    pool.set(move.name,move)
  }
  // Form replacements and the Ultra Z-Move aren't ordinary learnset entries.
  const replacements:Record<string,string>={'zacian-crowned':'Behemoth Blade','zamazenta-crowned':'Behemoth Bash','necrozma-ultra':'Light That Burns the Sky'}
  if(form==='zacian-crowned'||form==='zamazenta-crowned')pool.delete('Iron Head')
  for(const move of authored){
    if(pool.has(move.name)||move.name===replacements[form])
      pool.set(move.name,{...move,data:pool.get(move.name)?.data??{
        name:move.name,type:form==='necrozma-ultra'?'psychic':'steel',
        power:form==='necrozma-ultra'?200:100,category:form==='necrozma-ultra'?3:2,
        target:10,priority:0,flags:[],hits:1,heal:0
      }})
  }
  for(const [name,move] of pool){
    const art=gardenArt(name)
    if(art)pool.set(name,{...move,art})
  }
  const priority=[...new Set([...(featured[form]??[]),...authored.map(m=>m.name)])]
  const first=priority.flatMap(name=>pool.has(name)?[pool.get(name)!]:[])
  return [...first,...[...pool.values()].filter(m=>!priority.includes(m.name))]
}

/** A new visitor can continue a previous visitor's rotation instead of always starting at move one. */
export class MoveRotation {
  private queues=new Map<string,number[]>()
  constructor(private random:()=>number){}
  reset(form:string){
    this.queues.delete(form)
    this.queues.delete(form+'/clash')
  }
  private sinceElectric=4
  next(form:string,moves:ArenaMove[]){
    let queue=this.queues.get(form)
    if(!queue?.length){
      queue=moves.map((_,i)=>i)
      for(let i=queue.length-1;i>0;i--){
        const j=Math.floor(this.random()*(i+1))
        ;[queue[i],queue[j]]=[queue[j],queue[i]]
      }
      // Scatter signature attacks through the first few exchanges without fixing the opener.
      const highlights=new Set([moves[0].name,...(featured[form]??[])])
      const early=queue.filter(i=>highlights.has(moves[i].name))
      queue=queue.filter(i=>!highlights.has(moves[i].name))
      early.forEach((id,i)=>queue!.splice(2*i+Math.floor(this.random()*3),0,id))
      this.queues.set(form,queue)
    }
    // Defer shared electric coverage across visitors, preserving the shuffle bag.
    const generic=(i:number)=>moves[i].data?.type==='electric'&&!['Fusion Bolt','Bolt Strike','Electro Drift'].includes(moves[i].name)
    const alternate=this.sinceElectric<4 && generic(queue[0])?queue.findIndex(i=>!generic(i)):0
    const chosen=queue.splice(Math.max(0,alternate),1)[0]
    this.sinceElectric=generic(chosen)?0:this.sinceElectric+1
    return chosen
  }
}
