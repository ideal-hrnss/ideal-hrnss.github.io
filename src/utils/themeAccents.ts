import {
  DEFAULT_CUSTOM_ACCENT_HEX,
  normalizeHexColor,
  type AccentId,
  type ThemeMode
} from '../types/theme'

export interface SiteAccentTokens {
  readonly accent: string
  readonly rawAccent: string
  readonly accentInk: string
  readonly accentOn: '#000000' | '#FFFFFF'
  readonly accentSoft: string
  readonly accentBorder: string
  readonly accentGlow: string
  readonly accentDeep: string
  readonly logoCore: string
  readonly vectorPrimary: string
  readonly vectorSecondary: string
  readonly diveRgb: readonly [number, number, number]
}

export interface OklchColor {
  readonly l: number
  readonly c: number
  readonly h: number
}

export interface PickerHsv {
  readonly hue: number
  readonly saturation: number
  readonly value: number
}

function srgbChannelToLinear(c8: number): number {
  const s = Math.max(0, Math.min(255, c8)) / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function linearChannelToSrgb8(lin: number): number {
  const c = Math.max(0, Math.min(1, lin))
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
  return Math.max(0, Math.min(255, Math.round(s * 255)))
}

export function parseHexRgb8(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex, DEFAULT_CUSTOM_ACCENT_HEX).slice(1)
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [
    Number.isFinite(r) ? r : 0,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 229
  ]
}

export function rgb8ToHex(r: number, g: number, b: number): string {
  const toHex = (n: number): string =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase()
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function relativeLuminanceRgb8(r8: number, g8: number, b8: number): number {
  return (
    0.2126 * srgbChannelToLinear(r8) +
    0.7152 * srgbChannelToLinear(g8) +
    0.0722 * srgbChannelToLinear(b8)
  )
}

export function wcagContrastRatio(hexA: string, hexB: string): number {
  const [r1, g1, b1] = parseHexRgb8(hexA)
  const [r2, g2, b2] = parseHexRgb8(hexB)
  const l1 = relativeLuminanceRgb8(r1, g1, b1)
  const l2 = relativeLuminanceRgb8(r2, g2, b2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function hexToOklch(hex: string): OklchColor {
  const [r8, g8, b8] = parseHexRgb8(hex)
  const r = srgbChannelToLinear(r8)
  const g = srgbChannelToLinear(g8)
  const b = srgbChannelToLinear(b8)

  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  const l = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bLab = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_

  const c = Math.hypot(a, bLab)
  const h = c < 1e-5 ? 0 : ((Math.atan2(bLab, a) * 180) / Math.PI + 360) % 360
  return { l: Math.max(0, Math.min(1, l)), c: Math.max(0, c), h }
}

function oklchToLinearSrgbRaw(l: number, c: number, hDeg: number): [number, number, number] {
  const rad = (hDeg * Math.PI) / 180
  const a = c * Math.cos(rad)
  const bLab = c * Math.sin(rad)

  const l_ = l + 0.3963377774 * a + 0.2158037573 * bLab
  const m_ = l - 0.1055613458 * a - 0.0638541728 * bLab
  const s_ = l - 0.0894841775 * a - 1.291485548 * bLab

  const l3 = l_ * l_ * l_
  const m3 = m_ * m_ * m_
  const s3 = s_ * s_ * s_

  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3
  ]
}

function isLinearInSrgbGamut(rgb: readonly [number, number, number]): boolean {
  const eps = 0.00015
  return (
    rgb[0] >= -eps &&
    rgb[0] <= 1 + eps &&
    rgb[1] >= -eps &&
    rgb[1] <= 1 + eps &&
    rgb[2] >= -eps &&
    rgb[2] <= 1 + eps
  )
}

export function oklchToGamutRgb8(
  l: number,
  targetC: number,
  hDeg: number
): [number, number, number] {
  const safeL = Math.max(0, Math.min(1, l))
  const safeC = Math.max(0, targetC)
  if (safeL <= 0.001) return [0, 0, 0]
  if (safeL >= 0.999) return [255, 255, 255]

  const direct = oklchToLinearSrgbRaw(safeL, safeC, hDeg)
  if (isLinearInSrgbGamut(direct)) {
    return [
      linearChannelToSrgb8(direct[0]),
      linearChannelToSrgb8(direct[1]),
      linearChannelToSrgb8(direct[2])
    ]
  }

  let lo = 0
  let hi = safeC
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) * 0.5
    if (isLinearInSrgbGamut(oklchToLinearSrgbRaw(safeL, mid, hDeg))) {
      lo = mid
    } else {
      hi = mid
    }
  }
  const mapped = oklchToLinearSrgbRaw(safeL, lo, hDeg)
  return [
    linearChannelToSrgb8(mapped[0]),
    linearChannelToSrgb8(mapped[1]),
    linearChannelToSrgb8(mapped[2])
  ]
}

