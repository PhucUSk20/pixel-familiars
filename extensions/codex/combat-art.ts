import {returnsFromStrike} from './lore-art'
import {strike} from './dragon-art'
import {ascent} from './cinematic-art'
import type {ArenaMove} from './arena-repertoire'
import {lerp,stroke,ring,disc,orb,type Point,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
const {PI,sin,cos,max,min}=Math,tau=2*PI
const white='#fffdf8',gold='#ffce52',blue='#6afaff',pink='#ff2789'
const spectrum=['#ff6f95','#ffbc62','#fff49a','#69ffd0','#73dfff','#a49aff','#f6a2ff']
const sword='Behemoth Blade',shield='Behemoth Bash',wheel='Collision Course',drift='Electro Drift'
const storm='Tera Starstorm',cannon='Dynamax Cannon',giant='Eternabeam'
const sun='Sunsteel Strike',moon='Moongeist Beam',prismatic='Prismatic Laser'
const rushes=new Set([sword,shield,wheel,drift,sun])
export const stagedFinishers=new Set([...rushes,moon,prismatic,storm,cannon,giant])
const add=(p:Point,x:number,y:number)=>({x:p.x+x,y:p.y+y})
const radial=(p:Point,a:number,r:number)=>add(p,r*cos(a),r*sin(a))
const clamp=(v:number)=>max(0,min(1,v))
function glow(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,white);g.addColorStop(.21,color);g.addColorStop(1,'transparent')
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=.62
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2);c.restore()
}
function shard(c:Pen,p:Point,a:number,r:number,w:number,color:string){
  const l=radial(p,a+PI/2,w),v=radial(p,a,r),b=radial(p,a+PI,r*.32),h=radial(p,a-PI/2,w)
  c.fillStyle=color;c.beginPath();c.moveTo(l.x,l.y);c.lineTo(v.x,v.y);c.lineTo(h.x,h.y);c.lineTo(b.x,b.y);c.fill()
}
function gem(c:Pen,p:Point,r:number,color:string){
  for(let i=0;i<4;i++){
    c.fillStyle=[white,color,'#50388a',color][i]
    c.beginPath();c.moveTo(p.x-r*.16,p.y)
    for(const a of [i*PI/2,(i+1)*PI/2])c.lineTo(p.x+cos(a)*r*.68,p.y+sin(a)*r)
    c.fill()
  }
}
function sparkle(c:Pen,p:Point,r:number){
  for(let i=0;i<4;i++)shard(c,p,i*PI/2,r*(i%2?1:.65),r*.15,white)
}
// Draw the orbit in two passes so the rear stones disappear behind the shell.
export function stellarOrbit(c:Pen,ms:number,front:boolean){
  for(let i=0;i<14;i++){
    const a=ms*.001+i*tau/14,d=sin(a)
    if((d>=0)!==front)continue
    const p={x:64+cos(a)*51,y:79+d*14+sin(ms*.003+i)*2}
    const r=5+2*d
    gem(c,p,r,spectrum[i%7])
    const flash=max(0,sin(ms*.005+i*13))**8
    if(flash>.05){glow(c,p,12*flash,spectrum[i%7]);sparkle(c,p,r*1.6*flash)}
  }
  if(front)for(let i=0;i<8;i++){
    const f=max(0,sin(ms*.004+i*4))**6
    if(f>.08)sparkle(c,{x:64+cos(i*7)*24,y:42+i*7},7*f)
  }
}
function rise(p:Point){return min(84,max(0,p.y-74))}
// Smooth lift, a suspended charge, then a much faster downhill strike.
function dashAt(name:string,p:Point,to:Point,q:number){
  const jump=name===sun||name===wheel||name===drift
  const run=clamp((q-(jump ? .43:.25))/(jump ? .57:.75))
  const t=run*run*(2-run)
  const v=lerp(p,to,.89*t)
  const lift=jump?min(max(0,p.y-59),name===drift?46:76):name===sword?22:6
  v.y-=lift*(jump?sin(PI*.5*clamp(q/.32))*(1-t):sin(PI*t))
  return v
}
function corona(c:Pen,h:Point,q:number,name:string){
  const electric=name===drift,solar=name===sun
  const r=(solar?47:39)*( .58+.42*clamp(q*4))
  c.save();c.translate(h.x,h.y)
  const g=c.createRadialGradient(0,0,r*.42,0,0,r*1.56)
  g.addColorStop(0,'transparent');g.addColorStop(.39,electric?'#4d45ffc9':'#ff4904d9')
  g.addColorStop(.53,electric?'#b5faff':'#fff88b');g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(-2*r,-2*r,4*r,4*r)
  for(let i=0;i<11;i++){
    const b=q*11+i*2.4
    c.beginPath()
    for(let k=0;k<=19;k++){
      const a=b+k*.079,d=r*(.81+.024*k+.074*sin(5*a+q*27+i))
      c.lineTo(cos(a)*d,sin(a)*d)
    }
    c.strokeStyle=i%3===0?white:electric?blue:gold;c.lineWidth=i%3+1;c.stroke()
  }
  for(let i=0;i<42;i++){
    const a=i*2.4+q*3,v={x:r*cos(a),y:r*sin(a)}
    const size=8+19*(.5+.5*cos(i*17+q*21))
    if(electric){
      const bend=radial(v,a+.52,size*.55)
      stroke(c,v,bend,1.5,blue);stroke(c,bend,radial(v,a,size),1,white)
    }else shard(c,v,a+(solar ? .25:1.24),size,solar?2:4,i%4?gold:white)
  }
  if(solar){
    glow(c,{x:0,y:0},35,'#ffcd2d')
    for(let i=0;i<3;i++){
      c.beginPath();c.ellipse(0,0,r*1.37,r*.42,q*5+i*2,i,i+4)
      c.strokeStyle=white;c.lineWidth=2.4;c.stroke()
    }
  }
  c.restore()
}
function moonGate(c:Pen,p:Point,q:number){
  const r=20+q*26
  c.save();c.translate(p.x,p.y)
  for(let i=0;i<3;i++)ring(c,{x:0,y:0},r+i*4,i===1?'#7467ff88':'#83eaffca',.75,2,q*3+i)
  for(let i=0;i<16;i++){
    const a=i*tau/16+q*1.5
    let v={x:0,y:0}
    for(let j=1;j<=6;j++){
      const u=radial({x:0,y:0},a+.1*sin(j*14+i+q*36),r*j/6)
      stroke(c,v,u,1.1,i%2?'#72ccff':white);v=u
    }
  }
  orb(c,{x:0,y:0},5+q*13,'#70dcff','#8a51ff');c.restore()
}
function lunar(c:Pen,from:Point,to:Point,q:number){
  const a=Math.atan2(to.y-from.y,to.x-from.x)
  moonGate(c,from,1-q*.55)
  for(let i=0;i<6;i++){
    const b=i*PI/3+.44+q*.75
    const v=radial(from,b,51*clamp(q*5))
    const t=clamp((q-.28-i*.018)/.63)
    const h=lerp(v,to,t)
    if(t>0){
      lance(c,v,h,i%2?'#974cff':'#5898ff',5+3*t)
      glow(c,h,19,blue)
    }
    orb(c,v,5+2*sin(q*27+i),'#8760ff',blue)
  }
  if(q>.58){
    const end=lerp(from,to,clamp((q-.58)/.42))
    lance(c,from,end,'#805dff',20)
    for(let i=0;i<18;i++){
      const t=(i*.618+q*3)%1
      const p=radial(lerp(from,end,t),a+PI/2,28*sin(i*19))
      shard(c,p,a+PI,19,1.6,blue)
    }
  }
}
function prism(c:Pen,p:Point,to:Point,q:number){
  const radius=55*(1-clamp(q*2))+8
  for(let i=0;i<35;i++){
    const a=i*tau/35+q*4,v=radial(p,a,radius)
    shard(c,v,a,11+9*cos(i*5+q*23),2,spectrum[i%7])
  }
  glow(c,p,58,spectrum[2]);sparkle(c,p,31)
  for(let i=0;i<17;i++){
    const t=clamp((q-.25-(i*7%17)*.021)*2.6)
    if(t<=0)continue
    const color=spectrum[i%7],v=add(to,(i-8)*8,19*sin(i*17)+16)
    const high=add(v,23*cos(i*13),-min(176,v.y+10))
    const h=lerp(high,v,t*t)
    lance(c,lerp(high,h,t**5*.85),h,color,3+i%4)
    sparkle(c,h,10)
    if(t>.94){
      glow(c,v,24,color);ring(c,v,15+6*sin(i+q*22),color,.3,1)
    }
  }
}
function shock(c:Pen,p:Point,f:number,name:string){
  const t=Math.sqrt(f),light=name===moon||name===drift||name===sword
  const color=light?'#6882ff':name===prismatic?'#ff69cc':'#ff7516'
  const floor=add(p,0,25)
  c.save();c.globalAlpha*=1-f
  for(let i=0;i<3;i++){
    const r=clamp((f-i*.06)*2.2)
    if(r>0&&r<1)ring(c,floor,70*Math.sqrt(r),i%2?color:white,.24,4*(1-r))
  }
  if(name===moon){
    for(let i=0;i<9;i++){
      const a=i*tau/9+f*4
      c.beginPath();c.ellipse(p.x,p.y,84*t,32*t,a,a,a+2.5)
      c.strokeStyle=i%2?'#9169ff':blue;c.lineWidth=3*(1-f);c.stroke()
      sparkle(c,radial(p,a,89*t),9*(1-f))
    }
    disc(c,p,38*sin(PI*t),'#372392');glow(c,p,33,blue)
  }else if(name===prismatic){
    for(let i=0;i<22;i++){
      const x=(i-11)*7,v=add(floor,x,-(40+84*cos(i*17)**2)*sin(PI*t))
      gem(c,v,10*(1-f),spectrum[i%7])
      shard(c,v,PI/2,39*(1-t),2,spectrum[i%7])
    }
  }else if(name===sun||name===wheel){
    c.translate(floor.x,floor.y);c.scale(.54,.54);c.translate(-floor.x,-floor.y)
    for(let i=0;i<26;i++){
      const x=(i-13)*6,v=add(floor,x,6*sin(i*19))
      const h=(36+76*cos(i*71)**2)*sin(PI*t)
      shard(c,v,-PI/2+.007*x,h,10,'#ff5626')
      shard(c,v,-PI/2+.007*x,h*.78,5,gold)
      if(name===sun)glow(c,add(v,0,-h*.72),18,gold)
    }
  }else if(name===drift){
    for(let i=0;i<13;i++){
      const a=i*2.4
      let prev=p
      for(let j=1;j<8;j++){
        const u=radial(p,a+.19*sin(i+17*j+f*41),j*14*t)
        lance(c,prev,u,i%2?blue:'#894fff',2);prev=u
      }
    }
  }
  for(let i=0;i<42;i++){
    const a=i*2.4,r=t*(51+46*cos(i*31)),v=add(radial(p,a,r),0,54*f*f)
    const tint=name===prismatic?spectrum[i%7]:i%3?color:white
    shard(c,v,a,(1-t)*(9+i%6*4),1+i%2,tint)
    if(i%4===0)glow(c,v,13*(1-f)+1,tint)
  }
  const u=clamp((f-(name===sword ? .08:0))*2)
  if(u>0&&u<1){
    c.globalAlpha*=(1-u)*.68
    for(let i=0;i<13;i++){
      const v=radial(p,i*2.4,Math.sqrt(u)*(28+i%5*9))
      glow(c,add(v,0,-u*26),27+12*cos(i),name===prismatic?spectrum[i%7]:name===sword?gold:color)
    }
    glow(c,p,79,white)
  }
  c.restore()
}
export function specialPose(c:Pen,name:string,p:Point,to:Point,charge:number,q?:number){
  if(name==='Oblivion Wing'){
    const lift=q===undefined?charge:clamp((1-q)*5)
    c.translate(0,-min(60,max(0,p.y-46))*lift)
    return true
  }
  if(name===giant){
    const u=q===undefined?charge:clamp((1-q)*6)
    c.translate(0,-rise(p)*u);c.scale(1+.55*u,1+.55*u);return true
  }
  if(!rushes.has(name)||q===undefined)return false
  const v=dashAt(name,p,to,q)
  c.translate(v.x-p.x,v.y-p.y)
  if(name===wheel||name===drift)c.rotate((to.x<p.x?-1:1)*tau*clamp((q-.14)*1.55))
  return true
}
export function returnPose(c:Pen,name:string,p:Point,to:Point,age:number){
  if((name!==ascent&&name!==strike&&!returnsFromStrike(name)&&!rushes.has(name))||age>=340)return
  const t=age/340
  const distance=(name===ascent||name===strike?1:.89)*(1-t)**2
  c.translate((to.x-p.x)*distance,(to.y-p.y)*distance-(name===ascent?0:19*sin(PI*t)))
}
function crest(c:Pen,s:number){
  c.save();c.scale(s,s)
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(0,52-i*29);c.lineTo(23,35-i*29);c.lineTo(44,6-i*29)
      c.lineTo(17,14-i*29);c.lineTo(0,25-i*29)
      c.fillStyle=i===1?'#ab1649':'#ff4734';c.fill();c.strokeStyle=gold;c.lineWidth=3;c.stroke()
      shard(c,{x:11,y:29-i*29},-.62,28,3,white)
    }
    c.restore()
  }
  gem(c,{x:0,y:0},20,gold);glow(c,{x:0,y:0},21,'#ff6825')
  c.restore()
}
function assault(c:Pen,name:string,p:Point,to:Point,q:number){
  const h=dashAt(name,p,to,q),d=to.x>=p.x?1:-1
  const color=name===shield?'#ff3636':name===drift?'#8857ff':name===sword?blue:'#ff9c14'
  const speed=clamp((q-.31)*3)
  if(speed>0){
    const tail=dashAt(name,p,to,max(0,q-.38))
    const a=Math.atan2(h.y-tail.y,h.x-tail.x)
    c.save()
    for(let i=0;i<48;i++){
      const t=(q*4+i*.618)%1,v=lerp(h,tail,t)
      const b=radial(radial(v,a+PI,32),a+PI/2,(20+25*t)*sin(i*13+q*3))
      c.globalAlpha=speed*(1-t)*.83
      shard(c,b,a+PI,18+76*(1-t),1+i%5,i%5?color:white)
    }
    for(let i=0;i<6;i++){
      const b=radial(radial(h,a+PI,31),a+PI/2,31*cos(i*4))
      const v=radial(tail,a+PI/2,51*cos(i*4))
      c.globalAlpha=.56*speed
      if(name===drift){
        let last=b
        for(let j=1;j<=9;j++){
          const u=radial(lerp(b,v,j/9),a+PI/2,10*sin(17*j+i+q*45))
          lance(c,last,u,blue,2);last=u
        }
      }else shard(c,b,a+PI,Math.hypot(v.x-b.x,v.y-b.y),3,i%2?white:color)
    }
    c.restore()
  }
  if(name===sword)return
  if(name===wheel||name===drift||name===sun)return corona(c,h,q,name)
  c.save();c.translate(h.x,h.y);c.scale(d,1)
  const zero={x:0,y:0}
  if(name===shield){
    c.translate(32,0);c.scale(.69,.69)
    for(let i=0;i<4;i++){
      const t=(i*.25+q*3)%1
      ring(c,{x:-56*t,y:0},47+t*35,'#ff7c4780',.31,4*(1-t),PI/2)
    }
    glow(c,zero,83,'#ff2028')
    c.scale(.87,1)
    crest(c,.67+.48*clamp(q*4))
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const v={x:side*(14+i*4),y:19-i*24}
        shard(c,v,side===1?-.76:PI+.76,44,7,gold)
        shard(c,v,side===1?-.76:PI+.76,36,3,white)
      }
    }
    sparkle(c,zero,27+6*sin(q*24))
  }
  c.restore()
}

