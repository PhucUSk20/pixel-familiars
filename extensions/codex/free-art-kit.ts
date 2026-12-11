import { drawPlasmaRings } from './plasma-rings'

/**
 * Drawing primitives copied from the authored encounter renderers. Every family keeps its own dot
 * counts, stroke steps, highlights and gradients, so a free skill is painted with exactly the
 * strokes of the cinematic it comes from and is never thinner, smaller or dimmer than it.
 */
export type Point = { x: number; y: number }
type Ctx = CanvasRenderingContext2D

export const lerp = (a: Point, b: Point, f: number): Point => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f })
export const toward = (at: Point, angle: number, r: number, flat = 1): Point => ({ x: at.x + Math.cos(angle) * r, y: at.y + Math.sin(angle) * r * flat })
export const seconds = (ms: number): number => ms / 1000
/** Length, unit direction and unit normal of a segment. */
export function axis(a: Point, b: Point): { length: number; ux: number; uy: number; nx: number; ny: number } {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.max(1, Math.hypot(dx, dy))
  return { length, ux: dx / length, uy: dy / length, nx: -dy / length, ny: dx / length }
}

export function pixel(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
}
/** Square pixels of `size` laid every `step` pixels along a segment. */
export function pline(ctx: Ctx, a: Point, b: Point, color: string, size = 2, step = 2): void {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, step)))
  for (let i = 0; i <= n; i++) { const f = i / n; pixel(ctx, a.x + (b.x - a.x) * f - size / 2, a.y + (b.y - a.y) * f - size / 2, size, size, color) }
}
/** A ring of `count` dots of `w`×`h` pixels. */
export function pring(ctx: Ctx, at: Point, r: number, color: string, flat = 1, count = 64, w = 2, h = 1, turn = 0): void {
  for (let i = 0; i < count; i++) { const a = i * Math.PI * 2 / count + turn; pixel(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * flat, w, h, color) }
}
/** A disc filled one pixel row at a time. */
export function porb(ctx: Ctx, at: Point, r: number, color: string): void {
  if (!(r > 0)) return
  for (let y = -Math.ceil(r); y <= r; y++) { const w = Math.sqrt(Math.max(0, r * r - y * y)); pixel(ctx, at.x - w, at.y + y, w * 2, 1, color) }
}
/** Canvas stroke used by the avian, rider, stellar and portal renderers. */
export function sline(ctx: Ctx, a: Point, b: Point, color: string, width = 1): void {
  if (!(width > 0)) return
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
}
export function sring(ctx: Ctx, at: Point, r: number, color: string, flat = 1, width = 1, rotation = 0): void {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.ellipse(at.x, at.y, Math.max(1, r), Math.max(1, r * flat), rotation, 0, Math.PI * 2); ctx.stroke()
}
/** A polygon beam that widens from its source, in shrinking colour layers. */
function widening(ctx: Ctx, a: Point, b: Point, colors: readonly string[], half: (layer: number, u: number) => number, wave: (u: number, h: number) => number, steps: number): void {
  const { nx, ny } = axis(a, b), dx = b.x - a.x, dy = b.y - a.y
  colors.forEach((color, layer) => {
    ctx.beginPath()
    for (const side of [-1, 1]) for (let n = 0; n <= steps; n++) {
      const u = (side < 0 ? n : steps - n) / steps, h = half(layer, u), w = wave(u, h)
      const x = Math.round(a.x + dx * u + nx * (side * h + w)), y = Math.round(a.y + dy * u + ny * (side * h + w))
      if (side < 0 && n === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  })
}

/** Rayquaza and Deoxys' air duel. */
export const Air = {
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1, angle = 0): void { pring(ctx, at, r, color, flat, 64, 2, 2, angle) },
  orb(ctx: Ctx, at: Point, r: number, color: string): void {
    if (!(r > 0)) return
    for (let y = -Math.floor(r); y <= r; y++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); pixel(ctx, at.x - w, at.y + y, w * 2 + 1, 1, color) }
    Air.ring(ctx, at, r + 2, '#ffefcb'); pixel(ctx, at.x - r / 3, at.y - r / 3, r / 2, r / 2, '#fffbe8')
  },
  beam(ctx: Ctx, a: Point, b: Point, color: string, width: number): void {
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    for (let i = 0; i <= length; i += 3) { const f = i / Math.max(1, length); pixel(ctx, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, width, Math.max(2, width * .5), color) }
  },
  burst(ctx: Ctx, at: Point, f: number, color: string): void {
    Air.ring(ctx, at, 7 + f * 34, color)
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; pixel(ctx, at.x + Math.cos(a) * f * 47, at.y + Math.sin(a) * f * 32, 3, 3, i % 3 ? color : '#fff8e6') }
  },
}

