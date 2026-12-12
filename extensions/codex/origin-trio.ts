export const ORIGIN_PETS = ['palkia', 'dialga', 'giratina'] as const
export type OriginPet = typeof ORIGIN_PETS[number]
type Point = { x: number; y: number }
type Atlas = { idle: HTMLImageElement; skill: HTMLImageElement }
export type OriginAtlases = Record<OriginPet, Atlas>
/** Align the supplied attack frames to the shorter island windup and release. */
export function islandOriginFrame(pet:OriginPet,charge:number,flight?:number){
  const {release,frames}=ORIGIN[pet]
  return flight===undefined ? Math.floor(charge*release)
    : Math.min(frames-1,release+Math.floor(flight*(frames-release)))
}
const CHANGE_DURATION = 1350
const TILE = 128
const COLUMNS = 16
const ORIGIN = {
  dialga: { change: 3400, cast: 12850, frames: 16, frameMs: 120, release: 7, light: '#91e9ff', deep: '#4050f5', move: 'Roar of Time' },
  palkia: { change: 4750, cast: 8500, frames: 76, frameMs: 50, release: 36, light: '#ffd4fa', deep: '#c148de', move: 'Spacial Rend' },
  giratina: { change: 6100, cast: 15700, frames: 16, frameMs: 120, release: 9, light: '#fdb26c', deep: '#843ee4', move: 'Shadow Force' },
} as const

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const ease = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }

export function originVisual(pet: OriginPet, elapsed: number) {
  const spec = ORIGIN[pet]
  const morph = clamp((elapsed - spec.change) / CHANGE_DURATION)
  const mix = ease((morph - .39) / .24)
  const skillTime = elapsed - spec.cast
  const skillDuration = spec.frames * spec.frameMs
  const casting = skillTime >= 0 && skillTime < skillDuration
  const seconds = (elapsed - spec.change) / 1000
  const gait = seconds * (pet === 'palkia' ? 8.3 : pet === 'dialga' ? 4.4 : 2.75)
  const moving = mix * Math.max(ease(-skillTime / 280), ease((skillTime - skillDuration) / 280))
  const blink = pet === 'giratina' ? ease((skillTime - 730) / 320) * (1 - ease((skillTime - 1330) / 650)) : 0
  return {
    morph, mix, casting, blink,
    frame: casting ? Math.floor(skillTime / spec.frameMs) : Math.floor(Math.max(0, elapsed - spec.change) / 50) % 160,
    hit: casting ? clamp((skillTime - spec.release * spec.frameMs) / (pet === 'palkia' ? 850 : 550)) : 0,
    released: casting && skillTime >= spec.release * spec.frameMs,
    x: Math.sin(gait * .39) * moving * (pet === 'giratina' ? 18 : 11),
    y: -moving * (pet === 'giratina' ? 18 + 8 * Math.sin(gait) : pet === 'palkia' ? 1 + 7 * Math.abs(Math.sin(gait)) : 3 + 3 * Math.sin(gait)),
    tilt: moving * Math.sin(gait) * (pet === 'giratina' ? .09 : pet === 'palkia' ? .045 : .022),
    wave: pet === 'giratina' ? moving * gait : 0,
    stride: pet === 'palkia' ? moving * Math.sin(gait) : 0,
  }
}

/** Only an actual cast of this pet's signature may use its supplied attack sheet. */
export function roamingOrigin(pet:OriginPet,age:number,move?:string,progress=0,launch=.45,impact=.75){
  const spec=ORIGIN[pet]
  const morph=clamp(age/CHANGE_DURATION)
  const casting=move===spec.move&&morph>=.5&&progress<impact
  const frame=casting?islandOriginFrame(pet,progress/launch,progress<launch?undefined:(progress-launch)/(impact-launch)):Math.floor(age/50)%160
  return {morph,mix:ease((morph-.39)/.24),casting,frame,blink:0,hit:0,released:false,x:0,y:0,tilt:0,wave:0,stride:0}
}

export function originStatus(elapsed: number): string {
  for (const pet of ORIGIN_PETS) {
    const spec = ORIGIN[pet]
    const name = pet[0].toUpperCase() + pet.slice(1)
    if (elapsed >= spec.cast && elapsed < spec.cast + spec.frames * spec.frameMs) return `${name} · ${spec.move}`
    if (elapsed > spec.change && elapsed < spec.change + CHANGE_DURATION) return `${name} · Origin Forme`
  }
  return 'Origin Trio'
}

