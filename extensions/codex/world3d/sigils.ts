import type {GL} from './gl'

/**
 * One emblem for every legend, drawn after its own story. No two pets share one.
 * They are line drawings on a field of 100 x 100, painted once into a texture. `CARD.sigil` shows them.
 */
const {sin,cos,PI,round}=Math
const n=(v:number)=>round(v*10)/10
const at=(r:number,a:number,x=50,y=50)=>n(x+r*cos(a*PI/180))+' '+n(y-r*sin(a*PI/180))
const ring=(r:number,x=50,y=50)=>'M'+at(r,0,x,y)+'A'+r+' '+r+' 0 1 1 '+at(r,180,x,y)+'A'+r+' '+r+' 0 1 1 '+at(r,0,x,y)+'Z'
/** Counter-clockwise from one angle to a larger one. */
const arc=(r:number,a:number,b:number,x=50,y=50)=>'M'+at(r,a,x,y)+'A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 0 '+at(r,b,x,y)
const poly=(sides:number,r:number,a=90,x=50,y=50)=>'M'+Array.from({length:sides},(_,i)=>at(r,a+i*360/sides,x,y)).join('L')+'Z'
const rays=(count:number,from:number,to:number,a=90,x=50,y=50)=>Array.from({length:count},(_,i)=>'M'+at(from,a+i*360/count,x,y)+'L'+at(to,a+i*360/count,x,y)).join('')
const oval=(x:number,y:number,rx:number,ry:number,turn=0)=>{const c=n(rx*cos(turn*PI/180)),s=n(rx*sin(turn*PI/180));return 'M'+(x-c)+' '+(y-s)+'A'+rx+' '+ry+' '+turn+' 1 1 '+(x+c)+' '+(y+s)+'A'+rx+' '+ry+' '+turn+' 1 1 '+(x-c)+' '+(y-s)+'Z'}
/** The same strokes again on the other side. Only for paths of absolute M, L, Q and C. */
const twice=(d:string)=>d+d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>n(100-Number(x))+' '+y)

