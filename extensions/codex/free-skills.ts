import { LEGEND_ART } from './free-art-legends'
import { REGION_ART } from './free-art-regions'
import { ENCOUNTER_ART } from './free-art-encounters'

/**
 * Free-life drawings of each pet's own skills. Every visitor's skill is ported stroke for stroke
 * from its authored encounter (creation, Giratina, Sun & Moon, Unova, Kalos, Galar, avian, rider,
 * stellar/magma and portal/paradox) so a free skill is never smaller or weaker than the cinematic.
 */
export type Point = { x: number; y: number }
/** Where a cast started, who it is aimed at, the caster's body and the floor it stands on. */
export interface SkillCue { readonly source: Point; readonly target: Point; readonly body: Point; readonly ground: number }
export interface SkillPaint {
  readonly ctx: CanvasRenderingContext2D
  /** Where the skill leaves the caster. */
  readonly from: Point
  /** Leading edge right now. */
  readonly head: Point
  /** Where this stretch of flight ends: the target, the collision point or past a dodger. */
  readonly to: Point
  /** Flight progress 0..1 along from → to. */
  readonly q: number
  readonly ms: number
  readonly cue?: SkillCue
}
export interface SkillArt {
  /** Main, deep and light colours shared by charges, impacts and collisions. */
  readonly palette: readonly [string, string, string]
  /** A beam, breath or whip stays connected to its caster instead of flying free. */
  readonly beam?: boolean
  /** Height of a lobbed projectile's arc. */
  readonly arc?: number
  charge(ctx: CanvasRenderingContext2D, at: Point, q: number, ms: number, cue?: SkillCue): void
  travel(paint: SkillPaint): void
  /** Extra impact detail drawn on top of the shared burst. */
  impact?(ctx: CanvasRenderingContext2D, at: Point, f: number, ms: number, cue?: SkillCue): void
  /** Authored detail around a rushing body. */
  rush?(ctx: CanvasRenderingContext2D, body: Point, direction: number, ms: number, cue?: SkillCue): void
  /** A skill that forms at its target: `build` grows until it lands, `after` runs 0..1 once it has. */
  area?(ctx: CanvasRenderingContext2D, cue: SkillCue, build: number, after: number, ms: number, elapsed: number): void
}

export const px = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))) }
export const lerp = (a: Point, b: Point, f: number): Point => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f })
const normal = (a: Point, b: Point): Point => { const d = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)); return { x: -(b.y - a.y) / d, y: (b.x - a.x) / d } }

export function stroke(ctx: CanvasRenderingContext2D, a: Point, b: Point, width: number, color: string): void {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, width); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
}
export function disc(ctx: CanvasRenderingContext2D, at: Point, radius: number, color: string): void {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(at.x, at.y, Math.max(.5, radius), 0, Math.PI * 2); ctx.fill()
}
/** The air-duel orb: warm rim, coloured body and a bright highlight. */
export function orb(ctx: CanvasRenderingContext2D, at: Point, radius: number, core: string, rim = '#ffefcb', light = '#fffbe8'): void {
  disc(ctx, at, radius + 2, rim); disc(ctx, at, radius, core); disc(ctx, { x: at.x - radius * .3, y: at.y - radius * .3 }, radius * .4, light)
}
export function ring(ctx: CanvasRenderingContext2D, at: Point, radius: number, color: string, flat = 1, width = 2, rotation = 0): void {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath()
  ctx.ellipse(at.x, at.y, Math.max(1, radius), Math.max(1, radius * flat), rotation, 0, Math.PI * 2); ctx.stroke()
}
export function sparks(ctx: CanvasRenderingContext2D, at: Point, radius: number, color: string, count: number, ms: number, light = '#fff6d8'): void {
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count + ms * .002, r = radius * (.45 + (i % 5) / 8)
    px(ctx, at.x + Math.cos(a) * r - 1, at.y + Math.sin(a) * r - 1, 2, 2, i % 2 ? light : color)
  }
}
/** A jagged lightning stroke between two points. */
export function bolt(ctx: CanvasRenderingContext2D, a: Point, b: Point, color: string, ms: number, seed = 0, width = 2, jitter = 9): void {
  const n = normal(a, b), steps = 7
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y)
  for (let i = 1; i < steps; i++) {
    const at = lerp(a, b, i / steps), off = Math.sin(ms * .05 + i * 2.7 + seed * 1.9) * jitter
    ctx.lineTo(at.x + n.x * off, at.y + n.y * off)
  }
  ctx.lineTo(b.x, b.y); ctx.stroke()
}
/** Kalos and Galar beams: a polygon that widens from the mouth, drawn in shrinking colour layers. */
function trail(ctx: CanvasRenderingContext2D, from: Point, head: Point, q: number, color: string, size: number, count = 7): void {
  for (let i = 1; i <= count; i++) { const at = lerp(from, head, Math.max(0, 1 - i * .045 / Math.max(.15, q))); ctx.save(); ctx.globalAlpha *= 1 - i / (count + 1); disc(ctx, at, size * (1 - i / (count + 2)), color); ctx.restore() }
}
/** A crescent blade facing its flight direction. */
function crescent(ctx: CanvasRenderingContext2D, at: Point, angle: number, radius: number, colors: readonly string[]): void {
  colors.forEach((color, i) => {
    const r = radius - i * radius * .14, w = Math.max(1.5, radius * .38 - i * radius * .09)
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(at.x, at.y, r, angle - 1.15, angle + 1.15); ctx.stroke()
  })
}

