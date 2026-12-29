import {KEEPERS,Memory,FRIEND,FOE,tieOf} from './bond-book'
import {LINEUPS} from './evolution'
import {scaleOf} from './effects'
import type {Vec3} from './gl'
import type {Haunt} from './haunts'
import {weightOf} from './lore'
import {powerOf} from './seal-powers'
import {BALL,CARD,PIPE,TAPER,add,mix} from './vfx'
import type {Creature,World} from './world'

const {sin,cos,PI,min,max,hypot,round,floor}=Math
const ramp=(v:number,a:number,b:number)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
const WHITE:Vec3=[1,1,1],WRATH:Vec3=[1,.36,.2],GOLD:Vec3=[1,.82,.46]
const PLACES:Partial<Record<Haunt['kind'],string>>={hearth:'the fire',shore:'the bank',falls:'the falls',field:'the fields',garden:'the flowers',tree:'the grove',shrine:'the shrine',crystal:'the crystals',ice:'the frozen pond',lava:'the lava',ruin:'the ruins'}
/** What everybody calls it: by its own name, or by the form in which it comes. */
export const nameOf=(id:string)=>{const m=LINEUPS.flatMap(l=>l.members).find(m=>m.id===id);return m&&(m.name??m.forms[0])}
const apart=(a:Creature,b:Creature)=>hypot(a.position[0]-b.position[0],a.position[2]-b.position[2])
/** Two that are on their way to settle something: an old defeat, or who holds a place. */
type Quest={kind:'revenge'|'land';a:string;b:string;until:number;land?:string;haunt?:Haunt;begun?:boolean}
/** A friend that holds its power over somebody who is about to be hit. */
type Ward={ally:string;of:string;from:string;t:number;until:number;hit?:boolean}
type Light={kind:'claim'|'awe'|'calm'|'bond';t:number;life:number;at:Vec3;tone:Vec3;r:number;a?:string;b?:string;seed:number}

/** The will of the legends. They remember who has beaten them, stand by their friends, hold ground of their own, and keep away from what is stronger. */
export class Bonds{
  memory=new Memory()
  /** The viewer can turn it off. Then they are as they were: nobody knows anybody. */
  on=true
  /** What has just happened between them, for the line at the bottom. */
  news?:{text:string;until:number}
  quest?:Quest
  readonly wards:Ward[]=[]
  readonly lights:Light[]=[]
  private rest=new Map<string,number>()
  private next=5
  private look=2
  /** Who shares the danger of an Ancient or a disaster now. */
  private danger?:Set<string>
  private judged?:object
  private calms?:string
  constructor(private random:()=>number=Math.random){}

