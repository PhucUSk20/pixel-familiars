import type {Vec3} from './gl'
import {bodyOf,lathe,type Body} from './bodies'
import {hex} from './geometry'
import type {World} from './world'

const {sin,cos,PI,max,min}=Math
const roll=(i:number)=>{const s=sin(i*91.7+3.1)*43758.5453;return s-Math.floor(s)}
const MARBLE=['#e9e4d8','#f4f0e6','#d3ccbd','#fbf8f0'].map(hex),STONE=['#9aa0a2','#7e868b','#b4b6b3'].map(hex),GOLD=hex('#e9c35a'),RUNE=hex('#ffd98a'),MOSS=hex('#7c9b60')
/** What is left of a temple older than the altar: broken off, and never fallen down. All are about one unit large. */
const PIECES:Body[]=[
  // A boulder with a flat green top, splintered below.
  bodyOf(b=>{b.ellipsoid([0,.05,0],[.62,.2,.5],STONE[0],1,0,.35);b.ellipsoid([.02,.17,0],[.52,.09,.4],MOSS,1,0,.3);for(const [x,z,r,h] of [[0,0,.36,.85],[.28,.08,.2,.55],[-.26,-.06,.22,.62],[.02,-.22,.17,.45]] as const)b.tube([x,.02,z],[x*.5,-h,z*.5],r,.02,STONE[1],5)}),
  // The drum of a column with its fluting, broken off at a slant.
  bodyOf(b=>{for(let i=0;i<10;i++){const a=i*PI/5,h=.42+.2*sin(a+.6);b.box([cos(a)*.27,h/2-.3,sin(a)*.27],[.13,h,.17],MARBLE[i%2],-a)}lathe(b,[[-.42,.4],[-.34,.4],[-.3,.31]],MARBLE[3],10);lathe(b,[[-.31,.325],[-.26,.325]],GOLD,10,.25);b.ellipsoid([0,.05,0],[.24,.2,.24],MARBLE[2],1,0,.3)}),
  // Half an arch: some of its stones still hold together.
  bodyOf(b=>{for(let i=0;i<5;i++){const a=.25+i*.36,r=.62;b.box([cos(a)*r-.2,sin(a)*r-.32,0],[.27,.3,.28],MARBLE[i%4],0);if(i%2)b.box([cos(a)*r-.2,sin(a)*r-.32,.15],[.13,.13,.03],RUNE,0,.85)}b.ellipsoid([.42,-.3,0],[.2,.16,.17],STONE[2],1,0,.35)}),
  // A slab of the old floor with part of a circle that still glows.
  bodyOf(b=>{b.box([0,0,0],[.95,.13,.62],MARBLE[1],.2);b.box([.36,-.02,.3],[.34,.11,.3],MARBLE[0],.7);b.ellipsoid([-.1,-.12,0],[.4,.14,.27],STONE[2],1,0,.4);for(let i=0;i<6;i++){const a=.4+i*.32;b.box([cos(a)*.34-.05,.072,sin(a)*.34-.16],[.11,.02,.04],RUNE,PI/2-a,1)}}),
  // A splinter with a vein of gold.
  bodyOf(b=>{b.tube([0,-.5,0],[.05,.12,.02],.02,.26,STONE[0],5);b.tube([.05,.12,.02],[-.02,.5,-.03],.26,.03,STONE[2],5);b.box([.06,.12,.2],[.05,.34,.05],GOLD,.3,.6)}),
]
type Drifter={body:Body;at:Vec3;yaw:number;size:number;seed:number}
const known=new WeakMap<object,Drifter[]>()
/** Where they hang around the mountain: in three wreaths, and never where the bell is. */
function around(world:World){
  const {place}=world,at=place.temple!,old=known.get(place)
  if(old)return old
  const list:Drifter[]=[],s=at.size,k=at.peak,big=k.size>1,n=big?17:11,bell=Math.atan2(at.bell[2]-at.z,at.bell[0]-at.x)
  for(let i=0;i<n;i++){
    const tier=i%3,a=bell+.75+(PI*2-1.5)*((i*.618+.1*roll(i))%1),r=(tier===2?k.wide*.72:tier?k.flat+.6*s:k.wide)+(1.35+1.7*roll(i+20))*s,h=tier===2?at.top+(1.3+2.2*roll(i+40))*s:at.top-k.high*(tier?.12+.3*roll(i+40):.45+.3*roll(i+40))
    list.push({body:PIECES[i%PIECES.length],at:[at.x+cos(a)*r,h,at.z+sin(a)*r],yaw:roll(i+60)*6,size:(.62+.85*roll(i+80))*s*(tier===2?.7:1),seed:i})
  }
  known.set(place,list);return list
}
/** Hands out every piece as it hangs now. When the circles open they rise, turn faster and light up. */
export function debris(world:World,each:(body:Body,at:Vec3,yaw:number,size:number,lean:(p:Vec3)=>void,shine:number)=>void){
  const at=world.place.temple
  if(!at)return
  const {time,magic}=world,q=magic.open,hit=magic.wave>=0?max(0,1-magic.wave/1.4):0
  for(const d of around(world)){
    const tilt=.12*sin(time*.4+d.seed*2)+.25*(roll(d.seed)-.5),c=cos(tilt),s=sin(tilt),out=1+.16*hit*sin(min(1,(1-hit)*4)*PI/2)
    each(d.body,[at.x+(d.at[0]-at.x)*out,d.at[1]+.13*sin(time*.55+d.seed*1.7)+q*(.35+.5*roll(d.seed+7))*at.size,at.z+(d.at[2]-at.z)*out],d.yaw+time*.03*(d.seed%2?1:-1)+magic.turned*.09*(d.seed%2?1:-1),d.size,p=>{const x=p[0],y=p[1];p[0]=x*c-y*s;p[1]=y*c+x*s},.3*q+.4*hit)
  }
}
