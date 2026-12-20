import {disc,lerp,ring,stroke,type Point,type SkillArt} from './free-skills'
import {clamp,comboKick,diving,path,type Strike} from './strike-motion'

type Pen=CanvasRenderingContext2D
const {PI,sin,cos,min,max,atan2,sqrt}=Math
const white='#fffdf0',gold='#ffbf31'
const tint:Record<Strike,string>={
  'Sacred Sword':'#54e4ff','Psycho Cut':'#ff83eb','Shadow Claw':'#ba66ff',
  'Close Combat':gold,'Play Rough':'#ff9eda','Brick Break':'#ff9052',
  'Ice Punch':'#64ddff','Drain Punch':'#84fa69','Body Press':'#94bcff',
  'High Horsepower':'#ff9322','Stomp':'#edbb72','Heavy Slam':'#b9ddfa'
}
const offset=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const polar=(p:Point,a:number,r:number)=>offset(p,r*cos(a),r*sin(a))
const o={x:0,y:0}

function bloom(c:Pen,p:Point,r:number,color:string){
  if(r<=0)return
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color+'eb');g.addColorStop(.33,color+'6a');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2)
}
function spark(c:Pen,p:Point,a:number,r:number,w:number,color:string){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  c.fillStyle=color;c.beginPath();c.moveTo(-r*.34,0);c.lineTo(0,-w)
  c.lineTo(r,0);c.lineTo(0,w);c.fill()
  c.fillStyle=white;c.beginPath();c.moveTo(-r*.16,0);c.lineTo(0,-w*.62);c.lineTo(r*.87,0);c.fill()
  c.restore()
}
// A tapered, layered arc. The center remains open so the sprite stays readable.
function arc(c:Pen,p:Point,a:number,r:number,w:number,color:string,shade='#ffffff'){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  for(const [width,ink] of [[w*1.65,color+'4a'],[w,color],[w*.43,shade]] as const){
    c.fillStyle=ink;c.beginPath();c.moveTo(-r*.55,-r)
    c.bezierCurveTo(r*.34,-r*.56,r*.34,r*.56,-r*.55,r)
    c.bezierCurveTo(r*.34-width,r*.53,r*.34-width,-r*.53,-r*.55,-r)
    c.fill()
  }
  c.restore()
}
function glint(c:Pen,p:Point,r:number,n=4){
  c.save();c.translate(p.x,p.y);c.beginPath()
  for(let i=0;i<n*2;i++){
    const a=PI*i/n-PI/2,d=i%2?r*.39:r
    c.lineTo(cos(a)*d,sin(a)*d)
  }
  c.closePath();c.strokeStyle='#ff9e48';c.lineWidth=2;c.stroke()
  c.fillStyle='#fff496';c.fill();c.restore()
}
function hit(c:Pen,p:Point,a:number,k:number,color:string){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  bloom(c,o,39*k,color)
  for(let i=0;i<9;i++){
    const b=i*2.4
    spark(c,polar(o,b,12*k),b,(14+i%4*7)*k,2.8*k,color)
  }
  spark(c,o,.08,66*k,7*k,color)
  spark(c,o,-1.45,42*k,6*k,white)
  disc(c,o,6*k,white);c.restore()
}
function debris(c:Pen,p:Point,f:number,ice=false){
  for(let i=0;i<21;i++){
    const dir=i%2?1:-1,t=clamp(f*(1+i%5*.14))
    const v=offset(p,dir*(9+t*(25+i%7*8)),-4*t*(1-t)*(8+i%6*7)+sin(i*17)*7)
    c.save();c.globalAlpha*=1-t
    if(ice)spark(c,v,i+f*6,9+i%3*3,4,'#8eeaff')
    else{
      disc(c,v,4+9*t,i%2?'#b080514d':'#fbd49761')
      c.translate(v.x,v.y);c.rotate(i*3+t*8)
      c.fillStyle=i%3?'#b87949':'#edb777';c.fillRect(-3,-2,5+i%3,4)
      c.fillStyle='#ffdcad';c.fillRect(-3,-2,4,1)
    }
    c.restore()
  }
}
function scuffle(c:Pen,p:Point,t:number){
  c.save();c.translate(p.x,p.y)
  c.globalAlpha*=min(1,t*8)
  for(let i=0;i<14;i++){
    const a=i*2.4+2*t,r=20+sin(i*17+t*25)*7
    const v=polar(o,a,r)
    disc(c,v,15,'#a68fb5ac');disc(c,offset(v,0,-4),13,'#eeddeaac')
  }
  for(let i=0;i<8;i++)glint(c,polar(o,i*2.4+t*4,41+sin(t*24+i)*11),5+3*sin(i+t*16),5)
  c.restore()
}
function sweep(c:Pen,p:Point,q:number,side:number){
  const t=clamp((q-.63)/.37)
  if(!t)return
  c.save();c.translate(p.x,p.y);c.scale(side,.62);c.rotate(-.44)
  // The tip traces a circle around the wielder, ending across the opponent.
  const a=-4.9+t*5.34
  for(let i=0;i<28;i++){
    const u=i/28,b=a-u*min(4.7,t*6)
    const v=polar(o,b,73)
    stroke(c,v,polar(o,b-.2,73),2+12*(1-u),'#258dffc4')
    stroke(c,v,polar(o,b-.2,73),1+7*(1-u),'#64f5ff')
    stroke(c,polar(o,b,77),polar(o,b-.2,77),2,white)
    if(i%4===0)spark(c,polar(o,b,84),b+.68,13,2,gold)
  }
  const h=polar(o,a,73)
  bloom(c,h,32,'#5aeaff');spark(c,h,a,24,6,white);c.restore()
}
function fist(c:Pen,p:Point,a:number,color:string,t:number,ice:boolean){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  bloom(c,o,25,color)
  for(let i=0;i<8;i++){
    const b=i*2.4+t*7,v=polar(o,b,13+3*sin(i+t*14))
    if(ice)spark(c,v,b,10,4,color)
    else disc(c,v,2,color)
  }
  for(let i=0;i<4;i++)stroke(c,{x:-10,y:i*5-8},{x:7-Math.abs(i-1)*2,y:i*5-8},6,color)
  for(let i=0;i<4;i++)stroke(c,{x:-7,y:i*5-9},{x:6-Math.abs(i-1)*2,y:i*5-9},3,white)
  stroke(c,{x:-8,y:9},{x:1,y:3},6,color);stroke(c,{x:-7,y:9},{x:1,y:3},3,white)
  c.restore()
}

