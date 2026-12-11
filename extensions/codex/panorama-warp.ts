/**
 * Authored encounter effects in the panorama layout.
 *
 * Short panels draw every pet enlarged around its own scene position (see sceneMagnify). Authored
 * cinematics (Arceus' arrival and plates, Judgment, encounter beams and shields) are drawn in scene
 * units, so they were left at the small scene size. Here they are recorded while the scene is drawn
 * and replayed over the panel through a smooth warp: near a pet each point moves exactly as that
 * pet's body moved, between pets the motion blends, and every stroke is enlarged with the pets it
 * belongs to. Shapes, colours and pixel style stay those of the authored renderer.
 */
export type Point={x:number;y:number}
/** a, b, c, d, e, f of a 2D affine transform. */
export type Affine=readonly [number,number,number,number,number,number]
/** One enlarged pet: its scene centre and core radius (world units) and how its body moved. */
export type WarpBody={x:number;y:number;radius:number;map:Affine}
/** Visible world rows of the panel; effects that were visible in the scene stay inside it. */
export type WarpBounds={top:number;bottom:number}

/** Share of the panel height used to ease effects pushed past the top or bottom edge back in. */
const EDGE_BAND=.06
/** World units inside the scene edge over which that easing fades in. */
const EDGE_FADE=24
/** A run of blocks at least this long (world units) that stays this close to its chord is a beam. */
const BEAM_MIN_LENGTH=12
const BEAM_TOLERANCE=.04
/** World units that keep a pet's own motion dominant anywhere inside its core. */
const EDGE_SOFTNESS=.25
/** Squared world units that soften how stroke sizes hand over between pets. */
const SIZE_SOFTNESS=64

export function applyAffine(m:Affine,p:Point):Point {return {x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]}}
export function multiplyAffine(m:Affine,n:Affine):Affine {
 return [m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]]
}
const scaleOf=(m:Affine)=>Math.sqrt(Math.abs(m[0]*m[3]-m[1]*m[2]))
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)}

/** Floats per pet in the lens table: centre, core radius, projection (a..f) and its growth. */
const LENS_STRIDE=10

/**
 * The motion of all enlarged pets, sampled per point. Inside a pet's core a point moves exactly with
 * the enlarged body. Outside, each pet contributes the motion of the nearest point of its core,
 * weighted by inverse distance: between two pets that hand-off is linear, so a beam runs from the
 * enlarged mouth to the enlarged target without folding back, unless the bodies themselves overlap.
 */