  private say(world:World,text:string,time=4.5){this.news={text,until:world.time+time}}
  line(world:World){return this.on&&this.news&&this.news.until>world.time?this.news.text:undefined}
  /** Each of these happens to a pet only now and then. */
  private tired(world:World,what:string,time:number){
    if((this.rest.get(what)??-1)>world.time)return true
    this.rest.set(what,world.time+time)
    return false
  }
  heart(a:Creature,b:Creature){return this.on?this.memory.heart(a.id,b.id):0}
  friends(a:Creature,b:Creature){return this.on&&this.memory.heart(a.id,b.id)>=FRIEND}
  /** Whether `a` keeps away from `b`: it was harmed by it, has lost to it again and again, or is far weaker. A friend at its side gives it courage. */
  fears(world:World,a:Creature,b:Creature){
    if(!this.on||a===b||this.friends(a,b))return false
    const [won,lost]=this.memory.score(a.id,b.id),rivals=tieOf(a.id,b.id)?.[2]==='rivals'
    const cause=this.memory.harmed(a.id,b.id)&&won<=lost||lost-won>=(rivals?5:3)&&lost>won*1.6||!rivals&&!won&&weightOf(b)-weightOf(a)>=70
    return cause&&!world.creatures.some(c=>c!==a&&c!==b&&this.friends(a,c)&&apart(a,c)<12)
  }
  /** How gladly these two fight, in parts of the ordinary. */
  eager(world:World,a:Creature,b:Creature){
    if(!this.on)return 1
    if(this.friends(a,b))return .04
    if(this.fears(world,a,b)||this.fears(world,b,a))return .25
    // Under a red moon nothing is forgiven.
    const k=world.sign?.wrath?3:1
    return k*(this.memory.grudge(a.id,b.id)||this.memory.grudge(b.id,a.id)?3:this.heart(a,b)<=FOE?2:1)
  }
  /** What it costs to aim at somebody: a friend is no target. */
  reluctance(world:World,a:Creature,b:Creature){
    if(!this.on)return 0
    return this.friends(a,b)?6:this.fears(world,a,b)?1.2:this.memory.grudge(a.id,b.id)?-.9:this.heart(a,b)<=FOE?-.6:0
  }
  /** What draws a pet to a place, or keeps it away: friends that are there, the strong, and whose ground it is. */
  pull(world:World,c:Creature,h:Haunt,where:(o:Creature)=>readonly number[]){
    if(!this.on)return 0
    let n=0
    for(const o of world.creatures)if(o!==c){
      const [x,z]=where(o),d=hypot(h.x-x,h.z-z)
      if(d>=16)continue
      if(this.friends(c,o))n+=9*(1-d/16)
      else if(d<12&&this.fears(world,c,o))n-=11
    }
    const holder=this.memory.holder(landOf(world,h)),lord=holder?world.find(holder):undefined
    if(holder===c.id)n+=6
    else if(lord&&!this.friends(c,lord))n+=this.fears(world,c,lord)?-9:this.memory.grudge(c.id,lord.id)||this.heart(c,lord)<=FOE?4:-2
    return n
  }
  /** Whether both can begin a fight now, without anybody else between. */
  private able(world:World,c?:Creature):c is Creature{return !!c&&world.idle(c)&&!c.passage&&!c.aura&&!c.dueling}
  private feel(world:World,a:Creature,b:Creature,by:number){this.tell(world,a,b,this.memory.feel(a.id,b.id,by))}
  /** One has helped the other. A long row of such days makes friends out of strangers. */
  private aid(world:World,a:Creature,b:Creature){this.tell(world,a,b,this.memory.helped(a.id,b.id))}
  private tell(world:World,a:Creature,b:Creature,now?:'allies'|'rivals'){
    if(!now)return
    this.say(world,now==='allies'?a.name+' and '+b.name+' stand together from now on':a.name+' and '+b.name+' are enemies now',5)
    if(now==='allies')this.lights.push({kind:'bond',t:0,life:5,at:a.center,tone:tone(a),r:1,a:a.id,b:b.id,seed:this.random()*9})
  }

