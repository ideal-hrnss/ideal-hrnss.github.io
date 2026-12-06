import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { getLegalDocument, RAW_LEGAL_DOCS } from '../content/legalDocuments'
import { TRANSLATIONS } from '../i18n/translations'
import { LEGAL_SLUGS } from '../utils/legalRouting'

function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') {
    out.push(node)
    return out
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      collectStrings(item, out)
    }
    return out
  }
  if (typeof node === 'object' && node !== null) {
    for (const val of Object.values(node)) {
      collectStrings(val, out)
    }
  }
  return out
}

function sha256Buffer(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex')
}

const CYRILLIC_RE = /[А-Яа-яЁё]/
const FORBIDDEN_FRAME_RATE_RE = /\b(fps|hz)\b|(?<![a-zа-яё0-9])(фпс|гц|герц)(?![a-zа-яё0-9])/i
const FORBIDDEN_LEGAL_AND_UI_TERMS_RE =
  /ideal-hrnss\.github\.io|Adblock\s+for\s+YouTube|YouTube\s+Adblock|\bAdGuard\b|Adguard\s+Software|IDEal\s+Free\s+Pool|3\s*устройств|трёх\s+активных|3\s*devices|3-device|3\s+simultaneous\s+devices|3\s+Windows\s+workstations|Antigravity\s+CLI|Google\s+Antigravity|\bAI\s+IDE\b|Soft\s*\/\s*Acid|Acid\s*\/\s*Soft|Мягкие\s*\/\s*Кислотные/i

