import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Sparkles } from 'lucide-react'
import type { LatestReleaseInfo } from '../hooks/useLatestRelease'
import type { SiteDictionary } from '../i18n/translations'
import { buildLegalPath, type LegalSlug } from '../utils/legalRouting'
import { IdealPreviewWindow } from './IdealPreviewWindow'

export interface HeroSectionProps {
  dict: SiteDictionary
  release: LatestReleaseInfo
  basePath: string
  onOpenLegal: (slug: LegalSlug) => void
  onPrefetchLegal?: () => void
}

export const HeroSection = memo(function HeroSection({
  dict,
  release,
  basePath,
  onOpenLegal,
  onPrefetchLegal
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
            <span className="hero-download-meta">
              {h.downloadMeta}
              {' · '}
              <a
                href={buildLegalPath(basePath, 'privacy')}
                className="hero-inline-legal-link"
                onPointerEnter={onPrefetchLegal}
                onFocus={onPrefetchLegal}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                  e.preventDefault()
                  onOpenLegal('privacy')
                }}
                data-testid="hero-privacy-link"
              >
                {dict.footer.legalLinks.privacy}
              </a>
              {' · '}
              <a
                href={buildLegalPath(basePath, 'terms')}
                className="hero-inline-legal-link"
                onPointerEnter={onPrefetchLegal}
                onFocus={onPrefetchLegal}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                  e.preventDefault()
                  onOpenLegal('terms')
                }}
                data-testid="hero-terms-link"
              >
                {dict.footer.legalLinks.terms}
              </a>
            </span>
            <p className="hero-mobile-hint">{h.mobileHint}</p>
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
