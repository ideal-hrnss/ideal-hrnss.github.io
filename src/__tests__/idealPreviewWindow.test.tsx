import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { IdealPreviewWindow } from '../components/IdealPreviewWindow'
import { TRANSLATIONS } from '../i18n/translations'

describe('IdealPreviewWindow S3-A product truth', () => {
  it('completely removes GlassCursorGlyph, Bezier cursor classes, and YouTube Adblock from component and layout CSS', () => {
    const tsxPath = path.resolve(process.cwd(), 'src/components/IdealPreviewWindow.tsx')
    const cssPath = path.resolve(process.cwd(), 'src/styles/layout.css')
    const tsxSource = fs.readFileSync(tsxPath, 'utf8')
    const cssSource = fs.readFileSync(cssPath, 'utf8')

    expect(tsxSource).not.toMatch(/GlassCursorGlyph|preview-glass-cursor|browser-cursor-bezier|desktop-cursor-pos/)
    expect(cssSource).not.toMatch(/preview-glass-cursor|browser-cursor-bezier|preview-cursor-glide|desktop-cursor-pos/)

    for (const lang of ['ru', 'en'] as const) {
      const html = renderToStaticMarkup(<IdealPreviewWindow dict={TRANSLATIONS[lang]} />)
      expect(html).not.toMatch(/GlassCursor|preview-glass-cursor|browser-cursor|desktop-cursor|YouTube Adblock|Adblock for YouTube|\bAdGuard\b/i)
      expect(html).not.toMatch(/agent[\s-]*cursor|курсор/i)
    }
  })

  it('renders authentic IDEal Browser (unified IDEal Shield, Swarm 10x5 50 tabs, Direct CDP < 5 ms) and Desktop Control (Ctrl+Space / Ctrl+Shift+Space, O(1) 50+ windows)', () => {
    const ruHtml = renderToStaticMarkup(<IdealPreviewWindow dict={TRANSLATIONS.ru} />)
    const enHtml = renderToStaticMarkup(<IdealPreviewWindow dict={TRANSLATIONS.en} />)

    for (const html of [ruHtml, enHtml]) {
      expect(html).toContain('data-testid="preview-session-tab"')
      expect(html).toContain('data-testid="preview-win-controls"')
      expect(html).toContain('data-testid="preview-lounge-soon"')
      expect(html).toContain('ideal-app')
      expect(html).toContain('Free Pool (Auto)')
      expect(html).not.toContain('IDEal Free Pool')
      expect(html).not.toMatch(/Hole Mode|IDEal\s*·\s*Neon/i)
      expect(html).toContain('src-tauri/src/shield/swarm_bridge.rs')
      expect(html).toContain('data-testid="preview-browser-shield"')
      expect(html).toContain('IDEal Shield')
      expect(html).toContain('0.8')
      expect(html).toContain('Sandbox')
      expect(html).toContain('Personal')
      expect(html).toContain('Swarm · 10×5 (50 tabs)')
      expect(html).toContain('Direct CDP')
      expect(html).toContain('data-testid="preview-typing-bar-chat"')
      expect(html).toContain('data-testid="preview-typing-bar-browser"')
      expect(html).toContain('data-testid="preview-typing-bar-desktop"')
      expect(html).toContain('Desktop Command Pill')
      expect(html).toContain('Ctrl+Space')
      expect(html).toContain('Ctrl+Shift+Space')
      expect(html).toContain('O(1)')
      expect(html).toContain('50+')
      expect(html).toContain('15')
    }

    expect(ruHtml).toContain('сред.')
    expect(enHtml).toContain('med.')
    expect(enHtml).toContain('Combo')

    expect(enHtml).toContain('YT JSON &lt; 0.8 ms')
    expect(enHtml).toContain('Direct CDP · &lt; 5 ms')
    expect(enHtml).toContain('O(1) · 50+ Windows · &lt; 15 ms')
    expect(enHtml).toContain('Zero Clipboard Touch')
    expect(enHtml).not.toMatch(/[А-Яа-яЁё]/)
  })
})
