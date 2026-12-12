/**
 * Unscripted life for every pet on stage: the four residents and any visiting legendaries.
 * Each pet decides on its own whom to meet, challenge, counter, guard against or avoid,
 * using only its existing skill set. No timeline or turn order.
 */
export type FreeId = string
export const RESIDENT_IDS = ['ray', 'deoxys', 'kyogre', 'groudon'] as const
export type ResidentId = typeof RESIDENT_IDS[number]
/** The permanent residents, in their fixed decision order. */
export const FREE_IDS: readonly FreeId[] = RESIDENT_IDS

export interface FreeProfile {
  readonly name: string
  /** How readily it starts a fight. */
  readonly temper: number
  /** How readily it seeks company. */
  readonly social: number
  /** Can sidestep projectiles. */
  readonly mobile: boolean
  /** Ground skills can reach it. */
  readonly grounded: boolean
  /** Tendency to brace behind a barrier. */
  readonly guard: number
  readonly idle: string
  readonly color: string
}
const visitor = (name: string, temper: number, social: number, color: string, guard = .25): FreeProfile =>
  ({ name, temper, social, mobile: true, grounded: false, guard, idle: 'hover', color })
export const FREE_PROFILES: Readonly<Record<FreeId, FreeProfile>> = {
  ray: { name: 'Rayquaza', temper: .72, social: .42, mobile: true, grounded: false, guard: .25, idle: 'fly', color: '#68f1c8' },
  deoxys: { name: 'Deoxys', temper: .68, social: .5, mobile: true, grounded: false, guard: .45, idle: 'float', color: '#e7b0ff' },
  kyogre: { name: 'Kyogre', temper: .62, social: .5, mobile: false, grounded: true, guard: .25, idle: 'swim', color: '#91ebff' },
  groudon: { name: 'Groudon', temper: .78, social: .36, mobile: false, grounded: true, guard: .25, idle: 'walk', color: '#ff9254' },
  palkia: visitor('Palkia', .66, .42, '#f0a6ff'), dialga: visitor('Dialga', .64, .4, '#8fd2ff'), giratina: visitor('Giratina', .74, .3, '#a865ff'),
  lunala: visitor('Lunala', .5, .62, '#c5a4ff'), solgaleo: visitor('Solgaleo', .56, .58, '#ffd05b'),
  reshiram: visitor('Reshiram', .64, .46, '#6ceaff'), zekrom: visitor('Zekrom', .7, .4, '#5dbfff'), kyurem: visitor('Kyurem', .6, .34, '#bcf1ff'),
  xerneas: visitor('Xerneas', .48, .66, '#a9faff'), yveltal: visitor('Yveltal', .74, .3, '#ff6b8f'), zygarde: visitor('Zygarde', .6, .4, '#98ffab', .35),
  zacian: visitor('Zacian', .7, .5, '#94eeff'), zamazenta: visitor('Zamazenta', .52, .52, '#ffc59a', .6), eternatus: visitor('Eternatus', .82, .2, '#f99ad8'),
  hooh: visitor('Ho-Oh', .6, .52, '#ffc56d'), lugia: visitor('Lugia', .54, .56, '#b5ffe9'),
  mewtwo: visitor('Mewtwo', .7, .3, '#d8a3ff', .4), terapagos: visitor('Terapagos', .5, .56, '#c2ffff', .45),
  calyrex: visitor('Calyrex', .6, .44, '#c1f7ff'), heatran: visitor('Heatran', .72, .3, '#ffc25b'),
  hoopa: visitor('Hoopa', .76, .48, '#ffd27a'), latias: visitor('Latias', .42, .7, '#ff9ad2'), latios: visitor('Latios', .5, .62, '#8fb8ff'),
  koraidon: visitor('Koraidon', .66, .5, '#ff7a5c'), miraidon: visitor('Miraidon', .62, .5, '#b48cff'),
}
export const FREE_NAMES: Readonly<Record<FreeId, string>> = Object.fromEntries(Object.entries(FREE_PROFILES).map(([id, profile]) => [id, profile.name]))
const profileOf = (id: FreeId): FreeProfile => FREE_PROFILES[id] ?? visitor(id, .5, .5, '#ffffff')
const nameOf = (id: FreeId): string => profileOf(id).name

