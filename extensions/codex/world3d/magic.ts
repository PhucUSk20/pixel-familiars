import type {Vec3} from './gl'
import {ADVENT,BORN,adventOf} from './advents'
import {CARD,PIPE,Vfx,add,mix} from './vfx'
import type {Call} from './bell'
import type {Creature,World} from './world'

const {sin,cos,PI,min,max,hypot,exp,atan2}=Math
const clamp=(v:number)=>max(0,min(1,v)),ramp=(v:number,a:number,b:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const fract=(v:number)=>v-Math.floor(v),roll=(i:number)=>fract(sin(i*91.7+3.1)*43758.5453)
const GOLD:Vec3=[1,.84,.46],BLUE:Vec3=[.5,.86,1],WHITE:Vec3=[1,1,1]
/** The bell waits this long for a legend. Then the circles break without one, so the news of a finished task is never late. */
export const LATEST=9
/** How long the wave needs to cross the island, in seconds. */
const WAVE=2.6
/** The circles in the sky, from the altar up: height and size in parts of the altar's own size, and which way they turn. */
const STACK:[height:number,size:number,turn:number][]=[[.35,1.5,.5],[1.5,2.6,-.32],[2.7,1.7,.6],[3.9,3.9,-.2],[5.2,2.3,.44],[6.7,5.2,-.14],[8.3,3.1,.3],[10,6.6,-.1],[12,4,.22]]
/** Circles that stand around the altar and look at it, and small ones that open here and there in the sky. */
const GUARDS=8,STRAYS=16

/** The circles of magic above the altar. They sleep as one quiet seal. When something is called, they open one within the other up into the sky and around the mountain;
    the legend appears in the middle of them, and the wave of its birth runs over the land and strikes the bell. */
export class Magic{
  readonly vfx=new Vfx()
  /** How far the circles are open, 0..1, and how fast they turn. */
  open=0
  /** Turns of the whole, which speeds up and never jumps. */
  private spin=0
  private rush=0
  get turned(){return this.spin}
  private tone:Vec3=[...GOLD]
  private accent:Vec3=[...WHITE]
  /** Seconds since the wave began, or -1. */
  wave=-1
  private struck=true
  /** Tasks whose stroke of the bell is still to come, and since when. */
  private owed=0
  private since=0
  private born=new WeakSet<object>()
  /** A prompt only lets the lowest circles light up for a moment. */
  private hint=0
  /** Tasks and prayers: what the wave tells the bell. */
  private calls:Call[]=[]
  /** Where a legend is born: the middle of the circles, high enough that it does not touch the altar. */
  cradle(world:World,pet:Creature):Vec3|undefined{
    const at=world.place.temple
    return at&&[at.x,at.top+1.5*at.size+pet.height*.5+.4,at.z]
  }
  /** Something happened outside. A finished task calls a legend; a prompt only wakes the seal. */
  tell(world:World,call:Call){
    if(!world.place.temple)return
    if(call==='asked'){this.hint=1;return}
    if(!this.owed)this.since=world.time
    this.owed++;this.calls.push(call)
    if(call==='done')world.prayer.invoke(world)
  }
  /** The wave runs out from the altar. */
  burst(world:World){this.wave=0;this.struck=false;this.owed=0;void world}
  update(world:World,dt:number){
    const {vfx}=this,{stage}=world.effects,at=world.place.temple,{time}=world
    vfx.begin(time);vfx.right=stage.vfx.right;vfx.up=stage.vfx.up;vfx.eye=stage.vfx.eye;vfx.magnify=stage.vfx.magnify
    if(!at)return
    const pet=world.creatures.find(c=>c.passage?.advent&&!c.passage.out),t=pet?.passage!.t??-1,called=world.gathering?.called,form=pet?.species.name??called?.forms[0]
    if(pet&&t>=BORN&&!this.born.has(pet.passage!)){this.born.add(pet.passage!);this.burst(world)}
    if(this.owed&&time-this.since>LATEST&&!(pet&&t<BORN))this.burst(world)
    const busy=world.prayer.busy||this.owed>0,goal=pet?1-ramp(t,BORN+.9,ADVENT-.4):busy?.82:0
    this.open+=max(-dt*.7,min(dt*.62,goal-this.open));this.hint=max(0,this.hint-dt*.34)
    this.rush+=((pet?t<BORN?.6+3.2*ramp(t,1,BORN):1.2:busy?.75:.12)-this.rush)*(1-exp(-dt*2));this.spin+=dt*this.rush*(world.skies.still?.3:1)
    const ease=1-exp(-dt*2.4),a=form?adventOf(form):undefined,want=a?.color??(this.hint>0&&!busy?BLUE:GOLD),wish=a?.accent??WHITE
    this.tone=mix(this.tone,want,ease);this.accent=mix(this.accent,min(...wish)>.7?mix(want,WHITE,.45):wish,ease)
    this.draw(world,t)
    if(this.wave>=0)this.shock(world,dt)
  }
  private draw(world:World,t:number){
    const {vfx,tone,accent,spin,open:q}=this,{time}=world,at=world.place.temple!,s=at.size,k=at.peak,base:Vec3=[at.x,at.top+.05,at.z],up=(h:number):Vec3=>[at.x,at.top+h*s,at.z]
    // After the birth they are thrown outwards and fade.
    const past=t>=0?clamp((t-BORN)/1.5):0,big=1+.7*past,light=1-past*.75,early=t<BORN?1:max(0,1-(t-BORN)/.5)
    // The quiet seal: always there, one above the slab and one around the floor.
    const calm=.5+.12*sin(time*.8)+.5*this.hint
    vfx.card(base,at.wide*1.22,mix(GOLD,tone,.7),min(1,calm*.8+.4*q),CARD.circle,{flat:true,spin:time*.09+spin*.2,t:1,seed:1})
    for(const [i,tilt] of [.34,-.42].entries())vfx.card(up(1.3),(.78-.24*i)*s,mix(GOLD,tone,.7),min(1,calm*.75)*(1-q),CARD.circle,{normal:[sin(time*.3+i*2)*tilt,1,cos(time*.3+i*2)*tilt],spin:(i?-1:1)*time*.3,t:1,seed:2+i})
    vfx.card(up(1.3),.7*s,tone,.3*calm*(1-q),CARD.glow)
    if(q<.01)return
    // One within the other, up into the sky. Each is written while the one below it already turns.
    for(const [i,[h,size,turn]] of STACK.entries()){
      const w=ramp(q,i*.075,i*.075+.34)
      if(w<=0)continue
      const lean=.05+.03*(i%3),n:Vec3=[sin(time*.21+i*1.9)*lean,1,cos(time*.21+i*1.9)*lean],over=1+.12*sin(w*PI)
      vfx.card(up(h+.35*(1-w)),size*s*over*big,i%3===1?accent:tone,.92*light*min(1,w*1.6),CARD.circle,{normal:n,spin:spin*turn+i,t:w,seed:i})
      if(i%2)vfx.card(up(h),size*s*1.1*big,tone,.1*w*light,CARD.glow,{normal:n})
    }
    // Great circles lie around the mountain like rings around a planet.
    for(let i=0;i<3;i++){const w=ramp(q,.12+.16*i,.5+.16*i),y=at.top-k.high*(.22+.3*i);if(w>0)vfx.card([at.x,y,at.z],(k.wide+1.1+1.25*i)*(.7+.3*w)*big,i%2?accent:tone,.62*w*light,CARD.circle,{flat:true,spin:spin*(i%2?-.16:.13),t:w,seed:4+i*3})}
    // Others stand around the altar and look at it.
    for(let i=0;i<GUARDS;i++){
      const w=ramp(q,.3+.055*i,.62+.045*i);if(w<=0)continue
      const a=i/GUARDS*PI*2+spin*.13,r=(k.flat+(1.75+.7*(i%2))*s)*(1+.25*past),h=(1.05+1.5*(i%2)+.12*sin(time*.9+i))*s,p:Vec3=[at.x+cos(a)*r,at.top+h,at.z+sin(a)*r]
      vfx.card(p,(i%2?.72:1.05)*s*w,i%2?accent:tone,.85*w*light,CARD.circle,{normal:[cos(a),i%2?-.25:.15,sin(a)],spin:spin*(i%2?-.6:.5),t:w,seed:i+3})
      // From each of them a thread of light runs to the middle.
      if(t>.8&&t<BORN+.1)vfx.pipe(p,mix(p,up(1.5),ramp(t,.8+.12*i,1.8+.12*i)),.028*s,i%2?accent:tone,.8*(1-ramp(t,BORN-.1,BORN+.1)),PIPE.beam,i)
    }
    // Small ones open and close all over the sky above.
    for(let i=0;i<STRAYS;i++){
      const v=time/(1.7+1.4*roll(i))+roll(i+30),turn=Math.floor(v),u=v-turn,a=roll(i*3+turn)*PI*2,r=(1.6+7.4*roll(i*5+turn))*s,p:Vec3=[at.x+cos(a)*r,at.top+(1.6+10.5*roll(i*7+turn))*s,at.z+sin(a)*r],w=sin(min(1,u*1.05)*PI)*ramp(q,.4,.9)*light
      if(w>.03)vfx.card(p,(.28+.95*roll(i*11+turn)**2)*s*(.7+.3*w),i%3?tone:accent,.85*w,CARD.circle,{...(i%2?{normal:[cos(a),.7*roll(i+turn)-.2,sin(a)] as Vec3}:{}),spin:(i%2?1:-1)*spin*.7+i,t:min(1,u*2.6),seed:i+turn})
    }
    // A pillar of light holds them together, and sparks are drawn in from everywhere.
    vfx.pipe(up(.45),up(14),(.34+.5*max(0,past?1-past:ramp(t,1.6,BORN)))*s,tone,.2*q*light*early,PIPE.shaft+.1);vfx.pipe(up(13),up(.4),.1*s,WHITE,.22*q*light*early,PIPE.shaft+.1,3)
    if(t<BORN)for(let i=0;i<16;i++){const u=fract(time*(.4+.25*roll(i))+roll(i+60)),a=i*2.4+u*2.2,r=(1-u)**1.4*6.5*s,p=(v:number,b:number):Vec3=>[at.x+cos(b)*v,at.top+(1.5+(1-u)*(roll(i+9)*5-1.2))*s,at.z+sin(b)*v];vfx.pipe(p(r,a),p(r*.86,a+.16),.045*s,i%3?tone:accent,.85*sin(u*PI)*q,PIPE.streak,i)}
    world.effects.light??={at:up(1.6),radius:9*s,color:tone.map(v=>v*(.35+.5*q)) as Vec3}
  }
  /** The wave of the birth: over the ground, through the air, and at last into the bell. */
  private shock(world:World,dt:number){
    const {vfx,tone,accent}=this,at=world.place.temple!,s=at.size,{place,random}=world,reach=place.radius+hypot(at.x,at.z),t=this.wave+=dt,heart:Vec3=[at.x,at.top+1.6*s,at.z],[bx,by,bz]=at.bell
    const u=clamp(t/WAVE),front=(late:number)=>reach*(1-(1-clamp((t-late)/WAVE))**2.2)
    if(u<1){
      const fade=(1-u)**1.2
      for(let i=0;i<3;i++){const r=front(i*.13);if(r>.1)vfx.card([at.x,at.top-.4*s-.5*i,at.z],r,i===1?accent:tone,fade*(1-.22*i),CARD.ring,{flat:true})}
      // Low over the land it whirls up dust and light.
      const r=front(0),n=26;for(let i=0;i<n;i++){const a=i/n*PI*2+.4*sin(i*7),x=at.x+cos(a)*r,z=at.z+sin(a)*r;if(hypot(x,z)>place.radius*1.02)continue;const y=place.surface(x,z);vfx.card([x,y+.4,z],(.7+1.1*roll(i))*(1+u),mix(tone,WHITE,.5),.55*fade,CARD.mist,{seed:i,wide:1.5});vfx.pipe([x,y+.05,z],[x,y+(.6+1.1*roll(i+4))*fade,z],.1,i%3?tone:accent,.7*fade,PIPE.streak,i)}
      if(t<.9){const e=t/.9;vfx.card(heart,(1.6+6.5*e)*s,WHITE,(1-e)**2,CARD.star,{spin:1.3});vfx.card(heart,(2+7*e)*s,tone,.9*(1-e)**2,CARD.glow);for(let i=0;i<3;i++){const g=clamp(e*1.4-i*.18);if(g>0&&g<1)vfx.card(heart,(1+7*g)*s,i%2?accent:tone,(1-g)**1.3,CARD.circle,{spin:this.spin*.5*(i%2?1:-1)+i,t:1,seed:7+i})}}
      if(t<.12)for(let i=0;i<9;i++){const a=random()*PI*2,v=(3+random()*5)*s;world.effects.stage.spark(heart,[cos(a)*v,random()*v*.6,sin(a)*v],i%2?tone:accent,.16*s,1.3,-3)}
    }
    // The bell stands close by, so it is hit almost at once.
    if(!this.struck&&t>.22){
      this.struck=true
      const calls=this.calls.splice(0);for(const c of calls.length?calls:['called' as Call])world.bell.ring(c)
      for(let i=0;i<14;i++){const a=atan2(bz-at.z,bx-at.x)+(random()-.5)*1.5,v=2+random()*3;world.effects.stage.spark([bx,by-.7*s,bz],[cos(a)*v,(random()-.2)*2.4,sin(a)*v],i%2?tone:GOLD,.12,1.2,-2)}
    }
    if(!this.struck||t<.9)vfx.card(add([bx,by,bz],[0,1,0],-.7*s),(.6+2.2*clamp((t-.2)/.7))*s,accent,t>.2?(1-clamp((t-.2)/.7))**1.5:0,CARD.ring)
    if(t>WAVE+.2)this.wave=-1
  }
}