/** Groudon and Kyogre's ground duel. */
export const Ground = {
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { pring(ctx, at, r, color, flat, 48, 2, 2) },
  orb(ctx: Ctx, at: Point, r: number, color: string): void {
    if (!(r > 0)) return
    for (let y = -Math.floor(r); y <= r; y++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y))); pixel(ctx, at.x - w, at.y + y, w * 2 + 1, 1, color) }
    pixel(ctx, at.x - r / 3, at.y - r / 3, r / 2, r / 2, '#fff6d8')
  },
  beam(ctx: Ctx, a: Point, b: Point, color: string, width = 6): void {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3)
    for (let i = 0; i <= n; i++) { const f = i / Math.max(1, n); pixel(ctx, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f - width / 2, 4, width, color) }
  },
}

/** Palkia and Dialga's creation battle. */
export const Creation = {
  line(ctx: Ctx, a: Point, b: Point, color: string, size = 2): void { pline(ctx, a, b, color, size, 2) },
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { pring(ctx, at, r, color, flat, 64, 2, 1) },
  orb(ctx: Ctx, at: Point, r: number, color: string): void { if (!(r > 0)) return; porb(ctx, at, r, color); pixel(ctx, at.x - r * .35, at.y - r * .35, r * .7, r * .7, '#fff9fa') },
  sparks(ctx: Ctx, at: Point, r: number, color: string, t: number): void {
    for (let i = 0; i < 28; i++) { const a = i * 2.399, f = (t * .7 + i / 28) % 1; pixel(ctx, at.x + Math.cos(a) * r * f, at.y + Math.sin(a) * r * f, 1 + i % 2, 2, i % 4 ? color : '#fff8e4') }
  },
  /** The ordinary (38) or signature (60) collision explosion. */
  impact(ctx: Ctx, at: Point, p: number, strong: boolean, t: number): void {
    const r = (strong ? 60 : 38) * Math.sin(Math.min(1, p) * Math.PI / 2)
    ctx.save(); ctx.globalAlpha *= 1 - p * .8
    for (let i = 0; i < 4; i++) Creation.ring(ctx, at, r - i * 5, i % 2 ? '#acdafa' : '#efb4fa', .8)
    Creation.orb(ctx, at, Math.max(1, (strong ? 21 : 14) * (1 - p)), strong ? '#e9d9ff' : '#ffd9a0'); Creation.sparks(ctx, at, r + 15, strong ? '#dab2fa' : '#ffc684', t)
    for (let i = 0; i < 22; i++) { const a = i * 2.4; Creation.line(ctx, toward(at, a, r * .55), toward(at, a, r), i % 2 ? '#8b91de' : '#cf8cd5', 2) }
    ctx.restore()
  },
}