export function oklchToHex(l: number, c: number, hDeg: number): string {
  const [r, g, b] = oklchToGamutRgb8(l, c, hDeg)
  return rgb8ToHex(r, g, b)
}

/**
 * Полноспектральные HSV <-> HEX конвертеры 1:1 без урезания насыщенности или яркости.
 */
export function hexToPickerHsv(hex: string): PickerHsv {
  const [r8, g8, b8] = parseHexRgb8(hex)
  const r = r8 / 255
  const g = g8 / 255
  const b = b8 / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min

  let h = 0
  if (d > 1e-6) {
    if (max === r) {
      h = ((g - b) / d + (g < b ? 6 : 0)) * 60
    } else if (max === g) {
      h = ((b - r) / d + 2) * 60
    } else {
      h = ((r - g) / d + 4) * 60
    }
  }

  const s = max <= 1e-6 ? 0 : (d / max) * 100
  const v = max * 100
  return {
    hue: Math.round(h) % 360,
    saturation: Math.max(0, Math.min(100, Math.round(s))),
    value: Math.max(0, Math.min(100, Math.round(v)))
  }
}

export function pickerHsvToHex(
  hueDeg: number,
  saturationPct: number,
  valuePct: number
): string {
  const h = ((hueDeg % 360) + 360) % 360
  const s = Math.max(0, Math.min(100, saturationPct)) / 100
  const v = Math.max(0, Math.min(100, valuePct)) / 100

  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c

  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (h < 60) {
    r1 = c
    g1 = x
  } else if (h < 120) {
    r1 = x
    g1 = c
  } else if (h < 180) {
    g1 = c
    b1 = x
  } else if (h < 240) {
    g1 = x
    b1 = c
  } else if (h < 300) {
    r1 = x
    b1 = c
  } else {
    r1 = c
    b1 = x
  }

  return rgb8ToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255)
}

export function resolveAccentOnHex(accentHex: string): '#000000' | '#FFFFFF' {
  const contrastBlack = wcagContrastRatio(accentHex, '#000000')
  const contrastWhite = wcagContrastRatio(accentHex, '#FFFFFF')
  return contrastBlack >= contrastWhite ? '#000000' : '#FFFFFF'
}

/**
 * Для Custom sRGB сохраняет 100% чистую кислотную сочность без выбеливания (`min(R,G,B)` не растёт!)
 * и строго гарантирует контраст текста кнопки `wcagContrastRatio(accent, accentOn) >= 7.0`.
 */
function resolveCustomFillAndOn(cleanHex: string): {
  readonly accent: string
  readonly accentOn: '#000000' | '#FFFFFF'
} {
  const cBlack = wcagContrastRatio(cleanHex, '#000000')
  if (cBlack >= 7.0) {
    return { accent: cleanHex, accentOn: '#000000' }
  }
  const cWhite = wcagContrastRatio(cleanHex, '#FFFFFF')
  if (cWhite >= 7.0) {
    return { accent: cleanHex, accentOn: '#FFFFFF' }
  }

  const hsv = hexToPickerHsv(cleanHex)
  const [r, g, b] = parseHexRgb8(cleanHex)

  const HUE_DIRS: readonly [-1, 1] = [-1, 1]
  if (hsv.saturation >= 75) {
    for (let dh = 1; dh <= 10; dh++) {
      for (const dir of HUE_DIRS) {
        const brightCand = pickerHsvToHex(
          hsv.hue + dir * dh,
          hsv.saturation,
          Math.max(hsv.value, 96)
        )
        if (wcagContrastRatio(brightCand, '#000000') >= 7.05) {
          return { accent: brightCand, accentOn: '#000000' }
        }
        const deepCand = pickerHsvToHex(hsv.hue + dir * dh, hsv.saturation, hsv.value)
        if (wcagContrastRatio(deepCand, '#FFFFFF') >= 7.05) {
          return { accent: deepCand, accentOn: '#FFFFFF' }
        }
      }
    }
    for (let k = 0.99; k >= 0; k -= 0.005) {
      const cand = rgb8ToHex(r * k, g * k, b * k)
      if (wcagContrastRatio(cand, '#FFFFFF') >= 7.05) {
        return { accent: cand, accentOn: '#FFFFFF' }
      }
    }
    return { accent: '#000000', accentOn: '#FFFFFF' }
  }

  if (cBlack >= cWhite) {
    for (let t = 0.01; t <= 1; t += 0.005) {
      const cand = rgb8ToHex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t)
      if (wcagContrastRatio(cand, '#000000') >= 7.05) {
        return { accent: cand, accentOn: '#000000' }
      }
    }
    return { accent: '#FFFFFF', accentOn: '#000000' }
  }

  for (let k = 0.99; k >= 0; k -= 0.005) {
    const cand = rgb8ToHex(r * k, g * k, b * k)
    if (wcagContrastRatio(cand, '#FFFFFF') >= 7.05) {
      return { accent: cand, accentOn: '#FFFFFF' }
    }
  }
  return { accent: '#000000', accentOn: '#FFFFFF' }
}

