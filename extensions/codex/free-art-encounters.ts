import {plasma} from './clash-light'
import type { SkillArt, SkillCue } from './free-skills'
import { teraStars } from './stellar-magma-effects'
import { portalPunch } from './portal-paradox-life'
import { Portal, Rider, Stellar, TERA, axis, lerp, porb, seconds, sline, sring, toward, type Point } from './free-art-kit'
import { reached } from './free-art-legends'

/**
 * Free skills of Mewtwo, Calyrex, Terapagos, Heatran, Hoopa, Latias, Latios, Koraidon and Miraidon,
 * ported stroke for stroke from the rider, stellar/magma and portal/paradox encounters.
 */
type Ctx = CanvasRenderingContext2D
const isSource = (from: Point, cue?: SkillCue): boolean => !!cue && Math.abs(from.x - cue.source.x) < .5 && Math.abs(from.y - cue.source.y) < .5
/** The floor under a target: its ground, or just below it when it flies. */
const floorUnder = (at: Point, cue?: SkillCue): number => Math.min(cue?.ground ?? Infinity, at.y + 45)

// Mewtwo: Psystrike orb and the dark Mega bomb that rises over its target, drops and erupts as a pillar.
function bombPath(from: Point, to: Point, q: number): Point {
  const above = { x: to.x, y: to.y - 90 }
  if (q < .6) { const f = q / .6, at = lerp(from, above, f); return { x: at.x, y: at.y - Math.sin(f * Math.PI) * 32 } }
  const f = Math.min(1, (q - .6) / .4); return { x: to.x, y: above.y + (to.y - above.y) * f * f }
}
function megaImpact(ctx: Ctx, at: Point, f: number, ms: number): void {
  const t = seconds(ms), color = '#efa4ff', base = ctx.globalAlpha
  if (f < .35) Rider.burst(ctx, at, f / .35, '#e290ff', t, 55)
  ctx.save(); ctx.globalAlpha = base * Math.sin(f * Math.PI)
  const top = { x: at.x, y: at.y - 105 }, bottom = { x: at.x, y: at.y + 40 }
  sline(ctx, top, bottom, '#8c3cc6', 46); sline(ctx, top, bottom, color, 24); sline(ctx, top, bottom, '#ffffff', 10)
  ctx.globalAlpha = base; Rider.ring(ctx, { x: at.x, y: at.y + 35 }, 18 + f * 65, color, .3)
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.399, rr = 10 + f * (40 + i % 4 * 10), point = { x: at.x + Math.cos(angle) * rr, y: at.y + Math.sin(angle) * rr - f * 30 }
    ctx.fillStyle = '#21162d'; ctx.fillRect(point.x, point.y, 3 + i % 3, 3 + i % 3); if (i % 4 === 0) Rider.bolt(ctx, at, point, color, t)
  }
  ctx.restore()
}
// Calyrex: Glacial Lance raised overhead, then the Astral Barrage of seven ghost orbs.
const ASTRAL_SPAN = 6 * 430 + 750
function astralGhosts(ctx: Ctx, body: Point, t: number): void {
  const horse = { x: body.x, y: body.y + 40 }
  for (let i = 0; i < 3; i++) Rider.ring(ctx, horse, 24 + i * 14 + Math.sin(t * 4 + i) * 4, '#9b47d2', .24)
  for (let i = 0; i < 5; i++) { const angle = i * 1.26 + t * .3; Rider.ghost(ctx, { x: horse.x + Math.cos(angle) * 40, y: horse.y - 18 - Math.sin(t * 2 + i) * 9 }, 7 + i % 2 * 3) }
}
function astralVolley(ctx: Ctx, source: Point, target: Point, elapsed: number, t: number, landedOnly = false): void {
  for (let i = 0; i < 7; i++) {
    const age = elapsed - i * 430
    if (age < 0) continue
    if (age < 750) {
      if (landedOnly) continue
      const q = age / 750, base = lerp(source, target, q), at = { x: base.x, y: base.y - Math.sin(q * Math.PI) * (18 + i % 3 * 8) }
      Rider.orb(ctx, at, 10 + i % 3 * 3, '#62259c', true); Rider.ring(ctx, at, 15, '#d973ff', .7); Rider.bolt(ctx, source, at, '#7b36bc', t)
    } else if (age < 1500) Rider.burst(ctx, { x: target.x + Math.sin(i * 2.4) * 17, y: target.y + Math.cos(i * 2.4) * 20 }, (age - 750) / 750, '#b147f2', t, 25)
  }
}

