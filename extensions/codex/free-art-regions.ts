import type { SkillArt, SkillCue } from './free-skills'
import { drawPlasmaRings } from './plasma-rings'
import { RAINBOW, coreGlyph } from './kalos-effects'
import { unovaMissile } from './unova-effects'
import { Avian, Galar, Kalos, Unova, axis, lerp, pixel, porb, seconds, sline, toward, type Point } from './free-art-kit'
import { reached } from './free-art-legends'

/**
 * Free skills of the Unova, Kalos and Galar trios and of Ho-Oh and Lugia, ported stroke for stroke
 * from their encounter renderers. Effects the cinematics paint behind a sprite keep their rings and
 * satellites here but drop the solid disc that would otherwise cover the pet's face.
 */
type Ctx = CanvasRenderingContext2D

// Reshiram, Zekrom and Kyurem.
const unovaCharge = (color: string) => (ctx: Ctx, at: Point, q: number): void => { porb(ctx, at, 3 + q * 10, color); Unova.ring(ctx, at, 22 - 12 * q, '#e7ffff') }
const unovaImpact = (first: number, color: string) => (ctx: Ctx, at: Point, f: number, ms: number): void => {
  const t = seconds(ms)
  if (f < .2) Unova.burst(ctx, at, first, color, t)
  Unova.burst(ctx, at, 1 - f, '#72ddff', t)
}
function kyuremMissiles(ctx: Ctx, from: Point, to: Point, q: number, t: number): void {
  for (let i = 0; i < 4; i++) {
    const p = Math.max(0, Math.min(1, (q * .89 - i * .07) / .68)), origin = { x: from.x + (i % 2 ? 1 : -1) * 15, y: from.y - 8 }
    if (p === 0) continue
    for (let j = 0; j < 14; j++) { const f = Math.max(0, p - j * .007); Unova.line(ctx, unovaMissile(origin, to, f, i), unovaMissile(origin, to, Math.max(0, f - .009), i), j < 5 ? '#ffb1ff' : '#bc61ee', j < 5 ? 3 : 1) }
    const at = unovaMissile(origin, to, p, i)
    porb(ctx, at, p < 1 ? 7 : 4, '#f688ff'); porb(ctx, at, 3, '#fff2ff')
    if (p === 1) Unova.burst(ctx, to, .4, '#ed9cff', t)
  }
}

// Xerneas, Yveltal and Zygarde.
/** Xerneas' rainbow halo; its centre disc sat behind the sprite and is left out on top of it. */
function xerneasHalo(ctx: Ctx, back: Point, q: number, t: number): void {
  for (let i = 0; i < 7; i++) { const at = { x: back.x + Math.cos(i * Math.PI * 2 / 7 + t * .7) * 33, y: back.y + Math.sin(i * Math.PI * 2 / 7 + t * .7) * 23 }; porb(ctx, at, 2 + q * 3, RAINBOW[i]); Kalos.line(ctx, at, back, RAINBOW[i], 1) }
  Kalos.ring(ctx, back, 30 + q * 10, '#e9ffff', .45); Kalos.ring(ctx, back, 38 + q * 9, '#9cfff7')
}
function yveltalCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  porb(ctx, at, 5 + q * 15, '#d375e7'); porb(ctx, at, 2 + q * 7, '#fff0ff'); Kalos.ring(ctx, at, 17 + q * 8, '#e5b6ff')
  for (let i = 0; i < 5; i++) Kalos.bolt(ctx, at, toward(at, i * Math.PI * 2 / 5 + t, 15 + q * 12), '#ffe8ff', t)
}
function zygardeCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  for (let i = 0; i < 12; i++) porb(ctx, toward(at, i * 2.399 + t * 2, 34 * (1 - q)), 2, '#8aff87')
  Kalos.hex(ctx, at, 24 - q * 12, '#93ffa2')
}
const kalosOrb = (line: string, core: string) => ({ ctx, from, head }: { ctx: Ctx; from: Point; head: Point }): void => { Kalos.line(ctx, from, head, line, 3); porb(ctx, head, 10, core); porb(ctx, head, 4, '#ffffff') }
const kalosImpact = (ctx: Ctx, at: Point, f: number): void => { if (f < .2) Kalos.burst(ctx, at, .5, '#dac8ff'); Kalos.burst(ctx, at, 1 - f, '#d8b6ff') }