export type FreeSkillKind = 'bolt' | 'beam' | 'psychic' | 'rush' | 'ground' | 'sky'
export interface FreeSkill {
  readonly id: string; readonly name: string; readonly caster: FreeId; readonly action: string; readonly kind: FreeSkillKind
  /** Sprite action length, so the authored animation plays exactly once. */
  readonly duration: number
  /** Progress where the effect leaves the caster and where it reaches the target. */
  readonly launch: number; readonly impact: number
  readonly power: number; readonly cooldown: number
}
const VISIT_TIMING: Readonly<Record<FreeSkillKind, readonly [number, number, number]>> = {
  bolt: [6000, .4, .68], beam: [6500, .42, .7], psychic: [6500, .45, .74], rush: [5500, .3, .55], ground: [7000, .4, .7], sky: [7000, .32, .64],
}
const move = (caster: FreeId, id: string, name: string, kind: FreeSkillKind, power: number, cooldown: number): FreeSkill => {
  const [duration, launch, impact] = VISIT_TIMING[kind]
  return { id, name, caster, action: 'cast', kind, duration, launch, impact, power, cooldown }
}
/** Every pet keeps the attacks of its authored encounter; the drawing of each lives in free-skills. */
export const FREE_SKILLS: readonly FreeSkill[] = [
  { id: 'dragon-pulse', name: 'Dragon Pulse', caster: 'ray', action: 'pulse', kind: 'bolt', duration: 6500, launch: .43, impact: .7, power: .16, cooldown: 9000 },
  { id: 'dragon-breath', name: 'Flamethrower', caster: 'ray', action: 'roar', kind: 'beam', duration: 5500, launch: .36, impact: .62, power: .17, cooldown: 11000 },
  { id: 'extreme-speed', name: 'Extreme Speed', caster: 'ray', action: 'dash', kind: 'rush', duration: 6000, launch: .25, impact: .5, power: .2, cooldown: 15000 },
  { id: 'psycho-boost', name: 'Psycho Boost', caster: 'deoxys', action: 'skill', kind: 'psychic', duration: 6500, launch: .5, impact: .8, power: .18, cooldown: 12000 },
  { id: 'hydro-cannon', name: 'Hydro Cannon', caster: 'kyogre', action: 'pulse', kind: 'beam', duration: 7000, launch: .46, impact: .78, power: .18, cooldown: 10000 },
  { id: 'whirlpool', name: 'Whirlpool', caster: 'kyogre', action: 'wave', kind: 'ground', duration: 7000, launch: .4, impact: .76, power: .2, cooldown: 15000 },
  { id: 'thunder', name: 'Thunder', caster: 'kyogre', action: 'rain', kind: 'sky', duration: 8000, launch: .3, impact: .6, power: .16, cooldown: 17000 },
  { id: 'energy-burst', name: 'Energy Burst', caster: 'groudon', action: 'burst', kind: 'bolt', duration: 6500, launch: .43, impact: .7, power: .16, cooldown: 9000 },
  { id: 'fire-blast', name: 'Fire Blast', caster: 'groudon', action: 'roar', kind: 'beam', duration: 5000, launch: .38, impact: .64, power: .18, cooldown: 12000 },
  { id: 'precipice-blades', name: 'Precipice Blades', caster: 'groudon', action: 'blades', kind: 'ground', duration: 7000, launch: .18, impact: .58, power: .22, cooldown: 15000 },
  { id: 'meteor-rain', name: 'Meteor Rain', caster: 'groudon', action: 'eruption', kind: 'sky', duration: 6500, launch: .22, impact: .7, power: .2, cooldown: 17000 },
  move('palkia', 'hydro-pump', 'Hydro Pump', 'beam', .16, 9000), move('palkia', 'spacial-rend', 'Spacial Rend', 'psychic', .22, 15000),
  move('dialga', 'flash-cannon', 'Flash Cannon', 'beam', .16, 9000), move('dialga', 'roar-of-time', 'Roar of Time', 'beam', .22, 16000),
  move('giratina', 'shadow-lash', 'Shadow Lash', 'bolt', .15, 8000), move('giratina', 'giratina-ball', 'Shadow Ball', 'psychic', .2, 14000),
  move('lunala', 'lunar-plasma', 'Lunar Orb', 'bolt', .15, 9000), move('lunala', 'moongeist-beam', 'Moongeist Beam', 'beam', .21, 16000),
  move('solgaleo', 'solar-orb', 'Solar Orb', 'bolt', .15, 9000), move('solgaleo', 'sunsteel-strike', 'Sunsteel Strike', 'beam', .21, 16000),
  move('reshiram', 'fire-orb', 'Fire Orb', 'bolt', .15, 9000), move('reshiram', 'blue-flare', 'Blue Flare', 'beam', .22, 16000),
  move('zekrom', 'zekrom-discharge', 'Electric Orb', 'bolt', .15, 9000), move('zekrom', 'bolt-strike', 'Bolt Strike', 'beam', .22, 16000),
  move('kyurem', 'homing-missiles', 'Homing Missiles', 'bolt', .17, 12000), move('kyurem', 'kyurem-fireball', 'Fusion Fireball', 'psychic', .21, 15000),
  move('xerneas', 'light-orbs', 'Light Orb', 'bolt', .14, 9000), move('xerneas', 'rainbow-beam', 'Geomancy Beam', 'beam', .2, 16000),
  move('yveltal', 'yveltal-orb', 'Dark Orb', 'bolt', .15, 9000), move('yveltal', 'oblivion-wing', 'Oblivion Wing', 'beam', .21, 16000),
  move('zygarde', 'zygarde-speed', 'Extreme Speed', 'rush', .18, 13000), move('zygarde', 'core-enforcer', 'Core Enforcer', 'beam', .21, 16000),
  move('zacian', 'behemoth-blade', 'Behemoth Blade', 'rush', .21, 13000), move('zacian', 'sword-wave', 'Sacred Sword', 'bolt', .16, 9000),
  move('zamazenta', 'behemoth-bash', 'Behemoth Bash', 'rush', .2, 14000), move('zamazenta', 'shield-wave', 'Shield Wave', 'bolt', .15, 9000),
  move('eternatus', 'dynamax-cannon', 'Dynamax Cannon', 'beam', .18, 10000), move('eternatus', 'eternabeam', 'Eternabeam', 'beam', .24, 20000),
  move('hooh', 'sacred-fire', 'Sacred Fire', 'beam', .2, 13000), move('hooh', 'sacred-embers', 'Sacred Embers', 'bolt', .15, 9000),
  move('lugia', 'aero-gust', 'Aero Gust', 'beam', .15, 9000), move('lugia', 'aeroblast', 'Aeroblast', 'beam', .21, 14000),
  move('mewtwo', 'psystrike-orb', 'Psystrike', 'bolt', .16, 9000), move('mewtwo', 'shadow-bomb', 'Shadow Ball', 'psychic', .22, 15000),
  move('mewtwo', 'aura-sphere', 'Aura Sphere', 'bolt', .19, 11000),
  move('mewtwo', 'psychic', 'Psychic', 'psychic', .18, 10000),
  move('terapagos', 'tera-orb', 'Tera Shot', 'bolt', .15, 9000), move('terapagos', 'tera-starstorm', 'Tera Starstorm', 'sky', .2, 15000),
  move('calyrex', 'glacial-lance', 'Glacial Lance', 'bolt', .18, 11000), move('calyrex', 'astral-barrage', 'Astral Barrage', 'psychic', .19, 14000),
  move('heatran', 'magma-storm', 'Magma Storm', 'beam', .21, 14000), move('heatran', 'earth-power', 'Earth Power', 'sky', .18, 13000),
  move('hoopa', 'portal-fists', 'Hyperspace Fury', 'sky', .2, 13000), move('hoopa', 'dark-wave', 'Dark Wave', 'beam', .2, 16000),
  move('latias', 'mist-ball', 'Mist Ball', 'bolt', .16, 10000), move('latias', 'latias-eon', 'Eon Burst', 'psychic', .2, 15000),
  move('latios', 'luster-purge', 'Luster Purge', 'bolt', .17, 10000), move('latios', 'latios-eon', 'Eon Burst', 'psychic', .2, 15000),
  move('koraidon', 'tera-blast', 'Tera Blast', 'bolt', .17, 10000), move('koraidon', 'flamethrower', 'Flamethrower', 'beam', .2, 14000),
  move('miraidon', 'miraidon-pulse', 'Dragon Pulse', 'bolt', .16, 10000), move('miraidon', 'electro-drift', 'Electro Drift', 'rush', .21, 14000),
]

