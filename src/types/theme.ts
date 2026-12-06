export type ThemeMode = 'dark' | 'light'
export type AccentId = 'standard' | 'red' | 'purple' | 'custom'
export type ThemeAccent = AccentId
export type WallpaperId =
  | 'kinetic-silk'
  | 'cybersigilism-gothic'
  | 'orbital-astrolabe'
  | 'neural-constellation'
  | 'neo-tokyo-sumi-e'
  | 'sacred-alchemy-mandala'
export type SiteLang = 'ru' | 'en'

export const ACCENT_IDS: readonly AccentId[] = [
  'standard',
  'red',
  'purple',
  'custom'
]

export const DEFAULT_CUSTOM_ACCENT_HEX = '#00FFE5'

export interface AccentSpec {
  readonly id: AccentId
  readonly labelRu: string
  readonly labelEn: string
  readonly darkSwatch: string
  readonly lightSwatch: string
  readonly darkPreviewHex: string
  readonly lightPreviewHex: string
}

const DEFAULT_ACCENT_SPEC: AccentSpec = {
  id: 'standard',
  labelRu: 'Моно',
  labelEn: 'Mono',
  darkSwatch: 'linear-gradient(135deg, #F2F4F8 0%, #636B7B 100%)',
  lightSwatch: 'linear-gradient(135deg, #18181B 0%, #525866 100%)',
  darkPreviewHex: '#F2F4F8',
  lightPreviewHex: '#18181B'
}

export const ACCENT_SPECS: readonly AccentSpec[] = [
  DEFAULT_ACCENT_SPEC,
  {
    id: 'red',
    labelRu: 'Алый',
    labelEn: 'Red',
    darkSwatch: 'linear-gradient(135deg, #FF244C 0%, #6B0D22 100%)',
    lightSwatch: 'linear-gradient(135deg, #DC1E42 0%, #88132A 100%)',
    darkPreviewHex: '#FF244C',
    lightPreviewHex: '#DC1E42'
  },
  {
    id: 'purple',
    labelRu: 'Фиолет',
    labelEn: 'Purple',
    darkSwatch: 'linear-gradient(135deg, #8B5CF6 0%, #2B0A5E 100%)',
    lightSwatch: 'linear-gradient(135deg, #7C3AED 0%, #3B0764 100%)',
    darkPreviewHex: '#7C3AED',
    lightPreviewHex: '#6D28D9'
  },
  {
    id: 'custom',
    labelRu: 'Свой',
    labelEn: 'Custom',
    darkSwatch:
      'conic-gradient(from 135deg, #00FFE5, #7C3AED, #FF244C, #ADFF00, #00FF66, #00FFE5)',
    lightSwatch:
      'conic-gradient(from 135deg, #00FFE5, #7C3AED, #FF244C, #ADFF00, #00FF66, #00FFE5)',
    darkPreviewHex: DEFAULT_CUSTOM_ACCENT_HEX,
    lightPreviewHex: DEFAULT_CUSTOM_ACCENT_HEX
  }
]

export const WALLPAPER_IDS: readonly WallpaperId[] = [
  'kinetic-silk',
  'cybersigilism-gothic',
  'orbital-astrolabe',
  'neural-constellation',
  'neo-tokyo-sumi-e',
  'sacred-alchemy-mandala'
]

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light'
}

export function isAccentId(value: unknown): value is AccentId {
  return (
    value === 'standard' ||
    value === 'red' ||
    value === 'purple' ||
    value === 'custom'
  )
}

export function isThemeAccent(value: unknown): value is ThemeAccent {
  return isAccentId(value)
}

export function isWallpaperId(value: unknown): value is WallpaperId {
  return (
    value === 'kinetic-silk' ||
    value === 'cybersigilism-gothic' ||
    value === 'orbital-astrolabe' ||
    value === 'neural-constellation' ||
    value === 'neo-tokyo-sumi-e' ||
    value === 'sacred-alchemy-mandala'
  )
}

export function isSiteLang(value: unknown): value is SiteLang {
  return value === 'ru' || value === 'en'
}

export function normalizeHexColor(
  raw: unknown,
  fallback: string = DEFAULT_CUSTOM_ACCENT_HEX
): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim().replace(/^#+/, '')
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const c0 = trimmed.charAt(0)
    const c1 = trimmed.charAt(1)
    const c2 = trimmed.charAt(2)
    return `#${c0}${c0}${c1}${c1}${c2}${c2}`.toUpperCase()
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed}`.toUpperCase()
  }
  return fallback
}

export interface MigratedAccentState {
  readonly accent: AccentId
  readonly customAccentHex: string
  readonly migratedFromLegacy: boolean
}

export function migrateStoredAccentState(
  rawAccent: unknown,
  rawCustomHex?: unknown
): MigratedAccentState {
  const cleanHex = normalizeHexColor(rawCustomHex, DEFAULT_CUSTOM_ACCENT_HEX)
  if (typeof rawAccent === 'string') {
    const lower = rawAccent.trim().toLowerCase()
    if (isAccentId(lower)) {
      return {
        accent: lower,
        customAccentHex: cleanHex,
        migratedFromLegacy: false
      }
    }
    if (lower.length > 0) {
      return {
        accent: 'standard',
        customAccentHex: cleanHex,
        migratedFromLegacy: true
      }
    }
  }
  return {
    accent: 'standard',
    customAccentHex: cleanHex,
    migratedFromLegacy: false
  }
}

export function getAccentSpec(accent: AccentId): AccentSpec {
  const found = ACCENT_SPECS.find((item) => item.id === accent)
  return found ?? DEFAULT_ACCENT_SPEC
}

export function getAccentHex(
  mode: ThemeMode,
  accent: AccentId,
  customAccentHex?: string
): string {
  if (accent === 'custom') {
    return normalizeHexColor(customAccentHex, DEFAULT_CUSTOM_ACCENT_HEX)
  }
  const spec = getAccentSpec(accent)
  return mode === 'light' ? spec.lightPreviewHex : spec.darkPreviewHex
}
