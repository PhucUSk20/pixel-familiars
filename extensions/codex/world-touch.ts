import {drawPetSprite} from './arena-pet-size'
import {PANORAMA_FIT_SHARE,blendTransform,bodyBounds,easeFocus,panoramaPlacement,type BodyBounds} from './arena-panorama'
import type {DesktopPet} from './desktop-protocol'
import type {WarpBody} from './panorama-warp'
/** Share of a pet's measured frame inside which its authored effects are enlarged exactly with it. */
const PANORAMA_EFFECT_CORE=.6

type Point={x:number;y:number}
type Identity={id:string;name:string}
type Body=Identity&{image:HTMLCanvasElement;matrix:DOMMatrix;inverse:DOMMatrix;cx:number;cy:number;flip:boolean;alpha:number}
type Reaction={at:Point;kind:string;start:number;seed:number}
type Visit={body:Body;image:HTMLCanvasElement;start:number;returning:boolean}
const colors:Record<string,string>={water:'#91ebff',fire:'#ffac69',wind:'#b5ffe2',psychic:'#e7b0ff',light:'#fff2a6',electric:'#aff6ff',ice:'#b6d6ff',leaf:'#b5f4a1',shadow:'#c5a1ff'}
export function personality(name:string):string {
 if(/kyogre|lugia|palkia/.test(name))return 'water'
 if(/groudon|heatran|reshiram|ho-oh|solgaleo|koraidon/.test(name))return 'fire'
 if(/rayquaza|latias|latios|yveltal/.test(name))return 'wind'
 if(/zekrom|miraidon/.test(name))return 'electric'
 if(/kyurem|ice-rider/.test(name))return 'ice'
 if(/xerneas|zygarde|terapagos/.test(name))return 'leaf'
 if(/giratina|lunala|shadow-rider|hoopa/.test(name))return 'shadow'
 if(/arceus|ultra|zacian|zamazenta/.test(name))return 'light'
 return 'psychic'
}
export function desktopMotion(name:string):DesktopPet['motion'] {
 return /groudon|heatran|calyrex|zacian|zamazenta|zygarde|terapagos|koraidon/.test(name)?'walk':/kyogre/.test(name)?'swim':'fly'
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
 private history=new Map<string,{at:number;frames:HTMLCanvasElement[]}>()
 private reactions:Reaction[]=[]
 private visits=new Map<string,Visit>()
 private reactionsAt=new Map<string,number>()
 /** Struck sprites flicker white and shake while the hit fades (0..1). */
 private flashes=new WeakMap<CanvasImageSource,number>()
 private projections=new Map<CanvasImageSource,DOMMatrix>()
 /** Each enlarged pet's scene centre and motion this frame, for authored effects (see panorama-warp). */
 private warpBodies:WarpBody[]=[]
 private departed=new Map<string,{body:Body;image:HTMLCanvasElement}>()
 private returned=new Map<string,{body:Body;image:HTMLCanvasElement}>()
 away=new Set<string>()
 drag?:{body:Body;image:HTMLCanvasElement;start:Point;at:Point}
 startDrag(id:string,at:Point):void {const body=this.bodies.find(b=>b.id===id);if(body)this.drag={body,image:copy(body.image),start:at,at}}
 endDrag():void {if(this.drag)this.drag.image.width=this.drag.image.height=0;this.drag=undefined}
 clock=0
 portal=false
 retire(id:string):void {
  for(const frame of this.history.get(id)?.frames??[])frame.width=frame.height=0
  for(const entry of [this.visits.get(id),this.departed.get(id),this.returned.get(id)])if(entry)entry.image.width=entry.image.height=0
  this.history.delete(id);this.reactionsAt.delete(id);this.visits.delete(id);this.departed.delete(id);this.returned.delete(id)
  this.bodies=this.bodies.filter(b=>b.id!==id)
 }
 constructor(private announce:(text:string)=>void){}
 identify(image:CanvasImageSource,id:string,name=id):void {const previous=this.identities.get(image);if(previous&&previous.name!==name){for(const frame of this.history.get(id)?.frames??[])frame.width=frame.height=0;this.history.delete(id)}this.identities.set(image,{id,name})}
 begin(panorama = false):void {
  if (this.panorama !== panorama) {
   this.panorama = panorama
   this.lineup.clear(); this.reactions = []; this.endDrag()
   for (const visit of this.visits.values()) visit.image.width = visit.image.height = 0
   this.visits.clear()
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
   const airborne=desktopMotion(body.name)==='fly'?height*.045:0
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
   const departed=this.departed.get(id);if(departed)departed.body=projected
   if(this.away.has(id)||this.visits.has(id)||this.drag?.body.id===id)continue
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
  const age=this.clock-(this.reactionsAt.get(identity.id)??-Infinity),f=age<1100?Math.sin(Math.PI*age/1100)*Math.exp(-age/1100):0,kind=personality(identity.name)
  if(f){ctx.translate(image.width/2,image.height/2);ctx.rotate(Math.sin(age*.018)*f*(kind==='fire'?.025:.07));ctx.translate(-image.width/2,-image.height/2-(kind==='fire'?2:8)*f)}
  const hit=this.flashes.get(image)??0
  if(hit)ctx.translate(Math.sin(this.clock*.11)*3.5*hit,Math.cos(this.clock*.13)*1.5*hit)
  ctx.drawImage(image,0,0)
  if(hit&&Math.floor(this.clock/70)%2===0){ctx.save();ctx.globalAlpha*=.75*hit;ctx.filter='brightness(0) invert(1)';ctx.drawImage(image,0,0);ctx.restore()}
 }

 advance(ms:number):void {this.clock+=Math.max(0,Math.min(100,ms));this.reactions=this.reactions.filter(r=>this.clock-r.start<1600);for(const [id,v]of this.visits)if(this.clock-v.start>900){v.image.width=v.image.height=0;this.visits.delete(id)}}
 paint(ctx:CanvasRenderingContext2D,image:CanvasImageSource,size:number,x=0,y=0,pivotX=96,pivotY=96):void {
  const identity=this.identities.get(image)
  if(!identity||!(image instanceof HTMLCanvasElement)){drawPetSprite(ctx,image,size,x,y,pivotX,pivotY);return}
  const fallback=this.returned.get(identity.id);if(fallback&&fallback.image!==image){fallback.image.width=fallback.image.height=0;this.returned.delete(identity.id)}
  ctx.save();ctx.translate(x+pivotX,y+pivotY);ctx.scale(size,size);ctx.translate(-pivotX,-pivotY)
  const matrix=ctx.getTransform(),center=new DOMPoint(image.width/2,image.height/2).matrixTransform(matrix)
  if(ctx.globalCompositeOperation==='source-over'&&ctx.globalAlpha>(this.collectingPanorama ? .015 : .25)&&!this.bodies.some(b=>b.id===identity.id)){
   const body={...identity,image,matrix,inverse:matrix.inverse(),cx:center.x,cy:center.y,flip:matrix.a<0,alpha:ctx.globalAlpha};this.bodies.push(body)
   const history=this.history.get(body.id)??{at:-Infinity,frames:[]}
   if(this.portal&&this.clock-history.at>=150){
    history.at=this.clock
    if(history.frames.length<6)history.frames.push(copy(image))
    else {const frame=history.frames.shift()!,context=frame.getContext('2d')!;context.clearRect(0,0,frame.width,frame.height);context.drawImage(image,0,0);history.frames.push(frame)}
    this.history.set(body.id,history)
   }
  }
  if(!this.collectingPanorama&&!this.away.has(identity.id)&&!this.visits.has(identity.id)&&this.drag?.body.id!==identity.id)this.paintBody(ctx,image,identity)
  ctx.restore()
 }
 hit(at:Point):Body|undefined {
  return [...this.bodies].reverse().find(b=>{
   if(this.away.has(b.id))return false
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
 selectFirst():void {const body=this.bodies.find(b=>!this.away.has(b.id));if(body){this.reactionsAt.set(body.id,this.clock);this.add({x:body.cx,y:body.cy},personality(body.name),body.name.length);this.announce(`${body.name.replaceAll('-',' ')} greets you`)}}
 transfer(id:string):DesktopPet|undefined {
  const b=this.bodies.find(b=>b.id===id);if(!b)return
  const frames=this.history.get(id)?.frames??[b.image],bounds={left:Infinity,top:Infinity,right:0,bottom:0}
  for(const f of frames){const data=f.getContext('2d')!.getImageData(0,0,f.width,f.height).data;for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++)if(data[(y*f.width+x)*4+3]>40){bounds.left=Math.min(bounds.left,x);bounds.top=Math.min(bounds.top,y);bounds.right=Math.max(bounds.right,x+1);bounds.bottom=Math.max(bounds.bottom,y+1)}}
  if(!Number.isFinite(bounds.left))return
  const w=bounds.right-bounds.left,h=bounds.bottom-bounds.top,maskCanvas=document.createElement('canvas');maskCanvas.width=maskCanvas.height=32
  const maskContext=maskCanvas.getContext('2d')!
  const urls=frames.map(f=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d')!.drawImage(f,bounds.left,bounds.top,w,h,0,0,w,h);maskContext.drawImage(c,0,0,32,32);return c.toDataURL('image/png')})
  const mask=maskContext.getImageData(0,0,32,32).data,scale=Math.min(1.5,112/Math.max(w,h))
  return {id:b.id,name:b.name,motion:desktopMotion(b.name),frames:urls,mask:Array.from({length:1024},(_,i)=>mask[i*4+3]>20?'1':'0').join(''),width:Math.max(16,Math.round(w*scale)),height:Math.max(16,Math.round(h*scale)),flip:b.flip}
 }
 setAway(ids:string[]):void {
  const next=new Set(ids)
  for(const id of this.away)if(!next.has(id)){const old=this.departed.get(id);if(old&&!this.bodies.some(b=>b.id===id)){this.returned.set(id,old);this.visits.set(id,{body:old.body,image:copy(old.image),start:this.clock,returning:true})}else if(old)old.image.width=old.image.height=0;this.departed.delete(id)}
  for(const b of this.bodies)if(next.has(b.id)&&!this.away.has(b.id)){const image=copy(b.image);this.departed.set(b.id,{body:b,image})}
  for(const b of this.bodies)if(next.has(b.id)!==this.away.has(b.id))this.visits.set(b.id,{body:b,image:copy(b.image),start:this.clock,returning:!next.has(b.id)})
  this.away=next
 }
 draw(ctx:CanvasRenderingContext2D,width:number,height:number):void {
  for(const {body,image} of this.returned.values()){this.identify(image,body.id,body.name);ctx.save();ctx.transform(body.matrix.a,body.matrix.b,body.matrix.c,body.matrix.d,body.matrix.e,body.matrix.f);this.paint(ctx,image,1);ctx.restore()}
  const portal={x:width-42,y:height-64}
  if(this.portal||this.away.size||this.visits.size||this.drag){
   ctx.save();ctx.strokeStyle='#c6a1ff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(portal.x,portal.y,17+Math.sin(this.clock*.006)*2,29,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#7cceff';ctx.beginPath();ctx.ellipse(portal.x,portal.y,11,25,0,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  if(this.drag){const {body:b,image,start,at}=this.drag;ctx.save();ctx.translate(at.x-start.x,at.y-start.y);ctx.transform(b.matrix.a,b.matrix.b,b.matrix.c,b.matrix.d,b.matrix.e,b.matrix.f);ctx.drawImage(image,0,0);ctx.restore()}
  for(const v of this.visits.values()){
   const f=Math.min(1,(this.clock-v.start)/900),u=v.returning?1-f:f,e=u*u*(3-2*u),b=v.body
   ctx.save();ctx.translate(b.cx+(portal.x-b.cx)*e,b.cy+(portal.y-b.cy)*e-Math.sin(u*Math.PI)*25);ctx.scale((b.flip?-1:1)*Math.hypot(b.matrix.a,b.matrix.b)*(1-e*.8),Math.hypot(b.matrix.c,b.matrix.d)*(1-e*.8));ctx.globalAlpha=1-e*.8;ctx.drawImage(v.image,-v.image.width/2,-v.image.height/2);ctx.restore()
  }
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
