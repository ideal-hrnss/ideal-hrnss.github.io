import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FeaturesShowcase } from '../components/FeaturesShowcase'
import { migrateSiteAccentStorage, SITE_STORAGE_KEYS, type StorageLike } from '../hooks/useSitePreferences'
import { TRANSLATIONS } from '../i18n/translations'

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

describe('FeaturesShowcase S3-B product truth & dead Hole Mode cleanup', () => {
  it('completely removes .bv-agent-cursor, cursor rings/tags, and YouTube Adblock from FeaturesShowcase and CSS', () => {
    const tsxSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/FeaturesShowcase.tsx'),
      'utf8'
    )
    const stage2Css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/stage2.css'),
      'utf8'
    )

    expect(tsxSource).not.toMatch(/bv-agent-cursor|bv-cursor-ring|bv-cursor-tag|browserCursorLabel/)
    expect(stage2Css).not.toMatch(/bv-agent-cursor|bv-cursor-ring|bv-cursor-tag|bv-ring-pulse/)

    for (const lang of ['ru', 'en'] as const) {
      const html = renderToStaticMarkup(<FeaturesShowcase dict={TRANSLATIONS[lang]} />)
      expect(html).not.toMatch(/bv-agent-cursor|bv-cursor|YouTube Adblock|Adblock for YouTube|\bAdGuard\b/i)
      expect(html).not.toMatch(/agent[\s-]*cursor|курсор\s+агента/i)

      const featureCopyJson = JSON.stringify(TRANSLATIONS[lang].features)
      expect(featureCopyJson).not.toMatch(/YouTube Adblock|Adblock for YouTube|\bAdGuard\b|agent cursor|курсор агента/i)
      expect(featureCopyJson).not.toMatch(/Soft\s*\/\s*Acid|мягкие\/кислотные/i)
    }
  })

  it('renders unified IDEal Shield + Swarm 10x5 · 50 tabs + Direct CDP < 5 ms and O(1) 50+ OS Windows + Ctrl+Space / Ctrl+Shift+Space', () => {
    const ruHtml = renderToStaticMarkup(<FeaturesShowcase dict={TRANSLATIONS.ru} />)
    const enHtml = renderToStaticMarkup(<FeaturesShowcase dict={TRANSLATIONS.en} />)

    for (const html of [ruHtml, enHtml]) {
      expect(html).toContain('data-testid="bento-browser-shield"')
      expect(html).toContain('IDEal Shield')
      expect(html).toContain('0.8')
      expect(html).toContain('data-testid="bento-browser-swarm"')
      expect(html).toContain('Swarm 10×5 · 50 tabs')
      expect(html).toContain('data-testid="bento-browser-cdp"')
      expect(html).toContain('Direct CDP')
      expect(html).toContain('Semantic Brake')
      expect(html).toContain('data-testid="bento-desktop-index"')
      expect(html).toContain('O(1) · 50+')
      expect(html).toContain('15')
      expect(html).toContain('data-testid="bento-desktop-hotkeys"')
      expect(html).toContain('Ctrl+Space')
      expect(html).toContain('Ctrl+Shift+Space')
      expect(html).toContain('Hole Mode (Pro)')
    }

    expect(enHtml).toContain('YT &lt; 0.8 ms')
    expect(enHtml).toContain('Direct CDP · &lt; 5 ms')
    expect(enHtml).toContain('O(1) · 50+ Windows')
    expect(enHtml).toContain('Zero Clipboard Touch')
    expect(enHtml).not.toMatch(/[А-Яа-яЁё]/)
  })

  it('purges dead site-shell Hole Mode artifacts (--bg-well, [data-hole-mode], uIsHole, legacy storage) while keeping honest Pro product mentions', () => {
    const cssFiles = ['tokens.css', 'surfaces.css', 'layout.css', 'stage2.css'] as const
    for (const file of cssFiles) {
      const css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles', file), 'utf8')
      expect(css, `${file} must have 0 [data-hole-mode] or --bg-well`).not.toMatch(
        /data-hole-mode|--bg-well|site-hole-fx-canvas|header-quick-matrix|anchor-band/
      )
    }

    const webglSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteGlassAndHoleCanvas.tsx'),
      'utf8'
    )
    expect(webglSource).not.toMatch(/uIsHole|uHoleNoise|data-hole-mode/)

    // Storage & dataset cleanup in useSitePreferences
    const storage = createMemoryStorage({
      [SITE_STORAGE_KEYS.legacyHole]: '1',
      [SITE_STORAGE_KEYS.legacyTone]: 'acid',
      [SITE_STORAGE_KEYS.accent]: 'purple'
    })
    const migrated = migrateSiteAccentStorage(storage)
    expect(migrated.accent).toBe('purple')
    expect(storage.getItem(SITE_STORAGE_KEYS.legacyHole)).toBeNull()
    expect(storage.getItem(SITE_STORAGE_KEYS.legacyTone)).toBeNull()

    const legacyAccentStorage = createMemoryStorage({
      [SITE_STORAGE_KEYS.accent]: 'obsolete-preset'
    })
    expect(migrateSiteAccentStorage(legacyAccentStorage).accent).toBe('standard')
    expect(legacyAccentStorage.getItem(SITE_STORAGE_KEYS.accent)).toBe('standard')

    // Startup cleanup in public/theme-init.js
    const initScript = fs.readFileSync(
      path.resolve(process.cwd(), 'public/theme-init.js'),
      'utf8'
    )
    const storeMap = new Map<string, string>([
      ['ideal-site:hole', '1'],
      ['ideal-site:tone', 'soft'],
      ['ideal-site:theme', 'dark']
    ])
    const dataset: Record<string, string | undefined> = {
      holeMode: '1',
      tone: 'soft'
    }
    const sandbox = {
      document: {
        documentElement: {
          dataset,
          lang: 'en',
          style: { setProperty(): void {} }
        },
        querySelector: () => null
      },
      localStorage: {
        getItem: (k: string) => storeMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storeMap.set(k, v)
        },
        removeItem: (k: string) => {
          storeMap.delete(k)
        }
      },
      window: {
        matchMedia: () => ({ matches: false })
      },
      navigator: { language: 'ru-RU' }
    }
    vm.runInNewContext(initScript, sandbox)
    expect(storeMap.has('ideal-site:hole')).toBe(false)
    expect(storeMap.has('ideal-site:tone')).toBe(false)
    expect('holeMode' in dataset).toBe(false)
    expect('tone' in dataset).toBe(false)

    // Honest Pro desktop feature mentions remain intact in translations
    expect(TRANSLATIONS.ru.pricing.pro.items.some((i) => i.label.includes('Hole Mode'))).toBe(true)
    expect(TRANSLATIONS.en.pricing.pro.items.some((i) => i.label.includes('Hole Mode'))).toBe(true)
  })

  it('D03: enforces stroke-pill Bento capsules, zero nested frame matryoshka, and InfoClue widget-glass optics', () => {
    const html = renderToStaticMarkup(<FeaturesShowcase dict={TRANSLATIONS.ru} />)
    const stage2Css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/stage2.css'),
      'utf8'
    )

    // Exact 6 model chips preserved with .stroke-pill
    for (const chip of ['Free Pool', 'OpenRouter', 'Antigravity', 'Claude Code', 'Codex', 'BYOK']) {
      expect(html).toContain(`>${chip}<`)
    }
    expect(html).not.toContain('IDEal Free Pool')
    expect(html).not.toContain('bv-win-pane')
    expect(stage2Css).not.toContain('.bv-win-pane')

    // InfoClue widget-glass native GPU Dual-Kawase blur(18px) & 1.5px meniscus crown
    const webkitIdx = stage2Css.indexOf('-webkit-backdrop-filter: blur(18px) saturate(175%);')
    const stdIdx = stage2Css.indexOf('backdrop-filter: blur(18px) saturate(175%);', webkitIdx + 7)
    expect(webkitIdx).toBeGreaterThan(-1)
    expect(stdIdx).toBeGreaterThan(webkitIdx)
    expect(stage2Css).not.toContain('url(#ideal-liquid-meniscus-refract)')
    expect(stage2Css).toContain('.info-clue-card::before')
    expect(stage2Css).toContain(".info-clue-trigger[aria-expanded='true'] .info-clue-circle")
  })
})
