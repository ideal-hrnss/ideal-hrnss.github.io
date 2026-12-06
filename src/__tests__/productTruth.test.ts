import fs from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FeaturesShowcase } from '../components/FeaturesShowcase'
import { HeroSection } from '../components/HeroSection'
import { IdealPreviewWindow } from '../components/IdealPreviewWindow'
import { PaymentReturnBanner } from '../components/PaymentReturnBanner'
import { PricingSection } from '../components/PricingSection'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { SupportDonateModal } from '../components/SupportDonateModal'
import { IDEAL_RELEASES_URL } from '../constants/links'
import type { SitePreferences } from '../hooks/useSitePreferences'
import { TRANSLATIONS, type InfoClueCopy } from '../i18n/translations'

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

function flattenClue(clue: InfoClueCopy): string {
  return [clue.title, clue.body, ...(clue.bullets ?? [])].join(' | ')
}

function createMockPrefs(lang: 'ru' | 'en', theme: 'dark' | 'light' = 'dark'): SitePreferences {
  const noop = (): void => {}
  return {
    lang,
    theme,
    accent: 'standard',
    customAccentHex: '#00FFE5',
    wallpaper: 'orbital-astrolabe',
    setLang: noop,
    toggleLang: noop,
    setTheme: noop,
    toggleTheme: noop,
    setAccent: noop,
    setCustomAccentHex: noop,
    setWallpaper: noop,
    toggleWallpaper: noop
  }
}

const CYRILLIC_RE = /[А-Яа-яЁё]/
const FORBIDDEN_FRAME_RATE_RE = /\b(fps|hz)\b|(?<![a-zа-яё0-9])(фпс|гц|герц)(?![a-zа-яё0-9])/i
const FORBIDDEN_PRODUCT_TERMS_RE =
  /\bAI\s+IDE\b|YouTube\s+Adblock|Adblock\s+for\s+YouTube|\bAdGuard\b|Adguard\s+Software|IDEal\s+Free\s+Pool|3\s*устройств|трёх\s+активных|3\s*devices|3-device|3\s+simultaneous\s+devices|3\s+Windows\s+workstations|Antigravity\s+CLI|Google\s+Antigravity|Мультиаккаунт\s+CLI|CLI\s+multi-account|agent[\s-]*cursor|live\s+agent\s+cursor|живой\s+курсор|курсор\s+агента|курсором\s+агента|курсоры\s+агентов|Объём|Контур|Acid\s*\/\s*Soft|Soft\s*\/\s*Acid/i

