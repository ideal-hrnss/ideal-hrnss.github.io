import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { getLegalDocument, RAW_LEGAL_DOCS } from './legalDocuments'
import { LEGAL_SLUGS } from '../utils/legalRouting'

const FORBIDDEN_FPS_RE = /\b(fps|hz)\b|(?<![a-zа-яё0-9])(фпс|гц|герц)(?![a-zа-яё0-9])/i
const CYRILLIC_RE = /[А-Яа-яЁё]/

describe('legalDocuments', () => {
  it('contains complete RU and EN legal documents with required operator details and zero FPS words', () => {
    for (const slug of LEGAL_SLUGS) {
      const ruRaw = RAW_LEGAL_DOCS[slug].ru
      const enRaw = RAW_LEGAL_DOCS[slug].en

      expect(ruRaw.length).toBeGreaterThan(1500)
      expect(enRaw.length).toBeGreaterThan(1200)

      expect(ruRaw).toContain('Батраков Илья Антонович')
      expect(ruRaw).toContain('УНП: BE9308509')
      expect(ruRaw).toContain('ideal.hrnss@gmail.com')
      expect(FORBIDDEN_FPS_RE.test(ruRaw)).toBe(false)

      expect(enRaw).toContain('Batrakov Ilya Antonovich')
      expect(enRaw).toContain('UNP: BE9308509')
      expect(enRaw).toContain('ideal.hrnss@gmail.com')
      expect(FORBIDDEN_FPS_RE.test(enRaw)).toBe(false)
      expect(CYRILLIC_RE.test(enRaw)).toBe(false)

      const ruParsed = getLegalDocument(slug, 'ru')
      const enParsed = getLegalDocument(slug, 'en')
      expect(ruParsed.title.length).toBeGreaterThan(5)
      expect(enParsed.title.length).toBeGreaterThan(5)
      expect(ruParsed.meta.length).toBeGreaterThanOrEqual(4)
      expect(enParsed.meta.length).toBeGreaterThanOrEqual(4)
      expect(ruParsed.sections.length).toBeGreaterThanOrEqual(3)
      expect(enParsed.sections.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('matches reference markdown files in dev/legal byte-for-byte when dev directory is present', () => {
    const devLegalDir = path.resolve(process.cwd(), 'dev', 'legal')
    if (!fs.existsSync(devLegalDir)) {
      return
    }
    const srcLegalDir = path.resolve(process.cwd(), 'src', 'content', 'legal')
    for (const slug of LEGAL_SLUGS) {
      for (const lang of ['ru', 'en'] as const) {
        const refBuf = fs.readFileSync(path.join(devLegalDir, `${slug}-${lang}.md`))
        const srcBuf = fs.readFileSync(path.join(srcLegalDir, `${slug}-${lang}.md`))
        expect(Buffer.compare(srcBuf, refBuf)).toBe(0)
      }
    }
  })
})
