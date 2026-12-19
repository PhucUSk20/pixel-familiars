import {loreMove} from './lore-art'
import {cinematicMoves} from './cinematic-art'
import {enhance} from './combat-art'
import {stageMove} from './skill-stage'
import { FREE_SKILLS } from './free-life'
import { repertoire, type ArenaMove } from './arena-repertoire'
import { bolt, disc, lerp, orb, ring, sparks, stroke, SKILL_ART, type Point, type SkillArt } from './free-skills'
import type { SocialActor } from './social-world'

type Pen = CanvasRenderingContext2D
type Style = 'dive'|'tide'|'rift'|'ice'|'stars'|'prism'|'crash'|'stone'|'storm'
function signature(name:string,style:Style,color:string,deep:string) {
  const light='#fffbe8'
  const art:SkillArt={
    palette:[color,deep,light],
    charge(c,p,q,ms){
      for(let i=0;i<3;i++)ring(c,p,8+(1-q)*22,color,.4,1,ms*.004+i*Math.PI/3)
      sparks(c,p,35-24*q,light,9,ms)
      orb(c,p,2+q*7,color,deep)
    },
    travel({ctx:c,from,head:p,to,q,ms}){
      const angle=Math.atan2(to.y-from.y,to.x-from.x)
      if(style==='stars'||style==='prism'){
        for(let i=-2;i<=2;i++){
          const a={x:to.x+i*36,y:to.y-94-Math.abs(i)*9},b=lerp(a,p,q)
          stroke(c,a,b,5,i%2?deep:color);stroke(c,a,b,2,light)
          orb(c,b,4,color)
        }
        if(style==='prism')bolt(c,from,p,color,ms,3,4)
      }else if(style==='ice'){
        for(let i=-4;i<=4;i++){
          const end={x:p.x-Math.sin(angle)*i*6*q,y:p.y+Math.cos(angle)*i*6*q}
          stroke(c,lerp(from,end,.18),end,2,i%2?color:light);sparks(c,end,6,color,3,ms)
        }
      }else if(style==='stone'){
        for(let i=0;i<7;i++){
          const t=i/7,h=44*Math.sin(Math.min(1,Math.max(0,q-t)*2)*Math.PI)
          const a=lerp(from,to,t)
          if(h<=0)continue
          c.fillStyle=deep;c.beginPath();c.moveTo(a.x-9,a.y+12);c.lineTo(a.x+6,a.y-h);c.lineTo(a.x+9,a.y+12);c.fill()
          stroke(c,{x:a.x-6,y:a.y+10},{x:a.x+6,y:a.y-h},3,color)
        }
      }else if(style==='rift'){
        for(const a of [from,p]){
          disc(c,a,11,deep);ring(c,a,15,color,.65,3,ms*.005)
          ring(c,a,18,light,.65,1,-ms*.003)
        }
      }else if(style==='tide'){
        for(let i=0;i<5;i++){
          const a={x:from.x+Math.cos(i*1.257)*32,y:from.y+Math.sin(i*1.257)*26}
          orb(c,a,5,color,deep)
          const tip=lerp(a,to,q)
          stroke(c,a,tip,5,deep);stroke(c,a,tip,2,color)
        }
      }else if(style==='storm'){
        bolt(c,{x:p.x+12,y:p.y-120},p,color,ms,0,6)
      }else{
        stroke(c,from,p,6,deep)
        for(let i=0;i<4;i++)ring(c,lerp(from,p,1-i*.14),14-i*2,color,.35,2,angle+Math.PI/2)
        c.save();c.translate(p.x,p.y);c.rotate(angle)
        for(const s of [-1,1])stroke(c,{x:-23,y:s*(style==='dive'?22:12)},{x:9,y:0},4,light)
        c.restore()
      }
      sparks(c,p,11,color,6,ms)
    },
  }
  return {name,art,rush:style==='dive'||style==='crash'||name==='Shadow Force'}
}
const extra:Record<string,ReturnType<typeof signature>>={
  ray:signature('Dragon Ascent','dive','#74fca5','#167369'),
  kyogre:signature('Origin Pulse','tide','#58ecff','#2349ba'),
  giratina:signature('Shadow Force','rift','#d698ff','#291434'),
  kyurem:signature('Glaciate','ice','#caffff','#458aca'),
  arceus:signature('Judgment','stars','#ffe376','#aa6431'),
  necrozma:signature('Light That Burns the Sky','prism','#ffef86','#ab74ff'),

  koraidon:signature('Collision Course','crash','#ff784b','#ab2632'),
}
// Only use named game moves here. Several encounter effects have narrative labels.
const gameMoves=new Set([
  'portal-fists','hydro-pump','flash-cannon','giratina-ball','shadow-bomb','aura-sphere','psychic',
  'dragon-pulse','extreme-speed','psycho-boost','whirlpool','thunder','fire-blast',
  'precipice-blades','spacial-rend','roar-of-time','moongeist-beam','sunsteel-strike',
  'blue-flare','bolt-strike','oblivion-wing','core-enforcer','behemoth-blade',
  'behemoth-bash','dynamax-cannon','eternabeam','sacred-fire','aeroblast',
  'psystrike-orb','tera-starstorm','glacial-lance','astral-barrage','magma-storm',
  'earth-power','mist-ball','luster-purge','tera-blast','flamethrower','electro-drift',
])
const terrain:Record<string,ReturnType<typeof signature>>={
  'precipice-blades':signature('Precipice Blades','stone','#ffd347','#b63420'),
  thunder:signature('Thunder','storm','#fff56c','#3889ff'),
  whirlpool:signature('Whirlpool','rift','#85eeff','#1658ac'),
}
import {regigigasMoves} from './regigigas-skills'
const enhancedTitans=regigigasMoves.map(enhance)
const sets=new Map<string,ArenaMove[]>()
export function islandMoves(name:string){
  if(name==='regigigas')return enhancedTitans
  const cached=sets.get(name)
  if(cached)return cached
  const key=name==='ho-oh'?'hooh':name==='mega-rayquaza'?'ray':name.replace(/^(mega|primal)-/,'').split('-')[0]
  const moves=FREE_SKILLS.filter(s=>gameMoves.has(s.id)&&s.caster===key&&
    (key!=='calyrex'||s.id===(name.includes('ice')?'glacial-lance':'astral-barrage')))
    .sort((a,b)=>b.power-a.power)
    .map(s=>terrain[s.id]??{name:s.name,art:SKILL_ART[s.id],rush:s.kind==='rush'||s.id==='sunsteel-strike'||s.id==='bolt-strike'})
  if(key==='mewtwo'){
    const first=name.endsWith('-x')?'Aura Sphere':'Psystrike'
    moves.sort((a,b)=>Number(b.name===first)-Number(a.name===first))
  }
  if(key==='xerneas'){
    const art:SkillArt={...SKILL_ART['rainbow-beam'],travel({ctx,from,head,q,ms}){
      stroke(ctx,lerp(from,head,.64),head,5,'#ffa7dd')
      orb(ctx,head,7+q*5,'#ffd4ee','#a295ff')
      sparks(ctx,head,17,'#fff4fb',8,ms)
    }}
    moves.push({name:'Moonblast',art,rush:false})
  }
  if(extra[key])moves.unshift(extra[key])
  if(name==='necrozma-dawn'||name==='necrozma-dusk'){
    const dawn=name==='necrozma-dawn'
    moves.push({name:dawn?'Moongeist Beam':'Sunsteel Strike',art:SKILL_ART[dawn?'moongeist-beam':'sunsteel-strike'],rush:!dawn})
  }
  const result=cinematicMoves(name,repertoire(name,moves),stageMove).map(enhance).map(loreMove)
  if(!result.length)throw new Error('No island moves for '+name)
  sets.set(name,result)
  return result
}

