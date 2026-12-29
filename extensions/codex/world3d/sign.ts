import type {Color} from './geometry'
import type {SignKind} from './choices'
import type {Vec3} from './gl'
import {LEVEL,smooth} from './place'
import {powerOf} from './seal-powers'
import {scaleOf} from './effects'
import {BALL,CARD,PIPE,TAPER,add,mix} from './vfx'
import {GOLD,TAU,WHITE,Wonder,bell,clamp,fract,roll,span,type Mood} from './wonder'
import type {Creature,World} from './world'

const {sin,cos,min,max,hypot,floor,abs}=Math
/** What a sign may bring with it when it goes. */
export type Sequel={kind:'ruin';name:'gate'|'court'|'tomb'|'stars'|'tree'}|{kind:'disaster';name:'space'|'mirror'|'genesis'}|{kind:'ancient'}
type Act=readonly [number,string]
type Soul={from:Vec3;to:Vec3;t:number;life:number;tone:Vec3;pet?:string;rest:number;seed:number}
const NUMBER:Record<SignKind,number>={souls:1,bloodmoon:2,totality:3,twins:4,nine:5,rent:6,lastday:7}
const STORIES:Record<SignKind,readonly Act[]>={
  souls:[[0,'omen'],[4,'rain'],[44,'home'],[54,'fade'],[61,'']],
  bloodmoon:[[0,'omen'],[4,'rise'],[13,'hunt'],[56,'fade'],[64,'']],
  totality:[[0,'omen'],[3,'bite'],[21,'total'],[41,'free'],[55,'fade'],[61,'']],
  twins:[[0,'omen'],[4,'first'],[13,'second'],[24,'tide'],[55,'fade'],[62,'']],
  nine:[[0,'omen'],[4,'wander'],[26,'line'],[32,'ray'],[56,'fade'],[64,'']],
  rent:[[0,'omen'],[4,'crack'],[11,'open'],[46,'close'],[55,'fade'],[61,'']],
  lastday:[[0,'omen'],[4,'burn'],[16,'fall'],[34,'stand'],[50,'break'],[58,'dawn'],[74,'fade'],[82,'']],
}
/** The light of each: the horizon, the height, the clouds, the air, the sun, and how much it is like night. */
const LIGHT:Record<SignKind,[Color,Color,Color,Color,Color,number]>={
  souls:[[.16,.24,.5],[.03,.05,.17],[.2,.3,.56],[.3,.38,.66],[.42,.5,.78],.86],
  bloodmoon:[[.42,.07,.07],[.07,.012,.035],[.36,.08,.09],[.52,.24,.27],[.86,.3,.22],.78],
  totality:[[.62,.34,.24],[.03,.04,.1],[.24,.2,.28],[.28,.32,.48],[.3,.36,.55],.9],
  twins:[[.26,.36,.68],[.05,.08,.24],[.36,.46,.76],[.42,.5,.78],[.66,.74,.98],.72],
  nine:[[.26,.16,.46],[.03,.025,.11],[.32,.22,.5],[.44,.36,.6],[.86,.7,.6],.8],
  rent:[[.34,.22,.52],[.09,.06,.22],[.42,.3,.6],[.5,.42,.68],[.74,.6,.9],.6],
  lastday:[[.6,.16,.05],[.1,.02,.025],[.5,.14,.07],[.6,.33,.27],[1,.42,.2],.66],
}
const SOUL:Vec3[]=[[.62,.9,1],[.55,1,.92],[.82,.74,1],[1,.95,.8]],RED:Vec3=[1,.22,.12],FIRE:Vec3=[1,.5,.16],ROSE:Vec3=[.86,.5,1],SILVER:Vec3=[.94,.95,1],AZURE:Vec3=[.42,.7,1]
/** The colours of the nine worlds, from the sun outwards. */
const WORLDS:Vec3[]=[[.7,.66,.62],[1,.84,.55],[.35,.66,1],[1,.45,.26],[1,.78,.5],[1,.88,.6],[.6,.95,.95],[.35,.5,1],[.85,.72,.66]]
const LAKE:Vec3=[0,LEVEL+.12,0]

