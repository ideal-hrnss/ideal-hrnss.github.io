import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ACCENT_IDS,
  isWallpaperId,
  WALLPAPER_IDS,
  type ThemeMode,
  type WallpaperId
} from '../types/theme'
import { pickerHsvToHex } from '../utils/themeAccents'
import {
  drawSiteWallpaper,
  getWallpaperPalette,
  renderWallpaperThumbnail,
  WALLPAPER_CATALOG,
  type WallpaperDrawContext,
  type WallpaperPointerState
} from '../utils/wallpapers'

interface RecordedContext {
  readonly ctx: WallpaperDrawContext
  readonly strokeColors: string[]
  readonly fillColors: string[]
  readonly gradientStops: string[]
  readonly getSaveDepth: () => number
  readonly getOpCount: () => number
  readonly getCenterMoveCount: () => number
}

function createMockGradient(stops: string[]): CanvasGradient {
  return {
    addColorStop(_offset: number, color: string): void {
      stops.push(color)
    }
  }
}

function createRecordingWallpaperContext(): RecordedContext {
  let saveDepth = 0
  let opCount = 0
  let centerMoveCount = 0
  let tx = 0
  let ty = 0
  const stack: Array<{ tx: number; ty: number }> = []
  const strokeColors: string[] = []
  const fillColors: string[] = []
  const gradientStops: string[] = []

  const ctx: WallpaperDrawContext = {
    strokeStyle: '#000000',
    fillStyle: '#000000',
    lineCap: 'butt',
    lineJoin: 'miter',
    lineWidth: 1,
    globalAlpha: 1,
    lineDashOffset: 0,
    save(): void {
      saveDepth += 1
      stack.push({ tx, ty })
    },
    restore(): void {
      saveDepth -= 1
      const popped = stack.pop()
      if (popped) {
        tx = popped.tx
        ty = popped.ty
      }
    },
    translate(x: number, y: number): void {
      tx += x
      ty += y
    },
    scale(_x: number, _y: number): void {
      opCount += 1
    },
    rotate(_angle: number): void {
      opCount += 1
    },
    beginPath(): void {
      opCount += 1
    },
    closePath(): void {
      opCount += 1
    },
    moveTo(x: number, y: number): void {
      opCount += 1
      if (Math.hypot(tx + x - 960, ty + y - 540) < 220) {
        centerMoveCount += 1
      }
    },
    lineTo(_x: number, _y: number): void {
      opCount += 1
    },
    bezierCurveTo(): void {
      opCount += 1
    },
    quadraticCurveTo(): void {
      opCount += 1
    },
    arc(): void {
      opCount += 1
    },
    ellipse(): void {
      opCount += 1
    },
    fillRect(): void {
      opCount += 1
      if (typeof ctx.fillStyle === 'string') {
        fillColors.push(ctx.fillStyle)
      }
    },
    strokeRect(): void {
      opCount += 1
      if (typeof ctx.strokeStyle === 'string') {
        strokeColors.push(ctx.strokeStyle)
      }
    },
    clearRect(): void {
      opCount += 1
    },
    setLineDash(): void {
      opCount += 1
    },
    stroke(): void {
      opCount += 1
      if (typeof ctx.strokeStyle === 'string') {
        strokeColors.push(ctx.strokeStyle)
      }
    },
    fill(): void {
      opCount += 1
      if (typeof ctx.fillStyle === 'string') {
        fillColors.push(ctx.fillStyle)
      }
    },
    createLinearGradient(): CanvasGradient {
      return createMockGradient(gradientStops)
    },
    createRadialGradient(): CanvasGradient {
      return createMockGradient(gradientStops)
    },
    drawImage(): void {
      opCount += 1
    }
  }

  return {
    ctx,
    strokeColors,
    fillColors,
    gradientStops,
    getSaveDepth: () => saveDepth,
    getOpCount: () => opCount,
    getCenterMoveCount: () => centerMoveCount
  }
}

function isPureAchromaticHex(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return false
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return r === g && g === b
}

