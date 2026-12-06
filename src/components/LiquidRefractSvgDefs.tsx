import { memo, useEffect, useMemo } from 'react'
import { masterFrameScheduler, type MasterFrameScheduler } from '../utils/frameScheduler'

export const MENISCUS_MAP_SIZE = 64
export const MENISCUS_DISPLACEMENT_SCALE = 18
export const CURSOR_SPOT_RADIUS_PX = 220
export const LIQUID_CURSOR_SURFACE_SELECTOR =
  '.surface-card, .glass-capsule, .surface-popover, .info-clue-card, .support-donate-modal, .legal-modal-shell, .payment-return-banner'
const FINE_POINTER_MEDIA_QUERY = '(hover: hover) and (pointer: fine)'

let cachedMeniscusDataUrl: string | null = null

export interface CursorSurfaceRectLike {
  readonly left: number
  readonly top: number
}

export interface CursorSurfaceElementLike {
  getBoundingClientRect: () => CursorSurfaceRectLike
  setAttribute: (qualifiedName: string, value: string) => void
  removeAttribute: (qualifiedName: string) => void
  readonly style: {
    setProperty: (property: string, value: string) => void
    removeProperty: (property: string) => void
  }
}

export interface CursorPointerEventLike {
  readonly clientX: number
  readonly clientY: number
  readonly pointerType?: string
  readonly target?: EventTarget | null
}

export interface MediaQueryListLike {
  readonly matches: boolean
  addEventListener?: (type: 'change', listener: () => void) => void
  removeEventListener?: (type: 'change', listener: () => void) => void
}

export interface CursorTrackerWindowLike {
  matchMedia?: (query: string) => MediaQueryListLike
  addEventListener: (
    type: 'pointermove',
    listener: (ev: PointerEvent) => void,
    options?: AddEventListenerOptions
  ) => void
  removeEventListener: (type: 'pointermove', listener: (ev: PointerEvent) => void) => void
}

export interface CursorTrackerDocumentLike {
  readonly documentElement: {
    readonly style: {
      setProperty: (property: string, value: string) => void
    }
  }
  readonly querySelector?: (selectors: string) => unknown
  addEventListener: (
    type: 'mouseleave',
    listener: () => void,
    options?: AddEventListenerOptions
  ) => void
  removeEventListener: (type: 'mouseleave', listener: () => void) => void
}

function isCursorSurfaceElementLike(val: unknown): val is CursorSurfaceElementLike {
  if (typeof val !== 'object' || val === null) return false
  if (typeof Reflect.get(val, 'getBoundingClientRect') !== 'function') return false
  if (typeof Reflect.get(val, 'setAttribute') !== 'function') return false
  if (typeof Reflect.get(val, 'removeAttribute') !== 'function') return false
  const styleObj: unknown = Reflect.get(val, 'style')
  if (typeof styleObj !== 'object' || styleObj === null) return false
  return (
    typeof Reflect.get(styleObj, 'setProperty') === 'function' &&
    typeof Reflect.get(styleObj, 'removeProperty') === 'function'
  )
}

function resolveHoveredSurface(target: unknown): CursorSurfaceElementLike | null {
  if (typeof Element !== 'undefined' && target instanceof Element) {
    const found = target.closest(LIQUID_CURSOR_SURFACE_SELECTOR)
    if (typeof HTMLElement !== 'undefined' && found instanceof HTMLElement) {
      return found
    }
    return null
  }
  if (typeof target === 'object' && target !== null) {
    const closestFn: unknown = Reflect.get(target, 'closest')
    if (typeof closestFn === 'function') {
      const found: unknown = closestFn.call(target, LIQUID_CURSOR_SURFACE_SELECTOR)
      if (isCursorSurfaceElementLike(found)) {
        return found
      }
    }
  }
  return null
}

/**
 * Генерирует RGBA-буфер выпуклого профиля мениска Снелла (нейтральный центр 128/128 = 0 искажений,
 * плавный градиент преломления вдоль скруглённой кромки периметра).
 */
