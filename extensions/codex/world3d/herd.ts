import type {GL,Shader,Vec3} from './gl'
import {SEAT,type Body} from './bodies'

/** Many small bodies. Each shape goes to the GPU once. Every frame only says where each one stands, how large it is and how
    it is bent, and the GPU bends it. So a full map of spirits costs a small table instead of every corner of every body. */

/** Ways to bend a body, with what `Pose` holds after the kind. `pose()` in the shader and `bent` below do the same. */
export const POSE={
  plain:0,
  /** swing, bow, lean, sit; sway, breath, open eyes, height of the eyes */spirit:1,
  /** how far x follows y, and y follows x */shear:2,
  /** how far */shift:3,
  /** line, lift, drop */rod:4,
  /** cosine and sine, around the axis from side to side */pitch:5,
  /** cosine and sine, around the axis from front to back */roll:6,
  /** phase */kite:7,
  /** two phases, pitch, tip */boat:8,
  /** phase */cloud:9,
  /** phase, waves, reach, height; lift */fish:10,
  /** how far a wing reaches aside, and up */wing:11,
  /** side */folded:12,
  /** hop, forward, breath */frog:13,
  /** flap */flying:14,
  /** width, cosine and sine of the neck */perched:15,
  /** stroke, tilt; -, -; open eyes, height of the eyes */rower:16,
  /** width, height, bent at the joint, lifted; joint of the lower limb, legs; joint; - ; five angles */limb:17,
} as const
export type Pose=readonly number[]
export const PLAIN:Pose=[POSE.plain]
/** Four texels of a pose. The last is the light of the water or the glow, unless the body is a limb. */
const PARAMS=16,TEXELS=6,FLOATS=TEXELS*4,PER=128
/** More small bodies than this are never in one picture. */
export const MOST=6144

