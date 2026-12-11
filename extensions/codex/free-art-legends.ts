import type { SkillArt, SkillCue } from './free-skills'
import { drawPlasmaRings } from './plasma-rings'
import { Air, Celestial, Creation, Ground, Shadow, axis, lerp, pixel, porb, seconds, toward, type Point } from './free-art-kit'

/**
 * Free skills of Rayquaza, Groudon, Palkia, Dialga, Giratina, Lunala and Solgaleo, ported stroke
 * for stroke from the air duel, ground duel, creation battle, shadow fight and celestial encounter.
 * Sizes, colours and timings are the authored ones; a free skill may only add to them.
 */
type Ctx = CanvasRenderingContext2D
/** True once a beam has reached the end of its stretch. */
export const reached = (q: number): boolean => q >= .999
/** Full length of a beam's stretch, so widths taper exactly as in the cinematic. */
export const spanOf = (from: Point, head: Point, to: Point): number => Math.max(1, Math.hypot(head.x - from.x, head.y - from.y), Math.hypot(to.x - from.x, to.y - from.y))
const offset = (at: Point, nx: number, ny: number, r: number): Point => ({ x: at.x + nx * r, y: at.y + ny * r })
const sideOf = (cue: SkillCue | undefined, at: Point): { nx: number; ny: number } => cue ? axis(cue.source, at) : { nx: 0, ny: 1 }

// Rayquaza: the energy orb and the three-layer fire breath of the air duel.
const BREATH = ['#ac3029', '#ff8139', '#fffbea'] as const
function rayBreath(ctx: Ctx, from: Point, head: Point, q: number, t: number): void {
  const slices = Math.max(65, Math.ceil(Math.hypot(head.x - from.x, head.y - from.y) / 2.5))
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < slices; i++) {
    const f = i / (slices - 1), at = lerp(from, head, f), width = (3 + f * 18) * (1 - layer * .32)
    pixel(ctx, at.x, at.y - width * .35 + Math.sin(f * 30 - t * 25) * width * .2, 3, Math.max(2, width * .7), BREATH[layer])
  }
  for (let i = 0; i < 20; i++) { const f = (t * 1.6 + i * .137) % 1, at = lerp(from, head, f); pixel(ctx, at.x, at.y + Math.sin(i * 4 + t * 11) * (3 + f * 13), 2, 3, i % 3 ? '#ffac41' : '#ffeb91') }
  if (reached(q)) { const f = (t * 5) % 1; Air.ring(ctx, head, 3 + f * 12, '#ffdd8b'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; pixel(ctx, head.x + Math.cos(a) * f * 17, head.y + Math.sin(a) * f * 17, 2, 2, '#b4faff') } }
}

