import {lean,wingbeat} from './wingbeat'
import {visitorMotion} from './visitor-motion'
import {rigMotion,type Layer} from './rig-motion'
import {originRig} from './origin-rig'
import {floats as floating,serpentine,statureOf} from './stature'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {palmRig} from './palm-rig'
import {HANDED} from './palm'
import {serpentMotion} from './serpent-motion'
import {rideable,seatOf} from './ride'
import {hoennMotion} from './hoenn-motion'
import {sinnohMotion} from './sinnoh-motion'
import {AnimationMixer,Bone,Box3,Color,Group,LoadingManager,LoopOnce,Quaternion,Matrix3,Matrix4,Mesh as ObjectMesh,SkinnedMesh,Vector3,
  type AnimationAction,type AnimationClip,type Object3D,type MeshStandardMaterial,type BufferAttribute,type InterleavedBufferAttribute} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {Mesh,Shader,type GL,type Vec3} from './gl'
import type {Creature} from './world'
import type {WorldModel} from './scene'
import {DRIVES,HEAT,TONES,VEIL,heatOf,rolesOf,shows,type Role} from './overdrive'
import {checkGLB,type Slot} from '../spark-glb'

declare const DRACO_SOURCE:string
// Supply the bundled JS decoder to the loader's worker without a network
// request, eval or a WebAssembly exception to the panel's script policy.
class OfflineDraco extends DRACOLoader{
  async _loadLibrary(name:string){
    if(name!=='draco_decoder.js')throw Error('Unexpected decoder')
    return DRACO_SOURCE
  }
}