const n=(v:number)=>v.toFixed(5)
/** Shared by everything that draws a herd: `small` gives the point, the direction and the colour of one corner. */
export const herdVertex=`
in vec3 position;in vec4 normal;in vec4 color;
uniform mat4 view;uniform highp sampler2D herd;uniform int first;
vec2 turned(vec2 p,float angle){float c=cos(angle),s=sin(angle);return vec2(p.x*c-p.y*s,p.y*c+p.x*s);}
void seat(inout vec3 p,float sit){
  if(p.y<.36){float low=1.-p.y/.36;p.z+=sit*.1*low;p.x*=1.+.25*sit*low;p.y*=1.-${n(SEAT/.36)}*sit;}else p.y-=${n(SEAT)}*sit;
}
vec3 pose(vec3 p,int kind,vec4 a,vec4 b,vec4 c,vec4 d){
  if(kind==${POSE.spirit}){
    p.y=b.w+(p.y-b.w)*b.z;
    if(p.y<.36)p.z+=a.x*(p.x>0.?.075:-.075)*(1.-p.y/.36);
    else if(abs(a.y)>.01){float y=p.y-.36,z=p.z,cb=cos(a.y),sb=sin(a.y);p.y=.36+y*cb-z*sb;p.z=z*cb+y*sb;}
    p.z+=p.y*p.y*a.z;p.x+=(a.x*.02+b.x)*p.y;p.y*=b.y;
    if(a.w>.01)seat(p,a.w);
  }else if(kind==${POSE.shear}){p.x+=p.y*a.x;p.y+=p.x*a.y;}
  else if(kind==${POSE.shift})p+=a.xyz;
  else if(kind==${POSE.rod})p.y+=p.y<.03?a.x:a.y*p.z-a.z;
  else if(kind==${POSE.pitch})p.yz=vec2(p.y*a.x+p.z*a.y,p.z*a.x-p.y*a.y);
  else if(kind==${POSE.roll})p.xy=vec2(p.x*a.x-p.y*a.y,p.y*a.x+p.x*a.y);
  else if(kind==${POSE.kite}){if(p.y<-.5)p.x+=.1*sin(a.x+p.y*7.);}
  else if(kind==${POSE.boat}){
    if(p.z<-1.04){float far=-1.04-p.z;p.x+=.13*far*sin(a.x-far*4.2+p.y*2.);p.y+=.09*far*sin(a.y-far*3.);}
    else{p.y+=p.z*a.z;p.x+=p.y*a.w;}
  }else if(kind==${POSE.cloud})p*=1.+.07*sin(a.x+p.x*5.+p.z*3.);
  else if(kind==${POSE.fish}){float tail=max(0.,.5-p.z);p.x+=sin(a.x-tail*a.y)*tail*a.z;p.y=p.y*a.w+b.x;}
  else if(kind==${POSE.wing}){p.y+=p.x*a.y;p.x*=a.x;}
  else if(kind==${POSE.folded})p=vec3(a.x*(.05+p.x*.05),-p.x*.26-.02,p.z*.8-p.x*.5);
  else if(kind==${POSE.frog}){
    if(a.x!=0.){if(p.z<0.)p.z*=1.+1.1*a.x;p.y*=1.-.16*a.x;p.y+=(p.z*.45+.1)*a.x*a.y;}
    else{p.y*=1.+a.z;p.x*=1.-a.z*.5;}
  }else if(kind==${POSE.flying}){p.y-=.02*a.x;if(p.y<.13)p.y=.16;}
  else if(kind==${POSE.perched}){p.x*=a.x;if(p.y>.1){float y=p.y-.1,z=p.z;p.y=.1+y*a.y-z*a.z*.8;p.z=z*a.y+y*a.z;}}
  else if(kind==${POSE.rower}){p.y=b.w+(p.y-b.w)*b.z;seat(p,1.);p.z+=p.y*.08*a.x;p.y+=p.x*a.y;}
  else if(kind==${POSE.limb}){
    p*=vec3(a.x,a.y,a.x);
    if(b.w!=0.)p.yz=turned(p.yz,a.z);
    p+=b.xyz;p.yz=turned(p.yz,d.x);p.xy=turned(p.xy,d.y);p.xz=turned(p.xz,-d.z);p+=c.xyz;
    if(c.w!=0.){float h=p.y-.5;p.y=.5+h*cos(d.w)-p.z*sin(d.w);p.z=p.z*cos(d.w)+h*sin(d.w);}
    p.y+=a.w;
  }
  return p;
}
void small(out vec3 p,out vec3 n,out vec4 light){
  int i=first+gl_InstanceID;ivec2 at=ivec2(i%${PER}*${TEXELS},i/${PER});
  #define TEXEL(k) texelFetch(herd,at+ivec2(k,0),0)
  vec4 place=TEXEL(0),state=TEXEL(1),d=TEXEL(5);int kind=int(state.y+.5);
  p=pose(position,kind,TEXEL(2),TEXEL(3),TEXEL(4),d);
  float s=sin(place.w),c=cos(place.w);
  p=place.xyz+vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)*state.x;
  n=vec3(normal.x*c+normal.z*s,normal.y,normal.z*c-normal.x*s);
  light=vec4(mix(color.rgb,d.rgb,state.w),max(color.a,state.z));
}`

const {sin,cos,abs,max}=Math
/** The same as the shader, for tests: a point of a body after it is bent. */
export function bent(pose:Pose,point:Vec3):Vec3{
  let [x,y,z]=point;const [kind,a=0,b=0,c=0,d=0,e=0,f=0,g=0,h=0,i=0,j=0,k=0,l=0,m=0,o=0,q=0,r=0]=pose
  const seat=(sit:number)=>{if(y<.36){const low=1-y/.36;z+=sit*.1*low;x*=1+.25*sit*low;y*=1-SEAT/.36*sit}else y-=SEAT*sit}
  const turned=(u:number,v:number,t:number):[number,number]=>[u*cos(t)-v*sin(t),v*cos(t)+u*sin(t)]
  if(kind===POSE.spirit){
    y=h+(y-h)*g
    if(y<.36)z+=a*(x>0?.075:-.075)*(1-y/.36)
    else if(abs(b)>.01){const [u,v]=turned(y-.36,z,b);y=.36+u;z=v}
    z+=y*y*c;x+=(a*.02+e)*y;y*=f
    if(d>.01)seat(d)
  }else if(kind===POSE.shear){x+=y*a;y+=x*b}
  else if(kind===POSE.shift){x+=a;y+=b;z+=c}
  else if(kind===POSE.rod)y+=y<.03?a:b*z-c
  else if(kind===POSE.pitch)[y,z]=[y*a+z*b,z*a-y*b]
  else if(kind===POSE.roll)[x,y]=[x*a-y*b,y*a+x*b]
  else if(kind===POSE.kite){if(y<-.5)x+=.1*sin(a+y*7)}
  else if(kind===POSE.boat){
    if(z<-1.04){const far=-1.04-z;x+=.13*far*sin(a-far*4.2+y*2);y+=.09*far*sin(b-far*3)}else{y+=z*c;x+=y*d}
  }else if(kind===POSE.cloud){const s=1+.07*sin(a+x*5+z*3);x*=s;y*=s;z*=s}
  else if(kind===POSE.fish){const tail=max(0,.5-z);x+=sin(a-tail*b)*tail*c;y=y*d+e}
  else if(kind===POSE.wing){y+=x*b;x*=a}
  else if(kind===POSE.folded)[x,y,z]=[a*(.05+x*.05),-x*.26-.02,z*.8-x*.5]
  else if(kind===POSE.frog){if(a){if(z<0)z*=1+1.1*a;y*=1-.16*a;y+=(z*.45+.1)*a*b}else{y*=1+c;x*=1-c*.5}}
  else if(kind===POSE.flying){y-=.02*a;if(y<.13)y=.16}
  else if(kind===POSE.perched){x*=a;if(y>.1){const u=y-.1,v=z;y=.1+u*b-v*c*.8;z=v*b+u*c}}
  else if(kind===POSE.rower){y=h+(y-h)*g;seat(1);z+=y*.08*a;y+=x*b}
  else if(kind===POSE.limb){
    x*=a;y*=b;z*=a
    if(h)[y,z]=turned(y,z,c)
    x+=e;y+=f;z+=g;[y,z]=turned(y,z,m);[x,y]=turned(x,y,o);[x,z]=turned(x,z,-q);x+=i;y+=j;z+=k
    if(l){const [u,v]=turned(y-.5,z,r);y=.5+u;z=v}
    y+=d
  }
  return [x,y,z]
}

