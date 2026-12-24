import {hex,type Color} from './geometry'
import {Place,mix,smooth,type Region,type Weather} from './place'
import * as prop from './scenery'

const {sin,cos,hypot,abs,min,max,atan2,PI}=Math
const DEG=PI/180
/** The flat battleground in the middle. */
export const RING=14
/** Kyogre's bay: x, z and radius. It opens to the rim between Hoenn and Alola. */
export const BAY=[7.4,34.5,10] as const

type Move={x:number;z:number;to:[number,number];size?:number;reach?:number}
type Sector={
  gen:number;angle:number;weather:Weather;emblem:string
  /** Position here = position on the old map + shift. */
  shift:[number,number]
  /** Landmarks that move by themselves: where they stood, where they go, and what else within `reach` goes along. */
  moves?:Move[]
  dry?:boolean
}
/**
 * Nine slices, each cut from the map of its generation by a plain shift, so cliffs, moats and paths fit
 * the landmarks that stand on them. The far side of the opening view (225°) holds the tallest ones.
 */
export const SECTORS:Sector[]=[
  {gen:4,angle:225,weather:'snow',emblem:'#8ad8ff',shift:[-8,-8],moves:[{x:-18,z:9,to:[-22.6,-14.7],size:.8},{x:14.5,z:-15,to:[-14.3,-23.4],size:.8,reach:4.5}]},
  {gen:8,angle:265,weather:'mist',emblem:'#ff5a7c',shift:[16.2,-15],moves:[{x:12,z:-23,to:[-11,-34],size:.85,reach:3},{x:25,z:-8,to:[5.6,-35.5],size:.8,reach:2},{x:-19,z:6,to:[-1.9,-20.5],size:.9,reach:3}]},
  {gen:9,angle:305,weather:'spark',emblem:'#8dffcb',shift:[24.4,-12.3],moves:[{x:15,z:-13,to:[23.7,-22.9],size:.85,reach:2}]},
  {gen:2,angle:345,weather:'leaf',emblem:'#ffb23e',shift:[44.5,4.1],moves:[{x:-17,z:5,to:[23.4,-2.2],size:.8,reach:2}]},
  {gen:6,angle:25,weather:'petal',emblem:'#ff9fdc',shift:[42,26.5],moves:[{x:-18,z:5.5,to:[32,24],size:.8,reach:2},{x:5.5,z:-18,to:[37.5,8.5],size:.85,reach:2},{x:14,z:7.5,to:[20.5,6.2],reach:1}]},
  {gen:7,angle:65,weather:'firefly',emblem:'#ffe06a',shift:[31.5,38],dry:true,moves:[{x:-11,z:-11,to:[21.4,27.2],size:.8,reach:1},{x:13,z:-12,to:[13.6,19.2],size:.7,reach:3}]},
  {gen:3,angle:105,weather:'ember',emblem:'#ff6a35',shift:[8.4,42.5],moves:[{x:14,z:-20,to:[1.6,40.4],size:.55,reach:2}]},
  {gen:1,angle:145,weather:'spark',emblem:'#b58cff',shift:[-19.6,25],moves:[{x:-12.5,z:4.5,to:[-19.4,18.2],size:.85,reach:2}]},
  {gen:5,angle:185,weather:'snow',emblem:'#dff3ff',shift:[-19,6.8],moves:[{x:15,z:-13,to:[-21.4,-7.4],size:.7,reach:3},{x:-9,z:1.8,to:[-20.5,-1.2],reach:1},{x:-1.5,z:-8.6,to:[-20.5,3.2],reach:1}]},
]
const gapTo=(a:number,b:number)=>((a-b+PI)%(PI*2)+PI*2)%(PI*2)-PI
const HALF=20*DEG
/** The slice a point lies in, how far it is from the closest border, and the neighbour behind that border. */
export function sectorAt(x:number,z:number){
  const r=hypot(x,z),a=atan2(z,x)+.035*sin(r*.55)
  // They follow each other in steps of 40 degrees.
  const best=((Math.round((a-SECTORS[0].angle*DEG)/(2*HALF))%SECTORS.length)+SECTORS.length)%SECTORS.length,off=gapTo(a,SECTORS[best].angle*DEG)
  return {index:best,border:r*sin(max(0,HALF-abs(off))),next:(best+(off>0?1:SECTORS.length-1))%SECTORS.length,r}
}

