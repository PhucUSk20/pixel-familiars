import type {AncientSound} from './ancient-sound'
import type {Color} from './geometry'
import type {Vec3} from './gl'
import {mix as blend,smooth,type Sky} from './place'
import {CARD,Vfx} from './vfx'
import type {World} from './world'

const {sin,cos,PI,max,min,floor}=Math
export const TAU=PI*2,WHITE:Vec3=[1,1,1],GOLD:Vec3=[1,.82,.42]
export const clamp=(v:number)=>max(0,min(1,v)),fract=(v:number)=>v-floor(v),bell=(v:number)=>sin(PI*clamp(v))
/** A fixed number for part `i`. */
export const roll=(i:number)=>fract(sin(i*127.1+3.7)*43758.5453)
/** Up from a to b, and down again from c to d. */
export const span=(v:number,a:number,b:number,c:number,d:number)=>smooth(a,b,v)*(1-smooth(c,d,v))

export type WonderCue=({kind:'ancient';effect:AncientSound;variant:number}|{kind:'thunder'|'blast'|'crystal'|'gate'})&{at:Vec3;loud:number}
/** The light that it throws over the Valley. `dim` is how much it is like night. */
export type Mood={low:Color;high:Color;cloud:Color;air:Color;sun:Color;share:number;stars:number;dim:number}

/** Something great that comes over the Valley for about a minute, tells its story and goes: a ruin of a lost age, or a sign in the sky. */
export abstract class Wonder{
  /** Seconds since it began. */
  t=0
  /** Acts and the second at which each begins. The last one is the end. `closing` names the act in which it goes. */
  protected abstract story:readonly (readonly [at:number,act:string])[]
  protected closing='fade'
  /** What is said below the picture now. */
  line=''
  readonly vfx=new Vfx()
  /** What lies behind the lights. */
  readonly back=new Vfx()
  readonly sounds:WonderCue[]=[]
  at:Vec3=[0,0,0]
  protected mood:Mood={low:[.5,.5,.6],high:[.3,.3,.5],cloud:[.6,.6,.7],air:[.5,.5,.6],sun:[.4,.4,.4],share:0,stars:0,dim:0}
  /** How far the mountains of the Ancient are veiled, so the sky is free. */
  lone=0
  protected abstract step(world:World,dt:number):void
  protected abstract paint(world:World):void

  // ---- Time ----
  get act(){let act='';for(const [at,name] of this.story)if(this.t>=at)act=name;return act}
  get end(){return this.story.at(-1)![0]}
  get over(){return this.t>=this.end}
  /** While it lasts nobody begins a fight. */
  get active(){return this.t<this.end-2}
  /** The animals hide. */
  get dread(){return false}
  protected from(act:string){return this.story.find(s=>s[1]===act)![0]}
  /** 0 when it begins to go, 1 when it is gone. */
  get going(){return clamp((this.t-this.from(this.closing))/(this.end-this.from(this.closing)))}
  /** How far the camera has stepped back. */
  get away(){return smooth(.4,5,this.t)*(1-smooth(this.end-4.2,this.end-.2,this.t))}
  protected leaving=false
  get left(){return this.leaving}
  /** Told to go, it hurries to its end. */
  leave(){this.leaving=true}
  private told=new Set<string>()
  /** True once, the first time that it is asked after the second `at`. */
  protected once(name:string,at=0){if(this.t<at||this.told.has(name))return false;this.told.add(name);return true}
  protected sound(effect:AncientSound,loud=.8,variant=0,at=this.at){this.sounds.push({kind:'ancient',effect,variant,at,loud})}
  update(world:World,dt:number){
    const quick=this.leaving&&this.t<this.from(this.closing)
    this.t+=dt*(quick?7:1);this.step(world,dt)
  }
  draw(world:World){
    const view=world.effects.vfx
    for(const v of [this.back,this.vfx]){v.begin(world.time);v.right=view.right;v.up=view.up;v.eye=view.eye;v.magnify=view.magnify}
    this.paint(world)
  }
  /** It is over. */
  finish(_world:World){}

  // ---- Light ----
  /** The night, 0..1, for lamps and lanterns. */
  get shade(){return this.mood.share*this.mood.dim}
  tint(sky:Sky):Sky{
    const {low,high,cloud,air,sun,share:k,stars}=this.mood;if(k<.002)return sky
    return {...sky,low:blend(sky.low,low,k),high:blend(sky.high,high,k),cloud:blend(sky.cloud,cloud,k),air:blend(sky.air as Color,air,k*.8),shade:blend(sky.shade as Color,air.map(v=>v*.62) as Color,k*.8),sun:blend(sky.sun as Color,sun,k*.85),stars:sky.stars+(stars-sky.stars)*k}
  }

  /** Motes that rise or fall in a round space. */
  protected motes(count:number,at:Vec3,r:number,high:number,tone:(i:number)=>Vec3,alpha:number,pace=.12,size=.2,style:number=CARD.glow){
    if(alpha<.01)return
    for(let i=0;i<count;i++){
      const q=fract(this.t*pace*(.7+.6*roll(i))+roll(i+31)),a=roll(i+7)*TAU+this.t*.12*(i%2?1:-1),d=r*(.25+.75*roll(i+19))
      this.vfx.card([at[0]+cos(a)*d,at[1]+high*q,at[2]+sin(a)*d],size*(.6+.8*roll(i+3)),tone(i),alpha*bell(q),style,{spin:a+q*2,t:1})
    }
  }
}