// Zacian, Zamazenta and Eternatus.
function galarSparks(ctx: Ctx, at: Point, q: number, t: number, color: string): void {
  for (let i = 0; i < 9; i++) { const a = i * 2.399 + t * 2, r = 35 * (1 - q * .5); pixel(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, 2, 2, color) }
}
function speedLines(ctx: Ctx, at: Point, direction: number, color: string): void {
  for (let i = 0; i < 7; i++) Galar.line(ctx, { x: at.x - direction * (12 + i * 6), y: at.y + i * 3 - 10 }, at, color, 2)
}
const aimOf = (at: Point, cue: SkillCue | undefined, direction = 1): Point => cue && Math.hypot(cue.target.x - at.x, cue.target.y - at.y) > 1 ? cue.target : { x: at.x + direction, y: at.y }
function eternatusCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  porb(ctx, at, 6 + q * 18, '#df5ea9'); porb(ctx, at, 2 + q * 10, '#fff2ff')
  for (let i = 0; i < 3; i++) Galar.ring(ctx, at, 20 + i * 7 - q * 8, i % 2 ? '#ffe3fa' : '#ee71c4', .7)
  for (let i = 0; i < 12; i++) Galar.line(ctx, toward(at, i * 2.399 + t * 3, 42 * (1 - q * .8)), at, '#fda7e5', 1)
}
const galarImpact = (color: string) => (ctx: Ctx, at: Point, f: number): void => Galar.burst(ctx, at, 1 - f, color)

// Ho-Oh and Lugia.
const avianCharge = (color: string, ultimate: boolean, lugia = false) => (ctx: Ctx, at: Point, q: number, ms: number): void => {
  const t = seconds(ms)
  Avian.orb(ctx, at, 4 + q * (ultimate ? 22 : 13), color); Avian.ring(ctx, at, 28 * (1 - q) + 7, color, t); Avian.sparks(ctx, at, 24 * (1 - q) + 8, color, t)
  if (lugia) for (let j = 0; j < 7; j++) sline(ctx, at, toward(at, j * Math.PI * 2 / 7 + t, 42 * (1 - q) + 16), '#fff0af', 1)
}
/** Ho-Oh's sacred blaze round its body, faded so the sprite stays readable on top of it. */
function hoohAura(ctx: Ctx, body: Point, power: number, t: number): void {
  ctx.save(); ctx.globalAlpha *= .5
  for (let i = 0; i < 16; i++) { const a = i * .4 + t, rr = 40 + Math.sin(t * 9 + i) * 12; Avian.orb(ctx, { x: body.x + Math.cos(a) * rr, y: body.y + Math.sin(a) * rr - 8 }, (11 + i % 3 * 3) * power, i % 3 ? '#ffae26' : '#f96837') }
  Avian.sparks(ctx, body, 46, '#ffcf58', t, 14); ctx.restore()
}
function avianStream(ctx: Ctx, from: Point, head: Point, q: number, t: number, radius: number, colors: readonly [string, string], ember: boolean, ultimate: boolean): void {
  sline(ctx, from, head, colors[0], radius * 2); sline(ctx, from, head, colors[1], radius); sline(ctx, from, head, '#fff9dc', 2)
  for (let j = 0; j < 9; j++) {
    const fraction = (t * 1.8 + j / 9) % 1, at = lerp(from, head, fraction)
    if (ember) Avian.orb(ctx, { x: at.x + Math.sin(t * 10 + j) * 7, y: at.y + Math.cos(t * 9 + j) * 7 }, 5 + fraction * q * (ultimate ? 12 : 7), '#ffbd42')
    else Avian.ring(ctx, at, 5 + fraction * q * 10, ultimate ? '#d8fff5' : '#fff1b2', t)
  }
  if (reached(q)) Avian.front(ctx, head, ultimate, t)
}
function aeroGust(ctx: Ctx, from: Point, head: Point, q: number, t: number): void {
  const { nx, ny } = axis(from, head)
  ctx.fillStyle = '#ffd557'; ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(head.x + nx * 11, head.y + ny * 11); ctx.lineTo(head.x - nx * 11, head.y - ny * 11); ctx.closePath(); ctx.fill()
  sline(ctx, from, head, '#fff8cf', 5)
  for (let j = 0; j < 9; j++) { const fraction = (t * 1.8 + j / 9) % 1; Avian.ring(ctx, lerp(from, head, fraction), 5 + fraction * q * 10, '#fff1b2', t) }
  if (reached(q)) Avian.front(ctx, head, false, t)
}
const avianImpact = (ctx: Ctx, at: Point, f: number, ms: number): void => Avian.impact(ctx, at, f, seconds(ms))

