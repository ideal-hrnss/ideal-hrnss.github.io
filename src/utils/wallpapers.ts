import {
  DEFAULT_CUSTOM_ACCENT_HEX,
  normalizeHexColor,
  type ThemeAccent,
  type ThemeMode,
  type WallpaperId
} from '../types/theme'
import { resolveSiteAccentTokens } from './themeAccents'
import { drawVectorPathText, type VectorGlyphDrawContext } from './wallpaperGlyphPaths'

export interface WallpaperDrawContext extends VectorGlyphDrawContext {
  globalAlpha: number
  lineDashOffset: number
  rotate(angle: number): void
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number
  ): void
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean
  ): void
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
    counterclockwise?: boolean
  ): void
  fillRect(x: number, y: number, w: number, h: number): void
  strokeRect(x: number, y: number, w: number, h: number): void
  clearRect(x: number, y: number, w: number, h: number): void
  setLineDash(segments: number[]): void
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number
  ): CanvasGradient
  drawImage(image: CanvasImageSource, dx: number, dy: number): void
}

export interface WallpaperCatalogItem {
  readonly id: WallpaperId
  readonly badge: string
  readonly shortName: string
  readonly fullName: string
}

export const WALLPAPER_CATALOG: readonly WallpaperCatalogItem[] = [
  {
    id: 'kinetic-silk',
    badge: '00',
    shortName: 'Kinetic Silk',
    fullName: '00 · Kinetic Silk'
  },
  {
    id: 'cybersigilism-gothic',
    badge: '01',
    shortName: 'Cybersigilism',
    fullName: '01 · Cybersigilism Gothic'
  },
  {
    id: 'orbital-astrolabe',
    badge: '02',
    shortName: 'Orbital Astrolabe',
    fullName: '02 · Orbital Astrolabe'
  },
  {
    id: 'neural-constellation',
    badge: '03',
    shortName: 'Neural Constellation',
    fullName: '03 · Neural Constellation'
  },
  {
    id: 'neo-tokyo-sumi-e',
    badge: '04',
    shortName: 'Neo-Tokyo Sumi-e',
    fullName: '04 · Neo-Tokyo Sumi-e'
  },
  {
    id: 'sacred-alchemy-mandala',
    badge: '05',
    shortName: 'Sacred Mandala',
    fullName: '05 · Sacred Alchemy Mandala'
  }
] as const

export interface WallpaperPointerState {
  nx: number
  ny: number
  active: number
  vx: number
  vy: number
}

export interface WallpaperPalette {
  readonly mode: ThemeMode
  readonly accent: ThemeAccent
  readonly customAccentHex: string
  readonly cacheTag: string
  readonly bgStart: string
  readonly bgEnd: string
  readonly primary: string
  readonly secondary: string
  readonly primaryRgb: readonly [number, number, number]
  readonly secondaryRgb: readonly [number, number, number]
  readonly primaryUnitRgb: readonly [number, number, number]
}

function parseHexRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace('#', '')
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [
    Number.isFinite(r) ? r : 245,
    Number.isFinite(g) ? g : 247,
    Number.isFinite(b) ? b : 252
  ]
}

const PALETTE_CACHE = new Map<string, WallpaperPalette>()
let hotMode: ThemeMode | null = null
let hotAccent: ThemeAccent | null = null
let hotCustomRaw: string | undefined = undefined
let hotWpKey: 'kinetic-silk' | 'default' | null = null
let hotPalette: WallpaperPalette | null = null

export function getWallpaperPalette(
  mode: ThemeMode,
  accent: ThemeAccent,
  customAccentHex?: string,
  wallpaperId?: WallpaperId
): WallpaperPalette {
  const wpKey: 'kinetic-silk' | 'default' =
    wallpaperId === 'kinetic-silk' ? 'kinetic-silk' : 'default'
  if (
    hotPalette !== null &&
    hotMode === mode &&
    hotAccent === accent &&
    hotWpKey === wpKey &&
    (accent !== 'custom' || hotCustomRaw === customAccentHex)
  ) {
    return hotPalette
  }

  const cleanCustom = normalizeHexColor(customAccentHex, DEFAULT_CUSTOM_ACCENT_HEX)
  const cacheTag = accent === 'custom' ? `${mode}:custom:${cleanCustom}` : `${mode}:${accent}`
  const key = `${cacheTag}:${wpKey}`
  const cached = PALETTE_CACHE.get(key)
  if (cached) {
    hotMode = mode
    hotAccent = accent
    hotCustomRaw = customAccentHex
    hotWpKey = wpKey
    hotPalette = cached
    return cached
  }

  const tokens = resolveSiteAccentTokens(mode, accent, cleanCustom)
  const isLight = mode === 'light'

  // Строго чистая ахроматическая база R = G = B (#000000 / #FFFFFF)
  const bgStart = isLight ? '#FFFFFF' : '#000000'
  const bgEnd = isLight ? '#F5F5F5' : '#080808'

  let primary = tokens.vectorPrimary
  let secondary = tokens.vectorSecondary

  if (wallpaperId === 'kinetic-silk' && accent === 'standard') {
    if (isLight) {
      primary = '#697180'
      secondary = '#A9B1BF'
    } else {
      primary = '#BAC1CE'
      secondary = '#5E6573'
    }
  }

  const primaryRgb = parseHexRgb(primary)
  const secondaryRgb = parseHexRgb(secondary)
  const palette: WallpaperPalette = {
    mode,
    accent,
    customAccentHex: cleanCustom,
    cacheTag,
    bgStart,
    bgEnd,
    primary,
    secondary,
    primaryRgb,
    secondaryRgb,
    primaryUnitRgb: [primaryRgb[0] / 255, primaryRgb[1] / 255, primaryRgb[2] / 255]
  }
  if (PALETTE_CACHE.size > 256) {
    PALETTE_CACHE.clear()
  }
  PALETTE_CACHE.set(key, palette)
  hotMode = mode
  hotAccent = accent
  hotCustomRaw = customAccentHex
  hotWpKey = wpKey
  hotPalette = palette
  return palette
}

const RGBA_TUPLE_LUT = new WeakMap<readonly [number, number, number], (string | undefined)[]>()

function rgba(rgb: readonly [number, number, number], alpha: number): string {
  const q = Math.max(0, Math.min(200, Math.round(alpha * 200)))
  let lut = RGBA_TUPLE_LUT.get(rgb)
  if (!lut) {
    lut = new Array<string | undefined>(201)
    RGBA_TUPLE_LUT.set(rgb, lut)
  }
  const existing = lut[q]
  if (existing !== undefined) return existing
  const value = `rgba(${String(rgb[0])}, ${String(rgb[1])}, ${String(rgb[2])}, ${(q / 200).toFixed(3)})`
  lut[q] = value
  return value
}

function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface NeuralNodeDef {
  readonly bx: number
  readonly by: number
  readonly ax: number
  readonly ay: number
  readonly freqX: number
  readonly freqY: number
  readonly phase: number
  readonly radius: number
  readonly edgeAnchor: boolean
}

const NEURAL_NODES: readonly NeuralNodeDef[] = (() => {
  const rand = seeded(45091)
  const nodes: NeuralNodeDef[] = []
  const perimeter: readonly (readonly [number, number])[] = [
    [0.015, 0.02],
    [0.985, 0.02],
    [0.015, 0.98],
    [0.985, 0.98],
    [0.2, 0.025],
    [0.42, 0.02],
    [0.64, 0.03],
    [0.83, 0.025],
    [0.18, 0.975],
    [0.4, 0.98],
    [0.62, 0.97],
    [0.84, 0.975],
    [0.02, 0.24],
    [0.025, 0.5],
    [0.02, 0.76],
    [0.98, 0.25],
    [0.975, 0.52],
    [0.98, 0.77]
  ]
  for (const [bx, by] of perimeter) {
    nodes.push({
      bx,
      by,
      ax: 0.012 + rand() * 0.012,
      ay: 0.012 + rand() * 0.012,
      freqX: 0.24 + rand() * 0.25,
      freqY: 0.24 + rand() * 0.25,
      phase: rand() * Math.PI * 2,
      radius: 2.3 + rand() * 1.9,
      edgeAnchor: true
    })
  }
  const cols = 6
  const rows = 5
  let added = 0
  for (let r = 0; r < rows && added < 27; r++) {
    for (let c = 0; c < cols && added < 27; c++) {
      if ((r === 0 && c === 5) || (r === 4 && c === 0) || (r === 2 && c === 5)) {
        continue
      }
      const bx = 0.08 + ((c + 0.2 + rand() * 0.6) / cols) * 0.84
      const by = 0.08 + ((r + 0.2 + rand() * 0.6) / rows) * 0.84
      nodes.push({
        bx,
        by,
        ax: 0.018 + rand() * 0.022,
        ay: 0.018 + rand() * 0.024,
        freqX: 0.22 + rand() * 0.34,
        freqY: 0.22 + rand() * 0.34,
        phase: rand() * Math.PI * 2,
        radius: 2.4 + rand() * 2.4,
        edgeAnchor: false
      })
      added += 1
    }
  }
  return nodes
})()

interface PetalDef {
  readonly x0: number
  readonly y0: number
  readonly speedX: number
  readonly speedY: number
  readonly size: number
  readonly rotSpeed: number
  readonly phase: number
  readonly depth: number
}

const SUMI_PETALS: readonly PetalDef[] = (() => {
  const rand = seeded(77419)
  const list: PetalDef[] = []
  for (let i = 0; i < 24; i++) {
    list.push({
      x0: rand(),
      y0: rand(),
      speedX: 0.012 + rand() * 0.022,
      speedY: 0.015 + rand() * 0.025,
      size: 4.5 + rand() * 6.5,
      rotSpeed: (rand() - 0.5) * 1.4,
      phase: rand() * Math.PI * 2,
      depth: 0.45 + rand() * 0.9
    })
  }
  return list
})()

