// Builds the Stellar Form of Terapagos as a GLB file: node tools/codex/terapagos-model.mjs [folder]
// Everything here is modelled for Spark. Soft bodies are distance fields turned into one smooth skin, crystals are cut flat,
// and every part hangs on a bone that the clips at the end move. Material `crystal` tells the page to let light play in it:
// the first texture coordinate says how much, 0..1, and from 1 to 2 how much a surface shines by itself; the second is a hue, below 0 for plain light.
import {writeFile} from 'node:fs/promises'
import {ShapeUtils,Vector2} from 'three'

const {sin,cos,PI,min,max,abs,hypot,sqrt,exp,floor,atan2}=Math
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const len=a=>hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),clamp=(v,a=0,b=1)=>max(a,min(b,v)),ramp=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const hex=t=>[1,3,5].map(i=>parseInt(t.slice(i,i+2),16)/255),linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
let seed=1;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
/** Turns around x, then y, then z. */
const turn=(p,[a,b,c])=>{let [x,y,z]=p,s=sin(a),k=cos(a);[y,z]=[y*k-z*s,y*s+z*k];s=sin(b);k=cos(b);[x,z]=[x*k+z*s,z*k-x*s];s=sin(c);k=cos(c);[x,y]=[x*k-y*s,x*s+y*k];return [x,y,z]}
const quat=([a,b,c])=>{const [x,y,z]=[a/2,b/2,c/2],q=(p,r)=>[p[3]*r[0]+p[0]*r[3]+p[1]*r[2]-p[2]*r[1],p[3]*r[1]-p[0]*r[2]+p[1]*r[3]+p[2]*r[0],p[3]*r[2]+p[0]*r[1]-p[1]*r[0]+p[2]*r[3],p[3]*r[3]-p[0]*r[0]-p[1]*r[1]-p[2]*r[2]];return q([0,0,sin(z),cos(z)],q([0,sin(y),0,cos(y)],[sin(x),0,0,cos(x)]))}

// ---- Distance fields ----
const ball=(at,r,bone,color)=>({bone,color,d:p=>{const q=sub(p,at),k=len([q[0]/r[0],q[1]/r[1],q[2]/r[2]]),g=len([q[0]/r[0]**2,q[1]/r[1]**2,q[2]/r[2]**2]);return g<1e-6?-min(...r):k*(k-1)/g},lo:sub(at,r),hi:add(at,r)})
/** A cone with round ends. */
const limb=(a,b,ra,rb,bone,color)=>{const ab=sub(b,a),l=dot(ab,ab)||1e-6;return {bone,color,d:p=>{const t=clamp(dot(sub(p,a),ab)/l);return len(sub(p,add(a,mul(ab,t))))-(ra+(rb-ra)*t)},lo:sub(a.map((v,i)=>min(v,b[i])),Array(3).fill(max(ra,rb))),hi:add(a.map((v,i)=>max(v,b[i])),Array(3).fill(max(ra,rb)))}}
/** The same, pressed flat: its height counts `flat` times. */
const blade=(a,b,ra,rb,flat,bone,color)=>{const up=p=>[p[0],p[1]*flat,p[2]],s=limb(up(a),up(b),ra,rb,bone,color);return {...s,d:p=>s.d(up(p))/flat,lo:[s.lo[0],s.lo[1]/flat,s.lo[2]],hi:[s.hi[0],s.hi[1]/flat,s.hi[2]]}}
/** A bent horn along points, thin at its end. `flat` squeezes it along a direction. */
const horn=(points,radii,bone,color)=>points.slice(1).map((p,i)=>limb(points[i],p,radii[i],radii[i+1],bone,color))
const field=(parts,k)=>{
  const at=p=>{let d=1e9;for(const s of parts){if(!s.near)s.near=[mul(add(s.lo,s.hi),.5),len(sub(s.hi,s.lo))/2];const far=len(sub(p,s.near[0]))-s.near[1];if(far>d+k)continue;const e=s.d(p),h=max(k-abs(d-e),0)/k;d=min(d,e)-h*h*k/4}return d}
  const lo=[0,1,2].map(i=>min(...parts.map(s=>s.lo[i]))-k*.5),hi=[0,1,2].map(i=>max(...parts.map(s=>s.hi[i]))+k*.5)
  const normal=p=>{const e=.0012;return unit([0,1,2].map(i=>{const a=[...p],b=[...p];a[i]+=e;b[i]-=e;return at(a)-at(b)}))}
  /** Which bones hold a point and which colour it has, both blended over the joints. */
  const blend=(p,soft=.05)=>{const bones=new Map();let sum=0,color=[0,0,0];const ds=parts.map(s=>s.d(p)),low=min(...ds);for(const [i,s] of parts.entries()){const w=exp(-(ds[i]-low)/soft);if(w<.01)continue;sum+=w;bones.set(s.bone,(bones.get(s.bone)??0)+w);color=add(color,mul(typeof s.color==='function'?s.color(p):s.color,w))}return {bones:[...bones].map(([b,w])=>[b,w/sum]).sort((a,b)=>b[1]-a[1]).slice(0,4),color:mul(color,1/sum)}}
  return {at,lo,hi,normal,blend}
}

