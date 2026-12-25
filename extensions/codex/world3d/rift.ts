import type {Vec3} from './gl'
import type {Sky} from './place'
import {CARD,Vfx} from './vfx'
import type {Clash} from './clash'
import {MOVES} from './moves'
import type {World} from './world'

const {sin,cos,PI,min,max,hypot,exp,floor}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
/** What tears when two legends of this story meet: how far it opens, and the two lights along its edge. */
type Tear={wide:number;a:Vec3;b:Vec3;says:string;clock?:boolean}
const PAIRS:Record<string,Tear>={
  'dialga palkia':{wide:1,a:[.36,.66,1],b:[1,.5,.86],says:'Time and space collide · the land dissolves',clock:true},
  'arceus giratina':{wide:.9,a:[1,.84,.42],b:[.72,.16,.3],says:'The Distortion World shows through'},
  'arceus dialga':{wide:.85,a:[1,.84,.42],b:[.36,.66,1],says:'Creation and time collide',clock:true},
  'arceus palkia':{wide:.85,a:[1,.84,.42],b:[1,.5,.86],says:'Creation and space collide'},
  'dialga giratina':{wide:.85,a:[.36,.66,1],b:[.72,.16,.3],says:'Time breaks at the edge of the Distortion World',clock:true},
  'giratina palkia':{wide:.85,a:[.72,.16,.3],b:[1,.5,.86],says:'Space breaks at the edge of the Distortion World'},
  'lunala solgaleo':{wide:.8,a:[1,.66,.26],b:[.56,.42,1],says:'An Ultra Wormhole opens'},
  'hoopa zygarde':{wide:.7,a:[.36,1,.5],b:[.86,.4,1],says:'Rings of distant places tear the ground'},
  'deoxys rayquaza':{wide:.62,a:[.3,1,.62],b:[1,.42,.5],says:'The ozone layer opens to the stars'},
  'mewtwo-f mewtwo-m':{wide:.56,a:[.72,.46,1],b:[1,.6,.9],says:'Two minds bend the space between them'},
  'koraidon miraidon':{wide:.66,a:[1,.46,.2],b:[.56,.5,1],says:'Past and future collide',clock:true},
  'reshiram zekrom':{wide:.56,a:[1,.56,.24],b:[.34,.7,1],says:'Truth and ideals tear the sky'},
}
/** Whoever carries a power over space or time tears it alone. */
const LONE:Record<string,Tear>={
  dialga:{wide:.62,a:[.36,.66,1],b:[.8,.94,1],says:'Time stands still here',clock:true},palkia:{wide:.62,a:[1,.5,.86],b:[.8,.6,1],says:'Space tears'},giratina:{wide:.6,a:[.72,.16,.3],b:[.5,.4,.62],says:'The Distortion World shows through'},
  arceus:{wide:.55,a:[1,.84,.42],b:[1,.96,.8],says:'Creation begins anew here'},necrozma:{wide:.6,a:[1,.8,.4],b:[.5,.5,.9],says:'The light is taken from the land'},eternatus:{wide:.6,a:[1,.24,.42],b:[.7,.2,1],says:'The Darkest Day touches the land'},
  hoopa:{wide:.55,a:[.86,.4,1],b:[1,.76,.36],says:'A ring opens to a distant place'},lunala:{wide:.5,a:[.56,.42,1],b:[.9,.8,1],says:'An Ultra Wormhole opens'},solgaleo:{wide:.5,a:[1,.66,.26],b:[1,.9,.6],says:'An Ultra Wormhole opens'},
}
export function tearOf(a:string,b:string):Tear|undefined{return PAIRS[[a,b].sort().join(' ')]??LONE[a]??LONE[b]}
/** How long the hole stays after the clash, and how long the land needs to come back, in seconds. */
export const STAYS=6,HEALS=6.5
type Rock={a:number;d:number;size:number;rise:number;turn:number;tone:number}

/** Where two legends collide the land itself gives way for a while: ground, trees and houses dissolve, and stars show below.
    Nothing is lost. The land comes back piece by piece. */