  // ---- Fights ----
  /** A clash is decided. Both sides remember it. */
  settled(world:World,sides:readonly (readonly {id:string}[])[],winner?:0|1){
    if(!this.on)return
    const team=sides.map(s=>s.map(f=>world.find(f.id)).filter(c=>!!c)),[a,b]=team.map(t=>t[0]),{quest}=this
    for(const t of team)for(let i=1;i<t.length;i++)this.aid(world,t[0],t[i])
    if(!a||!b)return
    if(winner===undefined){this.feel(world,a,b,.01);return}
    const won=team[winner][0],lost=team[1-winner][0]
    this.memory.beat(won.id,lost.id)
    if(!this.friends(won,lost))this.feel(world,won,lost,-.03)
    if(quest?.begun&&[quest.a,quest.b].includes(won.id)&&[quest.a,quest.b].includes(lost.id)){
      this.quest=undefined
      if(quest.kind==='land'){
        const kept=quest.a===won.id;this.memory.hold(quest.land!,won.id);this.claim(quest.haunt!,won)
        this.say(world,won.name+(kept?' holds ':' takes ')+PLACES[quest.haunt!.kind]+(kept?' against ':' from ')+lost.name,5)
        world.haunts.retreat(world,lost,won)
      }else this.say(world,this.memory.victor(won.id,lost.id)===quest.a?won.name+' has settled the score with '+lost.name:lost.name+' could not settle the score with '+won.name,5)
    }
    // Whoever loves the one that lies there comes to its side.
    const friend=world.creatures.find(c=>c!==lost&&this.friends(c,lost)&&this.able(world,c)&&apart(c,lost)>c.radius+lost.radius+3)
    if(friend&&!this.tired(world,'side '+friend.id,60)&&world.haunts.join(world,friend,lost)&&!quest)this.say(world,friend.name+' comes to the side of '+lost.name)
  }
  /** Who steps into a clash, and on which side: a friend of one of the two comes at once. */
  helper(world:World,sides:readonly (readonly {id:string}[])[],free:Creature[]):[Creature,0|1]|undefined{
    if(!this.on)return
    const [a,b]=sides.map(s=>world.find(s[0].id))
    if(!a||!b)return
    let best:[Creature,0|1]|undefined,most=.3
    for(const c of free){
      if((this.rest.get('help '+c.id)??-1)>world.time)continue
      const lean=this.heart(c,a)-this.heart(c,b),side=lean>0?0:1,to=side?b:a
      if(Math.abs(lean)>most&&sides[side].length<3&&this.friends(c,to)){most=Math.abs(lean);best=[c,side]}
    }
    if(best){this.tired(world,'help '+best[0].id,45);this.say(world,best[0].name+' rushes to help '+(best[1]?b:a).name)}
    return best
  }
  /** One who watches over both of them ends the fight. */
  private keep(world:World,dt:number){
    const {clash}=world
    if(!clash||clash.end){if(!clash)this.calms=undefined;return}
    const [a,b]=clash.sides.map(s=>s[0].id)
    if(this.judged!==clash){
      this.judged=clash;const k=KEEPERS.find(([,x,y])=>x===a&&y===b||x===b&&y===a),keeper=k&&world.find(k[0])
      this.calms=keeper&&!clash.members.some(m=>m.id===keeper.id)&&this.random()<.65?keeper.id:undefined
    }
    const keeper=this.calms?world.find(this.calms):undefined
    if(!keeper||clash.t<2.7||!this.able(world,keeper))return
    this.calms=undefined;clash.part();world.greet(keeper.id)
    const pets=[a,b].map(id=>world.find(id)!)
    this.say(world,keeper.name+' comes between '+pets[0].name+' and '+pets[1].name+', and both fall silent',6)
    for(const p of pets)this.memory.feel(p.id,keeper.id,.04)
    this.lights.push({kind:'calm',t:0,life:3.4,at:[...clash.at],tone:tone(keeper),r:2.4+scaleOf(keeper),a:keeper.id,seed:this.random()*9})
  }
  /** A shot is on its way. Whoever loves its target, and is near, holds its power over it. */
  shield(world:World,user:Creature,foe:Creature,seconds:number){
    if(!this.on||seconds<.35)return
    const ally=world.creatures.filter(c=>c!==user&&c!==foe&&this.friends(c,foe)&&!this.friends(c,user)&&this.able(world,c)&&apart(c,foe)<20).sort((a,b)=>this.heart(b,foe)-this.heart(a,foe))[0]
    if(!ally||(this.rest.get('ward '+ally.id)??-1)>world.time||this.tired(world,'ward',14))return
    this.tired(world,'ward '+ally.id,50)
    this.wards.push({ally:ally.id,of:foe.id,from:user.id,t:0,until:seconds})
    ally.notice(user.center);this.say(world,ally.name+' shields '+foe.name+' from '+user.name)
  }
  /** What is left of a blow behind the shield of a friend, 0..1. */
  softens(id:string){const w=this.wards.find(w=>w.of===id&&!w.hit);if(!w)return 1;w.hit=true;return .3}

