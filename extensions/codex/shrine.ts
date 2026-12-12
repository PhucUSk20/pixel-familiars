import {timberHall} from './shrine-hall'
import {forest} from './shrine-forest'
import { Grove } from './shrine-grove'
import { banks, water, meadow } from './shrine-water'
type Pen = CanvasRenderingContext2D
export function islandPoint(x:number,y:number,width:number) {
  return {x:width/2+(x-y)*(width/640), y:100+(x+y)*.38}
}

/** Bake the stone, timber and foliage once per camera width. */
function landscape(c:Pen,width:number) {
  let seed=421
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))
  }
  const poly=(color:string,...p:number[])=>{
    c.fillStyle=color;c.beginPath()
    for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.closePath();c.fill()
  }
  const sky=c.createLinearGradient(0,0,0,384)
  sky.addColorStop(0,'#1d2b34');sky.addColorStop(.67,'#263e41');sky.addColorStop(1,'#44535a')
  c.fillStyle=sky;c.fillRect(0,0,width,384)
  c.save();c.translate(width/2,0);c.scale(width/640,1)
  const edge=(x:number)=>Math.round((207+135*Math.sqrt(Math.max(0,1-(x/309)**2))+6*Math.sin(x*.048)+3*Math.cos(x*.17))/4)*4
  for(let x=-308;x<308;x+=4){
    const y=edge(x),h=28+rand()*24,back=132-Math.sqrt(309**2-x*x)*.3
    rect(x,y,5,h,rand()<.5?'#162827':'#1c302e')
    rect(x,y,1,h*.84,'#37504a')
    rect(x,y,4,5+rand()*8,'#455538')
    if(rand()<.52)rect(x,y,2,12+rand()*20,'#476140')
    rect(x,back,5,y-back,'#385438')
    for(let j=0;j<90;j++){
      const v=back+rand()*(y-back)
      const shade=Math.sin(x*.034+v*.02)+Math.cos(v*.065)+rand()*2
      rect(x,v,3+rand()*2,rand()*2,shade<.7?'#132f2b66':shade<2?'#82974a40':'#b3c86455')
      if(j%25===0)rect(x,v-2,1,3,rand()<.8?'#799d52':'#e4db99')
    }
  }
  for(let i=0;i<34;i++){
    const y=213+i*3.8,x=59+Math.sin(i*.12)*37
    for(let j=-1;j<=1;j++)rect(x+j*10+rand()*3,y,7+rand()*3,4,rand()<.5?'#787960':'#989372')
  }
  // Staggered columns, with a lit upper facet and a shaded cleft.
  for(let x=-294;x<294;){
    const w=9+Math.floor(rand()*15),y=edge(x+w/2)+3,h=13+rand()*21
    const mid=x+w*.58
    poly('#172929',x,y,x+w,y-2,x+w,y+h*.81,mid,y+h,x,y+h*.82)
    poly(x<0?'#46534a':'#30433f',x,y,mid,y+4,mid,y+h,x,y+h*.82)
    poly('#293933',mid,y+4,x+w,y-2,x+w-1,y+h*.81,mid,y+h)
    poly('#606959',x,y,x+w*.32,y-5,x+w,y-2,mid,y+4)
    rect(x+2,y+3,2,h*.5,'#68706266')
    if(rand()<.63)rect(x+3,y-2,w*.44,3,'#6c813f')
    x+=w
  }
  banks(c)
  forest(c)
  timberHall(c)
  for(const [x,y] of [[-215,203],[128,203],[-75,276],[202,288]]){
    rect(x-8,y,17,3,'#45534a');rect(x-4,y-19,9,20,'#777969')
    rect(x-8,y-27,17,12,'#343832');rect(x-5,y-25,11,8,'#ffdb92')
    rect(x,y-25,1,8,'#69523e')
    poly('#4b514e',x-13,y-27,x,y-38,x+13,y-27)
    rect(x-2,y-40,5,5,'#9b9b86')
    const lamp=c.createRadialGradient(x,y-20,1,x,y-20,24)
    lamp.addColorStop(0,'#ffcc6c8c');lamp.addColorStop(1,'#ff9e4200')
    c.fillStyle=lamp;c.fillRect(x-24,y-44,48,48)
  }
  for(let i=0;i<29;i++){
    const x=rand()*516-258,y=edge(x)-12-rand()*48
    for(let k=0;k<11;k++){
      const u=x+rand()*20,v=y+rand()*6
      rect(u,v,2,4,'#29432e');rect(u,v-1,2,2,k%3?'#95ad62':'#e8dda3')
    }
  }
  const shade=c.createRadialGradient(23,181,32,23,181,318)
  shade.addColorStop(0,'#fff4a008');shade.addColorStop(1,'#08172988')
  c.fillStyle=shade;c.fillRect(-320,0,640,384)
  c.restore()
}