interface CtxHotGradState {
  bgW: number
  bgH: number
  bgStart: string
  bgEnd: string
  bgGrad: CanvasGradient | null
  silkW: number
  silkH: number
  silkPalette: WallpaperPalette | null
  silkAuraR: number
  silkAuraGrad: CanvasGradient | null
  silkCounterGrads: (CanvasGradient | undefined)[]
  silkMainGrads: (CanvasGradient | undefined)[]
}

const hotGradByCtx = new WeakMap<WallpaperDrawContext, CtxHotGradState>()
const gradCacheByCtx = new WeakMap<WallpaperDrawContext, Map<string, CanvasGradient>>()
let neoTokyoStampCanvas: HTMLCanvasElement | null = null
let neoTokyoStampKey = ''

function getHotGradState(ctx: WallpaperDrawContext): CtxHotGradState {
  let state = hotGradByCtx.get(ctx)
  if (!state) {
    state = {
      bgW: 0,
      bgH: 0,
      bgStart: '',
      bgEnd: '',
      bgGrad: null,
      silkW: 0,
      silkH: 0,
      silkPalette: null,
      silkAuraR: 0,
      silkAuraGrad: null,
      silkCounterGrads: new Array<CanvasGradient | undefined>(7),
      silkMainGrads: new Array<CanvasGradient | undefined>(17)
    }
    hotGradByCtx.set(ctx, state)
  }
  return state
}

function getCachedGradient(
  ctx: WallpaperDrawContext,
  key: string,
  build: () => CanvasGradient
): CanvasGradient {
  let map = gradCacheByCtx.get(ctx)
  if (!map) {
    map = new Map<string, CanvasGradient>()
    gradCacheByCtx.set(ctx, map)
  }
  const existing = map.get(key)
  if (existing) return existing
  if (map.size > 160) map.clear()
  const created = build()
  map.set(key, created)
  return created
}

const SIDES_PAIR = [-1, 1] as const
const SHARED_TEXT_OPTS: {
  align: 'left' | 'center' | 'right'
  color: string
  lineWidth: number
  trackingEm: number
} = {
  align: 'center',
  color: '#ffffff',
  lineWidth: 1,
  trackingEm: 0.14
}
const THUMB_POINTER_STATE: WallpaperPointerState = {
  nx: 0.5,
  ny: 0.5,
  active: 0,
  vx: 0,
  vy: 0
}
const ASTRO_RING_DASH: number[] = [4, 6]
const EMPTY_DASH: number[] = []
const DASH_2: [number, number] = [1, 1]
const DASH_4: [number, number, number, number] = [1, 1, 1, 1]
const SILK_PTS_X = new Float64Array(128)
const SILK_PTS_Y = new Float64Array(128)
const ASTRO_RX = new Float64Array(3)
const ASTRO_RY = new Float64Array(3)
const ASTRO_ROT = new Float64Array(3)

// Предвыделенные буферы для Neural Constellation (0 аллокаций в кадре)
const NEURAL_COUNT = NEURAL_NODES.length
const NEURAL_PX = new Float64Array(NEURAL_COUNT)
const NEURAL_PY = new Float64Array(NEURAL_COUNT)
const NEURAL_PR = new Float64Array(NEURAL_COUNT)
const NEURAL_BOOST = new Float64Array(NEURAL_COUNT)
const NEURAL_EDGE_A = new Int16Array(NEURAL_COUNT * NEURAL_COUNT)
const NEURAL_EDGE_B = new Int16Array(NEURAL_COUNT * NEURAL_COUNT)
const NEURAL_EDGE_ALPHA = new Float32Array(NEURAL_COUNT * NEURAL_COUNT)
const NEURAL_EDGE_BOOST = new Float32Array(NEURAL_COUNT * NEURAL_COUNT)
const NEURAL_EDGE_BUCKET = new Int8Array(NEURAL_COUNT * NEURAL_COUNT)
const NEURAL_ADJ = new Uint8Array(NEURAL_COUNT * NEURAL_COUNT)
const NEURAL_TRI_IDX = new Int16Array(42 * 3)
const NEURAL_TRI_BUCKET = new Uint8Array(42)

function fillBackground(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette
): void {
  const cw = Math.max(1, Math.round(w))
  const ch = Math.max(1, Math.round(h))
  const hot = getHotGradState(ctx)
  if (
    hot.bgGrad === null ||
    hot.bgW !== cw ||
    hot.bgH !== ch ||
    hot.bgStart !== palette.bgStart ||
    hot.bgEnd !== palette.bgEnd
  ) {
    const g = ctx.createLinearGradient(0, 0, cw, ch)
    g.addColorStop(0, palette.bgStart)
    g.addColorStop(1, palette.bgEnd)
    hot.bgW = cw
    hot.bgH = ch
    hot.bgStart = palette.bgStart
    hot.bgEnd = palette.bgEnd
    hot.bgGrad = g
  }
  ctx.fillStyle = hot.bgGrad
  ctx.fillRect(0, 0, w, h)
}

function drawGothicCross(
  ctx: WallpaperDrawContext,
  x: number,
  y: number,
  scale: number,
  tiltX: number,
  rot: number,
  color: string,
  lineWidth: number
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(Math.max(0.65, 1 - Math.abs(tiltX) * 0.22), 1)
  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth
  ctx.lineJoin = 'miter'

  ctx.beginPath()
  ctx.moveTo(0, -scale * 1.45)
  ctx.lineTo(scale * 0.14, -scale * 0.32)
  ctx.lineTo(scale * 0.86, -scale * 0.14)
  ctx.lineTo(scale * 0.18, 0)
  ctx.lineTo(scale * 0.12, scale * 1.65)
  ctx.lineTo(0, scale * 1.95)
  ctx.lineTo(-scale * 0.12, scale * 1.65)
  ctx.lineTo(-scale * 0.18, 0)
  ctx.lineTo(-scale * 0.86, -scale * 0.14)
  ctx.lineTo(-scale * 0.14, -scale * 0.32)
  ctx.closePath()
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(0, -scale * 1.2)
  ctx.lineTo(0, scale * 1.65)
  ctx.moveTo(-scale * 0.66, -scale * 0.14)
  ctx.lineTo(scale * 0.66, -scale * 0.14)
  ctx.stroke()
  ctx.restore()
}

const CYBER_RING_FRACS = [0.25, 0.36, 0.45] as const
const CYBER_TENDRIL_DIRS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1]
] as const
const CYBER_CROSSES: readonly (readonly [number, number, number, number])[] = [
  [0.14, 0.22, 0.036, 1.0],
  [0.86, 0.22, 0.036, 1.0],
  [0.24, 0.78, 0.03, 0.75],
  [0.76, 0.78, 0.03, 0.75],
  [0.11, 0.54, 0.025, 1.3],
  [0.89, 0.54, 0.025, 1.3]
] as const
const CYBER_RUNES = ['✦', '☩', 'IDEAL', '✠', 'SIGIL', '✧', 'NOCTIS', '☩'] as const

