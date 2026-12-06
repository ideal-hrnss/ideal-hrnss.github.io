#!/usr/bin/env node
/**
 * Пост-билд генератор статических правовых страниц и канонических SEO-файлов IDEal (https://getideal.space/)
 * для GitHub Pages и краулеров модерации без JS:
 *   dist/index.html
 *   dist/terms/index.html
 *   dist/privacy/index.html
 *   dist/refund/index.html
 *   dist/eula/index.html
 *   dist/cookies/index.html
 *   dist/404.html
 *   dist/robots.txt + dist/sitemap.xml (с поддержкой SITE_NOINDEX=1 / VITE_NOINDEX=1)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const SITE_ROOT = path.resolve(__dirname, '..')
const DEFAULT_DIST_DIR = path.join(SITE_ROOT, 'dist')
const LEGAL_SRC_DIR = path.join(SITE_ROOT, 'src', 'content', 'legal')
const DEFAULT_SITE_URL = 'https://getideal.space/'
const IDEAL_LICENSE_API_URL = 'https://d5dics8vbaeta99ssvac.laqt4bj7.apigw.yandexcloud.net'
const REQUIRED_CONNECT_SRC_TOKENS = [
  'https://github.com/ideal-hrnss/IDEal-releases/',
  'https://release-assets.githubusercontent.com',
  'https://objects.githubusercontent.com',
  IDEAL_LICENSE_API_URL
]

const OFFICIAL_SOCIAL_LINKS = [
  {
    id: 'youtube',
    brand: 'YouTube',
    handle: '@IDEal_harness',
    href: 'https://www.youtube.com/@IDEal_harness',
    svgPath:
      'M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.27 3.6-6.27 3.6Z'
  },
  {
    id: 'telegram',
    brand: 'Telegram',
    handle: '@IDEal_harness',
    href: 'https://t.me/IDEal_harness',
    svgPath:
      'M21.94 4.66c.33-1.42-.51-1.98-1.7-1.54L2.58 9.93c-1.2.47-1.18 1.14-.2 1.44l4.53 1.41 10.5-6.62c.5-.3.95-.14.58.19l-8.51 7.68-.31 4.67c.46 0 .66-.21.91-.46l2.19-2.13 4.55 3.36c.84.46 1.44.22 1.65-.78l2.97-14.03Z'
  },
  {
    id: 'x',
    brand: 'X',
    handle: '@ideal_harness',
    href: 'https://x.com/ideal_harness',
    svgPath:
      'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z'
  },
  {
    id: 'tiktok',
    brand: 'TikTok',
    handle: '@ideal_harness',
    href: 'https://www.tiktok.com/@ideal_harness',
    svgPath:
      'M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.86 4.43c1.22-1.2 1.91-2.84 1.91-4.55V8.79a8.16 8.16 0 0 0 4.77 1.52V6.86c-.32 0-.64-.06-.95-.17Z'
  }
]

function renderStaticSocialNavHtml() {
  const buttons = OFFICIAL_SOCIAL_LINKS.map(
    (s) =>
      `<a class="static-social-btn" href="${escapeHtml(s.href)}" target="_blank" rel="noopener noreferrer" data-testid="footer-social-${s.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${s.svgPath}" /></svg><span>${escapeHtml(s.brand)} · <code>${escapeHtml(s.handle)}</code></span></a>`
  ).join('')
  return `<nav class="static-social-row" aria-label="Official IDEal social channels">${buttons}</nav>`
}

const LEGAL_SLUGS = ['terms', 'privacy', 'refund', 'eula', 'cookies']

const DOC_META = {
  terms: {
    ruLabel: 'Пользовательское соглашение',
    enLabel: 'Terms of Service',
    desc: 'Официальное пользовательское соглашение и публичная оферта IDEal (https://getideal.space/, УНП BE9308509, служба поддержки ideal.hrnss@gmail.com) / Official IDEal Terms of Service.'
  },
  privacy: {
    ruLabel: 'Политика конфиденциальности',
    enLabel: 'Privacy Policy',
    desc: 'Официальная политика конфиденциальности IDEal (https://getideal.space/, УНП BE9308509, служба поддержки ideal.hrnss@gmail.com) / Official IDEal Privacy Policy.'
  },
  refund: {
    ruLabel: 'Возвраты',
    enLabel: 'Refund Policy',
    desc: 'Официальная политика возвратов IDEal (https://getideal.space/, УНП BE9308509, ideal.hrnss@gmail.com) / Official IDEal Refund Policy.'
  },
  eula: {
    ruLabel: 'EULA',
    enLabel: 'EULA',
    desc: 'Лицензионное соглашение конечного пользователя (EULA) IDEal (https://getideal.space/, УНП BE9308509, ideal.hrnss@gmail.com) / Official IDEal End User License Agreement.'
  },
  cookies: {
    ruLabel: 'Cookies',
    enLabel: 'Cookie Policy',
    desc: 'Политика Cookie и локального хранилища IDEal (https://getideal.space/, УНП BE9308509, ideal.hrnss@gmail.com) / Official IDEal Cookie and Local Storage Policy.'
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function linkifyHtml(rawText) {
  const escaped = escapeHtml(rawText)
  return escaped
    .replace(/https?:\/\/(?:(?!&lt;|&gt;|&quot;|&#39;)[^\s)])+/g, (match) => {
      const cleaned = match.replace(/[.;,]+$/, '')
      const trailing = match.slice(cleaned.length)
      return `<a href="${cleaned}" rel="noopener noreferrer">${cleaned}</a>${trailing}`
    })
    .replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, (match) => {
      const cleaned = match.replace(/[.;,]+$/, '')
      const trailing = match.slice(cleaned.length)
      return `<a href="mailto:${cleaned}">${cleaned}</a>${trailing}`
    })
}

function parseMarkdownToStructured(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let title = ''
  const meta = []
  const sections = []

  let currentHeading = null
  let currentBlocks = []
  let activeListType = null
  let activeListItems = []

  const flushList = () => {
    if (activeListType && activeListItems.length > 0) {
      currentBlocks.push({ type: activeListType, items: [...activeListItems] })
    }
    activeListType = null
    activeListItems = []
  }

  const flushSection = () => {
    flushList()
    if (currentHeading !== null) {
      sections.push({ heading: currentHeading, blocks: currentBlocks })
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
  return { title, meta, sections }
}

function renderArticleHtml(slug, lang, parsed) {
  const metaHtml = parsed.meta
    .map((m) =>
      m.label
        ? `<div><dt>${escapeHtml(m.label)}</dt><dd>${linkifyHtml(m.value)}</dd></div>`
        : `<div><dd>${linkifyHtml(m.value)}</dd></div>`
    )
    .join('')

  const sectionsHtml = parsed.sections
    .map((sec) => {
      const blocksHtml = sec.blocks
        .map((b) => {
          if (b.type === 'paragraph') {
            return `<p>${linkifyHtml(b.text)}</p>`
          }
          const tag = b.type === 'ul' ? 'ul' : 'ol'
          const items = b.items.map((item) => `<li>${linkifyHtml(item)}</li>`).join('')
          return `<${tag}>${items}</${tag}>`
        })
        .join('\n')
      return `<section><h2>${escapeHtml(sec.heading)}</h2>\n${blocksHtml}</section>`
    })
    .join('\n')

  return `<article lang="${lang}" data-legal-slug="${slug}" class="legal-static-article">
<header>
<h1>${escapeHtml(parsed.title)}</h1>
<dl>${metaHtml}</dl>
</header>
${sectionsHtml}
</article>`
}

function stripSpaBundleScriptsForStandaloneDoc(html) {
  return html
    .replace(/<script\s+type="module"[^>]*><\/script>\s*/gi, '')
    .replace(/<link\s+rel="modulepreload"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="preload"[^>]*jetbrains-mono[^>]*>\s*/gi, '')
}