class Model {
  constructor(){this.bones=[];this.meshes={};this.clips=[]}
  bone(name,at,parent){this.bones.push({name,at,parent});return name}
  mesh(material){return this.meshes[material]??={p:[],n:[],c:[],u:[],j:[],w:[],i:[]}}
  vertex(m,p,n,color,bones,gem=0,hue=0){
    m.p.push(...p);m.n.push(...n);m.c.push(...color.map(v=>linear(clamp(v))),1);m.u.push(gem,hue)
    const list=(typeof bones==='string'?[[bones,1]]:bones);for(let i=0;i<4;i++){m.j.push(list[i]?this.bones.findIndex(b=>b.name===list[i][0]):0);m.w.push(list[i]?.[1]??0)}
    return m.p.length/3-1
  }
  /** One smooth skin around a field: naive surface nets. */
  skin(f,step,paint,{soft=.05,gem=0,material='body'}={}){
    const m=this.mesh(gem||material==='crystal'?'crystal':material),n=[0,1,2].map(i=>Math.ceil((f.hi[i]-f.lo[i])/step)+2),at=(i,j,k)=>[f.lo[0]+(i-.5)*step,f.lo[1]+(j-.5)*step,f.lo[2]+(k-.5)*step]
    const grid=new Float32Array(n[0]*n[1]*n[2]),o=(i,j,k)=>(k*n[1]+j)*n[0]+i
    for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++)grid[o(i,j,k)]=f.at(at(i,j,k))
    const ids=new Int32Array(grid.length).fill(-1)
    for(let k=0;k<n[2]-1;k++)for(let j=0;j<n[1]-1;j++)for(let i=0;i<n[0]-1;i++){
      let mask=0;const v=[];for(let c=0;c<8;c++){const d=grid[o(i+(c&1),j+(c>>1&1),k+(c>>2))];v.push(d);if(d<0)mask|=1<<c}
      if(!mask||mask===255)continue
      let sum=[0,0,0],hits=0
      for(let a=0;a<8;a++)for(const bit of [1,2,4]){const b=a|bit;if(b===a||(v[a]<0)===(v[b]<0))continue;const t=v[a]/(v[a]-v[b]),q=[a&1,a>>1&1,a>>2];q[bit===1?0:bit===2?1:2]+=t;sum=add(sum,q);hits++}
      let p=add(at(i,j,k),mul(sum,step/hits)),nn=f.normal(p);p=sub(p,mul(nn,f.at(p)));nn=f.normal(p)
      const {bones,color}=f.blend(p,soft),look=paint?paint(p,nn,color):color
      ids[o(i,j,k)]=this.vertex(m,p,nn,look.color??look,bones,look.gem??gem,look.hue??0)
    }
    const quad=(a,b,c,d,flip)=>{if(min(a,b,c,d)<0)return;m.i.push(...flip?[a,c,b,a,d,c]:[a,b,c,a,c,d])}
    for(let k=1;k<n[2]-1;k++)for(let j=1;j<n[1]-1;j++)for(let i=1;i<n[0]-1;i++){
      const s=grid[o(i,j,k)]<0
      if(s!==grid[o(i+1,j,k)]<0)quad(ids[o(i,j-1,k-1)],ids[o(i,j,k-1)],ids[o(i,j,k)],ids[o(i,j-1,k)],!s)
      if(s!==grid[o(i,j+1,k)]<0)quad(ids[o(i-1,j,k-1)],ids[o(i-1,j,k)],ids[o(i,j,k)],ids[o(i,j,k-1)],!s)
      if(s!==grid[o(i,j,k+1)]<0)quad(ids[o(i-1,j-1,k)],ids[o(i,j-1,k)],ids[o(i,j,k)],ids[o(i-1,j,k)],!s)
    }
  }
  /** One flat face, a fan around its first corner. `away` is a point behind it. */
  face(points,color,bone,{gem=.6,hue=0,away,material='crystal'}={}){
    const m=this.mesh(material);let n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));if(!Number.isFinite(n[0])||len(n)<.5)return
    if(away&&dot(n,sub(points[0],away))<0){points=[...points].reverse();n=mul(n,-1)}
    const ids=points.map((p,i)=>this.vertex(m,p,n,Array.isArray(color[0])?color[i%color.length]:color,bone,gem,hue));for(let i=2;i<ids.length;i++)m.i.push(ids[0],ids[i-1],ids[i])
  }
  /** Painted on a field: shapes in a plane, laid down along \`dir\` until they touch it. */
  decal(f,origin,dir,up,shapes,color,bone,{lift=.004,gem=1.35,material='crystal',cuts=2}={}){
    const m=this.mesh(material),d=unit(dir),right=unit(cross(up,d)),u=cross(d,right)
    const drop=([x,y])=>{let p=add(origin,add(mul(right,-x),mul(u,y)));for(let i=0;i<48;i++){const e=f.at(p);if(e<.0004)break;p=add(p,mul(d,min(e*.9,.2)))}// Beside the body: go to the nearest point of it instead.
      if(f.at(p)>.004){p=add(origin,add(mul(right,-x),mul(u,y)));for(let i=0;i<24;i++)p=sub(p,mul(f.normal(p),f.at(p)))}
      const n=f.normal(p);return [add(p,mul(n,lift)),n]}
    for(const shape of shapes){
      let flat=shape.map(([x,y])=>new Vector2(x,y));if(ShapeUtils.area(flat)<0)flat=flat.reverse()
      let tris=ShapeUtils.triangulateShape(flat,[]).map(t=>t.map(i=>[flat[i].x,flat[i].y]))
      for(let i=0;i<cuts;i++)tris=tris.flatMap(([a,b,c])=>{const [x,y,z]=[mix(a,b,.5),mix(b,c,.5),mix(c,a,.5)];return [[a,x,z],[x,b,y],[z,y,c],[x,y,z]]})
      const known=new Map(),id=q=>{const key=q.map(v=>v.toFixed(5)).join();let i=known.get(key);if(i===undefined){const [p,n]=drop(q);known.set(key,i=this.vertex(m,p,n,typeof color==='function'?color(q):color,bone??f.blend(p).bones,gem,0))}return i}
      for(const t of tris){const [a,b,c]=t.map(id),pa=m.p.slice(a*3,a*3+3),pb=m.p.slice(b*3,b*3+3),pc=m.p.slice(c*3,c*3+3),out=dot(cross(sub(pb,pa),sub(pc,pa)),m.n.slice(a*3,a*3+3))>0;m.i.push(a,...out?[b,c]:[c,b])}
    }
  }
  /** Two pyramids on a common belt. \`axis\` is the direction of its long side. */
  diamond(at,axis,r,upper,lower,color,bone,{sides=4,gem=.6,flat=1,twist=0}={}){
    const d=unit(axis),a=unit(cross(abs(d[1])>.9?[1,0,0]:[0,1,0],d)),b=cross(d,a),belt=Array.from({length:sides},(_,i)=>{const t=i/sides*PI*2+twist;return add(at,add(mul(a,cos(t)*r),mul(b,sin(t)*r*flat)))}),top=add(at,mul(d,upper)),low=add(at,mul(d,-lower))
    for(let i=0;i<sides;i++){const c=shade(color,i),e=[belt[i],belt[(i+1)%sides]];this.face([top,...e],mix(c,[1,1,1],.12),bone,{gem,hue:i/sides,away:at});this.face([low,...e],mul(c,.86),bone,{gem,hue:i/sides+.5,away:at})}
  }
  /** A star with four long points, as thick as \`deep\`. */
  star(at,normal,up,r,deep,color,bone,{points=4,inner=.3,gem=.6}={}){
    const n=unit(normal),a=unit(cross(up,n)),b=cross(n,a),rim=Array.from({length:points*2},(_,i)=>{const t=i/points*PI,k=i%2?inner:1;return add(at,add(mul(a,sin(t)*r*k),mul(b,cos(t)*r*k)))})
    for(const s of [1,-1]){const tip=add(at,mul(n,s*deep));for(let i=0;i<rim.length;i++)this.face([tip,rim[i],rim[(i+1)%rim.length]],shade(color,i*s),bone,{gem,hue:i*.13,away:at})}
  }
  clip(name,seconds,tracks){this.clips.push({name,seconds,tracks})}
  async write(file){
    const chunks=[],views=[],accessors=[];let size=0
    const push=(data,type,componentType,extra={},target)=>{const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength),pad=(4-bytes.length%4)%4;views.push({buffer:0,byteOffset:size,byteLength:bytes.length,...target&&{target}});chunks.push(bytes,Buffer.alloc(pad));size+=bytes.length+pad;const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type];accessors.push({bufferView:views.length-1,componentType,count:data.length/width,type,...extra});return accessors.length-1}
    const bounds=(p,w)=>({min:Array.from({length:w},(_,i)=>{let v=1e9;for(let k=i;k<p.length;k+=w)v=min(v,p[k]);return Math.fround(v)}),max:Array.from({length:w},(_,i)=>{let v=-1e9;for(let k=i;k<p.length;k+=w)v=max(v,p[k]);return Math.fround(v)})})
    const names=Object.keys(this.meshes),primitives=names.map((name,material)=>{const m=this.meshes[name],p=Float32Array.from(m.p);return {material,indices:push(Uint32Array.from(m.i),'SCALAR',5125,{},34963),attributes:{POSITION:push(p,'VEC3',5126,bounds(p,3),34962),NORMAL:push(Float32Array.from(m.n),'VEC3',5126,{},34962),
      COLOR_0:push(Uint16Array.from(m.c,v=>Math.round(v*65535)),'VEC4',5123,{normalized:true},34962),...name==='crystal'&&{TEXCOORD_0:push(Float32Array.from(m.u),'VEC2',5126,{},34962)},
      JOINTS_0:push(Uint8Array.from(m.j),'VEC4',5121,{},34962),WEIGHTS_0:push(Float32Array.from(m.w),'VEC4',5126,{},34962)}}})
    const index=n=>this.bones.findIndex(b=>b.name===n),nodes=this.bones.map(b=>({name:b.name,translation:b.parent?sub(b.at,this.bones[index(b.parent)].at):b.at,children:this.bones.flatMap((c,i)=>c.parent===b.name?[i]:[])}))
    for(const n of nodes)if(!n.children.length)delete n.children
    const inverse=push(Float32Array.from(this.bones.flatMap(b=>[1,0,0,0,0,1,0,0,0,0,1,0,...mul(b.at,-1),1])),'MAT4',5126),roots=this.bones.flatMap((b,i)=>b.parent?[]:[i])
    const animations=this.clips.map(({name,seconds,tracks})=>{const samplers=[],channels=[]
      for(const [bone,{turn:t,move,size:s,keys=17}] of Object.entries(tracks)){const node=index(bone);if(node<0)throw Error('No bone '+bone)
        const times=Array.from({length:keys},(_,i)=>i/(keys-1)),input=push(Float32Array.from(times,v=>v*seconds),'SCALAR',5126,{min:[0],max:[Math.fround(seconds)]})
        const track=(path,type,values)=>{samplers.push({input,output:push(Float32Array.from(values),type,5126),interpolation:'LINEAR'});channels.push({sampler:samplers.length-1,target:{node,path}})}
        if(t)track('rotation','VEC4',times.flatMap(v=>quat(t(v))));if(move)track('translation','VEC3',times.flatMap(v=>add(nodes[node].translation,move(v))));if(s)track('scale','VEC3',times.flatMap(v=>s(v)))}
      return {name,samplers,channels}})
    const json={asset:{version:'2.0',generator:'Spark terapagos-model'},scene:0,scenes:[{nodes:[...roots,nodes.length]}],nodes:[...nodes,{name:'Terapagos',mesh:0,skin:0}],meshes:[{primitives}],skins:[{joints:this.bones.map((_,i)=>i),inverseBindMatrices:inverse}],
      materials:names.map(name=>({name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:1}})),animations,accessors,bufferViews:views,buffers:[{byteLength:size}]}
    let text=Buffer.from(JSON.stringify(json));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)])
    const head=Buffer.alloc(20),mid=Buffer.alloc(8);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+size,8);head.writeUInt32LE(text.length,12);head.writeUInt32LE(0x4e4f534a,16);mid.writeUInt32LE(size,0);mid.writeUInt32LE(0x004e4942,4)
    await writeFile(file,Buffer.concat([head,text,mid,...chunks]))
    const all=names.flatMap(n=>this.meshes[n].p),{min:lo,max:hi}=bounds(all,3);console.log(file.split('/').pop(),((28+text.length+size)/1e6).toFixed(2)+' MB',names.map(n=>n+' '+this.meshes[n].i.length/3).join(', '),'size',sub(hi,lo).map(v=>v.toFixed(2)).join(' × '))
  }
}
/** Neighbouring faces differ a little, as in cut glass. */
const shade=(c,i)=>mul(c,.88+.2*((sin(i*2.4+1)+1)/2))

