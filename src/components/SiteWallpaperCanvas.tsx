import { memo, useEffect, useRef } from 'react'
import type { ThemeAccent, ThemeMode, ThemeTone, WallpaperId } from '../types/theme'
import { masterFrameScheduler } from '../utils/frameScheduler'
import {
  notifyWallpaperFramePainted,
  registerWallpaperCanvas
} from '../utils/surfaceMorphBus'
import { drawSiteWallpaper, type WallpaperPointerState } from '../utils/wallpapers'

export interface SiteWallpaperCanvasProps {
  wallpaperId: WallpaperId
  themeMode: ThemeMode
  themeAccent: ThemeAccent
  themeTone: ThemeTone
  holeMode: boolean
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
  themeTone,
  holeMode
}: SiteWallpaperCanvasProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const propsRef = useRef({ wallpaperId, themeMode, themeAccent, themeTone, holeMode })
  const redrawRef = useRef<() => void>(() => undefined)

  useEffect(() => {
    propsRef.current = { wallpaperId, themeMode, themeAccent, themeTone, holeMode }
    redrawRef.current()
  }, [wallpaperId, themeMode, themeAccent, themeTone, holeMode])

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
    let dpr = 1
    let lastElapsedSec = 0

    const targetPtr = { nx: 0.5, ny: 0.5, active: 0 }
    const smoothPtr: WallpaperPointerState = { nx: 0.5, ny: 0.5, active: 0, vx: 0, vy: 0 }

    const resize = (): void => {
      const rect = canvas.getBoundingClientRect()
      const cssW = Math.max(1, Math.round(rect.width || window.innerWidth))
      const cssH = Math.max(1, Math.round(rect.height || window.innerHeight))
      isTouchViewport = coarsePointerQuery?.matches === true || cssW < 768
      const maxDpr = isTouchViewport ? 1.25 : 1.5
      const rawDpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      const scaleCap = Math.min(
        1,
        Math.sqrt((1600 * 900) / Math.max(1, cssW * rawDpr * cssH * rawDpr))
      )
      dpr = Math.max(1, rawDpr * scaleCap)
      width = cssW
      height = cssH
      const bw = Math.max(1, Math.round(cssW * dpr))
      const bh = Math.max(1, Math.round(cssH * dpr))
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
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
        current.themeTone,
        timeSec,
        ptr,
        current.holeMode,
        false
      )
      notifyWallpaperFramePainted()
    }

    const shouldAnimate = (): boolean => inViewport && !reducedMotion

    const subscription = masterFrameScheduler.subscribe(
      'DRAW_BACKDROP',
      ({ dtSec, elapsedSec }) => {
        if (finePointer) {
          const prevNx = smoothPtr.nx
          const prevNy = smoothPtr.ny
          const dx = targetPtr.nx - smoothPtr.nx
          const dy = targetPtr.ny - smoothPtr.ny
          const da = targetPtr.active - smoothPtr.active
          if (Math.abs(dx) > 0.0002 || Math.abs(dy) > 0.0002 || Math.abs(da) > 0.0005) {
            const lerp = 1 - Math.exp(-5.5 * dtSec)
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
        lastElapsedSec = elapsedSec
        paint(elapsedSec, finePointer ? smoothPtr : RESTING_POINTER)
      },
      false
    )

    const syncRunningState = (): void => {
      const active = shouldAnimate()
      subscription.setActive(active)
      canvas.dataset.animated = active ? '1' : '0'
      if (!active) {
        paint(reducedMotion ? 0 : lastElapsedSec, RESTING_POINTER)
      }
    }

    redrawRef.current = () => {
      paint(reducedMotion ? 0 : lastElapsedSec, finePointer ? smoothPtr : RESTING_POINTER)
    }

    const onPointerMove = (e: PointerEvent): void => {
      if (!finePointer || reducedMotion || e.pointerType !== 'mouse') return
      const w = Math.max(1, window.innerWidth)
      const h = Math.max(1, window.innerHeight)
      targetPtr.nx = Math.max(0, Math.min(1, e.clientX / w))
      targetPtr.ny = Math.max(0, Math.min(1, e.clientY / h))
      targetPtr.active = 1
    }

    const onPointerLeave = (): void => {
      targetPtr.nx = 0.5
      targetPtr.ny = 0.5
      targetPtr.active = 0
    }

    const onResize = (): void => {
      resize()
      paint(reducedMotion ? 0 : lastElapsedSec, finePointer ? smoothPtr : RESTING_POINTER)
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

    resize()
    paint(0, RESTING_POINTER)
    syncRunningState()

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange)
    finePointerQuery?.addEventListener('change', onFinePointerChange)

    return () => {
      redrawRef.current = () => undefined
      registerWallpaperCanvas(null)
      subscription.unsubscribe()
      observer?.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('resize', onResize)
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