function rewriteRelativePathsOneLevelUp(html) {
  return html
    .replace(/(href|src|content)="\.\/([^"]+)"/g, '$1="../$2"')
    .replace(/(href|src|content)='\.\/([^']+)'/g, "$1='../$2'")
}

function normalizeSiteUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  return trimmed.replace(/([^:]\/)\/+/g, '$1').replace(/\/+$/, '') + '/'
}

function resolveSiteUrl(env = process.env) {
  return (
    normalizeSiteUrl(env.SITE_URL) ||
    normalizeSiteUrl(env.VITE_SITE_URL) ||
    DEFAULT_SITE_URL
  )
}

function resolveNoIndex(env = process.env) {
  const explicitSiteNoIndex =
    env.SITE_NOINDEX !== undefined ? String(env.SITE_NOINDEX).trim().toLowerCase() : ''
  if (explicitSiteNoIndex !== '') {
    return explicitSiteNoIndex === '1' || explicitSiteNoIndex === 'true'
  }
  const viteNoIndex =
    env.VITE_NOINDEX !== undefined ? String(env.VITE_NOINDEX).trim().toLowerCase() : ''
  return viteNoIndex === '1' || viteNoIndex === 'true'
}

function upsertHeadTag(html, pattern, replacement) {
  if (pattern.test(html)) {
    return html.replace(pattern, replacement)
  }
  return html.replace(/<\/head>/i, `    ${replacement}\n  </head>`)
}

