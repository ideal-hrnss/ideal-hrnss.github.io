export type ThemeMode = 'dark' | 'light'
export type AccentId = 'standard' | 'teal' | 'cobalt' | 'amber' | 'custom'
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
  'teal',
  'cobalt',
  'amber',
  'custom'
]

export const DEFAULT_CUSTOM_ACCENT_HEX = '#00FFE5'

export const LEGACY_ACCENT_MIGRATION_HEX: Readonly<Record<'lime' | 'purple' | 'red', string>> = {
  lime: '#39FF6C',
  purple: '#BF6BFF',
  red: '#FF2E5F'
}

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
  labelEn: 'Titanium',
  darkSwatch: 'linear-gradient(135deg, #F4F6FA 0%, #B8BECA 100%)',
  lightSwatch: 'linear-gradient(135deg, #18181B 0%, #3F3F46 100%)',
  darkPreviewHex: '#F2F4F8',
  lightPreviewHex: '#18181B'
}

export const ACCENT_SPECS: readonly AccentSpec[] = [
  DEFAULT_ACCENT_SPEC,
  {
    id: 'teal',
    labelRu: 'Ледник',
    labelEn: 'Glacier',
    darkSwatch: 'linear-gradient(135deg, #00F5E1 0%, #00998C 100%)',
    lightSwatch: 'linear-gradient(135deg, #009E91 0%, #00C9B8 100%)',
    darkPreviewHex: '#00F0DC',
    lightPreviewHex: '#008577'
  },
  {
    id: 'cobalt',
    labelRu: 'Кобальт',
    labelEn: 'Cobalt',
    darkSwatch: 'linear-gradient(135deg, #3B82FF 0%, #1D4ED8 100%)',
    lightSwatch: 'linear-gradient(135deg, #1D4ED8 0%, #3B82FF 100%)',
    darkPreviewHex: '#3B82FF',
    lightPreviewHex: '#1D4ED8'
  },
  {
    id: 'amber',
    labelRu: 'Янтарь',
    labelEn: 'Champagne',
    darkSwatch: 'linear-gradient(135deg, #FFB800 0%, #D97706 100%)',
    lightSwatch: 'linear-gradient(135deg, #C26A00 0%, #F59E0B 100%)',
    darkPreviewHex: '#FFB800',
    lightPreviewHex: '#B45309'
  },
  {
    id: 'custom',
    labelRu: 'Свой',
    labelEn: 'Custom',
    darkSwatch:
      'conic-gradient(from 135deg, #00FFE5, #3B82FF, #BF00FF, #FF0055, #ADFF00, #00FFE5)',
    lightSwatch:
      'conic-gradient(from 135deg, #00FFE5, #3B82FF, #BF00FF, #FF0055, #ADFF00, #00FFE5)',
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
    value === 'teal' ||
    value === 'cobalt' ||
    value === 'amber' ||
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
  if (typeof rawAccent === 'string') {
    const lower = rawAccent.trim().toLowerCase()
    if (lower === 'lime') {
      return {
        accent: 'custom',
        customAccentHex: LEGACY_ACCENT_MIGRATION_HEX.lime,
        migratedFromLegacy: true
      }
    }
    if (lower === 'purple') {
      return {
        accent: 'custom',
        customAccentHex: LEGACY_ACCENT_MIGRATION_HEX.purple,
        migratedFromLegacy: true
      }
    }
    if (lower === 'red') {
      return {
        accent: 'custom',
        customAccentHex: LEGACY_ACCENT_MIGRATION_HEX.red,
        migratedFromLegacy: true
      }
    }
    if (isAccentId(lower)) {
      return {
        accent: lower,
        customAccentHex: normalizeHexColor(rawCustomHex, DEFAULT_CUSTOM_ACCENT_HEX),
        migratedFromLegacy: false
      }
    }
  }
  return {
    accent: 'standard',
    customAccentHex: normalizeHexColor(rawCustomHex, DEFAULT_CUSTOM_ACCENT_HEX),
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
