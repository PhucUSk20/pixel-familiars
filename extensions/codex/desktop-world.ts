import {DESKTOP_LIMIT,type DesktopPet} from './desktop-protocol'
import {SocialWorld} from './social-world'
export type Rect={x:number;y:number;width:number;height:number}
export type Display={id:number;bounds:Rect;workArea:Rect}
export type Roamer=DesktopPet&{x:number;y:number;direction:number;age:number;phase:number;home:number;dragging:boolean}
export function contains(r:Rect,p:{x:number;y:number}):boolean{return p.x>=r.x&&p.y>=r.y&&p.x<r.x+r.width&&p.y<r.y+r.height}
export function portalRect(display:Display):Rect{return{x:display.workArea.x+display.workArea.width-88,y:display.workArea.y+display.workArea.height-102,width:76,height:90}}
export function petHit(pet:Roamer,point:{x:number;y:number}):boolean {
 if(pet.age<1500||!contains(pet,point))return false
 let x=Math.min(31,Math.floor((point.x-pet.x)/pet.width*32));const y=Math.min(31,Math.floor((point.y-pet.y)/pet.height*32))
 if(pet.flip!==(pet.direction<0))x=31-x
 return pet.mask[y*32+x]==='1'
}
export class DesktopWorld {
 pets:Roamer[]=[]
 readonly social=new SocialWorld(Math.random,1200)
 constructor(public displays:Display[]){}
 add(pet:DesktopPet):void {
  if(this.pets.some(p=>p.id===pet.id))return
  if(this.pets.length>=DESKTOP_LIMIT)throw new Error('All desktop pet slots are occupied.')
  const display=this.displays[0];if(!display)throw new Error('No display is available.')
  const portal=portalRect(display)
  this.pets.push({...pet,x:Math.max(display.workArea.x,Math.min(display.workArea.x+display.workArea.width-pet.width,portal.x+portal.width/2-pet.width/2)),y:portal.y+portal.height-pet.height,direction:-1,age:0,phase:this.pets.length*1.7,home:display.id,dragging:false})
 }
 resize(displays:Display[]):void {
  this.displays=displays
  for(const pet of this.pets)if(!displays.some(d=>contains(d.workArea,{x:pet.x+pet.width/2,y:pet.y+pet.height/2}))){const d=displays.find(d=>d.id===pet.home)??displays[0];if(d){pet.home=d.id;pet.x=d.workArea.x+20;pet.y=d.workArea.y+d.workArea.height-pet.height-8}}
 }
 advance(ms:number):void {
  const dt=Math.max(0,Math.min(ms,100));for(const pet of this.pets){
   pet.age+=dt;if(pet.dragging||pet.age<900)continue
   const d=this.displays.find(d=>contains(d.bounds,{x:pet.x+pet.width/2,y:pet.y+pet.height/2}))??this.displays.find(d=>d.id===pet.home)??this.displays[0];if(!d)continue
   const b=d.workArea;pet.home=d.id
   const brain=this.social.actors.get(pet.id),friend=brain?.target?this.pets.find(p=>p.id===brain.target):undefined
   if(friend&&(brain?.state==='greet'||brain?.state==='play')&&Math.abs(friend.x-pet.x)>pet.width*.5)pet.direction=friend.x>pet.x?1:-1
   const speed=pet.motion==='walk'?30:pet.motion==='swim'?42:52
   pet.x+=pet.direction*speed*dt/1000
   if(pet.direction<0?pet.x<b.x:pet.x+pet.width>b.x+b.width){
    const edge=pet.direction<0?b.x:b.x+b.width,neighbor=this.displays.find(other=>other.id!==d.id&&Math.abs((pet.direction<0?other.workArea.x+other.workArea.width:other.workArea.x)-edge)<3&&Math.min(b.y+b.height,other.workArea.y+other.workArea.height)>Math.max(b.y,other.workArea.y))
    if(neighbor){pet.home=neighbor.id;pet.x=pet.direction<0?neighbor.workArea.x+neighbor.workArea.width-pet.width-1:neighbor.workArea.x+1}
    else {pet.direction*=-1;pet.x=Math.max(b.x,Math.min(b.x+b.width-pet.width,pet.x))}
   }
   const home=this.displays.find(display=>display.id===pet.home)??d,area=home.workArea
   const baseline=pet.motion==='fly'?area.y+30+(1+Math.sin(pet.age*.00016+pet.phase))*.5*Math.min(100,area.height*.2):area.y+area.height-pet.height-6
   const targetY=baseline+Math.sin(pet.age*(pet.motion==='walk'?.012:.004)+pet.phase)*(pet.motion==='walk'?2:8)
   pet.y+=(targetY-pet.y)*(1-Math.exp(-dt/300))
   pet.y=Math.max(area.y,Math.min(area.y+area.height-pet.height,pet.y))
  }
  this.social.suspended=new Set(this.pets.filter(p=>p.dragging).map(p=>p.id));this.social.sync(this.pets.filter(p=>p.age>=1500).map(p=>({id:p.id,name:p.name,x:p.x+p.width/2,y:p.y+p.height/2,radius:Math.min(p.width,p.height)*.25})));this.social.advance(dt)
 }
 drag(id:string,point:{x:number;y:number}):void {const p=this.pets.find(p=>p.id===id);if(p){p.dragging=true;p.x=point.x-p.width/2;p.y=point.y-p.height/2}}
 drop(id:string):boolean {
  const pet=this.pets.find(p=>p.id===id);if(!pet)return false
  pet.dragging=false
  if(this.displays.some(d=>contains(portalRect(d),{x:pet.x+pet.width/2,y:pet.y+pet.height/2}))){this.remove(id);return true}
  const d=this.displays.find(d=>contains(d.bounds,{x:pet.x+pet.width/2,y:pet.y+pet.height/2}));if(d)pet.home=d.id
  this.resize(this.displays);return false
 }
 remove(id:string):void {this.pets=this.pets.filter(p=>p.id!==id)}
}