function applyAbsoluteSeoUrls(html, siteUrl, pageRelativePath) {
  const ogImageUrl = `${siteUrl}og-cover.png`
  const pageUrl = `${siteUrl}${pageRelativePath}`

  let out = html
  out = upsertHeadTag(
    out,
    /<meta\s+name="referrer"\s+content="[^"]*"\s*\/>/i,
    '<meta name="referrer" content="strict-origin-when-cross-origin" />'
  )
  out = upsertHeadTag(
    out,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
    `<link rel="canonical" href="${escapeHtml(pageUrl)}" />`
  )
  out = upsertHeadTag(
    out,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`
  )
  out = upsertHeadTag(
    out,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`
  )
  out = upsertHeadTag(
    out,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`
  )
  return out
}

function ensureLicenseApiInCsp(html) {
  return html.replace(
    /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")([^"]+)(")/i,
    (fullMatch, prefix, content, suffix) => {
      if (!content.includes('connect-src')) {
        return fullMatch
      }
      const missing = REQUIRED_CONNECT_SRC_TOKENS.filter((token) => !content.includes(token))
      if (missing.length === 0) {
        return fullMatch
      }
      const updated = content.replace(
        /(connect-src\s+[^;]+)/i,
        `$1 ${missing.join(' ')}`
      )
      return `${prefix}${updated}${suffix}`
    }
  )
}

function applyNoIndexMeta(html) {
  return upsertHeadTag(
    html,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i,
    '<meta name="robots" content="noindex, nofollow" />'
  )
}

function syncSeoFilesForSiteUrl(distDir, siteUrl, noIndex) {
  const robotsPath = path.join(distDir, 'robots.txt')
  const sitemapPath = path.join(distDir, 'sitemap.xml')

  if (noIndex) {
    fs.writeFileSync(robotsPath, 'User-agent: *\nDisallow: /\n', 'utf8')
    if (fs.existsSync(sitemapPath)) {
      fs.unlinkSync(sitemapPath)
    }
    return
  }

  const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`
  fs.writeFileSync(robotsPath, robotsTxt, 'utf8')

  const today = new Date().toISOString().slice(0, 10)
  const urls = [
    { loc: siteUrl, changefreq: 'weekly', priority: '1.0' },
    ...LEGAL_SLUGS.map((slug) => ({
      loc: `${siteUrl}${slug}/`,
      changefreq: 'monthly',
      priority: slug === 'terms' || slug === 'privacy' ? '0.6' : '0.5'
    }))
  ]

  const xmlEntries = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n')

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>\n`
  fs.writeFileSync(sitemapPath, sitemapXml, 'utf8')
}

function buildStaticHomeFallback(baseUrl) {
  const cleanBase = baseUrl || './'
  return `<style>
html[data-js="1"] .ideal-static-home{display:none}
.ideal-static-home{box-sizing:border-box;max-width:920px;margin:0 auto;padding:40px 20px 64px;font-family:'Inter Variable',Inter,system-ui,sans-serif;line-height:1.65;overflow-wrap:anywhere}
.ideal-static-home a{color:inherit;text-decoration:underline;text-underline-offset:3px}
.ideal-static-home h1{font-size:32px;line-height:1.15;letter-spacing:-0.03em;margin:0 0 12px}
.ideal-static-home h2{font-size:20px;line-height:1.25;margin:28px 0 10px}
.ideal-static-home p,.ideal-static-home ul{margin:0 0 14px}
.ideal-static-home ul{padding-left:20px}
.ideal-static-home li{margin-bottom:8px}
.ideal-static-home nav{display:flex;flex-wrap:wrap;gap:10px 14px;margin:12px 0 16px}
.ideal-static-home .static-social-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin:12px 0 16px}
.ideal-static-home .static-social-btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 12px;border-radius:11px;border:1px solid rgba(128,128,128,.35);text-decoration:none;font-size:13.5px}
</style><main class="ideal-static-home">
  <header>
    <h1>IDEal</h1>
    <p><strong>IDEal — Local-First Desktop Integrated Development Environment (IDE) for Windows 10 / 11 (Rust + Tauri) · <a href="https://getideal.space/" rel="noopener noreferrer">https://getideal.space/</a></strong></p>
    <p>Publicly accessible product homepage — no account registration or login is required to view product documentation or download the IDEal Windows installer.</p>
  </header>
  <section aria-labelledby="ideal-purpose-heading">
    <h2 id="ideal-purpose-heading">Purpose of the IDEal Application</h2>
    <p><strong>IDEal</strong> is a native desktop software development environment for Windows engineers. Its core purpose is writing, editing, debugging, and testing source code locally on the developer&#39;s PC, combining a code editor, integrated terminal, built-in Free Pool, official Antigravity sign-in alongside local Claude Code CLI and Codex CLI, multi-branch Spider Web task orchestration, a built-in development browser (IDEal Browser with built-in IDEal Shield, IDEal Media Shield, and 50-tab Swarm pool), local Desktop Control automation (5 free trial runs included), and the Liquid Glass / Pro Hole Mode rendering engine.</p>
    <ul>
      <li><strong>Free Download for Windows 10 / 11 (x64):</strong> <a href="https://github.com/ideal-hrnss/IDEal-releases/releases/latest" rel="noopener noreferrer">Download IDEal Installer on GitHub Releases</a></li>
      <li><strong>Local-First Privacy &amp; Google Sign-In Usage:</strong> IDEal stores project files, chat sessions, and Windows DPAPI-encrypted credentials strictly on the user&#39;s local computer. Optional user-initiated Google OAuth 2.0 sign-in inside the desktop app is used solely to display the user&#39;s profile, synchronize the user&#39;s IDEal license, optionally back up IDEal preferences to an app-scoped Google Drive folder (<code>drive.file</code>), optionally display a local read-only Gmail inbox widget (<code>gmail.readonly</code>), or authorize the user&#39;s own Google plan quota. IDEal adheres strictly to the <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</li>
      <li><strong>Google APIs Terms of Service &amp; Safety Compliance:</strong> IDEal complies with the <a href="https://developers.google.com/terms" rel="noopener noreferrer">Google APIs Terms of Service</a> and Generative AI Prohibited Use Policy. IDEal is strictly a software engineering and code development tool and does not generate, process, or distribute Non-Consensual Intimate Imagery (NCII) or unlawful content.</li>
    </ul>
  </section>
  <section lang="ru" aria-labelledby="ideal-purpose-ru-heading">
    <h2 id="ideal-purpose-ru-heading">О приложении IDEal (Назначение продукта)</h2>
    <p><strong>IDEal</strong> — нативная локальная среда разработки программного обеспечения (IDE) для Windows 10 / 11 на базе Rust и Tauri: редактирование кода, терминал, встроенный Free Pool, официальный вход в Antigravity и локальные Claude Code CLI / Codex CLI, параллельные ветки задач Spider Web, встроенный браузер IDEal Browser со встроенными модулями IDEal Shield и IDEal Media Shield и роевым пулом Swarm на 50 вкладок, управление рабочим столом Desktop Control (5 пробных запусков бесплатно) и движок интерфейса Liquid Glass (Pro-режим Hole Mode). Доступ к официальному сайту <code>https://getideal.space/</code> и скачиванию открыт публично без входа в аккаунт.</p>
  </section>
  <footer aria-label="IDEal Official Legal Links and Support">
    <h2>Official Legal Policies &amp; Customer Support</h2>
    <nav aria-label="Legal Documents">
      <a href="${escapeHtml(cleanBase)}privacy/">IDEal Privacy Policy (Политика конфиденциальности)</a>
      <a href="${escapeHtml(cleanBase)}terms/">IDEal Terms of Service (Пользовательское соглашение)</a>
      <a href="${escapeHtml(cleanBase)}refund/">IDEal Refund Policy (Политика возвратов)</a>
      <a href="${escapeHtml(cleanBase)}eula/">End User License Agreement (EULA)</a>
      <a href="${escapeHtml(cleanBase)}cookies/">Cookie &amp; Local Storage Policy</a>
    </nav>
    ${renderStaticSocialNavHtml()}
    <p>Publisher: Batrakov Ilya Antonovich (UNP: BE9308509, Republic of Belarus) · Customer Support: <a href="mailto:ideal.hrnss@gmail.com">ideal.hrnss@gmail.com</a> · Telegram: <a href="https://t.me/IDEal_harness" rel="noopener noreferrer">https://t.me/IDEal_harness</a></p>
  </footer>