// Terapagos and Heatran: rainbow stars, Tera Starstorm, Magma Storm's spiral and Earth Power.
function teraCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  for (let i = 0; i < 24; i++) Stellar.star(ctx, toward(at, t * 2 + i * 2.399, 15 + (1 - q) * 35, .6), 3 + i % 3, TERA[i % 7])
  for (let i = 0; i < 4; i++) sring(ctx, at, 15 + i * 7, TERA[i], .7)
}
function teraShot(ctx: Ctx, at: Point, color: string, tail: Point): void { sline(ctx, tail, at, color, 3); Stellar.star(ctx, at, 6, color); sring(ctx, at, 10, '#ffffff', .5) }
function starStrike(ctx: Ctx, x: number, target: Point, q: number, color: string): void {
  if (q < 1) { ctx.save(); ctx.globalAlpha *= 1 - Math.max(0, q); sline(ctx, { x, y: target.y - 65 }, { x, y: target.y + 12 }, color, 4); sline(ctx, { x, y: target.y - 65 }, { x, y: target.y + 12 }, '#ffffff', 1); ctx.restore() }
  Stellar.explosion(ctx, { x, y: target.y }, q, color, 36)
}
function magmaCharge(ctx: Ctx, at: Point, q: number, ms: number): void {
  const t = seconds(ms)
  sring(ctx, at, 8 + q * 17, '#ff9d32')
  for (let i = 0; i < 12; i++) Stellar.star(ctx, toward(at, i * 2.399 + t, 25 * (1 - q)), 3, '#ffbe56')
}
function magmaSpiral(ctx: Ctx, target: Point, floor: number, t: number): void {
  for (let band = 0; band < 3; band++) {
    let previous: Point | undefined
    for (let i = 0; i <= 80; i++) {
      const height = i / 80 * 110, angle = t * 8 + i * .32 + band * 2.1, at = { x: target.x + Math.cos(angle) * (26 + height * .18), y: floor - height }
      if (previous) { sline(ctx, previous, at, band % 2 ? '#ff672a' : '#ffbb37', 4); sline(ctx, previous, at, '#ffe899', 1) }
      previous = at
    }
  }
  for (let i = 0; i < 110; i++) { const height = i / 110 * 95, angle = t * 8 + i * .5; Stellar.star(ctx, { x: target.x + Math.cos(angle) * (28 + height / 95 * 15), y: floor - height }, 2 + i % 3, i % 3 ? '#ffb137' : '#fff0a3') }
}
function earthPower(ctx: Ctx, target: Point, floor: number, q: number, t: number): void {
  for (let i = 0; i < 9; i++) { const x = target.x - 40 + i * 10, y = floor + Math.sin(i * 3 + t) * 4; sline(ctx, { x, y }, { x: x + 8, y: y + 4 }, '#542820', 4); sline(ctx, { x, y }, { x: x + 8, y: y + 4 }, '#ffae48', 1); if (i % 2 === 0) sline(ctx, { x, y }, { x: x + 4, y: y + 10 }, '#ff7c32', 2) }
  for (let i = 0; i < 3; i++) Stellar.explosion(ctx, { x: target.x + (i - 1) * 25, y: floor - 8 }, q, '#ffb342', 25)
  for (let i = 0; i < 28; i++) Stellar.star(ctx, { x: target.x + Math.sin(i * 2.4) * 32, y: floor - q * (30 + i % 5 * 16) }, 3 + i % 3, i % 3 ? '#ff9c36' : '#fff1a3')
  if (q > 0) sline(ctx, { x: target.x, y: floor }, { x: target.x, y: target.y + 10 }, '#ffad47', 4 * (1 - q))
}