// ---- Signs of the eighteen types ----
const circle=(x,y,r,n=20,ry=r)=>Array.from({length:n},(_,i)=>[x+cos(i/n*PI*2)*r,y+sin(i/n*PI*2)*ry])
const ring=(x,y,r,w,n=24)=>Array.from({length:n},(_,i)=>{const a=i/n*PI*2,b=(i+1)/n*PI*2;return [[x+cos(a)*r,y+sin(a)*r],[x+cos(b)*r,y+sin(b)*r],[x+cos(b)*(r-w),y+sin(b)*(r-w)],[x+cos(a)*(r-w),y+sin(a)*(r-w)]]})
const rays=(n,r,w,from=0)=>Array.from({length:n},(_,i)=>{const a=i/n*PI*2+PI/2,c=cos(a),s=sin(a);return [[c*from-s*w,s*from+c*w],[c*from+s*w,s*from-c*w],[c*r+s*w*.6,s*r-c*w*.6],[c*r-s*w*.6,s*r+c*w*.6]]})
const spark=(r,k=.28,n=4,x=0,y=0)=>Array.from({length:n*2},(_,i)=>{const a=i/n*PI+PI/2,q=i%2?r*k:r;return [x+cos(a)*q,y+sin(a)*q]})
const SIGNS={
  normal:ring(0,0,.8,.3),
  fire:[[[0,1],[.24,.55],[.36,.62],[.62,.1],[.56,-.42],[.2,-.86],[-.24,-.86],[-.6,-.42],[-.62,.06],[-.42,.44],[-.3,.22],[-.16,.62]]],
  water:[[[0,1],[.3,.46],[.58,-.06],[.6,-.4],[.38,-.76],[0,-.9],[-.38,-.76],[-.6,-.4],[-.58,-.06],[-.3,.46]]],
  grass:[[[0,-.9],[.12,-.2],[.5,.1],[.86,.72],[.2,.6],[0,.2]],[[0,-.9],[0,.2],[-.24,.5],[-.86,.42],[-.6,-.06],[-.12,-.3]]],
  electric:[[[.26,1],[-.56,-.08],[-.06,-.08],[-.3,-1],[.6,.22],[.08,.22]]],
  ice:[...rays(6,.92,.1),...Array.from({length:6},(_,i)=>{const a=i/6*PI*2+PI/2;return spark(.24,.5,3,cos(a)*.62,sin(a)*.62)})],
  fighting:[...[0,1,2,3].map(i=>{const x=-.66+i*.36;return [[x,.0],[x+.3,.0],[x+.3,.66-abs(i-1.4)*.1],[x+.24,.78-abs(i-1.4)*.1],[x+.06,.78-abs(i-1.4)*.1],[x,.66-abs(i-1.4)*.1]]}),[[-.7,-.1],[.76,-.1],[.7,-.6],[.4,-.84],[-.34,-.84],[-.7,-.5]]],
  poison:[circle(-.1,-.3,.52),circle(.46,.42,.28,16),circle(-.36,.6,.22,14)],
  ground:[0,1,2].map(i=>[[-.8+i*.2,-.7+i*.5],[.8-i*.2,-.7+i*.5],[.62-i*.2,-.36+i*.5],[-.62+i*.2,-.36+i*.5]]),
  flying:[0,1,2].map(i=>[[-.7+i*.16,.72-i*.5],[.3-i*.02,.62-i*.46],[.86-i*.2,.86-i*.42],[.5-i*.1,.28-i*.42],[-.3+i*.1,.3-i*.44]]),
  psychic:[...ring(0,0,.42,.24,20),[[-.95,0],[-.5,.46],[0,.62],[.5,.46],[.95,0],[.6,.22],[0,.46],[-.6,.22]],[[-.95,0],[-.6,-.22],[0,-.46],[.6,-.22],[.95,0],[.5,-.46],[0,-.62],[-.5,-.46]]],
  bug:[circle(0,-.28,.42,20,.56),circle(0,.42,.27,16),...[-1,1].map(s=>[[s*.1,.62],[s*.46,.98],[s*.58,.9],[s*.22,.5]]),...[-1,1].map(s=>[[s*.46,0],[s*.86,.22],[s*.86,.04],[s*.46,-.18]]),...[-1,1].map(s=>[[s*.46,-.4],[s*.82,-.7],[s*.72,-.82],[s*.38,-.6]])],
  rock:[[[-.36,.72],[.3,.8],[.44,.12],[-.3,.02]],[[.42,.7],[.86,-.02],[.62,-.66],[.52,.06]],[[-.46,.6],[-.86,-.2],[-.54,-.7],[-.4,-.08]],[[-.3,-.1],[.44,-.02],[.5,-.72],[-.4,-.76]]],
  ghost:[[[-.6,-.8],[-.6,.2],[-.42,.68],[0,.88],[.42,.68],[.6,.2],[.6,-.8],[.3,-.52],[0,-.8],[-.3,-.52]]],
  dragon:[[[-.86,.7],[-.2,.5],[.3,.84],[.24,.4],[.8,.16],[.3,.04],[.42,-.5],[-.02,-.9],[.02,-.3],[-.46,-.1],[-.3,.24]]],
  dark:[[[.3,.86],[-.3,.78],[-.76,.32],[-.8,-.26],[-.42,-.72],[.18,-.88],[.62,-.66],[.1,-.5],[-.24,-.1],[-.2,.42]]],
  steel:Array.from({length:6},(_,i)=>{const p=k=>[cos(k*PI/3),sin(k*PI/3)],a=p(i),b=p(i+1);return [mul2(a,.92),mul2(b,.92),mul2(b,.5),mul2(a,.5)]}),
  fairy:[spark(.95,.4,5),...[-1,1].map(s=>[[s*.5,-.62],[s*.9,-.9],[s*.74,-.44]])],
}
function mul2(a,k){return [a[0]*k,a[1]*k]}
const TYPES={ghost:'#8d5bd6',poison:'#b45cf0',grass:'#46e05c',fire:'#ff7a2e',water:'#2fb4ff',ice:'#6fe6ff',fairy:'#ff86ee',bug:'#c9dd3e',steel:'#7fc4d8',dark:'#6a5a8c',fighting:'#ffab3d',ground:'#e0a45a',flying:'#a9cfff',normal:'#d5d8e6',electric:'#ffe04a',rock:'#e6d492',psychic:'#ff5f9e',dragon:'#6d7cff'}

