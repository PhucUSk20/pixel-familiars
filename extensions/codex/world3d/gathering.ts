import {CHANGES,LINEUPS,type Lineup,type Member} from './evolution'
import type {World} from './world'

/** Everybody who may turn up in the Grand Arena. */
export const ARENA:Lineup={gen:0,label:'Arena',members:LINEUPS.flatMap(l=>l.members)}
/** How many share the island when nobody lives there. Those who live there and those who were called by a prayer have no limit; visitors only fill up the rest. */
export const CROWD=8
const lineOf=(id:string)=>LINEUPS.find(l=>l.members.some(m=>m.id===id))

export function shuffled<T>(list:readonly T[],random:()=>number){
  const out=[...list]
  for(let i=out.length-1;i>0;i--){const k=Math.floor(random()*(i+1));[out[i],out[k]]=[out[k],out[i]]}
  return out
}

/** Decides who comes to the arena and who leaves. It draws from a shuffled bag, so everybody has a turn. */
export class Gathering {
  /** Who should come next. The page loads the model; until then nobody enters. */
  wanted?:Member
  /** Who was called by a prayer. It comes before all others, also when the island is full. */
  called?:Member
  /** Whether the one who is called stays for good. A finished task calls a visitor only. */
  binds=true
  /** Everybody who answered a prayer. They stay as long as the island is open. */
  readonly answered=new Set<string>()
  /** The pet the viewer is looking at closely. It stays. */
  keep?:string
  crowd=2
  private bag:Member[]=[]
  private leaves=new Map<string,number>()
  private next:number
  constructor(private world:World,private cast:Member[],private random:()=>number){
    this.invite(cast)
    this.next=world.time+3
  }
  /** A new guest list. Pets that are no longer on it go home, one after the other. */
  invite(cast:Member[]){
    const listed=(m:Member)=>cast.some(c=>c.id===m.id)
    this.cast=cast;this.bag=this.bag.filter(listed)
    if(this.wanted&&!listed(this.wanted))this.wanted=undefined
    // Leave at least one pet out when there are few, or nobody would ever come or go.
    this.crowd=Math.min(CROWD,Math.max(2,cast.length-1))
  }
  /** Somebody who is not here, for a prayer. Those who live here come first. */
  absent(wish?:string){return wish===undefined?this.pick():this.cast.find(m=>m.id===wish&&!this.world.knows(m.id))}
  invited(id:string){return this.cast.some(m=>m.id===id)}
  /** Forget a pet whose model cannot be shown. */
  drop(id:string){this.cast=this.cast.filter(m=>m.id!==id);this.bag=this.bag.filter(m=>m.id!==id);if(this.wanted?.id===id)this.wanted=undefined;if(this.called?.id===id)this.called=undefined}
  /** Whether it is here for good, or only passing through. */
  private settled=(c:{id:string})=>this.world.stays(c.id)||this.answered.has(c.id)
  /** How many visitors may be here besides them. */
  private get room(){
    const {creatures,sanctuary}=this.world
    // Keep a third spot open while the bell is waiting for its first seal.
    const limit=sanctuary&&!sanctuary.fading&&!sanctuary.seals?Math.max(3,this.crowd):this.crowd
    return Math.max(Math.min(2,limit),limit-creatures.filter(this.settled).length)
  }
  private pick(){
    const here=(m:Member)=>this.world.knows(m.id),absent=this.cast.filter(m=>!here(m))
    if(!absent.length)return
    // Those who live here come before any visitor.
    const home=absent.find(m=>this.world.stays(m.id))
    if(home)return home
    // Old rivals and companions like to follow each other.
    const kin=absent.filter(m=>this.world.creatures.some(c=>lineOf(c.id)===lineOf(m.id)))
    if(kin.length&&this.random()<.35)return kin[Math.floor(this.random()*kin.length)]
    this.bag=this.bag.filter(m=>!here(m))
    if(!this.bag.length)this.bag=shuffled(absent,this.random)
    return this.bag.pop()
  }
  update(){
    const {world}=this,{time,creatures}=world
    for(const c of creatures)if(!this.leaves.has(c.id))this.leaves.set(c.id,time+45+this.random()*55)
    for(const id of this.leaves.keys())if(!world.knows(id)){this.leaves.delete(id);this.answered.delete(id)}
    // One event at a time: nobody walks in on a duel or a transformation.
    if(world.clash||world.morph||world.busy)return
    if(this.called){
      const {called}=this;this.wanted=called
      if(world.knows(called.id)){this.called=this.wanted=undefined;return}
      if(!world.ready(called.forms[0]))return
      const pet=world.summon(called,true)
      this.called=this.wanted=undefined;this.next=time+12
      if(pet){if(this.binds)this.answered.add(pet.id);for(const c of creatures)if(c!==pet&&this.leaves.get(c.id)!<time+14)this.leaves.set(c.id,time+14)}
      return
    }
    const uninvited=creatures.filter(c=>!this.cast.some(m=>m.id===c.id))
    if(uninvited.some(c=>world.dismiss(c.id))){this.next=Math.min(this.next,time+2);return}
    if(uninvited.length&&creatures.length>this.crowd)return
    // Those who live here always find room. A visitor waits until another one has left.
    const guests=creatures.filter(c=>!this.settled(c)),missing=this.cast.some(m=>world.stays(m.id)&&!world.knows(m.id))
    if(!uninvited.length&&!missing&&guests.length>=this.room&&this.cast.length>creatures.length){
      const tired=guests.find(c=>(guests.length>this.room||this.leaves.get(c.id)!<time)&&c.id!==this.keep&&world.dismiss(c.id))
      if(tired)this.next=time+3+this.random()*2
      return
    }
    if(this.wanted&&!world.stays(this.wanted.id)&&this.cast.some(m=>world.stays(m.id)&&!world.knows(m.id)))this.wanted=undefined
    this.wanted??=this.pick()
    if(this.wanted&&time>this.next&&world.ready(this.wanted.forms[0])){
      world.summon(this.wanted)
      this.wanted=undefined;this.next=time+(creatures.length<5||missing?1.5+this.random()*2:4+this.random()*5)
    }
  }
}
/** Whether this body holds another pet, which must come out before it may leave. */
export const carries=(id:string,away:ReadonlyMap<string,unknown>)=>CHANGES.some(c=>c.with&&away.has(c.with)&&LINEUPS.some(l=>l.members.some(m=>m.id===id&&m.forms.includes(c.to))))