/** Giratina's shadow fight. */
export const Shadow = {
  line(ctx: Ctx, a: Point, b: Point, color: string, size = 2): void { pline(ctx, a, b, color, size, 1) },
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { pring(ctx, at, r, color, flat, 80, 2, 2) },
  orb(ctx: Ctx, at: Point, r: number, color: string): void {
    if (!(r > 0)) return
    porb(ctx, at, r, color); Shadow.ring(ctx, at, r + 2, '#e3a6ff'); pixel(ctx, at.x - r * .3, at.y - r * .3, r * .5, r * .5, '#f8dbff')
  },
  burst(ctx: Ctx, at: Point, power: number, t: number): void {
    Shadow.ring(ctx, at, 7 + power * 32, '#c67beb')
    for (let i = 0; i < 30; i++) { const a = i * 2.4, r = (t * 25 + i * 3) % 35; pixel(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, 2, 3, i % 4 ? '#9e58cd' : '#f3dcff') }
  },
  /** The pressure front where a lash or orb meets its target; `impact` shrinks it away. */
  front(ctx: Ctx, at: Point, t: number, strong: boolean, impact = 0, index = 0): void {
    const power = impact ? 1 - impact : 1, r = strong ? 13 : 9, base = ctx.globalAlpha
    ctx.save()
    for (let layer = 1; layer >= 0; layer--) { ctx.globalAlpha = base * power * (layer ? .08 : 1); Shadow.orb(ctx, at, (impact ? r * (1 - impact) : 4 + Math.sin(t * 24 + index)) + layer * 5, layer ? '#a149dc' : '#efe1ff') }
    ctx.globalAlpha = base * power
    Shadow.ring(ctx, at, r + ((t * 18) % 9) + impact * 8, '#faf0ff', .65)
    for (let i = 0; i < 10; i++) { const a = i * 2.399 + t * .8, d = (t * 35 + i * 7) % (strong ? 22 : 15); Shadow.line(ctx, toward(at, a, d), toward(at, a, d + 3), i % 3 ? '#c66cf0' : '#ffffff', i % 4 ? 1 : 2) }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + t * 3; Shadow.line(ctx, at, toward(at, a, r + 5 + Math.sin(t * 13 + i) * 3), index ? '#87dcff' : '#f6a4ff', 2) }
    ctx.restore()
  },
}

/** Lunala and Solgaleo's celestial encounter. */
export const Celestial = {
  line(ctx: Ctx, a: Point, b: Point, color: string, w = 1): void { pline(ctx, a, b, color, w, 1) },
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { pring(ctx, at, r, color, flat, 100, 1, 2) },
  sparks(ctx: Ctx, at: Point, r: number, color: string, t: number): void {
    for (let i = 0; i < 18; i++) { const a = i * 2.399 + t * 2; Celestial.line(ctx, toward(at, a, r), toward(at, a, r + 5), i % 3 ? color : '#fffbe8', 2) }
  },
  beam(ctx: Ctx, origin: Point, front: Point, colors: readonly string[], t: number): void {
    const { length, ux, uy, nx, ny } = axis(origin, front), dx = front.x - origin.x, dy = front.y - origin.y
    for (const [j, w] of [20, 12, 5].entries()) for (let i = 0; i < 90; i++) {
      const u = i / 89, thickness = w * (.65 + .75 * u), wave = Math.sin(u * 22 - t * 14) * w * .07, x = origin.x + dx * u, y = origin.y + dy * u
      Celestial.line(ctx, { x: x + nx * (-thickness / 2 + wave), y: y + ny * (-thickness / 2 + wave) }, { x: x + nx * (thickness / 2 + wave), y: y + ny * (thickness / 2 + wave) }, colors[j], 2)
    }
    if (length > 1) for (let j = 0; j < 2; j++) { const d = 13 + j * 18; Celestial.ring(ctx, { x: origin.x + ux * d, y: origin.y + uy * d }, 8 + (t * 15 + j * 8) % 12, '#fff9e4', .75) }
  },
  impact(ctx: Ctx, at: Point, p: number, strong: boolean, t: number): void {
    const r = 8 + p * (strong ? 45 : 26)
    porb(ctx, at, Math.max(1, (1 - p) * (strong ? 18 : 12)), '#fff9eb'); Celestial.ring(ctx, at, r, '#c6ecff'); Celestial.ring(ctx, at, r * .7, '#ffdda1'); Celestial.sparks(ctx, at, r, strong ? '#b99bff' : '#e7baff', t)
  },
}