  // ---- Ground of their own, old scores, and the strong ----
  private claim(h:Haunt,c:Creature){this.lights.push({kind:'claim',t:0,life:5,at:[h.x,h.y+.12,h.z],tone:tone(c),r:max(2,h.r+1.6),a:c.id,seed:this.random()*9})}
  /** Somebody has settled at a place. Is it free, its own, or that of another one? */
  private ground(world:World){
    for(const h of world.haunts.list){
      const guest=PLACES[h.kind]&&world.haunts.guest(world,h)
      if(!guest||!this.able(world,guest))continue
      const land=landOf(world,h),holder=this.memory.holder(land),lord=holder?world.find(holder):undefined
      if(holder===guest.id)continue
      if(!holder){
        const map=land.split(':')[0]+':',owns=Object.entries(this.memory.book.lands).some(([k,id])=>id===guest.id&&k.startsWith(map))
        if(owns||!world.haunts.fond(guest,h))continue
        this.memory.hold(land,guest.id);this.claim(h,guest);this.say(world,guest.name+' makes '+PLACES[h.kind]+' its own ground');return
      }
      if(!lord||this.friends(lord,guest)||!this.able(world,lord)||this.quest||this.tired(world,'land '+land,100))continue
      if(this.fears(world,lord,guest)){
        this.memory.hold(land,guest.id);this.claim(h,guest);this.say(world,lord.name+' gives up '+PLACES[h.kind]+' to '+guest.name,5);return
      }
      this.quest={kind:'land',a:lord.id,b:guest.id,until:world.time+32,land,haunt:h}
      world.haunts.join(world,lord,guest);world.haunts.linger(guest.id,world.time+24);this.say(world,lord.name+' comes to defend '+PLACES[h.kind]+' against '+guest.name,5);return
    }
  }
  /** Somebody who lost sets out to even the score. */
  private avenge(world:World){
    const list=world.creatures.flatMap(a=>world.creatures.filter(b=>b!==a&&this.memory.grudge(a.id,b.id)&&this.able(world,a)&&this.able(world,b)&&!this.fears(world,a,b)&&apart(a,b)<48).map(b=>[a,b] as const))
    const pair=list[floor(this.random()*list.length)]
    if(!pair||this.tired(world,'avenge '+pair[0].id,150))return
    const [a,b]=pair,[won,lost]=this.memory.score(a.id,b.id)
    this.quest={kind:'revenge',a:a.id,b:b.id,until:world.time+30};world.haunts.join(world,a,b)
    this.say(world,a.name+' has not forgotten its defeat by '+b.name+' \u00b7 '+won+'\u2013'+lost,5)
  }
  /** Follow the two until they stand before each other. */
  private pursue(world:World){
    const {quest}=this
    if(!quest)return
    const a=world.find(quest.a),b=world.find(quest.b)
    if(!a||!b||!quest.begun&&(world.time>quest.until||!world.duels)){this.quest=undefined;return}
    if(quest.begun){if(!world.clash)this.quest=undefined;return}
    if(!this.able(world,a)||!this.able(world,b)||world.busy)return
    const d=apart(a,b),near=(a.radius+b.radius)*1.1+9
    if((d<near||world.time>quest.until-20&&d<28)&&world.meet(a,b))quest.begun=true
  }
  /** The weaker one makes room. It walks, it does not run. */
  private yield(world:World){
    for(const c of world.creatures){
      if(!this.able(world,c)||world.haunts.called(c.id))continue
      const lord=world.creatures.find(o=>o!==c&&!o.passage&&!o.hold&&apart(c,o)<7+(c.radius+o.radius)*1.2&&this.fears(world,c,o))
      if(!lord||this.tired(world,'awe '+c.id,75)||!world.haunts.retreat(world,c,lord))continue
      this.lights.push({kind:'awe',t:0,life:2.6,at:[lord.position[0],world.place.surface(lord.position[0],lord.position[2])+.12,lord.position[2]],tone:tone(lord),r:lord.radius+1,a:lord.id,seed:1})
      this.say(world,c.name+' keeps its distance from '+lord.name)
      return
    }
  }
  update(world:World,dt:number,quiet:boolean){
    for(let i=this.wards.length-1;i>=0;i--){
      const w=this.wards[i];w.t+=dt
      if(w.t<w.until+.9)continue
      this.wards.splice(i,1)
      const ally=world.find(w.ally),of=world.find(w.of),from=world.find(w.from)
      if(!ally||!of)continue
      this.aid(world,ally,of)
      // The danger is over: it answers the attacker, or goes to the side of its friend.
      const actor=world.social.actors.get(w.ally)
      if(from&&actor?.state==='roam'&&this.able(world,ally)&&!this.fears(world,ally,from)&&this.random()<.6)Object.assign(actor,{state:'charge',target:w.from,until:world.social.clock+700})
      else if(this.able(world,ally)&&apart(ally,of)>ally.radius+of.radius+3)world.haunts.join(world,ally,of)
    }
    for(const l of this.lights)l.t+=dt
    while(this.lights.length&&this.lights.some(l=>l.t>l.life))this.lights.splice(this.lights.findIndex(l=>l.t>l.life),1)
    if(!this.on)return
    this.peril(world)
    this.keep(world,dt)
    if(quiet)return
    this.pursue(world)
    if(world.clash||world.morph||world.busy)return
    if((this.look-=dt)<0){this.look=1.1;this.ground(world);if(world.creatures.length>2)this.yield(world)}
    if((this.next-=dt*(world.sign?.wrath?4:1))<0){this.next=45+this.random()*55;if(!this.quest&&world.duels)this.avenge(world);if(!this.quest)this.company(world)}
  }
  /** Friends that stand close greet each other with a light. */
  private company(world:World){
    const pair=world.creatures.flatMap((a,i)=>world.creatures.slice(i+1).filter(b=>this.friends(a,b)&&apart(a,b)<14&&this.able(world,a)&&this.able(world,b)).map(b=>[a,b] as const))[0]
    if(!pair)return
    const [a,b]=pair;a.notice(b.center);b.notice(a.center);this.memory.feel(a.id,b.id,.01)
    this.lights.push({kind:'bond',t:0,life:5,at:a.center,tone:tone(a),r:1,a:a.id,b:b.id,seed:this.random()*9})
  }
  /** Danger that is shared brings them closer. */
  private peril(world:World){
    const now=!!(world.colossus?.active||world.cataclysm?.active)
    if(now)for(const c of world.creatures)(this.danger??=new Set()).add(c.id)
    else if(this.danger){
      const pets=[...this.danger].map(id=>world.find(id)).filter(c=>!!c);this.danger=undefined
      pets.forEach((a,i)=>pets.slice(i+1).forEach(b=>this.feel(world,a,b,.08)))
    }
  }

