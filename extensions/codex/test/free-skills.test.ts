import test from 'node:test'
import assert from 'node:assert/strict'
import { FREE_SKILLS, type FreeCast, type FreeClashResult } from '../free-life'
import { SKILL_ART, skillArt } from '../free-skills'
import { drawBurst, drawClash, drawFreeCast, drawGuard, drawSized, freePhase, type FreeCastView } from '../free-effects'

/** The browser's path object, reduced to the points the recorders below measure. */
class RecordedPath { readonly points: { x: number; y: number }[] = []; moveTo(x: number, y: number): void { this.points.push({ x, y }) } lineTo(x: number, y: number): void { this.points.push({ x, y }) } }
Object.assign(globalThis, { Path2D: RecordedPath })

/** A canvas context that accepts every call and counts the ones that put pixels on screen. */
function recorder(): { ctx: CanvasRenderingContext2D; drawn: () => number } {
  let drawn = 0
  const painting = new Set(['fill', 'stroke', 'fillRect', 'drawImage', 'fillText'])
  const values = new Map<PropertyKey, unknown>([['globalAlpha', 1]])
  const ctx: CanvasRenderingContext2D = new Proxy({}, {
    get: (_, key) => values.has(key) ? values.get(key) : (...args: unknown[]) => { if (painting.has(String(key))) drawn++; void args; return ctx },
    set: (_, key, value) => { values.set(key, value); return true },
  }) as CanvasRenderingContext2D
  return { ctx, drawn: () => drawn }
}
const cast = (id: string, extra: Partial<FreeCast> = {}): FreeCast => {
  const skill = FREE_SKILLS.find(s => s.id === id)!
  return { id: 1, skill, caster: skill.caster, target: 'ray', start: 0, quick: false, originX: 100, ...extra }
}
const view = (c: FreeCast, progress: number, clash?: FreeClashResult): FreeCastView => ({
  cast: c, progress, source: { x: 100, y: 60 }, target: { x: 380, y: 90 }, body: { x: 100, y: 80 },
  clash: clash ? { at: { x: 240, y: 75 }, progress: (c.skill.launch + c.skill.impact) / 2, result: clash } : undefined,
})
const OWN_RENDERER = new Set(['hydro-cannon', 'whirlpool', 'thunder', 'psycho-boost'])