/** Reshiram, Zekrom and Kyurem. */
export const Unova = {
  line(ctx: Ctx, a: Point, b: Point, color: string, w = 1): void { pline(ctx, a, b, color, w, Math.max(1, w * .5)) },
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { pring(ctx, at, r, color, flat, 96, 2, 1) },
  burst(ctx: Ctx, at: Point, strength: number, color: string, t: number): void {
    if (strength <= 0) return
    porb(ctx, at, 5 + strength * 15, '#f5ffff'); Unova.ring(ctx, at, 12 + (1 - strength) * 24, color)
    for (let i = 0; i < 16; i++) { const a = i * 2.399 + t * .15, r = 12 + (1 - strength) * 36; Unova.line(ctx, toward(at, a, r * .45), toward(at, a, r), i % 3 ? color : '#fffdec', i % 4 ? 1 : 3) }
  },
  bolt(ctx: Ctx, a: Point, b: Point, strength: number, t: number): void {
    const { nx, ny } = axis(a, b); let last = a
    for (let i = 1; i <= 22; i++) { const u = i / 22, jitter = i === 22 ? 0 : Math.sin(i * 19 + t * 33) * 8 * strength, at = { x: a.x + (b.x - a.x) * u + nx * jitter, y: a.y + (b.y - a.y) * u + ny * jitter }; Unova.line(ctx, last, at, '#218cfa', 5 * strength); Unova.line(ctx, last, at, '#d5fcff', 2 * strength); last = at }
  },
  electric(ctx: Ctx, a: Point, b: Point, q: number, t: number): void {
    Unova.line(ctx, a, b, '#236be6', 26 * q); Unova.line(ctx, a, b, '#44d9ff', 14 * q); Unova.line(ctx, a, b, '#efffff', 5 * q); Unova.bolt(ctx, a, b, q, t)
    const { nx, ny } = axis(a, b)
    for (const side of [-1, 1]) Unova.bolt(ctx, { x: a.x + nx * side * 10 * q, y: a.y + ny * side * 10 * q }, { x: b.x + nx * side * 10 * q, y: b.y + ny * side * 10 * q }, q * .5, t)
  },
  flame(ctx: Ctx, a: Point, b: Point, strength: number, blue: boolean, t: number): void {
    const colors = blue ? ['#2372e9', '#32dfff', '#cefff3'] : ['#e84e26', '#ffae39', '#fff4c2'], { nx, ny } = axis(a, b)
    widening(ctx, a, b, colors, (j, u) => (7 + u * 19) * (1 - j * .31) * strength, (u, h) => Math.sin(u * 34 - t * 17) * h * .18, 55)
    for (let i = 0; i < 12; i++) { const u = (t * .8 + i / 12) % 1, side = i % 2 ? 1 : -1, half = (8 + u * 22) * strength, at = lerp(a, b, u); pixel(ctx, at.x + nx * side * half, at.y + ny * side * half, 2, 3, colors[1]) }
    drawPlasmaRings(ctx, a, b, t * 1000, strength)
  },
}

/** Xerneas, Yveltal and Zygarde. */
export const Kalos = {
  line(ctx: Ctx, a: Point, b: Point, color: string, w = 1): void { pline(ctx, a, b, color, w, Math.max(1, w * .4)) },
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { pring(ctx, at, r, color, flat, 96, 2, 1) },
  burst(ctx: Ctx, at: Point, q: number, color: string): void {
    if (q <= 0) return
    porb(ctx, at, 5 + q * 14, '#f5ffff'); Kalos.ring(ctx, at, 12 + (1 - q) * 30, color)
    for (let i = 0; i < 14; i++) { const a = i * 2.399, r = 14 + (1 - q) * 36; Kalos.line(ctx, toward(at, a, r * .4), toward(at, a, r), i % 3 ? color : '#ffffff', i % 4 ? 1 : 3) }
  },
  bolt(ctx: Ctx, a: Point, b: Point, color: string, t: number, jitter = 5): void {
    let prev = a
    for (let i = 1; i <= 14; i++) { const u = i / 14, at = { x: a.x + (b.x - a.x) * u + (i === 14 ? 0 : Math.sin(i * 19 + t * 30) * jitter), y: a.y + (b.y - a.y) * u }; Kalos.line(ctx, prev, at, color, 2); prev = at }
  },
  beam(ctx: Ctx, a: Point, b: Point, q: number, colors: readonly string[], radius: number, t: number): void {
    widening(ctx, a, b, colors, (j, u) => radius * q * (1 - j / colors.length * .82) * (.55 + .6 * u), (u, h) => Math.sin(u * 28 - t * 15) * h * .08, 45)
    drawPlasmaRings(ctx, a, b, t * 1000, q)
  },
  hex(ctx: Ctx, at: Point, r: number, color: string, flat = .8): void {
    const points = Array.from({ length: 6 }, (_, i) => toward(at, i * Math.PI / 3 + Math.PI / 6, r)).map(p => ({ x: at.x + (p.x - at.x) * flat, y: p.y }))
    points.forEach((a, i) => Kalos.line(ctx, a, points[(i + 1) % 6], color, 2))
  },
}