  // ---- What can be seen of it ----
  draw(world:World){
    const {vfx,ground}=world.effects.stage,{time}=world
    for(const w of this.wards){
      const ally=world.find(w.ally),of=world.find(w.of),from=world.find(w.from)
      if(!ally||!of)continue
      const show=ramp(w.t,0,.25)*(1-ramp(w.t,w.until+.2,w.until+.9)),color=tone(ally),size=max(of.width,of.length*.6,of.height)*.62+.6,c=of.center
      const n:Vec3=from?[from.center[0]-c[0],from.center[1]-c[1],from.center[2]-c[2]]:[0,0,1],l=hypot(...n)||1,way=n.map(v=>v/l) as Vec3,front=add(c,way,size*.55)
      const struck=w.hit?ramp(w.t,w.until,w.until+.12)*(1-ramp(w.t,w.until+.1,w.until+.8)):0
      vfx.dome(front,way,size*(1+.08*struck),size*.5,color,(.7+.3*struck)*show,CARD.ward,{t:1,seed:(ally.id.length+w.of.length)%5})
      vfx.card(add(front,way,size*.2),size*(1.05+.5*struck),mix(color,WHITE,.4),(.35+.6*struck)*show,CARD.ring,{normal:way})
      if(struck)vfx.card(front,size*1.6,mix(color,WHITE,.6),struck*show,CARD.star,{spin:time})
      // Its own light flows over to its friend.
      for(let i=0;i<2;i++)vfx.tendril(ally.muzzle,front,.1+.03*scaleOf(ally),i?mix(color,WHITE,.5):color,.75*show,PIPE.coil,i*3+w.until,.16)
      vfx.card(ally.muzzle,.7*scaleOf(ally),color,.7*show,CARD.glow)
    }
    for(const l of this.lights){
      const p=l.t/l.life,show=ramp(p,0,.12)*(1-ramp(p,.66,1))
      if(l.kind==='claim'){
        vfx.card(l.at,l.r*(.7+.3*ramp(p,0,.3)),l.tone,.9*show,CARD.circle,{flat:true,spin:time*.12,seed:floor(l.seed),t:ramp(p,0,.45)})
        vfx.card(l.at,l.r*(1+1.6*ramp(p,.1,.7)),l.tone,.5*show*(1-p),CARD.wave,{flat:true})
        for(let i=0;i<8;i++){const a=i*PI/4+time*.1,d=l.r*.92;vfx.pipe([l.at[0]+cos(a)*d,l.at[1],l.at[2]+sin(a)*d],[l.at[0]+cos(a)*d,l.at[1]+2.2*ramp(p,.1,.4),l.at[2]+sin(a)*d],.05,mix(l.tone,WHITE,.35),.7*show,PIPE.column)}
      }else if(l.kind==='awe'){
        for(let i=0;i<2;i++){const q=max(0,min(1,p*1.25-i*.2));vfx.card(l.at,l.r*(1+2.4*q),l.tone,.5*sin(q*PI),CARD.wave,{flat:true})}
      }else if(l.kind==='calm'){
        const y=ground(l.at[0],l.at[2])+.1,fall=ramp(p,0,.16),low:Vec3=[l.at[0],y,l.at[2]]
        vfx.pipe([l.at[0],l.at[1]+26,l.at[2]],mix([l.at[0],l.at[1]+26,l.at[2]],low,fall),l.r*.5,l.tone,.7*show,PIPE.shaft);vfx.pipe([l.at[0],l.at[1]+26,l.at[2]],mix([l.at[0],l.at[1]+26,l.at[2]],low,fall),l.r*.13,mix(l.tone,WHITE,.6),.5*show,PIPE.column)
        vfx.card(low,l.r*(1.2+3.4*ramp(p,.12,.8)),l.tone,.8*(1-p),CARD.wave,{flat:true});vfx.card(low,l.r*1.7,mix(l.tone,GOLD,.35),.8*show,CARD.circle,{flat:true,spin:-time*.2,seed:floor(l.seed),t:ramp(p,.1,.4)})
        // A curtain of light between the two.
        vfx.dome([l.at[0],y,l.at[2]],[0,1,0],l.r*1.5,l.r*2.2,l.tone,.5*show,CARD.ward,{t:ramp(p,.08,.35),seed:2})
      }else{
        const a=world.find(l.a!),b=world.find(l.b!)
        if(!a||!b)continue
        const ta=tone(a),tb=tone(b),from=a.center,to=b.center
        for(let i=0;i<6;i++){
          const u=(p*1.6+i/6)%1,back=i%2,s=back?1-u:u,h=1.1*sin(s*PI)*(1+.25*cos(i*2.1)),at=add(mix(from,to,s),[0,1,0],h),s2=max(0,min(1,s+(back?.09:-.09))),tail=add(mix(from,to,s2),[0,1,0],1.1*sin(s2*PI)*(1+.25*cos(i*2.1)))
          vfx.pipe(tail,at,.06,back?tb:ta,.8*show*sin(u*PI),PIPE.streak+TAPER);vfx.ball(at,.09,mix(back?tb:ta,WHITE,.4),show*sin(u*PI),BALL.orb);vfx.card(at,.42,back?tb:ta,.5*show*sin(u*PI),CARD.glow)
        }
      }
    }
    // Two on their way to a fight carry its colour under their feet.
    const {quest}=this
    if(quest&&!quest.begun)for(const id of [quest.a,quest.b]){
      const c=world.find(id);if(!c||c.passage)continue
      const at:Vec3=[c.position[0],ground(c.position[0],c.position[2])+.1,c.position[2]],r=c.radius*1.35+.4
      vfx.card(at,r,quest.kind==='land'&&id===quest.a?mix(tone(c),GOLD,.3):WRATH,.34+.12*sin(time*3),CARD.seal,{flat:true,spin:time*(id===quest.a?.3:-.3)})
    }
  }
}
const tone=(c:Creature)=>powerOf(c).tone
/** The name of a place in the book: its map, its kind and where it is. */
export const landOf=(world:World,h:Haunt)=>world.place.region.id+':'+h.kind+':'+round(h.x)+':'+round(h.z)
