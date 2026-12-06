import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { FeaturesShowcase } from './components/FeaturesShowcase'
import { HeroSection } from './components/HeroSection'
import { LiquidRefractSvgDefs } from './components/LiquidRefractSvgDefs'
import { PaymentReturnBanner } from './components/PaymentReturnBanner'
import { PricingSection } from './components/PricingSection'
import { SiteFooter } from './components/SiteFooter'
import { SiteGlassAndHoleCanvas } from './components/SiteGlassAndHoleCanvas'
import { SiteHeader } from './components/SiteHeader'
import { SiteWallpaperCanvas } from './components/SiteWallpaperCanvas'
import { SupportDonateModal } from './components/SupportDonateModal'
import { IDEAL_SITE_URL } from './constants/links'
import { useLatestRelease } from './hooks/useLatestRelease'
import { useSitePreferences } from './hooks/useSitePreferences'
import { TRANSLATIONS } from './i18n/translations'
import {
  buildLegalPath,
  LEGAL_PAGE_TITLES,
  parseLegalRoute,
  type LegalSlug
} from './utils/legalRouting'
import {
  clearPaymentParamFromHistory,
  parsePaymentReturnSearch,
  type PaymentReturnStatus
} from './utils/paymentReturn'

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

function setLinkHref(selector: string, href: string): void {
  const el = document.querySelector(selector)
  if (el) {
    el.setAttribute('href', href)
  }
}

function readInitialRoute(): { basePath: string; slug: LegalSlug | null } {
  if (typeof window === 'undefined') {
    return { basePath: '', slug: null }
  }
  return parseLegalRoute(window.location.pathname)
}

function readInitialPaymentStatus(): PaymentReturnStatus | null {
  if (typeof window === 'undefined') {
    return null
  }
  return parsePaymentReturnSearch(window.location.search)
}

export function App(): React.JSX.Element {
  const prefs = useSitePreferences()
  const release = useLatestRelease()
  const dict = TRANSLATIONS[prefs.lang]

  const [initialRoute] = useState(readInitialRoute)
  const [basePath] = useState<string>(initialRoute.basePath)
  const [activeLegalSlug, setActiveLegalSlug] = useState<LegalSlug | null>(initialRoute.slug)
  const [legalMounted, setLegalMounted] = useState<boolean>(initialRoute.slug !== null)
  const [paymentStatus, setPaymentStatus] = useState<PaymentReturnStatus | null>(
    readInitialPaymentStatus
  )
  const [donateModalOpen, setDonateModalOpen] = useState<boolean>(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onPopState = (): void => {
      const parsed = parseLegalRoute(window.location.pathname)
      if (parsed.slug !== null) {
        setLegalMounted(true)
      }
      setActiveLegalSlug(parsed.slug)
      setPaymentStatus(parsePaymentReturnSearch(window.location.search))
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
          : 'IDEal — Local Desktop IDE for Windows'

    const pageDescription = isRu
      ? 'IDEal — сверхлёгкая локальная IDE на Rust и Tauri для Windows 10/11: Spider Web, встроенный IDEal Browser с IDEal Shield и Desktop Control.'
      : 'IDEal is a local-first desktop IDE for Windows 10/11 built with Rust and Tauri for software development, Spider Web workflows, built-in IDEal Browser with IDEal Shield, and Desktop Control.'

    const canonicalUrl =
      activeLegalSlug !== null ? `${IDEAL_SITE_URL}${activeLegalSlug}/` : IDEAL_SITE_URL

    document.title = pageTitle
    setMetaContent('meta[name="description"]', pageDescription)
    setLinkHref('link[rel="canonical"]', canonicalUrl)
    setMetaContent('meta[property="og:url"]', canonicalUrl)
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

  const handleDismissPaymentReturn = useCallback(() => {
    setPaymentStatus(null)
    clearPaymentParamFromHistory()
  }, [])

  const handleOpenDonate = useCallback(() => {
    setDonateModalOpen(true)
  }, [])

  const handleCloseDonate = useCallback(() => {
    setDonateModalOpen(false)
  }, [])

  return (
    <div className="site-root">
      <LiquidRefractSvgDefs />

      <div className="site-backdrop-layer" aria-hidden="true">
        <SiteWallpaperCanvas
          wallpaperId={prefs.wallpaper}
          themeMode={prefs.theme}
          themeAccent={prefs.accent}
          customAccentHex={prefs.customAccentHex}
        />
      </div>

      <SiteGlassAndHoleCanvas
        themeMode={prefs.theme}
        themeAccent={prefs.accent}
        customAccentHex={prefs.customAccentHex}
        wallpaperId={prefs.wallpaper}
      />

      <SiteHeader prefs={prefs} dict={dict} downloadUrl={release.downloadUrl} />

      <PaymentReturnBanner
        status={paymentStatus}
        dict={dict}
        onDismiss={handleDismissPaymentReturn}
      />

      <main className="site-main">
        <HeroSection
          dict={dict}
          release={release}
          basePath={basePath}
          onOpenLegal={handleOpenLegal}
          onPrefetchLegal={prefetchLegalModal}
        />
        <FeaturesShowcase dict={dict} />
        <PricingSection
          lang={prefs.lang}
          dict={dict}
          downloadUrl={release.downloadUrl}
          onOpenDonate={handleOpenDonate}
        />
        <SiteFooter
          dict={dict}
          basePath={basePath}
          onOpenLegal={handleOpenLegal}
          onOpenDonate={handleOpenDonate}
          onPrefetchLegal={prefetchLegalModal}
        />
      </main>

      <SupportDonateModal
        open={donateModalOpen}
        lang={prefs.lang}
        dict={dict}
        basePath={basePath}
        onOpenLegal={handleOpenLegal}
        onPrefetchLegal={prefetchLegalModal}
        onClose={handleCloseDonate}
      />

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