const TEAL=hex('#35ecc0'),CYAN=hex('#3cf2e4'),NAVY=hex('#241a5e'),INK=hex('#170f45'),MINT=hex('#8ff7c9'),CREAM=hex('#f2ffc0'),WHITE=[1,1,1],PINK=hex('#ff3f86')
/** An eye in layers: rim, white, iris with light below, and the star of the Terastal light. */
function eye(m,f,at,dir,up,w,h,bone,{iris='#2f8dff',low='#48f0ff',tilt=0}={}){
  const oval=(k,x=0,y=0,n=32)=>[circle(0,0,1,n).map(([a,b])=>{const u=a*w*k+x*w,v=b*h*k+y*h;return [u*cos(tilt)-v*sin(tilt),u*sin(tilt)+v*cos(tilt)]})]
  m.decal(f,at,dir,up,oval(1.17),PINK,bone,{lift:.004,gem:1.1});m.decal(f,at,dir,up,oval(1),WHITE,bone,{lift:.007,gem:1.4})
  m.decal(f,at,dir,up,oval(.84,.04,-.07),q=>mix(hex(low),hex(iris),clamp(q[1]/h*.7+.55)),bone,{lift:.010,gem:1.4});m.decal(f,at,dir,up,oval(.36,.03,.0),INK,bone,{lift:.013,gem:1.2})
  m.decal(f,at,dir,up,[spark(h*.5,.24,4,.03*w,.05*h)],WHITE,bone,{lift:.016,gem:1.9});m.decal(f,at,dir,up,[circle(-.3*w,.5*h,h*.13,14)],WHITE,bone,{lift:.016,gem:1.9})
}

