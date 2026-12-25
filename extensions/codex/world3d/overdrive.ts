import type {Slot} from '../spark-glb'
import type {Vec3} from './gl'
import type {Creature,World} from './world'

const {min,max,floor}=Math
/** What burns in the body: the turbine of Reshiram, the generator of Zekrom, or the colours of life in the antlers of Xerneas. */
export type Drive='fire'|'volt'|'life'
/** Pets with two states in the stories: Overdrive, and the Active Mode of Xerneas. */
export const DRIVES:Partial<Record<Slot,Drive>>={'Reshiram':'fire','White Kyurem':'fire','Zekrom':'volt','Black Kyurem':'volt','Xerneas':'life'}
/** How long the power stays after the last effort, in seconds, and how long after two bodies became one. */
export const LINGER=8,FUSED=14

/** Keeps how far each of them is in its stronger state. It wakes for an effort and for flight, and goes out at rest. */
export class Overdrive{
  private readonly states=new Map<string,{form:string;on:number;left:number}>()
  /** 0 at rest, 1 in full power. */
  power(id:string){const on=this.states.get(id)?.on??0;return on*on*(3-2*on)}
  update(world:World,dt:number){
    for(const id of this.states.keys())if(!world.find(id))this.states.delete(id)
    for(const pet of world.creatures){
      const form=pet.species.name,drive=DRIVES[form as Slot]
      let s=this.states.get(pet.id)
      if(!drive){this.states.set(pet.id,{form,on:0,left:0});continue}
      if(!s)this.states.set(pet.id,s={form,on:0,left:0})
      if(s.form!==form){s.form=form;s.on=0;s.left=FUSED}
      if(this.works(world,pet,drive))s.left=max(s.left,LINGER)
      s.left-=dt
      const step=s.left>0?dt/1.3:-dt/2.6
      s.on=max(0,min(1,s.on+step))
    }
  }
  private works(world:World,pet:Creature,drive:Drive){
    const state=world.social.actors.get(pet.id)?.state
    // The tail is the engine that carries the dragons, so it runs while they fly.
    return !!pet.aura||pet.firing||pet.dueling||pet.charge>.1||pet.release>.05||state==='charge'||drive!=='life'&&pet.air>.35&&!pet.passage
  }
}

