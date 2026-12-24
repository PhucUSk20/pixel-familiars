// Original round woodland owl. A textured Draco body and a skinned head
// share a GLB, with the final bone deliberately outside the old 23-slot rig.
import {SphereGeometry,ConeGeometry,Mesh,Color} from 'three'
import {DRACOExporter} from 'three/addons/exporters/DRACOExporter.js'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'

export function owl(texture){
  const json={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[{mesh:0,skin:0},{name:'Root',children:[]}],
    extensionsUsed:['KHR_draco_mesh_compression','EXT_texture_webp'],extensionsRequired:['KHR_draco_mesh_compression','EXT_texture_webp'],
    meshes:[{primitives:[]},{primitives:[]}],bufferViews:[],accessors:[],materials:[],animations:[]}
  const chunks=[]
  let length=0
  function view(data){
    const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
    const index=json.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length})-1
    const padding=Buffer.alloc((4-bytes.length%4)%4)
    chunks.push(bytes,padding);length+=bytes.length+padding.length
    return index
  }
  function accessor(data,type,components,extra={},compressed=false){
    return json.accessors.push({bufferView:compressed?undefined:view(data),type,count:data.length/components,
      componentType:data instanceof Uint16Array?5123:5126,...extra})-1
  }
  json.images=[{mimeType:'image/webp',bufferView:view(texture)}]
  json.textures=[{extensions:{EXT_texture_webp:{source:0}}}]
  json.scenes[0].nodes.push(json.nodes.push({mesh:1})-1)
  for(let i=1;i<=30;i++)json.nodes[1].children.push(json.nodes.push({name:'Bone'+i})-1)
  json.skins=[{joints:[1,...json.nodes[1].children]}]
  const code=readFileSync('node_modules/three/examples/jsm/libs/draco/gltf/draco_encoder.js','utf8')
  globalThis.DracoEncoderModule=new Function('require','__dirname',code+';return DracoEncoderModule')(createRequire(import.meta.url),'.')
  function shape(color,center,radii,bone=30,cone=false,tilt=0){
    const compressed=bone===null
    const g=cone?new ConeGeometry(1,2,10):new SphereGeometry(1,20,14)
    g.scale(...radii).rotateZ(tilt).translate(...center)
    g.computeBoundingBox()
    const {position,normal,uv}=g.attributes
    const attributes={
      POSITION:accessor(position.array,'VEC3',3,{min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()},compressed),
      NORMAL:accessor(normal.array,'VEC3',3,{},compressed),TEXCOORD_0:accessor(uv.array,'VEC2',2,{},compressed)}
    const material=json.materials.push({pbrMetallicRoughness:{baseColorFactor:[...new Color(color).toArray(),1],
      baseColorTexture:compressed?{index:0}:undefined,metallicFactor:0}})-1
    const prim={attributes,material,indices:accessor(g.index.array,'SCALAR',1,{},compressed)}
    if(compressed){
      const bytes=new DRACOExporter().parse(new Mesh(g))
      prim.extensions={KHR_draco_mesh_compression:{bufferView:view(bytes),attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2}}}
    }else{
      const joints=new Uint16Array(position.count*4),weights=new Float32Array(position.count*4)
      for(let i=0;i<position.count;i++){joints[i*4]=bone;weights[i*4]=1}
      attributes.JOINTS_0=accessor(joints,'VEC4',4);attributes.WEIGHTS_0=accessor(weights,'VEC4',4)
    }
    json.meshes[compressed?1:0].primitives.push(prim)
  }
  shape('#ffffff',[0,1.06,0],[.9,1.04,.75],null)
  shape('#ffebc9',[0,.94,.42],[.659,.786,.4],0)
  shape('#2b6871',[0,1.919,0],[1.086,.836,.804])
  for(const s of [-1,1]){
    shape('#285362',[s*.742,2.58,-.13],[.327,.495,.296],30,true,-.34*s)
    shape('#ffce67',[s*.37,.154,.328],[.28,.153,.369],0)
    shape('#22515e',[s*.83,1.052,-.023],[.267,.697,.547],0,false,.256*s)
    shape('#fff1d1',[s*.427,1.956,.516],[.536,.554,.329])
    shape('#edaa3f',[s*.413,1.988,.763],[.327,.34,.153])
    shape('#152536',[s*.413,2.002,.832],[.244,.259,.131])
    shape('#fffdf9',[s*.413-.052,2.088,.952],[.069,.078,.026])
  }
  shape('#f38a38',[0,1.737,.881],[.128,.173,.153],30,true,Math.PI)
  for(const [name,angle,duration] of [['Idle',.26,2.7],['Walk',.148,.654],['Attack',.57,.398],['Wave',.42,1.2]]){
    const times=accessor(new Float32Array([0,duration/2,duration]),'SCALAR',1,{min:[0],max:[duration]})
    const rotation=accessor(new Float32Array([-angle,angle,-angle].flatMap(a=>[0,Math.sin(a/2),0,Math.cos(a/2)])),'VEC4',4)
    json.animations.push({name,channels:[{sampler:0,target:{node:json.skins[0].joints[30],path:'rotation'}}],
      samplers:[{input:times,output:rotation,interpolation:'LINEAR'}]})
  }
  json.buffers=[{byteLength:length}]
  const text=JSON.stringify(json),header=Buffer.from(text.padEnd(Math.ceil(text.length/4)*4))
  const words=(...arr)=>Buffer.from(new Uint32Array(arr).buffer)
  return Buffer.concat([words(0x46546c67,2,28+header.length+length,header.length,0x4e4f534a),header,words(length,0x004e4942),...chunks])
}
