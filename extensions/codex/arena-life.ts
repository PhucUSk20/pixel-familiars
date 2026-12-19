import {PortalParadoxLife,type EncounterKind} from './portal-paradox-life'
import {autoSkills} from './auto-repertoire'
import {RiderLife} from './rider-life'
import {AvianLife} from './avian-life'
import {GalarLife} from './galar-life'
import {KalosLife} from './kalos-life'
import {UnovaLife} from './unova-life'
import {ultraHitTime} from './ultra-battle'
import {SunMoonLife} from './sun-moon-life'
import {NecrozmaLife} from './necrozma-life'
import { CreationLife } from './creation-life'
import { ArceusLife, judgmentHitTime } from './arceus-life'
import { DeoxysLife } from './deoxys-life'
import { RayDeoxysDuel } from './ray-deoxys-duel'
import type { MegaAction } from './mega-rayquaza'
import type { GroudonAction } from './primal-groudon'
import type { KyogreAction } from './primal-kyogre'
import { FREE_PROFILES, FreeLife, type FreeCast, type FreeId, type FreeWorld } from './free-life'
import type { BlockableEncounter } from './hidden-pets'

/** Visiting groups and the free-life id of each member, in their authored order. */
export const FREE_GROUP_IDS = {
  creation: ['palkia', 'dialga', 'giratina'], sunMoon: ['lunala', 'solgaleo'], unova: ['reshiram', 'zekrom', 'kyurem'],
  kalos: ['xerneas', 'yveltal', 'zygarde'], galar: ['zacian', 'zamazenta', 'eternatus'], avian: ['hooh', 'lugia'],
  rider: ['mewtwo', 'terapagos', 'calyrex', 'heatran'], hoopa: ['hoopa', 'latias', 'latios'], paradox: ['koraidon', 'miraidon'],
} as const satisfies Record<string, readonly FreeId[]>
export type FreeGroupKey = keyof typeof FREE_GROUP_IDS
type StagePet = { x: number; y: number; right: boolean }
/** A visitor taking part in free life, with the drawn offset of its group. */
export interface FreeMember { readonly id: FreeId; readonly group: FreeGroupKey; readonly pet: StagePet; readonly offset: { x: number; y: number } }
interface FreeVisit { readonly key: FreeGroupKey; readonly group: { readonly active: boolean; readonly held: boolean; readonly stage: string; leave(): void }; hold(): void; members(): FreeMember[] }
/** How long visitors stay to live freely before their authored departure. */
const FREE_STAY_MS = 40000
const FREE_STAY_SPREAD_MS = 30000
/** Rayquaza's everyday flight lane and the altitudes it may reach to meet a partner (sprite origin y). Auto keeps a tall sky, so it cruises high. */
const RAY_LANE_HIGH = -200
const RAY_LANE_LOW = -104
const RAY_HIGH = -240
const RAY_LOW = -60
const RAY_MEET_ABOVE = 40
/** A hit shoves the pet away from its attacker; the shove fades out over a few hundred milliseconds. */
const KNOCK_SPEED = 240
const KNOCK_LIFT = 60
const KNOCK_DECAY_MS = 170
/** Personal space: half-width and half-height of each pet's body ellipse. Nobody stays inside another's. */
const SPACE: Readonly<Record<string, readonly [number, number]>> = { groudon: [125, 70], kyogre: [125, 55], ray: [85, 55], eternatus: [100, 80], lugia: [90, 62], hooh: [88, 62], giratina: [90, 62] }
const SPACE_DEFAULT: readonly [number, number] = [76, 58]
/** Speed at which overlapping pets drift apart at full overlap. */
const SEPARATION_SPEED = 90
/** Newcomers make room; pets already on stage barely move. */
const NEWCOMER_MS = 15000
/** Flying visitors drift up and down within this band around where they arrived. */
const DRIFT_UP = 44
const DRIFT_DOWN = 28
const DRIFT_SPEED = 12
/** Sprite origins lower than this stand on the ground or sea and stay in a narrow ground lane. */
const GROUND_ORIGIN_Y = -20
/** The highest sprite origin of the authored three-tier sky; nobody drifts above it. */
const SKY_TOP_ORIGIN = -355

