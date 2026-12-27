import {Mesh,Shader,type GL,type Vec3} from './gl'

const DROPS=3200
const vertex=`
in vec2 corner;in vec4 seed;uniform mat4 view;uniform vec3 middle,right;uniform vec4 field;uniform vec2 drop;uniform float time;out float fade;
void main(){
  // field: width of the shower, its height, its lower end, and the share of drops that fall. Every place follows from the world,
  // not from the picture, so zooming and moving never carry the drops along.
  float wide=field.x,high=field.y,low=field.z;
  float y=low+mod(seed.z*high-time*(8.5+3.*seed.w)-low,high),up=(y-low)/high;
  vec2 p=seed.xy*wide+vec2(time*.7-y*.11,time*.25-y*.035);p=middle.xz+mod(p-middle.xz+wide*.5,wide)-wide*.5;
  vec3 at=vec3(p.x,y,p.y)+normalize(vec3(-.11,1.,-.035))*corner.y*drop.y+right*corner.x*drop.x;
  fade=step(seed.w,field.w)*smoothstep(0.,.05,up)*smoothstep(1.,.85,up)*(.55+.45*fract(seed.w*37.))*(.55-.45*corner.y);
  gl_Position=seed.w<=field.w?view*vec4(at,1.):vec4(2.,2.,2.,1.);
  // Right before the eye of the traveller nothing falls. The camera over the map has no such depth.
  if(gl_Position.w!=1.)fade*=smoothstep(.9,2.6,gl_Position.w);
}`
const fragment=`in float fade;uniform float light;out vec4 result;
void main(){float a=min(1.,fade)*.55;result=vec4(vec3(.8,.89,.98)*light*a,a);}`

/** Falling rain. Every drop is a thin quad whose place follows from the time, so nothing is uploaded while it rains. */
export class RainPainter {
  private shader:Shader
  private mesh:Mesh
  constructor(private gl:GL){
    this.shader=new Shader(gl,vertex,fragment,['corner','seed'])
    const seeds=new Float32Array(DROPS*4)
    // Fixed scatter: the drops need no randomness at run time. The last number decides from which strength on a drop shows.
    const roll=(n:number)=>{const v=Math.sin(n*127.1+3.7)*43758.5453;return v-Math.floor(v)}
    for(let i=0;i<DROPS;i++)seeds.set([roll(i),roll(i+.31),roll(i+.67),(i+.5)/DROPS],i*4)
    this.mesh=new Mesh(gl,6,[{data:new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),size:2},{data:seeds,size:4,instanced:true}])
  }
  draw(amount:number,view:{matrix:Float32Array;right:Vec3},middle:Vec3,half:number,tall:number,pitch:number,width:number,time:number){
    if(amount<.02)return
    const {gl}=this,pixel=half*2/width,{sin,cos,max,min,ceil,log2}=Math
    // The shower fills the whole picture, also a tall one. Its size changes only in steps, or every drop would jump while the viewer zooms.
    const high=18,flat=max(half,(half*tall+high*.5*cos(pitch))/max(.3,sin(pitch))),wide=8*2**ceil(log2(max(1,flat*2/8))),low=Math.floor((middle[1]-7)/4)*4
    // As many drops for each part of the picture from near and from afar.
    const share=min(1,amount*(wide*wide)/(flat*half*4)*.62)
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
    this.shader.use().mat4('view',view.matrix).vec3('middle',middle).vec3('right',view.right).float('time',time).float('light',.9)
      .vec4('field',[wide,high,low,share]).vec2('drop',max(.007,pixel*.5),.16+min(.42,half*.015))
    this.mesh.draw(DROPS)
    gl.disable(gl.BLEND);gl.depthMask(true)
  }
}
