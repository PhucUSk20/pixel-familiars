import {dissolving,monumentVertex,stones} from './seal-stone'
import {altar,crown,type Sanctuary} from './mystery'
import {ColossusPainter} from './colossus-view'
import {FAR,IslesPainter} from './moorings-view'
import {distance} from './colossus'
import {COSMIC,ORIGIN,SPECIES} from './creatures'
import {views} from './models'
import {markings} from './markings'
import {waterHit} from './landscape'
import {Mesh,Shader,Target,ahead,mirrorAt,product,orthographic,perspective,project,type GL,type Vec3} from './gl'
import {Builder,seeded} from './geometry'
import {VALLEY} from './regions'
import type {Place,Sky} from './place'
import {OPENING,mix,smooth} from './place'
import type {Shot} from './director'
import {petVertex} from './rig'
import {MAX_SPARKS} from './effects'
import {VfxPainter} from './vfx'
import {KEPT} from './cataclysm'
import type {World,Creature} from './world'
import {RainPainter} from './rain'
import {FaunaPainter,perchesOf} from './fauna'
import {herdVertex} from './herd'
import {Solids} from './solids'
import {SCARS,scarred} from './scars'
import {RINGS,tolling} from './bell'
import {tearing} from './rift'
import {RuinPainter} from './ruin-view'
import {signSky} from './sign-sky'
import {CataclysmPainter,blend,omened,omens,shaping,shapesTrack,type Track} from './cataclysm-view'
import {DriftPainter,seasonal,type Ground,type Seasons} from './seasons'

/** The light on a body: that of a change of form, or what is left of the move that has just hit it. */
const shine=({glow,glowColor,reel}:Creature)=>{
  const stain=.38*reel.stain
  return glow>=stain||!reel.blow?[...glowColor.map(v=>v*.4+.6),glow]:[...reel.blow.color.map(v=>v*.8+.15),stain]
}
export interface WorldModel{
  lit:Shader;depth:Shader;triangles:number;clips:number
  /** `power`: how far a pet with two states is in the stronger one. */
  update(c:Creature,time:number,power?:number):void
  /** The point of its back where a rider sits, in the pose of the last update. */
  back?():Vec3|undefined
  draw(shadow:boolean):void
  /** Its pose as numbers, and the same pose again. */
  keep?():Float32Array
  wear?(pose:Float32Array,time:number):void
  dispose():void
}

/** Half the depth covered by both cameras, in world units. */
const RANGE=90,LIGHTS=5,SHADOW=2048,PETS=8
const SUN:Vec3=[-.52,.74,.43]