/** One arena that carries all nine maps around a battleground. `placeOf` is handed in to avoid a circle of imports. */
export function grand(placeOf:(gen:number)=>Place):Region{
  const old=(i:number)=>placeOf(SECTORS[i].gen).region
  const bay=(x:number,z:number)=>hypot(x-BAY[0],z-BAY[1])-BAY[2]+.7*sin(x*.8)*cos(z*.7)
  /** Water and lava of a slice end before its borders and before the battleground. */
  const liquid=(kind:'water'|'lava',x:number,z:number)=>{
    const {index,border,r}=sectorAt(x,z),{shift,dry}=SECTORS[index],inside=min(border,r-RING-2)
    if(dry||inside<=0)return 99
    return max(old(index)[kind]?.(x-shift[0],z-shift[1])??99,3-inside)
  }
  const stone=hex('#8a90a6'),pale=hex('#a0a6ba'),sand=hex('#ecd9a6'),cliff=hex('#7d7888')
  return {
    id:'grand',name:'Grand Arena',gen:0,radius:44,seed:211,home:[0,0],roam:17,
    base(x,z){
      const {index,border,r}=sectorAt(x,z),{shift}=SECTORS[index],inside=min(border,r-RING-1.5)
      if(inside<=0)return .6
      return .6+(old(index).base(x-shift[0],z-shift[1])-.6)*smooth(0,4,inside)*smooth(-1,3.5,bay(x,z))
    },
    water:(x,z)=>min(bay(x,z),liquid('water',x,z)),
    lava:(x,z)=>liquid('lava',x,z),
    paint(x,z,y,drop,shore){
      const {index,border,next,r}=sectorAt(x,z)
      if(r<RING+1.2)return mix(pale,stone,.5+.5*sin(x*1.3)*cos(z*1.1))
      const of=(i:number)=>{const {shift}=SECTORS[i];return old(i).paint(x-shift[0],z-shift[1],y,drop,shore)}
      // A path leads from the battleground into the middle of every slice.
      const a=SECTORS[index].angle*DEG,along=x*cos(a)+z*sin(a),across=abs(z*cos(a)-x*sin(a))
      let color:Color=mix(of(index),of(next),.5*smooth(1.6,0,border))
      if(along<RING+6&&across<1.15+.2*sin(along*2)&&shore>1)color=mix(stone,color,smooth(RING+4,RING+6,along))
      const coast=bay(x,z)
      return coast<3?mix(mix(sand,cliff,smooth(.8,1.3,drop)),color,smooth(1.2,3,coast)):color
    },
    rock:['#7c8168','#77695c','#5f5867','#494562','#332f4c'].map(hex),
    sea:{deep:hex('#0f4f8c'),shallow:hex('#46b4d4'),foam:hex('#f0fcff')},whirl:[BAY[0],BAY[1]+1,3.6],
    sky:{low:hex('#c98aa0'),high:hex('#27285e'),cloud:hex('#e9b3b4'),stars:.7,swirl:hex('#b9a4ff'),shade:[.36,.34,.47],air:[.54,.56,.74],sun:[.64,.53,.42]},
    weather:'spark',
    weatherAt(x,z){const {index,r}=sectorAt(x,z);return r<RING+2?undefined:SECTORS[index].weather},
    decorate(s){
      s.put(0,0,0,0,(b,x,y,z)=>{
        prop.plaza(b,x,y+.1,z,RING,[hex('#4c536f'),hex('#d9b866'),hex('#5d6584')],.3)
        // One emblem for each region, level with the floor so nobody trips over it.
        for(const {angle,emblem} of SECTORS){
          const a=angle*DEG,px=x+cos(a)*RING*.64,pz=z+sin(a)*RING*.64,ring=(r:number,color:Color,up:number,glow:number)=>{
            for(let i=0;i<18;i++){const u=i/18*PI*2,v=(i+1)/18*PI*2;b.triangle([px,y+up,pz],[px+cos(u)*r,y+up,pz+sin(u)*r],[px+cos(v)*r,y+up,pz+sin(v)*r],color,[px,y-9,pz],glow)}
          }
          ring(1.5,hex('#2f3550'),.13,0);ring(1.32,hex(emblem),.15,.55);ring(1,hex('#2f3550'),.17,0)
          for(let i=0;i<4;i++){
            const u=a+i*PI/2,p=(q:number,r:number):[number,number,number]=>[px+cos(q)*r,y+.19,pz+sin(q)*r]
            b.triangle([px,y+.19,pz],p(u,.92),p(u+.5,.36),hex(emblem),[px,y-9,pz],.75);b.triangle([px,y+.19,pz],p(u,.92),p(u-.5,.36),hex(emblem),[px,y-9,pz],.5)
          }
        }
      })
      SECTORS.forEach((sector,i)=>{
        const {gen,shift:[dx,dz],moves=[]}=sector,from=placeOf(gen)
        s.graft(from,(x,z,r,top)=>{
          for(const m of moves)if(hypot(x-m.x,z-m.z)<=(m.reach??.5)+.01){const k=m.size??1;return {x:m.to[0]+(x-m.x)*k,z:m.to[1]+(z-m.z)*k,size:k}}
          const u=x+dx,v=z+dz,at=sectorAt(u,v)
          if(at.index!==i||at.r<RING+1.6+r||at.r>s.rim(atan2(v,u))-1.2||bay(u,v)<r*.8+1)return
          // Big things need their whole foot inside the slice. Trees may stand at the border.
          if(r>1.4&&at.border<r*.8)return
          // Leave room around what was moved, and keep the paths open.
          if(r<1.4&&moves.some(m=>hypot(u-m.to[0],v-m.to[1])<3.2+r))return
          const a=sector.angle*DEG
          if(r&&r<1.4&&abs(v*cos(a)-u*sin(a))<1.6&&at.r<RING+6)return
          if(s.shore(u,v)<(r?.7:.5)&&r<1.4)return
          // The near side stays low enough to see over.
          return {x:u,z:v,size:r&&r<1.4&&top>2.5&&u+v>s.radius*.42?.75:1}
        })
        for(const c of from.cascades){const x=c.x+dx,z=c.z+dz;if(sectorAt(x,z).index===i)s.cascades.push({...c,x,z})}
      })
      for(const [x,z] of [[-2,30],[16.8,30.6]])s.put(x,z,.5,4,(b,px,y,pz,random)=>prop.palm(b,px,y,pz,1.5,random))
      s.lamp(-9.6,29.5,9,[1.2,.45,.16],9)
      s.lamp(-22.6,-14.7,2.4,[.72,.32,1.1],7)
      s.lamp(29,13.5,6,[1,.62,.92],8)
      s.lamp(21.4,27.2,6,[1.1,.75,.3],8)
    }
  }
}
