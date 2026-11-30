import { describe, expect, it } from 'vitest'
import { MasterFrameScheduler } from './frameScheduler'

describe('MasterFrameScheduler', () => {
  it('executes subscribed phases in strict 4-phase order', () => {
    const scheduler = new MasterFrameScheduler()
    const order: string[] = []

    const w = scheduler.subscribe('WRITE_DOM', () => order.push('WRITE_DOM'))
    const d = scheduler.subscribe('DRAW_BACKDROP', () => order.push('DRAW_BACKDROP'))
    const c = scheduler.subscribe('COMPOSITE_FX', () => order.push('COMPOSITE_FX'))
    const r = scheduler.subscribe('READ_LAYOUT', () => order.push('READ_LAYOUT'))

    scheduler.runSingleTick(1000)

    expect(order).toEqual(['READ_LAYOUT', 'DRAW_BACKDROP', 'COMPOSITE_FX', 'WRITE_DOM'])
    expect(scheduler.getActiveCount()).toBe(4)

    w.unsubscribe()
    d.unsubscribe()
    c.unsubscribe()
    r.unsubscribe()
    expect(scheduler.getActiveCount()).toBe(0)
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
})
