export type ThemeMode = 'dark' | 'light'
export type SurfaceMode = 'glass' | 'hole'
export type ThemeAccent = 'standard' | 'lime' | 'teal' | 'purple' | 'red'
export type ThemeTone = 'acid' | 'soft'
export type WallpaperId = 'orbital-astrolabe' | 'kinetic-silk'
export type SiteLang = 'ru' | 'en'

export interface AccentSpec {
  readonly id: ThemeAccent
  readonly labelRu: string
  readonly labelEn: string
  readonly darkAcid: string
  readonly darkSoft: string
  readonly lightAcid: string
  readonly lightSoft: string
  readonly lightInk: string
  readonly darkVectorSecondaryAcid: string
  readonly darkVectorSecondarySoft: string
  readonly lightVectorSecondaryAcid: string
  readonly lightVectorSecondarySoft: string
}

export const ACCENT_SPECS: readonly AccentSpec[] = [
  {
    id: 'standard',
    labelRu: 'Моно',
    labelEn: 'Mono',
    darkAcid: '#FFFFFF',
    darkSoft: '#D6DAE2',
    lightAcid: '#000000',
    lightSoft: '#525866',
    lightInk: '#000000',
    darkVectorSecondaryAcid: '#8C93A2',
    darkVectorSecondarySoft: '#636A78',
    lightVectorSecondaryAcid: '#5E6472',
    lightVectorSecondarySoft: '#969DAA'
  },
  {
    id: 'lime',
    labelRu: 'Зелёный',
    labelEn: 'Green',
    darkAcid: '#39FF6C',
    darkSoft: '#7BE0A0',
    lightAcid: '#16E04D',
    lightSoft: '#3A8F5B',
    lightInk: '#0B7A2B',
    darkVectorSecondaryAcid: '#188842',
    darkVectorSecondarySoft: '#3A7D56',
    lightVectorSecondaryAcid: '#0E8E36',
    lightVectorSecondarySoft: '#569D71'
  },
  {
    id: 'teal',
    labelRu: 'Бирюза',
    labelEn: 'Teal',
    darkAcid: '#00F5E9',
    darkSoft: '#6CD8D4',
    lightAcid: '#00C9BF',
    lightSoft: '#2E828C',
    lightInk: '#006E68',
    darkVectorSecondaryAcid: '#0F8E8B',
    darkVectorSecondarySoft: '#3A8085',
    lightVectorSecondaryAcid: '#0C8782',
    lightVectorSecondarySoft: '#4E949B'
  },
  {
    id: 'purple',
    labelRu: 'Фиолет',
    labelEn: 'Purple',
    darkAcid: '#BF6BFF',
    darkSoft: '#B794F6',
    lightAcid: '#9138FF',
    lightSoft: '#6E4AB8',
    lightInk: '#6B1EE0',
    darkVectorSecondaryAcid: '#7A3BB8',
    darkVectorSecondarySoft: '#6E569E',
    lightVectorSecondaryAcid: '#6C2AC4',
    lightVectorSecondarySoft: '#8165BC'
  },
  {
    id: 'red',
    labelRu: 'Красный',
    labelEn: 'Red',
    darkAcid: '#FF2E5F',
    darkSoft: '#EB7A95',
    lightAcid: '#F01E4D',
    lightSoft: '#B8435E',
    lightInk: '#C41038',
    darkVectorSecondaryAcid: '#9E2242',
    darkVectorSecondarySoft: '#8D4759',
    lightVectorSecondaryAcid: '#AD1E3E',
    lightVectorSecondarySoft: '#A35568'
  }
] as const

export const WALLPAPER_IDS: readonly WallpaperId[] = [
  'orbital-astrolabe',
  'kinetic-silk'
] as const

export function isThemeMode(value: string | null | undefined): value is ThemeMode {
  return value === 'dark' || value === 'light'
}

export function isThemeAccent(value: string | null | undefined): value is ThemeAccent {
  return (
    value === 'standard' ||
    value === 'lime' ||
    value === 'teal' ||
    value === 'purple' ||
    value === 'red'
  )
}

export function isThemeTone(value: string | null | undefined): value is ThemeTone {
  return value === 'acid' || value === 'soft'
}

export function isWallpaperId(value: string | null | undefined): value is WallpaperId {
  return value === 'orbital-astrolabe' || value === 'kinetic-silk'
}

export function isSiteLang(value: string | null | undefined): value is SiteLang {
  return value === 'ru' || value === 'en'
}

export function getAccentSpec(accent: ThemeAccent): AccentSpec {
  const found = ACCENT_SPECS.find((item) => item.id === accent)
  return found ?? ACCENT_SPECS[0]!
}

export function getAccentHex(mode: ThemeMode, accent: ThemeAccent, tone: ThemeTone): string {
  const spec = getAccentSpec(accent)
  if (mode === 'light') {
    return tone === 'soft' ? spec.lightSoft : spec.lightAcid
  }
  return tone === 'soft' ? spec.darkSoft : spec.darkAcid
}