const TAU=PI*2
// ---- The shell: nineteen plates on a dome, one of them clear and the others with the signs of the types ----
const CELLS=[[0,0]];for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++){const d=max(abs(q),abs(r),abs(q+r));if(d===1||d===2)CELLS.push([q,r,d])}
CELLS.sort((a,b)=>(a[2]??0)-(b[2]??0)||atan2(a[0]+a[1]/2,a[1])-atan2(b[0]+b[1]/2,b[1]))
function dome(m,at,wide,high,bone,{glass=0,span=1.78}={}){
  const lay=(x,y,lift=0)=>{const l=hypot(x,y),t=l/4.36*span,a=atan2(x,y),s=sin(t),c=cos(t);const n=unit([sin(a)*s*high,c*wide,cos(a)*s*high]);return add(add(at,[sin(a)*s*wide,c*high,cos(a)*s*wide*1.06]),mul(n,lift*wide))}
  // The light between the plates.
  const N=48,R=14,seam=(i,j)=>{const a=j/N*PI*2,l=i/R*4.3*(1-.05*(i===R)*(cos(a*6)+1)/2);return lay(sin(a)*l,cos(a)*l,-.012)}
  for(let i=0;i<R;i++)for(let j=0;j<N;j++){const q=[seam(i,j),seam(i+1,j),seam(i+1,j+1),seam(i,j+1)];m.face(i?q:[q[0],q[1],q[2]],mix(CYAN,WHITE,glass*.35),bone,{gem:1.75,away:at})}
  const names=Object.keys(TYPES),corner=k=>[cos(k*PI/3+PI/6),sin(k*PI/3+PI/6)]
  for(const [i,[q,r,ringed=0]] of CELLS.entries()){
    const cx=sqrt(3)*(q+r/2),cy=1.5*r,point=(k,s,lift)=>{const [u,v]=corner(k);return lay(cx+u*s,cy+v*s,lift)},heart=lay(cx,cy,-.4)
    if(!i){
      // A clear crystal on the top, cut like a brilliant.
      for(let k=0;k<6;k++){m.face([point(k,.9,.0),point(k+1,.9,.0),point(k+1,.62,.09),point(k,.62,.09)],shade(hex('#e9fbff'),k),bone,{gem:1.45,hue:k/6,away:heart});m.face([lay(cx,cy,.1),point(k,.62,.09),point(k+1,.62,.09)],shade(WHITE,k),bone,{gem:1.6,hue:k/6,away:heart})}
      continue
    }
    const blue=[hex('#3a22c8'),hex('#2b1a9c'),hex('#4a3be0'),hex('#2536b8'),hex('#5a35d2'),hex('#31209f')],low=ringed===2?.34:0
    for(let k=0;k<6;k++){
      const c=mix(mix(mix(blue[(k+i)%6],hex('#a9b4ff'),low*(.5+.9*((k*7+i)%3)/2)+.1),mix(hex('#b48bff'),hex('#7ff0ff'),(k*3+i)%5/4),glass*.45),WHITE,glass*(.18+.3*((k*5+i*2)%4)/3)),hue=(i*.13+k*.09)%1
      m.face([point(k,.9,0),point(k+1,.9,0),point(k+1,.58,.045),point(k,.58,.045)],c,bone,{gem:.55+.35*glass,hue,away:heart})
      m.face([lay(cx,cy,.05),point(k,.58,.045),point(k+1,.58,.045)],mix(c,WHITE,.06+.05*(k%2)),bone,{gem:.55+.35*glass,hue:hue+.3,away:heart})
    }
    // The sign stands upright for somebody who looks at the shell from its side.
    const name=names[(i-1)%18],up=unit([cx,cy]),side=[up[1],-up[0]],k=.45,mesh=[]
    for(const s of SIGNS[name])mesh.push(s.map(([x,y])=>[cx+(side[0]*x-up[0]*y)*k,cy+(side[1]*x-up[1]*y)*k]))
    for(const s of mesh){let flat=s.map(p=>new Vector2(...p));if(ShapeUtils.area(flat)<0)flat=flat.reverse();for(const t of ShapeUtils.triangulateShape(flat,[]))m.face(t.map(j=>lay(flat[j].x,flat[j].y,.058)),mix(hex(TYPES[name]),WHITE,.32+.4*glass),bone,{gem:1.62-.3*glass,away:heart})}
  }
}
/** Shaggy fur of light in flat pointed locks, around the front and the sides. `at` maps a point of the plain form to its place. */
function mane(at,k,bone){
  const parts=[],lock=(a,r,y,l,drop,w,b,sweep)=>{
    const d=[sin(a),0,cos(a)],side=[cos(a),0,-sin(a)],p=[d[0]*r,y,d[2]*r],go=(f,g,h)=>add(p,add(add(mul(d,l*f),mul(side,sweep*l*g)),[0,-drop*h,0])),t=[p,go(.4,.06,.25),go(.75,.2,.7),go(1,.42,.86)].map(at),root=t[0],long=len(sub(t[3],root)),tint=x=>mix(hex('#6ff5cf'),CREAM,ramp(len(sub(x,root))/long,.12,.8))
    for(const [i,ra,rb] of [[0,w,w*.92],[1,w*.92,w*.5],[2,w*.5,w*.03]])parts.push(blade(t[i],t[i+1],ra*k,rb*k,1.9,b,tint))
  }
  const n=10;for(let i=0;i<=n;i++){
    const u=i/n-.5,a=u*4.1,j=sin(i*12.9),side=u<-.2?'maneL':u>.2?'maneR':bone,sweep=Math.sign(u)*min(1,abs(u)*3)
    lock(a,.7,.29,.78+.13*j,.2,.25,side,sweep);lock(a+.17,.66,.19,.8-.12*j,.22,.22,side,sweep*1.2);if(i%2)lock(a+.08,.6,.1,.74,.1,.2,side,sweep*.7)
  }
  return parts
}
/** The dark face under the brow of light, with an eye on each side. */
function face(m,at,k,{glass=0}={}){
  const skin=mix(NAVY,hex('#9ff5e4'),min(1,glass*1.45)),parts=[ball(at([0,.33,1.16]),[.27*k,.25*k,.32*k],'head',skin),ball(at([0,.24,1.42]),[.19*k,.155*k,.18*k],'head',skin),limb(at([0,.32,.7]),at([0,.3,1.05]),.2*k,.2*k,'head',skin),ball(at([0,.48,1.14]),[.18*k,.13*k,.21*k],'head',skin)],f=field(parts,.07*k)
  m.skin(f,.026*k,(p,n,c)=>({color:mul(mix(c,glass?WHITE:hex('#5a45c0'),.3*max(0,n[1])),.9+.14*n[1]),gem:glass?1.2:0,hue:p[0]*2}),{material:glass?'crystal':'body'})
  const o=(x,y,z)=>at([x,y,z])
  // Angular marks of light: a diamond on the brow, one behind it, and bars down the cheeks.
  m.decal(f,o(0,.85,1.62),[0,-.7,-.62],[0,.7,-.7],[[[0,.13*k],[.07*k,.03*k],[0,-.11*k],[-.07*k,.03*k]]],CYAN,'head',{gem:1.7})
  m.decal(f,o(0,.95,1.12),[0,-1,-.05],[0,0,-1],[[[-.05*k,-.12*k],[.05*k,-.12*k],[.1*k,.02*k],[0,.1*k],[-.1*k,.02*k]]],CYAN,'head',{gem:1.7})
  for(const s of [-1,1]){
    eye(m,f,o(s*.8,.46,1.52),[-s*.86,-.16,-.42],[0,1,0],.095*k,.112*k,'head',{iris:'#13c9e8',low:'#a5fff4',tilt:s*.2})
    m.decal(f,o(s*.52,.68,1.46),[-s*.7,-.55,-.35],[0,1,0],[[[-.02*k,.08*k],[.05*k,.05*k],[.035*k,-.045*k],[-.035*k,-.02*k]]],CYAN,'head',{gem:1.7})
    m.decal(f,o(s*.055,.28,1.95),[0,0,-1],[0,1,0],[circle(0,0,.011*k,10)],INK,'head',{gem:1})
  }
  m.decal(f,o(0,.17,1.95),[0,0,-1],[0,1,0],[[[-.09*k,.02*k],[0,-.004*k],[.09*k,.02*k],[0,-.018*k]]],INK,'head',{gem:1})
}
/** Dark hands with three claws, half under the fur. */
function hands(m,at,k,glass=0){
  const c=mix(INK,hex('#6fc8ff'),glass*.6),parts=[]
  for(const s of [-1,1])for(const [name,x,z,a] of [['hand',.74,1.06,.5],['foot',.9,-.62,2.3]]){
    const bone=name+(s<0?'L':'R'),p=[s*x,.075,z];parts.push(limb(at([s*x*.7,.2,z*.75]),at(p),.14*k,.12*k,bone,c))
    for(const j of [-1,0,1]){const b=s*a+j*.42,d=[sin(b),0,cos(b)];parts.push(...horn([at(add(p,mul(d,.05))),at(add(p,add(mul(d,.17),[0,.03,0]))),at(add(p,add(mul(d,.29),[0,-.055,0])))],[.062*k,.05*k,.008*k],bone,mix(c,hex('#3a2f86'),.4)))}
  }
  m.skin(field(parts,.03*k),.022*k,(p,n,q)=>({color:mul(q,.9+.2*n[1]),gem:glass*.7}),{material:glass?'crystal':'body'})
}

