import { describe, expect, it } from 'vitest'
import { ACCENT_SPECS, isWallpaperId, WALLPAPER_IDS } from '../types/theme'
import { getWallpaperPalette, WALLPAPER_CATALOG } from './wallpapers'

describe('wallpapers catalog & palettes', () => {
  it('contains all 6 official IDEal vector wallpapers strictly in 00..05 order', () => {
    expect(WALLPAPER_IDS).toEqual([
      'kinetic-silk',
      'cybersigilism-gothic',
      'orbital-astrolabe',
      'neural-constellation',
      'neo-tokyo-sumi-e',
      'sacred-alchemy-mandala'
    ])
    expect(WALLPAPER_CATALOG.map((item) => item.badge)).toEqual([
      '00',
      '01',
      '02',
      '03',
      '04',
      '05'
    ])
    expect(WALLPAPER_CATALOG.map((item) => item.id)).toEqual(WALLPAPER_IDS)
    for (const id of WALLPAPER_IDS) {
      expect(isWallpaperId(id)).toBe(true)
    }
    expect(isWallpaperId('unknown-scene')).toBe(false)
  })

  it('uses pure achromatic bases #000000 for dark and #FFFFFF for light across all 6 wallpapers and all 20 accent combinations', () => {
    const modes = ['dark', 'light'] as const
    const tones = ['acid', 'soft'] as const
    let comboCount = 0

    for (const mode of modes) {
      for (const tone of tones) {
        for (const spec of ACCENT_SPECS) {
          comboCount += 1
          for (const wp of WALLPAPER_IDS) {
            const palette = getWallpaperPalette(mode, spec.id, tone, wp)
            expect(palette.bgStart).toBe(mode === 'light' ? '#FFFFFF' : '#000000')
            expect(palette.primary).toMatch(/^#[0-9A-Fa-f]{6}$/)
            expect(palette.secondary).toMatch(/^#[0-9A-Fa-f]{6}$/)
            expect(palette.primaryRgb).toHaveLength(3)
            expect(palette.secondaryRgb).toHaveLength(3)
          }
        }
      }
    }

    expect(comboCount).toBe(20)
  })
})
