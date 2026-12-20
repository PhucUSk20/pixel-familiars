import {lerp,type Point} from './free-skills'

export const strikes={
  'Sacred Sword': 790, 'Psycho Cut': 650, 'Shadow Claw': 720,
  'Close Combat': 1040, 'Play Rough': 1080, 'Drain Punch': 670,
  'Ice Punch': 700, 'Brick Break': 760, 'High Horsepower': 820,
  'Stomp': 800, 'Heavy Slam': 880, 'Body Press': 770
}
export type Strike=keyof typeof strikes
export const isStrike=(name:string):name is Strike=>Object.prototype.hasOwnProperty.call(strikes,name)
const {sin,min,max,PI}=Math
export const clamp=(v:number)=>max(0,min(1,v))
const smooth=(u:number)=>clamp(u)**2*(3-2*clamp(u))
const combo=(name:Strike)=>name==='Close Combat'||name==='Play Rough'
export const diving=(name:Strike)=>name==='Stomp'||name==='Heavy Slam'||name==='Body Press'
export const recoverMs=340

// One timeline drives the sprite, its shadow, trails, and all contact points.
// Keep a fixed reach in sprite pixels even when the opponent is across the map.
export function path(name:Strike,start:Point,target:Point,q:number,size=1){
  const dx=target.x-start.x,dy=target.y-start.y,d=Math.hypot(dx,dy)
  const side=dx>=0?1:-1
  const wind=clamp(-q),t=clamp(q)
  const reach=name==='Sacred Sword'?55:diving(name)?16:37
  const stop=max(.48,1-reach*size/max(1,d))
  let amount=0,lift=0,lean=0,squash=0,jolt=0
  const prep=q<0||Object.is(q,-0)?wind:1-smooth(t/.23)
  if(name==='Psycho Cut'){
    lean=.2*sin(PI*min(1,t*2))
    jolt=-7*sin(PI*t)
  }else if(diving(name)||name==='Brick Break'){
    const chop=name==='Brick Break',press=name==='Body Press'
    const drop=smooth((t-.64)/.36)
    amount=chop?smooth(t/.88):smooth(t/.79)
    const height=chop?39:press?55:name==='Stomp'?66:83
    lift=min(size*height,max(14,min(start.y,target.y)-52*size))*(smooth(t/.48)-drop)
    lean=(press?.44:chop?.28:.21)*drop-.19*sin(PI*t)
    squash=.11*prep-.08*sin(PI*t)+.09*drop
  }else if(combo(name)){
    const play=name==='Play Rough'
    amount=smooth(t/.36)
    const u=clamp((t-.34)/.66)
    const beat=sin(PI*u*(play?4:6))
    lift=(sin(PI*min(1,t/.36))*(play?43:8)+beat*(play?13:4))*size
    jolt=-Math.abs(beat)*(play?15:10)
    lean=.2*beat+.1*amount
  }else if(name==='High Horsepower'){
    amount=t*t*(1.8-.8*t)
    lift=11*Math.abs(sin(PI*(t+t*t)*2))*size
    lean=.22*t-.12*sin(PI*4*t)
  }else{
    // Accelerate out of the windup, keep the last few frames for the actual strike.
    const slash=name==='Sacred Sword'||name==='Shadow Claw'
    amount=smooth((t-.11)/(slash?.67:.88))
    lean=.24*amount-.1*sin(PI*t)
    lift=(slash?9:13)*sin(PI*t)*size
    if(slash)lean+=.19*sin(PI*clamp((t-.65)/.35))
  }
  const foot=lerp(start,target,amount*stop)
  foot.x+=side*(jolt-10*prep)*size
  return {x:foot.x,y:foot.y-lift+5*prep*size,foot,lift,angle:side*(lean-.17*prep),squash}
}
export function pose(c:CanvasRenderingContext2D,name:Strike,start:Point,to:Point,q:number,size=1,age=0){
  const p=path(name,start,to,q,size)
  const f=clamp((age-55)/(recoverMs-55))
  const hold=1-smooth(f)
  c.translate((p.x-start.x)*hold,(p.y-start.y)*hold-20*size*sin(f*PI))
  const compress=(p.squash+.12*sin(PI*clamp(age/130)))*hold
  c.rotate(p.angle*hold)
  c.scale(1+compress,1-compress)
}
// The target flinches on each light contact. Final recoil belongs to the world.
export function comboKick(name:string,t:number){
  if((name!=='Close Combat'&&name!=='Play Rough')||t<.34||t>=1)return 0
  return sin(PI*(t-.34)/.66*(name==='Play Rough'?4:6))
}