export class PanoramaWarp {
 private readonly bodies:readonly WarpBody[]
 /** x, y, radius, a, b, c, d, e, f, grow per pet, flat for the per-block hot path. */
 private readonly lens:Float64Array
 private readonly subsets=new Map<string,PanoramaWarp>()
 /** Reused result of sampleAt; copy it before sampling again. */
 private readonly out={x:0,y:0,grow:1}
 constructor(bodies:readonly WarpBody[],private readonly bounds?:WarpBounds){
  this.bodies=bodies
  this.lens=new Float64Array(bodies.length*LENS_STRIDE)
  bodies.forEach((body,i)=>this.lens.set([body.x,body.y,body.radius,...body.map,scaleOf(body.map)],i*LENS_STRIDE))
 }
 /** Where a scene point shows on the panel (world units) and how much its strokes are enlarged. */
 sample(p:Point):{x:number;y:number;grow:number} {const s=this.sampleAt(p.x,p.y);return {x:s.x,y:s.y,grow:s.grow}}
 point(p:Point):Point {const s=this.sampleAt(p.x,p.y);return {x:s.x,y:s.y}}
 /** The warp around q as one similarity: exact at q, enlarged by the local stroke size. */
 local(q:Point):Affine {const s=this.sampleAt(q.x,q.y);return [s.grow,0,0,s.grow,s.x-s.grow*q.x,s.y-s.grow*q.y]}
 /** sample() without allocating: the returned object is reused by the next call. */
 sampleAt(px:number,py:number):{x:number;y:number;grow:number} {
  const out=this.out,lens=this.lens
  if(!lens.length){out.x=px;out.y=py;out.grow=1;return out}
  let dx=0,dy=0,weight=0,share=0,grow=0
  for(let i=0;i<lens.length;i+=LENS_STRIDE){
   const ox=px-lens[i],oy=py-lens[i+1],radius=lens[i+2],distance=Math.sqrt(ox*ox+oy*oy),edge=distance-radius
   let qx=px,qy=py,w=1/EDGE_SOFTNESS,v=1/SIZE_SOFTNESS
   if(edge>0){const k=radius/distance;qx=lens[i]+ox*k;qy=lens[i+1]+oy*k;w=1/(edge+EDGE_SOFTNESS);v=1/(edge*edge+SIZE_SOFTNESS)}
   dx+=w*(lens[i+3]*qx+lens[i+5]*qy+lens[i+7]-qx);dy+=w*(lens[i+4]*qx+lens[i+6]*qy+lens[i+8]-qy);weight+=w
   // Strokes take the enlargement of the pets around them, so beams stay as bold between bodies.
   share+=v;grow+=v*lens[i+9]
  }
  out.x=px+dx/weight;out.y=this.keepInside(py,py+dy/weight);out.grow=grow/share
  return out
 }
 /**
  * The warp of only the pets one stroke touches in the scene (all pets if it touches none). A beam
  * from one mouth to another target then runs straight between those two enlarged bodies instead of
  * bending around every bystander it merely passed near.
  */
 focus(xs:ArrayLike<number>,ys:ArrayLike<number>,count=xs.length):PanoramaWarp {
  // Each point belongs to the pet whose core it lies deepest in, if any.
  const lens=this.lens,owners=new Set<number>()
  for(let p=0;p<count;p++){
   let owner=-1,depth=1
   for(let i=0;i<lens.length;i+=LENS_STRIDE){const ox=xs[p]-lens[i],oy=ys[p]-lens[i+1],d=(ox*ox+oy*oy)/(lens[i+2]*lens[i+2]);if(d<=depth){depth=d;owner=i/LENS_STRIDE}}
   if(owner>=0)owners.add(owner)
  }
  if(!owners.size||owners.size===this.bodies.length)return this
  const touched=[...owners].sort((a,b)=>a-b),key=touched.join(',')
  let warp=this.subsets.get(key)
  if(!warp){warp=new PanoramaWarp(touched.map(i=>this.bodies[i]),this.bounds);this.subsets.set(key,warp)}
  return warp
 }
 /** Pets are kept inside the panel; effects that were on screen are eased back in with them. */
 private keepInside(original:number,warped:number):number {
  const b=this.bounds;if(!b)return warped
  const band=Math.max(1,(b.bottom-b.top)*EDGE_BAND)
  let y=warped
  if(original>b.top&&y<b.top+band){const u=(b.top+band-y)/band,eased=b.top+band-band*u/(1+u);y+=(eased-y)*smooth((original-b.top)/EDGE_FADE)}
  if(original<b.bottom&&y>b.bottom-band){const u=(y-b.bottom+band)/band,eased=b.bottom-band+band*u/(1+u);y+=(eased-y)*smooth((b.bottom-original)/EDGE_FADE)}
  return y
 }
}

type Layer='under'|'over'
type Command={kind:'call';name:string;args:unknown[]}|{kind:'set';name:string;value:unknown}|{kind:'matrix';m:Affine}
type Segment={layer:Layer;matrix:Affine;alpha:number;commands:Command[]}
const DRAWING=new Set(['fillRect','strokeRect','clearRect','fillText','strokeText','beginPath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo','arc','arcTo','ellipse','rect','closePath','fill','stroke'])
const MATRIX=new Set(['translate','rotate','scale','transform','setTransform','resetTransform'])
const SHADOWED=new Set(['fillStyle','strokeStyle'])
const affineOf=(m:DOMMatrix):Affine=>[m.a,m.b,m.c,m.d,m.e,m.f]
/** Gradient centres in world units, so fills that use them are enlarged around the right point. */
const gradientCenters=new WeakMap<CanvasGradient,Point>()

/**
 * Records authored effect drawing for one frame. Drawing runs immediately (so renderers that return
 * a phase still do), against a 1 px canvas that only keeps state; nothing reaches the scene.
 */
