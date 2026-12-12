import {plasma} from './clash-light'
import {disc,lerp,ring,stroke,type SkillArt} from './free-skills'
type Pen=CanvasRenderingContext2D
type Point={x:number;y:number}
const palettes:Record<string,[string,string,string]>={
  'Uproar':['#ff884a','#b23a5d','#fff4a8'],
  'Hydro Pump':['#2aaeff','#1854ac','#eaffff'],
  'Shadow Ball':['#ac65ff','#200937','#f4bbff'],
  'Aura Sphere':['#41ceff','#123da9','#eaffff'],
  'Flash Cannon':['#c5eaff','#596587','#ffffff'],
  'Confusion':['#fe86da','#7842be','#ffe4ff'],
  'Luster Purge':['#c895ff','#7d58d3','#fffaff']
}
function glow(c:Pen,p:Point,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,color+'bb');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2)
}
export function gardenArt(name:string):SkillArt|undefined{
  const palette=palettes[name]
  if(!palette)return
  const [main,dark,light]=palette
  const water=name==='Hydro Pump',shadow=name==='Shadow Ball',sound=name==='Uproar'
  return {
    palette,beam:water||name==='Flash Cannon'||name==='Luster Purge',
    charge(c,p,q,ms){
      glow(c,p,8+q*28,main)
      for(let i=0;i<10;i++){
        const a=i*2.4+ms*.006,r=(1-q)*28+6
        const u={x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r}
        stroke(c,u,lerp(u,p,.28),1+i%2,i%2?main:light)
      }
      if(sound)ring(c,p,4+(q*32)%14,main,1,2)
      else disc(c,p,q*9,shadow?dark:light)
    },
    travel({ctx:c,from,head,to,q,ms}){
      const angle=Math.atan2(to.y-from.y,to.x-from.x)
      const offset=(f:number,r:number)=>{
        const p=lerp(from,head,f)
        return {x:p.x-Math.sin(angle)*r,y:p.y+Math.cos(angle)*r}
      }
      if(sound){
        for(let i=0;i<4;i++){
          const u=Math.max(0,q-i*.13),p=lerp(from,to,u)
          c.save();c.translate(p.x,p.y);c.rotate(angle)
          for(const side of [-1,1]){
            c.beginPath()
            for(let j=0;j<=18;j++){
              const a=(j/18-.5)*2.25,r=9+u*24+(j%2?4:0)
              c.lineTo(side*Math.cos(a)*r,Math.sin(a)*r)
            }
            c.strokeStyle=i%2?light:main;c.lineWidth=2;c.stroke()
          }
          c.restore()
        }
      }else if(water){
        stroke(c,from,head,15,dark);stroke(c,from,head,12,main)
        for(let i=0;i<38;i++){
          const u=(i/38+ms*.0013)%1,v=Math.sin(u*22-ms*.018)*6
          stroke(c,offset(u,v),offset(Math.max(0,u-.035),v*.72),2,light)
          disc(c,offset(u,Math.sin(i*17)*(7+i%7)),i%2+1,i%3?main:light)
        }
      }else if(name==='Flash Cannon'||name==='Luster Purge'){
        const flare=Math.sin(q*Math.PI)
        stroke(c,from,head,12+flare*6,main+'66')
        stroke(c,from,head,7,main);stroke(c,from,head,3,light)
        for(let i=0;i<7;i++){
          const u=(i/7+ms*.0018)%1
          if(name==='Flash Cannon')ring(c,offset(u,0),5+u*10,light,.28,1.6,angle+Math.PI/2)
          else {
            const p=offset(u,Math.sin(ms*.007+i*5)*15)
            for(let j=0;j<4;j++)stroke(c,p,{x:p.x+Math.cos(j*Math.PI/2)*5,y:p.y+Math.sin(j*Math.PI/2)*8},1.5,light)
          }
        }
      }else if(name==='Confusion'){
        for(let i=0;i<5;i++){
          const u=(q*2+i*.2)%1
          ring(c,to,7+u*26,i%2?main:light,.45,1.7,ms*.003+i*.7)
        }
        glow(c,to,36* Math.sin(q*Math.PI)+1,main)
      }else{
        for(let i=0;i<16;i++){
          const p=offset(1-i*.021,Math.sin(i+ms*.02)*i*.64)
          disc(c,p,5-i*.25,i%2?main:dark)
        }
        plasma(c,head,14,main,dark,light)
        if(shadow)disc(c,head,8,dark)
        for(let i=0;i<4;i++)ring(c,head,14+i,shadow?main:light,.48,1.4,i*1.2+ms*.006)
      }
    },
    impact(c,p,f,ms){
      c.save();c.globalAlpha=Math.max(0,1-f)
      glow(c,p,46,main)
      if(shadow)disc(c,p,25*(1-f),dark)
      if(sound||name==='Confusion')ring(c,p,48*Math.sqrt(f),main,.86,3,ms*.01)
      else for(let i=0;i<22;i++){
        const a=i*2.4,r=(18+i%7*6)*Math.sqrt(f)
        const x=p.x+r*Math.cos(a),y=p.y+r*Math.sin(a)+(water?55:14)*f*f
        if(water)disc(c,{x,y},1+i%3,i%2?main:light)
        else stroke(c,{x,y},{x:x-8*Math.cos(a+f),y:y-8*Math.sin(a+f)},2,i%2?main:light)
      }
      c.restore()
    }
  }
}