export class Rift {
  readonly vfx=new Vfx()
  /** The middle on the ground and how far it is open, for the shaders. */
  readonly place=new Float32Array(4)
  readonly colors=new Float32Array(6)
  /** Rises when a clash tears the land, for the line at the bottom. */
  news?:string
  /** 0..1, how far it is open now. */
  open=0
  private tear?:Tear
  private clash?:Clash
  private at:Vec3=[0,0,0]
  private wide=0
  /** Seconds since the clash was decided, or below zero while it still goes on. */
  private after=-1
  private rocks:Rock[]=[]
  /** Clouds of steam where fire has met water or ice. */
  private steam?:{at:Vec3;t:number;seed:number}
  constructor(private random:()=>number=Math.random){}
  get active(){return !!this.tear}
  /** How long it has been healing, 0..1. */
  get healing(){return ramp(this.after,STAYS,STAYS+HEALS)}
  private start(world:World,clash:Clash){
    const [a,b]=clash.sides.map(s=>s[0].id),tear=tearOf(a,b)
    this.clash=clash
    if(!tear||this.tear)return
    this.tear=tear;this.after=-1;this.open=0;this.wide=max(4.5,min(13,world.place.radius*.36))*tear.wide
    const [x,,z]=clash.at;this.at=[x,world.place.surface(x,z),z]
    this.colors.set([...tear.a,...tear.b])
    this.rocks=Array.from({length:12},(_,i)=>({a:i*2.4+this.random(),d:.2+.72*((i*.618)%1),size:.24+.4*this.random(),rise:.8+2.4*this.random(),turn:this.random()*6,tone:floor(this.random()*3)}))
    this.news=tear.says
  }
  /** Decided: the land stays open for a moment, and what does not tear it leaves steam. */
  land(world:World,clash:Clash){
    if(this.tear&&this.clash===clash&&this.after<0)this.after=0
    const kinds=clash.sides.map(s=>MOVES[s[0].move].kind),[x,,z]=clash.at
    if(kinds.includes('fire')&&(kinds.includes('water')||kinds.includes('ice')))this.steam={at:[x,world.place.surface(x,z),z],t:0,seed:this.random()*50}
  }
  /** Which way leads out of it, for small feet. */
  flee(x:number,z:number):[number,number]|undefined{
    const u=x-this.at[0],v=z-this.at[2],d=hypot(u,v)
    if(!this.tear||this.open<.12||this.healing>.6||d>this.wide*this.open+1.2)return
    return [u/(d||1),v/(d||1)]
  }
  update(world:World,dt:number){
    const {vfx,place}=this,{stage}=world.effects,{time,clash}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye
    if(clash&&clash!==this.clash&&clash.firing&&clash.heat>.5)this.start(world,clash)
    if(!clash&&this.clash){if(this.tear&&this.after<0)this.after=0;this.clash=undefined}
    this.fog(world,dt)
    const {tear}=this
    if(!tear){place.fill(0);return}
    if(this.after>=0)this.after+=dt
    else if(clash){
      // It follows the meeting point of the beams, slowly, because land is heavy.
      const [x,,z]=clash.at,k=1-exp(-dt*.5);this.at=[this.at[0]+(x-this.at[0])*k,0,this.at[2]+(z-this.at[2])*k];this.at[1]=world.place.surface(this.at[0],this.at[2])
    }
    const back=this.healing,want=this.after<0?.62:1-back
    this.open+=(want-this.open)*(1-exp(-dt*(this.after<0?.42:back?2.2:1.3)))
    if(back>=1&&this.open<.02){this.tear=undefined;this.open=0;place.fill(0);return}
    const [x,y,z]=this.at,r=this.wide*this.open,show=min(1,this.open*3)
    place.set([x,y,z,r])
    // Pieces of the land float over the hole. While it heals they sink back to where they were.
    const grow=max(1,min(1.7,world.effects.view.half/14))
    for(const [i,q] of this.rocks.entries()){
      const a=q.a+time*.045*(i&1?1:-1),d=q.d*r,up=q.rise*(1-back)*ramp(this.open,.15,.7)+.16*sin(time*.6+q.turn),at:Vec3=[x+cos(a)*d,y+up,z+sin(a)*d],s=q.size*grow*show*(1-ramp(back,.75,1))
      if(s<.03)continue
      vfx.gem(at,[sin(time*.21+q.turn),1,cos(time*.17+q.turn)],s*1.5,s*.8,([[.45,.5,.42],[.52,.47,.42],[.4,.44,.54]] as Vec3[])[q.tone],.05,1)
      vfx.card(at,s*1.7,i&1?tear.a:tear.b,.3*show,CARD.glow)
    }
    // Rings of light turn over the hole: the hours of time, the folds of space.
    const seal:Vec3=[x,y+.12,z]
    vfx.card(seal,r*.92,tear.a,.42*show*(1-back*.5),tear.clock?CARD.clock:CARD.seal,{flat:true,spin:(back?-1:1)*time*.16,t:(time*.05)%1})
    vfx.card(seal,r*.6,tear.b,.13*show*(1-back*.5),CARD.portal,{flat:true,spin:-time*.22})
    for(let i=0;i<2;i++){const u=((back?1-time*.12:time*.12)+i/2)%1,s=u<0?u+1:u;vfx.card(seal,r*(.35+.75*s),i?tear.a:tear.b,.4*sin(s*PI)*show,CARD.ring,{flat:true})}
    for(let i=0;i<14;i++){const u=(time*(.05+.02*(i%3))+i*.618)%1,a=i*2.4+time*.06,d=r*(.15+.8*((i*.37)%1));vfx.card([x+cos(a)*d,y+.3+u*3.6*(1-.6*back),z+sin(a)*d],.12*grow,i%3?i&1?tear.a:tear.b:[1,1,1],.85*sin(u*PI)*show,CARD.star,{spin:time*.4+i})}
    world.effects.light??={at:[x,y+2.4,z],radius:r+6,color:tear.a.map((v,i)=>(v+tear.b[i])*.3*show) as Vec3}
  }
  private fog(world:World,dt:number){
    const {steam}=this
    if(!steam)return
    const p=(steam.t+=dt)/11,[x,y,z]=steam.at
    if(p>=1){this.steam=undefined;return}
    const show=ramp(p,0,.1)*(1-ramp(p,.5,1))
    for(let i=0;i<9;i++){const a=i*2.4+steam.seed,d=(.6+4.4*p)*((i*.618)%1+.25),u=(world.time*.05+i*.37)%1;this.vfx.card([x+cos(a)*d+u*.8,y+.5+u*2.4,z+sin(a)*d],1.5+1.5*p+.6*u,[.9,.94,.97],.4*show*sin(u*PI),CARD.mist,{seed:i+steam.seed,wide:1.4})}
  }
  /** The sky takes a little of its light. */
  over(sky:Sky):Sky{
    const {tear,open}=this
    if(!tear||open<.02)return sky
    const k=.42*open*tear.wide,deep=(c:ArrayLike<number>,to:Vec3)=>[0,1,2].map(i=>c[i]+(to[i]-c[i])*k) as Vec3,dim=(c:Vec3,by:number)=>c.map((v,i)=>v*(1-by*k*[1,.9,.55][i])) as Vec3
    return {...sky,low:deep(sky.low,[.26,.2,.42]) as Sky['low'],high:deep(sky.high,[.07,.07,.2]) as Sky['high'],stars:max(sky.stars,open*tear.wide),sun:dim(sky.sun,.75),air:dim(sky.air,.45)}
  }
}

