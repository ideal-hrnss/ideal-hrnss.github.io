import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import {
  attachLiquidCursorTracker,
  buildMeniscusDisplacementDataUrl,
  computeMeniscusDisplacementRgba,
  LiquidRefractSvgDefs,
  MENISCUS_MAP_SIZE,
  resetMeniscusCacheForTests,
  type CursorTrackerDocumentLike,
  type CursorTrackerWindowLike
} from '../components/LiquidRefractSvgDefs'
import { MasterFrameScheduler, type FramePhase } from '../utils/frameScheduler'

describe('D01: IDEal 1.7 Snell meniscus SVG filter & zero-idle cursor optics', () => {
  afterEach(() => {
    resetMeniscusCacheForTests()
  })

  it('computes a 64x64 convex Snell meniscus displacement map with neutral 0-distortion center', () => {
    const rgba = computeMeniscusDisplacementRgba(MENISCUS_MAP_SIZE)
    expect(rgba.length).toBe(MENISCUS_MAP_SIZE * MENISCUS_MAP_SIZE * 4)

    const centerIdx = (32 * MENISCUS_MAP_SIZE + 32) * 4
    expect(rgba[centerIdx]).toBe(128)
    expect(rgba[centerIdx + 1]).toBe(128)
    expect(rgba[centerIdx + 2]).toBe(128)
    expect(rgba[centerIdx + 3]).toBe(255)

    // Верхняя кромка мениска преломляет по оси Y (канал G смещён от 128), сохраняя нейтральный R=128
    const topBezelIdx = (2 * MENISCUS_MAP_SIZE + 32) * 4
    expect(rgba[topBezelIdx]).toBe(128)
    expect(rgba[topBezelIdx + 1]).toBeGreaterThan(150)

    // Левая кромка мениска преломляет по оси X (канал R смещён от 128), сохраняя нейтральный G=128
    const leftBezelIdx = (32 * MENISCUS_MAP_SIZE + 2) * 4
    expect(rgba[leftBezelIdx]).toBeGreaterThan(150)
    expect(rgba[leftBezelIdx + 1]).toBe(128)
  })

  it('renders #ideal-liquid-meniscus-refract filter with feImage + feDisplacementMap when canvas data URL is available and mounts in App', () => {
    const origDocument = Reflect.get(globalThis, 'document')
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        createImageData: (w: number, h: number) => ({
          data: new Uint8ClampedArray(w * h * 4)
        }),
        putImageData: (): void => undefined
      }),
      toDataURL: () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ'
    }
    const mockDoc = {
      createElement: (tag: string) => (tag === 'canvas' ? mockCanvas : null)
    }

    Reflect.set(globalThis, 'document', mockDoc)
    try {
      resetMeniscusCacheForTests()
      const url = buildMeniscusDisplacementDataUrl()
      expect(url.startsWith('data:image/png;base64,')).toBe(true)

      const svgMarkup = renderToStaticMarkup(<LiquidRefractSvgDefs />)
      expect(svgMarkup).toContain('data-testid="ideal-liquid-refract-defs"')
      expect(svgMarkup).toContain('id="ideal-liquid-meniscus-refract"')
      expect(svgMarkup).toContain('<feImage')
      expect(svgMarkup).toContain('result="meniscusMap"')
      expect(svgMarkup).toContain('<feDisplacementMap')
      expect(svgMarkup).toContain('scale="18"')
      expect(svgMarkup).toContain('xChannelSelector="R"')
      expect(svgMarkup).toContain('yChannelSelector="G"')
    } finally {
      if (origDocument === undefined) {
        Reflect.deleteProperty(globalThis, 'document')
      } else {
        Reflect.set(globalThis, 'document', origDocument)
      }
      resetMeniscusCacheForTests()
    }

    const appHtml = renderToStaticMarkup(<App />)
    expect(appHtml).toContain('data-testid="ideal-liquid-refract-defs"')
    expect(appHtml).toContain('id="ideal-liquid-meniscus-refract"')
  })

  it('updates --ideal-cursor-x/y strictly in WRITE_DOM on fine pointer and guarantees 0 idle / touch rAF ticks', () => {
    const origWindow = Reflect.get(globalThis, 'window')
    let rafCalls = 0
    const harness: {
      pendingRaf: ((now: number) => void) | null
      moveHandler: ((ev: PointerEvent) => void) | null
      leaveHandler: (() => void) | null
    } = {
      pendingRaf: null,
      moveHandler: null,
      leaveHandler: null
    }

    function createPointerEventMock(
      clientX: number,
      clientY: number,
      pointerType: string
    ): PointerEvent {
      const proto: object = globalThis.Event?.prototype ?? Object.prototype
      const ev: PointerEvent = Object.create(proto)
      Object.assign(ev, { clientX, clientY, pointerType })
      return ev
    }

    Reflect.set(globalThis, 'window', {
      requestAnimationFrame: (cb: (now: number) => void): number => {
        rafCalls += 1
        harness.pendingRaf = cb
        return rafCalls
      },
      cancelAnimationFrame: (): void => {
        harness.pendingRaf = null
      },
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined
    })

    try {
      const scheduler = new MasterFrameScheduler()
      const cssVars = new Map<string, string>()
      const writePhases: (FramePhase | null)[] = []

      const fineWin: CursorTrackerWindowLike = {
        matchMedia: () => ({ matches: true }),
        addEventListener: (_type, listener) => {
          harness.moveHandler = listener
        },
        removeEventListener: () => {
          harness.moveHandler = null
        }
      }

      const mockDoc: CursorTrackerDocumentLike = {
        documentElement: {
          style: {
            setProperty: (prop, val) => {
              cssVars.set(prop, val)
              writePhases.push(scheduler.getCurrentPhase())
            }
          }
        },
        addEventListener: (_type, listener) => {
          harness.leaveHandler = listener
        },
        removeEventListener: () => {
          harness.leaveHandler = null
        }
      }

      const detach = attachLiquidCursorTracker(scheduler, fineWin, mockDoc)

      // 1. В покое сразу после монтирования — 0 вызовов rAF и 0 активных задач
      expect(rafCalls).toBe(0)
      expect(scheduler.getActiveCount()).toBe(0)
      expect(scheduler.isRunning()).toBe(false)

      // 2. Тач-событие игнорируется — 0 вызовов rAF
      harness.moveHandler?.(createPointerEventMock(120, 240, 'touch'))
      expect(rafCalls).toBe(0)
      expect(scheduler.getActiveCount()).toBe(0)

      // 3. Движение мыши активирует ровно 1 кадр WRITE_DOM и сразу деактивирует подписку
      harness.moveHandler?.(createPointerEventMock(412.4, 188.6, 'mouse'))
      expect(rafCalls).toBe(1)
      expect(scheduler.getActiveCount()).toBe(1)
      expect(cssVars.size).toBe(0)

      harness.pendingRaf?.(1000)

      expect(cssVars.get('--ideal-cursor-x')).toBe('412.4px')
      expect(cssVars.get('--ideal-cursor-y')).toBe('188.6px')
      expect(writePhases).toEqual(['WRITE_DOM', 'WRITE_DOM'])
      // После завершения кадра — 0 повторных rAF в покое!
      expect(scheduler.getActiveCount()).toBe(0)
      expect(rafCalls).toBe(1)

      // 4. Уход курсора за пределы окна сбрасывает координаты в WRITE_DOM и снова засыпает
      harness.leaveHandler?.()
      expect(rafCalls).toBe(2)
      harness.pendingRaf?.(1016)
      expect(cssVars.get('--ideal-cursor-x')).toBe('-9999.0px')
      expect(cssVars.get('--ideal-cursor-y')).toBe('-9999.0px')
      expect(scheduler.getActiveCount()).toBe(0)
      expect(rafCalls).toBe(2)

      detach()

      // 5. На тач-устройствах ((hover: none)) слушатель pointermove даже не подписывается -> 0 rAF
      let coarseMoveAttached = false
      const coarseWin: CursorTrackerWindowLike = {
        matchMedia: () => ({ matches: false }),
        addEventListener: () => {
          coarseMoveAttached = true
        },
        removeEventListener: () => undefined
      }
      const detachCoarse = attachLiquidCursorTracker(scheduler, coarseWin, mockDoc)
      expect(coarseMoveAttached).toBe(false)
      expect(rafCalls).toBe(2)
      detachCoarse()
      scheduler.dispose()
    } finally {
      if (origWindow === undefined) {
        Reflect.deleteProperty(globalThis, 'window')
      } else {
        Reflect.set(globalThis, 'window', origWindow)
      }
    }
  })

  it('keeps airy IDEal 1.7 glass tokens and progressive SVG refraction fallback order in CSS', () => {
    const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8')
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )

    expect(tokensCss).toContain('--glass-header: rgba(10, 10, 12, 0.56);')
    expect(tokensCss).toContain('--glass-card: rgba(8, 8, 10, 0.48);')
    expect(tokensCss).toContain('--glass-popover: rgba(8, 8, 10, 0.64);')
    expect(tokensCss).toContain('--glass-header: rgba(255, 255, 255, 0.66);')
    expect(tokensCss).toContain('--glass-card: rgba(255, 255, 255, 0.62);')
    expect(tokensCss).toContain('--glass-popover: rgba(255, 255, 255, 0.76);')

    const webkitIdx = surfacesCss.lastIndexOf('-webkit-backdrop-filter: blur(22px) saturate(180%);')
    const svgUrlIdx = surfacesCss.indexOf(
      'backdrop-filter: url(#ideal-liquid-meniscus-refract) blur(22px) saturate(180%);'
    )
    expect(webkitIdx).toBeGreaterThan(-1)
    expect(svgUrlIdx).toBeGreaterThan(webkitIdx)
  })
})
