type Pen=CanvasRenderingContext2D
type P={x:number;y:number}
function bloom(c:Pen,p:P,r:number,color:string){
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,'#ffffff');g.addColorStop(.24,color);g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2)
}
export function plasma(c:Pen,p:P,r:number,color:string,edge:string,light:string){
  c.save()
  const t=performance.now()*.004
  c.globalCompositeOperation='lighter';c.globalAlpha*=.48
  bloom(c,p,2.45*r,color)
  c.globalCompositeOperation='source-over';c.globalAlpha/=.48
  const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  g.addColorStop(0,light);g.addColorStop(.24,'#ffffff');g.addColorStop(.56,color)
  g.addColorStop(.88,edge);g.addColorStop(1,color)
  c.fillStyle=g;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fill()
  c.translate(p.x,p.y)
  c.globalCompositeOperation='lighter'
  for(let i=0;i<3;i++){
    const a=t*(i%2?-1:1)+i*2.1
    c.lineWidth=Math.max(.65,.09*r);c.strokeStyle=i%2?color:light
    c.beginPath();c.ellipse(0,0,r*(1.18+i*.08),r*.68,a,t+i,t+i+2.3);c.stroke()
  }
  c.restore()
}
export function clashLight(c:Pen,p:P,origins:[P,P],colors:[string,string],kind:string,f:number){
  c.save()
  c.globalCompositeOperation='lighter'
  const tension=Math.max(0,1-Math.max(0,f-.36)*5)
  const release=Math.max(0,(f-.36)/.64)
  const axis=Math.atan2(origins[1].y-origins[0].y,origins[1].x-origins[0].x)
  const center=p
  for(let i=0;i<2;i++){
    const from=origins[i],color=colors[i]
    c.lineCap='round'
    for(const [w,opacity] of [[16,.17],[7,.57],[2,.86]]){
      c.globalAlpha=tension*opacity*.65;c.strokeStyle=w===2?'#fff':color;c.lineWidth=w
      c.beginPath();c.moveTo(from.x,from.y);c.lineTo(center.x,center.y);c.stroke()
    }
    c.globalAlpha=.38*(1-release)
    bloom(c,{x:center.x+(i?6:-6),y:center.y},26+10*Math.sin(f*18)+release*19,color)
  }
  c.translate(center.x,center.y);c.rotate(axis)
  const r=12+Math.sqrt(release)*55
  for(let j=0;j<28;j++){
    const a=j*2.4,d=r*(.5+(j%7)*.11)+8*Math.sin(j+f*13)
    c.globalAlpha=(1-release)*.88
    c.strokeStyle=j%3===0?'#fff':colors[j%2]
    c.lineWidth=j%3?1:2;c.beginPath()
    c.moveTo(Math.cos(a)*d*.71,Math.sin(a)*d*.71)
    c.lineTo(Math.cos(a)*d,Math.sin(a)*d+release*release*8);c.stroke()
  }
  if(kind==='steam'){
    c.rotate(-axis);c.globalAlpha=.33*(1-release)
    for(let i=0;i<9;i++)bloom(c,{x:Math.sin(i*5+f)*r*.66,y:-f*(22+i*6)},10+f*16,'#cbe8ef')
  }else{
    c.globalAlpha=.82*(1-release)
    for(let i=0;i<2;i++){
      c.strokeStyle=colors[i];c.lineWidth=1.7
      c.beginPath();c.ellipse(0,0,r*(kind==='merge'?.84:.32),r+i*6,i*.3-.15,0,Math.PI*2);c.stroke()
    }
  }
  c.restore()
}
