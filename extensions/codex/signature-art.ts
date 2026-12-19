import {disc,lerp,ring,stroke,type Point,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
const {cos,sin,PI,max,min}=Math
const tau=PI*2,white='#fffaff',purple='#ad43ff',red='#ff1436',gold='#ffbd32'
const rainbow=['#ff588e','#ffbf76','#fff796','#6effcc','#54e1ff','#9981ff','#ff98f8']
const clamp=(x:number)=>min(1,max(0,x))
const add=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const radial=(p:Point,a:number,r:number)=>add(p,cos(a)*r,sin(a)*r)
function light(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,white);g.addColorStop(.19,color);g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,2*r,2*r)
}
function spike(c:Pen,p:Point,a:number,l:number,w:number,color:string){
  const v=radial(p,a,l),b=radial(p,a+PI/2,w),d=radial(p,a-PI/2,w)
  c.fillStyle=color;c.beginPath();c.moveTo(b.x,b.y);c.lineTo(v.x,v.y);c.lineTo(d.x,d.y);c.fill()
}
function flash(c:Pen,p:Point,r:number,color:string){
  light(c,p,r,color)
  for(let i=0;i<4;i++)spike(c,p,i*PI/2,r*(i%2?1:1.6),r*.1,white)
}
function spiral(c:Pen,p:Point,r:number,q:number,color:string){
  for(let j=0;j<8;j++){
    c.beginPath()
    for(let i=0;i<=20;i++){
      const a=j*2.4+q*9+i*.11,v=radial(p,a,r*(.28+i*.04+.09*sin(j*7)))
      c.lineTo(v.x,v.y)
    }
    c.strokeStyle=j%3?color:color+'70';c.lineWidth=1+j%4;c.stroke()
  }
}
export function blessing(c:Pen,p:Point,q:number){
  const foot=add(p,0,36)
  ring(c,foot,73*q+1,'#ffefbd',.31,2)
  for(let i=0;i<8;i++){
    const a=i*PI/4+q*.46,v=add(foot,69*cos(a),19*sin(a))
    const u=clamp((q-i*.035)*1.65)
    if(!u)continue
    const tip=add(v,0,-u*(103+26*cos(i*3)))
    const g=c.createLinearGradient(v.x-12,0,v.x+12,0)
    g.addColorStop(0,rainbow[i%7]+'00');g.addColorStop(.5,white);g.addColorStop(1,rainbow[i%7]+'00')
    c.fillStyle=g;c.fillRect(v.x-12,tip.y,24,v.y-tip.y)
    stroke(c,v,tip,2+u*2,white);flash(c,v,18*u,rainbow[i%7])
    flash(c,lerp(v,tip,(q*2+i*.38)%1),9,rainbow[i%7])
  }
}
function sigil(c:Pen,p:Point,t:number){
  const r=12+t*31
  disc(c,p,r,'#2712459e')
  for(let k=0;k<3;k++){
    c.beginPath()
    for(let i=0;i<6;i++){
      const v=radial(p,i*PI/3+t*(k%2?-1:1),r*(.66+.26*k))
      c.lineTo(v.x,v.y)
    }
    c.closePath();c.lineWidth=2;c.strokeStyle=k===1?white:'#ff81fc';c.stroke()
  }
  for(let i=0;i<24;i++){
    const a=i*PI/12
    spike(c,radial(p,a,r),a,8+11*sin(i*8+t*15),2,'#f998ff')
  }
  for(const side of [-1,1]){
    const a=add(p,-r*.51,r*.94*side),b=add(p,r*.51,-r*.94*side)
    stroke(c,a,b,10,'#cd44ff88');stroke(c,a,b,3,white)
  }
  light(c,p,9+25*t,'#ff76fc')
}
function gate(c:Pen,p:Point,r:number,q:number){
  disc(c,p,r,'#130725');ring(c,p,r,gold,1,4);ring(c,p,r-2,'#fc52ed',1,1)
  spiral(c,p,r*.78,q,'#9325c2')
}
function barrage(c:Pen,p:Point,q:number){
  const center=add(p,0,-48)
  c.save();c.translate(center.x,center.y);c.scale(1,.32)
  spiral(c,{x:0,y:0},79,q,purple);c.restore()
  for(let i=0;i<6;i++){
    const a=i*PI/3+.27+q*.4
    const v=add(p,cos(a)*79,sin(a)*53)
    const t=clamp((q-i*.121)*3.4)
    const j=sin(t*PI)
    gate(c,v,13+4*j,q)
    if(t<=0||t>=1)continue
    const h=lerp(v,p,j*j)
    stroke(c,v,h,13,'#370d57');stroke(c,v,h,7,'#c03de2')
    c.save();c.translate(h.x,h.y);c.rotate(a+PI);c.scale(.8+j*.44,.8+j*.44)
    ring(c,{x:-9,y:0},10,gold,.38,3,PI/2)
    for(let k=0;k<4;k++){
      const b={x:3+sin(k)*3,y:k*6-9}
      disc(c,b,6,'#21072f');disc(c,b,4.5,'#a03cb6');disc(c,add(b,1,-2),2,'#ff91ec')
    }
    disc(c,{x:-2,y:7},6,'#70178e');c.restore()
    if(j>.94)flash(c,h,27,'#ff48b9')
  }
}
function cannon(c:Pen,p:Point,to:Point,q:number,mega:boolean){
  const color=mega?'#e761ff':red
  const t=clamp((q-.23)*1.8)
  const head=lerp(p,to,t)
  const a=Math.atan2(to.y-p.y,to.x-p.x),l=Math.hypot(head.x-p.x,head.y-p.y)
  const r=(mega?47:22)*(.91+.09*sin(q*48))*clamp(t*5)
  if(t>0){
    c.save();c.translate(p.x,p.y);c.rotate(a)
    for(let i=9;i>0;i--){
      const w=i*r*.16
      c.fillStyle=i>6?color+'30':i>3?color:mega?white:'#250416'
      c.beginPath();c.moveTo(0,-w*.38);c.lineTo(l,-w);c.lineTo(l,w);c.lineTo(0,w*.38);c.fill()
    }
    for(let i=0;i<54;i++){
      const u=(i*.618+q*3)%1,d=sin(i*17)*r*(.52+u*1.1)
      spike(c,{x:u*l,y:d},PI,min(u*l,22+i%7*10),1+i%3,i%3?color:white)
    }
    for(let i=0;i<12;i++){
      c.beginPath()
      for(let k=0;k<=32;k++){
        const u=k/32
        c.lineTo(u*l,r*(.3+.86*u)*sin(i*17+q*27+u*5+.25*sin(k*19+i+q*47)))
      }
      c.lineWidth=i%3+1;c.strokeStyle=mega?(i%2?'#fff4ffb0':'#ce82ff99'):(i%2?'#ff1d29':'#4e0214');c.stroke()
    }
    if(mega)for(let i=0;i<5;i++){
      const u=(q*3+i/5)%1
      ring(c,{x:u*l,y:0},17+u*47,'#ffd4ffaf',.22,2,PI/2)
    }
    c.restore()
    for(let j=0;j<11;j++){
      const v=radial(head,a+PI/2,r*sin(j*13))
      light(c,v,r*.6+2,color)
    }
    flash(c,head,r+8,color)
  }
  if(mega)sigil(c,p,1-t*.47)
  else{
    disc(c,p,22,'#220615');spiral(c,p,43,q,red);light(c,p,18,red)
    for(let i=0;i<15;i++){
      const u=(i*.618+q*2)%1
      const v=add(lerp(head,p,u),0,sin(i*29+q*17)*32)
      disc(c,v,2+i%3,red)
    }
  }
}
export const finishers=new Set(['Nihil Light','Oblivion Wing','Hyperspace Fury'])
export function signatureArt(name:string):SkillArt|undefined{
  const geo=name==='Geomancy',mega=name==='Nihil Light',fury=name==='Hyperspace Fury'
  if(!geo&&!finishers.has(name))return
  const color=geo?'#8dffea':mega?'#e75eff':fury?purple:red
  return {
    palette:[color,'#240829',white],beam:!geo&&!fury,
    charge(c,p,q,ms,cue){
      const body=cue?.body??p
      if(geo)return blessing(c,body,q)
      if(mega)return sigil(c,lerp(p,cue?.target??p,.115*q),q)
      if(fury){
        spiral(c,body,59*q,q,purple)
        for(let i=0;i<6;i++)gate(c,radial(body,i*PI/3+q,49),2+9*q,q)
      }else{
        const v=add(p,0,-q*min(60,max(0,p.y-46)))
        spiral(c,v,42*q,q,red);light(c,v,2+29*q,red)
      }
    },
    travel({ctx:c,from,to,q}){
      if(fury)return barrage(c,to,q)
      const v=mega?lerp(from,to,.115):add(from,0,-min(60,max(0,from.y-46))*clamp((1-q)*5))
      cannon(c,v,to,q,mega)
    },
    impact(c,p,f){
      c.save()
      const t=Math.sqrt(f)
      if(geo){
        for(let i=0;i<36;i++){
          const a=i*2.4
          const v=add(p,cos(a)*73*(1-t),36+sin(a)*18-115*f)
          flash(c,v,4+6*sin(PI*t),rainbow[i%7])
        }
        light(c,p,39*(1-f)+1,'#fff6bf')
        c.restore();return
      }
      c.globalAlpha*=1-f
      const foot=add(p,0,24)
      ring(c,foot,104*t,color,.28,4)
      for(let i=0;i<40;i++){
        const a=i*2.4
        const v=add(radial(p,a,t*(47+39*sin(i*23))),0,38*f*f)
        if(mega)spike(c,v,a,54*(1-f),3,i%3?color:white)
        else disc(c,v,(1-f)*(3+i%6),i%3?'#290a31':color)
      }
      if(mega){sigil(c,p,1-f);flash(c,p,96*(1-f)+1,'#f3acff')}
      else{spiral(c,p,60*t,f,color);flash(c,p,48*(1-f)+1,color)}
      c.restore()
    }
  }
}
