type Pen=CanvasRenderingContext2D
const {sin,cos,PI,max,min}=Math
const lamps=[[790,818],[805,830],[609,284],[911,267],[1000,400],[1066,385],[1097,375],[1049,355],[1085,333],[651,706],[292,490],[320,529],[1068,633],[1254,766],[883,297],[678,248],[621,393],[645,383],[792,164],[506,339],[534,325],[1088,433]]
const windows=[[610,230,7],[750,185,3],[875,253,3],[116,499,4],[134,546,3],[1337,832,3],[112,469,4]]
const floating=[[481,405],[572,427],[703,411],[730,367],[974,696],[1126,552],[1168,666],[1078,749],[323,466]]
const fires=[[872,373],[354,570],[949,499]]
const clamp=(x:number)=>max(0,min(x,1))
// The sun lingers on either side of the horizon. Lanterns ignite before nightfall.
export function night(t:number){
  const f=clamp(.5-.94*cos((t+17)*PI/48))
  return f*f*(3-2*f)
}
function glow(color:string){
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const c=tile.getContext('2d')!,g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,color+'ff');g.addColorStop(.24,color+'90')
  g.addColorStop(.62,color+'32');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(0,0,128,128)
  return tile
}
const warm=glow('#ffb34e'),lime=glow('#d9ff78'),ember=glow('#ff6925')
function light(c:Pen,tile:HTMLCanvasElement,x:number,y:number,r:number,a:number,h=r){
  c.globalAlpha=clamp(a);c.drawImage(tile,x-r,y-h,r*2,h*2)
}
// Bake the footprint of each fixture once. Removing shade reveals the real
// texture underneath, while a separate warm wash lights the exposed surfaces.
function bakeShade(){
  const c=halfLayer()
  c.fillStyle='rgba(9,21,31,.53)'
  c.fillRect(0,0,1586,992)
  function pool(x:number,y:number,rx:number,ry:number,angle:number,power:number){
    c.save()
    c.translate(x,y);c.rotate(angle);c.scale(rx,ry)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'#fff');g.addColorStop(.32,'#ffffffdd')
    g.addColorStop(.68,'#ffffff55');g.addColorStop(1,'#ffffff00')
    c.globalCompositeOperation='destination-out'
    c.globalAlpha=power;c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.restore()
  }
  for(const [x,y] of lamps)pool(x+2,y+14,83,49,-.36,.91)
  for(const [x,y,n] of windows)pool(x+n*4,y+19,70+n*9,53,-.45,1)
  for(const [x,y] of fires)pool(x,y+3,122,76,.12,1)
  for(const [x,y] of floating)pool(x,y+6,44,23,0,.69)
  // Light from the main hall falls down the stairs and across the torii.
  pool(681,279,108,56,.49,.94)
  pool(567,256,75,32,.36,.82)
  pool(825,418,115,39,-.48,.73)
  pool(1048,436,98,42,-.48,.82)
  pool(800,847,105,46,-.45,.88)
  pool(1223,780,87,38,-.33,.78)
  pool(121,524,59,85,-.36,.69)
  c.globalCompositeOperation='source-over'
  for(const [x,y] of lamps)light(c,warm,x+1,y+14,68,.19,37)
  for(const [x,y,n] of windows)light(c,warm,x+n*4,y+17,66+n*6,.24,44)
  for(const [x,y] of fires)light(c,ember,x,y+3,103,.19,61)
  // The upper gate is silhouetted against mist. Only the deck receives light.
  c.save()
  c.clip(new Path2D('M680 0 H882 V205 L847 220 810 201 773 210 744 197 709 176 680 163 Z'))
  c.clearRect(680,0,204,222)
  c.globalAlpha=1;c.fillStyle='rgba(9,21,31,.53)'
  c.fillRect(680,0,204,222)
  c.restore()
  return c.canvas
}
let shade:HTMLCanvasElement|undefined
export function shadeTerrain(c:Pen,dark:number){
  if(dark<=0)return
  shade??=bakeShade()
  c.globalAlpha=dark
  c.drawImage(shade,0,0,1586,992)
}
function campfire(c:Pen,x:number,y:number,t:number,dark:number){
  const pulse=.86+.09*sin(12*t)+.05*sin(21*t)
  light(c,ember,x,y,82,pulse*(.12+.25*dark),42)
  light(c,warm,x,y-8,42,pulse*(.23+.32*dark))
  for(let i=0;i<24;i++){
    const q=(t*(1.35+i%4*.12)+i*.618)%1
    const dx=sin(i*43)*7*(1-q)+q*(4*sin(6*t+q*3)+2)
    const r=1+4*(1-q)
    c.globalAlpha=1-q*q
    c.fillStyle=q<.3?'#fff8ac':q<.61?'#ffad38':'#ff5023'
    c.fillRect(x+dx-r/2,y-q*(18+7*sin(i))-4,r,r*1.6)
  }
  for(let i=0;i<8;i++){
    const f=(i*.381+t*.55)%1
    c.globalAlpha=1-f;c.fillStyle='#ffe18a'
    c.fillRect(x+sin(i*17+t*3+f)*8+f*12,y-12-f*39,2,2)
  }
}
export function illuminate(c:Pen,t:number,dark:number){
  c.save()
  c.globalCompositeOperation='screen'
  for(const [x,y] of lamps){
    const a=(.18+.78*dark)*(.94+.06*sin(4*t+x))
    light(c,warm,x,y+10,34,a*.21,22)
    light(c,warm,x,y,12,a*.84)
    c.fillStyle='#fff6cf';c.fillRect(x-2,y-3,4,6)
  }
  for(const [x,y,n] of windows){
    light(c,warm,x+n*3,y+6,n*10,dark*.27)
    light(c,warm,x+n*4,y+21,n*9,dark*.21,n*4)
    c.fillStyle='#ffe4a6';c.globalAlpha=dark*.94
    for(let i=0;i<n;i++)c.fillRect(x+i*6,y-i*2.75,4,7)
  }
  for(const [x,y] of floating){
    light(c,warm,x,y,21,.2+.72*dark)
    c.fillStyle='#ffde8d'
    for(let j=1;j<9;j++){
      c.globalAlpha=(1-j/10)*(.25+.65*dark)
      c.fillRect(x+sin(4*t+j+x)*3-3,y+j*2,5+sin(j+t)*3,1.3)
    }
  }
  c.globalCompositeOperation='source-over'
  for(const [x,y] of fires){
    c.globalAlpha=.9;c.fillStyle='#251c22'
    c.beginPath();c.ellipse(x,y,12,5,0,0,PI*2);c.fill()
    for(let i=0;i<9;i++){
      c.fillStyle=i%2?'#766860':'#a59481'
      c.fillRect(x+cos(i*.7)*11-2,y+sin(i*.7)*5-2,5,4)
    }
    c.globalCompositeOperation='screen'
    campfire(c,x,y,t+x,dark)
    c.globalCompositeOperation='source-over'
  }
  c.globalCompositeOperation='screen'
  for(let i=0;i<96;i++){
    const x=790+cos(i*37)*520+18*sin(t*.61+i)
    const y=476+sin(i*71)*195+12*cos(t*.82+i*3)
    if(y<315+max(0,Math.abs(x-730)-280)*.53)continue
    const a=max(0,sin(t*(1.2+i%5*.19)+i*8))**2*(.26+.74*dark)
    if(a<.04)continue
    light(c,lime,x,y,15,a*.8)
    c.globalAlpha=a;c.fillStyle='#fcffac';c.fillRect(x,y,3,3)
  }
  c.restore()
}

