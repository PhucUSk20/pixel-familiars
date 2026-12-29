import {Mesh,Shader,type GL,type Vec3} from './gl'
import {chainLink} from './ruin-stone'
import {LINKS,PARTS,type Ruin} from './ruin'
import {dissolving} from './seal-stone'

const out=`
out vec3 world,facing;out vec4 tint;out float near,leafy,fade;uniform mat4 view;uniform vec3 ember;
vec3 spin(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
/** What is not there yet, or not any more, is light. */
void finish(vec4 paint,float shown,float heat){
  near=leafy=0.;fade=1.-shown;
  // Below zero it withers: the colour leaves it.
  float ash=clamp(-heat,0.,1.);paint.rgb=mix(paint.rgb,dot(paint.rgb,vec3(.4,.45,.15))*vec3(.62,.5,.46),ash);paint.a*=1.-ash;
  heat=clamp(max(heat,smoothstep(.0,.6,fade)),0.,1.);
  tint=mix(paint,vec4(paint.rgb*.45+ember*.6,max(paint.a,.62)),heat*.85);
  gl_Position=shown<=.004?vec4(2.,2.,2.,1.):view*vec4(world,1.);
}`
/**
 * The stones of a ruin. Three numbers of four belong to each: place and size, turn, and what is shown.
 * What grows has a time of birth in every corner (normal.w) and a point on its middle line (blend), from which it swells.
 */
const stoneVertex=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;in vec3 blend;uniform float time;uniform vec4 poses[${PARTS*3}];`+out+`
void main(){
  int i=int(slot+.5)*3;vec4 a=poses[i],q=poses[i+1],s=poses[i+2];
  float birth=max(normal.w,0.),on=s.z*1.16-birth,g=s.z>=1.?1.:smoothstep(0.,.16,on);
  vec3 p=mix(blend,position,g);
  if(s.w>0.)p+=s.w*vec3(sin(time*.8+blend.x*.5+blend.z*.3),.5*sin(time*1.1+blend.x*.4),cos(time*.66+blend.z*.5));
  world=a.xyz+spin(p*a.w,q);facing=spin(normal.xyz,q);
  finish(color,g<=0.?0.:s.x,max(s.y,s.z>=1.?0.:(1.-smoothstep(.04,.3,on))*.8));
}`
const linkVertex=`
in vec3 position;in vec4 normal;in vec4 color;in float slot;in vec4 spot,turn,state;`+out+`
void main(){world=spot.xyz+spin(position*spot.w,turn);facing=spin(normal.xyz,turn);finish(color,state.x,state.y);}`

/** Draws the ruin of a world with the light of its map. It is on the graphics card only while it lasts. */
export class RuinPainter{
  private stones:Shader
  private chains:Shader
  private stonesShadow:Shader
  private chainsShadow:Shader
  private body?:Mesh
  private links?:Mesh
  site?:Ruin
  constructor(gl:GL,fragment:string,shadow:string){
    this.gl=gl
    const corners=['position','normal','color','slot'],paint=dissolving(fragment)
    this.stones=new Shader(gl,stoneVertex,paint,[...corners,'blend']);this.stonesShadow=new Shader(gl,stoneVertex,shadow,[...corners,'blend'])
    this.chains=new Shader(gl,linkVertex,paint,[...corners,'spot','turn','state']);this.chainsShadow=new Shader(gl,linkVertex,shadow,[...corners,'spot','turn','state'])
  }
  private readonly gl:GL
  /** Take in the ruin of this frame. Answers whether it is another one than before. */
  sync(site?:Ruin){
    if(site===this.site)return false
    this.dispose();this.site=site
    if(site){
      const {count,attributes}=site.body();this.body=new Mesh(this.gl,count,attributes)
      const link=chainLink().attributes();this.links=new Mesh(this.gl,link.count,[...link.attributes,...[0,1,2].map(()=>({data:new Float32Array(LINKS*4),size:4,instanced:true}))])
    }
    return true
  }
  dispose(){this.body?.dispose();this.links?.dispose();this.body=this.links=this.site=undefined}
  /** `prepare` hands over the camera and the light. */
  draw(prepare:(shader:Shader)=>Shader,shadow=false){
    const {site,body,links}=this;if(!site||!body||!links)return
    prepare(shadow?this.stonesShadow:this.stones).vec4('poses',site.poses).vec3('ember',site.light as Vec3);body.draw()
    if(!site.linked)return
    const n=site.linked*4;[site.spots,site.turns,site.states].forEach((data,i)=>links.update(4+i,data,n))
    prepare(shadow?this.chainsShadow:this.chains).vec3('ember',site.light as Vec3);links.draw(site.linked)
  }
}
