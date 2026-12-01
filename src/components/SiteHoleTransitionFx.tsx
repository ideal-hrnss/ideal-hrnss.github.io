import { memo, useEffect, useRef } from 'react'
import type { ThemeAccent, ThemeMode, ThemeTone, WallpaperId } from '../types/theme'
import { masterFrameScheduler } from '../utils/frameScheduler'
import {
  readHoleMorphSnapshot,
  subscribeHoleMorphWake
} from '../utils/surfaceMorphBus'
import { getWallpaperPalette } from '../utils/wallpapers'

export interface SiteHoleTransitionFxProps {
  readonly themeMode: ThemeMode
  readonly themeAccent: ThemeAccent
  readonly themeTone: ThemeTone
  readonly wallpaperId: WallpaperId
}

type FxTier = 'tierA' | 'tierB' | 'tierC'

interface FxSurfaceBox {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly r: number
  readonly cx: number
  readonly cy: number
  readonly dist: number
  readonly seed: number
  readonly tier: FxTier
}

const FX_SELECTORS: readonly { readonly selector: string; readonly tier: FxTier }[] = [
  { selector: '.site-header', tier: 'tierA' },
  { selector: '.preview-window', tier: 'tierA' },
  { selector: '.preview-side-widget', tier: 'tierA' },
  { selector: '.hero-matrix-bar', tier: 'tierA' },
  { selector: '.chat-msg', tier: 'tierB' },
  { selector: '.preview-typing-bar', tier: 'tierB' },
  { selector: '.browser-viewport-mock', tier: 'tierB' },
  { selector: '.worktree-node', tier: 'tierB' },
  { selector: '.desktop-pill-mock', tier: 'tierB' },
  { selector: '.desktop-result-mock', tier: 'tierB' },
  { selector: '.bento-card', tier: 'tierB' },
  { selector: '.pricing-card', tier: 'tierB' },
  { selector: '.donate-banner', tier: 'tierB' },
  { selector: '.footer-operator-card', tier: 'tierB' },
  { selector: '.surface-popover', tier: 'tierC' },
  { selector: '.info-clue-card', tier: 'tierC' },
  { selector: '.legal-modal-shell', tier: 'tierC' }
] as const

const RIFT_STEPS = 28
const RIFT_SMOOTH_X = new Float64Array(RIFT_STEPS)
const RIFT_SMOOTH_Y = new Float64Array(RIFT_STEPS)
const RIFT_JAGGED_X = new Float64Array(RIFT_STEPS)
const RIFT_JAGGED_Y = new Float64Array(RIFT_STEPS)

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function rgbaStr(rgb: readonly [number, number, number], a: number): string {
  const clamped = Math.max(0, Math.min(1, a))
  return `rgba(${String(rgb[0])}, ${String(rgb[1])}, ${String(rgb[2])}, ${clamped.toFixed(3)})`
}

function sampleRoundedRectPerimeter(
  box: FxSurfaceBox,
  outSmoothX: Float64Array,
  outSmoothY: Float64Array,
  outJaggedX: Float64Array,
  outJaggedY: Float64Array
): void {
  const hw = box.w * 0.5
  const hh = box.h * 0.5
  const rad = Math.min(box.r, hw, hh)
  const iw = Math.max(1, hw - rad)
  const ih = Math.max(1, hh - rad)

  for (let i = 0; i < RIFT_STEPS; i++) {
    const theta = (i / RIFT_STEPS) * Math.PI * 2
    const cosT = Math.cos(theta)
    const sinT = Math.sin(theta)
    // Суперэллипс-аппроксимация скруглённого прямоугольника с гладким переходом на углах
    const sx = Math.sign(cosT) * Math.min(hw, iw + Math.pow(Math.abs(cosT), 0.72) * rad)
    const sy = Math.sign(sinT) * Math.min(hh, ih + Math.pow(Math.abs(sinT), 0.72) * rad)
    const px = box.cx + sx
    const py = box.cy + sy
    outSmoothX[i] = px
    outSmoothY[i] = py

    const n1 = hash01(box.seed * 19.3 + i * 7.13) - 0.5
    const n2 = Math.sin(i * 2.35 + box.seed * 5.7) * 0.5
    const jagAmp = (n1 * 4.2 + n2 * 2.4) * (i % 2 === 0 ? 1.05 : -0.85)
    const len = Math.max(1, Math.hypot(sx, sy))
    outJaggedX[i] = px + (sx / len) * jagAmp
    outJaggedY[i] = py + (sy / len) * jagAmp
  }
}