function prepare(c:Pen,name:Strike,q:number,ms:number,color:string){
  const p={x:23,y:-5}
  if(name==='Drain Punch'||name==='Ice Punch'){
    for(let i=0;i<12;i++){
      const t=(q*1.8+i*.37)%1,v=polar(p,i*2.4+q,10+35*(1-t))
      spark(c,v,i*2.4+q+PI,8*t,2,color)
    }
    fist(c,p,0,color,q,name==='Ice Punch')
  }else if(name==='Sacred Sword'){
    // Follow the blade held diagonally in the mouth of the Crowned sprite.
    const tip=offset(o,28+28*q,-2-28*q)
    stroke(c,{x:15,y:4},tip,6,color+'7e');stroke(c,{x:15,y:4},tip,2,white)
    bloom(c,tip,18,color);glint(c,tip,5+q*5)
  }else if(name==='Shadow Claw'){
    for(let i=-1;i<=1;i++)arc(c,{x:28,y:i*10},.5+q*.4,15+15*q,6,color,'#270934')
  }else if(name==='Psycho Cut'){
    arc(c,p,-.5+q*.5,12+29*q,12*q,color)
    bloom(c,p,27,color)
  }else if(name==='Play Rough'){
    for(let i=0;i<5;i++)glint(c,polar(o,ms*.005+i*1.257,37),6*q,5)
  }else if(name==='Close Combat'){
    for(const side of [-1,1]){
      const v={x:25+sin(ms*.022)*side*6,y:side*10}
      bloom(c,v,18,color);spark(c,v,side*.4,10,3,white)
    }
  }else if(name==='Brick Break'){
    const v={x:22-q*18,y:-12-33*q}
    bloom(c,v,25,white);spark(c,v,-1.3,25,5,white)
  }else{
    for(let i=0;i<12;i++){
      const t=(i*.31+ms*.002)%1
      const v={x:cos(i*4)*31,y:32-t*51*q}
      spark(c,v,-PI/2,16*t,2,color)
    }
    ring(c,{x:0,y:32},14+26*q,color,.27,2)
  }
}

