import type {Vec3} from './gl'
import {OPENING,type Place} from './place'
import {pagoda} from './garden'
import {CARD,PIPE,Vfx} from './vfx'
import type {Work} from './skies'
import type {World} from './world'

const {sin,cos,PI,min,max,abs,hypot,exp}=Math
/** Where the bell hangs: the tower stands at x and z, and y is the beam that holds the bell. */
export type Temple={x:number;y:number;z:number;yaw:number;size:number}
/** On the small maps the tower is low enough for flyers to pass over it, as they do over trees. */
const FOOT=1.75,BEAM=6.34,SMALL=.86
/** The hall of Lantern Valley keeps the tower on the hill behind it. */
const SITES:Record<string,[x:number,z:number,size:number]>={valley:[-32.7,-16.9,1.42]}

/** Level ground near the middle, behind it as the camera opens, with nothing in front. */
function site(place:Place):[number,number,number]|undefined{
  const {radius,home:[hx,hz]}=place.region,u=sin(OPENING),w=cos(OPENING)
  let best:[number,number,number]|undefined,least=1/0
  for(let x=-radius*.72;x<radius*.72;x+=.8)for(let z=-radius*.72;z<radius*.72;z+=.8){
    const far=hypot(x-hx,z-hz),y=place.height(x,z)
    if(far<(place.region.roam?15:8)||hypot(x,z)>radius*.72||place.shore(x,z)<FOOT+.7||place.lava(x,z)<9||place.obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+FOOT+.25))continue
    // The largest pets still have to get past it.
    const gap=min(4,...place.obstacles.map(o=>o.aloft?4:hypot(o.x-x,o.z-z)-o.r-FOOT))
    let rough=0;for(let i=0;i<8;i++)rough=max(rough,abs(place.height(x+cos(i*PI/4)*FOOT,z+sin(i*PI/4)*FOOT)-y))
    if(rough>.75)continue
    // Nothing hides it, and it hides none of the landmarks.
    let cover=0
    for(const o of place.obstacles){
      const dx=o.x-x,dz=o.z-z,along=dx*u+dz*w
      if(o.top>4.4&&along<0&&along>-15&&abs(dx*w-dz*u)<o.r+2.6)cover+=o.r>1?1.2:.25
      if(!o.aloft&&along>0&&along<18&&abs(dx*w-dz*u)<o.r+1&&place.height(o.x,o.z)+o.top>y+3.4+along*.6)cover++
    }
    // Little open ground should lie in its shade, where nobody could be seen.
    let shade=0
    for(let d=2.5;d<10;d+=1.5)for(const e of [-1.2,1.2])if(place.footing(x-u*d+w*e,z-w*d-u*e,.35)&&!place.wet(x-u*d+w*e,z-w*d-u*e))shade++
    const cost=shade*.5+(4-gap)*1.1+far*.5+hypot(x,z)*.35+rough*4+cover*5+((x-hx)*u+(z-hz)*w)*.45
    if(cost<least){least=cost;best=[x,z,SMALL]}
  }
  return best
}
/** Puts the temple tower on a finished map. */
export function raise(place:Place){
  const at=SITES[place.region.id]??site(place)
  if(!at)return
  const [x,z,size]=at,yaw=PI/2
  place.temple={x,z,y:place.height(x,z)+BEAM*size,yaw,size}
  place.put(x,z,1.8*size,8.7*size,(b,u,y,w,random)=>pagoda(b,u,y,w,yaw,size,random))
  place.glim([x,place.height(x,z)+1.7,z],7.5,1);place.glim([x,place.temple.y-.6,z],5,.8)
}

/** One swing takes 2.6 seconds. A task sounds the bell at the first crest only. */
const SWING=2.6,STROKES=1,LAST=SWING*(STROKES-.75)
/** How long a ring of light needs to cross the island. */
const CROSS=7.5
export const RINGS=3
/** Why the bell rings: a task is finished, or the viewer has sent a prompt. */
export type Call='done'|'asked'
const TONES:Record<Call,Vec3>={done:[1,.8,.42],asked:[.5,.9,1]}
/** Rings whenever Claude or Codex has finished a task, in gold, and more softly, in the blue of early morning, when a prompt is sent.
    The bell swings, and its light runs over the whole island. */
