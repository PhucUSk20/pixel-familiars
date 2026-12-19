import {foliage,grass,miniShrine} from './valley-breeze'
type Pen=CanvasRenderingContext2D
const {sin,cos,min,max,round}=Math
type Spot={x:number,y:number,size:number}
const lamps=[
  [[440,332,125],[486,420,91],[342,481,45],[412,473,48],[561,412,51]],
  [[243,261,90],[310,387,68],[500,403,73]],
  [[167,222,83],[235,211,65],[511,283,114],[537,303,74],[257,338,53]]
]
function polygon(c:Pen,color:string,points:number[][]){
  c.fillStyle=color;c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath();c.fill()
}
// The maple grove sits on a continuous spur. Its lower edge is a terraced
// path into the existing western bank, with no sky or dangling cliff between.
function grove(c:Pen,image:HTMLImageElement){
  let seed=892
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Keep the outer rock face only. The inner shore grades into existing turf.
  c.drawImage(image,724,0,724,530,0,0,724,530)
  c.drawImage(image,724,530,724,194,0,530,724,93)
  const fade=c.createLinearGradient(320,548,395,622)
  fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000')
  c.globalCompositeOperation='destination-out'
  c.fillStyle=fade;c.fillRect(0,0,724,724)
  c.globalCompositeOperation='source-over'
  for(let i=0;i<4500;i++){
    const x=315+rand()*452,y=510-(x-315)*.365+rand()*87
    const distance=Math.hypot((x-542)*.59,y-472)
    if(distance>140+rand()*22)continue
    c.fillStyle=['#435937','#738249','#576b42','#344931','#a48c50'][i%5]
    c.fillRect(x,y,3+rand()*7,1+rand()*4)
  }
  for(let i=0;i<29;i++){
    const x=331+i*13,y=456+sin(i*.18)*20+i*2.65
    for(let j=-2;j<=2;j++){
      const a=x+j*6,b=y-j*6
      polygon(c,['#787964','#9c977b','#85836b','#686958'][Math.floor(rand()*4)],
        [[a-6,b],[a+1,b-4],[a+11,b+1],[a+4,b+5]])
    }
  }
  for(let i=0;i<280;i++){
    const x=149+rand()*490,y=415+rand()*97
    if(y>393+x*.34||y>651-x*.34)continue
    c.fillStyle=i%2?'#b46232':'#da8b48';c.fillRect(x,y,4,2)
  }
}
function prepare(image:HTMLImageElement,index:number){
  const tile=document.createElement('canvas')
  tile.width=tile.height=400
  const c=tile.getContext('2d')!
  c.scale(400/724,400/724);c.imageSmoothingQuality='high'
  if(index===1)grove(c,image)
  else {
    const side=image.naturalHeight
    c.drawImage(image,index===0?0:side,0,side,side,0,0,724,724)
  }
  const dusk=document.createElement('canvas')
  dusk.width=dusk.height=400
  const d=dusk.getContext('2d')!
  d.scale(400/724,400/724);d.fillStyle='rgba(8,19,33,.57)';d.fillRect(0,0,724,724)
  for(const [x,y,r] of lamps[index]){
    const g=d.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'white');g.addColorStop(1,'#ffffff00')
    d.globalCompositeOperation='destination-out';d.fillStyle=g;d.fillRect(x-r,y-r,r*2,r*2)
  }
  d.globalCompositeOperation='destination-in';d.drawImage(tile,0,0,724,724)
  return {tile,dusk}
}
function waterfall(c:Pen,x:number,crest:number,y:number,t:number,dark:number,span:number){
  const drop=y-crest
  if(drop<=0)return
  c.save();c.translate(x,crest);c.scale(span/18,1)
  const veil=c.createLinearGradient(0,0,0,drop)
  veil.addColorStop(0,'#b5edeb');veil.addColorStop(.46,'#71caceaa');veil.addColorStop(1,'#c6fdfa55')
  c.fillStyle=veil;c.globalAlpha=.68-dark*.18
  c.beginPath()
  c.moveTo(-9,-span*.25);c.lineTo(9,span*.25)
  c.lineTo(9,drop);c.lineTo(-9,drop);c.fill()
  // Strands accelerate independently and break apart at the foot of the fall.
  for(let i=0;i<96;i++){
    const f=(t*(.83+i%5*.06)+i*.618)%1
    const q=.26*f+.74*f*f,px=sin(i*37)*(8+q*4)
    c.globalAlpha=(.29+.34*sin(i)**2)*(1-.45*q)
    c.fillStyle=i%4?'#e4ffff':'#65bcca'
    c.fillRect(px+.42*sin(7*q+i),q*drop+px*span/36*(1-q),.54,min((1-q)*drop,5+q*34))
    c.fillStyle='#d6ffff'
    c.globalAlpha=(1-f)*.74
    c.fillRect(px*2*f,drop-54*f*(1-f)+cos(i)*4,3,3)
  }
  const spray=c.createRadialGradient(0,drop,0,0,drop,17)
  spray.addColorStop(0,'#e6ffff');spray.addColorStop(1,'#c7fffc00')
  c.globalAlpha=.64+.1*sin(t*7);c.fillStyle=spray;c.fillRect(-18,drop-18,36,36)
  for(let i=0;i<3;i++){
    const f=(t*.64+i/3)%1
    c.globalAlpha=.66*(1-f);c.strokeStyle='#d4fffe';c.lineWidth=2
    c.beginPath();c.ellipse(0,drop,10+19*f,4+13*f,0,.1,6);c.stroke()
  }
  c.restore()
}
export class ValleyIsles{
  private gardens=document.querySelector<HTMLImageElement>('#valley-gardens')
  private tiles?:ReturnType<typeof prepare>[]
  constructor(private image:HTMLImageElement|null){}
  spots:Spot[]=[]
  draw(c:Pen,t:number,dark:number,left:number,top:number,right:number,bottom:number){
    if(!this.image?.complete||!this.image.naturalWidth)return
    const image=this.image,gardens=this.gardens
    if(!gardens?.complete||!gardens.naturalWidth)return
    this.tiles??=[0,1,2].map(i=>prepare(i===1?image:gardens,i))
    const width=right-left
    const shrine=min(357,width*.35,max(198,(bottom-565)*.98))
    const cabin=min(386,width*.335,max(235,394-top*.64),(right-1200)/.83)
    const lakeX=min(1265,right-cabin*.83)
    const spots:Spot[]=[
      {x:left+12,y:bottom-shrine-5+3*sin(t*.71),size:shrine},
      {x:max(139,min(271,left-77)),y:87,size:382},
      {x:lakeX-cabin*.174,y:top-13+4*sin(t*.85),size:cabin}
    ]
    this.spots=spots
    for(const [i,{x,y,size}] of spots.entries()){
      if(size<30)continue
      const {tile,dusk}=this.tiles[i]
      c.save()
      c.globalAlpha=1;c.drawImage(tile,x,y,size,size)

      c.translate(x,y);c.scale(size/724,size/724)
      foliage(c,t,i);grass(c,t,i)
      c.globalAlpha=dark;c.drawImage(dusk,0,0,724,724)
      c.globalCompositeOperation='screen'
      for(const [a,b,r] of lamps[i]){
        const g=c.createRadialGradient(a,b,0,a,b,r)
        g.addColorStop(0,'#ffd07e');g.addColorStop(1,'#ff9f3600')
        c.globalAlpha=dark*(.36+.05*sin(t*3+a));c.fillStyle=g;c.fillRect(a-r,b-r,r*2,r*2)
      }
      if(i===0)miniShrine(c,t,dark)
      for(let j=0;j<22;j++){
        const f=(t*.15+j*.381)%1
        c.globalAlpha=sin(f*Math.PI)*.87;c.fillStyle=i===1?'#ffab4b':'#ffe0e1'
        c.fillRect(315+sin(j*39)*239+f*91,103+cos(j*23)*80+f*342,5+sin(j+t*4)*3,4)
      }
      c.restore()
    }
    const landing=round(493+(lakeX-1250)*.35)
    waterfall(c,lakeX,spots[2].y+cabin*.632,landing,t,dark,cabin*.092)
  }
}