// A passing front of light sweeps across the ground, then cascades down the cliff.
function blessing(c:Pen,t:number){
  const age=(t+9)%12
  if(age>3.5)return
  c.save();c.globalCompositeOperation='lighter'
  const base=Math.sin(Math.PI*Math.min(1,age/1.65))
  const halo=c.createRadialGradient(10,148,0,10,148,105)
  halo.addColorStop(0,'#ffdb8678');halo.addColorStop(1,'#ffee9f00')
  c.globalAlpha=base;c.fillStyle=halo;c.fillRect(-95,43,210,210)
  for(let i=0;i<90;i++){
    const h=(i*37+t*32)%136
    c.globalAlpha=base*(1-h/136)
    c.fillStyle='#ffebaa'
    c.fillRect(Math.floor(13+Math.sin(i*71)*39),Math.floor(163-h),1,2)
  }
  const front=Math.max(0,age-.44)*185
  c.save();c.translate(9,159);c.scale(1,.57)
  const wave=c.createRadialGradient(0,0,Math.max(0,front-92),0,0,front+36)
  wave.addColorStop(0,'#f3fa9900');wave.addColorStop(.59,'#fff99a39');wave.addColorStop(1,'#ffffb500')
  c.globalAlpha=Math.min(1,front/55,Math.max(0,(398-front)/95))
  c.fillStyle=wave;c.fillRect(-320,-279,640,660);c.restore()
  c.fillStyle='#fff9be'
  for(let i=0;i<1150;i++){
    const angle=i*2.399963+Math.sin(i*17)*.16,r=front-(i*7.33%82)+5*Math.sin(i*13)
    if(r<0)continue
    const x=9+r*Math.cos(angle),y=159+r*.57*Math.sin(angle)
    if(y<44||((y-202)/141)**2+(x/309)**2>1)continue
    c.globalAlpha=.48*Math.sin(Math.PI*(i*7.33%82)/82)
    c.fillRect(Math.floor(x),Math.floor(y),1,i%5?1:3)
  }
  for(let i=-300;i<=300;i+=2){
    const y=207+135*Math.sqrt(1-(i/309)**2)+6*Math.sin(i*.048)+3*Math.cos(i*.17)
    const f=(front-Math.hypot(i-9,(y-159)/.57))/126
    if(f<0||f>1)continue
    c.globalAlpha=.45*Math.sin(Math.PI*f)
    c.fillRect(i,Math.round(y+f*23),1,4+12*Math.sin(i)**2)
  }
  c.restore()
}

export class Shrine {
  private grove=new Grove()
  private cache?:HTMLCanvasElement
  draw(c:Pen,width:number,ms:number){
    if(this.cache?.width!==width){
      this.cache=document.createElement('canvas');this.cache.width=width;this.cache.height=384
      landscape(this.cache.getContext('2d')!,width)
    }
    c.drawImage(this.cache,0,0)
    const t=ms/1000
    c.save();c.translate(width/2,0);c.scale(width/640,1)
    water(c,t)
    meadow(c,t)
    this.grove.draw(c,t)
    blessing(c,t)
    c.restore()
    c.save();c.globalCompositeOperation='lighter'
    for(let i=0;i<32;i++){
      const x=width/2+(width/640)*(i<2?(i?27:-27):Math.sin(i*37)*235+9*Math.sin(t+i))
      const y=i<2?132:183+Math.cos(i*17)*75+8*Math.cos(t*.7+i)
      c.globalAlpha=i<2?.6+.1*Math.sin(t*5):.29+.27*Math.sin(t*2+i)
      const r=i<2?23:4
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,i<2?'#ff9b40':'#d4ff73');g.addColorStop(1,'#9fc94a00')
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
      c.fillStyle='#fffab2';c.fillRect(Math.round(x),Math.round(y),2,2)
    }
    c.restore()
    c.save()
    c.save();c.scale(width/640,1)
    for(let j=0;j<9;j++){
      const x=339+j*7+Math.sin(t*.25)*11
      const ray=c.createLinearGradient(0,0,0,248)
      ray.addColorStop(0,'#fff9c313');ray.addColorStop(1,'#fffdc500')
      c.fillStyle=ray;c.beginPath();c.moveTo(x,0);c.lineTo(x+3+j%4,0)
      c.lineTo(x-83+j*2,247);c.lineTo(x-125+j*2,247);c.fill()
    }
    c.restore()
    for(let i=0;i<6;i++){
      const x=width*(.5+.6*Math.sin(i*7+t*.055)),y=i<3?374:16
      c.save();c.translate(x,y);c.scale(width/320,.46)
      const mist=c.createRadialGradient(0,0,0,0,0,155)
      mist.addColorStop(0,'#bed8dc26');mist.addColorStop(1,'#bed8dc00')
      c.fillStyle=mist;c.fillRect(-156,-156,312,312);c.restore()
    }
    c.restore()
  }
}