</main>`
}

function buildStaticLegalFallback(slug, ruDoc, enDoc) {
  const navLinks = LEGAL_SLUGS.map((itemSlug) => {
    const label = `${DOC_META[itemSlug].enLabel} / ${DOC_META[itemSlug].ruLabel}`
    const current = itemSlug === slug ? ' aria-current="page"' : ''
    return `<a href="../${itemSlug}/"${current}>${escapeHtml(label)}</a>`
  }).join(' · ')

  return `<style>
.legal-static-shell{box-sizing:border-box;max-width:880px;margin:0 auto;padding:36px 20px 64px;font-family:'Inter Variable',Inter,system-ui,sans-serif;line-height:1.65;color:#fff;background:#000;overflow-wrap:anywhere}
html[data-theme='light'] .legal-static-shell{color:#000;background:#fff}
.legal-static-shell a{color:inherit;text-decoration:underline;text-underline-offset:3px}
.legal-static-nav{display:flex;flex-wrap:wrap;gap:10px;padding-bottom:18px;margin-bottom:24px;border-bottom:1px solid rgba(128,128,128,.35);font-size:14px}
.legal-static-article{margin-bottom:44px}
.legal-static-article h1{font-size:28px;line-height:1.2;margin:0 0 16px}
.legal-static-article h2{font-size:19px;margin:24px 0 10px}
.legal-static-article dl{display:grid;gap:6px;margin:0 0 20px;padding:14px;border:1px solid rgba(128,128,128,.3);border-radius:12px;font-size:14px}
.legal-static-article dt{font-weight:700;display:inline;margin-right:6px}
.legal-static-article dd{display:inline;margin:0}
.legal-static-article hr{border:0;border-top:1px solid rgba(128,128,128,.35);margin:36px 0}
.legal-static-footer{margin-top:32px;padding-top:20px;border-top:1px solid rgba(128,128,128,.35)}
.legal-static-footer .static-social-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin:0}
.legal-static-footer .static-social-btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 12px;border-radius:11px;border:1px solid rgba(128,128,128,.35);text-decoration:none;font-size:13.5px}
</style>
<main class="legal-static-shell">
<nav class="legal-static-nav" aria-label="IDEal Legal Navigation"><a href="../">← IDEal</a> · ${navLinks}</nav>
${renderArticleHtml(slug, 'en', enDoc)}
<hr />
${renderArticleHtml(slug, 'ru', ruDoc)}
<footer class="legal-static-footer">${renderStaticSocialNavHtml()}</footer>
</main>`
}

function resolveBaseHref(rawBase) {
  if (!rawBase || typeof rawBase !== 'string') return '/'
  const trimmed = rawBase.trim()
  if (trimmed === '' || trimmed === '.' || trimmed === './') return '/'
  const collapsed = trimmed.replace(/\/+$/, '')
  if (collapsed === '' || collapsed === '/') return '/'
  return `${collapsed.startsWith('/') ? collapsed : `/${collapsed}`}/`
}

function build404Html(baseHref) {
  const legalListHtml = LEGAL_SLUGS.map(
    (slug) =>
      `<a class="pill" href="${escapeHtml(baseHref)}${slug}/">${escapeHtml(DOC_META[slug].ruLabel)} · ${escapeHtml(DOC_META[slug].enLabel)}</a>`
  ).join('\n          ')

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"
    />
    <meta name="referrer" content="strict-origin-when-cross-origin" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="color-scheme" content="dark light" />
    <link rel="icon" type="image/svg+xml" href="${escapeHtml(baseHref)}favicon.svg" />
    <link rel="apple-touch-icon" sizes="180x180" href="${escapeHtml(baseHref)}apple-touch-icon.png" />
    <title>404 — IDEal</title>
    <style>
      :root { --bg: #000000; --fg: #ffffff; --dim: rgba(255,255,255,0.72); --rim: rgba(255,255,255,0.22); --card: rgba(255,255,255,0.04); }
      @media (prefers-color-scheme: light) {
        :root { --bg: #ffffff; --fg: #000000; --dim: rgba(0,0,0,0.72); --rim: rgba(0,0,0,0.18); --card: rgba(0,0,0,0.03); }
      }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: clamp(40px, 14vh, 148px) 24px 48px; background: var(--bg); color: var(--fg); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
      .card { width: min(560px, 100%); padding: 32px 24px; border-radius: 22px; border: 1px solid var(--rim); background: var(--card); display: flex; flex-direction: column; gap: 16px; overflow-wrap: anywhere; }
      .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 700; letter-spacing: -0.02em; }
      h1 { margin: 0; font-size: clamp(24px, 6vw, 32px); letter-spacing: -0.03em; line-height: 1.12; }
      p { margin: 0; color: var(--dim); line-height: 1.55; font-size: 15px; }
      .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; }
      .btn-primary { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 20px; border-radius: 11px; background: var(--fg); color: var(--bg); font-weight: 650; text-decoration: none; font-size: 14px; }
      .legal-row { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 12px; border-top: 1px solid var(--rim); }
      .pill { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 12px; border-radius: 10px; border: 1px solid var(--rim); color: var(--fg); text-decoration: none; font-size: 12.5px; line-height: 1.3; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="brand">
        <svg width="24" height="24" viewBox="108 108 296 296" fill="none" aria-hidden="true">
          <path d="M 303 167 Q 313 177 303 187 L 284.5 205.5 A 58 58 0 0 0 205.5 284.5 L 187 303 Q 177 313 167 303 L 137 273 Q 120 256 137 239 L 239 137 Q 256 120 273 137 Z" fill="currentColor" />
          <path d="M 209 345 Q 199 335 209 325 L 227.5 306.5 A 58 58 0 0 0 306.5 227.5 L 325 209 Q 335 199 345 209 L 375 239 Q 392 256 375 273 L 273 375 Q 256 392 239 375 Z" fill="currentColor" />
          <path d="M 256 218 C 263 239 273 249 294 256 C 273 263 263 273 256 294 C 249 273 239 263 218 256 C 239 249 249 239 256 218 Z" fill="currentColor" />
        </svg>
        <span>IDEal</span>
      </div>
      <h1>404 · Страница не найдена</h1>
      <p>Запрошенный адрес не существует. Вернитесь на главную страницу IDEal или откройте официальные правовые документы.</p>
      <p>The requested page was not found. Return to the IDEal homepage or open official legal documents.</p>
      <div class="actions">
        <a class="btn-primary" href="${escapeHtml(baseHref)}">На главную · Back to Home</a>
      </div>
      <nav class="legal-row" aria-label="Legal documents">
        ${legalListHtml}
      </nav>
    </main>
  </body>
</html>
`
}

