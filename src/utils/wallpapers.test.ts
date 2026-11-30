import { describe, expect, it } from 'vitest'
import { ACCENT_SPECS, WALLPAPER_IDS } from '../types/theme'
import { getWallpaperPalette } from './wallpapers'

describe('getWallpaperPalette', () => {
  it('uses pure achromatic bases #000000 for dark and #FFFFFF for light across all accents', () => {
    for (const spec of ACCENT_SPECS) {
      for (const wp of WALLPAPER_IDS) {
        const darkAcid = getWallpaperPalette('dark', spec.id, 'acid', wp)
        const lightSoft = getWallpaperPalette('light', spec.id, 'soft', wp)
        expect(darkAcid.bgStart).toBe('#000000')
        expect(lightSoft.bgStart).toBe('#FFFFFF')
      }
    }
  })
})