function drawCybersigilismGothic(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  preview: boolean
): void {
  const cx = w * 0.5
  const cy = h * 0.5
  const minDim = Math.min(w, h)
  const px = ptr.nx * w
  const py = ptr.ny * h
  const dxPtr = (ptr.nx - 0.5) * ptr.active
  const dyPtr = (ptr.ny - 0.5) * ptr.active
  const isLight = palette.mode === 'light'
  const breath = 1 + Math.sin((t * Math.PI * 2) / 14) * 0.024
  const lw = preview ? 0.9 : Math.max(1.1, minDim / 680)

  if (ptr.active > 0.01 && !preview) {
    const glowR = minDim * 0.34
    const glowKey = `cyber-glow:${palette.cacheTag}:${String(Math.round(glowR))}`
    const glow = getCachedGradient(ctx, glowKey, () => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR)
      g.addColorStop(0, rgba(palette.primaryRgb, isLight ? 0.12 : 0.16))
      g.addColorStop(0.55, rgba(palette.secondaryRgb, isLight ? 0.05 : 0.06))
      g.addColorStop(1, rgba(palette.primaryRgb, 0))
      return g
    })
    ctx.save()
    ctx.globalAlpha = ptr.active
    ctx.translate(px, py)
    ctx.fillStyle = glow
    ctx.fillRect(-glowR, -glowR, glowR * 2, glowR * 2)
    ctx.restore()
  }

  for (let idx = 0; idx < CYBER_RING_FRACS.length; idx++) {
    const r = minDim * (CYBER_RING_FRACS[idx] ?? 0.25)
    ctx.save()
    ctx.translate(cx + dxPtr * (idx + 1) * 6, cy + dyPtr * (idx + 1) * 6)
    const dir = idx % 2 === 0 ? 1 : -1
    ctx.rotate(t * dir * (0.045 + idx * 0.015))
    ctx.beginPath()
    if (idx === 2) {
      DASH_2[0] = minDim * 0.018
      DASH_2[1] = minDim * 0.014
      ctx.setLineDash(DASH_2)
      ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.48 : 0.44)
      ctx.lineWidth = lw * 1.15
    } else if (idx === 1) {
      DASH_4[0] = minDim * 0.055
      DASH_4[1] = minDim * 0.012
      DASH_4[2] = minDim * 0.01
      DASH_4[3] = minDim * 0.012
      ctx.setLineDash(DASH_4)
      ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.36 : 0.32)
      ctx.lineWidth = lw * 0.95
    } else {
      ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.54 : 0.5)
      ctx.lineWidth = lw * 1.2
    }
    ctx.arc(0, 0, r * breath, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  for (let i = 0; i < CYBER_TENDRIL_DIRS.length; i++) {
    const pair = CYBER_TENDRIL_DIRS[i]
    if (!pair) continue
    const sx = pair[0]
    const sy = pair[1]
    const flex = Math.sin((t * Math.PI * 2) / 16 + i * 1.2) * minDim * 0.025
    const endX = cx + sx * w * 0.46
    const endY = cy + sy * h * 0.42
    let cp1x = cx + sx * w * 0.16
    let cp1y = cy + sy * h * 0.05 + flex
    let cp2x = cx + sx * w * 0.28
    let cp2y = cy + sy * h * 0.34 - flex

    if (ptr.active > 0.01) {
      const d1 = Math.hypot(px - cp1x, py - cp1y)
      const pull1 = Math.max(0, 1 - d1 / (minDim * 0.55)) * 0.28 * ptr.active
      cp1x += (px - cp1x) * pull1
      cp1y += (py - cp1y) * pull1

      const d2 = Math.hypot(px - cp2x, py - cp2y)
      const pull2 = Math.max(0, 1 - d2 / (minDim * 0.55)) * 0.32 * ptr.active
      cp2x += (px - cp2x) * pull2
      cp2y += (py - cp2y) * pull2
    }

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx + sx * minDim * 0.05, cy + sy * minDim * 0.04)
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY)
    ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.42 : 0.36)
    ctx.lineWidth = lw * 1.4
    ctx.stroke()

    const dashLen = minDim * 0.14
    const gapLen = minDim * 0.46
    DASH_2[0] = dashLen
    DASH_2[1] = gapLen
    ctx.setLineDash(DASH_2)
    ctx.lineDashOffset = -t * minDim * 0.14 - i * minDim * 0.15
    ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.92 : 0.95)
    ctx.lineWidth = lw * 2.0
    ctx.stroke()
    ctx.restore()
  }

  ctx.save()
  for (let sIdx = 0; sIdx < SIDES_PAIR.length; sIdx++) {
    const side = SIDES_PAIR[sIdx] ?? 1
    for (let layer = 0; layer < 3; layer++) {
      const k = 1 + layer * 0.34
      const flex = Math.sin((t * Math.PI * 2) / 12 + layer) * minDim * 0.016
      let tipX = cx + side * minDim * (0.28 + layer * 0.11) * breath
      let tipY = cy + (layer - 1) * minDim * 0.15 * breath + flex
      if (ptr.active > 0.01) {
        const dist = Math.hypot(px - tipX, py - tipY)
        const pull = Math.max(0, 1 - dist / (minDim * 0.52)) * 0.25 * ptr.active
        tipX += (px - tipX) * pull
        tipY += (py - tipY) * pull
      }

      const rootY = cy + (layer - 1) * minDim * 0.045
      ctx.beginPath()
      ctx.moveTo(cx, rootY - minDim * 0.03 * k)
      ctx.quadraticCurveTo(
        cx + side * minDim * 0.13 * k,
        rootY - minDim * 0.12 * k + flex,
        tipX,
        tipY
      )
      ctx.quadraticCurveTo(
        cx + side * minDim * 0.16 * k,
        rootY + minDim * 0.04 * k,
        cx,
        rootY + minDim * 0.05 * k
      )
      ctx.strokeStyle =
        layer === 0
          ? rgba(palette.primaryRgb, isLight ? 0.92 : 0.94)
          : rgba(palette.secondaryRgb, isLight ? 0.65 - layer * 0.1 : 0.68 - layer * 0.12)
      ctx.lineWidth = lw * (1.85 - layer * 0.32)
      ctx.stroke()
    }
  }
  ctx.restore()

  drawGothicCross(
    ctx,
    cx + dxPtr * 10,
    cy + dyPtr * 10,
    minDim * 0.12 * breath,
    dxPtr * 0.9,
    Math.sin(t * 0.45) * 0.02,
    rgba(palette.primaryRgb, isLight ? 0.95 : 0.96),
    lw * 1.5
  )

  for (let idx = 0; idx < CYBER_CROSSES.length; idx++) {
    const def = CYBER_CROSSES[idx]
    if (!def) continue
    const [fx, fy, sc, depth] = def
    const swayX = Math.sin((t * Math.PI * 2) / (11 + idx * 1.7) + idx) * minDim * 0.008
    const swayY = Math.cos((t * Math.PI * 2) / (13 + idx * 1.3) + idx * 0.8) * minDim * 0.012
    const x = w * fx + swayX + dxPtr * 26 * depth
    const y = h * fy + swayY + dyPtr * 22 * depth
    const dist = Math.hypot(px - x, py - y)
    const boost = ptr.active * Math.max(0, 1 - dist / (minDim * 0.35))
    drawGothicCross(
      ctx,
      x,
      y,
      minDim * sc,
      dxPtr * depth * 1.4,
      Math.sin(t * 0.5 + idx) * 0.08,
      rgba(palette.primaryRgb, Math.min(1, (isLight ? 0.58 : 0.56) + boost * 0.42)),
      lw * (1.05 + boost * 0.5)
    )
  }

  if (!preview) {
    const fontSize = Math.max(13, Math.round(minDim * 0.024))
    const runeR = minDim * 0.415
    for (let idx = 0; idx < CYBER_RUNES.length; idx++) {
      const glyph = CYBER_RUNES[idx]
      if (!glyph) continue
      const ang = (idx / CYBER_RUNES.length) * Math.PI * 2 - Math.PI / 2 + t * 0.02
      const rx = cx + Math.cos(ang) * runeR
      const ry = cy + Math.sin(ang) * runeR
      const dist = Math.hypot(px - rx, py - ry)
      const glow = ptr.active * Math.max(0, 1 - dist / (minDim * 0.32))
      const color = rgba(
        glow > 0.2 ? palette.primaryRgb : palette.secondaryRgb,
        Math.min(1, (isLight ? 0.54 : 0.5) + glow * 0.5)
      )
      SHARED_TEXT_OPTS.align = 'center'
      SHARED_TEXT_OPTS.color = color
      SHARED_TEXT_OPTS.lineWidth = lw * (1.25 + glow * 0.45)
      SHARED_TEXT_OPTS.trackingEm = 0.14
      drawVectorPathText(ctx, glyph, rx, ry, fontSize, 'gothic', SHARED_TEXT_OPTS)
    }
  }
}

const ASTRO_RING_FRACS = [0.11, 0.18, 0.26, 0.34, 0.41, 0.47] as const
const ASTRO_ORBITS: readonly {
  readonly rx: number
  readonly ry: number
  readonly baseRot: number
  readonly satSpeed: number
  readonly satOffset: number
  readonly extraSat?: number
}[] = [
  { rx: 0.44, ry: 0.17, baseRot: -0.42, satSpeed: 0.32, satOffset: 0.4, extraSat: Math.PI + 0.4 },
  { rx: 0.39, ry: 0.145, baseRot: 0.55, satSpeed: -0.26, satOffset: 1.9 },
  { rx: 0.31, ry: 0.12, baseRot: 1.32, satSpeed: 0.38, satOffset: 3.1 }
] as const

