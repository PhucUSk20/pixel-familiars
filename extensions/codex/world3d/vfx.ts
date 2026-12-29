import {Mesh,Shader,type GL,type Vec3} from './gl'
import {GRID,UNIT,sigilTexture} from './sigils'

const {sin,cos,PI,hypot,abs}=Math
export const add=(a:Vec3,b:Vec3,k=1):Vec3=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const mix=(a:Vec3,b:Vec3,t:number):Vec3=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
export const gap=(a:Vec3,b:Vec3)=>hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
export const unit=(v:Vec3,fallback:Vec3=[0,1,0]):Vec3=>{const l=hypot(...v);return l>1e-6?[v[0]/l,v[1]/l,v[2]/l]:fallback}
export const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
/** Two directions square to `d` and to each other. */
export const around=(d:Vec3):[Vec3,Vec3]=>{const a=unit(cross(abs(d[1])>.95?[1,0,0]:[0,1,0],d),[1,0,0]);return [a,cross(d,a)]}

export const BALL={orb:0,shell:1,cells:2,dark:3,dome:4,prism:5}
export const PIPE={beam:0,coil:1,flame:2,water:3,column:4,dark:5,funnel:6,prism:7,fire:8,streak:9,/** A column without hard sides: light from the sky. */shaft:4.1}
/** Added to a pipe style: thin at the start and full at the end, like the tail of a comet. */
export const TAPER=.5
export const CARD={ring:0,portal:1,seal:2,blade:3,crack:4,glow:5,clock:6,flake:8,star:9,claw:10,mega:11,alpha:12,omega:13,delta:14,shield:15,patch:16,mist:17,blossom:18,fern:19,feather:20,plate:21,hex:22,veil:23,/** A wound in space, `t` how far it is open. */rent:24,/** Space that breaks like glass, up to the radius `t`. */shatter:25,/** A hole broken into space like into a pane of glass, with another sky behind it. */hole:26,/** A circle of magic: rings, runes, a star and small circles at its points. `seed` picks its design, `t` how much of it is drawn. */circle:27,/** The emblem of a legend (`seed`, see `sigils.ts`), `t` how much of it is drawn. */sigil:29,/** A round opening on a night sky with a cloud of the given colour, `t` how deep the dark is. */night:30,/** A barrier of thin light, `seed` 0..4 picks how it is built, with .5 more it is made of dark glass, `t` how much of it is drawn. */ward:31,/** The front of a shock wave: a hair of light with a breath behind it. */wave:32,/** A glare: a point that is too bright to look at. */flare:33}
const SHAPES=['ball','pipe','card','gem','dome'] as const
type Shape=typeof SHAPES[number]
/** So many shapes of one kind are drawn at a time. There may be thirty legends on a map, each with a sky of its own. */
export const VFX_LIMIT=1200
const STRIDE=20

/**
 * The large shapes of moves and transformations: orbs, beams, blades, portals, symbols and crystals.
 * It only fills arrays, so the choreography runs in tests; `VfxPainter` puts them on screen.
 */