export type FreeIntent = 'wander' | 'watch' | 'greet' | 'play' | 'cast' | 'guard' | 'dodge' | 'recoil' | 'rest'
export interface FreeAgent {
  readonly id: FreeId
  energy: number; intent: FreeIntent; partner?: FreeId; until: number; nextThink: number
  wanderX?: number; goal?: number; phase: number
  /** Last hit and how hard it was: 1 for a direct hit, less for the shock of a stalemate. */
  hitAt: number; hitBy?: FreeId; hitPower: number; guardUntil: number; dodgeUntil: number
  attackReady: number; ready: Record<string, number>; lastSkill?: string; lastTarget?: FreeId
}
/** How a cast fared when it collided with its counter. */
export type FreeClashResult = 'draw' | 'win' | 'lose'
export interface FreeCast {
  readonly id: number; readonly skill: FreeSkill; readonly caster: FreeId; readonly target: FreeId
  readonly start: number; readonly quick: boolean; readonly originX?: number
  outcome?: 'hit' | 'guarded' | 'dodged' | 'clash'
  /** Clock time the two skills meet, the counter they meet and who prevails. */
  clashAt?: number; partner?: number; clash?: FreeClashResult
  /** Share of the line between both casters this cast covers before the collision. */
  clashRatio?: number
  /** A winning skill that lands right at the collision instead of at its own impact. */
  hitAt?: number
  /** The collision has happened. */
  collided?: boolean
}
export interface FreeClash {
  readonly id: number; readonly at: number; readonly between: readonly [FreeId, FreeId]
  /** The pet whose skill broke through, or undefined for a stalemate. */
  readonly winner?: FreeId
  /** Skill ids of the two casters, in the order of `between`. */
  readonly skills: readonly [string, string]
}
export interface FreeWorld {
  readonly width: number
  /** How many scene units a pet takes up compared with the authored stage (enlarged panorama pets need more room). */
  readonly spread?: number
  readonly centers: Readonly<Record<FreeId, { x: number; y: number }>>
  available(id: FreeId): boolean
}

