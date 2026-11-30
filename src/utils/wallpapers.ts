import {
  getAccentSpec,
  type ThemeAccent,
  type ThemeMode,
  type ThemeTone,
  type WallpaperId
} from '../types/theme'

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
  readonly tone: ThemeTone
  readonly bgStart: string
  readonly bgEnd: string
  readonly primary: string
  readonly secondary: string
  readonly primaryRgb: readonly [number, number, number]
  readonly secondaryRgb: readonly [number, number, number]
}

const ASTRO_RING_DASH: number[] = [4, 6]
const EMPTY_DASH: number[] = []
const PALETTE_CACHE = new Map<string, WallpaperPalette>()
const RGBA_CACHE = new Map<string, string>()

function parseHexRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace('#', '')
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [
    Number.isFinite(r) ? r : 240,
    Number.isFinite(g) ? g : 240,
    Number.isFinite(b) ? b : 240
  ]
}

function rgba(rgb: readonly [number, number, number], alpha: number): string {
  const q = Math.max(0, Math.min(200, Math.round(alpha * 200)))
  const key = `${String(rgb[0])},${String(rgb[1])},${String(rgb[2])},${String(q)}`
  const cached = RGBA_CACHE.get(key)
  if (cached) return cached
  const val = `rgba(${String(rgb[0])}, ${String(rgb[1])}, ${String(rgb[2])}, ${(q / 200).toFixed(3)})`
  if (RGBA_CACHE.size > 4096) RGBA_CACHE.clear()
  RGBA_CACHE.set(key, val)
  return val
}

export function getWallpaperPalette(
  mode: ThemeMode,
  accent: ThemeAccent,
  tone: ThemeTone,
  wallpaperId: WallpaperId
): WallpaperPalette {
  const key = `${mode}:${accent}:${tone}:${wallpaperId}`
  const existing = PALETTE_CACHE.get(key)
  if (existing) return existing

  const spec = getAccentSpec(accent)
  const isLight = mode === 'light'
  const bgStart = isLight ? '#FFFFFF' : '#000000'
  const bgEnd = isLight ? '#F6F6F6' : '#050505'

  let primary = isLight
    ? tone === 'soft'
      ? spec.lightSoft
      : spec.lightAcid
    : tone === 'soft'
      ? spec.darkSoft
      : spec.darkAcid
  let secondary = isLight
    ? tone === 'soft'
      ? spec.lightVectorSecondarySoft
      : spec.lightVectorSecondaryAcid
    : tone === 'soft'
      ? spec.darkVectorSecondarySoft
      : spec.darkVectorSecondaryAcid

  if (wallpaperId === 'kinetic-silk' && accent === 'standard') {
    if (isLight) {
      primary = tone === 'soft' ? '#929292' : '#585858'
      secondary = tone === 'soft' ? '#C4C4C4' : '#9A9A9A'
    } else {
      primary = tone === 'soft' ? '#8A8A8A' : '#CCCCCC'
      secondary = tone === 'soft' ? '#4C4C4C' : '#666666'
    }
  }

  const palette: WallpaperPalette = {
    mode,
    accent,
    tone,
    bgStart,
    bgEnd,
    primary,
    secondary,
    primaryRgb: parseHexRgb(primary),
    secondaryRgb: parseHexRgb(secondary)
  }
  PALETTE_CACHE.set(key, palette)
  return palette
}

function drawPureBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: WallpaperPalette
): void {
  const bg = ctx.createRadialGradient(
    w * 0.5,
    h * 0.42,
    0,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.85
  )
  bg.addColorStop(0, palette.bgEnd)
  bg.addColorStop(1, palette.bgStart)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
}

