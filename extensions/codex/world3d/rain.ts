import {Mesh,Shader,type GL,type Vec3} from './gl'

const DROPS=1500
const vertex=`
in vec2 corner;in vec4 seed;uniform mat4 view;uniform vec3 middle,right;uniform vec4 field;uniform float time,amount;out float fade;
void main(){
  // field: width of the shower, its height, half the width of a drop, and its length.
  float wide=field.x,high=field.y,speed=17.+6.*seed.w;
  vec2 p=seed.xy*wide+vec2(time*1.6,time*.5);p=middle.xz+mod(p-middle.xz,wide)-wide*.5;
  float fall=fract(seed.z+time*speed/high);
  vec3 way=normalize(vec3(.11,-1.,.035)),at=vec3(p.x,middle.y+high*(.86-fall),p.y)+way*vec3(1.)*corner.y*field.w+right*corner.x*field.z;
  at.xz+=way.xz*fall*high;
  fade=step(seed.w,amount)*smoothstep(0.,.08,fall)*(.55+.45*seed.w)*(.5+.5*corner.y);
  gl_Position=fade>0.||amount>seed.w?view*vec4(at,1.):vec4(2.,2.,2.,1.);
}`
const fragment=`in float fade;uniform float light;out vec4 result;
void main(){float a=fade*.72;result=vec4(vec3(.8,.89,.98)*light*a,a);}`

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
  draw(amount:number,view:{matrix:Float32Array;right:Vec3},middle:Vec3,half:number,width:number,time:number){
    if(amount<.02)return
    const {gl}=this,pixel=half*2/width
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
    this.shader.use().mat4('view',view.matrix).vec3('middle',middle).vec3('right',view.right).float('time',time).float('amount',amount).float('light',.9)
      .vec4('field',[half*2.9,half*1.9+8,Math.max(.014,pixel*.62),.34+half*.022])
    this.mesh.draw(DROPS)
    gl.disable(gl.BLEND);gl.depthMask(true)
  }
}
