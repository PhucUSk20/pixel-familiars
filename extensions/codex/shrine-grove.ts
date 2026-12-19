import {Pines} from './shrine-forest'
type Pen=CanvasRenderingContext2D
function limb(c:Pen,x:number,y:number,u:number,v:number,w:number,color:string){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
export class Grove{
  private pines=new Pines()
  draw(c:Pen,t:number){
    this.pines.draw(c,t)
    for(const [x,y,scale] of [[-33,186,.68],[47,155,.69],[97,214,.63],[126,230,.53]]){
      banner(c,t,x,y,scale)
    }
  }
}
export function banner(c:Pen,t:number,x:number,y:number,scale:number){
  const gust=Math.sin(t*1.23)+.45*Math.sin(t*2.56)
  c.save();c.translate(x,y);c.scale(scale,scale)
  limb(c,0,0,0,-72,3,'#30261e');limb(c,1,0,1,-74,1,'#ba9058')
  limb(c,-3,-66,18,-66,2,'#ad8a53')
  c.fillStyle='#f7d894';c.fillRect(-1,-75,4,4)
  for(let y=0;y<42;y++){
    const wave=Math.sin(y*.15-t*3+x*.08)
    const left=2+Math.round(y/42*(4+gust*2+wave*3))
    c.fillStyle=wave<-.3?'#382530':wave>.65?'#764337':'#58312d'
    c.fillRect(left,y-65,14,1)
    c.fillStyle='#ffd490'
    if(y<2||y===38)c.fillRect(left,y-65,14,1)
    const d=Math.abs(y-13)
    if(d<=5)c.fillRect(left+2+d,y-65,11-2*d,1)
    if(y>20&&y<33)c.fillRect(left+6,y-65,2,1)
  }
  c.restore()
}
