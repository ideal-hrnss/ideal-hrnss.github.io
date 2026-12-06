import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { App } from '../App'

function extractCssBlock(css: string, selectorHeader: string): string {
  const idx = css.indexOf(selectorHeader)
  if (idx === -1) return ''
  const openBrace = css.indexOf('{', idx)
  if (openBrace === -1) return ''
  let depth = 0
  for (let i = openBrace; i < css.length; i++) {
    const ch = css[i]
    if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) {
        return css.slice(openBrace + 1, i)
      }
    }
  }
  return ''
}

describe('S5-D: Zero async GPU scroll lag on cards & iOS 26 Safari ScrollPocket / safe-area fix', () => {
  it('keeps data-lg-surface exclusively on stationary SiteHeader (0 scrolling cards on fixed WebGL2 canvas)', () => {
    const html = renderToStaticMarkup(<App />)
    const matches = [...html.matchAll(/data-lg-surface="([^"]+)"/g)]
    expect(matches).toHaveLength(1)
    expect(matches[0]?.[1]).toBe('header')

    const scrollingComponentFiles = [
      'src/components/IdealPreviewWindow.tsx',
      'src/components/FeaturesShowcase.tsx',
      'src/components/PricingSection.tsx',
      'src/components/SiteFooter.tsx'
    ]
    for (const relPath of scrollingComponentFiles) {
      const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8')
      expect(src, `${relPath} must not contain data-lg-surface`).not.toContain('data-lg-surface')
    }

    const headerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteHeader.tsx'),
      'utf8'
    )
    expect(headerSrc).toContain('data-lg-surface="header"')
  })

  it('enforces native Liquid Glass CSS on scrolling cards, fine-pointer gate on header WebGL, and permanent featured pro rim', () => {
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )

    // Ни одна скроллящаяся карточка не сбрасывается в transparent под data-lg-webgl='1'
    for (const cls of [
      '.preview-window',
      '.bento-card',
      '.pricing-card',
      '.donate-banner',
      '.site-footer'
    ]) {
      expect(surfacesCss).not.toMatch(
        new RegExp(`data-lg-webgl=['"]1['"][^\\{]*\\${cls}\\b`)
      )
    }

    // Прозрачность .site-header при scrollY=0 ограничена строго @media (hover: hover) and (pointer: fine)
    const fineMediaIdx = surfacesCss.indexOf('@media (hover: hover) and (pointer: fine)')
    expect(fineMediaIdx).toBeGreaterThan(-1)
    const fineMediaBlock = extractCssBlock(
      surfacesCss.slice(fineMediaIdx),
      '@media (hover: hover) and (pointer: fine)'
    )
    expect(fineMediaBlock).toContain(
      "html[data-lg-webgl='1']:not([data-webgl-glass='fallback']):not([data-scrolled='1']) .site-header"
    )

    // Акцентная фаска .pricing-card--featured постоянна и не зависит от data-lg-webgl='0'
    expect(surfacesCss).not.toContain("html[data-lg-webgl='0'] .pricing-card--featured")
    const featuredBlock = extractCssBlock(surfacesCss, '.pricing-card--featured')
    expect(featuredBlock).toContain('border-color: var(--accent-border)')
    expect(featuredBlock).toContain('inset 0 0 0 0.5px var(--accent-soft)')
  })

  it('eliminates iOS 26 Safari bottom black bar: transparent .site-backdrop-layer, overflow-x on .site-root, 116px top WebGL strip & safe-area', () => {
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )
    const layoutCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/layout.css'),
      'utf8'
    )
    const wpCanvasSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteWallpaperCanvas.tsx'),
      'utf8'
    )
    const glCanvasSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteGlassAndHoleCanvas.tsx'),
      'utf8'
    )

    const htmlBlock = extractCssBlock(surfacesCss, 'html')
    const bodyBlock = extractCssBlock(surfacesCss, 'body')
    expect(htmlBlock).not.toContain('overflow-x')
    expect(bodyBlock).not.toContain('overflow-x')
    expect(htmlBlock).toContain('min-height: 100lvh;')
    expect(bodyBlock).toContain('min-height: 100lvh;')
    expect(htmlBlock).toContain('background-color: var(--bg-canvas);')
    expect(bodyBlock).toContain('background-color: var(--bg-canvas);')

    const rootBlock = extractCssBlock(layoutCss, '.site-root')
    expect(rootBlock).toContain('overflow-x: clip;')
    expect(rootBlock).toContain('width: 100%;')

    const backdropBlock = extractCssBlock(surfacesCss, '.site-backdrop-layer')
    expect(backdropBlock).toContain('background-color: transparent;')
    expect(backdropBlock).not.toContain('var(--bg-canvas)')
    expect(backdropBlock).toContain('inset: 0;')
    expect(backdropBlock).toContain('height: 100lvh;')
    expect(backdropBlock).toContain('min-height: calc(100lvh + env(safe-area-inset-bottom, 0px));')

    const glBlock = extractCssBlock(surfacesCss, '.site-glass-webgl-canvas')
    expect(glBlock).toContain('top: 0;')
    expect(glBlock).toContain('bottom: auto;')
    expect(glBlock).toContain('height: 116px;')
    expect(glBlock).toContain('background-color: transparent;')

    // Безопасные зоны iPhone в layout.css без нарушения padding-top шапки
    expect(layoutCss).toContain('padding-bottom: calc(64px + env(safe-area-inset-bottom, 0px));')
    expect(layoutCss).toContain('calc(44px + env(safe-area-inset-bottom, 0px))')
    expect(layoutCss).toContain('bottom: calc(24px + env(safe-area-inset-bottom, 0px));')
    const headerWrapBlock = extractCssBlock(layoutCss, '.site-header-wrap')
    expect(headerWrapBlock).toContain('padding-top: 14px;')
    expect(headerWrapBlock).toContain('max(20px, env(safe-area-inset-right, 0px))')
    expect(headerWrapBlock).toContain('max(20px, env(safe-area-inset-left, 0px))')

    // Отсутствие 100svh-зажима style.height в холстах и пропуск шапки на coarse pointer в WebGL2
    expect(wpCanvasSrc).toContain('window.visualViewport?.height')
    expect(wpCanvasSrc).toContain('canvas.style.minHeight = targetMinH')
    expect(wpCanvasSrc).toContain("canvas.style.height = ''")
    expect(glCanvasSrc).toContain("if (s.kind === 'header' && (isScrolled || !finePointer)) continue")
    expect(glCanvasSrc).toContain('warmUpBlurTargets(gpu)')
  })
})