const vertex=`
in vec3 position,normal;
in vec2 uv;
in vec4 joints,weights,color,heat;
uniform mat4 view,model,bind,unbind;
uniform bool skinned;
uniform highp sampler2D bones;
out vec3 world,facing;out vec2 tex;out vec4 dye,hot;
mat4 joint(float j){
  int r=int(j);
  return mat4(texelFetch(bones,ivec2(0,r),0),texelFetch(bones,ivec2(1,r),0),
    texelFetch(bones,ivec2(2,r),0),texelFetch(bones,ivec2(3,r),0));
}
void main(){
  mat4 m=model;
  if(skinned){
    mat4 pose=joint(joints.x)*weights.x+joint(joints.y)*weights.y+
      joint(joints.z)*weights.z+joint(joints.w)*weights.w;
    m=m*unbind*pose*bind;
  }
  world=(m*vec4(position,1.)).xyz;
  facing=transpose(inverse(mat3(m)))*normal;
  dye=color;tex=uv;hot=heat;
  gl_Position=view*vec4(world,1.);
}`
const cutout=`
in vec3 world,facing;in vec2 tex;in vec4 dye,hot;
uniform sampler2D albedo;
uniform vec4 factor;
uniform float cutoff,flash,pulse,crystal;uniform vec4 glow,aura,tera,drive;uniform vec3 eye;
out vec4 result;
void main(){
  vec4 c=texture(albedo,tex)*dye*factor;
  if(c.a<cutoff)discard;
`+VEIL
const fragment='uniform vec3 tone[3];uniform float volt;'+cutout+`
  vec3 n=normalize(facing);
  vec3 base=mix(lit(c.rgb,world,n,true),c.rgb,.29);
  if(crystal>.5){
    // Our own cut stones: \`tex.x\` says how much of one this is and, above 1, how much it shines by itself. A hue below zero is plain light, as in fur. Every other facet breaks it
    // into another colour, which wanders as the pet turns.
    float own=max(tex.x-1.,0.),k=min(tex.x,1.)*step(-.5,tex.y),face=dot(n,eye);
    vec3 fire=.5+.5*cos(6.2832*(tex.y+dot(n,vec3(.9,1.7,.6))*.55+face*.4+vec3(0.,.33,.67)));
    float glint=pow(max(dot(normalize(normalize(vec3(-.52,.74,.43))+eye),n),0.),26.);
    base=mix(base,c.rgb,.3*k);
    base=mix(base,base*.72+fire*(c.rgb*.75+.1),.5*k*(1.-own));
    base+=k*(1.-own*.7)*(glint*.8+pow(1.-abs(face),2.6)*vec3(.42,.5,.6));
    base=mix(base,c.rgb*1.1,own);
  }
`+HEAT+`
  if(tera.a>.003){
    // Terastallized: the body is one cut stone. Its shape is split into flat facets, each with a light of its own, and their edges shine.
    vec3 cut=n*2.6+.5,q=normalize(floor(cut)+.013),e=abs(fract(cut)-.5),ray=normalize(vec3(-.52,.74,.43));
    float own=fract(sin(dot(q,vec3(12.99,78.23,37.72)))*4375.85),edge=smoothstep(.455,.5,max(e.x,max(e.y,e.z))),grey=dot(base,vec3(.3,.55,.15)),face=dot(n,eye);
    vec3 fire=.5+.5*cos(6.2832*(own+dot(q,eye)*.7+vec3(0.,.33,.67)));
    vec3 gem=mix(base,tera.rgb*(.3+grey*1.15),.42)*(.72+.42*own+.3*max(dot(q,ray),0.));
    gem+=fire*(.1+.1*own)+tera.rgb*edge*.34+pow(max(dot(normalize(ray+eye),q),0.),18.)*.55+pow(1.-abs(face),2.2)*(tera.rgb*.6+.25);
    base=mix(base,gem,tera.a);
  }
  // The light of its aura runs along the outline, so the body stands out from the land.
  base+=aura.rgb*aura.a*pow(1.-abs(clamp(dot(n,eye),-1.,1.)),2.);
  vec3 shine=mix(base*(1.+.25*pulse),vec3(1.),flash);
  result=vec4(mix(shine,glow.rgb,glow.a),1.);
}`
const attributes=['position','normal','uv','joints','weights','color','heat']
function floats(a:BufferAttribute|InterleavedBufferAttribute|undefined,n:number,width:number,fallback=0){
  const out=new Float32Array(n*width)
  if(a&&a.count!==n)throw Error('Inconsistent vertex data')
  for(let i=0;i<n;i++)for(let k=0;k<width;k++){
    const v=a&&k<a.itemSize?a.getComponent(i,k):fallback
    if(!Number.isFinite(v))throw Error('Invalid geometry')
    out[i*width+k]=v
  }
  return {data:out,size:width}
}
const mat=(m:Matrix4)=>new Float32Array(m.elements)
const identity=mat(new Matrix4())
/** Rows of a texture that are sent to the GPU at a time. A whole large one would hold up the picture. */
const STRIP=128
/** Sends a texture to the GPU in strips, with frames in between. The map uses the same bindings, so each strip binds anew. */
async function paint(gl:GL,image:ImageBitmap){
  const texture=gl.createTexture()!,{width,height}=image
  const bind=()=>{gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture)}
  const free=()=>{gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0)}
  try{
    bind();gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(width,height)))+1,gl.RGBA8,width,height);free()
    const rows=Math.max(1,Math.min(height,Math.floor(STRIP*2048/width)))
    for(let y=0;y<height;y+=rows){
      const tall=Math.min(rows,height-y),strip=tall===height?image:await createImageBitmap(image,0,y,width,tall,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
      bind();gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,gl.RGBA,gl.UNSIGNED_BYTE,strip);free()
      if(strip!==image){strip.close();await breathe()}
    }
    bind();gl.generateMipmap(gl.TEXTURE_2D);free()
    return texture
  }catch(error){free();gl.deleteTexture(texture);throw error}
}
type State={power:number;time:number}
function part(gl:GL,node:ObjectMesh,painted?:WebGLTexture,role?:Role,box?:readonly [number,number]){
  const g=node.geometry,m=node.material as MeshStandardMaterial,n=g.attributes.position.count
  if(Array.isArray(m)||!m.color)throw Error('Use one base color material per primitive')
  if(!g.attributes.normal)g.computeVertexNormals()
  const uv=floats(g.attributes.uv,n,2)
  if(m.map){
    m.map.updateMatrix()
    const e=m.map.matrix.elements
    for(let i=0;i<uv.data.length;i+=2){
      const x=uv.data[i],y=uv.data[i+1]
      uv.data[i]=x*e[0]+y*e[3]+e[6];uv.data[i+1]=x*e[1]+y*e[4]+e[7]
    }
  }
  const skin=node instanceof SkinnedMesh?node:undefined
  const joint=floats(g.attributes.skinIndex,n,4),weight=floats(g.attributes.skinWeight,n,4)
  if(skin&&(!g.attributes.skinWeight||!g.attributes.skinIndex||skin.skeleton.bones.length>512||
    joint.data.some(i=>i<0||i>=skin.skeleton.bones.length)))throw Error('Invalid skeleton or too many joints')
  const colors=floats(g.attributes.color,n,4,1)
  const rgb=new Color()
  for(let i=0;i<n;i++){
    rgb.fromArray(colors.data,i*4).convertLinearToSRGB().toArray(colors.data,i*4)
  }
  const idx=g.index?new Uint32Array(g.index.array):undefined
  if(idx?.some(i=>i>=n))throw Error('Invalid triangle indices')
  const count=idx?.length??n
  const spot=new Vector3()
  // Only the few parts with a second state carry this. The others read zeros.
  const heat=role&&!role.spare?[{data:heatOf(role,{count:n,uv:uv.data,joints:joint.data,weights:weight.data,names:skin?.skeleton.bones.map(b=>b.name)??[],box,
    at(i,out){node.getVertexPosition(i,spot).applyMatrix4(node.matrixWorld).toArray(out)}}),size:4}]:[]
  const mesh=new Mesh(gl,count,[floats(g.attributes.position,n,3),floats(g.attributes.normal,n,3),
    uv,joint,weight,colors,...heat],idx)
  const tex=painted??gl.createTexture()!,bones=gl.createTexture()!
  gl.activeTexture(gl.TEXTURE1)
  if(!painted){
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]))
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  gl.bindTexture(gl.TEXTURE_2D,bones)
  const rows=skin?.skeleton.bones.length??1
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,4,rows,0,gl.RGBA,gl.FLOAT,skin?null:identity)
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.NEAREST)
  gl.activeTexture(gl.TEXTURE0)
  const factor=[...m.color.clone().convertLinearToSRGB().toArray(),m.opacity]
  let posed=NaN,worn=false
  return {/** The pose as numbers: where the part is, and its joints. */
    long:32+(skin?rows*16:0),
    keep(out:Float32Array,o:number){out.set(node.matrixWorld.elements,o);if(skin){out.set(skin.bindMatrixInverse.elements,o+16);out.set(skin.skeleton.boneMatrices!,o+32)}},
    wear(from:Float32Array,o:number){for(let i=0;i<16;i++)node.matrixWorld.elements[i]=from[o+i];if(skin){for(let i=0;i<16;i++)skin.bindMatrixInverse.elements[i]=from[o+16+i];skin.skeleton.boneMatrices!.set(from.subarray(o+32,o+32+rows*16));posed=NaN;worn=true}},
    triangles:count/3,dispose(){if(!painted)gl.deleteTexture(tex);gl.deleteTexture(bones);mesh.dispose()},
    draw(shader:Shader,shadow:boolean,{power,time}:State){
      if(!shows(role,power,time))return
      // Without the list a corner would read 0,0,0,1 here.
      if(!heat.length)gl.vertexAttrib4f(6,0,0,0,0)
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,bones)
      if(skin){
        // Whichever pass comes first in a frame brings the new pose. Not every frame has a shadow pass.
        if(posed!==time){
          posed=time
          // A pose that is shown again comes with its joints.
          if(worn)worn=false;else skin.skeleton.update()
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,4,rows,gl.RGBA,gl.FLOAT,skin.skeleton.boneMatrices)
        }
        shader.mat4('bind',mat(skin.bindMatrix)).mat4('unbind',mat(skin.bindMatrixInverse))
      }
      gl.activeTexture(gl.TEXTURE0)
      shader.int('albedo',1).int('bones',2).int('skinned',skin?1:0).mat4('model',mat(node.matrixWorld))
        .vec4('factor',factor).float('cutoff',m.alphaTest||.08).float('crystal',m.name==='crystal'?1:0)
        .vec4('drive',[power,time%600,role?.seen??0,role?.pale?1:0])
      mesh.draw()
    }}
}