function drawOrbitalAstrolabe(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  preview: boolean
): void {
  const cx = w * 0.5
  const cy = h * 0.5
  const minDim = Math.min(w, h)
  const dxPtr = (ptr.nx - 0.5) * ptr.active
  const dyPtr = (ptr.ny - 0.5) * ptr.active
  const px = ptr.nx * w
  const py = ptr.ny * h
  const isLight = palette.mode === 'light'
  const lw = preview ? 0.85 : Math.max(1.0, minDim / 720)

  ctx.save()
  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.22 : 0.18)
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(0, cy)
  ctx.lineTo(w, cy)
  ctx.moveTo(cx, 0)
  ctx.lineTo(cx, h)
  ctx.stroke()

  const tickStep = minDim * 0.045
  ctx.beginPath()
  for (let d = tickStep; d < Math.max(w, h) * 0.5; d += tickStep) {
    const tk = Math.round(d / tickStep) % 3 === 0 ? minDim * 0.011 : minDim * 0.005
    ctx.moveTo(cx + d, cy - tk)
    ctx.lineTo(cx + d, cy + tk)
    ctx.moveTo(cx - d, cy - tk)
    ctx.lineTo(cx - d, cy + tk)
    ctx.moveTo(cx - tk, cy + d)
    ctx.lineTo(cx + tk, cy + d)
    ctx.moveTo(cx - tk, cy - d)
    ctx.lineTo(cx + tk, cy - d)
  }
  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.35 : 0.3)
  ctx.stroke()
  ctx.restore()

  const ptrAngle = Math.atan2(py - cy, px - cx)
  for (let idx = 0; idx < ASTRO_RING_FRACS.length; idx++) {
    const frac = ASTRO_RING_FRACS[idx] ?? 0.26
    const r = minDim * frac
    const ringCx = cx + dxPtr * (idx - 2) * 3
    const ringCy = cy + dyPtr * (idx - 2) * 3
    if (idx === 0 || idx === 3) {
      ctx.beginPath()
      ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.62 : 0.6)
      ctx.lineWidth = lw * (idx === 3 ? 1.4 : 1.0)
      ctx.arc(ringCx, ringCy, r, 0, Math.PI * 2)
      ctx.stroke()
      continue
    }
    const speed = (idx % 2 === 0 ? 1 : -1) * (0.045 - idx * 0.004)
    const rot = t * speed + (idx === 4 ? ptrAngle * 0.14 * ptr.active : 0)
    ctx.save()
    ctx.translate(ringCx, ringCy)
    ctx.rotate(rot)
    ctx.beginPath()
    if (idx === 1 || idx === 4) {
      DASH_2[0] = minDim * 0.01
      DASH_2[1] = minDim * 0.01
      ctx.setLineDash(DASH_2)
    } else if (idx === 5) {
      DASH_2[0] = minDim * 0.06
      DASH_2[1] = minDim * 0.018
      ctx.setLineDash(DASH_2)
    }
    ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.4 : 0.36)
    ctx.lineWidth = lw
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()

    if (idx === 2 || idx === 4) {
      ctx.setLineDash(EMPTY_DASH)
      const ticks = idx === 4 ? 72 : 36
      ctx.beginPath()
      for (let k = 0; k < ticks; k++) {
        const a = (k / ticks) * Math.PI * 2
        const major = k % 6 === 0
        const len = major ? minDim * 0.016 : minDim * 0.007
        const cosA = Math.cos(a)
        const sinA = Math.sin(a)
        ctx.moveTo(cosA * r, sinA * r)
        ctx.lineTo(cosA * (r + len), sinA * (r + len))
      }
      ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.5 : 0.44)
      ctx.lineWidth = lw * 0.85
      ctx.stroke()
    }
    ctx.restore()
  }

  let closestOrbitIdx = -1
  let closestOrbitDist = Number.POSITIVE_INFINITY
  for (let idx = 0; idx < ASTRO_ORBITS.length; idx++) {
    const orb = ASTRO_ORBITS[idx]
    if (!orb) continue
    const rx = minDim * orb.rx
    const tiltFactor = 1 + (dxPtr * Math.cos(orb.baseRot) + dyPtr * Math.sin(orb.baseRot)) * 0.55
    const ry = Math.max(minDim * 0.05, minDim * orb.ry * tiltFactor)
    const rot = orb.baseRot + dxPtr * 0.38 * (idx === 1 ? -1 : 1) + dyPtr * 0.24
    ASTRO_RX[idx] = rx
    ASTRO_RY[idx] = ry
    ASTRO_ROT[idx] = rot
    if (ptr.active > 0.08) {
      const relX = px - cx
      const relY = py - cy
      const cosR = Math.cos(-rot)
      const sinR = Math.sin(-rot)
      const lx = relX * cosR - relY * sinR
      const ly = relX * sinR + relY * cosR
      const normR = Math.hypot(lx / rx, ly / ry)
      const approxDist = Math.abs(normR - 1) * Math.min(rx, ry)
      if (approxDist < closestOrbitDist) {
        closestOrbitDist = approxDist
        closestOrbitIdx = idx
      }
    }
  }

  const satHaloR = minDim * 0.032
  const satHaloKey = `astro-sat:${palette.cacheTag}:${String(Math.round(satHaloR))}`
  const satHalo = getCachedGradient(ctx, satHaloKey, () => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, satHaloR)
    g.addColorStop(0, rgba(palette.primaryRgb, isLight ? 0.55 : 0.68))
    g.addColorStop(1, rgba(palette.primaryRgb, 0))
    return g
  })

  for (let idx = 0; idx < ASTRO_ORBITS.length; idx++) {
    const orb = ASTRO_ORBITS[idx]
    if (!orb) continue
    const rx = ASTRO_RX[idx] ?? 1
    const ry = ASTRO_RY[idx] ?? 1
    const rot = ASTRO_ROT[idx] ?? 0
    const locked = ptr.active > 0.12 && idx === closestOrbitIdx && closestOrbitDist < minDim * 0.12
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.strokeStyle = locked
      ? rgba(palette.primaryRgb, 0.96)
      : rgba(idx === 0 ? palette.primaryRgb : palette.secondaryRgb, isLight ? 0.62 : 0.6)
    ctx.lineWidth = lw * (locked ? 2.2 : 1.25)
    ctx.stroke()

    const satCount = orb.extraSat !== undefined ? 2 : 1
    const satRingStroke = rgba(palette.secondaryRgb, 0.85)
    const satRingR = minDim * 0.011
    const satCoreR = minDim * 0.0052
    for (let sIdx = 0; sIdx < satCount; sIdx++) {
      const ang = t * orb.satSpeed + (sIdx === 0 ? orb.satOffset : (orb.extraSat ?? orb.satOffset))
      const sx = Math.cos(ang) * rx
      const sy = Math.sin(ang) * ry
      ctx.translate(sx, sy)
      ctx.fillStyle = satHalo
      ctx.beginPath()
      ctx.arc(0, 0, satHaloR, 0, Math.PI * 2)
      ctx.fill()
      ctx.translate(-sx, -sy)

      ctx.beginPath()
      ctx.arc(sx, sy, satRingR, 0, Math.PI * 2)
      ctx.strokeStyle = satRingStroke
      ctx.lineWidth = lw
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(sx, sy, satCoreR, 0, Math.PI * 2)
      ctx.fillStyle = palette.primary
      ctx.fill()
    }
    ctx.restore()
  }

  if (ptr.active > 0.02 && !preview) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(ptrAngle)
    ctx.beginPath()
    ctx.moveTo(minDim * 0.14, 0)
    ctx.lineTo(minDim * 0.48, 0)
    ctx.strokeStyle = rgba(palette.primaryRgb, 0.42 * ptr.active)
    ctx.lineWidth = lw
    ctx.setLineDash(ASTRO_RING_DASH)
    ctx.stroke()
    ctx.setLineDash(EMPTY_DASH)
    const vr = minDim * 0.47
    ctx.beginPath()
    ctx.moveTo(vr + minDim * 0.014, 0)
    ctx.lineTo(vr + minDim * 0.03, -minDim * 0.009)
    ctx.lineTo(vr + minDim * 0.03, minDim * 0.009)
    ctx.closePath()
    ctx.fillStyle = rgba(palette.primaryRgb, 0.9 * ptr.active)
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(t * 0.08 + dxPtr * 0.25)
  const starR = minDim * 0.072
  const innerR = minDim * 0.014
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const rad = i % 2 === 0 ? starR : innerR
    const x = Math.cos(a) * rad
    const y = Math.sin(a) * rad
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = rgba(palette.primaryRgb, isLight ? 0.18 : 0.2)
  ctx.fill()
  ctx.strokeStyle = palette.primary
  ctx.lineWidth = lw * 1.4
  ctx.stroke()
  ctx.restore()

  if (!preview) {
    const az = (((t * 14 + ptr.nx * 180) % 360) + 360) % 360
    const alt = 18 + Math.sin(t * 0.35) * 14 + (0.5 - ptr.ny) * 38 * ptr.active
    const fz = Math.max(10, Math.round(minDim * 0.0135))
    const hudColor = rgba(palette.secondaryRgb, isLight ? 0.52 : 0.5)
    const hudXRight = cx + minDim * 0.195
    const hudYTop = cy - minDim * 0.195
    SHARED_TEXT_OPTS.color = hudColor
    SHARED_TEXT_OPTS.lineWidth = lw * 1.1
    SHARED_TEXT_OPTS.trackingEm = 0.14
    SHARED_TEXT_OPTS.align = 'left'
    drawVectorPathText(
      ctx,
      `AZ  ${az.toFixed(1).padStart(5, '0')}°`,
      hudXRight,
      hudYTop,
      fz,
      'hud',
      SHARED_TEXT_OPTS
    )
    drawVectorPathText(
      ctx,
      `ALT ${alt >= 0 ? '+' : ''}${alt.toFixed(1)}°`,
      hudXRight,
      hudYTop + fz * 1.5,
      fz,
      'hud',
      SHARED_TEXT_OPTS
    )
    SHARED_TEXT_OPTS.align = 'right'
    drawVectorPathText(
      ctx,
      `ORB LOCK 0${String(closestOrbitIdx >= 0 ? closestOrbitIdx + 1 : 1)}`,
      cx - minDim * 0.195,
      cy + minDim * 0.21,
      fz,
      'hud',
      SHARED_TEXT_OPTS
    )
  }
}

const SEC_BUCKET_ALPHAS = [0.12, 0.24, 0.36, 0.48] as const
const PRI_BUCKET_ALPHAS = [0.45, 0.68, 0.92] as const