function passage(c:Pen,name:Strike,t:number,p:Point,to:Point,a:number,color:string){
  const side=to.x>=p.x?1:-1
  if(name==='Psycho Cut'){
    const v=lerp(p,to,t)
    bloom(c,v,45,color)
    for(let i=3;i>=0;i--){
      c.save();c.globalAlpha*=1/(1+i*1.8)
      arc(c,polar(v,a,-i*11),a,44-i*3,14,color);c.restore()
    }
    for(let i=0;i<8;i++)spark(c,polar(v,a+PI+sin(i*65)*.61,12+(i*17+t*150)%59),a+PI,11,1.3,color)
  }else if(name==='Sacred Sword'){
    sweep(c,p,t,side)
    const u=clamp((t-.8)*5)
    if(u>0){
      for(const sign of [-1,1]){
        arc(c,lerp(p,to,u),a+sign*.88,64*u,12,color)
      }
    }
  }else if(name==='Shadow Claw'){
    const u=clamp((t-.61)/.39)
    for(let i=-1;i<=1;i++){
      const start=offset(p,side*15,i*10)
      const v=lerp(start,offset(to,side*i*11,i*8-14),u)
      arc(c,v,a+.83-u*1.53,20+u*34,9,color,'#270934')
    }
  }else if(name==='Play Rough'||name==='Close Combat'){
    if(t<.34)return
    const u=(t-.34)/.66,play=name==='Play Rough',beat=comboKick(name,t)
    if(play)scuffle(c,to,u)
    const v=offset(to,cos(u*27)*15,16*beat)
    hit(c,v,a+Math.sign(beat)*.61,.44+.64*Math.abs(beat),play?'#ff83d9':gold)
    if(!play)arc(c,v,a+beat*.77,40,7,gold)
  }else if(name==='Drain Punch'||name==='Ice Punch'){
    const v=polar(p,a,min(33,Math.hypot(to.x-p.x,to.y-p.y))*(.74+.26*t))
    fist(c,v,a,color,t,name==='Ice Punch')
    if(name==='Ice Punch')for(let i=0;i<7;i++)spark(c,polar(v,a+PI+i*.17-.51,19+i*2),a+PI,15,1.8,color)
  }else if(name==='Brick Break'){
    const u=clamp((t-.68)/.32)
    const v=lerp(offset(p,side*8,-42),to,u)
    bloom(c,v,28,white);arc(c,v,side*(u*1.2-.26),30+18*u,13,color)
    if(t>.52){
      c.save();c.translate(to.x-side*12,to.y)
      for(let i=-2;i<=2;i++){
        c.fillStyle='#a6e5ff51';c.fillRect(-8,i*12-6,16,11)
        c.strokeStyle='#beffff';c.strokeRect(-8,i*12-6,16,11)
      }
      c.restore()
    }
  }else if(name==='High Horsepower'){
    arc(c,polar(p,a,30),a,42,12,color)
    for(let i=-4;i<=4;i++){
      const v=polar(p,a+PI/2,i*9)
      if(Math.abs(i)>1)spark(c,v,a+PI,28+44*t+11*sin(t*38+i),5,color)
    }
    debris(c,offset(p,-side*16,32),(t*4)%1)
  }else{
    const u=clamp((t-.49)*2.3)
    const v=offset(p,0,27)
    if(name==='Stomp'){
      // Raise one hoof, then stamp its outline against the ground.
      c.save();c.translate(v.x+side*13,v.y);c.rotate(-side*.38*(1-u));c.scale(.69,1)
      c.lineCap='round'
      for(const [ink,w] of [[gold,7],[white,3]] as const){
        c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.arc(0,0,14,-.62,PI+.62);c.stroke()
      }
      c.restore()
    }else if(name==='Body Press'){
      for(const d of [-1,1]){
        const angle=t*PI*2.6+(d===1?0:PI)
        arc(c,polar(p,angle,36),angle,28,9,color)
        spark(c,polar(p,angle+.6,38),angle+PI/2,15,3,white)
      }
      if(u>.1)arc(c,v,PI/2,47,12,color)
    }else{
      for(let i=0;i<12;i++){
        const b=i*PI/6+t*1.5
        const shard=polar(p,b,36+3*sin(t*22+i))
        spark(c,shard,b-PI/2,14,3,color)
        if(i%3===0)glint(c,shard,3+3*sin(i+t*16))
      }
      arc(c,v,PI/2,47,12,color)
    }
  }
}