export class Vfx {
  readonly data=Object.fromEntries(SHAPES.map(s=>[s,new Float32Array(VFX_LIMIT*STRIDE)])) as Record<Shape,Float32Array>
  readonly count:Record<Shape,number>={ball:0,pipe:0,card:0,gem:0,dome:0}
  time=0
  /** The camera of the last frame, for shapes that face it. */
  right:Vec3=[1,0,0]
  up:Vec3=[0,1,0]
  eye:Vec3=[0,0,1]
  /** Small shapes are drawn this much larger, so they can still be seen from afar. */
  magnify=1
  private seen(r:number){return r<.6?r*(1+(this.magnify-1)*(1-r/.6)):r}
  begin(time:number){this.time=time;for(const s of SHAPES)this.count[s]=0}
  get total(){return SHAPES.reduce((n,s)=>n+this.count[s],0)}
  private put(shape:Shape,x:Vec3,y:Vec3,z:Vec3,o:Vec3,color:Vec3,alpha:number,style:number,t:number,seed:number,extra:number){
    if(this.count[shape]>=VFX_LIMIT||!(alpha>.004))return
    this.data[shape].set([x[0],y[0],z[0],o[0],x[1],y[1],z[1],o[1],x[2],y[2],z[2],o[2],...color,alpha,style,t,seed,extra],this.count[shape]++*STRIDE)
  }
  ball(at:Vec3,r:number,color:Vec3,alpha=1,style=BALL.orb,squash=1,seed=0){
    r=this.seen(r)
    if(r>.005)this.put('ball',[r,0,0],[0,r*squash,0],[0,0,r],at,color,alpha,style,0,seed,0)
  }
  /** A tube from a to b. */
  pipe(a:Vec3,b:Vec3,r:number,color:Vec3,alpha=1,style=PIPE.beam,seed=0){
    r=this.magnify>1?this.seen(r*4)/4:r
    const l=gap(a,b)
    if(l<.02||r<.004)return
    const d=unit(add(b,a,-1)),[u,v]=around(d)
    this.put('pipe',[u[0]*r,u[1]*r,u[2]*r],[d[0]*l,d[1]*l,d[2]*l],[v[0]*r,v[1]*r,v[2]*r],a,color,alpha,style,0,seed,l/r)
  }
  /** A flat picture. It faces the camera, lies on the ground (`flat`), or faces `normal`. */
  card(at:Vec3,r:number,color:Vec3,alpha=1,style=CARD.ring,o:{flat?:boolean;normal?:Vec3;spin?:number;t?:number;seed?:number;wide?:number;/** The height where it touches the ground, and how softly it ends there. */floor?:[number,number]}={}){
    if(r<.01)return
    r=this.seen(r)
    let u=this.right,v=this.up
    if(o.flat){u=[1,0,0];v=[0,0,-1]}
    else if(o.normal)[u,v]=around(unit(o.normal))
    const c=cos(o.spin??0),s=sin(o.spin??0),wide=o.wide??1
    const x=add([u[0]*c*r,u[1]*c*r,u[2]*c*r],v,s*r),y=add([v[0]*c*r,v[1]*c*r,v[2]*c*r],u,-s*r)
    this.put('card',[x[0]*wide,x[1]*wide,x[2]*wide],y,o.floor?[...o.floor,0]:[0,0,0],at,color,alpha,style,o.t??0,o.seed??0,wide)
  }
  /** A picture on a curved skin: a bowl over the circle of radius `r` around `at`, `high` along `normal`. It stands in space like a thing, so it looks different from each side. */
  dome(at:Vec3,normal:Vec3,r:number,high:number,color:Vec3,alpha=1,style=CARD.ward,o:{spin?:number;t?:number;seed?:number}={}){
    if(r<.01)return
    const n=unit(normal),[u,v]=around(n),c=cos(o.spin??0)*r,s=sin(o.spin??0)*r
    this.put('dome',[u[0]*c+v[0]*s,u[1]*c+v[1]*s,u[2]*c+v[2]*s],[v[0]*c-u[0]*s,v[1]*c-u[1]*s,v[2]*c-u[2]*s],[n[0]*high,n[1]*high,n[2]*high],at,color,alpha,style,o.t??0,o.seed??0,1)
  }
  /** A solid crystal, spike or stone from `at` along `dir`. `glow` 1 shines by itself. */
  gem(at:Vec3,dir:Vec3,length:number,width:number,color:Vec3,glow=.3,alpha=1,thin=1){
    if(length<.01)return
    const d=unit(dir),[u,v]=around(d)
    this.put('gem',[u[0]*width,u[1]*width,u[2]*width],[d[0]*length,d[1]*length,d[2]*length],[v[0]*width*thin,v[1]*width*thin,v[2]*width*thin],at,color,alpha,0,0,0,glow)
  }
  /** A living arm of shadow or light: it sways, bends towards `b` and ends in a point. */
  tendril(a:Vec3,b:Vec3,r:number,color:Vec3,alpha=1,style=PIPE.dark,seed=0,bend=.3){
    const l=gap(a,b),[u,v]=around(unit(add(b,a,-1))),n=7
    const at=(t:number)=>add(add(mix(a,b,t),u,sin(t*3.6+seed*2+this.time*3)*bend*l*t*(1.15-t*.6)),v,cos(t*3+seed+this.time*2.3)*bend*l*t*(1.15-t*.6))
    for(let i=0;i<n;i++)this.pipe(at(i/n),at((i+1.12)/n),r*(1-i/n*.86),color,alpha,style,seed+i)
  }
  /** A gash in space from a to b, always turned to the viewer. */
  rend(a:Vec3,b:Vec3,r:number,color:Vec3,open:number,seed=0,alpha=1,floor?:[number,number]){
    const d=add(b,a,-1),u=d[0]*this.right[0]+d[1]*this.right[1]+d[2]*this.right[2],v=d[0]*this.up[0]+d[1]*this.up[1]+d[2]*this.up[2],l=hypot(u,v)/2
    this.card(mix(a,b,.5),r,color,alpha,CARD.rent,{spin:Math.atan2(v,u),t:open,seed,wide:Math.max(.6,l/r+.35),floor})
  }
  /** Space that breaks at a point: first it cracks like glass, then a gash opens on another sky, and splinters hang around it. `open` 0..1 covers all of that. */
  wound(at:Vec3,r:number,color:Vec3,open:number,{spin=.6,seed=0,alpha=1,floor}:{spin?:number;seed?:number;alpha?:number;floor?:[number,number]}={}){
    if(open<.01)return
    const crack=Math.min(1,open*2.4),gash=Math.max(0,open-.3)/.7,{right:u,up:v,time}=this,white:Vec3=[1,1,1]
    this.card(at,r*1.3,mix(color,white,.6),.75*crack*alpha,CARD.shatter,{t:.2+.8*crack,seed,floor})
    if(gash<=0)return
    this.card(at,r*1.45,color,alpha*Math.min(1,gash*4),CARD.rent,{spin,t:.95*gash,seed:seed+5,floor})
    for(let j=0;j<7;j++){
      const a=j*.9+spin,o=r*(.3+.62*gash+.05*sin(time*.8+j*2)),x=cos(a)*o,y=sin(a)*o*.85
      this.gem([at[0]+u[0]*x+v[0]*y,at[1]+u[1]*x+v[1]*y,at[2]+u[2]*x+v[2]*y],[sin(time*.4+j),cos(time*.33+j),sin(j*2)],r*(.14+.1*(j%3))*gash,r*.1*gash,j%2?color:white,.75,.9*alpha,.18)
    }
  }
  /** Lightning: a crooked line that jumps to a new path about fifteen times a second. */
  bolt(a:Vec3,b:Vec3,width:number,color:Vec3,seed=0,alpha=1,fork=true){
    const l=gap(a,b),n=Math.max(3,Math.min(9,Math.round(l/.9))),[u,v]=around(unit(add(b,a,-1))),beat=Math.floor(this.time*15)
    const roll=(i:number)=>{const s=sin((i+seed*17.3+beat*7.77)*127.1)*43758.5;return (s-Math.floor(s))*2-1}
    let last=a
    for(let i=1;i<=n;i++){
      const wild=i===n?0:l*.085
      const p=add(add(mix(a,b,i/n),u,roll(i)*wild),v,roll(i+40)*wild)
      this.pipe(last,p,width,color,alpha,PIPE.beam,seed)
      if(fork&&i<n&&roll(i+80)>.25)this.pipe(p,add(add(p,u,roll(i+9)*l*.16),v,roll(i+19)*l*.16),width*.5,color,alpha*.8,PIPE.beam)
      last=p
    }
  }
}

