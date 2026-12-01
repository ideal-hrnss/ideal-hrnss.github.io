import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Layers, Sparkles } from 'lucide-react'
import type { LatestReleaseInfo } from '../hooks/useLatestRelease'
import type { SitePreferences } from '../hooks/useSitePreferences'
import type { SiteDictionary } from '../i18n/translations'
import { getElementCenterOrigin } from '../utils/surfaceMorphBus'
import { IdealPreviewWindow } from './IdealPreviewWindow'

export interface HeroSectionProps {
  prefs: SitePreferences
  dict: SiteDictionary
  release: LatestReleaseInfo
}

export const HeroSection = memo(function HeroSection({
  prefs,
  dict,
  release
}: HeroSectionProps): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const handleCopyLink = useCallback(async () => {
    const linkToCopy = release.downloadUrl
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(linkToCopy)
      } else {
        const area = document.createElement('textarea')
        area.value = linkToCopy
        area.setAttribute('readonly', 'true')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      setCopied(true)
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
      toastTimerRef.current = window.setTimeout(() => {
        setCopied(false)
        toastTimerRef.current = null
      }, 2400)
    } catch {
      // ignore clipboard denial in restricted frames
    }
  }, [release.downloadUrl])

  const h = dict.hero

  return (
    <section id="top" className="hero-section">
      <div className="hero-container">
        <div className="hero-copy-col">
          <div className="hero-eyebrow-row">
            <span className="hero-eyebrow surface-pill">
              <Sparkles size={13} aria-hidden="true" />
              <span>{h.eyebrow}</span>
              {release.version ? (
                <code className="hero-version-tag">
                  {h.latestReleaseLabel} {release.version}
                </code>
              ) : null}
            </span>
          </div>

          <h1 className="hero-title">
            {h.titleLead} <span className="hero-title-accent">{h.titleAccent}</span>
          </h1>

          <p className="hero-subtitle">{h.subtitle}</p>

          <div className="hero-cta-group">
            <a
              href={release.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hero-download-btn"
              data-testid="hero-download-btn"
            >
              <span className="hero-download-sheen" aria-hidden="true" />
              <Download size={19} aria-hidden="true" />
              <span>{h.downloadCta}</span>
            </a>

            <button
              type="button"
              className={`hero-copy-btn surface-pill ${copied ? 'is-copied' : ''}`}
              onClick={() => void handleCopyLink()}
              data-testid="hero-copy-link-btn"
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              <span>{copied ? h.copiedToast : h.copyForPc}</span>
            </button>
          </div>

          <div className="hero-meta-strip">
            <span className="hero-download-meta">{h.downloadMeta}</span>
            <p className="hero-mobile-hint">{h.mobileHint}</p>
          </div>

          <div className="hero-matrix-bar surface-pill">
            <span className="hero-matrix-label">
              <Layers size={14} aria-hidden="true" />
              <span>{h.tryMatrixHint}</span>
            </span>
            <div className="hero-matrix-switch" role="group" aria-label={dict.a11y.toggleSurface}>
              <button
                type="button"
                className={`matrix-pill-btn ${prefs.surface === 'glass' ? 'is-active' : ''}`}
                onClick={(e) => prefs.setSurface('glass', getElementCenterOrigin(e.currentTarget))}
                data-testid="hero-mode-glass"
              >
                {h.switchGlass}
              </button>
              <button
                type="button"
                className={`matrix-pill-btn ${prefs.surface === 'hole' ? 'is-active' : ''}`}
                onClick={(e) => prefs.setSurface('hole', getElementCenterOrigin(e.currentTarget))}
                data-testid="hero-mode-hole"
              >
                {h.switchHole}
              </button>
            </div>
          </div>
        </div>

        <div className="hero-preview-col">
          <IdealPreviewWindow dict={dict} />
        </div>
      </div>

      {copied ? (
        <div role="status" aria-live="polite" className="copy-toast surface-pill">
          <Check size={15} aria-hidden="true" />
          <span>{h.copiedToast}</span>
        </div>
      ) : null}
    </section>
  )
})
