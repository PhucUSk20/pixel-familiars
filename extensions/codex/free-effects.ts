import { drawMeteorRain, drawPrecipiceBlades } from './ground-duel-effects'
import { drawSpaceCrack } from './creation-effects'
import { FREE_PROFILES, type FreeCast, type FreeClashResult, type FreeId } from './free-life'
import { bolt, disc, drawRushArt, lerp, px, ring, skillArt, sparks, stroke, type Point, type SkillCue } from './free-skills'

/** Where two skills meet this frame, when the meeting happens and how the cast fares. */
export interface FreeClashView { at: Point; progress: number; result: FreeClashResult }
/** One free skill as it is drawn this frame. */
export interface FreeCastView {
  cast: FreeCast; progress: number
  /** The caster's mouth (or hand) and the target's body. */
  source: Point; target: Point
  /** The caster's body, which a rush carries into the target. */
  body?: Point
  clash?: FreeClashView
  /** Progress at which the skill landed when it broke through a collision early. */
  impactProgress?: number
  /** Ground line the caster stands on, for skills that erupt from it. */
  ground?: number
}

export const FREE_COLORS: Readonly<Record<FreeId, string>> = Object.fromEntries(Object.entries(FREE_PROFILES).map(([id, profile]) => [id, profile.color]))
const GROUND_SURFACE = 189
/** Kyogre's water skills and Deoxys' Psycho Boost fly through their own authored renderers. */
const OWN_RENDERER = new Set(['hydro-cannon', 'whirlpool', 'thunder', 'psycho-boost'])
/** How long hits, guards and dodges stay on screen after a skill lands. */
const OUTCOME_MS = 1000
/** Beams stay connected briefly after landing, then fade. */
const BEAM_HOLD = .08
const BEAM_FADE = .08
/** Shield distance in front of a guarding pet. */
const SHIELD_GAP = 40
/** Tera Starstorm's authored star volley is compressed into the free skill's window. */
const STARSTORM_PACE = 1.8
/** Share of the cast over which an area skill fades once it has landed. */
const AREA_FADE = .2
export const CLASH_MS = 1200

/** Phase name shared by status text, dataset and the panorama focus. */
export function freePhase(view: FreeCastView): string {
  const { cast, progress: p } = view, skill = cast.skill
  if (view.clash && p >= view.clash.progress && view.clash.result !== 'win') return 'clash'
  const landed = view.impactProgress ?? skill.impact
  return p < skill.launch ? 'charge' : p < landed ? 'projectile' : p < Math.min(1, landed + .18) ? 'impact' : 'recover'
}

/**
 * Draws at `size` times the authored scale while every given point stays put: points are scaled
 * down by `size` and the canvas up, so beams, orbs and sparks grow with enlarged pets.
 */
export function drawSized(ctx: CanvasRenderingContext2D, size: number, draw: (at: (point: Point) => Point) => void): void {
  if (!(size > 1)) { draw(point => point); return }
  ctx.save(); ctx.scale(size, size)
  try { draw(point => ({ x: point.x / size, y: point.y / size })) } finally { ctx.restore() }
}

/** Kyogre's water skills and Deoxys' Psycho Boost normally fly through their own renderers. */
export const ownRenderer = (id: string): boolean => OWN_RENDERER.has(id)

/**
 * Draws one free skill with its caster's own authored look; returns its phase. `size` enlarges it
 * with panorama pets; `authored` leaves the flight to the caster's own renderer.
 */
export function drawFreeCast(ctx: CanvasRenderingContext2D, view: FreeCastView, size = 1, authored = OWN_RENDERER.has(view.cast.skill.id)): string {
  drawSized(ctx, size, at => {
    const shown: FreeCastView = size > 1 ? {
      ...view, source: at(view.source), target: at(view.target), body: view.body && at(view.body),
      clash: view.clash && { ...view.clash, at: at(view.clash.at) }, ground: (view.ground ?? GROUND_SURFACE) / size,
    } : view
    const kind = view.cast.skill.kind
    if (!authored) {
      if (kind === 'rush') drawRush(ctx, shown)
      else if (kind === 'ground' || kind === 'sky') drawArea(ctx, shown)
      else drawFlight(ctx, shown)
    }
    drawOutcome(ctx, shown)
  })
  return freePhase(view)
}

