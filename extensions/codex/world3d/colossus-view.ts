import {Highlands} from './highlands'
import {Mesh,Shader,type GL} from './gl'
import {Builder} from './geometry'
import {colossusFragment,colossusVertex,sculpt} from './colossus-body'
import {assemble,asleep,placed} from './colossus-pose'
import {distance,resting,stamp} from './colossus'
import {Vfx} from './vfx'
import {OPENING} from './place'
import {weatherOf} from './influence'
import type {World} from './world'

/** How much of the haze lies over it while it sleeps. */
const HAZE=.3
/**
 * Puts the giant on screen. While it sleeps, it is a range of mountains behind the Valley; the same stone stands up when it wakes.
 * Its body is made in slices after the Valley is there, and leaves the GPU with it.
 */
export class ColossusPainter {
  private readonly source:string
  private shader?:Shader
  /** Whether this machine cannot draw it. The island goes on without the giant. */
  private lame=false
  private work?:Generator<void,Builder>
  private mesh?:Mesh
  private range?:Highlands
  triangles=0
  /** The seal that lies on the mountains while it sleeps. */
  readonly ban=new Vfx()
  private readonly rest=placed()
  private lain=0
  /** `lighting`: the light of the scene, with its uniforms. */
  constructor(private gl:GL,lighting:string){
    // It is far larger than the map that holds the shadows, so its light comes without them.
    const open=lighting.replace(/float open=texture\(.*?\);\n/,'float open=1.;\n')
    this.source='uniform vec3 haze;uniform vec2 depths;'+open+colossusFragment
  }
  get ready(){return !!this.mesh}
  private prepare(){
    if(this.mesh||this.lame)return
    try{
      this.shader??=new Shader(this.gl,colossusVertex,this.source,['position','normal','color','slot','blend'])
      const step=(this.work??=sculpt()).next();if(!step.done)return
      const {count,attributes,indices}=step.value.attributes();this.triangles=step.value.triangles
      this.range=new Highlands(attributes[0].data as Float32Array,attributes[1].data as Int8Array,attributes[3].data as Uint8Array,this.rest)
      this.mesh=new Mesh(this.gl,count,attributes,indices);this.work=undefined
    }catch(error){this.lame=true;this.work=undefined;console.warn('Spark 3D: no Ancients here.',error)}
  }
  dispose(){this.mesh?.dispose();this.mesh=undefined;this.range=undefined;this.work=undefined}
  /** `low` and `high`: the sky at the lower and the upper edge of a picture that is `tall` high. `yaw`: where the camera stands, if it looks down on the map. */
  draw(world:World,home:boolean,{low,high}:{low:ArrayLike<number>;high:ArrayLike<number>},tall:number,yaw:number|undefined,time:number,light:(shader:Shader)=>Shader,gone=0){
    if(!home)return this.dispose()
    this.prepare();this.ban.begin(time)
    const site=world.colossus,{shader,mesh}=this
    if(this.lame)return site?.leave()
    if(!shader||!mesh)return
    world.hero.range=this.range
    const close=world.hero.exploring&&Math.hypot(world.hero.x,world.hero.z)>world.place.radius*.78
    // From the other side it would stand in front of the island, so there the haze hides it while it sleeps.
    const side=yaw===undefined?1:Math.min(1,Math.max(0,(Math.cos(yaw-OPENING)+.1)/.45)),hidden=1-side*side*(3-2*side),veil=close?0:1-(1-(HAZE+(1-HAZE)*hidden)*(1-(site?.near??0)))*(1-gone)
    if(veil>.985)return
    const {radius}=world.place
    if(!site&&!close){const {at,normal}=resting(OPENING,radius);stamp(this.ban,at,normal,9,.5*(1-hidden)*(1-gone),world.skies.still?0:time)}
    if(this.lain!==radius){this.lain=radius;assemble(asleep(OPENING,distance(radius)),this.rest)}
    const {placed:at}=site??{placed:this.rest},still=world.skies.still,now=still?0:time
    if(world.hero.range)world.hero.range.pose=at
    light(shader).vec4('parts',at.parts).vec3s('ends',at.ends).float('veil',veil)
      .vec4('spell',site?.spell??[.7,0,world.seasons.snow,now]).vec4('life',close?[0,0,site?.life[2]??0,0]:site?.life??[still?0:.3*Math.sin(now*.5),still?0:.1,0,0]).vec4('heart',site?.heart??[0,0,0,0])
      .vec4('iris',site?.iris??[0,0,0,0]).vec3('irisColor',site?.irisColor??[0,0,0]).vec2('look',site?.pose.look[0]??0,site?.pose.look[1]??0).vec4('blaze',site?.blaze??[0,0,0,0]).float('slack',site?.slack??18).vec4('climate',site?.weather.now??weatherOf(world.skies.now))
      .vec4('low',[low[0],low[1],low[2],tall]).vec4('high',[high[0],high[1],high[2],0])
    mesh.draw()
  }
}