/** Zacian, Zamazenta and Eternatus. */
export const Galar = {
  line: Kalos.line,
  ring: Kalos.ring,
  burst(ctx: Ctx, at: Point, q: number, color: string): void {
    if (q <= 0) return
    porb(ctx, at, 4 + q * 11, '#fff5ff'); Galar.ring(ctx, at, 11 + (1 - q) * 29, color)
    for (let i = 0; i < 12; i++) { const a = i * 2.399, r = 12 + (1 - q) * 32; Galar.line(ctx, toward(at, a, r * .4), toward(at, a, r), i % 3 ? color : '#ffffff', i % 4 ? 1 : 3) }
  },
  bolt(ctx: Ctx, a: Point, b: Point, color: string, t: number): void { Kalos.bolt(ctx, a, b, color, t, 6) },
  beam(ctx: Ctx, a: Point, end: Point, r: number, t: number, q = 1): void {
    const { nx, ny } = axis(a, end)
    for (const [j, color] of ['#873058', '#e952b6', '#ffa9e7', '#fff8ff'].entries()) {
      const half = r * (1 - j * .23)
      ctx.beginPath(); ctx.moveTo(a.x + nx * half * .5, a.y + ny * half * .5); ctx.lineTo(end.x + nx * half, end.y + ny * half); ctx.lineTo(end.x - nx * half, end.y - ny * half); ctx.lineTo(a.x - nx * half * .5, a.y - ny * half * .5)
      ctx.closePath(); ctx.fillStyle = color; ctx.fill()
    }
    drawPlasmaRings(ctx, a, end, t * 1000, q)
  },
  shield(ctx: Ctx, at: Point, q: number, t: number): void {
    ctx.save(); ctx.globalAlpha *= q
    const points = [{ x: at.x - 16, y: at.y - 24 }, { x: at.x + 19, y: at.y - 18 }, { x: at.x + 28, y: at.y }, { x: at.x + 14, y: at.y + 22 }, { x: at.x - 14, y: at.y + 28 }, { x: at.x - 24, y: at.y }]
    ctx.beginPath(); points.forEach((a, i) => i ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y)); ctx.closePath(); ctx.fillStyle = 'rgba(157,52,95,.28)'; ctx.fill()
    points.forEach((a, i) => Galar.line(ctx, a, points[(i + 1) % 6], '#ffdb8f', 3))
    for (let i = 0; i < 14; i++) { const a = i * 2.399, r = 28 + Math.sin(t * 12 + i) * 5; Galar.line(ctx, toward(at, a, 22), toward(at, a, r), i % 2 ? '#ff7a9f' : '#ffefb1', 2) }
    ctx.restore()
  },
  /** Zacian's sword, reaching `20 + q * 76` pixels toward `aim`. */
  blade(ctx: Ctx, at: Point, aim: Point, q: number, reach = 20 + q * 76): void {
    const { ux, uy } = axis(at, aim), tip = { x: at.x + ux * reach, y: at.y + uy * reach }
    Galar.line(ctx, at, tip, '#2c94e9', 12); Galar.line(ctx, at, tip, '#8be9ff', 7); Galar.line(ctx, at, tip, '#ffffff', 2); Galar.ring(ctx, at, 14 + q * 8, '#c0f5ff', .5)
  },
}