// Keep the shrine front on the terraced island, clear of the surrounding mist.
const shore=new Path2D('M25 524 L180 444 312 412 428 281 613 166 777 191 901 246 1134 345 1220 464 1277 371 1550 515 1560 680 1102 931 813 920 475 755 40 555 Z')
// Blur the shoreline once at half resolution to feather the light into foliage.
function halfLayer(){
  const tile=document.createElement('canvas')
  tile.width=793;tile.height=496
  const c=tile.getContext('2d')!
  c.scale(.5,.5)
  return c
}
const mask=halfLayer(),front=halfLayer()
mask.filter='blur(15px)'
mask.fill(shore)
export function valleyBlessing(target:Pen,t:number){
  const age=(t+9)%12
  if(age>4.8)return
  const c=front
  c.clearRect(0,0,1586,992)
  c.save();c.globalCompositeOperation='lighter'
  const rise=sin(PI*min(1,age/1.65))
  light(c,warm,635,225,158,rise*.72)
  c.fillStyle='#ffefac'
  for(let i=0;i<110;i++){
    const h=(i*37+t*55)%182
    c.globalAlpha=rise*(1-h/182)
    c.fillRect(635+sin(i*71)*59,246-h,2,4)
  }
  c.translate(635,236);c.scale(1,.62)
  const r=max(0,age-.44)*332
  const wave=c.createRadialGradient(0,0,max(0,r-193),0,0,r+55)
  wave.addColorStop(0,'#d6ff9700');wave.addColorStop(.64,'#e5ff983e')
  wave.addColorStop(.82,'#ffefa145');wave.addColorStop(1,'#ffffb500')
  c.globalAlpha=clamp(r/125)*clamp((1390-r)/310)
  c.fillStyle=wave;c.fillRect(-640,-260,1600,1500)
  c.fillStyle='#fffabd'
  for(let i=0;i<1050;i++){
    const a=i*2.399963+sin(i*17)*.16,d=i*7.33%144
    if(d>=r)continue
    c.globalAlpha=.65*sin(PI*d/144)*clamp((1390-r)/310)
    c.fillRect((r-d)*cos(a),(r-d)*sin(a),2,i%6?3:9)
  }
  c.restore()
  c.save()
  c.globalCompositeOperation='destination-in'
  c.drawImage(mask.canvas,0,0,1586,992)
  c.restore()
  target.save();target.globalAlpha=1;target.globalCompositeOperation='lighter'
  target.drawImage(c.canvas,0,0,1586,992);target.restore()
}