describe('S2-C: 6 vector wallpapers (00..05), pure achromatic base, live Custom HEX & 16:9 thumbnails', () => {
  const modes: readonly ThemeMode[] = ['dark', 'light']
  const idlePtr: WallpaperPointerState = { nx: 0.5, ny: 0.5, active: 0, vx: 0, vy: 0 }
  const activePtr: WallpaperPointerState = { nx: 0.64, ny: 0.38, active: 1, vx: 0.015, vy: -0.01 }

  it('registers all 6 canonical IDEal 1.7 vector presets (00..05) and rejects legacy IDs', () => {
    expect(WALLPAPER_IDS).toEqual([
      'kinetic-silk',
      'cybersigilism-gothic',
      'orbital-astrolabe',
      'neural-constellation',
      'neo-tokyo-sumi-e',
      'sacred-alchemy-mandala'
    ])
    expect(WALLPAPER_CATALOG).toHaveLength(6)
    expect(WALLPAPER_CATALOG.map((item) => item.badge)).toEqual(['00', '01', '02', '03', '04', '05'])
    expect(WALLPAPER_CATALOG[0]?.id).toBe('kinetic-silk')
    expect(WALLPAPER_CATALOG[1]?.id).toBe('cybersigilism-gothic')
    expect(WALLPAPER_CATALOG[2]?.id).toBe('orbital-astrolabe')

    for (const id of WALLPAPER_IDS) {
      expect(isWallpaperId(id)).toBe(true)
    }
    expect(isWallpaperId('basic')).toBe(false)
    expect(isWallpaperId('desktop-sync')).toBe(false)
    expect(isWallpaperId('')).toBe(false)
  })

  it('maintains pure achromatic R=G=B backgrounds and distinct live Custom HEX palettes across 30+ Hue steps', () => {
    for (const mode of modes) {
      for (const wpId of WALLPAPER_IDS) {
        for (const accent of ACCENT_IDS) {
          const pal = getWallpaperPalette(mode, accent, '#FF0055', wpId)
          expect(isPureAchromaticHex(pal.bgStart), `${mode}:${wpId}:${accent} bgStart`).toBe(true)
          expect(isPureAchromaticHex(pal.bgEnd), `${mode}:${wpId}:${accent} bgEnd`).toBe(true)
        }
      }
    }

    expect(getWallpaperPalette('dark', 'purple', undefined, 'cybersigilism-gothic').primary).toBe(
      '#7C3AED'
    )
    expect(getWallpaperPalette('dark', 'purple', undefined, 'cybersigilism-gothic').secondary).toBe(
      '#340E70'
    )
    expect(getWallpaperPalette('dark', 'red', undefined, 'orbital-astrolabe').primary).toBe(
      '#FF244C'
    )
    expect(getWallpaperPalette('dark', 'red', undefined, 'orbital-astrolabe').secondary).toBe(
      '#7A1026'
    )
    expect(getWallpaperPalette('dark', 'standard', undefined, 'orbital-astrolabe').primary).toBe(
      '#F2F4F8'
    )
    expect(getWallpaperPalette('dark', 'standard', undefined, 'orbital-astrolabe').secondary).toBe(
      '#636B7B'
    )
    expect(getWallpaperPalette('light', 'standard', undefined, 'orbital-astrolabe').primary).toBe(
      '#18181B'
    )
    expect(getWallpaperPalette('light', 'standard', undefined, 'orbital-astrolabe').secondary).toBe(
      '#A8B0BF'
    )
    expect(getWallpaperPalette('dark', 'custom', '#FF0055').primary).toBe('#FF0055')
    expect(getWallpaperPalette('dark', 'custom', '#00FF66').primary).toBe('#00FF66')

    // Kinetic Silk author Mono palette
    const darkSilkMono = getWallpaperPalette('dark', 'standard', undefined, 'kinetic-silk')
    const lightSilkMono = getWallpaperPalette('light', 'standard', undefined, 'kinetic-silk')
    expect(darkSilkMono.primary).toBe('#BAC1CE')
    expect(darkSilkMono.secondary).toBe('#5E6573')
    expect(lightSilkMono.primary).toBe('#697180')
    expect(lightSilkMono.secondary).toBe('#A9B1BF')

    // 36 последовательных движений ползунка Hue (0..350°) дают живые уникальные палитры в Dark и Light
    for (const mode of modes) {
      const seenPrimaries = new Set<string>()
      for (let step = 0; step < 36; step++) {
        const hex = pickerHsvToHex(step * 10, 100, 100)
        const pal = getWallpaperPalette(mode, 'custom', hex, 'orbital-astrolabe')
        expect(pal.customAccentHex).toBe(hex)
        seenPrimaries.add(pal.primary)
      }
      expect(seenPrimaries.size).toBeGreaterThanOrEqual(30)
    }
  })

  it('renders all 6 scenes (full + 16:9 thumbnail) with balanced save/restore and live Custom HEX color updates', () => {
    const customColors: readonly string[] = ['#FF0055', '#00FF66', '#00FFFF', '#FFB800']

    for (const wpId of WALLPAPER_IDS) {
      for (const mode of modes) {
        // Проверка с фирменными пресетами Mono, Red и Purple
        const presets: readonly ('standard' | 'red' | 'purple')[] = ['standard', 'red', 'purple']
        for (const preset of presets) {
          const rec = createRecordingWallpaperContext()
          drawSiteWallpaper(rec.ctx, wpId, 1920, 1080, mode, preset, undefined, 3.2, activePtr, false)
          expect(rec.getSaveDepth(), `${wpId}:${mode}:${preset} save/restore balance`).toBe(0)
          expect(rec.getOpCount()).toBeGreaterThan(25)
        }

        // Проверка 16:9 мини-превью и живой смены Custom HEX (#FF0055 vs #00FF66)
        const thumbSignatures = new Set<string>()
        for (const hex of customColors) {
          const fullRec = createRecordingWallpaperContext()
          drawSiteWallpaper(fullRec.ctx, wpId, 375, 812, mode, 'custom', hex, 1.5, idlePtr, false)
          expect(fullRec.getSaveDepth(), `${wpId}:${mode}:${hex} mobile 375x812`).toBe(0)

          const thumbRec = createRecordingWallpaperContext()
          renderWallpaperThumbnail(thumbRec.ctx, wpId, 160, 90, mode, 'custom', hex)
          expect(thumbRec.getSaveDepth(), `${wpId}:${mode}:${hex} thumbnail 16:9`).toBe(0)
          expect(thumbRec.getOpCount()).toBeGreaterThan(12)

          const signature = [
            ...thumbRec.strokeColors.slice(0, 6),
            ...thumbRec.fillColors.slice(0, 6),
            ...thumbRec.gradientStops.slice(0, 6)
          ].join('|')
          thumbSignatures.add(signature)
        }
        expect(
          thumbSignatures.size,
          `${wpId}:${mode} 16:9 thumbnail must react to Custom HEX changes`
        ).toBe(customColors.length)
      }
    }
  })

  it('keeps 01 · Cybersigilism Gothic pure gothic cross-sigil (0 IdealLogoMark imports, 0 fillText, 100lvh CSS lock)', () => {
    const wallpapersSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/wallpapers.ts'),
      'utf8'
    )
    const glyphsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/wallpaperGlyphPaths.ts'),
      'utf8'
    )
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )
    const webglSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteGlassAndHoleCanvas.tsx'),
      'utf8'
    )

    // 0 обращений к системным шрифтам ctx.fillText / ctx.strokeText и 0 центрального логотипа в wallpapers.ts
    expect(/\.fillText\s*\(|\.strokeText\s*\(/.test(wallpapersSrc)).toBe(false)
    expect(/\.fillText\s*\(|\.strokeText\s*\(/.test(glyphsSrc)).toBe(false)
    expect(/IdealLogoMark|Refractive\s*Aperture/i.test(wallpapersSrc)).toBe(false)

    // В центре 01 · Cybersigilism Gothic активно рисуется готический сигил
    const rec01 = createRecordingWallpaperContext()
    drawSiteWallpaper(
      rec01.ctx,
      'cybersigilism-gothic' satisfies WallpaperId,
      1920,
      1080,
      'dark',
      'custom',
      '#FF0055',
      2.4,
      idlePtr,
      false
    )
    expect(rec01.getCenterMoveCount()).toBeGreaterThanOrEqual(8)
    expect(rec01.getSaveDepth()).toBe(0)

    // Обязательная фиксация 100lvh у .site-backdrop-layer и .site-glass-webgl-canvas и отсутствие клиппинга кромки
    expect(surfacesCss).toContain('height: 100lvh;')
    expect(webglSrc).toContain('uniform vec3 uAccentRgb;')
    expect(webglSrc).toContain('vec3 rimColor = mix(baseRimCol, rimAccentTarget, rimTintEnergy);')
  })
})