function collectVisibleFxBoxes(
  originX: number,
  originY: number,
  canvasRect: DOMRect
): FxSurfaceBox[] {
  if (typeof document === 'undefined' || typeof window === 'undefined') return []
  const vw = Math.max(1, canvasRect.width || document.documentElement.clientWidth || window.innerWidth)
  const vh = Math.max(1, canvasRect.height || window.innerHeight)
  const offX = canvasRect.left
  const offY = canvasRect.top
  const boxes: FxSurfaceBox[] = []
  const seen = new Set<HTMLElement>()

  for (const spec of FX_SELECTORS) {
    const nodes = document.querySelectorAll(spec.selector)
    for (const node of nodes) {
      if (!(node instanceof HTMLElement) || seen.has(node)) continue
      seen.add(node)
      const style = window.getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      const r = node.getBoundingClientRect()
      if (r.width < 16 || r.height < 16) continue
      const relLeft = r.left - offX
      const relTop = r.top - offY
      const relRight = relLeft + r.width
      const relBottom = relTop + r.height
      if (relBottom < -20 || relTop > vh + 20 || relRight < -20 || relLeft > vw + 20) continue
      const rad = Number.parseFloat(style.borderTopLeftRadius)
      const cx = relLeft + r.width * 0.5
      const cy = relTop + r.height * 0.5
      boxes.push({
        x: relLeft,
        y: relTop,
        w: r.width,
        h: r.height,
        r: Number.isNaN(rad) ? 14 : Math.min(24, Math.max(6, rad)),
        cx,
        cy,
        dist: Math.hypot(cx - originX, cy - originY),
        seed: boxes.length * 1.37 + 0.71,
        tier: spec.tier
      })
      if (boxes.length >= 24) break
    }
    if (boxes.length >= 24) break
  }

  boxes.sort((a, b) => a.dist - b.dist)
  return boxes
}