// ---- Movement ----
function clips(m,extra=()=>({})){
  const w=(v,k=0,a=1)=>a*sin(v*TAU+k),once=(v,a=.25,b=.7)=>ramp(v,0,a)*(1-ramp(v,b,1)),up=v=>ramp(v,0,.6)
  const tail=(a,k=0,n=1)=>({plume1:{turn:v=>[a*.5*sin(v*TAU*n+k),a*sin(v*TAU*n+k+.4),0]},plume2:{turn:v=>[a*.7*sin(v*TAU*n+k-.7),a*sin(v*TAU*n+k-.3),0]},plume3:{turn:v=>[a*.9*sin(v*TAU*n+k-1.4),a*1.2*sin(v*TAU*n+k-1),0]}})
  const fur=(a,n=1)=>({maneL:{turn:v=>[0,0,a*sin(v*TAU*n)]},maneR:{turn:v=>[0,0,-a*sin(v*TAU*n+.5)]}})
  m.clip('idle',6,{body:{move:v=>[0,.014*w(v),0]},head:{turn:v=>[.05*w(v,1),.1*w(v),.02*w(v,2)]},...tail(.085),...fur(.05),...extra('idle')})
  const paddle=(k,a=.3)=>({turn:v=>[a*sin(v*TAU+k),.3*cos(v*TAU+k),0]})
  m.clip('walk',1.3,{body:{move:v=>[0,.025*abs(sin(v*TAU)),0],turn:v=>[.015*sin(v*2*TAU),0,.025*w(v)]},head:{turn:v=>[.05*sin(v*2*TAU),.04*w(v),0]},handL:paddle(0),footR:paddle(.4),handR:paddle(PI),footL:paddle(PI+.4),...tail(.12),...fur(.09),...extra('walk')})
  m.clip('charge',1.4,{body:{turn:v=>[.07*up(v),0,0],move:v=>[0,-.05*up(v),0]},head:{turn:v=>[-.16*up(v),0,0]},plume1:{turn:v=>[.16*up(v),0,0]},plume2:{turn:v=>[.2*up(v),0,0]},plume3:{turn:v=>[.24*up(v),0,0]},...fur(.02),...extra('charge')})
  m.clip('attack',1.3,{body:{turn:v=>[-.08*once(v),0,0],move:v=>[0,.05*once(v),.06*once(v)]},head:{turn:v=>[.14*once(v),0,0]},plume1:{turn:v=>[.3*once(v),0,0]},plume2:{turn:v=>[.3*once(v),0,0]},plume3:{turn:v=>[.3*once(v),0,0]},maneL:{turn:v=>[0,0,-.3*once(v)]},maneR:{turn:v=>[0,0,.3*once(v)]},...extra('attack')})
  m.clip('roar',1.8,{body:{turn:v=>[-.1*once(v),0,0]},head:{turn:v=>[-.34*once(v),.03*sin(v*24)*once(v),0]},plume1:{turn:v=>[.2*once(v),0,0]},plume2:{turn:v=>[.22*once(v),0,0]},plume3:{turn:v=>[.26*once(v),0,0]},maneL:{turn:v=>[0,0,-.18*once(v)]},maneR:{turn:v=>[0,0,.18*once(v)]},...extra('roar')})
  m.clip('hurt',.8,{body:{turn:v=>[0,.05*once(v),.06*once(v)],move:v=>[0,-.04*once(v),-.05*once(v)]},head:{turn:v=>[.26*once(v),.14*once(v),0]},...extra('hurt')})
}