// Hoopa, Latias, Latios, Koraidon and Miraidon.
const eonCharge = (color: string, dark: boolean) => (ctx: Ctx, at: Point, q: number, ms: number): void => {
  const t = seconds(ms)
  Portal.orb(ctx, at, 4 + q * 15, color, dark)
  for (let i = 0; i < 12; i++) Portal.ring(ctx, toward(at, i * 2.399 + t * 3, 22 * (1 - q)), 2, '#f1eaff')
}
const eonBall = (trail: string, ball: string, ultimate: boolean, spin = 1, satellite = '#e0b3ff') => ({ ctx, from, head, to, q, ms }: { ctx: Ctx; from: Point; head: Point; to: Point; q: number; ms: number }): void => {
  for(let j=1;j<=18;j++){
    const p=lerp(from,to,Math.max(0,q-j*.013))
    const a=ms*.009+j*1.7
    ctx.save();ctx.translate(p.x+Math.cos(a)*j*.67,p.y+Math.sin(a)*j*.65);ctx.rotate(a)
    ctx.globalAlpha*=1-j/19;ctx.fillStyle=j%2?trail:'#fff'
    ctx.beginPath();ctx.ellipse(0,0,4,1.35,0,0,Math.PI*2);ctx.fill();ctx.restore()
  }
  plasma(ctx,head,ultimate?24:13,ball,ultimate?satellite:'#7254b8','#fff')
  if (ultimate) for (let j = 0; j < 6; j++) Portal.orb(ctx, toward(head, seconds(ms) * 5 * spin + j * Math.PI / 3, 28), 3, satellite)
}
const paradoxCharge = (color: string) => (ctx: Ctx, at: Point, q: number, ms: number): void => {
  const t = seconds(ms)
  Portal.orb(ctx, at, 4 + q * 13, color)
  for (let i = 0; i < 8; i++) sline(ctx, at, toward(at, i * Math.PI / 4 + t * 2, 15 + q * 20), color, 2)
}
const paradoxBeam = (color: string, width: number) => ({ ctx, from, head, ms }: { ctx: Ctx; from: Point; head: Point; ms: number }): void => {
  const t = seconds(ms)
  sline(ctx, from, head, color, width); sline(ctx, from, head, '#ffffff', 2)
  for (let j = 0; j < 10; j++) { const f = j / 10; Portal.ring(ctx, lerp(from, head, f), 6 + Math.sin(f * 12 - t * 8) * 3, color, .7) }
  Portal.orb(ctx, head, 12, color)
}
function miraidonCore(ctx: Ctx, at: Point, charge: number, t: number): void {
  const r = 12 + charge * 25
  Portal.orb(ctx, at, r, '#c9f6ff'); Portal.ring(ctx, at, r + 4, '#fae77f'); Portal.ring(ctx, at, r + 8, '#a8bbff')
  for (let i = 0; i < 9; i++) Portal.bolt(ctx, at, toward(at, i * 2.399 + t * 5, r + 13), '#efffff', t)
}
const portalBurst = (color: string) => (ctx: Ctx, at: Point, f: number): void => Portal.burst(ctx, at, f, color)

