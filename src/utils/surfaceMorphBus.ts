/**
 * Общая шина синхронизации кадра обоев (`SiteWallpaperCanvas` -> `SiteGlassAndHoleCanvas`)
 * и прерываемого пространственного морфа `Liquid Glass <-> Hole Mode` (`holeMorph 0..1`).
 *
 * Ноль React re-render в кадре, 0 операторов `as` (кроме `as const`).
 */

export interface MorphOrigin {
  readonly x: number
  readonly y: number
}

export interface HoleMorphSnapshot {
  readonly active: boolean
  readonly morph: number
  readonly targetMorph: 0 | 1
  readonly direction: 1 | -1
  readonly originX: number
  readonly originY: number
  readonly maxRadius: number
  readonly waveRadius: number
  readonly seeking: boolean
}

type MorphListener = () => void

let liveWallpaperCanvas: HTMLCanvasElement | null = null
let wallpaperFrameSeq = 0
let wallpaperCssWidth = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1440
let wallpaperCssHeight = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 900

export function registerWallpaperCanvas(canvas: HTMLCanvasElement | null): void {
  liveWallpaperCanvas = canvas
}

export function getLiveWallpaperCanvas(): HTMLCanvasElement | null {
  return liveWallpaperCanvas
}

export function setWallpaperCssSize(width: number, height: number): void {
  wallpaperCssWidth = Math.max(1, width)
  wallpaperCssHeight = Math.max(1, height)
}

export function getWallpaperCssSize(): { readonly width: number; readonly height: number } {
  return {
    width: wallpaperCssWidth,
    height: wallpaperCssHeight
  }
}

export function notifyWallpaperFramePainted(): number {
  wallpaperFrameSeq += 1
  return wallpaperFrameSeq
}

export function getWallpaperFrameSeq(): number {
  return wallpaperFrameSeq
}

const BASE_ENTER_MS = 520
const BASE_EXIT_MS = 560

interface InternalMorphState {
  active: boolean
  morph: number
  fromMorph: number
  targetMorph: 0 | 1
  direction: 1 | -1
  originX: number
  originY: number
  maxRadius: number
  startMs: number
  durationMs: number
  seeking: boolean
}

const morphState: InternalMorphState = {
  active: false,
  morph: 0,
  fromMorph: 0,
  targetMorph: 0,
  direction: 1,
  originX: 0,
  originY: 0,
  maxRadius: 1600,
  startMs: 0,
  durationMs: BASE_ENTER_MS,
  seeking: false
}

const morphListeners = new Set<MorphListener>()

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

function computeMaxRadius(ox: number, oy: number): number {
  const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1440
  const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 900
  const d1 = Math.hypot(ox, oy)
  const d2 = Math.hypot(vw - ox, oy)
  const d3 = Math.hypot(ox, vh - oy)
  const d4 = Math.hypot(vw - ox, vh - oy)
  return Math.max(240, d1, d2, d3, d4)
}

function emitMorphWake(): void {
  for (const fn of morphListeners) {
    fn()
  }
}

export function subscribeHoleMorphWake(listener: MorphListener): () => void {
  morphListeners.add(listener)
  return () => {
    morphListeners.delete(listener)
  }
}

export function syncInitialHoleMorph(isHole: boolean): void {
  if (morphState.active || morphState.seeking) return
  morphState.morph = isHole ? 1 : 0
  morphState.fromMorph = morphState.morph
  morphState.targetMorph = isHole ? 1 : 0
  morphState.direction = isHole ? 1 : -1
}

function evalCurrentMorph(now: number): number {
  if (!morphState.active || morphState.seeking) {
    return morphState.morph
  }
  const elapsed = Math.max(0, now - morphState.startMs)
  const raw = morphState.durationMs > 0 ? Math.min(1, elapsed / morphState.durationMs) : 1
  const nextMorph = morphState.fromMorph + (morphState.targetMorph - morphState.fromMorph) * raw
  morphState.morph = Math.max(0, Math.min(1, nextMorph))
  if (raw >= 1) {
    morphState.active = false
    morphState.morph = morphState.targetMorph
  }
  return morphState.morph
}