export function strikeArt(name:Strike):SkillArt{
  const color=tint[name]
  return {
    strike:name,
    palette:[color,'#382353',white],
    charge(c,p,q,ms,cue){
      const body=cue?.body??p,to=cue?.target??p,k=cue?.scale??1
      const v=path(name,body,to,-q,k)
      c.save();c.translate(v.x,v.y);c.rotate(v.angle);c.scale(to.x>=body.x?k:-k,k)
      c.globalAlpha*=clamp(q*3)
      prepare(c,name,q,ms,color)
      c.restore()
    },
    travel({ctx:c,from,to,q,cue}){
      const start=cue?.body??from,k=cue?.scale??1
      const p=path(name,start,to,q,k)
      const a=atan2(to.y-start.y,to.x-start.x)
      c.save();c.translate(p.x,p.y);c.scale(k,k)
      passage(c,name,q,o,{x:(to.x-p.x)/k,y:(to.y-p.y)/k},a,color)
      c.restore()
    },
    impact(c,p,f,ms,cue){
      const k=cue?.scale??1,start=cue?.body??offset(p,-200,0)
      const a=atan2(p.y-start.y,p.x-start.x)
      c.save();c.translate(p.x,p.y);c.scale(k,k)
      const v={x:(start.x-p.x)/k,y:(start.y-p.y)/k}
      const fade=clamp(1-f*2.75)
      if(fade>0)hit(c,o,a-.54,fade,color)
      if(name==='Drain Punch'){
        for(let i=0;i<9;i++){
          const t=clamp((f-.023*i)*1.5)
          if(t<=0||t>=1)continue
          const h=offset(lerp(o,v,t),0,(i-5)*10*sin(t*PI))
          bloom(c,h,14,color);disc(c,h,2+i%3,white)
        }
        if(f>.5)bloom(c,v,35*sin((f-.5)*PI*2),color)
      }else if(name==='Ice Punch'||name==='Brick Break'||diving(name)||name==='High Horsepower'){
        const ground=offset(o,0,name==='Ice Punch'?0:26)
        debris(c,ground,f*1.6,name==='Ice Punch')
        if(diving(name)||name==='High Horsepower'){
          c.globalAlpha*=clamp(1-f*1.9)
          ring(c,ground,14+69*sqrt(f),color,.27,4)
          if(name!=='Stomp')ring(c,ground,31+78*sqrt(f),white,.27,2)
        }
      }else if(name==='Play Rough'){
        for(let i=0;i<9;i++)glint(c,polar(o,i*2.4,20+69*sqrt(f)),9*clamp(1-f*1.7),5)
      }else if(name!=='Close Combat'&&f<.45){
        c.globalAlpha*=1-f/.45
        if(name==='Shadow Claw'){
          for(let i=-1;i<=1;i++)arc(c,{x:i*14,y:0},a-.72,52,9,color,'#1c103e')
        }else{
          for(const sign of [-1,1])spark(c,o,a+sign*.88,54+f*57,4,color)
        }
      }
      c.restore()
    }
  }
}

// Sample earlier positions on the same path as the body. A trail stops as soon
// as the body slows down. No extra atlas or full-screen buffer is allocated.
export function drawTrail(c:Pen,sprite:HTMLCanvasElement,flip:number,name:Strike,from:Point,to:Point,q:number,k:number){
  if(name==='Psycho Cut'||q<.04)return
  const p=path(name,from,to,q,k)
  const past=path(name,from,to,q-.04,k)
  const speed=clamp((Math.hypot(p.x-past.x,p.y-past.y)/k-4)/16)
  if(speed<.05)return
  const a=atan2(p.y-past.y,p.x-past.x)
  const color=tint[name]
  c.save()
  for(let i=3;i>=1;i--){
    const v=path(name,from,to,max(.001,q-i*.042),k)
    c.save();c.translate(v.x,v.y);c.rotate(v.angle);c.scale(flip*k,k)
    c.globalAlpha*=speed*(.35-.085*i)
    c.drawImage(sprite,-64,-64);c.restore()
  }
  c.translate(p.x,p.y);c.rotate(a);c.scale(k,k)
  c.globalAlpha*=speed
  const length=min(132,Math.hypot(p.x-from.x,p.y-from.y)/k)
  const gradient=c.createLinearGradient(-max(1,length),0,4,0)
  gradient.addColorStop(0,color+'00');gradient.addColorStop(.77,color+'86');gradient.addColorStop(1,white)
  for(let i=-5;i<=5;i++){
    const y=i*5.6,l=length*(.76+.24*sin(i*49+q*28))
    c.fillStyle=gradient;c.beginPath();c.moveTo(-l,y*.81)
    c.quadraticCurveTo(-l*.4,y*.91,4,y-3)
    c.lineTo(1,y+3);c.fill()
    if(i%2)spark(c,{x:-l*.5,y},PI,l*.41,1.1,color)
  }
  if(name==='High Horsepower'){
    bloom(c,o,59,'#ff9322')
    for(const d of [-1,1]){
      c.beginPath();c.moveTo(19,d*25);c.quadraticCurveTo(-21,d*44,-length,d*13)
      c.quadraticCurveTo(-20,d*33,19,d*20);c.fillStyle=gradient;c.fill()
    }
  }
  c.restore()
}