export function runPrerender(options = {}) {
  const env = options.env || process.env
  const distDir = options.distDir || env.IDEAL_DIST_DIR || DEFAULT_DIST_DIR
  const indexHtmlPath = path.join(distDir, 'index.html')
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`dist/index.html not found at ${indexHtmlPath}. Run vite build first.`)
  }

  const noIndex = resolveNoIndex(env)
  const siteUrl = resolveSiteUrl(env)
  const rawBaseTemplate = ensureLicenseApiInCsp(fs.readFileSync(indexHtmlPath, 'utf8'))
  const homeStaticHtml = buildStaticHomeFallback('./')

  let homeHtml = rawBaseTemplate.replace(
    /<div id="root"><\/div>/,
    `<div id="root">${homeStaticHtml}</div>`
  )
  homeHtml = applyAbsoluteSeoUrls(homeHtml, siteUrl, '')
  if (noIndex) {
    homeHtml = applyNoIndexMeta(homeHtml)
  }
  fs.writeFileSync(indexHtmlPath, homeHtml, 'utf8')
  syncSeoFilesForSiteUrl(distDir, siteUrl, noIndex)

  const nestedTemplate = stripSpaBundleScriptsForStandaloneDoc(
    rewriteRelativePathsOneLevelUp(rawBaseTemplate)
  )

  for (const slug of LEGAL_SLUGS) {
    const ruPath = path.join(LEGAL_SRC_DIR, `${slug}-ru.md`)
    const enPath = path.join(LEGAL_SRC_DIR, `${slug}-en.md`)
    const ruRaw = fs.readFileSync(ruPath, 'utf8')
    const enRaw = fs.readFileSync(enPath, 'utf8')

    const ruDoc = parseMarkdownToStructured(ruRaw)
    const enDoc = parseMarkdownToStructured(enRaw)

    const pageTitle = `${ruDoc.title} | ${enDoc.title} — IDEal`
    const pageDesc = DOC_META[slug].desc
    const staticFallback = buildStaticLegalFallback(slug, ruDoc, enDoc)

    let pageHtml = nestedTemplate
      .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(pageTitle)}</title>`)
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
        `<meta name="description" content="${escapeHtml(pageDesc)}" />`
      )
      .replace(
        /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
        `<meta property="og:title" content="${escapeHtml(pageTitle)}" />`
      )
      .replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
        `<meta property="og:description" content="${escapeHtml(pageDesc)}" />`
      )
      .replace(
        /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
        `<meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`
      )
      .replace(
        /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
        `<meta name="twitter:description" content="${escapeHtml(pageDesc)}" />`
      )
      .replace(/<div id="root"><\/div>/, `<div id="root">${staticFallback}</div>`)

    pageHtml = applyAbsoluteSeoUrls(pageHtml, siteUrl, `${slug}/`)
    if (noIndex) {
      pageHtml = applyNoIndexMeta(pageHtml)
    }

    const outDir = path.join(distDir, slug)
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(path.join(outDir, 'index.html'), pageHtml, 'utf8')
  }

  const baseHref = resolveBaseHref(env.VITE_BASE_PATH)
  const notFoundHtml = noIndex ? applyNoIndexMeta(build404Html(baseHref)) : build404Html(baseHref)
  fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8')
  process.stdout.write(
    `PRERENDER_LEGAL_OK: generated ${LEGAL_SLUGS.join(', ')} + 404.html in ${distDir} (siteUrl=${siteUrl}, noIndex=${noIndex ? '1' : '0'})\n`
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runPrerender()
}