const vertex=`
in vec3 position;in vec4 r0,r1,r2,tint,info;uniform mat4 view;uniform int shape;uniform vec3 eye;uniform vec4 stand;
out vec3 local,facing,seen;out float soft,over;out vec4 dye;flat out vec4 what;
void main(){
  vec3 p=position,n=position;
  if(shape==1){n=vec3(p.x,0.,p.z);if(info.x==6.)p.xz*=.22+.78*p.y;else if(info.x==8.)p.xz*=(1.-pow(p.y,1.4))*(.55+.45*smoothstep(0.,.25,p.y));else if(info.x==9.||fract(info.x)>.2)p.xz*=p.y;}
  local=position;
  if(shape==3){
    // Six-sided crystal: the third number of a corner says which face it belongs to.
    n=vec3(p.x,p.y>.99||p.y<.2?.4*sign(p.y-.5):.15,p.z);
  }
  mat3 m=mat3(r0.x,r1.x,r2.x,r0.y,r1.y,r2.y,r0.z,r1.z,r2.z);
  vec3 w=m*p+vec3(r0.w,r1.w,r2.w);
  // The third column of a flat picture is free: it holds the height of the ground.
  over=shape==2&&r1.z>0.?(w.y-r0.z)/r1.z:1.;
  facing=shape==3?w:shape==4?m[0]*(2.*p.x/dot(m[0],m[0]))+m[1]*(2.*p.y/dot(m[1],m[1]))+m[2]/dot(m[2],m[2]):m*n;dye=tint;what=info;
  gl_Position=view*vec4(w,1.);
  // The still camera looks at everything from one side. The traveller stands in the middle of it, and light right before the eyes fades.
  seen=stand.w>0.?normalize(stand.xyz-w):eye;soft=stand.w>0.?smoothstep(.5,3.,gl_Position.w):1.;
}`
const fragment=`
in vec3 local,facing;in vec4 dye;flat in vec4 what;in vec3 seen;in float soft,over;uniform int shape;uniform float time;uniform vec4 stand;uniform sampler2D sigils;out vec4 result;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec3 rainbow(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
float line(float d,float w){return smoothstep(w,w*.35,abs(d));}
/** A line that is sharp at every distance: never thinner than a pixel, never softer than one. */
float fine(float d,float w,float px){return 1.-smoothstep(max(w,px*.55)-px*.5,max(w,px*.55)+px*.5,abs(d));}
/** Signed distance to a polygon with n sides around the middle. */
float sides(vec2 p,float n,float r,float lean){float w=atan(p.y,p.x)-lean,s=6.2832/n;return cos(floor(.5+w/s)*s-w)*length(p)-r;}
/** A band of runes, each made of a few strokes. y runs from -1 to 1 across the band. */
float runes(float turn,float y,float count,float key,float px){
  if(abs(y)>1.)return 0.;
  float g=turn*count,id=floor(g)+key*37.;vec2 u=vec2((fract(g)-.5)*2.5,y);float h=hash(vec2(id,3.)),j=hash(vec2(id,9.)),l=hash(vec2(id,15.)),e=.13;
  float q=fine(u.x-(h-.5)*.8,e,px)*step(abs(u.y),.74);
  if(j>.35)q=max(q,fine(u.y-u.x*(l>.5?.9:-.9),e,px)*step(abs(u.x),.62));
  if(l>.45)q=max(q,fine(u.y-(j-.5),e,px)*step(abs(u.x),.56));
  if(j<.4)q=max(q,fine(length(u-vec2(0.,(l-.5)*.5))-.4,e,px));
  return q;
}
/** Lines of a honeycomb. */
float comb(vec2 p){
  vec2 s=vec2(1.,1.732),a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b;g=abs(g);
  return smoothstep(.39,.47,max(dot(g,s*.5),g.x));
}
void main(){
  vec3 eye=normalize(seen),c=dye.rgb;float a=dye.a*soft*smoothstep(0.,1.,over),cover=.85,style=floor(what.x),t=what.y,seed=what.z;
  if(shape==0){
    vec3 n=normalize(facing);float f=1.-abs(dot(n,eye));vec2 s=vec2(atan(local.z,local.x),local.y);
    if(style==0.){c=mix(mix(vec3(1.),c,smoothstep(.0,.3,f)),c*.62,smoothstep(.45,.95,f));a*=1.-.6*smoothstep(.8,1.,f);cover=.95;}
    else if(style==1.){
      float flow=noise(vec2(s.x*2.+time*1.7,s.y*4.-time*2.4+seed));
      float band=smoothstep(.55,.82,flow);
      c=mix(c,vec3(1.),band*.6);a*=clamp(pow(f,1.6)*.95+.55*band+.12,0.,1.);cover=.55;
    }else if(style==2.){
      float l=comb(vec2(s.x*3.2,s.y*5.5)+vec2(0.,time*.25));
      c=mix(c,mix(rainbow(s.y*.4+s.x*.16+time*.35),vec3(1.),.35),seed);a*=clamp(l*.9+pow(f,2.)*.8+.22,0.,1.);cover=.6;
    }else if(style==3.){
      float w=noise(vec2(s.x*2.5-time*1.4,s.y*5.+time));
      c=mix(vec3(.025,.01,.05),c,clamp(pow(f,2.2)+.55*smoothstep(.62,.9,w),0.,1.));a*=.94;cover=1.;
    }else if(style==4.){a*=pow(f,2.4);cover=.35;}
    else{
      vec3 q=floor(n*3.1+.5);float h=hash(q.xy+q.z*7.);
      c=mix(mix(c,rainbow(h*.6+time*.12),.38),vec3(1.),.4*step(.55,h));a*=.18+.4*h*h+.5*pow(f,1.6);cover=.45;
    }
  }else if(shape==1){
    vec3 n=normalize(facing);float f=1.-abs(dot(n,eye));
    float y=local.y,w=atan(local.z,local.x),run=y*what.w;
    float edge=1.-smoothstep(.55,1.,f);
    if(style==0.){c=mix(mix(vec3(1.),c,smoothstep(.02,.26,f+.07*sin(run*1.4-time*26.))),c*.7,smoothstep(.4,.9,f));a*=1.-smoothstep(.72,1.,f);cover=.95;}
    else if(style==1.){
      float s=smoothstep(.1,.7,sin(w*2.+run*1.1-time*16.));
      c=mix(c*.85,vec3(1.),s*s*.6);a*=(.38+.62*s)*(1.-.4*smoothstep(.8,1.,f));cover=.8;
    }else if(style==2.||style==8.){
      float q=noise(vec2(w*1.6+seed,run*.55-time*9.))*.65+noise(vec2(w*3.,run*1.3-time*15.))*.35;
      c=mix(c*.75,mix(c,vec3(1.,.97,.8),.85),smoothstep(.35,.75,q)*edge);a*=smoothstep(.16,.45,q+edge*.35)*(.35+.65*edge);if(style==8.){c=mix(vec3(1.,.96,.78),c,smoothstep(0.,.45,y+.3*q));a*=1.-.7*y*y;}
    }else if(style==3.){
      float q=noise(vec2(w*2.2+seed,run*.7-time*11.));
      c=mix(c*.8,vec3(.93,.99,1.),smoothstep(.5,.8,q)*.85);a*=.88-.35*smoothstep(.7,1.,f);cover=.95;
    }else if(style==9.){c=mix(c,vec3(1.),y*.6);a*=y*y;}
    else if(style==4.){
      float s=.55+.45*sin(w*5.+seed+time*2.);
      a*=pow(1.-y,1.15)*(.3+.7*s)*(1.-.6*f);c=mix(c,vec3(1.),.45*s*(1.-y));cover=.4;
      // From near a column of light has no hard sides, and rises out of the ground softly.
      if(stand.w>0.||fract(what.x)>.05)a*=smoothstep(1.,.35,f)*smoothstep(0.,.06,y);
    }else if(style==5.){c=mix(vec3(.03,0.,.05),mix(c,vec3(1.),.25*f),smoothstep(.12,.7,f+.5*noise(vec2(w*2.,run*.8-time*13.))-.18));a*=1.-.5*smoothstep(.85,1.,f);cover=1.;}
    else if(style==6.){
      float s=sin(w*2.+y*13.-time*11.+seed),q=noise(vec2(w*2.-time*5.,y*7.));
      a*=(.2+.55*smoothstep(-.1,.8,s)+.3*q)*smoothstep(0.,.08,y)*smoothstep(1.,.72,y);c=mix(c,vec3(1.),.45*smoothstep(.5,1.,s));cover=.7;
    }else{c=mix(rainbow(run*.05-time*.8+seed),vec3(1.),1.-smoothstep(.05,.62,f));a*=edge;}
    if(fract(what.x)>.2)a*=smoothstep(0.,.6,y);
  }else if(shape==2||shape==4){
    vec2 p=local.xy;float r=length(p),w=atan(p.y,p.x),k=0.;
    vec2 leaf=vec2(p.x,-p.y)*.5+.5,cells=vec2(${GRID.map(v=>v+'.').join(',')}),leafX=dFdx(leaf)/cells,leafY=dFdy(leaf)/cells;
    if(r>1.&&style!=10.&&style!=23.&&style!=19.&&style!=29.)discard;
    if(style==0.){k=line(r-.86,.13)+.25*smoothstep(.2,.86,r)*step(r,.86);cover=.95;}
    else if(style==1.){
      float s=sin(w*3.+8.*log(r+.12)+time*5.);
      c=mix(vec3(.02,.0,.05),c,clamp(smoothstep(.55,.98,r)+.7*smoothstep(.5,.95,s)*r,0.,1.));k=smoothstep(1.,.93,r);cover=1.;
    }else if(style==2.){
      k=line(r-.95,.05)+line(r-.8,.035)+line(r-.42,.035)+line(abs(fract(w*3.8197)-.5)-.0,.12)*step(.8,r)*step(r,.95);
      for(int i=0;i<2;i++){float q=1e3;for(int j=0;j<3;j++){float an=float(j)*2.0944+float(i)*3.1416+time*.4;q=min(q,.4-dot(p,vec2(cos(an),sin(an))));}k+=line(q,.035)*step(r,.8);}
    }else if(style==3.){
      float outer=1.-r,inner=length(p-vec2(-.42,0.))-.92;
      k=smoothstep(0.,.05,outer)*smoothstep(0.,.05,inner);c=mix(c,vec3(1.),smoothstep(.12,0.,outer)+.5*smoothstep(.2,.4,inner));k*=step(0.,p.x+.3);
    }else if(style==4.){
      float s=0.;for(int i=0;i<7;i++){float an=float(i)*.8976+seed,q=w-an-.5*(noise(vec2(r*5.+float(i)*3.,seed))-.5)/max(r,.12);q=abs(mod(q+3.1416,6.2832)-3.1416)*r;s=max(s,smoothstep(.055*(1.15-r),.0,q));}
      k=s*step(r,t);c=mix(c,vec3(1.,.95,.7),s*.5*(1.-r));
    }else if(style==5.){k=(1.-r)*(1.-r);cover=.2;}
    else if(style==6.){
      k=line(r-.95,.05)+line(r-.72,.025);float q=abs(fract(w*1.90986)-.5);k+=smoothstep(.46,.5,q)*step(.76,r)*step(r,.92);
      float pace=t>0.?t:5.;vec2 d1=vec2(cos(-time*pace),sin(-time*pace)),d2=vec2(cos(-time*pace*.18),sin(-time*pace*.18));
      k+=line(d1.x*p.y-d1.y*p.x,.03)*step(0.,dot(d1,p))*step(r,.68)+line(d2.x*p.y-d2.y*p.x,.045)*step(0.,dot(d2,p))*step(r,.42);
    }else if(style==8.){
      float an=mod(w,1.0472)-.5236;vec2 q=r*vec2(cos(an),abs(sin(an)));
      k=line(q.y,.05)+line(q.y-(q.x-.45)*.6,.05)*step(.45,q.x)*step(q.x,.75)+line(q.x-.26,.04)*step(r,.4);k*=step(r,.97);
    }else if(style==9.){
      float an=abs(sin(w*4.)),s=pow(1.-r,1.4);k=s*(.35+pow(1.-an,3.)*1.6)+smoothstep(.3,0.,r);cover=.3;c=mix(c,vec3(1.),s*.6);
    }else if(style==10.){
      for(int i=0;i<3;i++){float o=(float(i)-1.)*.5,x=p.x-o+.28*p.y*p.y;float e=.13*(1.-p.y*p.y);k+=smoothstep(e,e*.2,abs(x));}
      k*=step(1.-2.*t,p.y);if(abs(p.y)>1.)discard;c=mix(c,vec3(1.),.45*k);
    }else if(style==11.){
      // A double helix in a ring of light.
      float x=.36*sin(p.y*4.6),e=.085;
      k=line(r-.9,.06)+step(r,.8)*(line(p.x-x,e)+line(p.x+x,e)+line(p.y-.34*sign(p.y),.045)*step(abs(p.x),abs(x))+line(p.y,.045)*step(abs(p.x),.0));
      c=mix(rainbow(p.y*.45+p.x*.2+.55),vec3(1.),.25);
    }else if(style==12.){
      vec2 q=p-vec2(-.2,0.);k=line(length(q*vec2(1.,1.12))-.42,.12);
      float curve=p.x-.2;k+=line(abs(p.y)-.62*pow(max(curve,0.),.8)*1.05,.12)*step(.12,p.x)*step(p.x,.74);
    }else if(style==13.){
      vec2 q=p-vec2(0.,.12);k=line(length(q)-.55,.12)*step(.0,max(q.y+.36,abs(p.x)-.3));
      k=max(k,line(p.y+.56,.1)*step(.2,abs(p.x))*step(abs(p.x),.74));k=max(k,line(abs(p.x)-.27,.09)*step(-.6,p.y)*step(p.y,-.34));
    }else if(style==14.){
      float q=min(p.y+.5,min(.42-dot(p,vec2(.866,.5)),.42-dot(p,vec2(-.866,.5))));k=line(q-.08,.1)*step(0.,q)+line(r-.94,.05);
    }else if(style==15.){
      float e=abs(p.x)*1.15+max(0.,-p.y)*.75;k=smoothstep(.86,.8,max(e,p.y));if(k<.01)discard;
      float rim=smoothstep(.62,.8,max(e,p.y));c=mix(c,vec3(1.,.95,.75),max(rim,line(p.x,.06)*.8));k*=.6+.4*rim;
    }else if(style==16.){
      // Ground that has changed: a stain without a sharp edge.
      float q=noise(p*2.6+seed)*.65+noise(p*7.+seed)*.35;k=smoothstep(.98,.3,r+(q-.5)*.75);c*=.82+.36*noise(p*9.+seed);cover=1.;
    }else if(style==17.){
      float q=noise(p*2.2+seed+vec2(time*.09,0.))*.6+noise(p*5.+seed-vec2(time*.05,0.))*.4;k=smoothstep(1.,.1,r)*smoothstep(.2,.75,q+.25*(1.-r));cover=1.;
    }else if(style==18.){
      // Five petals around a yellow heart.
      float b=.62+.36*cos(w*5.);k=step(r,b);c=mix(c*(.72+.4*r),vec3(1.,.86,.35),step(r,.24));cover=1.;
    }else if(style==19.){
      // Blades that lean outwards from one root.
      for(int i=0;i<5;i++){float o=(float(i)-2.)*.34,y=(p.y+1.)*.5,x=p.x-o*y*y*1.25-o*.2,h=1.-.16*abs(float(i)-2.)-.12*hash(vec2(seed,float(i)));k=max(k,step(abs(x),.095*(1.-y/h))*step(y,h));}
      c*=.62+.5*(p.y+1.)*.5;cover=1.;
    }else if(style==20.){
      float y=p.y,e=.3*(1.-y*y)*(1.-.35*y);k=step(abs(p.x-.12*y*y),e);c=mix(c,vec3(1.),.4*line(p.x-.12*y*y,.07));cover=.95;
    }else if(style==21.){
      vec2 q=abs(p)-vec2(.5,.78);float e=max(q.x,q.y);e=max(e,(abs(p.x)+abs(p.y)-1.08)*.7);k=step(e,0.);c=mix(c,vec3(1.),.55*smoothstep(-.14,-.02,e)+.25*step(p.x+p.y*.4,-.1));cover=1.;
    }else if(style==22.){
      vec2 q=abs(p);float e=max(q.x*.866+q.y*.5,q.y);k=step(e,.86)*(.3+.7*smoothstep(.55,.82,e));c=mix(c,vec3(1.),.3*smoothstep(.6,.84,e));cover=.6;
    }else if(style==23.){
      // Folds of a curtain of light, brighter at its lower hem.
      float x=p.x+.13*sin(p.y*2.+time*.35+seed),f=.5+.5*sin(x*9.+sin(x*4.+time*.3+seed)*1.6+time*.25),y=(p.y+1.)*.5;
      k=(.25+.75*f*f)*smoothstep(0.,.13,y)*pow(1.-y,.9)*smoothstep(1.,.55,abs(p.x));c=mix(c,vec3(.75,.55,1.),y*.6);cover=.12;
    }else if(style==24.){
      // Torn like cloth: a ragged gash with another space behind it, stars at three depths, and an edge that burns white.
      float x=p.x,taper=pow(max(0.,1.-abs(x)),.7),mid=.17*(noise(vec2(x*2.6+seed,seed))-.5)+.05*(noise(vec2(x*15.,seed+3.))-.5);
      float side=step(mid,p.y),open=t*taper*(.17+.2*noise(vec2(x*3.1+side*9.,seed+5.))+.07*noise(vec2(x*17.+side*4.,seed+8.))),d=abs(p.y-mid)-open;
      vec2 q=vec2(x,p.y)*vec2(what.w>0.?what.w:1.,1.);
      if(d<0.&&t>.01){
        float cloud=noise(q*2.6+vec2(time*.13,seed))*.6+noise(q*6.5-vec2(0.,time*.09))*.4,swirl=.5+.5*sin(q.x*5.+cloud*7.-time*1.3);
        c=mix(vec3(.018,.004,.06),mix(c,vec3(.32,.36,1.),swirl*.6),smoothstep(.42,.86,cloud)*.8);
        for(int i=0;i<3;i++){float z=9.+float(i)*8.;vec2 g=q*z+vec2(time*(.5-.14*float(i)),seed*3.),n=fract(g)-.5;float h=hash(floor(g)+seed);c+=step(.86,h)*smoothstep(.22,.02,length(n+.3*(h-.93)*4.))*(.6+.4*sin(time*4.+h*60.));}
        c=mix(c,vec3(1.,.93,.99),smoothstep(-.055,-.004,d));k=1.;cover=1.;
      }else{
        // Outside, light leaks along the edge and hair cracks run off it.
        float rough=abs(fract(x*5.+noise(vec2(x*3.,p.y*3.+seed))*2.2)-.5),leak=exp(-d*13.)*taper;
        k=(leak*.95+smoothstep(.07,.0,rough)*exp(-d*4.6)*taper*.75)*min(1.,t*3.);c=mix(c,vec3(1.),exp(-d*38.)*.9+.35*smoothstep(.05,.0,rough));cover=.45;
      }
    }else if(style==25.){
      vec2 g=p*(3.4+1.6*(1.-r))+seed,i0=floor(g),f0=fract(g);float a1=9.,a2=9.,id=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),h=vec2(hash(i0+o),hash(i0+o+17.)),v=o+h-f0;float q=dot(v,v);if(q<a1){a2=a1;a1=q;id=h.x;}else if(q<a2)a2=q;}
      float edge=sqrt(a2)-sqrt(a1),reach=smoothstep(t,t-.3,r)*smoothstep(1.,.72,r),glint=step(.72,id)*(.5+.5*sin(time*5.+id*40.));
      k=(smoothstep(.075,.0,edge)*.95+.1+.3*glint)*reach;c=mix(mix(c,rainbow(id+.1*time),.25),vec3(1.),smoothstep(.05,.0,edge)*.75+.25*glint);cover=.4;
    }else if(style==26.){
      // Space that was broken out like a pane of glass: whole pieces are missing in the middle, and behind them lies another sky.
      vec2 g=p*3.7+seed+7.,i0=floor(g),f0=fract(g),near=vec2(9.),next=vec2(9.);float a1=9.,a2=9.,id=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),h=vec2(hash(i0+o),hash(i0+o+17.)),v=o+h-f0;float q=dot(v,v);
        if(q<a1){a2=a1;next=near;a1=q;near=v;id=h.x;}else if(q<a2){a2=q;next=v;}}
      float side=sqrt(a2)-sqrt(a1),out1=length(p+near/3.7),out2=length(p+next/3.7),ragged=.66+.05*sin(w*3.+seed);
      bool gone=out1<ragged,rim=gone!=(out2<ragged);
      if(gone){
        vec2 q=p*(1.35-.35*r*r);float turn=.55*(1.-r)+time*.05;q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;
        float cloud=noise(q*2.7+vec2(time*.1,seed))*.6+noise(q*6.-vec2(0.,time*.07))*.4,vein=smoothstep(.09,.0,abs(noise(q*3.3+seed+vec2(0.,time*.06))-.5));
        c=mix(vec3(.012,.006,.05),mix(c,vec3(.34,.4,1.),.45*noise(q*1.7+9.)),clamp(smoothstep(.45,.88,cloud)*.85+vein*.3,0.,1.));
        for(int i=0;i<3;i++){float z=7.+float(i)*7.;vec2 u=q*z+vec2(time*(.22-.06*float(i)),seed*3.),n=fract(u)-.5;float h=hash(floor(u)+seed);c+=step(.86,h)*smoothstep(.24,.02,length(n))*(.55+.45*sin(time*3.+h*60.));}
        c=mix(c,mix(dye.rgb,vec3(1.),.75),rim?smoothstep(.2,.0,side):0.);k=1.;cover=1.;
      }else{
        // The pieces that still hold: cold glass, each with its own light, and cracks that run out to nothing.
        float fade=smoothstep(1.,.7,r),lit=smoothstep(.09,.0,side),glint=.5+.5*sin(id*40.+time*1.7),lean=.5+.5*dot(normalize(near+.001),vec2(-.6,.8));
        c=mix(mix(c,rainbow(id+.04*time),.22),vec3(1.),clamp(lit*.8+.35*glint*lean+(rim?smoothstep(.2,.0,side)*.8:0.),0.,1.));
        k=(lit*.85+.14+.22*glint*lean+(rim?smoothstep(.22,.0,side)*.7:0.))*fade;cover=.5;
      }
    }else if(style==27.){
      // The pen runs once around, so the circle is written into the air. The lines never get thinner than a pixel.
      float v=floor(seed),n=5.+mod(v,4.),px=max(fwidth(p.x)+fwidth(p.y),.002),turn=fract(w/6.2832+.75),pen=smoothstep(turn-.03,turn+.001,t*1.04);
      float thin=max(.011,px*1.1),bold=max(.02,px*1.5),m=mod(v,3.),spin2=time*(m==1.?-.35:.28);
      k=line(r-.965,bold)+line(r-.905,thin)*.8+line(r-.725,thin);
      if(r>.74&&r<.895){
        // Runes, each made of a few strokes.
        float count=16.+4.*mod(v,5.);vec2 g=vec2(turn*count,(r-.8175)/.0775);float id=floor(g.x)+v*37.;vec2 u=vec2((fract(g.x)-.5)*2.6,g.y);
        float h=hash(vec2(id,3.)),j=hash(vec2(id,9.)),l=hash(vec2(id,15.)),e=.26,q=0.;
        q=line(u.x-(h-.5)*.9,e)*step(abs(u.y),.72);
        if(j>.35)q=max(q,line(u.y-u.x*(l>.5?.9:-.9),e)*step(abs(u.x),.62));
        if(l>.45)q=max(q,line(u.y-(j-.5),e)*step(abs(u.x),.55));
        if(j<.4)q=max(q,line(length(u-vec2(0.,(l-.5)*.5))-.42,e));
        k+=q*step(px,.05)*.95+.3*step(.05,px);
      }
      // One or two stars whose points touch the inner ring.
      float skip=n<6.5?2.:3.;
      for(int s=0;s<2;s++){
        if(s==1&&m<1.)break;
        float big=s==0?.725:.46,lean=s==0?0.:spin2,near=9.,half1=sin(3.1416*skip/n)*big,far=cos(3.1416*skip/n)*big;
        for(int i=0;i<8;i++){if(float(i)>=n)break;float an=(float(i)+.5*skip)*6.2832/n+lean;vec2 d1=vec2(cos(an),sin(an));if(abs(dot(p,vec2(-d1.y,d1.x)))<half1)near=min(near,abs(dot(p,d1)-far));}
        k+=line(near,thin)*(s==0?.95:.75);
      }
      if(m>0.)k+=line(r-.46,thin)*.8;
      k+=line(r-(m==2.?.3:.2),thin)+line(r-.08,thin)*step(m,1.5);
      // A small circle sits on every point of the star, and rests on nothing else.
      float an=mod(w+3.1416/n,6.2832/n)-3.1416/n,sat=length(r*vec2(cos(an),sin(an))-vec2(.725,0.));
      if(sat<.115){k=line(sat-.1,thin)*1.1+smoothstep(.05,.03,sat)*.9;}
      // Light pools in the middle and runs along the rim.
      float run=pow(.5+.5*cos(w*2.-time*(1.4+.3*m)),12.);
      k=clamp(k,0.,1.);float ink=k;k=k*pen*(.78+.3*run)+pen*.045;
      c=mix(c*(.72+.28*ink),vec3(1.),clamp(.1*ink+.55*run*step(.9,r),0.,.7));cover=mix(.2,.92,ink);
    }else if(style==29.){
      // Written from the top, once around. A light runs through the strokes.
      vec4 ink=textureGrad(sigils,(vec2(mod(seed,cells.x),floor(seed/cells.x))+leaf)/cells,leafX,leafY);
      float pen=smoothstep(fract(w/6.2832+.75)-.04,fract(w/6.2832+.75)+.001,t*1.05),run=pow(.5+.5*sin(r*5.-time*1.7),6.);
      k=(ink.r*1.15+ink.g*(.42+.3*run))*pen;c=mix(c,vec3(1.),clamp(ink.r*(.3+.5*run),0.,.8));cover=mix(.18,.94,ink.r);
    }
    else if(style==30.){
      vec2 q=p*(1.1-.2*r*r);float turn=.4*r+time*.02;q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;
      float cloud=noise(q*2.3+seed)*.6+noise(q*5.1-seed+time*.04)*.4;vec3 dark=mix(vec3(.02,.018,.07),c*.16,.5);
      c=mix(dark,c*.62,smoothstep(.46,.92,cloud)*.6*(1.-.5*r))+dye.rgb*.3*smoothstep(.8,1.,r);
      for(int i=0;i<2;i++){vec2 g=q*(7.+7.*float(i))+seed*3.,n=fract(g)-.5;float h=hash(floor(g)+seed);c+=step(.8,h)*smoothstep(.26,.02,length(n))*(.5+.5*sin(time*1.6+h*60.));}
      k=smoothstep(1.,.9,r)*t;cover=1.;
    }
    else if(style==31.){
      // Five ways to build a barrier. All of them are thin light on a skin that can hardly be seen.
      float px=max(length(vec2(dFdx(r),dFdy(r)))*1.15,.0012),v=floor(seed),turn=fract(w/6.2832+.75),pen=smoothstep(turn-.05,turn+.001,t*1.06),hair=0.,film=0.;
      if(v==0.){
        // A hexagon filled with cells.
        float e=sides(p,6.,.83,.5236),i=sides(p,6.,.69,.5236);k=fine(e,.007,px)+fine(e+.035,.002,px);hair=fine(i,.004,px);
        if(e<0.){vec2 q=p*7.4,s=vec2(1.,1.732),a1=mod(q,s)-s*.5,b1=mod(q-s*.5,s)-s*.5,g=abs(dot(a1,a1)<dot(b1,b1)?a1:b1);float d=.5-max(dot(g,s*.5),g.x),lit=hash(floor((q-(dot(a1,a1)<dot(b1,b1)?a1:b1))*3.)+.5);
          float beat=.5+.5*sin(length(q)*1.5-time*3.+lit*4.);hair+=fine(d,.012,px*7.4)*step(i,0.)*(.35+.65*beat);film=.12*step(i,0.)*step(.62,lit)*beat;}
        else if(e>px)discard;
        float c6=mod(w,1.0472)-.5236;k+=fine(length(r*vec2(cos(c6),sin(c6))-vec2(.9,0.))-.035,.004,px);
      }else if(v==1.){
        // Two squares that turn against each other in a ring.
        float a1=sides(p,4.,.62,time*.22),a2=sides(p,4.,.62,.7854-time*.16),b1=sides(p,4.,.4,-time*.3);
        k=fine(r-.965,.006,px)+fine(r-.93,.002,px)+fine(a1,.006,px)+fine(a2,.006,px);hair=fine(a1+.03,.002,px)+fine(a2+.03,.002,px)+fine(b1,.004,px)+fine(r-.4,.003,px)+fine(r-.27,.004,px);
        hair+=fine(mod(w,.3927)-.19635,.004/max(r,.1),px/max(r,.1))*step(.88,r)*step(r,.93);film=.05*step(max(a1,a2),0.);
      }else if(v==2.){
        // A flower: twelve circles that all go through the middle.
        k=fine(r-.965,.006,px)+fine(r-.88,.003,px);
        for(int i=0;i<12;i++){float an=float(i)*.5236+time*.07;hair+=.7*fine(length(p-.42*vec2(cos(an),sin(an)))-.42,.003,px);}
        k+=fine(r-.42,.004,px)*.8;hair+=fine(fract(turn*96.)-.5,.12,px*15.)*step(.895,r)*step(r,.95);film=.07*pow(.5+.5*cos(w*6.-time*.42),3.)*step(r,.84);
      }else if(v==3.){
        // Broken rings, like the works of a lock.
        for(int i=0;i<4;i++){float o=.95-.15*float(i),z=time*(.18+.11*float(i))*(i%2==0?1.:-1.),cut=fract((w+z)/6.2832*(3.+float(i))),on=step(.12,cut);
          k+=(fine(r-o,.006,px)+fine(r-o+.055,.003,px))*on;hair+=fine(fract(cut*8.)-.5,.06,px*float(24+8*i)/(6.2832*max(r,.1)))*on*step(o-.05,r)*step(r,o-.018);k+=fine(cut-.12,.0,px*float(3+i)/(6.2832*max(r,.1)))*step(o-.055,r)*step(r,o);}
        hair+=fine(sides(p,3.,.17,time*.3),.004,px)+fine(sides(p,3.,.17,1.0472+time*.3),.004,px);film=.05*step(r,.95);
      }else{
        // The great one: two bands of runes, a star with twelve points, seats for the emblems, and a sun.
        k=fine(r-.985,.006,px)+fine(r-.965,.002,px)+fine(r-.868,.004,px)+fine(r-.66,.005,px)+fine(r-.575,.003,px)+fine(r-.2,.005,px);
        k+=runes(turn+time*.006,(r-.9165)/.038,64.,4.,px*26.)+.85*runes(1.-turn+time*.009,(r-.6175)/.032,44.,7.,px*31.);
        float near=9.,o=time*.05;for(int i=0;i<12;i++){float an=float(i)*.5236+o;near=min(near,abs(dot(p,vec2(cos(an),sin(an)))-.149));}
        hair=fine(near,.003,px)*step(r,.575)*step(.2,r);
        float an=mod(w-o*.5+.3927,.7854)-.3927,sat=length(r*vec2(cos(an),sin(an))-vec2(.764,0.));hair+=fine(sat-.088,.004,px)+fine(sat-.062,.002,px);k+=1.-smoothstep(.018,.018+px,sat);hair+=fine(an*r,.002,px)*(step(.66,r)*step(r,.676)+step(.852,r)*step(r,.868));
        float ray=abs(fract(turn*24.+time*.05)-.5);hair+=step(ray,.5*(1.-(r-.09)/.09))*step(.09,r)*step(r,.18)*.8;k+=fine(r-.075,.004,px);film=.045+.05*smoothstep(.2,.0,r);
      }
      // A light runs along the lines, and the edge of the skin catches it.
      float run=pow(.5+.5*cos(w*3.-time*1.7+r*6.),10.),ink=clamp(k+hair*.62,0.,1.),haze_=.05*exp(-abs(r-.96)*18.);
      float glass=step(.25,fract(seed))*smoothstep(1.,.95,r)*pen;
      c=mix(mix(c*.16,c,clamp(ink+film*2.+haze_*6.+1.-glass,0.,1.)),vec3(1.),clamp(ink*(.16+.6*run),0.,.85));k=max(ink*(.9+.1*run)*pen,max((film+haze_)*pen,.34*glass));cover=mix(mix(.12,.95,glass),.95,ink);
    }else if(style==32.){
      float px=max(fwidth(r),.0015);k=fine(r-.985,.006,px)+.32*pow(smoothstep(.62,.985,r),5.)*step(r,.985);c=mix(c,vec3(1.),.7*smoothstep(.96,.985,r));cover=.3;
    }else if(style==33.){
      vec2 q=abs(p);float x=pow(max(0.,1.-q.x),2.2)*exp(-q.y*46.),y=pow(max(0.,1.-q.y),3.)*exp(-q.x*60.),o=exp(-r*13.);k=(x+.55*y+o*1.3+.22*pow(1.-r,3.))*(1.-smoothstep(.9,1.,r));c=mix(c,vec3(1.),clamp(x+y+o*1.6,0.,1.));cover=.15;
    }
    // A curved skin catches light where it is seen from the side.
    if(shape==4&&style==31.){float e=pow(1.-abs(dot(normalize(facing),eye)),2.5);k=max(k,.5*e*smoothstep(1.,.97,r)*smoothstep(.5,1.,t));c=mix(c,vec3(1.),.25*e);}
    a*=clamp(k,0.,1.);
  }else{
    vec3 n=normalize(cross(dFdx(facing),dFdy(facing)));if(dot(n,eye)<0.)n=-n;
    float d=max(0.,dot(n,normalize(vec3(-.52,.74,.43)))),f=pow(1.-abs(dot(n,eye)),2.);
    c=mix(c*(.45+.75*d)+.35*f,mix(c,vec3(1.),.35+.4*d),what.w);cover=1.;
  }
  if(a<.01)discard;
  a=min(a,1.);result=vec4(c*a,a*cover);
}`