export function computeMeniscusDisplacementRgba(size = MENISCUS_MAP_SIZE): Uint8ClampedArray {
  const safeSize = Math.max(8, Math.floor(size))
  const data = new Uint8ClampedArray(safeSize * safeSize * 4)
  const half = (safeSize - 1) * 0.5
  const cornerR = safeSize * 0.22
  const bezelWidth = safeSize * 0.17

  for (let y = 0; y < safeSize; y++) {
    for (let x = 0; x < safeSize; x++) {
      const px = x - half
      const py = y - half
      const bx = half - cornerR
      const by = half - cornerR
      const qx = Math.abs(px) - bx
      const qy = Math.abs(py) - by
      const maxQx = Math.max(qx, 0)
      const maxQy = Math.max(qy, 0)
      const outsideLen = Math.hypot(maxQx, maxQy)
      const d = outsideLen + Math.min(Math.max(qx, qy), 0) - cornerR

      let rCh = 128
      let gCh = 128
      if (d <= 1.5) {
        const edgeDist = Math.max(0, -d)
        const t = Math.min(1, edgeDist / bezelWidth)
        if (t < 1) {
          let gx = 0
          let gy = 0
          if (qx > 0 || qy > 0) {
            const inv = outsideLen > 1e-5 ? 1 / outsideLen : 0
            gx = (px >= 0 ? 1 : -1) * maxQx * inv
            gy = (py >= 0 ? 1 : -1) * maxQy * inv
          } else if (qx > qy) {
            gx = px >= 0 ? 1 : -1
          } else {
            gy = py >= 0 ? 1 : -1
          }
          const curve = Math.pow(1 - t, 2.15)
          rCh = Math.max(0, Math.min(255, Math.round(128 - gx * curve * 116)))
          gCh = Math.max(0, Math.min(255, Math.round(128 - gy * curve * 116)))
        }
      }

      const idx = (y * safeSize + x) * 4
      data[idx] = rCh
      data[idx + 1] = gCh
      data[idx + 2] = 128
      data[idx + 3] = 255
    }
  }

  return data
}

export function resetMeniscusCacheForTests(): void {
  cachedMeniscusDataUrl = null
}

export function buildMeniscusDisplacementDataUrl(doc?: Document): string {
  if (cachedMeniscusDataUrl !== null && cachedMeniscusDataUrl.length > 0) {
    return cachedMeniscusDataUrl
  }
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (!targetDoc || typeof targetDoc.createElement !== 'function') {
    return ''
  }

  const size = MENISCUS_MAP_SIZE
  const canvas = targetDoc.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx || typeof ctx.createImageData !== 'function' || typeof ctx.putImageData !== 'function') {
    return ''
  }

  const img = ctx.createImageData(size, size)
  img.data.set(computeMeniscusDisplacementRgba(size))
  ctx.putImageData(img, 0, 0)

  try {
    const encoded = canvas.toDataURL('image/png')
    if (encoded.startsWith('data:image/png')) {
      cachedMeniscusDataUrl = encoded
      return encoded
    }
  } catch {
    return ''
  }
  return ''
}

/**
 * Подписывает локальный GPU-композитный курсорный блик (`transform: translate3d`) строго
 * на одну активную плашку под курсором через фазы `READ_LAYOUT` -> `WRITE_DOM`
 * планировщика `MasterFrameScheduler`. На живой странице `document.documentElement.style`
 * никогда не мутируется (`0` глобальных Style Recalc и `0` вызовов rAF в покое / на тач-экранах).
 */