export const REGION_ART: Readonly<Record<string, SkillArt>> = {
  'fire-orb': {
    palette: ['#ffc466', '#e84e26', '#fff4c2'], charge: unovaCharge('#ffbb68'),
    travel: ({ ctx, from, head, ms }) => { Unova.flame(ctx, from, head, .3, false, seconds(ms)); porb(ctx, head, 10, '#ffc466'); porb(ctx, head, 5, '#fffceb') },
    impact: unovaImpact(.55, '#9bdaff'),
  },
  'blue-flare': {
    palette: ['#32dfff', '#2372e9', '#cefff3'], beam: true, charge: unovaCharge('#5df1f4'),
    travel: ({ ctx, from, head, q, ms }) => { const t = seconds(ms); Unova.flame(ctx, from, head, q, true, t); if (reached(q)) Unova.burst(ctx, head, .7 + Math.sin(t * 12) * .1, '#70dcff', t) },
    impact: unovaImpact(.7, '#70dcff'),
  },
  'zekrom-discharge': {
    palette: ['#78dbff', '#218cfa', '#d5fcff'], charge: unovaCharge('#6cdfff'),
    travel: ({ ctx, from, head, ms }) => { Unova.bolt(ctx, from, head, .6, seconds(ms)); porb(ctx, head, 10, '#78dbff'); porb(ctx, head, 5, '#fffceb') },
    impact: unovaImpact(.55, '#9bdaff'),
  },
  'bolt-strike': {
    palette: ['#44d9ff', '#236be6', '#efffff'], beam: true, charge: unovaCharge('#6cdfff'),
    travel: ({ ctx, from, head, q, ms }) => { const t = seconds(ms); Unova.electric(ctx, from, head, q, t); drawPlasmaRings(ctx, from, head, ms, q); if (reached(q)) Unova.burst(ctx, head, .7 + Math.sin(t * 12) * .1, '#70dcff', t) },
    impact: unovaImpact(.7, '#70dcff'),
  },
  'homing-missiles': {
    palette: ['#f18dff', '#8a3fa0', '#ffffff'],
    charge: (ctx, at, q) => { for (let i = 0; i < 4; i++) { const p = { x: at.x + (i % 2 ? 1 : -1) * (14 + i * 3), y: at.y - 6 - i * 5 }; porb(ctx, p, 3 + q * 5, '#f18dff'); Unova.ring(ctx, p, 12 - 6 * q, '#f2bdff') } },
    travel: ({ ctx, from, to, q, ms }) => kyuremMissiles(ctx, from, to, q, seconds(ms)),
    impact: (ctx, at, f, ms) => Unova.burst(ctx, at, (1 - f) * .5, '#e4adff', seconds(ms)),
  },
  'kyurem-fireball': {
    palette: ['#ff7d32', '#c43a12', '#fffbd8'], charge: unovaCharge('#ffbb68'),
    travel: ({ ctx, from, head, ms }) => { Unova.flame(ctx, from, head, .4, false, seconds(ms)); porb(ctx, head, 20, '#ff7d32'); porb(ctx, head, 14, '#ffd66e'); porb(ctx, head, 8, '#fffbd8'); Unova.ring(ctx, head, 23, '#bfefff') },
    impact: unovaImpact(.8, '#ffb96e'),
  },
  'light-orbs': {
    palette: ['#bdf9ff', '#4fb8c9', '#ffffff'],
    charge: (ctx, at, q, ms, cue) => { xerneasHalo(ctx, cue?.body ?? at, q, seconds(ms)); porb(ctx, at, 3 + q * 7, '#bdf9ff') },
    travel: kalosOrb('#bafcff', '#bdf9ff'), impact: kalosImpact,
  },
  'rainbow-beam': {
    palette: ['#fff297', '#da89ff', '#ffffff'], beam: true,
    charge: (ctx, at, q, ms, cue) => { xerneasHalo(ctx, cue?.body ?? at, q, seconds(ms)); porb(ctx, at, 4 + q * 9, '#d0f9ff') },
    travel: ({ ctx, from, head, q, ms, cue }) => { const t = seconds(ms); xerneasHalo(ctx, cue?.body ?? from, 1, t); Kalos.beam(ctx, from, head, q, [...RAINBOW, '#ffffff'], 24, t); if (reached(q)) Kalos.burst(ctx, head, .7, '#d4b9ff') },
    impact: (ctx, at, f) => Kalos.burst(ctx, at, 1 - f, '#d8b6ff'),
  },
  'yveltal-orb': { palette: ['#c47ce3', '#5b1f4a', '#ffe1ef'], charge: yveltalCharge, travel: kalosOrb('#cf78da', '#c47ce3'), impact: kalosImpact },
  'oblivion-wing': {
    palette: ['#ee76af', '#ad3d66', '#ffe1ef'], beam: true, charge: yveltalCharge,
    travel: ({ ctx, from, head, q, ms }) => { const t = seconds(ms); Kalos.beam(ctx, from, head, q, ['#ad3d66', '#ee76af', '#ffe1ef'], 22, t); Kalos.bolt(ctx, from, head, '#ffffff', t); if (reached(q)) Kalos.burst(ctx, head, .7, '#d4b9ff') },
    impact: (ctx, at, f) => Kalos.burst(ctx, at, 1 - f, '#d8b6ff'),
  },
  'zygarde-speed': {
    palette: ['#98ffab', '#2cbb63', '#f6fff1'], charge: zygardeCharge, travel: () => undefined,
    rush: (ctx, body) => { for (let i = 0; i < 10; i++) { const a = i * 2.399; Kalos.line(ctx, body, { x: body.x + Math.cos(a) * 42, y: body.y + Math.sin(a) * 28 }, '#bdffd8', 2) } },
    impact: (ctx, at, f) => Kalos.burst(ctx, at, 1 - f, '#9dffc0'),
  },
  'core-enforcer': {
    palette: ['#89ff83', '#2cbb63', '#f6fff1'], beam: true, charge: zygardeCharge,
    travel: ({ ctx, from, head, q, ms }) => {
      const t = seconds(ms)
      Kalos.beam(ctx, from, head, q, ['#2cbb63', '#89ff83', '#f6fff1'], 15, t)
      if (reached(q)) { const points = coreGlyph(head, 38); points.slice(0, -1).forEach((at, i) => { Kalos.line(ctx, at, points[i + 1], '#4bcc65', 8); Kalos.line(ctx, at, points[i + 1], '#d1ff90', 3) }); Kalos.burst(ctx, head, .5, '#9dff93') }
    },
    impact: (ctx, at, f) => Kalos.burst(ctx, at, 1 - f, '#98ff9c'),
  },
  'behemoth-blade': {
    palette: ['#8be9ff', '#2c94e9', '#ffffff'], travel: () => undefined,
    charge: (ctx, at, q, ms, cue) => { Galar.blade(ctx, at, aimOf(at, cue), q); galarSparks(ctx, at, q, seconds(ms), '#97edff') },
    rush: (ctx, body, direction, ms, cue) => { Galar.blade(ctx, body, aimOf(body, cue, direction), 1); galarSparks(ctx, body, 1, seconds(ms), '#97edff'); speedLines(ctx, body, direction, '#86dcff') },
    impact: galarImpact('#c7efff'),
  },
  'sword-wave': {
    palette: ['#8be9ff', '#2c94e9', '#ffffff'], beam: true,
    charge: (ctx, at, q, ms, cue) => { Galar.blade(ctx, at, aimOf(at, cue), q); galarSparks(ctx, at, q, seconds(ms), '#97edff') },
    travel: ({ ctx, from, head, q, ms }) => { Galar.blade(ctx, from, head, 1, Math.hypot(head.x - from.x, head.y - from.y)); if (reached(q)) Galar.bolt(ctx, from, head, '#bcf4ff', seconds(ms)) },
    impact: galarImpact('#c7efff'),
  },
  'behemoth-bash': {
    palette: ['#ffc56d', '#b5562f', '#fff3d0'], travel: () => undefined,
    charge: (ctx, at, q, ms) => { Galar.shield(ctx, at, .35 + q * .65, seconds(ms)); galarSparks(ctx, at, q, seconds(ms), '#ffd4a0') },
    rush: (ctx, body, direction, ms) => { Galar.shield(ctx, { x: body.x + direction * 14, y: body.y }, 1, seconds(ms)); galarSparks(ctx, body, 1, seconds(ms), '#ffd4a0'); speedLines(ctx, body, direction, '#ffad99') },
    impact: galarImpact('#fac1e0'),
  },
  'shield-wave': {
    palette: ['#ffc56d', '#b5562f', '#fff3d0'],
    charge: (ctx, at, q, ms) => { Galar.shield(ctx, at, .35 + q * .65, seconds(ms)); galarSparks(ctx, at, q, seconds(ms), '#ffd4a0') },
    travel: ({ ctx, from, head, to, ms }) => { Galar.shield(ctx, head, 1, seconds(ms)); speedLines(ctx, head, Math.sign(to.x - from.x) || 1, '#ffad99') },
    impact: (ctx, at, f, ms, cue) => { Galar.burst(ctx, at, 1 - f, '#fac1e0'); if (cue && f < .4) Galar.bolt(ctx, cue.source, at, '#ffe4aa', seconds(ms)) },
  },
  'dynamax-cannon': {
    palette: ['#e952b6', '#873058', '#fff8ff'], beam: true, charge: eternatusCharge,
    travel: ({ ctx, from, head, q, ms }) => { Galar.beam(ctx, from, head, 20, seconds(ms), q); if (reached(q)) Galar.burst(ctx, head, .7, '#ffc0e3') },
    impact: galarImpact('#f5bce5'),
  },
  'eternabeam': {
    palette: ['#e952b6', '#873058', '#fff8ff'], beam: true,
    charge: (ctx, at, q, ms) => { eternatusCharge(ctx, at, q, ms); for (let i = 0; i < 24; i++) Galar.line(ctx, at, toward(at, i * 2.399 + seconds(ms), 65 * (1 - q)), '#e574c9', 2) },
    travel: ({ ctx, from, head, q, ms }) => { Galar.beam(ctx, from, head, 23, seconds(ms), q); if (reached(q)) Galar.burst(ctx, head, .65, '#ffc1e5') },
    impact: galarImpact('#f5bce5'),
  },
  'sacred-fire': {
    palette: ['#ffc34c', '#ef7a30', '#fff9dc'], beam: true,
    charge: (ctx, at, q, ms, cue) => { hoohAura(ctx, cue?.body ?? at, q, seconds(ms)); avianCharge('#ffc34c', true)(ctx, at, q, ms) },
    travel: ({ ctx, from, head, q, ms, cue }) => { const t = seconds(ms); hoohAura(ctx, cue?.body ?? from, 1, t); avianStream(ctx, from, head, q, t, 11, ['#ef7a30', '#ffc34c'], true, true) },
    impact: avianImpact,
  },
  'sacred-embers': {
    palette: ['#ffbd42', '#ef7a30', '#fff9dc'], beam: true, charge: avianCharge('#ffc34c', false),
    travel: ({ ctx, from, head, q, ms }) => avianStream(ctx, from, head, q, seconds(ms), 6, ['#ef7a30', '#ffc34c'], true, false),
    impact: avianImpact,
  },
  'aero-gust': {
    palette: ['#ffd557', '#c9a13a', '#fff6c8'], beam: true, charge: avianCharge('#ffe77d', false, true),
    travel: ({ ctx, from, head, q, ms }) => aeroGust(ctx, from, head, q, seconds(ms)),
    impact: avianImpact,
  },
  'aeroblast': {
    palette: ['#a6ffef', '#69bfae', '#d8fff5'], beam: true, charge: avianCharge('#a6ffef', true, true),
    travel: ({ ctx, from, head, q, ms }) => avianStream(ctx, from, head, q, seconds(ms), 11, ['#69bfae', '#a6ffef'], false, true),
    impact: avianImpact,
  },
}
