import { describe, expect, it, vi } from 'vitest'
import { MasterFrameScheduler, type FrameContext, type FramePhase } from './frameScheduler'

describe('MasterFrameScheduler', () => {
  it('executes subscribed phases in strict 4-phase order and tracks getCurrentPhase()', () => {
    const scheduler = new MasterFrameScheduler()
    const order: string[] = []
    const observedPhases: (FramePhase | null)[] = []

    expect(scheduler.getCurrentPhase()).toBeNull()

    const w = scheduler.subscribe('WRITE_DOM', () => {
      order.push('WRITE_DOM')
      observedPhases.push(scheduler.getCurrentPhase())
    })
    const d = scheduler.subscribe('DRAW_BACKDROP', () => {
      order.push('DRAW_BACKDROP')
      observedPhases.push(scheduler.getCurrentPhase())
    })
    const c = scheduler.subscribe('COMPOSITE_FX', () => {
      order.push('COMPOSITE_FX')
      observedPhases.push(scheduler.getCurrentPhase())
    })
    const r = scheduler.subscribe('READ_LAYOUT', () => {
      order.push('READ_LAYOUT')
      observedPhases.push(scheduler.getCurrentPhase())
    })

    scheduler.runSingleTick(1000)

    expect(order).toEqual(['READ_LAYOUT', 'DRAW_BACKDROP', 'COMPOSITE_FX', 'WRITE_DOM'])
    expect(observedPhases).toEqual(['READ_LAYOUT', 'DRAW_BACKDROP', 'COMPOSITE_FX', 'WRITE_DOM'])
    expect(scheduler.getCurrentPhase()).toBeNull()
    expect(scheduler.getActiveCount()).toBe(4)
    expect(scheduler.getTickCount()).toBe(1)

    w.unsubscribe()
    d.unsubscribe()
    c.unsubscribe()
    r.unsubscribe()
    expect(scheduler.getActiveCount()).toBe(0)
    scheduler.dispose()
  })

  it('reuses a single FrameContext instance across ticks without per-frame object allocations', () => {
    const scheduler = new MasterFrameScheduler()
    const refs: FrameContext[] = []
    const elapsedHistory: number[] = []

    scheduler.subscribe('READ_LAYOUT', (ctx) => {
      refs.push(ctx)
      elapsedHistory.push(ctx.elapsedSec)
    })

    scheduler.runSingleTick(1000)
    scheduler.runSingleTick(1016)
    scheduler.runSingleTick(1032)

    expect(refs.length).toBe(3)
    expect(refs[0]).toBe(refs[1])
    expect(refs[1]).toBe(refs[2])
    expect(elapsedHistory[0]).toBeCloseTo(0, 5)
    expect(elapsedHistory[1]).toBeCloseTo(0.016, 5)
    expect(elapsedHistory[2]).toBeCloseTo(0.032, 5)

    scheduler.dispose()
  })

  it('skips deactivated tasks and tracks active count cleanly', () => {
    const scheduler = new MasterFrameScheduler()
    let calls = 0
    const sub = scheduler.subscribe('DRAW_BACKDROP', () => {
      calls += 1
    })

    scheduler.runSingleTick(100)
    expect(calls).toBe(1)

    sub.setActive(false)
    expect(scheduler.getActiveCount()).toBe(0)
    scheduler.runSingleTick(116)
    expect(calls).toBe(1)

    sub.setActive(true)
    scheduler.runSingleTick(132)
    expect(calls).toBe(2)

    scheduler.dispose()
  })

  it('guarantees 0 rAF calls while hidden and freezes elapsedSec across background pause', () => {
    const origWindow = Reflect.get(globalThis, 'window')
    const origDocument = Reflect.get(globalThis, 'document')

    let rafCounter = 0
    let cancelCounter = 0
    let docHidden = false
    let mockNowMs = 1000
    const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => mockNowMs)
    const mockState: {
      pendingRafCb: ((now: number) => void) | null
      visibilityListener: (() => void) | null
    } = {
      pendingRafCb: null,
      visibilityListener: null
    }

    const mockWindow = {
      requestAnimationFrame: (cb: (now: number) => void): number => {
        rafCounter += 1
        mockState.pendingRafCb = cb
        return rafCounter
      },
      cancelAnimationFrame: (): void => {
        cancelCounter += 1
        mockState.pendingRafCb = null
      },
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined
    }

    const mockDocument = {
      get hidden(): boolean {
        return docHidden
      },
      get visibilityState(): string {
        return docHidden ? 'hidden' : 'visible'
      },
      addEventListener: (type: string, cb: () => void): void => {
        if (type === 'visibilitychange') {
          mockState.visibilityListener = cb
        }
      },
      removeEventListener: (type: string): void => {
        if (type === 'visibilitychange') {
          mockState.visibilityListener = null
        }
      }
    }

    Reflect.set(globalThis, 'window', mockWindow)
    Reflect.set(globalThis, 'document', mockDocument)

    try {
      const scheduler = new MasterFrameScheduler()
      let lastElapsed = -1
      const sub = scheduler.subscribe('DRAW_BACKDROP', ({ elapsedSec }) => {
        lastElapsed = elapsedSec
      })

      expect(rafCounter).toBe(1)
      expect(scheduler.isRunning()).toBe(true)

      // Выполняем первый кадр на t=1000ms
      const firstCb = mockState.pendingRafCb
      expect(firstCb).not.toBeNull()
      firstCb?.(1000)
      expect(lastElapsed).toBeCloseTo(0, 5)
      expect(rafCounter).toBe(2)

      // Переводим вкладку в скрытое состояние -> мгновенный cancelAnimationFrame и 0 новых rAF
      docHidden = true
      mockState.visibilityListener?.()
      expect(cancelCounter).toBe(1)
      expect(scheduler.isRunning()).toBe(false)
      expect(scheduler.isHidden()).toBe(true)

      const rafAtHide = rafCounter
      // Пытаемся дёргать setActive и новые подписки во время скрытой вкладки (эмуляция 3с в фоне)
      sub.setActive(false)
      sub.setActive(true)
      const extraSub = scheduler.subscribe('COMPOSITE_FX', () => undefined, true)
      expect(rafCounter).toBe(rafAtHide)
      expect(mockState.pendingRafCb).toBeNull()

      // Спустя 3000ms возвращаем вкладку в видимое состояние -> плавный старт без скачка времени
      mockNowMs = 4000
      docHidden = false
      mockState.visibilityListener?.()
      expect(scheduler.isHidden()).toBe(false)
      expect(rafCounter).toBe(rafAtHide + 1)
      expect(scheduler.isRunning()).toBe(true)

      mockState.pendingRafCb?.(4016)
      // Пауза ~3000ms компенсирована: elapsedSec не прыгает на +3s
      expect(lastElapsed).toBeLessThan(0.2)

      extraSub.unsubscribe()
      sub.unsubscribe()
      scheduler.dispose()
    } finally {
      nowSpy.mockRestore()
      if (origWindow === undefined) {
        Reflect.deleteProperty(globalThis, 'window')
      } else {
        Reflect.set(globalThis, 'window', origWindow)
      }
      if (origDocument === undefined) {
        Reflect.deleteProperty(globalThis, 'document')
      } else {
        Reflect.set(globalThis, 'document', origDocument)
      }
    }
  })
})