/** A sign in the sky, so rare that somebody may wait for days to see it. It changes the light of the whole Valley, the legends answer it, and it may bring something else with it. */
export class Sign extends Wonder{
  protected story:readonly Act[]
  /** Where it stands in the picture, how large the picture lets it be, and one more number of its story, for the sky. */
  readonly place:[number,number,number,number]=[.5,.82,1,0]
  private fallen:Soul[]=[]
  private next=0
  private struck:Vec3[]=[]
  /** Set while the light of day comes back in the end. */
  private dawn=0
  constructor(readonly kind:SignKind,_world?:World){super();this.story=STORIES[kind]}
  /** Under the red moon they fight all the more. */
  get active(){return this.kind!=='bloodmoon'&&super.active}
  get dread(){return this.kind==='lastday'&&this.t>6&&this.t<52||this.kind==='rent'&&this.t>8&&this.t<46}
  get wrath(){return this.kind==='bloodmoon'&&this.t>8&&this.t<58}
  /** How much of it shows. */
  get strength(){return smooth(0,5,this.t)*(1-smooth(this.from('fade'),this.end-.3,this.t))}
  /** For the shader of the sky: which one, how strongly, how far it is, and its time. */
  sky(world:World):[number,number,number,number]{
    const {t,kind}=this;let go=0
    if(kind==='bloodmoon')go=smooth(3,12,t)
    // It goes slowly over the edge, stays a while in the middle, and leaves on the other side.
    if(kind==='totality')go=t<21?.5*smooth(2,21,t)*.985:t<41?.4925+.015*(t-21)/20:.5075+.4925*smooth(41,60,t)
    if(kind==='twins')go=clamp((t-3)/24)
    if(kind==='nine')go=clamp((t-3)/26)
    if(kind==='rent')go=smooth(4,17,t)*(1-smooth(46,55,t))
    if(kind==='lastday')go=clamp((t-5)/45)
    return [NUMBER[kind],this.strength,go,world.skies.still?0:t]
  }
  /** Which event it calls when it ends, by who is here. */
  sequel(world:World):Sequel{
    const here=(id:string)=>!!world.find(id)
    switch(this.kind){
      case 'souls':return {kind:'ruin',name:'tree'}
      case 'bloodmoon':return {kind:'ruin',name:'tomb'}
      case 'totality':return {kind:'ruin',name:'stars'}
      case 'twins':return {kind:'ruin',name:'gate'}
      case 'nine':return here('arceus')?{kind:'disaster',name:'genesis'}:{kind:'ruin',name:'court'}
      case 'rent':return here('giratina')?{kind:'disaster',name:'mirror'}:here('palkia')?{kind:'disaster',name:'space'}:{kind:'ruin',name:'gate'}
      default:return {kind:'ancient'}
    }
  }
  /** The point of the world that lies at this place of the picture, far behind the island. */
  private aloft(world:World,u:number,v:number,deep=26):Vec3{
    const {frame}=world,{right,up,eye}=world.effects.vfx
    if(!frame)return [right[0]*u*30-eye[0]*20,30+v*8,right[2]*u*30-eye[2]*20]
    const [a,b]=frame.at([0,0,0]);return add(add(eye.map(n=>-n*deep) as Vec3,right,(u-a)*frame.half),up,(v-b)*frame.tall)
  }
  /** Where its light comes from. */
  private source(world:World,dx=0,dy=0):Vec3{
    const {frame}=world,wide=frame?frame.half/max(.01,frame.tall):1.6,k=this.place[2]
    return this.aloft(world,(this.place[0]-.5)*2+dx*2*k/wide,(this.place[1]-.5)*2+dy*2*k)
  }
  private pets(world:World){return world.creatures.filter(c=>!c.passage&&c.veil<.4)}
  /** Everybody looks up at it: the legends, and the small folk of the Valley. */
  private admire(world:World,at:Vec3,share=1){
    for(const c of this.pets(world))if(world.idle(c)&&world.random()<share)c.notice([c.center[0]+(at[0]-c.center[0])*.4,c.center[1]+10,c.center[2]+(at[2]-c.center[2])*.4])
    const troops=world.wilds.troops.filter(()=>world.random()<.6);world.wilds.homage.gaze(troops,at,200,6)
  }
  private foot(world:World,c:Creature):Vec3{const [x,,z]=c.position;return [x,world.place.surface(x,z)+.12,z]}
  private names(world:World,...ids:string[]){return ids.map(id=>world.find(id)?.name).filter(n=>!!n) as string[]}

  protected step(world:World,dt:number){
    const {t,kind}=this,aspect=world.frame?world.frame.half/max(.01,world.frame.tall):1.6;dt=min(.2,dt)
    this.place[2]=min(1,max(.55,aspect*.86));this.at=this.source(world)
    const [low,high,cloud,air,sun,dim]=LIGHT[kind],m:Mood={low,high,cloud,air,sun,dim,stars:0,share:this.strength*.94}
    this.lone=span(t,.4,4,this.from('fade')+1,this.end)
    if(kind==='totality'){
      // The light goes as the moon covers the sun, and the stars come at the last moment.
      const go=this.sky(world)[2],off=abs(go-.5)*4.3,hid=1-min(1,off/2);m.share=this.strength*(.16*smooth(0,.3,hid)+.78*smooth(.5,.97,hid));m.stars=1.5*smooth(.86,1,hid)
    }else if(kind==='lastday'){
      this.dawn=smooth(54,62,t);this.place[3]=clamp((t-50)/5.4)+this.dawn
      const d=this.dawn,to=(a:Color,b:Color)=>a.map((v,i)=>v+(b[i]-v)*d) as unknown as Color
      m.low=to(low,[1,.78,.5]);m.high=to(high,[.44,.66,.95]);m.cloud=to(cloud,[1,.88,.7]);m.air=to(air,[.98,.86,.72]);m.sun=to(sun,[1.1,.9,.62]);m.dim=dim*(1-d)
    }else if(kind==='nine')this.place[3]=span(t,31,34,54,59)
    this.mood=m
    if(this.leaving)return
    this[kind](world,dt)
  }