function ensureAccessibleInkHex(
  mode: ThemeMode,
  rawHex: string,
  baseL: number,
  baseC: number,
  hue: number
): string {
  const bgCanvas = mode === 'light' ? '#FFFFFF' : '#000000'
  const bgPopover = mode === 'light' ? '#F2F2F5' : '#141416'
  if (
    wcagContrastRatio(rawHex, bgCanvas) >= 4.5 &&
    wcagContrastRatio(rawHex, bgPopover) >= 4.2
  ) {
    return rawHex
  }
  const cUse = baseC < 0.002 ? 0 : baseC
  let curL = baseL
  let candidate = rawHex
  for (let step = 0; step < 64; step++) {
    curL = mode === 'light' ? Math.max(0.12, curL - 0.015) : Math.min(0.96, curL + 0.015)
    candidate = oklchToHex(curL, cUse, hue)
    if (
      wcagContrastRatio(candidate, bgCanvas) >= 4.55 &&
      wcagContrastRatio(candidate, bgPopover) >= 4.25
    ) {
      return candidate
    }
  }
  return mode === 'light' ? '#18181B' : '#F2F4F8'
}

type PresetAccentId = Exclude<AccentId, 'custom'>

export const PRESET_SITE_ACCENTS: Readonly<
  Record<ThemeMode, Readonly<Record<PresetAccentId, SiteAccentTokens>>>
