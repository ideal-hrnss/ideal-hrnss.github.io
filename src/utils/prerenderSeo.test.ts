import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { IDEAL_SITE_URL } from '../constants/links'
import { LEGAL_SLUGS } from './legalRouting'

const SITE_ROOT = process.cwd()
const FORBIDDEN_FPS_RE = /\b(fps|hz)\b|(?<![a-zа-яё0-9])(фпс|гц|герц)(?![a-zа-яё0-9])/i
const FORBIDDEN_DOMAIN_RE = /ideal-hrnss\.github\.io/i
const FORBIDDEN_CLICHE_RE = /\bAI\s+IDE\b/i

function extractAttr(html: string, regex: RegExp): string | null {
  const match = regex.exec(html)
  return match && match[1] !== undefined ? match[1] : null
}

function prepareSimulatedViteDist(): string {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ideal-prerender-seo-'))
  const rawIndex = fs.readFileSync(path.join(SITE_ROOT, 'index.html'), 'utf8')
  const simulatedIndex = rawIndex
    .replaceAll('%BASE_URL%', './')
    .replace(
      '<script type="module" src="/src/main.tsx"></script>',
      '<script src="./theme-init.js"></script>\n    <script type="module" crossorigin src="./assets/index-mock.js"></script>'
    )
  fs.writeFileSync(path.join(tmpDir, 'index.html'), simulatedIndex, 'utf8')
  fs.copyFileSync(path.join(SITE_ROOT, 'public', 'robots.txt'), path.join(tmpDir, 'robots.txt'))
  fs.copyFileSync(path.join(SITE_ROOT, 'public', 'sitemap.xml'), path.join(tmpDir, 'sitemap.xml'))
  return tmpDir
}

function runPrerenderCli(distDir: string, extraEnv: Record<string, string>): void {
  const scriptPath = path.join(SITE_ROOT, 'scripts', 'prerender-legal.mjs')
  execFileSync(process.execPath, [scriptPath], {
    cwd: SITE_ROOT,
    env: {
      ...process.env,
      SITE_URL: '',
      VITE_SITE_URL: '',
      SITE_NOINDEX: '',
      VITE_NOINDEX: '',
      VITE_BASE_PATH: '/',
      IDEAL_DIST_DIR: distDir,
      ...extraEnv
    },
    stdio: 'pipe'
  })
}