/** Strokes, shapes that are filled, and the width of the strokes. */
type Drawing=readonly [lines:string,solid?:string,width?:number]
export const SIGILS:Readonly<Record<string,Drawing>>={
  // The diamond in its chest is a dial, and the plates on its back are the hours.
  dialga:[ring(43)+rays(12,35,42)+'M50 18L72 50L50 82L28 50ZM50 50V28M50 50L64 60'],
  // Two pearls, and windows folded into one another between them.
  palkia:[poly(4,44,90)+poly(4,31,45)+poly(4,20,90)+'M8 30L30 44M92 70L70 56',ring(7,14,72)+ring(7,86,28)],
  // The world behind the mirror: six arms, half a ring, everything upside down.
  giratina:[twice('M46 34Q26 20 8 32M44 50Q24 44 6 56M46 64Q30 66 18 84')+arc(24,200,340)+'M38 20L50 34L62 20M50 34V78',poly(4,8,90,50,86)],
  // The golden wheel, and a line for each of the four corners of creation.
  arceus:[oval(50,50,27,34)+'M50 50L14 10M50 50L86 10M50 50L14 90M50 50L86 90M50 16V4M50 84V96M23 50H8M77 50H92',poly(4,11)],
  // Seven eyes in the stone, and the ropes that pulled the continents.
  regigigas:['M30 9L73 13L84 47L73 90L28 86L16 46ZM2 24L22 32M3 74L22 68M97 24L79 31M97 74L78 69',[[36,32],[36,50],[36,68],[64,32],[64,50],[64,68],[50,50]].map(([x,y])=>ring(5,x,y)).join('')],
  // Cross-shaped claws that hold to the ceiling of a volcano, and drops of iron.
  heatran:['M50 10V90M10 50H90M38 12L50 26L62 12M38 88L50 74L62 88M12 38L26 50L12 62M88 38L74 50L88 62'+ring(15),'M24 18Q34 30 24 34Q14 30 24 18ZM76 66Q86 78 76 82Q66 78 76 66Z'],
  // The gene that was written by hand, closed into a fist.
  'mewtwo-m':['M36 6C78 28 22 44 50 50C78 56 22 72 64 94M64 6C22 28 78 44 50 50C22 56 78 72 36 94M41 20H59M41 80H59M10 28L24 50L10 72M90 28L76 50L90 72'],
  // The mind as a small sun, with thoughts that circle it.
  'mewtwo-f':[oval(50,50,44,15,0)+oval(50,50,44,15,60)+oval(50,50,44,15,120),ring(9)],
  // Wings like hands over the wave, and the whirl below.
  lugia:[twice('M46 48C36 18 20 12 8 14C12 22 10 26 14 30C12 36 18 40 22 42C24 50 36 54 46 48')+'M8 70Q22 58 36 70T64 70T92 70M20 86Q35 74 50 86T80 86',ring(5,50,28)],
  // A sunrise of seven feathers.
  'ho-oh':['M12 78A38 38 0 0 1 88 78M26 78A24 24 0 0 1 74 78'+[15,40,65,90,115,140,165].map(a=>'M'+at(44,a,50,78)+'L'+at(a===90?74:62,a,50,78)).join(''),ring(10,50,74)+[40,65,90,115,140].map(a=>ring(4,...at(a===90?70:60,a,50,78).split(' ').map(Number) as [number,number])).join('')],
  // Omega on raised land.
  groudon:['M24 70H40C20 58 20 22 50 22C80 22 80 58 60 70H76M10 88L26 80L40 90L56 80L72 90L90 80M50 4V12M20 14L26 21M80 14L74 21'],
  // Alpha in the ring of a wave.
  kyogre:['M78 24C64 50 54 70 38 70C18 70 18 32 38 32C54 32 62 56 80 70M6 84Q18 74 30 84T54 84T78 84T96 82'],
  // Delta, and the serpent wound through it.
  rayquaza:['M50 12L88 80H12ZM24 30C44 10 78 36 56 50C34 62 28 74 50 72C70 70 82 56 92 62',poly(3,8,90,50,58)],
  // A drop of soul, between wings that hide.
  latias:[twice('M50 34C40 14 12 14 10 36C10 48 24 52 36 48M50 88C44 74 30 72 20 60')+'M50 30Q66 52 50 70Q34 52 50 30Z',ring(5,50,54)],
  // An eye that shows what another has seen, on crossing trails.
  latios:['M10 44Q50 8 90 44Q50 80 10 44ZM6 90L38 62M94 90L62 62M26 94L44 72M74 94L56 72'+ring(13,50,44),ring(5,50,44)],
  // The crystal that thinks, in a ring of a gene.
  deoxys:[arc(42,20,160)+arc(42,200,340)+arc(33,-20,60)+arc(33,100,180)+arc(33,220,300)+poly(3,20,270),ring(6,50,46)+ring(4,8,50)+ring(4,92,50)],
  // The white half of one dragon, and its burning tail.
  reshiram:['M50 6A44 44 0 0 0 50 94A22 22 0 0 0 50 50A22 22 0 0 1 50 6ZM62 20Q84 18 90 40M68 36Q82 38 86 56M76 60Q84 70 74 84',ring(6,44,28)],
  // The black half, and the turbine that makes its lightning.
  zekrom:['M50 94A44 44 0 0 0 50 6A22 22 0 0 0 50 50A22 22 0 0 1 50 94M34 12L18 34L30 38L10 62M34 60L18 74L30 78L22 92','M56 66A6 6 0 1 1 55.9 66Z'],
  // What stayed behind: a shell with an empty middle, one wing of ice longer than the other.
  kyurem:[arc(43,100,235)+arc(43,280,440)+ring(13)+'M50 37V8M41 16L50 24L59 16M61 57L86 72M39 57L20 68M61 43L78 32M39 43L10 26M16 38L20 32L14 22M50 63V84'],
  // Antlers that grow into a tree, with a light at each tip.
  xerneas:[twice('M50 92V56C40 50 28 46 24 26M35 44C24 42 14 40 10 30M41 50C40 38 40 26 38 14M50 56L50 30')+'M36 92H64',[[24,20],[8,25],[38,8],[50,24],[62,8],[92,25],[76,20]].map(([x,y])=>ring(4.5,x,y)).join('')],
  // The Y of its wings, and life that runs into the cocoon.
  yveltal:[twice('M50 50C36 40 20 30 8 6M50 50C36 46 18 44 4 30M50 62C38 60 24 60 12 52')+'M50 50V80M36 72Q50 104 64 72',poly(4,9,90,50,40)],
  // Cells that gather in order.
  zygarde:[poly(6,17,0)+[30,90,150,210,270,330].map(a=>poly(6,14,0,...at(31,a).split(' ').map(Number) as [number,number])).join('')+'M42 42H58L42 58H58'],
  // Three rings, and whatever is pulled through them.
  hoopa:[ring(24,50,30)+ring(24,30,64)+ring(24,70,64)+'M50 40V58M44 52L50 60L56 52',ring(5,50,30)+ring(5,28,68)+ring(5,72,68)],
  // The mane is a sun.
  solgaleo:[ring(20)+Array.from({length:12},(_,i)=>'M'+at(26,i*30-9)+'L'+at(i%3?38:47,i*30)+'L'+at(26,i*30+9)).join('')+'M42 46L50 60L58 46'],
  // The moon it calls, open as a pair of wings.
  lunala:['M66 12A40 40 0 1 0 88 68A32 32 0 1 1 66 12ZM70 40L74 50L84 52L76 58L78 68M10 20L18 26M8 80L18 74M90 24V34M85 29H95',ring(3.5,74,26)+ring(3,60,46)],
  // Light goes in at one side, and comes out broken into colours.
  necrozma:['M50 14L84 74H16ZM2 58L34 46M34 46L62 44M62 44L98 36M64 48L98 48M66 52L98 60M68 57L94 72M50 14L42 74M50 14L66 74'],
  // The sword of the king.
  zacian:['M50 4L58 16V60H42V16ZM50 14V58M24 60H76L70 68H30ZM46 68V88H54V68M14 20L30 40M8 40L28 52M86 20L70 40M92 40L72 52',ring(5,50,93)],
  // The shield of the king.
  zamazenta:['M50 6C64 14 78 16 90 16C92 54 80 80 50 95C20 80 8 54 10 16C22 16 36 14 50 6ZM50 20C60 26 70 28 78 28C78 54 70 70 50 82C30 70 22 54 22 28C30 28 40 26 50 20ZM36 42L50 34L64 42L50 66Z'],
  // A hand of five fingers around the core that drinks the land.
  eternatus:[[90,162,234,306,18].map(a=>'M'+at(18,a)+'Q'+at(34,a+26)+' '+at(46,a+4)).join('')+arc(28,100,150)+arc(28,172,222)+arc(28,244,294)+arc(28,316,366)+arc(28,28,78)+ring(14),ring(6)],
  // A crown over the first snow.
  'calyrex-ice':['M22 44L16 12L34 28L50 6L66 28L84 12L78 44ZM50 52V96M30 62L70 86M70 62L30 86M44 56L50 62L56 56M44 92L50 86L56 92',ring(4,50,30)],
  // The same crown over a flame of the graves, and the reins that join them.
  'calyrex-shadow':['M22 40L16 10L34 26L50 6L66 26L84 10L78 40ZM50 48C66 62 74 70 66 84C60 94 40 94 34 84C28 72 42 68 40 58M50 88C58 82 56 74 50 70M12 52Q10 78 28 90M88 52Q90 78 72 90',ring(4,50,28)],
  // A wheel of the ancient world with the crest of the Winged King.
  koraidon:[ring(27,50,60)+ring(9,50,60)+rays(5,9,27,90,50,60)+'M50 30C46 18 48 10 54 4M38 34C28 24 26 14 30 6M62 34C72 26 80 20 90 20M26 44C14 40 8 32 6 24'],
  // The Iron Serpent, drawn as a circuit.
  miraidon:['M8 24H34L46 36H70L82 24M8 76H30L42 64H66L78 76H94M18 50H36M64 50H94M50 6V24M50 94V76M56 40L44 52H56L44 64',[[8,24],[82,24],[8,76],[94,76],[18,50],[94,50]].map(([x,y])=>ring(4,x,y)).join('')],
  // The shell: eighteen lights around a crystal of six sides.
  terapagos:[poly(6,30)+poly(6,17,60)+rays(6,17,30)+'M50 33V67M35 41L65 59M65 41L35 59',Array.from({length:18},(_,i)=>ring(3.2,...at(42,i*20).split(' ').map(Number) as [number,number])).join('')],
  // The two parts of the altar itself: the cord that holds, and the slip of paper with the word.
  cord:[ring(47)+rays(4,43,50,45),'',1.5],
  slip:['M34 6H66V94H34ZM41 18H59M41 29H59M41 40H59M50 18V40M42 52L58 60L42 68L58 76L42 84'],
}
export const SIGIL_IDS=Object.keys(SIGILS)
const places=new Map(SIGIL_IDS.map((id,i)=>[id,i]))
/** Its number in the texture. Someone without an emblem gets the cord. */
export const sigil=(id:string)=>places.get(id)??places.get('cord')!