function drawNeuralConstellation(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  preview: boolean
): void {
  const minDim = Math.min(w, h)
  const diag = Math.hypot(w, h)
  const px = ptr.nx * w
  const py = ptr.ny * h
  const isLight = palette.mode === 'light'
  const lw = preview ? 0.75 : Math.max(0.95, minDim / 780)
  const pullRadius = minDim * 0.32
  const pullRadiusSq = pullRadius * pullRadius
  const maxLinkDist = diag * (preview ? 0.24 : 0.21)
  const maxLinkDistSq = maxLinkDist * maxLinkDist
  const triMaxLinkDistSq = maxLinkDist * 0.92 * (maxLinkDist * 0.92)

  for (let i = 0; i < NEURAL_COUNT; i++) {
    const n = NEURAL_NODES[i]
    if (!n) continue
    let x = (n.bx + Math.sin(t * n.freqX + n.phase) * n.ax) * w
    let y = (n.by + Math.cos(t * n.freqY + n.phase * 1.3) * n.ay) * h
    if (n.edgeAnchor) {
      x = Math.max(w * 0.008, Math.min(w * 0.992, x))
      y = Math.max(h * 0.01, Math.min(h * 0.99, y))
    }
    let boost = 0
    if (ptr.active > 0.01) {
      const dx = px - x
      const dy = py - y
      const distSq = dx * dx + dy * dy
      if (distSq < pullRadiusSq) {
        const dist = Math.sqrt(distSq)
        const factor = (1 - dist / pullRadius) * ptr.active
        boost = factor
        const strength = n.edgeAnchor ? 0.1 : 0.26
        x += dx * factor * strength
        y += dy * factor * strength
      }
    }
    NEURAL_PX[i] = x
    NEURAL_PY[i] = y
    NEURAL_PR[i] = (preview ? n.radius * 0.55 : n.radius) * (1 + boost * 0.45)
    NEURAL_BOOST[i] = boost
  }

  NEURAL_ADJ.fill(0)
  let edgeCount = 0
  for (let i = 0; i < NEURAL_COUNT; i++) {
    const x1 = NEURAL_PX[i] ?? 0
    const y1 = NEURAL_PY[i] ?? 0
    const b1 = NEURAL_BOOST[i] ?? 0
    for (let j = i + 1; j < NEURAL_COUNT; j++) {
      const x2 = NEURAL_PX[j] ?? 0
      const y2 = NEURAL_PY[j] ?? 0
      const dx = x1 - x2
      const dy = y1 - y2
      const dSq = dx * dx + dy * dy
      if (dSq <= maxLinkDistSq) {
        const d = Math.sqrt(dSq)
        NEURAL_ADJ[i * NEURAL_COUNT + j] = 1
        NEURAL_EDGE_A[edgeCount] = i
        NEURAL_EDGE_B[edgeCount] = j
        NEURAL_EDGE_ALPHA[edgeCount] = 1 - d / maxLinkDist
        NEURAL_EDGE_BOOST[edgeCount] = Math.max(b1, NEURAL_BOOST[j] ?? 0)
        edgeCount += 1
      }
    }
  }

  ctx.save()
  let triCount = 0
  for (let i = 0; i < NEURAL_COUNT && triCount < 42; i++) {
    const rowOff = i * NEURAL_COUNT
    const bi = NEURAL_BOOST[i] ?? 0
    for (let j = i + 1; j < NEURAL_COUNT && triCount < 42; j++) {
      if (NEURAL_ADJ[rowOff + j] === 0) continue
      const xj = NEURAL_PX[j] ?? 0
      const yj = NEURAL_PY[j] ?? 0
      const bj = NEURAL_BOOST[j] ?? 0
      for (let k = j + 1; k < NEURAL_COUNT && triCount < 42; k++) {
        if (NEURAL_ADJ[rowOff + k] === 0) continue
        const xk = NEURAL_PX[k] ?? 0
        const yk = NEURAL_PY[k] ?? 0
        const dxk = xj - xk
        const dyk = yj - yk
        if (dxk * dxk + dyk * dyk <= triMaxLinkDistSq) {
          const boost = Math.max(bi, bj, NEURAL_BOOST[k] ?? 0)
          const pulse = 0.5 + 0.5 * Math.sin(t * 0.45 + i * 0.7 + j * 0.3)
          NEURAL_TRI_IDX[triCount * 3] = i
          NEURAL_TRI_IDX[triCount * 3 + 1] = j
          NEURAL_TRI_IDX[triCount * 3 + 2] = k
          NEURAL_TRI_BUCKET[triCount] = boost > 0.15 ? 2 : pulse > 0.5 ? 1 : 0
          triCount += 1
        }
      }
    }
  }
  const triBucketAlphas = [
    isLight ? 0.018 : 0.024,
    isLight ? 0.032 : 0.042,
    isLight ? 0.085 : 0.115
  ] as const
  for (let tb = 0; tb < 3; tb++) {
    let hasAny = false
    ctx.beginPath()
    for (let tr = 0; tr < triCount; tr++) {
      if (NEURAL_TRI_BUCKET[tr] !== tb) continue
      const i = NEURAL_TRI_IDX[tr * 3] ?? 0
      const j = NEURAL_TRI_IDX[tr * 3 + 1] ?? 0
      const k = NEURAL_TRI_IDX[tr * 3 + 2] ?? 0
      ctx.moveTo(NEURAL_PX[i] ?? 0, NEURAL_PY[i] ?? 0)
      ctx.lineTo(NEURAL_PX[j] ?? 0, NEURAL_PY[j] ?? 0)
      ctx.lineTo(NEURAL_PX[k] ?? 0, NEURAL_PY[k] ?? 0)
      ctx.closePath()
      hasAny = true
    }
    if (hasAny) {
      ctx.fillStyle = rgba(
        tb === 2 ? palette.primaryRgb : palette.secondaryRgb,
        triBucketAlphas[tb] ?? 0.03
      )
      ctx.fill()
    }
  }
  ctx.restore()

  ctx.save()
  for (let eIdx = 0; eIdx < edgeCount; eIdx++) {
    const edgeAlpha = NEURAL_EDGE_ALPHA[eIdx] ?? 0
    const edgeBoost = NEURAL_EDGE_BOOST[eIdx] ?? 0
    const strokeAlpha = Math.min(1, edgeAlpha * (isLight ? 0.48 : 0.44) + edgeBoost * 0.5)
    if (edgeBoost > 0.2) {
      NEURAL_EDGE_BUCKET[eIdx] = 4 + Math.min(2, Math.max(0, Math.floor(((strokeAlpha - 0.3) / 0.7) * 3)))
    } else {
      NEURAL_EDGE_BUCKET[eIdx] = Math.min(3, Math.max(0, Math.floor((strokeAlpha / 0.5) * 4)))
    }
  }

  ctx.lineWidth = lw * 0.95
  for (let b = 0; b < 4; b++) {
    let hasEdge = false
    ctx.beginPath()
    for (let eIdx = 0; eIdx < edgeCount; eIdx++) {
      if (NEURAL_EDGE_BUCKET[eIdx] !== b) continue
      const i = NEURAL_EDGE_A[eIdx] ?? 0
      const j = NEURAL_EDGE_B[eIdx] ?? 0
      ctx.moveTo(NEURAL_PX[i] ?? 0, NEURAL_PY[i] ?? 0)
      ctx.lineTo(NEURAL_PX[j] ?? 0, NEURAL_PY[j] ?? 0)
      hasEdge = true
    }
    if (hasEdge) {
      ctx.strokeStyle = rgba(palette.secondaryRgb, SEC_BUCKET_ALPHAS[b] ?? 0.24)
      ctx.stroke()
    }
  }

  ctx.lineWidth = lw * 1.45
  for (let b = 0; b < 3; b++) {
    const targetBucket = 4 + b
    let hasEdge = false
    ctx.beginPath()
    for (let eIdx = 0; eIdx < edgeCount; eIdx++) {
      if (NEURAL_EDGE_BUCKET[eIdx] !== targetBucket) continue
      const i = NEURAL_EDGE_A[eIdx] ?? 0
      const j = NEURAL_EDGE_B[eIdx] ?? 0
      ctx.moveTo(NEURAL_PX[i] ?? 0, NEURAL_PY[i] ?? 0)
      ctx.lineTo(NEURAL_PX[j] ?? 0, NEURAL_PY[j] ?? 0)
      hasEdge = true
    }
    if (hasEdge) {
      ctx.strokeStyle = rgba(palette.primaryRgb, PRI_BUCKET_ALPHAS[b] ?? 0.68)
      ctx.stroke()
    }
  }

  if (!preview) {
    let hasImpulse = false
    const impR = lw * 2.1
    ctx.beginPath()
    for (let eIdx = 0; eIdx < edgeCount; eIdx += 5) {
      const edgeAlpha = NEURAL_EDGE_ALPHA[eIdx] ?? 0
      if (edgeAlpha <= 0.28) continue
      const i = NEURAL_EDGE_A[eIdx] ?? 0
      const j = NEURAL_EDGE_B[eIdx] ?? 0
      const x1 = NEURAL_PX[i] ?? 0
      const y1 = NEURAL_PY[i] ?? 0
      const x2 = NEURAL_PX[j] ?? 0
      const y2 = NEURAL_PY[j] ?? 0
      const prog = (((t * 0.22 + eIdx * 0.37) % 1) + 1) % 1
      const ix = x1 + (x2 - x1) * prog
      const iy = y1 + (y2 - y1) * prog
      ctx.moveTo(ix + impR, iy)
      ctx.arc(ix, iy, impR, 0, Math.PI * 2)
      hasImpulse = true
    }
    if (hasImpulse) {
      ctx.fillStyle = rgba(palette.primaryRgb, 0.88)
      ctx.fill()
    }
  }

  if (ptr.active > 0.03 && !preview) {
    ctx.lineWidth = lw * 1.25
    for (let i = 0; i < NEURAL_COUNT; i++) {
      const nx = NEURAL_PX[i] ?? 0
      const ny = NEURAL_PY[i] ?? 0
      const dx = px - nx
      const dy = py - ny
      const dSq = dx * dx + dy * dy
      if (dSq < pullRadiusSq) {
        const d = Math.sqrt(dSq)
        const rayAlpha = (1 - d / pullRadius) * ptr.active * 0.72
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(nx, ny)
        ctx.strokeStyle = rgba(palette.primaryRgb, rayAlpha)
        ctx.stroke()
      }
    }
  }

  // Батчинг ореолов и ядер узлов (3 прохода вместо 70+)
  ctx.beginPath()
  let hasRings = false
  for (let i = 0; i < NEURAL_COUNT; i++) {
    const nb = NEURAL_BOOST[i] ?? 0
    if (nb > 0.1 || i % 4 === 0) {
      const nx = NEURAL_PX[i] ?? 0
      const ny = NEURAL_PY[i] ?? 0
      const rr = (NEURAL_PR[i] ?? 2) * 2.15
      ctx.moveTo(nx + rr, ny)
      ctx.arc(nx, ny, rr, 0, Math.PI * 2)
      hasRings = true
    }
  }
  if (hasRings) {
    ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.38 : 0.42)
    ctx.lineWidth = lw * 0.9
    ctx.stroke()
  }

  ctx.beginPath()
  for (let i = 0; i < NEURAL_COUNT; i++) {
    const nb = NEURAL_BOOST[i] ?? 0
    if (nb > 0.15 || i % 3 === 0) continue
    const nx = NEURAL_PX[i] ?? 0
    const ny = NEURAL_PY[i] ?? 0
    const nr = NEURAL_PR[i] ?? 2
    ctx.moveTo(nx + nr, ny)
    ctx.arc(nx, ny, nr, 0, Math.PI * 2)
  }
  ctx.fillStyle = rgba(palette.secondaryRgb, isLight ? 0.78 : 0.82)
  ctx.fill()

  ctx.beginPath()
  for (let i = 0; i < NEURAL_COUNT; i++) {
    const nb = NEURAL_BOOST[i] ?? 0
    if (!(nb > 0.15 || i % 3 === 0)) continue
    const nx = NEURAL_PX[i] ?? 0
    const ny = NEURAL_PY[i] ?? 0
    const nr = NEURAL_PR[i] ?? 2
    ctx.moveTo(nx + nr, ny)
    ctx.arc(nx, ny, nr, 0, Math.PI * 2)
  }
  ctx.fillStyle = rgba(palette.primaryRgb, isLight ? 0.86 : 0.9)
  ctx.fill()
  ctx.restore()
}