// Palkia and Dialga: the creation battle's beams, Spacial Rend's plasma blade and Roar of Time.
function creationContact(ctx: Ctx, at: Point, t: number, strong: boolean): void {
  if (strong) { Creation.orb(ctx, at, 13 + Math.sin(t * 19) * 3, '#f0d2ff'); Creation.sparks(ctx, at, 48, '#c2aafa', t) }
  else { Creation.orb(ctx, at, 8 + Math.sin(t * 13) * 3, '#f8c7c5'); Creation.sparks(ctx, at, 30, '#ffbc7a', t) }
}
const creationCharge = (color: string) => (ctx: Ctx, at: Point, q: number, ms: number): void => {
  const t = seconds(ms)
  Creation.orb(ctx, at, 2 + q * 7, color); Creation.ring(ctx, at, 6 + q * 11, color); Creation.sparks(ctx, at, 25 * (1 - q), color, t)
}
function palkiaCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  creationCharge('#d9a3ff')(ctx, at, q, ms)
  // The orb form of the same ordinary attack: four strands spiralling round a growing orb.
  Creation.orb(ctx, at, 4 + q * 12, '#e986f8')
  for (let j = 0; j < 4; j++) for (let i = 0; i < 30; i++) { const a = i * .13 + t * (j % 2 ? -3 : 3) + j * 1.57, r = (3 + i * .48) * (1 - q * .25); pixel(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, 2, 2, i % 4 ? '#f5a9ff' : '#fff0ff') }
}
function spacialCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  Creation.orb(ctx, at, 3 + q * 9, '#f59cff'); Creation.ring(ctx, at, 8 + q * 16, '#eaa4fa'); Creation.sparks(ctx, at, 30, '#e284f7', t); Creation.orb(ctx, at, 2 + q * 8, '#f8b6ff')
  for (let i = 0; i < 3; i++) Creation.ring(ctx, at, 12 + i * 6 + q * 8, i % 2 ? '#fff4ff' : '#da8deb', .6)
}
/** The tapered plasma blade with its bright cutting edge and shredded crescent wake. */
function spacialBlade(ctx: Ctx, at: Point, dir: { ux: number; uy: number }, travel: number, t: number): void {
  const radius = 25 + travel * 18, { ux, uy } = dir, base = ctx.globalAlpha
  const blade = (x: number, y: number, w: number, h: number, color: string): void => pixel(ctx, at.x + x * ux - y * uy, at.y + x * uy + y * ux, w, h, color)
  ctx.save()
  for (let layer = 4; layer >= 0; layer--) {
    ctx.globalAlpha = base * (layer === 0 ? 1 : .10 + .04 * (4 - layer))
    for (let i = 0; i < 120; i++) {
      const a = -Math.PI * .54 + i / 119 * Math.PI * 1.08, r = radius + layer * 3, thickness = Math.max(1, (18 + travel * 9) * Math.pow(Math.max(0, Math.cos(a)), .7))
      for (let depth = 0; depth < thickness; depth += 2) {
        const x = -radius + Math.cos(a) * (r - depth), y = Math.sin(a) * (r - depth)
        blade(x + y * .22, y, 3, 3, layer ? '#ad32da' : depth < 3 ? '#ffedff' : depth < 7 ? '#fbd0ff' : depth < 13 ? '#e278fc' : '#9a31c9')
      }
    }
  }
  for (let j = 1; j < 5; j++) {
    ctx.globalAlpha = base * (.22 - j * .035)
    for (let i = 0; i < 70; i++) { const a = -1.5 + i / 69 * 3, r = radius - j * 2; blade(-radius - j * 6 + Math.cos(a) * r + Math.sin(a) * r * .22, Math.sin(a) * r, 2, 3, '#e276ff') }
  }
  ctx.globalAlpha = base
  for (let i = 0; i < 30; i++) { const a = -1.5 + i / 29 * 3, r = radius + (i % 3) * 3, f = (t * 2 + i * .13) % 1; blade(-radius + Math.cos(a) * r - f * 22 + Math.sin(a) * r * .22, Math.sin(a) * r, 1, 2, i % 3 ? '#ee97ff' : '#fff1ff') }
  ctx.restore()
}
function dialgaFlame(ctx: Ctx, from: Point, head: Point, to: Point, t: number): void {
  const { ux, uy, nx, ny } = axis(from, head), drawn = Math.hypot(head.x - from.x, head.y - from.y), length = spanOf(from, head, to)
  for (let d = 0; d < drawn; d += 2) {
    const f = d / length, at = { x: from.x + ux * d, y: from.y + uy * d }, r = 3 + f * 10 + Math.sin(d * .23 - t * 16) * 2
    Creation.line(ctx, offset(at, nx, ny, r), offset(at, nx, ny, -r), '#b94b31', 3); Creation.line(ctx, offset(at, nx, ny, r * .7), offset(at, nx, ny, -r * .7), '#ff9b38', 2); pixel(ctx, at.x, at.y, 3, 3, '#ffeb91')
  }
}
function roarOfTime(ctx: Ctx, from: Point, head: Point, to: Point, t: number): void {
  const { ux, uy, nx, ny } = axis(from, head), drawn = Math.hypot(head.x - from.x, head.y - from.y), length = spanOf(from, head, to)
  for (let d = 0; d < drawn; d += 2) {
    const f = d / length, r = 5 + f * 13, at = { x: from.x + ux * d, y: from.y + uy * d }
    Creation.line(ctx, offset(at, nx, ny, r), offset(at, nx, ny, -r), '#5975d7', 3); Creation.line(ctx, offset(at, nx, ny, r * .65), offset(at, nx, ny, -r * .65), '#88d8fb', 3); Creation.line(ctx, offset(at, nx, ny, r * .2), offset(at, nx, ny, -r * .2), '#e6fcff', 2)
  }
  // Perspective shock rings expand as they leave the mouth, perpendicular to the beam.
  for (let j = 0; j < 5; j++) {
    const f = (t * 1.3 + j / 5) % 1 * .65 * (drawn / length), r = 9 + f * 43, at = { x: from.x + ux * f * length, y: from.y + uy * f * length }
    for (let i = 0; i < 96; i++) { const a = i * Math.PI / 48, side = Math.sin(a) * r, depth = Math.cos(a) * r * .25; pixel(ctx, at.x + nx * side + ux * depth, at.y + ny * side + uy * depth, 2, 2, '#f4fbff') }
  }
}
function dialgaCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  Creation.orb(ctx, at, 3 + q * 8, '#6adaff'); Creation.ring(ctx, at, 9 + q * 18, '#73cfff'); Creation.sparks(ctx, at, 31, '#78d9ff', t); Creation.orb(ctx, at, 2 + q * 10, '#9bdcff')
  // Blue-white filaments spiral inward around Dialga's mouth orb.
  for (let strand = 0; strand < 6; strand++) for (let i = 0; i < 28; i++) {
    const f = i / 27, r = 42 * (1 - f) * (1 - .3 * q) + 4, a = strand * Math.PI / 3 + t * 5 + f * 4
    pixel(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * .8, 2, 2, i % 5 ? '#a3eaff' : '#f5feff')
  }
  Creation.orb(ctx, at, 5 + q * 10, '#343370'); Creation.ring(ctx, at, 7 + q * 11, '#f1f7ff')
  for (let i = 0; i < 3; i++) Creation.ring(ctx, at, 12 + i * 6 + q * 8, i % 2 ? '#defaff' : '#688ce0', .65)
}

