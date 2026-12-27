import type {Vec3} from './gl'
import {CARD} from './vfx'
import type {Creature,World} from './world'

const {sin,cos,PI,min,hypot,atan2,exp}=Math
/** How long the traveller kneels, and how long the circles wait for an answer. */
export const KNEEL=3.4,PATIENCE=45

/** Whoever kneels at the altar can call a legend that is not here, and so does every task that is finished. The circles of `magic.ts` open first, then the legend comes. */
export class Prayer{
  /** Seconds since the traveller knelt down, or -1. */
  private age=-1
  private asked=false
  /** Seconds spent waiting for the legend that was called. */
  private waits=-1
  /** Another prayer is to follow this one. */
  private more=false
  /** A finished task calls as well. What it calls is a visitor; what a prayer calls stays. */
  private due=false
  /** Everybody is here, so one of them is to come again. */
  private again=false
  /** Something to tell the viewer, once. */
  news?:string
  /** The legend that answers, until it is there. */
  guest?:string
  get praying(){return this.age>=0}
  /** Whether somebody is called or on the way. */
  get busy(){return this.praying||this.waits>=0||!!this.guest||this.due}
  /** A task is finished: call somebody, unless somebody is on the way already. */
  invoke(world:World){if(world.creatures.length&&!this.busy)this.due=true}
  /** Whether the traveller stands on the mountain, in front of the altar. */
  near(world:World){const {hero}=world,at=world.place.temple;return !!at&&!hero.ride&&hero.ground&&hero.y>at.top-.35&&hypot(hero.x-at.x,hero.z-at.z)<at.wide+.25}
  /** Kneel down. It answers why not, when nothing can come of it. */
  begin(world:World){
    if(!this.near(world))return world.place.temple?'Climb the stair around the mountain to the altar to pray':'There is no altar on this map'
    // Whoever asks while the circles are open prays again as soon as that legend is there.
    if(this.praying||this.waits>=0||this.guest){const more=!this.more;this.more=true;return more?'The next prayer begins when this legend has come':'The circles are still open'}
    this.kneel()
  }
  private kneel(){this.age=0;this.more=this.asked=false}
  update(world:World,dt:number){
    const {hero}=world,at=world.place.temple
    hero.kneels+=((this.praying&&this.age<KNEEL-.5?1:0)-hero.kneels)*(1-exp(-dt*5));if(hero.kneels<.004)hero.kneels=0
    if(!at)return
    if(hero.kneels>.02)world.effects.stage.vfx.card([hero.x,hero.y+.05,hero.z],.75,[1,.86,.5],.8*hero.kneels,CARD.circle,{flat:true,spin:world.time*.4,t:min(1,hero.kneels*1.2),seed:3})
    if(this.praying){
      this.age+=dt
      // It faces the altar.
      const want=atan2(at.x-hero.x,at.z-hero.z);if(hypot(at.x-hero.x,at.z-hero.z)>.2)hero.yaw+=atan2(sin(want-hero.yaw),cos(want-hero.yaw))*(1-exp(-dt*6))
      if(!this.asked&&this.age>2.2){this.asked=true;this.call(world,true)}
      if(this.age>KNEEL)this.age=-1
      if(hero.y<at.top-1)this.age=-1
    }
    // A task has waited until nothing else goes on at the altar.
    if(this.due&&!this.praying&&this.waits<0&&!this.guest){this.due=false;this.call(world,false)}
    if(this.waits>=0){
      this.waits+=dt
      if(this.again)this.recall(world)
      if(this.waits>PATIENCE){this.waits=-1;this.again=false;if(world.gathering)world.gathering.called=undefined;this.news='Nobody came through the circles this time'}
    }
    if(this.guest&&!world.find(this.guest)?.passage)this.guest=undefined
    if(this.more&&!this.praying&&this.waits<0&&!this.guest){if(this.near(world))this.kneel();else this.more=false}
  }
  /** Call somebody who is not here, or let one who is come again. `stays`: it was a prayer, so it stays for good. */
  call(world:World,stays:boolean,wish?:string){
    const {gathering}=world,member=gathering?.absent(wish)
    if(member&&gathering){gathering.called=member;gathering.binds=stays;this.waits=0;this.news='The circles open · they call '+(member.name??member.forms[0]);return}
    // Everybody is here already. Then one of them comes again, in all its glory, as soon as it is free.
    this.again=true;this.waits=0;this.recall(world)
  }
  private recall(world:World){
    const free=world.creatures.filter(c=>world.idle(c)&&!c.passage&&!c.aura),pet=free[Math.floor(world.random()*free.length)]
    const spot=pet&&this.spot(world,pet)
    if(!spot)return
    this.again=false;this.waits=-1;world.shift(pet,...spot,true);this.guest=pet.id;this.news='The circles open · they call '+pet.name
  }
  /** The legend is ready to come. */
  answer(world:World,pet:Creature){this.waits=-1;this.guest=pet.id}
  /** Open ground before the mountain, on the side of the stair, where the traveller can see it come. */
  spot(world:World,pet:Creature):[number,number]|undefined{
    const at=world.place.temple
    if(!at)return
    const {place}=world,room=at.peak.wide+pet.radius+1.6,view=world.gaze?world.hero.yaw:PI/2-at.door;let best:[number,number]|undefined,least=1/0
    for(let i=0;i<30;i++)for(const far of [0,2,4.5,7.5,12,18,26]){
      const a=i/30*PI*2,r=room+far,x=at.x+sin(a)*r,z=at.z+cos(a)*r
      if(hypot(x,z)>place.radius*.93||!pet.canStand(x,z))continue
      if(world.creatures.some(c=>c!==pet&&hypot(c.position[0]-x,c.position[2]-z)<c.radius+pet.radius+1))continue
      const side=atan2(at.bell[0]-at.x,at.bell[2]-at.z),cost=far*.32+(Math.abs(atan2(sin(a-side),cos(a-side)))<.7?1.5:0)+Math.abs(atan2(sin(a-view),cos(a-view)))*1.6+(pet.centered||pet.stature.habitat==='sea'?0:Math.abs(place.surface(x,z)-place.surface(at.x+sin(a)*at.peak.wide*1.3,at.z+cos(a)*at.peak.wide*1.3))*.3)
      if(cost<least){least=cost;best=[x,z]}
    }
    return best
  }
}