test('every free skill has its own authored art with a full palette', () => {
  for (const skill of FREE_SKILLS) {
    assert.ok(Object.hasOwn(SKILL_ART, skill.id), `${skill.id} has art`)
    for (const color of skillArt(skill.id).palette) assert.match(color, /^#[0-9a-f]{6}$/i)
  }
  const visitors = FREE_SKILLS.filter(skill => !['ray', 'deoxys', 'kyogre', 'groudon'].includes(skill.caster))
  assert.ok(new Set(visitors.map(skill => skillArt(skill.id).palette.join())).size >= visitors.length - 4, 'skills keep their own colours instead of sharing a generic look')
})

test('every skill draws its charge, its flight and its landing for each case', () => {
  for (const skill of FREE_SKILLS) {
    if (OWN_RENDERER.has(skill.id)) continue
    for (const outcome of [undefined, 'hit', 'guarded', 'dodged'] as const) {
      for (const p of [0, skill.launch * .5, (skill.launch + skill.impact) / 2, skill.impact + .02, skill.impact + .1, 1]) {
        const { ctx, drawn } = recorder(), c = cast(skill.id, { outcome: p >= skill.impact ? outcome : undefined })
        assert.doesNotThrow(() => drawFreeCast(ctx, view(c, p)), `${skill.id} at ${p}`)
        // Groudon's authored blades and meteors keep their own timing and stay quiet while it winds up.
        const authored = skill.id === 'precipice-blades' || skill.id === 'meteor-rain'
        if (p > (authored ? skill.launch : 0) && p < skill.impact) assert.ok(drawn() > 0, `${skill.id} is visible at ${p}`)
      }
    }
  }
})

test('colliding skills hold, shatter or break through according to the result', () => {
  for (const skill of FREE_SKILLS) {
    if (OWN_RENDERER.has(skill.id) || skill.kind === 'ground' || skill.kind === 'sky') continue
    for (const result of ['draw', 'win', 'lose'] as const) {
      const meet = (skill.launch + skill.impact) / 2
      for (const p of [meet - .05, meet + .02, meet + .12, skill.impact + .05]) {
        const c = cast(skill.id, { clash: result, clashAt: 1, partner: 2, outcome: result === 'win' ? (p >= skill.impact ? 'hit' : undefined) : 'clash' })
        const { ctx } = recorder(), v = view(c, p, result)
        assert.doesNotThrow(() => drawFreeCast(ctx, v))
        if (p >= meet && result !== 'win') assert.equal(freePhase(v), 'clash')
      }
    }
  }
})

test('bursts and collisions paint and then fade away', () => {
  const palette = skillArt('dragon-pulse').palette, other = skillArt('energy-burst').palette
  const early = recorder(); drawBurst(early.ctx, { x: 0, y: 0 }, .1, palette); assert.ok(early.drawn() > 10)
  const late = recorder(); drawBurst(late.ctx, { x: 0, y: 0 }, 1.2, palette); assert.equal(late.drawn(), 0)
  const clash = recorder(); drawClash(clash.ctx, { x: 0, y: 0 }, 200, palette, other, 1); assert.ok(clash.drawn() > 20)
  const gone = recorder(); drawClash(gone.ctx, { x: 0, y: 0 }, 5000, palette, other); assert.equal(gone.drawn(), 0)
})

/** Records every disc in screen space, following save/restore and scale like a real canvas. */
function discs(): { ctx: CanvasRenderingContext2D; found: { x: number; y: number; r: number }[] } {
  const found: { x: number; y: number; r: number }[] = [], stack: number[] = []
  let scale = 1
  const values = new Map<PropertyKey, unknown>([['globalAlpha', 1]])
  const calls: Record<string, (...args: number[]) => void> = {
    save: () => { stack.push(scale) }, restore: () => { scale = stack.pop() ?? 1 }, scale: (x: number) => { scale *= x },
    arc: (x: number, y: number, r: number) => { found.push({ x: x * scale, y: y * scale, r: r * scale }) },
  }
  const ctx: CanvasRenderingContext2D = new Proxy({}, {
    get: (_, key) => values.has(key) ? values.get(key) : (...args: number[]) => { calls[String(key)]?.(...args); return ctx },
    set: (_, key, value) => { values.set(key, value); return true },
  }) as CanvasRenderingContext2D
  return { ctx, found }
}

test('enlarged panorama skills grow with the pets while staying on the same path', () => {
  const ball = cast('mist-ball'), mid = (ball.skill.launch + ball.skill.impact) / 2
  const normal = discs(), enlarged = discs()
  drawFreeCast(normal.ctx, view(ball, mid))
  drawFreeCast(enlarged.ctx, view(ball, mid), 4)
  const largest = (list: { x: number; y: number; r: number }[]) => list.reduce((best, disc) => disc.r > best.r ? disc : best)
  const a = largest(normal.found), b = largest(enlarged.found)
  assert.ok(Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1, 'the orb flies along the same line')
  assert.ok(Math.abs(b.r / a.r - 4) < .05, `the orb is four times larger (${a.r} -> ${b.r})`)
  const plain = discs()
  drawSized(plain.ctx, 1, at => { assert.deepEqual(at({ x: 3, y: 4 }), { x: 3, y: 4 }) })
  drawSized(plain.ctx, 2, at => { assert.deepEqual(at({ x: 6, y: 4 }), { x: 3, y: 2 }) })
})

test('a braced pet raises a solid hexagonal barrier instead of loose dots', () => {
  const calls: string[] = []
  const values = new Map<PropertyKey, unknown>([['globalAlpha', 1]])
  const ctx: CanvasRenderingContext2D = new Proxy({}, {
    get: (_, key) => values.has(key) ? values.get(key) : (...args: unknown[]) => { calls.push(String(key)); void args; return ctx },
    set: (_, key, value) => { values.set(key, value); return true },
  }) as CanvasRenderingContext2D
  drawGuard(ctx, { x: 100, y: 80 }, 500, '#9bd5ff', 3)
  assert.equal(calls.filter(call => call === 'fillRect').length, 0, 'no pixel dots')
  assert.equal(calls.filter(call => call === 'stroke').length, 6, 'six solid edges')
  assert.equal(calls.filter(call => call === 'fill').length, 1, 'a translucent face')
})

/**
 * Records how far painted pixels, discs, rings and strokes reach: perpendicular to the flight line
 * for a skill in flight, or radially from the caster while it charges.
 */
function reach(measure: (p: { x: number; y: number }) => number): { ctx: CanvasRenderingContext2D; widest: () => number } {
  let widest = 0, width = 1, path: { x: number; y: number }[] = []
  const take = (x: number, y: number, pad = 0): void => { widest = Math.max(widest, measure({ x, y }) + pad) }
  const values = new Map<PropertyKey, unknown>([['globalAlpha', 1]])
  const calls: Record<string, (...a: any[]) => void> = {
    fillRect: (x, y, w, h) => { take(x, y); take(x + w, y + h); take(x + w, y); take(x, y + h) },
    arc: (x, y, r) => { take(x, y, r) }, ellipse: (x, y, rx, ry) => { take(x, y, Math.max(rx, ry)) },
    beginPath: () => { path = [] }, moveTo: (x, y) => { path.push({ x, y }) }, lineTo: (x, y) => { path.push({ x, y }) },
    stroke: (own?: RecordedPath) => { for (const at of own?.points ?? path) take(at.x, at.y, width / 2) }, fill: () => { for (const at of path) take(at.x, at.y) },
  }
  const ctx: CanvasRenderingContext2D = new Proxy({}, {
    get: (_, key) => values.has(key) ? values.get(key) : (...args: number[]) => { calls[String(key)]?.(...args); return ctx },
    set: (_, key, value) => { if (key === 'lineWidth') width = Number(value); values.set(key, value); return true },
  }) as CanvasRenderingContext2D
  return { ctx, widest: () => widest }
}

test('free skills are at least as wide as the authored attacks they are copied from', () => {
  const source = { x: 100, y: 60 }, target = { x: 380, y: 90 }, length = Math.hypot(target.x - source.x, target.y - source.y)
  const across = (p: { x: number; y: number }): number => Math.abs((p.x - source.x) * (target.y - source.y) - (p.y - source.y) * (target.x - source.x)) / length
  const around = (p: { x: number; y: number }): number => Math.hypot(p.x - source.x, p.y - source.y)
  // Half-widths of the authored strokes mid-flight: beam widths, orb radii, blade and halo sizes.
  const flight: Record<string, number> = {
    'hydro-pump': 4, 'spacial-rend': 25, 'flash-cannon': 6, 'roar-of-time': 9, 'shadow-lash': 6, 'giratina-ball': 25,
    'moongeist-beam': 14, 'sunsteel-strike': 14, 'lunar-plasma': 15, 'solar-orb': 15, 'blue-flare': 12, 'bolt-strike': 6,
    'kyurem-fireball': 23, 'rainbow-beam': 12, 'oblivion-wing': 11, 'core-enforcer': 7, 'dynamax-cannon': 20, 'eternabeam': 23,
    'sacred-fire': 11, 'aeroblast': 11, 'aero-gust': 11, 'shadow-bomb': 31, 'latias-eon': 25, 'latios-eon': 25, 'dark-wave': 22,
    'mist-ball': 15, 'tera-blast': 6, 'flamethrower': 8, 'dragon-pulse': 11, 'fire-blast': 4,
  }
  for (const [id, minimum] of Object.entries(flight)) {
    const c = cast(id), probe = reach(across)
    drawFreeCast(probe.ctx, view(c, (c.skill.launch + c.skill.impact) / 2))
    assert.ok(probe.widest() >= minimum, `${id} reaches ${probe.widest().toFixed(1)} from its flight line, authored ${minimum}`)
  }
  // Radii the authored charges reach at 97% of their wind-up.
  const charge: Record<string, number> = { 'spacial-rend': 31, 'roar-of-time': 32, 'moongeist-beam': 56, 'eternabeam': 24, 'shadow-bomb': 33, 'sacred-fire': 26, 'dark-wave': 26, 'electro-drift': 36 }
  for (const [id, minimum] of Object.entries(charge)) {
    const c = cast(id), probe = reach(around)
    drawFreeCast(probe.ctx, { ...view(c, c.skill.launch * .97), body: source })
    assert.ok(probe.widest() >= minimum, `${id} charges to ${probe.widest().toFixed(1)}, authored ${minimum}`)
  }
})