const place=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;
uniform mat4 view;uniform float time;uniform vec4 wheel;uniform vec2 rim;uniform vec4 gusts[2];uniform vec2 breeze;uniform float twilight;
uniform vec4 sanctum;
void place(out vec3 p,out vec3 n){
  if(sanctum.w>0.){
    // A distinct rigid flight path for each course, shared by colour and shadow.
    if(sanctum.x>0.){
      // The upper courses leave first. Each group moves as one piece until it dissolves.
      float q=clamp((sanctum.x-.34*(1.-slot/66.))/.66,0.,1.);
      float a=2.4*slot+.62*q,spread=q*(4.+mod(slot,6.));
      vec3 pivot=vec3(sanctum.z,5.+slot*.16,sanctum.z);
      p=mix(position,pivot,smoothstep(.42,1.,q))
        +vec3(spread*cos(a),sanctum.y+q*q*14.+q*3.,spread*sin(a));
      n=normal.xyz;
      return;
    }
    float f=smoothstep(slot,slot+34.,sanctum.w);
    float a=slot*2.4,r=(1.-f)*(5.+mod(slot,5.));
    p=position+vec3(r*cos(a),sanctum.y-(1.-f)*(15.+slot*.12)+sin(f*3.14159)*6.,r*sin(a));
    n=normal.xyz;
    return;
  }
  // Slot 255 marks the water wheel, which turns around its hub.
  if(slot>254.5){
    float c=cos(wheel.w),s=sin(wheel.w);vec3 d=position-wheel.xyz,side=vec3(rim.x,0.,rim.y);
    float u=dot(d,side),v=dot(normal.xyz,side);
    p=wheel.xyz+d-side*u-vec3(0.,d.y,0.)+side*(u*c-d.y*s)+vec3(0.,u*s+d.y*c,0.);
    n=normal.xyz-side*v-vec3(0.,normal.y,0.)+side*(v*c-normal.y*s)+vec3(0.,v*s+normal.y*c,0.);
    return;
  }
  if(slot>=246.&&slot<=251.){
    p=position;n=normal.xyz;
    if(slot>=250.){
      float openDoor=smoothstep(.78,.97,sin(time*.19+slot*2.1))*(1.-twilight);
      p.xz+=(slot<250.5?vec2(1.,0.):vec2(0.,1.))*openDoor*.85;
    }
    return;
  }
  float sway=slot/255.*.16;
  p=position;n=normal.xyz;
  if(sway>0.)p.xz+=breeze*(1.+.65*sin(time*1.9-dot(position.xz,breeze)*.68))*sway;
  // The wave of air of a blow runs through everything that can bend.
  for(int i=0;i<2;i++)if(gusts[i].w>.01&&sway>0.){
    vec2 d=p.xz-gusts[i].xy;float l=max(length(d),.2),front=(l-gusts[i].z)/2.6;
    p.xz+=d/l*gusts[i].w*exp(-front*front)*(1.+.5*sin(time*9.+l))*min(1.,3./sqrt(l+1.))*sway*3.2;
  }
}`
const solidVertex=omens+shaping+place+`
uniform float grown;
out vec3 world;out vec3 facing;out vec4 tint;out float near;out float leafy;
void main(){place(world,facing);if(omen.x>6.5)genesis(world,grown);tint=color;
  if(sanctum.x>0.){
    float q=(sanctum.x-.34*(1.-slot/66.))/.66;
    tint=mix(tint,vec4(1.,.85,.49,1.),smoothstep(.3,.78,q));
  }
  if(slot>=246.&&slot<=249.){
    float litWindow=smoothstep(.2,.58,twilight+.16*sin(time*.083+slot*2.));
    tint.rgb=mix(vec3(.24,.24,.22),color.rgb,litWindow);tint.a*=litWindow;
  }
  near=max(normal.w,0.);leafy=slot>49.5&&slot<119.5?1.:0.;gl_Position=view*vec4(world,1.);}`
/** The same for the small bodies of `fauna.ts`. The wind does not bend them. */
const smallVertex=herdVertex+`
out vec3 world;out vec3 facing;out vec4 tint;out float near;out float leafy;
void main(){small(world,facing,tint);near=leafy=0.;gl_Position=view*vec4(world,1.);}`
export const lighting=`
uniform mat4 sunView;uniform sampler2DShadow shadows;
uniform vec4 lights[${LIGHTS}];uniform vec3 lightColors[${LIGHTS}];
uniform vec3 shade,air,sunlight;
vec3 lit(vec3 base,vec3 p,vec3 n,bool soft){
  vec3 sun=normalize(vec3(${SUN.join(',')}));
  vec4 q=sunView*vec4(p+n*.07,1.);vec3 s=q.xyz*.5+.5;
  float open=texture(shadows,vec3(s.xy,s.z-.0006));
  float d=max(dot(n,sun),0.)*open;
  float band=soft?smoothstep(.015,.92,d):smoothstep(.1,.16,d)*.58+smoothstep(.56,.62,d)*.42;
  vec3 light=mix(shade,air,n.y*.5+.5)+sunlight*band;
  for(int i=0;i<${LIGHTS};i++){
    vec3 to=lights[i].xyz-p;float r=length(to);
    float near=max(0.,1.-r/max(lights[i].w,.001));
    light+=lightColors[i]*near*near*(.35+.65*max(dot(n,to/max(r,.001)),0.));
  }
  return base*light;
}`
/** Light of the many small lamps, kept in the map, and the mist below it. Alpha says how much of the outline stays. */
const scenic=`
in float near;in float leafy;uniform vec3 warm,haze;uniform vec2 depths;uniform float grain;
/** Leaves, stones and soil as small squares of slightly different tone, fixed to the world. */
vec3 speck(vec3 c,vec3 p,float glow){
  if(grain<=0.||glow>0.)return c;
  vec3 q=floor(p*mix(6.,8.6,leafy)+.01);
  float a=fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453),b=fract(sin(dot(floor(q*.5),vec3(39.3,11.1,83.1)))*24634.6);
  float v=mix(.15,.5,leafy)*(floor(a*4.)/3.-.5)+mix(.05,.22,leafy)*(b-.5);
  return c*(1.+grain*v)+c.g*vec3(.1,.09,.01)*leafy*grain*step(.86,a);
}
vec4 veiled(vec3 c,vec3 base,vec3 p){
  c+=base*warm*near;
  float f=depths.x>depths.y?smoothstep(depths.x,depths.y,p.y):0.;
  return vec4(mix(c,haze,f),1.-f);
}`
const solidFragment='uniform float time;'+lighting+scenic+scarred+seasonal+tolling+tearing+omens+omened+`
in vec3 world;in vec3 facing;in vec4 tint;out vec4 result;
void main(){if(elsewhere(world))discard;vec3 shine,n=normalize(facing);float cap;vec3 base=marked(snowed(speck(aged(tint.rgb,world,n,leafy,tint.a),world,tint.a),world,n,tint.a,cap),world,n,shine);shine+=tolled(base,world)+glitter(world,cap,time);result=veiled(mix(lit(base,world,n,false),tint.rgb*1.12,tint.a)+shine,base*(1.-tint.a),world);result=ominous(torn(result,world,0.),world,n,0.,time);}`
/** If `through` is on, scenery between the camera and a pet dissolves. */
const sceneryFragment='uniform float time;'+lighting+scenic+scarred+seasonal+tolling+tearing+omens+omened+`
in vec3 world;in vec3 facing;in vec4 tint;uniform vec3 eye;uniform vec4 pets[${PETS}];uniform float feet[${PETS}];out vec4 result;
void main(){
  if(elsewhere(world))discard;
  for(int i=0;i<${PETS};i++){
    vec3 d=world-pets[i].xyz;float along=dot(d,eye),r=pets[i].w;
    if(r<=0.||along<r*.7||world.y<feet[i]+.5)continue;
    float side=length(d-eye*along)/r;
    ivec2 q=ivec2(gl_FragCoord.xy)&3;
    float grid=(float((q.x*2+q.y*3)&3)+.5+2.*float((q.x>>1)^(q.y>>1)&1))/6.;
    if(smoothstep(1.25,.85,side)*.97>grid)discard;
  }
  vec3 shine,n=normalize(facing);float cap;vec3 base=marked(snowed(speck(aged(tint.rgb,world,n,leafy,tint.a),world,tint.a),world,n,tint.a,cap),world,n,shine);shine+=tolled(base,world)+glitter(world,cap,time);
  result=veiled(mix(lit(base,world,n,false),tint.rgb*1.12,tint.a)+shine,base*(1.-tint.a),world);result=ominous(torn(result,world,1.),world,n,1.,time);
}`
const petFragment=markings+lighting+`
in vec3 world,facing;in vec4 tint;uniform float flash;uniform vec4 glow,aura;uniform vec3 eye;out vec4 result;
void main(){
  vec4 m=material(tint);
  vec3 n=normalize(facing);
  vec3 sun=normalize(vec3(-.52,.74,.43));
  float rim=pow(1.-abs(clamp(dot(n,eye),-1.,1.)),3.);
  float spec=pow(max(dot(n,normalize(sun+eye)),0.),aquatic>.5?36.:21.);
  vec3 base=mix(lit(m.rgb,world,n,jointId==-2),m.rgb*(1.+pulse*m.a),.14+.82*m.a);
  base+=vec3(.76,.88,1.)*(.108*rim+spec*(.13+.14*max(aquatic,0.)));
  if(aquatic<0.){
    base=mix(base,m.rgb,.16*(1.-m.a));
    base+=vec3(.08,.08,.1)*spec;
  }
  base+=aura.rgb*aura.a*pow(1.-abs(clamp(dot(n,eye),-1.,1.)),2.);
  result=vec4(mix(mix(base,vec3(1.),flash),glow.rgb,glow.a),1.);
}`
const shadowFragment='void main(){}'
/** The shadow of one piece of the land. */
const cutFragment=omens+'in vec3 world;void main(){if(elsewhere(world))discard;}'
const waterFragment='uniform float time;'+lighting+scenic+scarred+seasonal+tolling+tearing+omens+omened+`
in vec3 world;in vec3 facing;in vec4 tint;uniform float ripples;uniform vec2 breeze;uniform vec3 reflectedSky,look;uniform vec3 deep,shallow,foam,whirl;out vec4 result;
float wave(vec2 p){return sin(p.x*2.1+time*.9)+sin(p.y*2.7-time*1.1)+sin((p.x+p.y)*1.7+time*.6);}
void main(){
  if(elsewhere(world))discard;
  float lava=step(.5,tint.r),falling=step(.5,tint.b),w=wave(world.xz*1.1)+.6*wave(world.zx*.37+3.);
  float windWave=sin(dot(world.xz,breeze)*3.2-time*2.);
  w+=.38*windWave*length(breeze)*(1.-lava);
  float shore=tint.g*(1.-falling);
  vec3 c=mix(deep,shallow,clamp(shore*.85+.16*smoothstep(-.8,2.,w),0.,1.));
  // Two bands of foam lap against the shore.
  float lap=shore+.035*sin(time*1.1+world.x*1.3+world.z)+.02*w;
  c=mix(c,foam,.62*smoothstep(.86,.9,lap)+.26*smoothstep(.68,.71,lap)*smoothstep(.79,.76,lap));
  if(ripples>0.){
    // Thin bent lines that break up and drift, as on the painted lake.
    vec2 q=world.xz*.62+.5*vec2(sin(world.z*.9+time*.22),cos(world.x*.8-time*.18));
    float bend=sin(q.x*1.9+sin(q.y*2.3+time*.13)*1.3)+sin(q.y*2.1+sin(q.x*1.7-time*.11)*1.4),part=sin(q.x*3.1-q.y*1.7+time*.2)*sin(q.y*2.9+q.x*.9);
    c=mix(c,shallow*1.12,.3*smoothstep(.5,1.4,bend)*(1.-falling));
    float curl=min(abs(bend-.55),abs(sin(q.x*3.3+q.y*1.1+sin(q.y*3.7-time*.16))+sin(q.y*2.7-q.x*.8+time*.09)-.3)*.8);
    c=mix(c,foam,ripples*.6*smoothstep(.085,.025,curl)*smoothstep(-.12,.25,part)*(1.-falling));
  }
  vec2 to=world.xz-whirl.xy;float l=length(to);
  if(l<whirl.z){
    float inner=1.-l/whirl.z,arm=sin(atan(to.y,to.x)*3.+7.*log(l+.4)+time*2.2);
    c=mix(c,deep*.45,inner*inner);
    c=mix(c,foam,.75*smoothstep(.45,.75,arm)*smoothstep(0.,.35,inner)*(1.-inner*.55));
  }
  float ice=falling>.5||lava>.5?0.:icy(world);
  c=iced(c,world,ice,time);
  c=lit(c,world,vec3(0.,1.,0.),false);
  c+=vec3(.42,.5,.5)*smoothstep(3.1,3.4,w)*(1.-ice)+glitter(world,ice*.7,time);
  // Reflect the sky and the bright horizon without a second scene pass.
  if(ice<1.&&falling<.5&&lava<.5){
    vec3 normalWater=normalize(vec3(.045*w,1.,.06*windWave));
    vec3 mirror=reflect(-look,normalWater);
    float fresnel=.14+.32*pow(1.-clamp(mirror.y,0.,1.),3.);
    vec3 reflected=mix(haze,reflectedSky,smoothstep(.0,.85,mirror.y));
    float glint=smoothstep(.974,.999,dot(mirror,normalize(vec3(-.44,.54,-.72))));
    c=mix(c,reflected,fresnel*(1.-ice))+.48*glint*sunlight*(1.-ice);
  }
  float column=floor((world.x-world.z)*3.5);
  float strand=sin(world.y*(2.2+mod(column*1.7,1.3))+time*(6.+mod(column*2.3,3.))+column*2.1);
  c=mix(c,mix(mix(deep,shallow,.75),foam,smoothstep(.2,.95,strand)*.55),falling);
  if(ripples>0.&&falling>.5){
    // Many thin strands; tint.g marks crests, ledges and splashes, which are white.
    float lane=floor((world.x-world.z)*6.),speed=5.+mod(lane*2.3,2.6);
    float run=sin(world.y*(3.1+mod(lane*1.7,1.9))+time*speed+lane*2.1)+.6*sin(world.y*7.3+time*speed*1.6+lane*4.7);
    float white=clamp(.34+.3*run+.22*sin(lane*2.7),0.,1.);
    c=lit(mix(mix(deep,shallow,1.15),foam,max(floor(white*4.+.5)/4.*.85,tint.g*(.75+.25*sin(lane*3.+time*7.)))),world,vec3(0.,1.,0.),false);
  }
  // In the cold part of each fall hangs as ice, and the rest runs on between.
  if(falling>.5&&lava<.5&&frost.y>.004){float rib=rough(vec3((world.x-world.z)*1.9,world.y*.32,2.)),hang=smoothstep(1.02-.62*frost.y,1.12-.62*frost.y,rib+.12*sin((world.x-world.z)*11.));c=mix(c,lit(mix(vec3(.62,.82,.94),vec3(.95,.985,1.),rough(vec3((world.x-world.z)*4.,world.y*.8,5.))),world,vec3(0.,1.,0.),false),hang*.92);}
  float heat=wave(world.xz*.7+vec2(time*.12,-time*.09))+.7*sin(world.y*2.+time*2.5)*falling;
  vec3 melt=mix(vec3(.42,.07,.05),vec3(1.,.4,.09),smoothstep(-1.1,.5,heat));
  melt=mix(melt,vec3(1.,.83,.36),smoothstep(1.1,2.1,heat));
  // Ice floes, current and other marks lie on the water too.
  vec3 shine;c=marked(c,world,vec3(0.,1.,0.),shine);shine+=tolled(c,world);
  result=ominous(torn(veiled(mix(c+shine,melt,lava),c*.8,world),world,0.),world,vec3(0.,1.,0.),2.,time);
}`
const sparkVertex=`
in vec2 corner;in vec4 spot;in vec4 glow;uniform mat4 view;uniform vec3 right;uniform vec3 up;out vec2 at;out vec4 tint;
void main(){at=corner;tint=glow;gl_Position=view*vec4(spot.xyz+(right*corner.x+up*corner.y)*spot.w,1.);}`
const sparkFragment=`
in vec2 at;in vec4 tint;out vec4 result;
void main(){float r=length(at);if(r>1.)discard;float soft=1.-r,core=step(.5,soft);result=vec4(tint.rgb*tint.a*(soft*soft*.7+core*.6),core*tint.a*.8);}`
const screenVertex='in vec2 corner;out vec2 screenUV;void main(){screenUV=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}'
/** Sky where nothing was drawn, and dark outlines where depth drops away behind an edge. */
const screenFragment=`
in vec2 screenUV;uniform vec3 resonance;uniform sampler2D colors;uniform sampler2D depths;uniform vec2 texel,edge,deep;uniform vec4 gaze;uniform float time,aspect,stars,swirl,rainbow,aurora;uniform vec4 weather,omen,lord;
uniform vec3 low,high,cloudy,storm;out vec4 result;
float random(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(random(i),random(i+vec2(1,0)),f.x),mix(random(i+vec2(0,1)),random(i+1.),f.x),f.y);}
${signSky}
/** The sky behind a disaster. */
vec3 beyond(vec3 sky,vec2 at){
  vec2 p=(at-.5)*vec2(aspect,1.);float t=omen.w;
  if(omen.x==2.){
    // The space between the pieces: pearly clouds, and the bent lines of a lattice that holds it.
    float a=soft(p*3.+t*.03),b=soft(p*7.-t*.05+a*3.),c=soft(p*15.+b*2.);
    sky=mix(sky,mix(vec3(.09,.04,.2),mix(vec3(.62,.24,.55),vec3(.45,.4,.86),a),b*b),omen.y*.85)+vec3(1.,.7,.92)*smoothstep(.66,.95,b*.7+c*.35)*.3*omen.y;
    vec2 q=p*9.+vec2(sin(p.y*7.+t*.21),cos(p.x*6.-t*.17))*.75;vec2 g=abs(fract(q)-.5);
    sky+=vec3(.95,.66,.95)*(smoothstep(.47,.5,g.x)+smoothstep(.47,.5,g.y))*.13*omen.y*(.4+a);
  }else if(omen.x==3.){
    // Slow folds of shadow, and a cold light where the worlds touch.
    float a=soft(p*2.2+vec2(t*.05,-t*.03)),b=soft(p*5.+a*3.-t*.06),c=soft(p*11.+b*2.5);
    sky=mix(sky,mix(vec3(.035,.022,.07),vec3(.3,.18,.42),b*b*1.2),omen.y*.88)+vec3(.62,.3,.6)*smoothstep(.62,.9,b*.62+c*.4)*.3*omen.y;
  }else if(omen.x==7.){
    vec2 q=(at-vec2(.5,1.15))*vec2(aspect,1.);float w=atan(q.x,-q.y),ray=soft(vec2(w*9.+t*.06,t*.12))*.6+soft(vec2(w*24.-t*.09,3.))*.4;
    sky+=vec3(1.,.86,.52)*smoothstep(.42,.85,ray)*.34*lord.w*(1.-smoothstep(.1,1.5,length(q)));
  }
  return sky;
}
/** Curtains of light that hang from the sky, fold slowly, and stand in fine rays. */
vec3 curtains(vec2 at){
  float x=at.x*min(aspect,1.8);vec3 sum=vec3(0.);
  for(int i=0;i<3;i++){
    float f=float(i),foot=.5+.15*f+.06*sin(x*(2.1+f*.7)+time*.07*(1.+f*.3)+f*2.1)+.025*sin(x*6.3-time*.11+f*3.),h=at.y-foot;
    float ray=.62+.38*sin(x*46.+sin(x*7.+time*.13+f)*5.)*sin(x*17.-time*.21+f*4.),fold=.58+.42*sin(x*(2.6+f)-time*.09+f*1.7);
    vec3 tone=mix(vec3(.22,1.,.58),mix(vec3(.3,.55,1.),vec3(.78,.32,.95),.5+.5*sin(time*.05+f)),smoothstep(.02,.3,h));
    sum+=tone*smoothstep(-.012,.03,h)*exp(-max(h,0.)*(6.5-f))*ray*fold*(.86-.14*f);
  }
  return sum;
}
/** Where time has stopped, colour goes, and the edge of the silence bends the light. The one who holds time keeps its colours. */
vec3 stilled(vec3 c,vec2 uv){
  if(omen.x!=1.||omen.z<=0.)return c;
  float r=length((uv-lord.xy)*vec2(aspect,1.)),in_=smoothstep(omen.z,omen.z-.16,r)*omen.y*smoothstep(lord.z*.75,lord.z*1.5,r),l=dot(c,vec3(.3,.55,.15));
  vec3 cold=mix(vec3(.02,.045,.12),vec3(.6,.74,.95),smoothstep(0.,1.05,l));
  cold+=vec3(.34,.46,.5)*smoothstep(.72,1.05,l);c=mix(c,mix(cold,c,.14),in_*.92);
  return c+vec3(.5,.85,1.)*exp(-pow((r-omen.z+.04)*22.,2.))*.55*step(omen.z,1.88);
}
void main(){
  vec2 uv=screenUV;
  if(resonance.z>0.){
    vec2 diff=(uv-resonance.xy)*vec2(aspect,1.);
    float r=length(diff);
    uv+=diff/vec2(aspect,1.)*(.085*resonance.z*sin(r*42.-time*2.1)*(1.-smoothstep(.13,.48,r)));
  }
  float d=texture(depths,uv).r;vec4 drawn=texture(colors,uv);vec3 c=drawn.rgb;
  // Through a lens depth is not even: deep holds the nearest and the farthest it can see.
  bool lens=deep.x>0.;float away=lens?deep.x*deep.y/(deep.y-d*(deep.y-deep.x)):0.;
  if(d>=1.){
    // Clouds and smoke in front of the sky hide it. What only glows adds its light.
    float veil=clamp(drawn.a,0.,1.);
    // For the traveller the sky stands still while the head turns: each point of the picture is a direction. The horizon lies at .3.
    vec2 at=uv;float round_=0.,rise=0.;
    if(lens){
      vec2 q=(uv-.5)*2.*gaze.zw;float h=cos(gaze.y)+sin(gaze.y)*q.y;
      round_=mod(atan(q.x,h)-gaze.x+3.14159265,6.2831853)-3.14159265;rise=atan(cos(gaze.y)*q.y-sin(gaze.y),length(vec2(q.x,h)));
      at=vec2(.5+round_/aspect,.3+rise*.75);
    }
    vec3 sky=mix(low,high,smoothstep(0.,1.,at.y));
    float cloud=sin(at.x*aspect*5.+time*.05)+sin(at.x*aspect*11.-time*.07+at.y*3.);
    sky=mix(sky,cloudy,.42*smoothstep(.02,0.,at.y-.13-cloud*.022)+.26*smoothstep(.02,0.,at.y-.24-cloud*.03));
    sky=mix(sky,cloudy,.22*smoothstep(.03,0.,abs(at.y-.78-cloud*.02)-.018-.012*sin(at.x*aspect*7.+time*.04)));
    // Leave the middle clear for the elevated islands in the overhead view.
    vec2 center=lens?vec2(.59,.68):vec2(.068,.843);
    float disk=length((at-center)*vec2(aspect,1.))/min(1.,aspect);
    if(weather.x>.001){
      float corona=1.-smoothstep(.045,.105,disk);
      sky+=weather.x*vec3(1.,.78,.44)*corona;
      sky=mix(sky,vec3(.045,.053,.105),weather.x*(1.-smoothstep(.044,.047,disk)));
    }
    if(weather.y>.001){
      sky+=weather.y*vec3(.36,.066,.03)*(1.-smoothstep(.042,.14,disk));
      sky=mix(sky,vec3(.96,.34,.18)+.04*cloud,weather.y*(1.-smoothstep(.047,.05,disk)));
    }
    sky=mix(sky,cloudy,weather.z*.46*smoothstep(.18,.68,at.y+.065*cloud));
    if(fate.x>.5)sky=signed_(sky,at);
    if(swirl>0.){
      vec2 v=(at-vec2(.5,.9))*vec2(aspect,1.8);float l=length(v),arm=sin(atan(v.y,v.x)*3.-9.*log(l+.05)-time*.5);
      sky=mix(sky,storm,swirl*smoothstep(.75,.05,l)*(.25+.6*smoothstep(-.1,.7,arm)));
      sky=mix(sky,vec3(1.),swirl*.7*smoothstep(.13,.02,l));
    }
    if(rainbow>0.){
      float h=(length((at-vec2(.5,-.32))*vec2(min(aspect,1.25)/1.25,1.))-1.03)/.13;
      vec3 bow=clamp(abs(mod((1.-h)*4.6+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
      sky=mix(sky,bow*.55+.45,.5*rainbow*smoothstep(0.,.22,h)*smoothstep(1.,.78,h));
    }
    if(omen.x>1.5)sky=beyond(sky,uv);
    if(aurora>0.)sky+=curtains(lens?vec2(abs(round_)/min(aspect,1.8),at.y):uv)*aurora;
    if(lens){vec2 q=vec2(round_,rise)*40.;float star=random(floor(q)+7.);if(star>1.-.05*stars&&at.y>.36&&length(fract(q)-.5)<.075)sky+=.3+.24*sin(time*1.5+star*4000.);result=vec4(stilled(sky*(1.-veil)+c,uv),1.);return;}
    vec2 cell=floor(uv/texel/5.);float star=random(cell);
    if(star>1.-.0055*stars&&uv.y>.3&&mod(floor(uv.x/texel.x),5.)==2.&&mod(floor(uv.y/texel.y),5.)==2.)sky+=.32+.22*sin(time*1.5+star*4000.);
    result=vec4(stilled(sky*(1.-veil)+c,uv),1.);return;
  }
  float drop=0.;
  for(int i=0;i<4;i++){vec2 o=vec2(i<2?i*2-1:0,i<2?0:i*2-5)*texel;drop=max(drop,min(texture(depths,uv+o).r,1.)-d);}
  if(lens){
    // Raw depth is even along any flat surface, so only a real edge bends it. The bend is measured in units of the world.
    float bend=max(texture(depths,uv+vec2(texel.x,0.)).r+texture(depths,uv-vec2(texel.x,0.)).r,texture(depths,uv+vec2(0.,texel.y)).r+texture(depths,uv-vec2(0.,texel.y)).r)-2.*d;
    float world=bend*away*away*(deep.y-deep.x)/(deep.x*deep.y),least=.2+.035*away;
    c*=1.-.42*smoothstep(least,least*1.8,world)*drawn.a*smoothstep(80.,30.,away);
    // Air lies between the eye and what is far away.
    c=mix(c,mix(low,high,.3),.6*(1.-exp(-max(away-14.,0.)*.014))*smoothstep(200.,120.,deep.y)*drawn.a);
  }else c*=1.-.42*smoothstep(edge.x,edge.y,drop)*drawn.a;
  float veilLow=weather.w*(1.-smoothstep(.0,.9,uv.y));
  c=mix(c,mix(low,vec3(.84,.91,.98),.52),.34*veilLow);
  if(aurora>0.){
    // From above the island there is little sky, so the light also hangs in the air over it, and lies softly on snow and water.
    float bright=dot(c,vec3(.3,.55,.15)),sway=.5+.5*sin(uv.x*aspect*4.+uv.y*7.+time*.13+2.*sin(uv.y*5.-time*.07));
    c+=(curtains(uv)*.62+mix(vec3(.05,.3,.18),vec3(.16,.12,.34),sway)*bright*.5*sway)*aurora;
  }
  c=stilled(c,uv);
  vec2 v=uv-.5;result=vec4(c*(1.-dot(v,v)*.28*drawn.a),1.);
}`

/** Draws a World. All sizes are fixed, so memory does not grow while it runs. */
export class Scene {
  yaw=OPENING
  pitch=.54
  focus=-1
  /** 1 fills the picture with the map, as in 2D. Larger values come closer. */
  zoom=1
  /** The spot of the map that the camera looks at. It moves only by hand. */
  spot:[number,number]=[0,0]
  /** How far the camera has gone on past the rim: to the right, and up to what stands or floats around the island. */
  beyond:[number,number]=[0,0]
  /** Whether scenery in front of a pet dissolves around it. */
  through=false
  /** How far the close-up steps back, so a transformation fits. */
  private room=1
  /** Half the width of the picture and its middle, in world units. */
  half=0
  private target:Vec3=[0,0,0]
  /** While the island is filmed this decides what is shown, not `spot` and `zoom`. */
  film?:Shot
  /** The viewer looks out of the eyes of the traveller. */
  hollow=false
  /** The camera is led by one pet. */
  led=false
  /** How much of the picture the card of a pet covers, 0..1 from below and from the left. A close-up keeps clear of it. */
  readonly cover={low:0,side:0}
  private clear={low:0,side:0}
  /** Seconds left in which the camera settles gently after the viewer takes it over. */
  private soft=0
  private tower?:{site:NonNullable<World['tower']>;mesh:Mesh}
  private syncTower(site?:World['tower']){
    if(this.tower?.site===site)return
    this.tower?.mesh.dispose()
    this.tower=undefined
    this.lastShadow=-Infinity
    if(site){
      const {count,attributes}=stones(site.body)
      this.tower={site,mesh:new Mesh(this.gl,count,attributes)}
    }
  }
  private drawTower(shader:Shader){
    if(!this.tower)return
    const {site,mesh}=this.tower,{risen,gone}=site.stand(this.world!)
    if(risen<=0||gone>=1)return
    shader.vec4('monument',[site.magnification(this.world!),risen,gone,this.world!.skies.still?0:this.world!.time])
    mesh.draw()
  }
  private shrine?:{site:Sanctuary;mesh:Mesh}
  private syncShrine(site?:Sanctuary){
    if(this.shrine?.site===site)return
    this.shrine?.mesh.dispose()
    this.shrine=undefined
    this.lastShadow=-Infinity
    if(site){
      const {count,attributes,indices}=site.body.attributes()
      this.shrine={site,mesh:new Mesh(this.gl,count,attributes,indices)}
    }
  }
  private drawShrine(shader:Shader,amount:number){
    if(!this.shrine||amount<=0)return
    const {time,skies}=this.world!,{site}=this.shrine
    shader.vec4('sanctum',[site.ascent(time),site.lift(time,skies.still),altar[0],amount*100])
    this.shrine.mesh.draw()
    shader.vec4('sanctum',[0,0,0,0])
  }
  private seen=0
  private world?:World
  inspect(index:number,region=this.world?.place.region){
    this.focus=index
    if(index>=0){this.home??={zoom:this.zoom,yaw:this.yaw,pitch:this.pitch};this.zoom=1}
    else if(this.home){Object.assign(this,this.home);this.home=undefined;return}
    else{this.zoom=1;this.spot=[0,0];this.beyond=[0,0]}
    const {view}=region??{}
    this.yaw=views[index]?.yaw??view?.yaw??OPENING
    this.pitch=views[index]?.pitch??view?.pitch??.54
  }
  /** The view of the map to return to after a close-up. */
  private home?:{zoom:number;yaw:number;pitch:number}
  private readonly imported=new Map<string,WorldModel>()
  private readonly builtIn=new Map<string,number>()
  private readonly baseCount:number
  get triangles(){
    let total=this.baseCount+this.mapTriangles
    for(const [name,model] of this.imported)total+=model.triangles-(this.builtIn.get(name.split('#')[0])??0)
    return total
  }
  /** `key` is Creature.model: the form, with a number for the second pet of a kind. */
  replace(key:string,model?:WorldModel){
    this.imported.get(key)?.dispose()
    if(model)this.imported.set(key,model)
    else this.imported.delete(key)
  }
  disposeModels(){
    this.syncTower()
    this.syncShrine()
    this.giant.dispose();this.isles.dispose();this.doom.dispose();this.ruin.dispose()
    for(const model of this.imported.values())model.dispose()
    this.imported.clear()
  }
  private solid:Shader
  private pet:Shader
  private solidShadow:Shader
  private little:Shader
  private littleShadow:Shader
  private monument:Shader
  private giant:ColossusPainter
  private isles:IslesPainter
  private cutShadow:Shader
  private doom:CataclysmPainter
  private ruin:RuinPainter
  private monumentShadow:Shader
  private petShadow:Shader
  private water:Shader
  private spark:Shader
  private vfx:VfxPainter
  private screen:Shader
  private land:Shader
  private rain:RainPainter
  private drift:DriftPainter
  /** The ground of the map from above, for snow, ice and fallen leaves. */
  private soil:WebGLTexture
  private soilOf?:{ground?:Ground;version:number}
  private fauna:FaunaPainter
  private perches:Vec3[]=[]
  private place?:Place
  private island!:Mesh
  private props!:Mesh
  private pond!:Mesh
  private mapTriangles=0
  private bodies:Map<string,Mesh>
  private sparks:Mesh
  private quad:Mesh
  private shadows:Target
  private eco=false
  private background=false
  private lastShadow=-Infinity
  private shadowFocus=-2
  private shadowPlace?:World['place']
  private shadowInterval=0
  quality(shadow:number,eco:boolean,background=false,shadowInterval=0){
    this.background=background
    this.shadowInterval=background?.19:shadowInterval
    this.eco=eco
    if(shadow!==this.shadows.width)this.lastShadow=-Infinity
    this.shadows.resize(shadow,shadow)
  }
  get modelCount(){return this.imported.size}
  private frame:Target
  private sun=orthographic(SUN,[0,0,0],30,30,RANGE)
  private view:{matrix:Float32Array;right:Vec3;up:Vec3;near?:number;deep?:number}=this.sun
  private edge:[number,number]=[.0025,.004]
  private pets=new Float32Array(PETS*4)
  private feet=new Float32Array(PETS)
  private eye:Vec3=[0,0,1]
  private lights=new Float32Array(LIGHTS*4)
  private lightColors=new Float32Array(LIGHTS*3)

  constructor(private gl:GL,world:World){
    const names=['position','normal','color','slot','blend']
    this.solid=new Shader(gl,solidVertex,solidFragment,names)
    this.land=new Shader(gl,solidVertex,sceneryFragment,names)
    this.pet=new Shader(gl,petVertex,petFragment,names)
    this.little=new Shader(gl,smallVertex,solidFragment,names);this.littleShadow=new Shader(gl,smallVertex,shadowFragment,names)
    this.solidShadow=new Shader(gl,solidVertex,shadowFragment,names)
    this.monument=new Shader(gl,monumentVertex,dissolving(solidFragment),names);this.monumentShadow=new Shader(gl,monumentVertex,shadowFragment,names)
    this.giant=new ColossusPainter(gl,lighting);this.isles=new IslesPainter(gl,lighting);this.cutShadow=new Shader(gl,solidVertex,cutFragment,names);this.doom=new CataclysmPainter(gl,lighting,scarred);this.ruin=new RuinPainter(gl,solidFragment,shadowFragment)
    this.petShadow=new Shader(gl,petVertex,shadowFragment,names)
    this.water=new Shader(gl,solidVertex,waterFragment,names)
    this.spark=new Shader(gl,sparkVertex,sparkFragment,['corner','spot','glow'])
    this.screen=new Shader(gl,screenVertex,screenFragment,['corner'])
    let triangles=0
    const mesh=(b:Builder)=>{triangles+=b.triangles;const {count,attributes,indices}=b.attributes();return new Mesh(gl,count,attributes,indices)}
    this.fauna=new FaunaPainter(gl)
    this.enter(world.place)
    this.bodies=new Map([...SPECIES,...COSMIC,ORIGIN].map(s=>{
      const body=s.build()
      this.builtIn.set(s.name,body.triangles)
      return [s.name,mesh(body)]
    }))
    this.baseCount=triangles
    const corners=new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1])
    this.quad=new Mesh(gl,6,[{data:corners,size:2}])
    const spots=(limit:number)=>({data:new Float32Array(limit*4),size:4,instanced:true})
    this.sparks=new Mesh(gl,6,[{data:corners,size:2},spots(MAX_SPARKS),spots(MAX_SPARKS)])
    this.vfx=new VfxPainter(gl)
    this.rain=new RainPainter(gl);this.drift=new DriftPainter(gl)
    this.soil=gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D,this.soil)
    for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR)
    for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));gl.bindTexture(gl.TEXTURE_2D,null)
    this.shadows=new Target(gl,false)
    this.shadows.resize(SHADOW,SHADOW)
    this.frame=new Target(gl,true)
  }

  /** Swap the map. Only one is kept on the GPU. */
  private enter(place:Place){
    if(place===this.place)return
    if(this.place)this.place.solids=this.place.earth=undefined
    this.place=place
    this.island?.dispose();this.props?.dispose();this.pond?.dispose()
    this.mapTriangles=0
    const mesh=(b:Builder)=>{this.mapTriangles+=b.triangles;const {count,attributes,indices}=b.attributes();return new Mesh(this.gl,count,attributes,indices)}
    const {land,props}=place.build(),[tops,slopes,,slots]=props.attributes().attributes
    this.perches=perchesOf(tops.data as Float32Array,slopes.data as Int8Array,place,seeded(place.region.seed+7))
    place.solids=new Solids(tops.data as Float32Array,slopes.data as Int8Array,slots.data as Uint8Array,place)
    {const [p,n,,s]=land.attributes().attributes;place.earth=new Solids(p.data as Float32Array,n.data as Int8Array,s.data as Uint8Array)}
    this.island=mesh(land);this.props=mesh(props)
    this.pond=mesh(place.buildLiquid());this.doom.land=[this.island,this.props,this.pond]
    this.lights.fill(0);this.lightColors.fill(0)
    place.lamps.slice(0,LIGHTS-1).forEach(({at,color,radius},i)=>{this.lights.set([...at,radius],i*4);this.lightColors.set(color,i*3)})
  }
  /** Move towards or away. `factor` above 1 comes closer, towards the point of the picture given as 0..1 from the top left. */
  zoomBy(factor:number,x=.5,y=.5){
    const old=this.zoom
    this.zoom=Math.min(this.focus<0?this.near:6,Math.max(this.focus<0?this.wide:.35,old*factor))
    const k=1-old/this.zoom
    if(this.focus<0&&k)this.panBy((x-.5)*k,(y-.5)*k)
  }
  /** Move the camera over the map by a part of the picture: 1 is its whole width or height. */
  panBy(x:number,y:number){
    if(this.focus>=0||!this.world)return
    this.stray(x*this.goal*2,y*this.goal*2/this.aspect/Math.max(.35,Math.sin(this.pitch)))
  }
  /** Moves the spot to the right and towards the viewer. Where the map ends the way goes on: aside to the far isles, and up to whatever stands behind it. */
  private stray(u:number,v:number){
    const {sin,cos,max,min,hypot}=Math,{beyond}=this,s=sin(this.yaw),c=cos(this.yaw),steep=max(.35,sin(this.pitch))
    // The way back leads over the same places.
    if(u*beyond[0]<0){const k=min(Math.abs(u),Math.abs(beyond[0]))*Math.sign(u);beyond[0]+=k;u-=k}
    if(v>0&&beyond[1]>0){const k=min(v*steep,beyond[1]);beyond[1]-=k;v-=k/steep}
    const px=this.spot[0]+c*u+s*v,pz=this.spot[1]-s*u+c*v,k=min(1,this.world!.place.radius/(hypot(px,pz)||1)),lx=px*(1-k),lz=pz*(1-k)
    this.spot=[px*k,pz*k];beyond[0]+=lx*c-lz*s;beyond[1]+=max(0,-(lx*s+lz*c))*steep
    this.stand(this.world!)
  }
  /** Go into the picture, or back out of it with a negative step. From afar the middle of the picture comes closer;
      near the ground the camera travels on over the map, the way it looks. The angles stay. */
  approach(step:number){
    if(this.focus>=0||!this.world)return this.zoomBy(Math.exp(step))
    const t=Math.min(1,Math.max(0,Math.log(this.zoom)/Math.log(Math.max(1.01,this.near)))),low=t*t*(3-2*t)
    this.zoomBy(Math.exp(step>0?step*(1-low):step))
    this.stray(0,-step*low*this.goal*1.1)
  }
  /** Limits of the zoom, the width it is heading for, and the shape of the picture. */
  private near=12
  private wide=.4
  private goal=20
  private aspect=1

  /** What belongs into the picture: the map, and an Ancient that stands behind it. */
  private framing(world:World,pitch:number,aspect:number){
    const map=world.place.framing(pitch,aspect),giant=world.colossus,k=giant?.away??0,{cataclysm}=world
    if(cataclysm?.away){
      // Room for the Valley in the sky, or for the storm around the island.
      const {max,min}=Math,q=cataclysm.away,high=map.top-map.bottom,top=cataclysm.kind==='mirror'?map.top+5+high*.62:map.top+high*.3,fit=max(map.fit,min((top-map.bottom)*.5*aspect,world.place.radius*1.95))
      return {top:map.top+(top-map.top)*q,bottom:map.bottom,fit:map.fit+(fit-map.fit)*q,all:map.all+(max(map.all,fit*1.1)-map.all)*q}
    }
    const {ruin,sign}=world
    if(sign?.away&&!giant){
      // Half as much sky again above the map.
      const {max}=Math,q=sign.away,top=map.top+(map.top-map.bottom)*.46,fit=max(map.fit,(top-map.bottom)*.5*aspect)
      return {top:map.top+(top-map.top)*q,bottom:map.bottom,fit:map.fit+(fit-map.fit)*q,all:map.all+(max(map.all,fit*1.1)-map.all)*q}
    }
    if(ruin?.away&&!giant){
      const {max}=Math,s=Math.sin(this.yaw)*Math.sin(pitch),c=Math.cos(this.yaw)*Math.sin(pitch),up=Math.cos(pitch)
      // The highest stones have to fit into the picture as well.
      const top=max(map.top,...ruin.tops.map(([x,y,z])=>y*up-x*s-z*c+1)),q=ruin.away,fit=max(map.fit,(top-map.bottom)*.5*aspect)
      return {top:map.top+(top-map.top)*q,bottom:map.bottom,fit:map.fit+(fit-map.fit)*q,all:map.all+(max(map.all,fit*1.1)-map.all)*q}
    }
    if(!giant||!k)return map
    const {max}=Math,top=giant.top(pitch,this.yaw-giant.yaw),r=world.place.radius,turn=this.yaw-giant.yaw,fit=max((top-map.bottom)*.5*aspect,r*1.27,Math.min(r*1.65,giant.pose.back*Math.abs(Math.sin(turn))+r*.5))
    return {top:map.top+(top-map.top)*k,bottom:map.bottom,fit:map.fit+(max(fit,map.fit)-map.fit)*k,all:map.all+(max(map.all,fit*1.1)-map.all)*k}
  }
  /** How high in the picture the sleeping mountains reach, on the side on which they lie. */
  private skyline(world:World,pitch:number){return world.place.region.gen===VALLEY?28*Math.cos(pitch)+distance(world.place.radius)*Math.sin(pitch)*Math.max(0,Math.cos(this.yaw-OPENING)):0}
  /** What the camera shows from its place over the map. */
  private stand(world:World){
    const {yaw,pitch,aspect}=this,{sin,cos,max,min}=Math
    const up:Vec3=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)],{top,bottom,all,fit}=this.framing(world,pitch,aspect)
    this.wide=fit/all;this.near=max(1,fit/3.2);this.zoom=min(this.near,max(this.wide,this.zoom))
    const half=this.goal=fit/this.zoom,rise=(top+bottom)/2*min(1,half/fit),[x,z]=this.spot,{beyond}=this
    // Past the rim it reaches the head of whoever stands there, and the isles on both sides.
    const high=max(0,max(top,this.skyline(world,pitch))-half/aspect*.55-rise+(x*sin(yaw)+z*cos(yaw))*sin(pitch)),wide=max(0,(world.place.region.gen===VALLEY?FAR:0)-half*.6)
    beyond[0]=min(wide,max(-wide,beyond[0]));beyond[1]=min(high,max(0,beyond[1]))
    const far=rise+beyond[1],[side]=beyond
    return {half,rise,fit,goal:[x+up[0]*far+cos(yaw)*side,up[1]*far,z+up[2]*far-sin(yaw)*side] as Vec3}
  }
  /** The picture on screen now, as the start of a film. */
  get shot():Shot{return {at:[...this.target],half:this.half,yaw:this.yaw,pitch:this.pitch}}
  /** The width of a picture, kept within the limits of the zoom. */
  within(half:number){const {fit}=this.framing(this.world!,this.pitch,this.aspect);return Math.max(fit/this.near,Math.min(fit/this.wide,half))}
  /** The picture of a view of the map. */
  shotOf(view:{zoom:number;yaw:number;pitch:number;spot:[number,number];beyond?:[number,number]}):Shot|undefined{
    if(!this.world)return
    const {zoom,yaw,pitch,spot,beyond}=this
    Object.assign(this,view,{beyond:[...view.beyond??[0,0]]})
    const {half,goal}=this.stand(this.world)
    Object.assign(this,{zoom,yaw,pitch,spot,beyond})
    return {at:goal,half,yaw:view.yaw,pitch:view.pitch}
  }
  /** The film ends and the viewer has the camera, right where it is. */
  takeOver(){
    const {film,world}=this
    if(!film||!world)return
    this.film=undefined
    const {sin,cos,hypot,min}=Math,{yaw,pitch}=this,[x,y,z]=film.at
    this.spot=[0,0];this.beyond=[0,0];this.zoom=1
    this.zoom=this.stand(world).fit/film.half
    // Go along the line of sight to the height that belongs to a view of the map. The picture stays the same.
    const {goal}=this.stand(world),far=(y-goal[1])/sin(pitch),u=x-sin(yaw)*cos(pitch)*far-goal[0],v=z-cos(yaw)*cos(pitch)*far-goal[2],k=min(1,world.place.radius/(hypot(u,v)||1))
    this.spot=[u*k,v*k]
    this.target=[u+goal[0],goal[1],v+goal[2]];this.soft=1.5
  }

  private aim(world:World,width:number,height:number,shadowDue:boolean){
    if(this.film){this.yaw=this.film.yaw;this.pitch=this.film.pitch}
    const pet=world.creatures[this.focus],aspect=this.aspect=width/height,pitch=this.pitch,{sin,cos,max,min,hypot,exp,abs}=Math
    const yaw=this.yaw+(pet?.yaw??0),{place}=world
    const toward:Vec3=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)]
    this.eye=toward
    if(pet){
      const {center,across:wide,tall:h}=pet.frame,across=wide*.46
      const {cover,clear}=this,e=this.seen===-1?.18:1
      clear.low+=(cover.low-clear.low)*e;clear.side+=(cover.side-clear.side)*e
      const fit=max(across/(1-clear.side),(h*.5*cos(pitch)+across*sin(pitch))*aspect/(1-clear.low))*(1.22+.3*clear.low)*this.room
      this.zoom=min(6,max(.35,this.zoom))
      const half=this.half=fit/this.zoom,down=half/aspect*clear.low,left=half*clear.side
      const middle:Vec3=pet.serpent?[...center]:[pet.origin[0],pet.origin[1]+(pet.centered?0:h*.5),pet.origin[2]]
      // The pet stands in the middle of what the card leaves free.
      this.target=[middle[0]+sin(yaw)*sin(pitch)*down-cos(yaw)*left,middle[1]-cos(pitch)*down,middle[2]+cos(yaw)*sin(pitch)*down+sin(yaw)*left]
      this.seen=-1
    }else{
      // The camera stands still over the map, whatever the pets do. Only the viewer moves it.
      const {half,goal}=this.stand(world)
      if(this.film){this.half=this.film.half;this.target=[...this.film.at]}
      else{
        if(this.world!==world){this.half=half;this.target=goal}
        const dt=this.seen<0?9:min(.1,max(0,world.clock-this.seen)),ease=1-exp(-dt*(this.soft>0?3.5:16))
        this.soft-=dt
        this.half+=(half-this.half)*ease
        this.target=this.target.map((c,i)=>c+(goal[i]-c)*ease) as Vec3
      }
      this.world=world
      this.seen=world.clock
    }
    const {half,target}=this,pixel=half*2/width,step=max(.44,2.4*pixel/Math.tan(max(.2,pitch)))/(RANGE*2)
    this.edge=[step,step*1.6]
    const lens=this.film?.lens??0,close=min(1,lens/.3)
    this.view=lens?perspective(toward,target,half,half/aspect,lens,RANGE):orthographic(toward,target,half,half/aspect,RANGE)
    // The shadow map covers what is on screen and moves in whole texels, so edges do not crawl.
    const flat=max(half,half/aspect/max(.4,sin(pitch))),reach=pet?half*1.7:max(min(place.radius*1.25,flat*1.2+5),34*close),size=reach*2/this.shadows.width
    if(shadowDue){
      // The traveller sees far ahead, so more of the light goes there.
      const ground:Vec3=[target[0]-sin(yaw)*13*close,target[1],target[2]-cos(yaw)*13*close]
      const base=orthographic(SUN,[0,0,0],1,1,RANGE),snap=(axis:Vec3)=>Math.round((axis[0]*ground[0]+axis[1]*ground[1]+axis[2]*ground[2])/size)*size
      const a=snap(base.right),b=snap(base.up)
      this.sun=orthographic(SUN,[0,1,2].map(i=>base.right[i]*a+base.up[i]*b) as Vec3,reach,reach,RANGE)
    }
    // How far the ground in the picture reaches. In a tall and narrow panel that is much more than its width.
    Object.assign(world.effects.view,{x:target[0],z:target[2],half:lens?max(8,half):half,reach:max(flat,30*close)})
    const {matrix}=this.view,eye:Vec3=[0,1,2].map(i=>target[i]+toward[i]*(lens?half/lens:0)) as Vec3
    this.vfx.stand=lens?eye:undefined
    world.gaze=lens?{far:p=>hypot(p[0]-eye[0],p[1]-eye[1],p[2]-eye[2]),sees:p=>{const [x,y]=project(matrix,p);return abs(x)<1.25&&abs(y)<1.35}}:undefined
    // The pets come to where the viewer looks. Who is watched is in the picture anyway, and the others go their own ways.
    world.frame=pet||lens?undefined:{pets:!this.led&&!world.roaming,at:p=>{const [x,y]=project(this.view.matrix,p);return [x,y]},half,tall:half/aspect,yaw,rise:Math.tan(pitch)}
    Object.assign(world.effects.vfx,{right:this.view.right,up:this.view.up,eye:toward.map(v=>v/hypot(...toward))})
  }
  /** Position on the canvas, 0..1 from the top left, and the size of one world unit. */
  waterAt(world:World,u:number,v:number){return waterHit(world,this.view.matrix,u,v)}
  locate(p:Vec3){
    if(this.carrier)p=this.carrier(p)
    const [x,y]=project(this.view.matrix,p)
    return {x:x/2+.5,y:.5-y/2,unit:Math.hypot(this.view.matrix[0],this.view.matrix[4],this.view.matrix[8])/2/Math.max(.3,ahead(this.view.matrix,p))}
  }

  /** Where the land and all that stands on it are now, if not where the simulation says. */
  private carrier?:(p:Vec3)=>Vec3
  private seenFrom?:Float32Array
  private litFrom?:Float32Array
  /** Draw something as if it stood elsewhere: `to` is a matrix in front of the world. */
  private moved(to:Float32Array|undefined,draw:()=>void,lit=true){
    if(to){this.seenFrom=product(this.view.matrix,to);if(lit)this.litFrom=product(this.sun.matrix,to)}
    draw();this.seenFrom=this.litFrom=undefined
  }
  /** The matrix that takes a body along with the land below it. */
  private along(p:Vec3){if(!this.carrier)return;const q=this.carrier(p);return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,q[0]-p[0],q[1]-p[1],q[2]-p[2],1])}
  private lightUp(shader:Shader,time:number){
    const {shade,air,sun}=this.sky
    return shader.use().mat4('view',this.seenFrom??this.view.matrix).mat4('sunView',this.litFrom??this.sun.matrix).float('time',time)
      .vec3('shade',shade).vec3('air',air).vec3('sunlight',sun)
      .int('shadows',0).vec4('lights',this.lights).vec3('lightColors',this.lightColors)
  }
  private sky!:Sky
  private dusk=0
  private wind={x:0,z:0,mist:0}
  private gusts=new Float32Array(8)
  private tolls=new Float32Array(RINGS*4)
  private tollTones=new Float32Array(RINGS*3)
  private rift={place:new Float32Array(4),colors:new Float32Array(6)}
  private year?:Seasons
  /** Hand the ground to the GPU when it has changed. It keeps texture unit 3 to itself. */
  private dress(year:Seasons){
    const {gl}=this,{ground}=year
    this.year=year
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.soil)
    if(ground?.known&&(this.soilOf?.ground!==ground||this.soilOf.version!==ground.version)){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,ground.size,ground.size,0,gl.RGBA,gl.UNSIGNED_BYTE,ground.data)
      this.soilOf={ground,version:ground.version}
    }
    gl.activeTexture(gl.TEXTURE0)
  }
  /** The season for one shader. Animals and tools keep their own colours, so they get none. */
  glitter=true
  /** The disaster that is drawn now, which piece of the land, and whether it is the Valley in the mirror. */
  private omen?:World['cataclysm']
  private shard=-1
  private part(i:number){this.shard=i;for(const m of this.doom.land)m.only=i}
  private mirrored=false
  private kept?:Track[]
  private weathered(shader:Shader,crowns:number,plain=false){
    const {now,snow,ice,ground,bloom}=this.year!,ready=!plain&&!!ground?.known
    return this.doom.tell(shader,plain?undefined:this.omen,this.eye,this.shard,this.mirrored).float('grown',crowns).vec4('season',plain?[0,0,0,0]:[now.spring+bloom*now.spring,now.summer,now.autumn,now.winter]).vec4('frost',ready?[snow,ice,.5/ground!.reach,this.glitter?1:0]:[0,0,0,0]).float('crowns',crowns).int('ground',3).vec4('rift',plain?[0,0,0,0]:this.rift.place).vec3('riftTones',this.rift.colors)
  }
  /** What only the map needs: its small lamps, its mist and its water wheel. */
  private lightMap(shader:Shader,time:number){
    const {mist}=this.place!.region,{low,high}=this.sky,k=.12+1.25*this.dusk
    const {places,states,colors}=this.marks
    return this.turn(this.lightUp(shader,time),time).vec4('scars',places).vec4('scarStates',states).vec3('scarColors',colors).vec4('tolls',this.tolls).vec3('tollTones',this.tollTones).vec3('warm',[1.32*k,.92*k,.5*k]).vec3('haze',low.map((v,i)=>v+(high[i]-v)*.2)).vec2('depths',mist?.from??0,mist?.to??0).float('grain',(this.place!.region.grain??0)*Math.min(1,Math.max(.35,17/this.half)))
  }
  private turn(shader:Shader,time:number){
    shader.vec4('gusts',this.gusts).vec2('breeze',this.wind.x,this.wind.z).float('twilight',this.dusk)
    const {wheel}=this.place!.region
    return wheel?shader.vec4('wheel',[...wheel.hub,time*wheel.speed]).vec2('rim',Math.cos(wheel.yaw),-Math.sin(wheel.yaw)):shader
  }
  private marks={places:new Float32Array(SCARS*4),states:new Float32Array(SCARS*4),colors:new Float32Array(SCARS*3)}
  private uploads=new WeakMap<Float32Array,[Float32Array,Float32Array]>()
  /** Instances are written as eight numbers; the GPU reads them as two groups of four. */
  private upload(mesh:Mesh,data:Float32Array,count:number){
    let parts=this.uploads.get(data)
    if(!parts)this.uploads.set(data,parts=[new Float32Array(data.length/2),new Float32Array(data.length/2)])
    for(let i=0;i<count;i++)for(let k=0;k<4;k++){parts[0][i*4+k]=data[i*8+k];parts[1][i*4+k]=data[i*8+4+k]}
    if(this.carrier)for(let i=0;i<count;i++)parts[0].set(this.carrier([data[i*8],data[i*8+1],data[i*8+2]]),i*4)
    mesh.update(mesh===this.sparks?1:2,parts[0],count*4)
    mesh.update(mesh===this.sparks?2:3,parts[1],count*4)
  }

  /** Everything that a stopped time holds, in one order. The one who holds it is not among them. */
  private tracks(world:World):Track[]{
    const {effects}=world,lists=[world.divine.vfx,this.giant.ban,this.isles.ban,world.magic.vfx,world.relics.vfx,world.wilds.halo,world.wilds.vfx,world.auras.vfx,world.presence.vfx,world.terastal.vfx,world.feasts.vfx,world.haunts.vfx,world.bell.vfx,world.rift.vfx,effects.vfx]
    return [...lists.map(shapesTrack),...this.fauna.tracks(),
      {read:()=>{const n=effects.sparkCount*8,out=new Float32Array(n+1);out[0]=effects.sparkCount;out.set(effects.sparkData.subarray(0,n),1);return out},write:(a,b,share)=>{const from=share<.5?a:b;effects.sparkCount=from[0];effects.sparkData.set(from.subarray(1))}},
      ...world.creatures.filter(c=>c.id!==world.cataclysm?.lord).map((c):Track=>{
        const mixed=new Float32Array(0);let out=mixed
        return {read:()=>{const model=this.imported.get(c.model);return model?model.keep?.():Float32Array.from(c.rig.bones)},write:(a,b,share)=>{
          if(out.length!==a.length)out=new Float32Array(a.length)
          blend(a,b.length===a.length?b:a,share,out);const model=this.imported.get(c.model);if(model)model.wear?.(out,world.time);else c.rig.bones.set(out)}}
      })]
  }
  /** The disaster of this frame, once everything that it needs is ready. */
  private brew(world:World){
    const c=world.cataclysm,{doom}=this
    if(c!==this.omen||!c){this.omen=undefined;this.kept=undefined}
    if(!c){if(this.stirred){this.stirred=false;doom.rest()}return}
    this.stirred=true
    if(this.omen!==c&&doom.prepare(world,c))this.omen=c
    // A machine that cannot draw it keeps its island as it is.
    if(doom.lame){c.finish(world);world.cataclysm=undefined}
    this.carrier=c.moves&&this.omen?p=>c.shift(p):undefined
  }
  private stirred=false
  draw(world:World,width:number,height:number){
    const {gl}=this,{effects,time}=world
    this.carrier=undefined;this.brew(world)
    const {omen}=this,replay=omen?.replay
    if(replay!==undefined){this.kept??=this.tracks(world);this.doom.tape.play(time,this.kept)}
    this.vfx.move=this.fauna.move=this.carrier;this.fauna.fade=omen?.kind==='genesis'&&this.carrier?p=>smooth(.25,.9,omen.shaped(p[0],p[2])):undefined
    this.syncTower(world.tower)
    if(this.ruin.sync(world.ruin))this.lastShadow=-Infinity
    this.syncShrine(world.sanctuary)
    const raised=world.sanctuary?.progress(time,world.skies.still)??0
    this.wind=world.skies.wind
    this.enter(world.place);this.marks=world.scars;this.gusts=world.scars.gusts;this.tolls=world.bell.rings;this.tollTones=world.bell.tones;this.rift=world.rift;world.fauna.perches=this.perches
    // Retain both depth and its matching projection between low-rate shadow passes.
    const shadowDue=!this.shadowInterval||this.shadowFocus!==this.focus||this.shadowPlace!==world.place||
      time<this.lastShadow||time-this.lastShadow>=this.shadowInterval
    if(shadowDue){this.lastShadow=time;this.shadowFocus=this.focus;this.shadowPlace=world.place}
    this.aim(world,width,height,shadowDue)
    this.dress(world.seasons)
    const {sea,whirl,ripples=0}=world.place.region,{skies}=world,weather=world.rift.over(world.feasts.over(world.seasons.tone(skies.over(world.place.sky(time))),time)),{colossus}=world,sky=this.sky=colossus?.tint(world.sign?.tint(weather)??world.ruin?.tint(weather)??weather)??world.cataclysm?.tint(weather)??world.ruin?.tint(weather)??world.sign?.tint(weather)??weather,dusk=this.dusk=Math.max(skies.dim(world.place.dusk(time)),.8*(colossus?.shade??0),world.cataclysm?.shade??0,world.ruin?.shade??0,world.sign?.shade??0)
    if(world.place.region.cycle){
      // Lamps are pale by day.
      const k=.3+.7*dusk
      world.place.lamps.slice(0,LIGHTS-1).forEach(({color},i)=>this.lightColors.set(color.map(v=>v*k),i*3))
    }
    this.pets.fill(0)
    if(this.through&&!this.view.deep)world.creatures.slice(0,PETS).forEach((c,i)=>{
      const {center,across,tall}=c.frame
      this.pets.set([...center,Math.max(tall,across*.8)*.5],i*4)
      this.feet[i]=center[1]-tall*.5
    })
    const island=this.focus<0,star=world.creatures[this.focus],{morph}=world
    // A close-up shows its own pet, what it does, and the partner it is joining.
    const seen=(c:World['creatures'][number])=>c.veil<=.97&&(island||c===star||(!!morph&&morph.pet===star&&morph.host===c))
    const show=island||!!star&&(star.hold||!!star.aura||world.social.spells.some(s=>s.owner===star.id))
    this.room+=((star?.hold?1.9:star?.aura||star&&show?1.35:1)-this.room)*(island?1:.07)
    this.frame.resize(width,height)
    const moving=effects.light
    this.lights.set(moving?[...moving.at,moving.radius]:[0,0,0,0],(LIGHTS-1)*4)
    this.lightColors.set(moving?.color??[0,0,0],(LIGHTS-1)*3)

    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true)
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
    if(shadowDue){this.shadows.bind();gl.clear(gl.DEPTH_BUFFER_BIT)}
    if(island){
      this.fauna.hollow=this.hollow
      if(replay===undefined)this.fauna.gather(world)
      if(shadowDue){
        const cast=(shader:Shader)=>{
          this.turn(this.doom.tell(shader.use(),omen,this.eye,this.shard).mat4('view',this.litFrom??this.sun.matrix).float('time',time),time)
          shader.float('grown',0);this.island.draw();shader.float('grown',1);this.props.draw()
        }
        if(omen?.pieces)omen.pieces.forEach((m,i)=>this.moved(m,()=>{this.part(i);cast(this.cutShadow)}))
        else cast(this.solidShadow)
        this.part(-1)
        this.drawShrine(this.solidShadow,raised);if(this.tower)this.drawTower(this.monumentShadow.use().mat4('view',this.sun.matrix));this.ruin.draw(shader=>shader.use().mat4('view',this.sun.matrix).float('time',time),true);this.fauna.draw(this.littleShadow.use().mat4('view',this.sun.matrix))
      }
    }
    world.creatures.forEach(c=>{
      if(!seen(c))return
      const model=this.imported.get(c.model)
      const along=this.along(c.origin),cast=along?product(this.sun.matrix,along):this.sun.matrix,held=replay!==undefined&&c.id!==omen!.lord
      if(model){
        if(!held)model.update(c,time+c.ahead,world.overdrive.power(c.id))
        // The rider sits on the back as it moves now, softly, so a stride does not shake the view.
        const back=c.rein&&!held&&model.back?.()
        if(back){
          const u=back[0]-c.origin[0],w=back[2]-c.origin[2],s=Math.sin(c.yaw),o=Math.cos(c.yaw),seat:Vec3=[u*o-w*s,back[1]-c.origin[1],u*s+w*o]
          c.seat=c.seat?c.seat.map((v,i)=>v+(seat[i]-v)*.4) as Vec3:seat
        }
        if(!shadowDue)return
        model.depth.use().mat4('view',cast)
        model.draw(true)
      }else{
        if(!shadowDue)return
        this.petShadow.use().mat4('view',cast).mat4('bones',c.rig.bones)
        this.bodies.get(c.species.name)?.draw()
      }
    })

    this.frame.bind();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.bindTexture(gl.TEXTURE_2D,this.shadows.depth)
    if(island){
      const soil=()=>{this.weathered(this.lightMap(this.solid,time),0);this.island.draw()}
      const scenery=()=>{this.weathered(this.lightMap(this.land,time),1).vec3('eye',this.eye).vec4('pets',this.pets).floats('feet',this.feet);this.props.draw()}
      const water=()=>{this.weathered(this.lightMap(this.water,time),0).vec3('reflectedSky',sky.high).vec3('look',this.eye).float('ripples',ripples).vec3('deep',sea.deep).vec3('shallow',sea.shallow).vec3('foam',sea.foam).vec3('whirl',whirl??[0,0,0]);this.pond.draw()}
      if(omen?.pieces)omen.pieces.forEach((m,i)=>this.moved(m,()=>{
        this.part(i);soil();this.shard=-2;this.weathered(this.lightMap(this.solid,time),0);this.doom.walls[i]?.draw();this.shard=i;scenery();water();this.part(-1)
      }))
      else soil()
      if(this.tower)this.drawTower(this.weathered(this.lightMap(this.monument,time),0,true))
      this.ruin.draw(shader=>this.weathered(this.lightMap(shader,time),0,true))
      this.giant.draw(world,world.place.region.gen===VALLEY,sky,height,this.film?undefined:this.yaw,time,shader=>this.lightMap(shader,time),colossus?0:omen?.lone??world.ruin?.lone??world.sign?.lone??0)
      this.isles.draw(world,world.place.region.gen===VALLEY,sky,height,this.view.deep?undefined:this.yaw,this.pitch,time,shader=>this.lightUp(shader,time).vec3('haze',sky.low),Math.max(omen?.lone??0,.8*(world.ruin?.lone??world.sign?.lone??0)))
      if(this.shrine){this.drawShrine(this.weathered(this.solid.use(),0,true),raised)}
      this.fauna.draw(this.weathered(this.lightMap(this.little,time),0,true))
      if(!omen?.pieces){scenery();water()}
      if(omen&&omen.mirrored>.01){
        // The other Valley is this one in a mirror that hangs in the sky, high above when it opens and close when it has come.
        const {up}=this.view,lens=!!this.view.deep,far=lens?26+30*(1-omen.near):world.place.framing(this.pitch,this.aspect).top+2.5+46*(1-omen.near)
        omen.brink=far;this.mirrored=true
        this.moved(mirrorAt(lens?[0,1,0]:up,far),()=>{soil();scenery();water()},false)
        this.mirrored=false
      }
    }
    world.creatures.forEach(c=>{
      if(!seen(c))return
      const model=this.imported.get(c.model),along=this.along(c.origin)
      if(along){this.seenFrom=product(this.view.matrix,along);this.litFrom=product(this.sun.matrix,along)}
      if(model){
        this.lightUp(model.lit,time).vec4('aura',world.auras.rim(c.id,c.species.name)).vec3('eye',this.eye).float('pulse',c.rig.pulse).float('flash',Math.min(1,c.flash)*.46).vec4('tera',world.terastal.skin(c.id)).vec4('glow',shine(c))
        model.draw(false);this.seenFrom=this.litFrom=undefined
        return
      }
      this.lightUp(this.pet,time).vec4('aura',world.auras.rim(c.id,c.species.name)).vec4('glow',shine(c)).float('aquatic',c.species.id==='groudon'?0:c.species.id==='kyogre'?1:-1).vec3('eye',this.eye).mat4('bones',c.rig.bones).float('pulse',c.rig.pulse).float('flash',Math.min(1,c.flash)*.46)
      this.bodies.get(c.species.name)?.draw();this.seenFrom=this.litFrom=undefined
    })
    if(island&&omen){this.doom.flood(omen,world,shader=>this.lightUp(shader,time),this.eye,sky.low,sky.high);this.doom.clouds(omen,this.view.matrix,this.eye,sky.low,sky.high,sky.sun)}
    if(island){this.fauna.drawGhosts(this.view.matrix,this.eye.map(v=>v/Math.hypot(...this.eye)) as Vec3,time,dusk,world.seasons.snow);this.vfx.draw(world.divine.vfx,this.view.matrix);this.vfx.draw(this.giant.ban,this.view.matrix);this.vfx.draw(this.isles.ban,this.view.matrix);for(const site of [world.colossus,world.tower,world.ruin,world.sign,world.afterglow])if(site){this.vfx.draw(site.back,this.view.matrix);this.vfx.draw(site.vfx,this.view.matrix)}this.vfx.draw(world.magic.vfx,this.view.matrix);this.vfx.draw(world.relics.vfx,this.view.matrix);if(!this.eco){this.vfx.draw(world.wilds.halo,this.view.matrix);this.vfx.draw(world.wilds.vfx,this.view.matrix);this.vfx.draw(world.auras.vfx,this.view.matrix);this.vfx.draw(world.presence.vfx,this.view.matrix)}this.vfx.draw(world.terastal.vfx,this.view.matrix);this.vfx.draw(world.feasts.vfx,this.view.matrix);this.vfx.draw(world.haunts.vfx,this.view.matrix);this.vfx.draw(world.bell.vfx,this.view.matrix);this.vfx.draw(world.rift.vfx,this.view.matrix)
      if(omen){const {move}=this.vfx;this.vfx.move=undefined;this.vfx.draw(omen.hours,this.view.matrix);this.vfx.draw(omen.vfx,this.view.matrix);this.vfx.move=move}}
    if(show)this.vfx.draw(effects.vfx,this.view.matrix)
    if(show&&effects.sparkCount){
      const count=this.eco?Math.min(this.background?48:128,effects.sparkCount):effects.sparkCount
      this.upload(this.sparks,effects.sparkData,count)
      gl.enable(gl.BLEND);// The core covers what is behind it, so moves stay readable over bright grass; the halo adds light.
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
      this.spark.use().mat4('view',this.view.matrix).vec3('right',this.view.right).vec3('up',this.view.up)
      this.sparks.draw(count)
      gl.disable(gl.BLEND);gl.depthMask(true)
    }

    if(island){
      const {now,flakes}=world.seasons,light=.62+.38*(1-dusk)
      // Around the traveller it falls on all sides, however the head is turned.
      const near=!!this.film?.lens&&this.film.lens>.1,box=[near?11:this.half,near?1:height/width,near?.8:this.pitch] as const
      this.rain.draw(skies.falling,this.view,this.target,...box,width,time)
      if(!this.eco)this.drift.draw([flakes,now.spring*.8,now.autumn*.9,now.summer*.5],this.view,this.target,...box,width,time,light)
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.disable(gl.DEPTH_TEST)
    gl.bindTexture(gl.TEXTURE_2D,this.frame.color!)
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.frame.depth)
    // Blend the ritual over the current weather, without replacing the festival or season.
    const shrine=this.shrine?.site,dawn=shrine?.dawn
    const blessing=shrine&&island?shrine.blessing(time)*raised:0
    const halo=island?raised*.32+blessing*.68:0
    const song=shrine?.chorus.song.key
    const warp=blessing&&song==='rift'&&!world.skies.still&&!this.view.deep?this.locate(crown):undefined
    const storm=song==='tempest'&&shrine&&!world.skies.still?blessing*(1-smooth(8,15,shrine.age(time))):0
    const rebirth=song==='spring'?blessing:0
    this.screen.use().int('colors',0).int('depths',1).vec2('texel',1/width,1/height).float('time',time).float('aspect',width/height).vec2('edge',...this.edge).vec2('deep',this.view.near??0,this.view.deep??1).vec4('gaze',[this.yaw,this.pitch,this.film?.lens??1,(this.film?.lens??1)*height/width])
      .vec3('resonance',warp?[warp.x,1-warp.y,blessing]:[0,0,0])
      .vec3('low',halo?mix(sky.low,dawn?[1,.71,.38]:[.35,.23,.61],halo):sky.low)
      .vec3('high',halo?mix(sky.high,dawn?[.46,.16,.32]:[.028,.038,.16],halo):sky.high)
      .vec3('cloudy',halo?mix(sky.cloud,dawn?[1,.82,.59]:[.36,.24,.65],halo):sky.cloud)
      .float('stars',Math.max(sky.stars,halo*(dawn?.4:2.8)))
      .vec3('storm',sky.swirl??sky.high).float('swirl',sky.swirl?1:storm).float('rainbow',Math.max(skies.now.rainbow,rebirth,song==='tempest'?blessing-storm:0,skies.overcast?0:world.wayside.clearing.rainbow*(1-dusk))*(1-(colossus?.shade??0))).float('aurora',Math.max(world.feasts.aurora,world.skies.still?0:blessing*(song==='lanterns'?1:.36)))
      .vec4('weather',[world.feasts.eclipse,world.feasts.blood,Math.max(skies.now.gloom,storm),Math.max(this.wind.mist*.54,world.feasts.clouds)])
    this.screen.vec4('fate',world.sign?.sky(world)??[0,0,0,0]).vec4('fateAt',world.sign?.place??[.5,.8,1,0])
    const lord=omen&&world.find(omen.lord),face=lord&&this.locate(lord.center)
    this.screen.vec4('omen',omen?omen.omen:[0,0,0,0]).vec4('lord',omen?.kind==='genesis'?[0,0,0,omen.light]:face?[face.x,1-face.y,face.unit*Math.max(lord!.height,lord!.length*.8)*width/height*.6,0]:[.5,.5,0,0])
    this.quad.draw()
    // The same textures are render targets next frame.
    gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
    if(omen?.kind==='time'){
      this.kept??=this.tracks(world)
      if(omen.recording)this.doom.tape.keep(time,this.kept,KEPT)
      else if(omen.frozen&&omen.replay===0&&!omen.sealed){omen.sealed=true;this.doom.tape.seal(time,this.kept)}
    }
  }
}
