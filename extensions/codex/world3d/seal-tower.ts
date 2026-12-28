import {hex,seeded} from './geometry'
import type {Vec3} from './gl'
import {smooth} from './place'
import {Afterglow} from './afterglow'
import {BASE,COURSE,FALL,RISE,drop,keystone,masonry,point,settles} from './seal-stone'
import {clashBeam,gold,powerOf,resistance,vermilion} from './seal-powers'
import {sigil} from './sigils'
import {CARD,PIPE,TAPER,Vfx,add,mix} from './vfx'
import type {Creature,World} from './world'

const {sin,cos,PI,max,min}=Math
const tau=2*PI
const cream=hex('#fff3d2')
export const marks=['Eclipse','Twin flame','Aurora','Moon garden','Frost crown','Sunfall']
export const colors=['#c799ff','#ff9a66','#5dffcf','#ffafd7','#7edaff','#ffda72'].map(hex)
export const symbols=[CARD.star,CARD.star,CARD.fern,CARD.blossom,CARD.flake,CARD.feather]

// The exact sorted roster is the collection key. The seed only determines its artwork.
export function relic(ids:string[]){
  const team=[...ids].sort(),key=JSON.stringify(team)
  let seed=7
  for(const c of key)seed=(seed*131+c.charCodeAt(0))%2147483647
  const has=(...group:string[])=>group.every(id=>team.includes(id))
  const mark=has('dialga','palkia','giratina')?0:has('kyogre','groudon','rayquaza')?2:
    has('ho-oh','lugia')?3:has('kyogre','groudon')?1:seed%marks.length
  const epithets=['Lotus','Lantern','Serpent','Fox','Oak','Gate','Whale','Dragon','Crane','Lynx','Crown','Harp','Phoenix','Mirror','Hare','Stag']
  const random=seeded(seed||1),n=5+seed%7
  const stars=Array.from({length:n},(_,i)=>{
    const a=tau*i/n,r=3+random()*3
    return [cos(a)*r,sin(a)*r] as const
  })
  return {key,seed,mark,stars,name:marks[mark]+' · '+epithets[Math.floor(seed/11)%epithets.length]}
}

type Cell={pet:Creature;push:number;q:number;at:Vec3;size:number;delay:number}
// Fit rings to the unmodified models. Each arc reserves its body's bounding disc.
function layout(pets:Creature[],scale:number){
  const slots:{at:Vec3;size:number}[]=[]
  let edge=3.7
  for(let first=0;first<pets.length;first+=12){
    const group=pets.slice(first,first+12)
    const sizes=group.map(c=>max(1.45,.53*scale*max(c.stature.w,c.stature.h,c.stature.l))+.38)
    const arc=(r:number,size:number)=>Math.asin(min(1,size/r))
    let r=max(9.65,edge+max(...sizes))
    while(sizes.reduce((n,size)=>n+arc(r,size),0)>PI)r+=.25
    const slack=(tau-2*sizes.reduce((n,size)=>n+arc(r,size),0))/sizes.length
    let a=PI/2-arc(r,sizes[0])+first*.021
    for(const size of sizes){
      a+=arc(r,size)
      slots.push({size,at:point(r*cos(a),10.4+r*sin(a)/.866,4.15)})
      a+=arc(r,size)+slack
    }
    edge=r+max(...sizes)+.45
  }
  return {slots,scale:max(1.37,edge/8.6)}
}
/** The first moment at which it can take the pets: the altar stands, and its light has gone round once. */
const READY=RISE+.5
/** How long the pets stay. */
const HOLD=17

