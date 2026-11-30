import cookiesEnRaw from './legal/cookies-en.md?raw'
import cookiesRuRaw from './legal/cookies-ru.md?raw'
import eulaEnRaw from './legal/eula-en.md?raw'
import eulaRuRaw from './legal/eula-ru.md?raw'
import privacyEnRaw from './legal/privacy-en.md?raw'
import privacyRuRaw from './legal/privacy-ru.md?raw'
import refundEnRaw from './legal/refund-en.md?raw'
import refundRuRaw from './legal/refund-ru.md?raw'
import termsEnRaw from './legal/terms-en.md?raw'
import termsRuRaw from './legal/terms-ru.md?raw'
import type { SiteLang } from '../types/theme'
import { LEGAL_SLUGS, type LegalSlug } from '../utils/legalRouting'

export type LegalBlock =
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'ul'; readonly items: readonly string[] }
  | { readonly type: 'ol'; readonly items: readonly string[] }

export interface LegalMetaItem {
  readonly label: string
  readonly value: string
}

export interface LegalSection {
  readonly id: string
  readonly heading: string
  readonly blocks: readonly LegalBlock[]
}

export interface ParsedLegalDocument {
  readonly slug: LegalSlug
  readonly lang: SiteLang
  readonly title: string
  readonly meta: readonly LegalMetaItem[]
  readonly sections: readonly LegalSection[]
}

export const RAW_LEGAL_DOCS: Readonly<Record<LegalSlug, Readonly<Record<SiteLang, string>>>> = {
  terms: { ru: termsRuRaw, en: termsEnRaw },
  privacy: { ru: privacyRuRaw, en: privacyEnRaw },
  refund: { ru: refundRuRaw, en: refundEnRaw },
  eula: { ru: eulaRuRaw, en: eulaEnRaw },
  cookies: { ru: cookiesRuRaw, en: cookiesEnRaw }
} as const

export function parseLegalMarkdown(
  slug: LegalSlug,
  lang: SiteLang,
  markdown: string
): ParsedLegalDocument {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let title = ''
  const meta: LegalMetaItem[] = []
  const sections: LegalSection[] = []

  let currentHeading: string | null = null
  let currentBlocks: LegalBlock[] = []
  let activeListType: 'ul' | 'ol' | null = null
  let activeListItems: string[] = []
  let sectionIndex = 0

  const flushList = (): void => {
    if (activeListType && activeListItems.length > 0) {
      currentBlocks.push({
        type: activeListType,
        items: [...activeListItems]
      })
    }
    activeListType = null
    activeListItems = []
  }

  const flushSection = (): void => {
    flushList()
    if (currentHeading !== null) {
      sectionIndex += 1
      sections.push({
        id: `${slug}-sec-${String(sectionIndex)}`,
        heading: currentHeading,
        blocks: currentBlocks
      })
      currentHeading = null
      currentBlocks = []
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (line.length === 0) {
      flushList()
      continue
    }

    if (line.startsWith('# ')) {
      title = line.slice(2).trim()
      continue
    }

    if (line.startsWith('## ')) {
      flushSection()
      currentHeading = line.slice(3).trim()
      continue
    }

    if (currentHeading === null) {
      const colonIdx = line.indexOf(':')
      if (colonIdx > 0) {
        meta.push({
          label: line.slice(0, colonIdx).trim(),
          value: line.slice(colonIdx + 1).trim()
        })
      } else {
        meta.push({ label: '', value: line })
      }
      continue
    }

    if (line.startsWith('- ')) {
      if (activeListType !== 'ul') {
        flushList()
        activeListType = 'ul'
      }
      activeListItems.push(line.slice(2).trim())
      continue
    }

    const orderedMatch = /^(\d+)\.\s+(.+)$/.exec(line)
    if (orderedMatch && orderedMatch[2]) {
      if (activeListType !== 'ol') {
        flushList()
        activeListType = 'ol'
      }
      activeListItems.push(orderedMatch[2].trim())
      continue
    }

    flushList()
    currentBlocks.push({ type: 'paragraph', text: line })
  }

  flushSection()

  return {
    slug,
    lang,
    title,
    meta,
    sections
  }
}

const parsedCache = new Map<string, ParsedLegalDocument>()

export function getLegalDocument(slug: LegalSlug, lang: SiteLang): ParsedLegalDocument {
  const key = `${slug}:${lang}`
  const cached = parsedCache.get(key)
  if (cached) return cached
  const parsed = parseLegalMarkdown(slug, lang, RAW_LEGAL_DOCS[slug][lang])
  parsedCache.set(key, parsed)
  return parsed
}

export function getAllLegalSlugs(): readonly LegalSlug[] {
  return LEGAL_SLUGS
}
