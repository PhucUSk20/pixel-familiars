import {disc,ring,stroke} from './free-skills'
type Pen=CanvasRenderingContext2D
const {sin,cos,PI,max,min}=Math
const o={x:0,y:0}
export function flinch(type:string|undefined,f:number){
  const pulse=sin(PI*f)
  switch(type){
    case 'psychic':return {x:0,y:-23*pulse}
    case 'electric':return {x:sin(57*f)*5*pulse,y:cos(49*f)*3*pulse}
    case 'ground':return {x:sin(36*f)*6*pulse,y:-5*pulse}
    case 'fighting':return {x:0,y:f<.2?0:-10*sin((f-.2)*PI/.8)}
    case 'ice':return {x:0,y:0}
    default:return {x:0,y:-10*pulse}
  }
}
export function reaction(c:Pen,type:string|undefined,f:number,scale:number){
  if(f<0||f>=1)return
  c.save()
  c.scale(scale,scale)
  c.globalAlpha*=min(1,(1-f)*3)
  if(type==='dragon'||type==='psychic'){
    for(let i=0;i<3;i++)ring(c,o,13+((f+i/3)%1)*34,type==='dragon'?'#9c91ff':'#ff89eb',type==='dragon'?.83:.33,2,f*5+i)
    if(type==='psychic'){c.restore();return}
  }
  if(type==='ghost'||type==='dark'){
    const haze=c.createRadialGradient(0,0,4,0,0,46)
    haze.addColorStop(0,'#100625d9');haze.addColorStop(1,'#42125800')
    disc(c,o,46,'#1c04333c');c.fillStyle=haze;c.fillRect(-46,-46,92,92)
  }
  for(let i=0;i<14;i++){
    const a=i*2.4,s=sin(a),u=cos(a),r=13+i%5*4
    const p={x:r*u,y:r*s}
    switch(type){
      case 'electric':{
        if(i%3)break
        let prev=p
        for(let j=1;j<7;j++){
          const b=a+j*.2,d=26+sin(j*34+i+Math.floor(f*12)*7)*11
          const v={x:cos(b)*d,y:sin(b)*d}
          stroke(c,prev,v,3,'#ffd52a');stroke(c,prev,v,1,'#fff');prev=v
        }
        break
      }
      case 'ice':{
        const t=max(0,(f-.55)/.45)
        c.save();c.translate((17+27*t)*u,(17+26*t)*s+20*t*t);c.rotate(a+t*5)
        c.beginPath();c.moveTo(-14,0);c.lineTo(9,-9);c.lineTo(20,0);c.lineTo(6,9);c.closePath()
        c.fillStyle=i%2?'#56ccf49a':'#b4f7ff88';c.fill()
        c.strokeStyle=f>.4?'#fff':'#93dfff';c.lineWidth=1;c.stroke();c.restore()
        break
      }
      case 'fire':{
        const t=(i*.137+f)%1
        const v={x:p.x+sin(t*12+i)*4,y:20-t*58}
        disc(c,v,1+6*(1-t),'#ff531ca1');disc(c,v,1+2*(1-t),'#ffe26c')
        break
      }
      case 'ghost':case 'dark':
        disc(c,{x:cos(a+3*f)*25,y:p.y-f*22},4+i%6,'#4315679e');break
      case 'water':{
        const v={x:u*(18+40*f),y:14-(30+i%4*9)*4*f*(1-f)+12*f}
        stroke(c,v,{x:v.x+u*4,y:v.y+12*(f-.5)},3,'#78ddff')
        disc(c,v,1.6,'#ecffff');break
      }
      case 'ground':
        disc(c,{x:u*(13+29*f),y:25-r*f},3+7*f,i%2?'#a970488c':'#ecc18f89');break
      case 'dragon':case 'fighting':{
        const d=17+f*(28+i%4*6)
        const v={x:d*u,y:d*s}
        stroke(c,{x:v.x*.7,y:v.y*.7},v,i%4+1,type==='dragon'?'#bc9dff':'#ff7848')
        disc(c,v,1.3,'#fff');break
      }
    }
  }
  c.restore()
}