/** The circles of magic hang just above the highest bank around the channel, so that no land cuts them. */
export function ground(w:World){
  let high=-Infinity
  for(let i=0;i<13;i++){const a=i*tau/6,d=i>11?0:i<6?7:4;high=max(high,w.place.surface(keystone[0]+d*cos(a),keystone[2]+d*sin(a)))}
  return high+.25
}
export class SealTower {
  readonly body=masonry()
  readonly vfx=new Vfx()
  /** What lies behind the lights: the night in each opening, and the emblems on it. */
  readonly back=new Vfx()
  cells:Cell[]=[]
  result?:ReturnType<typeof relic>
  private petScale=1
  scale=1.37
  start=0
  end?:'released'|'won'
  ended=0
  constructor(readonly born:number){}
  /** How much of the masonry has risen, and how much has turned to light. */
  stand(w:World):{risen:number;gone:number}{
    if(w.skies.still)return {risen:this.end?0:1,gone:0}
    const up=min(1,(w.time-this.born)/RISE),since=w.time-this.ended
    if(!this.end)return {risen:up,gone:0}
    // Called off, the stones go back the way they came.
    return this.end==='won'?{risen:up,gone:min(1,since/FALL)}:{risen:max(0,up-since/3.4),gone:0}
  }
  finish(w:World,end:'won'|'released'){
    if(this.end)return
    this.end=end;this.ended=w.time
    for(const {pet} of this.cells){
      pet.hold=false;pet.lunge=[0,0,0]
      w.social.suspended.delete(pet.id)
      if(end==='won'&&this.result)w.sealMarks.set(pet.id,this.result.mark)
    }
    if(end==='won'&&this.result){
      w.afterglow=new Afterglow(w.time,this.result,this.cells.map(c=>c.pet.id),this.scale)
      // Nobody fights under the new stars.
      for(const a of w.social.actors.values())a.next=max(a.next,w.social.clock+16000+w.random()*5000)
    }
  }
  private bind(w:World){
    // Let existing journeys, morphs and spells settle before taking the entire roster in one frame.
    if(w.busy||w.clash||w.morph||!w.creatures.length||w.creatures.some(c=>!w.idle(c)||w.social.suspended.has(c.id)))return
    const pets=w.creatures.slice().sort((a,b)=>a.id.localeCompare(b.id))
    this.result=relic(pets.map(c=>c.id))
    this.start=w.time
    this.petScale=w.size
    const {slots,scale}=layout(pets,w.size)
    this.scale=scale
    this.cells=pets.map((pet,i)=>{
      pet.hold=true;w.social.suspended.add(pet.id)
      return {pet,push:0,q:0,...slots[i],delay:i*1.6/pets.length}
    })
  }
  magnification(w:World){
    if(w.skies.still||!this.result)return this.scale
    return 1.37+(this.scale-1.37)*smooth(0,2,w.time-this.start)
  }
  update(w:World){
    if(this.end){
      if(w.time-this.ended>(this.end==='won'?FALL:3.4))w.tower=undefined
      return
    }
    if(this.result&&this.petScale!==w.size){
      this.petScale=w.size
      const {slots,scale}=layout(this.cells.map(c=>c.pet),w.size)
      this.scale=scale
      this.cells.forEach((c,i)=>Object.assign(c,slots[i]))
    }
    if(w.time-this.born>45||w.creatures.some(c=>w.gathering?.invited(c.id)===false&&!c.passage))return this.finish(w,'released')
    if(!this.result&&w.time-this.born>=READY)this.bind(w)
    if(!this.result)return
    if(this.cells.length!==w.creatures.length||this.cells.some(c=>!w.creatures.includes(c.pet)))return this.finish(w,'released')
    const age=w.time-this.start
    if(age>=HOLD)return this.finish(w,'won')
    for(const cell of this.cells){
      const {pet,at,delay}=cell
      const q=cell.q=w.skies.still?1:smooth(.25,2.8,age-delay)*(1-smooth(HOLD-2.2,HOLD,age))
      // Each pet pushes in its own rhythm, and calms down when the seal opens.
      const push=cell.push=w.skies.still?.6:mix([.5+.5*sin(1.9*age-delay*3),0,0],[.35,0,0],smooth(9.5,11.5,age))[0]
      // Tug toward the core, then recoil outwards. Never scale the body to imply motion.
      const pull=w.skies.still?0:(.028-.057*push)*smooth(3,5,age)*(1-smooth(11,14,age))
      const [x,y,z]=mix(at,keystone,pull)
      pet.lunge=mix([0,0,0],[x-pet.position[0],y-pet.position[1]-(pet.centered?0:.52*pet.height),z-pet.position[2]],q)
      pet.lunge[1]+=sin(q*PI)*5
    }
  }
  /** The altar is written on the water before a stone moves, and every stone that finds its place answers with a spark. */
  private rise(t:number,water:number){
    const fx=this.vfx,q=t/RISE,s=1.37,[x,,z]=keystone,floor=(d:number,a:number,h=0):Vec3=>[x+d*cos(a),water+h,z+d*sin(a)]
    if(q>1.25)return
    const fade=1-smooth(1,1.25,q)
    fx.card(floor(0,0),8.6,gold,.9*fade,CARD.circle,{flat:true,spin:t*.16,seed:2,t:smooth(0,.24,q)})
    fx.card(floor(0,0,.3),5.9,vermilion,.75*fade,CARD.circle,{flat:true,spin:-t*.24,seed:7,t:smooth(.08,.32,q)})
    // Light runs in from all sides along the ground, and stands up as a column.
    for(let i=0;i<10;i++){
      const f=min(1,max(0,t*.62-i*.07)),a=i*tau/10+.2;if(!f||f>=1)continue
      fx.pipe(floor(22-18*max(0,f-.22),a),floor(22-18*f,a),.16,i%2?gold:cream,sin(PI*f),PIPE.streak+TAPER,i);fx.card(floor(22-18*f,a,.1),.8,cream,sin(PI*f),CARD.star)
    }
    const column=smooth(.12,.3,q)*(1-smooth(.8,1.15,q))
    fx.pipe([x,water,z],[x,keystone[1]+17,z],3.4,gold,.42*column,PIPE.shaft);fx.pipe([x,water,z],[x,keystone[1]+10,z],1.2,cream,.5*column,PIPE.shaft)
    for(let i=0;i<34;i++){
      const f=(t*.24+i*.618)%1,a=i*2.4+f*3.2,d=(9-5.5*f)*(1+.2*sin(i))
      fx.card(floor(d,a,f*24),.22+.16*(i%3),i%4?gold:cream,column*sin(PI*f),i%5?CARD.glow:CARD.star,{spin:a})
    }
    // Stone by stone the ring closes from the top down both sides.
    const spin=this.vfx.time*.035
    for(let i=0;i<36;i++){
      const f=(t-settles(COURSE.ring+i))/.6;if(f<0||f>1)continue
      const a=PI/2+tau*(i%2?-(i+1)/2:i/2)/36-spin,r=8.68*s
      fx.card(point(r*cos(a),8+r*sin(a),-1.2),1.5*(1-f)+.3,cream,1-f,CARD.star,{spin:a+f});fx.card(point(r*cos(a),8+r*sin(a),-1.2),1.7,gold,.8*(1-f),CARD.glow)
    }
    // The last stone is the seal itself: it wakes, and one ring of light runs out over the Valley.
    const wake=(t-settles(COURSE.core+2))/1.7
    if(wake>0&&wake<1){
      fx.card(keystone,2+16*wake,gold,.85*(1-wake),CARD.ring);fx.card(keystone,7*(1-.3*wake),cream,1-wake,CARD.star,{spin:t*.2})
      for(let i=0;i<2;i++)fx.card(floor(0,0,.1+i*.05),3+30*max(0,wake-i*.12),i?vermilion:gold,.7*(1-wake),CARD.ring,{flat:true})
    }
  }
  draw(w:World){
    const fx=this.vfx,view=w.effects.vfx,still=w.skies.still,t=still?0:w.time,age=w.time-this.start
    for(const v of [this.back,fx]){v.begin(t);v.right=view.right;v.up=view.up;v.eye=view.eye;v.magnify=view.magnify}
    const {risen,gone}=this.stand(w)
    if(!still&&!this.end)this.rise(w.time-this.born,ground(w))
    const f=smooth(.86,1,risen)*(1-smooth(.02,.3,gone))
    if(!f)return
    const scale=this.magnification(w),s=min(scale,BASE),open=this.result&&!this.end?smooth(9.5,12.5,age):this.end?1:0
    // Circles of magic: one on the stone, one behind the ring, and a small one before the seal.
    // Once the seal opens, the great ring is a window on the night, whatever the hour.
    if(open&&!this.end)this.back.card(point(0,8,-2.6),7.9*scale,mix(hex('#6a7cff'),this.result?colors[this.result.mark]:gold,.45),.96*open*f,CARD.night,{seed:3,t:1})
    const top=8-drop(scale)-6.9*s
    fx.card(point(0,top),4.3*s,gold,.38*f,CARD.circle,{flat:true,spin:t*.12,seed:2,t:1})
    fx.card(point(0,8,-3.4),7.5*scale,mix(vermilion,gold,.35+.5*open),.3*f,CARD.circle,{spin:-t*.05,seed:4,t:1})
    fx.card(keystone,3.4*scale,mix(vermilion,gold,open),.34*f,CARD.glow)
    fx.card(point(0,8,.4),(2.1+.5*open)*scale,mix(vermilion,gold,open),(.62-.27*open)*f,CARD.circle,{spin:t*.22,seed:1,t:1})
    for(let i=0;i<4;i++){const side=i%2?1:-1,far=i>1,q:Vec3=point(side*(far?14:11.35)*scale,8+(far?-.6:-2.2)*scale,-.6);fx.pipe(add(q,[0,-3*scale,0]),add(q,[0,3.2*scale,0]),.2*scale,gold,.22*f,PIPE.beam)}
    if(!this.result||this.end)return
    const {mark,stars}=this.result,color=colors[mark],bloom=smooth(10,12.5,age)*f*(1-smooth(HOLD-1,HOLD,age)*.4)
    for(const {pet,size,delay,q,push} of this.cells){
      const [x,y,z]=pet.position,{tone}=powerOf(pet)
      // The pet is asked with its own emblem, not with somebody else's.
      if(age<4.2)fx.card([x,y+.15,z],max(2,pet.radius*1.7),tone,(1-q)*smooth(0,.8,age-delay*.5),CARD.sigil,{flat:true,seed:sigil(pet.id),t:smooth(0,1.2,age-delay*.5)})
      if(!q)continue
      const center:Vec3=[x+pet.lunge[0],y+pet.lunge[1]+(pet.centered?0:.52*pet.height),z+pet.lunge[2]]
      resistance(this.back,fx,center,size,pet,still?0:t+delay,q,push,this.cells.length<=12)
      clashBeam(fx,keystone,center,pet,size,push,q*(1-.85*bloom),t)
    }
    if(!bloom)return
    // The seal opens. The stars of the chart appear one after the other, and lines find their way between them.
    const at=(i:number)=>{const [u,v]=stars[i%stars.length];return point(u,11.46+v,6)},n=stars.length
    for(let i=0;i<n;i++){
      const lit=still?1:smooth(0,.7,age-10.2-i*.16),drawn=still?1:smooth(0,.8,age-11.2-i*.16)
      if(drawn>.02)fx.pipe(at(i),mix(at(i),at(i+2),drawn),.075,color,bloom*.9)
      fx.card(at(i),.68*lit+.5*lit*(1-drawn),cream,bloom,CARD.star,{spin:t*.3+i});fx.card(at(i),1.3*lit,color,.6*bloom,CARD.glow)
    }
    for(let i=0;i<54;i++){
      const a=i*2.4+t*.22,q=(i*.618+t*.095)%1,r=9+q*16
      const where=mark===1?point((i%2?1:-1)*(8+4*cos(a)),q*23-4,5*sin(a)):
        mark===2?point(19*cos(a),10+5*sin(a*3+t),9*sin(a)):
        mark===3||mark===4?point(22*cos(a),23-q*25,8*sin(a)):
        mark===5?point((i%2?1:-1)*r,8+sin(a)*7+q*8,0):
        point(r*cos(a),8+r*sin(a),sin(3*a)*6)
      fx.card(where,.3+i%4*.15,i%4?color:gold,bloom*sin(q*PI),symbols[mark],{spin:a,t:1})
    }
  }
}

/** A pet that has been in the altar carries its own emblem above it, in a thin hoop of the colour of the group. */
export function drawMarks(w:World){
  for(const c of w.creatures){
    const mark=w.sealMarks.get(c.id)
    if(mark===undefined||c.hold||c.veil)continue
    const worn=w.afterglow?.worn(c.id,w)??1
    if(!worn)continue
    const [x,y,z]=c.center,at:Vec3=[x,y+c.height*.56+.75,z],{tone}=powerOf(c)
    w.effects.vfx.card(at,1.3,tone,.4*worn,CARD.glow)
    w.effects.vfx.card(at,.78,mix(tone,[1,1,1],.2),.95*worn,CARD.sigil,{seed:sigil(c.id),t:1})
    w.effects.vfx.card(at,1.02,colors[mark],.55*worn,CARD.sigil,{seed:sigil('cord'),t:1,spin:w.skies.still?0:w.time*.3})
  }
}
