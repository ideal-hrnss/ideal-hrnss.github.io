import { describe, expect, it } from 'vitest'
import { computeInfoCluePlacement } from './infoCluePosition'

describe('computeInfoCluePlacement', () => {
  const viewports = [
    { w: 320, h: 640 },
    { w: 360, h: 800 },
    { w: 390, h: 844 },
    { w: 768, h: 1024 },
    { w: 1440, h: 900 }
  ] as const

  it('guarantees 0px viewport clipping across all corners on 320px..1440px screens', () => {
    const margin = 12
    for (const vp of viewports) {
      const triggers = [
        { left: 4, top: 8, right: 48, bottom: 52, width: 44, height: 44 },
        { left: vp.w - 48, top: 8, right: vp.w - 4, bottom: 52, width: 44, height: 44 },
        { left: 8, top: vp.h - 56, right: 52, bottom: vp.h - 12, width: 44, height: 44 },
        { left: vp.w - 50, top: vp.h - 56, right: vp.w - 6, bottom: vp.h - 12, width: 44, height: 44 },
        { left: vp.w * 0.5 - 12, top: vp.h * 0.5 - 12, right: vp.w * 0.5 + 12, bottom: vp.h * 0.5 + 12, width: 24, height: 24 }
      ]

      for (const trigger of triggers) {
        const res = computeInfoCluePlacement({
          trigger,
          cardWidth: 312,
          cardHeight: 168,
          viewportWidth: vp.w,
          viewportHeight: vp.h,
          margin
        })

        expect(res.left).toBeGreaterThanOrEqual(margin)
        expect(res.left + res.width).toBeLessThanOrEqual(vp.w - margin)
        expect(res.top).toBeGreaterThanOrEqual(margin)
        expect(res.top + 168).toBeLessThanOrEqual(vp.h - margin)
        expect(res.originX).toBeGreaterThanOrEqual(16)
        expect(res.originX).toBeLessThanOrEqual(res.width - 16)
      }
    }
  })

  it('flips above the trigger when insufficient space exists below', () => {
    const res = computeInfoCluePlacement({
      trigger: { left: 160, top: 720, right: 184, bottom: 744, width: 24, height: 24 },
      cardWidth: 312,
      cardHeight: 180,
      viewportWidth: 390,
      viewportHeight: 844
    })

    expect(res.placement).toBe('top')
    expect(res.originY).toBe('bottom')
    expect(res.top + 180).toBeLessThanOrEqual(720)
  })
})
