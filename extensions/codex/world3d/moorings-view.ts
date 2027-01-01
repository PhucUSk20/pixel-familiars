import {Mesh,Shader,type GL,type Vec3} from './gl'
import type {Builder} from './geometry'
import {colossusFragment} from './colossus-body'
import {ISLES,PLACES,TIES,carve} from './moorings'
import {OPENING,smooth} from './place'
import {weatherOf} from './influence'
import {CARD,Vfx} from './vfx'
import type {World} from './world'

const {sin,cos,max,min,abs,PI}=Math
/** How far the camera may go to each side of the map, to see them. */
export const FAR=112
const gold:Vec3=[1,.78,.36],crimson:Vec3=[1,.3,.22]
const vertex=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;
uniform mat4 view;uniform vec4 isles[${PLACES}];uniform vec2 bearing;
out vec3 world,facing,own,grain,vaultAt;out vec4 tint;flat out int kind;flat out float piece,veil;
vec3 turned(vec3 v){return vec3(v.x*bearing.y+v.z*bearing.x,v.y,v.z*bearing.y-v.x*bearing.x);}
void main(){
  int s=int(slot+.5),part=s&63;kind=s>>6;piece=100.+float(part);vec4 at=isles[part];veil=at.w;
  vaultAt=vec3(0.);own=position;tint=color;grain=normal.xyz;world=turned(position+at.xyz);facing=turned(normal.xyz);gl_Position=view*vec4(world,1.);
}`
/** Draws the isles around the Valley in the light of the mountains behind it. They are on the graphics card only with the Valley. */
export class IslesPainter{
  private readonly source:string
  private shader?:Shader
  private work?:Generator<void,Builder>
  private mesh?:Mesh
  private lame=false
  triangles=0
  /** The ban on the four that hold the Ancient. */
  readonly ban=new Vfx()
  readonly places=new Float32Array(PLACES*4)
  constructor(private gl:GL,lighting:string){
    const open=lighting.replace(/float open=texture\(.*?\);\n/,'float open=1.;\n')
    // They have a mist of their own: it hangs below each of them, and what is far away is paler.
    this.source='uniform vec3 haze;'+open+colossusFragment.replace('uniform float veil;','flat in float veil;').replace(/float f=depths[^\n]*\n/,'float f=0.;\n').replace('smoothstep(12.,-6.,world.y)','smoothstep(0.,-17.,own.y)*step(piece,'+(99.5+ISLES.length).toFixed(1)+')')
  }
  get ready(){return !!this.mesh}
  dispose(){this.mesh?.dispose();this.mesh=undefined;this.work=undefined}
  private prepare(){
    if(this.mesh||this.lame)return
    try{
      this.shader??=new Shader(this.gl,vertex,this.source,['position','normal','color','slot'])
      const step=(this.work??=carve()).next();if(!step.done)return
      const {count,attributes,indices}=step.value.attributes();this.triangles=step.value.triangles;this.mesh=new Mesh(this.gl,count,attributes,indices);this.work=undefined
    }catch(error){this.lame=true;this.work=undefined;console.warn('Spark 3D: no isles around the Valley here.',error)}
  }
  /** `yaw` and `pitch`: where the camera stands, if it looks down on the map. `gone`: how far something else has the sky. */
  draw(world:World,home:boolean,{low,high}:{low:ArrayLike<number>;high:ArrayLike<number>},tall:number,yaw:number|undefined,pitch:number,time:number,light:(shader:Shader)=>Shader,gone=0){
    if(!home)return this.dispose()
    this.prepare();this.ban.begin(time)
    const {shader,mesh,places}=this,site=world.colossus,still=world.skies.still,now=still?0:time
    if(!shader||!mesh||gone>.985)return
    const {radius}=world.place,k=radius/50,near=site?.near??0,strain=site?.strain??0,s=sin(OPENING),c=cos(OPENING)
    let seen=false
    ISLES.forEach(({at:[x,y,z],r,free},i)=>{
      const lift=free&&!still?.5*sin(now*.31+i*2.1):0,shake=i<4&&!still?strain*.22*sin(now*23+i*2):0
      const wx=(x*c+z*s)*k,wz=(z*c-x*s)*k,held=i<4
      // The farther away, the paler. While the Ancient sleeps, its isles are hazy as well.
      let veil=(held?.17:.12+.0024*max(0,Math.hypot(x,z)-70))*(1-.35*near)+(held?.13*(1-near):0)
      if(yaw!==undefined){
        // Nothing may stand between the viewer and the Valley when the camera is low.
        const front=wx*sin(yaw)+wz*cos(yaw),aside=abs(wx*cos(yaw)-wz*sin(yaw)),top=(y+(held?20:r))*cos(pitch)-front*sin(pitch)
        if(front>0)veil=1-(1-veil)*(1-smooth(-radius*sin(pitch)-6,-radius*sin(pitch)+7,top)*(1-smooth(radius+r*.6,radius+r+7,aside)))
      }
      veil=1-(1-veil)*(1-gone);places.set([x*k+shake,y+lift,z*k,veil],i*4);seen||=veil<.98
      if(held&&veil<.9){
        // The ban lies on the ground around the stone. It burns red while the chain is pulled, and gold when it holds.
        const p:Vec3=[wx,y+2.2,wz],a=(1-veil)*(site?.7+.3*strain:.55),flat:Vec3=[0,1,0],tone=gold.map((v,j)=>v+(crimson[j]-v)*(site?min(1,strain*1.2):.35)) as Vec3,turn=now*(.05+.3*strain)*(i%2?1:-1),bent=i<2?-.13:.13
        this.ban.card(p,r*.98,tone,.8*a,CARD.ward,{normal:flat,spin:turn,seed:3+i%2,t:1});this.ban.card([wx+bent*13.5*c,y+13.5,wz-bent*13.5*s],r*.4,crimson,.7*a,CARD.ward,{normal:flat,spin:-turn*1.6+i,seed:1,t:1});this.ban.card([wx,y+10,wz],r*1.2,tone,.16*a,CARD.glow)
        if(strain>.05){const q=(now*.7+i*.27)%1;this.ban.card(p,r*(.9+.5*q),crimson,strain*sin(PI*q)*a,CARD.ring,{normal:flat})}
      }
    })
    TIES.forEach(([a,b],j)=>places.set([0,0,0,max(places[a*4+3],places[b*4+3])],(ISLES.length+j)*4))
    if(!seen)return
    light(shader).vec4('isles',places).vec2('bearing',s,c)
      .vec4('spell',[site?max(.5,site.spell[0]):.62+(still?0:.1*sin(now*.9)),.35+.5*(site?.spell[1]??0),world.seasons.snow,now]).vec4('heart',[0,0,0,0]).vec4('iris',[0,0,0,0]).vec3('irisColor',[0,0,0]).vec2('look',0,0).vec4('blaze',[0,0,0,0]).vec4('climate',site?.weather.now??weatherOf(world.skies.now))
      .vec4('low',[low[0],low[1],low[2],tall]).vec4('high',[high[0],high[1],high[2],0])
    mesh.draw()
  }
}