const mesh=(gl:GL,points:number[])=>new Mesh(gl,points.length/3,[{data:new Float32Array(points),size:3},
  ...Array.from({length:5},()=>({data:new Float32Array(VFX_LIMIT*4),size:4,instanced:true}))])
function points():Record<Shape,number[]>{
  const ball:number[]=[],pipe:number[]=[],gem:number[]=[],quad=(out:number[],a:number[],b:number[],c:number[],d:number[])=>out.push(...a,...b,...c,...a,...c,...d)
  const at=(i:number,j:number)=>{const a=i/20*PI*2,b=j/12*PI;return [sin(b)*cos(a),cos(b),sin(b)*sin(a)]}
  for(let j=0;j<12;j++)for(let i=0;i<20;i++)quad(ball,at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  const wall=(i:number,y:number)=>{const a=i/16*PI*2;return [cos(a),y,sin(a)]}
  for(let j=0;j<6;j++)for(let i=0;i<16;i++)quad(pipe,wall(i,j/6),wall(i+1,j/6),wall(i+1,(j+1)/6),wall(i,(j+1)/6))
  const rim=(i:number,y:number,r:number)=>{const a=i/6*PI*2;return [cos(a)*r,y,sin(a)*r]}
  for(let i=0;i<6;i++){
    gem.push(0,0,0,...rim(i,.24,1),...rim(i+1,.24,1))
    quad(gem,rim(i,.24,1),rim(i+1,.24,1),rim(i+1,.7,.62),rim(i,.7,.62))
    gem.push(...rim(i,.7,.62),...rim(i+1,.7,.62),0,1,0)
  }
  const dome:number[]=[],skin=(i:number,j:number)=>{const a=i/56*PI*2,o=j/9;return [cos(a)*o,sin(a)*o,1-o*o]}
  for(let j=0;j<9;j++)for(let i=0;i<56;i++)quad(dome,skin(i,j),skin(i+1,j),skin(i+1,j+1),skin(i,j+1))
  return {ball,pipe,gem,dome,card:[-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]}
}

export class VfxPainter {
  private shader:Shader
  private meshes:Record<Shape,Mesh>
  private sigils:WebGLTexture
  private parts=Array.from({length:5},()=>new Float32Array(VFX_LIMIT*4))
  /** Where the eyes of the traveller are. Not set for the camera over the map. */
  stand?:Vec3
  /** While the land is somewhere else than the simulation says, the shapes go with it. */
  move?:(p:Vec3)=>Vec3
  constructor(private gl:GL){
    this.shader=new Shader(gl,vertex,fragment,['position','r0','r1','r2','tint','info'])
    this.sigils=sigilTexture(gl)
    const p=points()
    this.meshes=Object.fromEntries(SHAPES.map(s=>[s,mesh(gl,p[s])])) as Record<Shape,Mesh>
  }
  /** Draws over a finished scene. Expects its depth buffer to be bound. */
  draw(vfx:Vfx,view:Float32Array){
    if(!vfx.total)return
    const {gl,shader,parts}=this
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    gl.activeTexture(gl.TEXTURE0+UNIT);gl.bindTexture(gl.TEXTURE_2D,this.sigils);gl.activeTexture(gl.TEXTURE0)
    shader.use().int('sigils',UNIT).mat4('view',view).float('time',vfx.time).vec3('eye',vfx.eye).vec4('stand',this.stand?[...this.stand,1]:[0,0,0,0])
    // Crystals are solid. The rest glows over them, back faces first for dark balls and portals.
    for(const shape of ['gem','ball','dome','pipe','card'] as const){
      const n=vfx.count[shape],data=vfx.data[shape]
      if(!n)continue
      gl.depthMask(shape==='gem')
      for(let i=0;i<n;i++)for(let k=0;k<5;k++)for(let j=0;j<4;j++)parts[k][i*4+j]=data[i*STRIDE+k*4+j]
      if(this.move)for(let i=0;i<n;i++){const at=this.move([parts[0][i*4+3],parts[1][i*4+3],parts[2][i*4+3]]);for(let k=0;k<3;k++)parts[k][i*4+3]=at[k]}
      parts.forEach((p,k)=>this.meshes[shape].update(k+1,p,n*4))
      // Each round shape shows its near half only, so its pattern stays readable.
      if(shape==='ball'){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK)}else gl.disable(gl.CULL_FACE)
      shader.int('shape',SHAPES.indexOf(shape));this.meshes[shape].draw(n)
    }
    gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true)
  }
}