// Local coordinates of the 128px right-facing atlas, after the pet's pose and flip.
export function drawHeldBlade(c:Pen,charge:number,flight:number|undefined,size:number){
  const q=flight??0
  const windup=clamp(q/.66),swing=clamp((q-.66)/.31)
  const rise=windup*windup*(3-2*windup)
  const cut=swing*swing*(3-2*swing)
  const angle=-PI+rise*1.85+cut*2.05
  const length=42+25*charge+43*rise
  c.save()
  c.scale(size,size);c.translate(21,4)
  c.globalAlpha*=clamp(charge*1.8)*(1-clamp((q-.92)/.08))
  if(swing>0){
    for(let i=0;i<18;i++){
      const r=length*(.46+i*.03)
      c.beginPath();c.arc(0,0,r,max(-1.29,angle-1.25),angle)
      c.strokeStyle=i%5?'#37afff75':'#daffffdc';c.lineWidth=3;c.stroke()
    }
  }
  c.rotate(angle)
  c.scale(length/140,.16+.27*charge+.36*rise)
  {
    const g=c.createLinearGradient(0,-23,0,23)
    for(const [t,col] of [[0,white],[.23,blue],[.43,'#087bdd'],[.5,white],[.57,'#087bdd'],[.77,blue],[1,white]] as const)g.addColorStop(t,col)
    glow(c,{x:72,y:0},52,'#108aff')
    c.fillStyle=g;c.strokeStyle='#dcffff';c.lineWidth=1.6
    for(const side of [-1,1]){
      c.save();c.scale(1,side)
      c.beginPath();c.moveTo(4,0);c.lineTo(20,11);c.lineTo(37,9)
      c.lineTo(61,19);c.lineTo(56,13);c.lineTo(83,21);c.lineTo(114,16)
      c.lineTo(140,0);c.lineTo(103,8);c.lineTo(58,5);c.lineTo(29,2)
      c.closePath();c.fill();c.stroke()
      shard(c,{x:17,y:0},1.18,19,5,blue)
      shard(c,{x:53,y:6},.07,63,2.5,white)
      c.restore()
    }
    lance(c,{x:0,y:0},{x:140,y:0},blue,5)
    glow(c,{x:23,y:0},20,blue);sparkle(c,{x:135,y:0},11)
  }
  c.restore()
}
function bladeCuts(c:Pen,p:Point,f:number){
  const angles=[-.88,.64,-.27,1.25,-1.17,.32]
  for(const [i,a] of angles.entries()){
    const t=(f-i*.114)/.26
    if(t<0||t>=1)continue
    const r=i===5?77:55,shade=i%2?'#68faff':'#508dff'
    const center=radial(p,a+PI/2,7*sin(i*13))
    const head=radial(center,a,r*(2*clamp(t*3.5)-1))
    c.save();c.globalAlpha*=1-t*t
    const start=radial(center,a+PI,r)
    lance(c,start,head,shade,5*(1-t))
    glow(c,center,31*(1-t),shade)
    sparkle(c,head,13*(1-t))
    for(let j=0;j<8;j++){
      const b=j*2.4+i
      shard(c,radial(center,b,Math.sqrt(t)*(20+j*4)),b,14*(1-t),1.8,j%2?white:gold)
    }
    c.restore()
  }
  if(f>.62){
    const t=(f-.62)/.38
    c.save();c.globalAlpha*=1-t
    ring(c,p,56*Math.sqrt(t),blue,.75,3*(1-t));glow(c,p,48*(1-t),white);c.restore()
  }
}
function lance(c:Pen,p:Point,end:Point,color:string,w:number){
  stroke(c,p,end,w*2,color+'42');stroke(c,p,end,w,color);stroke(c,p,end,w*.42,white)
}
function darkSky(c:Pen,p:Point,q:number){
  c.save();c.translate(p.x,p.y);c.scale(1,.48)
  for(let i=0;i<5;i++){
    c.beginPath();c.arc(0,0,56+i*8,q*8+i*2,q*8+i*2+4)
    c.strokeStyle=['#a826afac','#592195ac','#df35c38a'][i%3];c.lineWidth=9-i;c.stroke()
  }
  c.restore()
}
function stellar(c:Pen,p:Point,to:Point,q:number){
  const high=add(p,0,-min(p.y-14,94))
  const apex=lerp(high,add(to,0,-min(to.y-10,113)),clamp((q-.22)*2.2))
  lance(c,p,lerp(p,high,clamp(q*5)),blue,6)
  if(q>.22){
    for(let i=0;i<28;i++){
      const t=(q*2+i*.618)%1,v=lerp(high,apex,t)
      sparkle(c,add(v,0,12*sin(i*27+q*6)),2+4*t)
    }
  }
  glow(c,apex,37,blue)
  for(let i=0;i<14;i++){
    const v=add(apex,54*cos(i*2.4+q*3),17*sin(i*2.4+q*3))
    gem(c,v,7,spectrum[i%7])
    if(q>.56){
      const h=lerp(v,to,clamp((q-.56)*2.4))
      lance(c,v,h,spectrum[i%7],2);sparkle(c,h,6)
    }
  }
}
const zero={x:0,y:0}
const groups:Record<string,string>={
  'Flamethrower':'fire','Fire Blast':'fire','Hydro Pump':'water','Ice Beam':'ice','Blizzard':'ice','Aurora Beam':'ice',
  'Thunder':'volt','Thunderbolt':'volt','Shadow Ball':'void','Aura Sphere':'aura','Moonblast':'moon',
  'Dragon Pulse':'dragon','Hyper Beam':'hyper','Flash Cannon':'metal','Tera Blast':'crystal',
  'Hammer Arm':'smash','Heavy Slam':'smash','Giga Impact':'smash','Extreme Speed':'smash','Earth Power':'earth',

}
// The rotating ribbons use the direction of travel as their local axis.
function wake(c:Pen,p:Point,h:Point,q:number,group:string,color:string){
  const a=Math.atan2(h.y-p.y,h.x-p.x)
  const length=min(91,Math.hypot(h.x-p.x,h.y-p.y))
  const voidBall=group==='void',moonBall=group==='moon'
  const rim=voidBall?'#ed63ff':moonBall?'#fff5b0':blue
  c.save();c.translate(h.x,h.y);c.rotate(a)
  for(let i=0;i<3;i++){
    const phase=q*17+i*tau/3
    c.beginPath()
    for(let j=0;j<=20;j++){
      const t=j/20
      c.lineTo(-length*(1-t),sin(phase+5*t)*t*22)
    }
    c.strokeStyle=i?color:rim;c.lineWidth=3;c.stroke()
    c.strokeStyle=white;c.lineWidth=.9;c.stroke()
    ring(c,zero,22+3*sin(phase),i?color:rim,.44,1.7,phase*.64)
  }
  if(voidBall){
    disc(c,zero,15,'#190a33')
    ring(c,zero,14,rim,1,2)
    for(let i=0;i<3;i++)shard(c,radial(zero,q*15+i*tau/3,9),q*15+i*tau/3+2,10,3,'#9033cf')
  }else if(moonBall){
    disc(c,zero,16,rim);disc(c,{x:-5,y:-3},14,'#bf83e8')
  }else orb(c,zero,15,blue,'#2665ff',white)
  c.restore()
}
function stream(c:Pen,p:Point,h:Point,q:number,group:string,color:string){
  const a=Math.atan2(h.y-p.y,h.x-p.x)
  if(group==='fire'){
    for(let i=0;i<27;i++){
      const t=(q*2+i*.618)%1,v=radial(lerp(p,h,t),a+PI/2,t*20*sin(i*19+q*10))
      shard(c,v,a+PI+.4*sin(i),14+t*25,2+7*t,i%3?'#ff6a1cc9':'#ffdd56')
      if(i%5===0)glow(c,v,17,'#ff7221')
    }
  }else if(group==='volt'){
    for(let i=0;i<5;i++){
      let v=p
      for(let j=1;j<=12;j++){
        const b=radial(lerp(p,h,j/12),a+PI/2,(10+i*6)*sin(j*17+Math.floor(q*17)+i*13)*sin(PI*j/12))
        stroke(c,v,b,i===0?3:1.4,i%2?white:gold);v=b
      }
    }
  }else if(['aura','moon','void'].includes(group)){
    wake(c,p,h,q,group,color)
    for(let i=0;i<16;i++){
      const b=i*2.4+q*11,r=20+7*sin(i+q*14)
      shard(c,radial(h,b,r),b+1.92,15,2,i%4?color:white)
    }
    if(group==='moon')sparkle(c,h,30)
    else if(group==='aura')ring(c,h,30+4*sin(q*21),blue,.37,2,a+PI/2)
  }else if(group==='dragon'){
    for(const d of [-1,1]){
      c.beginPath()
      for(let i=0;i<=36;i++){
        const t=i/36,u=radial(lerp(p,h,t),a+PI/2,d*(7+11*t)*sin(t*12-q*21))
        c.lineTo(u.x,u.y)
      }
      c.strokeStyle=d>0?'#b98aff':blue;c.lineWidth=4;c.stroke()
      c.strokeStyle=white;c.lineWidth=1;c.stroke()
    }
    c.save();c.translate(h.x,h.y);c.rotate(a)
    for(const side of [-1,1]){
      c.save();c.scale(1,side)
      shard(c,{x:-7,y:10},2.72,42,7,'#8346ff')
      shard(c,{x:4,y:9},-.23,21,6,blue)
      shard(c,{x:-3,y:12},-.42,10,2,white)
      c.restore()
    }
    orb(c,zero,10,'#ac6bff',blue);c.restore()
  }else for(let i=0;i<22;i++){
    const t=(i*.618+q*2)%1,v=lerp(p,h,t),b=t*12-q*21
    const u=radial(v,a+PI/2,(8+15*t)*sin(b+i%2*PI))
    if(group==='ice'||group==='crystal')gem(c,u,3+t*6,group==='ice'?blue:spectrum[i%7])
    else if(group==='water'){
      disc(c,u,1+t*3,i%2?white:blue)
      if(i%5===0)ring(c,v,9+t*20,'#a9faffbd',.27,2,a+PI/2)
    }else if(group==='metal'||group==='hyper'){
      shard(c,u,a+PI,30+t*23,1.7,group==='metal'?white:gold)
      if(i%6===0)ring(c,v,16+t*11,color,group==='metal' ? .24:.4,2,a+PI/2)
    }else shard(c,u,a+PI,32,2,i%3?color:white)
  }
  if(group==='metal'||group==='hyper'||group==='water'||group==='crystal'){
    const rim=group==='hyper'?gold:group==='metal'?white:blue
    for(let i=0;i<3;i++){
      const t=(q*3+i/3)%1
      const at=lerp(p,h,1-t*.42)
      ring(c,at,10+t*17,group==='crystal'?spectrum[i*2]:rim,.3,3*(1-t),a+PI/2)
      shard(c,at,a+PI,28,4*(1-t),rim)
    }
    if(group==='crystal')for(let i=0;i<6;i++)gem(c,radial(h,i*PI/3+q*9,18),10,spectrum[i])
  }
  if(group!=='void')glow(c,h,24,color)
}
function detonate(c:Pen,p:Point,f:number,color:string,group:string){
  const t=Math.sqrt(clamp(f))
  c.save();c.globalAlpha*=1-clamp(f)
  glow(c,p,64*(1-f)+2,color)
  for(let i=0;i<28;i++){
    const a=i*2.4,r=t*(40+31*sin(i*8))
    const v=add(radial(p,a,r),0,group==='fire'?-65*f:39*f*f)
    if(group==='ice'||group==='crystal')gem(c,v,8*(1-f),group==='ice'?blue:spectrum[i%7])
    else if(group==='water')disc(c,v,1+i%4,i%3?blue:white)
    else if(group==='volt')stroke(c,v,radial(v,a+sin(i),18*(1-f)),2,i%2?white:gold)
    else if(group==='earth'||group==='smash')shard(c,v,a+t,12,5,i%2?'#785950':gold)
    else shard(c,v,a,23*(1-f),i%3+1,i%4?color:white)
  }
  if(['aura','moon','dragon','hyper','metal'].includes(group)){
    for(let i=0;i<3;i++){
      const phase=i*PI/3+t*1.7
      ring(c,p,12+42*t,i===0?white:color,.34,3*(1-f),phase)
      if(group==='moon')sparkle(c,radial(p,phase*2,46*t),10*(1-f))
    }
  }
  if(group==='void')ring(c,p,64*(1-t),'#d480ff',1,6)
  if(group==='fire'||group===cannon||group===giant)for(let i=0;i<7;i++)glow(c,radial(p,i*2.4,42*t),29*(1-f)+1,i%2?color:'#ff5314')
  if(group===shield||group==='smash'||group==='earth'){
    ring(c,add(p,0,24),56*t,gold,.28,5*(1-f))
    for(let i=-6;i<=6;i++)shard(c,add(p,i*4,24),-PI/2+i*.13,46*sin(PI*t)*(.7+.3*sin(i*9)),6,i%2?gold:color)
  }
  c.restore()
}
export function enhance(move:ArenaMove):ArenaMove{
  const {art:base,name}=move,group=groups[name]??name
  if(!groups[name]&&!stagedFinishers.has(name))return move
  const color=base.palette[0]
  const art:SkillArt={...base,
    charge(c,p,q,ms,cue){
      const body=cue?.body??p
      const v=name===giant?add(body,0,-rise(body)*q):p
      if(name===giant)darkSky(c,v,q)
      if(name===sword)return
      c.save();base.charge(c,v,q,ms,cue);c.restore()
      if(name===moon)moonGate(c,v,q)
      else if(name===prismatic){
        for(let i=0;i<42;i++){
          const a=i*2.4+q*4,u=radial(v,a,18+55*(1-q))
          shard(c,u,a,12+7*sin(i*13),1.7,spectrum[i%7])
        }
        glow(c,v,45*q+1,white)
      }else if(name===sun||name===wheel||name===drift){
        c.save();c.globalAlpha*=q
        corona(c,body,q*.12,name);c.restore()
      }else if(name===shield){
        c.save();c.globalAlpha*=q
        assault(c,name,body,cue?.target??p,0);c.restore()
      }else if(name===cannon||name===giant){
        for(let i=0;i<6;i++){
          const b=i*PI/3+q*3
          gem(c,radial(v,b,62-40*q),9,pink)
          lance(c,radial(v,b,57-40*q),v,pink,2)
        }
        orb(c,v,18*q,pink,'#7d11be')
      }else if(name===storm){
        for(let i=0;i<24;i++){
          const b=i*2.4+q*4
          const u=radial(body,b,56-14*q)
          sparkle(c,u,5+4*sin(i+q*10));gem(c,u,4,spectrum[i%7])
        }
      }else glow(c,p,9+q*22,color)
    },
    travel(paint){
      const {ctx:c,from,to,head,q,cue}=paint
      const body=cue?.body??from
      if(name===moon)return lunar(c,from,to,q)
      if(name===prismatic)return prism(c,from,to,q)
      if(rushes.has(name))return assault(c,name,body,to,q)
      if(name===giant||name===cannon){
        const p=name===giant?add(body,0,-rise(body)*clamp((1-q)*6)):from
        if(name===giant)darkSky(c,p,q)
        const h=lerp(p,to,1-(1-q)**2)
        c.save();base.travel({...paint,from:p,head:h});c.restore()
        const a=Math.atan2(to.y-p.y,to.x-p.x)+PI/2
        for(let i=-4;i<=4;i++){
          const v=radial(p,a,i*12)
          const tip=radial(h,a,i*5+sin(q*31+i)*4)
          if(name===giant&&i)lance(c,v,tip,i%2?pink:'#ad55ff',2.6)
          else if(i===0)lance(c,p,h,pink,name===giant?13:19)
          else if(name===cannon)shard(c,radial(p,i*.79+q*5,16),i*.79+q*5,29,4,pink)
        }
        glow(c,h,32,pink);return
      }
      c.save();base.travel(paint);c.restore()
      stream(c,from,head,q,group,color)
    },
    impact(c,p,f,ms,cue){
      if(name===sword)return bladeCuts(c,p,f)
      c.save();base.impact?.(c,p,f,ms,cue);c.restore()
      if(rushes.has(name)||name===moon||name===prismatic)shock(c,p,f,name)
      if(![sun,moon,prismatic,drift,wheel].includes(name))detonate(c,p,f,color,group)
    }
  }
  if(name===prismatic||name===moon||name===sun)return {...move,art:{...art,area:undefined}}
  const area=base.area
  if(area)art.area=(c,cue,q,after,ms,elapsed)=>{
    area(c,cue,q,after,ms,elapsed)
    if(name===storm)stellar(c,cue.body,cue.target,q)
    else if(group==='earth')for(let i=0;i<12;i++){
      const v=radial(cue.target,i*2.4,50*q)
      shard(c,v,-PI/2,15+14*sin(i+q*17),5,gold)
    }
  }
  return {...move,art}
}