function drawNeoTokyoSumiE(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  preview: boolean
): void {
  const cx = w * 0.5
  const cy = h * 0.48
  const minDim = Math.min(w, h)
  const dxPtr = (ptr.nx - 0.5) * ptr.active
  const dyPtr = (ptr.ny - 0.5) * ptr.active
  const px = ptr.nx * w
  const py = ptr.ny * h
  const isLight = palette.mode === 'light'
  const lw = preview ? 0.9 : Math.max(1.15, minDim / 640)

  const moonX = cx - dxPtr * 18
  const moonY = cy - minDim * 0.08 - dyPtr * 14
  const moonR = minDim * 0.255
  ctx.save()
  ctx.translate(moonX, moonY)
  const moonGradKey = `tokyo-moon:${palette.cacheTag}:${String(Math.round(moonR))}`
  const moonGrad = getCachedGradient(ctx, moonGradKey, () => {
    const g = ctx.createRadialGradient(-moonR * 0.2, -moonR * 0.2, moonR * 0.1, 0, 0, moonR)
    g.addColorStop(0, rgba(palette.primaryRgb, isLight ? 0.22 : 0.2))
    g.addColorStop(0.75, rgba(palette.secondaryRgb, isLight ? 0.1 : 0.08))
    g.addColorStop(1, rgba(palette.primaryRgb, 0.02))
    return g
  })
  ctx.fillStyle = moonGrad
  ctx.beginPath()
  ctx.arc(0, 0, moonR, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(0, 0, moonR, 0, Math.PI * 2)
  ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.55 : 0.52)
  ctx.lineWidth = lw * 1.3
  ctx.stroke()

  ctx.rotate(t * 0.055)
  ctx.beginPath()
  DASH_2[0] = minDim * 0.016
  DASH_2[1] = minDim * 0.014
  ctx.setLineDash(DASH_2)
  ctx.arc(0, 0, moonR * 0.87, 0, Math.PI * 2)
  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.55 : 0.5)
  ctx.lineWidth = lw * 1.05
  ctx.stroke()
  ctx.restore()

  const tx = cx + dxPtr * 12
  const ty = cy + minDim * 0.03 + dyPtr * 8
  const gateW = minDim * 0.44
  const gateH = minDim * 0.42
  ctx.save()
  ctx.strokeStyle = palette.primary
  ctx.fillStyle = rgba(palette.primaryRgb, isLight ? 0.92 : 0.94)
  ctx.lineWidth = lw * 2.0
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.beginPath()
  ctx.moveTo(tx - gateW * 0.62, ty - gateH * 0.46)
  ctx.quadraticCurveTo(tx, ty - gateH * 0.34, tx + gateW * 0.62, ty - gateH * 0.46)
  ctx.lineTo(tx + gateW * 0.56, ty - gateH * 0.37)
  ctx.quadraticCurveTo(tx, ty - gateH * 0.27, tx - gateW * 0.56, ty - gateH * 0.37)
  ctx.closePath()
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(tx - gateW * 0.48, ty - gateH * 0.31)
  ctx.lineTo(tx + gateW * 0.48, ty - gateH * 0.31)
  ctx.strokeStyle = rgba(palette.secondaryRgb, 0.82)
  ctx.lineWidth = lw * 2.4
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(tx - gateW * 0.44, ty - gateH * 0.16)
  ctx.lineTo(tx + gateW * 0.44, ty - gateH * 0.16)
  ctx.strokeStyle = palette.primary
  ctx.lineWidth = lw * 3.2
  ctx.stroke()

  ctx.fillStyle = rgba(palette.secondaryRgb, isLight ? 0.85 : 0.88)
  ctx.fillRect(tx - gateW * 0.038, ty - gateH * 0.3, gateW * 0.076, gateH * 0.13)

  for (let sIdx = 0; sIdx < SIDES_PAIR.length; sIdx++) {
    const side = SIDES_PAIR[sIdx] ?? 1
    ctx.beginPath()
    ctx.moveTo(tx + side * gateW * 0.27, ty - gateH * 0.32)
    ctx.lineTo(tx + side * gateW * 0.3, ty + gateH * 0.46)
    ctx.strokeStyle = palette.primary
    ctx.lineWidth = lw * 4.4
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(tx + side * gateW * 0.24, ty + gateH * 0.45)
    ctx.lineTo(tx + side * gateW * 0.36, ty + gateH * 0.45)
    ctx.lineWidth = lw * 2.8
    ctx.stroke()
  }
  ctx.restore()

  if (!preview) {
    const colX = cx + minDim * 0.36 + dxPtr * 18
    const colY = cy - minDim * 0.22 + dyPtr * 12
    const charSize = Math.max(18, Math.round(minDim * 0.038))
    const sealSize = charSize * 0.96
    const sealRelY = 4 * charSize * 1.28 + sealSize * 0.32
    const cjkStroke = rgba(palette.secondaryRgb, isLight ? 0.78 : 0.76)
    const stampKey = `path2d:${String(charSize)}:${cjkStroke}:${palette.primary}:${lw.toFixed(2)}`
    const padX = Math.ceil(charSize * 1.1)
    const padY = Math.ceil(charSize * 0.9)
    const stampW = padX * 2
    const stampH = Math.ceil(padY + sealRelY + sealSize * 0.8 + 8)
    const chars = ['東', '京', '靜', '寂'] as const

    const paintStamp = (target: WallpaperDrawContext, ox: number, oy: number): void => {
      for (let idx = 0; idx < chars.length; idx++) {
        const ch = chars[idx]
        if (!ch) continue
        drawVectorPathText(target, ch, ox, oy + idx * charSize * 1.28, charSize, 'kanji', {
          align: 'center',
          color: cjkStroke,
          lineWidth: Math.max(1.4, lw * 1.65),
          trackingEm: 0
        })
      }
      const sy = oy + sealRelY
      target.save()
      target.strokeStyle = palette.primary
      target.lineWidth = Math.max(1.3, lw * 1.45)
      target.strokeRect(ox - sealSize * 0.5, sy - sealSize * 0.5, sealSize, sealSize)
      target.restore()
      drawVectorPathText(target, '零', ox, sy, sealSize * 0.72, 'kanji', {
        align: 'center',
        color: palette.primary,
        lineWidth: Math.max(1.25, lw * 1.45),
        trackingEm: 0
      })
    }

    if (typeof document !== 'undefined') {
      neoTokyoStampCanvas ??= document.createElement('canvas')
      if (
        neoTokyoStampKey !== stampKey ||
        neoTokyoStampCanvas.width !== stampW ||
        neoTokyoStampCanvas.height !== stampH
      ) {
        neoTokyoStampCanvas.width = stampW
        neoTokyoStampCanvas.height = stampH
        const sctx = neoTokyoStampCanvas.getContext('2d')
        if (sctx) {
          sctx.clearRect(0, 0, stampW, stampH)
          paintStamp(sctx, padX, padY)
        }
        neoTokyoStampKey = stampKey
      }
      ctx.drawImage(neoTokyoStampCanvas, colX - padX, colY - padY)
    } else {
      paintStamp(ctx, colX, colY)
    }
  }

  const waveLayers = 5
  const baseWaveY = h * 0.76
  for (let layer = 0; layer < waveLayers; layer++) {
    const depth = (layer + 1) / waveLayers
    const yOff = baseWaveY + layer * (h * 0.052) + dyPtr * 16 * depth
    const radius = minDim * (0.075 + layer * 0.008)
    const speed = (layer % 2 === 0 ? 1 : -1) * (14 + layer * 5)
    const shift = (((t * speed + dxPtr * 36 * depth) % (radius * 2)) + radius * 2) % (radius * 2)

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(-radius * 2, h + 10)
    for (let x = -radius * 2 + shift; x <= w + radius * 2; x += radius * 2) {
      ctx.arc(x, yOff, radius, Math.PI, 0, false)
    }
    ctx.lineTo(w + radius * 2, h + 10)
    ctx.closePath()
    ctx.fillStyle = isLight ? '#F5F5F5' : '#080808'
    ctx.fill()

    for (let ring = 0; ring < 3; ring++) {
      const rr = radius * (1 - ring * 0.28)
      ctx.beginPath()
      for (let x = -radius * 2 + shift; x <= w + radius * 2; x += radius * 2) {
        ctx.moveTo(x - rr, yOff)
        ctx.arc(x, yOff, rr, Math.PI, 0, false)
      }
      ctx.strokeStyle =
        ring === 0
          ? rgba(palette.primaryRgb, (isLight ? 0.56 : 0.52) + depth * 0.35)
          : rgba(palette.secondaryRgb, (isLight ? 0.34 : 0.3) + depth * 0.22)
      ctx.lineWidth = lw * (ring === 0 ? 1.45 : 0.95)
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.save()
  const windRadius = minDim * 0.3
  for (let i = 0; i < SUMI_PETALS.length; i++) {
    const p = SUMI_PETALS[i]
    if (!p) continue
    let nx = (p.x0 + t * p.speedX + Math.sin(t * 0.7 + p.phase) * 0.025) % 1.12
    let ny = (p.y0 + t * p.speedY) % 1.12
    if (nx < 0) nx += 1.12
    if (ny < 0) ny += 1.12
    let x = (nx - 0.06) * w + dxPtr * 22 * p.depth
    let y = (ny - 0.06) * h + dyPtr * 18 * p.depth

    if (ptr.active > 0.02 && !preview) {
      const dx = x - px
      const dy = y - py
      const d = Math.hypot(dx, dy)
      if (d > 1 && d < windRadius) {
        const force = (1 - d / windRadius) * ptr.active
        x += (dx / d) * force * minDim * 0.08 + ptr.vx * force * minDim * 0.45
        y += (dy / d) * force * minDim * 0.08 + ptr.vy * force * minDim * 0.45
      }
    }

    const sz = preview ? p.size * 0.45 : p.size * (minDim / 900)
    const rot = p.phase + t * p.rotSpeed
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.moveTo(0, -sz)
    ctx.bezierCurveTo(sz * 0.85, -sz * 0.4, sz * 0.65, sz * 0.65, 0, sz)
    ctx.bezierCurveTo(-sz * 0.65, sz * 0.65, -sz * 0.85, -sz * 0.4, 0, -sz)
    ctx.fillStyle = rgba(i % 2 === 0 ? palette.primaryRgb : palette.secondaryRgb, isLight ? 0.68 : 0.72)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

function drawPolygon(
  ctx: WallpaperDrawContext,
  sides: number,
  radius: number,
  rotOffset: number
): void {
  ctx.beginPath()
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i / sides) * Math.PI * 2
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function drawSacredAlchemyMandala(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  preview: boolean
): void {
  const cx = w * 0.5
  const cy = h * 0.5
  const minDim = Math.min(w, h)
  const px = ptr.nx * w
  const py = ptr.ny * h
  const isLight = palette.mode === 'light'
  const lw = preview ? 0.85 : Math.max(1.05, minDim / 700)

  const distNorm = Math.min(1, Math.hypot(ptr.nx - 0.5, ptr.ny - 0.5) * 1.8)
  const bloom = 1 + ptr.active * (0.045 + (1 - distNorm) * 0.045)
  const pulse = 1 + Math.sin((t * Math.PI * 2) / 14) * 0.02
  const ptrAngle = Math.atan2(py - cy, px - cx)

  if (!preview) {
    const pillarX = minDim * 0.66
    for (let sIdx = 0; sIdx < SIDES_PAIR.length; sIdx++) {
      const side = SIDES_PAIR[sIdx] ?? 1
      const x = cx + side * pillarX
      if (x < 24 || x > w - 24) continue
      ctx.save()
      ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.36 : 0.34)
      ctx.lineWidth = lw * 1.2
      ctx.beginPath()
      ctx.moveTo(x, h * 0.14)
      ctx.lineTo(x, h * 0.86)
      ctx.moveTo(x - minDim * 0.018, h * 0.18)
      ctx.lineTo(x + minDim * 0.018, h * 0.18)
      ctx.moveTo(x - minDim * 0.018, h * 0.82)
      ctx.lineTo(x + minDim * 0.018, h * 0.82)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(x, cy - minDim * 0.03)
      ctx.lineTo(x + minDim * 0.016, cy)
      ctx.lineTo(x, cy + minDim * 0.03)
      ctx.lineTo(x - minDim * 0.016, cy)
      ctx.closePath()
      ctx.strokeStyle = rgba(palette.primaryRgb, 0.72)
      ctx.stroke()
      ctx.restore()
    }
  }

  const outerR = minDim * 0.43 * bloom
  ctx.save()
  ctx.translate(cx, cy)

  ctx.beginPath()
  ctx.arc(0, 0, outerR, 0, Math.PI * 2)
  ctx.strokeStyle = rgba(palette.primaryRgb, 0.68)
  ctx.lineWidth = lw * 1.45
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, 0, outerR * 0.92, 0, Math.PI * 2)
  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.45 : 0.42)
  ctx.lineWidth = lw
  ctx.stroke()

  ctx.save()
  ctx.rotate(-t * 0.04)
  ctx.beginPath()
  DASH_2[0] = minDim * 0.012
  DASH_2[1] = minDim * 0.011
  ctx.setLineDash(DASH_2)
  ctx.arc(0, 0, outerR * 0.84, 0, Math.PI * 2)
  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.56 : 0.52)
  ctx.lineWidth = lw * 1.15
  ctx.stroke()
  ctx.restore()

  ctx.save()
  const compassRot = t * 0.03 + ptrAngle * 0.35 * ptr.active
  ctx.rotate(compassRot)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const major = i % 3 === 0
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * minDim * 0.09, Math.sin(a) * minDim * 0.09)
    ctx.lineTo(
      Math.cos(a) * outerR * (major ? 0.92 : 0.76),
      Math.sin(a) * outerR * (major ? 0.92 : 0.76)
    )
    ctx.strokeStyle = major
      ? rgba(palette.primaryRgb, isLight ? 0.65 : 0.64)
      : rgba(palette.secondaryRgb, isLight ? 0.35 : 0.32)
    ctx.lineWidth = lw * (major ? 1.35 : 0.9)
    ctx.stroke()
  }
  ctx.restore()

  const octR = minDim * 0.335 * (1 + (bloom - 1) * 1.2)
  ctx.save()
  ctx.rotate(t * 0.048)
  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.62 : 0.6)
  ctx.lineWidth = lw * 1.2
  drawPolygon(ctx, 4, octR, Math.PI / 4)
  ctx.stroke()
  drawPolygon(ctx, 4, octR, 0)
  ctx.stroke()
  ctx.restore()

  const hexR = minDim * 0.285 * (1 + (bloom - 1) * 1.45)
  ctx.save()
  ctx.rotate(-t * 0.062)
  ctx.strokeStyle = rgba(palette.primaryRgb, isLight ? 0.88 : 0.9)
  ctx.lineWidth = lw * 1.5
  drawPolygon(ctx, 3, hexR, -Math.PI / 2)
  ctx.stroke()
  drawPolygon(ctx, 3, hexR, Math.PI / 2)
  ctx.stroke()

  ctx.strokeStyle = rgba(palette.secondaryRgb, isLight ? 0.58 : 0.54)
  ctx.lineWidth = lw * 1.05
  drawPolygon(ctx, 6, hexR * 0.577, 0)
  ctx.stroke()
  ctx.restore()

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t * 0.032
    const mx = Math.cos(a) * outerR * 0.96
    const my = Math.sin(a) * outerR * 0.96
    const mr = minDim * 0.026
    ctx.beginPath()
    ctx.arc(mx, my, mr, 0, Math.PI * 2)
    ctx.fillStyle = palette.bgStart
    ctx.fill()
    ctx.strokeStyle = palette.primary
    ctx.lineWidth = lw * 1.25
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(mx, my, mr * 0.42, 0, Math.PI * 2)
    ctx.fillStyle = rgba(palette.secondaryRgb, 0.82)
    ctx.fill()
  }

  const coreR = minDim * 0.088 * pulse
  const coreGlowR = minDim * 0.088 * 1.8
  const coreGlowKey = `alchemy-core:${palette.cacheTag}:${String(Math.round(coreGlowR))}`
  const coreGlow = getCachedGradient(ctx, coreGlowKey, () => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, coreGlowR)
    g.addColorStop(0, rgba(palette.primaryRgb, isLight ? 0.25 : 0.3))
    g.addColorStop(1, rgba(palette.primaryRgb, 0))
    return g
  })
  ctx.fillStyle = coreGlow
  ctx.beginPath()
  ctx.arc(0, 0, coreR * 1.8, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(0, 0, coreR, 0, Math.PI * 2)
  ctx.strokeStyle = palette.primary
  ctx.lineWidth = lw * 1.6
  ctx.stroke()

  ctx.save()
  ctx.rotate(ptr.active > 0.02 ? ptrAngle : t * 0.14 - Math.PI / 2)
  ctx.beginPath()
  ctx.moveTo(coreR * 1.55, 0)
  ctx.lineTo(0, -coreR * 0.26)
  ctx.lineTo(-coreR * 0.95, 0)
  ctx.lineTo(0, coreR * 0.26)
  ctx.closePath()
  ctx.fillStyle = rgba(palette.primaryRgb, isLight ? 0.85 : 0.92)
  ctx.fill()
  ctx.restore()

  if (!preview) {
    const fz = Math.max(12, Math.round(minDim * 0.0175))
    const inscColor = rgba(palette.secondaryRgb, isLight ? 0.72 : 0.7)
    SHARED_TEXT_OPTS.align = 'center'
    SHARED_TEXT_OPTS.color = inscColor
    SHARED_TEXT_OPTS.lineWidth = lw * 1.15
    SHARED_TEXT_OPTS.trackingEm = 0.24
    drawVectorPathText(ctx, 'SOLVE · ET · COAGULA', 0, -outerR - fz * 1.45, fz, 'lapidary', SHARED_TEXT_OPTS)
    drawVectorPathText(ctx, 'IGNIS · AER · AQUA · TERRA', 0, outerR + fz * 1.45, fz, 'lapidary', SHARED_TEXT_OPTS)
  }

  ctx.restore()
}

