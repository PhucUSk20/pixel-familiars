import {megaPose,type MegaPose} from './mega-rayquaza'

export type RayDirection='SE'|'SW'
type Point={x:number;y:number}
type Node=Point&{weights:number[];head:boolean;jaw:boolean;fin:boolean;arm:boolean;ribbon:boolean}
const rest=megaPose('original',0)
// SW coordinates measured on the new artwork. SE uses its own source atlas,
// transformed through the same canonical rig, rather than replacing it by a mirror.
const spine=[[44,54],[51,67],[55,80],[53,94],[59,103],[69,101],[75,91],[76,80],[86,75],[98,77],[108,68]].map(([x,y])=>({x,y}))
const pivot={x:42,y:49}
const headPolygon=[[19,55],[25,39],[40,28],[49,32],[52,47],[43,61],[29,78],[20,79]]
function inside(p:Point,polygon:number[][]):boolean {
 let hit=false
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[i],b=polygon[j]
  if((a[1]>p.y)!==(b[1]>p.y)&&p.x<(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1])+a[0])hit=!hit
 }
 return hit
}
function bind(x:number,y:number):Node {
 const p={x,y},head=inside(p,headPolygon)
 const weights=spine.map(s=>1/(12+(s.x-x)**2+(s.y-y)**2)**2),sum=weights.reduce((a,b)=>a+b,0)
 return {...p,weights:weights.map(w=>w/sum),head,jaw:head&&inside(p,[[24,64],[35,59],[39,64],[29,77],[22,80]]),fin:inside(p,[[39,32],[52,25],[71,28],[62,36],[49,40]]),arm:inside(p,[[43,54],[58,52],[66,61],[59,72],[46,66]]),ribbon:y<27||x>83&&y<84}
}
function rotate(p:Point,at:Point,angle:number):Point {const x=p.x-at.x,y=p.y-at.y;return{x:at.x+x*Math.cos(angle)-y*Math.sin(angle),y:at.y+x*Math.sin(angle)+y*Math.cos(angle)}}
function mapped(n:Node,p:MegaPose,direction:RayDirection):Point {
 let at:Point={x:n.x,y:n.y}
 if(n.head){
  if(n.jaw)at=rotate(at,{x:31,y:64},-p.jaw*.65)
  at=rotate(at,pivot,p.headAngle*.65);at.x+=p.headX;at.y+=p.headY
 }else{
  for(let i=0;i<spine.length;i++){at.x+=(p.body[i].x-rest.body[i].x)*n.weights[i]*.7;at.y+=(p.body[i].y-rest.body[i].y)*n.weights[i]*.7}
  if(n.fin){const r=rotate(n,pivot,p.fin);at.x+=r.x-n.x;at.y+=r.y-n.y}
  if(n.arm){const r=rotate(n,{x:47,y:57},p.arm);at.x+=r.x-n.x;at.y+=r.y-n.y}
  if(n.ribbon){at.x+=Math.sin(p.ribbon*2-n.y*.1)*Math.min(1,p.ribbon)*1.5;at.y+=Math.sin(p.ribbon*1.7-n.x*.1)*Math.min(1,p.ribbon)}
 }
 at={x:64+(at.x-64)*p.breath,y:77+(at.y-77)*p.breath}
 at=rotate(at,{x:64,y:72},p.angle*.65)
 at.x+=32;at.y+=24
 return{x:direction==='SE'?192-at.x:at.x,y:at.y}
}
export function directionalMouth(p:MegaPose,direction:RayDirection):Point {return mapped({...bind(28,68),head:true,jaw:false},p,direction)}
export function directionalAngle(p:MegaPose,direction:RayDirection):number {const sw=2.25+p.headAngle*.65+p.angle*.65;return direction==='SE'?Math.PI-sw:sw}

/** Pixel mesh with source sampling from the current native animation frame. */
export class DirectionalRayTexture {
 private nodes:Node[]=[]
 private layers=new Uint8Array(128*128)
 constructor(){
  for(let y=0;y<=128;y+=2)for(let x=0;x<=128;x+=2)this.nodes.push(bind(x,y))
  for(let y=0;y<128;y++)for(let x=0;x<128;x++)this.layers[y*128+x]=inside({x,y},headPolygon)?2:1
 }
 render(source:Uint8ClampedArray,p:MegaPose,direction:RayDirection):Uint8ClampedArray<ArrayBuffer> {
  if(source.length!==128*128*4)throw new Error('Directional Rayquaza requires a 128px RGBA frame')
  const output=new Uint8ClampedArray(192*192*4),points=this.nodes.map(n=>mapped(n,p,direction)),depth=new Uint8Array(192*192)
  const triangle=(ia:number,ib:number,ic:number)=>{
   const a=points[ia],b=points[ib],c=points[ic],sa=this.nodes[ia],sb=this.nodes[ib],sc=this.nodes[ic]
   const den=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(den)<.01)return
   const left=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),right=Math.min(191,Math.ceil(Math.max(a.x,b.x,c.x))),top=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),bottom=Math.min(191,Math.ceil(Math.max(a.y,b.y,c.y)))
   for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    const u=((b.y-c.y)*(x+.5-c.x)+(c.x-b.x)*(y+.5-c.y))/den,v=((c.y-a.y)*(x+.5-c.x)+(a.x-c.x)*(y+.5-c.y))/den,w=1-u-v
    if(u<-.001||v<-.001||w<-.001)continue
    const sx=Math.floor(u*sa.x+v*sb.x+w*sc.x),sy=Math.floor(u*sa.y+v*sb.y+w*sc.y);if(sx<0||sx>127||sy<0||sy>127)continue
    const sourceX=direction==='SE'?127-sx:sx,originalIndex=(sy*128+sourceX)*4
    // Cover the measured eye with neighboring source scales while asleep.
    const eyelid=p.eyes>.7&&sx>=35&&sx<=38&&sy>=47&&sy<=50
    const lid=(45*128+(direction==='SE'?127-34:34))*4
    const index=eyelid&&source[lid+3]?lid:originalIndex,dest=(y*192+x)*4,layer=this.layers[sy*128+sx]
    if(!source[originalIndex+3]||depth[dest/4]>layer)continue
    depth[dest/4]=layer
    output[dest]=source[index];output[dest+1]=source[index+1];output[dest+2]=source[index+2];output[dest+3]=source[index+3]
   }
  }
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){const a=y*65+x;triangle(a,a+1,a+65);triangle(a+1,a+66,a+65)}
  return output
 }
}
