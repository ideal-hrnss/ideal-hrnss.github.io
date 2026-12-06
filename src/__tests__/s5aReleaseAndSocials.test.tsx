import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HeroSection } from '../components/HeroSection'
import { OFFICIAL_SOCIAL_LINKS, SiteFooter } from '../components/SiteFooter'
import {
  IDEAL_RELEASES_URL,
  IDEAL_TELEGRAM_URL,
  IDEAL_TIKTOK_URL,
  IDEAL_X_URL,
  IDEAL_YOUTUBE_URL
} from '../constants/links'
import { DEFAULT_RELEASE_INFO } from '../hooks/useLatestRelease'
import { TRANSLATIONS } from '../i18n/translations'

const CYRILLIC_RE = /[А-Яа-яЁё]/
const EMOJI_RE = /\p{Emoji_Presentation}/u
const SOCIAL_PICTO_RE = /\p{Extended_Pictographic}/u

describe('S5-A Official Social Channels & Zero-CLS Hero Release Reservation', () => {
  it('defines all 4 canonical IDEal social URLs with exact handles and case', () => {
    expect(IDEAL_YOUTUBE_URL).toBe('https://www.youtube.com/@IDEal_harness')
    expect(IDEAL_TELEGRAM_URL).toBe('https://t.me/IDEal_harness')
    expect(IDEAL_X_URL).toBe('https://x.com/ideal_harness')
    expect(IDEAL_TIKTOK_URL).toBe('https://www.tiktok.com/@ideal_harness')

    expect(OFFICIAL_SOCIAL_LINKS).toEqual([
      {
        id: 'youtube',
        brand: 'YouTube',
        handle: '@IDEal_harness',
        href: 'https://www.youtube.com/@IDEal_harness'
      },
      {
        id: 'telegram',
        brand: 'Telegram',
        handle: '@IDEal_harness',
        href: 'https://t.me/IDEal_harness'
      },
      {
        id: 'x',
        brand: 'X',
        handle: '@ideal_harness',
        href: 'https://x.com/ideal_harness'
      },
      {
        id: 'tiktok',
        brand: 'TikTok',
        handle: '@ideal_harness',
        href: 'https://www.tiktok.com/@ideal_harness'
      }
    ])
  })

  it('renders all 4 social buttons in SiteFooter (RU & EN) with pure SVG glyphs, 0 emojis, rel="noopener noreferrer" and 0 Cyrillic in EN', () => {
    const noop = (): void => {}
    const ruHtml = renderToStaticMarkup(
      <SiteFooter dict={TRANSLATIONS.ru} basePath="/" onOpenLegal={noop} />
    )
    const enHtml = renderToStaticMarkup(
      <SiteFooter dict={TRANSLATIONS.en} basePath="/" onOpenLegal={noop} />
    )

    expect(CYRILLIC_RE.test(enHtml)).toBe(false)
    expect(EMOJI_RE.test(ruHtml)).toBe(false)
    expect(EMOJI_RE.test(enHtml)).toBe(false)

    for (const html of [ruHtml, enHtml]) {
      for (const social of OFFICIAL_SOCIAL_LINKS) {
        expect(html).toContain(`data-testid="footer-social-${social.id}"`)
        expect(html).toContain(`href="${social.href}"`)
        expect(html).toContain(social.brand)
        expect(html).toContain(social.handle)
      }
      const socialMatches = [
        ...html.matchAll(/<a[^>]+data-testid="footer-social-(youtube|telegram|x|tiktok)"[^>]*>([\s\S]*?)<\/a>/g)
      ]
      expect(socialMatches).toHaveLength(4)
      for (const m of socialMatches) {
        const anchorTag = m[0] ?? ''
        const inner = m[2] ?? ''
        expect(anchorTag).toContain('target="_blank"')
        expect(anchorTag).toContain('rel="noopener noreferrer"')
        expect(inner).toContain('<svg')
        expect(inner).toContain('<path')
        expect(SOCIAL_PICTO_RE.test(inner)).toBe(false)
      }
    }
  })

  it('reserves identical Hero release badge and copy-for-PC sizer markup before and after latest.json resolution', () => {
    const noop = (): void => {}
    const fallbackHtml = renderToStaticMarkup(
      <HeroSection
        dict={TRANSLATIONS.ru}
        release={DEFAULT_RELEASE_INFO}
        basePath="/"
        onOpenLegal={noop}
      />
    )
    const resolvedHtml = renderToStaticMarkup(
      <HeroSection
        dict={TRANSLATIONS.ru}
        release={{
          version: 'v1.7.0',
          downloadUrl:
            'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal_1.7.0_x64-setup.exe',
          isDirectInstaller: true,
          notesUrl: IDEAL_RELEASES_URL
        }}
        basePath="/"
        onOpenLegal={noop}
      />
    )

    expect(fallbackHtml).toContain('data-testid="hero-release-badge"')
    expect(fallbackHtml).toContain('class="hero-version-sizer"')
    expect(fallbackHtml).toContain('Релиз · GitHub')
    expect(fallbackHtml).toContain(`href="${IDEAL_RELEASES_URL}"`)

    expect(resolvedHtml).toContain('data-testid="hero-release-badge"')
    expect(resolvedHtml).toContain('class="hero-version-sizer"')
    expect(resolvedHtml).toContain('Релиз v1.7.0')
    expect(resolvedHtml).toContain('IDEal_1.7.0_x64-setup.exe')
    expect(resolvedHtml).toContain('class="hero-copy-btn-sizer"')
  })

  it('keeps 0 type assertions (except as const) across S5-A modified source files and includes exact latest.json source in CSP', () => {
    const root = process.cwd()
    const cspHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    expect(cspHtml).toContain('https://github.com/ideal-hrnss/IDEal-releases/')
    expect(cspHtml).toContain('https://release-assets.githubusercontent.com')
    expect(cspHtml).toContain('https://objects.githubusercontent.com')

    const s5aSourceFiles = [
      'src/constants/links.ts',
      'src/hooks/useLatestRelease.ts',
      'src/components/HeroSection.tsx',
      'src/components/SiteFooter.tsx'
    ]
    for (const relPath of s5aSourceFiles) {
      const code = fs.readFileSync(path.join(root, relPath), 'utf8')
      const asMatches = [...code.matchAll(/\bas\s+([A-Za-z_][A-Za-z0-9_.]*)/g)].filter(
        (m) => m[1] !== 'const'
      )
      expect(asMatches, `Forbidden type assertion in ${relPath}`).toHaveLength(0)
    }
  })
})
