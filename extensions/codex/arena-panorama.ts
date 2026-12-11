type Viewport = { width: number; height: number }
export type BodyBounds = { left: number; top: number; right: number; bottom: number }

/** Keep the horizontal presentation proportional, even with every summon visible. */
export function panoramaPlacement(viewport: Viewport, index: number, count: number, bounds: Viewport, zoom: number) {
  const margin = Math.min(48, viewport.width * .04)
  const slot = (viewport.width - 2 * margin) / Math.max(1, count)
  const height = Math.max(1, viewport.height * .78)
  const fit = Math.min(slot * .85 / Math.max(1, bounds.width), height / Math.max(1, bounds.height))
  return {
    x: margin + slot * (index + .5),
    baseline: viewport.height - Math.max(8, viewport.height * .09),
    scale: fit * (.55 + .45 * (zoom - .5)),
    slot,
  }
}

/** A typical pet fills this share of a short panel's height, up to PANORAMA_PET_PX. */
const PANORAMA_PET_SHARE = .7
const PANORAMA_PET_PX = 220
/** Visible height of a typical pet sprite in scene units. */
const PANORAMA_REF_HEIGHT = 80
const PANORAMA_MAX_MAGNIFY = 6
/** No single pet grows taller than this share of the panel. */
export const PANORAMA_FIT_SHARE = .95

/**
 * A short, wide panel squeezes the tall scene until pets are a few pixels high. Pets are then drawn
 * larger around their own scene positions (one factor for all, so their relative sizes hold) while
 * skills stay anchored where the scene draws them.
 */
export function sceneMagnify(viewportHeight: number, sceneScale: number): number {
  if (!(viewportHeight > 0) || !(sceneScale > 0)) return 1
  const target = Math.min(viewportHeight * PANORAMA_PET_SHARE, PANORAMA_PET_PX)
  return Math.max(1, Math.min(PANORAMA_MAX_MAGNIFY, target / (PANORAMA_REF_HEIGHT * sceneScale)))
}

/** The authored sprite canvases contain transparent margins. Measure their visible pixels once per form. */
export function bodyBounds(image: HTMLCanvasElement): BodyBounds | undefined {
  const { width, height } = image
  const data = image.getContext('2d')!.getImageData(0, 0, width, height).data
  let left = width, top = height, right = 0, bottom = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] <= 40) continue
    left = Math.min(left, x); top = Math.min(top, y)
    right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1)
  }
  if (right === 0) return
  const margin = Math.ceil(Math.max(right - left, bottom - top) * .14)
  return { left: left - margin, top: top - margin, right: right + margin, bottom: bottom + margin }
}

/** Calm time before pets leave their scene positions for the enlarged lineup. */
export const PANORAMA_HOLD_MS = 1400
const PANORAMA_GLIDE_MS = 320
export type PanoramaFocus = { focus: number; calmFor: number }
export type Transform = readonly [number, number, number, number, number, number]

/**
 * Skills and encounter effects are drawn in scene space. While any of them run, the pets glide
 * back to their scene positions (focus 0) so beams, shields and portals stay attached to them;
 * after a calm hold they return to the enlarged lineup (focus 1).
 */
export function panoramaFocus(state: PanoramaFocus, active: boolean, ms: number): PanoramaFocus {
  if (!Number.isFinite(ms) || ms < 0) return state
  const calmFor = active ? 0 : state.calmFor + ms
  const target = calmFor >= PANORAMA_HOLD_MS ? 1 : active || state.focus < 1 ? 0 : 1
  const step = ms / PANORAMA_GLIDE_MS
  const focus = target > state.focus ? Math.min(target, state.focus + step) : Math.max(target, state.focus - step)
  return { focus, calmFor }
}

/** Ease the constant-speed glide so pets settle softly at either end. */
export function easeFocus(focus: number): number {
  const t = Math.max(0, Math.min(1, focus))
  return t * t * (3 - 2 * t)
}

export function blendTransform(scene: Transform, lineup: Transform, focus: number): number[] {
  const t = Math.max(0, Math.min(1, focus))
  return scene.map((value, index) => value + (lineup[index] - value) * t)
}