export async function loadOriginAtlases(base: Record<OriginPet, HTMLImageElement>): Promise<OriginAtlases> {
  async function load(pet: OriginPet, skill: boolean): Promise<HTMLImageElement> {
    const url = new URL(base[pet].src)
    const slash = url.pathname.lastIndexOf('/') + 1
    url.pathname = `${url.pathname.slice(0, slash)}origin-${pet}${skill ? '-skill' : ''}${url.pathname.slice(slash + pet.length)}`
    const image = new Image()
    image.src = url.href
    await image.decode()
    const frames = skill ? ORIGIN[pet].frames : 160
    if (image.naturalWidth !== COLUMNS * TILE || image.naturalHeight !== Math.ceil(frames / COLUMNS) * TILE) {
      throw new Error(`Invalid Origin Trio atlas for ${pet}`)
    }
    return image
  }
  const atlases = await Promise.all(ORIGIN_PETS.map(async pet => {
    const [idle, skill] = await Promise.all([load(pet, false), load(pet, true)])
    return [pet, { idle, skill }] as const
  }))
  return Object.fromEntries(atlases) as OriginAtlases
}

/** Composite the new form over the normal rig so touch and both Arena cameras see the same body. */
export function paintOriginPet(sprite: HTMLCanvasElement, atlas: Atlas, visual: ReturnType<typeof originVisual>, mirror = false): void {
  if (visual.mix === 0) return
  const pen = sprite.getContext('2d')!
  pen.save()
  pen.globalCompositeOperation = 'destination-out'
  pen.globalAlpha = visual.mix
  pen.fillRect(0, 0, sprite.width, sprite.height)
  pen.globalCompositeOperation = 'source-over'
  pen.globalAlpha = visual.mix
  pen.imageSmoothingEnabled = false
  pen.translate(96, 88)
  if (mirror) pen.scale(-1, 1)
  pen.rotate(visual.tilt)
  const image = visual.casting ? atlas.skill : atlas.idle
  const x = visual.frame % COLUMNS * TILE, y = Math.floor(visual.frame / COLUMNS) * TILE
  if (visual.wave) {
    for (let row = 0; row < TILE; row += 2) {
      const sway = Math.round(Math.sin(visual.wave + row * .08) * (row / TILE) * 4)
      pen.drawImage(image, x, y + row, TILE, 2, -64 + sway, row - 64, TILE, 2)
    }
  } else if (visual.stride) {
    const legTop = 79
    pen.drawImage(image, x, y, TILE, legTop, -64, -64, TILE, legTop)
    for (let row = legTop; row < TILE; row++) {
      const stride = Math.round(visual.stride * (row - legTop) / (TILE - legTop) * 5)
      pen.drawImage(image, x, y + row, 62, 1, -64 + stride, row - 64, 62, 1)
      pen.drawImage(image, x + 62, y + row, 66, 1, -2 - stride, row - 64, 66, 1)
    }
  } else {
    pen.drawImage(image, x, y, TILE, TILE, -64, -64, TILE, TILE)
  }
  pen.restore()
}

function ellipse(pen: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, angle = 0): void {
  pen.beginPath()
  pen.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2)
}