function drawOrbitalAstrolabe(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  holeMode: boolean,
  compact: boolean
): void {
  const cx = w * 0.5
  const cy = h * 0.46
  const minDim = Math.min(w, h)
  const dxPtr = (ptr.nx - 0.5) * ptr.active
  const dyPtr = (ptr.ny - 0.5) * ptr.active
  const px = ptr.nx * w
  const py = ptr.ny * h
  const isLight = palette.mode === 'light'
  const lw = Math.max(0.9, minDim / 760)
  const intensityBoost = (holeMode ? 0.88 : 0.76) * (compact ? 0.82 : 1)

  // Crosshair axes
  ctx.save()
  ctx.strokeStyle = rgba(palette.secondaryRgb, (isLight ? 0.2 : 0.16) * intensityBoost)
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(0, cy)
  ctx.lineTo(w, cy)
  ctx.moveTo(cx, 0)
  ctx.lineTo(cx, h)
  ctx.stroke()

  // Ruler ticks along axes
  const tickStep = minDim * (compact ? 0.065 : 0.048)
  ctx.beginPath()
  const maxSpan = Math.max(w, h) * 0.55
  for (let d = tickStep; d < maxSpan; d += tickStep) {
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
  ctx.strokeStyle = rgba(palette.secondaryRgb, (isLight ? 0.3 : 0.25) * intensityBoost)
  ctx.stroke()
  ctx.restore()

  // 6 concentric astrolabe rings with counter-rotation & degree ticks
  const rings = [0.12, 0.2, 0.29, 0.38, 0.46, 0.54]
  const ptrAngle = Math.atan2(py - cy, px - cx)

  rings.forEach((frac, idx) => {
    const r = minDim * frac
    const speed = (idx % 2 === 0 ? 1 : -1) * (0.042 - idx * 0.0035)
    const rot = t * speed + (idx === 4 ? ptrAngle * 0.14 * ptr.active : 0)
    ctx.save()
    ctx.translate(cx + dxPtr * (idx - 2) * 3.2, cy + dyPtr * (idx - 2) * 3.2)
    ctx.rotate(rot)
    ctx.beginPath()
    if (idx === 1 || idx === 4) {
      ctx.setLineDash([minDim * 0.01, minDim * 0.01])
    } else if (idx === 5) {
      ctx.setLineDash([minDim * 0.06, minDim * 0.018])
    }
    ctx.strokeStyle =
      idx === 3 || idx === 0
        ? rgba(palette.primaryRgb, (isLight ? 0.36 : 0.46) * intensityBoost)
        : rgba(palette.secondaryRgb, (isLight ? 0.25 : 0.28) * intensityBoost)
    ctx.lineWidth = lw * (idx === 3 ? 1.35 : 0.95)
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()

    if (idx === 2 || idx === 4) {
      ctx.setLineDash(EMPTY_DASH)
      const ticks = compact ? (idx === 4 ? 36 : 24) : idx === 4 ? 72 : 36
      ctx.beginPath()
      for (let k = 0; k < ticks; k++) {
        const a = (k / ticks) * Math.PI * 2
        const major = k % 6 === 0
        const len = major ? minDim * 0.015 : minDim * 0.0065
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        ctx.lineTo(Math.cos(a) * (r + len), Math.sin(a) * (r + len))
      }
      ctx.strokeStyle = rgba(palette.secondaryRgb, (isLight ? 0.44 : 0.38) * intensityBoost)
      ctx.lineWidth = lw * 0.85
      ctx.stroke()
    }
    ctx.restore()
  })

  // 3 inclined elliptical orbits with gyroscopic tilt toward pointer + satellites
  const orbits: readonly {
    readonly rx: number
    readonly ry: number
    readonly baseRot: number
    readonly satSpeed: number
    readonly satOffset: number
    readonly extraSat?: number
  }[] = [
    { rx: 0.49, ry: 0.19, baseRot: -0.42, satSpeed: 0.3, satOffset: 0.4, extraSat: Math.PI + 0.4 },
    { rx: 0.43, ry: 0.16, baseRot: 0.55, satSpeed: -0.24, satOffset: 1.9 },
    { rx: 0.34, ry: 0.13, baseRot: 1.32, satSpeed: 0.36, satOffset: 3.1 }
  ]

  let closestOrbitIdx = -1
  let closestOrbitDist = Number.POSITIVE_INFINITY

  const orbitTransforms = orbits.map((orb, idx) => {
    const rx = minDim * orb.rx
    const tiltFactor = 1 + (dxPtr * Math.cos(orb.baseRot) + dyPtr * Math.sin(orb.baseRot)) * 0.52
    const ry = Math.max(minDim * 0.05, minDim * orb.ry * tiltFactor)
    const rot = orb.baseRot + dxPtr * 0.36 * (idx === 1 ? -1 : 1) + dyPtr * 0.22
    const relX = px - cx
    const relY = py - cy
    const cosR = Math.cos(-rot)
    const sinR = Math.sin(-rot)
    const lx = relX * cosR - relY * sinR
    const ly = relX * sinR + relY * cosR
    const normR = Math.hypot(lx / rx, ly / ry)
    const approxDist = Math.abs(normR - 1) * Math.min(rx, ry)
    if (ptr.active > 0.08 && approxDist < closestOrbitDist) {
      closestOrbitDist = approxDist
      closestOrbitIdx = idx
    }
    return { orb, rx, ry, rot }
  })

  orbitTransforms.forEach(({ orb, rx, ry, rot }, idx) => {
    const locked = ptr.active > 0.12 && idx === closestOrbitIdx && closestOrbitDist < minDim * 0.12
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.strokeStyle = locked
      ? rgba(palette.primaryRgb, isLight ? 0.38 : 0.48)
      : rgba(
          idx === 0 ? palette.primaryRgb : palette.secondaryRgb,
          (isLight ? 0.36 : 0.46) * intensityBoost
        )
    ctx.lineWidth = lw * (locked ? 1.45 : 1.15)
    ctx.stroke()

    const satHaloR = minDim * 0.03
    const satHalo = ctx.createRadialGradient(0, 0, 0, 0, 0, satHaloR)
    satHalo.addColorStop(0, rgba(palette.primaryRgb, isLight ? 0.2 : 0.5))
    satHalo.addColorStop(1, rgba(palette.primaryRgb, 0))

    const angles =
      orb.extraSat !== undefined
        ? [t * orb.satSpeed + orb.satOffset, t * orb.satSpeed + orb.extraSat]
        : [t * orb.satSpeed + orb.satOffset]

    for (const ang of angles) {
      const sx = Math.cos(ang) * rx
      const sy = Math.sin(ang) * ry

      ctx.save()
      ctx.translate(sx, sy)
      ctx.fillStyle = satHalo
      ctx.beginPath()
      ctx.arc(0, 0, satHaloR, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      ctx.beginPath()
      ctx.arc(sx, sy, minDim * 0.011, 0, Math.PI * 2)
      ctx.strokeStyle = rgba(palette.secondaryRgb, 0.8)
      ctx.lineWidth = lw
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(sx, sy, minDim * 0.005, 0, Math.PI * 2)
      ctx.fillStyle = palette.primary
      ctx.fill()
    }
    ctx.restore()
  })

  // Visor reticle arm following pointer
  if (ptr.active > 0.02 && !compact) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(ptrAngle)
    ctx.beginPath()
    ctx.moveTo(minDim * 0.15, 0)
    ctx.lineTo(minDim * 0.54, 0)
    ctx.strokeStyle = rgba(palette.primaryRgb, 0.36 * ptr.active)
    ctx.lineWidth = lw
    ctx.setLineDash(ASTRO_RING_DASH)
    ctx.stroke()
    ctx.setLineDash(EMPTY_DASH)

    const vr = minDim * 0.52
    ctx.beginPath()
    ctx.moveTo(vr + minDim * 0.014, 0)
    ctx.lineTo(vr + minDim * 0.03, -minDim * 0.009)
    ctx.lineTo(vr + minDim * 0.03, minDim * 0.009)
    ctx.closePath()
    ctx.fillStyle = rgba(palette.primaryRgb, 0.85 * ptr.active)
    ctx.fill()
    ctx.restore()
  }

  // Central 4-pointed compass star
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
  ctx.fillStyle = rgba(palette.primaryRgb, (isLight ? 0.08 : 0.1) * intensityBoost)
  ctx.fill()
  ctx.strokeStyle = rgba(palette.primaryRgb, 0.56 * intensityBoost)
  ctx.lineWidth = lw * 1.15
  ctx.stroke()
  ctx.restore()
}

function drawKineticSilk(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: WallpaperPalette,
  t: number,
  ptr: WallpaperPointerState,
  holeMode: boolean,
  compact: boolean
): void {
  const isLight = palette.mode === 'light'
  const isSoft = palette.tone === 'soft'
  const minDim = Math.min(w, h)
  const diag = Math.hypot(w, h)
  const px = ptr.nx * w
  const py = ptr.ny * h
  const cursorRadius = diag * 0.24
  const cursorRadiusSq = Math.max(1, cursorRadius * cursorRadius)
  const baseLw = Math.max(0.85, Math.min(1.45, minDim / 760))
  const samples = compact ? 36 : 76
  const intensityBoost = holeMode ? 1.12 : 1.0

  const traceSmoothPolyline = (xs: readonly number[], ys: readonly number[]): void => {
    const n = xs.length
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
      const cxPt = xs[k] ?? x0
      const cyPt = ys[k] ?? y0
      const nxPt = xs[k + 1] ?? cxPt
      const nyPt = ys[k + 1] ?? cyPt
      ctx.quadraticCurveTo(cxPt, cyPt, (cxPt + nxPt) * 0.5, (cyPt + nyPt) * 0.5)
    }
    ctx.lineTo(xs[n - 1] ?? x0, ys[n - 1] ?? y0)
  }

  // Diagonal silk aura
  const auraAlpha = isSoft ? (isLight ? 0.032 : 0.045) : isLight ? 0.05 : 0.075
  const auraR = diag * 0.44
  const auraGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, auraR)
  auraGrad.addColorStop(0, rgba(palette.primaryRgb, auraAlpha))
  auraGrad.addColorStop(0.55, rgba(palette.secondaryRgb, auraAlpha * 0.42))
  auraGrad.addColorStop(1, rgba(palette.primaryRgb, 0))
  ctx.save()
  ctx.translate(
    w * 0.56 + Math.sin(t * 0.22) * w * 0.04,
    h * 0.46 + Math.cos(t * 0.19) * h * 0.03
  )
  ctx.fillStyle = auraGrad
  ctx.fillRect(-auraR, -auraR, auraR * 2, auraR * 2)
  ctx.restore()

  const slopeRise = -0.34
  const invNorm = 1 / Math.hypot(1, slopeRise)
  const flowNx = -slopeRise * invNorm
  const flowNy = invNorm
  const ptrU = Math.max(0, Math.min(1, (px + w * 0.06) / Math.max(1, w * 1.12)))

  // Layer 1: counter-flow threads
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const counterCount = compact ? 5 : 7
  const counterStrokeAlpha =
    (isSoft ? (isLight ? 0.3 : 0.24) : isLight ? 0.38 : 0.32) * intensityBoost

  for (let i = 0; i < counterCount; i++) {
    const frac = (i + 0.5) / counterCount
    const baseY = h * (0.14 + frac * 0.72)
    const drift = Math.sin(t * 0.32 + i * 0.95) * h * 0.018
    const counterYAtPtr =
      baseY +
      (ptrU - 0.5) * h * 0.28 +
      Math.sin(ptrU * 1.75 * Math.PI - t * 0.38 + i * 0.62) * h * 0.022 +
      drift
    const counterSide = counterYAtPtr >= py ? 1 : -1

    const grad = ctx.createLinearGradient(0, baseY, w, baseY + h * 0.24)
    grad.addColorStop(0, rgba(palette.secondaryRgb, 0))
    grad.addColorStop(0.18, rgba(palette.secondaryRgb, counterStrokeAlpha))
    grad.addColorStop(0.82, rgba(palette.secondaryRgb, counterStrokeAlpha))
    grad.addColorStop(1, rgba(palette.secondaryRgb, 0))

    const cPtsX: number[] = []
    const cPtsY: number[] = []
    for (let s = 0; s <= samples; s++) {
      const u = s / samples
      let x = -w * 0.06 + u * w * 1.12
      const diagY = (u - 0.5) * h * 0.28
      const wave =
        Math.sin(u * 1.75 * Math.PI - t * 0.38 + i * 0.62) * h * 0.022 +
        Math.cos(u * 3.1 * Math.PI + t * 0.24 + i * 0.4) * h * 0.008
      let y = baseY + diagY + wave + drift

      if (ptr.active > 0.01 && !compact) {
        const dx = x - px
        const dy = y - py
        const dSq = dx * dx + dy * dy
        if (dSq < cursorRadiusSq) {
          const normDistSq = dSq / cursorRadiusSq
          const falloff = Math.exp(-normDistSq * 3.2) * (1 - normDistSq) * ptr.active
          const push = minDim * 0.044 * falloff * counterSide
          x += -0.22 * push
          y += push
        }
      }

      cPtsX.push(x)
      cPtsY.push(y)
    }
    traceSmoothPolyline(cPtsX, cPtsY)
    ctx.strokeStyle = grad
    ctx.lineWidth = Math.max(0.75, baseLw * 0.85)
    ctx.stroke()
  }
  ctx.restore()

  // Layer 2: main silk flow strands
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const mainCount = compact ? 11 : 17
  const ptrSpeed = Math.min(1, Math.hypot(ptr.vx, ptr.vy) * 18)

  for (let i = 0; i < mainCount; i++) {
    const centerNorm = (i - (mainCount - 1) * 0.5) / ((mainCount - 1) * 0.5)
    const centerBell = 1 - Math.abs(centerNorm) * 0.52
    const bandSpread = h * 0.66
    const baseY = h * 0.52 + centerNorm * bandSpread * 0.5
    const amp = h * (0.032 + centerBell * 0.026)
    const phaseBase = t * 0.55 + i * 0.21
    const baseAlpha =
      (isSoft ? (isLight ? 0.48 : 0.44) : isLight ? 0.62 : 0.68) *
      (0.48 + centerBell * 0.52) *
      intensityBoost
    const usePrimary = i % 3 !== 2
    const rgb = usePrimary ? palette.primaryRgb : palette.secondaryRgb
    const strokeW = baseLw * (0.85 + centerBell * 0.6)

    const strandYAtPtr =
      baseY +
      (ptrU - 0.5) * h * slopeRise +
      Math.sin(ptrU * 2.15 * Math.PI + phaseBase) * amp +
      Math.sin(ptrU * 4.3 * Math.PI - t * 0.34 + i * 0.37) * (amp * 0.24)
    const strandSide = strandYAtPtr >= py ? 1 : -1

    const grad = ctx.createLinearGradient(0, baseY + h * 0.16, w, baseY - h * 0.22)
    grad.addColorStop(0, rgba(rgb, 0))
    grad.addColorStop(0.14, rgba(rgb, baseAlpha * 0.72))
    grad.addColorStop(0.5, rgba(rgb, baseAlpha))
    grad.addColorStop(0.86, rgba(rgb, baseAlpha * 0.72))
    grad.addColorStop(1, rgba(rgb, 0))

    let maxBend = 0
    let crestX = 0
    let crestY = 0
    const ptsX: number[] = []
    const ptsY: number[] = []

    for (let s = 0; s <= samples; s++) {
      const u = s / samples
      let x = -w * 0.06 + u * w * 1.12
      const diagY = (u - 0.5) * h * slopeRise
      const silkWave =
        Math.sin(u * 2.15 * Math.PI + phaseBase) * amp +
        Math.sin(u * 4.3 * Math.PI - t * 0.34 + i * 0.37) * (amp * 0.24)
      let y = baseY + diagY + silkWave

      if (ptr.active > 0.01 && !compact) {
        const dx = x - px
        const dy = y - py
        const dSq = dx * dx + dy * dy
        if (dSq < cursorRadiusSq) {
          const normDistSq = dSq / cursorRadiusSq
          const gauss = Math.exp(-normDistSq * 3.1) * (1 - normDistSq)
          const disp = minDim * (0.088 + ptrSpeed * 0.028) * gauss * ptr.active * strandSide
          x += flowNx * disp * 0.42
          y += flowNy * disp
          const bendMag = Math.abs(disp)
          if (bendMag > maxBend) {
            maxBend = bendMag
            crestX = x
            crestY = y
          }
        }
      }

      ptsX.push(x)
      ptsY.push(y)
    }

    traceSmoothPolyline(ptsX, ptsY)
    ctx.strokeStyle = grad
    ctx.lineWidth = strokeW
    ctx.stroke()

    if (!compact && maxBend > 2.2 && ptsX.length > 4) {
      const shimmerStrength = Math.min(1, maxBend / (minDim * 0.085)) * ptr.active
      const shimmerAlpha = (isSoft ? 0.34 : 0.52) * shimmerStrength
      const sheenR = cursorRadius * 0.42
      const sheenGrad = ctx.createRadialGradient(crestX, crestY, 0, crestX, crestY, sheenR)
      sheenGrad.addColorStop(0, rgba(palette.primaryRgb, shimmerAlpha))
      sheenGrad.addColorStop(1, rgba(palette.primaryRgb, 0))
      traceSmoothPolyline(ptsX, ptsY)
      ctx.strokeStyle = sheenGrad
      ctx.lineWidth = strokeW * 1.65
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function drawSiteWallpaper(
  ctx: CanvasRenderingContext2D,
  wallpaperId: WallpaperId,
  width: number,
  height: number,
  mode: ThemeMode,
  accent: ThemeAccent,
  tone: ThemeTone,
  timeSec: number,
  pointer: WallpaperPointerState,
  holeMode: boolean,
  compact: boolean
): void {
  const palette = getWallpaperPalette(mode, accent, tone, wallpaperId)
  drawPureBackdrop(ctx, width, height, palette)

  if (wallpaperId === 'kinetic-silk') {
    drawKineticSilk(ctx, width, height, palette, timeSec, pointer, holeMode, compact)
  } else {
    drawOrbitalAstrolabe(ctx, width, height, palette, timeSec, pointer, holeMode, compact)
  }
}
