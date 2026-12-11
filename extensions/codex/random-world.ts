import {SocialWorld,WORLD_COLORS,type Position} from './social-world'
import {WorldTouch,desktopMotion,personality as personalityFor} from './world-touch'
type Visitor={id:string;name:string;x:number;y:number;z:number;tx:number;ty:number;until:number;image:HTMLImageElement;sprite:HTMLCanvasElement}
export class RandomWorld {
 readonly social:SocialWorld
 pets:Visitor[]=[]
 private bag:HTMLImageElement[]=[]
 private next=0
 private clock=0
 private index=0
 private visiting=new Set<string>()
 constructor(private images:HTMLImageElement[],private random:()=>number=Math.random){this.social=new SocialWorld(random,220)}
 private pick():HTMLImageElement {
  if(!this.bag.length){this.bag=[...this.images];for(let i=this.bag.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]]}}
  return this.bag.pop()!
 }
 advance(ms:number,away:Set<string>,retire:(id:string)=>void=()=>{}):void {
  const dt=Math.min(50,Math.max(0,ms));this.clock+=dt
  for(const p of this.pets)if(this.visiting.has(p.id)&&!away.has(p.id))p.until=this.clock+45000+this.random()*25000
  this.visiting=new Set(away)
  if(this.clock>=this.next&&this.pets.length<12&&this.images.length){this.next=this.clock+2500+this.random()*3500;let image=this.pick();for(let i=0;i<this.images.length&&this.pets.some(p=>p.image===image);i++)image=this.pick()
   if(!this.pets.some(p=>p.image===image)){const name=image.id.replace('arena-','').replace(/^ray$/,'mega-rayquaza').replace(/^groudon$/,'primal-groudon').replace(/^kyogre$/,'primal-kyogre'),sprite=document.createElement('canvas');sprite.width=sprite.height=128
    const x=30+this.random()*260,y=30+this.random()*260;this.pets.push({id:`random-${++this.index}`,name,x,y,z:desktopMotion(name)==='fly'?28:0,tx:x,ty:y,until:this.clock+45000+this.random()*25000,image,sprite})}
  }
  this.pets=this.pets.filter(p=>{if(away.has(p.id)||p.until>this.clock)return true;retire(p.id);p.sprite.width=p.sprite.height=0;return false})
  for(const p of this.pets){if(away.has(p.id))continue;const brain=this.social.actors.get(p.id)
   if(brain?.state==='roam'||!brain){const dx=p.tx-p.x,dy=p.ty-p.y,d=Math.hypot(dx,dy);if(d<4){p.tx=20+this.random()*280;p.ty=20+this.random()*280}else{const step=Math.min(d,dt*.018);p.x+=dx/d*step;p.y+=dy/d*step}}
  }
  this.social.sync(this.pets.filter(p=>!away.has(p.id)).map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,z:p.z,radius:9})));this.social.advance(dt)
 }
 project(p:Position,width:number):{x:number;y:number}{return{x:width/2+(p.x-p.y)*Math.min(1,width/640),y:100+(p.x+p.y)*.38-p.z}}
 draw(ctx:CanvasRenderingContext2D,width:number,touch:WorldTouch,size:number):void {
  ctx.fillStyle='#101b22';ctx.fillRect(0,0,width,384)
  const corners=[{x:0,y:0,z:0},{x:320,y:0,z:0},{x:320,y:320,z:0},{x:0,y:320,z:0}].map(p=>this.project(p,width))
  ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle='#293b38';ctx.fill();ctx.strokeStyle='#45685b';ctx.stroke()
  for(let i=0;i<=320;i+=40)for(const swap of [false,true]){const a=this.project({x:swap?0:i,y:swap?i:0,z:0},width),b=this.project({x:swap?320:i,y:swap?i:320,z:0},width);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='#345047';ctx.stroke()}
  const sorted=[...this.pets].sort((a,b)=>a.x+a.y-b.x-b.y)
  for(const p of sorted){if(touch.away.has(p.id))continue;const brain=this.social.actors.get(p.id),foot=this.project({...p,z:0},width),at=this.project(p,width),columns=Math.max(1,Math.floor(p.image.naturalWidth/128)),count=columns*Math.max(1,Math.floor(p.image.naturalHeight/128)),frame=Math.floor(this.clock/70)%count,c=p.sprite.getContext('2d')!;c.clearRect(0,0,128,128);c.drawImage(p.image,frame%columns*128,Math.floor(frame/columns)*128,128,128,0,0,128,128)
   ctx.save();ctx.globalAlpha=.28;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(foot.x,foot.y,18*size,6*size,0,0,Math.PI*2);ctx.fill();ctx.restore()
   touch.identify(p.sprite,p.id,p.name);ctx.save();ctx.translate(at.x,at.y-42-(brain?.reaction??0)*Math.sin(this.clock*.02)*6);const facing=brain?.state!=='roam'&&brain?.target?brain.facing:Math.atan2(p.ty-p.y,p.tx-p.x);ctx.scale(Math.cos(facing)<0?-1:1,1);touch.paint(ctx,p.sprite,size*.7,-64,-64,64,64);ctx.restore()
   if(brain?.state==='charge'){ctx.strokeStyle=WORLD_COLORS[personalityFor(p.name)]??'#fff';ctx.beginPath();ctx.arc(at.x,at.y-40,9+Math.sin(this.clock*.03)*3,0,Math.PI*2);ctx.stroke()}
  }
  for(const s of this.social.spells){const at=this.project({...s,z:s.z+42},width);ctx.fillStyle=ctx.strokeStyle=WORLD_COLORS[s.kind]??'#fff';if(s.pattern==='wave'){ctx.beginPath();ctx.ellipse(at.x,at.y,12,8,0,0,Math.PI*2);ctx.stroke()}else if(s.pattern==='bolt'){const from=this.project({...s.from,z:s.from.z+42},width);ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(at.x,at.y);ctx.stroke()}else ctx.fillRect(Math.round(at.x)-4,Math.round(at.y)-4,8,8);ctx.fillStyle='#fff';ctx.fillRect(Math.round(at.x)-1,Math.round(at.y)-1,3,3)}
  for(const b of this.social.bursts){const at=this.project({...b,z:b.z+42},width),f=b.age/1000;ctx.save();ctx.globalAlpha=1-f;ctx.strokeStyle=WORLD_COLORS[b.kind]??'#fff';ctx.beginPath();ctx.ellipse(at.x,at.y,4+f*24,3+f*14,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
 }
}
