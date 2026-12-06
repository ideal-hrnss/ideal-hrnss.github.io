import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import {
  attachLiquidCursorTracker,
  buildMeniscusDisplacementDataUrl,
  computeMeniscusDisplacementRgba,
  CURSOR_SPOT_RADIUS_PX,
  LiquidRefractSvgDefs,
  MENISCUS_MAP_SIZE,
  resetMeniscusCacheForTests,
  type CursorSurfaceElementLike,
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

  it('keeps airy IDEal 1.7 glass tokens and native Dual-Kawase backdrop-filter cascade without blocking SVG filter or CSS raster drop-shadow', () => {
    const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8')
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )
    const layoutCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/layout.css'), 'utf8')
    const stage2Css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/stage2.css'), 'utf8')

    expect(tokensCss).toContain('--glass-header: rgba(10, 10, 12, 0.56);')
    expect(tokensCss).toContain('--glass-card: rgba(8, 8, 10, 0.48);')
    expect(tokensCss).toContain('--glass-popover: rgba(8, 8, 10, 0.64);')
    expect(tokensCss).toContain('--glass-header: rgba(255, 255, 255, 0.66);')
    expect(tokensCss).toContain('--glass-card: rgba(255, 255, 255, 0.62);')
    expect(tokensCss).toContain('--glass-popover: rgba(255, 255, 255, 0.76);')

    // Карточки и скролл-капсула используют быстрый аппаратный мип-уровень Skia blur(12px) saturate(160%)
    expect(surfacesCss).toContain('-webkit-backdrop-filter: blur(12px) saturate(160%);')
    expect(surfacesCss).toContain('backdrop-filter: blur(12px) saturate(160%);')

    // Поповеры и модалки используют чистый нативный GPU Dual-Kawase blur(18px) saturate(175%) без блокирующего SVG-графа
    expect(surfacesCss).toContain('-webkit-backdrop-filter: blur(18px) saturate(175%);')
    expect(surfacesCss).toContain('backdrop-filter: blur(18px) saturate(175%);')
    expect(stage2Css).toContain('-webkit-backdrop-filter: blur(18px) saturate(175%);')
    expect(stage2Css).toContain('backdrop-filter: blur(18px) saturate(175%);')
    expect(surfacesCss).not.toContain('url(#ideal-liquid-meniscus-refract)')
    expect(stage2Css).not.toContain('url(#ideal-liquid-meniscus-refract)')

    // Полноэкранные scrim-подложки модалок не делают двойной полноэкранный GPU blur
    expect(stage2Css).not.toContain('backdrop-filter: blur(8px)')
    expect(stage2Css).not.toContain('-webkit-backdrop-filter: blur(8px)')
    expect(stage2Css).not.toContain('backdrop-filter: blur(14px)')
    expect(layoutCss).not.toContain('backdrop-filter: blur(14px)')

    // 0 растровых CSS filter: (включая drop-shadow) во всех таблицах стилей
    for (const [name, css] of [
      ['tokens.css', tokensCss],
      ['surfaces.css', surfacesCss],
      ['layout.css', layoutCss],
      ['stage2.css', stage2Css]
    ] as const) {
      expect(css, `${name} must have 0 CSS raster filters`).not.toMatch(/(?<!backdrop-)filter\s*:/)
    }
  })

  it('P01: updates local --spot-tx/--spot-ty & data-cursor-hot on hovered .surface-card via READ_LAYOUT -> WRITE_DOM with 0 html style writes and 0 fixed CSS backgrounds', () => {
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
      let rootWriteCount = 0
      const phaseLog: string[] = []

      function createCardMock(
        id: string,
        left: number,
        top: number
      ): {
        readonly el: CursorSurfaceElementLike
        readonly attrs: Map<string, string>
        readonly vars: Map<string, string>
        rectCalls: number
      } {
        const attrs = new Map<string, string>()
        const vars = new Map<string, string>()
        const state = {
          rectCalls: 0,
          attrs,
          vars,
          el: {
            getBoundingClientRect: () => {
              state.rectCalls += 1
              phaseLog.push(`${id}:rect:${String(scheduler.getCurrentPhase())}`)
              return { left, top }
            },
            setAttribute: (name: string, value: string) => {
              attrs.set(name, value)
              phaseLog.push(`${id}:attr:${String(scheduler.getCurrentPhase())}`)
            },
            removeAttribute: (name: string) => {
              attrs.delete(name)
              phaseLog.push(`${id}:rmAttr:${String(scheduler.getCurrentPhase())}`)
            },
            style: {
              setProperty: (prop: string, val: string) => {
                vars.set(prop, val)
                phaseLog.push(`${id}:${prop}:${String(scheduler.getCurrentPhase())}`)
              },
              removeProperty: (prop: string) => {
                vars.delete(prop)
                phaseLog.push(`${id}:rm:${prop}:${String(scheduler.getCurrentPhase())}`)
              }
            }
          }
        }
        return state
      }

      const cardA = createCardMock('cardA', 100, 50)
      const cardB = createCardMock('cardB', 600, 200)

      function createTargetedPointerEvent(
        clientX: number,
        clientY: number,
        matchedCard: CursorSurfaceElementLike | null
      ): PointerEvent {
        const proto: object = globalThis.Event?.prototype ?? Object.prototype
        const ev: PointerEvent = Object.create(proto)
        const targetObj = {
          closest: () => matchedCard
        }
        Object.assign(ev, { clientX, clientY, pointerType: 'mouse' })
        Object.defineProperty(ev, 'target', {
          value: targetObj,
          configurable: true,
          enumerable: true
        })
        return ev
      }

      const fineWin: CursorTrackerWindowLike = {
        matchMedia: () => ({ matches: true }),
        addEventListener: (_type, listener) => {
          harness.moveHandler = listener
        },
        removeEventListener: () => {
          harness.moveHandler = null
        }
      }

      const domDoc: CursorTrackerDocumentLike = {
        documentElement: {
          style: {
            setProperty: () => {
              rootWriteCount += 1
            }
          }
        },
        querySelector: () => cardA.el,
        addEventListener: (_type, listener) => {
          harness.leaveHandler = listener
        },
        removeEventListener: () => {
          harness.leaveHandler = null
        }
      }

      const detach = attachLiquidCursorTracker(scheduler, fineWin, domDoc)

      // 1. Движение по пустому фону вне карточек не будит rAF и не трогает <html>
      harness.moveHandler?.(createTargetedPointerEvent(40, 20, null))
      expect(rafCalls).toBe(0)
      expect(rootWriteCount).toBe(0)

      // 2. Вход на карточку A: 0 синхронных getBoundingClientRect в onPointerMove!
      harness.moveHandler?.(createTargetedPointerEvent(350, 260, cardA.el))
      expect(cardA.rectCalls).toBe(0)
      expect(rafCalls).toBe(1)

      harness.pendingRaf?.(1000)
      expect(rootWriteCount).toBe(0)
      expect(cardA.rectCalls).toBe(1)
      expect(cardA.attrs.get('data-cursor-hot')).toBe('1')
      expect(cardA.vars.get('--spot-tx')).toBe(`${(350 - 100 - CURSOR_SPOT_RADIUS_PX).toFixed(1)}px`)
      expect(cardA.vars.get('--spot-ty')).toBe(`${(260 - 50 - CURSOR_SPOT_RADIUS_PX).toFixed(1)}px`)
      expect(phaseLog).toEqual([
        'cardA:rect:READ_LAYOUT',
        'cardA:attr:WRITE_DOM',
        'cardA:--spot-tx:WRITE_DOM',
        'cardA:--spot-ty:WRITE_DOM'
      ])
      expect(scheduler.getActiveCount()).toBe(0)

      // 3. Повторное движение внутри карточки A без скролла — 0 новых вызовов getBoundingClientRect!
      phaseLog.length = 0
      harness.moveHandler?.(createTargetedPointerEvent(380, 290, cardA.el))
      harness.pendingRaf?.(1016)
      expect(cardA.rectCalls).toBe(1)
      expect(rootWriteCount).toBe(0)
      expect(cardA.vars.get('--spot-tx')).toBe(`${(380 - 100 - CURSOR_SPOT_RADIUS_PX).toFixed(1)}px`)
      expect(cardA.vars.get('--spot-ty')).toBe(`${(290 - 50 - CURSOR_SPOT_RADIUS_PX).toFixed(1)}px`)
      expect(phaseLog).toEqual(['cardA:--spot-tx:WRITE_DOM', 'cardA:--spot-ty:WRITE_DOM'])

      // 4. Переход курсора на карточку B снимает data-cursor-hot с A и активирует B строго в WRITE_DOM
      phaseLog.length = 0
      harness.moveHandler?.(createTargetedPointerEvent(840, 430, cardB.el))
      expect(cardB.rectCalls).toBe(0)
      harness.pendingRaf?.(1032)
      expect(rootWriteCount).toBe(0)
      expect(cardA.attrs.has('data-cursor-hot')).toBe(false)
      expect(cardA.vars.size).toBe(0)
      expect(cardB.rectCalls).toBe(1)
      expect(cardB.attrs.get('data-cursor-hot')).toBe('1')
      expect(cardB.vars.get('--spot-tx')).toBe(`${(840 - 600 - CURSOR_SPOT_RADIUS_PX).toFixed(1)}px`)
      expect(cardB.vars.get('--spot-ty')).toBe(`${(430 - 200 - CURSOR_SPOT_RADIUS_PX).toFixed(1)}px`)

      // 5. Уход курсора из окна очищает карточку B и оставляет documentElement.style нетронутым
      harness.leaveHandler?.()
      harness.pendingRaf?.(1048)
      expect(rootWriteCount).toBe(0)
      expect(cardB.attrs.has('data-cursor-hot')).toBe(false)
      expect(cardB.vars.size).toBe(0)
      expect(scheduler.getActiveCount()).toBe(0)

      detach()
      scheduler.dispose()
    } finally {
      if (origWindow === undefined) {
        Reflect.deleteProperty(globalThis, 'window')
      } else {
        Reflect.set(globalThis, 'window', origWindow)
      }
    }

    // 6. CSS-инварианты P01: 0 background-attachment: fixed и жёсткая GPU-изоляция карточек
    for (const cssFile of ['tokens.css', 'surfaces.css', 'layout.css', 'stage2.css'] as const) {
      const css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles', cssFile), 'utf8')
      expect(css, `${cssFile} must have 0 fixed backgrounds`).not.toMatch(/\)\s*fixed\b/)
      expect(css, `${cssFile} must have 0 background-attachment: fixed`).not.toMatch(
        /background-attachment\s*:\s*fixed/i
      )
      expect(css, `${cssFile} must have 0 root --ideal-cursor vars`).not.toContain(
        '--ideal-cursor-'
      )
    }

    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )
    expect(surfacesCss).toContain(
      'transform: translate3d(var(--spot-tx, -9999px), var(--spot-ty, -9999px), 0);'
    )
    expect(surfacesCss).not.toContain('.preview-window::after')
    expect(surfacesCss).not.toMatch(/\.surface-card\s*\{\s*transform:\s*none/)
  })
})