export function computeWaveRadius(morph: number, direction: 1 | -1, maxRadius: number): number {
  const m = Math.max(0, Math.min(1, morph))
  if (direction > 0) {
    return (1 - Math.pow(1 - m, 3.1)) * maxRadius
  }
  return (1 - Math.pow(m, 3.0)) * maxRadius
}

export function triggerHoleModeMorph(targetHole: boolean, origin?: MorphOrigin): {
  readonly durationMs: number
  readonly originX: number
  readonly originY: number
  readonly maxRadius: number
} {
  const now = nowMs()
  const currentMorph = evalCurrentMorph(now)
  const targetMorph: 0 | 1 = targetHole ? 1 : 0
  const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1440
  const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 900
  const ox = origin ? origin.x : vw * 0.5
  const oy = origin ? origin.y : vh * 0.14
  const maxR = computeMaxRadius(ox, oy)

  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const delta = Math.abs(targetMorph - currentMorph)
  const baseDur = targetHole ? BASE_ENTER_MS : BASE_EXIT_MS
  const durationMs = reducedMotion ? 120 : Math.max(220, Math.round(baseDur * Math.max(0.25, delta)))

  morphState.seeking = false
  morphState.fromMorph = currentMorph
  morphState.targetMorph = targetMorph
  morphState.direction = targetHole ? 1 : -1
  morphState.originX = ox
  morphState.originY = oy
  morphState.maxRadius = maxR
  morphState.startMs = now
  morphState.durationMs = durationMs
  morphState.active = delta > 0.001

  if (!morphState.active) {
    morphState.morph = targetMorph
  }

  emitMorphWake()
  return { durationMs, originX: ox, originY: oy, maxRadius: maxR }
}

export function seekHoleModeMorph(
  progress: number | null,
  direction: 1 | -1 = 1,
  origin?: MorphOrigin
): void {
  if (progress === null) {
    morphState.seeking = false
    morphState.active = false
    const isHole =
      typeof document !== 'undefined' && document.documentElement.dataset.holeMode === '1'
    morphState.morph = isHole ? 1 : 0
    morphState.targetMorph = isHole ? 1 : 0
    morphState.direction = isHole ? 1 : -1
    if (typeof document !== 'undefined') {
      delete document.documentElement.dataset.holeTransition
    }
    emitMorphWake()
    return
  }

  const clamped = Math.max(0, Math.min(1, progress))
  const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1440
  const ox = origin ? origin.x : vw * 0.5
  const oy = origin ? origin.y : 42

  morphState.seeking = true
  morphState.active = true
  morphState.direction = direction
  morphState.morph = direction > 0 ? clamped : 1 - clamped
  morphState.fromMorph = direction > 0 ? 0 : 1
  morphState.targetMorph = direction > 0 ? 1 : 0
  morphState.originX = ox
  morphState.originY = oy
  morphState.maxRadius = computeMaxRadius(ox, oy)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.holeTransition = direction > 0 ? 'enter' : 'exit'
  }
  emitMorphWake()
}

export function readHoleMorphSnapshot(now: number = nowMs()): HoleMorphSnapshot {
  const morph = evalCurrentMorph(now)
  const waveRadius = computeWaveRadius(morph, morphState.direction, morphState.maxRadius)
  return {
    active: morphState.active,
    morph,
    targetMorph: morphState.targetMorph,
    direction: morphState.direction,
    originX: morphState.originX,
    originY: morphState.originY,
    maxRadius: morphState.maxRadius,
    waveRadius,
    seeking: morphState.seeking
  }
}

export function getElementCenterOrigin(el: Element | null | undefined): MorphOrigin | undefined {
  if (!el || typeof el.getBoundingClientRect !== 'function') return undefined
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 && rect.height <= 0) return undefined
  return {
    x: rect.left + rect.width * 0.5,
    y: rect.top + rect.height * 0.5
  }
}

declare global {
  interface Window {
    __idealHoleMorphSeek?: (
      progress: number | null,
      direction?: 1 | -1,
      origin?: MorphOrigin
    ) => void
  }
}

if (typeof window !== 'undefined') {
  window.__idealHoleMorphSeek = (progress, direction, origin) => {
    seekHoleModeMorph(progress, direction === -1 ? -1 : 1, origin)
  }
}