describe('S4-C Legal & Terminology Parity (10 RU/EN Legal Docs + UI Sync)', () => {
  it('validates all 10 RU/EN legal documents exist, parse cleanly, use LF newlines, and have 0 Cyrillic in EN', () => {
    const srcLegalDir = path.resolve(process.cwd(), 'src', 'content', 'legal')
    const seenFiles: string[] = []

    for (const slug of LEGAL_SLUGS) {
      for (const lang of ['ru', 'en'] as const) {
        const fileName = `${slug}-${lang}.md`
        const filePath = path.join(srcLegalDir, fileName)
        expect(fs.existsSync(filePath), `${fileName} must exist`).toBe(true)

        const rawText = fs.readFileSync(filePath, 'utf8')
        expect(rawText.length, `${fileName} must not be empty`).toBeGreaterThan(1500)
        expect(rawText.includes('\r\n'), `${fileName} must use LF line endings`).toBe(false)
        expect(rawText.startsWith('\uFEFF'), `${fileName} must not have UTF-8 BOM`).toBe(false)
        expect(RAW_LEGAL_DOCS[slug][lang]).toBe(rawText)

        expect(rawText, `${fileName} must have 0 frame-rate mentions`).not.toMatch(
          FORBIDDEN_FRAME_RATE_RE
        )
        if (lang === 'en') {
          expect(rawText, `${fileName} must have 0 Cyrillic characters`).not.toMatch(CYRILLIC_RE)
        }

        const parsed = getLegalDocument(slug, lang)
        expect(parsed.title.length).toBeGreaterThan(5)
        expect(parsed.meta.length).toBeGreaterThanOrEqual(5)
        expect(parsed.sections.length).toBeGreaterThanOrEqual(3)

        seenFiles.push(fileName)
      }
    }

    expect(seenFiles).toHaveLength(10)
  })

  it('guarantees 0 remnants of AdGuard, 3-device limit, ideal-hrnss.github.io, Adblock for YouTube, IDEal Free Pool, and Antigravity CLI across all 10 legal docs, translations.ts, and prerender-legal.mjs', () => {
    for (const slug of LEGAL_SLUGS) {
      for (const lang of ['ru', 'en'] as const) {
        const raw = RAW_LEGAL_DOCS[slug][lang]
        expect(raw, `${slug}-${lang}.md has forbidden legacy term`).not.toMatch(
          FORBIDDEN_LEGAL_AND_UI_TERMS_RE
        )
      }
    }

    const allDictStrings = [...collectStrings(TRANSLATIONS.ru), ...collectStrings(TRANSLATIONS.en)]
    const offendingStrings = allDictStrings.filter((s) => FORBIDDEN_LEGAL_AND_UI_TERMS_RE.test(s))
    expect(offendingStrings).toEqual([])

    const prerenderRaw = fs.readFileSync(
      path.resolve(process.cwd(), 'scripts', 'prerender-legal.mjs'),
      'utf8'
    )
    expect(prerenderRaw).not.toMatch(FORBIDDEN_LEGAL_AND_UI_TERMS_RE)
  })

  it('verifies UNP BE9308509, https://getideal.space/, Lava.top, RollyPay / OMNEXIS TECH LTD, non-refundable donations, IDEal Shield + IDEal Media Shield (brave/adblock-rust MPL-2.0), up to 2 active devices, Free Pool, Antigravity, and Google Limited Use', () => {
    for (const slug of LEGAL_SLUGS) {
      const ru = RAW_LEGAL_DOCS[slug].ru
      const en = RAW_LEGAL_DOCS[slug].en

      expect(ru, `${slug}-ru.md missing УНП: BE9308509`).toContain('УНП: BE9308509')
      expect(ru, `${slug}-ru.md missing https://getideal.space/`).toContain(
        'https://getideal.space/'
      )
      expect(ru, `${slug}-ru.md missing ideal.hrnss@gmail.com`).toContain('ideal.hrnss@gmail.com')
      expect(ru, `${slug}-ru.md missing https://t.me/IDEal_harness`).toContain(
        'https://t.me/IDEal_harness'
      )

      expect(en, `${slug}-en.md missing UNP: BE9308509`).toContain('UNP: BE9308509')
      expect(en, `${slug}-en.md missing https://getideal.space/`).toContain(
        'https://getideal.space/'
      )
      expect(en, `${slug}-en.md missing ideal.hrnss@gmail.com`).toContain('ideal.hrnss@gmail.com')
      expect(en, `${slug}-en.md missing https://t.me/IDEal_harness`).toContain(
        'https://t.me/IDEal_harness'
      )
    }

    // Payment agents & non-refundable voluntary donations in Terms, Privacy, and Refund policies
    for (const slug of ['terms', 'privacy', 'refund'] as const) {
      for (const lang of ['ru', 'en'] as const) {
        const doc = RAW_LEGAL_DOCS[slug][lang]
        expect(doc, `${slug}-${lang}.md missing Lava.top`).toContain('Lava.top')
        expect(doc, `${slug}-${lang}.md missing RollyPay`).toContain('RollyPay')
        expect(doc, `${slug}-${lang}.md missing OMNEXIS TECH LTD`).toContain('OMNEXIS TECH LTD')
      }
    }

    expect(RAW_LEGAL_DOCS.terms.ru).toContain('возврату не подлежат')
    expect(RAW_LEGAL_DOCS.terms.en).toContain('non-refundable')
    expect(RAW_LEGAL_DOCS.refund.ru).toContain('Поддержать IDEal')
    expect(RAW_LEGAL_DOCS.refund.en).toContain('Support IDEal')

    // IDEal Shield + IDEal Media Shield (brave/adblock-rust under MPL-2.0), 2-device limit, Free Pool, official Antigravity sign-in & local CLIs in Terms and EULA
    for (const slug of ['terms', 'eula'] as const) {
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('IDEal Shield')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('IDEal Media Shield')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('brave/adblock-rust')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('MPL-2.0')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('THIRD-PARTY-NOTICES.txt')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('до 2 активных устройств одновременно')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('Free Pool')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('Antigravity')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('Claude Code CLI')
      expect(RAW_LEGAL_DOCS[slug].ru).toContain('OpenAI Codex CLI')
      expect(RAW_LEGAL_DOCS[slug].ru.toLowerCase()).toContain('мультиаккаунт подписок')

      expect(RAW_LEGAL_DOCS[slug].en).toContain('IDEal Shield')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('IDEal Media Shield')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('brave/adblock-rust')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('MPL-2.0')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('THIRD-PARTY-NOTICES.txt')
      expect(RAW_LEGAL_DOCS[slug].en).toMatch(/up to 2 (?:\(two\) )?active devices simultaneously/)
      expect(RAW_LEGAL_DOCS[slug].en).toContain('Free Pool')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('Antigravity')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('Claude Code CLI')
      expect(RAW_LEGAL_DOCS[slug].en).toContain('OpenAI Codex CLI')
      expect(RAW_LEGAL_DOCS[slug].en.toLowerCase()).toContain('subscription multi-account')
    }

    expect(RAW_LEGAL_DOCS.privacy.ru).toContain('до 2 активных устройств')
    expect(RAW_LEGAL_DOCS.privacy.en).toContain('2-device limit')
    expect(RAW_LEGAL_DOCS.privacy.en).toContain('up to 2 active devices')

    // Google API Services User Data Policy & Limited Use disclosure in Privacy Policy
    for (const lang of ['ru', 'en'] as const) {
      const priv = RAW_LEGAL_DOCS.privacy[lang]
      expect(priv).toContain('Free Pool')
      expect(priv).toContain('Antigravity')
      expect(priv).toContain('Claude Code CLI')
      expect(priv).toContain('OpenAI Codex CLI')
      expect(priv).toContain('Limited Use')
      expect(priv).toContain('https://developers.google.com/terms/api-services-user-data-policy')
      expect(priv).toContain('drive.file')
      expect(priv).toContain('gmail.readonly')
      expect(priv).toContain('Windows DPAPI')
    }
  })

  it('enforces 10/10 byte-for-byte SHA-256 identity between dev/legal/*.md and src/content/legal/*.md', () => {
    const srcLegalDir = path.resolve(process.cwd(), 'src', 'content', 'legal')
    const devLegalDir = path.resolve(process.cwd(), 'dev', 'legal')

    const srcHashes: string[] = []
    for (const slug of LEGAL_SLUGS) {
      for (const lang of ['ru', 'en'] as const) {
        const srcBuf = fs.readFileSync(path.join(srcLegalDir, `${slug}-${lang}.md`))
        expect(srcBuf.length).toBeGreaterThan(1500)
        srcHashes.push(sha256Buffer(srcBuf))
      }
    }
    expect(srcHashes).toHaveLength(10)

    // In public GitHub Actions CI, /dev/ is gitignored; locally, dev/legal MUST match 10/10 byte-for-byte
    if (!fs.existsSync(devLegalDir)) {
      return
    }

    let matchedCount = 0
    for (const slug of LEGAL_SLUGS) {
      for (const lang of ['ru', 'en'] as const) {
        const fileName = `${slug}-${lang}.md`
        const devPath = path.join(devLegalDir, fileName)
        const srcPath = path.join(srcLegalDir, fileName)

        expect(fs.existsSync(devPath), `dev/legal/${fileName} must exist`).toBe(true)
        const devBuf = fs.readFileSync(devPath)
        const srcBuf = fs.readFileSync(srcPath)

        expect(
          sha256Buffer(srcBuf),
          `SHA-256 mismatch between dev/legal/${fileName} and src/content/legal/${fileName}`
        ).toBe(sha256Buffer(devBuf))
        expect(Buffer.compare(srcBuf, devBuf)).toBe(0)
        matchedCount += 1
      }
    }

    expect(matchedCount).toBe(10)
  })
})
