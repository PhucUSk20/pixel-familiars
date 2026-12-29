import {HIGH,PIECES,type Cataclysm} from './cataclysm'
import {Builder,hex} from './geometry'
import {Mesh,Shader,type GL,type Vec3} from './gl'
import {LEVEL,type Place} from './place'
import type {Vfx} from './vfx'
import type {World} from './world'

const {sin,cos,PI,max,min,floor,hypot,ceil}=Math
/** The texture unit of the chart of the land: height, distance to the rim, and two numbers of the disaster. */
const UNIT=6,SIZE=512

/** Known to every shader that draws the map. With `omen.x` 0 nothing of it runs. */
export const omens=`
uniform vec4 omen,omenAt,cells[${PIECES}];uniform highp sampler2D atlas;uniform float atlasReach;uniform vec3 sight;
vec4 charted(vec2 p){return texture(atlas,p/(2.*atlasReach)+.5);}
/** The piece of space that a point belongs to, and how far away the cut is. */
vec2 piece(vec2 p){
  float a=1e9,b=1e9;int id=0,next=0;
  for(int i=0;i<${PIECES};i++){vec2 d=p-cells[i].xy;float l=dot(d,d);if(l<a){b=a;next=id;a=l;id=i;}else if(l<b){b=l;next=i;}}
  return vec2(float(id),(b-a)/(2.*max(.01,distance(cells[id].xy,cells[next].xy))));
}
/** Whether this fragment belongs to another piece than the one that is drawn now. */
bool elsewhere(vec3 p){return omen.x==2.&&omenAt.w>=0.&&abs(piece(p.xz).x-omenAt.w)>.5;}`
/** Land that goes back into light sinks, and rises again when it is made. For vertices; \`crowned\` marks scenery. */
export const shaping=`
float shaped(vec2 p){float r=length(p);return clamp(1.-smoothstep(0.,15.,omen.z-r)+smoothstep(0.,17.,omenAt.w-r),0.,1.);}
void genesis(inout vec3 p,float grown){
  float s=shaped(p.xz);if(s>=1.)return;
  float h=max(${LEVEL.toFixed(2)},texture(atlas,p.xz/(2.*atlasReach)+.5).r),low=${LEVEL.toFixed(2)};
  // What stands on it goes under completely, so no two faces lie in one plane.
  if(grown>.5)p.y=p.y>h-.1?low-.6*(1.-smoothstep(0.,.35,s))+(h-low)*s+(p.y-h)*s*smoothstep(.55,1.,s):low-.6*(1.-s)+(p.y-low)*s;
  else if(p.y>low)p.y=low+(p.y-low)*s;
}`
/** What a disaster makes of a finished colour. It needs `rough` and `grit`. `what`: 0 land, 1 scenery, 2 water. */
export const omened=`
vec4 ominous(vec4 c,vec3 p,vec3 n,float what,float time){
  if(omen.x<.5||omen.x==1.||omen.x==6.)return c;
  float lum=dot(c.rgb,vec3(.3,.55,.15));
  if(omen.x==2.&&omenAt.w<-1.5){
    // The open side of a piece: only its upper edge still burns, and the depth below takes the colour of the gap.
    float below=charted(p.xz).r-p.y;
    c.rgb=mix(c.rgb*vec3(.98,.86,1.02),vec3(.3,.15,.42),.62*smoothstep(3.,11.,below));
    c.rgb+=(vec3(1.,.62,.9)*exp(-below*1.5)*.55+vec3(1.,.93,.98)*exp(-below*below*42.)*.8)*omen.y;
    return c;
  }
  if(omen.x==2.){
    // Lines of light run over the land and then it lets go along them.
    vec2 q=piece(p.xz);float run=smoothstep(0.,.25,omen.z*1.25-length(p.xz)/${(60).toFixed(1)}),thin=exp(-q.y*q.y*90.),soft=exp(-q.y*2.4);
    vec3 tone=mix(vec3(1.,.5,.86),vec3(.74,.62,1.),.5+.5*sin(p.x*.23+p.z*.31+omen.w*.7));
    c.rgb+=(tone*soft*.75+vec3(1.,.93,.98)*thin*1.1)*omen.y*run*(what>.5&&what<1.5?.3:1.);
    c.rgb=mix(c.rgb,c.rgb*vec3(1.06,.86,1.08),.5*omen.y);
    return c;
  }
  if(omen.x==3.){
    if(omen.z<.5)return c;
    // The other Valley has lost its warmth. It forms out of shadow, from its middle outwards.
    float q=rough(p*.32+vec3(0.,omen.w*.12,0.))*.6+rough(p*1.1)*.4,far=length(p.xz)/60.,show=smoothstep(0.,.3,omen.y*1.75-far-.45*q);
    if(show<.02)discard;
    float bright=smoothstep(.05,.95,lum);
    vec3 cold=mix(vec3(.1,.07,.2),mix(vec3(.42,.36,.68),vec3(.86,.9,1.08),bright),smoothstep(0.,.5,bright+.2));
    cold=mix(cold,c.rgb*vec3(.72,.7,1.),.34);
    // Lamps burn red over there, and a pale shimmer runs along the ground.
    float lamp=smoothstep(.12,.4,c.r-c.b)*smoothstep(.55,.9,c.r);cold=mix(cold,vec3(.95,.26,.4)*(.6+lum),lamp*.75);
    float vein=abs(rough(p*.5+vec3(omen.w*.05))-.5);cold+=vec3(.42,.2,.62)*smoothstep(.05,.0,vein)*.32;
    cold+=vec3(.8,.35,.7)*(1.-show)*step(.03,show)*.9;
    return vec4(cold*(.25+.75*show),show);
  }
  if(omen.x==4.){
    vec4 a=charted(p.xz);
    float wild=(rough(vec3(p.x*1.5,p.z*1.5,3.))-.5)*.85+(rough(vec3(p.x*4.6,p.z*4.6,8.))-.5)*.35,came=smoothstep(a.a-.004,a.a+.05,omen.z),d=(a.b+wild*.62)/max(.02,came);
    if(what>.5&&what<1.5&&p.y>a.r+.3){
      // What stands beside it is lit from below.
      c.rgb+=vec3(1.,.36,.08)*c.rgb*omen.y*came*exp(-max(0.,a.b)*.62)*exp(-(p.y-a.r)*.3)*(1.6-.9*n.y);return c;
    }
    // The floating islets above a stream stay as they are.
    if(a.b>6.||came<=0.||p.y>a.r+1.4)return c;
    float keep=1.-omenAt.w,hot=omen.y;
    // The bed lies deeper than the land: look along the line of sight at what is below.
    vec2 under=p.xz-sight.xz/max(.25,sight.y)*.62;vec4 b=charted(under);
    float deep=(b.b+((rough(vec3(under*1.5,3.).xzy)-.5)*.85)*.5)/max(.02,came);
    float edge=smoothstep(1.02,.86,d),bed=smoothstep(1.05,.7,deep),flow=a.a*78.-omen.w*(what>1.5?.25:.95);
    float swirl=rough(vec3(p.x*1.1+sin(flow*.6)*.3,flow*.55,p.z*1.1))*.6+rough(vec3(p.x*3.1,flow*1.3,p.z*3.1))*.4;
    vec3 melt=mix(vec3(.55,.07,.03),vec3(1.,.36,.06),smoothstep(.28,.5,swirl));melt=mix(melt,vec3(1.,.8,.3),smoothstep(.52,.74,swirl));
    // It cools into black stone. First thin red veins stay, then they go out as well.
    float vein=abs(swirl-.5),crust=smoothstep(.0,.62,1.-hot+.42*(swirl-.35)*step(hot,.985));
    vec3 basalt=mix(vec3(.1,.085,.09),vec3(.23,.2,.2),rough(p*2.7))*(.55+lum*.9);
    vec3 river=mix(melt*(1.05+.1*sin(omen.w*2.+flow)),basalt+vec3(1.,.28,.05)*smoothstep(.07,.0,vein)*hot*1.4,crust);
    vec3 wall=mix(vec3(.16,.09,.075),vec3(.62,.2,.07),hot*.6*smoothstep(1.9,.9,deep))*(.6+.5*rough(p*vec3(5.,1.4,5.)));
    vec3 inside=mix(wall,river,bed);
    // The rim is charred, and the land around it glows.
    float char=smoothstep(2.3,.95,d);c.rgb=mix(c.rgb,c.rgb*.34+vec3(.03,.02,.018),char*.85*keep);
    c.rgb+=vec3(1.,.33,.06)*hot*came*(exp(-max(0.,a.b-.7)*1.15)*.62+smoothstep(1.35,1.02,d)*smoothstep(.95,1.02,d)*.7);
    float seam=keep*edge*(1.-smoothstep(.0,1.,omenAt.w*1.6-1.+a.b*.6));
    c.rgb=mix(c.rgb,inside,seam);
    // Grass comes back from the sides, and for a while it is fresher than before.
    c.rgb=mix(c.rgb,c.rgb*vec3(.8,1.18,.72),smoothstep(2.6,.6,d)*omenAt.w*(1.-omenAt.w)*2.2);
    return c;
  }
  if(omen.x==5.){
    // What falls away at the rim stays outside of it.
    float deep=omen.z-p.y,inland=smoothstep(.1,.7,charted(p.xz).g);if(deep<-.55||inland<=0.)return c;vec3 dry=c.rgb;
    // Below the flood everything takes the colour of the water, and light plays on the ground.
    float wet=smoothstep(-.5,-.05,deep);c.rgb*=mix(1.,.72,wet);
    if(deep>0.){
      float a=rough(vec3(p.x*.95+omen.w*.35,omen.w*.42,p.z*.95)),b=rough(vec3(p.x*.95-omen.w*.28,omen.w*.37+9.,p.z*.95+3.)),net=smoothstep(.075,.0,abs(a-b));
      c.rgb=mix(c.rgb*mix(vec3(1.),vec3(.42,.78,.92),1.-exp(-deep*.9)),vec3(.035,.17,.27),1.-exp(-deep*.34));
      c.rgb+=vec3(.5,.85,.9)*net*max(n.y,.15)*.3*exp(-deep*.35);
    }
    c.rgb=mix(dry,c.rgb,inland);return c;
  }
  // Creation: what is unmade is light with the lines of a plan in it, and new things still shine.
  float r=length(p.xz),s=shaped_(r),made=smoothstep(-2.,3.,omenAt.w-r),raw=1.-smoothstep(.25,.97,s);
  if(raw>.002){
    float turn=atan(p.z,p.x),rings=abs(fract(r*.25-omen.w*.18)-.5),rays=abs(fract(turn*7.6394+.03*r)-.5)*r*.13,plan=max(smoothstep(.05,.0,rings),smoothstep(.06,.0,rays)*step(3.,r));
    float glow=.86+.1*sin(r*.7-omen.w*2.2)+.08*rough(vec3(p.xz*.35,omen.w*.5));
    vec3 light=mix(vec3(.62,.38,.2),vec3(.97,.76,.43),clamp(n.y*.6+.3,0.,1.))*glow+vec3(.55,.5,.36)*plan;
    // The middle, where the light comes down, burns brightest.
    light+=vec3(.5,.44,.3)*exp(-r*.085);c.rgb=mix(c.rgb,light*(.8+.22*max(0.,n.y)),raw);c.a=mix(c.a,.35,raw);
  }
  float fresh=made*exp(-max(0.,omenAt.w-r-6.)*.085);
  c.rgb+=vec3(1.,.8,.42)*fresh*.3*(1.-raw)*(.5+.5*rough(p*1.9));
  if(omen.y>0.&&made>.5){
    // The new land is greener, and full of flowers.
    float green=smoothstep(.0,.09,c.g-max(c.r,c.b)*.92)*omen.y*(1.-raw);
    c.rgb=mix(c.rgb,c.rgb*vec3(.86,1.2,.74)+vec3(.0,.03,.0),green*.75);
    if(what<.5&&n.y>.75){
      vec2 g=p.xz*3.1,k=floor(g),f=fract(g)-.5-.28*(vec2(grit(vec3(k,1.)),grit(vec3(k,2.)))-.5);float pick=grit(vec3(k,5.)),size=.24*step(.62,pick)*green*smoothstep(.2,.9,rough(vec3(p.xz*.4,7.))+.35);
      vec3 petal=pick>.9?vec3(1.,.85,.42):pick>.76?vec3(1.,.96,.94):vec3(1.,.66,.8);
      c.rgb=mix(c.rgb,petal*(.45+lum*.8),smoothstep(size,size*.55,length(f))*step(.02,size));
    }
  }
  return c;
}`.replace('shaped_(r)','clamp(1.-smoothstep(0.,15.,omen.z-r)+smoothstep(0.,17.,omenAt.w-r),0.,1.)')