/** What every authored drawing may need besides its own path: source, target, body and floor. */
const cueOf = (view: FreeCastView): SkillCue => ({ source: view.source, target: view.target, body: view.body ?? view.source, ground: view.ground ?? GROUND_SURFACE })
const arcPoint = (from: Point, to: Point, q: number, arc: number): Point => { const at = lerp(from, to, q); return { x: at.x, y: at.y - Math.sin(q * Math.PI) * arc } }
const shieldPoint = (source: Point, target: Point): Point => { const d = Math.max(1, Math.hypot(target.x - source.x, target.y - source.y)); return lerp(target, source, Math.min(.5, SHIELD_GAP / d)) }

/**
 * Projectiles and beams. Case 1: the skill flies straight into its target (hit, guard or dodge).
 * Case 2: it meets the target's counter mid-way; the loser shatters or is pushed back, a stalemate
 * holds at the collision, and the winner carries on from the collision point into the target.
 */
function drawFlight(ctx: CanvasRenderingContext2D, view: FreeCastView): void {
  const { cast, progress: p, source, target, clash } = view, skill = cast.skill, art = skillArt(skill.id), ms = p * skill.duration
  const { launch, impact } = skill, cue = cueOf(view)
  if (p < launch) { art.charge(ctx, source, p / launch, ms, cue); return }
  const paint = (from: Point, to: Point, q: number, fade = 1): void => {
    if (fade <= 0) return
    const head = arcPoint(from, to, Math.max(0, Math.min(1, q)), art.arc ?? 0)
    ctx.save(); ctx.globalAlpha *= Math.min(1, fade)
    art.travel({ ctx, from: art.beam ? source : from, head, to, q: Math.max(0, Math.min(1, q)), ms, cue })
    ctx.restore()
  }
  if (clash) {
    const meet = Math.max(launch + .01, clash.progress)
    if (p < meet) { paint(source, clash.at, (p - launch) / (meet - launch)); return }
    const after = p - meet
    if (clash.result === 'win') {
      const land = Math.max(meet + .04, view.impactProgress ?? impact)
      if (p < land) paint(clash.at, target, after / (land - meet))
      else if (art.beam) paint(clash.at, target, 1, 1 - (p - land - BEAM_HOLD) / BEAM_FADE)
      return
    }
    if (!art.beam) return
    // A beam that lost is shoved back toward its caster; a stalemate holds at the collision.
    if (clash.result === 'lose') paint(source, lerp(clash.at, source, Math.min(1, after / .12) * .55), 1, 1 - after / .14)
    else paint(source, clash.at, 1, 1 - (after - BEAM_HOLD * .75) / BEAM_FADE)
    return
  }
  const end = cast.outcome === 'guarded' ? shieldPoint(source, target) : target
  if (p < impact) { paint(source, end, (p - launch) / (impact - launch)); return }
  const after = p - impact
  if (cast.outcome === 'dodged') {
    // The dodged skill keeps flying past the empty spot and fades out.
    const beyond = { x: target.x + (target.x - source.x) * .6, y: target.y + (target.y - source.y) * .6 }, f = after * skill.duration / 600
    if (f < 1) paint(source, beyond, 1 / 1.6 + f * (1 - 1 / 1.6), 1 - f)
    return
  }
  if (art.beam) paint(source, end, 1, 1 - (after - BEAM_HOLD) / BEAM_FADE)
}

/** Body rushes: a charge at the body, the authored trail while it closes in, nothing after a lost collision. */
function drawRush(ctx: CanvasRenderingContext2D, view: FreeCastView): void {
  const { cast, progress: p, target } = view, skill = cast.skill, body = view.body ?? view.source, ms = p * skill.duration, art = skillArt(skill.id), cue = cueOf(view)
  if (p < skill.launch) { art.charge(ctx, body, p / skill.launch, ms, cue); return }
  const stopped = view.clash && p >= view.clash.progress && view.clash.result !== 'win'
  const land = view.impactProgress ?? skill.impact, direction = target.x >= (cast.originX ?? body.x) ? 1 : -1
  if (!stopped && p < land) { drawRushArt(ctx, skill.id, body, direction); art.rush?.(ctx, body, direction, ms, cue) }
}