// Giratina: twin Shadow Lash whips and the two dark signature orbs.
const giratinaCharge = (size: number) => (ctx: Ctx, at: Point, q: number, ms: number): void => {
  const t = seconds(ms)
  Shadow.orb(ctx, at, 2 + q * size, '#632393'); Shadow.ring(ctx, at, 8 + q * 23, '#a85be1')
  for (let j = 0; j < 4; j++) { const r = 28 * (1 - q) + j * 3, a = t * 4 + j * Math.PI / 2; Shadow.line(ctx, toward(at, a, r), at, '#b966e4', 1) }
}
function shadowLash(ctx: Ctx, from: Point, head: Point, q: number, t: number): void {
  for (let index = 0; index < 2; index++) {
    let previous = from
    for (let i = 1; i <= 24; i++) {
      const f = i / 24, base = lerp(from, head, f), at = { x: base.x, y: base.y + Math.sin(f * 10 + t * 6 + index) * 9 * Math.sin(f * Math.PI) }
      Shadow.line(ctx, previous, at, '#31163f', 6); Shadow.line(ctx, previous, at, '#9251be', 2); previous = at
    }
  }
  if (reached(q)) Shadow.front(ctx, head, t, false)
}
function shadowOrbs(ctx: Ctx, from: Point, to: Point, q: number, t: number): void {
  const { nx, ny } = axis(from, to), base = ctx.globalAlpha
  for (const side of [-1, 1]) {
    const source = offset(from, nx, ny, side * 14), target = offset(to, nx, ny, side * 10)
    const path = (f: number): Point => { const at = lerp(source, target, f); return { x: at.x, y: at.y - Math.sin(f * Math.PI) * 18 } }
    ctx.save()
    for (let j = 6; j > 0; j--) { ctx.globalAlpha = base * (.24 - j * .025); Shadow.orb(ctx, path(Math.max(0, q - j * .035)), 9, '#6d288e') }
    const at = path(q)
    for (let layer = 4; layer > 0; layer--) { ctx.globalAlpha = base * .06; Shadow.orb(ctx, at, 24 + layer * 3, '#8032b5') }
    ctx.globalAlpha = base; Shadow.orb(ctx, at, 25, '#281037'); Shadow.orb(ctx, at, 20, '#672693'); Shadow.orb(ctx, at, 12, '#c063eb')
    Shadow.ring(ctx, at, 25 + Math.sin(t * 13) * 1.5, '#e5a4ff', .75)
    for (let i = 0; i < 8; i++) { const a = i * .9 + t * 6, r = 3 + i * .8; pixel(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, 2, 2, i % 3 ? '#df94fa' : '#fff0ff') }
    ctx.restore()
  }
}