function drawKineticSilk(
  ctx: WallpaperDrawContext,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  preview: boolean
): void {
  const isLight = palette.mode === 'light'
  const minDim = Math.min(w, h)
  const diag = Math.hypot(w, h)
  const px = ptr.nx * w
  const py = ptr.ny * h
  const cursorRadius = diag * 0.24
  const cursorRadiusSq = Math.max(1, cursorRadius * cursorRadius)
  const baseLw = preview ? 0.8 : Math.max(0.85, Math.min(1.45, minDim / 760))
  const samples = preview ? 30 : 72

  const traceSmoothPolyline = (xs: Float64Array, ys: Float64Array, n: number): void => {
    if (n < 2) return
    const x0 = xs[0] ?? 0
    const y0 = ys[0] ?? 0
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    if (n === 2) {
      ctx.lineTo(xs[1] ?? x0, ys[1] ?? y0)
      return
    }
    for (let k = 1; k < n - 1; k++) {
      const cx = xs[k] ?? x0
      const cy = ys[k] ?? y0
      const nx = xs[k + 1] ?? cx
      const ny = ys[k + 1] ?? cy
      ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5)
    }
    ctx.lineTo(xs[n - 1] ?? x0, ys[n - 1] ?? y0)
  }

  const hot = getHotGradState(ctx)
  const cw = Math.max(1, Math.round(w))
  const ch = Math.max(1, Math.round(h))
  if (hot.silkW !== cw || hot.silkH !== ch || hot.silkPalette !== palette) {
    hot.silkW = cw
    hot.silkH = ch
    hot.silkPalette = palette
    hot.silkAuraGrad = null
    hot.silkCounterGrads.fill(undefined)
    hot.silkMainGrads.fill(undefined)
  }

  if (!preview) {
    const auraAlpha = isLight ? 0.055 : 0.08
    const auraR = diag * 0.44
    const roundedAuraR = Math.round(auraR)
    if (hot.silkAuraGrad === null || hot.silkAuraR !== roundedAuraR) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, auraR)
      g.addColorStop(0, rgba(palette.primaryRgb, auraAlpha))
      g.addColorStop(0.55, rgba(palette.secondaryRgb, auraAlpha * 0.42))
      g.addColorStop(1, rgba(palette.primaryRgb, 0))
      hot.silkAuraR = roundedAuraR
      hot.silkAuraGrad = g
    }
    ctx.save()
    ctx.translate(
      w * 0.56 + Math.sin(t * 0.22) * w * 0.04,
      h * 0.46 + Math.cos(t * 0.19) * h * 0.03
    )
    ctx.fillStyle = hot.silkAuraGrad
    ctx.fillRect(-auraR, -auraR, auraR * 2, auraR * 2)
    ctx.restore()
  }

  const slopeRise = -0.34
  const invNorm = 1 / Math.hypot(1, slopeRise)
  const flowNx = -slopeRise * invNorm
  const flowNy = invNorm
  const ptrU = Math.max(0, Math.min(1, (px + w * 0.06) / Math.max(1, w * 1.12)))

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(0.75, baseLw * 0.85)
  const counterCount = 7
  const counterStrokeAlpha = isLight ? 0.42 : 0.34
  const invSamples = 1 / samples
  const invCursorRadiusSq = 1 / cursorRadiusSq
  const startX = -w * 0.06
  const spanX = w * 1.12
  const checkSilkPtr = ptr.active > 0.01 && !preview

  for (let i = 0; i < counterCount; i++) {
    const frac = (i + 0.5) / counterCount
    const baseY = h * (0.14 + frac * 0.72)
    const drift = Math.sin(t * 0.32 + i * 0.95) * h * 0.018
    const phaseA = -t * 0.38 + i * 0.62
    const phaseB = t * 0.24 + i * 0.4
    const ampA = h * 0.022
    const ampB = h * 0.008
    const counterYAtPtr =
      baseY +
      (ptrU - 0.5) * h * 0.28 +
      Math.sin(ptrU * 1.75 * Math.PI + phaseA) * ampA +
      drift
    const counterSide = counterYAtPtr >= py ? 1 : -1
    const pushBase = minDim * 0.044 * ptr.active * counterSide

    let grad = hot.silkCounterGrads[i]
    if (!grad) {
      grad = ctx.createLinearGradient(0, baseY, w, baseY + h * 0.24)
      grad.addColorStop(0, rgba(palette.secondaryRgb, 0))
      grad.addColorStop(0.18, rgba(palette.secondaryRgb, counterStrokeAlpha))
      grad.addColorStop(0.82, rgba(palette.secondaryRgb, counterStrokeAlpha))
      grad.addColorStop(1, rgba(palette.secondaryRgb, 0))
      hot.silkCounterGrads[i] = grad
    }

    for (let s = 0; s <= samples; s++) {
      const u = s * invSamples
      let x = startX + u * spanX
      const diagY = (u - 0.5) * h * 0.28
      const wave =
        Math.sin(u * 1.75 * Math.PI + phaseA) * ampA +
        Math.cos(u * 3.1 * Math.PI + phaseB) * ampB
      let y = baseY + diagY + wave + drift

      if (checkSilkPtr) {
        const dx = x - px
        const dy = y - py
        const dSq = dx * dx + dy * dy
        if (dSq < cursorRadiusSq) {
          const normDistSq = dSq * invCursorRadiusSq
          const falloff = Math.exp(-normDistSq * 3.2) * (1 - normDistSq)
          const push = pushBase * falloff
          x += -0.22 * push
          y += push
        }
      }

      SILK_PTS_X[s] = x
      SILK_PTS_Y[s] = y
    }
    traceSmoothPolyline(SILK_PTS_X, SILK_PTS_Y, samples + 1)
    ctx.strokeStyle = grad
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const mainCount = 17
  const ptrSpeed = Math.min(1, Math.hypot(ptr.vx, ptr.vy) * 18)

  for (let i = 0; i < mainCount; i++) {
    const centerNorm = (i - (mainCount - 1) * 0.5) / ((mainCount - 1) * 0.5)
    const centerBell = 1 - Math.abs(centerNorm) * 0.52
    const bandSpread = h * 0.64
    const baseY = h * 0.54 + centerNorm * bandSpread * 0.5
    const amp = h * (0.032 + centerBell * 0.026)
    const ampSub = amp * 0.24
    const phaseBase = t * 0.55 + i * 0.21
    const subPhase = -t * 0.34 + i * 0.37
    const baseAlpha = (isLight ? 0.68 : 0.72) * (0.48 + centerBell * 0.52)
    const usePrimary = i % 3 !== 2
    const rgb = usePrimary ? palette.primaryRgb : palette.secondaryRgb
    const strokeW = baseLw * (0.85 + centerBell * 0.6)

    const strandYAtPtr =
      baseY +
      (ptrU - 0.5) * h * slopeRise +
      Math.sin(ptrU * 2.15 * Math.PI + phaseBase) * amp +
      Math.sin(ptrU * 4.3 * Math.PI + subPhase) * ampSub
    const strandSide = strandYAtPtr >= py ? 1 : -1
    const dispBase = minDim * (0.088 + ptrSpeed * 0.028) * ptr.active * strandSide

    let grad = hot.silkMainGrads[i]
    if (!grad) {
      grad = ctx.createLinearGradient(0, baseY + h * 0.16, w, baseY - h * 0.22)
      grad.addColorStop(0, rgba(rgb, 0))
      grad.addColorStop(0.14, rgba(rgb, baseAlpha * 0.72))
      grad.addColorStop(0.5, rgba(rgb, baseAlpha))
      grad.addColorStop(0.86, rgba(rgb, baseAlpha * 0.72))
      grad.addColorStop(1, rgba(rgb, 0))
      hot.silkMainGrads[i] = grad
    }

    let maxBend = 0
    let crestIdx = 0

    for (let s = 0; s <= samples; s++) {
      const u = s * invSamples
      let x = startX + u * spanX
      const diagY = (u - 0.5) * h * slopeRise
      const silkWave =
        Math.sin(u * 2.15 * Math.PI + phaseBase) * amp +
        Math.sin(u * 4.3 * Math.PI + subPhase) * ampSub
      let y = baseY + diagY + silkWave

      if (checkSilkPtr) {
        const dx = x - px
        const dy = y - py
        const dSq = dx * dx + dy * dy
        if (dSq < cursorRadiusSq) {
          const normDistSq = dSq * invCursorRadiusSq
          const gauss = Math.exp(-normDistSq * 3.1) * (1 - normDistSq)
          const disp = dispBase * gauss
          x += flowNx * disp * 0.42
          y += flowNy * disp
          const bendMag = Math.abs(disp)
          if (bendMag > maxBend) {
            maxBend = bendMag
            crestIdx = s
          }
        }
      }

      SILK_PTS_X[s] = x
      SILK_PTS_Y[s] = y
    }

    traceSmoothPolyline(SILK_PTS_X, SILK_PTS_Y, samples + 1)
    ctx.strokeStyle = grad
    ctx.lineWidth = strokeW
    ctx.stroke()

    if (!preview && maxBend > 2.2 && samples > 4) {
      const shimmerStrength = Math.min(1, maxBend / (minDim * 0.085)) * ptr.active
      const shimmerAlpha = 0.52 * shimmerStrength
      const s0 = Math.max(0, crestIdx - 5)
      const s1 = Math.min(samples, crestIdx + 5)
      if (s1 - s0 >= 2) {
        ctx.beginPath()
        ctx.moveTo(SILK_PTS_X[s0] ?? 0, SILK_PTS_Y[s0] ?? 0)
        for (let k = s0 + 1; k < s1; k++) {
          const cx0 = SILK_PTS_X[k] ?? 0
          const cy0 = SILK_PTS_Y[k] ?? 0
          const nx0 = SILK_PTS_X[k + 1] ?? cx0
          const ny0 = SILK_PTS_Y[k + 1] ?? cy0
          ctx.quadraticCurveTo(cx0, cy0, (cx0 + nx0) * 0.5, (cy0 + ny0) * 0.5)
        }
        ctx.lineTo(SILK_PTS_X[s1] ?? 0, SILK_PTS_Y[s1] ?? 0)
        ctx.strokeStyle = rgba(palette.primaryRgb, shimmerAlpha)
        ctx.lineWidth = strokeW * 1.55
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

export function drawSiteWallpaper(
  ctx: WallpaperDrawContext,
  wallpaperId: WallpaperId,
  width: number,
  height: number,
  mode: ThemeMode,
  accent: ThemeAccent,
  customAccentHex: string | undefined,
  timeSec: number,
  pointer: WallpaperPointerState,
  preview = false
): void {
  const palette = getWallpaperPalette(mode, accent, customAccentHex, wallpaperId)
  fillBackground(ctx, width, height, palette)

  switch (wallpaperId) {
    case 'kinetic-silk':
      drawKineticSilk(ctx, width, height, palette, timeSec, pointer, preview)
      break
    case 'cybersigilism-gothic':
      drawCybersigilismGothic(ctx, width, height, palette, timeSec, pointer, preview)
      break
    case 'orbital-astrolabe':
      drawOrbitalAstrolabe(ctx, width, height, palette, timeSec, pointer, preview)
      break
    case 'neural-constellation':
      drawNeuralConstellation(ctx, width, height, palette, timeSec, pointer, preview)
      break
    case 'neo-tokyo-sumi-e':
      drawNeoTokyoSumiE(ctx, width, height, palette, timeSec, pointer, preview)
      break
    case 'sacred-alchemy-mandala':
      drawSacredAlchemyMandala(ctx, width, height, palette, timeSec, pointer, preview)
      break
  }
}

export function renderWallpaperThumbnail(
  ctx: WallpaperDrawContext,
  wallpaperId: WallpaperId,
  width: number,
  height: number,
  mode: ThemeMode,
  accent: ThemeAccent,
  customAccentHex?: string
): void {
  drawSiteWallpaper(
    ctx,
    wallpaperId,
    width,
    height,
    mode,
    accent,
    customAccentHex,
    2.4,
    THUMB_POINTER_STATE,
    true
  )
}
