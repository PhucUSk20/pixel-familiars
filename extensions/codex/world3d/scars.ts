import type {Vec3} from './gl'
import {TINT,type Kind} from './brush'
import {CARD} from './vfx'
import type {World} from './world'

const {sin,cos,PI,min,max,floor,hypot,exp}=Math
const clamp=(v:number)=>max(0,min(1,v))
const WHITE:Vec3=[1,1,1]
const ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
/** What a move does to the place it hits. The numbers are known to the shader. */
export const SCAR={burn:0,frost:1,wet:2,crack:3,bloom:4,wither:5,charge:6,glow:7} as const
type Trace=keyof typeof SCAR
const TRACE:Record<Kind,Trace>={fire:'burn',water:'wet',ice:'frost',electric:'charge',psychic:'glow',dragon:'glow',ghost:'wither',dark:'wither',fairy:'bloom',steel:'crack',fighting:'crack',ground:'crack',flying:'glow',normal:'crack',light:'glow',grass:'bloom'}
/** Where the story knows better than the type. */
const SPECIAL:Record<string,Trace>={'Sacred Fire':'bloom','Geomancy':'bloom','Oblivion Wing':'wither','Precipice Blades':'crack','Judgment':'bloom','Sunsteel Strike':'burn','Collision Course':'burn','Fusion Flare':'burn','Dynamax Cannon':'wither','Eternabeam':'wither',
  'Electro Drift':'charge','Core Enforcer':'bloom','Thousand Arrows':'bloom','Thousand Waves':'bloom','Land’s Wrath':'bloom','Nihil Light':'glow','Dragon Ascent':'crack','Ice Burn':'frost','Photon Geyser':'glow'}
const LASTS:Record<Trace,number>={burn:13,frost:13,wet:9,crack:13,bloom:17,wither:12,charge:4.5,glow:5}
export const SCARS=6
type Scar={at:Vec3;r:number;trace:Trace;color:Vec3;t:number;life:number;seed:number;hot:number;wet:boolean}
type Bit={p:Vec3;v:Vec3;size:number;t:number;life:number;color:Vec3;kind:'stone'|'leaf'|'ice'}
/** A move that has just landed. */
export type Landing={name:string;kind:Kind;at:Vec3;user:number;foe:number;self:boolean;/** Whom it hit, and where it came from. */hit?:string;from?:Vec3}
/** A beam in this frame. */
export type Stream={from:Vec3;to:Vec3;width:number;color:Vec3}

/** The island answers to the moves: grass burns, water freezes, stone breaks, trees bend, and after a while everything heals. */
export class Scars {
  readonly list:Scar[]=[]
  readonly bits:Bit[]=[]
  /** Two waves of air that run through the leaves: where, how far, how strong. */
  readonly gusts=new Float32Array(8)
  private waves:{x:number;z:number;t:number;power:number}[]=[]
  /** For the shader: place and reach, then kind, strength, heat and seed, then the colour. */
  readonly places=new Float32Array(SCARS*4)
  readonly states=new Float32Array(SCARS*4)
  readonly colors=new Float32Array(SCARS*3)
  constructor(private random:()=>number=Math.random){}