export const ENCOUNTER_ART: Readonly<Record<string, SkillArt>> = {
  'psystrike-orb': {
    palette: ['#b482fa', '#4b2a86', '#f3e6ff'],
    charge: (ctx, at, q) => Rider.orb(ctx, at, 4 + q * 12, '#b482fa'),
    travel: ({ ctx, from, head, q }) => {
      for (let j = 4; j > 0; j--) { ctx.save(); ctx.globalAlpha *= .12 * (5 - j); Rider.orb(ctx, lerp(from, head, Math.max(0, 1 - j * .05 / Math.max(.2, q))), 13 - j * 1.5, '#9e64ee'); ctx.restore() }
      Rider.orb(ctx, head, 13, '#9e64ee')
    },
    impact: (ctx, at, f, ms) => Rider.burst(ctx, at, f, '#dad7ff', seconds(ms), 19),
  },
  'shadow-bomb': {
    palette: ['#e883ee', '#542051', '#ffe0ff'],
    charge: (ctx, at, q, ms) => { const t = seconds(ms); Rider.orb(ctx, at, 8 + q * 26, '#db6fff', true); for (let i = 0; i < 8; i++) Rider.bolt(ctx, at, toward(at, i * .79 + t, 45 - 20 * q), '#e7a8ff', t) },
    travel: ({ ctx, from, to, q, ms }) => {
      const t = seconds(ms), at = bombPath(from, to, q)
      Rider.orb(ctx, at, 24 + 10 * Math.sin(q * .75 * Math.PI), '#542051', true)
      for (let i = 0; i < 3; i++) Rider.ring(ctx, at, 31 + i * 4, '#e883ee', .4 + i * .2)
      for (let i = 0; i < 6; i++) Rider.bolt(ctx, at, toward(at, i * 1.05 + t * 3, 42), '#e7a9ff', t)
    },
    impact: megaImpact,
  },
  'glacial-lance': {
    palette: ['#8bdfff', '#3c86b8', '#ffffff'],
    charge: (ctx, at, q) => { const top = { x: at.x, y: at.y - 40 }; Rider.lance(ctx, top, -Math.PI / 2, 25 + q * 26); Rider.orb(ctx, { x: top.x, y: top.y - 28 - q * 23 }, 7 + q * 7, '#9ae9ff') },
    travel: ({ ctx, from, to, q, cue }) => {
      const source = isSource(from, cue) ? { x: from.x, y: from.y - 40 } : from, at = lerp(source, to, q)
      sline(ctx, source, at, '#8bdfff', 7); Rider.lance(ctx, at, Math.atan2(to.y - source.y, to.x - source.x), 45)
    },
    impact: (ctx, at, f, ms) => { Rider.burst(ctx, at, f, '#b8f2ff', seconds(ms), 42); for (let i = 0; i < 18; i++) { const angle = i * 2.399; Rider.lance(ctx, { x: at.x + Math.cos(angle) * (12 + f * 65), y: at.y + Math.sin(angle) * (10 + f * 50) }, angle, 5 + i % 3) } },
  },
  'astral-barrage': {
    palette: ['#a46ae6', '#62259c', '#f0dcff'],
    charge: (ctx, at, q, ms, cue) => { const t = seconds(ms); astralGhosts(ctx, cue?.body ?? at, t); for (let i = 0; i < 6; i++) { const angle = i * 1.05 + t; Rider.orb(ctx, { x: at.x + Math.cos(angle) * 35 * (1 - q), y: at.y + Math.sin(angle) * 28 * (1 - q) }, 5 + q * 6, '#9943f1', true) } },
    travel: ({ ctx, from, to, q, ms, cue }) => { const t = seconds(ms); astralGhosts(ctx, cue?.body ?? from, t); astralVolley(ctx, from, to, q * ASTRAL_SPAN, t) },
    impact: (ctx, at, f, ms, cue) => astralVolley(ctx, cue?.source ?? at, at, ASTRAL_SPAN + f * 1000, seconds(ms), true),
  },
  'tera-orb': {
    palette: ['#a3ffff', '#5a6bd8', '#ffffff'], charge: teraCharge,
    travel: ({ ctx, from, to, q }) => {
      const { ux, uy, nx, ny } = axis(from, to)
      for (let i = 0; i < 3; i++) {
        const f = Math.max(0, Math.min(1, q * 1.12 - i * .06)), base = lerp(from, to, f), at = { x: base.x + nx * (i - 1) * 10, y: base.y + ny * (i - 1) * 10 }
        if (f > 0) teraShot(ctx, at, TERA[i * 2 % 7], { x: at.x - ux * 15, y: at.y - uy * 15 })
      }
    },
    impact: (ctx, at, f) => { for (let i = 0; i < 3; i++) starStrike(ctx, at.x + (i - 1) * 12, at, f, TERA[i * 2 % 7]) },
  },
  'tera-starstorm': {
    palette: ['#fff69b', '#9faaff', '#ffffff'], charge: teraCharge, travel: () => undefined,
    area: (ctx, cue, _build, after, _ms, elapsed) => {
      ctx.save(); ctx.globalAlpha *= 1 - after
      for (const shot of teraStars(elapsed, cue.source, cue.target)) {
        if (shot.age < 0) continue
        if (shot.age < 1400) teraShot(ctx, shot, shot.color, { x: shot.x, y: shot.y + 15 })
        if (shot.impact) starStrike(ctx, shot.x, cue.target, (shot.age - 1400) / 500, shot.color)
      }
      ctx.restore()
    },
  },
  'magma-storm': {
    palette: ['#ff672a', '#a8261a', '#ffe891'], beam: true, charge: magmaCharge,
    travel: ({ ctx, from, head, q, ms, cue }) => { sline(ctx, from, head, '#ed4927', 10); sline(ctx, from, head, '#ffe891', 4); if (reached(q)) magmaSpiral(ctx, head, floorUnder(head, cue), seconds(ms)) },
    impact: (ctx, at, f, _ms, cue) => {
      const floor = floorUnder(at, cue), rise = Math.sin(Math.min(1, f * 2) * Math.PI / 2)
      Stellar.explosion(ctx, at, f, '#ffc452', 65)
      for (let i = 0; i < 7; i++) { const x = at.x + (i - 3) * 15; Stellar.crystal(ctx, { x, y: floor + 8 }, (20 + i % 3 * 15) * rise, '#693b2b'); sline(ctx, { x, y: floor }, { x: x + 2, y: floor - (15 + i % 3 * 12) * rise }, '#ff9b31', 3) }
    },
  },
  'earth-power': {
    palette: ['#ff8a3d', '#8b2f1a', '#ffd36b'], charge: magmaCharge, travel: () => undefined,
    area: (ctx, cue, build, after, ms) => earthPower(ctx, cue.target, floorUnder(cue.target, cue), after > 0 ? after : build, seconds(ms)),
  },
  'portal-fists': {
    palette: ['#ffd25b', '#5e324e', '#fff2c4'], travel: () => undefined,
    charge: (ctx, at, q, _ms, cue) => {
      Portal.orb(ctx, at, 5 + q * 12, '#8c4dad', true)
      if (cue) for (let i = 0; i < 6; i++) { const origin = portalPunch(cue.target, i, 0).origin; Portal.orb(ctx, origin, 10 * q, '#431b51', true); Portal.ring(ctx, origin, 11 * q, '#ffd25b', .65) }
    },
    area: (ctx, cue, build, after) => {
      ctx.save(); ctx.globalAlpha *= 1 - after
      for (let i = 0; i < 6; i++) {
        const fist = portalPunch(cue.target, i, build)
        Portal.orb(ctx, fist.origin, 10, '#431b51', true); Portal.ring(ctx, fist.origin, 11, '#ffd25b', .65)
        if (!fist.reach) continue
        sline(ctx, fist.origin, fist.tip, '#5e324e', 10); sline(ctx, fist.origin, fist.tip, '#c181a1', 5)
        ctx.fillStyle = '#b76b91'; ctx.fillRect(fist.tip.x - 6, fist.tip.y - 5, 12, 10)
        for (let j = 0; j < 3; j++) { ctx.fillStyle = '#e8a4bb'; ctx.fillRect(fist.tip.x - 5 + j * 4, fist.tip.y - 6, 3, 4) }
        if (fist.reach > .92) Portal.burst(ctx, cue.target, (fist.reach - .92) / .08, '#fff0a6')
      }
      ctx.restore()
    },
  },
  'dark-wave': {
    palette: ['#a060b5', '#3d173f', '#e9c8ff'], beam: true,
    charge: (ctx, at, q, ms, cue) => {
      const t = seconds(ms), body = cue?.body ?? at
      Portal.orb(ctx, at, 5 + q * 22, '#8c4dad', true); Portal.ring(ctx, body, 30 + q * 13, '#ffd566')
      for (let i = 0; i < 6; i++) Portal.ring(ctx, { x: body.x + Math.cos(i * Math.PI / 3 + t) * 50, y: body.y + Math.sin(i * Math.PI / 3 + t) * 35 }, 10, '#e9b64b', .6)
    },
    travel: ({ ctx, from, head, to, q, ms }) => {
      const t = seconds(ms)
      sline(ctx, from, head, '#3d173f', 16); sline(ctx, from, head, '#a060b5', 5); Portal.orb(ctx, head, 22, '#ac70d0', true); Portal.ring(ctx, to, 35 * q, '#f4c562', .65)
      for (let i = 0; i < 12; i++) Portal.orb(ctx, toward(head, i * 2.399 + t * 3, 25), 3, '#dfafff')
    },
    impact: (ctx, at, f) => { Portal.burst(ctx, at, f, '#d5a0f7'); Portal.ring(ctx, at, 20 + f * 30, '#edbd51', .65) },
  },
  'mist-ball': { palette: ['#dfdcf5', '#8f7fd1', '#ffffff'], charge: eonCharge('#d4b5ff', false), travel: eonBall('#d8d3ed', '#dfdcf5', false), impact: portalBurst('#e8e1ff') },
  'luster-purge': { palette: ['#c9d6ff', '#5a6fd1', '#ffffff'], charge: eonCharge('#c3cdff', false), travel: eonBall('#cfd8f5', '#c9d6ff', false), impact: portalBurst('#e1e8ff') },
  'latias-eon': { palette: ['#b875f1', '#5e2f8f', '#f2e1ff'], charge: eonCharge('#d4b5ff', true), travel: eonBall('#a767e2', '#b875f1', true), impact: portalBurst('#c884ff') },
  'latios-eon': { palette: ['#9aa8ff', '#3f3f9a', '#eef0ff'], charge: eonCharge('#b5c4ff', true), travel: eonBall('#7b86e2', '#9aa8ff', true, -1, '#c9d6ff'), impact: portalBurst('#9fb0ff') },
  'tera-blast': { palette: ['#9cefff', '#3e8fb0', '#ffffff'], beam: true, charge: paradoxCharge('#8ce9ff'), travel: paradoxBeam('#9cefff', 8), impact: portalBurst('#c9faff') },
  'flamethrower': {
    palette: ['#ff8a36', '#c4401c', '#ffe5a1'], beam: true,
    charge: (ctx, at, q, ms, cue) => { const t = seconds(ms), body = cue?.body ?? at; Portal.orb(ctx, at, 4 + q * 13, '#ffbd69'); for (let i = 0; i < 10; i++) Portal.orb(ctx, { x: body.x + Math.sin(i * 2.399 + t) * 30, y: body.y + 30 - (i * 8 + t * 24) % 65 }, 2, '#ffb452') },
    travel: ({ ctx, from, head, q, ms }) => {
      const t = seconds(ms), count = Math.max(30, Math.ceil(Math.hypot(head.x - from.x, head.y - from.y) / 8))
      for (let i = 0; i < count; i++) { const f = i / (count - 1), at = lerp(from, head, f); Portal.orb(ctx, { x: at.x, y: at.y + Math.sin(i * 2.4 + t * 14) * f * 15 }, 4 + f * 6, i % 3 ? '#ff8a36' : '#ffe5a1') }
      if (reached(q)) Portal.burst(ctx, head, (t * 2) % 1, '#ffc46a')
    },
    impact: portalBurst('#ffae59'),
  },
  'miraidon-pulse': { palette: ['#b7a0ff', '#5b40b8', '#f2ecff'], beam: true, charge: paradoxCharge('#c3aaff'), travel: paradoxBeam('#b7a0ff', 4), impact: portalBurst('#c7afff') },
  'electro-drift': {
    palette: ['#9be9ff', '#3a6fd8', '#efffff'], travel: () => undefined,
    charge: (ctx, at, q, ms) => miraidonCore(ctx, at, q, seconds(ms)),
    rush: (ctx, body, _direction, ms) => miraidonCore(ctx, body, 1, seconds(ms)),
    impact: (ctx, at, f, ms) => {
      const t = seconds(ms)
      Portal.burst(ctx, at, f, '#c5faff'); sline(ctx, { x: at.x, y: at.y - 90 }, { x: at.x, y: at.y + 30 }, '#e3fbff', Math.max(2, (1 - f) * 18))
      for (let i = 0; i < 6; i++) Portal.bolt(ctx, at, { x: at.x + Math.cos(i) * 55, y: at.y + Math.sin(i) * 45 }, '#c6eaff', t)
    },
  },
}