export function islandPose(a:SocialActor,ms:number,phase:number){
  const left=Math.max(0,a.until-ms)
  const charge=a.state==='charge'?1-left/700:0
  const greet=a.state==='greet'?Math.sin(left*.012):0
  const play=a.state==='play'?Math.sin(left*Math.PI/800):0
  const recoil=a.state==='recover'?Math.max(0,(left-460)/340):0
  const stride=a.state==='roam'?Math.sin(phase):0
  return {charge, stride, lift:Math.abs(play)*19+Math.max(0,greet)*7+recoil*6,
    forward:play*14-charge*7+recoil*(a.reaction>0?-12:10),
    pose:{wing:Math.sin(phase*.65)*.5-charge*.27,head:greet*.22-charge*.17,
      arm:-charge*.82-play*.36,leg:stride*.17,tail:Math.sin(phase*.55)*.21,
      lean:charge*.13-recoil*.2+play*.13,lift:0}}
}

export function impact(c:Pen,p:Point,f:number,color:string){
  c.save();c.globalAlpha=1-f
  if(f<.18)disc(c,p,8+f*80,'#fffceb')
  ring(c,p,6+Math.sqrt(f)*39,color,.64,4*(1-f))
  for(let i=0;i<12;i++){
    const a=i*2.4,r=Math.sqrt(f)*(27+i%3*9)
    const at=(d:number)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d+f*f*14})
    stroke(c,at(r*.7),at(r),2,i%2?color:'#fffbe8')
  }
  c.restore()
}