  land(world:World,{name,kind,at,user,foe,self}:Landing){
    const {place}=world,{random}=this,[x,,z]=at
    if(hypot(x,z)>place.radius*1.02)return
    const ground=place.surface(x,z),high=at[1]-ground,wet=place.wet(x,z),trace=SPECIAL[name]??TRACE[kind],r=max(1.4,min(6,(.75*user+1.05*foe)*(name in SPECIAL?1.5:1.15)))
    this.blow(x,z,min(1.3,.35+.28*r))
    // High in the air only the wind reaches the ground.
    if(high>2.4+1.4*foe&&!self)return
    const near=this.list.filter(s=>hypot(s.at[0]-x,s.at[2]-z)<s.r+r*.7),{spark}=world.effects.stage,steam=(n:number)=>{for(let i=0;i<n;i++){const a=random()*PI*2,d=r*random();spark([x+cos(a)*d,ground+.2,z+sin(a)*d],[cos(a)*.4,1.1+random()*1.1,sin(a)*.4],[.86,.92,.96],.3+.12*r,1.5,.1)}}
    // The elements meet: ice melts, embers go out.
    for(const s of near){
      const melts=trace==='burn'&&(s.trace==='frost'||s.trace==='wet'),quenches=(trace==='wet'||trace==='frost')&&s.trace==='burn',heals=trace==='bloom'&&s.trace!=='bloom'
      if(melts||quenches)steam(7)
      if(melts||quenches||heals||name==='Roar of Time')s.t=max(s.t,s.life-1.6)
    }
    // It turns time back, so nothing stays behind.
    if(name==='Roar of Time')return this.add({at:[x,ground,z],r:r*1.2,trace:'glow',color:[.45,.78,1],life:6,wet})
    if(wet&&trace==='burn'){steam(16);return}
    if(wet&&trace==='crack'){this.splash(world,x,ground,z,r,18);return}
    if(wet&&trace==='wet'){this.splash(world,x,ground,z,r,14);return}
    if(wet&&trace==='bloom')return
    this.add({at:[x,ground,z],r:wet&&trace==='charge'?r*1.7:r,trace,color:name==='Precipice Blades'||name==='Earth Power'||name==='Dragon Ascent'?[1,.45,.12]:name==='Blue Flare'?[.3,.62,1]:name in SPECIAL&&trace==='bloom'&&kind==='dragon'?[.4,1,.4]:TINT[kind],life:LASTS[trace],wet})
    if(wet)this.splash(world,x,ground,z,r,8)
    const strong=trace==='crack'||name==='Earth Power'
    if(strong)this.throw(world,x,ground,z,r,min(12,5+floor(r*1.4)),'stone')
    if(trace==='frost')this.throw(world,x,ground,z,r,6,'ice')
    // Trees near the impact lose some leaves.
    let shaken=0
    for(const o of place.obstacles){
      if(o.aloft||o.top<1.6||o.top>9||hypot(o.x-x,o.z-z)>r+o.r+2.2||++shaken>3)continue
      const y=place.height(o.x,o.z)+o.top*.75
      for(let i=0;i<5;i++)this.bits.push({p:[o.x+(random()-.5)*o.r*2.4,y+(random()-.5)*.8,o.z+(random()-.5)*o.r*2.4],v:[(o.x-x)*.12+(random()-.5),.5+random()*.6,(o.z-z)*.12+(random()-.5)],size:.13+random()*.07,t:0,life:3.4+random()*1.4,color:trace==='frost'?[.93,.98,1]:trace==='burn'?[1,.6,.25]:i%3?[.5,.76,.34]:[.86,.8,.38],kind:'leaf'})
    }
    while(this.bits.length>56)this.bits.shift()
  }
  /** A gentle mark of somebody who stands here, without a blow. */
  mark({place}:World,x:number,z:number,r:number,trace:Trace,color:Vec3){
    const wet=place.wet(x,z)
    if(wet&&trace!=='frost'&&trace!=='charge')return
    if(this.list.length<SCARS-2)this.add({at:[x,place.surface(x,z),z],r,trace,color,life:LASTS[trace],wet})
  }
  private add(s:Omit<Scar,'t'|'seed'|'hot'>){
    // A second hit on the same spot renews the mark.
    const old=this.list.findIndex(o=>o.trace===s.trace&&hypot(o.at[0]-s.at[0],o.at[2]-s.at[2])<s.r*.6)
    if(old>=0)this.list.splice(old,1)
    if(this.list.length>=SCARS)this.list.shift()
    this.list.push({...s,t:0,seed:floor(this.random()*50),hot:1})
  }
  private blow(x:number,z:number,power:number){this.waves.push({x,z,t:0,power});if(this.waves.length>2)this.waves.shift()}
  private splash(world:World,x:number,y:number,z:number,r:number,n:number){
    const {spark}=world.effects.stage,{random}=this
    for(let i=0;i<n;i++){const a=random()*PI*2,d=r*.5*random();spark([x+cos(a)*d,y+.1,z+sin(a)*d],[cos(a)*1.7,2.4+random()*2.6,sin(a)*1.7],[.78,.94,1],.12+.03*r,.9,-7)}
    for(let i=0;i<3;i++)world.ripple([x,y+.06,z],r*(.3+.3*i),r*(1.2+.5*i),.8-.18*i,1.9+.4*i)
  }
  private throw(world:World,x:number,y:number,z:number,r:number,n:number,kind:'stone'|'ice'){
    const {random}=this
    for(let i=0;i<n;i++){const a=random()*PI*2,s=1.2+random()*1.7;this.bits.push({p:[x+cos(a)*r*.35,y+.15,z+sin(a)*r*.35],v:[cos(a)*s,2.6+random()*2.4,sin(a)*s],size:(.1+.13*random())*max(1,r*.45),t:0,life:3.2+random()*1.6,color:kind==='ice'?[.74,.93,1]:i%2?[.47,.42,.38]:[.6,.54,.46],kind})}
  }
  /** A beam that passes close above the ground or the water drags it along. */
  private skim(world:World,streams:Stream[],dt:number){
    const {place}=world,{random}=this,{spark}=world.effects.stage
    for(const {from,to,width,color} of streams)for(let i=0;i<5;i++){
      if(random()>dt*22)continue
      const t=.12+.88*random(),p=from.map((v,j)=>v+(to[j]-v)*t) as Vec3,y=place.surface(p[0],p[2])
      if(hypot(p[0],p[2])>place.radius||p[1]-y>width+1.5)continue
      const wet=place.wet(p[0],p[2]),side=random()<.5?-1:1,l=hypot(to[0]-from[0],to[2]-from[2])||1,u=-(to[2]-from[2])/l*side,w=(to[0]-from[0])/l*side
      spark([p[0],y+.1,p[2]],[u*1.6,wet?2.2+random():1.1+random(),w*1.6],wet?[.8,.95,1]:i%2?color:[.7,.62,.48],.13+width*.12,.75,-5)
      if(wet&&i===0)world.ripple([p[0],y+.06,p[2]],width,1.5,.5,1.3)
    }
  }
  update(world:World,dt:number,landed:Landing[],streams:Stream[]){
    for(const l of landed)this.land(world,l)
    this.skim(world,streams,dt)
    const {vfx}=world.presence,{spark}=world.effects.stage,{random,list,bits,waves}=this,{place,time}=world,grow=max(1,min(2.4,world.effects.view.half/7.5))
    this.places.fill(0);this.gusts.fill(0)
    for(const s of list)s.t+=dt
    while(list.length&&list[0].t>list[0].life)list.shift()
    for(const [i,s] of list.entries()){
      const show=ramp(s.t,0,.45)*(1-ramp(s.t,s.life-2.6,s.life)),hot=exp(-s.t*(s.trace==='burn'||s.trace==='crack'?.3:.55)),[x,y,z]=s.at
      if(show<=0)continue
      this.places.set([x,y,z,s.r*(.55+.45*ramp(s.t,0,.7))],i*4);this.states.set([SCAR[s.trace],show,hot,s.seed],i*4);this.colors.set(s.color,i*3)
      const puff=(color:Vec3,alpha:number,high:number,n:number)=>{for(let j=0;j<n;j++){const q=(time*.16+j/n+s.seed*.1)%1,a=j*2.4+s.seed;vfx.card([x+cos(a)*s.r*.45+q*.5,y+.3+q*high,z+sin(a)*s.r*.45],s.r*(.28+.4*q),color,alpha*sin(q*PI)*show,CARD.mist,{seed:j+s.seed,wide:1.3})}}
      const float=(rate:number,color:Vec3,up:number,size=.08,life=1.8)=>{if(random()<rate*dt*show){const a=random()*PI*2,d=s.r*Math.sqrt(random())*.85,u=x+cos(a)*d,w=z+sin(a)*d;spark([u,place.surface(u,w)+.1,w],[(random()-.5)*.3,up*(.7+.6*random()),(random()-.5)*.3],color,size*grow,life,0)}}
      if(s.trace==='burn'){puff([.36,.33,.33],.42*min(1,hot*1.6+.15),3.2,4);float(7*hot,s.color,.8)}
      else if(s.trace==='frost'){puff([.88,.96,1],.3,.8,3);float(3,[.9,.98,1],.22)
        if(s.wet)for(let j=0;j<5;j++){const a=j*2.4+s.seed,d=s.r*(.2+.5*((j*.37)%1));vfx.gem([x+cos(a)*d,y-.12+.04*sin(time*.9+j),z+sin(a)*d],[cos(a)*.35,1,sin(a)*.35],.5+.16*s.r*((j*.61)%1+.3),.16+.04*s.r,[.72,.92,1],.3,show)}}
      else if(s.trace==='wet')float(4*(hot+.2),[.7,.9,1],.35,.06)
      else if(s.trace==='bloom'){float(5,s.color,.35,.075,2.6)
        for(let j=0;j<9;j++){const on=ramp(s.t,.3+j*.16,1.3+j*.16)*(1-ramp(s.t,s.life-2.4,s.life)),a=j*2.4+s.seed,d=s.r*(.22+.62*((j*.618)%1)),u=x+cos(a)*d,w=z+sin(a)*d;if(on>0&&!place.wet(u,w)){const g=place.surface(u,w),size=(.17+.06*(j%3))*grow;vfx.card([u,g+size*1.1*on,w],size*on,[[1,.7,.84],[1,.88,.45],[.75,.75,1],WHITE][j%4] as Vec3,1,CARD.blossom,{spin:j+.1*sin(time+j)});vfx.card([u,g+size*.7*on,w],size*1.1*on,[.38,.68,.32],1,CARD.fern,{seed:j})}}}
      else if(s.trace==='wither'){puff([.2,.1,.24],.34,1.3,4);float(4*hot,s.color,.5)}
      else if(s.trace==='charge'){if((time*7+s.seed)%1<.4*hot+.08)for(let j=0;j<2;j++){const a=floor(time*7)*2.4+j*3,b=a+1.3;vfx.bolt([x+cos(a)*s.r*.8,y+.15,z+sin(a)*s.r*.8],[x+cos(b)*s.r*.6,y+.35,z+sin(b)*s.r*.6],.03,s.color,j+floor(time*7),.8*show,false)}}
      else if(s.trace==='glow')float(6*hot,s.color,.6)
      else float(5*hot,s.color,.5)
    }
    for(const w of waves)w.t+=dt
    this.waves=waves.filter(w=>w.t<2.4)
    this.waves.forEach((w,i)=>this.gusts.set([w.x,w.z,w.t*9,w.power*(1-w.t/2.4)**2],i*4))
    for(const b of bits){
      b.t+=dt
      const leaf=b.kind==='leaf'
      b.v[1]-=(leaf?1.1:9)*dt
      if(leaf){b.v[1]=max(-.75,b.v[1]);b.v[0]*=1-dt*.8;b.v[2]*=1-dt*.8}
      const ground=place.surface(b.p[0],b.p[2])+.04
      for(let i=0;i<3;i++)b.p[i]+=b.v[i]*dt+(leaf&&i===0?sin(b.t*3+b.size*90)*.5*dt:0)
      if(b.p[1]<ground){
        // Stones hop once or twice and lie still; in water they sink.
        if(!leaf&&place.wet(b.p[0],b.p[2])){world.ripple([b.p[0],ground,b.p[2]],.1,.9,.6,1);b.t=b.life;continue}
        b.p[1]=ground;b.v=b.v[1]<-1.6&&!leaf?[b.v[0]*.5,-b.v[1]*.34,b.v[2]*.5]:[0,0,0]
      }
      const show=1-ramp(b.t,b.life-.7,b.life)
      if(leaf)vfx.card(b.p,b.size*grow,b.color,show,CARD.feather,{spin:b.t*1.6+b.size*70})
      else vfx.gem(b.p,b.v[1]?[sin(b.t*4+b.size*50),1,cos(b.t*3)]:[1,.25,sin(b.size*80)],b.size*1.7,b.size*.62,b.color,b.kind==='ice'?.35:.04,show)
    }
    this.bits.splice(0,this.bits.length,...bits.filter(b=>b.t<b.life))
  }
}