export function drawOriginChange(pen: CanvasRenderingContext2D, pet: OriginPet, at: Point, progress: number, size: number): void {
  if (progress <= 0 || progress >= 1) return
  const spec = ORIGIN[pet], wave = Math.sin(Math.PI * progress)
  const reveal = Math.max(0, 1 - Math.abs(progress - .51) * 6)
  pen.save()
  pen.translate(at.x, at.y)
  pen.scale(size, size)
  pen.globalAlpha *= wave
  const field = pen.createRadialGradient(0, 0, 8, 0, 0, 72)
  field.addColorStop(0, pet === 'giratina' ? '#1c122c' : spec.deep)
  field.addColorStop(1, '#0000')
  pen.fillStyle = field
  pen.fillRect(-75, -75, 150, 150)
  pen.strokeStyle = spec.deep
  pen.lineWidth = 4
  ellipse(pen, 0, 0, 48 + 30 * reveal, pet === 'giratina' ? 52 : 34, -.32 + progress * .8)
  pen.stroke()
  pen.strokeStyle = spec.light
  pen.lineWidth = 1.5
  if (pet === 'palkia') {
    for (let layer = 0; layer < 3; layer++) {
      const spread = 26 + 13 * layer + reveal * 24
      pen.beginPath()
      pen.moveTo(-spread, 37 - layer * 7)
      pen.lineTo(-spread * .22, 8 - layer * 12)
      pen.lineTo(spread * .18, 12 - layer * 12)
      pen.lineTo(spread, -34 - layer * 3)
      pen.stroke()
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8 + (pet === 'giratina' ? -1 : 1) * progress * 4
      const radius = 40 + (1 - progress) * 27 + reveal * 16
      pen.beginPath()
      pen.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius * .81)
      pen.lineTo(Math.cos(angle + (pet === 'giratina' ? .28 : 0)) * (radius + 8), Math.sin(angle) * (radius + 8) * .81)
      pen.stroke()
    }
  }
  pen.globalAlpha *= reveal * .74
  pen.fillStyle = pet === 'giratina' ? '#161121' : spec.light
  ellipse(pen, 0, 0, 48, 55)
  pen.fill()
  pen.restore()
}

export function drawOriginHit(pen: CanvasRenderingContext2D, pet: OriginPet, from: Point, at: Point, progress: number): void {
  const spec = ORIGIN[pet], dx = at.x - from.x, dy = at.y - from.y
  const distance = Math.hypot(dx, dy)
  pen.save()
  pen.translate(from.x, from.y)
  pen.rotate(Math.atan2(dy, dx))
  const strength = 1 - progress
  pen.globalAlpha *= strength
  if (pet === 'dialga') {
    pen.fillStyle = spec.deep
    pen.beginPath()
    pen.moveTo(0, -8 * strength)
    pen.lineTo(distance, -4 * strength)
    pen.lineTo(distance, 4 * strength)
    pen.lineTo(0, 8 * strength)
    pen.fill()
    pen.fillStyle = spec.light
    pen.fillRect(0, -2 * strength, distance, 4 * strength)
    pen.strokeStyle = spec.light
    for (let i = 0; i < 4; i++) {
      const position = (progress + i / 4) % 1
      ellipse(pen, position * distance, 0, 3 + position * 3, (13 + position * 13) * strength)
      pen.stroke()
    }
  } else {
    const spatial = pet === 'palkia'
    for (let i = 0; i < 3; i++) {
      pen.strokeStyle = i === 0 ? spec.light : spatial ? spec.deep : '#ff5368'
      pen.lineWidth = i === 0 ? 2 : 1 + strength
      pen.beginPath()
      pen.moveTo(0, (i - 1) * 6)
      pen.quadraticCurveTo(distance * .56, (spatial ? -45 : 28) * strength + (i - 1) * 18, distance, (i - 1) * 6)
      pen.stroke()
    }
    pen.strokeStyle = spatial ? spec.light : '#ff5368'
    pen.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      pen.beginPath()
      pen.moveTo(distance - 11, -22 + i * 8)
      pen.lineTo(distance + 5 + progress * 21, 16 + i * 8)
      pen.stroke()
    }
  }
  pen.restore()
}

export function drawShadowPortal(pen: CanvasRenderingContext2D, at: Point, strength: number, clock: number, size: number): void {
  if (strength <= 0) return
  pen.save()
  pen.translate(at.x, at.y)
  pen.scale(size, size)
  pen.globalAlpha *= strength
  const field = pen.createRadialGradient(0, 0, 6, 0, 0, 54)
  field.addColorStop(0, '#08030d')
  field.addColorStop(.65, '#230d3a')
  field.addColorStop(1, '#6237ba00')
  pen.fillStyle = field
  pen.fillRect(-54, -54, 108, 108)
  for (let i = 0; i < 3; i++) {
    pen.rotate(Math.PI / 3)
    pen.strokeStyle = i === 1 ? '#c985fa' : '#7134cc'
    pen.lineWidth = 2 + i
    pen.beginPath()
    const angle = -clock / 130
    pen.ellipse(0, 0, 36, 29, 0, angle, angle + Math.PI * .9)
    pen.stroke()
  }
  pen.restore()
}