/** At least four skills at once; crowded stages allow one more per two or three pets. */
const MIN_CASTS = 4
const PETS_PER_CAST = 2.5
/** Fresh attacks leave one slot free so a target can always answer with a counter. */
const COUNTER_SLOTS = 1
/** A counter skips most of its charge so both skills can still meet. */
const QUICK_CHARGE = .3
const HIT_FLASH_MS = 900
const CLASH_MS = 1200
/** A stalemate jolts both casters with part of a hit. */
const STALEMATE_SHOCK = .4
/** Strength margin below which two colliding skills cancel each other. */
const STALEMATE_MARGIN = .18
/** The stage settles before the first decisions after a (re)start. */
const SETTLE_MS = 2500
/** Visitors look around briefly after arriving before deciding anything. */
const VISITOR_SETTLE_MS = 1200
/** Feelings drift back toward each pair's natural bond; recent events still dominate. */
const BOND_MEMORY_MS = 90000
/** A wanderer within this distance of its destination picks a new one. */
const ARRIVED = 40
/** A pet already on its way is likelier to keep going than to stop and watch. */
const MOMENTUM = .3
/** Even close friends spar now and then. */
const SPAR = .15
/** Pets keep a social distance while greeting or playing instead of touching. */
const SOCIAL_DISTANCE = 150
/** Candidate destinations compared when a wanderer looks for open space. */
const WANDER_CANDIDATES = 5
const CROWD_RANGE = 140
const CROWD_LANE = 90
const PROJECTILES = new Set<FreeSkillKind>(['bolt', 'beam', 'psychic'])
/** Skills that can collide with another: projectiles and body rushes. */
const CLASHING = new Set<FreeSkillKind>(['bolt', 'beam', 'psychic', 'rush'])
const BUSY = new Set<FreeIntent>(['greet', 'play', 'guard', 'dodge', 'recoil'])
/** Natural feelings between pairs; unlisted pairs start neutral. */
const STARTING_BONDS: readonly (readonly [FreeId, FreeId, number])[] = [
  ['kyogre', 'groudon', -.45], ['ray', 'deoxys', -.2], ['ray', 'groudon', -.1], ['ray', 'kyogre', -.1], ['deoxys', 'kyogre', .1], ['deoxys', 'groudon', 0],
  ['palkia', 'dialga', -.5], ['giratina', 'palkia', -.45], ['giratina', 'dialga', -.45], ['lunala', 'solgaleo', .4],
  ['reshiram', 'zekrom', -.5], ['kyurem', 'reshiram', -.3], ['kyurem', 'zekrom', -.3],
  ['xerneas', 'yveltal', -.55], ['zygarde', 'xerneas', -.2], ['zygarde', 'yveltal', -.2],
  ['zacian', 'zamazenta', .7], ['eternatus', 'zacian', -.6], ['eternatus', 'zamazenta', -.6],
  ['hooh', 'lugia', -.3], ['mewtwo', 'terapagos', -.35], ['calyrex', 'heatran', -.4],
  ['latias', 'latios', .75], ['hoopa', 'latias', -.45], ['hoopa', 'latios', -.45], ['koraidon', 'miraidon', -.45],
]
const RESIDENTS = new Set<FreeId>(RESIDENT_IDS)
/** Residents with a roar to greet; Deoxys and visitors greet silently. */
const ROARING = new Set<FreeId>(['ray', 'kyogre', 'groudon'])
const bondKey = (from: FreeId, to: FreeId) => `${from}>${to}`
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export class FreeLife {
  repertoire?:(caster:FreeId)=>readonly FreeSkill[]
  private used=new Map<FreeId,Map<string,number>>()
  private sequence=0
  private varied(caster:FreeId,choices:readonly FreeSkill[]){
    if(!choices.length)return
    const history=this.used.get(caster)
    const oldest=Math.min(...choices.map(s=>history?.get(s.name)??0))
    const pool=choices.filter(s=>(history?.get(s.name)??0)===oldest)
    const own=pool.filter(s=>!s.id.startsWith('auto/'))
    const source=own.length&&this.random()<.32?own:pool
    return source[Math.floor(this.random()*source.length)]
  }
  private moves(caster:FreeId){return this.repertoire?.(caster)??FREE_SKILLS.filter(s=>s.caster===caster)}
  clock = 0
  agents: Record<FreeId, FreeAgent>
  casts: FreeCast[] = []
  clashes: FreeClash[] = []
  headline = 'Pets are exploring freely'
  readonly stats = { casts: 0, hits: 0, guards: 0, dodges: 0, clashes: 0, overpowers: 0, stalemates: 0, counters: 0, trades: 0, revenge: 0, greets: 0, plays: 0, rests: 0 }
  private bonds = new Map<string, number>()
  private natural = new Map<string, number>()
  private reactions: { at: number; cast: FreeCast }[] = []
  private started: FreeCast[] = []
  private serial = 0
  private centers?: FreeWorld['centers']

  constructor(private random: () => number = Math.random) {
    this.agents = this.freshAgents()
    for (const [a, b, value] of STARTING_BONDS) for (const key of [bondKey(a, b), bondKey(b, a)]) { this.bonds.set(key, value); this.natural.set(key, value) }
  }
  /** Everyone currently making their own decisions, residents first. */
  get roster(): FreeId[] { return Object.keys(this.agents) }
  get active(): boolean { return this.casts.length > 0 }
  /** Anything drawn between pets in scene space: skills, clashes or friendly play. */
  get engaged(): boolean { return this.active || this.clashes.length > 0 || this.roster.some(id => this.agents[id].intent === 'play') }
  get maxCasts(): number { return Math.max(MIN_CASTS, Math.ceil(this.roster.length / PETS_PER_CAST)) }

  has(id: FreeId): boolean { return Object.hasOwn(this.agents, id) }
  /** Visitors step into free life; unknown or present ids are ignored. */
  join(ids: readonly FreeId[]): void {
    ids.filter(id => Object.hasOwn(FREE_PROFILES, id) && !this.has(id)).forEach((id, index) => {
      this.agents[id] = this.createAgent(id, this.clock + VISITOR_SETTLE_MS + index * 700)
    })
  }
  /** Visitors step out: their skills stop and nobody keeps aiming at them. Residents never leave. */
  leave(ids: readonly FreeId[]): void {
    const gone = new Set(ids.filter(id => this.has(id) && !RESIDENTS.has(id)))
    if (!gone.size) return
    const involved = (cast: FreeCast) => gone.has(cast.caster) || gone.has(cast.target)
    for (const cast of this.casts.filter(involved)) {
      const caster = this.agents[cast.caster]
      if (caster && !gone.has(caster.id) && caster.intent === 'cast') Object.assign(caster, { intent: 'watch', partner: undefined, nextThink: this.clock + 400 })
    }
    const removed = new Set(this.casts.filter(involved).map(cast => cast.id))
    this.casts = this.casts.filter(cast => !involved(cast)); this.started = this.started.filter(cast => !involved(cast))
    // A survivor whose counter partner left keeps flying on its own.
    for (const cast of this.casts) if (cast.partner !== undefined && removed.has(cast.partner)) Object.assign(cast, { partner: undefined, clashAt: undefined, clash: undefined, clashRatio: undefined })
    this.reactions = this.reactions.filter(reaction => !involved(reaction.cast))
    this.clashes = this.clashes.filter(clash => !gone.has(clash.between[0]) && !gone.has(clash.between[1]))
    this.agents = Object.fromEntries(Object.entries(this.agents).filter(([id]) => !gone.has(id)))
    for (const agent of Object.values(this.agents)) {
      if (agent.partner && gone.has(agent.partner)) Object.assign(agent, { intent: agent.intent === 'rest' ? 'rest' : 'watch', partner: undefined, until: this.clock })
      if (agent.hitBy && gone.has(agent.hitBy)) agent.hitBy = undefined
      if (agent.lastTarget && gone.has(agent.lastTarget)) agent.lastTarget = undefined
    }
  }
  reset(): void {
    this.casts = []; this.clashes = []; this.reactions = []; this.started = []
    this.agents = this.freshAgents(); this.headline = 'Pets are exploring freely'
  }
  /** A boss takes the stage: skills stop and everyone settles before deciding again. */
  interrupt(): void {
    this.casts = []; this.clashes = []; this.reactions = []; this.started = []
    for (const agent of Object.values(this.agents)) {
      Object.assign(agent, { intent: agent.intent === 'rest' ? 'rest' : 'wander', partner: undefined, wanderX: undefined, until: 0, nextThink: this.clock + SETTLE_MS + this.random() * 1500 })
    }
  }
  affinity(from: FreeId, to: FreeId): number { return this.bonds.get(bondKey(from, to)) ?? 0 }
  befriend(a: FreeId, b: FreeId, amount: number): void { this.adjust(a, b, amount); this.adjust(b, a, amount) }
  /** Hit flash strength 0..1, already scaled by how hard the pet was struck. */
  hit(id: FreeId): number {
    const agent = this.agents[id]
    if (!agent) return 0
    const age = this.clock - agent.hitAt
    return age >= 0 && age < HIT_FLASH_MS ? (1 - age / HIT_FLASH_MS) * agent.hitPower : 0
  }
  castOf(id: FreeId): FreeCast | undefined { return this.casts.find(cast => cast.caster === id) }
  castById(id: number | undefined): FreeCast | undefined { return id === undefined ? undefined : this.casts.find(cast => cast.id === id) }
  drainStarted(): FreeCast[] { const started = this.started; this.started = []; return started }

  /** Sprite action the pet should show. */
  action(id: FreeId): string {
    const cast = this.castOf(id), agent = this.agents[id], profile = profileOf(id)
    if (cast) return cast.skill.action
    if (!agent) return profile.idle
    if (agent.intent === 'rest') return 'sleep'
    if (agent.intent === 'greet' && ROARING.has(id)) return 'roar'
    if (id === 'kyogre' && agent.intent === 'wander' && this.clock > SETTLE_MS && Math.sin(this.clock * .0005 + agent.phase) > .7) return 'dive'
    return profile.idle
  }
  /** Centre x the pet wants to reach, or undefined to hold position. */
  goal(id: FreeId): number | undefined { return this.agents[id]?.goal }
  /** Centre x the pet should face, if it is engaged with someone. */
  facing(id: FreeId): number | undefined {
    const agent = this.agents[id], cast = this.castOf(id)
    if (!agent) return undefined
    const toward = cast?.target ?? (agent.intent === 'wander' || agent.intent === 'rest' ? undefined : agent.partner ?? agent.hitBy)
    return toward ? this.centers?.[toward]?.x : undefined
  }
  /** Charge time a quick counter skips, so sprite animations can start in step with the effect. */
  skipped(cast: FreeCast): number { return cast.quick ? cast.skill.launch * cast.skill.duration * (1 - QUICK_CHARGE) : 0 }
  /** Visual progress 0..1 of a cast. A quick counter compresses only its charge. */
  progress(cast: FreeCast): number { return this.progressAt(cast, this.clock) }
  progressAt(cast: FreeCast, time: number): number {
    const elapsed = time - cast.start, d = cast.skill.duration
    if (!cast.quick) return clamp(elapsed / d, 0, 1)
    const fast = cast.skill.launch * d * QUICK_CHARGE
    return clamp(elapsed < fast ? cast.skill.launch * elapsed / fast : cast.skill.launch + (elapsed - fast) / d, 0, 1)
  }

  advance(delta: number, world: FreeWorld): void {
    if (!Number.isFinite(delta) || delta <= 0) return
    this.clock += delta; this.centers = world.centers
    this.recover(delta)
    this.relax(delta)
    this.react(world)
    this.updateCasts()
    this.clashes = this.clashes.filter(clash => this.clock - clash.at < CLASH_MS)
    for (const id of this.roster) {
      const agent = this.agents[id]
      this.expire(agent)
      if (this.clock >= agent.nextThink && this.present(id, world)) this.think(agent, world)
    }
    for (const id of this.roster) this.agents[id].goal = this.steer(this.agents[id], world)
  }

  /** Registers a skill the pet started by itself (Deoxys after a transformation). */
  adopt(caster: FreeId, world: FreeWorld): FreeCast | undefined {
    if (this.castOf(caster)) return this.castOf(caster)
    const targets = this.roster.filter(id => id !== caster && this.present(id, world))
    const scored = targets.map(id => ({ id, score: (.6 - this.affinity(caster, id)) * (.5 + this.random()) })).sort((a, b) => b.score - a.score)
    const target = scored[0]?.id
    return target ? this.startCast(caster, target, this.repertoire?undefined:FREE_SKILLS.find(skill => skill.caster === caster)?.id) : undefined
  }

  /**
   * Starts a skill. A quick cast is an answer to an incoming skill: it skips most of its charge,
   * may use the slot kept free for counters and collides with the skill it answers when both meet.
   */
  startCast(caster: FreeId, target: FreeId, skillId?: string, quick = false): FreeCast | undefined {
    const agent = this.agents[caster], limit = quick ? this.maxCasts : this.maxCasts - COUNTER_SLOTS
    if (!agent || !this.has(target) || caster === target || this.castOf(caster) || this.casts.length >= limit) return undefined
    const skill = skillId ? this.moves(caster).find(s => s.id === skillId) : this.pickSkill(caster, target)
    if (!skill) return undefined
    const cast: FreeCast = { id: ++this.serial, skill, caster, target, start: this.clock, quick, originX: this.centers?.[caster]?.x }
    this.casts.push(cast); this.started.push(cast)
    const history=this.used.get(caster)??new Map<string,number>()
    history.set(skill.name,++this.sequence)
    this.used.set(caster,history)
    Object.assign(agent, { intent: 'cast', partner: target, lastSkill: skill.id, lastTarget: target, energy: Math.max(0, agent.energy - .06) })
    agent.ready[skill.id] = this.clock + skill.cooldown
    agent.attackReady = this.clock + this.castDuration(cast) + 2000 + this.random() * 7000
    this.stats.casts++
    this.headline = `${nameOf(caster)} → ${nameOf(target)} · ${skill.name}`
    const noticed = Math.max(250, (this.timeAt(cast, skill.launch) - this.clock) * (.35 + this.random() * .4))
    this.reactions.push({ at: this.clock + noticed + this.random() * 500, cast })
    if (quick) for (const other of this.casts) if (other !== cast && other.caster === target && other.target === caster && other.partner === undefined && !other.outcome) this.checkClash(other, cast)
    return cast
  }

  private present(id: FreeId, world: FreeWorld): boolean { return world.available(id) && world.centers[id] !== undefined }
  private createAgent(id: FreeId, thinkAfter: number): FreeAgent {
    return {
      id, energy: .7 + this.random() * .3, intent: 'wander', until: 0, nextThink: thinkAfter + this.random() * 1500,
      phase: this.random() * Math.PI * 2, hitAt: -Infinity, hitPower: 0, guardUntil: -Infinity, dodgeUntil: -Infinity,
      attackReady: this.clock + 3000 + this.random() * 9000, ready: {},
    }
  }
  private freshAgents(): Record<FreeId, FreeAgent> {
    return Object.fromEntries(RESIDENT_IDS.map((id, index) => [id, this.createAgent(id, this.clock + SETTLE_MS + index * 900)]))
  }
  private adjust(from: FreeId, to: FreeId, amount: number): void { this.bonds.set(bondKey(from, to), clamp(this.affinity(from, to) + amount, -1, 1)) }
  private castDuration(cast: FreeCast): number { return cast.skill.duration - this.skipped(cast) }
  private timeAt(cast: FreeCast, progress: number): number {
    const d = cast.skill.duration, launch = cast.skill.launch
    if (!cast.quick) return cast.start + progress * d
    const fast = launch * d * QUICK_CHARGE
    return progress <= launch ? cast.start + progress / launch * fast : cast.start + fast + (progress - launch) * d
  }
  private recover(delta: number): void {
    for (const id of this.roster) {
      const agent = this.agents[id], rate = agent.intent === 'rest' ? .045 : this.castOf(id) ? 0 : .01
      agent.energy = Math.min(1, agent.energy + rate * delta / 1000)
    }
  }
  private relax(delta: number): void {
    const pull = Math.min(1, delta / BOND_MEMORY_MS)
    for (const [key, value] of this.bonds) this.bonds.set(key, value + ((this.natural.get(key) ?? 0) - value) * pull)
  }
  private pickSkill(caster: FreeId, target: FreeId): FreeSkill | undefined {
    const agent = this.agents[caster]
    const ready = this.moves(caster).filter(skill => (agent.ready[skill.id] ?? 0) <= this.clock && (skill.kind !== 'ground' || profileOf(target).grounded))
    const fresh = ready.length > 1 ? ready.filter(skill => skill.id !== agent.lastSkill) : ready
    if(this.repertoire)return this.varied(caster,fresh)
    return fresh[Math.floor(this.random() * fresh.length)]
  }
  /** Any skill of the pet that can meet an incoming one, chosen at random and ready or not. */
  private counterSkill(caster: FreeId, incoming: FreeCast): FreeSkill | undefined {
    const options = this.moves(caster).filter(skill => CLASHING.has(skill.kind) && (PROJECTILES.has(skill.kind) || PROJECTILES.has(incoming.skill.kind) || incoming.skill.kind === 'rush'))
    if(this.repertoire)return this.varied(caster,options)
    return options[Math.floor(this.random() * options.length)]
  }
  /** When both skills overlap in flight they will collide; one breaks through or both cancel out. */
  private checkClash(a: FreeCast, b: FreeCast): void {
    if (!CLASHING.has(a.skill.kind) || !CLASHING.has(b.skill.kind)) return
    // A rush collides only on its final approach, a projectile anywhere along its flight.
    const window = (cast: FreeCast): [number, number] => {
      const { launch, impact } = cast.skill, from = cast.skill.kind === 'rush' ? launch + (impact - launch) * .45 : launch
      return [this.timeAt(cast, from), this.timeAt(cast, impact) - 60]
    }
    const [aFrom, aTo] = window(a), [bFrom, bTo] = window(b)
    const from = Math.max(this.clock, aFrom, bFrom), to = Math.min(aTo, bTo)
    if (from >= to) return
    const launchA=this.timeAt(a,a.skill.launch),launchB=this.timeAt(b,b.skill.launch)
    const durationA=Math.max(1,this.timeAt(a,a.skill.impact)-launchA)
    const durationB=Math.max(1,this.timeAt(b,b.skill.impact)-launchB)
    const at=clamp((durationA*durationB+launchA*durationB+launchB*durationA)/(durationA+durationB),from,to)
    const flown = (cast: FreeCast) => clamp((at - this.timeAt(cast, cast.skill.launch)) / Math.max(1, this.timeAt(cast, cast.skill.impact) - this.timeAt(cast, cast.skill.launch)), .05, 1)
    const share = clamp(flown(a) / (flown(a) + flown(b)), .2, .8)
    const strength = (cast: FreeCast) => cast.skill.power * (.55 + this.random() * .9) * (.6 + .4 * (this.agents[cast.caster]?.energy ?? .5))
    const sa = strength(a), sb = strength(b), margin = (sa - sb) / Math.max(sa, sb)
    const result: FreeClashResult = Math.abs(margin) < STALEMATE_MARGIN ? 'draw' : margin > 0 ? 'win' : 'lose'
    Object.assign(a, { clashAt: at, partner: b.id, clash: result, clashRatio: share })
    Object.assign(b, { clashAt: at, partner: a.id, clash: result === 'draw' ? 'draw' : result === 'win' ? 'lose' : 'win', clashRatio: 1 - share })
  }
  /** The target notices an incoming skill: it answers with a skill of its own, braces, sidesteps or takes it. */
  private react(world: FreeWorld): void {
    const due = this.reactions.filter(reaction => reaction.at <= this.clock)
    this.reactions = this.reactions.filter(reaction => reaction.at > this.clock)
    for (const { cast } of due) {
      const target = this.agents[cast.target]
      if (!target || !this.casts.includes(cast) || cast.outcome || cast.partner !== undefined || !world.available(target.id) || this.castOf(target.id) || target.intent === 'rest') continue
      const bond = this.affinity(target.id, cast.caster), profile = profileOf(target.id), rested = target.energy > .2 ? 1 : .3
      const counter = CLASHING.has(cast.skill.kind) ? this.counterSkill(target.id, cast) : undefined
      const weights = {
        counter: counter ? (.55 + profile.temper * .6 - bond * .4) * rested * (this.repertoire?1.8:1) : 0,
        trade: (counter ? .12 : .4) * profile.temper * rested,
        guard: profile.guard * .9,
        dodge: profile.mobile && cast.skill.kind !== 'sky' && cast.skill.kind !== 'ground' ? .3 : 0,
        take: .5,
      }
      let pick = this.random() * Object.values(weights).reduce((sum, weight) => sum + weight, 0)
      if ((pick -= weights.counter) < 0 && counter) { if (this.startCast(target.id, cast.caster, counter.id, true)) { this.stats.counters++; continue } }
      else if ((pick -= weights.trade) < 0) { if (this.startCast(target.id, cast.caster, undefined, true)) { this.stats.trades++; continue } }
      const until = this.timeAt(cast, cast.skill.impact)
      if ((pick -= weights.guard) < 0) Object.assign(target, { intent: 'guard', partner: cast.caster, guardUntil: until + 400, until: until + 400 })
      else if ((pick -= weights.dodge) < 0) Object.assign(target, { intent: 'dodge', partner: cast.caster, dodgeUntil: until + 300, until: until + 300 })
    }
  }
  private updateCasts(): void {
    for (const cast of this.casts) {
      if (!cast.collided && cast.outcome === undefined && cast.clashAt !== undefined && cast.clash !== undefined && this.clock >= cast.clashAt) this.clash(cast)
      const landed = this.progress(cast) >= cast.skill.impact || (cast.hitAt !== undefined && this.clock >= cast.hitAt)
      if (cast.outcome === undefined && landed) this.impact(cast)
    }
    const done = this.casts.filter(cast => this.clock - cast.start >= this.castDuration(cast))
    for (const cast of done) {
      const agent = this.agents[cast.caster]
      if (agent?.intent === 'cast') Object.assign(agent, { intent: 'watch', partner: undefined, nextThink: this.clock + 600 + this.random() * 1200 })
    }
    this.casts = this.casts.filter(cast => !done.includes(cast))
  }
  /** The collision: the loser's skill shatters, the winner's carries on, a stalemate jolts both. */
  private clash(cast: FreeCast): void {
    const partner = this.castById(cast.partner), pair = partner ? [cast, partner] : [cast]
    const winner = pair.find(c => c.clash === 'win'), loser = pair.find(c => c.clash === 'lose')
    for (const c of pair) { c.collided = true; if (c.clash !== 'win') c.outcome = 'clash' }
    // A rush that loses is struck on the spot; a winning rush plows through and lands as planned.
    if (winner && loser?.skill.kind === 'rush') winner.hitAt = this.clock
    const id = Math.min(cast.id, partner?.id ?? cast.id), names = [cast.skill.name, partner?.skill.name ?? cast.skill.name]
    this.clashes.push({ id, at: this.clock, between: [cast.caster, cast.target], winner: winner?.caster, skills: [cast.skill.id, partner?.skill.id ?? cast.skill.id] })
    this.stats.clashes++; this.befriend(cast.caster, cast.target, .04)
    if (winner && loser) {
      this.stats.overpowers++
      this.headline = `${winner.skill.name} overpowers ${loser.skill.name} · ${nameOf(winner.caster)} breaks through`
      return
    }
    this.stats.stalemates++
    for (const c of pair) Object.assign(this.agents[c.caster] ?? {}, { hitAt: this.clock, hitBy: c.target, hitPower: STALEMATE_SHOCK })
    this.headline = `${names[0]} and ${names[1]} collide · ${nameOf(cast.caster)} and ${nameOf(cast.target)} are pushed back`
  }
  private impact(cast: FreeCast): void {
    const target = this.agents[cast.target], name = nameOf(cast.target)
    if (!target) return
    if (target.guardUntil >= this.clock) {
      cast.outcome = 'guarded'; target.energy = Math.max(0, target.energy - .03); this.stats.guards++
      this.headline = `${name} guards against ${cast.skill.name}`; return
    }
    if (target.dodgeUntil >= this.clock && cast.skill.kind !== 'sky') {
      cast.outcome = 'dodged'; this.stats.dodges++; this.headline = `${name} dodges ${cast.skill.name}`; return
    }
    cast.outcome = 'hit'; this.stats.hits++
    Object.assign(target, { energy: Math.max(0, target.energy - cast.skill.power), hitAt: this.clock, hitBy: cast.caster, hitPower: 1 })
    this.adjust(cast.target, cast.caster, -.12); this.adjust(cast.caster, cast.target, -.02)
    if (!this.castOf(target.id)) Object.assign(target, { intent: 'recoil', partner: cast.caster, until: this.clock + 900, nextThink: this.clock + 900 + this.random() * 900 })
    this.headline = `${cast.skill.name} hits ${name}`
  }
  private expire(agent: FreeAgent): void {
    if (agent.intent === 'rest' && agent.energy >= .9) Object.assign(agent, { intent: 'wander', wanderX: undefined, nextThink: this.clock })
    if (!BUSY.has(agent.intent) || this.clock < agent.until) return
    if ((agent.intent === 'greet' || agent.intent === 'play') && agent.partner) {
      this.befriend(agent.id, agent.partner, agent.intent === 'play' ? .03 : .02)
      if (agent.intent === 'play') agent.energy = Math.max(0, agent.energy - .04)
    }
    Object.assign(agent, { intent: 'watch', partner: undefined, nextThink: Math.min(agent.nextThink, this.clock + 300 + this.random() * 700) })
  }
  private think(agent: FreeAgent, world: FreeWorld): void {
    agent.nextThink = this.clock + 700 + this.random() * 2000
    if (this.castOf(agent.id) || BUSY.has(agent.intent) || agent.intent === 'rest') return
    const me = profileOf(agent.id)
    const options: { score: number; act: () => void }[] = []
    if (agent.energy < .35) options.push({ score: (.4 - agent.energy) * 8, act: () => this.rest(agent) })
    // A wanderer keeps its destination until it arrives, so slow walkers travel instead of jittering.
    const travelling = agent.intent === 'wander' && agent.wanderX !== undefined && Math.abs((world.centers[agent.id]?.x ?? agent.wanderX) - agent.wanderX) > ARRIVED
    options.push({ score: .25 + this.random() * .25 + (travelling ? MOMENTUM : 0), act: () => Object.assign(agent, { intent: 'wander', partner: undefined, wanderX: travelling ? agent.wanderX : this.openSpace(agent.id, world) }) })
    const spectacle = this.casts.find(cast => cast.caster !== agent.id && cast.target !== agent.id)
    if (spectacle) options.push({ score: .3 + this.random() * .2, act: () => Object.assign(agent, { intent: 'watch', partner: spectacle.caster }) })
    const canAttack = this.clock >= agent.attackReady && this.casts.length < this.maxCasts - COUNTER_SLOTS
    const present = this.roster.filter(id => id !== agent.id && this.present(id, world))
    const awake=present.filter(id=>this.agents[id].intent!=='rest')
    const alternatives=awake.filter(id=>id!==agent.lastTarget)
    const targets=alternatives.length?alternatives:awake
    const spontaneous=canAttack&&targets.length&&this.random()<.72?targets[Math.floor(this.random()*targets.length)]:undefined
    for (const id of present) {
      const other = this.agents[id], bond = this.affinity(agent.id, id), sleeping = other.intent === 'rest'
      const revenge = agent.hitBy === id && this.clock - agent.hitAt < 15000
      // Sleeping pets are only disturbed out of revenge; repeating the last target is less appealing.
      if (canAttack && (!spontaneous||id===spontaneous) && (!alternatives.length||id!==agent.lastTarget) && (!sleeping || revenge)) {
        const novelty = agent.lastTarget === id ? .45 : 1
        const score = spontaneous ? (.45+this.random())*agent.energy : me.temper * (Math.max(SPAR, .55 - bond) + (revenge ? .7 : 0)) * agent.energy * (.35 + this.random() * 1.3) * novelty * (sleeping ? .5 : 1)
        options.push({ score, act: () => { if (revenge) this.stats.revenge++; this.startCast(agent.id, id) } })
      }
      if (agent.energy > .3 && !sleeping && !BUSY.has(other.intent) && !this.castOf(id)) {
        options.push({ score: me.social * (.6 + bond) * (.4 + this.random() * 1.2), act: () => this.meet(agent, other) })
      }
    }
    options.sort((a, b) => b.score - a.score)[0]?.act()
  }
  /** A destination with room around it: the least crowded of a few random spots in the pet's own lane. */
  private openSpace(id: FreeId, world: FreeWorld): number {
    const me = world.centers[id], margin = Math.min(80, world.width * .08), spread = world.spread ?? 1
    let best = margin + this.random() * (world.width - 2 * margin), crowd = Infinity
    for (let i = 0; i < WANDER_CANDIDATES; i++) {
      const x = margin + this.random() * (world.width - 2 * margin)
      let near = this.random() * .2
      for (const [other, at] of Object.entries(world.centers)) if (other !== id && (!me || Math.abs(at.y - me.y) < CROWD_LANE * spread)) near += Math.exp(-Math.abs(at.x - x) / (CROWD_RANGE * spread))
      if (near < crowd) { crowd = near; best = x }
    }
    return best
  }
  private rest(agent: FreeAgent): void {
    Object.assign(agent, { intent: 'rest', partner: undefined }); this.stats.rests++
    this.headline = `${nameOf(agent.id)} takes a rest`
  }
  private meet(agent: FreeAgent, other: FreeAgent): void {
    if (this.affinity(other.id, agent.id) < -.4 && this.random() < .5) {
      Object.assign(agent, { intent: 'watch', partner: other.id })
      this.headline = `${nameOf(other.id)} ignores ${nameOf(agent.id)}`; return
    }
    const kind: FreeIntent = this.random() < .5 ? 'greet' : 'play'
    const until = this.clock + (kind === 'greet' ? 2600 : 4800) + this.random() * 1200
    Object.assign(agent, { intent: kind, partner: other.id, until }); Object.assign(other, { intent: kind, partner: agent.id, until })
    if (kind === 'greet') this.stats.greets++; else this.stats.plays++
    this.headline = `${nameOf(agent.id)} ${kind === 'greet' ? 'greets' : 'plays with'} ${nameOf(other.id)}`
  }
  private steer(agent: FreeAgent, world: FreeWorld): number | undefined {
    const me = world.centers[agent.id], other = agent.partner ? world.centers[agent.partner] : undefined
    if (!me) return undefined
    const side = other && me.x < other.x ? -1 : 1, spread = world.spread ?? 1
    if (agent.intent === 'wander') return agent.wanderX ??= this.openSpace(agent.id, world)
    // Greeting and play keep a social distance; play circles the partner instead of closing in.
    if (agent.intent === 'greet' && other) return other.x + side * SOCIAL_DISTANCE * spread
    if (agent.intent === 'play' && other) return other.x + side * (SOCIAL_DISTANCE - 20 + Math.sin(this.clock * .0021 + agent.phase) * 40) * spread
    if (agent.intent === 'dodge' && other) return me.x - side * 140 * spread
    const cast = this.castOf(agent.id)
    if (cast?.skill.kind !== 'rush') return undefined
    const target = world.centers[cast.target], p = this.progress(cast), origin = cast.originX ?? me.x
    if (!target || cast.outcome === 'clash') return origin
    return p >= cast.skill.launch && p < cast.skill.impact ? target.x + (target.x >= origin ? -60 : 60) * spread : origin
  }
}