export const GRID=[8,5] as const,UNIT=5
const CELL=128
/** Red holds the strokes, green the light around them. */
export function sigilTexture(gl:GL){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')!
  canvas.width=GRID[0]*CELL;canvas.height=GRID[1]*CELL
  c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height)
  c.lineJoin=c.lineCap='round';c.globalCompositeOperation='lighter'
  SIGIL_IDS.forEach((id,i)=>{
    const [lines,solid,thin=4.4]=SIGILS[id],draw=(color:string,width:number)=>{
      c.strokeStyle=c.fillStyle=color;c.lineWidth=width
      c.stroke(new Path2D(lines))
      if(solid){const p=new Path2D(solid);c.fill(p);if(width>6)c.stroke(p)}
    }
    c.save()
    c.beginPath();c.rect(i%GRID[0]*CELL,Math.floor(i/GRID[0])*CELL,CELL,CELL);c.clip()
    // A margin keeps the neighbours out of the smaller copies of the texture.
    c.translate((i%GRID[0]+.07)*CELL,(Math.floor(i/GRID[0])+.07)*CELL);c.scale(CELL*.86/100,CELL*.86/100)
    for(const w of [4.1,3,2])draw('#003800',w*thin)
    draw('#ff0000',thin)
    c.restore()
  })
  const texture=gl.createTexture()!
  gl.activeTexture(gl.TEXTURE0+UNIT);gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,canvas)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE)
  gl.activeTexture(gl.TEXTURE0)
  return texture
}