export class Bell {
  readonly vfx=new Vfx()
  /** The rings of light on the ground: x, z, radius and strength of each. */
  readonly rings=new Float32Array(RINGS*4)
  /** The colour of each ring. */
  readonly tones=new Float32Array(RINGS*3)
  /** Whether it also rings for a prompt. The viewer can turn that off. */
  prompts=true
  /** The colour of its light, which passes softly from one to the other. */
  tone:Vec3=[...TONES.done]
  private call:Call='done'
  /** How far the bell leans, and how much it shines, 0..1. */
  lean=0
  shine=0
  /** How often it has been struck. */
  strokes=0
  private age=-1
  private struck:{at:number;call:Call}[]=[]
  private seen?:number
  private sent?:number
  private owed=0
  /** Strokes that follow while it still swings. */
  private next:Call[]=[]
  constructor(private random:()=>number=Math.random){}
  get ringing(){return this.age>=0}
  /** Says why it rings, once for each time that somebody finished or asked. */
  tell({finished=0,rung=false,asked=0,sent=false}:Work):Call|undefined{
    const done=this.seen!==undefined&&finished>this.seen&&rung,wish=this.sent!==undefined&&asked>this.sent&&sent&&this.prompts
    this.seen=finished;this.sent=asked
    if(wish)this.ring('asked')
    if(done)this.ring('done')
    return done?'done':wish?'asked':undefined
  }
  /** Let it ring. While it still swings, it is struck once more. */
  ring(call:Call='done'){if(this.age<0){this.age=0;this.call=call;this.next=[]}else if(this.next.length<4)this.next.push(call)}
  update(world:World,dt:number){
    const {vfx,rings,random}=this,{stage}=world.effects,{temple:at,radius}=world.place,{time}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye
    rings.fill(0)
    if(!at){if(this.age>=0)this.age=-1;return}
    const heart:Vec3=[at.x,at.y-.72*at.size,at.z],now=this.struck.length?this.struck[this.struck.length-1].call:this.call,wanted=TONES[this.age<0?'done':now]
    this.tone=this.tone.map((v,i)=>v+(wanted[i]-v)*(1-exp(-dt*2.2))) as Vec3
    const gold=this.tone
    // At night a small light always burns up there.
    const calm=.1+.32*world.skies.dim(world.place.dusk(time))
    vfx.card(heart,2.3,gold,calm*(.9+.1*sin(time*1.7)),CARD.glow)
    this.shine+=((this.age>=0&&this.age<LAST+this.next.length*SWING+2?1:0)-this.shine)*(1-exp(-dt*1.6))
    if(this.age<0){this.lean*=exp(-dt);return}
    const t=this.age+=dt,last=LAST+this.next.length*SWING,count=STROKES+this.next.length
    // It swings itself in, and swings out for a while after the last stroke.
    this.lean=.46*min(1,t/.9)*exp(-max(0,t-last)/2.4)*sin(t/SWING*PI*2)
    while(this.struck.length<count&&t>=SWING*(this.struck.length+.25)){
      const call=this.struck.length?this.next[this.struck.length-1]:this.call,first=!this.struck.some(s=>s.call===call)
      this.struck.push({at:t,call});this.strokes++
      // For a finished task the lanterns rise. For a prompt the spirits only look up and listen.
      if(first)world.wilds.hark(world,call==='done')
      for(let i=0;i<10;i++){const a=random()*PI*2;stage.spark(heart,[cos(a)*(1.4+random()),.6+random()*1.6,sin(a)*(1.4+random())],gold,.13,1.3,-.5)}
    }
    const reach=radius+hypot(at.x,at.z)
    this.struck.forEach(({at:from,call},i)=>{
      const s=(t-from)/CROSS,tint=TONES[call],soft=call==='asked'?.72:1
      if(s>1)return
      // On the ground a ring of light runs outwards; around the bell two halos open.
      const wide=reach*(.12*s+.88*s**1.25),power=min(1,s*9)*(1-s)**.45*soft
      rings.set([at.x,at.z,wide,power],i%RINGS*4);this.tones.set(tint,i%RINGS*3)
      for(const [late,size] of [[0,7],[.05,4.4]]){const h=(s-late)*3.4;if(h>0&&h<1)vfx.card(heart,.8+size*(1-(1-h)**2),tint,.75*soft*(1-h)**1.4,CARD.ring)}
      vfx.card(heart,3.4+2*s,tint,.7*soft*max(0,1-s*3.6),CARD.glow)
    })
    const show=this.shine,foot:Vec3=[at.x,at.y+1.9,at.z]
    vfx.card(heart,2.7+.25*sin(time*3),gold,.5*show,CARD.glow);vfx.card(heart,2.4,[1,.93,.72],.34*show,CARD.star,{spin:time*.12})
    vfx.pipe(foot,[foot[0],foot[1]+15*show,foot[2]],.7,gold,.3*show,PIPE.column)
    // Motes rise from the tower and drift off.
    this.owed+=dt*9*show
    for(;this.owed>=1;this.owed--){const a=random()*PI*2,r=1+random()*1.6;stage.spark([at.x+cos(a)*r,at.y-1.5-random()*3,at.z+sin(a)*r],[cos(a)*.3,1+random()*.8,sin(a)*.3],gold,.09+random()*.07,2.4,0)}
    world.effects.light??={at:heart,radius:15,color:gold.map(v=>v*.75*show) as Vec3}
    if(t>last+CROSS+.5){this.age=-1;this.struck=[];this.next=[]}
  }
}
/** Light that runs over land, water and houses with each stroke. */
export const tolling=`
uniform vec4 tolls[${RINGS}];uniform vec3 tollTones[${RINGS}];
vec3 tolled(vec3 c,vec3 p){
  vec3 light=vec3(0.);
  for(int i=0;i<${RINGS};i++){
    float power=tolls[i].w;if(power<=0.)continue;
    float back=tolls[i].z-length(p.xz-tolls[i].xy);
    float front=smoothstep(-.7,0.,back)*exp(-max(back,0.)*.95),second=smoothstep(.75,0.,abs(back-3.4)),tail=smoothstep(-.4,.6,back)*exp(-max(back,0.)*.16);
    light+=tollTones[i]*(front*1.25+second*.4+tail*vec3(1.,.9,.86)*.34)*power;
  }
  // On snow, which is bright by itself, the light stays as soft as on grass.
  return light*(.3+c*.95)/(1.+1.7*dot(c,vec3(.3,.55,.15)));
}`