export function attachLiquidCursorTracker(
  scheduler: MasterFrameScheduler = masterFrameScheduler,
  win?: CursorTrackerWindowLike,
  doc?: CursorTrackerDocumentLike
): () => void {
  const targetWin: CursorTrackerWindowLike | undefined =
    win ?? (typeof window !== 'undefined' ? window : undefined)
  const targetDoc: CursorTrackerDocumentLike | undefined =
    doc ?? (typeof document !== 'undefined' ? document : undefined)
  if (!targetWin || !targetDoc) {
    return () => undefined
  }

  const isLegacyRootFallbackDoc =
    doc !== undefined &&
    (typeof Document === 'undefined' || !(doc instanceof Document)) &&
    typeof doc.querySelector !== 'function'

  const rootStyle = targetDoc.documentElement.style
  const mq =
    typeof targetWin.matchMedia === 'function'
      ? targetWin.matchMedia(FINE_POINTER_MEDIA_QUERY)
      : null

  let pendingX = -9999
  let pendingY = -9999
  let pointerDirty = false
  let rectDirty = true
  let hasCachedRect = false
  let cachedLeft = 0
  let cachedTop = 0
  let nextHoveredEl: CursorSurfaceElementLike | null = null
  let activeEl: CursorSurfaceElementLike | null = null
  let prevHotEl: CursorSurfaceElementLike | null = null
  let listenersAttached = false

  const clearSurfaceHotState = (el: CursorSurfaceElementLike): void => {
    el.removeAttribute('data-cursor-hot')
    el.style.removeProperty('--spot-tx')
    el.style.removeProperty('--spot-ty')
  }

  const readSub = scheduler.subscribe(
    'READ_LAYOUT',
    () => {
      if (
        !isLegacyRootFallbackDoc &&
        nextHoveredEl !== null &&
        (rectDirty || !hasCachedRect || nextHoveredEl !== activeEl)
      ) {
        const rect = nextHoveredEl.getBoundingClientRect()
        cachedLeft = rect.left
        cachedTop = rect.top
        activeEl = nextHoveredEl
        hasCachedRect = true
        rectDirty = false
      }
      readSub.setActive(false)
    },
    false
  )

  const writeSub = scheduler.subscribe(
    'WRITE_DOM',
    () => {
      if (!pointerDirty) {
        writeSub.setActive(false)
        return
      }
      pointerDirty = false

      if (isLegacyRootFallbackDoc) {
        rootStyle.setProperty('--ideal-cursor-x', `${pendingX.toFixed(1)}px`)
        rootStyle.setProperty('--ideal-cursor-y', `${pendingY.toFixed(1)}px`)
        writeSub.setActive(false)
        return
      }

      if (prevHotEl !== null && prevHotEl !== nextHoveredEl) {
        clearSurfaceHotState(prevHotEl)
        prevHotEl = null
      }

      if (nextHoveredEl !== null && hasCachedRect) {
        const tx = pendingX - cachedLeft - CURSOR_SPOT_RADIUS_PX
        const ty = pendingY - cachedTop - CURSOR_SPOT_RADIUS_PX
        if (prevHotEl !== nextHoveredEl) {
          nextHoveredEl.setAttribute('data-cursor-hot', '1')
          prevHotEl = nextHoveredEl
        }
        nextHoveredEl.style.setProperty('--spot-tx', `${tx.toFixed(1)}px`)
        nextHoveredEl.style.setProperty('--spot-ty', `${ty.toFixed(1)}px`)
      }

      writeSub.setActive(false)
    },
    false
  )

  const markRectDirty = (): void => {
    rectDirty = true
  }

  const onPointerMove = (ev: PointerEvent): void => {
    if (ev.pointerType === 'touch') return
    pendingX = ev.clientX
    pendingY = ev.clientY

    if (isLegacyRootFallbackDoc) {
      pointerDirty = true
      writeSub.setActive(true)
      return
    }

    const hit = resolveHoveredSurface(ev.target)
    if (hit !== nextHoveredEl) {
      nextHoveredEl = hit
      if (hit !== null) {
        rectDirty = true
      } else {
        activeEl = null
        hasCachedRect = false
      }
    }

    if (hit === null && prevHotEl === null) {
      return
    }

    pointerDirty = true
    if (hit !== null && (rectDirty || !hasCachedRect || hit !== activeEl)) {
      readSub.setActive(true)
    }
    writeSub.setActive(true)
  }

  const onMouseLeave = (): void => {
    pendingX = -9999
    pendingY = -9999

    if (isLegacyRootFallbackDoc) {
      pointerDirty = true
      writeSub.setActive(true)
      return
    }

    nextHoveredEl = null
    activeEl = null
    hasCachedRect = false
    if (prevHotEl !== null) {
      pointerDirty = true
      writeSub.setActive(true)
    }
  }

  const syncPointerListeners = (): void => {
    const shouldAttach = mq !== null && mq.matches === true
    if (shouldAttach && !listenersAttached) {
      targetWin.addEventListener('pointermove', onPointerMove, { passive: true })
      targetDoc.addEventListener('mouseleave', onMouseLeave, { passive: true })
      if (typeof EventTarget !== 'undefined' && targetWin instanceof EventTarget) {
        targetWin.addEventListener('scroll', markRectDirty, { passive: true, capture: true })
        targetWin.addEventListener('resize', markRectDirty, { passive: true })
      }
      listenersAttached = true
    } else if (!shouldAttach && listenersAttached) {
      targetWin.removeEventListener('pointermove', onPointerMove)
      targetDoc.removeEventListener('mouseleave', onMouseLeave)
      if (typeof EventTarget !== 'undefined' && targetWin instanceof EventTarget) {
        targetWin.removeEventListener('scroll', markRectDirty, true)
        targetWin.removeEventListener('resize', markRectDirty)
      }
      listenersAttached = false
      pointerDirty = false
      readSub.setActive(false)
      writeSub.setActive(false)
      if (isLegacyRootFallbackDoc) {
        rootStyle.setProperty('--ideal-cursor-x', '-9999px')
        rootStyle.setProperty('--ideal-cursor-y', '-9999px')
      } else if (prevHotEl !== null) {
        clearSurfaceHotState(prevHotEl)
        prevHotEl = null
      }
      nextHoveredEl = null
      activeEl = null
      hasCachedRect = false
    }
  }

  syncPointerListeners()
  if (mq && typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', syncPointerListeners)
  }

  return () => {
    if (mq && typeof mq.removeEventListener === 'function') {
      mq.removeEventListener('change', syncPointerListeners)
    }
    if (listenersAttached) {
      targetWin.removeEventListener('pointermove', onPointerMove)
      targetDoc.removeEventListener('mouseleave', onMouseLeave)
      if (typeof EventTarget !== 'undefined' && targetWin instanceof EventTarget) {
        targetWin.removeEventListener('scroll', markRectDirty, true)
        targetWin.removeEventListener('resize', markRectDirty)
      }
      listenersAttached = false
    }
    if (!isLegacyRootFallbackDoc && prevHotEl !== null) {
      clearSurfaceHotState(prevHotEl)
      prevHotEl = null
    }
    nextHoveredEl = null
    activeEl = null
    readSub.unsubscribe()
    writeSub.unsubscribe()
  }
}

export const LiquidRefractSvgDefs = memo(function LiquidRefractSvgDefs(): React.JSX.Element {
  const meniscusUrl = useMemo(() => buildMeniscusDisplacementDataUrl(), [])

  useEffect(() => {
    return attachLiquidCursorTracker()
  }, [])

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-testid="ideal-liquid-refract-defs"
      style={{
        position: 'fixed',
        width: 0,
        height: 0,
        pointerEvents: 'none',
        overflow: 'hidden'
      }}
    >
      <defs>
        <filter
          id="ideal-liquid-meniscus-refract"
          x="-4%"
          y="-4%"
          width="108%"
          height="108%"
          colorInterpolationFilters="sRGB"
        >
          {meniscusUrl ? (
            <>
              <feImage
                href={meniscusUrl}
                x="0%"
                y="0%"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result="meniscusMap"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="meniscusMap"
                scale={MENISCUS_DISPLACEMENT_SCALE}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </>
          ) : (
            <feOffset in="SourceGraphic" dx={0} dy={0} />
          )}
        </filter>
      </defs>
    </svg>
  )
})