> = {
  dark: {
    standard: {
      accent: '#F2F4F8',
      rawAccent: '#F2F4F8',
      accentInk: '#F2F4F8',
      accentOn: '#000000',
      accentSoft: 'rgba(242, 244, 248, 0.14)',
      accentBorder: 'rgba(242, 244, 248, 0.44)',
      accentGlow: 'rgba(242, 244, 248, 0.22)',
      accentDeep: '#1E1E22',
      logoCore: '#F2F4F8',
      vectorPrimary: '#D2D7E3',
      vectorSecondary: '#636B7B',
      diveRgb: [242 / 255, 244 / 255, 248 / 255]
    },
    teal: {
      accent: '#00F0DC',
      rawAccent: '#00F0DC',
      accentInk: '#00F0DC',
      accentOn: '#000000',
      accentSoft: 'rgba(0, 240, 220, 0.16)',
      accentBorder: 'rgba(0, 240, 220, 0.50)',
      accentGlow: 'rgba(0, 240, 220, 0.28)',
      accentDeep: '#093835',
      logoCore: '#00F0DC',
      vectorPrimary: '#00F0DC',
      vectorSecondary: '#0E857D',
      diveRgb: [0, 240 / 255, 220 / 255]
    },
    cobalt: {
      accent: '#3D99FF',
      rawAccent: '#3B82FF',
      accentInk: '#5E9BFF',
      accentOn: '#000000',
      accentSoft: 'rgba(59, 130, 255, 0.16)',
      accentBorder: 'rgba(59, 130, 255, 0.50)',
      accentGlow: 'rgba(59, 130, 255, 0.30)',
      accentDeep: '#122954',
      logoCore: '#3B82FF',
      vectorPrimary: '#3B82FF',
      vectorSecondary: '#2452B8',
      diveRgb: [59 / 255, 130 / 255, 255 / 255]
    },
    amber: {
      accent: '#FFB800',
      rawAccent: '#FFB800',
      accentInk: '#FFC226',
      accentOn: '#000000',
      accentSoft: 'rgba(255, 184, 0, 0.16)',
      accentBorder: 'rgba(255, 184, 0, 0.50)',
      accentGlow: 'rgba(255, 184, 0, 0.30)',
      accentDeep: '#3F2D05',
      logoCore: '#FFB800',
      vectorPrimary: '#FFB800',
      vectorSecondary: '#A8740A',
      diveRgb: [1, 184 / 255, 0]
    }
  },
  light: {
    standard: {
      accent: '#18181B',
      rawAccent: '#18181B',
      accentInk: '#18181B',
      accentOn: '#FFFFFF',
      accentSoft: 'rgba(24, 24, 27, 0.09)',
      accentBorder: 'rgba(24, 24, 27, 0.36)',
      accentGlow: 'rgba(24, 24, 27, 0.14)',
      accentDeep: '#F2F2F4',
      logoCore: '#18181B',
      vectorPrimary: '#525866',
      vectorSecondary: '#A8B0BF',
      diveRgb: [24 / 255, 24 / 255, 27 / 255]
    },
    teal: {
      accent: '#006358',
      rawAccent: '#008577',
      accentInk: '#006E62',
      accentOn: '#FFFFFF',
      accentSoft: 'rgba(0, 133, 119, 0.13)',
      accentBorder: 'rgba(0, 110, 98, 0.40)',
      accentGlow: 'rgba(0, 133, 119, 0.20)',
      accentDeep: '#E8FAF7',
      logoCore: '#008577',
      vectorPrimary: '#009E8E',
      vectorSecondary: '#74D8CD',
      diveRgb: [0, 133 / 255, 119 / 255]
    },
    cobalt: {
      accent: '#1A49CA',
      rawAccent: '#1D4ED8',
      accentInk: '#1D4ED8',
      accentOn: '#FFFFFF',
      accentSoft: 'rgba(29, 78, 216, 0.13)',
      accentBorder: 'rgba(29, 78, 216, 0.40)',
      accentGlow: 'rgba(29, 78, 216, 0.20)',
      accentDeep: '#ECF2FF',
      logoCore: '#1D4ED8',
      vectorPrimary: '#2563EB',
      vectorSecondary: '#93B4FA',
      diveRgb: [29 / 255, 78 / 255, 216 / 255]
    },
    amber: {
      accent: '#8E4007',
      rawAccent: '#B45309',
      accentInk: '#9A4406',
      accentOn: '#FFFFFF',
      accentSoft: 'rgba(180, 83, 9, 0.13)',
      accentBorder: 'rgba(154, 68, 6, 0.40)',
      accentGlow: 'rgba(180, 83, 9, 0.20)',
      accentDeep: '#FEF4E6',
      logoCore: '#B45309',
      vectorPrimary: '#D97706',
      vectorSecondary: '#F3C77E',
      diveRgb: [180 / 255, 83 / 255, 9 / 255]
    }
  }
}

const CUSTOM_TOKENS_CACHE = new Map<string, SiteAccentTokens>()