/** All shapes in use, one after the other in one buffer. A new one is added when it is first seen. */
export class Shapes {
  private places=new Map<Body,number>()
  private list:Body[]=[]
  private firsts:number[]=[]
  private used=0
  private room=0
  private vao:WebGLVertexArrayObject
  private buffers:WebGLBuffer[]
  constructor(private gl:GL){this.vao=gl.createVertexArray()!;this.buffers=[0,1,2].map(()=>gl.createBuffer()!)}
  get corners(){return this.used}
  get length(){return this.list.length}
  at(i:number){return {first:this.firsts[i],count:this.list[i].count}}
  private put(body:Body,first:number){
    const {gl,buffers}=this
    for(const [i,data,size] of [[0,body.position,12],[1,body.normal,4],[2,body.color,4]] as const){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);gl.bufferSubData(gl.ARRAY_BUFFER,first*size,data,0,body.count*size/data.BYTES_PER_ELEMENT)}
  }
  /** The number of a shape. */
  of(body:Body){
    let i=this.places.get(body)
    if(i!==undefined)return i
    const {gl}=this,first=this.used
    this.places.set(body,i=this.list.length);this.list.push(body);this.firsts.push(first);this.used+=body.count
    if(this.used<=this.room){this.put(body,first);return i}
    this.room=max(65536,this.used*2)
    gl.bindVertexArray(this.vao)
    for(const [k,type,parts,size] of [[0,gl.FLOAT,3,12],[1,gl.BYTE,4,4],[2,gl.UNSIGNED_BYTE,4,4]] as const){
      gl.bindBuffer(gl.ARRAY_BUFFER,this.buffers[k]);gl.bufferData(gl.ARRAY_BUFFER,this.room*size,gl.STATIC_DRAW)
      gl.vertexAttribPointer(k,parts,type,type!==gl.FLOAT,0,0);gl.enableVertexAttribArray(k)
    }
    gl.bindVertexArray(null)
    this.list.forEach((b,k)=>this.put(b,this.firsts[k]))
    return i
  }
  bind(){this.gl.bindVertexArray(this.vao)}
}