type Rect=readonly [left:number,top:number,right:number,bottom:number]
/** What one mesh of a model does. Everything not named stays as it is. */
export type Role={
  /** Never drawn: spare parts for another pose of the file. */
  spare?:boolean
  /** Seen only in full power (1) or only at rest (-1). It appears and goes along the flow, never at once. */
  seen?:1|-1
  /** One of several pictures of lightning, shown in turn. */
  spark?:number
  /** Shines by itself in full power. */
  glow?:number
  /** Takes the colour of the power but keeps its shading. */
  tint?:number
  /** Loses its own light at rest. */
  dark?:number
  /** Only these joints, with their share. */
  bones?:readonly (readonly [RegExp,number,('glow'|'tint'|'dark')?])[]
  /** Only these parts of the picture, as shares of its width and height, on the joints of `within`. */
  within?:RegExp
  areas?:readonly (readonly [Rect,'glow'|'tint'|'dark',number])[]
  /** The upper end of what hangs on this joint shines: the tip of a horn. */
  crest?:RegExp
  /** Only the palest places in the picture. */
  pale?:boolean
  /** Which way the power runs: from the front to the back of the part, or upwards through the whole body. */
  flow?:'back'|'up'
}
/** Files have no names for these parts, so they are known by their number of corners. Another file for the same pet keeps its look. */
export const ROLES:Partial<Record<Slot,Record<number,Role>>>={
  'Reshiram':{
    // The panels between the rings of the turbine, and the ends of the mane and the tail.
    9801:{within:/^Tail[12]$/,areas:[[[0,0,.28,.375],'glow',1],[[.73,0,1,.375],'glow',1]],
      bones:[[/^[LR]Hair5/,.35,'tint'],[/^[LR]Hair6/,.75,'tint'],[/^[LR]Hair7/,1,'tint'],[/^Tail6/,.35,'tint'],[/^Tail7/,.75,'tint'],[/^Tail8/,1,'tint']]},
    10785:{bones:[[/^[LR]Hair5/,.35,'tint'],[/^[LR]Hair6/,.75,'tint'],[/^[LR]Hair7/,1,'tint']]},
  },
  'Zekrom':{1068:{glow:1,dark:1},216:{glow:.9,dark:1}},
  'White Kyurem':{
    3066:{spare:true},2880:{seen:1,glow:1},771:{glow:1},312:{glow:.5},
    4980:{bones:[[/^feeler_b_02/,.3,'tint'],[/^feeler_b_03/,.95,'tint'],[/^hair_03/,.35,'tint'],[/^hair_04/,.85,'tint'],[/^hair_05/,1,'tint'],[/^tail_05/,.45,'tint'],[/^tail_06/,1,'tint']]},
  },
  'Black Kyurem':{
    708:{spare:true},2304:{seen:1,glow:1},906:{glow:1,dark:1},3915:{glow:1,dark:1,pale:true,crest:/^head/},1758:{seen:-1},
    216:{spark:0},417:{spark:1},441:{spark:2},423:{spark:3},447:{spark:4},432:{spark:5},
  },
  'Xerneas':{
    15096:{seen:-1,flow:'up'},11742:{seen:-1,flow:'up'},14151:{seen:1,flow:'up'},11724:{seen:1,glow:.3,flow:'up'},5766:{seen:1,glow:.9,flow:'up'},444:{seen:1,flow:'up'},
  },
}
/** The roles for the parts of a file, if it is the one they were written for. */
export function rolesOf(slot:Slot,corners:readonly number[]):(Role|undefined)[]|undefined{
  const roles=ROLES[slot]
  return roles&&Object.keys(roles).every(n=>corners.includes(+n))?corners.map(n=>roles[n]):undefined
}
/** Whether a part has to be drawn at this power. */
export function shows(role:Role|undefined,power:number,time:number){
  if(!role)return true
  if(role.spare)return false
  if(role.spark!==undefined){const beat=floor(time*11);return power>.6&&beat%5<3&&(beat*7)%6===role.spark}
  return !role.seen||(role.seen>0?power>.004:power<.996)
}
type Parts={count:number;uv:ArrayLike<number>;/** Height or depth of a corner in the resting body. */at(i:number,out:number[]):void;joints:ArrayLike<number>;weights:ArrayLike<number>;names:readonly string[];box?:readonly [number,number]}
/** Four numbers for each corner: how much it shines, how much it is coloured, how dark it is at rest, and its place along the flow. */
export function heatOf(role:Role,p:Parts){
  const heat=new Float32Array(p.count*4),flow=new Float32Array(p.count),spot=[0,0,0],lane={glow:0,tint:1,dark:2} as const
  const hangs=(i:number,name:RegExp)=>{let best=0;for(let k=1;k<4;k++)if(p.weights[i*4+k]>p.weights[i*4+best])best=k;return name.test(p.names[p.joints[i*4+best]]??'')}
  let top=-Infinity,foot=Infinity
  const tips:[number,number][]=[]
  let low=Infinity,high=-Infinity
  for(let i=0;i<p.count;i++){
    p.at(i,spot);const v=flow[i]=role.flow==='up'?spot[1]:-spot[2]
    low=min(low,v);high=max(high,v)
    if(role.crest&&hangs(i,role.crest)){tips.push([i,spot[1]]);top=max(top,spot[1]);foot=min(foot,spot[1])}
    heat[i*4]=role.glow??(role.spark!==undefined?1:0);heat[i*4+1]=role.tint??0;heat[i*4+2]=role.dark??0
    for(const [name,share,kind='tint'] of role.bones??[])for(let k=0;k<4;k++){
      const w=p.weights[i*4+k];if(w>0&&name.test(p.names[p.joints[i*4+k]]??''))heat[i*4+lane[kind]]+=w*share
    }
    const u=p.uv[i*2]-floor(p.uv[i*2]),w=p.uv[i*2+1]-floor(p.uv[i*2+1])
    if(!role.within||hangs(i,role.within))for(const [[l,t,r,b],kind,share] of role.areas??[])if(u>=l&&u<=r&&w>=t&&w<=b)heat[i*4+lane[kind]]=share
  }
  // Above 1 it shines whatever the picture shows there.
  for(const [i,y] of tips){heat[i*4]=2.4*max(0,min(1,((y-foot)/(top-foot||1)-.45)/.3));heat[i*4+2]=0}
  if(role.flow==='up'&&p.box)[low,high]=p.box
  for(let i=0;i<p.count;i++)heat[i*4+3]=(flow[i]-low)/(high-low||1)
  return heat
}
/** Colours of the power: deep and bright light, and what the coloured tips take on. */
export const TONES:Record<Drive,{deep:Vec3;bright:Vec3;tint:Vec3}>={
  fire:{deep:[1,.2,.03],bright:[1,.76,.2],tint:[1,.23,.17]},
  volt:{deep:[.03,.42,1],bright:[.45,.88,1],tint:[.1,.5,1]},
  life:{deep:[1,.72,.3],bright:[1,.95,.75],tint:[1,.85,.5]},
}
/** Drawn in both programs, so the shadow of a part comes and goes with it. `drive`: power, time, which state the part belongs to, and whether only pale places count. */
export const VEIL=`
  if(drive.z!=0.){
    float grain=clamp(hot.w,0.,1.)*.8+.1+.09*sin(tex.x*61.+tex.y*37.);
    if(drive.z>0.?grain>=drive.x:grain<drive.x)discard;
  }
`
/** Colours the parts. `base` is the lit surface, `c` its own colour. */
export const HEAT=`
  if(hot.x+hot.y+hot.z>.002){
    float on=drive.x,luma=dot(c.rgb,vec3(.3,.55,.15)),mask=drive.w>.5?smoothstep(.8,.87,c.g)*smoothstep(.64,.7,c.r+.04):1.;
    mask=max(mask,smoothstep(1.,1.8,hot.x));
    // Power reaches the parts one after another.
    float here=smoothstep(0.,.45,on*1.45-hot.w),t=drive.y;
    float wave=.5+.5*sin(hot.w*17.-t*5.2+sin(tex.x*19.+t*1.7)*1.3),slow=.5+.5*sin(hot.w*6.-t*1.9);
    base=mix(base,base*.12+vec3(.012,.014,.02),hot.z*mask*(1.-here));
    base=mix(base,tone[2]*(.3+.8*luma)*(.8+.2*dot(base,vec3(.4,.4,.2)))+vec3(.22,.12,.02)*slow*tone[2].r,clamp(hot.y,0.,1.)*here*.9);
    vec3 light=mix(tone[0],tone[1],.15+.7*wave*slow+.15*wave);
    if(volt>.5){
      // Thin white discharges wander over the blue.
      float a=sin(tex.x*47.+t*3.1+sin(tex.y*31.-t*4.3)*2.1),b=sin(tex.y*53.-t*2.7+sin(tex.x*29.+t*3.7)*2.4);
      light+=vec3(.75,.85,.7)*(smoothstep(.12,.0,abs(a+b))*step(.35,fract(t*1.3+hot.w)));
    }
    light*=.62+.5*luma;
    // The colours of life are its own, only brighter.
    if(volt<-.5)light=c.rgb*(1.12+.3*wave)+.05;
    base=mix(base,light,clamp(hot.x*mask,0.,1.)*here);
  }
  if(drive.z!=0.){
    // A bright seam runs along the edge while a part appears.
    float grain=clamp(hot.w,0.,1.)*.8+.1+.09*sin(tex.x*61.+tex.y*37.);
    base=mix(base,tone[1],smoothstep(.03,0.,abs(grain-drive.x))*step(.004,drive.x)*step(drive.x,.996));
  }
`