/** Skills that form at the target: Groudon's authored blades and meteors, starstorms, portals and eruptions. */
function drawArea(ctx: CanvasRenderingContext2D, view: FreeCastView): void {
  const { cast, progress: p, source, target } = view, skill = cast.skill, ms = p * skill.duration, { launch, impact } = skill, ground = view.ground ?? GROUND_SURFACE
  if (skill.id === 'precipice-blades') { drawPrecipiceBlades(ctx, p, { x: source.x, y: ground }, target, ground); return }
  if (skill.id === 'meteor-rain') { drawMeteorRain(ctx, p, source, target); return }
  const art = skillArt(skill.id), cue = cueOf(view)
  if (p < launch) { art.charge(ctx, source, p / launch, ms, cue); return }
  const build = Math.min(1, (p - launch) / Math.max(.01, impact - launch)), after = p < impact ? 0 : Math.min(1, (p - impact) / AREA_FADE)
  if (after < 1) art.area?.(ctx, cue, build, after, ms, (p - launch) * skill.duration * STARSTORM_PACE)
}

/** Hit bursts, a raised barrier or a dodge afterimage once a skill lands. */
function drawOutcome(ctx: CanvasRenderingContext2D, view: FreeCastView): void {
  const { cast, progress: p, target, source } = view, outcome = cast.outcome
  if (!outcome || outcome === 'clash') return
  const landed = view.impactProgress ?? cast.skill.impact, f = (p - landed) * cast.skill.duration / OUTCOME_MS
  if (f < 0 || f > 1) return
  const art = skillArt(cast.skill.id), ms = p * cast.skill.duration
  if (outcome === 'hit') {
    drawBurst(ctx, target, f, art.palette, .8 + cast.skill.power * 2)
    if (cast.skill.id === 'spacial-rend' && f < .8) drawSpaceCrack(ctx, target, 16 + f * 30, ms / 1000, 1 - f / .8)
    art.impact?.(ctx, target, f, ms, cueOf(view))
    return
  }
  if (outcome === 'guarded') {
    const at = shieldPoint(source, target), color = FREE_COLORS[cast.target] ?? '#9bd5ff'
    ctx.save(); ctx.globalAlpha *= 1 - f
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + f, b = a + Math.PI / 3, r = 44 + f * 6; stroke(ctx, { x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * .85 }, { x: target.x + Math.cos(b) * r, y: target.y + Math.sin(b) * r * .85 }, 3, i % 2 ? '#e9f7ff' : color) }
    ring(ctx, at, 6 + f * 20, art.palette[0], .7); sparks(ctx, at, 8 + f * 36, art.palette[0], 12, ms, art.palette[2])
    ctx.restore()
    return
  }
  // Dodged: speed streaks trailing from where the pet just was.
  const away = Math.sign(target.x - source.x) || 1
  ctx.save(); ctx.globalAlpha *= (1 - f) * .7
  for (let i = 0; i < 5; i++) stroke(ctx, { x: target.x - away * (10 + f * 30), y: target.y - 20 + i * 10 }, { x: target.x - away * (36 + i * 4 + f * 30), y: target.y - 20 + i * 10 }, 2, '#e9f2fb')
  ctx.restore()
}

/** The shared impact burst: white flash, two rings, streaks, falling debris and a puff of smoke. */
export function drawBurst(ctx: CanvasRenderingContext2D, at: Point, f: number, palette: readonly [string, string, string], scale = 1): void {
  if (f < 0 || f > 1) return
  const [main, deep, light] = palette, fade = 1 - f
  ctx.save(); const base = ctx.globalAlpha
  if (f < .25) { ctx.globalAlpha = base * (1 - f / .25); disc(ctx, at, (14 + f * 36) * scale, light); disc(ctx, at, (8 + f * 18) * scale, '#ffffff') }
  ctx.globalAlpha = base * fade
  ring(ctx, at, (10 + f * 38) * scale, main, 1, 3); ring(ctx, at, (6 + f * 26) * scale, deep, .6, 2)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + .2, r1 = (8 + f * 22) * scale, r2 = (14 + f * 48) * scale
    stroke(ctx, { x: at.x + Math.cos(a) * r1, y: at.y + Math.sin(a) * r1 }, { x: at.x + Math.cos(a) * r2, y: at.y + Math.sin(a) * r2 }, 2, i % 2 ? light : main)
  }
  for (let i = 0; i < 10; i++) { const a = i * 2.39 + .5, speed = 40 + (i % 4) * 14; px(ctx, at.x + Math.cos(a) * speed * f * scale - 1, at.y + Math.sin(a) * speed * .7 * f * scale + f * f * 46 - 1, 3, 3, i % 3 ? deep : main) }
  ctx.globalAlpha = base * fade * .35
  for (let i = 0; i < 4; i++) disc(ctx, { x: at.x + (i - 1.5) * 10 * f, y: at.y - f * 14 - i * 2 }, (6 + f * 14) * scale, '#cfd8e3')
  ctx.restore()
}