// Lunala and Solgaleo: the friendly orbs, the star-filled wing halo, the blazing mane and both beams.
const celestialCharge = (color: string) => (ctx: Ctx, at: Point, q: number, ms: number): void => {
  const t = seconds(ms)
  porb(ctx, at, 3 + q * 11, color); Celestial.ring(ctx, at, 28 - 16 * q, color)
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 3; pixel(ctx, at.x + Math.cos(a) * 23 * (1 - q), at.y + Math.sin(a) * 23 * (1 - q), 2, 2, '#fff1ff') }
}
const celestialOrb = (color: string) => ({ ctx, from, head }: { ctx: Ctx; from: Point; head: Point }): void => {
  Celestial.line(ctx, from, head, color, 2); porb(ctx, head, 11, color); porb(ctx, head, 5, '#fff7ff'); Celestial.ring(ctx, head, 15, color)
}
function moonHalo(ctx: Ctx, at: Point, charge: number, t: number): void {
  Celestial.ring(ctx, at, 23 + charge * 33, '#b6cfff'); Celestial.ring(ctx, at, 26 + charge * 33, '#6b80e2')
  for (let i = 0; i < 8; i++) { const star = toward(at, i * Math.PI / 4 + t * .2, 23 + charge * 33); porb(ctx, star, 2 + charge * 2, '#ecffff'); if (charge > .4) Celestial.line(ctx, star, at, '#8dcae9', 1) }
}
function celestialContact(ctx: Ctx, at: Point, t: number): void { porb(ctx, at, 10 + Math.sin(t * 15) * 3, '#fffce3'); Celestial.sparks(ctx, at, 22, '#baf9ff', t) }
function solgaleoCharge(ctx: Ctx, at: Point, q: number, ms: number, cue?: SkillCue): void {
  const t = seconds(ms)
  Celestial.sparks(ctx, cue?.body ?? at, 42 + q * 14, '#ffd65c', t)
  porb(ctx, at, 3 + q * 7, '#56cfff'); porb(ctx, at, 2 + q * 3, '#e1fcff'); Celestial.ring(ctx, at, 14 + q * 5, '#6cd9ff')
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 1.5, r = 32 * (1 - q) + 10; Celestial.line(ctx, toward(at, a, r), at, i % 2 ? '#ffd465' : '#97e9ff', 1) }
  if (q > .65) porb(ctx, at, 3 + (q - .65) / .35 * 8, '#fff3b0')
}