describe('S3-C Product Truth & RU/EN Copy Synchronization', () => {
  it('guarantees 0 Cyrillic characters across the entire EN dictionary and rendered EN UI components', () => {
    const enStrings = collectStrings(TRANSLATIONS.en)
    const cyrillicStrings = enStrings.filter((s) => CYRILLIC_RE.test(s))
    expect(cyrillicStrings).toEqual([])

    const mockPrefsEn = createMockPrefs('en', 'light')
    const noop = (): void => {}
    const renderedEnHtml = [
      renderToStaticMarkup(
        createElement(SiteHeader, {
          prefs: mockPrefsEn,
          dict: TRANSLATIONS.en,
          downloadUrl: IDEAL_RELEASES_URL
        })
      ),
      renderToStaticMarkup(
        createElement(HeroSection, {
          dict: TRANSLATIONS.en,
          release: {
            version: '1.7.0',
            downloadUrl: IDEAL_RELEASES_URL,
            isDirectInstaller: true,
            notesUrl: IDEAL_RELEASES_URL
          },
          basePath: '/',
          onOpenLegal: noop
        })
      ),
      renderToStaticMarkup(createElement(IdealPreviewWindow, { dict: TRANSLATIONS.en })),
      renderToStaticMarkup(createElement(FeaturesShowcase, { dict: TRANSLATIONS.en })),
      renderToStaticMarkup(
        createElement(PricingSection, {
          lang: 'en',
          dict: TRANSLATIONS.en,
          downloadUrl: IDEAL_RELEASES_URL
        })
      ),
      renderToStaticMarkup(
        createElement(SiteFooter, {
          dict: TRANSLATIONS.en,
          basePath: '/',
          onOpenLegal: noop
        })
      ),
      renderToStaticMarkup(
        createElement(PaymentReturnBanner, {
          status: 'success',
          dict: TRANSLATIONS.en,
          onDismiss: noop
        })
      ),
      renderToStaticMarkup(
        createElement(PaymentReturnBanner, {
          status: 'cancel',
          dict: TRANSLATIONS.en,
          onDismiss: noop
        })
      ),
      renderToStaticMarkup(
        createElement(SupportDonateModal, {
          open: true,
          ssrForceMount: true,
          initialTab: 'fiat',
          lang: 'en',
          dict: TRANSLATIONS.en,
          basePath: '/',
          onOpenLegal: noop,
          onClose: noop
        })
      ),
      renderToStaticMarkup(
        createElement(SupportDonateModal, {
          open: true,
          ssrForceMount: true,
          initialTab: 'crypto',
          lang: 'en',
          dict: TRANSLATIONS.en,
          basePath: '/',
          onOpenLegal: noop,
          onClose: noop
        })
      )
    ].join('\n')

    expect(renderedEnHtml).not.toMatch(CYRILLIC_RE)
  })

  it('contains 0 forbidden words (FPS/Hz, AI IDE, YouTube Adblock, agent cursors, legacy slots) in translations, UI components, index.html, and static home prerender', () => {
    const allDictStrings = [...collectStrings(TRANSLATIONS.ru), ...collectStrings(TRANSLATIONS.en)]

    expect(allDictStrings.filter((s) => FORBIDDEN_FRAME_RATE_RE.test(s))).toEqual([])
    expect(allDictStrings.filter((s) => FORBIDDEN_PRODUCT_TERMS_RE.test(s))).toEqual([])
    expect(allDictStrings.filter((s) => /\bLime\b|5\s+слот|5\s+accent/i.test(s))).toEqual([])

    const componentFiles = [
      'src/App.tsx',
      'src/components/SiteHeader.tsx',
      'src/components/HeroSection.tsx',
      'src/components/IdealPreviewWindow.tsx',
      'src/components/FeaturesShowcase.tsx',
      'src/components/PricingSection.tsx',
      'src/components/SiteFooter.tsx',
      'src/components/PaymentReturnBanner.tsx',
      'src/components/SupportDonateModal.tsx',
      'src/utils/paymentReturn.ts',
      'src/utils/cryptoDonate.ts',
      'index.html'
    ] as const

    for (const relPath of componentFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8')
      expect(content, `${relPath} must have 0 frame-rate mentions`).not.toMatch(
        FORBIDDEN_FRAME_RATE_RE
      )
      expect(content, `${relPath} must have 0 forbidden product terms`).not.toMatch(
        FORBIDDEN_PRODUCT_TERMS_RE
      )
    }

    const prerenderScript = fs.readFileSync(
      path.resolve(process.cwd(), 'scripts/prerender-legal.mjs'),
      'utf8'
    )
    const homeStart = prerenderScript.indexOf('function buildStaticHomeFallback')
    const homeEnd = prerenderScript.indexOf('function buildStaticLegalFallback')
    expect(homeStart).toBeGreaterThan(0)
    expect(homeEnd).toBeGreaterThan(homeStart)

    const staticHomeSource = prerenderScript.slice(homeStart, homeEnd)
    expect(staticHomeSource).not.toMatch(FORBIDDEN_FRAME_RATE_RE)
    expect(staticHomeSource).not.toMatch(FORBIDDEN_PRODUCT_TERMS_RE)
    expect(staticHomeSource).toContain('IDEal Shield')
    expect(staticHomeSource).toContain('IDEal Media Shield')
    expect(staticHomeSource).toContain('Swarm')
    expect(staticHomeSource).toContain('5 free trial runs')
    expect(staticHomeSource).toContain('5 пробных запусков')
    expect(staticHomeSource).toContain('Hole Mode')
  })

  it('synchronizes IDEal but free ($0 / 0 ₽) with Free Pool, official Antigravity sign-in, local CLIs, unified IDEal Shield, and 5 Desktop Control trial runs', () => {
    for (const lang of ['ru', 'en'] as const) {
      const free = TRANSLATIONS[lang].pricing.free
      const combined = free.items.map((i) => `${i.label} :: ${flattenClue(i.clue)}`).join('\n')

      expect(free.name).toBe('IDEal but free')
      expect(free.items).toHaveLength(6)
      expect(combined).toContain('Rust + Tauri')
      expect(combined).toContain('Liquid Glass')
      expect(combined).toContain('10')
      expect(combined).toContain('Free Pool')
      expect(combined).not.toContain('IDEal Free Pool')
      expect(combined).toContain('OpenRouter Free')
      expect(combined).toContain('Antigravity')
      expect(combined).not.toContain('Google Antigravity')
      expect(combined).not.toContain('Antigravity CLI')
      expect(combined).toContain('Claude Code CLI')
      expect(combined).toContain('Codex CLI')
      expect(combined).toContain('1 BYOK')
      expect(combined).toContain('IDEal Browser (Sandbox + IDEal Shield)')
      expect(combined).toContain('0.8')
      expect(combined).toContain('Desktop Control')
      expect(combined).toMatch(/5\s+(бесплатных|пробных|запусков|Desktop Control|free)/i)
      expect(combined).toContain('Ctrl+Space')
      expect(combined).toContain('Ctrl+Shift+Space')
      expect(combined).toContain('00..05')
      expect(combined).toContain('Vibe')
      expect(combined).toContain('Game Lounge')
    }

    expect(TRANSLATIONS.ru.features.items[0]!.clue.bullets?.[0]).toContain(
      'сеть, скриптлеты и IDEal Media Shield < 0.8 мс'
    )
    expect(TRANSLATIONS.en.features.items[0]!.clue.bullets?.[0]).toContain(
      'network, scriptlets & IDEal Media Shield < 0.8 ms'
    )
    expect(flattenClue(TRANSLATIONS.ru.pricing.free.items[3]!.clue)).toContain(
      'сеть, скриптлеты и IDEal Media Shield < 0.8 мс'
    )
    expect(flattenClue(TRANSLATIONS.en.pricing.free.items[3]!.clue)).toContain(
      'network, scriptlets & IDEal Media Shield < 0.8 ms'
    )
  })

  it('synchronizes card 04 · models with Free Pool, official Antigravity sign-in, local CLIs, and subscription multi-account auto-rotation', () => {
    const ruModels = TRANSLATIONS.ru.features.items[3]!
    const enModels = TRANSLATIONS.en.features.items[3]!

    expect(ruModels.id).toBe('models')
    expect(enModels.id).toBe('models')

    expect(ruModels.tagline).toContain('Free Pool')
    expect(ruModels.tagline).toContain('Antigravity')
    expect(ruModels.tagline.toLowerCase()).toContain('мультиаккаунт подписок с автосменой')

    expect(enModels.tagline).toContain('Free Pool')
    expect(enModels.tagline).toContain('Antigravity')
    expect(enModels.tagline.toLowerCase()).toContain('subscription multi-account auto-rotation')

    for (const modelCard of [ruModels, enModels]) {
      const fullCardText = `${modelCard.title} | ${modelCard.tagline} | ${flattenClue(modelCard.clue)}`
      expect(fullCardText).toContain('Free Pool')
      expect(fullCardText).not.toContain('IDEal Free Pool')
      expect(fullCardText).toContain('Antigravity')
      expect(fullCardText).not.toContain('Antigravity CLI')
      expect(fullCardText).not.toContain('Google Antigravity')
      expect(fullCardText).toContain('Claude Code CLI')
      expect(fullCardText).toContain('Codex CLI')
    }
  })

  it('synchronizes IDEal in deal ($5 / 500 ₽) with Unlimited Desktop Control, Pro Hole Mode, Swarm Browser (10×5 · 50 tabs), Spider Web, and SBP/RUB/USD/Crypto checkout', () => {
    for (const lang of ['ru', 'en'] as const) {
      const pro = TRANSLATIONS[lang].pricing.pro
      const combined = [
        pro.paymentMethodsLabel,
        flattenClue(pro.paymentClue),
        TRANSLATIONS[lang].pricing.noSignupNotice,
        ...pro.items.map((i) => `${i.label} :: ${flattenClue(i.clue)}`)
      ].join('\n')

      expect(pro.name).toBe('IDEal in deal')
      expect(pro.items).toHaveLength(6)
      expect(combined).toContain('Desktop Control')
      expect(combined).toContain('Ctrl+Space')
      expect(combined).toContain('Ctrl+Shift+Space')
      expect(combined).toContain('Hole Mode')
      expect(combined).toContain('Spider Web')
      expect(combined).toContain('Auto-Git-Worktree')
      expect(combined).toContain('Swarm Browser (10×5 · 50 tabs)')
      expect(combined).toContain('Personal')
      expect(combined).toContain('Mini-Win')
      expect(combined).toContain('MultiAPI')
      expect(combined).toContain('Combo Routing')
      expect(combined).toContain('Antigravity')
      expect(combined).not.toContain('Google Antigravity')
      expect(combined).not.toContain('Antigravity CLI')
      expect(combined).toContain('Claude Code CLI')
      expect(combined).toContain('Codex CLI')
      expect(combined).toContain('Google Drive Sync')
      expect(combined).toContain('Gmail')
      expect(combined).toContain('YouTube')
      expect(combined).toContain('Telegram Sync')
      expect(combined).toContain('MCP API')
      expect(combined).toContain('RUB')
      expect(combined).toContain('USD')
      expect(combined).toContain('Crypto')
      expect(combined).toContain('Lava.top')
      expect(combined).toContain('RollyPay')
    }

    expect(TRANSLATIONS.ru.pricing.pro.devicesBadge).toBe('До 2 устройств')
    expect(TRANSLATIONS.en.pricing.pro.devicesBadge).toBe('Up to 2 devices')
    expect(TRANSLATIONS.ru.pricing.pro.paymentClue.bullets?.[2]).toContain('2')
    expect(TRANSLATIONS.en.pricing.pro.paymentClue.bullets?.[2]).toBe(
      'One subscription works across up to 2 active Windows devices'
    )
    expect(TRANSLATIONS.ru.pricing.pro.items[3]!.clue.body).toContain('IDEal Media Shield')
    expect(TRANSLATIONS.en.pricing.pro.items[3]!.clue.body).toContain('IDEal Media Shield')
    expect(TRANSLATIONS.ru.pricing.pro.items[4]!.label).toContain(
      'Мультиаккаунт подписок с автосменой'
    )
    expect(TRANSLATIONS.en.pricing.pro.items[4]!.label).toContain(
      'Subscription multi-account auto-rotation'
    )
    expect(TRANSLATIONS.ru.pricing.pro.paymentMethodsLabel).toBe('СБП · RUB · USD · Crypto')
    expect(TRANSLATIONS.en.pricing.pro.paymentMethodsLabel).toBe('SBP · RUB · USD · Crypto')

    const ruHtml = renderToStaticMarkup(
      createElement(PricingSection, {
        lang: 'ru',
        dict: TRANSLATIONS.ru,
        downloadUrl: IDEAL_RELEASES_URL
      })
    )
    const enHtml = renderToStaticMarkup(
      createElement(PricingSection, {
        lang: 'en',
        dict: TRANSLATIONS.en,
        downloadUrl: IDEAL_RELEASES_URL
      })
    )

    expect(ruHtml).toContain('0 ₽')
    expect(ruHtml).toContain('500 ₽')
    expect(ruHtml).toContain('До 2 устройств')
    expect(ruHtml).toContain('СБП · RUB · USD · Crypto')
    expect(ruHtml).toContain('data-testid="pricing-pro-payment-clue"')

    expect(enHtml).toContain('$0')
    expect(enHtml).toContain('$5')
    expect(enHtml).toContain('Up to 2 devices')
    expect(enHtml).toContain('SBP · RUB · USD · Crypto')
    expect(enHtml).toContain('data-testid="pricing-pro-payment-clue"')
  })

  it('presents Game Lounge honestly as Скоро / Coming soon across RU and EN', () => {
    expect(TRANSLATIONS.ru.pricing.comingSoon).toBe('Скоро')
    expect(TRANSLATIONS.en.pricing.comingSoon).toBe('Coming soon')

    expect(TRANSLATIONS.ru.features.items[4]!.title).toContain('Game Lounge (скоро)')
    expect(TRANSLATIONS.en.features.items[4]!.title).toContain('Game Lounge (coming soon)')

    expect(TRANSLATIONS.ru.pricing.free.items[5]!.label).toContain('Game Lounge (скоро)')
    expect(TRANSLATIONS.en.pricing.free.items[5]!.label).toContain('Game Lounge (coming soon)')

    expect(TRANSLATIONS.ru.preview.dockLoungeBadge).toContain('Скоро')
    expect(TRANSLATIONS.en.preview.dockLoungeBadge).toMatch(/Soon/i)
  })

  it('maintains strict structural parity between RU and EN dictionaries', () => {
    expect(collectStrings(TRANSLATIONS.ru).length).toBe(collectStrings(TRANSLATIONS.en).length)
    expect(TRANSLATIONS.ru.features.items.length).toBe(TRANSLATIONS.en.features.items.length)
    expect(TRANSLATIONS.ru.pricing.free.items.length).toBe(
      TRANSLATIONS.en.pricing.free.items.length
    )
    expect(TRANSLATIONS.ru.pricing.pro.items.length).toBe(TRANSLATIONS.en.pricing.pro.items.length)
    expect(TRANSLATIONS.ru.pricing.pro.paymentClue.bullets?.length).toBe(
      TRANSLATIONS.en.pricing.pro.paymentClue.bullets?.length
    )
  })
})