const waterVertex=`
in vec3 position;in vec4 info;uniform mat4 view;uniform float level,time;out vec3 world,facing;out vec4 rim;
void main(){
  world=position;rim=info;facing=vec3(0.,1.,0.);
  if(info.x>.5){
    // The sheet that falls over the edge of the island.
    float v=info.y;world.y=mix(level+.02,position.y,v*v*(1.4-.4*v));world.xz+=.1*sin(time*2.1+info.w*1.7)*v;facing=normalize(vec3(world.x,18.,world.z));
  }else{
    vec2 p=position.xz;float a=p.x*.42+p.y*.23+time*.95,b=p.y*.51-p.x*.17-time*.8,c=(p.x-p.y)*.93+time*1.5,calm=smoothstep(56.,46.,length(p));
    world.y=level+(.13*sin(a)+.1*sin(b)+.045*sin(c))*calm;
    facing=normalize(vec3(-(.13*.42*cos(a)-.1*.17*cos(b)+.045*.93*cos(c)),1.,-(.13*.23*cos(a)+.1*.51*cos(b)-.045*.93*cos(c)))*vec3(2.2,1.,2.2));
  }
  gl_Position=view*vec4(world,1.);
}`
const waterFragment=(lighting:string,noise:string)=>'uniform float time;'+lighting+noise+omens+`
in vec3 world,facing;in vec4 rim;uniform float level;uniform vec3 deep,shallow,foam,high,low;out vec4 result;
void main(){
  vec3 n=normalize(facing);
  if(rim.x>.5){
    float full=smoothstep(rim.z-.05,rim.z+.7,level);if(full<=0.)discard;
    float lane=floor(rim.w*2.6),run=rough(vec3(rim.w*2.2,world.y*.34+time*(2.1+.5*grit(vec3(lane))),1.))*.6+rough(vec3(rim.w*6.,world.y*.9+time*4.2,4.))*.4;
    vec3 c=mix(mix(deep,shallow,.7),foam,smoothstep(.42,.7,run)*.85+.25*rim.y);
    result=vec4(lit(c,world,n,false),1.)*full*(.93-.25*run)*smoothstep(1.,.5,rim.y);return;
  }
  vec4 a=charted(world.xz);float d=world.y-a.r;
  if(a.g<.12||d<=0.)discard;
  float w=rough(vec3(world.xz*.55,time*.32)),fine=rough(vec3(world.xz*1.7+time*.4,time*.6));
  vec3 bent=normalize(n+vec3(w-.5,0.,fine-.5)*.34);
  vec3 c=mix(shallow,deep,1.-exp(-d*.42));
  c=lit(c,world,bent,true);
  vec3 mirror=reflect(-sight,bent);float fresnel=.1+.5*pow(1.-clamp(dot(bent,sight),0.,1.),3.);
  c=mix(c,mix(low,high,smoothstep(0.,.85,mirror.y)),fresnel);
  c+=sunlight*.55*smoothstep(.955,.998,dot(mirror,normalize(vec3(-.44,.54,-.72))));
  // Swells run out from the one who called the sea, and break in thin lines.
  float from=distance(world.xz,omenAt.xz),swell=fract(from*.085-time*.17),crest=smoothstep(.86,.97,swell)*smoothstep(1.,.985,swell)*exp(-from*.034)*omen.y;
  c+=shallow*crest*.35;
  // Foam where the sea meets a wall, the shore or the rim, and torn crests on the open water.
  float lap=.12*sin(time*1.3+world.x*.9+world.z*.6),wall=min(a.b+lap,(d+.35*lap)*1.35);
  float froth=smoothstep(.62,.12,wall+.5*(fine-.5))+.6*smoothstep(.09,.0,abs(wall-.95-.25*w))*step(.35,fine)+smoothstep(1.7,.3,a.g+.8*(w-.5));
  // It tears into lace: no wide white patches.
  float lace=1.-smoothstep(.0,.085,abs(rough(vec3(world.xz*1.25+n.xz*2.,time*.22))-.5));
  froth*=.42+.58*lace;froth+=.5*smoothstep(.6,.74,w)*lace+crest*(.35+.6*lace);
  c=mix(c,lit(foam,world,bent,true),clamp(froth,0.,.9));
  float body=clamp(.5+.4*(1.-exp(-d*.55))+fresnel*.4+froth*.4,0.,.96)*smoothstep(0.,.1,d);
  result=vec4(c*body,body);
}`
const cloudVertex=`
in vec3 position;in vec4 info;uniform mat4 view;uniform float might,open,time;out vec3 world,facing;out vec4 bulk;
void main(){
  // It closes in from far away, and flies apart again when it is opened.
  float r=length(position.xz),k=1.+(1.-might)*.8+open*.55;vec2 way=position.xz/r;
  world=vec3(way.x*r*k,position.y+open*(info.y>.5?22.:4.)+(1.-might)*(info.x>.5?-9.:5.),way.y*r*k);
  facing=vec3(way.x,info.z,way.y);bulk=vec4(info.xy,atan(way.y,way.x),r);gl_Position=view*vec4(world,1.);
}`
const cloudFragment=(noise:string)=>noise+`
in vec3 world,facing;in vec4 bulk;uniform float might,open,time,flash;uniform vec3 eye,low,high,sun;uniform vec4 bolt;out vec4 result;
float mass(vec2 q){return rough(vec3(q,time*.05))*.5+rough(vec3(q*2.1+7.,time*.09))*.28+rough(vec3(q*4.3+3.,time*.13))*.15+rough(vec3(q*8.7,time*.17))*.07;}
void main(){
  float layer=bulk.x,v=bulk.y,a=bulk.z,r=bulk.w;
  // The camera looks into the storm: what is between it and the Valley stays open.
  float front=dot(normalize(facing.xz),normalize(eye.xz)),near=layer>1.5?1.:smoothstep(.42,-.28,front);
  if(near<=.003)discard;
  // Arms that wind into the eye, faster the closer they are.
  float wind=layer<.5?a*3.+world.y*.06:a+log(max(r,1.))*1.9,spin=time*(layer>1.5?.16:.24)*(1.+18./max(r,20.));
  float th=wind+spin;vec2 q=layer<.5?vec2(cos(a+spin),sin(a+spin))*3.2+vec2(0.,world.y*.085-time*.07):vec2(cos(th),sin(th))*2.4+vec2(r*.055,-r*.02);
  float m=mass(q*1.25),arm=.5+.5*sin(wind*(layer<.5?1.:3.)+(layer<.5?world.y*.24:0.)+spin*3.+m*3.),thick=smoothstep(.3,.74,m*.78+arm*.3);
  float ends=layer<.5?smoothstep(0.,.18,v)*smoothstep(1.,.82,v):smoothstep(0.,.14,v)*smoothstep(1.,.55,v);
  float body=thick*ends*near*smoothstep(0.,.55,might-.25*m)*(1.-smoothstep(.1,.95,open+.3*(m-.5)));
  // Light from the side, taken from the slope of the cloud itself.
  float slope=mass(q*1.25+vec2(.16,.1))-m,lit=clamp(.5-slope*4.4,0.,1.);
  vec3 dark=mix(low,high,.45)*.62,pale=mix(vec3(.74,.86,.86),sun,.2);
  vec3 c=mix(dark,pale,smoothstep(.12,.95,lit)*(.4+.55*thick));c=mix(c,c*vec3(.74,1.08,.95)+vec3(0.,.02,.015),.5);
  float by=exp(-distance(world,bolt.xyz)*.075);c+=vec3(.72,.95,.88)*flash*(.16+1.25*by)*(.35+.65*m);
  c+=vec3(.12,.55,.3)*smoothstep(.62,.9,arm)*thick*.13;
  result=vec4(c,1.)*body*(layer<.5?.9:.95);
}`

