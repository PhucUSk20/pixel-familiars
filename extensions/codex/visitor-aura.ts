import {ring,stroke,disc} from './free-skills'
type Point={x:number;y:number}
export function visitorAura(c:CanvasRenderingContext2D,name:string,p:Point,q:number,change:boolean){
  if(q<0||q>=1)return
  const scale=Math.sin(q*Math.PI),r=12+36*(1-q)
  c.save();c.translate(p.x,p.y);c.globalAlpha=scale
  const center={x:0,y:0}
  const polar=(angle:number,d:number)=>({x:Math.cos(angle)*d,y:Math.sin(angle)*d})
  const cool=/kyogre|lugia|ice|dialga|kyurem|reshiram/.test(name)
  const warm=/groudon|ho-oh|heatran|solgaleo|dusk|koraidon/.test(name)
  const color=cool?'#85efff':warm?'#ffab4b':/zygarde|rayquaza/.test(name)?'#83ff90':'#d6a3ff'
  const halo=c.createRadialGradient(0,0,1,0,0,57)
  halo.addColorStop(0,'transparent');halo.addColorStop(.56,color+'66');halo.addColorStop(1,'transparent')
  c.fillStyle=halo;c.fillRect(-57,-57,114,114)
  if(name.includes('hoopa')){
    for(let i=-1;i<=1;i++){
      const at={x:i*(36-q*13),y:i?10:-10}
      ring(c,at,36*scale,'#733254',.62,7,i*.53)
      ring(c,at,36*scale,'#ffbb37',.62,5,i*.53)
      ring(c,at,36*scale,'#ffefa2',.62,1,i*.53)
    }
  }else if(name.includes('zygarde')){
    for(let j=0;j<23;j++){
      const at=polar(j*2.4+q,(1-q)*(43+j%5*9)+9)
      c.fillStyle=j%3?'#9dff54':'#dbffc7';c.beginPath()
      for(let k=0;k<6;k++){const v=polar(k*Math.PI/3,3+j%3);c.lineTo(at.x+v.x,at.y+v.y)}
      c.fill()
    }
  }else if(name.includes('necrozma')){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+q*.57
      stroke(c,polar(a,12),polar(a,20+scale*(i%2?48:25)),3,['#ff8676','#ffd978','#99efa5','#93ceff','#d4aaff','#fff'][i%6])
    }
  }else if(/calyrex|kyurem|mewtwo|deoxys/.test(name)){
    for(const side of [-1,1]){
      for(let i=0;i<32;i++){
        const helix=(k:number)=>({x:side*r*Math.cos(k*.21+q*5),y:k*2.5-42})
        stroke(c,helix(i),helix(i+1),2,side===1?color:'#fff5b4')
        if(i%5===0)disc(c,helix(i),2.4,'#fff')
      }
    }
  }else if(/palkia|dialga|giratina|eternatus/.test(name)){
    for(let j=0;j<3;j++)ring(c,center,r+9+j*4,color,.48,2,q*2+j*1.047)
  }else{
    for(let j=0;j<22;j++){
      const u=(j*.618+q)%1
      const x=Math.sin(j*2.4+u*.55)*36,y=29-u*52
      stroke(c,{x,y},{x:x+Math.sin(j)*3,y:y+u*8},1+j%2,j%3?color:'#fff')
    }
    ring(c,{x:0,y:26},12+q*35,color,.27,2)
  }
  if(change){
    c.globalCompositeOperation='lighter'
    c.globalAlpha=scale**6*.79;c.fillStyle=halo;c.fillRect(-58,-58,116,116)
    ring(c,center,9+q*45,'#fff',1,2)
  }
  c.restore()
}