export class EffectRecorder {
 private readonly state:CanvasRenderingContext2D
 private readonly context:CanvasRenderingContext2D
 private segment?:Segment
 private segments:Segment[]=[]
 constructor(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1
  this.state=canvas.getContext('2d')!
  const target=this.state,methods=new Map<string,unknown>()
  // Colours are only replayed, never painted here: they are kept as assigned (with save/restore)
  // instead of being parsed by the state canvas for every block.
  let styles=new Map<string,unknown>()
  const styleStack:Map<string,unknown>[]=[]
  const method=(name:string):unknown=>{
   if(DRAWING.has(name))return (...args:unknown[])=>{this.segment?.commands.push({kind:'call',name,args})}
   if(MATRIX.has(name))return (...args:unknown[])=>{(target[name as keyof CanvasRenderingContext2D] as (...a:unknown[])=>void).apply(target,args);this.segment?.commands.push({kind:'matrix',m:affineOf(target.getTransform())})}
   if(name==='save')return ()=>{target.save();styleStack.push(new Map(styles));this.segment?.commands.push({kind:'call',name,args:[]})}
   if(name==='restore')return ()=>{target.restore();styles=styleStack.pop()??styles;this.segment?.commands.push({kind:'call',name,args:[]})}
   if(name==='createRadialGradient'||name==='createLinearGradient')return (...args:number[])=>{
    const gradient=name==='createRadialGradient'?target.createRadialGradient(args[0],args[1],args[2],args[3],args[4],args[5]):target.createLinearGradient(args[0],args[1],args[2],args[3])
    const at=name==='createRadialGradient'?{x:args[3],y:args[4]}:{x:(args[0]+args[2])/2,y:(args[1]+args[3])/2}
    gradientCenters.set(gradient,applyAffine(affineOf(target.getTransform()),at));return gradient
   }
   const value=Reflect.get(target,name);return typeof value==='function'?value.bind(target):undefined
  }
  this.resetStyles=()=>{styles=new Map();styleStack.length=0}
  this.context=new Proxy(target,{
   get:(_,name)=>{
    if(typeof name!=='string')return Reflect.get(target,name)
    if(SHADOWED.has(name)&&styles.has(name))return styles.get(name)
    let found=methods.get(name)
    if(found===undefined){found=method(name);if(found!==undefined)methods.set(name,found)}
    return found??Reflect.get(target,name)
   },
   set:(_,name,value)=>{
    if(typeof name!=='string'){Reflect.set(target,name,value);return true}
    if(SHADOWED.has(name))styles.set(name,value);else Reflect.set(target,name,value)
    this.segment?.commands.push({kind:'set',name,value});return true
   },
  }) as CanvasRenderingContext2D
 }
 private readonly resetStyles:()=>void
 /** Draw one effect call as it would have drawn on `from` (same transform and opacity). */
 record<T>(layer:Layer,from:CanvasRenderingContext2D,draw:(context:CanvasRenderingContext2D)=>T):T {
  const matrix=affineOf(from.getTransform()),segment:Segment={layer,matrix,alpha:from.globalAlpha,commands:[]}
  this.state.save();this.state.setTransform(...matrix);this.state.globalAlpha=from.globalAlpha;this.resetStyles()
  this.segments.push(segment);this.segment=segment
  try{return draw(this.context)}finally{this.segment=undefined;this.state.restore()}
 }
 /** Paint one layer over the panel. `camera` maps world units to panel pixels. */
 replay(target:CanvasRenderingContext2D,layer:Layer,warp:PanoramaWarp,camera:Affine):void {
  for(const segment of this.segments)if(segment.layer===layer)paintSegment(target,segment,warp,camera)
 }
 clear():void {this.segments=[];this.segment=undefined}
 get size():number {return this.segments.length}
}

/**
 * A straight run of blocks (an authored beam) keeps its line on the panel: every block is placed
 * between the enlarged start and end, so a beam leaves the enlarged mouth and meets the enlarged
 * target in one straight stroke. Writes the placed centres and returns false for rings, sparks and
 * curves.
 */
export function placeBeam(xs:ArrayLike<number>,ys:ArrayLike<number>,count:number,warp:PanoramaWarp,outX:Float64Array,outY:Float64Array,outGrow:Float64Array,at:readonly number[]):boolean {
 if(count<6)return false
 const ax=xs[0],ay=ys[0],ux=xs[count-1]-ax,uy=ys[count-1]-ay,length=Math.sqrt(ux*ux+uy*uy)
 if(length<BEAM_MIN_LENGTH)return false
 const tolerance=Math.max(1.5,length*BEAM_TOLERANCE)
 let last=-Infinity
 for(let i=0;i<count;i++){
  const t=((xs[i]-ax)*ux+(ys[i]-ay)*uy)/(length*length),side=((ys[i]-ay)*ux-(xs[i]-ax)*uy)/length
  if(Math.abs(side)>tolerance||t<last-.02)return false
  last=t
 }
 const start=warp.sampleAt(ax,ay),fromX=start.x,fromY=start.y,end=warp.sampleAt(xs[count-1],ys[count-1]),toX=end.x,toY=end.y
 const shown=Math.hypot(toX-fromX,toY-fromY)||1,nx=-(toY-fromY)/shown,ny=(toX-fromX)/shown
 for(let i=0;i<count;i++){
  const t=((xs[i]-ax)*ux+(ys[i]-ay)*uy)/(length*length),side=((ys[i]-ay)*ux-(xs[i]-ax)*uy)/length,grow=warp.sampleAt(xs[i],ys[i]).grow
  outX[at[i]]=fromX+(toX-fromX)*t+nx*side*grow;outY[at[i]]=fromY+(toY-fromY)*t+ny*side*grow;outGrow[at[i]]=grow
 }
 return true
}