/** The hole in the land. It needs `rough` and `grit` of the scars. Alpha 0 means that no outline is drawn in it. */
export const tearing=`
uniform vec4 rift;uniform vec3 riftTones[2];
/** How deep in the hole a point is: below 0 outside, above 0 inside. */
float gone(vec3 p){
  float l=length(p.xz-rift.xz)/rift.w,q=rough(vec3(p.x*.7,time*.1,p.z*.7))*.62+rough(vec3(p.x*2.3,time*.16+4.,p.z*2.3))*.38;
  return 1.-l+(q-.5)*.44;
}
vec3 beyond(vec3 p){
  // It is far away, so it does not move with the ground: only the picture frames it.
  vec2 s=gl_FragCoord.xy;float far=time*.02;
  float a=rough(vec3(s*.0065,far)),b=rough(vec3(s*.017+7.,far*1.6+a*2.));
  vec3 c=mix(vec3(.018,.02,.075),vec3(.07,.045,.17),a);
  c+=riftTones[0]*.34*smoothstep(.48,.86,b)*a+riftTones[1]*.34*smoothstep(.5,.9,rough(vec3(s*.011+31.,far+b)))*(1.-a*.5);
  for(int i=0;i<2;i++){
    float cell=i==0?9.:21.;vec2 k=floor(s/cell),f=fract(s/cell)-.5;float r=grit(vec3(k,float(i)));
    float glow=.55+.45*sin(time*(.6+r*2.)+r*90.);
    c+=step(i==0?.92:.86,r)*smoothstep(i==0?.24:.13,.02,length(f))*glow*mix(vec3(1.),riftTones[i],.35);
  }
  return c;
}
/** \`scenery\`: 1 for what stands on the land. It falls to pieces instead of turning into sky. */
vec4 torn(vec4 c,vec3 p,float scenery){
  if(rift.w<.05)return c;
  float k=gone(p);
  if(k<-.2)return c;
  // Squares of the land come off one by one before it is all gone.
  float bit=grit(floor(p*2.6)+3.)*.24,off=k-bit;
  vec3 tone=mix(riftTones[0],riftTones[1],smoothstep(.3,.7,rough(p*.45+time*.08)));
  if(off>0.){
    if(scenery>.5)discard;
    float rim=exp(-off*13.);
    return vec4(beyond(p)+tone*rim*.95,0.);
  }
  float heat=exp(off*15.);
  return vec4(mix(c.rgb,c.rgb*.6+tone*.75,heat*.75),c.a*(1.-heat*.6));
}`