/**
 * Two skills colliding, in both casters' colours. `push` points from the collision toward the pet
 * whose skill lost, so the blast leans that way; 0 is a stalemate.
 */
export function drawClash(ctx: CanvasRenderingContext2D, at: Point, age: number, first: readonly [string, string, string], second: readonly [string, string, string], push = 0, size = 1): void {
  if (age < 0 || age > CLASH_MS) return
  drawSized(ctx, size, place => paintClash(ctx, place(at), age, first, second, push))
}
function paintClash(ctx: CanvasRenderingContext2D, at: Point, age: number, first: readonly [string, string, string], second: readonly [string, string, string], push: number): void {
  const f = age / CLASH_MS, fade = 1 - f
  ctx.save(); const base = ctx.globalAlpha
  if (f < .3) { ctx.globalAlpha = base * (1 - f / .3); disc(ctx, at, 30 * (1 - f) + 6, '#ffffff'); disc(ctx, { x: at.x - 8, y: at.y }, 14, first[0]); disc(ctx, { x: at.x + 8, y: at.y }, 14, second[0]); disc(ctx, at, 9, '#ffffff') }
  ctx.globalAlpha = base * fade
  ring(ctx, at, 10 + f * 64, first[0], 1, 3); ring(ctx, at, 6 + f * 46, second[0], .55, 2); ring(ctx, at, 20 + f * 100, first[2], .28, 1)
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10 + .1, lean = push ? (Math.cos(a) * push > 0 ? 1.6 : .55) : 1
    stroke(ctx, { x: at.x + Math.cos(a) * (10 + f * 24), y: at.y + Math.sin(a) * (10 + f * 24) }, { x: at.x + Math.cos(a) * (18 + f * 70) * lean, y: at.y + Math.sin(a) * (18 + f * 70) * lean }, 2, i % 2 ? first[0] : second[0])
  }
  if (f < .5) for (let i = 0; i < 4; i++) bolt(ctx, at, { x: at.x + Math.cos(i * 1.57 + .7) * 42, y: at.y + Math.sin(i * 1.57 + .7) * 32 }, i % 2 ? first[2] : second[2], age, i, 1, 8)
  sparks(ctx, at, 12 + f * 80, first[1], 16, age, second[2])
  ctx.restore()
}

/** A hexagonal barrier, as in the authored shields, while a pet braces for an incoming skill. */
export function drawGuard(ctx: CanvasRenderingContext2D, at: Point, clock: number, color: string, size = 1): void {
  drawSized(ctx, size, place => paintGuard(ctx, place(at), clock, color))
}
function paintGuard(ctx: CanvasRenderingContext2D, at: Point, clock: number, color: string): void {
  const r = 42 + Math.sin(clock * .012) * 2, spin = clock * .0008
  const corner = (i: number): Point => { const a = spin + i * Math.PI / 3; return { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * .85 } }
  ctx.save(); const base = ctx.globalAlpha
  ctx.globalAlpha = base * .16; ctx.fillStyle = color; ctx.beginPath()
  for (let i = 0; i < 6; i++) { const c = corner(i); ctx.lineTo(c.x, c.y) }
  ctx.closePath(); ctx.fill()
  ctx.globalAlpha = base * .8
  for (let i = 0; i < 6; i++) stroke(ctx, corner(i), corner(i + 1), 2, i % 2 ? '#e9f7ff' : color)
  ctx.restore()
}