describe('getideal.space SEO, OpenGraph, referrer, og-cover.png & SITE_NOINDEX', () => {
  it('enforces canonical https://getideal.space/ metadata and OG/Twitter parity in source files', () => {
    expect(IDEAL_SITE_URL).toBe('https://getideal.space/')

    const cname = fs.readFileSync(path.join(SITE_ROOT, 'public', 'CNAME'), 'utf8').trim()
    expect(cname).toBe('getideal.space')

    const indexHtml = fs.readFileSync(path.join(SITE_ROOT, 'index.html'), 'utf8')
    expect(extractAttr(indexHtml, /<link\s+rel="canonical"\s+href="([^"]+)"/i)).toBe(
      'https://getideal.space/'
    )
    expect(extractAttr(indexHtml, /<meta\s+property="og:url"\s+content="([^"]+)"/i)).toBe(
      'https://getideal.space/'
    )
    expect(extractAttr(indexHtml, /<meta\s+name="referrer"\s+content="([^"]+)"/i)).toBe(
      'strict-origin-when-cross-origin'
    )

    const ogImage = extractAttr(indexHtml, /<meta\s+property="og:image"\s+content="([^"]+)"/i)
    const twImage = extractAttr(indexHtml, /<meta\s+name="twitter:image"\s+content="([^"]+)"/i)
    expect(ogImage).toBe('https://getideal.space/og-cover.png')
    expect(twImage).toBe('https://getideal.space/og-cover.png')

    const ogTitle = extractAttr(indexHtml, /<meta\s+property="og:title"\s+content="([^"]+)"/i)
    const twTitle = extractAttr(indexHtml, /<meta\s+name="twitter:title"\s+content="([^"]+)"/i)
    expect(ogTitle).toBeTruthy()
    expect(twTitle).toBe(ogTitle)

    const ogDesc = extractAttr(indexHtml, /<meta\s+property="og:description"\s+content="([^"]+)"/i)
    const twDesc = extractAttr(indexHtml, /<meta\s+name="twitter:description"\s+content="([^"]+)"/i)
    expect(ogDesc).toBeTruthy()
    expect(twDesc).toBe(ogDesc)
    expect(ogDesc).not.toMatch(/Game Lounge/i)

    const auditedFiles = [
      'index.html',
      'public/robots.txt',
      'public/sitemap.xml',
      'scripts/prerender-legal.mjs',
      '.github/workflows/deploy-pages.yml'
    ]
    for (const rel of auditedFiles) {
      const content = fs.readFileSync(path.join(SITE_ROOT, rel), 'utf8')
      expect(FORBIDDEN_DOMAIN_RE.test(content)).toBe(false)
      expect(FORBIDDEN_FPS_RE.test(content)).toBe(false)
      expect(FORBIDDEN_CLICHE_RE.test(content)).toBe(false)
    }
  })

  it('validates public/og-cover.png binary header and exact 1200x630 dimensions', () => {
    const ogBuf = fs.readFileSync(path.join(SITE_ROOT, 'public', 'og-cover.png'))
    expect(ogBuf.length).toBeGreaterThan(10_000)
    expect(ogBuf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      true
    )
    expect(ogBuf.subarray(12, 16).toString('ascii')).toBe('IHDR')
    const width = ogBuf.readUInt32BE(16)
    const height = ogBuf.readUInt32BE(20)
    expect(width).toBe(1200)
    expect(height).toBe(630)
  })

  it('generates canonical SEO tags, sitemap.xml and open robots.txt when SITE_NOINDEX=0', () => {
    const tmpDist = prepareSimulatedViteDist()
    try {
      runPrerenderCli(tmpDist, { SITE_NOINDEX: '0' })

      const homeHtml = fs.readFileSync(path.join(tmpDist, 'index.html'), 'utf8')
      expect([...homeHtml.matchAll(/<link\s+rel="canonical"/gi)]).toHaveLength(1)
      expect([...homeHtml.matchAll(/<meta\s+property="og:url"/gi)]).toHaveLength(1)
      expect(homeHtml).toContain('<link rel="canonical" href="https://getideal.space/" />')
      expect(homeHtml).toContain('<meta property="og:url" content="https://getideal.space/" />')
      expect(homeHtml).toContain('<meta property="og:image" content="https://getideal.space/og-cover.png" />')
      expect(homeHtml).toContain('<meta name="referrer" content="strict-origin-when-cross-origin" />')
      expect(homeHtml).toContain('class="ideal-static-home"')
      expect(homeHtml).toContain('data-testid="footer-social-youtube"')
      expect(homeHtml).toContain('href="https://www.youtube.com/@IDEal_harness"')
      expect(homeHtml).toContain('data-testid="footer-social-telegram"')
      expect(homeHtml).toContain('href="https://t.me/IDEal_harness"')
      expect(homeHtml).toContain('data-testid="footer-social-x"')
      expect(homeHtml).toContain('href="https://x.com/ideal_harness"')
      expect(homeHtml).toContain('data-testid="footer-social-tiktok"')
      expect(homeHtml).toContain('href="https://www.tiktok.com/@ideal_harness"')
      expect(homeHtml).not.toContain('noindex')

      for (const slug of LEGAL_SLUGS) {
        const legalHtml = fs.readFileSync(path.join(tmpDist, slug, 'index.html'), 'utf8')
        const expectedUrl = `https://getideal.space/${slug}/`
        expect([...legalHtml.matchAll(/<link\s+rel="canonical"/gi)]).toHaveLength(1)
        expect([...legalHtml.matchAll(/<meta\s+property="og:url"/gi)]).toHaveLength(1)
        expect(legalHtml).toContain(`<link rel="canonical" href="${expectedUrl}" />`)
        expect(legalHtml).toContain(`<meta property="og:url" content="${expectedUrl}" />`)
        expect(legalHtml).toContain(
          '<meta property="og:image" content="https://getideal.space/og-cover.png" />'
        )
        expect(legalHtml).toContain(
          '<meta name="twitter:image" content="https://getideal.space/og-cover.png" />'
        )
        expect(legalHtml).toContain('<meta name="referrer" content="strict-origin-when-cross-origin" />')
        expect(legalHtml).toContain(`data-legal-slug="${slug}"`)
        expect(legalHtml).toContain('data-testid="footer-social-youtube"')
        expect(legalHtml).toContain('data-testid="footer-social-x"')
        expect(legalHtml).toContain('data-testid="footer-social-tiktok"')
        expect(legalHtml).not.toContain('<script type="module"')
        expect(legalHtml).not.toContain('noindex')
      }

      const robotsTxt = fs.readFileSync(path.join(tmpDist, 'robots.txt'), 'utf8')
      expect(robotsTxt).toContain('Allow: /')
      expect(robotsTxt).not.toContain('Disallow: /')
      expect(robotsTxt).toContain('Sitemap: https://getideal.space/sitemap.xml')

      const sitemapXml = fs.readFileSync(path.join(tmpDist, 'sitemap.xml'), 'utf8')
      expect(sitemapXml).toContain('<loc>https://getideal.space/</loc>')
      for (const slug of LEGAL_SLUGS) {
        expect(sitemapXml).toContain(`<loc>https://getideal.space/${slug}/</loc>`)
      }
    } finally {
      fs.rmSync(tmpDist, { recursive: true, force: true })
    }
  })

  it('locks down robots.txt, removes sitemap.xml and injects noindex, nofollow when SITE_NOINDEX=1', () => {
    const tmpDist = prepareSimulatedViteDist()
    try {
      runPrerenderCli(tmpDist, { SITE_NOINDEX: '1' })

      const robotsTxt = fs.readFileSync(path.join(tmpDist, 'robots.txt'), 'utf8')
      expect(robotsTxt).toBe('User-agent: *\nDisallow: /\n')
      expect(fs.existsSync(path.join(tmpDist, 'sitemap.xml'))).toBe(false)

      const homeHtml = fs.readFileSync(path.join(tmpDist, 'index.html'), 'utf8')
      expect(homeHtml).toContain('<meta name="robots" content="noindex, nofollow" />')

      for (const slug of LEGAL_SLUGS) {
        const legalHtml = fs.readFileSync(path.join(tmpDist, slug, 'index.html'), 'utf8')
        expect(legalHtml).toContain('<meta name="robots" content="noindex, nofollow" />')
      }

      const html404 = fs.readFileSync(path.join(tmpDist, '404.html'), 'utf8')
      expect(html404).toContain('<meta name="robots" content="noindex, nofollow" />')
    } finally {
      fs.rmSync(tmpDist, { recursive: true, force: true })
    }
  })
})