type Plan={warps:PanoramaWarp[];placedX:Float64Array;placedY:Float64Array;placedGrow:Float64Array}
/**
 * Group a segment's strokes (runs of same-coloured blocks, and each path), pick the warp of the
 * pets each group touches, and keep straight runs straight.
 */
function planWarps(segment:Segment,warp:PanoramaWarp):Plan {
 const size=segment.commands.length,warps:PanoramaWarp[]=new Array(size).fill(warp)
 const placedX=new Float64Array(size).fill(NaN),placedY=new Float64Array(size).fill(NaN),placedGrow=new Float64Array(size),stack:Affine[]=[]
 let m=segment.matrix,fill:unknown
 const run:number[]=[],runX:number[]=[],runY:number[]=[],path:number[]=[],pathX:number[]=[],pathY:number[]=[]
 const settle=(indices:number[],xs:number[],ys:number[])=>{const focused=warp.focus(xs,ys);for(const i of indices)warps[i]=focused;return focused}
 const endRun=()=>{if(run.length){const focused=settle(run,runX,runY);placeBeam(runX,runY,run.length,focused,placedX,placedY,placedGrow,run)}run.length=runX.length=runY.length=0}
 const endPath=()=>{if(path.length)settle(path,pathX,pathY);path.length=pathX.length=pathY.length=0}
 const add=(xs:number[],ys:number[],x:number,y:number)=>{xs.push(m[0]*x+m[2]*y+m[4]);ys.push(m[1]*x+m[3]*y+m[5])}
 segment.commands.forEach((command,i)=>{
  if(command.kind==='matrix'){endRun();m=command.m;return}
  if(command.kind==='set'){if(command.name==='fillStyle'&&command.value!==fill){endRun();fill=command.value}return}
  const {name}=command,a=command.args as number[]
  if(name==='save'||name==='restore'){endRun();if(name==='save')stack.push(m);else m=stack.pop()??m;return}
  if(name==='fillRect'||name==='strokeRect'||name==='clearRect'){run.push(i);add(runX,runY,a[0]+a[2]/2,a[1]+a[3]/2);return}
  endRun()
  if(name==='beginPath'){endPath();path.push(i);return}
  path.push(i)
  if(name==='fillText'||name==='strokeText')add(pathX,pathY,a[1],a[2])
  else if(name==='rect')add(pathX,pathY,a[0]+a[2]/2,a[1]+a[3]/2)
  else for(let j=0;j+1<a.length&&j<(name==='arc'||name==='ellipse'?2:6);j+=2)add(pathX,pathY,a[j],a[j+1])
 })
 endRun();endPath()
 return {warps,placedX,placedY,placedGrow}
}

