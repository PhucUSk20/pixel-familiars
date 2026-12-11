import {petHit} from '../extensions/codex/desktop-world'
import {WORLD_COLORS} from '../extensions/codex/social-world'
import {personality} from '../extensions/codex/world-touch'
const bridge=window.petDesktop,canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),portal=document.querySelector('#portal'),assets=new Map()
let current,dragging,heldPet,lastStroke=0
function loadAsset(data){
 assets.set(data.id,data.frames.map(src=>{const image=new Image();image.src=src;return image}))
}
function paint(scene){
 if(!scene?.display)return;current=scene
 const b=scene.display.bounds,dpr=devicePixelRatio||1
 if(canvas.width!==Math.round(b.width*dpr))canvas.width=Math.round(b.width*dpr)
 if(canvas.height!==Math.round(b.height*dpr))canvas.height=Math.round(b.height*dpr)
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,b.width,b.height);ctx.imageSmoothingEnabled=false
 const p=scene.portals.find(p=>p.x>=b.x&&p.x<b.x+b.width&&p.y>=b.y&&p.y<b.y+b.height)
 portal.hidden=!p||!scene.pets.length
 if(p){portal.style.left=`${p.x-b.x}px`;portal.style.top=`${p.y-b.y}px`}
 for(const pet of scene.pets){
  const frames=assets.get(pet.id),image=frames?.[Math.floor(pet.age/150)%frames.length];if(!image?.complete||!image.naturalWidth)continue
  const entry=Math.max(0,Math.min(1,(pet.age-900)/600)),scale=.2+.8*entry
  ctx.save();ctx.translate(pet.x-b.x+pet.width/2,pet.y-b.y+pet.height/2);ctx.scale((pet.flip!==(pet.direction<0)?-1:1)*scale,scale);ctx.globalAlpha=entry
  ctx.drawImage(image,-pet.width/2,-pet.height/2,pet.width,pet.height);ctx.restore()
  if(pet.reaction>0||pet.socialState==='charge'){ctx.save();ctx.globalAlpha=pet.socialState==='charge'?.8:pet.reaction;ctx.strokeStyle=WORLD_COLORS[personality(pet.name)];ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(pet.x-b.x+pet.width/2,pet.y-b.y+pet.height/2,pet.width*.55,pet.height*.55,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
  if(pet.socialState==='greet'||pet.socialState==='play'){ctx.fillStyle='#e8f6ff';ctx.font='12px system-ui';ctx.fillText(pet.socialState==='play'?'♪':'♥',pet.x-b.x+pet.width/2,pet.y-b.y-7)}
 }
 for(const spell of scene.spells??[]){ctx.fillStyle=ctx.strokeStyle=WORLD_COLORS[spell.kind]??'#fff';if(spell.pattern==='wave'){ctx.beginPath();ctx.arc(spell.x-b.x,spell.y-b.y,12,0,Math.PI*2);ctx.stroke()}else if(spell.pattern==='bolt'){ctx.beginPath();ctx.moveTo(spell.from.x-b.x,spell.from.y-b.y);ctx.lineTo(spell.x-b.x,spell.y-b.y);ctx.stroke()}else ctx.fillRect(spell.x-b.x-4,spell.y-b.y-4,8,8)}
 for(const burst of scene.bursts??[]){ctx.save();ctx.globalAlpha=1-burst.age/1000;ctx.strokeStyle=WORLD_COLORS[burst.kind]??'#fff';ctx.beginPath();ctx.arc(burst.x-b.x,burst.y-b.y,4+burst.age*.025,0,Math.PI*2);ctx.stroke();ctx.restore()}
 canvas.dataset.petCount=String(scene.pets.length)
}
function hit(event){
 if(!current)return
 const point={x:event.clientX+current.display.bounds.x,y:event.clientY+current.display.bounds.y}
 return [...current.pets].reverse().find(p=>petHit(p,point))
}
canvas.addEventListener('pointerdown',event=>{if(event.button!==0)return;const pet=hit(event);if(!pet)return;heldPet=pet.id;bridge.touch(pet.id);dragging=event.pointerId;canvas.setPointerCapture(event.pointerId);bridge.dragStart(pet.id);canvas.style.cursor='grabbing'})
canvas.addEventListener('pointermove',()=>{if(heldPet&&performance.now()-lastStroke>200){lastStroke=performance.now();bridge.touch(heldPet)}})
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{if(dragging===event.pointerId){dragging=undefined;heldPet=undefined;bridge.dragEnd();canvas.style.cursor='grab'}})
window.addEventListener('blur',()=>{if(dragging!==undefined){dragging=undefined;heldPet=undefined;bridge.dragEnd();canvas.style.cursor='grab'}})
portal.addEventListener('click',()=>bridge.returnAll())
document.addEventListener('keydown',event=>{if(event.key==='Escape'){bridge.returnAll();event.preventDefault()}})
document.querySelector('#quit').addEventListener('click',()=>bridge.close())
bridge.onAsset(loadAsset);bridge.onScene(paint)
bridge.init().then(initial=>{initial?.assets.forEach(loadAsset);paint(initial)}).catch(()=>{portal.hidden=false;portal.textContent='Close desktop';portal.onclick=()=>bridge.close()})
