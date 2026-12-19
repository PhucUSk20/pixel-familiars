import {drawPetSprite} from './arena-pet-size'
import {PANORAMA_FIT_SHARE,blendTransform,bodyBounds,easeFocus,panoramaPlacement,type BodyBounds} from './arena-panorama'
import type {WarpBody} from './panorama-warp'
/** Share of a pet's measured frame inside which its authored effects are enlarged exactly with it. */
const PANORAMA_EFFECT_CORE=.6

type Point={x:number;y:number}
type Identity={id:string;name:string}
type Body=Identity&{image:HTMLCanvasElement;matrix:DOMMatrix;inverse:DOMMatrix;cx:number;cy:number;flip:boolean;alpha:number}
type Reaction={at:Point;kind:string;start:number;seed:number}
const colors:Record<string,string>={water:'#91ebff',fire:'#ffac69',wind:'#b5ffe2',psychic:'#e7b0ff',light:'#fff2a6',electric:'#aff6ff',ice:'#b6d6ff',leaf:'#b5f4a1',shadow:'#c5a1ff'}
export function personality(name:string):string {
 if(/kyogre|lugia|palkia/.test(name))return 'water'
 if(/groudon|heatran|reshiram|ho-oh|solgaleo|koraidon/.test(name))return 'fire'
 if(/rayquaza|latias|latios|yveltal/.test(name))return 'wind'
 if(/zekrom|miraidon/.test(name))return 'electric'
 if(/kyurem|ice-rider/.test(name))return 'ice'
 if(/xerneas|zygarde|terapagos/.test(name))return 'leaf'
 if(/giratina|lunala|shadow-rider|hoopa/.test(name))return 'shadow'
 if(/regigigas|arceus|ultra|zacian|zamazenta/.test(name))return 'light'
 return 'psychic'
}
export function movementKind(name:string):'fly'|'swim'|'walk' {
 return /regigigas|groudon|heatran|calyrex|zacian|zamazenta|zygarde|terapagos|koraidon/.test(name)?'walk':/kyogre/.test(name)?'swim':'fly'
}
/** Letterboxing and the added sky must use the same camera as rendering. */
export function worldPointer(point:Point,viewport:{width:number;height:number},world:{width:number;height:number}):Point|undefined {
 const scale=Math.min(viewport.width/480,viewport.height/world.height)
 const x=(point.x-(viewport.width-world.width*scale)/2)/scale,y=(point.y-(viewport.height-world.height*scale)/2)/scale
 return x>=0&&y>=0&&x<world.width&&y<world.height?{x,y}:undefined
}
function copy(image:HTMLCanvasElement):HTMLCanvasElement {const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d')!.drawImage(image,0,0);return c}

/** Owns bounded, local interaction effects. It never changes encounter clocks or poses. */
export class WorldTouch {
 private identities=new WeakMap<CanvasImageSource,Identity>()
 private bodies:Body[]=[]
 private panorama=false
 private collectingPanorama=false
 private lineup=new Map<string,{worldX:number;worldY:number}>()
 private visibleBounds=new WeakMap<HTMLCanvasElement,{name:string;bounds:BodyBounds}>()
 private reactions:Reaction[]=[]
 private reactionsAt=new Map<string,number>()
 /** Struck sprites flicker white and shake while the hit fades (0..1). */
 private flashes=new WeakMap<CanvasImageSource,number>()
 private projections=new Map<CanvasImageSource,DOMMatrix>()
 /** Each enlarged pet's scene centre and motion this frame, for authored effects (see panorama-warp). */
 private warpBodies:WarpBody[]=[]
 drag?:{body:Body;image:HTMLCanvasElement;start:Point;at:Point}
 startDrag(id:string,at:Point):void {const body=this.bodies.find(b=>b.id===id);if(body)this.drag={body,image:copy(body.image),start:at,at}}
 endDrag():void {if(this.drag)this.drag.image.width=this.drag.image.height=0;this.drag=undefined}
 clock=0
 retire(id:string):void {
  this.reactionsAt.delete(id)
  this.bodies=this.bodies.filter(b=>b.id!==id)
 }
 constructor(private announce:(text:string)=>void){}
 identify(image:CanvasImageSource,id:string,name=id):void {this.identities.set(image,{id,name})}
 private pixelRatio=1
 begin(panorama = false,pixelRatio=1):void {
  this.pixelRatio=pixelRatio
  if (this.panorama !== panorama) {
   this.panorama = panorama
   this.lineup.clear(); this.reactions = []; this.endDrag()
  }
  this.collectingPanorama = panorama
  this.bodies = []
 }

 /**
  * Lay out the current animated frames and reuse the projected transforms for pointer hit testing.
  * `magnify` enlarges pets around their scene positions on short panels (see sceneMagnify).
  * `beneath` paints after every pet is placed and before any is drawn (effects authored behind pets).
  */
 presentPanorama(ctx:CanvasRenderingContext2D,width:number,height:number,zoom:number,camera={left:0,top:0,scale:1},focus=1,magnify=1,beneath?:()=>void):void {
  // camera is the transform that drew the scene image; focus 0 keeps pets on their scene positions.
  const eased=easeFocus(focus),cameraMatrix=new DOMMatrix([camera.scale,0,0,camera.scale,camera.left,camera.top]),cameraInverse=cameraMatrix.inverse()
  this.projections.clear();this.warpBodies=[]
  const paints:{matrix:DOMMatrix;body:Body}[]=[]
  const native = [...this.bodies].sort((a,b)=>a.cx-b.cx)
  const live = new Set(native.map(body=>body.id))
  for (const id of this.lineup.keys()) if (!live.has(id)) this.lineup.delete(id)
  for (const body of native) if (!this.lineup.has(body.id)) this.lineup.set(body.id,{worldX:body.cx,worldY:body.cy})
  const byId = new Map(native.map(body=>[body.id,body]))
  this.bodies = []
  this.collectingPanorama = false
  let index = 0
  for (const [id,slot] of this.lineup) {
   const body = byId.get(id)!
   let bounds = this.visibleBounds.get(body.image)
   if (bounds?.name !== body.name) {
    const measured = bodyBounds(body.image)
    if (measured) {bounds={name:body.name,bounds:measured};this.visibleBounds.set(body.image,bounds)}
    else bounds = undefined
   }
   const frame = bounds?.bounds ?? {left:0,top:0,right:body.image.width,bottom:body.image.height}
   const m = body.matrix, frameW=frame.right-frame.left,frameH=frame.bottom-frame.top
   const w=Math.abs(m.a)*frameW+Math.abs(m.c)*frameH,h=Math.abs(m.b)*frameW+Math.abs(m.d)*frameH
   const place=panoramaPlacement({width,height},index++,native.length,{width:w,height:h},zoom)
   const drift=Math.max(-place.slot*.06,Math.min(place.slot*.06,(body.cx-slot.worldX)*.055))
   const lift=Math.max(-height*.06,Math.min(height*.06,(body.cy-slot.worldY)*.1))
   const airborne=movementKind(body.name)==='fly'?height*.045:0
   const x=place.x+drift, y=place.baseline-h*place.scale/2+lift-airborne
   const a=m.a*place.scale,b=m.b*place.scale,c=m.c*place.scale,d=m.d*place.scale
   const localX=(frame.left+frame.right)/2,localY=(frame.top+frame.bottom)/2
   const sceneBase=cameraMatrix.multiply(m)
   // Enlarge around the pet's own scene position and keep the enlarged body inside the panel.
   const grow=Math.max(1,Math.min(magnify,height*PANORAMA_FIT_SHARE/Math.max(1,h*camera.scale)))
   const anchor=new DOMPoint(localX,localY).matrixTransform(sceneBase),half=Math.min(height/2,h*camera.scale*grow/2)
   const anchorY=Math.max(half,Math.min(height-half,anchor.y))
   const scene=new DOMMatrix().translate(anchor.x,anchorY).scale(grow).translate(-anchor.x,-anchor.y).multiply(sceneBase)
   const matrix=new DOMMatrix(blendTransform([scene.a,scene.b,scene.c,scene.d,scene.e,scene.f],[a,b,c,d,x-a*localX-c*localY,y-b*localX-d*localY],eased))
   const center=new DOMPoint(localX,localY).matrixTransform(matrix)
   // Scene point on this pet -> where the enlarged pet now shows it, still in scene units.
   if(Math.abs(m.a*m.d-m.b*m.c)>1e-9){
    const moved=cameraInverse.multiply(matrix).multiply(m.inverse()),core=new DOMPoint(localX,localY).matrixTransform(m)
    this.projections.set(body.image,moved)
    this.warpBodies.push({x:core.x,y:core.y,radius:PANORAMA_EFFECT_CORE*Math.max(w,h),map:[moved.a,moved.b,moved.c,moved.d,moved.e,moved.f]})
   }
   const projected={...body,matrix,inverse:matrix.inverse(),cx:center.x,cy:center.y}
   this.bodies.push(projected)
   if(this.drag?.body.id===id)continue
   paints.push({matrix,body})
  }
  beneath?.()
  for(const {matrix,body} of paints){ctx.save();ctx.setTransform(matrix);ctx.globalAlpha=body.alpha;this.paintBody(ctx,body.image,body);ctx.restore()}
 }

 /** The enlarged pets of the last panorama frame (empty outside the panorama). */
 warp():readonly WarpBody[] {return this.panorama?this.warpBodies:[]}

 /**
  * How the last panorama frame moved and enlarged a sprite, as a scene-to-scene transform, so skills
  * can leave the enlarged pet's mouth and land on its body. Undefined outside the panorama.
  */
 projection(image:CanvasImageSource):DOMMatrix|undefined {return this.panorama?this.projections.get(image):undefined}
 /** Marks a sprite as struck this frame; 0 clears it. Works for the scene and the panorama lineup alike. */
 flash(image:CanvasImageSource,strength:number):void {if(strength>0)this.flashes.set(image,Math.min(1,strength));else this.flashes.delete(image)}
 private paintBody(ctx:CanvasRenderingContext2D,image:HTMLCanvasElement,identity:Identity):void {
  const hit=this.flashes.get(image)??0
  ctx.drawImage(image,0,0)
  if(hit&&Math.floor(this.clock/70)%2===0){ctx.save();ctx.globalAlpha*=.75*hit;ctx.filter='brightness(0) invert(1)';ctx.drawImage(image,0,0);ctx.restore()}
 }

 advance(ms:number):void {this.clock+=Math.max(0,Math.min(100,ms));this.reactions=this.reactions.filter(r=>this.clock-r.start<1600)}
 paint(ctx:CanvasRenderingContext2D,image:CanvasImageSource,size:number,x=0,y=0,pivotX=96,pivotY=96):void {
  const identity=this.identities.get(image)
  if(!identity||!(image instanceof HTMLCanvasElement)){drawPetSprite(ctx,image,size,x,y,pivotX,pivotY);return}
  ctx.save();ctx.translate(x+pivotX,y+pivotY);ctx.scale(size,size);ctx.translate(-pivotX,-pivotY)
  // Hit tests and drag offsets are measured in CSS pixels.
  const matrix=ctx.getTransform()
  if(this.pixelRatio!==1)matrix.preMultiplySelf(new DOMMatrix().scale(1/this.pixelRatio))
  const center=new DOMPoint(image.width/2,image.height/2).matrixTransform(matrix)
  if(ctx.globalCompositeOperation==='source-over'&&ctx.globalAlpha>(this.collectingPanorama ? .015 : .25)&&!this.bodies.some(b=>b.id===identity.id)){
   const body={...identity,image,matrix,inverse:matrix.inverse(),cx:center.x,cy:center.y,flip:matrix.a<0,alpha:ctx.globalAlpha};this.bodies.push(body)
  }
  if(!this.collectingPanorama&&this.drag?.body.id!==identity.id)this.paintBody(ctx,image,identity)
  ctx.restore()
 }
 hit(at:Point):Body|undefined {
  return [...this.bodies].reverse().find(b=>{
   const p=new DOMPoint(at.x,at.y).matrixTransform(b.inverse),x=Math.floor(p.x),y=Math.floor(p.y)
   if(x<0||y<0||x>=b.image.width||y>=b.image.height)return false
   return b.image.getContext('2d')!.getImageData(x,y,1,1).data[3]>40
  })
 }
 touch(at:Point,coast:number,floor:number,stroke=false):string|undefined {
  const body=this.hit(at)
  if(body){
   if(this.clock-(this.reactionsAt.get(body.id)??-Infinity)<180)return body.id
   this.reactionsAt.set(body.id,this.clock);this.add(at,personality(body.name),body.name.length)
   this.announce(`${body.name.replaceAll('-',' ')} ${stroke?'enjoys your stroke':'greets you'}`);return body.id
  }
  if(!stroke&&at.y>=floor){const water=at.x<coast;this.add(at,water?'ripple':'dust',0);this.announce(water?'Ripples spread across the water':'A little cloud of dust rises')}
 }
 private add(at:Point,kind:string,seed:number):void {this.reactions.push({at,kind,seed,start:this.clock});if(this.reactions.length>32)this.reactions.shift()}
 selectFirst():void {const body=this.bodies[0];if(body){this.reactionsAt.set(body.id,this.clock);this.add({x:body.cx,y:body.cy},personality(body.name),body.name.length);this.announce(`${body.name.replaceAll('-',' ')} greets you`)}}
 draw(ctx:CanvasRenderingContext2D,width:number,height:number):void {
  if(this.drag){const {body:b,image,start,at}=this.drag;ctx.save();ctx.translate(at.x-start.x,at.y-start.y);ctx.transform(b.matrix.a,b.matrix.b,b.matrix.c,b.matrix.d,b.matrix.e,b.matrix.f);ctx.drawImage(image,0,0);ctx.restore()}
  for(const r of this.reactions){
   const p=(this.clock-r.start)/1600,color=colors[r.kind]??(r.kind==='ripple'?'#8dd8ef':'#bca38d')
   ctx.save();ctx.globalAlpha=(1-p)**2;ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=1
   if(r.kind==='ripple'||r.kind==='water')for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(r.at.x,r.at.y,(4+p*35)*(1-i*.2),(2+p*10)*(1-i*.2),0,0,Math.PI*2);ctx.stroke()}
   else for(let i=0;i<9;i++){
    const a=i*2.4+r.seed,spread=5+p*(r.kind==='dust'?21:29),x=r.at.x+Math.cos(a)*spread,y=r.at.y+Math.sin(a)*spread*(r.kind==='dust'?.35:1)-p*(r.kind==='dust'?16:21)
    if(r.kind==='light'||r.kind==='ice'||r.kind==='psychic'){ctx.fillRect(Math.round(x)-2,Math.round(y),5,1);ctx.fillRect(Math.round(x),Math.round(y)-2,1,5)}
    else ctx.fillRect(Math.round(x),Math.round(y),r.kind==='fire'?2:3,r.kind==='wind'?1:3)
   }
   ctx.restore()
  }
 }
}
