import {bolt,disc,lerp,ring,stroke,type Point,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
const {sin,cos,PI,min,max}=Math
const tau=2*PI,white='#fffef1',gold='#ffda47',ice='#99faff',blue='#3b9bff',ember='#ff641d'
const flare='Fusion Flare',azure='Blue Flare',fusion='Fusion Bolt'
export const strike='Bolt Strike',burn='Ice Burn (Anime)',shock='Freeze Shock (Anime)'
export const dragonSkills=new Set([flare,azure,fusion,strike,burn,shock])
const shift=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const polar=(p:Point,a:number,r:number)=>shift(p,r*cos(a),r*sin(a))
const clamp=(q:number)=>min(1,max(0,q))
export function tackle(p:Point,to:Point,q:number){
  const t=clamp((q-.17)/.83)
  return shift(lerp(p,to,t*t),0,-24*sin(PI*t))
}
function bloom(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent')
  c.save();c.globalCompositeOperation='lighter';c.fillStyle=g
  c.fillRect(p.x-r,p.y-r,r*2,r*2);c.restore()
}
function dart(c:Pen,p:Point,a:number,l:number,w:number,color:string){
  const v=polar(p,a,l),u=polar(p,a+PI/2,w),b=polar(p,a-PI/2,w)
  c.fillStyle=color;c.beginPath();c.moveTo(u.x,u.y);c.lineTo(v.x,v.y);c.lineTo(b.x,b.y);c.fill()
}
function core(c:Pen,p:Point,r:number,color:string,ms:number){
  bloom(c,p,2*r,color)
  disc(c,p,r,color);disc(c,p,r*.74,white)
  for(let i=0;i<5;i++){
    const a=i*2.4+ms*.006
    c.beginPath();c.ellipse(p.x,p.y,r*1.18,r*.86,a,a,a+2.8)
    c.strokeStyle=i%2?white:color;c.lineWidth=2;c.stroke()
  }
}
function shell(c:Pen,p:Point,r:number,color:string,ms:number){
  for(let i=0;i<6;i++){
    const a=i*tau/6+ms*.002
    bolt(c,polar(p,a,r),polar(p,a+PI/3,r),color,ms,i,2.6,12)
    if(i%2)bolt(c,polar(p,a,r),polar(p,a+.34,r*1.52),color,ms,i+8,1.5,8)
  }
}
function crystal(c:Pen,p:Point,a:number,r:number){
  c.save();c.translate(p.x,p.y);c.rotate(a)
  for(const d of [-1,1]){
    c.beginPath();c.moveTo(0,-r);c.lineTo(d*r*.29,-r*.32);c.lineTo(0,r*.22)
    c.fillStyle=d===1?'#5b96ecd9':'#affbfff2';c.fill()
  }
  stroke(c,{x:0,y:-r},{x:0,y:0},1,white);c.restore()
}
function plasma(c:Pen,p:Point,to:Point,q:number,ms:number,electric:boolean){
  const a=Math.atan2(to.y-p.y,to.x-p.x),color=electric?blue:ember
  const height=max(0,min(80,p.y-35,to.y-35))
  const path=(s:number)=>shift(lerp(p,to,s),0,-height*sin(PI*s))
  const t=q*q*(2-q),h=path(t)
  for(let i=0;i<13;i++){
    const u=max(0,t-.022*i),v=path(u),b=path(max(0,u-.035))
    const dir=Math.atan2(b.y-v.y,b.x-v.x)
    dart(c,polar(v,a+PI/2,sin(i*9+q*13)*(21-i)),dir,24+i*2,8-i*.5,i%2?color:electric?ice:gold)
  }
  if(electric){
    for(let i=0;i<3;i++){
      const u=path(max(0,t-.32))
      bolt(c,shift(u,0,18*sin(i*7+q*16)),h,i===1?white:blue,ms,i,3,17)
    }
  }
  core(c,h,23+4*sin(PI*q),color,ms)
  if(electric){
    shell(c,h,34,ice,ms)
    bolt(c,shift(h,18*sin(ms*.003),-min(92,h.y)),h,ice,ms,7,4,21)
  }else{
    for(let i=0;i<16;i++){
      const b=i*2.4+q*9,v=polar(h,b,24+5*sin(i+q*25))
      dart(c,v,b+1.19,17+i%4*3,5,i%2?gold:ember)
      bloom(c,v,15,ember)
    }
  }
}
function freezeShock(c:Pen,p:Point,to:Point,q:number,ms:number){
  const h=lerp(p,to,q*q),a=Math.atan2(to.y-p.y,to.x-p.x)
  const violet='#c28bff'
  for(let i=0;i<3;i++){
    const tail=polar(lerp(p,h,.35),a+PI/2,26*cos(i*7+q*14))
    bolt(c,tail,h,i?ice:violet,ms,i,3,18)
  }
  for(let i=0;i<15;i++){
    const t=(i*.618+q*2)%1
    crystal(c,polar(lerp(p,h,t),a+PI/2,sin(i*17+q*9)*22),a+PI/2,6+t*9)
  }
  core(c,h,17+6*q,violet,ms)
  for(let i=0;i<3;i++)ring(c,h,31+i*3,i?white:violet,.43,1.6,q*5+i*PI/3)
  shell(c,h,34,ice,ms)
}
function torrent(c:Pen,p:Point,to:Point,q:number,ms:number,name:string){
  const h=lerp(p,to,q),a=Math.atan2(to.y-p.y,to.x-p.x)
  const hot=name===burn,color=hot?gold:blue
  const across=(s:number,y:number)=>polar(lerp(p,h,s),a+PI/2,y)
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(p.x,p.y)
      for(let i=0;i<=32;i++){
        const s=i/32
        const v=across(s,side*(5+s*(24-j*8)+s*5*sin(s*21-ms*.018+j)))
        c.lineTo(v.x,v.y)
      }
      const front=polar(h,a,23-j*5)
      c.quadraticCurveTo(front.x,front.y,h.x,h.y);c.closePath()
      c.fillStyle=[color+'a8',ice,white][j];c.fill()
    }
  }
  for(let i=0;i<23;i++){
    const t=(i*.618+q*2)%1,d=i%2?1:-1
    const v=across(t,d*(7+t*(22+9*sin(i*42+q*12))))
    if(name===azure){
      dart(c,v,a+PI+d*.34,15+23*t,2+4*t,i%3?ice:blue)
      if(i%4===0)bloom(c,v,16,ice)
    }else crystal(c,v,a+PI/2+.4*sin(i),6+10*t)
  }
  for(let i=0;i<13;i++){
    const angle=a+(i-6)*.21
    const v=polar(h,angle,9+6*sin(i+q*19))
    dart(c,v,angle,9+6*sin(i*7+q*21),4,i%2?ice:white)
  }
  if(hot)for(let i=0;i<9;i++){
    const v=polar(h,i*2.4+q*7,23)
    crystal(c,v,i*2.4+q*7+PI/2,13)
    bloom(c,v,12,gold)
  }
  if(hot)for(const d of [-1,1])stroke(c,p,across(1,d*13),3,'#ff9039')
  ring(c,p,23+3*sin(q*27),white,.34,2,a+PI/2)
  bloom(c,h,38,color)
}
export function dragonArt(name:string):SkillArt{
  const frozen=name===burn||name===shock
  const color=name===strike?gold:name===flare?ember:name===shock?'#c794ff':name===burn?gold:ice
  return {
    palette:[color,name===flare||name===strike?'#bb4422':'#4242b9',white],
    beam:frozen||name===azure,
    charge(c,p,q,ms,cue){
      const body=cue?.body??p
      if(name===strike||name===fusion)shell(c,body,14+q*28,color,ms)
      if(name===azure){
        const tail=shift(body,-Math.sign((cue?.target.x??p.x)-body.x)*32,4)
        core(c,tail,2+q*14,ember,ms)
      }
      for(let i=0;i<12;i++){
        const a=i*tau/12+q*1.6
        const v=polar(p,a,12+37*(1-q)+sin(i*13)*7)
        dart(c,v,a+PI,name===burn?39*q:13*q,1.8,i%2?color:white)
      }
      if(name===shock)for(let i=0;i<3;i++)ring(c,p,9+29*q,i?white:color,.43,2,ms*.002+i*PI/3)
      if(name!==strike)core(c,p,2+16*q,color,ms)
    },
    travel({ctx:c,from,to,q,ms,cue}){
      if(name===strike){
        const p=cue?.body??from,h=tackle(p,to,q),a=Math.atan2(to.y-p.y,to.x-p.x)
        for(let i=0;i<15;i++){
          const v=polar(h,a+PI/2,32*sin(i*13+q*8))
          dart(c,v,a+PI,30+q*(54+27*sin(i)),i%3+1,i%3?gold:white)
        }
        shell(c,h,39,gold,ms)
        for(let i=0;i<4;i++){
          const start=a+i*PI/2+q*7
          c.beginPath();c.ellipse(h.x,h.y,45,35,a,start,start+1.18)
          c.strokeStyle=i%2?gold:white;c.lineWidth=2.4;c.stroke()
        }
        for(const d of [-1,1])bolt(c,polar(h,a+PI/2,d*30),tackle(p,to,max(0,q-.36)),gold,ms,d,3,17)
        bloom(c,polar(h,a,27),32,gold)
      }else if(name===flare||name===fusion)plasma(c,from,to,q,ms,name===fusion)
      else if(name===shock)freezeShock(c,from,to,q,ms)
      else torrent(c,from,to,q,ms,name)
    },
    impact(c,p,f,ms){
      const u=Math.sqrt(f)
      c.save();c.globalAlpha*=1-f
      bloom(c,p,52*(1-f)+1,color)
      ring(c,p,48*u,color,.68,3*(1-f))
      if(frozen){
        for(let i=-4;i<=4;i++)crystal(c,shift(p,i*6,21),i*.15,(39+19*cos(i*7))*sin(PI*u))
        if(name===shock)shell(c,p,38*u,ice,ms)
      }else if(name===strike||name===fusion)shell(c,p,44*u,color,ms)
      for(let i=0;i<18;i++){
        const a=i*2.4,v=polar(p,a,u*(32+14*sin(i*17)))
        if(frozen)crystal(c,v,a+f*6,11*(1-f))
        else dart(c,v,a,18*(1-f),2.4,i%3?color:white)
        if(name===flare||name===azure)bloom(c,shift(v,0,-27*f),16*(1-f)+1,color)
      }
      c.restore()
    }
  }
}
