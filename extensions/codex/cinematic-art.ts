import {burn,shock,dragonArt,dragonSkills} from './dragon-art'
import {disc,lerp,ring,stroke,orb,type Point,type SkillArt} from './free-skills'
import type {ArenaMove} from './arena-repertoire'
type Pen=CanvasRenderingContext2D
const {sin,cos,PI,min,max}=Math,tau=2*PI
const white='#fffdf5',gold='#ffe374',pink='#ff5bbe',cyan='#64faff'
const add=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const polar=(p:Point,a:number,r:number)=>add(p,r*cos(a),r*sin(a))
const unit=(q:number)=>max(0,min(1,q))
const psyche='Psystrike',blast='Aeroblast',fire='Sacred Fire',pulse='Origin Pulse',rock='Precipice Blades'
export const ascent='Dragon Ascent',mind=psyche+' (Anime)',wind=blast+' (Anime)'
export const cinematic=new Set([...dragonSkills,psyche,mind,wind,fire,pulse,rock,ascent])
function light(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent')
  c.save();c.globalCompositeOperation='lighter'
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2);c.restore()
}
function tip(c:Pen,p:Point,a:number,l:number,w:number,color:string){
  const u=polar(p,a+PI/2,w),v=polar(p,a-PI/2,w),h=polar(p,a,l)
  c.fillStyle=color;c.beginPath();c.moveTo(u.x,u.y);c.lineTo(h.x,h.y);c.lineTo(v.x,v.y);c.fill()
}
function ray(c:Pen,p:Point,h:Point,r:number,color:string){
  stroke(c,p,h,r*2.2,color+'42');stroke(c,p,h,r,color);stroke(c,p,h,r*.47,white)
}
// A straight beam with an independently sized aperture and leading edge.
function beam(c:Pen,p:Point,h:Point,base:number,end:number,color:string){
  const a=Math.atan2(h.y-p.y,h.x-p.x)+PI/2
  for(const [scale,shade] of [[1.65,color+'38'],[1,color],[.64,white]] as const){
    const l=polar(p,a,base*scale),r=polar(p,a,-base*scale)
    const u=polar(h,a,end*scale),v=polar(h,a,-end*scale)
    c.beginPath();c.moveTo(l.x,l.y);c.lineTo(u.x,u.y);c.lineTo(v.x,v.y);c.lineTo(r.x,r.y)
    c.closePath();c.fillStyle=shade;c.fill()
  }
}
function originPulse(c:Pen,p:Point,to:Point,q:number,charge=1){
  const a=Math.atan2(to.y-p.y,to.x-p.x)
  const span=min(25,Math.hypot(to.x-p.x,to.y-p.y)*.22)
  for(let i=-3;i<=3;i++){
    const lane=i/3
    const source=polar(polar(p,a,charge*(18-26*lane*lane)),a+PI/2,lane*span*charge)
    const t=unit((q-.025*Math.abs(i))/(1-.025*Math.abs(i)))
    if(t>0){
      const h=lerp(source,polar(to,a+PI/2,lane*span),t)
      beam(c,source,h,3,3,i%2?'#3acaff':cyan)
      for(const side of [-1,1]){
        const k=(t*2.7+side*.25+i*1.61+6)%1
        const v=polar(lerp(source,h,k),a+PI/2,side*3.7)
        tip(c,v,a,17*t,1.3,cyan)
      }
      light(c,h,16,cyan)
    }
    disc(c,source,5*charge,'#258aff');disc(c,source,3*charge,white)
    ring(c,source,6*charge,cyan,.64,1.6,a+PI/2)
  }
}
function aeroblast(c:Pen,p:Point,to:Point,q:number){
  const a=Math.atan2(to.y-p.y,to.x-p.x)
  const merge=unit((q-.31)/.29),focus=merge*merge*(3-2*merge)
  const h=lerp(p,to,.65*unit(q/.34)+.35*unit((q-.58)/.42))
  const span=23*unit(q/.16)*(1-focus)
  if(focus<1){
    for(let i=-4;i<=4;i++){
      const v=polar(h,a+PI/2,span*i/4)
      beam(c,polar(p,a+PI/2,span*i/4),v,1.5,1.5,'#ffae34')
      light(c,v,8,gold)
    }
    ring(c,polar(p,a,14),18+30*unit(q*4),gold,.72,3*(1-focus),a+PI/2)
  }
  if(focus>0){
    beam(c,p,h,10*focus,10*focus,gold)
    light(c,h,36*focus,gold)
    for(let i=0;i<14;i++){
      const t=(q*3+i*.618)%1
      tip(c,polar(lerp(p,h,t),a+PI/2,(i%2?1:-1)*(11+3*sin(i))),a+PI,18*t,1.5,white)
    }
  }
  light(c,p,27,gold);disc(c,p,6,white)
}
function surge(c:Pen,p:Point,q:number,ms:number){
  light(c,p,60*q+1,'#55ffbb')
  for(let i=0;i<3;i++){
    const t=(ms*.0019+i/3)%1
    c.save();c.globalAlpha*=q*(1-t)
    ring(c,p,23+t*42,i?cyan:gold,.85,3*(1-t),i+q*3)
    c.restore()
  }
  for(let i=0;i<14;i++){
    const a=i*tau/14+ms*.003
    tip(c,polar(p,a,38+10*sin(i+q*9)),a+PI,17*q,2,i%3?white:gold)
  }
}
export function dashPoint(p:Point,to:Point,q:number){
  const t=unit((q-.18)/.82)
  return lerp(p,to,t*t)
}
function comet(c:Pen,p:Point,to:Point,q:number,ms:number){
  const v=dashPoint(p,to,q),a=Math.atan2(to.y-p.y,to.x-p.x)
  const run=unit((q-.18)*3)
  if(run<1)surge(c,v,1-run,ms)
  if(!run)return
  c.save();c.translate(v.x,v.y);c.rotate(a)
  const length=min(202,Math.hypot(v.x-p.x,v.y-p.y)+60)
  const front=46*(1-unit((q-.82)/.18))
  // Fill the wake behind the rider while keeping the centre translucent.
  const wake=c.createLinearGradient(-length,0,front,0)
  wake.addColorStop(0,'#14dacc00');wake.addColorStop(.45,'#27f8e29c')
  wake.addColorStop(.78,'#84ffdc55');wake.addColorStop(1,'#e0ffffd9')
  c.beginPath();c.moveTo(front,0)
  c.quadraticCurveTo(-14,44*run,-length,36*run)
  c.lineTo(-length,-36*run);c.quadraticCurveTo(-14,-44*run,front,0)
  c.fillStyle=wake;c.fill()
  light(c,{x:-24,y:0},51*run,'#24dabb')
  for(const d of [-1,1]){
    c.save();c.scale(1,d)
    for(let i=0;i<3;i++){
      const w=(44-10*i)*run
      const g=c.createLinearGradient(-length,0,front,0)
      g.addColorStop(0,'transparent');g.addColorStop(.6,['#10f9d744','#50fff62e','#fff38b31'][i])
      g.addColorStop(1,['#30ffe9','#baffff','#ffffe0'][i])
      c.beginPath();c.moveTo(front,0)
      c.quadraticCurveTo(front-30,w,-length,w*.86)
      c.lineTo(-length,w*.2);c.quadraticCurveTo(3,w*.56,front,0)
      c.fillStyle=g;c.fill()
    }
    for(let i=0;i<12;i++){
      const t=(i*.618+q*4)%1
      const x=-length*.62*t,y=run*(7+24*t+13*sin(i*17+q*21))
      tip(c,{x,y},PI-.12,run*(25+52*t),i%3?4.3:1.1,i%4?i%2?cyan:white:'#ff739d')
    }
    c.beginPath();c.moveTo(front,0);c.quadraticCurveTo(0,38*run,-length*.8,24*run)
    c.lineWidth=2.5;c.strokeStyle='#ffffad';c.stroke();c.restore()
  }
  light(c,{x:front,y:0},38*run,cyan)
  c.restore()
}
function vortex(c:Pen,p:Point,r:number,t:number,x:boolean){
  const rim=x?'#c244ff':pink
  light(c,p,r*1.6,rim)
  const g=c.createRadialGradient(p.x-r*.18,p.y-r*.16,0,p.x,p.y,r)
  g.addColorStop(0,'#060416');g.addColorStop(.62,x?'#330a37':'#291238');g.addColorStop(1,rim)
  c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,r,0,tau);c.fill()
  for(let i=0;i<(x?6:12);i++){
    const a=t*4+i*2.4
    if(x){
      let last=polar(p,a,.27*r)
      for(let j=1;j<=6;j++){
        const next=polar(p,a+.17*sin(j*23+i+Math.floor(t*15)),r*(.28+j*.21))
        stroke(c,last,next,j%2?1:2,j%2?white:rim);last=next
      }
    }else{
      const b=polar(p,a,r*(.73+.18*sin(i+t*5))),v=polar(p,a+1.5,r*.95),h=polar(p,a+2.2,r*(.18+.14*cos(i*17)))
      c.beginPath();c.moveTo(b.x,b.y);c.quadraticCurveTo(v.x,v.y,h.x,h.y)
      c.strokeStyle=i%3?'#fe61d97f':'#ebcaff95';c.lineWidth=r*(.04+.033*sin(i*21+t*6));c.stroke()
    }
  }
  ring(c,p,r,rim,1,2);ring(c,p,r*1.04,white,1,1)
}
function eruption(c:Pen,p:Point,to:Point,q:number){
  const d=Math.sign(to.x-p.x)||1
  for(let i=0;i<7;i++){
    const t=unit((q-i*.121)*3.65)
    if(!t)continue
    const v=add(lerp(p,to,(i+1)/7),0,24+4*sin(i*8))
    const h=(32+i*7)*sin(t*2.8)
    c.save();c.translate(v.x,v.y);c.scale(d,1)
    light(c,{x:0,y:0},27,'#ff571e')
    ring(c,{x:0,y:0},18*t,gold,.24,2)
    const apex={x:12,y:-h}
    for(const side of [-1,1]){
      const a={x:side*14,y:0},b={x:side*8+4,y:-h*.57}
      c.beginPath();c.moveTo(0,0);c.lineTo(a.x,0);c.lineTo(b.x,b.y);c.lineTo(12,-h);c.fillStyle=side>0?'#361834':'#912724';c.fill()
      stroke(c,b,apex,2,'#ff5d18')
      tip(c,b,-1.3,h*.32,3,side>0?'#ff8031':'#ffbd36')
    }
    ray(c,{x:-4,y:0},{x:4,y:-h*.5},4,'#ff5b16')
    ray(c,{x:4,y:-h*.5},apex,3,gold)
    for(let j=0;j<8;j++)tip(c,{x:sin(j*11)*t*27,y:-t*(1-t)*(60+13*j)},j+t*4,6,3,j%2?'#5c2b32':gold)
    c.restore()
  }
}
function corridor(c:Pen,p:Point,to:Point,q:number,name:string){
  const a=Math.atan2(to.y-p.y,to.x-p.x),h=lerp(p,to,q)
  const flame=name===fire
  const color=flame?'#ff5418':pink
  ray(c,p,h,flame?17:24,color)
  for(let i=0;i<30;i++){
    const t=(q*1.6+i*.618)%1,b=i*17.71+q*14
    const v=lerp(p,h,t),r=(8+t*22)
    const u=polar(v,a+PI/2,r*sin(b))
    if(flame){
      light(c,u,11+t*12,i%2?gold:color)
      tip(c,u,a+PI+.32*cos(b),18+t*19,3+6*t,i%3?'#ff6222':gold)
      disc(c,u,2+t*4,i%2?gold:white)
    }else{
      tip(c,u,a+PI,28,2,i%2?'#ffb6e1':white)
      if(i%6===0)ring(c,v,r,pink,.34,2,a+PI/2)
    }
  }
  if(flame)for(const side of [-1,1])for(let i=0;i<8;i++){
    const v=polar(h,a+side*2.4,6+i*5)
    tip(c,v,a+side*(2+i*.12),41-i*3,6,'#ff8226')
    tip(c,v,a+side*(2+i*.12),32-i*3,3,gold)
  }
  light(c,h,42,color);orb(c,h,16,color,gold)
}
function art(name:string,x:boolean):SkillArt{
  const color=name===pulse?cyan:name===ascent?'#4dffb7':name===wind?gold:name===fire||name===rock?'#ff6924':x?'#bf49ff':pink
  return {
    palette:[color,name===pulse?'#2958bb':name===ascent?'#147669':name===rock||name===fire?'#ab3018':'#551f56',white],
    beam:name===wind||name===mind||name===pulse||name===fire,
    charge(c,p,q,ms,cue){
      if(name===pulse)return originPulse(c,p,cue?.target??add(p,1,0),0,q)
      if(name===ascent)return surge(c,cue?.body??p,q,ms)
      if(name===wind){
        const body=cue?.body??p
        light(c,body,66*q+1,'#9edfff')
        light(c,p,40*q+1,gold)
        ring(c,p,40-29*q,gold,.94,1+q)
        disc(c,p,10*q,gold);disc(c,p,7*q,white)
        return
      }
      const core=name===psyche&&x?add(p,0,-min(60,p.y*.54)*q):p
      for(let i=0;i<14;i++){
        const a=i*2.4+ms*.004
        tip(c,polar(core,a,52-28*q+7*sin(a*5)),a+PI,6+9*q,1.6,i%3?color:white)
      }
      if(name===psyche&&x)vortex(c,core,2+q*38,ms/1000,true)
      else{
        light(c,p,45*q+1,color);orb(c,p,2+q*14,color)
        for(let i=0;i<3;i++)ring(c,p,5+q*25,i?color:cyan,.52,2,ms*.004+i*PI/3)
      }
    },
    travel({ctx:c,from:p,to,q,ms,cue}){
      if(name===rock)return eruption(c,p,to,q)
      if(name===psyche){
        const high=min(60,p.y*.54)
        const path=(s:number)=>x?add(lerp(p,to,s*s),0,-high*(1-s*s)):
          add(lerp(p,to,1-(1-s)**2),0,-min(62,to.y*.55)*sin(PI*s))
        const v=path(q)
        for(let i=0;i<16;i++){
          const u=polar(path(max(0,q-.014*i)),i*2.4+q*9,18+i*1.18)
          tip(c,u,Math.atan2(p.y-v.y,p.x-v.x),12,1.5,i%2?color:cyan)
        }
        vortex(c,v,x?40-13*q:17+16*sin(q*2.1),ms/1000,x)
        return
      }
      if(name===ascent)return comet(c,cue?.body??p,to,q,ms)
      if(name===wind)return aeroblast(c,p,to,q)
      if(name===pulse)return originPulse(c,p,to,q)
      corridor(c,p,to,q,name)
    },
    impact(c,p,f){
      const u=Math.sqrt(f)
      c.save();c.globalAlpha*=1-f
      if(name===psyche){
        if(x&&f<.52)vortex(c,p,42*(1-f/.52),f*5,true)
        for(let i=-6;i<=6;i++){
          const v=add(p,i*5,23+5*sin(i))
          tip(c,v,-PI/2+i*.04,(26+39*cos(i*13)**2)*sin(u*PI),2,i%2?color:'#a466fc')
        }
      }
      light(c,p,48*(1-f)+1,color)
      ring(c,p,54*u,color,name===rock ? .35 : .8,4*(1-f))
      for(let i=0;i<23;i++){
        const a=i*2.4,r=(28+25*cos(i*7)**2)*u
        const v=polar(p,a,r)
        if(name===pulse)disc(c,v,1+i%4,i%2?white:cyan)
        else if(name===fire)light(c,add(v,0,-32*f),16*(1-f)+1,i%2?gold:color)
        else tip(c,v,a,19*(1-f),2.5,i%3?color:white)
      }
      c.restore()
    }
  }
}
export function cinematicMoves(form:string,moves:ArenaMove[],stage:(m:ArenaMove)=>ArenaMove){
  return moves.flatMap(m=>{
    const variant=m.name==='Ice Burn'&&form==='kyurem-white'?burn:
      m.name==='Freeze Shock'&&form==='kyurem-black'?shock:
      m.name===psyche&&form.startsWith('mega-mewtwo-')?mind:m.name===blast&&form==='lugia'?wind:undefined
    const main=cinematic.has(m.name)?{...m,art:dragonSkills.has(m.name)?dragonArt(m.name):art(m.name,form==='mega-mewtwo-x')}:stage(m)
    if(!variant)return [main]
    return [main,{...m,name:variant,art:dragonSkills.has(variant)?dragonArt(variant):art(variant,false),rush:false}]
  })
}