export const SiteHoleTransitionFx = memo(function SiteHoleTransitionFx({
  themeMode,
  themeAccent,
  themeTone,
  wallpaperId
}: SiteHoleTransitionFxProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const propsRef = useRef({ themeMode, themeAccent, themeTone, wallpaperId })

  useEffect(() => {
    propsRef.current = { themeMode, themeAccent, themeTone, wallpaperId }
  }, [themeMode, themeAccent, themeTone, wallpaperId])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const coarsePointerQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null
    const initRect = canvas.getBoundingClientRect()
    let width = Math.max(1, initRect.width || document.documentElement.clientWidth || window.innerWidth)
    let height = Math.max(1, initRect.height || window.innerHeight)
    let lockedWidth = 0
    let lockedHeight = 0
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let scaleX = dpr
    let scaleY = dpr
    let cachedBoxes: FxSurfaceBox[] = []
    let boxesOriginKey = ''

    const resize = (forceUnlock = false): void => {
      if (forceUnlock) {
        canvas.style.height = ''
      }
      const cRect = canvas.getBoundingClientRect()
      const measuredW = Math.max(
        1,
        cRect.width || document.documentElement.clientWidth || window.innerWidth
      )
      const viewportH = Math.max(
        1,
        window.innerHeight || document.documentElement.clientHeight || 1
      )
      const measuredH = Math.max(1, cRect.height || viewportH, viewportH)
      const isCoarse = coarsePointerQuery?.matches === true || measuredW < 768

      let nextW = measuredW
      let nextH = Math.max(1, cRect.height || viewportH)
      if (isCoarse) {
        if (!forceUnlock && lockedWidth > 0 && Math.abs(measuredW - lockedWidth) <= 2) {
          nextW = lockedWidth
          nextH = Math.max(lockedHeight, measuredH)
          lockedHeight = nextH
        } else {
          canvas.style.height = ''
          const freshRect = canvas.getBoundingClientRect()
          nextW = Math.max(
            1,
            freshRect.width || document.documentElement.clientWidth || window.innerWidth
          )
          nextH = Math.max(1, freshRect.height || viewportH, viewportH)
          lockedWidth = nextW
          lockedHeight = nextH
        }
        const targetStyleH = `${String(Math.round(nextH))}px`
        if (canvas.style.height !== targetStyleH) {
          canvas.style.height = targetStyleH
        }
      } else {
        if (canvas.style.height !== '') {
          canvas.style.height = ''
          const freshRect = canvas.getBoundingClientRect()
          nextW = Math.max(
            1,
            freshRect.width || document.documentElement.clientWidth || window.innerWidth
          )
          nextH = Math.max(1, freshRect.height || viewportH)
        }
        lockedWidth = nextW
        lockedHeight = nextH
      }

      width = nextW
      height = nextH
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      const bw = Math.max(1, Math.round(width * dpr))
      const bh = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
      scaleX = canvas.width / Math.max(1, width)
      scaleY = canvas.height / Math.max(1, height)
      boxesOriginKey = ''
    }

    const drawFrame = (): boolean => {
      const snap = readHoleMorphSnapshot()
      if (!snap.active) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        cachedBoxes = []
        boxesOriginKey = ''
        canvas.dataset.fxActive = '0'
        return false
      }

      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (reducedMotion && !snap.seeking) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        canvas.dataset.fxActive = '0'
        return false
      }

      const cRect = canvas.getBoundingClientRect()
      const liveW = Math.max(1, cRect.width || width)
      const liveH = Math.max(1, cRect.height || height)
      if (Math.abs(liveW - width) > 0.25 || Math.abs(liveH - height) > 0.25) {
        width = liveW
        height = liveH
        scaleX = canvas.width / Math.max(1, width)
        scaleY = canvas.height / Math.max(1, height)
      }
      const originX = snap.originX - cRect.left
      const originY = snap.originY - cRect.top

      const originKey = `${String(Math.round(originX))}:${String(Math.round(originY))}:${String(snap.direction)}:${String(Math.round(width))}x${String(Math.round(height))}`
      if (boxesOriginKey !== originKey || cachedBoxes.length === 0) {
        cachedBoxes = collectVisibleFxBoxes(originX, originY, cRect)
        boxesOriginKey = originKey
      }

      const current = propsRef.current
      const isLight = current.themeMode === 'light'
      const isSoft = current.themeTone === 'soft'
      const palette = getWallpaperPalette(
        current.themeMode,
        current.themeAccent,
        current.themeTone,
        current.wallpaperId
      )
      const toneGain = isSoft ? 0.8 : 1.0
      const coreRgb: readonly [number, number, number] = isLight
        ? isSoft
          ? [54, 60, 72]
          : [12, 12, 14]
        : [255, 255, 255]
      const accentRgb: readonly [number, number, number] =
        isLight && current.themeAccent === 'standard' && isSoft
          ? [82, 88, 102]
          : palette.primaryRgb
      const highlightRgb: readonly [number, number, number] = isLight ? coreRgb : [255, 255, 255]

      // Прогресс текущего прохода p in [0..1]
      const p = snap.direction > 0 ? snap.morph : 1 - snap.morph
      const envelope = Math.sin(Math.max(0, Math.min(1, p)) * Math.PI)
      const waveR = snap.waveRadius

      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)
      ctx.clearRect(0, 0, width, height)
      canvas.dataset.fxActive = '1'

      if (snap.direction > 0) {
        // ── ENTER (Liquid Glass -> Hole Mode): «Раскол стекла и провал реальности» ──

        // 1. Эпицентр 8-лучевого надреза (0..0.32)
        if (p < 0.34) {
          const epT = 1 - p / 0.34
          const epR = 14 + p * 180
          ctx.save()
          ctx.translate(originX, originY)
          ctx.strokeStyle = rgbaStr(accentRgb, epT * 0.85 * toneGain)
          ctx.lineWidth = 1.6
          ctx.beginPath()
          for (let ray = 0; ray < 8; ray++) {
            const ang = (ray / 8) * Math.PI * 2 + 0.25
            const r0 = epR * 0.25
            const r1 = epR * (ray % 2 === 0 ? 1.0 : 0.68)
            ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0)
            ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1)
          }
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(0, 0, epR * 0.56, 0, Math.PI * 2)
          ctx.strokeStyle = rgbaStr(coreRgb, epT * 0.72 * toneGain)
          ctx.lineWidth = 1.25
          ctx.stroke()
          ctx.restore()
        }

        // 2. Радиальный тектонический фронт строго на waveR
        if (waveR > 4 && envelope > 0.01) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(originX, originY, waveR, 0, Math.PI * 2)
          ctx.strokeStyle = rgbaStr(accentRgb, 0.22 * envelope * toneGain)
          ctx.lineWidth = 18
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(originX, originY, waveR, 0, Math.PI * 2)
          ctx.strokeStyle = rgbaStr(coreRgb, 0.84 * envelope * toneGain)
          ctx.lineWidth = 1.5
          ctx.stroke()
          ctx.restore()
        }

        // 3. Каскадный раскол карточек Tier A (осколки) + надрез колодцев Tier B
        for (let bIdx = 0; bIdx < cachedBoxes.length; bIdx++) {
          const box = cachedBoxes[bIdx]
          if (!box) continue
          const delta = waveR - box.dist
          if (delta < -60 || delta > 340) continue
          const localT = Math.max(0, Math.min(1, (delta + 60) / 360))
          const fade = Math.sin(localT * Math.PI)
          if (fade < 0.01) continue

          if (box.tier === 'tierA') {
            // 4 гранёных боросиликатных осколка по вектору волны
            const dirX = box.cx - originX
            const dirY = box.cy - originY
            const dLen = Math.max(1, Math.hypot(dirX, dirY))
            const ux = dirX / dLen
            const uy = dirY / dLen

            for (let s = 0; s < 4; s++) {
              const frac = (s + 0.5) / 4
              const sx0 = box.x + box.w * (0.14 + frac * 0.72)
              const sy0 = box.y + box.h * (s % 2 === 0 ? 0.22 : 0.78)
              const drift = localT * (26 + hash01(box.seed + s * 3.1) * 44)
              const spread = (s - 1.5) * 14 * localT
              const sx = sx0 + ux * drift - uy * spread
              const sy = sy0 + uy * drift + ux * spread
              const rot = localT * (s % 2 === 0 ? 1.4 : -1.2) + box.seed + s
              const sz = 7 + hash01(box.seed + s * 5.7) * 7

              ctx.save()
              ctx.translate(sx, sy)
              ctx.rotate(rot)
              ctx.beginPath()
              ctx.moveTo(-sz, -sz * 0.35)
              ctx.lineTo(sz * 0.8, -sz * 0.6)
              ctx.lineTo(sz * 0.5, sz * 0.65)
              ctx.lineTo(-sz * 0.55, sz * 0.45)
              ctx.closePath()
              ctx.fillStyle = rgbaStr(isLight ? coreRgb : highlightRgb, fade * 0.26 * toneGain)
              ctx.fill()
              ctx.strokeStyle = rgbaStr(accentRgb, fade * 0.82 * toneGain)
              ctx.lineWidth = 1.1
              ctx.stroke()
              ctx.restore()
            }
          } else {
            // Tier B / C: зубчатый контур разрыва + пылинки, затягиваемые внутрь колодца
            sampleRoundedRectPerimeter(box, RIFT_SMOOTH_X, RIFT_SMOOTH_Y, RIFT_JAGGED_X, RIFT_JAGGED_Y)
            ctx.save()
            ctx.beginPath()
            for (let i = 0; i < RIFT_STEPS; i++) {
              const rx =
                (RIFT_SMOOTH_X[i] ?? box.cx) +
                ((RIFT_JAGGED_X[i] ?? box.cx) - (RIFT_SMOOTH_X[i] ?? box.cx)) * fade
              const ry =
                (RIFT_SMOOTH_Y[i] ?? box.cy) +
                ((RIFT_JAGGED_Y[i] ?? box.cy) - (RIFT_SMOOTH_Y[i] ?? box.cy)) * fade
              if (i === 0) ctx.moveTo(rx, ry)
              else ctx.lineTo(rx, ry)
            }
            ctx.closePath()
            ctx.strokeStyle = rgbaStr(coreRgb, fade * 0.68 * toneGain)
            ctx.lineWidth = 1.35
            ctx.stroke()

            ctx.strokeStyle = rgbaStr(accentRgb, fade * 0.56 * toneGain)
            ctx.lineWidth = 2.6
            ctx.stroke()

            // Втягивающиеся пылинки к центру провала
            ctx.fillStyle = rgbaStr(accentRgb, fade * 0.8 * toneGain)
            for (let m = 0; m < 5; m++) {
              const idx = (m * 5 + bIdx) % RIFT_STEPS
              const ex = RIFT_JAGGED_X[idx] ?? box.cx
              const ey = RIFT_JAGGED_Y[idx] ?? box.cy
              const pull = localT * 0.42
              const mx = ex + (box.cx - ex) * pull
              const my = ey + (box.cy - ey) * pull
              ctx.beginPath()
              ctx.arc(mx, my, 1.8, 0, Math.PI * 2)
              ctx.fill()
            }
            ctx.restore()
          }
        }
      } else {
        // ── EXIT (Hole Mode -> Liquid Glass): «Смыкание разломов и налив жидкого стекла» ──

        // 1. Широкая каустическая волна мениска на waveR
        if (waveR > 4 && envelope > 0.01) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(originX, originY, waveR, 0, Math.PI * 2)
          ctx.strokeStyle = rgbaStr(accentRgb, 0.24 * envelope * toneGain)
          ctx.lineWidth = 26
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(originX, originY, waveR, 0, Math.PI * 2)
          ctx.strokeStyle = rgbaStr(isLight ? coreRgb : highlightRgb, 0.82 * envelope * toneGain)
          ctx.lineWidth = 1.75
          ctx.stroke()
          ctx.restore()
        }

        // 2. Застёжка зубчатых разломов в гладкий скруглённый кант линзы + капли к -45° углу
        for (let bIdx = 0; bIdx < cachedBoxes.length; bIdx++) {
          const box = cachedBoxes[bIdx]
          if (!box) continue
          const delta = waveR - box.dist
          if (delta < -70 || delta > 360) continue
          const localT = Math.max(0, Math.min(1, (delta + 70) / 380))
          const fade = Math.sin(localT * Math.PI)
          if (fade < 0.01) continue

          // Плавное сглаживание зубцов: jagged (localT=0) -> идеально гладкий скруглённый кант (localT=1)
          const sealEase = 1 - Math.pow(1 - localT, 3)
          sampleRoundedRectPerimeter(box, RIFT_SMOOTH_X, RIFT_SMOOTH_Y, RIFT_JAGGED_X, RIFT_JAGGED_Y)

          ctx.save()
          ctx.beginPath()
          for (let i = 0; i < RIFT_STEPS; i++) {
            const jx = RIFT_JAGGED_X[i] ?? box.cx
            const jy = RIFT_JAGGED_Y[i] ?? box.cy
            const sx = RIFT_SMOOTH_X[i] ?? box.cx
            const sy = RIFT_SMOOTH_Y[i] ?? box.cy
            const rx = jx + (sx - jx) * sealEase
            const ry = jy + (sy - jy) * sealEase
            if (i === 0) ctx.moveTo(rx, ry)
            else ctx.lineTo(rx, ry)
          }
          ctx.closePath()
          ctx.strokeStyle = rgbaStr(accentRgb, fade * 0.65 * toneGain)
          ctx.lineWidth = 2.1
          ctx.stroke()

          ctx.strokeStyle = rgbaStr(isLight ? coreRgb : highlightRgb, fade * 0.78 * toneGain)
          ctx.lineWidth = 1.15
          ctx.stroke()

          // Сходящиеся капли стекла и -45° звёздочка фиксации на верхнем левом скосе
          const cornerX = box.x + Math.min(box.r, 14) * 0.72
          const cornerY = box.y + Math.min(box.r, 14) * 0.72
          for (let d = 0; d < 3; d++) {
            const ang = -Math.PI * 0.75 + (d - 1) * 0.45
            const distStart = 32 + d * 10
            const curD = distStart * (1 - sealEase)
            const dx = cornerX + Math.cos(ang) * curD
            const dy = cornerY + Math.sin(ang) * curD
            ctx.beginPath()
            ctx.arc(dx, dy, 2.2 * (1 - localT * 0.35), 0, Math.PI * 2)
            ctx.fillStyle = rgbaStr(accentRgb, fade * 0.85 * toneGain)
            ctx.fill()
          }

          if (localT > 0.55) {
            const starA = Math.sin(((localT - 0.55) / 0.45) * Math.PI) * toneGain
            const starR = 8 * starA
            ctx.strokeStyle = rgbaStr(isLight ? coreRgb : highlightRgb, starA * 0.92)
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.moveTo(cornerX - starR, cornerY)
            ctx.lineTo(cornerX + starR, cornerY)
            ctx.moveTo(cornerX, cornerY - starR)
            ctx.lineTo(cornerX, cornerY + starR)
            ctx.stroke()
          }
          ctx.restore()
        }
      }

      return true
    }

    const sub = masterFrameScheduler.subscribe(
      'WRITE_DOM',
      () => {
        const keepRunning = drawFrame()
        if (!keepRunning) {
          sub.setActive(false)
        }
      },
      false
    )

    const unsubWake = subscribeHoleMorphWake(() => {
      const snap = readHoleMorphSnapshot()
      if (snap.seeking) {
        drawFrame()
        sub.setActive(false)
        return
      }
      if (snap.active) {
        sub.setActive(true)
      } else {
        drawFrame()
        sub.setActive(false)
      }
    })

    const onResize = (): void => {
      resize(false)
      if (readHoleMorphSnapshot().active) {
        drawFrame()
      }
    }

    const onOrientationChange = (): void => {
      lockedWidth = 0
      lockedHeight = 0
      resize(true)
      if (readHoleMorphSnapshot().active) {
        drawFrame()
      }
    }

    let canvasRo: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      canvasRo = new ResizeObserver(() => {
        onResize()
      })
      canvasRo.observe(canvas)
    }

    resize(true)
    const visualViewport = window.visualViewport
    window.addEventListener('resize', onResize, { passive: true })
    visualViewport?.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onOrientationChange, { passive: true })

    return () => {
      unsubWake()
      sub.unsubscribe()
      canvasRo?.disconnect()
      window.removeEventListener('resize', onResize)
      visualViewport?.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onOrientationChange)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="site-hole-fx-canvas"
      data-testid="site-hole-fx-canvas"
      data-fx-active="0"
      aria-hidden="true"
    />
  )
})
