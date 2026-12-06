import { memo, useEffect, useRef } from 'react'
import type { ThemeAccent, ThemeMode, WallpaperId } from '../types/theme'
import { masterFrameScheduler } from '../utils/frameScheduler'
import {
  notifyWallpaperFramePainted,
  registerWallpaperCanvas,
  setWallpaperCssSize
} from '../utils/surfaceMorphBus'
import { drawSiteWallpaper, getWallpaperPalette, type WallpaperPointerState } from '../utils/wallpapers'

export interface SiteWallpaperCanvasProps {
  wallpaperId: WallpaperId
  themeMode: ThemeMode
  themeAccent: ThemeAccent
  customAccentHex?: string
}

const RESTING_POINTER: WallpaperPointerState = {
  nx: 0.5,
  ny: 0.5,
  active: 0,
  vx: 0,
  vy: 0
}

export const SiteWallpaperCanvas = memo(function SiteWallpaperCanvas({
  wallpaperId,
  themeMode,
  themeAccent,
  customAccentHex
}: SiteWallpaperCanvasProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const propsRef = useRef({ wallpaperId, themeMode, themeAccent, customAccentHex })
  const redrawRef = useRef<() => void>(() => undefined)

  useEffect(() => {
    propsRef.current = { wallpaperId, themeMode, themeAccent, customAccentHex }
    // Прогреваем кэш палитры и RGBA LUT сразу при смене настройки вне горячего rAF
    getWallpaperPalette(themeMode, themeAccent, customAccentHex, wallpaperId)
    redrawRef.current()
  }, [wallpaperId, themeMode, themeAccent, customAccentHex])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    registerWallpaperCanvas(canvas)

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    const finePointerQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(hover: hover) and (pointer: fine)')
        : null
    const coarsePointerQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null

    let reducedMotion = reducedMotionQuery?.matches === true
    let finePointer = finePointerQuery?.matches === true
    let isTouchViewport = coarsePointerQuery?.matches === true || window.innerWidth < 768
    let inViewport = true

    let width = 1
    let height = 1
    let canvasLeft = 0
    let canvasTop = 0
    let lockedWidth = 0
    let lockedHeight = 0
    let dpr = 1
    let animTimeSec = 0
    let pendingDtSec = 0
    let lastPaintNowMs = -1000
    let scrollPauseUntilMs = 0
    let bufferResizes = 0
    let resizeDirty = false
    let forceUnlockNext = false
    let needsStaticPaint = false
    let pendingStyleMinHeight: string | null = null
    let pendingClearStyleHeight = false
    canvas.dataset.bufferResizes = '0'

    const getNow = (): number =>
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()

    const targetPtr = { nx: 0.5, ny: 0.5, active: 0 }
    const smoothPtr: WallpaperPointerState = { nx: 0.5, ny: 0.5, active: 0, vx: 0, vy: 0 }

    const initialProps = propsRef.current
    getWallpaperPalette(
      initialProps.themeMode,
      initialProps.themeAccent,
      initialProps.customAccentHex,
      initialProps.wallpaperId
    )

    const applyPendingStyleHeight = (): void => {
      if (pendingClearStyleHeight) {
        pendingClearStyleHeight = false
        if (canvas.style.height !== '') {
          canvas.style.height = ''
        }
      }
      if (pendingStyleMinHeight === null) return
      const targetMinH = pendingStyleMinHeight
      pendingStyleMinHeight = null
      if (canvas.style.minHeight !== targetMinH) {
        canvas.style.minHeight = targetMinH
      }
    }

    /**
     * Замер геометрии через родительский `.site-backdrop-layer` (`height: 100lvh`):
     * строго 1 чтение без мутаций `canvas.style` до чтения -> 0 Forced Synchronous Reflow.
     * На тач-экранах выставляется только `minHeight` (без 100svh-зажима `style.height`), чтобы холст
     * не сжимался при появлении панели и свободно растягивался на `100lvh + safe-area-inset-bottom`.
     */
    const readAndResizeBuffer = (forceUnlock: boolean): boolean => {
      const host = canvas.parentElement ?? canvas
      const rect = host.getBoundingClientRect()
      canvasLeft = rect.left
      canvasTop = rect.top
      const measuredW = Math.max(
        1,
        Math.round(rect.width || document.documentElement.clientWidth || window.innerWidth)
      )
      const viewportH = Math.max(
        1,
        Math.round(window.innerHeight || document.documentElement.clientHeight || 1)
      )
      const naturalH = Math.max(
        1,
        Math.round(rect.height || viewportH),
        viewportH,
        Math.round(window.visualViewport?.height ?? 0)
      )
      isTouchViewport = coarsePointerQuery?.matches === true || measuredW < 768

      let cssW = measuredW
      let cssH = Math.max(1, Math.round(rect.height || viewportH))

      if (isTouchViewport) {
        if (!forceUnlock && lockedWidth > 0 && Math.abs(measuredW - lockedWidth) <= 2) {
          // На мобильных / тач-устройствах при неизменной ширине не уменьшаем ни буфер, ни минимальную CSS-высоту холста
          cssW = lockedWidth
          cssH = Math.max(lockedHeight, naturalH)
          lockedHeight = cssH
        } else {
          cssW = measuredW
          cssH = naturalH
          lockedWidth = cssW
          lockedHeight = cssH
        }
        const targetMinH = `${String(cssH)}px`
        if (canvas.style.minHeight !== targetMinH) {
          pendingStyleMinHeight = targetMinH
        }
        if (canvas.style.height !== '') {
          pendingClearStyleHeight = true
        }
      } else {
        if (canvas.style.minHeight !== '') {
          pendingStyleMinHeight = ''
        }
        if (canvas.style.height !== '') {
          pendingClearStyleHeight = true
        }
        lockedWidth = cssW
        lockedHeight = cssH
      }

      const maxDpr = isTouchViewport ? 1.15 : 1.35
      const rawDpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      const scaleCap = Math.min(
        1,
        Math.sqrt((1366 * 768) / Math.max(1, cssW * rawDpr * cssH * rawDpr))
      )
      const nextDpr = Math.max(0.5, rawDpr * scaleCap)
      const bw = Math.max(1, Math.round(cssW * nextDpr))
      const bh = Math.max(1, Math.round(cssH * nextDpr))

      const changed =
        width !== cssW ||
        height !== cssH ||
        Math.abs(dpr - nextDpr) > 0.0005 ||
        canvas.width !== bw ||
        canvas.height !== bh

      const bufChanged = canvas.width !== bw || canvas.height !== bh
      dpr = nextDpr
      width = cssW
      height = cssH
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
      if (bufChanged) {
        bufferResizes += 1
        canvas.dataset.bufferResizes = String(bufferResizes)
      }
      setWallpaperCssSize(width, height)
      return changed
    }

    const paint = (timeSec: number, ptr: WallpaperPointerState): void => {
      const current = propsRef.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drawSiteWallpaper(
        ctx,
        current.wallpaperId,
        width,
        height,
        current.themeMode,
        current.themeAccent,
        current.customAccentHex,
        timeSec,
        ptr,
        false
      )
      notifyWallpaperFramePainted()
    }

    const shouldAnimate = (): boolean => inViewport && !reducedMotion

    const readSub = masterFrameScheduler.subscribe(
      'READ_LAYOUT',
      () => {
        if (!resizeDirty) {
          readSub.setActive(false)
          return
        }
        const unlock = forceUnlockNext
        resizeDirty = false
        forceUnlockNext = false
        const changed = readAndResizeBuffer(unlock)
        if (pendingStyleMinHeight !== null || pendingClearStyleHeight) {
          writeSub.setActive(true)
        }
        if (changed && !shouldAnimate()) {
          needsStaticPaint = true
          drawSub.setActive(true)
        }
        readSub.setActive(false)
      },
      false
    )

    const drawSub = masterFrameScheduler.subscribe(
      'DRAW_BACKDROP',
      ({ now, dtSec }) => {
        if (!shouldAnimate()) {
          if (needsStaticPaint) {
            needsStaticPaint = false
            lastPaintNowMs = now
            paint(reducedMotion ? 0 : animTimeSec, finePointer ? smoothPtr : RESTING_POINTER)
          }
          drawSub.setActive(false)
          return
        }
        if (now < scrollPauseUntilMs && !needsStaticPaint) {
          pendingDtSec = 0
          return
        }
        pendingDtSec += dtSec

        let ptrSettled = true
        if (finePointer) {
          const dx = targetPtr.nx - smoothPtr.nx
          const dy = targetPtr.ny - smoothPtr.ny
          const da = targetPtr.active - smoothPtr.active
          if (Math.abs(dx) > 0.0002 || Math.abs(dy) > 0.0002 || Math.abs(da) > 0.0005) {
            ptrSettled = false
          }
        }

        if (ptrSettled && !needsStaticPaint && lastPaintNowMs > 0 && now - lastPaintNowMs < 22) {
          return
        }

        const stepDt = Math.min(pendingDtSec > 0 ? pendingDtSec : dtSec, 0.05)
        pendingDtSec = 0
        needsStaticPaint = false

        if (finePointer) {
          if (!ptrSettled) {
            const prevNx = smoothPtr.nx
            const prevNy = smoothPtr.ny
            const dx = targetPtr.nx - smoothPtr.nx
            const dy = targetPtr.ny - smoothPtr.ny
            const da = targetPtr.active - smoothPtr.active
            const lerp = 1 - Math.exp(-5.5 * stepDt)
            smoothPtr.nx += dx * lerp
            smoothPtr.ny += dy * lerp
            smoothPtr.active += da * lerp
            smoothPtr.vx = smoothPtr.nx - prevNx
            smoothPtr.vy = smoothPtr.ny - prevNy
          } else {
            smoothPtr.nx = targetPtr.nx
            smoothPtr.ny = targetPtr.ny
            smoothPtr.active = targetPtr.active
            smoothPtr.vx = 0
            smoothPtr.vy = 0
          }
        }

        animTimeSec += stepDt
        lastPaintNowMs = now
        paint(animTimeSec, finePointer ? smoothPtr : RESTING_POINTER)
      },
      false
    )

    const writeSub = masterFrameScheduler.subscribe(
      'WRITE_DOM',
      () => {
        applyPendingStyleHeight()
        writeSub.setActive(false)
      },
      false
    )

    const syncRunningState = (): void => {
      const active = shouldAnimate()
      drawSub.setActive(active)
      canvas.dataset.animated = active ? '1' : '0'
      if (!active && (typeof document === 'undefined' || !document.hidden)) {
        paint(reducedMotion ? 0 : animTimeSec, RESTING_POINTER)
      }
    }

    redrawRef.current = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        return
      }
      if (!shouldAnimate()) {
        paint(reducedMotion ? 0 : animTimeSec, RESTING_POINTER)
        return
      }
      needsStaticPaint = true
    }

    const onPointerMove = (e: PointerEvent): void => {
      if (!finePointer || reducedMotion || e.pointerType !== 'mouse') return
      if (typeof document !== 'undefined' && document.hidden) return
      const w = Math.max(1, width)
      const h = Math.max(1, height)
      targetPtr.nx = Math.max(0, Math.min(1, (e.clientX - canvasLeft) / w))
      targetPtr.ny = Math.max(0, Math.min(1, (e.clientY - canvasTop) / h))
      targetPtr.active = 1
    }

    const onPointerLeave = (): void => {
      targetPtr.nx = 0.5
      targetPtr.ny = 0.5
      targetPtr.active = 0
    }

    const scheduleResize = (forceUnlock: boolean): void => {
      resizeDirty = true
      if (forceUnlock) {
        lockedWidth = 0
        lockedHeight = 0
        forceUnlockNext = true
      }
      readSub.setActive(true)
    }

    const onResize = (): void => {
      scheduleResize(false)
    }

    const onScroll = (): void => {
      scrollPauseUntilMs = getNow() + 110
    }

    const onOrientationChange = (): void => {
      scheduleResize(true)
    }

    const onReducedMotionChange = (e: MediaQueryListEvent): void => {
      reducedMotion = e.matches
      syncRunningState()
    }

    const onFinePointerChange = (e: MediaQueryListEvent): void => {
      finePointer = e.matches
      if (!finePointer) {
        onPointerLeave()
      }
    }

    let observer: IntersectionObserver | null = null
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0]
          inViewport = entry ? entry.isIntersecting : true
          syncRunningState()
        },
        { threshold: 0.01 }
      )
      observer.observe(canvas)
    }

    let resizeObserver: ResizeObserver | null = null
    let skipInitialRo = true
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (skipInitialRo) {
          skipInitialRo = false
          return
        }
        scheduleResize(false)
      })
      resizeObserver.observe(canvas.parentElement ?? canvas)
    }

    // Однократная стартовая инициализация при монтировании
    readAndResizeBuffer(true)
    applyPendingStyleHeight()
    paint(0, RESTING_POINTER)
    syncRunningState()

    const visualViewport = window.visualViewport
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    visualViewport?.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onOrientationChange, { passive: true })
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange)
    finePointerQuery?.addEventListener('change', onFinePointerChange)

    return () => {
      redrawRef.current = () => undefined
      registerWallpaperCanvas(null)
      readSub.unsubscribe()
      drawSub.unsubscribe()
      writeSub.unsubscribe()
      observer?.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      visualViewport?.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onOrientationChange)
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange)
      finePointerQuery?.removeEventListener('change', onFinePointerChange)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="site-wallpaper-canvas"
      data-testid="site-wallpaper-canvas"
      data-wallpaper={wallpaperId}
      aria-hidden="true"
    />
  )
})
