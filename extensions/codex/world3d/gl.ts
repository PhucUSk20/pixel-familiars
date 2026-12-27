/** The few WebGL2 helpers Spark 3D needs. */
export type GL=WebGL2RenderingContext
export type Vec3=[number,number,number]

export class Shader {
  private program:WebGLProgram
  private locations=new Map<string,WebGLUniformLocation|null>()
  constructor(private gl:GL,vertex:string,fragment:string,attributes:string[]){
    const program=this.program=gl.createProgram()!
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
      const shader=gl.createShader(type)!
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n'+source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error('Spark 3D shader: '+gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    attributes.forEach((name,i)=>gl.bindAttribLocation(program,i,name))
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)&&!gl.isContextLost())throw Error('Spark 3D program: '+gl.getProgramInfoLog(program))
  }
  dispose(){this.gl.deleteProgram(this.program)}
  use(){this.gl.useProgram(this.program);return this}
  private at(name:string){
    if(!this.locations.has(name))this.locations.set(name,this.gl.getUniformLocation(this.program,name))
    return this.locations.get(name)!
  }
  float(name:string,value:number){this.gl.uniform1f(this.at(name),value);return this}
  floats(name:string,value:Float32Array){this.gl.uniform1fv(this.at(name),value);return this}
  int(name:string,value:number){this.gl.uniform1i(this.at(name),value);return this}
  vec2(name:string,x:number,y:number){this.gl.uniform2f(this.at(name),x,y);return this}
  vec3(name:string,value:ArrayLike<number>){this.gl.uniform3fv(this.at(name),value as Float32Array);return this}
  vec3s(name:string,value:Float32Array){this.gl.uniform3fv(this.at(name),value);return this}
  vec4(name:string,value:ArrayLike<number>){this.gl.uniform4fv(this.at(name),value as Float32Array);return this}
  mat4(name:string,value:Float32Array){this.gl.uniformMatrix4fv(this.at(name),false,value);return this}
}

export type Attribute={data:Float32Array|Uint8Array|Int8Array;size:number;instanced?:boolean}
export class Mesh {
  private vao:WebGLVertexArrayObject
  private buffers:WebGLBuffer[]=[]
  constructor(private gl:GL,private count:number,attributes:Attribute[],private indices?:Uint32Array){
    this.vao=gl.createVertexArray()!
    gl.bindVertexArray(this.vao)
    attributes.forEach(({data,size,instanced},i)=>{
      const buffer=gl.createBuffer()!
      this.buffers.push(buffer)
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,data,instanced?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)
      const type=data instanceof Float32Array?gl.FLOAT:data instanceof Int8Array?gl.BYTE:gl.UNSIGNED_BYTE
      // Bones stay whole numbers; packed colors and normals become 0..1 and -1..1.
      gl.vertexAttribPointer(i,size,type,type!==gl.FLOAT&&size>1,0,0)
      gl.enableVertexAttribArray(i)
      if(instanced)gl.vertexAttribDivisor(i,1)
    })
    if(indices){
      const buffer=gl.createBuffer()!
      this.buffers.push(buffer)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    }
    gl.bindVertexArray(null)
  }
  /** Draw only the first vertices, for a mesh that is filled anew. */
  limit(count:number){this.count=count}
  update(index:number,data:Float32Array|Int8Array|Uint8Array,length:number){
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.buffers[index])
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER,0,data,0,length)
  }
  dispose(){for(const b of this.buffers)this.gl.deleteBuffer(b);this.gl.deleteVertexArray(this.vao)}
  draw(instances?:number){
    if(instances===0)return
    this.gl.bindVertexArray(this.vao)
    if(this.indices)this.gl.drawElements(this.gl.TRIANGLES,this.count,this.gl.UNSIGNED_INT,0)
    else if(instances===undefined)this.gl.drawArrays(this.gl.TRIANGLES,0,this.count)
    else this.gl.drawArraysInstanced(this.gl.TRIANGLES,0,this.count,instances)
  }
}

/** An offscreen buffer whose depth can be sampled. Without `color` it is a shadow map. */
export class Target {
  private buffer:WebGLFramebuffer
  color?:WebGLTexture
  depth:WebGLTexture
  width=0
  height=0
  constructor(private gl:GL,private withColor:boolean){
    this.buffer=gl.createFramebuffer()!
    this.depth=gl.createTexture()!
    if(withColor)this.color=gl.createTexture()!
  }
  resize(width:number,height:number){
    if(width===this.width&&height===this.height)return
    this.width=width;this.height=height
    const gl=this.gl
    const texture=(t:WebGLTexture,internal:number,format:number,type:number,filter:number)=>{
      gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texImage2D(gl.TEXTURE_2D,0,internal,width,height,0,format,type,null)
      for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,filter)
      for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
    }
    texture(this.depth,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,this.withColor?gl.NEAREST:gl.LINEAR)
    if(!this.withColor)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.depth,0)
    if(this.color){
      texture(this.color,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.NEAREST)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.color,0)
    }
  }
  bind(){this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,this.buffer);this.gl.viewport(0,0,this.width,this.height)}
}

/** Column-major orthographic camera looking at `target` along -`toward`. */
export function orthographic(toward:Vec3,target:Vec3,halfWidth:number,halfHeight:number,range:number){
  const length=Math.hypot(...toward),z=toward.map(v=>v/length) as Vec3
  const flat=Math.hypot(z[0],z[2])||1
  const right:Vec3=[z[2]/flat,0,-z[0]/flat]
  const up:Vec3=[z[1]*right[2],z[2]*right[0]-z[0]*right[2],-z[1]*right[0]]
  const dot=(a:Vec3)=>a[0]*target[0]+a[1]*target[1]+a[2]*target[2]
  const matrix=new Float32Array([
    right[0]/halfWidth,up[0]/halfHeight,-z[0]/range,0,
    right[1]/halfWidth,up[1]/halfHeight,-z[1]/range,0,
    right[2]/halfWidth,up[2]/halfHeight,-z[2]/range,0,
    -dot(right)/halfWidth,-dot(up)/halfHeight,dot(z)/range,1,
  ])
  return {matrix,right,up}
}
/** The same camera with a real lens: `lens` is half the width of the picture for each unit of distance. At the target the picture
    is as wide as the orthographic one, so a very long lens shows the same as that. */
export function perspective(toward:Vec3,target:Vec3,halfWidth:number,halfHeight:number,lens:number,range:number){
  const {right,up}=orthographic(toward,target,1,1,1),l=Math.hypot(...toward),z=toward.map(v=>v/l) as Vec3,far=halfWidth/lens
  const near=Math.max(.07,far-range),deep=far+range*1.45,a=(deep+near)/(deep-near),b=2*deep*near/(deep-near),tall=lens*halfHeight/halfWidth
  const dot=(a:Vec3)=>a[0]*target[0]+a[1]*target[1]+a[2]*target[2],w=dot(z)+far
  const matrix=new Float32Array([...[0,1,2].flatMap(i=>[right[i]/lens,up[i]/tall,-z[i]*a,-z[i]]),-dot(right)/lens,-dot(up)/tall,w*a-b,w])
  return {matrix,right,up,near,deep}
}
/** How far a point lies ahead of the lens; 1 for the orthographic camera. */
export const ahead=(m:Float32Array,p:Vec3)=>m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15]
export function project(m:Float32Array,p:Vec3):[number,number]{
  const w=ahead(m,p),x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13]
  // Behind the camera nothing is in the picture.
  return w>.01?[x/w,y/w]:[x<0?-9:9,9]
}