/** Ho-Oh and Lugia: gradient orbs and tilted ellipse rings. */
export const Avian = {
  ring(ctx: Ctx, at: Point, r: number, color: string, t: number): void { sring(ctx, at, r, color, .4, 1, t * .3) },
  orb(ctx: Ctx, at: Point, r: number, color: string): void {
    if (!(r > 0)) return
    const g = ctx.createRadialGradient(at.x, at.y, 1, at.x, at.y, Math.max(2, r)); g.addColorStop(0, '#ffffff'); g.addColorStop(.25, color); g.addColorStop(1, '#24133600')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(at.x, at.y, Math.max(1, r), 0, Math.PI * 2); ctx.fill()
  },
  sparks(ctx: Ctx, at: Point, r: number, color: string, t: number, n = 12): void {
    for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n + t * 2, rr = r * (.3 + (i % 5) / 7); ctx.fillStyle = color; ctx.fillRect(at.x + Math.cos(a) * rr, at.y + Math.sin(a) * rr, 2, 2) }
  },
  /** Where an avian beam lands. */
  front(ctx: Ctx, at: Point, ultimate: boolean, t: number): void { Avian.orb(ctx, at, ultimate ? 17 : 10, '#efd0ff'); Avian.sparks(ctx, at, ultimate ? 27 : 17, '#beefff', t, 10); Avian.ring(ctx, at, 12 + Math.sin(t * 9) * 3, '#efc1ff', t) },
  impact(ctx: Ctx, at: Point, p: number, t: number): void { Avian.orb(ctx, at, 24 * (1 - p), '#d3b2ff'); Avian.sparks(ctx, at, 15 + p * 24, '#cfedff', t); Avian.ring(ctx, at, 8 + p * 24, '#e8caff', t) },
}

/** Mewtwo and Calyrex. */
export const Rider = {
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { sring(ctx, at, r, color, flat, 1) },
  orb(ctx: Ctx, at: Point, r: number, color: string, dark = false): void {
    r = Math.max(1, r)
    const g = ctx.createRadialGradient(at.x - r * .2, at.y - r * .2, 1, at.x, at.y, r); g.addColorStop(0, dark ? '#180e32' : '#ffffff'); g.addColorStop(.65, color); g.addColorStop(1, dark ? '#1e092d' : '#24133600')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(at.x, at.y, r, 0, Math.PI * 2); ctx.fill(); if (dark) Rider.ring(ctx, at, r, '#db79ff')
  },
  bolt(ctx: Ctx, from: Point, to: Point, color: string, t: number): void {
    let previous = from
    for (let i = 1; i <= 12; i++) { const q = i / 12, at = { x: from.x + (to.x - from.x) * q + Math.sin(t * 20 + i * 17) * 5 * Math.sin(q * Math.PI), y: from.y + (to.y - from.y) * q }; sline(ctx, previous, at, color, 1); previous = at }
  },
  burst(ctx: Ctx, at: Point, q: number, color: string, t: number, r = 35): void {
    q = Math.max(0, Math.min(1, q)); if (q >= 1) return
    Rider.orb(ctx, at, 5 + (1 - q) * r, color); Rider.ring(ctx, at, 8 + q * r * 1.8, color)
    for (let i = 0; i < 16; i++) { const angle = i * 2.399 + t, point = toward(at, angle, 10 + q * (r + i % 4 * 7)); sline(ctx, point, toward(point, angle, 6), i % 3 ? color : '#ffffff', i % 4 ? 1 : 3) }
  },
  lance(ctx: Ctx, at: Point, angle: number, size: number): void {
    ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(angle); ctx.fillStyle = '#bdf7ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * .2, -9); ctx.lineTo(-size * .55, 0); ctx.lineTo(-size * .2, 9); ctx.closePath(); ctx.fill(); ctx.stroke()
    sline(ctx, { x: -size * .5, y: 0 }, { x: size, y: 0 }, '#ffffff', 2)
    for (let i = 0; i < 3; i++) { const x = -size * .4 + i * 10; sline(ctx, { x, y: 0 }, { x: x - 4, y: i % 2 ? 15 : -15 }, '#7addff', 3) }
    ctx.restore()
  },
  ghost(ctx: Ctx, at: Point, r: number): void {
    ctx.fillStyle = '#210d38'; ctx.strokeStyle = '#b85fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(at.x, at.y, r, Math.PI, 0)
    ctx.bezierCurveTo(at.x + r, at.y + r, at.x - r * .6, at.y + r * .7, at.x, at.y + r * 2); ctx.bezierCurveTo(at.x - r * .6, at.y + r, at.x - r, at.y + r, at.x - r, at.y)
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#f5c9ff'; ctx.fillRect(at.x - 5, at.y - 2, 3, 2); ctx.fillRect(at.x + 3, at.y - 2, 3, 2)
  },
}

