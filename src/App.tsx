import { useCallback, useEffect, useState } from 'react'
import { FeaturesShowcase } from './components/FeaturesShowcase'
import { HeroSection } from './components/HeroSection'
import { LegalDocumentModal } from './components/LegalDocumentModal'
import { PricingSection } from './components/PricingSection'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'
import { SiteWallpaperCanvas } from './components/SiteWallpaperCanvas'
import { getLegalDocument } from './content/legalDocuments'
import { useLatestRelease } from './hooks/useLatestRelease'
import { useSitePreferences } from './hooks/useSitePreferences'
import { TRANSLATIONS } from './i18n/translations'
import { buildLegalPath, parseLegalRoute, type LegalSlug } from './utils/legalRouting'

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

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onPopState = (): void => {
      const parsed = parseLegalRoute(window.location.pathname)
      setActiveLegalSlug(parsed.slug)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (activeLegalSlug !== null) {
      const doc = getLegalDocument(activeLegalSlug, prefs.lang)
      document.title = `${doc.title} — IDEal`
    } else {
      document.title =
        prefs.lang === 'ru'
          ? 'IDEal — Локальная IDE для Windows'
          : 'IDEal — Local IDE for Windows'
    }
  }, [activeLegalSlug, prefs.lang])

  const handleOpenLegal = useCallback(
    (slug: LegalSlug) => {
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

      <SiteHeader prefs={prefs} dict={dict} downloadUrl={release.downloadUrl} />

      <main className="site-main">
        <HeroSection prefs={prefs} dict={dict} release={release} />
        <FeaturesShowcase dict={dict} />
        <PricingSection lang={prefs.lang} dict={dict} downloadUrl={release.downloadUrl} />
        <SiteFooter dict={dict} basePath={basePath} onOpenLegal={handleOpenLegal} />
      </main>

      <LegalDocumentModal
        activeSlug={activeLegalSlug}
        lang={prefs.lang}
        dict={dict}
        onSelectSlug={handleOpenLegal}
        onToggleLang={prefs.toggleLang}
        onClose={handleCloseLegal}
      />
    </div>
  )
}
