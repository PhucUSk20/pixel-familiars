import type {AncientSound} from './ancient-sound'
import {environment,type Surroundings} from './acoustics'
import type {Call} from './bell'
import type {Vec3} from './gl'
import {BORN} from './advents'
import {MOVES,type Kind} from './moves'
import type {Slot} from '../spark-glb'
import {typesOf} from './lore'
import {SIM_SCALE,moveOf} from './effects'
import type {World} from './world'
import {BREAK} from './terastal'

/** The voice of a pet: a beast growls, a mind sings, a machine hums. */
export type Voice='beast'|'mind'|'machine'
export type Cue={pan:number;loud:number;call?:Call;combat?:boolean}&(
  {kind:'ancient';effect:AncientSound;variant:number}|{kind:'roar';form?:Slot;voice:Voice;size:number;seed:number}|{kind:'cast'|'hit';of:Kind;size:number}|{kind:'step';wet:boolean;size:number}|
  {kind:'change';seconds:number}|{kind:'tera';seconds:number}|{kind:'gate'|'thunder'|'duel'|'blast'|'passed'|'failed'|'bell'|'crystal'})
/** What sounds all the time, each 0..1. */
export type Air=Partial<Surroundings>&{wind:number;rain:number;water:number;beam:number;storm:number}
/** Where something is on screen, 0..1 from the top left. */
export type Ear=(at:Vec3)=>{x:number;y:number}