export const LEGEND_ART: Readonly<Record<string, SkillArt>> = {
  'dragon-pulse': {
    palette: ['#91f6b7', '#367a66', '#fffbe8'],
    charge: (ctx, at, q) => Air.orb(ctx, at, 3 + q * 11, '#91f6b7'),
    travel: ({ ctx, from, head }) => { Air.beam(ctx, from, head, '#367a66', 3); Air.orb(ctx, head, 11, '#91f6b7') },
    impact: (ctx, at, f) => { Air.orb(ctx, at, 18 * (1 - f), '#fff4df'); Air.burst(ctx, at, f, '#e5a0fb'); Air.ring(ctx, at, 5 + f * 28, '#9af9d2') },
  },
  'dragon-breath': {
    palette: ['#ff8139', '#ac3029', '#fffbea'], beam: true,
    charge: (ctx, at, q, ms) => { Air.orb(ctx, at, 3 + q * 11, '#ff8139'); Air.ring(ctx, at, 6 + q * 14, '#ffdd8b', 1, ms * .004) },
    travel: ({ ctx, from, head, q, ms }) => rayBreath(ctx, from, head, q, seconds(ms)),
    impact: (ctx, at, f) => { Air.ring(ctx, at, 3 + f * 24, '#ffdd8b'); Air.burst(ctx, at, f, '#ff8139') },
  },
  'energy-burst': {
    palette: ['#ff9d8d', '#884d72', '#b7efff'],
    charge: (ctx, at, q) => { Ground.ring(ctx, at, 4 + q * 10.3, '#ffbe85'); Ground.orb(ctx, at, 3 + q * 7.3, '#f8937d') },
    travel: ({ ctx, from, head }) => { Ground.beam(ctx, from, head, '#884d72', 3); Ground.orb(ctx, head, 8, '#ff9d8d') },
    impact: (ctx, at, f) => Ground.ring(ctx, at, 12 + f * 30, '#b7efff'),
  },
  'fire-blast': {
    palette: ['#f27838', '#a4421d', '#fff0b5'], beam: true,
    charge: (ctx, at, q) => Ground.orb(ctx, at, 3 + q * 8.8, '#ff9854'),
    travel: ({ ctx, from, head, q, ms }) => {
      const t = seconds(ms)
      Ground.beam(ctx, from, head, '#f27838', 9); Ground.beam(ctx, from, head, '#fff0b5', 3); drawPlasmaRings(ctx, from, head, ms, q)
      if (reached(q)) { Ground.orb(ctx, head, 9 + Math.abs(Math.sin(t * 14)) * 6, '#fff3d1'); Ground.ring(ctx, head, 21 + Math.sin(t * 8) * 3, '#a5eaff'); Ground.ring(ctx, head, 25, '#ffb36c') }
    },
    impact: (ctx, at, f) => { Ground.ring(ctx, at, 12 + f * 30, '#fff0b5'); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; pixel(ctx, at.x + Math.cos(a) * f * 28, at.y + Math.sin(a) * f * 19, 3, 3, i % 2 ? '#7cddff' : '#ffb35f') } },
  },
  'palkia-pulse': {
    palette: ['#e6b7ff', '#a970d7', '#fff1ff'], beam: true, charge: palkiaCharge,
    travel: ({ ctx, from, head, q, ms }) => {
      const t = seconds(ms)
      Creation.line(ctx, from, head, '#a970d7', 8); Creation.line(ctx, from, head, '#e6b7ff', 5); Creation.line(ctx, from, head, '#fff1ff', 2)
      for (let j = 0; j < 8; j++) { const f = (t * 1.8 + j / 8) % 1; Creation.ring(ctx, lerp(from, head, f), 4 + f * 3, '#eecaff', .8) }
      if (reached(q)) creationContact(ctx, head, t, false)
    },
    impact: (ctx, at, f, ms) => Creation.impact(ctx, at, f, false, seconds(ms)),
  },
  'spacial-rend': {
    palette: ['#e278fc', '#9a31c9', '#ffedff'], charge: spacialCharge,
    travel: ({ ctx, from, head, to, q, ms }) => spacialBlade(ctx, head, axis(from, to), q, seconds(ms)),
    impact: (ctx, at, f, ms) => Creation.impact(ctx, at, f, true, seconds(ms)),
  },
  'dialga-flame': {
    palette: ['#ff9b38', '#b94b31', '#ffeb91'], beam: true, charge: creationCharge('#ffb452'),
    travel: ({ ctx, from, head, to, q, ms }) => { dialgaFlame(ctx, from, head, to, seconds(ms)); if (reached(q)) creationContact(ctx, head, seconds(ms), false) },
    impact: (ctx, at, f, ms) => Creation.impact(ctx, at, f, false, seconds(ms)),
  },
  'roar-of-time': {
    palette: ['#88d8fb', '#5975d7', '#e6fcff'], beam: true, charge: dialgaCharge,
    travel: ({ ctx, from, head, to, q, ms }) => { roarOfTime(ctx, from, head, to, seconds(ms)); if (reached(q)) creationContact(ctx, head, seconds(ms), true) },
    impact: (ctx, at, f, ms) => Creation.impact(ctx, at, f, true, seconds(ms)),
  },
  'shadow-lash': {
    palette: ['#9251be', '#31163f', '#c67beb'], beam: true, charge: giratinaCharge(10),
    travel: ({ ctx, from, head, q, ms }) => shadowLash(ctx, from, head, q, seconds(ms)),
    impact: (ctx, at, f, ms) => { Shadow.front(ctx, at, seconds(ms), false, f); if (f < .5) Shadow.burst(ctx, at, 1 - f * 2, seconds(ms)) },
  },
  'shadow-orbs': {
    palette: ['#c063eb', '#281037', '#e5a4ff'], charge: giratinaCharge(22),
    travel: ({ ctx, from, to, q, ms }) => shadowOrbs(ctx, from, to, q, seconds(ms)),
    impact: (ctx, at, f, ms, cue) => { const { nx, ny } = sideOf(cue, at), t = seconds(ms); for (const [index, side] of [-1, 1].entries()) Shadow.front(ctx, offset(at, nx, ny, side * 10), t, true, f, index); if (f < .5) Shadow.burst(ctx, at, 1 - f * 2, t) },
  },
  'lunar-plasma': {
    palette: ['#e09bff', '#7252c4', '#fff7ff'], charge: celestialCharge('#df9fff'), travel: celestialOrb('#e09bff'),
    impact: (ctx, at, f, ms) => Celestial.impact(ctx, at, f, false, seconds(ms)),
  },
  'moongeist-beam': {
    palette: ['#68e7ef', '#7252c4', '#efffff'], beam: true,
    charge: (ctx, at, q, ms) => { const t = seconds(ms); moonHalo(ctx, at, q, t); porb(ctx, at, 4 + q * 15, '#d9ffff'); Celestial.sparks(ctx, at, 35 * (1 - q) + 8, '#91d9ff', t) },
    travel: ({ ctx, from, head, q, ms }) => { const t = seconds(ms); moonHalo(ctx, from, 1, t); Celestial.beam(ctx, from, head, ['#7252c4', '#68e7ef', '#efffff'], t); if (reached(q)) celestialContact(ctx, head, t) },
    impact: (ctx, at, f, ms) => Celestial.impact(ctx, at, f, true, seconds(ms)),
  },
  'solar-orb': {
    palette: ['#ffe3a7', '#f17f27', '#fff7ff'], charge: celestialCharge('#ffdc9b'), travel: celestialOrb('#ffe3a7'),
    impact: (ctx, at, f, ms) => Celestial.impact(ctx, at, f, false, seconds(ms)),
  },
  'sunsteel-strike': {
    palette: ['#ffd04b', '#f17f27', '#fffbe1'], beam: true, charge: solgaleoCharge,
    travel: ({ ctx, from, head, q, ms, cue }) => { const t = seconds(ms); Celestial.sparks(ctx, cue?.body ?? from, 56, '#ffd65c', t); Celestial.beam(ctx, from, head, ['#f17f27', '#ffd04b', '#fffbe1'], t); if (reached(q)) celestialContact(ctx, head, t) },
    impact: (ctx, at, f, ms) => Celestial.impact(ctx, at, f, true, seconds(ms)),
  },
}
