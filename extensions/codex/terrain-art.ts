import {lerp,ring,stroke,type Point,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
const {PI,cos,sin,sqrt,min,max}=Math
const lime='#bbff46',green='#20ed92',ink='#102e34',light='#ffffd6'
const arrows='Thousand Arrows',waves='Thousand Waves'
export const terrainNames=new Set([arrows,waves,'Land\u2019s Wrath'])
const offset=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const clamp=(t:number)=>min(1,max(0,t))
function face(c:Pen,color:string,...xy:number[]){
  c.fillStyle=color;c.beginPath();c.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.closePath();c.fill()
}
function cell(c:Pen,p:Point,r:number,a:number){
  c.save();c.translate(p.x,p.y);c.rotate(a);c.scale(r,r)
  face(c,ink,-1,0,-.5,-.9,.5,-.9,1,0,.5,.9,-.5,.9)
  face(c,'#357561',-1,0,-.5,-.9,.5,-.9,.24,-.14)
  face(c,lime,-1,0,.24,-.14,.5,-.9,.5,.2,-.5,.52)
  c.restore()
}
function volley(c:Pen,p:Point,to:Point,q:number){
  const dir=Math.sign(to.x-p.x)||1
  // Fan out from the cells, bank above the target, then plunge together.
  for(let i=-7;i<=7;i++){
    const delay=.035*((i+7)*5%9)
    const t=clamp((q-delay)/(1-delay))
    if(!t)continue
    const spread=sin(i*2.4)
    const rise=min(105,max(10,to.y-14))*(.8+.18*cos(i*7))
    const fan=offset(lerp(p,to,.38),dir*spread*36,max(10-p.y,-44+i*13))
    const peak=offset(to,spread*56,-rise)
    const path=(s:number)=>{
      const turn=.41+.11*cos(i*17)
      const u=min(1,s/turn)
      if(s<turn)return lerp(lerp(p,fan,u),lerp(fan,peak,u),u)
      const v=(s-turn)/(1-turn)
      return lerp(peak,offset(to,i*2,sin(i*17)*6),v*(.5+.5*v))
    }
    const tip=path(t),tail=path(max(0,t-.03))
    c.beginPath()
    for(let j=0;j<=10;j++){
      const v=path(max(0,t-.029*(10-j)))
      c.lineTo(v.x,v.y)
    }
    c.strokeStyle='#8cff2580';c.lineWidth=5;c.stroke()
    c.strokeStyle=i%2?'#79ff29':lime;c.lineWidth=2.2;c.stroke()
    c.strokeStyle=light;c.lineWidth=.9;c.stroke()
    c.save();c.translate(tip.x,tip.y);c.rotate(Math.atan2(tip.y-tail.y,tip.x-tail.x))
    face(c,ink,13,0,-12,-6,-6,0,-12,6)
    face(c,green,12,0,-10,5,-4,0)
    face(c,lime,12,0,-10,-5,-4,0)
    face(c,light,11,0,-6,-1,-19,0,-6,1)
    c.restore()
  }
}
function surge(c:Pen,p:Point,to:Point,q:number){
  const d=Math.sign(to.x-p.x)||1
  for(let j=0;j<3;j++){
    const t=clamp(q-j*.135)
    if(!t)continue
    const v=lerp(p,to,t)
    c.save();c.translate(v.x,v.y);c.scale(d*min(1,t*7),min(1,t*7));c.globalAlpha*=1-j*.22
    for(let i=-2;i<=2;i++){
      const x=i*7,y=i*5,h=27+22*cos(i*.62)+5*sin(t*19+i)
      c.save();c.translate(x,y)
      face(c,'#008c68bc',-43,2,-21,-11,-10,-h*.8,3,-h,13,-h+5,5,-h+6,4,0)
      face(c,green,-36,1,-14,-9,-8,-h*.78,2,-h,12,-h+5,1,-h+6,-5,-10)
      face(c,lime,-13,-h*.6,-7,-h+4,3,-h-2,16,-h+6,4,-h+3,-4,-h+6)
      face(c,light,-9,-h+7,2,-h,13,-h+5,2,-h+2)
      cell(c,{x:-18+sin(t*13+i)*6,y:-h-6*cos(i+t*23)},4,t*7+i)
      c.restore()
    }
    c.restore()
  }
}
function fault(c:Pen,p:Point,to:Point,q:number){
  const fissure=[p]
  let last=p
  for(let i=1;i<=18;i++){
    const t=clamp(q*18-i+1)
    if(!t)break
    const v=offset(lerp(p,to,(i-1+t)/18),0,5*sin(i*11)*t)
    const branch=offset(v,13*sin(i),23*cos(i*7)*t)
    stroke(c,last,v,9,ink);fissure.push(v)
    stroke(c,v,branch,4,ink);stroke(c,v,branch,1.6,lime)
    const age=q-i/18
    if(age<.42&&i%2===0){
      const h=sin(PI*clamp((age+.05)/.47))*(27+12*sin(i))
      c.save();c.translate(v.x,v.y)
      face(c,ink,-13,2,-10,-h*.7,1,-h,9,-h*.8,14,1)
      face(c,'#416558',-10,-h*.7,1,-h,0,-6,-13,2)
      face(c,lime,-10,-h*.7,1,-h,9,-h*.8,1,-h*.88,-6,-h*.65,-13,2)
      cell(c,{x:7,y:-h-9},5,i+q*9)
      c.restore()
    }
    last=v
  }
  c.save();c.lineJoin="round";c.beginPath()
  for(const point of fissure)c.lineTo(point.x,point.y)
  c.strokeStyle=green;c.lineWidth=4;c.stroke()
  c.strokeStyle=light;c.lineWidth=1.5;c.stroke();c.restore()
}
export function terrainArt(name:string):SkillArt|undefined{
  if(!terrainNames.has(name))return
  return {
    palette:[lime,green,light],
    charge(c,p,q,ms,cue){
      const foot=offset(cue?.body??p,0,28)
      ring(c,foot,39*q,green,.28,2)
      for(let i=0;i<10;i++){
        const a=i*PI/5+ms*.004
        cell(c,offset(foot,38*cos(a),10*sin(a)-q*(16+14*cos(i*7))),5*q,a)
      }
    },
    travel({ctx:c,from,to,q}){
      if(name===arrows)return volley(c,from,to,q)
      const start=offset(from,0,26),end=offset(to,0,26)
      if(name===waves)surge(c,start,end,q)
      else fault(c,start,end,q)
    },
    impact(c,p,f){
      const foot=offset(p,0,24),u=sqrt(f)
      c.save();c.globalAlpha*=1-f
      ring(c,foot,56*u,green,.32,5*(1-f))
      ring(c,foot,47*u,light,.32,2)
      for(let i=0;i<17;i++){
        const a=i*2.4,x=cos(a)*u*53,y=sin(a)*u*15-(41+22*sin(i*9))*4*f*(1-f)
        const v=offset(foot,x,y)
        stroke(c,lerp(foot,v,.65),v,2,i%2?lime:green)
        cell(c,v,(4+i%5)*(1-f),a+f*7)
      }
      c.restore()
    }
  }
}
