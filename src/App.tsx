import { HeroSection } from './components/HeroSection'
import { SiteHeader } from './components/SiteHeader'
import { SiteWallpaperCanvas } from './components/SiteWallpaperCanvas'
import { useLatestRelease } from './hooks/useLatestRelease'
import { useSitePreferences } from './hooks/useSitePreferences'
import { TRANSLATIONS } from './i18n/translations'

export function App(): React.JSX.Element {
  const prefs = useSitePreferences()
  const release = useLatestRelease()
  const dict = TRANSLATIONS[prefs.lang]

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

        <div className="anchor-band-grid">
          <section id="features" className="anchor-band surface-card">
            <span className="anchor-band-kicker">01</span>
            <h2>{dict.stageBridge.featuresTitle}</h2>
            <p>{dict.stageBridge.featuresSubtitle}</p>
          </section>

          <section id="pricing" className="anchor-band surface-card">
            <span className="anchor-band-kicker">02</span>
            <h2>{dict.stageBridge.pricingTitle}</h2>
            <p>{dict.stageBridge.pricingSubtitle}</p>
          </section>

          <section id="legal" className="anchor-band surface-card">
            <span className="anchor-band-kicker">03</span>
            <h2>{dict.stageBridge.legalTitle}</h2>
            <p>{dict.stageBridge.legalSubtitle}</p>
          </section>
        </div>
      </main>
    </div>
  )
}
