import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { migrateSiteAccentStorage, SITE_STORAGE_KEYS, type StorageLike } from '../hooks/useSitePreferences'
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
  '#3B82FF',
  '#ADFF00',
  '#00FFE5',
  '#BF00FF',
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
  '#BF6BFF',
  '#FF2E5F'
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

describe('S2-A: 5-slot IDEal 1.7 accents, 24 extreme HEX WCAG contrast & localStorage migration', () => {
  const modes: readonly ThemeMode[] = ['dark', 'light']

  it('exposes strictly the 5 canonical IDEal 1.7 slots (Titanium, Glacier, Cobalt, Champagne, Custom)', () => {
    expect(ACCENT_IDS).toEqual(['standard', 'teal', 'cobalt', 'amber', 'custom'])
    expect(ACCENT_SPECS.map((s) => s.id)).toEqual(ACCENT_IDS)
    expect(ACCENT_SPECS.map((s) => s.labelRu)).toEqual([
      'Моно',
      'Ледник',
      'Кобальт',
      'Янтарь',
      'Свой'
    ])
    expect(ACCENT_SPECS.map((s) => s.labelEn)).toEqual([
      'Titanium',
      'Glacier',
      'Cobalt',
      'Champagne',
      'Custom'
    ])
    expect(DEFAULT_CUSTOM_ACCENT_HEX).toBe('#00FFE5')

    for (const id of ACCENT_IDS) {
      expect(isAccentId(id)).toBe(true)
    }
    expect(isAccentId('lime')).toBe(false)
    expect(isAccentId('purple')).toBe(false)
    expect(isAccentId('red')).toBe(false)
  })

  it('guarantees >= 7.0 button contrast (accent vs accentOn) and >= 4.5 ink contrast across all 4 presets in Dark and Light', () => {
    const presets: readonly ('standard' | 'teal' | 'cobalt' | 'amber')[] = [
      'standard',
      'teal',
      'cobalt',
      'amber'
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
        ).toBeGreaterThanOrEqual(7.0)
        expect(
          inkContrast,
          `${mode}:${preset} ink=${tokens.accentInk} vs bg=${bgBase}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('guarantees >= 7.0 button contrast and >= 4.5 ink contrast across all 24 extreme sRGB HEX values in Dark and Light without whitening pure neons', () => {
    expect(EXTREME_24_HEX.length).toBeGreaterThanOrEqual(24)

    for (const mode of modes) {
      const bgBase = mode === 'light' ? '#FFFFFF' : '#000000'
      for (const hex of EXTREME_24_HEX) {
        const tokens = resolveSiteAccentTokens(mode, 'custom', hex)
        const buttonContrast = wcagContrastRatio(tokens.accent, tokens.accentOn)
        const inkContrast = wcagContrastRatio(tokens.accentInk, bgBase)

        expect(tokens.rawAccent).toBe(hex)
        expect(['#000000', '#FFFFFF']).toContain(tokens.accentOn)
        expect(
          buttonContrast,
          `${mode}:custom(${hex}) -> accent=${tokens.accent} vs on=${tokens.accentOn}`
        ).toBeGreaterThanOrEqual(7.0)
        expect(
          inkContrast,
          `${mode}:custom(${hex}) -> ink=${tokens.accentInk} vs bg=${bgBase}`
        ).toBeGreaterThanOrEqual(4.5)
      }
    }

    // Неоновые цвета с собственной яркостью >= 7:1 к #000/#FFF остаются 1:1 и не выбеливаются
    for (const pureNeon of [
      '#00FFE5',
      '#00FF66',
      '#00FFFF',
      '#FFFF00',
      '#ADFF00',
      '#00FF00',
      '#0000FF',
      '#000000',
      '#FFFFFF'
    ]) {
      expect(resolveSiteAccentTokens('dark', 'custom', pureNeon).accent).toBe(pureNeon)
      expect(resolveSiteAccentTokens('light', 'custom', pureNeon).accent).toBe(pureNeon)
    }

    // Неоновые оттенки в полосе средней яркости (#FF0055, #BF00FF, #FF0000) сохраняют 100% HSV Saturation (0% выбеливания)
    for (const deepNeon of ['#FF0055', '#BF00FF', '#FF0000', '#FF5500', '#0055FF']) {
      const resolved = resolveSiteAccentTokens('dark', 'custom', deepNeon)
      expect(hexToPickerHsv(resolved.accent).saturation).toBe(100)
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

  it('migrates legacy localStorage values (lime, purple, red, tone) cleanly and matches public/theme-init.js before first paint', () => {
    expect(migrateStoredAccentState('lime')).toEqual({
      accent: 'custom',
      customAccentHex: '#39FF6C',
      migratedFromLegacy: true
    })
    expect(migrateStoredAccentState('purple')).toEqual({
      accent: 'custom',
      customAccentHex: '#BF6BFF',
      migratedFromLegacy: true
    })
    expect(migrateStoredAccentState('red')).toEqual({
      accent: 'custom',
      customAccentHex: '#FF2E5F',
      migratedFromLegacy: true
    })
    expect(migrateStoredAccentState('standard')).toEqual({
      accent: 'standard',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: false
    })
    expect(migrateStoredAccentState('teal')).toEqual({
      accent: 'teal',
      customAccentHex: '#00FFE5',
      migratedFromLegacy: false
    })

    const legacyLimeStorage = createMemoryStorage({
      [SITE_STORAGE_KEYS.accent]: 'lime',
      [SITE_STORAGE_KEYS.legacyTone]: 'soft'
    })
    const migratedLime = migrateSiteAccentStorage(legacyLimeStorage)
    expect(migratedLime).toEqual({ accent: 'custom', customAccentHex: '#39FF6C' })
    expect(legacyLimeStorage.getItem(SITE_STORAGE_KEYS.accent)).toBe('custom')
    expect(legacyLimeStorage.getItem(SITE_STORAGE_KEYS.customAccentHex)).toBe('#39FF6C')
    expect(legacyLimeStorage.getItem(SITE_STORAGE_KEYS.legacyTone)).toBeNull()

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
      { theme: 'dark', savedAccent: 'lime', savedHex: '' },
      { theme: 'light', savedAccent: 'purple', savedHex: '' },
      { theme: 'dark', savedAccent: 'red', savedHex: '' },
      { theme: 'dark', savedAccent: 'cobalt', savedHex: '' },
      { theme: 'light', savedAccent: 'amber', savedHex: '' },
      { theme: 'dark', savedAccent: 'custom', savedHex: '#FF0055' },
      { theme: 'light', savedAccent: 'custom', savedHex: '#FFFF00' }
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
      expect(styleMap.get('--accent')).toBe(expectedVars['--accent'])
      expect(styleMap.get('--accent-on')).toBe(expectedVars['--accent-on'])
      expect(styleMap.get('--accent-ink')).toBe(expectedVars['--accent-ink'])
    }
  })

  it('S2-B: exposes 6 canonical quick acid swatches, validates/commits HEX drafts cleanly, and contains 0 native color inputs or EN Cyrillic', () => {
    expect(QUICK_ACID_SWATCHES).toEqual([
      '#00FFE5',
      '#00FF66',
      '#ADFF00',
      '#3B82FF',
      '#BF00FF',
      '#FF0055'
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

    // Rainbow conic swatch on 5th slot (Custom)
    const customSpec = ACCENT_SPECS.find((s) => s.id === 'custom')
    expect(customSpec?.darkSwatch).toBe(
      'conic-gradient(from 135deg, #00FFE5, #3B82FF, #BF00FF, #FF0055, #ADFF00, #00FFE5)'
    )
    expect(customSpec?.lightSwatch).toBe(
      'conic-gradient(from 135deg, #00FFE5, #3B82FF, #BF00FF, #FF0055, #ADFF00, #00FFE5)'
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
