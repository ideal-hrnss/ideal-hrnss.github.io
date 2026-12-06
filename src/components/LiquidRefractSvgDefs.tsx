import { memo, useEffect, useMemo } from 'react'
import { masterFrameScheduler, type MasterFrameScheduler } from '../utils/frameScheduler'

export const MENISCUS_MAP_SIZE = 64
export const MENISCUS_DISPLACEMENT_SCALE = 18
const FINE_POINTER_MEDIA_QUERY = '(hover: hover) and (pointer: fine)'

let cachedMeniscusDataUrl: string | null = null

export interface CursorPointerEventLike {
  readonly clientX: number
  readonly clientY: number
  readonly pointerType?: string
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
  addEventListener: (
    type: 'mouseleave',
    listener: () => void,
    options?: AddEventListenerOptions
  ) => void
  removeEventListener: (type: 'mouseleave', listener: () => void) => void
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
 * Подписывает обновление `--ideal-cursor-x` / `--ideal-cursor-y` строго на фазу `WRITE_DOM`
 * планировщика `MasterFrameScheduler`. Активируется исключительно на кадр движения мыши
 * при `(hover: hover) and (pointer: fine)` — 0 вызовов rAF в покое и на тач-экранах.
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

  const rootStyle = targetDoc.documentElement.style
  const mq =
    typeof targetWin.matchMedia === 'function'
      ? targetWin.matchMedia(FINE_POINTER_MEDIA_QUERY)
      : null

  let pendingX = -9999
  let pendingY = -9999
  let dirty = false
  let listenersAttached = false

  const cursorSub = scheduler.subscribe(
    'WRITE_DOM',
    () => {
      if (!dirty) {
        cursorSub.setActive(false)
        return
      }
      dirty = false
      rootStyle.setProperty('--ideal-cursor-x', `${pendingX.toFixed(1)}px`)
      rootStyle.setProperty('--ideal-cursor-y', `${pendingY.toFixed(1)}px`)
      cursorSub.setActive(false)
    },
    false
  )

  const onPointerMove = (ev: PointerEvent): void => {
    if (ev.pointerType === 'touch') return
    pendingX = ev.clientX
    pendingY = ev.clientY
    dirty = true
    cursorSub.setActive(true)
  }

  const onMouseLeave = (): void => {
    pendingX = -9999
    pendingY = -9999
    dirty = true
    cursorSub.setActive(true)
  }

  const syncPointerListeners = (): void => {
    const shouldAttach = mq !== null && mq.matches === true
    if (shouldAttach && !listenersAttached) {
      targetWin.addEventListener('pointermove', onPointerMove, { passive: true })
      targetDoc.addEventListener('mouseleave', onMouseLeave, { passive: true })
      listenersAttached = true
    } else if (!shouldAttach && listenersAttached) {
      targetWin.removeEventListener('pointermove', onPointerMove)
      targetDoc.removeEventListener('mouseleave', onMouseLeave)
      listenersAttached = false
      dirty = false
      cursorSub.setActive(false)
      rootStyle.setProperty('--ideal-cursor-x', '-9999px')
      rootStyle.setProperty('--ideal-cursor-y', '-9999px')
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
      listenersAttached = false
    }
    cursorSub.unsubscribe()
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
