type Pen=CanvasRenderingContext2D
const {sin,cos,round,min,max}=Math
const clamp=(v:number,a:number,b:number)=>min(b,max(a,v))
const green=['#172f32','#2c4741','#395c45','#567443','#7e9555','#a6b774']
export function wind(t:number,x:number,y:number){
  const phase=t*1.45-x*.009-y*.003
  return (.72*sin(phase)+.32*sin(phase*2.1+.4))*(1+.34*sin(.61*t-y*.02))
}
// Independently hinged branch tips. The static trunks, masonry and horizon
// never move. Each twig carries its own crown of shaded leaf clusters.
export function branch(seed:number,r:number,pink:boolean,autumn=false){
  let state=seed*8271+51
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const tile=document.createElement('canvas')
  tile.width=round(2*r+8);tile.height=round(r*1.5+8)
  const c=tile.getContext('2d')!,colors=autumn?['#562e27','#853f2e','#aa4932','#cf6035','#df8144','#edaa5d']:pink?['#503e52','#795766','#ae7e87','#daa2ac','#f6c8c5','#ffebe1']:green
  for(let i=0;i<17;i++){
    const a=rand()*6.28,m=rand()**.5
    const x=tile.width/2+cos(a)*r*.74*m,y=tile.height/2+sin(a)*r*.38*m
    for(let j=0;j<48;j++){
      const dx=rand()*2-1,dy=rand()*2-1
      if(dx*dx+dy*dy>1)continue
      const k=clamp(Math.floor(2.2+rand()*2-dy*1.6-(y-tile.height/2)/r*3),0,5)
      c.fillStyle=colors[k];c.fillRect(round(x+dx*r*.34),round(y+dy*r*.22),2,2)
    }
  }
  return tile
}
const crowns=[
 [[176,262,51],[221,295,39],[573,265,48],[628,292,35],[338,155,56,1],[464,129,63,1],[99,222,45],[668,197,39,1]],
 [[116,186,64],[179,144,47],[320,106,65],[434,153,60],[570,182,62],[512,312,53],[451,340,37]],
 [[106,147,44],[324,191,52,1],[395,149,66,1],[597,149,52],[631,221,50],[512,424,49],[585,395,46]]
]
let twigs:ReturnType<typeof makeTwigs>|undefined
function makeTwigs(){
  return crowns.map((row,i)=>row.flatMap(([x,y,r,pink],k)=>Array.from({length:5},(_,j)=>{
    const a=j*2.4,dx=cos(a)*r*.59,dy=sin(a)*r*.33
    return {x:x+dx,y:y+dy,dx,tile:branch(72*k+j,r*.55,!!pink,i===1)}
  })))
}
export function foliage(c:Pen,t:number,i:number){
  twigs??=makeTwigs()
  c.globalAlpha=.85
  for(const {x,y,dx,tile} of twigs[i]){
    const sway=wind(t,x+260*i,y)
    c.drawImage(tile,x-tile.width/2+sway*9+2*sin(3*t+dx),y-tile.height/2+dx*.115*sway)
  }
}
const beds=[
 [[243,360,71],[318,383,46],[153,331,49],[338,461,62],[437,497,36],[565,397,61],[591,352,51]],
 [[97,376,45],[228,413,61],[427,433,54],[526,434,64],[624,405,50]],
 [[432,385,64],[520,367,34],[173,346,44],[283,260,26],[399,483,44],[562,448,41]],
 [[629,319,52],[727,444,44],[551,275,21],[838,451,42],[981,512,30],[1076,413,22],[1097,698,32],[1325,393,41],[1443,450,50],[647,817,23],[816,867,53],[586,773,36],[428,370,23]]
]
export function grass(c:Pen,t:number,i:number){
  c.save()
  const small=i===3
  c.globalAlpha=.88;c.lineWidth=small?1.4:2.8
  for(let layer=0;layer<3;layer++){
    c.strokeStyle=['#27412e','#70904a','#bbbf69'][layer]
    c.beginPath()
    for(const [x,y,r] of beds[i]){
      const gust=wind(t,x,y)
      for(let j=layer;j<57;j+=3){
        const u=x+r*sin(j*17+x),v=y+r*.29*cos(j*31+y)
        const h=(small?8:18)*(.72+.32*sin(j*55))
        const bend=(gust*.58+sin(j*71+t*3)*.23)*h
        c.moveTo(u,v);c.lineTo(u+bend*.24,v-h*.55);c.lineTo(u+bend,v-h)
      }
    }
    c.stroke()
  }
  c.restore()
}
export function miniShrine(c:Pen,t:number,dark:number){
  c.save()
  c.globalCompositeOperation='screen'
  const phase=(t+9)%12
  const pulse=phase<3.8?sin(Math.PI*phase/3.8):0
  // An angled shaft ends at the front doors. Dapple it with rising pollen.
  c.save();c.translate(443,343);c.transform(1,0,-.26,1,0,0)
  const beam=c.createLinearGradient(-99,0,99,0)
  beam.addColorStop(0,'#fff6ae00');beam.addColorStop(.48,'#ffefb58a');beam.addColorStop(1,'#ffe39600')
  c.globalAlpha=.18+.46*pulse;c.fillStyle=beam;c.fillRect(-99,-321,198,335)
  c.fillStyle='#fff4bd'
  for(let j=0;j<124;j++){
    const h=(t*46+j*37)%312
    c.globalAlpha=(.22+.76*pulse)*sin(h/312*Math.PI)
    c.fillRect(85*sin(j*52)+10*cos(j+t),-h,3,j%4?3:7)
  }
  c.restore()
  const halo=c.createRadialGradient(443,343,0,443,343,155)
  halo.addColorStop(0,'#ffe491');halo.addColorStop(1,'#ffba4400')
  c.globalAlpha=.24+.15*dark+.27*pulse;c.fillStyle=halo;c.fillRect(288,188,310,310)
  c.save()
  c.beginPath();c.moveTo(40,311);c.lineTo(384,145);c.lineTo(698,317);c.lineTo(634,453);c.lineTo(364,547);c.lineTo(74,415);c.closePath();c.clip()
  if(pulse>0){
    c.save();c.translate(443,354);c.scale(1,.57)
    const r=phase*151
    const wave=c.createRadialGradient(0,0,max(0,r-123),0,0,r+25)
    wave.addColorStop(0,'#c9ff8200');wave.addColorStop(.72,'#fff78fa6');wave.addColorStop(1,'#fff89300')
    c.globalAlpha=.81*pulse;c.fillStyle=wave;c.fillRect(-480,-440,800,850)
    c.fillStyle='#ffffae'
    for(let j=0;j<435;j++){
      const a=j*2.4,d=r-j*7%96
      if(d>0)c.fillRect(d*cos(a),d*sin(a),4,j%6?5:12)
    }
    c.restore()
  }
  c.restore()
  for(let j=0;j<42;j++){
    const x=356+247*sin(j*37)+14*cos(t+j),y=385+87*cos(j*49)+17*sin(t*1.4+j)
    const f=(.5+.5*sin(t*(1.7+j%4*.26)+j*13))**2
    if(f<.08)continue
    c.globalAlpha=f*(.74+.26*dark)
    const g=c.createRadialGradient(x,y,1,x,y,23)
    g.addColorStop(0,'#ebff80');g.addColorStop(1,'#caff5800')
    c.fillStyle=g;c.fillRect(x-23,y-23,46,46)
    c.fillStyle='#fcffc6';c.fillRect(x-2,y-2,5,5)
  }
  c.restore()
}
