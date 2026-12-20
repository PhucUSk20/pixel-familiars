import {strikes} from './strike-motion'
import type {ArenaMove} from './arena-repertoire'
import {stagedStyle} from './lore-art'
import {cinematic} from './cinematic-art'
import {terrainNames} from './terrain-art'
import {finishers} from './signature-art'
import {stagedFinishers} from './combat-art'
import {disc,lerp,orb,ring,stroke,type Point,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
const {sin,cos,PI,min,max}=Math
const white='#fffdf6',tau=2*PI
const phase=(v:number)=>max(0,min(1,v))
const offset=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const polar=(p:Point,a:number,r:number)=>offset(p,r*cos(a),r*sin(a))
const solar='Light That Burns the Sky',rain='Judgment',ghost='Shadow Force',core='Core Enforcer'
const rend='Spacial Rend',time='Roar of Time',gale='Aeroblast',nova='Eternabeam'
const colors=new Map([[solar,'#ffd531'],[rain,'#ff5556'],[ghost,'#eb2899'],[core,'#9dff39'],
  [rend,'#ff83de'],[time,'#906aff'],[gale,'#72deff'],[nova,'#ff185b']])
export const legendDuration=(name:string)=>stagedStyle(name)||cinematic.has(name)||terrainNames.has(name)||colors.has(name)||finishers.has(name)||stagedFinishers.has(name)?1200:0
export const flightTime=(move:ArenaMove)=>move.art.strike?strikes[move.art.strike]:legendDuration(move.name)

function glow(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color);g.addColorStop(.38,color+'75');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,2*r,2*r)
}
function star(c:Pen,p:Point,r:number,color:string,a=0){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<8;i++){
    const v=polar(p,a+i*PI/4,i%2?r*.1:r)
    c.lineTo(v.x,v.y)
  }
  c.closePath();c.fill()
}
function ray(c:Pen,p:Point,b:Point,w:number,color:string){
  stroke(c,p,b,w*2,color+'3a');stroke(c,p,b,w,color);stroke(c,p,b,w*.44,white)
}
function sky(p:Point,sun=false){return {x:p.x,y:max(sun?64:24,p.y-94)}}
// Tapered, asymmetric fragments keep the silhouette sharp at small Valley scales.
function splinter(c:Pen,p:Point,a:number,length:number,width:number,color:string){
  const tip=polar(p,a,length),l=polar(p,a-PI/2,width),r=polar(p,a+PI/2,width)
  c.fillStyle=color;c.beginPath();c.moveTo(l.x,l.y);c.lineTo(tip.x,tip.y)
  c.lineTo(r.x,r.y);c.lineTo(p.x,p.y);c.fill()
}
function flare(c:Pen,p:Point,r:number,color:string){
  c.save();c.globalCompositeOperation='lighter'
  glow(c,p,r,color)
  c.translate(p.x,p.y);c.scale(1.85,.065);glow(c,{x:0,y:0},r,white)
  c.restore()
}
function heavens(c:Pen,from:Point,to:Point,q:number,sun:boolean,tint:string){
  const peak=sky(lerp(from,to,.68),sun)
  if(sun){
    const t=phase((q-.56)/.44),p=lerp(lerp(sky(from,true),peak,phase(q/.56)),to,t*t*t)
    const r=25+25*phase(q*2)+2*sin(q*28)
    glow(c,p,r*2,'#ff9222')
    for(let i=0;i<54;i++){
      const a=i*2.4+q*.6
      splinter(c,polar(p,a,r*.85),a+.18*sin(i),r*(.45+.38*sin(i*34+q*12)),i%4+1,i%3?'#ffb30a99':'#98fff6aa')
    }
    orb(c,p,r,'#ffed54','#ff8210')
    c.save()
    for(let i=0;i<9;i++){
      const a=i*2.4+q*4
      c.beginPath();c.ellipse(p.x,p.y,r*(1.02+i%3*.12),r*(.46+.29*sin(a)),a*.45,a,a+1.9)
      c.strokeStyle=i%2?'#52eaaaab':'#fffce9';c.lineWidth=i%3+1;c.stroke()
    }
    c.restore()
    flare(c,p,r*.86,'#fff292');return
  }
  const start=offset(from,0,-34),high=sky(from)
  const p=q<.18?lerp(start,high,q/.18):lerp(high,peak,phase((q-.18)*5))
  if(q<.38)ray(c,q<.18?start:high,p,7,tint)
  flare(c,p,36+10*sin(q*21),tint)
  star(c,p,22,white,q*2)
  for(let i=-8;i<=8;i++){
    const delay=.36+.16*(.5+.5*sin(i*19))
    const t=phase((q-delay)/(.48-.08*cos(i*5)))
    if(!t)continue
    const arc=(v:number)=>offset(lerp(peak,to,v),i*(9*v+8*sin(PI*v)),(i%3)*9*v-16*sin(PI*v))
    const h=arc(t)
    for(let j=0;j<6;j++)ray(c,arc(max(0,t-.055*j)),arc(max(0,t-.055*(j+1))),5-j*.83,i%3?tint:white)
    glow(c,h,t===1?24:12,tint);star(c,h,t===1?14:6,white)
    if(t===1)splinter(c,h,-PI/2+sin(i)*.5,15+12*sin(i+q*24),5,tint)
  }
}
function fissure(c:Pen,to:Point,q:number){
  const z=[offset(to,-59,4),offset(to,62,4),offset(to,-68,42),offset(to,55,42)]
  let h=z[0]
  for(let i=0;i<3;i++){
    const t=phase(q*3.25-i)
    if(!t)break
    h=lerp(z[i],z[i+1],t)
    stroke(c,z[i],h,14,'#113c30');ray(c,z[i],h,7,'#72ff35')
    for(let j=0;j<t*16;j++){
      const p=lerp(z[i],z[i+1],j/16)
      splinter(c,p,-1.57+.35*sin(j*9),14+12*sin(j*8+q*26),2,'#adff6aae')
      if(j%3===0)stroke(c,p,offset(p,9*sin(j),7),1,'#dfff9c')
    }
  }
  return h
}
function beam(c:Pen,from:Point,head:Point,q:number,name:string,color:string){
  const a=Math.atan2(head.y-from.y,head.x-from.x),length=Math.hypot(head.x-from.x,head.y-from.y)
  const w=(name===nova?24:name===gale?30:18)*(.85+.15*sin(q*33))
  c.save();c.translate(from.x,from.y);c.rotate(a)
  const spread=name===gale?1.5:1
  for(let i=10;i>=1;i--){
    const r=w*i/6
    c.fillStyle=color+(i>5?'12':'28')
    c.beginPath();c.moveTo(-r*.35,0)
    c.quadraticCurveTo(0,-r*.44,length*.38,-r*.7)
    c.bezierCurveTo(length*.76,-r,length,-r*spread*1.4,length+r*.48,0)
    c.bezierCurveTo(length,r*spread*1.4,length*.76,r,length*.38,r*.7)
    c.quadraticCurveTo(0,r*.44,-r*.35,0);c.fill()
  }
  for(let i=0;i<30;i++){
    const t=(q*2.2+i*.618)%1,d=sin(i*17)*(w+16)
    const p={x:t*length,y:d*(name===gale?t:1)}
    splinter(c,p,PI,min(t*length,8+i%8*7),i%4*.42+.3,i%3?color:white)
  }
  c.globalCompositeOperation='lighter'
  if(name===gale){
    for(let j=0;j<6;j++){
      c.beginPath()
      for(let k=0;k<=40;k++){
        const t=k/40,b=t*12-q*21+j*tau/6
        c.lineTo(t*length+cos(b)*t*15,(5+37*t)*sin(b))
      }
      c.strokeStyle=j%2?'#a5fcff99':'#78bdff87';c.lineWidth=j%3+1;c.stroke()
    }
  }else if(name===time){
    // A single rotating dial ahead of the original perspective rings.
    c.translate(length*.82,0);c.scale(.4,1);c.rotate(q*3)
    for(let k=0;k<48;k++){
      const a=k*PI/24
      splinter(c,polar({x:0,y:0},a,36),a,k%4?4:13,k%4?1:3,k%4?'#bab8ff':white)
    }
    ring(c,{x:0,y:0},34,'#c991ff')
  }else{
    for(const d of [-1,1]){
      c.beginPath()
      for(let i=0;i<=26;i++)c.lineTo(length*i/26,d*sin(PI*i/26)**.55*(25+11*sin(i*7+Math.floor(q*20))+8*cos(i*3)))
      c.strokeStyle='#ff6baf';c.lineWidth=1.7;c.stroke()
    }
  }
  c.restore()
  flare(c,head,w*1.7,color)
  orb(c,from,8+3*sin(q*22),color,white)
}
function tear(c:Pen,p:Point,a:number,r:number,color:string){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  for(const [d,tint] of [[0,color+'65'],[8,color],[15,white]] as const){
    c.fillStyle=tint;c.beginPath();c.moveTo(-22,-r)
    c.quadraticCurveTo(62-d,0,-22,r);c.quadraticCurveTo(9+d,0,-22,-r);c.fill()
  }
  c.restore()
}
export function legendArt(name:string,base:SkillArt,plate?:string):SkillArt|undefined{
  const tint=plate??colors.get(name)
  if(!tint)return
  return {
    palette:[tint,base.palette[1],white],beam:base.beam,
    charge(c,p,q,ms,cue){
      const origin=name===time||name===core||name===ghost?cue?.body??p:p
      const focus=name===solar?lerp(p,sky(p,true),q):name===rain?offset(p,0,-34*q):p
      const color=name===rain?tint:name===time?'#54dfff':tint
      c.save();base.charge(c,focus,q,ms,cue);c.restore()
      for(let i=0;i<24;i++){
        const a=i*2.4+q*3,r=9+((i*.618+1-q)%1)*56
        const v=polar(focus,a,r)
        if(name===ghost){
          const b=offset(origin,27*cos(a),16*sin(a))
          const top=offset(b,8*sin(ms*.02+i),-q*r)
          splinter(c,b,Math.atan2(top.y-b.y,top.x-b.x),q*r,8,tint);splinter(c,b,-PI/2,q*r,7,'#180c29')
        }else if(name===rain)ring(c,offset(focus,40*cos(a),13*sin(a)),5,color,.46,2,a)
        else splinter(c,v,a,4+q*14,1.4,i%3?color:white)
      }
      if(name===time||name===core)for(let i=0;i<3;i++){
        c.beginPath();c.moveTo(origin.x,origin.y)
        c.quadraticCurveTo(origin.x+35*cos(q*8+i*2),origin.y+42*sin(q*8+i*2),focus.x,focus.y)
        c.strokeStyle=color;c.lineWidth=3;c.stroke()
      }
      flare(c,focus,12+q*36,color);orb(c,focus,2+q*(name===solar?25:13),color,white)
      star(c,focus,q*(name===nova?56:27),white)
    },
    travel(paint){
      const {ctx:c,from,to,q}=paint
      const a=Math.atan2(to.y-from.y,to.x-from.x)
      if(name===solar||name===rain){
        if(name===rain&&!plate&&q>.54){
          c.save();c.globalAlpha*=.38*sin((q-.54)*PI/.46)
          base.travel({...paint,head:to,q:(q-.54)/.46});c.restore()
        }
        return heavens(c,from,to,q,name===solar,tint)
      }
      if(name===ghost){
        const p=q<.32?from:to,r=57*sin(PI*(q<.32?q/.32:(q-.32)/.68))
        glow(c,p,r*1.6+1,tint)
        c.save();c.translate(p.x,p.y);c.scale(.58,1)
        for(let i=0;i<48;i++){
          const b=i*2.4+q*4
          splinter(c,polar({x:0,y:0},b,r*.92),b+1,r*(.58+.38*sin(i*53+q*14)),5,i%3?'#200c32':'#ff368f')
        }
        disc(c,{x:0,y:0},r,'#10091e');ring(c,{x:0,y:0},r,tint,1,2);c.restore()
        c.save();c.globalAlpha*=phase(r/40);base.travel({...paint,head:p,from:p});c.restore()
        flare(c,p,r*.63+1,tint);star(c,p,r*.84,white)
        if(q>.77){
          const cut=phase((q-.77)*7)
          for(let i=-1;i<=1;i++){
            const v=offset(to,0,11*i)
            splinter(c,polar(v,a-.25,-76),a-.25,(186-32*Math.abs(i))*cut,6,i?tint:white)
          }
        }
        return
      }
      if(name===core){
        const h=fissure(c,to,q)
        base.travel({...paint,head:lerp(from,h,phase(q*12)),q:q*.89})
        flare(c,h,26,tint);star(c,h,20,white,q*6);return
      }
      const head=lerp(from,to,name===rend?q*q:1-(1-q)**2)
      if(name===rend){
        c.save();c.translate(head.x,head.y);c.rotate(.44);c.scale(1.45,1.45);c.translate(-head.x,-head.y)
        base.travel({...paint,head});c.restore()
        for(let i=0;i<34;i++){
          const t=(i*.618+q*3)%1
          const v=polar(polar(head,a+PI,22+t*75),a+PI/2,52*sin(i*13))
          splinter(c,v,a+PI,28*(1-t),1.7,i%3?'#ff8eefbe':white)
        }
        flare(c,head,28,tint);return
      }
      c.save();base.travel({...paint,head});c.restore()
      beam(c,from,head,q,name,tint)
    },
    impact(c,p,f,ms,cue){
      c.save();base.impact?.(c,p,f,ms,cue);c.restore()
      c.save();c.globalAlpha*=1-phase(f)
      const t=Math.sqrt(phase(f)),color=name===nova?'#ff9032':tint
      flare(c,p,92*(1-f)+1,color)
      ring(c,offset(p,0,24),18+87*t,color,.28,4*(1-f))
      for(let i=0;i<48;i++){
        const a=i*2.4,r=t*(54+51*sin(i*13))
        const v=offset(p,r*cos(a),r*sin(a)+46*f*f)
        splinter(c,v,a,32*(1-f)*(1+.6*cos(i*7)),1+i%3,i%4?color:white)
      }
      if(name===solar){
        const foot=offset(p,0,26),h=132*sin(PI*t),r=16+50*t
        const crown=offset(foot,0,-h)
        const column=c.createLinearGradient(p.x-r,0,p.x+r,0)
        column.addColorStop(0,'#ff741200');column.addColorStop(.26,'#ffb423')
        column.addColorStop(.5,'#fffef1');column.addColorStop(.74,'#ffb423');column.addColorStop(1,'#ff741200')
        c.fillStyle=column;c.fillRect(p.x-r,crown.y,r*2,h)
        for(let i=-10;i<=10;i++){
          const x=i*r*.13
          const v=offset(crown,x,15*sin(i*13+t*4)+18*(x/r)**2)
          glow(c,v,22+6*cos(i),'#ff9224')
          splinter(c,offset(foot,x*.7,0),-PI/2+.08*sin(i),h*(.8+.4*cos(i*8)),3,'#fff7a9')
        }
        c.save();c.translate(crown.x,crown.y);c.scale(1,.46)
        flare(c,{x:0,y:0},r*1.8,'#ffdf46');c.restore()
        ring(c,crown,r*1.35,'#ffef95',.26,3)
        flare(c,foot,r*1.45,'#ffab22')
      }else if(name===core){
        fissure(c,p,1)
        for(let i=-10;i<=10;i++){
          const b=offset(p,i*6,24+sin(i*8)*12)
          const a=-PI/2+i*.038,h=(63+88*cos(i*7)**2)*sin(PI*t)
          splinter(c,b,a,h,9,color)
          splinter(c,b,a,h*.82,4,white)
          splinter(c,offset(b,i*t*5,-85*sin(t*PI+i*.06)),i+t,10,5,'#36434b')
        }
      }else if(name===rend||name===ghost){
        for(const d of [-1,1])tear(c,offset(p,d*t*27,0),d*.82,92-t*35,tint)
      }else if(name===time||name===gale){
        for(let i=1;i<=4;i++)ring(c,p,12+t*i*19,i%2?white:tint,.53,2,i+f*3)
      }else for(let i=0;i<9;i++){
        const v=polar(p,i*2.4,t*(27+i*5))
        orb(c,v,3+18*(1-f),color,'#ff4516');star(c,v,17*(1-f),white,i)
      }
      star(c,p,57*(1-f),white,f);c.restore()
    }
  }
}