/** What a disaster needs on the GPU: a chart of the land, the walls of a cut, the sea, and the clouds. */
export class CataclysmPainter {
  /** What was wrong, if this machine cannot draw it. */
  lame=false
  private chart:WebGLTexture
  private charted?:Place
  private data?:Float32Array
  private written?:Cataclysm
  private row=0
  private sea?:Shader
  private cloud?:Shader
  private water?:Mesh
  private fall?:Mesh
  private storm?:Mesh
  /** The sides of each piece of cut space. */
  walls:Mesh[]=[]
  /** The meshes of the map. While space is cut, each piece draws only its own triangles. */
  land:Mesh[]=[]
  private divided=0
  readonly reach=56
  readonly cells=new Float32Array(PIECES*4)
  readonly tape=new Tape()
  constructor(private gl:GL,private lighting:string,private noise:string){
    this.chart=gl.createTexture()!
    this.bind()
    for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR)
    for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array([LEVEL,99,99,9]));gl.activeTexture(gl.TEXTURE0)
  }
  private bind(){const {gl}=this;gl.activeTexture(gl.TEXTURE0+UNIT);gl.bindTexture(gl.TEXTURE_2D,this.chart)}
  /** Whether everything is there. It is made in slices during the omen, so no picture waits for it. */
  prepare(world:World,c:Cataclysm):boolean{
    if(this.lame)return false
    const {place}=world,{gl}=this
    try{
      if(this.charted!==place){this.charted=place;this.data=new Float32Array(SIZE*SIZE*4);this.row=0;this.written=undefined}
      const data=this.data!
      if(this.row<SIZE){
        for(const end=min(SIZE,this.row+48);this.row<end;this.row++)for(let i=0;i<SIZE;i++){
          const x=((i+.5)/SIZE*2-1)*this.reach,z=((this.row+.5)/SIZE*2-1)*this.reach,o=(this.row*SIZE+i)*4
          const inside=place.within(x,z);data[o]=inside>-.2?place.region.chart!.surface(x,z):LEVEL;data[o+1]=inside;data[o+2]=99;data[o+3]=9
        }
        return false
      }
      if(c.kind==='flood'&&!this.sea){this.sea=new Shader(gl,waterVertex,waterFragment(this.lighting,this.noise),['position','info']);return false}
      if(c.kind==='flood'&&!this.water){this.water=this.sheet(place);return false}
      if(c.kind==='storm'&&!this.cloud){this.cloud=new Shader(gl,cloudVertex,cloudFragment(this.noise),['position','info']);return false}
      if(c.kind==='storm'&&!this.storm){this.storm=this.funnel(place.radius);return false}
      if(this.written!==c){
        this.written=c;this.divided=0;this.write(place,c)
        this.bind();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,SIZE,SIZE,0,gl.RGBA,gl.FLOAT,data);gl.activeTexture(gl.TEXTURE0)
        for(const w of this.walls.splice(0))w.dispose()
        this.cells.fill(0);c.shards.forEach((s,i)=>this.cells.set([s.x,s.z,0,1],i*4))
        if(c.shards.length)this.walls=this.sides(place,c)
      }
      if(c.shards.length&&this.divided<this.land.length){
        const far=new Float64Array(PIECES)
        // Wheels and leaves move a little, so everything within two steps of a cut belongs to both sides.
        this.land[this.divided++].divide(PIECES,(x,z,size,put)=>{let least=1e9;for(let i=0;i<PIECES;i++){const s=c.shards[i],d=far[i]=hypot(s.x-x,s.z-z);if(d<least)least=d}for(let i=0;i<PIECES;i++)if(far[i]-least<=2*size+4)put(i)})
        return false
      }
      return true
    }catch(error){this.lame=true;console.warn('Spark 3D: no disasters here.',error);return false}
  }
  /** The two free numbers of the chart: for lava how far it is and when it comes, for the sea how far the next wall is. */
  private write(place:Place,c:Cataclysm){
    const data=this.data!,unit=SIZE/(2*this.reach),at=(v:number)=>(v/this.reach*.5+.5)*SIZE-.5
    for(let i=2;i<data.length;i+=4){data[i]=99;data[i+1]=9}
    const dab=(x:number,z:number,r:number,put:(o:number,d:number)=>void)=>{
      const u=at(x),v=at(z),n=r*unit
      for(let k=max(0,ceil(v-n));k<=min(SIZE-1,floor(v+n));k++)for(let i=max(0,ceil(u-n));i<=min(SIZE-1,floor(u+n));i++)put((k*SIZE+i)*4,hypot(i-u,k-v)/unit)
    }
    for(const {points,wide,orders} of c.channels)for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],n=max(1,ceil(hypot(b[0]-a[0],b[2]-a[2])/.3))
      for(let k=0;k<n;k++){
        const q=k/n,s=(i+q)/points.length,w=wide*(.5+.5*min(1,s*7))*(.35+.65*min(1,(1-s)*5)),when=orders[i-1]+(orders[i]-orders[i-1])*q
        // Where two of them meet, the closer one counts.
        dab(a[0]+(b[0]-a[0])*q,a[2]+(b[2]-a[2])*q,w+4.5,(o,d)=>{const e=d/w*(d<w?1:1)+(d>w?(d-w)*(1-1/w)*.6:0);if(e<data[o+2]){data[o+2]=e;data[o+3]=when}})
      }
    }
    if(c.kind==='flood')for(const o of place.obstacles)if(!o.aloft&&!o.isle&&place.height(o.x,o.z)+o.top>HIGH+.6)dab(o.x,o.z,o.r+3,(i,d)=>{data[i+2]=min(data[i+2],max(0,d-o.r*.92))})
  }
  /** The open sides of the pieces: earth, stone and roots, down to the foot of the island. */
  private sides(place:Place,c:Cataclysm){
    const soil=['#6b5a42','#5d4c3a','#74654f','#7d7a78','#8b888a','#6d6c74','#5a5a66'].map(hex),wet=hex('#3f8fa6'),{shards}=c,r=place.radius*1.05
    return shards.map((s,i)=>{
      const b=new Builder(undefined,.09)
      for(const [j,o] of shards.entries()){
        if(j===i)continue
        const mx=(s.x+o.x)/2,mz=(s.z+o.z)/2,l=hypot(o.x-s.x,o.z-s.z),ux=-(o.z-s.z)/l,uz=(o.x-s.x)/l,step=.45
        const own=(x:number,z:number)=>{const d=hypot(x-s.x,z-s.z);return place.within(x,z)>.05&&shards.every((p,k)=>k===i||k===j||hypot(p.x-x,p.z-z)>=d-.01)}
        for(let q=-r*1.6;q<r*1.6;q+=step){
          const p=[mx+ux*q,mz+uz*q],e=[mx+ux*(q+step),mz+uz*(q+step)]
          if(!own(p[0],p[1])||!own(e[0],e[1]))continue
          const top=(x:number,z:number)=>place.region.chart!.surface(x-(mx-s.x)*.002,z-(mz-s.z)*.002)+.02,foot=(x:number,z:number)=>{const rim=min(1,place.within(x,z)/9);return LEVEL-4.5-5.5*rim-1.3*sin(x*1.3+z*.9)-.8*sin(x*3.1-z*2.3)}
          const a0=top(p[0],p[1]),a1=top(e[0],e[1]),f0=foot(p[0],p[1]),f1=foot(e[0],e[1]),inner:Vec3=[s.x,-3,s.z],water=place.wet(p[0],p[1])
          // Layers that run through the whole island at the same heights.
          let last=[0,0];const cuts=water?[.45,.9]:[.3]
          for(const d of [...cuts,1.5,2.5,3.7,5.1,6.8,8.6,99]){
            const k=[...cuts,1.5,2.5,3.7,5.1,6.8,8.6,99].indexOf(d),wave=.22*sin(p[0]*.7+d)+.2*sin(p[1]*.9),y0=max(f0,a0-d+wave*(k?1:0)),y1=max(f1,a1-d+wave*(k?1:0)),t0=k?last[0]:a0,t1=k?last[1]:a1
            if(t0>y0+.01||t1>y1+.01){const tone=water&&k<2?wet:soil[k%soil.length],v=.86+.28*Math.abs(sin(q*2.3+k*4.1));b.quad([p[0],t0,p[1]],[e[0],t1,e[1]],[e[0],y1,e[1]],[p[0],y0,p[1]],tone.map(n=>n*v) as Vec3,inner,water&&k<2?.25:0)}
            last=[y0,y1]
          }
        }
      }
      const {count,attributes,indices}=b.attributes();return new Mesh(this.gl,count,attributes,indices)
    })
  }
  private mesh(points:number[],info:number[]){return new Mesh(this.gl,points.length/3,[{data:new Float32Array(points),size:3},{data:new Float32Array(info),size:4}])}
  /** The open sea over the island, and its fall over the edge. */
  private sheet(place:Place){
    const p:number[]=[],f:number[]=[],r=place.radius*1.08,step=.85,n=ceil(r*2/step)
    for(let k=0;k<n;k++)for(let i=0;i<n;i++){
      const x=-r+i*step,z=-r+k*step;if(place.within(x+step/2,z+step/2)<-1.6)continue
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){p.push(x+u*step,0,z+v*step);f.push(0,0,0,0)}
    }
    const coast=place.region.chart!.zones[0].outline,rim:[number,number][]=[]
    coast.forEach((a,i)=>{const b=coast[(i+1)%coast.length],m=max(1,ceil(hypot(b[0]-a[0],b[1]-a[1])/.7));for(let k=0;k<m;k++)rim.push([a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m])})
    const open=this.mesh(p.splice(0),f.splice(0));let along=0
    const out=rim.map(([x,z],i)=>{const a=rim[(i+rim.length-3)%rim.length],b=rim[(i+3)%rim.length],l=hypot(b[0]-a[0],b[1]-a[1])||1;let u=(b[1]-a[1])/l,w=-(b[0]-a[0])/l;if(place.within(x+u,z+w)>place.within(x-u,z-w)){u=-u;w=-w}along+=.7;const land=place.region.chart!.surface(x-u*.7,z-w*.7);return {x,z,u,w,along,land}})
    out.forEach((a,i)=>{
      const b=out[(i+1)%out.length];if(!(i+1<out.length)||hypot(a.x-b.x,a.z-b.z)>2)return
      const at=(q:typeof a,v:number)=>{const o=-.35+1.55*Math.sqrt(v)+.5*v;p.push(q.x+q.u*o,-16,q.z+q.w*o);f.push(1,v,q.land,q.along)}
      for(let k=0;k<7;k++){const v=k/7,w=(k+1)/7;at(a,v);at(b,v);at(b,w);at(a,v);at(b,w);at(a,w)}
    })
    this.fall=this.mesh(p,f);return open
  }
  /** The wall of the eye, the roof of the storm and the sea of clouds below the island. */
  private funnel(r:number){
    const p:number[]=[],f:number[]=[],turn=96
    const skin=(layer:number,rows:number,shape:(v:number)=>[number,number],lean:number)=>{for(let k=0;k<rows;k++)for(let i=0;i<turn;i++){
      const at=(q:number,v:number)=>{const a=q/turn*PI*2,[w,y]=shape(v);p.push(cos(a)*w,y,sin(a)*w);f.push(layer,v,lean,0)}
      const a=k/rows,b=(k+1)/rows;at(i,a);at(i+1,a);at(i+1,b);at(i,a);at(i+1,b);at(i,b)}}
    skin(2,14,v=>[r*(.62+2.2*v),-15-5*v],1)
    for(const [out,up] of [[1.5,4],[1.27,0]])skin(0,18,v=>[r*(out-.13*sin(v*PI*.9)+.3*v*v),-13+(44+up)*v],0)
    skin(1,16,v=>[r*(1.16+2.1*v),30+7*sin(v*PI)],1)
    return this.mesh(p,f)
  }
  /** The numbers of the disaster for one shader. `piece`: the shard that is drawn, or -1. */
  tell(shader:Shader,c:Cataclysm|undefined,sight:Vec3,piece=-1,mirrored=false){
    const l=hypot(...sight)
    shader.int('atlas',UNIT)
    if(!c)return shader.vec4('omen',[0,0,0,0])
    this.bind();this.gl.activeTexture(this.gl.TEXTURE0)
    return shader.vec4('omen',mirrored?[c.omen[0],c.omen[1],1,c.omen[3]]:c.omen).vec4('omenAt',[c.at[0],c.at[1],c.at[2],c.kind==='space'?piece:c.second]).vec4('cells',this.cells).float('atlasReach',this.reach).vec3('sight',[sight[0]/l,sight[1]/l,sight[2]/l])
  }
  /** The sea, after everything solid. */
  flood(c:Cataclysm,world:World,light:(s:Shader)=>Shader,sight:Vec3,low:ArrayLike<number>,high:ArrayLike<number>){
    if(!this.sea||!this.water||c.kind!=='flood'||c.level<LEVEL-.25)return
    const {gl}=this,{sea}=world.place.region
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.tell(light(this.sea),c,sight).float('level',c.level).float('time',c.t).vec3('deep',sea.deep.map(v=>v*.72)).vec3('shallow',sea.shallow).vec3('foam',sea.foam).vec3('low',low).vec3('high',high)
    // The falls leave no depth behind: the sky is seen through their mist.
    this.water.draw();gl.depthMask(false);this.fall?.draw();gl.depthMask(true);gl.disable(gl.BLEND)
  }
  clouds(c:Cataclysm,view:Float32Array,sight:Vec3,low:ArrayLike<number>,high:ArrayLike<number>,sun:ArrayLike<number>){
    if(!this.cloud||!this.storm||c.kind!=='storm'||c.might<=.004)return
    const {gl}=this,open=c.t>31?min(1,max(0,(c.t-31.5)/8)):0
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
    this.cloud.use().mat4('view',view).float('might',c.t>31?1:c.might).float('open',open*open*(3-2*open)).float('time',c.t).float('flash',c.flash).vec3('eye',sight).vec3('low',low).vec3('high',high).vec3('sun',sun).vec4('bolt',[...c.struck,1])
    this.storm.draw();gl.depthMask(true);gl.disable(gl.BLEND)
  }
  /** Nothing of it stays on the GPU after the event. */
  rest(){
    for(const m of this.land)m.whole()
    this.tape.clear()
    for(const w of this.walls.splice(0))w.dispose()
    for(const m of [this.water,this.fall,this.storm])m?.dispose();this.water=this.fall=this.storm=undefined
    if(!this.charted)return
    this.charted=this.data=this.written=undefined
    const {gl}=this;this.bind();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,1,1,0,gl.RGBA,gl.FLOAT,new Float32Array([LEVEL,99,99,9]));gl.activeTexture(gl.TEXTURE0)
  }
  dispose(){this.rest()}
}

