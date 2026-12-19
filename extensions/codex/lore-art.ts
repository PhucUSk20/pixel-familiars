import {disc,lerp,ring,orb,stroke,type Point} from './free-skills'
import type {ArenaMove} from './arena-repertoire'
const styles:Record<string,string>={
  'Sacred Sword':'#69f7ff','Psycho Cut':'#ef73ff','Shadow Claw':'#9651ff',
  'Close Combat':'#ff6441','Drain Punch':'#8afd97','Brick Break':'#ff893c','Ice Punch':'#79dfff',
  'Play Rough':'#ff99db','High Horsepower':'#ffa451','Body Press':'#aabaff','Stomp':'#ebcc84',
  'Phantom Force':'#a789ff','Shadow Sneak':'#ca60ff',
  'Wide Guard':'#5bedff','Metal Burst':'#b8dcff',
  Psychic:'#ff72bd',Psyshock:'#e781ff','Expanding Force':'#b680ff','Dark Pulse':'#a85cff'
}
export const stagedStyle=(name:string)=>Object.prototype.hasOwnProperty.call(styles,name)
const portal=(name:string)=>['Phantom Force','Shadow Sneak','Hyperspace Fury'].includes(name)
const mounted=(name:string)=>name==='High Horsepower'||name==='Stomp'
const cut=(name:string)=>['Sacred Sword','Psycho Cut','Shadow Claw'].includes(name)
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
function advance(name:string,q:number){
  return portal(name)?phase((q-.3)*4):1-(1-q)**(mounted(name)?1.5:2)
}
export function lorePose(c:Pen,name:string,from:Point,to:Point,charge:number,q?:number){
  if(!portal(name)&&(!stagedStyle(name)||ranged(name)))return false
  const sign=Math.sign(to.x-from.x)||1
  if(q===undefined){c.translate(-sign*6*charge,-(mounted(name)?12:4)*charge);c.rotate(-sign*.16*charge);return true}
  const t=advance(name,q)*.89
  if(portal(name))c.globalAlpha*=max(phase(1-q*4),phase((q-.55)*6))
  const lift=mounted(name)?9*Math.abs(sin(q*PI*4))+18*sin(q*PI):11*sin(PI*q)
  c.translate((to.x-from.x)*t,(to.y-from.y)*t-lift)
  c.rotate(sign*(mounted(name)?.16:.09)*sin(q*PI*3))
  return true
}
export const returnsFromStrike=(name:string)=>portal(name)||stagedStyle(name)&&!ranged(name)
export function loreMove(move:ArenaMove):ArenaMove{
  const name=move.name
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
    travel({ctx:c,from,to,head,q,ms,cue}){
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
      }else{
        const body=cue?.body??from,t=advance(name,q)
        const p=lerp(body,to,t*.89)
        for(let i=-3;i<=3;i++){
          const d=i*6,v={x:p.x-sin(a)*d,y:p.y+cos(a)*d}
          edge(c,v,a+PI,15+sin(i*33+ms*.022)*9+sin(PI*q)*24,1.5,color)
        }
        if(mounted(name))ring(c,{x:p.x,y:p.y+24},8+19*((q*4)%1),color,.27,2)
      }
      if(q<.56)return
      const t=(q-.56)/.44
      for(let i=0;i<3;i++){
        const b=a+(i-1)*.86,tick=phase(t*2-i*.48)
        if(!tick)continue
        const p={x:to.x+cos(b)*12,y:to.y+sin(b)*17}
        c.save();c.globalAlpha*=sin(PI*tick)
        if(cut(name)){
          c.translate(p.x,p.y);c.rotate(name==='Shadow Claw'?a-.7:b)
          c.beginPath();c.moveTo(-34,-36);c.quadraticCurveTo(32,-4,24,46);c.quadraticCurveTo(15,0,-34,-36)
          c.fillStyle=color;c.fill();c.strokeStyle=white;c.lineWidth=1.5;c.stroke()
        }else{
          ring(c,p,4+24*tick,color,1,3)
          for(let j=0;j<7;j++)edge(c,p,b+j*.898,12+20*tick,3,color)
        }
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
