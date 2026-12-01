import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { FeaturesShowcase } from './components/FeaturesShowcase'
import { HeroSection } from './components/HeroSection'
import { PricingSection } from './components/PricingSection'
import { SiteFooter } from './components/SiteFooter'
import { SiteGlassAndHoleCanvas } from './components/SiteGlassAndHoleCanvas'
import { SiteHeader } from './components/SiteHeader'
import { SiteHoleTransitionFx } from './components/SiteHoleTransitionFx'
import { SiteWallpaperCanvas } from './components/SiteWallpaperCanvas'
import { useLatestRelease } from './hooks/useLatestRelease'
import { useSitePreferences } from './hooks/useSitePreferences'
import { TRANSLATIONS } from './i18n/translations'
import {
  buildLegalPath,
  LEGAL_PAGE_TITLES,
  parseLegalRoute,
  type LegalSlug
} from './utils/legalRouting'

const LazyLegalDocumentModal = lazy(() => import('./components/LegalDocumentModal'))

function prefetchLegalModal(): void {
  void import('./components/LegalDocumentModal')
}

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector(selector)
  if (el) {
    el.setAttribute('content', content)
  }
}

function readInitialRoute(): { basePath: string; slug: LegalSlug | null } {
  if (typeof window === 'undefined') {
    return { basePath: '', slug: null }
  }
  return parseLegalRoute(window.location.pathname)
}

export function App(): React.JSX.Element {
  const prefs = useSitePreferences()
  const release = useLatestRelease()
  const dict = TRANSLATIONS[prefs.lang]

  const [initialRoute] = useState(readInitialRoute)
  const [basePath] = useState<string>(initialRoute.basePath)
  const [activeLegalSlug, setActiveLegalSlug] = useState<LegalSlug | null>(initialRoute.slug)
  const [legalMounted, setLegalMounted] = useState<boolean>(initialRoute.slug !== null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onPopState = (): void => {
      const parsed = parseLegalRoute(window.location.pathname)
      if (parsed.slug !== null) {
        setLegalMounted(true)
      }
      setActiveLegalSlug(parsed.slug)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const isRu = prefs.lang === 'ru'
    const pageTitle =
      activeLegalSlug !== null
        ? `${LEGAL_PAGE_TITLES[activeLegalSlug][prefs.lang]} — IDEal`
        : isRu
          ? 'IDEal — Локальная IDE для Windows'
          : 'IDEal — Local IDE for Windows'

    const pageDescription = isRu
      ? 'IDEal — сверхлёгкая локальная IDE на Rust и Tauri для Windows: Spider Web, встроенный IDEal Browser, Desktop Control и Game Lounge.'
      : 'IDEal — ultra-lightweight local IDE built on Rust and Tauri for Windows: Spider Web, built-in IDEal Browser, Desktop Control, and Game Lounge.'

    document.title = pageTitle
    setMetaContent('meta[name="description"]', pageDescription)
    setMetaContent('meta[property="og:title"]', pageTitle)
    setMetaContent('meta[property="og:description"]', pageDescription)
    setMetaContent('meta[property="og:locale"]', isRu ? 'ru_RU' : 'en_US')
    setMetaContent('meta[name="twitter:title"]', pageTitle)
    setMetaContent('meta[name="twitter:description"]', pageDescription)
  }, [activeLegalSlug, prefs.lang])

  const handleOpenLegal = useCallback(
    (slug: LegalSlug) => {
      setLegalMounted(true)
      setActiveLegalSlug(slug)
      if (typeof window !== 'undefined' && typeof window.history.pushState === 'function') {
        const targetPath = buildLegalPath(basePath, slug)
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ legalSlug: slug }, '', targetPath)
        }
      }
    },
    [basePath]
  )

  const handleCloseLegal = useCallback(() => {
    setActiveLegalSlug(null)
    if (typeof window !== 'undefined' && typeof window.history.pushState === 'function') {
      const homePath = buildLegalPath(basePath, null)
      if (window.location.pathname !== homePath) {
        window.history.pushState({ legalSlug: null }, '', homePath)
      }
    }
  }, [basePath])

  return (
    <div
      className={`site-root ${prefs.surfaceSwitching ? 'is-surface-switching' : ''}`}
      data-surface={prefs.surface}
    >
      <div className="site-backdrop-layer" aria-hidden="true">
        <SiteWallpaperCanvas
          wallpaperId={prefs.wallpaper}
          themeMode={prefs.theme}
          themeAccent={prefs.accent}
          themeTone={prefs.tone}
          holeMode={prefs.surface === 'hole'}
        />
      </div>

      <SiteGlassAndHoleCanvas
        themeMode={prefs.theme}
        themeAccent={prefs.accent}
        themeTone={prefs.tone}
        wallpaperId={prefs.wallpaper}
        holeMode={prefs.surface === 'hole'}
      />

      <SiteHoleTransitionFx
        themeMode={prefs.theme}
        themeAccent={prefs.accent}
        themeTone={prefs.tone}
        wallpaperId={prefs.wallpaper}
      />

      <SiteHeader prefs={prefs} dict={dict} downloadUrl={release.downloadUrl} />

      <main className="site-main">
        <HeroSection prefs={prefs} dict={dict} release={release} />
        <FeaturesShowcase dict={dict} />
        <PricingSection lang={prefs.lang} dict={dict} downloadUrl={release.downloadUrl} />
        <SiteFooter
          dict={dict}
          basePath={basePath}
          onOpenLegal={handleOpenLegal}
          onPrefetchLegal={prefetchLegalModal}
        />
      </main>

      {legalMounted ? (
        <Suspense fallback={null}>
          <LazyLegalDocumentModal
            activeSlug={activeLegalSlug}
            lang={prefs.lang}
            dict={dict}
            onSelectSlug={handleOpenLegal}
            onToggleLang={prefs.toggleLang}
            onClose={handleCloseLegal}
          />
        </Suspense>
      ) : null}
    </div>
  )
}