  // ---- Seven stories ----
  private soul(world:World){
    const pets=this.pets(world),pet=pets.length?pets[floor(world.random()*pets.length)]:undefined,{view}=world.effects,{random}=world
    const a=random()*TAU,r=Math.sqrt(random())*min(world.place.radius*.8,view.reach*1.2),x=pet&&random()<.45?pet.position[0]+cos(a)*(pet.radius+2+3*random()):view.x+cos(a)*r,z=pet&&random()<.45?pet.position[2]+sin(a)*(pet.radius+2+3*random()):view.z+sin(a)*r
    const to:Vec3=[x,max(LEVEL,world.place.surface(x,z))+.25,z],{right,up}=world.effects.vfx,from=add(add(to,up,22+random()*12),right,9+random()*9)
    const near=pets.map(c=>({c,d:hypot(c.position[0]-x,c.position[2]-z)})).sort((p,q)=>p.d-q.d)[0]
    this.fallen.push({from,to,t:0,life:2.6+random()*1.4,tone:SOUL[floor(random()*4)],pet:near?.c.id,rest:1.4+random()*2.4,seed:random()*99})
  }
  private drift(world:World,dt:number){
    for(let i=this.fallen.length-1;i>=0;i--){
      const s=this.fallen[i],was=s.t;s.t+=dt
      if(was<s.life&&s.t>=s.life){
        if(roll(s.seed)<.35)this.sounds.push({kind:'crystal',at:s.to,loud:.22});if(world.place.wet(s.to[0],s.to[2]))world.ripple([s.to[0],s.to[1]-.18,s.to[2]],.3,2.4,.7)
        else if(roll(s.seed+1)<.4)world.scars.mark(world,s.to[0],s.to[2],1.3,'bloom',s.tone)
      }
      if(s.t>s.life+s.rest+4.6)this.fallen.splice(i,1)
    }
  }
  private souls(world:World,dt:number){
    if(this.once('omen'))this.line='The night comes early, and it is full of stars'
    if(this.once('rain',5)){this.line='A rain of soul stars';this.sound('halo',.6);this.sound('shine',.6);this.admire(world,this.at)}
    if(this.once('know',17))this.line='They look for the legends they knew'
    if(this.once('gift',30)){const c=this.pets(world).sort((a,b)=>b.radius-a.radius)[0];if(c){this.line=c.name+' remembers their names';world.greet(c.id)}}
    if(this.once('home',44)){this.line='What is left of them goes home';this.sound('peace',.7)}
    if(this.once('fade',54))this.line='The sky is quiet again'
    if(t_(this.t,4,42)&&(this.next-=dt)<0){this.next=.28+world.random()*.4;if(this.fallen.length<34)this.soul(world)}
    this.drift(world,dt)
  }
  private bloodmoon(world:World){
    if(this.once('omen'))this.line='The evening turns red';if(this.once('hum',.6))this.sound('rumble',.5)
    if(this.once('rise',5)){this.line='The red moon rises over the Valley';this.sound('strain',.6);this.admire(world,this.at,.8)}
    if(this.once('hunt',14)){
      const first=this.pets(world).sort((a,b)=>world.bonds.memory.heart(a.id,b.id))[0]
      this.line='Old grudges wake under it';if(first)world.greet(first.id);this.sound('challenge',.5)
    }
    if(this.once('peak',34)){this.line='Nobody forgives tonight';this.admire(world,this.at,.4)}
    if(this.once('fade',56))this.line='The moon lets go of them'
  }
  private totality(world:World){
    if(this.once('omen'))this.line='The light grows thin'
    if(this.once('bite',4)){this.line='The moon begins to cover the sun';this.admire(world,this.at)}
    if(this.once('wind',13)){this.line='The birds fall silent, and the shadows grow sharp';this.sound('halo',.5)}
    if(this.once('total',21)){
      const [sun,moon]=[this.names(world,'solgaleo')[0],this.names(world,'lunala')[0]],[dark]=this.names(world,'necrozma')
      this.line=sun&&moon?sun+' and '+moon+' meet in the sky':dark?dark+' reaches for the hidden light':'Night in the middle of the day';this.sound('shine',.8);this.sound('peace',.7);this.admire(world,this.at)
      for(const id of ['solgaleo','lunala','necrozma'])if(world.find(id))world.greet(id)
    }
    if(this.once('free',41)){this.line='A diamond on a ring · the sun comes back';this.sound('shine',.9);this.sound('awaken',.4)}
    if(this.once('fade',55))this.line='The day goes on as if nothing had been'
  }
  private twins(world:World,dt:number){
    if(this.once('omen'))this.line='The night comes with two lights'
    if(this.once('first',5)){this.line='The moon rises as always';this.sound('halo',.5)}
    if(this.once('second',14)){this.line='And behind it a second one, blue as the sea';this.sound('shine',.7);this.admire(world,this.at)}
    if(this.once('tide',25)){this.line='Both pull at the lake · its water rises in drops';this.sound('peace',.6)}
    if(this.once('bow',38)){const n=this.names(world,'lunala')[0];this.line=n?n+' greets a moon that it does not know':'Where their light meets, a bow stands over the Valley';if(n)world.greet('lunala')}
    if(this.once('fade',55))this.line='The second moon goes where it came from'
    if(t_(this.t,24,54)&&(this.next-=dt)<0){this.next=.35;const [x,z]=this.wet(world);if(x!==undefined)world.ripple([x,LEVEL+.06,z!],.2,1.8,.6)}
  }
  private wet(world:World):[number?,number?]{for(let i=0;i<8;i++){const a=world.random()*TAU,r=world.random()*26,x=cos(a)*r,z=sin(a)*r;if(world.place.wet(x,z))return [x,z]}return []}
  private nine(world:World){
    if(this.once('omen'))this.line='The stars begin to wander'
    if(this.once('wander',5)){this.line='Nine worlds come close to look at the Valley';this.sound('halo',.6);this.admire(world,this.at)}
    WORLDS.forEach((_,i)=>{if(this.once('w'+i,8+i*2))this.sound('lock',.32,i)})
    if(this.once('line',27)){this.line='They stand in one line';this.sound('charge',.6)}
    if(this.once('ray',32)){this.line='Their light goes through all nine, and falls into the lake';this.sound('shine',1);this.sound('peace',.8);this.admire(world,this.at)}
    // Each of the legends gets a share of it, one after the other.
    this.pets(world).forEach((c,i)=>{if(this.once('gift '+c.id,34.5+i*min(1.6,16/world.creatures.length))){world.exalt(c);this.sound('ward',.35,i%5)}})
    if(this.once('gift',35))this.line='The legends carry the strength of nine worlds'
    if(this.once('fade',56))this.line='The nine go their own ways again'
  }
  private rent(world:World,dt:number){
    if(this.once('omen'))this.line='Something presses against the sky';if(this.once('strain',1.2))this.sound('strain',.6)
    if(this.once('crack',5)){this.line='The sky has a crack';this.sound('shatter',.6);this.sounds.push({kind:'crystal',at:this.at,loud:.7})}
    if(this.once('open',11)){this.line='It tears from one side to the other';this.sound('shatter',1);this.sound('fall',.6);this.sounds.push({kind:'thunder',at:this.at,loud:.8});this.admire(world,this.at)}
    if(this.once('other',22)){const [n]=[...this.names(world,'palkia','giratina','hoopa')];this.line=n?n+' knows the sky behind it':'Another sky looks in';if(n){const c=this.pets(world).find(p=>p.name===n);if(c)world.greet(c.id)}}
    if(this.once('close',46)){this.line='The edges find each other';this.sound('seal',.7)}
    if(this.once('fade',55))this.line='Only a thin scar is left, and then not even that'
    // Now and then lightning from over there strikes the land.
    if(t_(this.t,13,44)&&(this.next-=dt)<0){
      this.next=2.2+world.random()*2.6;const a=world.random()*TAU,r=8+world.random()*world.place.radius*.6,x=cos(a)*r,z=sin(a)*r;this.struck=[[x,world.place.surface(x,z)+.1,z],[this.t,0,0]]
      this.sounds.push({kind:'thunder',at:this.struck[0],loud:.45});world.scars.mark(world,x,z,1.8,'charge',ROSE)
    }
  }
  private lastday(world:World){
    const pets=this.pets(world)
    if(this.once('omen'))this.line='The sky begins to burn';if(this.once('hum',.8))this.sound('rumble',.8)
    if(this.once('burn',7)){this.line='The last day of the Valley';this.sound('awaken',.7);this.admire(world,this.at)}
    if(this.once('fall',16)){this.line='A burning world falls towards the island';this.sound('rumble',1);this.sound('strain',.7)}
    if(this.once('fear',25)){this.line='The ground breaks open';this.sound('grind',.9);this.sound('rock',.8)}
    if(this.once('stand',34)){this.line='All legends stand together, whoever they were to each other';this.sound('challenge',.8)}
    pets.forEach((c,i)=>{if(this.once('up '+c.id,34.6+i*min(.5,5/pets.length)))world.greet(c.id)})
    if(this.once('charge',40)){this.line='They give all their strength to one light';this.sound('charge',1)}
    if(this.once('break',50)){this.line='';this.sound('shatter',1);this.sound('repel',.9);this.sounds.push({kind:'blast',at:this.at,loud:1})}
    if(this.once('after',53)){this.line='The burning world breaks';pets.forEach((a,i)=>pets.slice(i+1).forEach(b=>world.bonds.memory.feel(a.id,b.id,.1)))}
    if(this.once('dawn',59)){this.line='Gold falls out of the sky, and it is morning';this.sound('peace',1);this.sound('shine',.8)}
    if(this.once('fade',74))this.line='Whoever stood here on this day will remember it'
  }

