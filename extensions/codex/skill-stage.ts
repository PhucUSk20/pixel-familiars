import {pose} from './strike-motion'
import {lorePose} from './lore-art'
import {strike,tackle} from './dragon-art'
import {ascent,dashPoint,wind} from './cinematic-art'
import {terrainArt} from './terrain-art'
import {signatureArt} from './signature-art'
import {specialPose} from './combat-art'
import {legendArt} from './legend-art'
import type {ArenaMove} from './arena-repertoire'
import {disc,lerp,orb,ring,stroke, type Point,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
const {PI,cos,sin,min,max}=Math
const tau=PI*2, white='#fffbe7'
function halo(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,2*r,2*r)
}
function shard(c:Pen,p:Point,a:number,length:number,width:number,color:string){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  c.fillStyle=color;c.beginPath();c.moveTo(-length*.35,0);c.lineTo(0,width)
  c.lineTo(length,0);c.lineTo(0,-width);c.fill()
  c.fillStyle=white;c.beginPath();c.moveTo(0,0);c.lineTo(length,0);c.lineTo(0,-width*.66);c.fill()
  c.restore()
}
export function castPose(c:Pen,move:ArenaMove,from:Point,to:Point,charge:number,flight:number|undefined,scale=1){
  if(move.art.strike)return pose(c,move.art.strike,from,to,flight??-charge,scale)
  if(lorePose(c,move.name,from,to,charge,flight))return
  if(move.name===strike&&flight!==undefined){
    const v=tackle(from,to,flight)
    c.translate(v.x-from.x,v.y-from.y)
    c.rotate(Math.sign(to.x-from.x)*.24*flight)
    return
  }
  if(move.name===ascent&&flight!==undefined){
    const v=dashPoint(from,to,flight)
    c.translate(v.x-from.x,v.y-from.y)
    return
  }
  if(move.name===wind){
    const pull=flight===undefined?charge:Math.max(0,1-flight*6)
    c.rotate(-Math.sign(to.x-from.x)*pull*.23)
    return
  }
  if(specialPose(c,move.name,from,to,charge,flight))return
  const right=to.x>=from.x?1:-1
  const prep=flight===undefined?charge:0
  const release=flight===undefined?0:sin(PI*min(1,flight*2))
  const dash=move.rush&&flight!==undefined?sin(PI*flight):0
  const advance=move.name==='Shadow Force'&&flight!==undefined?
    (flight<.5?0:.84*min(1,(1-flight)/.18)):dash*.62
  const lift=10
  if(move.name==='Shadow Force'&&flight!==undefined)c.globalAlpha*=Math.max(0,1-flight*4,Math.min(1,(flight-.65)*9))
  c.translate((to.x-from.x)*advance+right*(release*9-prep*5),(to.y-from.y)*advance-lift*dash+prep*3)
  c.rotate(right*(release*.13+dash*.16-prep*.1))
}

// Layer choreography over the original move art without mutating shared move records.
export function stageMove(move:ArenaMove):ArenaMove{
  const {name,art:base}=move
  const legend=terrainArt(name)??signatureArt(name)??legendArt(name,base)
  if(legend)return {...move,art:legend}
  const [color]=base.palette
  const art:SkillArt={...base,
    charge(c,p,q,ms,cue){
      base.charge(c,p,q,ms,cue)
      c.save();c.globalCompositeOperation='lighter'
      for(let i=0;i<9;i++){
        const a=ms*.005+tau*i/9,r=(1-q)*32+9
        shard(c,{x:p.x+cos(a)*r,y:p.y+sin(a)*r},a+PI,3+q*7,1.6,color)
      }
      c.restore()
    },
    travel(paint){
      const {ctx:c,from,to,head,q,ms}=paint
      const a=Math.atan2(to.y-from.y,to.x-from.x)
      c.save()
      if(name==='Behemoth Blade'){
        c.translate(head.x,head.y);c.rotate(a-.65)
        const tint='#81dcff'
        for(let i=0;i<3;i++){
          c.fillStyle=[tint,'#fffbff','#9447c3'][i]
          c.beginPath();c.moveTo(0,-57);c.quadraticCurveTo(50-i*7,0,0,57)
          c.quadraticCurveTo(28-i*7,0,0,-57);c.fill()
        }
      }else if(name==='Psycho Boost'){
        const tint='#f591ff'
        for(let j=0;j<4;j++){
          const p=lerp(from,head,1-j*.19),r=38-j*5
          ring(c,p,r,tint,.44,3,a+PI/2)

        }
        stroke(c,from,head,6,tint);stroke(c,from,head,2,white)
      }else if(name==='Glaciate'||name==='Ice Burn'||name==='Freeze Shock'||name==='Ice Beam'){
        stroke(c,from,head,12,'#81caf56b')
        for(let i=0;i<19;i++){
          const p=lerp(from,head,i/19)
          p.y+=sin(i*15+ms*.005)*14
          shard(c,p,a+sin(i*22)*1.3,8+18*sin(PI*i/19),4,'#5fd4fd')
          if(name==='Ice Burn')orb(c,{x:p.x,y:p.y+cos(i*14)*15},3+i%4,'#ffec80','#ff6330')
        }
      }
      c.restore()
      c.save();base.travel(paint);c.restore()
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.54
      halo(c,head,23,color)
      for(let j=0;j<10;j++){
        const t=(ms*.001+j*.618)%1
        const p=lerp(head,from,t*.4)
        p.x-=sin(a)*sin(j*5)*16;p.y+=cos(a)*sin(j*5)*16
        shard(c,p,a+PI,13*(1-t),2,color)
      }
      c.restore()
    },
    impact(c,p,f,ms,cue){
      c.save();base.impact?.(c,p,f,ms,cue);c.restore()
      c.save()
      const flash=(1-f)**3
      const tint=color
      c.globalAlpha=flash;c.globalCompositeOperation='lighter'
      halo(c,p,59,tint)
      for(let i=0;i<18;i++){
        const a=i*2.4,r=Math.sqrt(f)*(48+29*sin(i*73))
        shard(c,{x:p.x+cos(a)*r,y:p.y+sin(a)*r+32*f*f},a,12+i%4*6,3,tint)
      }
      if(name==='Behemoth Blade'){
        for(let i=-1;i<=1;i++)shard(c,{x:p.x-22+i*9,y:p.y+24},-.9,96,5,'#e4a5ff')
      }
      c.restore()
    }
  }
  return {...move,art}
}

// This atlas was drawn facing right. The other arena sheets face left.
export const spriteScaleX=(form:string,direction:number)=>form==='zacian-crowned'?direction:-direction
