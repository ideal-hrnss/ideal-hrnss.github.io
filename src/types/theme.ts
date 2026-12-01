export type ThemeMode = 'dark' | 'light'
export type SurfaceMode = 'glass' | 'hole'
export type ThemeAccent = 'standard' | 'lime' | 'teal' | 'purple' | 'red'
export type ThemeTone = 'acid' | 'soft'
export type WallpaperId =
  | 'kinetic-silk'
  | 'cybersigilism-gothic'
  | 'orbital-astrolabe'
  | 'neural-constellation'
  | 'neo-tokyo-sumi-e'
  | 'sacred-alchemy-mandala'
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
  readonly darkVectorPrimaryAcid: string
  readonly darkVectorSecondaryAcid: string
  readonly darkVectorPrimarySoft: string
  readonly darkVectorSecondarySoft: string
  readonly lightVectorPrimaryAcid: string
  readonly lightVectorSecondaryAcid: string
  readonly lightVectorPrimarySoft: string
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
    darkVectorPrimaryAcid: '#FFFFFF',
    darkVectorSecondaryAcid: '#A8A8A8',
    darkVectorPrimarySoft: '#7E8594',
    darkVectorSecondarySoft: '#454B57',
    lightVectorPrimaryAcid: '#000000',
    lightVectorSecondaryAcid: '#666666',
    lightVectorPrimarySoft: '#9AA2B1',
    lightVectorSecondarySoft: '#CBD1DC'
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
    darkVectorPrimaryAcid: '#38FF14',
    darkVectorSecondaryAcid: '#BFFF00',
    darkVectorPrimarySoft: '#6ACA8E',
    darkVectorSecondarySoft: '#356B4B',
    lightVectorPrimaryAcid: '#0FBD1F',
    lightVectorSecondaryAcid: '#2EE042',
    lightVectorPrimarySoft: '#72B88D',
    lightVectorSecondarySoft: '#B9DFC7'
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
    darkVectorPrimaryAcid: '#00F5D4',
    darkVectorSecondaryAcid: '#00C7FF',
    darkVectorPrimarySoft: '#5EC2BF',
    darkVectorSecondarySoft: '#32696E',
    lightVectorPrimaryAcid: '#00ADA3',
    lightVectorSecondaryAcid: '#05CCDB',
    lightVectorPrimarySoft: '#6BB0B9',
    lightVectorSecondarySoft: '#B6DCE1'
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
    darkVectorPrimaryAcid: '#BF3DFF',
    darkVectorSecondaryAcid: '#F529E6',
    darkVectorPrimarySoft: '#A482E3',
    darkVectorSecondarySoft: '#55417D',
    lightVectorPrimaryAcid: '#941FEB',
    lightVectorSecondaryAcid: '#C23DF5',
    lightVectorPrimarySoft: '#9A82CF',
    lightVectorSecondarySoft: '#D1C4EC'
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
    darkVectorPrimaryAcid: '#FF1745',
    darkVectorSecondaryAcid: '#FF521A',
    darkVectorPrimarySoft: '#D66B85',
    darkVectorSecondarySoft: '#753848',
    lightVectorPrimaryAcid: '#DB0D38',
    lightVectorSecondaryAcid: '#FA3857',
    lightVectorPrimarySoft: '#CF7E92',
    lightVectorSecondarySoft: '#EBC4CE'
  }
] as const

export const WALLPAPER_IDS: readonly WallpaperId[] = [
  'kinetic-silk',
  'cybersigilism-gothic',
  'orbital-astrolabe',
  'neural-constellation',
  'neo-tokyo-sumi-e',
  'sacred-alchemy-mandala'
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
  return (
    value === 'kinetic-silk' ||
    value === 'cybersigilism-gothic' ||
    value === 'orbital-astrolabe' ||
    value === 'neural-constellation' ||
    value === 'neo-tokyo-sumi-e' ||
    value === 'sacred-alchemy-mandala'
  )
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