/** Turns ground, plants and buildings into what a move made of them. */
export const scarred=`
uniform vec4 scars[${SCARS}],scarStates[${SCARS}];uniform vec3 scarColors[${SCARS}];
float grit(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float rough(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(grit(i),grit(i+vec3(1,0,0)),f.x),mix(grit(i+vec3(0,1,0)),grit(i+vec3(1,1,0)),f.x),f.y),mix(mix(grit(i+vec3(0,0,1)),grit(i+vec3(1,0,1)),f.x),mix(grit(i+vec3(0,1,1)),grit(i+1.),f.x),f.y),f.z);
}
/** The new colour, and in \`shine\` the light that comes out of it. */
vec3 marked(vec3 c,vec3 p,vec3 n,out vec3 shine){
  shine=vec3(0.);
  for(int i=0;i<${SCARS};i++){
    float wide=scars[i].w;
    if(wide<=0.)continue;
    vec3 d=p-scars[i].xyz;float r=length(d*vec3(1.,.6,1.))/wide;
    if(r>1.3)continue;
    float kind=scarStates[i].x,show=scarStates[i].y,hot=scarStates[i].z,seed=scarStates[i].w,q=rough(p*1.6+seed)*.62+rough(p*4.7+seed)*.38;
    float k=smoothstep(1.,.62,r+(q-.5)*.7)*show,up=clamp(n.y,0.,1.);vec3 tone=scarColors[i];
    if(kind<.5){c=mix(c,c*.2+vec3(.035,.025,.022),k*.9);float rim=k*(1.-k)*4.;shine+=tone*(rim*(.35+hot)+k*hot*smoothstep(.62,.74,q)*1.1)*step(.02,hot);}
    else if(kind<1.5){c=mix(c,vec3(.8,.92,1.)*(.84+.22*q),k*(.42+.5*up));shine+=vec3(.2,.3,.36)*k*step(.93,grit(floor(p*7.)))*.8;}
    else if(kind<2.5){c=mix(c,c*vec3(.5,.56,.66),k*.9);shine+=vec3(.16,.22,.28)*k*smoothstep(.6,.72,q)*up*.6;}
    else if(kind<3.5){
      float vein=abs(rough(p*1.3+seed+9.)-.5),gap=smoothstep(.055,.018,vein)*k*up;
      c=mix(c,c*.72+vec3(.03,.025,.02),k*.55);c=mix(c,vec3(.05,.035,.03),gap);shine+=tone*gap*hot*1.5;
    }else if(kind<4.5){c=mix(c,c*vec3(.82,1.22,.7)+vec3(.015,.05,.01),k*.7);shine+=tone*k*hot*.2;}
    else if(kind<5.5){c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.66,.58,.66),k*.88);shine+=tone*k*(1.-k)*hot*1.4;}
    else if(kind<6.5){float vein=abs(rough(p*2.1+seed)-.5);shine+=tone*smoothstep(.05,.012,vein)*k*hot*1.5;c=mix(c,c*.8,k*.4);}
    else{shine+=tone*k*hot*(.24+.5*smoothstep(.55,.75,q));}
  }
  return c;
}`
