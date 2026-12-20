import {strikeArt} from './strike-art'
import {isStrike} from './strike-motion'
import {disc,lerp,ring,orb,stroke,type Point} from './free-skills'
import type {ArenaMove} from './arena-repertoire'
const styles:Record<string,string>={
  'Phantom Force':'#a789ff','Shadow Sneak':'#ca60ff',
  'Wide Guard':'#5bedff','Metal Burst':'#b8dcff',
  Psychic:'#ff72bd',Psyshock:'#e781ff','Expanding Force':'#b680ff','Dark Pulse':'#a85cff'
}
export const stagedStyle=(name:string)=>Object.prototype.hasOwnProperty.call(styles,name)
const portal=(name:string)=>['Phantom Force','Shadow Sneak','Hyperspace Fury'].includes(name)
const ranged=(name:string)=>['Wide Guard','Metal Burst','Psychic','Psyshock','Expanding Force','Dark Pulse'].includes(name)
const {cos,sin,PI,min,max}=Math
const phase=(f:number)=>min(1,max(0,f))
type Pen=CanvasRenderingContext2D
const white='#fffbea'
function edge(c:Pen,p:Point,a:number,r:number,w:number,color:string){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  c.fillStyle=color;c.beginPath();c.moveTo(-r*.42,0);c.lineTo(0,w);c.lineTo(r,0);c.lineTo(0,-w);c.fill()
  c.fillStyle=white;c.beginPath();c.moveTo(0,0);c.lineTo(r,0);c.lineTo(0,-w*.6);c.fill();c.restore()
}
export function barrier(c:Pen,p:Point,color:string,f:number,hole=false){
  c.save();c.translate(p.x,p.y);c.scale(.63,1)
  const o={x:0,y:0},r=34+sin(f*14)*2
  disc(c,o,r,hole?'#160e31cb':color+'25')
  ring(c,o,r,color,1,3);ring(c,o,r-4,white,1,1)
  for(let i=0;i<8;i++){
    c.rotate(PI/4)
    edge(c,{x:r,y:0},PI/2,10,2,color)
    if(!hole)stroke(c,o,{x:r,y:0},1,color+'83')
  }
  c.restore()
}
export function lorePose(c:Pen,name:string,from:Point,to:Point,charge:number,q?:number){
  if(!portal(name))return false
  const sign=Math.sign(to.x-from.x)||1
  if(q===undefined){c.translate(-sign*6*charge,-4*charge);c.rotate(-sign*.16*charge);return true}
  const t=phase((q-.3)*4)*.89
  c.globalAlpha*=max(phase(1-q*4),phase((q-.55)*6))
  const lift=11*sin(PI*q)
  c.translate((to.x-from.x)*t,(to.y-from.y)*t-lift)
  c.rotate(sign*.09*sin(q*PI*3))
  return true
}
export const returnsFromStrike=(name:string)=>portal(name)
export function loreMove(move:ArenaMove):ArenaMove{
  const name=move.name
  if(isStrike(name))return {...move,rush:name!=='Psycho Cut',art:strikeArt(name)}
  if(!stagedStyle(name))return move
  const color=styles[name]
  return {...move,rush:!ranged(name),art:{
    palette:[color,'#392f65',white],
    charge(c,p,q,ms,cue){
      const at=cue?.body??p
      if(name==='Wide Guard')barrier(c,at,color,q)
      else{
        for(let i=0;i<8;i++){
          const a=i*PI/4+ms*.006,r=42-26*q
          edge(c,{x:at.x+r*cos(a),y:at.y+r*sin(a)},a+PI,5+q*6,1+q,color)
        }
        orb(c,p,3+q*8,white,color)
      }
    },
    travel({ctx:c,from,to,head,q,ms}){
      const a=Math.atan2(to.y-from.y,to.x-from.x)
      if(portal(name)){
        for(const [p,t] of [[from,phase(1-q*2)],[to,phase((q-.28)*5)*phase((1-q)*4)]] as const){
          c.save();c.globalAlpha*=t;barrier(c,p,color,q,true);c.restore()
        }
      }else if(ranged(name)){
        const dark=name==='Dark Pulse'
        for(let i=0;i<6;i++){
          const t=phase(q-i*.043),p=lerp(from,to,t),b=ms*.009+i*PI/3
          const r=sin(PI*t)*(name==='Expanding Force'?36:18)
          const v={x:p.x+r*cos(b),y:p.y+r*sin(b)}
          if(name==='Metal Burst'||name==='Psyshock')edge(c,v,a,21,5,color)
          else ring(c,v,6+(dark?11:6)*t,color,.46,2,a+PI/2)
        }
        orb(c,head,12,dark?'#271441':white,color)
        if(name==='Expanding Force')ring(c,to,52*q,color,.4,2)
        return
      }
      if(q<.56)return
      const t=(q-.56)/.44
      for(let i=0;i<3;i++){
        const b=a+(i-1)*.86,tick=phase(t*2-i*.48)
        if(!tick)continue
        const p={x:to.x+cos(b)*12,y:to.y+sin(b)*17}
        c.save();c.globalAlpha*=sin(PI*tick)
        ring(c,p,4+24*tick,color,1,3)
        for(let j=0;j<7;j++)edge(c,p,b+j*.898,12+20*tick,3,color)
        c.restore()
      }
    },
    impact(c,p,f){
      if(name==='Wide Guard'){barrier(c,p,color,f);return}
      for(let i=0;i<10;i++){
        const a=i*2.4,d=(18+i%4*7)*Math.sqrt(f)
        const v={x:p.x+cos(a)*d,y:p.y+sin(a)*d}
        edge(c,v,a,16*(1-f),3*(1-f),color)
      }
    }
  }}
}
