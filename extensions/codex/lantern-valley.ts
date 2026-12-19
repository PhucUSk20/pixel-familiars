import {terrainSkills,valleyImpact} from './valley-impact'
import {branch,wind,grass} from './valley-breeze'
import {riceFields} from './valley-fields'
import {ValleyIsles} from './valley-isles'
import {banner} from './shrine-grove'
import {night,shadeTerrain,illuminate,valleyBlessing} from './valley-light'
import type {Position} from './social-world'
type Pen=CanvasRenderingContext2D
const {sin,cos,min,max,round}=Math
const clamp=(v:number,a:number,b:number)=>min(b,max(a,v))
// Coordinates in the 1586 x 992 island illustration.
const trees=[
 [559,253,22],[676,433,21],[758,523,25],[905,443,21],[1034,674,24],[800,565,17],[1137,703,22],[348,466,18],
 [609,65,51],[568,119,56],[675,127,60],[493,154,51],[453,209,40],[444,265,56],
 [914,152,51],[951,201,40],[1000,226,31],[933,300,48],[1010,277,38],[1114,261,40],
 [171,408,39],[61,474,41],[220,545,51],[285,578,40],[526,543,52],[461,631,49],
 [521,675,61],[644,612,59],[1380,562,43],[1504,601,52],[1407,650,50],
 [1206,790,53],[1019,822,81],[1085,856,51],[1281,845,40]
]
// Lip endpoints, drop and foam depth, traced separately for each terrace.
const falls=[
 [802,262,830,264,13],[599,365,637,382,12],
 [392,403,417,415,15],[389,420,415,432,14],[383,436,414,450,14],
 [430,417,460,430,16],[426,434,456,448,16],[422,450,464,468,18],
 [472,460,491,472,23],[493,460,525,461,22],[534,471,600,500,24],
 [614,508,629,515,19],[382,491,419,510,18],[432,520,459,532,17],
 [699,897,718,904,61],[1249,916,1266,908,49]
]
// Cross sections of the island in painting coordinates, excluding the fog.
const banks=[[0,545,545],[145,461,584],[300,452,661],[400,347,701],
 [510,303,753],[610,268,801],[735,226,875],[870,313,915],
 [1030,389,874],[1120,405,844],[1220,482,828],[1300,418,792],
 [1450,504,724],[1586,619,619]]
