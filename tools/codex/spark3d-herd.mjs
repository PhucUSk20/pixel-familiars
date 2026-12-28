// The GPU bends the small bodies of Spark 3D. This checks in a real browser that it does the same as `bent` in herd.ts,
// for every pose, and that no body gets lost when there are many.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {launch} from './spark3d-browser.mjs'
const code=buildSync({entryPoints:['extensions/codex/world3d/herd.ts'],bundle:true,format:'iife',globalName:'H',platform:'browser',target:'es2022',write:false,tsconfig:'tsconfig.codex.json'}).outputFiles[0].text
const browser=await launch()
try{
  const page=await browser.newPage();await page.addScriptTag({content:code})
  const result=await page.evaluate(()=>{
    const {POSE,Herd,Shapes,bent,herdVertex}=H
    const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:false})
    const program=gl.createProgram()
    for(const [type,text] of [[gl.VERTEX_SHADER,herdVertex+'\nout vec3 p;out vec3 n;out vec4 l;void main(){small(p,n,l);gl_Position=view*vec4(p,1.);}'],[gl.FRAGMENT_SHADER,'out vec4 c;void main(){c=vec4(1.);}']]){
      const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;precision highp int;\n'+text);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))return {error:gl.getShaderInfoLog(s)}
      gl.attachShader(program,s)
    }
    ;['position','normal','color'].forEach((n,i)=>gl.bindAttribLocation(program,i,n))
    gl.transformFeedbackVaryings(program,['p','n','l'],gl.INTERLEAVED_ATTRIBS);gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return {error:gl.getProgramInfoLog(program)}
    let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647,r=(a,b)=>a+(b-a)*random()
    const shape=count=>{const b={count,position:new Float32Array(count*3),normal:new Int8Array(count*4),color:new Uint8Array(count*4)};for(let i=0;i<count*3;i++)b.position[i]=r(-1.4,1.4);for(let i=0;i<count*4;i++){b.normal[i]=r(-127,127);b.color[i]=r(0,255)}return b}
    const shapes=new Shapes(gl),herd=new Herd(gl,shapes),bodies=[shape(30),shape(90),shape(12)],put=[]
    // Twice, so growing tables and a second frame are covered as well.
    for(let round=0;round<2;round++){
      herd.clear();put.length=0
      for(let k=0;k<(round?2600:300);k++){
        const kind=k%Object.keys(POSE).length,args=Array.from({length:16},()=>r(-1.2,1.2)),swing=r(0,1.5)
        if(kind===POSE.spirit||kind===POSE.rower){args[6]=r(.1,1);args[7]=r(.2,.7);args[3]=r(0,1)}
        if([POSE.pitch,POSE.roll].includes(kind)){args[0]=Math.cos(swing);args[1]=Math.sin(swing)}
        const wash=k%3?0:r(0,1),tone=[random(),random(),random()],shine=k%4?0:random(),body=bodies[k%3]
        const one={body,at:[r(-30,30),r(0,9),r(-30,30)],yaw:r(-9,9),size:r(.2,2),pose:[kind,...args],wash:kind===POSE.limb?0:wash,tone,shine}
        put.push(one);herd.add(one.body,one.at,one.yaw,one.size,one.pose,one.wash,one.tone,one.shine)
      }
      herd.send()
    }
    const sorted=bodies.flatMap(b=>put.filter(o=>o.body===b)),total=sorted.reduce((n,o)=>n+o.body.count,0)
    const out=gl.createBuffer();gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,out);gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,total*40,gl.STREAM_READ);gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
    gl.useProgram(program);gl.enable(gl.RASTERIZER_DISCARD);gl.beginTransformFeedback(gl.TRIANGLES)
    herd.draw({int:(name,v)=>gl.uniform1i(gl.getUniformLocation(program,name),v)})
    gl.endTransformFeedback()
    const got=new Float32Array(total*10);gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,got)
    let o=0,place=0,facing=0,light=0,worst=''
    for(const {body,at,yaw,size,pose,wash,tone,shine} of sorted)for(let j=0;j<body.count;j++,o+=10){
      const [x,y,z]=bent(pose,[...body.position.slice(j*3,j*3+3)]),s=Math.sin(yaw),c=Math.cos(yaw),nor=[...body.normal.slice(j*4,j*4+3)].map(v=>Math.max(-1,v/127)),col=[...body.color.slice(j*4,j*4+4)].map(v=>v/255)
      const d=Math.max(...[at[0]+(x*c+z*s)*size,at[1]+y*size,at[2]+(z*c-x*s)*size].map((v,i)=>Math.abs(v-got[o+i])));if(!(d<=place)){place=d;worst='pose '+pose[0]}
      facing=Math.max(facing,...[nor[0]*c+nor[2]*s,nor[1],nor[2]*c-nor[0]*s].map((v,i)=>Math.abs(v-got[o+3+i])))
      light=Math.max(light,...[...tone.map((t,i)=>col[i]*(1-wash)+t*wash),Math.max(col[3],shine)].map((v,i)=>pose[0]===POSE.limb&&i<3?0:Math.abs(v-got[o+6+i])))
    }
    return {error:gl.getError()||undefined,bodies:sorted.length,corners:total,place,facing,light,worst}
  })
  console.log(result)
  assert.equal(result.error,undefined)
  // Far less than a point of the picture, which is about .07 wide.
  assert.ok(result.place<.002,'places')
  assert.ok(result.facing<.0002,'directions');assert.ok(result.light<.0002,'colours')
}finally{await browser.close()}
