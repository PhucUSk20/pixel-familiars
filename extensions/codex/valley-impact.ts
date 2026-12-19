import {lerp,ring,stroke,type Point} from './free-skills'
type Pen=CanvasRenderingContext2D
const {sin,cos,PI,min,max,hypot}=Math
const waters=[[846,704,142,42],[962,670,42,53],[1050,594,60,22],[1214,679,63,25],[1272,507,58,19],[526,435,53,18],[710,402,38,15]]
function nearest(points:number[][],p:Point){
  const d=([x,y]:number[])=>hypot(x-p.x,y-p.y)
  return points.reduce((a,b)=>d(a)<d(b)?a:b)
}
function lake(c:Pen,p:Point,f:number,freeze:boolean){
  // Stay inside clear stretches of water between the bridges and banks.
  const [x,y,w,h]=nearest(waters,p)
  c.translate(x,y);c.scale(w,h)
  c.beginPath();c.arc(0,0,1,0,2*PI);c.clip()
  if(!freeze){
    for(let i=0;i<4;i++){
      const r=(f+i*.24)%1
      c.save();c.globalAlpha*=1-r
      ring(c,{x:0,y:0},r,'#dfffff',1,.035)
      ring(c,{x:0,y:0},r+.05,'#6cd9ed',1,.02)
      c.restore()
    }
    return
  }
  const r=.93*min(1,f*4,(1-f)*3)
  for(let i=0;i<16;i++){
    const point=(j:number)=>({x:r*cos(j*PI/8)*(.94+.06*sin(j*18)),y:r*sin(j*PI/8)})
    const a=point(i),b=point(i+1)
    c.fillStyle=i%3?'#92deffb8':'#d7ffffe0';c.beginPath()
    c.moveTo(.05,-.06);c.lineTo(a.x,a.y);c.lineTo(b.x,b.y);c.fill()
    stroke(c,a,b,.035,'#efffff')
    if(i%3===1)stroke(c,lerp(a,b,.47),{x:a.x*.34,y:a.y*.35},.016,'#fff')
  }
}
function gust(c:Pen,a:Point,b:Point,t:number){
  const angle=Math.atan2(b.y-a.y,b.x-a.x),dir=Math.sign(b.x-a.x)||1
  for(let i=0;i<44;i++){
    const trail=(i*.618)%1,u=t*1.46-trail*.46
    if(u<0||u>1)continue
    const v=lerp(a,b,u),d=sin(i*78)*(18+54*trail)
    const x=v.x-sin(angle)*d,y=v.y+cos(angle)*d
    c.save();c.translate(x,y);c.rotate(u*12+i)
    c.fillStyle=i%3?'#ffbada':'#fff1fb';c.beginPath();c.ellipse(0,0,5,2,0,0,PI*2);c.fill();c.restore()
    const base={x,y:y+32}
    stroke(c,base,{x:x+dir*16*sin(PI*u),y:y+23},2,'#b6ed78')
  }
}
export const terrainSkills=new Set(['Origin Pulse','Ice Beam','Thunder','Precipice Blades','Dragon Ascent','Sacred Fire'])
export function valleyImpact(c:Pen,name:string,p:Point,from:Point,f:number,trees:number[][],flight:boolean){
  c.save()
  if(name==='Thunder'&&!flight&&f<.31){
    c.globalAlpha=.34*max(0,1-f/.31)*(.6+.4*cos(46*f))
    c.fillStyle='#e4eeff';c.fillRect(-1586,-1586,4758,4164)
  }else if(name==='Sacred Fire'){
    const at=flight?lerp(from,p,f):p
    c.globalCompositeOperation='screen'
    const [nx,ny]=nearest(trees,at)
    for(const [x,y,r] of trees){
      const d=hypot(at.x-x,at.y-y)
      if(d>260&&(x!==nx||y!==ny))continue
      c.globalAlpha=(flight?f:1-f)*max(.38,1-d/300)
      const radius=r*2.1
      const glow=c.createRadialGradient(x,y,0,x,y,radius)
      glow.addColorStop(0,'#ffe475');glow.addColorStop(.55,'#ff711580');glow.addColorStop(1,'#ff411000')
      c.fillStyle=glow;c.fillRect(x-radius,y-radius,2*radius,2*radius)
    }
  }else if(name==='Dragon Ascent'&&flight)gust(c,from,p,f)
  else if(!flight){
    c.globalAlpha=min(1,(1-f)*2)
    if(name==='Origin Pulse'||name==='Ice Beam')lake(c,p,f,name==='Ice Beam')
    if(name==='Precipice Blades'){
      for(let i=0;i<7;i++){
        let prev=p
        for(let j=1;j<=6*min(1,f*6,(1-f)*3);j++){
          const a=i*2.4+sin(j*12+i)*.28
          const end={x:p.x+cos(a)*j*17,y:p.y+sin(a)*j*8}
          stroke(c,prev,end,8-j,'#2d181d')
          stroke(c,prev,end,(7-j)*.56,'#ff9034')
          prev=end
        }
      }
    }
  }
  c.restore()
}