  // ---- What it does over the land ----
  protected paint(world:World){
    if(this.strength<.004)return
    const k=this.strength
    switch(this.kind){
      case 'souls':this.paintSouls(world,k);break
      case 'bloodmoon':this.paintHunt(world,k);break
      case 'totality':this.paintShadow(world,k);break
      case 'twins':this.paintTide(world,k);break
      case 'nine':this.paintRay(world,k);break
      case 'rent':this.paintTear(world,k);break
      case 'lastday':this.paintEnd(world,k)
    }
  }
  private paintSouls(world:World,k:number){
    const {vfx}=this
    for(const s of this.fallen){
      const p=s.t/s.life
      if(p<1){
        const at=mix(s.from,s.to,p),tail=mix(s.from,s.to,max(0,p-.2-.1*roll(s.seed))),show=smooth(0,.16,p)*k
        vfx.pipe(tail,at,.17,s.tone,.85*show,PIPE.streak+TAPER);vfx.pipe(mix(tail,at,.5),at,.07,WHITE,.9*show,PIPE.streak+TAPER);vfx.ball(at,.2,mix(s.tone,WHITE,.6),show,BALL.orb);vfx.card(at,1.25,s.tone,.7*show,CARD.glow);vfx.card(at,.8,WHITE,.85*show,CARD.star,{spin:s.t})
        continue
      }
      const l=s.t-s.life,ring=l/1.1;if(ring<1){vfx.card([s.to[0],s.to[1]-.1,s.to[2]],.3+2.4*ring,s.tone,(1-ring)*k,CARD.wave,{flat:true});vfx.card(s.to,1.6*(1-ring),WHITE,(1-ring)*k,CARD.star,{spin:ring})}
      // It rises as a small flame, floats for a while, and finds somebody it knew.
      const pet=s.pet?world.find(s.pet):undefined,go=clamp((l-s.rest)/4.2),e=go*go*(3-2*go),hover:Vec3=[s.to[0]+.5*sin(l*1.1+s.seed),s.to[1]+.55+.5*min(1,l)+.2*sin(l*1.7+s.seed),s.to[2]+.5*cos(l*.9+s.seed)]
      const turn=l*2.2+s.seed,r=pet?(pet.radius+.7)*(1-.8*smooth(.8,1,go)):0,goal=pet?[pet.center[0]+cos(turn)*r,pet.center[1]+.3*sin(turn*1.3),pet.center[2]+sin(turn)*r] as Vec3:[hover[0],hover[1]+9*go,hover[2]] as Vec3
      const at=mix(hover,goal,e);at[1]+=1.4*sin(Math.PI*e);const show=min(1,l*2)*(1-smooth(.93,1,go))*k
      vfx.pipe(add(at,[0,.62,0]),add(at,[0,-.12,0]),.2,s.tone,.9*show,PIPE.fire+TAPER);vfx.ball(at,.13,WHITE,show,BALL.orb);vfx.card(at,.95,s.tone,.65*show,CARD.glow)
      if(go>.9&&pet){const q=(go-.9)/.1;vfx.card(pet.center,(pet.radius+1)*(1+q),mix(s.tone,powerOf(pet).tone,.5),.45*bell(q)*k,CARD.ring)}
    }
    // In the end all that is left goes up from the lake in one stream.
    const home=span(this.t,44,47,52,57)*k;if(home>.01)for(let i=0;i<44;i++){const q=fract(this.t*.16+roll(i)),a=i*2.4+q*5,r=(8-6.5*q)*(.5+.5*roll(i+9)),at:Vec3=[LAKE[0]+cos(a)*r,LAKE[1]+q*q*26,LAKE[2]+sin(a)*r];vfx.card(at,.55*(1-.4*q),SOUL[i%4],home*bell(q),i%3?CARD.glow:CARD.star,{spin:a});if(i%3===0)vfx.ball(at,.12,WHITE,home*bell(q))}
    if(home>.01){vfx.pipe(LAKE,add(LAKE,[0,30,0]),2.2,SOUL[0],.3*home,PIPE.shaft);vfx.card(LAKE,7,SOUL[0],.75*home,CARD.circle,{flat:true,spin:this.t*.1,seed:4,t:smooth(44,48,this.t)})}
  }
  private paintHunt(world:World,k:number){
    const {vfx,back,t}=this,on=smooth(9,15,t)*k,beat=.5+.5*sin(t*2.1)
    const from=this.source(world);back.pipe(from,LAKE,5.5,RED,.13*on,PIPE.shaft)
    for(const c of this.pets(world)){
      const at=this.foot(world,c),r=c.radius+.8,{tone}=powerOf(c),foe=world.creatures.some(o=>o!==c&&world.bonds.memory.heart(c.id,o.id)<=-.5)
      vfx.card(at,r*1.5,RED,(.3+.2*beat)*on,CARD.glow,{flat:true});vfx.card(at,r*1.15,mix(RED,tone,.2),(foe?.75:.4)*on,CARD.seal,{flat:true,spin:t*.2})
      if(foe)for(let i=0;i<5;i++){const q=fract(t*.45+i/5),a=i*TAU/5+t*.5,p:Vec3=[at[0]+cos(a)*r,at[1]+q*c.height*.9,at[2]+sin(a)*r];vfx.pipe(p,add(p,[0,.8,0]),.12,RED,.8*bell(q)*on,PIPE.fire+TAPER)}
    }
    // Ash of old fights rises from the ground.
    this.motes(46,[world.effects.view.x,LEVEL,world.effects.view.z],30,15,i=>i%4?RED:[1,.6,.4],.75*on,.09,.22)
  }
  private paintShadow(world:World,k:number){
    const {vfx,back,t}=this,full=span(t,19.6,21.4,40.6,42),band=(span(t,14,18,20.5,21.4)+span(t,41.4,42.2,45,49))*k
    // Thin bands of shadow and light run over the land just before and just after.
    if(band>.01)for(let i=0;i<9;i++){const q=fract(t*.32+i/9);back.card([-14+3*q,LEVEL+.3,-10],4+46*q,i%2?[.9,.94,1]:[.55,.62,.85],.2*band*bell(q),CARD.wave,{flat:true})}
    if(full>.01){
      for(const c of this.pets(world)){const at=this.foot(world,c),{tone}=powerOf(c),r=c.radius+.9;vfx.card(at,r*1.2,mix(tone,WHITE,.25),.6*full*k,CARD.ring,{flat:true});vfx.pipe(at,add(at,[0,c.height*1.5,0]),r*.5,tone,.12*full*k,PIPE.column)}
      const suns=['solgaleo','lunala','necrozma'].map(id=>world.find(id)).filter(c=>!!c)
      for(const c of suns)for(let i=0;i<2;i++)vfx.tendril(c.muzzle,mix(c.muzzle,this.at,.75),.2,i?WHITE:powerOf(c).tone,.55*full*k,PIPE.coil,i*4+2,.08)
      this.motes(30,[world.effects.view.x,LEVEL+2,world.effects.view.z],28,14,i=>i%3?[.8,.88,1]:GOLD,.7*full*k,.05,.2,CARD.star)
    }
    // The diamond throws one long ray over the island.
    const gem=(bell((t-18.9)/2)+bell((t-40.8)/2.4))*k;if(gem>.02)back.pipe(this.at,LAKE,3.4,[1,.96,.85],.4*gem,PIPE.shaft)
  }
  private paintTide(world:World,k:number){
    const {vfx,back,t}=this,one=smooth(9,15,t)*k,two=smooth(19,25,t)*k,tide=span(t,24,30,52,57)*k,{frame}=world,wide=frame?frame.half/max(.01,frame.tall):1.6,side=min(.36,wide/this.place[2]*.31)
    const a=this.source(world,-side*.5*2,.02),b=this.source(world,side*.92,.045),drift=4*sin(t*.12)
    back.pipe(a,[LAKE[0]-drift,LAKE[1],LAKE[2]],3.6,SILVER,.17*one,PIPE.shaft);back.pipe(b,[LAKE[0]+drift,LAKE[1],LAKE[2]],3,AZURE,.24*two,PIPE.shaft)
    if(tide<.01)return
    vfx.card(LAKE,9.5,SILVER,.42*tide,CARD.circle,{flat:true,spin:t*.05,seed:1,t:smooth(24,30,t)});vfx.card([LAKE[0],LAKE[1]+.05,LAKE[2]],6.4,AZURE,.55*tide,CARD.circle,{flat:true,spin:-t*.07,seed:5,t:smooth(26,32,t)})
    // The water leaves the lake in drops that hang in the light, turn, and sink again.
    for(let i=0;i<72;i++){
      const u=roll(i)*TAU,r=3+17*roll(i+40),x=cos(u+t*.02)*r,z=sin(u+t*.02)*r,q=.5-.5*cos(t*(.22+.12*roll(i+5))+i*1.7),y=max(LEVEL,world.place.surface(x,z))
      if(!world.place.wet(x,z))continue
      const p:Vec3=[x,y+.2+q*(3+6*roll(i+11)),z],size=.2+.42*roll(i+23)**2,tone=i%2?AZURE:SILVER;vfx.ball(p,size,tone,.95*tide,BALL.shell,1+.18*sin(t*3+i),i);vfx.card(p,size*3,tone,.6*tide,CARD.glow);vfx.card([p[0]-size*.3,p[1]+size*.35,p[2]],size*.9,WHITE,.8*tide,CARD.star)
      if(q<.3)back.pipe(p,[x,y,z],size*.35,AZURE,.45*tide*(1-q/.3),PIPE.water)
    }
  }
  private paintRay(world:World,k:number){
    const {vfx,back,t}=this,ray=smooth(32,33.6,t)*(1-smooth(55,60,t))*k,from=this.source(world,.0,.0)
    if(ray>.01){
      const at=mix(from,LAKE,smooth(32,33.4,t));back.pipe(from,at,3.2,GOLD,.55*ray,PIPE.shaft);vfx.pipe(from,at,.5,WHITE,.9*ray,PIPE.beam);vfx.pipe(from,at,1.1,GOLD,.7*ray,PIPE.coil)
      for(let i=0;i<9;i++){const q=fract(t*.3-i/9),p=mix(from,LAKE,q);vfx.card(p,1.5+1.6*q,WORLDS[i],.85*ray*bell(q),CARD.ring,{normal:add(LAKE,from,-1)});vfx.ball(p,.32,WORLDS[i],ray*bell(q),BALL.orb)}
      const hit=clamp((t-33.4)/2.4);if(hit>0&&hit<1){vfx.card(LAKE,2+24*hit,GOLD,1-hit,CARD.wave,{flat:true});vfx.card(LAKE,1+14*hit,WHITE,1-hit,CARD.ring,{flat:true})}
      // Nine circles on the lake, one for each world, and each turns at its own pace.
      for(let i=0;i<9;i++){const r=2.2+1.35*i,a=t*(.42-.036*i)+i*2.1,on=smooth(33.6+i*.22,35+i*.22,t)*ray;vfx.card([LAKE[0],LAKE[1]+.02*i,LAKE[2]],r,mix(GOLD,WORLDS[i],.5),.5*on,CARD.ring,{flat:true});const p:Vec3=[LAKE[0]+cos(a)*r*.88,LAKE[1]+.55,LAKE[2]+sin(a)*r*.88];vfx.ball(p,.26+.12*(i===4||i===5?1.6:roll(i)),WORLDS[i],on,BALL.orb);vfx.card(p,.95,WORLDS[i],.55*on,CARD.glow)}
      // A share of it goes to each of the legends.
      const pets=this.pets(world);pets.forEach((c,i)=>{const q=(t-33.4-i*min(1.6,16/pets.length))/1.2;if(q>0&&q<1){const p=(v:number)=>{const m=mix(LAKE,c.center,v);m[1]+=6*sin(Math.PI*v);return m};vfx.pipe(p(max(0,q-.16)),p(q),.26,WORLDS[i%9],1,PIPE.streak+TAPER);vfx.card(p(q),1.6,WORLDS[i%9],.9,CARD.star,{spin:q*4})}
        else if(q>=1){const h=(q-1)/1.6,at=this.foot(world,c);if(h<1)vfx.card(at,(c.radius+1)*(1+1.4*h),powerOf(c).tone,(1-h)*k,CARD.wave,{flat:true});vfx.card(at,(c.radius+1)*1.05,WORLDS[i%9],.5*ray,CARD.ring,{flat:true})}})
    }
    this.motes(34,[world.effects.view.x,LEVEL+1,world.effects.view.z],28,18,i=>WORLDS[i%9],.6*smooth(6,12,t)*k,.05,.2,CARD.star)
  }
  private paintTear(world:World,k:number){
    const {vfx,back,t}=this,open=smooth(10,17,t)*(1-smooth(46,54,t))*k,{view}=world.effects
    if(open>.01){
      for(let i=0;i<3;i++){const x=(i-1)*13+3*sin(t*.2+i*2),z=(i%2?-6:7),y=world.place.surface(x,z)+.1;back.pipe(this.source(world,(i-1)*.34,0),[x,y,z],3,i%2?[.5,.8,1]:ROSE,.17*open,PIPE.shaft);vfx.card([x,y,z],4.4,i%2?[.5,.8,1]:ROSE,.4*open,CARD.glow,{flat:true})}
      // Leaves, dust and drops fall upwards, towards the other side.
      for(let i=0;i<54;i++){const q=fract(t*(.07+.05*roll(i+3))+roll(i)),a=roll(i+60)*TAU+q*1.6,r=(6+24*roll(i+20))*(1-.35*q),x=view.x+cos(a)*r,z=view.z+sin(a)*r,p:Vec3=[x,LEVEL+.6+q*q*24,z];if(i%3)vfx.card(p,.17+.14*roll(i+9),i%2?ROSE:[.62,.86,1],.85*open*bell(q),i%4===1?CARD.blossom:CARD.glow,{spin:t+i});else vfx.gem(p,[sin(t+i),cos(t*.8+i),sin(i)],.4,.12,[.9,.84,1],.6,.85*open*bell(q),.2)}
    }
    // Splinters of the old sky come down, slowly, and are gone before they touch anything.
    const fall=span(t,11,13,30,40)*k;if(fall>.01)for(let i=0;i<22;i++){const q=fract(t*.11+roll(i+80)),p=add(mix(this.source(world,(roll(i)-.5)*1.3,.02),[view.x+(roll(i)-.5)*44,LEVEL+4,view.z+(roll(i+50)-.5)*30],q),[0,0,0]);vfx.gem(p,[sin(t*.7+i),cos(t*.6+i*2),sin(t*.5)],1.1+.9*roll(i+5),.55,i%2?[.55,.7,1]:[.9,.72,1],.5,fall*bell(q),.07);if(i%3===0)vfx.card(p,1.1,WHITE,.6*fall*bell(q)*(.5+.5*sin(t*5+i)),CARD.star)}
    const [hit,when]=this.struck;if(hit){const q=(t-when[0])/.7;if(q<1){const from=this.source(world,(roll(when[0])-.5)*.8,0);vfx.bolt(from,hit,.24,ROSE,floor(when[0]*7),(1-q)*k);vfx.bolt(from,hit,.1,WHITE,floor(when[0]*7),(1-q)*k,false);vfx.card(hit,1+5*q,ROSE,(1-q)*k,CARD.wave,{flat:true});vfx.card(hit,3.4*(1-q),WHITE,(1-q)*k,CARD.star,{spin:q})}}
  }
  private paintEnd(world:World,k:number){
    const {vfx,back,t}=this,{view,stage}=world.effects,burn=smooth(6,14,t)*(1-smooth(50,53,t))*k,crack=smooth(24,34,t)*(1-smooth(56,68,t))*k,pets=this.pets(world)
    // Embers rain, and the ground opens in glowing lines.
    if(burn>.01){
      for(let i=0;i<40;i++){const q=fract(t*(.2+.16*roll(i+2))+roll(i)),x=view.x+(roll(i+30)-.5)*56,z=view.z+(roll(i+70)-.5)*48,y=LEVEL+22*(1-q),p:Vec3=[x-3*q,y,z];vfx.pipe(add(p,[1.1,2.1,0]),p,.09+.09*roll(i+8),FIRE,.9*burn*bell(q),PIPE.streak+TAPER);if(i%4===0)vfx.card(p,.7,FIRE,.6*burn*bell(q),CARD.glow)}
      back.pipe(this.at,LAKE,7+5*smooth(16,48,t),FIRE,.2*burn,PIPE.shaft)
    }
    if(crack>.01)for(let i=0;i<9;i++){const a=i*2.4+.5,r=5+3*i%23,x=cos(a)*r,z=sin(a)*r,y=world.place.surface(x,z)+.09;if(world.place.wet(x,z))continue;const beat=.75+.25*sin(t*3+i);vfx.card([x,y,z],3.4+2.6*roll(i),FIRE,crack*beat,CARD.crack,{flat:true,t:smooth(24+i*.6,30+i*.6,t),seed:i*3.1,spin:i});vfx.card([x,y,z],3.2,[1,.36,.1],.4*crack*beat,CARD.glow,{flat:true})}
    // Each of them holds its own light, and at the signal all of it goes up.
    const hold=smooth(35,40,t)*(1-smooth(51,52.5,t))*k,shoot=smooth(43.4,44.6,t)*(1-smooth(50.4,51.6,t))*k,meet=mix(this.at,LAKE,.3)
    if(hold>.01)pets.forEach((c,i)=>{
      const {tone,beam}=powerOf(c),at=this.foot(world,c),r=c.radius+1,m=c.muzzle,s=scaleOf(c)
      vfx.card(at,r*1.3,tone,.85*hold,CARD.circle,{flat:true,spin:t*.3*(i%2?1:-1),seed:i%8,t:smooth(35+i*.2,38+i*.2,t)});vfx.card(at,r*2,tone,.4*hold,CARD.glow,{flat:true})
      vfx.ball(m,(.16+.34*hold)*s,mix(tone,WHITE,.4),hold);vfx.card(m,1.6*s*hold,tone,.85*hold,CARD.glow);vfx.card(m,1.5*s*(.8+.2*sin(t*9+i)),WHITE,.7*hold,CARD.star,{spin:t})
      if(shoot>.01){const to=mix(m,meet,smooth(43.4+i%5*.1,44.6+i%5*.1,t));vfx.pipe(m,to,.3*s,tone,.95*shoot,beam[0],i);vfx.pipe(m,to,.13*s,mix(tone,WHITE,.6),shoot,PIPE.beam,i);if(i%2===0)stage.spark(m,[0,2,0],tone,.2,.4)}
    })
    if(shoot>.01){
      const all=pets.length?pets.map(c=>powerOf(c).tone).reduce((a,b)=>add(a,b)).map(v=>v/pets.length) as Vec3:GOLD,r=1.4+.22*min(12,pets.length)+.3*sin(t*13)
      vfx.ball(meet,r,mix(all,WHITE,.5),shoot,BALL.orb);vfx.card(meet,r*4.6,all,.85*shoot,CARD.glow);vfx.card(meet,r*3.6,WHITE,shoot,CARD.star,{spin:t*.6})
      for(let i=0;i<3;i++){const q=fract(t*1.2+i/3);vfx.card(meet,r*(1.2+3.4*q),i%2?all:GOLD,.9*(1-q)*shoot,CARD.ring)}
      const last=smooth(47.2,50,t);if(last>0){const to=mix(meet,this.at,last);vfx.pipe(meet,to,r*.85,all,.95*shoot,PIPE.coil);vfx.pipe(meet,to,r*.5,WHITE,shoot,PIPE.beam)}
    }
    // After it: gold in the air, and one slow ring of light over the whole Valley.
    const wave=(t-50.6)/3.2;if(wave>0&&wave<1){vfx.card([LAKE[0],LAKE[1]+1,LAKE[2]],4+56*wave,[1,.9,.66],1-wave,CARD.wave,{flat:true});vfx.card(this.at,10+30*wave,WHITE,(1-wave)*.8,CARD.star)}
    const gold=span(t,53,57,72,80)*k;if(gold>.01)for(let i=0;i<90;i++){const q=fract(t*(.05+.04*roll(i+4))+roll(i)),x=view.x+(roll(i+12)-.5)*62+1.4*sin(t*.7+i),z=view.z+(roll(i+44)-.5)*52,p:Vec3=[x,LEVEL+20*(1-q),z];vfx.card(p,.14+.2*roll(i+21),i%5?GOLD:WHITE,gold*bell(q)*(.6+.4*sin(t*4+i*2)),i%3?CARD.glow:CARD.star,{spin:t*.4+i})}
  }
}
const t_=(t:number,a:number,b:number)=>t>a&&t<b