function onIsland(x:number,y:number){
  if(x>=170&&x<513&&y>252&&y<348+min(32,(x-170)*.25))return true
  for(let i=1;i<banks.length;i++){
    const [a,b,d]=banks[i-1],[u,v,w]=banks[i]
    if(x>u)continue
    const f=(x-a)/(u-a)
    return y>=b+(v-b)*f&&y<=d+(w-d)*f
  }
  return false
}
const water=[[482,409],[703,411],[1125,550],[973,695],[1168,662],[570,427],[852,705],[969,627],[1208,521]]
const sakura=new Set([609,568,675,493,951,461,1206])
const blossoms=trees.filter(([x])=>sakura.has(x))
export class LanternValley {
  private isles=new ValleyIsles(document.querySelector<HTMLImageElement>('#valley-isles'))
  private background=document.createElement('canvas')
  private frame=document.createElement('canvas')
  private previous=-Infinity
  private density=1
  private scale=1
  private left=0
  private top=0
  private clusters=trees.flatMap(([x,y,r],i)=>Array.from({length:6},(_,j)=>{
    const dx=cos(j*2.4)*r*.3*Math.sqrt(j),dy=sin(j*2.4)*r*.17*Math.sqrt(j)
    return {x:x+dx,y:y+dy,dx,dy,r,tile:branch(i*13+j,r*(sakura.has(x)?.52:.36),sakura.has(x))}
  }))
  constructor(readonly image:HTMLImageElement){
    const invalidate=()=>{this.previous=-Infinity}
    image.addEventListener('load',invalidate)
    this.background.addEventListener('contextrestored',invalidate)
    this.frame.addEventListener('contextrestored',invalidate)
  }
  // One affine projection for pets, projectiles and contact points. Crop the
  // terrain, never clamp an entire lane of visitors onto the same screen edge.
  actor(p:Position){
    const w=this.frame.width/this.density,h=this.frame.height/this.density
    const x=w/2+(p.x-p.y)*max(1,w-58)/544
    const y=64+((p.x+p.y)*.38-p.z+18)*max(1,h-76)/292
    return {x,y}
  }
  // Convert local island coordinates back into the same space as combat.
  landing(isle:number,u:number,v:number){
    const spot=this.isles.spots[isle]
    if(!spot)return
    const x=((spot.x+spot.size*u)*this.scale+this.left)/this.density
    const y=((spot.y+spot.size*v)*this.scale+this.top)/this.density
    const w=this.frame.width/this.density,h=this.frame.height/this.density
    const diff=(x-w/2)*544/max(1,w-58)
    const sum=((max(51,y)-64)*292/max(1,h-76)-18)/.38
    return {x:(sum+diff)/2,y:(sum-diff)/2,z:0}
  }
  destination(kind:'land'|'sky'|'water',random:()=>number,others:Position[]){
    if(this.previous===-Infinity)return {x:310,y:310,z:kind==='sky'?60:0}
    const occupied=others.map(p=>this.actor(p))
    let best={x:310,y:310,z:0},score=-Infinity
    for(let i=0;i<64;i++){
      const u=(random()-.5)*536
      const z=kind==='sky'?36+random()*95:0
      const v=kind==='water'?275+random()*95:kind==='sky'?92+random()*241:110+random()*258
      const sum=(v+z-100)/.38
      const p={x:(sum+u)/2,y:(sum-u)/2,z}
      const at=this.actor(p)
      const x=(at.x*this.density-this.left)/this.scale,y=((at.y-10)*this.density-this.top)/this.scale
      let gap=145
      for(const b of occupied)gap=min(gap,Math.hypot(at.x-b.x,at.y-b.y))
      const valid=kind==='sky'||onIsland(x,y)
      const pool=valid&&kind==='water'&&x>797&&x<1300&&y>638&&y<743
      const rank=gap+(valid?200:0)+(pool?200:0)+random()*12
      if(rank>score){score=rank;best=p}
    }
    return best
  }
  skill(c:Pen,name:string,to:Position,from:Position,f:number,flight:boolean){
    if(!terrainSkills.has(name)||!this.scale)return
    const k=this.scale/this.density,x=this.left/this.density,y=this.top/this.density
    const ground=(p:Position)=>{
      const at=this.actor({...p,z:0})
      return {x:(at.x-x)/k,y:(at.y-y)/k}
    }
    c.save();c.translate(x,y);c.scale(k,k)
    valleyImpact(c,name,ground(to),ground(from),f,trees,flight)
    c.restore()
  }
  draw(target:Pen,ms:number,density=1){
    this.density=density
    const w=target.canvas.width,h=target.canvas.height
    // PNG headers expose dimensions before drawImage can paint the pixels.
    if(!this.image.complete||!this.image.naturalWidth){
      target.fillStyle='#a8b6c6';target.fillRect(0,0,w,h)
      return
    }
    if(this.background.width!==w||this.background.height!==h||this.previous===-Infinity){
      this.frame.width=this.background.width=w
      this.frame.height=this.background.height=h
      this.scale=max(w/1586,min(h/992,w/1000))
      // Keep the eastern waterfall channel visible when the panel is narrow.
      this.left=round((w-1586*this.scale)*.69)
      this.top=round((h-992*this.scale)*.48)
      const bg=this.background.getContext('2d')!
      bg.imageSmoothingQuality='high'
      if(this.top>0){
        bg.drawImage(this.image,0,0,369,277,0,0,w,this.top+1)
        const base=this.top+992*this.scale-1
        bg.drawImage(this.image,0,735,294,257,0,base,w,h-base)
      }
      bg.save()
      if(this.scale<.55)bg.filter='url(#terrain-detail)'
      bg.drawImage(this.image,this.left,this.top,1586*this.scale,992*this.scale)
      bg.restore()
      if(this.top>0){
        // Feather the painted fog into the tall viewport extensions.
        for(const edge of [this.top,this.top+992*this.scale]){
          const radius=min(32,this.top)
          const fog=bg.createLinearGradient(0,edge-radius,0,edge+radius)
          fog.addColorStop(0,'#a4b2c500');fog.addColorStop(.5,'#a4b2c5');fog.addColorStop(1,'#a4b2c500')
          bg.fillStyle=fog;bg.fillRect(0,edge-radius,w,2*radius)
        }
      }
      this.previous=-Infinity
    }
    if(ms-this.previous>=62||ms<this.previous){
      this.previous=ms
      this.animate(ms*.001)
    }
    target.drawImage(this.frame,0,0,w/density,h/density)
  }
  private animate(t:number){
    const c=this.frame.getContext('2d')!
    // Replace the previous frame so translucent weather cannot accumulate.
    c.globalCompositeOperation='copy'
    c.drawImage(this.background,0,0)
    c.globalCompositeOperation='source-over'
    c.save()
    c.translate(this.left,this.top);c.scale(this.scale,this.scale)
    const dark=night(t)
    c.globalAlpha=.94
    for(const {x,y,dx,dy,r,tile} of this.clusters){
      if((x+r)*this.scale+this.left<0||(x-r)*this.scale+this.left>this.frame.width)continue
      const angle=wind(t,x,y)*.136+.023*sin(3.7*t+dx)
      c.drawImage(tile,x+sin(angle)*(r*.75-dy)-tile.width/2,y+sin(angle)*dx-tile.height/2)
    }
    for(const [x,y] of [[653,285],[717,260],[1034,460],[1086,441],[543,359],[806,471]])banner(c,t,x,y,.91)
    const left=-this.left/this.scale,top=-this.top/this.scale
    const right=left+this.frame.width/this.scale,bottom=top+this.frame.height/this.scale
    if(top<0){
      c.globalAlpha=.53*dark;c.fillStyle='#09151f'
      c.fillRect(left,top,right-left,-top)
      c.fillRect(left,992,right-left,bottom-992)
    }
    grass(c,t,3)
    riceFields(c,t)
    shadeTerrain(c,dark)
    // Follow the bends from the headwaters to the lip of the upper cascade.
    c.fillStyle='#bcfff1'
    for(const [x,y,u,v,w] of [[861,220,816,252,14],[816,269,800,309,10],[752,348,710,397,16],[705,399,683,418,16],[597,390,538,440,14],[469,404,445,420,10],[415,515,374,534,9],[376,534,397,574,9],[766,859,708,896,10]]){
      for(let i=0;i<22;i++){
        const q=(i*.617+t*(.34+i%3*.08))%1
        const a=x+(u-x)*q+w*sin(i*57+q),b=y+(v-y)*q
        c.globalAlpha=.62*sin(q*Math.PI)
        c.fillRect(a,b,2+i%6,1.6)
        c.fillRect(a+2,b-1,3,1)
      }
    }
    c.fillStyle='#d6ffff'
    for(const [x,y,end,lip,h] of falls){
      const w=end-x
      for(let i=0;i<w;i++){
        const crest=y+i*(lip-y)/w
        const phase=t*(h>35?.94:1.61)+i*.037+.08*sin(i*23)
        const q=phase%1
        // A continuous rim feeds accelerating ribbons, then breaks into spray.
        c.globalAlpha=.62+.21*sin(i*.34+t*4)
        c.fillStyle='#dcfff7';c.fillRect(x+i,crest-1,1.4,2)
        c.globalAlpha=.29+.13*sin(i*.68+t)
        c.fillStyle='#53c7be'
        if(h>35){
          for(let j=0;j<6;j++){
            c.globalAlpha=.29*(1-j/6)
            c.fillRect(x+i,crest+j*h/6,1.3,h/6)
          }
        }else c.fillRect(x+i,crest,1.3,h*.85)
        c.fillStyle='#cafff9'
        for(let j=0;j<3;j++){
          const a=(q+j/3)%1
          c.globalAlpha=(.29+.22*cos(i*51))*(1-a*a)
          c.fillRect(x+i,crest+a*a*h,1.4,1+a*h*.26)
        }
        if(h>35)continue
        const splash=(q+i*.57)%1
        c.globalAlpha=.74*(1-splash)
        c.fillRect(x+i-splash*6,crest+h-19*splash*(1-splash)+sin(i)*2,2,2)
        c.globalAlpha=.48*(1-q)
        c.fillRect(x+i-q*8,crest+h+q*5,3,1.5)
      }
    }
    for(const [x,y] of water){
      const f=(t*.61+x*.31)%1
      c.strokeStyle='#fffad0';c.globalAlpha=(1-f)*.68;c.lineWidth=1.5
      c.beginPath();c.ellipse(x,y+8,8+f*27,3+f*8,0,.3,5.8);c.stroke()
      for(let i=0;i<14;i++){
        c.globalAlpha=.5*max(0,sin(t*2+x+i))
        c.fillRect(x+sin(i*31)*49+sin(t)*6,y+cos(i*1.8)*17,4+i%8,1.5)
      }
    }
    illuminate(c,t,dark)
    this.isles.draw(c,t,dark,left,top,right,bottom)
    valleyBlessing(c,t)
    for(let i=0;i<102;i++){
      const [x,y]=blossoms[i%blossoms.length]
      const f=(t*(.065+i%5*.011)+i*.618)%1
      const px=x+sin(i*17)*42+f*(160+i%6*34)+sin(t*1.5+i)*13
      const py=y+f*(180+i%7*28)+cos(t*2+i)*7
      c.globalAlpha=sin(Math.PI*f)*(.95-dark*.27)*clamp((898-py)/85,0,1)
      c.fillStyle=i%3?'#ffd1d9':'#ff92ae'
      c.fillRect(px,py,2+3*Math.abs(sin(t*4+i)),2)
      c.fillRect(px+1,py+sin(t*3+i)*2,2,2)
    }
    c.restore()
  }
}