// Charges shared by several pets.
const chargeOrb = (core: string, halo: string, rim?: string) => (ctx: CanvasRenderingContext2D, at: Point, q: number, ms: number): void => {
  ring(ctx, at, 22 - 14 * q, halo); sparks(ctx, at, 26 * (1 - q) + 6, halo, 8, ms)
  if (rim) orb(ctx, at, 2 + q * 7, core, rim); else disc(ctx, at, 2 + q * 7, core)
}
const projectile = (core: string, deep: string, size = 8, rim?: string) => ({ ctx, from, head, q }: SkillPaint): void => {
  stroke(ctx, lerp(from, head, Math.max(0, 1 - .3 / Math.max(.3, q))), head, Math.max(2, size * .45), deep)
  trail(ctx, from, head, q, core, size * .8); orb(ctx, head, size, core, rim)
}

const PSYCHIC: SkillArt = { palette: ['#e7b0ff', '#753b78', '#fff0ff'], charge: chargeOrb('#ff8d9a', '#e5a0fb'), travel: projectile('#ff8d9a', '#753b78') }
const AREA_ONLY: SkillArt = { palette: ['#ffffff', '#888888', '#ffffff'], charge: () => undefined, travel: () => undefined }

export const SKILL_ART: Readonly<Record<string, SkillArt>> = {
  ...LEGEND_ART, ...REGION_ART, ...ENCOUNTER_ART,
  'extreme-speed': { palette: ['#68f1c8', '#2a8f73', '#e9fff5'], charge: chargeOrb('#b5ffe2', '#68f1c8'), travel: () => undefined },
  // Kyogre's water skills and Deoxys' Psycho Boost fly through their own authored renderers.
  'psycho-boost': PSYCHIC,
  'hydro-cannon': { ...AREA_ONLY, palette: ['#46c8ff', '#258ebd', '#d3ffff'] },
  'whirlpool': { ...AREA_ONLY, palette: ['#5fd0ff', '#1f6f9e', '#d3ffff'] },
  'thunder': { ...AREA_ONLY, palette: ['#fff27a', '#3a6fd8', '#ffffff'] },
  // Groudon's Precipice Blades and Meteor Rain are the ground duel's own functions.
  'precipice-blades': { ...AREA_ONLY, palette: ['#ff9254', '#8b4835', '#ffc262'] },
  'meteor-rain': { ...AREA_ONLY, palette: ['#ff9254', '#8b2f1a', '#ffe08a'] },
}
const FALLBACK: SkillArt = { palette: ['#ffffff', '#9aa3b5', '#ffffff'], charge: chargeOrb('#ffffff', '#cfd8e3'), travel: projectile('#ffffff', '#9aa3b5') }
export const skillArt = (id: string): SkillArt => SKILL_ART[id] ?? FALLBACK

/** Speed streaks behind every rushing body, plus Rayquaza's Extreme Speed crescent; skills add their own detail through `rush`. */
export function drawRushArt(ctx: CanvasRenderingContext2D, id: string, body: Point, direction: number): void {
  const [main, , light] = skillArt(id).palette
  for (let i = 0; i < 7; i++) {
    const length = 26 + i * 9, y = body.y - 18 + i * 6
    px(ctx, direction > 0 ? body.x - length - 16 : body.x + 16, y, length, 2, i % 2 ? light : main)
  }
  if (id === 'extreme-speed') { const front = { x: body.x + direction * 34, y: body.y }; crescent(ctx, front, direction > 0 ? 0 : Math.PI, 24, ['#2a8f73', '#68f1c8', '#e9fff5']) }
}