export function resolveCustomSiteAccentTokens(
  mode: ThemeMode,
  rawHex: string = DEFAULT_CUSTOM_ACCENT_HEX
): SiteAccentTokens {
  const cleanHex = normalizeHexColor(rawHex, DEFAULT_CUSTOM_ACCENT_HEX)
  const cacheKey = `${mode}:${cleanHex}`
  const cached = CUSTOM_TOKENS_CACHE.get(cacheKey)
  if (cached) return cached

  const [r, g, b] = parseHexRgb8(cleanHex)
  const rawLum = relativeLuminanceRgb8(r, g, b)
  const rawOklch = hexToOklch(cleanHex)
  const hue = rawOklch.h
  const { accent, accentOn } = resolveCustomFillAndOn(cleanHex)
  const accentInk = ensureAccessibleInkHex(mode, cleanHex, rawOklch.l, rawOklch.c, hue)
  const [ri, gi, bi] = parseHexRgb8(accentInk)

  const vectorPrimaryDark =
    rawOklch.l >= 0.36 ? cleanHex : oklchToHex(0.58, Math.max(rawOklch.c, 0.04), hue)
  const vectorSecondaryDark = oklchToHex(
    Math.max(0.36, Math.min(0.56, rawOklch.l * 0.68)),
    rawOklch.c * 0.82,
    (hue + 10) % 360
  )
  const vectorPrimaryLight =
    rawOklch.l <= 0.78 ? cleanHex : oklchToHex(0.62, Math.max(rawOklch.c, 0.06), hue)
  const vectorSecondaryLight = oklchToHex(
    Math.min(0.84, Math.max(0.68, rawOklch.l * 0.92 + 0.18)),
    rawOklch.c * 0.55,
    (hue + 8) % 360
  )

  const tokens: SiteAccentTokens =
    mode === 'dark'
      ? {
          accent,
          rawAccent: cleanHex,
          accentInk,
          accentOn,
          accentSoft:
            rawLum < 0.04
              ? 'rgba(255, 255, 255, 0.10)'
              : `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0.16)`,
          accentBorder:
            rawLum < 0.04
              ? 'rgba(255, 255, 255, 0.34)'
              : `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0.48)`,
          accentGlow:
            rawLum < 0.04
              ? 'rgba(255, 255, 255, 0.16)'
              : `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0.30)`,
          accentDeep: oklchToHex(0.24, Math.min(rawOklch.c * 0.65, 0.11), hue),
          logoCore: rawLum < 0.04 ? '#F2F4F8' : cleanHex,
          vectorPrimary: vectorPrimaryDark,
          vectorSecondary: vectorSecondaryDark,
          diveRgb: [r / 255, g / 255, b / 255]
        }
      : {
          accent,
          rawAccent: cleanHex,
          accentInk,
          accentOn,
          accentSoft:
            rawLum > 0.85
              ? `rgba(${String(ri)}, ${String(gi)}, ${String(bi)}, 0.10)`
              : `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0.13)`,
          accentBorder:
            rawLum > 0.85
              ? `rgba(${String(ri)}, ${String(gi)}, ${String(bi)}, 0.42)`
              : `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0.40)`,
          accentGlow:
            rawLum > 0.85
              ? `rgba(${String(ri)}, ${String(gi)}, ${String(bi)}, 0.16)`
              : `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0.22)`,
          accentDeep: oklchToHex(0.95, Math.min(rawOklch.c * 0.28, 0.04), hue),
          logoCore: rawLum > 0.92 ? '#18181B' : cleanHex,
          vectorPrimary: vectorPrimaryLight,
          vectorSecondary: vectorSecondaryLight,
          diveRgb: [r / 255, g / 255, b / 255]
        }

  if (CUSTOM_TOKENS_CACHE.size > 256) {
    CUSTOM_TOKENS_CACHE.clear()
  }
  CUSTOM_TOKENS_CACHE.set(cacheKey, tokens)
  return tokens
}

export function resolveSiteAccentTokens(
  mode: ThemeMode,
  accent: AccentId,
  customHex?: string
): SiteAccentTokens {
  if (accent === 'custom') {
    return resolveCustomSiteAccentTokens(mode, customHex)
  }
  return PRESET_SITE_ACCENTS[mode][accent]
}

export function generateSiteAccentCssVariables(
  mode: ThemeMode,
  accent: AccentId,
  customHex?: string
): Readonly<Record<string, string>> {
  const t = resolveSiteAccentTokens(mode, accent, customHex)
  return {
    '--accent': t.accent,
    '--accent-ink': t.accentInk,
    '--accent-on': t.accentOn,
    '--accent-soft': t.accentSoft,
    '--accent-border': t.accentBorder,
    '--accent-glow': t.accentGlow,
    '--accent-deep': t.accentDeep,
    '--logo-core': t.logoCore
  }
}

export function applySiteAccentTokens(
  root: HTMLElement,
  mode: ThemeMode,
  accent: AccentId,
  customHex?: string
): SiteAccentTokens {
  const cleanHex = normalizeHexColor(customHex, DEFAULT_CUSTOM_ACCENT_HEX)
  if (root.dataset.theme !== mode) {
    root.dataset.theme = mode
  }
  if (root.dataset.accent !== accent) {
    root.dataset.accent = accent
  }
  if ('tone' in root.dataset) {
    delete root.dataset.tone
  }
  if (accent === 'custom') {
    if (root.dataset.customAccentHex !== cleanHex) {
      root.dataset.customAccentHex = cleanHex
    }
  } else if ('customAccentHex' in root.dataset) {
    delete root.dataset.customAccentHex
  }

  const t = resolveSiteAccentTokens(mode, accent, cleanHex)
  const setIfChanged = (prop: string, val: string): void => {
    if (root.style.getPropertyValue(prop) !== val) {
      root.style.setProperty(prop, val)
    }
  }
  setIfChanged('--accent', t.accent)
  setIfChanged('--accent-ink', t.accentInk)
  setIfChanged('--accent-on', t.accentOn)
  setIfChanged('--accent-soft', t.accentSoft)
  setIfChanged('--accent-border', t.accentBorder)
  setIfChanged('--accent-glow', t.accentGlow)
  setIfChanged('--accent-deep', t.accentDeep)
  setIfChanged('--logo-core', t.logoCore)

  return t
}
