import {COSMIC,ORIGIN,SPECIES} from './creatures'
import {views} from './models'
import {markings} from './markings'
import {Mesh,Shader,Target,orthographic,project,type GL,type Vec3} from './gl'
import {Builder} from './geometry'
import type {Place,Sky} from './place'
import {OPENING} from './place'
import type {Shot} from './director'
import {petVertex} from './rig'
import {MAX_SPARKS} from './effects'
import {VfxPainter} from './vfx'
import type {World,Creature} from './world'
import {RainPainter} from './rain'

export interface WorldModel{
  lit:Shader;depth:Shader;triangles:number;clips:number
  update(c:Creature,time:number):void
  draw(shadow:boolean):void
  dispose():void
}

/** Half the depth covered by both cameras, in world units. */
const RANGE=90,LIGHTS=5,SHADOW=2048,PETS=8
const SUN:Vec3=[-.52,.74,.43]

const place=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;
uniform mat4 view;uniform float time;uniform vec4 wheel;uniform vec2 rim;
void place(out vec3 p,out vec3 n){
  // Slot 255 marks the water wheel, which turns around its hub.
  if(slot>254.5){
    float c=cos(wheel.w),s=sin(wheel.w);vec3 d=position-wheel.xyz,side=vec3(rim.x,0.,rim.y);
    float u=dot(d,side),v=dot(normal.xyz,side);
    p=wheel.xyz+d-side*u-vec3(0.,d.y,0.)+side*(u*c-d.y*s)+vec3(0.,u*s+d.y*c,0.);
    n=normal.xyz-side*v-vec3(0.,normal.y,0.)+side*(v*c-normal.y*s)+vec3(0.,v*s+normal.y*c,0.);
    return;
  }
  float sway=slot/255.*.16;
  p=position+vec3(sin(time*1.3+position.x*.6+position.z*.4),0.,cos(time*1.1+position.z*.7))*sway;n=normal.xyz;
}`
const solidVertex=place+`
out vec3 world;out vec3 facing;out vec4 tint;out float near;out float leafy;
void main(){place(world,facing);tint=color;near=max(normal.w,0.);leafy=slot>49.5&&slot<119.5?1.:0.;gl_Position=view*vec4(world,1.);}`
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
const solidFragment=lighting+scenic+`
in vec3 world;in vec3 facing;in vec4 tint;out vec4 result;
void main(){vec3 base=speck(tint.rgb,world,tint.a);result=veiled(mix(lit(base,world,normalize(facing),false),tint.rgb*1.12,tint.a),base*(1.-tint.a),world);}`
/** If `through` is on, scenery between the camera and a pet dissolves. */
const sceneryFragment=lighting+scenic+`
in vec3 world;in vec3 facing;in vec4 tint;uniform vec3 eye;uniform vec4 pets[${PETS}];uniform float feet[${PETS}];out vec4 result;
void main(){
  for(int i=0;i<${PETS};i++){
    vec3 d=world-pets[i].xyz;float along=dot(d,eye),r=pets[i].w;
    if(r<=0.||along<r*.7||world.y<feet[i]+.5)continue;
    float side=length(d-eye*along)/r;
    ivec2 q=ivec2(gl_FragCoord.xy)&3;
    float grid=(float((q.x*2+q.y*3)&3)+.5+2.*float((q.x>>1)^(q.y>>1)&1))/6.;
    if(smoothstep(1.25,.85,side)*.97>grid)discard;
  }
  vec3 base=speck(tint.rgb,world,tint.a);
  result=veiled(mix(lit(base,world,normalize(facing),false),tint.rgb*1.12,tint.a),base*(1.-tint.a),world);
}`
const petFragment=markings+lighting+`
in vec3 world,facing;in vec4 tint;uniform float flash;uniform vec4 glow;uniform vec3 eye;out vec4 result;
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
  result=vec4(mix(mix(base,vec3(1.),flash),glow.rgb,glow.a),1.);
}`
const shadowFragment='void main(){}'
const waterFragment=lighting+scenic+`
in vec3 world;in vec3 facing;in vec4 tint;uniform float time,ripples;uniform vec3 deep,shallow,foam,whirl;out vec4 result;
float wave(vec2 p){return sin(p.x*2.1+time*.9)+sin(p.y*2.7-time*1.1)+sin((p.x+p.y)*1.7+time*.6);}
void main(){
  float lava=step(.5,tint.r),falling=step(.5,tint.b),w=wave(world.xz*1.1)+.6*wave(world.zx*.37+3.);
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
  c=lit(c,world,vec3(0.,1.,0.),false);
  c+=vec3(.42,.5,.5)*smoothstep(3.1,3.4,w);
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
  float heat=wave(world.xz*.7+vec2(time*.12,-time*.09))+.7*sin(world.y*2.+time*2.5)*falling;
  vec3 melt=mix(vec3(.42,.07,.05),vec3(1.,.4,.09),smoothstep(-1.1,.5,heat));
  melt=mix(melt,vec3(1.,.83,.36),smoothstep(1.1,2.1,heat));
  result=veiled(mix(c,melt,lava),c*.8,world);
}`
const sparkVertex=`
in vec2 corner;in vec4 spot;in vec4 glow;uniform mat4 view;uniform vec3 right;uniform vec3 up;out vec2 at;out vec4 tint;
void main(){at=corner;tint=glow;gl_Position=view*vec4(spot.xyz+(right*corner.x+up*corner.y)*spot.w,1.);}`
const sparkFragment=`
in vec2 at;in vec4 tint;out vec4 result;
void main(){float r=length(at);if(r>1.)discard;float soft=1.-r,core=step(.5,soft);result=vec4(tint.rgb*tint.a*(soft*soft*.7+core*.6),core*tint.a*.8);}`
const screenVertex='in vec2 corner;out vec2 uv;void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}'
/** Sky where nothing was drawn, and dark outlines where depth drops away behind an edge. */
const screenFragment=`
in vec2 uv;uniform sampler2D colors;uniform sampler2D depths;uniform vec2 texel,edge;uniform float time,aspect,stars,swirl,rainbow;
uniform vec3 low,high,cloudy,storm;out vec4 result;
float random(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){
  float d=texture(depths,uv).r;vec4 drawn=texture(colors,uv);vec3 c=drawn.rgb;
  if(d>=1.){
    vec3 sky=mix(low,high,smoothstep(0.,1.,uv.y));
    float cloud=sin(uv.x*aspect*5.+time*.05)+sin(uv.x*aspect*11.-time*.07+uv.y*3.);
    sky=mix(sky,cloudy,.42*smoothstep(.02,0.,uv.y-.13-cloud*.022)+.26*smoothstep(.02,0.,uv.y-.24-cloud*.03));
    sky=mix(sky,cloudy,.22*smoothstep(.03,0.,abs(uv.y-.78-cloud*.02)-.018-.012*sin(uv.x*aspect*7.+time*.04)));
    if(swirl>0.){
      vec2 v=(uv-vec2(.5,.9))*vec2(aspect,1.8);float l=length(v),arm=sin(atan(v.y,v.x)*3.-9.*log(l+.05)-time*.5);
      sky=mix(sky,storm,swirl*smoothstep(.75,.05,l)*(.25+.6*smoothstep(-.1,.7,arm)));
      sky=mix(sky,vec3(1.),swirl*.7*smoothstep(.13,.02,l));
    }
    if(rainbow>0.){
      float h=(length((uv-vec2(.5,-.32))*vec2(min(aspect,1.25)/1.25,1.))-1.03)/.13;
      vec3 bow=clamp(abs(mod((1.-h)*4.6+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
      sky=mix(sky,bow*.55+.45,.5*rainbow*smoothstep(0.,.22,h)*smoothstep(1.,.78,h));
    }
    vec2 cell=floor(uv/texel/5.);float star=random(cell);
    if(star>1.-.0055*stars&&uv.y>.3&&mod(floor(uv.x/texel.x),5.)==2.&&mod(floor(uv.y/texel.y),5.)==2.)sky+=.32+.22*sin(time*1.5+star*4000.);
    result=vec4(sky+c,1.);return;
  }
  float drop=0.;
  for(int i=0;i<4;i++){vec2 o=vec2(i<2?i*2-1:0,i<2?0:i*2-5)*texel;drop=max(drop,min(texture(depths,uv+o).r,1.)-d);}
  c*=1.-.42*smoothstep(edge.x,edge.y,drop)*drawn.a;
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
  /** Whether scenery in front of a pet dissolves around it. */
  through=false
  /** How far the close-up steps back, so a transformation fits. */
  private room=1
  /** Half the width of the picture and its middle, in world units. */
  half=0
  private target:Vec3=[0,0,0]
  /** While the island is filmed this decides what is shown, not `spot` and `zoom`. */
  film?:Shot
  /** How much of the picture the card of a pet covers, 0..1 from below and from the left. A close-up keeps clear of it. */
  readonly cover={low:0,side:0}
  private clear={low:0,side:0}
  /** Seconds left in which the camera settles gently after the viewer takes it over. */
  private soft=0
  private seen=0
  private world?:World
  inspect(index:number,region=this.world?.place.region){
    this.focus=index
    if(index>=0){this.home??={zoom:this.zoom,yaw:this.yaw,pitch:this.pitch};this.zoom=1}
    else if(this.home){Object.assign(this,this.home);this.home=undefined;return}
    else{this.zoom=1;this.spot=[0,0]}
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
    for(const model of this.imported.values())model.dispose()
    this.imported.clear()
  }
  private solid:Shader
  private pet:Shader
  private solidShadow:Shader
  private petShadow:Shader
  private water:Shader
  private spark:Shader
  private vfx:VfxPainter
  private screen:Shader
  private land:Shader
  private rain:RainPainter
  private place?:Place
  private island!:Mesh
  private props!:Mesh
  private pond!:Mesh
  private mapTriangles=0
  private bodies:Map<string,Mesh>
  private sparks:Mesh
  private quad:Mesh
  private shadows:Target
  private frame:Target
  private sun=orthographic(SUN,[0,0,0],30,30,RANGE)
  private view=this.sun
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
    this.solidShadow=new Shader(gl,solidVertex,shadowFragment,names)
    this.petShadow=new Shader(gl,petVertex,shadowFragment,names)
    this.water=new Shader(gl,solidVertex,waterFragment,names)
    this.spark=new Shader(gl,sparkVertex,sparkFragment,['corner','spot','glow'])
    this.screen=new Shader(gl,screenVertex,screenFragment,['corner'])
    let triangles=0
    const mesh=(b:Builder)=>{triangles+=b.triangles;const {count,attributes,indices}=b.attributes();return new Mesh(gl,count,attributes,indices)}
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
    this.rain=new RainPainter(gl)
    this.shadows=new Target(gl,false)
    this.shadows.resize(SHADOW,SHADOW)
    this.frame=new Target(gl,true)
  }

  /** Swap the map. Only one is kept on the GPU. */
  private enter(place:Place){
    if(place===this.place)return
    this.place=place
    this.island?.dispose();this.props?.dispose();this.pond?.dispose()
    this.mapTriangles=0
    const mesh=(b:Builder)=>{this.mapTriangles+=b.triangles;const {count,attributes,indices}=b.attributes();return new Mesh(this.gl,count,attributes,indices)}
    const {land,props}=place.build()
    this.island=mesh(land);this.props=mesh(props)
    this.pond=mesh(place.buildLiquid())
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
    const {sin,cos,max,hypot}=Math,u=x*this.goal*2,v=y*this.goal*2/this.aspect/max(.35,sin(this.pitch))
    const px=this.spot[0]+cos(this.yaw)*u+sin(this.yaw)*v,pz=this.spot[1]-sin(this.yaw)*u+cos(this.yaw)*v,k=Math.min(1,this.world.place.radius/(hypot(px,pz)||1))
    this.spot=[px*k,pz*k]
  }
  /** Go into the picture, or back out of it with a negative step. From afar the middle of the picture comes closer;
      near the ground the camera travels on over the map, the way it looks. The angles stay. */
  approach(step:number){
    if(this.focus>=0||!this.world)return this.zoomBy(Math.exp(step))
    const t=Math.min(1,Math.max(0,Math.log(this.zoom)/Math.log(Math.max(1.01,this.near)))),low=t*t*(3-2*t)
    this.zoomBy(Math.exp(step>0?step*(1-low):step))
    const far=step*low*this.goal*1.1,x=this.spot[0]-Math.sin(this.yaw)*far,z=this.spot[1]-Math.cos(this.yaw)*far
    const k=Math.min(1,this.world.place.radius/(Math.hypot(x,z)||1))
    this.spot=[x*k,z*k]
  }
  /** Limits of the zoom, the width it is heading for, and the shape of the picture. */
  private near=12
  private wide=.4
  private goal=20
  private aspect=1

  /** What the camera shows from its place over the map. */
  private stand(world:World){
    const {yaw,pitch,aspect}=this,{sin,cos,max,min}=Math
    const up:Vec3=[-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)],{top,bottom,all,fit}=world.place.framing(pitch,aspect)
    this.wide=fit/all;this.near=max(1,fit/3.2);this.zoom=min(this.near,max(this.wide,this.zoom))
    const half=this.goal=fit/this.zoom,rise=(top+bottom)/2*min(1,half/fit),[x,z]=this.spot
    return {half,rise,fit,goal:[x+up[0]*rise,up[1]*rise,z+up[2]*rise] as Vec3}
  }
  /** The picture on screen now, as the start of a film. */
  get shot():Shot{return {at:[...this.target],half:this.half,yaw:this.yaw,pitch:this.pitch}}
  /** The picture of a view of the map. */
  shotOf(view:{zoom:number;yaw:number;pitch:number;spot:[number,number]}):Shot|undefined{
    if(!this.world)return
    const {zoom,yaw,pitch,spot}=this
    Object.assign(this,view)
    const {half,goal}=this.stand(this.world)
    Object.assign(this,{zoom,yaw,pitch,spot})
    return {at:goal,half,yaw:view.yaw,pitch:view.pitch}
  }
  /** The film ends and the viewer has the camera, right where it is. */
  takeOver(){
    const {film,world}=this
    if(!film||!world)return
    this.film=undefined
    const {sin,cos,hypot,min}=Math,{yaw,pitch}=this,[x,y,z]=film.at
    this.spot=[0,0];this.zoom=1
    this.zoom=this.stand(world).fit/film.half
    // Go along the line of sight to the height that belongs to a view of the map. The picture stays the same.
    const {goal}=this.stand(world),far=(y-goal[1])/sin(pitch),u=x-sin(yaw)*cos(pitch)*far-goal[0],v=z-cos(yaw)*cos(pitch)*far-goal[2],k=min(1,world.place.radius/(hypot(u,v)||1))
    this.spot=[u*k,v*k]
    this.target=[u+goal[0],goal[1],v+goal[2]];this.soft=1.5
  }

  private aim(world:World,width:number,height:number){
    if(this.film){this.yaw=this.film.yaw;this.pitch=this.film.pitch}
    const pet=world.creatures[this.focus],aspect=this.aspect=width/height,pitch=this.pitch,{sin,cos,max,min,hypot,exp}=Math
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
        const dt=this.seen<0?9:min(.1,max(0,world.time-this.seen)),ease=1-exp(-dt*(this.soft>0?3.5:16))
        this.soft-=dt
        this.half+=(half-this.half)*ease
        this.target=this.target.map((c,i)=>c+(goal[i]-c)*ease) as Vec3
      }
      this.world=world
      this.seen=world.time
    }
    const {half,target}=this,pixel=half*2/width,step=max(.44,2.4*pixel/Math.tan(max(.2,pitch)))/(RANGE*2)
    this.edge=[step,step*1.6]
    this.view=orthographic(toward,target,half,half/aspect,RANGE)
    // The shadow map covers what is on screen and moves in whole texels, so edges do not crawl.
    const reach=pet?half*1.7:min(place.radius*1.25,max(half,half/aspect/max(.4,sin(pitch)))*1.2+5),size=reach*2/SHADOW
    const base=orthographic(SUN,[0,0,0],1,1,RANGE),snap=(axis:Vec3)=>Math.round((axis[0]*target[0]+axis[1]*target[1]+axis[2]*target[2])/size)*size
    const a=snap(base.right),b=snap(base.up)
    this.sun=orthographic(SUN,[0,1,2].map(i=>base.right[i]*a+base.up[i]*b) as Vec3,reach,reach,RANGE)
    Object.assign(world.effects.view,{x:target[0],z:target[2],half})
    Object.assign(world.effects.vfx,{right:this.view.right,up:this.view.up,eye:toward.map(v=>v/hypot(...toward))})
  }
  /** Position on the canvas, 0..1 from the top left, and the size of one world unit. */
  locate(p:Vec3){
    const [x,y]=project(this.view.matrix,p)
    return {x:x/2+.5,y:.5-y/2,unit:Math.hypot(this.view.matrix[0],this.view.matrix[4],this.view.matrix[8])/2}
  }

  private lightUp(shader:Shader,time:number){
    const {shade,air,sun}=this.sky
    return shader.use().mat4('view',this.view.matrix).mat4('sunView',this.sun.matrix).float('time',time)
      .vec3('shade',shade).vec3('air',air).vec3('sunlight',sun)
      .int('shadows',0).vec4('lights',this.lights).vec3('lightColors',this.lightColors)
  }
  private sky!:Sky
  private dusk=0
  /** What only the map needs: its small lamps, its mist and its water wheel. */
  private lightMap(shader:Shader,time:number){
    const {mist}=this.place!.region,{low,high}=this.sky,k=.12+1.25*this.dusk
    return this.turn(this.lightUp(shader,time),time).vec3('warm',[1.32*k,.92*k,.5*k]).vec3('haze',low.map((v,i)=>v+(high[i]-v)*.2)).vec2('depths',mist?.from??0,mist?.to??0).float('grain',(this.place!.region.grain??0)*Math.min(1,Math.max(.35,17/this.half)))
  }
  private turn(shader:Shader,time:number){
    const {wheel}=this.place!.region
    return wheel?shader.vec4('wheel',[...wheel.hub,time*wheel.speed]).vec2('rim',Math.cos(wheel.yaw),-Math.sin(wheel.yaw)):shader
  }
  private uploads=new Map<Float32Array,[Float32Array,Float32Array]>()
  /** Instances are written as eight numbers; the GPU reads them as two groups of four. */
  private upload(mesh:Mesh,data:Float32Array,count:number){
    let parts=this.uploads.get(data)
    if(!parts)this.uploads.set(data,parts=[new Float32Array(data.length/2),new Float32Array(data.length/2)])
    for(let i=0;i<count;i++)for(let k=0;k<4;k++){parts[0][i*4+k]=data[i*8+k];parts[1][i*4+k]=data[i*8+4+k]}
    mesh.update(mesh===this.sparks?1:2,parts[0],count*4)
    mesh.update(mesh===this.sparks?2:3,parts[1],count*4)
  }

  draw(world:World,width:number,height:number){
    const {gl}=this,{effects,time}=world
    this.enter(world.place)
    this.aim(world,width,height)
    const {sea,whirl,ripples=0}=world.place.region,{skies}=world,sky=this.sky=skies.over(world.place.sky(time)),dusk=this.dusk=skies.dim(world.place.dusk(time))
    if(world.place.region.cycle){
      // Lamps are pale by day.
      const k=.3+.7*dusk
      world.place.lamps.slice(0,LIGHTS-1).forEach(({color},i)=>this.lightColors.set(color.map(v=>v*k),i*3))
    }
    this.pets.fill(0)
    if(this.through)world.creatures.slice(0,PETS).forEach((c,i)=>{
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
    this.shadows.bind();gl.clear(gl.DEPTH_BUFFER_BIT)
    if(island){this.turn(this.solidShadow.use().mat4('view',this.sun.matrix).float('time',time),time);this.island.draw();this.props.draw()}
    world.creatures.forEach(c=>{
      if(!seen(c))return
      const model=this.imported.get(c.model)
      if(model){
        model.update(c,time)
        model.depth.use().mat4('view',this.sun.matrix)
        model.draw(true)
      }else{
        this.petShadow.use().mat4('view',this.sun.matrix).mat4('bones',c.rig.bones)
        this.bodies.get(c.species.name)?.draw()
      }
    })

    this.frame.bind();gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.bindTexture(gl.TEXTURE_2D,this.shadows.depth)
    if(island){
      this.lightMap(this.solid,time);this.island.draw()
      this.lightMap(this.land,time).vec3('eye',this.eye).vec4('pets',this.pets).floats('feet',this.feet)
      this.props.draw()
      this.lightMap(this.water,time).float('ripples',ripples).vec3('deep',sea.deep).vec3('shallow',sea.shallow).vec3('foam',sea.foam).vec3('whirl',whirl??[0,0,0])
      this.pond.draw()
    }
    world.creatures.forEach(c=>{
      if(!seen(c))return
      const model=this.imported.get(c.model)
      if(model){
        this.lightUp(model.lit,time).float('pulse',c.rig.pulse).float('flash',c.flash*.55).vec4('glow',[...c.glowColor.map(v=>v*.4+.6),c.glow])
        model.draw(false)
        return
      }
      this.lightUp(this.pet,time).vec4('glow',[...c.glowColor.map(v=>v*.4+.6),c.glow]).float('aquatic',c.species.id==='groudon'?0:c.species.id==='kyogre'?1:-1).vec3('eye',this.eye).mat4('bones',c.rig.bones).float('pulse',c.rig.pulse).float('flash',c.flash*.55)
      this.bodies.get(c.species.name)?.draw()
    })
    if(show)this.vfx.draw(effects.vfx,this.view.matrix)
    if(show&&effects.sparkCount){
      this.upload(this.sparks,effects.sparkData,effects.sparkCount)
      gl.enable(gl.BLEND);// The core covers what is behind it, so moves stay readable over bright grass; the halo adds light.
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
      this.spark.use().mat4('view',this.view.matrix).vec3('right',this.view.right).vec3('up',this.view.up)
      this.sparks.draw(effects.sparkCount)
      gl.disable(gl.BLEND);gl.depthMask(true)
    }

    if(island)this.rain.draw(skies.now.rain,this.view,this.target,this.half,width,time)

    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.disable(gl.DEPTH_TEST)
    gl.bindTexture(gl.TEXTURE_2D,this.frame.color!)
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.frame.depth)
    this.screen.use().int('colors',0).int('depths',1).vec2('texel',1/width,1/height).float('time',time).float('aspect',width/height).vec2('edge',...this.edge)
      .vec3('low',sky.low).vec3('high',sky.high).vec3('cloudy',sky.cloud).float('stars',sky.stars)
      .vec3('storm',sky.swirl??sky.high).float('swirl',sky.swirl?1:0).float('rainbow',skies.now.rainbow)
    this.quad.draw()
    // The same textures are render targets next frame.
    gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
  }
}