// ---- Stellar Form: the turtle rests on a globe of crystal, with a jewel of every type around it and a crown over it ----
function stellarForm(){
  const m=new Model();seed=23
  const k=.66,lie=.2,base=[0,.99,.02],at=p=>add(base,turn(mul(p,k),[lie*.5,0,0]))
  m.bone('root',[0,0,0]);m.bone('globe',[0,0,0],'root');m.bone('body',base,'root');m.bone('head',at([0,.32,.78]),'body');m.bone('maneL',at([-.7,.26,.3]),'body');m.bone('maneR',at([.7,.26,.3]),'body')
  for(const s of ['L','R']){const x=s==='L'?-1:1;m.bone('hand'+s,at([x*.52,.2,.8]),'body');m.bone('foot'+s,at([x*.6,.2,-.46]),'body')}
  m.bone('plume1',at([0,.32,-.78]),'body');m.bone('plume2',at([0,.55,-1.3]),'plume1');m.bone('plume3',at([0,.9,-1.8]),'plume2')
  m.bone('ring',[0,-.22,0],'root')
  // The globe. Large plates of deep violet, with shards of every colour frozen inside.
  const deep=['#2a16a4','#3a1fc4','#1d1690','#4a22c0','#2430c4','#33118a','#5a2bd8'].map(hex),hot=['#ff3f9e','#ff5a4a','#37e0ff','#5affb0','#ffd84a','#c04bff','#ff7ae0'].map(hex)
  const planes=[[0,-1,0,.9]];while(planes.length<118){const y=1-2*random(),a=random()*TAU,q=sqrt(1-y*y),n=[sin(a)*q,y,cos(a)*q];if(planes.every(o=>dot(o,n)<.955+.03*random()))planes.push([...n,1+(random()-.5)*.035]);else if(random()<.0004)break}
  for(const [i,plane] of planes.entries()){
    const n=plane.slice(0,3),d=plane[3],a=unit(cross(abs(n[1])>.9?[1,0,0]:[0,1,0],n)),b=cross(n,a),o=mul(n,d);let poly=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>add(o,add(mul(a,u),mul(b,v))))
    for(const [j,q] of planes.entries()){if(j===i)continue;const out=[];for(let k=0;k<poly.length;k++){const p=poly[k],r=poly[(k+1)%poly.length],e=dot(q,p)-q[3],f=dot(q,r)-q[3];if(e<=0)out.push(p);if((e<0)!==(f<0))out.push(mix(p,r,e/(e-f)))}poly=out;if(poly.length<3)break}
    if(poly.length<3)continue
    // Shards of other colours meet in a point somewhere below every facet.
    const c=mul(poly.reduce(add),1/poly.length),heart=add(mix(c,poly[floor(random()*poly.length)],.25*random()),mul(n,-.0)),main=deep[floor(random()*7)],lucky=random()<.4,tone=hot[floor(random()*7)]
    for(let k=0;k<poly.length;k++){
      let color=mix(main,deep[floor(random()*7)],.5);if(lucky||random()<.3)color=mix(color,lucky?tone:hot[floor(random()*7)],.25+.7*random()**1.5);if(random()<.05)color=mix(color,WHITE,.6)
      color=mix(color,hex('#d6fff2'),ramp(c[1],.42,.9)*.88);color=mix(color,hex('#7f9bff'),ramp(-c[1],.5,.95)*.35)
      const e=[poly[k],poly[(k+1)%poly.length]],inner=e.map(p=>mix(p,heart,.035))
      m.face([heart,...inner],color,'globe',{gem:.8,hue:(i*.17+k*.13)%1,away:[0,0,0]});m.face([e[0],e[1],inner[1],inner[0]],mix(color,hex('#cfe6ff'),.3+.5*(random()<.3)),'globe',{gem:1.4,hue:k*.1,away:[0,0,0]})
    }
  }
  // Clear hexagons around its lower half, with edges of light.
  for(let row=0;row<2;row++)for(let i=0;i<11;i++){
    const a=(i+row*.5)/11*TAU,t=row?-.98:-.62,o=[sin(a)*cos(t),sin(t),cos(a)*cos(t)],s=unit([cos(a),0,-sin(a)]),u=cross(o,s),p=(j,r,h)=>{const b=j*PI/3+PI/6,q=unit(add(o,add(mul(s,cos(b)*r),mul(u,sin(b)*r))));return mul(q,h)}
    for(let j=0;j<6;j++){m.face([p(j,.25,1.012),p(j+1,.25,1.012),p(j+1,.215,1.03),p(j,.215,1.03)],mix(hex('#dff6ff'),WHITE,j%2),'globe',{gem:1.55,hue:j/6,away:[0,0,0]});m.face([mul(o,1.036),p(j,.215,1.03),p(j+1,.215,1.03)],mix(deep[(i+j)%7],hot[(i*3+j)%7],.35),'globe',{gem:.95,hue:(i*.21+j*.1)%1,away:[0,0,0]})}
  }
  // The eighteen Tera Jewels.
  for(const [i,name] of Object.keys(TYPES).entries()){
    const a=(i-3)/18*TAU,R=1.42,o=[sin(a),0,cos(a)],s=[cos(a),0,-sin(a)],heart=[o[0]*R,-.22,o[2]*R],bone='jewel'+i,tone=hex(TYPES[name]);m.bone(bone,heart,'ring')
    const W=.235,H=.35,out=(x,y,d)=>add(heart,add(mul(s,x),add([0,y,0],mul(o,d)))),rim=(z,d)=>[[0,H],[W,H*.52],[W,-H*.52],[0,-H],[-W,-H*.52],[-W,H*.52]].map(([x,y])=>out(x*z,y*z,d))
    const front=rim(1,.035),back=rim(1,-.035),inner=rim(.9,.07),behind=rim(.9,-.07),edge=mix(tone,WHITE,.72)
    for(let j=0;j<6;j++){const n=(j+1)%6;m.face([front[j],front[n],back[n],back[j]],WHITE,bone,{gem:1.7,away:heart});m.face([front[j],front[n],inner[n],inner[j]],shade(edge,j),bone,{gem:1.45,hue:j/6,away:heart});m.face([back[j],back[n],behind[n],behind[j]],shade(edge,j),bone,{gem:1.45,hue:j/6,away:heart})
      for(const [set,d] of [[inner,.078],[behind,-.078]])m.face([out(0,0,d),set[j],set[n]],[mix(tone,WHITE,.42),shade(mul(tone,.8),j*2),shade(mul(tone,.8),j*2)],bone,{gem:1.18,hue:j/6+i*.1,away:heart})}
    const big=.18;for(const shape of SIGNS[name]){let flat=shape.map(p=>new Vector2(...p));if(ShapeUtils.area(flat)<0)flat=flat.reverse();for(const t of ShapeUtils.triangulateShape(flat,[]))for(const z of [1,-1])m.face(t.map(j=>out(flat[j].x*big*z,flat[j].y*big*1.12,z*.088)),mix(tone,WHITE,.66),bone,{gem:1.8,away:heart})}
  }
  // Little stars that travel along.
  for(let i=0;i<9;i++){const a=(i+.5)/9*TAU,b='jewel'+(i*2),p=[sin(a)*(1.62+.1*sin(i*7)),-.22+.5*sin(i*4.1),cos(a)*(1.62+.1*sin(i*7))];m.star(p,[sin(a),0,cos(a)],[0,1,0],.075+.02*(i%3),.02,mix(hot[i%7],WHITE,.55),b,{gem:1.7,inner:.24})}
  // The turtle, made of the same light.
  dome(m,at([0,.3,0]),.99*k,.56*k,'body',{glass:1})
  m.skin(field([ball(at([0,.22,0]),[.84*k,.18*k,.9*k],'body',hex('#7fd8ff'))],.03),.034,(p,n,c)=>({color:c,gem:.8}),{material:'crystal'})
  const veil=(p,n,c)=>({color:mix(mul(c,.92+.12*n[1]),mix(hex('#a6fff0'),WHITE,.35+.3*sin(p[0]*9+p[2]*7)),.62),gem:1.2,hue:p[0]*.8+p[1]})
  m.skin(field([...mane(at,k,'head'),ball(at([0,.3,.8]),[.4*k,.17*k,.24*k],'head',MINT)],.06),.026,veil,{soft:.06,material:'crystal'})
  const beard=[];for(const s of [-1,1])for(const [x,y,z,l,w] of [[.2,.34,1.02,.36,.09],[.22,.2,1.08,.36,.085],[.18,.08,1.1,.3,.07],[.24,.46,.92,.32,.08]])beard.push(...horn([[s*x,y+.02,z],[s*(x+l*.5),y-.01,z+.14],[s*(x+l),y-.1,z+.1]].map(at),[w*k,w*.72*k,.004],'head',MINT))
  m.skin(field(beard,.026),.019,veil,{material:'crystal'})
  // The tail has become petals of clear crystal.
  const petal=(bone,from,mid,to,wide,t,c)=>{const w=wide*1.35
    const n=7,line=v=>mix(mix(from,mid,v),mix(mid,to,v),v),rows=Array.from({length:n+1},(_,i)=>{const v=i/n,p=line(v),d=unit(sub(line(min(1,v+.02)),line(max(0,v-.02)))),s=unit(cross([0,1,0],d)),u=cross(d,s),q=w*sin(PI*min(.985,.1+v*.9))**.8*(1-v*.25);return {p,pts:[add(p,mul(s,q)),add(p,mul(u,t*sin(PI*min(1,.15+v*.85)))),add(p,mul(s,-q)),add(p,mul(u,-t*.8*sin(PI*min(1,.15+v*.85))))]}})
    for(let i=0;i<n;i++)for(let j=0;j<4;j++){const a=rows[i],b=rows[i+1],e=(j+1)%4;for(const q of [[a.pts[j],a.pts[e],b.pts[e]],[a.pts[j],b.pts[e],b.pts[j]]])m.face(q,shade(mix(mix(c,hex('#d9fff4'),.15+.6*(i/n)),WHITE,j%2?.05:.2),i*3+j),bone,{gem:.72,hue:i*.12+j*.2,away:mul(add(a.p,b.p),.5)})}
  }
  const P=(x,y,z)=>at([x,y,z]),aqua1=hex('#2fe8d8'),aqua2=hex('#45d4ff'),green=hex('#5ff5b4')
  petal('plume1',P(0,.42,-.7),P(0,1.15,-1.05),P(.1,1.9,-1.35),.27,.1,aqua1);petal('plume2',P(.05,.36,-.8),P(.28,.95,-1.6),P(.36,1.42,-2.3),.27,.1,aqua2);petal('plume2',P(-.05,.36,-.8),P(-.42,.8,-1.4),P(-.7,1.35,-1.9),.24,.09,green)
  petal('plume3',P(0,.3,-.85),P(0,.55,-1.8),P(0,.95,-2.75),.3,.11,aqua1);petal('plume3',P(.1,.2,-.8),P(.62,.3,-1.5),P(.95,.6,-2.2),.22,.08,green);petal('plume3',P(-.1,.2,-.8),P(-.55,.25,-1.6),P(-.7,.5,-2.45),.22,.08,aqua2)
  face(m,p=>at([p[0]*1.18,(p[1]-.3)*1.18+.3,(p[2]-.9)*1.18+.9]),k*1.18,{glass:.6});hands(m,at,k,1)
  // The crown: a band of coloured stones, a double row of white points, and over it the turtle itself as a jewel.
  const top=at([0,.95,0]),tones=Object.values(TYPES).map(hex);m.bone('crown',top,'body')
  for(let i=0;i<14;i++){const a=i/14*TAU,d=[sin(a),0,cos(a)];m.diamond(add(top,add(mul(d,.27),[0,.03,0])),[d[0]*.15,1,d[2]*.15],.055,.1,.07,mix(tones[(i*5)%18],WHITE,.12),'crown',{gem:.95})
    for(const [r,l,o,w] of [[.25,.36,.42,.078],[.19,.48,.24,.066]]){const b=a+(l>.35?TAU/28:0),e=[sin(b),0,cos(b)];m.diamond(add(top,add(mul(e,r+o*.1),[0,.1,0])),unit([e[0]*o,1,e[2]*o]),w,l*(.8+.2*(i%2)),.09,hex('#eefbff'),'crown',{gem:1.5,flat:.55})}}
  const pin=add(top,[0,.62,.0]);m.bone('jewel',pin,'crown')
  const blue=hex('#1c4fe0'),dark=hex('#1b2fa8'),aqua=hex('#3ff0cf')
  m.diamond(add(pin,mul([0,.04,-.01],1.32)),[0,.12,1],0.172,0.224,0.224,aqua,'jewel',{sides:8,gem:.9,flat:.78});for(const s of [-1,1])m.diamond(add(pin,mul([s*.075,.07,-.02],1.32)),[s*.8,.5,0],0.099,0.132,0.079,mix(aqua,WHITE,.2),'jewel',{sides:5,gem:.9})
  for(const s of [-1,1])for(const z of [.11,-.12]){m.diamond(add(pin,mul([s*.13,-.02,z],1.32)),[s*.75,-.55,z*1.5],0.053,0.172,0.119,blue,'jewel',{sides:6,gem:.9});m.diamond(add(pin,mul([s*.19,-.12,z*1.35],1.32)),[s*.12,-1,0],0.045,0.132,0.106,dark,'jewel',{sides:6,gem:.9})}
  m.diamond(add(pin,mul([0,.12,.19],1.32)),[0,.62,.75],0.073,0.172,0.158,blue,'jewel',{sides:6,gem:.9});m.diamond(add(pin,mul([0,.24,.3],1.32)),[0,.5,.85],0.125,0.119,0.132,mix(blue,hex('#5f9bff'),.3),'jewel',{sides:8,gem:.95});m.diamond(add(pin,mul([0,.05,-.24],1.32)),[0,.5,-1],0.037,0.158,0.106,blue,'jewel',{sides:5,gem:.9})
  // And the seal that floats over everything: a long six-sided ring with a point on every corner.
  const seal=add(pin,[0,.86,0]);m.bone('seal',seal,'jewel')
  {const P=(j,r)=>{const a=j*PI/3;return [sin(a)*.15*r,cos(a)*.22*r]},c=hex('#1a1c8c')
    for(let j=0;j<6;j++){const [a,b,e,f]=[P(j,1),P(j+1,1),P(j+1,.62),P(j,.62)],[g,h]=[P(j,.8),P(j+1,.8)],to=([x,y],z)=>add(seal,[x,y,z])
      for(const z of [1,-1]){m.face([to(a,0),to(b,0),to(h,z*.035),to(g,z*.035)],shade(c,j),'seal',{gem:.95,hue:j/6,away:add(seal,[...P(j+.5,.8),0])});m.face([to(f,0),to(e,0),to(h,z*.035),to(g,z*.035)],shade(mix(c,hex('#3f6bff'),.5),j),'seal',{gem:.95,hue:j/6+.4,away:add(seal,[...P(j+.5,.8),0])})}
      const [x,y]=P(j,1),d=unit([x,y,0]);m.diamond(to([x,y],0),d,.042,j%3?.11:.22,.06,c,'seal',{gem:.95})}}
  const spin=(n,s=1)=>({turn:v=>[0,s*v*TAU*n,0],keys:33})
  clips(m,name=>{
    const w=(v,k=0)=>sin(v*TAU+k),once=(v,a=.25,b=.7)=>ramp(v,0,a)*(1-ramp(v,b,1)),out=f=>Object.fromEntries(Array.from({length:18},(_,i)=>{const a=(i-3)/18*TAU;return ['jewel'+i,{move:v=>{const [r,y]=f(v,i);return [sin(a)*r,y,cos(a)*r]}}]}))
    if(name==='idle')return {jewel:{turn:v=>[0,.25*w(v),0],move:v=>[0,.014*w(v,1),0]},seal:{...spin(1),move:v=>[0,.022*w(v),0]},...out((v,i)=>[0,.028*sin(v*TAU+i*TAU/6)])}
    if(name==='walk')return {seal:spin(1),...out((v,i)=>[.02,.03*sin(v*TAU+i*TAU/6)])}
    if(name==='charge')return {...out(v=>[-.1*ramp(v,0,.6),.1*ramp(v,0,.6)]),globe:{turn:v=>[0,.5*ramp(v,0,1),0]}}
    if(name==='attack')return {...out(v=>[.36*once(v),.34*once(v)]),globe:{turn:v=>[0,.5+.8*once(v),0]},seal:{turn:v=>[0,v*TAU,0],move:v=>[0,.12*once(v),0]}}
    if(name==='roar')return out((v,i)=>[.16*once(v),.1*once(v)*sin(i*TAU/3)])
    return out(v=>[.05*once(v),-.06*once(v)])
  })
  return m
}
await stellarForm().write((process.argv[2]??'extensions/codex/models')+'/terapagos-stellar.glb')