const MACHINES=new Set(['Miraidon','Miraidon Ultimate Mode','Necrozma','Necrozma Dusk Mane','Necrozma Dawn Wings','Regigigas','Eternatus','Eternamax Eternatus'])
export function voiceOf(form:Slot):Voice{
  const types=typesOf(form)
  return MACHINES.has(form)?'machine':types.includes('psychic')&&!types.includes('dragon')||types.includes('fairy')?'mind':'beast'
}
const seedOf=(name:string)=>{let h=7;for(const c of name)h=(h*31+c.charCodeAt(0))%9973;return h/9973}
const {hypot,exp,max,min}=Math
/** Watches the world and names what can be heard. It makes no sound itself, so tests run it in Node. */
export class Listener {
  readonly air:Air={wind:0,rain:0,water:0,beam:0,storm:0}
  private born=new WeakSet<object>()
  private roaring=new Set<string>()
  private spells=new Set<number>()
  private bursts=new WeakSet<object>()
  private known=new WeakSet<object>()
  private passed=false
  private failing=false
  private bolts=0
  private strokes=0
  private stones=0
  private arrivals=0
  private world?:World
  private locationAt=-1
  private walking=false
  hear(world:World,ear:Ear,walking=false):Cue[]{
    const cues:Cue[]=[],fresh=(thing:object|undefined)=>!!thing&&!this.known.has(thing)&&!!this.known.add(thing)
    const place=(at:Vec3,loud=1)=>{
      const {x,y}=ear(at),off=max(0,hypot(x-.5,y-.5)-.6)
      return {pan:max(-.8,min(.8,(x-.5)*1.4)),loud:loud*exp(-off*1.8)}
    }
    // Whatever is already going on in a new world is not news.
    const quiet=this.world!==world
    if(quiet){this.world=world;this.roaring.clear();this.spells.clear();this.bolts=world.skies.bolts;this.strokes=world.bell.strokes;this.stones=world.terastal.broken;this.arrivals=world.terastal.arrivals;this.failing=world.vigil.work.failing;this.passed=world.vigil.celebrating}
    const sizeOf=(id:string|undefined)=>{const c=world.find(id);return c?max(c.height,c.length*.8):3}
    for(const c of world.creatures){
      if(c.roar>.3){if(!this.roaring.has(c.id)){this.roaring.add(c.id);const form=c.species.name as Slot;cues.push({kind:'roar',form,voice:voiceOf(form),size:max(c.height,c.length*.8),seed:seedOf(form),...place(c.center)})}}
      else if(c.roar<.1)this.roaring.delete(c.id)
      if(c.hop==='down'){const [x,,z]=c.position;cues.push({kind:'step',wet:world.place.wet(x,z),size:c.height,...place(c.position,.6)})}
      if(fresh(c.passage)&&!c.passage!.grand){const p=c.passage!;cues.push(p.advent&&!p.out?{kind:'change',seconds:BORN,...place(c.center)}:{kind:'gate',...place(c.center,.8)})}
      // A legend that was called breaks out with a blow, and with thunder.
      const {passage:p}=c;if(p?.advent&&!p.out&&p.t>BORN&&!this.born.has(p)){this.born.add(p);cues.push({kind:'blast',...place(c.center)},{kind:'thunder',combat:true,...place(c.center,.9)})}
    }
    const alive=new Set<number>()
    const {spell,burst}=world.mounted
    for(const s of spell?[...world.social.spells,spell]:world.social.spells){
      alive.add(s.id)
      if(this.spells.has(s.id))continue
      this.spells.add(s.id)
      const of=MOVES[moveOf(s)??'']?.kind,pet=world.find(s.owner)
      if(of&&pet)cues.push({kind:'cast',of,size:sizeOf(s.owner),...place(pet.center)})
      if(pet&&moveOf(s)==='Tera Starstorm')cues.push({kind:'crystal',...place(pet.center)})
    }
    for(const id of this.spells)if(!alive.has(id))this.spells.delete(id)
    for(const b of burst?[...world.social.bursts,burst]:world.social.bursts){
      if(this.bursts.has(b))continue
      this.bursts.add(b)
      const of=b.moveIndex===undefined?undefined:MOVES[moveOf(b)??'']?.kind
      if(of)cues.push({kind:'hit',of,size:sizeOf(b.owner),...place([b.x/SIM_SCALE,b.z/SIM_SCALE,b.y/SIM_SCALE])})
    }
    // Glass that grows, and glass that breaks.
    const {terastal}=world
    if(terastal.arrivals>this.arrivals&&terastal.rising)cues.push({kind:'tera',seconds:BREAK,...place(terastal.rising.center)})
    if(terastal.broken>this.stones){const pet=world.creatures.find(c=>terastal.of(c.id));if(pet)cues.push({kind:'crystal',...place(pet.center,.9)})}
    this.arrivals=terastal.arrivals;this.stones=terastal.broken
    if(fresh(world.morph))cues.push({kind:'change',seconds:(world.morph!.back?2600:world.morph!.change.ms)/1000,...place(world.morph!.pet.center)})
    for(const c of world.creatures)if(fresh(c.aura))cues.push({kind:'change',seconds:2.4,...place(c.center,.7)})
    if(fresh(world.clash))cues.push({kind:'duel',...place(world.find(world.clash!.sides[0][0].id)?.center??[0,0,0])})
    const {end}=world.clash??{}
    if(end?.landed&&fresh(end))cues.push({kind:'blast',...place(world.clash!.at)})
    // An Ancient is heard from behind the island.
    for(const {effect,at,loud,variant} of world.colossus?.sounds.splice(0)??[]){
      const position=place(at,loud)
      cues.push({kind:'ancient',effect,variant,pan:position.pan,loud:Math.max(loud*.76,position.loud)})
    }
    for(const {kind,at,loud,seconds} of world.cataclysm?.sounds.splice(0)??[])cues.push({...(kind==='change'?{kind,seconds:seconds??5}:{kind}),...place(at,loud)})
    for(const {at,loud,...cue} of [...world.ruin?.sounds.splice(0)??[],...world.sign?.sounds.splice(0)??[]])cues.push({...cue,...place(at,loud)})
    // The bell is heard everywhere on the island.
    if(world.bell.strokes>this.strokes&&world.place.temple){const {pan}=place(world.place.temple.bell);cues.push({kind:'bell',call:world.bell.lastCall,pan:pan*.5,loud:world.bell.lastCall==='asked'?.5:1})}
    this.strokes=world.bell.strokes
    const {celebrating,work}=world.vigil,{now,bolts}=world.skies
    if(celebrating&&!this.passed)cues.push({kind:'passed',pan:0,loud:1})
    if(work.failing&&!this.failing)cues.push({kind:'failed',pan:0,loud:1})
    this.passed=celebrating;this.failing=work.failing
    if(bolts>this.bolts)cues.push({kind:'thunder',pan:0,loud:.5+.5*now.storm})
    this.bolts=bolts
    if(quiet||walking!==this.walking||world.time>=this.locationAt){
      this.walking=walking;this.locationAt=world.time+.12
      Object.assign(this.air,environment(world,ear,walking))
    }
    Object.assign(this.air,{wind:.35+.4*now.gloom+.35*now.snow,rain:now.rain,storm:now.storm,beam:world.clash?.firing?world.clash.heat:0})
    // While time stands still there is hardly a sound.
    const {cataclysm}=world;if(cataclysm){const hush=1-.93*(cataclysm.frozen?cataclysm.grey:0);for(const k of Object.keys(this.air) as (keyof Air)[])if(typeof this.air[k]==='number')(this.air as Record<string,number>)[k]*=hush;if(cataclysm.kind==='storm'){this.air.wind=max(this.air.wind,1.1*cataclysm.might);this.air.storm=max(this.air.storm,.8*cataclysm.might)}if(cataclysm.kind==='flood')this.air.water=max(this.air.water,.8*min(1,max(0,cataclysm.level)))}
    return quiet?[]:cues
  }
}