/** What can be kept and shown again: lists of numbers that are drawn as they are. */
export type Track={read():Float32Array|undefined;/** `share` 0..1 between two pictures. */write(a:Float32Array,b:Float32Array,share:number):void}
type Frame={time:number;bytes:number;tracks:(Float32Array|undefined)[]}
/** The last seconds before time stopped. It never grows over its limit: with many pets it keeps fewer pictures. */
export class Tape {
  private frames:Frame[]=[]
  private bytes=0
  private gap=1/31
  static readonly MOST=72e6
  get length(){return this.frames.length}
  get size(){return this.bytes}
  clear(){this.frames=[];this.bytes=0;this.gap=1/31}
  keep(time:number,tracks:Track[],seconds:number){
    const last=this.frames.at(-1);if(last&&time-last.time<this.gap)return
    const kept=tracks.map(t=>t.read()),bytes=kept.reduce((n,a)=>n+(a?.byteLength??0),0)
    if(!last)this.gap=max(1/31,seconds*bytes/Tape.MOST)
    this.frames.push({time,bytes,tracks:kept});this.bytes+=bytes
    while(this.frames.length>2&&(this.frames[1].time<time-seconds||this.bytes>Tape.MOST)){this.bytes-=this.frames.shift()!.bytes}
  }
  /** The last picture, exactly as time stopped. */
  seal(time:number,tracks:Track[]){this.gap=0;if(this.frames.at(-1)?.time!==time)this.keep(time,tracks,1e3)}
  play(time:number,tracks:Track[]){
    const {frames}=this;if(!frames.length)return
    let i=frames.length-1;while(i>0&&frames[i].time>time)i--
    const a=frames[i],b=frames[min(i+1,frames.length-1)],share=b===a?0:min(1,max(0,(time-a.time)/(b.time-a.time)))
    tracks.forEach((t,k)=>{const p=a.tracks[k],q=b.tracks[k];if(p&&q)t.write(p,q,share)})
  }
}
const SHAPES=['ball','pipe','card','gem','dome'] as const
/** The shapes of one list. They come and go, so the nearer picture counts. */
export const shapesTrack=(vfx:Vfx):Track=>({
  read(){const n=SHAPES.map(s=>vfx.count[s]*20),out=new Float32Array(6+n.reduce((a,b)=>a+b,0));out[5]=vfx.time;let o=6;SHAPES.forEach((s,i)=>{out[i]=vfx.count[s];out.set(vfx.data[s].subarray(0,n[i]),o);o+=n[i]});return out},
  write(a,b,share){const from=share<.5?a:b;let o=6;SHAPES.forEach((s,i)=>{const n=from[i]*20;vfx.count[s]=from[i];vfx.data[s].set(from.subarray(o,o+n));o+=n});vfx.time=a[5]+(b[5]-a[5])*share},
})
/** Numbers that change smoothly, such as the joints of a body. */
export const blend=(a:Float32Array,b:Float32Array,share:number,out:Float32Array)=>{for(let i=0;i<out.length;i++)out[i]=a[i]+(b[i]-a[i])*share}