/** Replays one recorded effect call over the panel. `camera` is a uniform scale and offset. */
function paintSegment(ctx:CanvasRenderingContext2D,segment:Segment,full:PanoramaWarp,camera:Affine):void {
 ctx.save();ctx.globalAlpha=segment.alpha;ctx.imageSmoothingEnabled=false
 const plan=planWarps(segment,full),zoom=camera[0],left=camera[4],top=camera[5]
 const stack:{m:Affine;fill:unknown;stroke:unknown}[]=[]
 // Colours are tracked as assigned, so blocks never read a style back from the canvas.
 let m=segment.matrix,identity=false,warp=full,fill:unknown=ctx.fillStyle,stroke:unknown=ctx.strokeStyle
 let boxLeft=Infinity,boxTop=Infinity,boxRight=-Infinity,boxBottom=-Infinity
 const set=(t:Affine)=>{ctx.setTransform(t[0],t[1],t[2],t[3],t[4],t[5]);identity=false}
 /** camera ∘ (similarity of the warp at world point q) ∘ m */
 const around=(qx:number,qy:number):Affine=>{
  const s=warp.sampleAt(qx,qy),g=s.grow
  return [zoom*g*m[0],zoom*g*m[1],zoom*g*m[2],zoom*g*m[3],zoom*(g*m[4]+s.x-g*qx)+left,zoom*(g*m[5]+s.y-g*qy)+top]
 }
 const mapped=(x:number,y:number)=>{
  const wx=m[0]*x+m[2]*y+m[4],wy=m[1]*x+m[3]*y+m[5]
  if(wx<boxLeft)boxLeft=wx;if(wx>boxRight)boxRight=wx;if(wy<boxTop)boxTop=wy;if(wy>boxBottom)boxBottom=wy
  const s=warp.sampleAt(wx,wy);return {x:s.x,y:s.y}
 }
 const call=(name:string,args:unknown[])=>(ctx[name as keyof CanvasRenderingContext2D] as (...a:unknown[])=>void).apply(ctx,args)
 segment.commands.forEach((command,index)=>{
  if(command.kind==='matrix'){m=command.m;return}
  if(command.kind==='set'){
   const {name,value}=command
   if(name==='fillStyle'){if(value!==fill){fill=value;ctx.fillStyle=value as string}return}
   if(name==='strokeStyle'){if(value!==stroke){stroke=value;ctx.strokeStyle=value as string}return}
   Reflect.set(ctx,name,value);return
  }
  const {name}=command,a=command.args as number[]
  warp=plan.warps[index]
  if(name==='fillRect'){
   const cx=a[0]+a[2]/2,cy=a[1]+a[3]/2,qx=m[0]*cx+m[2]*cy+m[4],qy=m[1]*cx+m[3]*cy+m[5]
   // Beam blocks were already placed (and sampled) while planning.
   let wx=plan.placedX[index],wy=plan.placedY[index],g=plan.placedGrow[index]
   if(Number.isNaN(wx)){const s=warp.sampleAt(qx,qy);wx=s.x;wy=s.y;g=s.grow}
   const k=zoom*g
   const e=zoom*(g*m[4]+wx-g*qx)+left,f=zoom*(g*m[5]+wy-g*qy)+top
   if(m[1]===0&&m[2]===0&&typeof fill==='string'){
    // Axis-aligned pixels stay crisp: the enlarged block is snapped to whole panel pixels.
    const x0=k*m[0]*a[0]+e,x1=k*m[0]*(a[0]+a[2])+e,y0=k*m[3]*a[1]+f,y1=k*m[3]*(a[1]+a[3])+f
    const l=Math.round(Math.min(x0,x1)),t=Math.round(Math.min(y0,y1))
    if(!identity){ctx.setTransform(1,0,0,1,0,0);identity=true}
    ctx.fillRect(l,t,Math.max(1,Math.round(Math.max(x0,x1))-l),Math.max(1,Math.round(Math.max(y0,y1))-t));return
   }
   set([k*m[0],k*m[1],k*m[2],k*m[3],e,f]);ctx.fillRect(a[0],a[1],a[2],a[3]);return
  }
  if(name==='save'){ctx.save();stack.push({m,fill,stroke});return}
  if(name==='restore'){ctx.restore();const saved=stack.pop();if(saved)({m,fill,stroke}=saved);identity=false;return}
  if(name==='beginPath'){ctx.beginPath();boxLeft=boxTop=Infinity;boxRight=boxBottom=-Infinity;return}
  if(name==='closePath'){ctx.closePath();return}
  if(name==='moveTo'||name==='lineTo'||name==='quadraticCurveTo'||name==='bezierCurveTo'){
   const points:number[]=[];for(let i=0;i+1<a.length;i+=2){const p=mapped(a[i],a[i+1]);points.push(p.x,p.y)}
   set(camera);call(name,points);return
  }
  if(name==='arc'||name==='ellipse'||name==='arcTo'||name==='rect'){
   const cx=name==='rect'?a[0]+a[2]/2:a[0],cy=name==='rect'?a[1]+a[3]/2:a[1]
   mapped(cx,cy);set(around(m[0]*cx+m[2]*cy+m[4],m[1]*cx+m[3]*cy+m[5]));call(name,command.args);return
  }
  if(name==='fill'||name==='stroke'){
   const style=name==='fill'?fill:stroke,center=style instanceof CanvasGradient?gradientCenters.get(style):undefined
   const q=center??(Number.isFinite(boxLeft)?{x:(boxLeft+boxRight)/2,y:(boxTop+boxBottom)/2}:{x:m[4],y:m[5]})
   set(around(q.x,q.y));call(name,command.args);return
  }
  if(name==='strokeRect'||name==='clearRect'){const cx=a[0]+a[2]/2,cy=a[1]+a[3]/2;set(around(m[0]*cx+m[2]*cy+m[4],m[1]*cx+m[3]*cy+m[5]));call(name,command.args);return}
  if(name==='fillText'||name==='strokeText'){set(around(m[0]*a[1]+m[2]*a[2]+m[4],m[1]*a[1]+m[3]*a[2]+m[5]));call(name,command.args)}
 })
 ctx.restore()
}