/** Terapagos and Heatran. */
export const TERA = ['#ff7fae', '#ffa856', '#fff69b', '#a8ffba', '#a3ffff', '#9faaff', '#dc9fff'] as const
export const Stellar = {
  star(ctx: Ctx, at: Point, size: number, color: string): void {
    ctx.fillStyle = color; ctx.beginPath()
    for (let i = 0; i < 8; i++) { const angle = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? size * .25 : size, x = at.x + Math.cos(angle) * r, y = at.y + Math.sin(angle) * r; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) }
    ctx.closePath(); ctx.fill()
  },
  explosion(ctx: Ctx, at: Point, q: number, color: string, size = 35): void {
    if (q < 0 || q > 1) return
    ctx.save(); ctx.globalAlpha *= 1 - q; sring(ctx, at, 8 + q * size * 2, color)
    for (let i = 0; i < 20; i++) Stellar.star(ctx, toward(at, i * 2.399, 8 + q * (size + i % 4 * 8)), 3 + i % 3, color)
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(at.x, at.y, Math.max(1, (1 - q) * size * .5), 0, Math.PI * 2); ctx.fill(); ctx.restore()
  },
  crystal(ctx: Ctx, at: Point, h: number, color: string): void {
    ctx.fillStyle = color; ctx.strokeStyle = '#efffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(at.x - 10, at.y); ctx.lineTo(at.x - 10, at.y - h); ctx.lineTo(at.x + 2, at.y - h - 12); ctx.lineTo(at.x + 12, at.y - h + 3); ctx.lineTo(at.x + 12, at.y)
    ctx.closePath(); ctx.fill(); ctx.stroke(); sline(ctx, { x: at.x + 2, y: at.y - h - 12 }, { x: at.x + 2, y: at.y }, '#ffffff')
  },
}

/** Hoopa, Latias, Latios, Koraidon and Miraidon. */
export const Portal = {
  ring(ctx: Ctx, at: Point, r: number, color: string, flat = 1): void { sring(ctx, at, r, color, flat, 2) },
  orb(ctx: Ctx, at: Point, r: number, color: string, dark = false): void {
    r = Math.max(1, r); ctx.fillStyle = dark ? '#160d2c' : color; ctx.beginPath(); ctx.arc(at.x, at.y, r, 0, Math.PI * 2); ctx.fill(); Portal.ring(ctx, at, r, color)
    if (!dark) { ctx.fillStyle = '#ffffff'; ctx.fillRect(at.x - r * .3, at.y - r * .3, Math.max(2, r * .3), Math.max(2, r * .3)) }
  },
  burst(ctx: Ctx, at: Point, q: number, color: string): void {
    if (q < 0 || q >= 1) return
    ctx.save(); ctx.globalAlpha *= 1 - q; Portal.orb(ctx, at, 5 + (1 - q) * 24, color); Portal.ring(ctx, at, 8 + q * 48, color)
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; sline(ctx, toward(at, a, q * 55), toward(at, a, q * 55 + 8), color, 2) }
    ctx.restore()
  },
  bolt(ctx: Ctx, a: Point, b: Point, color: string, t: number): void {
    let last = a
    for (let i = 1; i <= 10; i++) { const q = i / 10, at = { x: a.x + (b.x - a.x) * q + Math.sin(i * 17 + t * 26) * 5 * Math.sin(q * Math.PI), y: a.y + (b.y - a.y) * q }; sline(ctx, last, at, color, 2); last = at }
  },
}