/** One group of small bodies that are drawn together. */
export class Herd {
  count=0
  /** While the land is somewhere else than the simulation says, small bodies go with it. */
  move?:(p:Vec3)=>Vec3
  /** Where the land goes back into light, small things go with it: 0 gone, 1 whole. */
  fade?:(p:Vec3)=>number
  private raw=new Float32Array(512*FLOATS)
  private kinds=new Uint16Array(512)
  private sorted=new Float32Array(PER*FLOATS)
  private table:WebGLTexture
  private rows=0
  /** Shape, first body and number of bodies, for every shape in this picture. */
  private groups:number[]=[]
  constructor(private gl:GL,private shapes:Shapes){
    this.table=gl.createTexture()!
    this.bind();for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);this.free()
  }
  private bind(){const {gl}=this;gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.table)}
  private free(){this.gl.activeTexture(this.gl.TEXTURE0)}
  clear(){this.count=0}
  /** All of them as one list of numbers, to be shown again later. */
  keep(){const n=this.count,out=new Float32Array(1+n*(FLOATS+1));out[0]=n;out.set(this.kinds.subarray(0,n),1);out.set(this.raw.subarray(0,n*FLOATS),1+n);return out}
  /** Somewhere between two such lists. Whoever is in only one of them stands where that one says. */
  show(a:Float32Array,b:Float32Array,share:number){
    const from=share<.5?a:b,other=share<.5?b:a,n=this.count=from[0],same=other[0]===n,q=share<.5?share:1-share
    while(n*FLOATS>this.raw.length){this.raw=new Float32Array(this.raw.length*2);this.kinds=new Uint16Array(this.kinds.length*2)}
    this.kinds.set(from.subarray(1,1+n));this.raw.set(from.subarray(1+n,1+n+n*FLOATS))
    if(same)for(let i=0;i<n;i++)if(from[1+i]===other[1+i]){
      const o=i*FLOATS,k=1+n+o,far=abs(from[k]-other[k])+abs(from[k+1]-other[k+1])+abs(from[k+2]-other[k+2]);if(far<1.2)for(let j=0;j<3;j++)this.raw[o+j]+=(other[k+j]-from[k+j])*q
    }
  }
  /** `wash`: how far the colour turns into `tone`. `shine`: how much it glows at least. */
  add(body:Body,at:Vec3,yaw:number,size:number,pose:Pose=PLAIN,wash=0,tone:ArrayLike<number>=NONE,shine=0){
    if(this.fade)size*=this.fade(at)
    if(size<.01||this.count>=MOST)return
    const i=this.count++,o=i*FLOATS
    if(o>=this.raw.length){const raw=new Float32Array(this.raw.length*2),kinds=new Uint16Array(this.kinds.length*2);raw.set(this.raw);kinds.set(this.kinds);this.raw=raw;this.kinds=kinds}
    const {raw}=this;if(this.move)at=this.move(at)
    this.kinds[i]=this.shapes.of(body)
    raw[o]=at[0];raw[o+1]=at[1];raw[o+2]=at[2];raw[o+3]=yaw;raw[o+4]=size;raw[o+5]=pose[0];raw[o+6]=shine;raw[o+7]=wash
    for(let k=0;k<PARAMS;k++)raw[o+8+k]=pose[k+1]??0
    if(pose[0]!==POSE.limb){raw[o+20]=tone[0];raw[o+21]=tone[1];raw[o+22]=tone[2]}
  }
  /** Sort them by shape and hand them to the GPU. */
  send(){
    const {gl,count,kinds,raw,groups}=this
    groups.length=0
    if(!count)return
    const starts=new Uint32Array(this.shapes.length+1)
    for(let i=0;i<count;i++)starts[kinds[i]+1]++
    for(let k=0,sum=0;k<this.shapes.length;k++){const size=starts[k+1];if(size)groups.push(k,sum,size);sum+=size;starts[k+1]=sum}
    const rows=Math.ceil(count/PER)
    if(this.sorted.length<rows*PER*FLOATS)this.sorted=new Float32Array(rows*PER*FLOATS*2)
    for(let i=0;i<count;i++){
      const from=i*FLOATS,to=starts[kinds[i]]++*FLOATS
      for(let k=0;k<FLOATS;k++)this.sorted[to+k]=raw[from+k]
    }
    this.bind()
    if(rows>this.rows){this.rows=rows*2;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,PER*TEXELS,this.rows,0,gl.RGBA,gl.FLOAT,null)}
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,PER*TEXELS,rows,gl.RGBA,gl.FLOAT,this.sorted)
    this.free()
  }
  /** The shader must be in use. */
  draw(shader:Shader){
    const {gl,groups,shapes}=this
    if(!groups.length)return
    this.bind();this.free();shader.int('herd',4);shapes.bind()
    for(let g=0;g<groups.length;g+=3){const {first,count}=shapes.at(groups[g]);shader.int('first',groups[g+1]);gl.drawArraysInstanced(gl.TRIANGLES,first,count,groups[g+2])}
    gl.bindVertexArray(null)
  }
}
const NONE=[0,0,0]
