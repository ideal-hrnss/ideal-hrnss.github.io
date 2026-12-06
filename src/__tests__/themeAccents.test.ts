import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import {
  migrateSiteAccentStorage,
  SITE_STORAGE_KEYS,
  type StorageLike
} from '../hooks/useSitePreferences'
import {
  ACCENT_IDS,
  ACCENT_SPECS,
  DEFAULT_CUSTOM_ACCENT_HEX,
  isAccentId,
  migrateStoredAccentState,
  normalizeHexColor,
  type ThemeMode
} from '../types/theme'
import {
  generateSiteAccentCssVariables,
  hexToPickerHsv,
  pickerHsvToHex,
  resolveSiteAccentTokens,
  wcagContrastRatio
} from '../utils/themeAccents'
import {
  commitHexDraft,
  isCompleteSixHexDraft,
  isValidShortOrFullHexDraft,
  QUICK_ACID_SWATCHES
} from '../components/CustomAccentPicker'
import { TRANSLATIONS } from '../i18n/translations'

const EXTREME_24_HEX: readonly string[] = [
  '#000000',
  '#FFFFFF',
  '#FFFF00',
  '#00FF66',
  '#00FFFF',
  '#FF0055',
  '#FF244C',
  '#ADFF00',
  '#00FFE5',
  '#7C3AED',
  '#0000FF',
  '#FF0000',
  '#00FF00',
  '#FF00FF',
  '#FF5500',
  '#0055FF',
  '#111111',
  '#EEEEEE',
  '#777777',
  '#808080',
  '#05082A',
  '#39FF6C',
  '#6D28D9',
  '#DC1E42'
]

function createMemoryStorage(initial: Readonly<Record<string, string>> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    getItem(key: string): string | null {
      return map.get(key) ?? null
    },
    setItem(key: string, value: string): void {
      map.set(key, value)
    },
    removeItem(key: string): void {
      map.delete(key)
    }
  }
}