/** Lets the page draw a frame before the next piece of work. */
export const breathe=()=>new Promise<void>(done=>setTimeout(done))
/** Decodes a model in small pieces, because the map keeps running meanwhile. */
export async function bytesOf(data:string){
  const pad=data.endsWith('==')?2:data.endsWith('=')?1:0,out=new Uint8Array(data.length/4*3-pad),step=1<<20
  let at=0,since=performance.now()
  for(let i=0;i<data.length;i+=step){
    const part=atob(data.slice(i,i+step))
    for(let k=0;k<part.length;k++)out[at++]=part.charCodeAt(k)
    if(performance.now()-since>9){await breathe();since=performance.now()}
  }
  return out
}
/** Removes the steady travel from a cycle and returns how far it went, in units of the model. */
export function holdInPlace(clip:AnimationClip,root:Object3D){
  let far=0
  for(const track of clip.tracks){
    if(!track.name.endsWith('.position')||track.getValueSize()!==3||track.values.length!==track.times.length*3)continue
    const {times}=track,v=track.values=track.values.slice(),end=v.length-3,span=times[times.length-1]-times[0]
    const way=new Vector3(v[end]-v[0],v[end+1]-v[1],v[end+2]-v[2])
    if(!(way.length()>1e-4)||!(span>0))continue
    for(let i=0;i<times.length;i++){
      const t=(times[i]-times[0])/span
      v[i*3]-=way.x*t;v[i*3+1]-=way.y*t;v[i*3+2]-=way.z*t
    }
    const parent=root.getObjectByName(track.name.slice(0,-9))?.parent
    if(parent)way.applyMatrix3(new Matrix3().setFromMatrix4(parent.matrixWorld))
    far=Math.max(far,way.length())
  }
  return far
}
/** The clips that a pet uses, out of the many that a file may hold. */
export function chooseClips<T extends {name:string}>(slot:Slot,clips:T[]){
  const find=(pattern:RegExp)=>clips.find(c=>pattern.test(c.name)),own=(pattern:RegExp)=>slot==='Lugia'?find(pattern):undefined
  return {
    idle:own(/20000_defaultwait/)??find(/idle|stand|wait|rest/i)??clips[0],
    attack:own(/20400_attack/)??find(/attack|strike|slash|cast|buturi/i),
    charge:find(/charge|ready|rangeattack.*start|tokusyu/i),
    hurt:find(/damage|hurt|flinch/i),
    roar:own(/20300_roar/)??find(/roar/i),
    walk:own(/20030_walk/)??find(/walk|run|fly|swim/i),
  }
}
type Described={animations?:{name?:string;samplers:{input:number}[]}[];accessors?:{max?:number[]}[]}
/** Leaves out the clips that Spark never plays. Some files hold more than a hundred, and reading them all stops the picture. Returns how many there were. */
export function trimClips(slot:Slot,json:Described){
  const {animations=[],accessors=[]}=json
  const lasting=animations.map((clip,i)=>({clip,name:clip.name||'animation_'+i,ends:clip.samplers.map(s=>accessors[s.input]?.max?.[0])}))
  if(lasting.some(c=>c.ends.includes(undefined)))return
  const clips=lasting.filter(c=>c.ends.some(t=>t!>0))
  if(clips.length>8){
    const used=new Set(Object.values(chooseClips(slot,clips)))
    // Names stay as they were, also for clips without one.
    json.animations=clips.filter(c=>used.has(c)).map(c=>({...c.clip,name:c.name}))
  }
  return clips.length
}
/** Every model is drawn by the same two programs, so they are compiled once for each canvas. */
const shaders=new WeakMap<GL,{lit:Shader;depth:Shader}>()
function shadersOf(gl:GL,lighting:string){
  let pair=shaders.get(gl)
  if(!pair)shaders.set(gl,pair={lit:new Shader(gl,vertex,lighting+fragment,attributes),depth:new Shader(gl,vertex,cutout+'}',attributes)})
  return pair
}
const point=new Vector3()
/** The point of the skin on which a rider sits: the highest one over the middle of the back. It then moves with its bone. */
function saddleOf(slot:Slot,nodes:ObjectMesh[],group:Group,size:Vector3,low:number){
  const {x=0,z,top=1}=seatOf(slot),all=nodes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),step=Math.ceil(all/50000)
  group.updateMatrixWorld(true)
  let best:{node:ObjectMesh;i:number}|undefined
  for(const room of [.035,.08,.2]){
    let high=-1e9
    for(const node of nodes)for(let i=0,n=node.geometry.attributes.position.count;i<n;i+=step){
      node.getVertexPosition(i,point).applyMatrix4(node.matrixWorld)
      if(Math.abs(point.x-x*size.x)<room*size.x&&Math.abs(point.z-z*size.z)<room*size.z&&point.y>high&&point.y<=low+top*size.y){high=point.y;best={node,i}}
    }
    if(best)return best
  }
}
export async function load(gl:GL,slot:Slot,bytes:Uint8Array,lighting:string):Promise<WorldModel>{
  const {json,data}=checkGLB(bytes),listed=trimClips(slot,json)
  const manager=new LoadingManager()
  manager.setURLModifier(url=>{
    if(!url.startsWith('blob:'))throw Error('GLB must be self-contained')
    return url
  })
  let failed=false
  manager.onError=()=>{failed=true}
  const draco=new OfflineDraco().setDecoderConfig({type:'js'}).setWorkerLimit(1)
  const loader=new GLTFLoader(manager).setDRACOLoader(draco)
  // Hand over the description that was read already, and its binary data as a file of its own.
  const store=URL.createObjectURL(new Blob([bytes.subarray(data) as Uint8Array<ArrayBuffer>]))
  json.buffers[0].uri=store
  await breathe()
  const files=await loader.parseAsync(json,'').finally(()=>{draco.dispose();URL.revokeObjectURL(store)})
  await breathe()
  if(failed)throw Error('Could not decode the embedded textures')
  const root=files.scene
  // These files look towards -X. Turn them, or the pets would slide sideways.
  if(slot.includes('raidon')||slot==='Eternamax Eternatus'){
    const turned=new Group()
    turned.add(...root.children);turned.rotation.y=Math.PI/2;root.add(turned)
  }
  const palm=slot===HANDED?palmRig(root):undefined
  const mixer=new AnimationMixer(root),group=new Group()
  const clips=files.animations.filter(c=>c.duration>0)
  const total=listed??clips.length,{idle,...acts}=chooseClips(slot,clips)
  const travels=/walk|run|fly|swim/i
  let current:AnimationAction|undefined,last=0,walking=false,began=0,trod=0,tempo=1
  /** How strongly each action shows. They always add up to one, so no change of action can snap. */
  const weights=new Map<AnimationAction,number>()
  const play=(clip:AnimationClip)=>{
    const action=mixer.clipAction(clip),loops=clip===idle||travels.test(clip.name)
    if(!loops){action.setLoop(LoopOnce,1);action.clampWhenFinished=true}
    if(!loops||!weights.has(action))action.reset()
    if(!weights.has(action))weights.set(action,current?0:1)
    action.play();current=action
  }
  // Cycles were exported with the way they cover. The world moves a pet itself, so
  // take that out, or it runs ahead and is thrown back each time the cycle starts again.
  root.updateMatrixWorld(true)
  const covered=new Map<AnimationClip,number>()
  for(const clip of clips)if(travels.test(clip.name))covered.set(clip,holdInPlace(clip,root))
  if(idle){play(idle);mixer.update(0)}
  root.updateMatrixWorld(true)
  const snake=serpentine(slot)?serpentMotion(root):undefined
  const pose=idle?undefined:sinnohMotion(slot,root)??hoennMotion(slot,root)
  // Rigid multipart exports can contain hundreds of tiny cubes. Batch only
  // static children in the same animated frame, preserving every keyed pivot.
  if(slot==='Ultra Necrozma'&&files.parser.json.meshes.length>128){
    const keyed=new Set(clips.flatMap(c=>c.tracks.map(t=>t.name.split('.')[0])))
    let vertices=0
    const batches=new Map<typeof root.children[number],ObjectMesh[]>()
    root.traverseVisible(o=>{
      if(!(o instanceof ObjectMesh)||o instanceof SkinnedMesh||keyed.has(o.name)||o.morphTargetInfluences)return
      vertices+=o.geometry.attributes.position.count
      if(vertices>300000)throw Error('Model too complex to batch')
      let parent=o.parent!
      while(parent!==root&&!keyed.has(parent.name))parent=parent.parent!
      const batch=batches.get(parent)??[]
      batch.push(o);batches.set(parent,batch)
    })
    for(const [parent,batch] of batches){
      if(batch.length<2||batch.some(m=>m.material!==batch[0].material))continue
      const inverse=parent.matrixWorld.clone().invert()
      const merged=mergeGeometries(batch.map(m=>m.geometry.clone().applyMatrix4(inverse.clone().multiply(m.matrixWorld))))
      if(!merged)continue
      for(const mesh of batch)mesh.removeFromParent()
      parent.add(new ObjectMesh(merged,batch[0].material))
    }
    root.updateMatrixWorld(true)
  }
  // Pets without clips get the full motion of their build. Other files for the
  // same slot keep the partial layer and the gestures below.
  const rig=idle||pose?undefined:originRig(slot,root)??rigMotion(slot,root)
  // A file with only a resting clip still needs steps and actions on top of it.
  const extra=total===1?rigMotion(slot,root,true):undefined
  const partial=rig?undefined:visitorMotion(slot,root,!!extra)
  const layer:Layer|undefined=rig??(extra&&partial?{
    // Undo in reverse order: both layers can hold the same joint.
    reset(){extra.reset();partial.reset()},
    apply(m,scale){partial.apply(m);extra.apply(m,scale)}
  }:extra??partial)
  // Taken from the pose at rest, before any layer has moved a joint.
  const beat=wingbeat(slot,root),tip=lean(slot)
  const nodes:ObjectMesh[]=[]
  // Keep the bind rotation and layer small local rotations only on bones
  // whose names tell us their role. Never guess a rig from joint numbers.
  const gestures:{bone:Bone;rest:Quaternion;role:string;side:number}[]=[]
  let count=0
  root.traverseVisible(o=>{
    if(!idle&&!pose&&!rig&&o instanceof Bone){
      const role=o.name.toLowerCase().match(/head|jaw|tail|upperarm|thigh|wing/)?.[0]
      const side=/^(left|L(?=[_A-Z]))|[_.-]L(?=$|[_.\d])/.test(o.name)?-1:1
      if(role)gestures.push({bone:o,rest:o.quaternion.clone(),role,side})
    }
    if(o instanceof ObjectMesh){
      const g=o.geometry
      count+=g.index?.count??g.attributes.position.count
      if(count>900000||g.attributes.position.count>300000||nodes.length>=128)throw Error('Model too complex')
      nodes.push(o)
    }
  })
  if(!nodes.length)throw Error('No triangle meshes')
  const still={time:0,stride:0,pace:0,bank:0,roar:0,charge:0,release:0,hurt:0}
  // Measure the pose that will be shown, not limbs parked or held out by the export.
  const posed=slot==='Hoopa'||slot==='Regigigas'?rig:undefined
  posed?.apply(still)
  root.updateMatrixWorld(true)
  const box=new Box3().setFromObject(root,true),center=box.getCenter(new Vector3()),size=box.getSize(new Vector3())
  posed?.reset()
  const span=Math.max(size.x,size.y,size.z)
  if(!(span>0&&Number.isFinite(span)))throw Error('Empty bounds')
  // The official size decides the scale. Rigs without a built-in mesh get their size through `factor`.
  const stature=statureOf(slot),flying=floating(stature.habitat)
  const scale=snake?stature.l/snake.length/stature.factor:(stature.axis==='h'?stature.h/size.y:stature.l/size.z)/stature.factor
  const anchor=new Group()
  anchor.add(root);anchor.position.set(-center.x,flying?-center.y:-box.min.y,-center.z)
  // Keep long tails from shifting the feet and attack origins forward.
  if(pose&&slot!=='Mega Rayquaza')anchor.position.z*=slot==='Dialga'?.25:.54
  // Mewtwo's tail is as long as its body. Stand it on its feet, or it would turn around its tail and be hit there.
  if(slot==='Mewtwo'||slot.startsWith('Mega Mewtwo')){
    let sum=0,n=0
    const point=new Vector3()
    for(const node of nodes){
      const {position}=node.geometry.attributes
      for(let i=0;i<position.count;i+=3){
        node.getVertexPosition(i,point).applyMatrix4(node.matrixWorld)
        if(point.y>box.min.y+size.y*.6){sum+=point.z;n++}
      }
    }
    if(n)anchor.position.z=-sum/n
  }
  if(snake)anchor.position.set(0,0,0)
  group.add(anchor)
  const saddle=!snake&&rideable(slot)?saddleOf(slot,nodes,group,size,flying?-size.y/2:0):undefined
  const parts:ReturnType<typeof part>[]=[]
  const drive=DRIVES[slot],roles=drive&&rolesOf(slot,nodes.map(n=>n.geometry.index?.count??n.geometry.attributes.position.count))
  const tone=drive&&new Float32Array(Object.values(TONES[drive]).flat()),state={power:0,time:0}
  const {lit,depth}=shadersOf(gl,lighting)
  // Parts often share a picture. It goes to the GPU once.
  const textures=new Map<ImageBitmap,WebGLTexture>()
  const dispose=()=>{for(const p of parts)p.dispose();for(const t of textures.values())gl.deleteTexture(t);mixer.stopAllAction()}
  // Upload one part at a time and let frames through in between.
  try{
    let since=performance.now()
    for(const node of nodes){
      const image=(node.material as MeshStandardMaterial).map?.image as ImageBitmap|undefined
      if(image&&(image.width>4096||image.height>4096))throw Error('Texture exceeds 4096 pixels')
      if(image&&!textures.has(image)){textures.set(image,await paint(gl,image));since=performance.now()}
      parts.push(part(gl,node,image&&textures.get(image),roles?.[parts.length],[box.min.y,box.max.y]))
      if(performance.now()-since>9){await breathe();since=performance.now()}
    }
  }
  catch(e){dispose();throw e}
  finally{
    const images=new Set(nodes.map(n=>(n.material as MeshStandardMaterial).map?.image as ImageBitmap|undefined))
    for(const image of images)image?.close?.()
  }
  return {
    lit,depth,dispose,triangles:count/3,clips:total,
    update(c:Creature,time:number,power=0){
      state.power=power;state.time=time
      const m=c.motion(time)
      beat?.reset()
      pose?.(m)
      const dt=Math.max(0,Math.min(.12,time-last))
      // Nobody walks on air.
      walking=m.pace*(1-(m.air??0))>(walking?.06:.14)
      const clip=(m.release>.02?acts.attack:m.charge>.1?acts.charge:m.hurt>.1?acts.hurt:m.roar>.1?acts.roar:walking?acts.walk:undefined)??idle
      // An attack or a roar is seen through before the pet stands easy again.
      const acting=current&&current.loop===LoopOnce&&time-began<Math.min(1.1,current.getClip().duration-.25)
      if(clip&&current?.getClip()!==clip&&!(acting&&(clip===idle||walking)&&time>=began)){play(clip);began=time}
      const ease=1-Math.exp(-dt*11)
      for(const [action,weight] of weights){
        const next=weight+((action===current?1:0)-weight)*ease
        if(action!==current&&next<.004){action.stop();weights.delete(action)}
        else{weights.set(action,next);action.setEffectiveWeight(next)}
      }
      // Steps keep up with the ground.
      const way=current&&covered.get(current.getClip())
      if(way&&dt){
        const speed=(m.stride-trod)/dt*current!.getClip().duration/(way*scale)
        tempo+=(Math.max(.6,Math.min(1.7,speed))-tempo)*Math.min(1,dt*4);current!.setEffectiveTimeScale(tempo)
      }
      trod=m.stride
      layer?.reset()
      mixer.update(dt);last=time
      for(const [i,{bone,rest,role,side}] of gestures.entries()){
        bone.quaternion.copy(rest)
        const stride=Math.sin(m.stride*4.3)*side*m.pace
        if(role==='head'){
          bone.rotateY(.096*Math.sin(time*1.7))
          bone.rotateX(.14*m.charge-.22*m.release-.11*m.roar)
        }else if(role==='jaw')bone.rotateX(.24*m.release+.11*m.roar)
        else if(role==='tail')bone.rotateY(.048*Math.sin(time*2.3-i*.46))
        else if(role==='wing')bone.rotateZ(side*(.063*Math.sin(time*3)+.14*m.release))
        else bone.rotateX(role==='thigh'?.15*stride:-.19*stride-.34*m.release)
      }
      const s=scale*c.shown
      layer?.apply(m,scale)
      palm?.(m,c.palm)
      beat?.apply(time,c.air,c.effort)
      const breath=.012*Math.sin(time*3)+(rig?0:.045*m.charge)
      group.scale.set(s,s*(1+(clip?0:breath)),s)
      group.position.set(...c.origin)
      if(beat)group.position.y+=beat.heave*.045*c.height
      group.rotation.set((pose||rig&&!flying?0:.09*m.charge-.16*m.release)-c.look+tip*(m.air??0)*(.45+.55*m.pace)+c.reel.lean[0],c.yaw,.053*m.pace*Math.sin(m.stride*5)+.12*m.bank+c.reel.lean[1],'YXZ')
      // Its body rests in the air as it does in the story. Only the hand moves.
      if(slot===HANDED){group.scale.setScalar(s);group.rotation.set(0,c.yaw,0)}
      if(snake&&c.serpent){
        // The spine carries position and heading itself.
        group.scale.setScalar(s);group.rotation.set(0,0,0)
        snake.pose(c,time,s)
      }
      group.updateMatrixWorld(true)
    },
    keep(){let n=0;for(const p of parts)n+=p.long;const out=new Float32Array(n);let o=0;for(const p of parts){p.keep(out,o);o+=p.long}return out},
    wear(pose:Float32Array,time:number){state.time=time;let o=0;for(const p of parts){p.wear(pose,o);o+=p.long}},
    back(){
      if(!saddle)return
      const {x,y,z}=saddle.node.getVertexPosition(saddle.i,point).applyMatrix4(saddle.node.matrixWorld)
      return [x,y+(seatOf(slot).y??0),z] as Vec3
    },
    draw(shadow){
      if(!shadow&&tone)lit.vec3s('tone',tone).float('volt',drive==='volt'?1:drive==='life'?-1:0)
      for(const p of parts)p.draw(shadow?depth:lit,shadow,state)
    }
  }
}
