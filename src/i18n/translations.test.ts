import { describe, expect, it } from 'vitest'
import { TRANSLATIONS } from './translations'

function collectStrings(obj: unknown, out: string[] = []): string[] {
  if (typeof obj === 'string') {
    out.push(obj)
    return out
  }
  if (typeof obj === 'object' && obj !== null) {
    for (const val of Object.values(obj)) {
      collectStrings(val, out)
    }
  }
  return out
}

describe('TRANSLATIONS', () => {
  it('contains zero Cyrillic characters in EN dictionary', () => {
    const enStrings = collectStrings(TRANSLATIONS.en)
    const cyrillic = /[А-Яа-яЁё]/
    const offending = enStrings.filter((s) => cyrillic.test(s))
    expect(offending).toEqual([])
  })

  it('contains zero forbidden frame-rate words in RU and EN', () => {
    const allStrings = [...collectStrings(TRANSLATIONS.ru), ...collectStrings(TRANSLATIONS.en)]
    const forbidden = /\b(fps|hz)\b|(?<![a-zа-яё0-9])(фпс|гц|герц)(?![a-zа-яё0-9])/i
    const offending = allStrings.filter((s) => forbidden.test(s))
    expect(offending).toEqual([])
  })

  it('contains zero forbidden UI copy phrases (AI IDE, Liquid Glass, жидкое стекло, Hole Mode)', () => {
    const allStrings = [...collectStrings(TRANSLATIONS.ru), ...collectStrings(TRANSLATIONS.en)]
    const forbiddenCopy = /AI\s+IDE|жидк[а-яё]*\s+стекл[а-яё]*|liquid\s+glass|refractive\s+glass|hole\s+mode|hole-mode/i
    const offending = allStrings.filter((s) => forbiddenCopy.test(s))
    expect(offending).toEqual([])
  })

  it('has matching string counts between RU and EN', () => {
    expect(collectStrings(TRANSLATIONS.ru).length).toBe(collectStrings(TRANSLATIONS.en).length)
  })
})