export type ArenaMode = 'play' | 'duel' | 'rest'
type Wanderer<A> = { x: number; y: number; targetX: number; targetY: number; right: boolean; action: A; until: number; revision: number }
/** Autonomous local life. Coordinates are sprite origins, not pet centres. */
export class ArenaLife {
  mode: ArenaMode = 'play'
  /** 'skirmish' marks an unscripted fight between residents in Auto mode. */
  state: 'roam' | 'skirmish' | 'approach' | 'duel' | 'rest' | 'divine' | 'cosmic' = 'roam'
  clock = 0
  groundState: 'approach' | 'fight' = 'approach'
  groundTurn = 0
  groundElapsed = 0
  duelElapsed = 0
  turn = 0
  opponent: 'ray' | 'kyogre' | 'deoxys' = 'kyogre'
  kyogre: Wanderer<KyogreAction> = { x:-15,y:50,targetX:15,targetY:50,right:true,action:'swim',until:7500,revision:0 }
  ray: Wanderer<MegaAction> = { x: 104.64, y: -120, targetX: 104.64, targetY: -120, right: true, action: 'fly', until: 6500, revision: 0 }
  groudon: Wanderer<GroudonAction> = { x: 224, y: 44, targetX: 130, targetY: 44, right: false, action: 'walk', until: 9000, revision: 0 }
  private autoEpic=false
  private backgroundStarted=false
  private portalAt=0
  private riderAt=0
  private paradoxAt=0
  private originTimes=new Map<string,number>()
  private originPending=new Map<string,number>()
  originAge(id:string){
    const at=this.originTimes.get(id)
    return at===undefined||this.clock<at||!this.freeStays.has('creation')?undefined:this.clock-at
  }
  private scheduleVisitors(){
    this.portalAt=this.clock+5000+this.random()*6000
    this.riderAt=this.clock+13000+this.random()*7000
    this.paradoxAt=this.clock+70000+this.random()*30000
    this.creation.nextVisit=this.clock+24000+this.random()*11000
  }
  get residentDuel(): boolean {return !this.arceus.active&&!this.ultraBoss&&(this.mode==='duel'||this.autoEpic||(this.creation.active||this.sunMoon.active||this.unova.active||this.kalos.active||this.galar.active||this.avian.active||this.rider.active||this.hoopa.active||this.paradox.active)&&this.backgroundStarted)}
  private ultraJoinChance=.3
  private ultraAfterArceus=Infinity
  private allUltraAt=Infinity
  private allArceusAt=Infinity
  get summoningAll():boolean{return Number.isFinite(this.allArceusAt)}
  private ultraArceusAt=Infinity
  private ultraCreationAt=Infinity
  get ultraBoss():boolean {return this.necrozma.battle.active&&!this.necrozma.battle.allied&&!this.necrozma.battle.waitingForArceus&&!this.arceus.active}
  get unovaTargetIndex():number {return this.celestialTargetIndex+(this.sunMoon.active?2:0)}
  get kalosTargetIndex():number {return this.unovaTargetIndex+(this.unova.active?3:0)}
  get galarTargetIndex():number {return this.kalosTargetIndex+(this.kalos.active?3:0)}
  get avianTargetIndex():number {return this.galarTargetIndex+(this.galar.active?3:0)}
  get riderTargetIndex():number {return this.avianTargetIndex+this.avian.visiblePets.length}
  get portalTargetIndex():number {return this.riderTargetIndex+(this.rider.active?4:0)}
  get paradoxTargetIndex():number {return this.portalTargetIndex+(this.hoopa.active?3:0)}
  get ultraTargetIndex():number {return this.paradoxTargetIndex+(this.paradox.active?2:0)}
  private creationAfterArceus = Infinity
  private divineRetreats: { x: number; direction: number }[] = []
  readonly hoopa=new PortalParadoxLife('hoopa')
  /** Encounters with a member hidden by the `pixelPet.hiddenPets` setting. */
  private blocked:ReadonlySet<BlockableEncounter>=new Set()
  readonly paradox=new PortalParadoxLife('paradox')
  readonly rider:RiderLife
  readonly avian:AvianLife
  readonly galar:GalarLife
  readonly kalos:KalosLife
  readonly unova:UnovaLife
  readonly sunMoon: SunMoonLife
  readonly necrozma: NecrozmaLife
  readonly creation: CreationLife
  readonly arceus: ArceusLife
  readonly deoxys: DeoxysLife
  readonly airDuel: RayDeoxysDuel
  width = 480
  get coast(): number { return this.width * 208 / 480 }
  get groundMin(): number { return this.coast - 118 }
  get groundMax(): number { return Math.max(this.groundMin,Math.min(this.width-250,this.width*.66-154)) }
  get duelGroundX(): number { return Math.max(this.groundMin, Math.min(this.groundMax, this.width*.57-154)) }
  get swimMax(): number { return Math.max(-20,this.coast-188) }
  get duelKyogreX(): number { return Math.max(-40,Math.min(this.swimMax,this.width*.34-128,this.airDuel.rayX+96-70-128)) }
  get duelRayY(): number { return -120 }
  resize(width: number): void {
    if (!Number.isFinite(width) || width < 480 || width === this.width) return
    const remainingRetreat = (this.arceus.active||this.ultraBoss) ? this.divinePets().map((pet,index)=>(this.divineRetreats[index]?.x??pet.x)-pet.x) : []
    const ratio=(this.arceus.active||this.ultraBoss)?1:width/this.width
    for(const [pet,center] of [[this.ray,96],[this.kyogre,128],[this.groudon,154]] as const){pet.x=(pet.x+center)*ratio-center;pet.targetX=(pet.targetX+center)*ratio-center}
    this.deoxys.x=(this.deoxys.x+96)*ratio-96;this.deoxys.target=(this.deoxys.target+96)*ratio-96
    this.width = width
    this.deoxys.resize(width); this.airDuel.resize(width); this.creation.resize(width);this.sunMoon.resize(width);this.unova.resize(width);this.kalos.resize(width);this.galar.resize(width);this.rider.resize(width);this.avian.resize(width);this.necrozma.resize(width);this.hoopa.resize(width);this.paradox.resize(width)
    const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
    this.ray.x = clamp(this.ray.x, 4, width - 196)
    this.ray.targetX = clamp(this.ray.targetX, 4, width - 196)
    this.groudon.x = clamp(this.groudon.x, this.groundMin, this.groundMax)
    this.groudon.targetX = clamp(this.groudon.targetX, this.groundMin, this.groundMax)
    this.kyogre.x = clamp(this.kyogre.x,-40,this.swimMax)
    this.kyogre.targetX = clamp(this.kyogre.targetX,-40,this.swimMax)
    if (this.mode === 'duel') {
      this.groundState='approach'; this.groudon.targetY=44;this.groudon.targetX=this.duelGroundX; this.kyogre.targetX=this.duelKyogreX
      this.setGroudon('walk'); this.setKyogre('swim'); return
    }
    if (this.arceus.active||this.ultraBoss) {
      this.divineRetreats = this.divinePets().map((pet,index)=>{
        const [min,max]=this.divineBounds(index)
        return {x:clamp(pet.x+(remainingRetreat[index]??0),min,max),direction:this.divineRetreats[index]?.direction??1}
      })
      return
    }
  }
  /** Camera zoom remaps sprite centres, never habitat-clamps a stationary pet sideways. */
  resizeCamera(width: number, ratio: number): void {
    if(!Number.isFinite(width)||width<480||!Number.isFinite(ratio)||ratio<=0)return
    const offsets=[96,96,128,154,96,96,96,96,96,96,96,96,96], pets=this.divinePets()
    pets.forEach((pet,index)=>{pet.x=(pet.x+(offsets[index]??96))*ratio-(offsets[index]??96)})
    for(const [pet,offset] of [[this.ray,96],[this.kyogre,128],[this.groudon,154]] as const)pet.targetX=(pet.targetX+offset)*ratio-offset
    this.deoxys.target=(this.deoxys.target+96)*ratio-96
    this.deoxys.meteorX*=ratio
    this.divineRetreats.forEach((goal,index)=>{goal.x=(goal.x+(offsets[index]??96))*ratio-(offsets[index]??96)})
    this.width=width;this.deoxys.width=width
    // Keep inactive visitor placement centred for the next summon without moving active ones.
    for(const visit of [this.hoopa,this.paradox]){const positions=visit.pets.map(p=>p.x);visit.resize(width);if(visit.active)visit.pets.forEach((p,i)=>{p.x=positions[i]})}
    const riderPositions=this.rider.pets.map(pet=>pet.x);this.rider.resize(width);if(this.rider.active)this.rider.pets.forEach((pet,i)=>{pet.x=riderPositions[i]})
    const avianPositions=this.avian.pets.map(pet=>pet.x);
    const galarPositions=this.galar.pets.map(pet=>pet.x);this.galar.resize(width);this.avian.resize(width);this.avian.pets.forEach((pet,i)=>{pet.x=avianPositions[i]});if(this.galar.active)this.galar.pets.forEach((pet,i)=>{pet.x=galarPositions[i]})
    const kalosPositions=this.kalos.pets.map(pet=>pet.x);this.kalos.resize(width);if(this.kalos.active)this.kalos.pets.forEach((pet,i)=>{pet.x=kalosPositions[i]})
    const unovaPositions=this.unova.pets.map(pet=>pet.x);this.unova.resize(width);if(this.unova.active)this.unova.pets.forEach((pet,i)=>{pet.x=unovaPositions[i]})
    const celestialPositions=[this.sunMoon.lunala.x,this.sunMoon.solgaleo.x];this.sunMoon.resize(width);if(this.sunMoon.active){this.sunMoon.lunala.x=celestialPositions[0];this.sunMoon.solgaleo.x=celestialPositions[1]}
    const positions=[this.creation.palkia.x,this.creation.dialga.x,this.creation.giratina.x]
    this.creation.resize(width)
    if(this.creation.active){this.creation.palkia.x=positions[0];this.creation.dialga.x=positions[1];this.creation.giratina.x=positions[2]}
    this.airDuel.width=width
    if(this.necrozma.active&&!this.necrozma.battle.allied)this.necrozma.actor.x=(this.necrozma.actor.x+96)*ratio-96
    else if(!this.necrozma.active)this.necrozma.resize(width)
    this.necrozma.width=width
  }
  get celestialTargetIndex():number {return 4+(this.creation.active?(this.creation.trio?3:2):0)}
  private divinePets(): { x: number; y: number }[] { return [this.ray, this.deoxys, this.kyogre, this.groudon, ...(this.creation.active ? [this.creation.palkia,this.creation.dialga,...(this.creation.trio?[this.creation.giratina]:[])] : []),...(this.sunMoon.active?[this.sunMoon.lunala,this.sunMoon.solgaleo]:[]),...(this.unova.active?this.unova.pets:[]),...(this.kalos.active?this.kalos.pets:[]),...(this.galar.active?this.galar.pets:[]),...this.avian.visiblePets,...(this.rider.active?this.rider.pets:[]),...(this.hoopa.active?this.hoopa.pets:[]),...(this.paradox.active?this.paradox.pets:[]),...(this.necrozma.battle.allied?[this.necrozma.actor]:[])] }
  judgmentShield(index:number):boolean {
    return index===0||this.rider.active&&index===this.riderTargetIndex||this.unova.active&&index===this.unovaTargetIndex+2||this.kalos.active&&index===this.kalosTargetIndex+2||this.galar.active&&index===this.galarTargetIndex+2||this.necrozma.battle.allied&&index===this.ultraTargetIndex
  }
  private divineBounds(index: number): [number, number] {
    if (index >= 4) return [-96, this.width - 96]
    return index === 0 ? [this.ultraBoss?-24:4, this.width - 196] : index === 1 ? [this.width * .42, this.width - 192] : index === 2 ? [-40, this.swimMax] : [this.groundMin, this.groundMax]
  }
  private nearbyRetreats(centerX=this.width/2,centerY=100): { x: number; direction: number }[] {
    const offsets = [96, 96, 128, 154, 96, 96,96,96,96,96], heights = [75, 75, 94, 80, 75, 75,85,75,75,81,81,81,81]
    return this.divinePets().map((pet, index) => {
      const distance = pet.x + (offsets[index]??96) - centerX
      const direction = Math.sign(distance) || (index < 2 ? -1 : 1)
      const nearby = Math.hypot(distance, pet.y + (heights[index]??81) - centerY) < 125
      const [min, max] = this.divineBounds(index)
      return { x: Math.max(min, Math.min(max, pet.x + (nearby ? direction * 16 : 0))), direction }
    })
  }
  /** User summons interrupt the current scene locally; repeated clicks cannot restart a visit. */
  summonAll(): boolean {
    if(this.arceus.active||this.summoningAll)return false
    this.select('rest')
    this.summonCreation(true)
    this.summonUnova();this.summonKalos();this.summonGalar();this.summonSunMoon()
    // Summon All stays a cinematic: the residents duel while the whole roster gathers for Arceus.
    this.startBackground()
    this.summonAvian(true);this.rider.strong=true;this.summonPortal('hoopa');this.summonPortal('paradox')
    this.kalos.fullRoster=true;this.kalos.mega=true;this.unova.fullRoster=true;this.galar.eternamax=true
    this.allUltraAt=Infinity;this.allArceusAt=this.clock+10000
    this.summonUltra()
    return true
  }
  summonArceus(): boolean {
    if (this.arceus.active) return false
    if(this.necrozma.active&&this.necrozma.form==='ultra'&&!this.necrozma.battle.active)this.necrozma.battle.begin(false)
    if(this.necrozma.battle.active)this.necrozma.battle.joinArceus();else this.necrozma.cancel(this.clock)
    this.ultraArceusAt=this.ultraCreationAt=Infinity
    this.sunMoon.holdForArceus();this.unova.hold();this.kalos.hold();this.galar.hold();this.avian.hold();this.rider.hold();this.hoopa.hold();this.paradox.hold()
    if (this.airDuel.active) this.airDuel.cancel()
    if (this.creation.active) { this.creation.holdForArceus(); this.creation.prepareShields() }
    this.creationAfterArceus = !this.creation.active && this.random() < .4 ? this.clock + 900 + this.random()*1200 : Infinity
    this.autoEpic=false
    this.mode = 'play'; this.state = 'divine'
    this.divineRetreats = this.nearbyRetreats()
    this.arceus.begin();this.arceus.targetCount=this.divinePets().length
    this.ultraAfterArceus=!this.necrozma.active&&this.random()<this.ultraJoinChance?this.clock+1200+this.random()*1800:Infinity
    this.setRay('fly'); this.setGroudon('roar'); this.setKyogre('roar'); this.deoxys.perform('float')
    return true
  }
  summonCreation(trio?: boolean, origin = false): boolean {
    if (this.arceus.active || this.creation.active || this.necrozma.active&&!this.necrozma.battle.active) return false
    if (origin && this.necrozma.active) return false
    this.backgroundStarted=this.backgroundStarted||this.airDuel.active
    this.summonMode(); this.state = 'cosmic'
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.creation.begin(trio, origin)
    if(this.ultraBoss){this.creation.joiningArceus=true;this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}
    return true
  }
  summonSunMoon(): boolean {
    if(this.arceus.active||this.sunMoon.active)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.autoEpic=false;this.summonMode();this.state='cosmic';this.sunMoon.begin(this.creation.active);if(this.ultraBoss){this.sunMoon.holdForUltra();this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}if(this.mode==='duel'&&!this.backgroundStarted&&!this.ultraBoss)this.startBackground();return true
  }
  /** Stops summoning encounters with a hidden member and sends away any that are on stage. */
  setBlocked(blocked:ReadonlySet<BlockableEncounter>):void {
    this.blocked=new Set(blocked)
    if(blocked.has('rider')){if(this.rider.active)this.rider.cancel();this.avian.hasMewtwo=false}
    if(blocked.has('hoopa')&&this.hoopa.active)this.hoopa.cancel()
  }
  summonAvian(forceMewtwo=false):boolean {
    if(this.avian.active||this.arceus.active||this.necrozma.active&&!this.ultraBoss)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.avian.begin(forceMewtwo);if(this.blocked.has('rider'))this.avian.hasMewtwo=false;if(this.avian.hasMewtwo&&!this.rider.active)this.rider.begin(this.avian.mega);this.summonMode();this.state='cosmic';this.autoEpic=false
    if(this.ultraBoss){this.avian.hold();this.rider.hold();this.hoopa.hold();this.paradox.hold();this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}else if(this.mode==='duel'&&!this.backgroundStarted){if(this.airDuel.active)this.backgroundStarted=true;else this.startBackground()}
    return true
  }
  summonPortal(kind:EncounterKind):boolean {
    const visit=kind==='hoopa'?this.hoopa:this.paradox
    if(visit.active||kind==='hoopa'&&this.blocked.has('hoopa')||this.arceus.active||this.necrozma.active&&!this.ultraBoss)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    visit.begin();this.summonMode();this.state='cosmic';this.autoEpic=false
    if(this.ultraBoss){visit.hold();this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}
    else if(this.mode==='duel'&&!this.backgroundStarted)this.startBackground()
    return true
  }
  summonRider():boolean {
    if(this.rider.active||this.blocked.has('rider')||this.arceus.active||this.necrozma.active&&!this.ultraBoss)return false
    this.rider.begin();this.summonMode();this.state='cosmic';if(this.ultraBoss){this.rider.hold();this.divineRetreats=this.nearbyRetreats()}else if(this.mode==='duel'&&!this.backgroundStarted){if(this.airDuel.active)this.backgroundStarted=true;else this.startBackground()}return true
  }
  summonGalar():boolean {
    if(this.galar.active||this.arceus.active||this.necrozma.active&&!this.ultraBoss)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.galar.begin();this.summonMode();this.state='cosmic';this.autoEpic=false
    if(this.ultraBoss){this.galar.hold();this.avian.hold();this.rider.hold();this.hoopa.hold();this.paradox.hold();this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}
    else if(this.mode==='duel'&&!this.backgroundStarted)this.startBackground()
    return true
  }
  summonKalos():boolean {
    if(this.kalos.active||this.arceus.active||this.necrozma.active&&!this.ultraBoss)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.kalos.begin();this.summonMode();this.state='cosmic';this.autoEpic=false
    if(this.ultraBoss){this.kalos.hold();this.galar.hold();this.avian.hold();this.rider.hold();this.hoopa.hold();this.paradox.hold();this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}
    else if(this.mode==='duel'&&!this.backgroundStarted)this.startBackground()
    return true
  }
  summonUnova():boolean {
    if(this.unova.active||this.arceus.active||this.necrozma.active&&!this.ultraBoss)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.unova.begin();this.summonMode();this.state='cosmic';this.autoEpic=false
    if(this.ultraBoss){this.unova.hold();this.kalos.hold();this.galar.hold();this.avian.hold();this.rider.hold();this.hoopa.hold();this.paradox.hold();this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81).map((goal,index)=>goals.get(this.divinePets()[index])??goal)}
    else if(this.mode==='duel'&&!this.backgroundStarted)this.startBackground()
    return true
  }
  summonNecrozma(): boolean {
    if(this.arceus.active||this.necrozma.active)return false
    if(!this.sunMoon.active)this.summonSunMoon()
    this.sunMoon.holdForNecrozma();this.necrozma.begin();this.state='cosmic'
    return true
  }
  summonUltra():boolean {
    if(this.necrozma.active)return false
    const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
    this.necrozma.beginUltra();if(this.summoningAll)this.necrozma.battle.waitForArceus();this.autoEpic=false;this.mode='play';this.state=this.arceus.active?'divine':'cosmic'
    if(this.arceus.active){this.necrozma.battle.joinArceus();this.divineRetreats=this.nearbyRetreats().map((goal,index)=>goals.get(this.divinePets()[index])??goal)}
    else this.enterUltraBattle()
    return true
  }
  private enterUltraBattle():void {
    this.stageAirPair()
    if(this.necrozma.battle.waitingForArceus)return
    if(!this.summoningAll)this.holdAllForUltra()
    if(this.airDuel.active)this.airDuel.cancel()
    this.autoEpic=false;this.backgroundStarted=false
    this.divineRetreats=this.nearbyRetreats(this.necrozma.actor.x+96,this.necrozma.actor.y+81)
    this.setRay('fly');this.setGroudon('roar');this.setKyogre('roar');this.deoxys.perform('float')
    this.ultraCreationAt=!this.creation.active&&this.random()<.65?this.clock+900:Infinity
    this.ultraArceusAt=this.random()<.35?this.clock+7000+this.random()*3000:Infinity
  }
  private holdAllForUltra():void {
    this.sunMoon.holdForUltra();this.unova.hold();this.kalos.hold();this.galar.hold();this.avian.hold();this.rider.hold();this.hoopa.hold();this.paradox.hold();this.creation.holdForUltra();this.creation.prepareShields()
  }
  private stageAirPair():void {
    this.airDuel.psychicPair=this.rider.active
    this.ray.x=this.ray.targetX=this.airDuel.rayX;this.ray.y=this.ray.targetY=-120
    this.deoxys.x=this.deoxys.target=this.airDuel.deoxysX;this.kyogre.x=this.kyogre.targetX=this.duelKyogreX;this.deoxys.y=this.deoxys.targetY=-120
  }
  private startBackground(): void {
    this.stageAirPair()
    this.backgroundStarted=true;this.airDuel.resize(this.width);this.airDuel.start()
    this.groundState='approach';this.groundElapsed=0;this.groundTurn=0
    this.groudon.targetY=44;this.groudon.targetX=this.duelGroundX;this.kyogre.targetX=this.duelKyogreX;this.kyogre.targetY=50
    this.setGroudon('walk');this.setKyogre('swim')
  }
  /** Every pet's own decisions in Auto mode: targets, skills, reactions, play and rest. */
  readonly free: FreeLife
  /**
   * How much larger pets are drawn than the scene (enlarged panorama pets). Personal space, social
   * distances, walking speed and knockback scale with it so enlarged pets keep apart and stay lively.
   */
  spread = 1
  /** Visiting groups currently living freely, with the time they decide to leave. */
  private freeStays = new Map<FreeGroupKey, number>()
  private freeCalm = true
  /** Live shoves from hits, the vertical drift of each flying visitor and when each visitor joined. */
  private knocks = new Map<FreeId, { vx: number; vy: number; at: number }>()
  private drift = new Map<FreeId, { home: number; goal: number; next: number }>()
  private joinedAt = new Map<FreeId, number>()
  constructor(private random: () => number = Math.random) {
    this.arceus = new ArceusLife(random)
    this.sunMoon = new SunMoonLife(random); this.creation = new CreationLife(random);this.necrozma=new NecrozmaLife(random)
    this.rider=new RiderLife(random);this.avian=new AvianLife(random);this.galar=new GalarLife(random);this.kalos=new KalosLife(random);this.unova=new UnovaLife(random)
    this.scheduleVisitors()
    this.free = new FreeLife(random)
    this.free.repertoire=id=>autoSkills(this,id)
    this.deoxys = new DeoxysLife(random,true); this.airDuel = new RayDeoxysDuel(this.ray,this.deoxys);this.deoxys.x=this.deoxys.target=this.airDuel.deoxysX;this.groudon.x=this.groudon.targetX=this.duelGroundX;this.kyogre.x=this.kyogre.targetX=this.duelKyogreX
  }
  private setRay(action: MegaAction): void { this.ray.action = action; this.ray.revision++ }
  private setGroudon(action: GroudonAction): void { this.groudon.action = action; this.groudon.revision++ }
  private setKyogre(action: KyogreAction): void { this.kyogre.action = action; this.kyogre.revision++ }
  /** Visitors join Auto as free agents; in Duel they keep their authored encounter beside the resident duel. */
  private summonMode(): void { if (this.mode !== 'duel') this.mode = 'play' }
  select(mode: ArenaMode): void {
    this.autoEpic=false
    this.backgroundStarted=false
    this.freeStays.clear(); this.freeCalm = true; this.free.reset(); this.knocks.clear(); this.drift.clear(); this.joinedAt.clear()
    this.allUltraAt=this.allArceusAt=Infinity
    this.creationAfterArceus=Infinity;this.ultraAfterArceus=Infinity;this.ultraArceusAt=this.ultraCreationAt=Infinity
    this.arceus.cancel(this.clock); this.creation.cancel(this.clock);this.sunMoon.cancel(this.clock);this.unova.cancel(this.clock);this.kalos.cancel(this.clock);this.galar.cancel(this.clock);this.avian.cancel(this.clock);this.rider.cancel();this.hoopa.cancel();this.paradox.cancel();this.necrozma.cancel(this.clock)
    if (this.airDuel.active) this.airDuel.cancel()
    this.mode = mode
    if(mode==='play')this.scheduleVisitors()
    this.deoxys.rest(mode==='rest')
    if (mode === 'rest') { this.state = 'rest'; this.setRay('sleep'); this.setGroudon('sleep'); this.setKyogre('sleep'); return }
    if (mode === 'duel') { this.restartDuel(); return }
    this.roam()
  }
  private restartDuel(): void {
    this.opponent='deoxys'; this.state='approach'; this.duelElapsed=0
    this.groundState='approach'; this.groundTurn=0; this.groundElapsed=0
    this.groudon.targetY=44;this.groudon.targetX=this.duelGroundX; this.kyogre.targetX=this.duelKyogreX; this.kyogre.targetY=50
    this.setGroudon('walk'); this.setKyogre('swim'); this.airDuel.start()
  }
  /** Back to everyday life. A resident still performing a free skill finishes its own animation. */
  private roam(): void {
    this.autoEpic=false;if(this.airDuel.active)this.airDuel.cancel()
    this.state = 'roam'
    if (!this.free.castOf('ray')) this.setRay('fly')
    if (!this.free.castOf('groudon')) this.setGroudon('walk')
    if (!this.free.castOf('kyogre')) this.setKyogre('swim')
  }
  /** The last visitor left: Duel resumes its resident fight, Auto returns to free life. */
  private afterVisits(): void {
    this.backgroundStarted=false
    if (this.mode === 'duel') { if (!this.airDuel.active) this.restartDuel(); return }
    if (this.free.agents.deoxys?.intent !== 'rest') this.deoxys.rest(false)
    this.roam()
  }
  private move<A>(pet: Wanderer<A>, delta: number, speed: number): void {
    const distance = pet.targetX - pet.x, step = Math.min(Math.abs(distance), speed * delta / 1000)
    if (step > .01) { pet.right = distance > 0; pet.x += Math.sign(distance) * step }
    const dy = pet.targetY - pet.y
    pet.y += Math.sign(dy) * Math.min(Math.abs(dy), speed * .4 * delta / 1000)
  }
  private groundActions(): void {
    this.setGroudon((['roar','burst','blades','eruption','burst'] as GroudonAction[])[this.groundTurn])
    this.setKyogre((['pulse','roar','wave','rain','pulse'] as KyogreAction[])[this.groundTurn])
  }
  private advanceGround(delta:number):void {
    if(this.groundState==='approach') {
      this.move(this.groudon,delta,20); this.move(this.kyogre,delta,20)
      if(Math.abs(this.groudon.x-this.duelGroundX)<.1&&Math.abs(this.kyogre.x-this.duelKyogreX)<.1&&Math.abs(this.kyogre.y-50)<.1) {
        this.groundState='fight'; this.groundElapsed=0; this.groudon.right=false; this.kyogre.right=true; this.groundActions()
      }
    } else {
      this.groundElapsed+=delta
      if(this.groundElapsed>=7000) {this.groundElapsed%=7000;this.groundTurn=(this.groundTurn+1)%5;this.groundActions()}
    }
  }
  advance(delta: number): void {
    if (!Number.isFinite(delta) || delta <= 0) return
    this.clock += delta
    this.manageFreeStays()
    if(this.clock>=this.allUltraAt){this.allUltraAt=Infinity;this.holdAllForUltra()}
    if(this.clock>=this.allArceusAt){this.allArceusAt=Infinity;this.summonArceus()}
    if (this.mode === 'play' && (!this.necrozma.active||this.ultraBoss) && !this.autoEpic && !this.arceus.active && !this.creation.active && this.clock >= this.arceus.nextVisit && !['meteor','touch','transform'].includes(this.deoxys.state)) this.summonArceus()
    if (this.mode === 'play' && (!this.necrozma.active||this.ultraBoss) && !this.autoEpic && !this.creation.active && !this.arceus.active && this.clock >= this.creation.nextVisit && !['meteor','touch','transform'].includes(this.deoxys.state)) {
      this.summonCreation()
    }
    const autoVisit = this.mode === 'play' && !this.autoEpic && !this.arceus.active && !this.creation.origin
    if(autoVisit&&!this.necrozma.active&&!this.summoningAll){
      if(this.clock>=this.portalAt&&!this.hoopa.active&&this.summonPortal('hoopa'))
        this.portalAt=this.clock+95000+this.random()*45000
      if(this.clock>=this.riderAt&&!this.rider.active&&this.summonRider())
        this.riderAt=this.clock+105000+this.random()*45000
      if(this.clock>=this.paradoxAt&&!this.paradox.active&&!this.hoopa.active&&this.summonPortal('paradox'))
        this.paradoxAt=this.clock+130000+this.random()*50000
    }
    if(autoVisit&&!this.sunMoon.active&&this.clock>=this.sunMoon.nextVisit&&!['meteor','touch','transform'].includes(this.deoxys.state))this.summonSunMoon()
    if(this.mode==='play'&&this.sunMoon.active&&!this.arceus.active&&!this.creation.active&&!this.necrozma.active&&this.clock>=this.necrozma.nextVisit)this.summonNecrozma()
    if(autoVisit&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active&&this.clock>=this.avian.nextVisit)this.summonAvian()
    for(const visit of [this.hoopa,this.paradox]){
      if(visit.held&&!this.freeStays.has(visit.kind)&&(this.arceus.active?this.arceus.judgmentElapsed>=12000:!this.ultraBoss))visit.leave()
      if(visit.advance(delta)){
        if(this.arceus.active||this.ultraBoss)this.divineRetreats=this.nearbyRetreats()
        else if(!this.hoopa.active&&!this.paradox.active&&!this.creation.active&&!this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.necrozma.active){this.afterVisits()}
      }
    }
    if(this.rider.held&&!this.freeStays.has('rider')&&(this.arceus.active?this.arceus.judgmentElapsed>=12000:!this.ultraBoss))this.rider.leave()
    this.airDuel.psychicPair=this.rider.active;this.rider.setTier(this.creation.active||this.sunMoon.active||this.unova.active||this.kalos.active||this.galar.active||this.necrozma.active);
    if(this.rider.advance(delta,this.freeStays.has('rider'),!!this.free.castOf('mewtwo'))&&!this.creation.active&&!this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.necrozma.active&&!this.arceus.active){this.afterVisits()}
    if(this.avian.held&&!this.freeStays.has('avian')&&(this.arceus.active?this.arceus.judgmentElapsed>=12000:!this.ultraBoss))this.avian.leave()
    if(this.avian.advance(delta,this.clock)&&!this.creation.active&&!this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.necrozma.active&&!this.arceus.active){this.afterVisits()}
    if(autoVisit&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active&&this.clock>=this.unova.nextVisit)this.summonUnova()
    if(autoVisit&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active&&this.clock>=this.galar.nextVisit)this.summonGalar()
    if(this.galar.held&&!this.freeStays.has('galar')&&(this.arceus.active?this.arceus.judgmentElapsed>=12000:!this.ultraBoss))this.galar.leave()
    if(this.galar.advance(delta,this.clock)){if(this.arceus.active||this.ultraBoss)this.divineRetreats=this.nearbyRetreats();else if(!this.creation.active&&!this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active){this.afterVisits()}}
    if(autoVisit&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active&&this.clock>=this.kalos.nextVisit)this.summonKalos()
    if(this.kalos.held&&!this.freeStays.has('kalos')&&(this.arceus.active?this.arceus.judgmentElapsed>=12000:!this.ultraBoss))this.kalos.leave()
    if(this.kalos.advance(delta,this.clock)){if(this.arceus.active||this.ultraBoss)this.divineRetreats=this.nearbyRetreats();else if(!this.creation.active&&!this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active){this.afterVisits()}}
    if(this.unova.held&&!this.freeStays.has('unova')&&(this.arceus.active?this.arceus.judgmentElapsed>=12000:!this.ultraBoss))this.unova.leave()
    if(this.unova.advance(delta,this.clock)){if(this.arceus.active||this.ultraBoss)this.divineRetreats=this.nearbyRetreats();else if(!this.creation.active&&!this.sunMoon.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active){this.afterVisits()}}
    const wasUltra=this.necrozma.battle.active
    const ultraBefore=this.necrozma.battle.fireElapsed
    if(this.necrozma.advance(delta,this.clock)){if(this.hoopa.held)this.hoopa.leave();if(this.paradox.held)this.paradox.leave();if(this.unova.held)this.unova.leave();if(this.kalos.held)this.kalos.leave();if(this.galar.held)this.galar.leave();if(this.avian.held)this.avian.leave();if(this.rider.held)this.rider.leave();if(this.creation.heldForUltra)this.creation.leave();if(this.sunMoon.heldForUltra)this.sunMoon.leave();this.ultraCreationAt=this.ultraArceusAt=Infinity;this.arceus.nextVisit=Math.max(this.arceus.nextVisit,this.clock+15000);this.creation.nextVisit=Math.max(this.creation.nextVisit,this.clock+15000);if(!this.creation.active&&!this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.arceus.active){this.afterVisits();return}}
    if(!wasUltra&&this.necrozma.battle.active&&!this.necrozma.battle.allied)this.enterUltraBattle()
    if(this.ultraBoss&&!this.creation.active&&this.clock>=this.ultraCreationAt){this.ultraCreationAt=Infinity;this.summonCreation()}
    if(this.ultraBoss&&this.clock>=this.ultraArceusAt)this.summonArceus()
    if(this.necrozma.battle.allied&&this.arceus.active&&this.arceus.judgmentElapsed>=12000){this.necrozma.battle.leave();this.necrozma.battle.elapsed=18800+Math.max(0,this.arceus.elapsed+delta-21000)}
    if(this.sunMoon.active){
      if(this.sunMoon.held&&this.arceus.active&&this.arceus.judgmentElapsed>=12000)this.sunMoon.leave()
      if(this.sunMoon.advance(delta,this.clock)){
        if(this.arceus.active)this.divineRetreats=this.nearbyRetreats()
        else if(!this.creation.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active){this.afterVisits();return}
      }
    }
    if(this.arceus.active&&!this.necrozma.active&&this.clock>=this.ultraAfterArceus){this.ultraAfterArceus=Infinity;this.summonUltra()}
    if(this.arceus.active && !this.creation.active && this.clock>=this.creationAfterArceus){
      const goals=new Map(this.divinePets().map((pet,index)=>[pet,this.divineRetreats[index]]))
      this.creationAfterArceus=Infinity;this.creation.begin();this.creation.joiningArceus=true;this.creation.prepareShields()
      this.divineRetreats=this.nearbyRetreats().map((goal,index)=>goals.get(this.divinePets()[index])??goal)
    }
    if (this.creation.active) {
      if (this.creation.held && this.arceus.active && this.arceus.judgmentElapsed >= 12000) this.creation.leave()
      const event = this.creation.advance(delta,this.clock)
      if(this.ultraBoss&&this.creation.held&&!this.creation.heldForUltra){this.creation.holdForUltra();this.creation.prepareShields()}
      if (event === 'arceus'&&!this.ultraBoss) this.summonArceus()
      if(event==='finished'&&this.arceus.active)this.divineRetreats=this.nearbyRetreats()
      if (event === 'finished' && !this.arceus.active && !this.sunMoon.active&&!this.unova.active&&!this.kalos.active&&!this.galar.active&&!this.avian.active&&!this.rider.active&&!this.hoopa.active&&!this.paradox.active&&!this.necrozma.active) {this.afterVisits(); return }
    }
    if (this.arceus.active) {
      this.deoxys.clock += delta; this.deoxys.elapsed += delta
      this.arceus.targetCount=this.divinePets().length
      const previous = this.arceus.elapsed, before = this.arceus.judgmentElapsed
      if (this.arceus.advance(delta, this.clock)) {
        if(this.creation.held)this.creation.leave()
        if(this.sunMoon.held)this.sunMoon.leave();if(this.unova.held)this.unova.leave()
        if(this.necrozma.battle.allied)this.necrozma.battle.leave()
        this.deoxys.rest(false)
        if(this.creation.active||this.sunMoon.active||this.unova.active||this.kalos.active||this.galar.active||this.avian.active||this.rider.active||this.hoopa.active||this.paradox.active||this.necrozma.active)this.state='cosmic';else this.afterVisits()
        return
      }
      if (previous < 4200 && this.arceus.elapsed >= 4200) { this.setRay('pulse'); this.setGroudon('burst'); this.setKyogre('pulse'); this.deoxys.perform('skill') }
      if (previous < 9000 && this.arceus.elapsed >= 9000) { this.setRay('fly'); this.setGroudon('roar'); this.setKyogre('roar'); this.deoxys.perform('float') }
      this.divineRetreats.slice(0,this.divinePets().length).forEach((retreat, index) => {
        for (let wave = 0; wave < 3; wave++) {
          const at = judgmentHitTime(wave, index,this.arceus.targetCount)
          if (before < at && this.arceus.judgmentElapsed >= at) {
            const [min, max] = this.divineBounds(index)
            const protectedVisitor=this.judgmentShield(index)||this.creation.active&&(index>=4&&index<6&&this.creation.shields[index-4]||index===6&&this.creation.trio&&this.creation.shadowShield)
            retreat.x = Math.max(min, Math.min(max, retreat.x + retreat.direction * (protectedVisitor?8:24)))
          }
        }
      })
      const ease = 1 - Math.exp(-delta / 350)
      this.divinePets().forEach((pet, index) => { pet.x += (this.divineRetreats[index].x - pet.x) * ease })
      return
    }
    if(this.ultraBoss){
      const battle=this.necrozma.battle
      this.deoxys.clock+=delta;this.deoxys.elapsed+=delta
      if(battle.stage==='ultra-assault'){if(this.ray.action!=='pulse')this.setRay('pulse');if(this.kyogre.action!=='pulse')this.setKyogre('pulse');if(this.groudon.action!=='burst')this.setGroudon('burst');if(this.deoxys.action!=='skill')this.deoxys.perform('skill')}else{if(this.deoxys.action==='skill')this.deoxys.perform('float');if(this.ray.action==='pulse')this.setRay('fly');if(this.kyogre.action==='pulse')this.setKyogre('roar');if(this.groudon.action==='burst')this.setGroudon('roar')}
      const pets=this.divinePets(),ease=1-Math.exp(-delta/300)
      pets.forEach((pet,index)=>{const goal=this.divineRetreats[index];if(!goal)return;const hit=ultraHitTime(index),shield=this.creation.active&&(index===4||index===5||index===6&&this.creation.trio);if(ultraBefore<hit&&battle.fireElapsed>=hit){const [min,max]=this.divineBounds(index);goal.x=Math.max(min,Math.min(max,goal.x+goal.direction*(shield?14:40)))}pet.x+=(goal.x-pet.x)*ease})
      return
    }
    if (this.creation.active || this.sunMoon.active || this.unova.active || this.kalos.active || this.galar.active||this.avian.active||this.rider.active||this.hoopa.active||this.paradox.active) {
      // Auto: residents and settled visitors all live freely while groups arrive or depart.
      if (this.mode === 'play' && !this.summoningAll) {
        if (this.backgroundStarted) { this.backgroundStarted = false; if (this.airDuel.active) this.airDuel.cancel() }
        this.deoxys.advance(delta); this.advanceFree(delta); return
      }
      if(!this.backgroundStarted&&this.creation.elapsed>=3200)this.startBackground()
      if(this.backgroundStarted){this.advanceGround(delta);this.airDuel.advance(delta);this.turn=this.airDuel.turn;this.duelElapsed=this.airDuel.elapsed}
      return
    }
    if(this.autoEpic){
      const turn=this.airDuel.turn;this.advanceGround(delta);this.airDuel.advance(delta);this.turn=this.airDuel.turn;this.duelElapsed=this.airDuel.elapsed
      this.state=this.airDuel.stage==='fight'?'duel':'approach'
      if(turn===4&&this.airDuel.turn===0)this.roam()
      return
    }
    if (this.mode === 'duel') {
      this.advanceGround(delta); this.airDuel.advance(delta); this.turn=this.airDuel.turn; this.duelElapsed=this.airDuel.elapsed
      this.state=this.airDuel.stage==='fight'?'duel':'approach'; return
    }
    this.deoxys.advance(delta)
    if (this.state === 'rest') return
    this.advanceFree(delta)
  }
  /** Visitors currently living freely, with their sprite origins and drawn offsets. */
  freeMembers(): FreeMember[] { return this.freeVisits().filter(visit => this.freeStays.has(visit.key)).flatMap(visit => visit.members()) }
  private freeVisits(): FreeVisit[] {
    const ids = FREE_GROUP_IDS, none = { x: 0, y: 0 }
    const members = (group: FreeGroupKey, pets: readonly StagePet[], offset?: (index: number) => { x: number; y: number }) =>
      pets.map((pet, index): FreeMember => ({ id: ids[group][index], group, pet, offset: offset?.(index) ?? none }))
    return [
      { key: 'creation', group: this.creation, hold: () => this.creation.holdForArceus(), members: () => members('creation', this.creation.trio ? [this.creation.palkia, this.creation.dialga, this.creation.giratina] : [this.creation.palkia, this.creation.dialga]) },
      { key: 'sunMoon', group: this.sunMoon, hold: () => this.sunMoon.holdForArceus(), members: () => members('sunMoon', [this.sunMoon.lunala, this.sunMoon.solgaleo]) },
      { key: 'unova', group: this.unova, hold: () => this.unova.hold(), members: () => members('unova', this.unova.pets) },
      { key: 'kalos', group: this.kalos, hold: () => this.kalos.hold(), members: () => members('kalos', this.kalos.pets, i => this.kalos.offset(i)) },
      { key: 'galar', group: this.galar, hold: () => this.galar.hold(), members: () => members('galar', this.galar.pets, i => this.galar.offset(i)) },
      { key: 'avian', group: this.avian, hold: () => this.avian.hold(), members: () => members('avian', this.avian.visiblePets, i => this.avian.offset(i)) },
      { key: 'rider', group: this.rider, hold: () => this.rider.hold(), members: () => members('rider', this.rider.pets, i => this.rider.offset(i)) },
      { key: 'hoopa', group: this.hoopa, hold: () => this.hoopa.hold(), members: () => members('hoopa', this.hoopa.pets, i => this.hoopa.offset(i)) },
      { key: 'paradox', group: this.paradox, hold: () => this.paradox.hold(), members: () => members('paradox', this.paradox.pets, i => this.paradox.offset(i)) },
    ]
  }
  /**
   * In Auto, a visiting group performs only its arrival; then each member decides for itself until the
   * group leaves through its authored departure. Bosses (Arceus, Ultra, Summon All) and Necrozma's hosts
   * keep their cinematic control.
   */
  private manageFreeStays(): void {
    const calm = this.mode === 'play' && !this.arceus.active && !this.ultraBoss && !this.summoningAll && !this.necrozma.battle.active
    if (!calm && this.freeCalm) this.free.interrupt()
    this.freeCalm = calm
    for (const visit of this.freeVisits()) {
      const until = this.freeStays.get(visit.key)
      if(visit.key==='creation'&&until!==undefined){
        for(const [id,at] of this.originPending){
          if(at>this.clock||this.free.castOf(id))continue
          this.originTimes.set(id,this.clock)
          this.originPending.delete(id)
        }
      }
      const owned = visit.key === 'sunMoon' && this.necrozma.active || visit.key === 'creation' && this.creation.origin
      if (until !== undefined) {
        const ended = !visit.group.active || !visit.group.held || !calm || owned
        if (!ended && this.clock < until) continue
        this.free.leave(FREE_GROUP_IDS[visit.key]); this.freeStays.delete(visit.key)
        for (const id of FREE_GROUP_IDS[visit.key]) { this.knocks.delete(id); this.drift.delete(id); this.joinedAt.delete(id) }
        if (!ended) visit.group.leave()
        continue
      }
      if (!calm || owned || !visit.group.active || visit.group.held || visit.group.stage === 'arrival' || visit.group.stage === 'departure') continue
      visit.hold()
      if(visit.key==='creation'){
        this.originTimes.clear()
        this.originPending.clear()
        for(const {id} of visit.members()){
          if(this.random()<.48)this.originPending.set(id,this.clock+4500+this.random()*22000)
        }
      }
      this.freeStays.set(visit.key, this.clock + FREE_STAY_MS + this.random() * FREE_STAY_SPREAD_MS)
      this.free.join(visit.members().map(member => member.id))
      for (const member of visit.members()) this.joinedAt.set(member.id, this.clock)
    }
  }
  private freeWorld(): FreeWorld {
    const centers: Record<FreeId, { x: number; y: number }> = {
      ray: { x: this.ray.x + 96, y: this.ray.y + 96 }, deoxys: { x: this.deoxys.x + 96, y: this.deoxys.y + 96 },
      kyogre: { x: this.kyogre.x + 128, y: this.kyogre.y + 95 }, groudon: { x: this.groudon.x + 154, y: this.groudon.y + 64 },
    }
    for (const { id, pet, offset } of this.freeMembers()) centers[id] = { x: pet.x + 96 + offset.x, y: pet.y + 88 + offset.y }
    return {
      width: this.width, centers, spread: this.spread,
      // Deoxys' own meteorite transformations are left undisturbed.
      available: (id: FreeId) => id !== 'deoxys' || ['roam', 'skill', 'battle', 'rest'].includes(this.deoxys.state),
    }
  }
  /** Unscripted Auto life: every pet follows its own decisions with its existing skills. */
  private advanceFree(delta: number): void {
    const world = this.freeWorld()
    if (this.deoxys.state === 'skill' && !this.free.castOf('deoxys') && this.deoxys.elapsed <= delta) this.free.adopt('deoxys', world)
    this.free.advance(delta, world)
    for (const cast of this.free.drainStarted()) this.beginFreeCast(cast)
    const resting = this.free.agents.deoxys.intent === 'rest'
    if (resting && this.deoxys.state === 'roam') this.deoxys.rest(true)
    else if (!resting && this.deoxys.state === 'rest') this.deoxys.rest(false)
    this.steerFree(delta, world.centers)
    this.steerVisitors(delta, world.centers)
    this.knockFree(delta, world.centers)
    this.separateFree(delta)
    this.state = this.free.active ? 'skirmish' : 'roam'
  }
  private beginFreeCast(cast: FreeCast): void {
    const action = cast.skill.action
    if (cast.caster === 'ray') this.setRay(action as MegaAction)
    else if (cast.caster === 'groudon') this.setGroudon(action as GroudonAction)
    else if (cast.caster === 'kyogre') this.setKyogre(action as KyogreAction)
    else if (cast.caster === 'deoxys' && this.deoxys.state !== 'skill') { this.deoxys.skill(); this.deoxys.elapsed += this.free.skipped(cast) }
  }
  private steerFree(delta: number, centers: Readonly<Record<FreeId, { x: number; y: number }>>): void {
    const residents = [
      { id: 'ray' as const, pet: this.ray, offset: 96, min: 4, max: this.width - 196, speed: 14, set: (a: string) => this.setRay(a as MegaAction) },
      { id: 'groudon' as const, pet: this.groudon, offset: 154, min: this.groundMin, max: this.groundMax, speed: 9, set: (a: string) => this.setGroudon(a as GroudonAction) },
      { id: 'kyogre' as const, pet: this.kyogre, offset: 128, min: -40, max: this.swimMax, speed: 10, set: (a: string) => this.setKyogre(a as KyogreAction) },
    ]
    for (const { id, pet, offset, min, max, speed, set } of residents) {
      const cast = this.free.castOf(id), want = this.free.action(id), goal = this.free.goal(id), intent = this.free.agents[id].intent
      if (!cast && pet.action !== want) set(want)
      pet.targetX = goal === undefined ? pet.x : Math.max(min, Math.min(max, goal - offset))
      if (id === 'ray') this.steerRayAltitude(delta, centers)
      if (id !== 'ray' && goal !== undefined && !cast) {
        const home = id === 'kyogre' ? 50 : 44
        pet.targetY = home + Math.sin(goal / 43) * 6
      }
      const rush = cast?.skill.kind === 'rush', hurry = intent === 'greet' || intent === 'play' || intent === 'dodge'
      if (want !== 'sleep' && (id !== 'groudon' || want === 'walk' || rush)) this.move(pet, delta, (rush ? 260 : hurry ? speed * 2.2 : speed) * this.spread)
      const face = this.free.facing(id)
      if (face !== undefined) pet.right = face > pet.x + offset
    }
    const deoxysGoal = this.free.goal('deoxys')
    if (deoxysGoal !== undefined && this.deoxys.state === 'roam') this.deoxys.target = Math.max(this.width * .42, Math.min(this.width - 192, deoxysGoal - 96))
  }
  /** Rayquaza meets its partner's altitude to greet, play or strike with Extreme Speed, otherwise drifts in its lane. */
  private steerRayAltitude(delta: number, centers: Readonly<Record<FreeId, { x: number; y: number }>>): void {
    const agent = this.free.agents.ray, cast = this.free.castOf('ray'), partner = cast?.target ?? agent.partner
    const meeting = agent.intent === 'greet' || agent.intent === 'play' || cast?.skill.kind === 'rush'
    const toward = meeting && partner ? centers[partner] : undefined
    if (toward) this.ray.targetY = Math.max(RAY_HIGH, Math.min(RAY_LOW, toward.y - 96 - RAY_MEET_ABOVE))
    else if ((Math.abs(this.ray.targetY - this.ray.y) < .5 || this.ray.targetY > RAY_LANE_LOW) && this.random() < delta / 5000) this.ray.targetY = RAY_LANE_HIGH + this.random() * (RAY_LANE_LOW - RAY_LANE_HIGH)
  }
  /** Visitors roam the stage and drift up and down within their sky band; partners meet each other's height. */
  private steerVisitors(delta: number, centers: Readonly<Record<FreeId, { x: number; y: number }>>): void {
    for (const { id, pet, offset } of this.freeMembers()) {
      const agent = this.free.agents[id]
      if (!agent) continue
      const cast = this.free.castOf(id), goal = this.free.goal(id)
      const target = Math.max(-offset.x, Math.min(this.width - 192 - offset.x, goal === undefined ? pet.x : goal - 96 - offset.x))
      const rush = cast?.skill.kind === 'rush', hurry = agent.intent === 'greet' || agent.intent === 'play' || agent.intent === 'dodge'
      const distance = target - pet.x, step = Math.min(Math.abs(distance), (rush ? 240 : hurry ? 34 : agent.intent === 'rest' ? 0 : 15) * this.spread * delta / 1000)
      if (step > .01) { pet.x += Math.sign(distance) * step; pet.right = distance > 0 }
      this.driftVisitor(id, pet, offset, agent.intent, cast, centers, delta)
      const face = this.free.facing(id)
      if (face !== undefined) pet.right = face > pet.x + 96 + offset.x
    }
  }
  private driftVisitor(id: FreeId, pet: StagePet, offset: { x: number; y: number }, intent: string, cast: FreeCast | undefined, centers: Readonly<Record<FreeId, { x: number; y: number }>>, delta: number): void {
    let drift = this.drift.get(id)
    if (!drift) { drift = { home: pet.y, goal: pet.y, next: this.clock + 1500 + this.random() * 3000 }; this.drift.set(id, drift) }
    if (intent === 'rest') return
    if (drift.home >= GROUND_ORIGIN_Y) {
      const x = this.free.goal(id)
      if (x !== undefined && !cast) {
        const depth = drift.home + Math.sin(x / 43) * 6
        const step = Math.min(Math.abs(depth - pet.y), delta * .005)
        pet.y += Math.sign(depth - pet.y) * step
      }
      return
    }
    const partner = cast?.skill.kind === 'rush' || intent === 'greet' || intent === 'play' ? cast?.target ?? this.free.agents[id]?.partner : undefined
    const meet = partner ? centers[partner] : undefined
    if (meet) drift.goal = meet.y - 88 - offset.y
    else if (this.clock >= drift.next) { drift.goal = drift.home - DRIFT_UP + this.random() * (DRIFT_UP + DRIFT_DOWN); drift.next = this.clock + 3000 + this.random() * 4500 }
    const goal = Math.max(SKY_TOP_ORIGIN - offset.y, drift.home - DRIFT_UP, Math.min(drift.home + DRIFT_DOWN, drift.goal))
    pet.y += Math.max(-1, Math.min(1, goal - pet.y)) * Math.min(Math.abs(goal - pet.y), DRIFT_SPEED * delta / 1000)
  }
  /** Moves a free pet without changing where it faces, inside the limits of its own stage area. */
  private shiftFree(id: FreeId, dx: number, dy: number, members: ReadonlyMap<FreeId, { pet: StagePet; offset: { x: number; y: number } }>): void {
    if (id === 'ray') { this.ray.x = Math.max(4, Math.min(this.width - 196, this.ray.x + dx)); this.ray.y = Math.max(RAY_HIGH, Math.min(RAY_LOW, this.ray.y + dy)); return }
    if (id === 'groudon') { this.groudon.x = Math.max(this.groundMin, Math.min(this.groundMax, this.groudon.x + dx)); return }
    if (id === 'kyogre') { this.kyogre.x = Math.max(-40, Math.min(this.swimMax, this.kyogre.x + dx)); return }
    if (id === 'deoxys') {
      // Deoxys roams toward its own target, so the target moves with it.
      if (this.deoxys.state !== 'roam' && this.deoxys.state !== 'rest') return
      const x = Math.max(0, Math.min(this.width - 192, this.deoxys.x + dx)); this.deoxys.target += x - this.deoxys.x; this.deoxys.x = x; return
    }
    const member = members.get(id), drift = this.drift.get(id)
    if (!member) return
    member.pet.x = Math.max(-member.offset.x, Math.min(this.width - 192 - member.offset.x, member.pet.x + dx))
    if (drift && drift.home < GROUND_ORIGIN_Y) member.pet.y = Math.max(SKY_TOP_ORIGIN - member.offset.y, drift.home - DRIFT_UP - 16, Math.min(drift.home + DRIFT_DOWN + 10, member.pet.y + dy))
  }
  private memberMap(): Map<FreeId, { pet: StagePet; offset: { x: number; y: number } }> { return new Map(this.freeMembers().map(member => [member.id, member])) }
  /** A struck pet is shoved away from its attacker (a stalemate shoves both, more gently). */
  private knockFree(delta: number, centers: Readonly<Record<FreeId, { x: number; y: number }>>): void {
    const decay = Math.exp(-delta / KNOCK_DECAY_MS), members = this.memberMap()
    for (const id of this.free.roster) {
      const agent = this.free.agents[id], me = centers[id], knock = this.knocks.get(id)
      if (!me) continue
      if (agent.hitPower > 0 && agent.hitAt > (knock?.at ?? -Infinity)) {
        const from = agent.hitBy ? centers[agent.hitBy] : undefined, direction = Math.sign(me.x - (from?.x ?? me.x - 1)) || 1
        this.knocks.set(id, { vx: direction * KNOCK_SPEED * this.spread * agent.hitPower, vy: FREE_PROFILES[id]?.grounded ? 0 : -KNOCK_LIFT * agent.hitPower, at: agent.hitAt })
        continue
      }
      if (!knock || Math.abs(knock.vx) + Math.abs(knock.vy) < 1) continue
      this.shiftFree(id, knock.vx * delta / 1000, knock.vy * delta / 1000, members)
      knock.vx *= decay; knock.vy *= decay
    }
  }
  /**
   * Personal space for everyone on stage: overlapping pets drift apart, mostly sideways on the wide stage.
   * Newcomers, idle pets and lighter pets yield; a pet in the middle of a rush keeps its line.
   */
  private separateFree(delta: number): void {
    const centers = this.freeWorld().centers, members = this.memberMap(), ids = this.free.roster.filter(id => centers[id])
    const space = (id: FreeId): readonly [number, number] => { const [x, y] = SPACE[id] ?? SPACE_DEFAULT; return [x * this.spread, y * this.spread] }
    const yields = (id: FreeId): number => {
      const cast = this.free.castOf(id)
      if (cast?.skill.kind === 'rush') return 0
      const joined = this.joinedAt.get(id), fresh = joined !== undefined && this.clock - joined < NEWCOMER_MS ? 3 : 1
      return fresh * (id === 'groudon' || id === 'kyogre' ? .35 : 1) * (this.free.agents[id]?.intent === 'rest' ? .5 : 1)
    }
    // How far a pet still wants to travel (signed), so pets on crossing paths slip past instead of blocking.
    const heading = (id: FreeId): number => {
      const goal = id === 'deoxys' ? this.deoxys.state === 'roam' ? this.deoxys.target + 96 : undefined : this.free.goal(id)
      return goal === undefined ? 0 : goal - centers[id].x
    }
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i], b = ids[j], [ax, ay] = space(a), [bx, by] = space(b)
      // Kyogre in the sea and Groudon on the shore share the ground line by design.
      if (FREE_PROFILES[a]?.grounded && FREE_PROFILES[b]?.grounded) continue
      const dx = centers[b].x - centers[a].x, dy = centers[b].y - centers[a].y
      const nx = dx / (ax + bx), ny = dy / (ay + by), d = Math.hypot(nx, ny)
      if (d >= 1) continue
      const wa = yields(a), wb = yields(b), total = wa + wb
      if (total <= 0) continue
      const push = (1 - d) * SEPARATION_SPEED * this.spread * delta / 1000, sx = Math.sign(dx) || (a < b ? 1 : -1), sy = Math.sign(dy) || 1
      // A pet heading past the other flies by at a different height rather than shoving it along.
      const ha = heading(a), hb = heading(b), passing = ha * dx > 0 && Math.abs(ha) > Math.abs(dx) || hb * dx < 0 && Math.abs(hb) > Math.abs(dx)
      const across = passing ? 0 : 1, vertical = passing ? 1 : Math.abs(ny) > Math.abs(nx) ? .8 : .3
      this.shiftFree(a, -sx * push * across * wa / total, -sy * push * vertical * wa / total, members)
      this.shiftFree(b, sx * push * across * wb / total, sy * push * vertical * wb / total, members)
    }
  }
}