describe('P01B: 4-slot IDEal accents (Mono, Red, Purple #7C3AED, Custom 1:1 sRGB) & localStorage migration', () => {
  const modes: readonly ThemeMode[] = ['dark', 'light']

  it('exposes strictly the 4 canonical IDEal slots (Mono, Red, Purple, Custom) in a 4-column swatch row', () => {
    expect(ACCENT_IDS).toEqual(['standard', 'red', 'purple', 'custom'])
    expect(ACCENT_SPECS.map((s) => s.id)).toEqual(ACCENT_IDS)
    expect(ACCENT_SPECS.map((s) => s.labelRu)).toEqual([
      'Моно',
      'Алый',
      'Фиолет',
      'Свой'
    ])
    expect(ACCENT_SPECS.map((s) => s.labelEn)).toEqual([
      'Mono',
      'Red',
      'Purple',
      'Custom'
    ])
    expect(DEFAULT_CUSTOM_ACCENT_HEX).toBe('#00FFE5')

    for (const id of ACCENT_IDS) {
      expect(isAccentId(id)).toBe(true)
    }
    expect(isAccentId('lime')).toBe(false)
    expect(isAccentId('legacy-slot')).toBe(false)
    expect(isAccentId('')).toBe(false)

    const layoutCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/layout.css'),
      'utf8'
    )
    expect(layoutCss).toMatch(
      /\.accent-swatch-row\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\);/
    )
  })

  it('matches exact canonical HEX tokens and >= 4.5 WCAG AA contrast across Mono, Red (#FF244C), and Purple (#7C3AED / #340E70)', () => {
    const darkMono = resolveSiteAccentTokens('dark', 'standard')
    expect(darkMono.accent).toBe('#F2F4F8')
    expect(darkMono.vectorPrimary).toBe('#F2F4F8')
    expect(darkMono.vectorSecondary).toBe('#636B7B')

    const lightMono = resolveSiteAccentTokens('light', 'standard')
    expect(lightMono.accent).toBe('#18181B')
    expect(lightMono.vectorPrimary).toBe('#18181B')
    expect(lightMono.vectorSecondary).toBe('#A8B0BF')

    const darkRed = resolveSiteAccentTokens('dark', 'red')
    expect(darkRed.accent).toBe('#FF244C')
    expect(darkRed.accentInk).toBe('#FF4769')
    expect(darkRed.accentOn).toBe('#000000')
    expect(darkRed.accentDeep).toBe('#3B0814')
    expect(darkRed.vectorPrimary).toBe('#FF244C')
    expect(darkRed.vectorSecondary).toBe('#7A1026')

    const lightRed = resolveSiteAccentTokens('light', 'red')
    expect(lightRed.accent).toBe('#DC1E42')
    expect(lightRed.accentInk).toBe('#BE123C')
    expect(lightRed.accentOn).toBe('#FFFFFF')
    expect(lightRed.accentDeep).toBe('#FFF0F3')
    expect(lightRed.vectorPrimary).toBe('#DC1E42')
    expect(lightRed.vectorSecondary).toBe('#F497AA')

    const darkPurple = resolveSiteAccentTokens('dark', 'purple')
    expect(darkPurple.accent).toBe('#7C3AED')
    expect(darkPurple.accentInk).toBe('#A67CFF')
    expect(darkPurple.accentOn).toBe('#FFFFFF')
    expect(darkPurple.accentSoft).toBe('rgba(139, 92, 246, 0.16)')
    expect(darkPurple.accentBorder).toBe('rgba(139, 92, 246, 0.50)')
    expect(darkPurple.accentGlow).toBe('rgba(139, 92, 246, 0.34)')
    expect(darkPurple.accentDeep).toBe('#1A0938')
    expect(darkPurple.logoCore).toBe('#7C3AED')
    expect(darkPurple.vectorPrimary).toBe('#7C3AED')
    expect(darkPurple.vectorSecondary).toBe('#340E70')

    const lightPurple = resolveSiteAccentTokens('light', 'purple')
    expect(lightPurple.accent).toBe('#6D28D9')
    expect(lightPurple.accentInk).toBe('#5B21B6')
    expect(lightPurple.accentOn).toBe('#FFFFFF')
    expect(lightPurple.accentDeep).toBe('#F3EEFF')
    expect(lightPurple.vectorPrimary).toBe('#6D28D9')
    expect(lightPurple.vectorSecondary).toBe('#BFA6FA')

    const presets: readonly ('standard' | 'red' | 'purple')[] = [
      'standard',
      'red',
      'purple'
    ]
    for (const mode of modes) {
      const bgBase = mode === 'light' ? '#FFFFFF' : '#000000'
      for (const preset of presets) {
        const tokens = resolveSiteAccentTokens(mode, preset)
        const buttonContrast = wcagContrastRatio(tokens.accent, tokens.accentOn)
        const inkContrast = wcagContrastRatio(tokens.accentInk, bgBase)

        expect(
          buttonContrast,
          `${mode}:${preset} accent=${tokens.accent} vs on=${tokens.accentOn}`
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          inkContrast,
          `${mode}:${preset} ink=${tokens.accentInk} vs bg=${bgBase}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('passes any 24-bit Custom sRGB HEX 1:1 into --accent and --logo-core while guaranteeing >= 4.5 WCAG AA button and ink contrast', () => {
    expect(EXTREME_24_HEX.length).toBeGreaterThanOrEqual(24)

    for (const mode of modes) {
      const bgBase = mode === 'light' ? '#FFFFFF' : '#000000'
      for (const hex of EXTREME_24_HEX) {
        const tokens = resolveSiteAccentTokens(mode, 'custom', hex)
        const buttonContrast = wcagContrastRatio(tokens.accent, tokens.accentOn)
        const inkContrast = wcagContrastRatio(tokens.accentInk, bgBase)

        expect(tokens.accent).toBe(hex)
        expect(tokens.rawAccent).toBe(hex)
        expect(tokens.logoCore).toBe(hex)
        expect(['#000000', '#FFFFFF']).toContain(tokens.accentOn)
        expect(
          buttonContrast,
          `${mode}:custom(${hex}) -> accent=${tokens.accent} vs on=${tokens.accentOn}`
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          inkContrast,
          `${mode}:custom(${hex}) -> ink=${tokens.accentInk} vs bg=${bgBase}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('supports accurate full-spectrum HSV <-> HEX conversions and shorthand HEX normalization', () => {
    expect(normalizeHexColor('#0f6')).toBe('#00FF66')
    expect(normalizeHexColor('ff0055')).toBe('#FF0055')
    expect(normalizeHexColor('invalid-color', '#123456')).toBe('#123456')

    expect(pickerHsvToHex(180, 100, 100)).toBe('#00FFFF')
    expect(pickerHsvToHex(60, 100, 100)).toBe('#FFFF00')
    expect(pickerHsvToHex(340, 100, 100)).toBe('#FF0055')
    expect(hexToPickerHsv('#FF0055')).toEqual({ hue: 340, saturation: 100, value: 100 })
  })

  it('keeps red and purple as 1st-class slots, resets unknown/removed keys to standard, and matches public/theme-init.js 1:1', () => {
    expect(migrateStoredAccentState('red')).toEqual({
      accent: 'red',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: false
    })
    expect(migrateStoredAccentState('purple')).toEqual({
      accent: 'purple',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: false
    })
    expect(migrateStoredAccentState('standard')).toEqual({
      accent: 'standard',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: false
    })
    expect(migrateStoredAccentState('custom', '#FF244C')).toEqual({
      accent: 'custom',
      customAccentHex: '#FF244C',
      migratedFromLegacy: false
    })
    expect(migrateStoredAccentState('lime')).toEqual({
      accent: 'standard',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: true
    })
    expect(migrateStoredAccentState('obsolete-preset')).toEqual({
      accent: 'standard',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: true
    })

    const obsoleteStorage = createMemoryStorage({
      [SITE_STORAGE_KEYS.accent]: 'lime',
      [SITE_STORAGE_KEYS.legacyTone]: 'soft',
      [SITE_STORAGE_KEYS.legacyHole]: '1'
    })
    const migratedObsolete = migrateSiteAccentStorage(obsoleteStorage)
    expect(migratedObsolete).toEqual({ accent: 'standard', customAccentHex: '#00FFE5' })
    expect(obsoleteStorage.getItem(SITE_STORAGE_KEYS.accent)).toBe('standard')
    expect(obsoleteStorage.getItem(SITE_STORAGE_KEYS.legacyTone)).toBeNull()
    expect(obsoleteStorage.getItem(SITE_STORAGE_KEYS.legacyHole)).toBeNull()

    const purpleStorage = createMemoryStorage({
      [SITE_STORAGE_KEYS.accent]: 'purple'
    })
    expect(migrateSiteAccentStorage(purpleStorage)).toEqual({
      accent: 'purple',
      customAccentHex: '#00FFE5'
    })
    expect(purpleStorage.getItem(SITE_STORAGE_KEYS.accent)).toBe('purple')

    // Проверяем 1:1 идентичность расчёта public/theme-init.js и themeAccents.ts (0 FOUC)
    const initScript = fs.readFileSync(
      path.resolve(process.cwd(), 'public/theme-init.js'),
      'utf8'
    )

    interface InitScenario {
      readonly theme: ThemeMode
      readonly savedAccent: string
      readonly savedHex: string
    }

    const scenarios: readonly InitScenario[] = [
      { theme: 'dark', savedAccent: 'standard', savedHex: '' },
      { theme: 'light', savedAccent: 'standard', savedHex: '' },
      { theme: 'dark', savedAccent: 'red', savedHex: '' },
      { theme: 'light', savedAccent: 'red', savedHex: '' },
      { theme: 'dark', savedAccent: 'purple', savedHex: '' },
      { theme: 'light', savedAccent: 'purple', savedHex: '' },
      { theme: 'dark', savedAccent: 'lime', savedHex: '' },
      { theme: 'light', savedAccent: 'obsolete-preset', savedHex: '' },
      { theme: 'dark', savedAccent: 'custom', savedHex: '#FF0055' },
      { theme: 'light', savedAccent: 'custom', savedHex: '#FFFF00' },
      { theme: 'dark', savedAccent: 'custom', savedHex: '#000000' },
      { theme: 'light', savedAccent: 'custom', savedHex: '#FFFFFF' }
    ]

    for (const scenario of scenarios) {
      const styleMap = new Map<string, string>()
      const dataset: Record<string, string | undefined> = { tone: 'soft' }
      const storage = createMemoryStorage({
        'ideal-site:theme': scenario.theme,
        'ideal-site:accent': scenario.savedAccent,
        ...(scenario.savedHex ? { 'ideal-site:custom-accent-hex': scenario.savedHex } : {}),
        'ideal-site:tone': 'soft'
      })

      vm.runInNewContext(initScript, {
        document: {
          documentElement: {
            dataset,
            lang: 'en',
            style: {
              setProperty(k: string, v: string): void {
                styleMap.set(k, v)
              }
            }
          },
          querySelector: () => null
        },
        localStorage: storage,
        navigator: { language: 'ru-RU' },
        window: { matchMedia: () => ({ matches: false }) }
      })

      expect(dataset.tone).toBeUndefined()
      expect(storage.getItem('ideal-site:tone')).toBeNull()

      const expectedMigrated = migrateStoredAccentState(
        scenario.savedAccent,
        scenario.savedHex || undefined
      )
      const expectedVars = generateSiteAccentCssVariables(
        scenario.theme,
        expectedMigrated.accent,
        expectedMigrated.customAccentHex
      )

      expect(dataset.accent).toBe(expectedMigrated.accent)
      expect(storage.getItem('ideal-site:accent')).toBe(expectedMigrated.accent)
      for (const [varName, varVal] of Object.entries(expectedVars)) {
        expect(styleMap.get(varName), `${scenario.theme}:${scenario.savedAccent}:${varName}`).toBe(
          varVal
        )
      }
    }
  })

  it('S2-B: exposes 6 canonical quick swatches, validates/commits HEX drafts cleanly, and contains 0 native color inputs or EN Cyrillic', () => {
    expect(QUICK_ACID_SWATCHES).toEqual([
      '#00FFE5',
      '#00FF66',
      '#ADFF00',
      '#7C3AED',
      '#FF244C',
      '#FF00FF'
    ])

    expect(isCompleteSixHexDraft('#FF0055')).toBe(true)
    expect(isCompleteSixHexDraft('ffff00')).toBe(true)
    expect(isCompleteSixHexDraft('#FF0')).toBe(false)
    expect(isCompleteSixHexDraft('#GGGGGG')).toBe(false)

    expect(isValidShortOrFullHexDraft('#f05')).toBe(true)
    expect(isValidShortOrFullHexDraft('0f6')).toBe(true)
    expect(isValidShortOrFullHexDraft('#FFFF00')).toBe(true)
    expect(isValidShortOrFullHexDraft('not-a-hex')).toBe(false)
    expect(isValidShortOrFullHexDraft('#12')).toBe(false)

    expect(commitHexDraft('#f05', '#00FFE5')).toBe('#FF0055')
    expect(commitHexDraft('  ffff00 ', '#00FFE5')).toBe('#FFFF00')
    expect(commitHexDraft('not-a-hex', '#FF0055')).toBe('#FF0055')
    expect(commitHexDraft('', '#FFFF00')).toBe('#FFFF00')

    // Conic spectrum swatch on 4th slot (Custom)
    const customSpec = ACCENT_SPECS.find((s) => s.id === 'custom')
    expect(customSpec?.darkSwatch).toBe(
      'conic-gradient(from 135deg, #00FFE5, #7C3AED, #FF244C, #ADFF00, #00FF66, #00FFE5)'
    )
    expect(customSpec?.lightSwatch).toBe(
      'conic-gradient(from 135deg, #00FFE5, #7C3AED, #FF244C, #ADFF00, #00FF66, #00FFE5)'
    )

    // Translations parity & zero Cyrillic in EN
    const enPopoverValues = Object.values(TRANSLATIONS.en.stylePopover).join(' ')
    expect(/[А-Яа-яЁё]/.test(enPopoverValues)).toBe(false)
    expect(TRANSLATIONS.ru.stylePopover.hueLabel).toBe('Оттенок')
    expect(TRANSLATIONS.en.stylePopover.hueLabel).toBe('Hue')
    expect(TRANSLATIONS.ru.stylePopover.saturationLabel).toBe('Насыщенность')
    expect(TRANSLATIONS.en.stylePopover.saturationLabel).toBe('Saturation')
    expect(TRANSLATIONS.ru.stylePopover.brightnessLabel).toBe('Яркость')
    expect(TRANSLATIONS.en.stylePopover.brightnessLabel).toBe('Brightness')

    // Zero <input type="color"> across SiteHeader & CustomAccentPicker
    const headerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteHeader.tsx'),
      'utf8'
    )
    const pickerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CustomAccentPicker.tsx'),
      'utf8'
    )
    expect(/type\s*=\s*['"]color['"]/i.test(headerSrc)).toBe(false)
    expect(/type\s*=\s*['"]color['"]/i.test(pickerSrc)).toBe(false)
  })
})
