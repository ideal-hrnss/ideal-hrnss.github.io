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

type CopyFeedbackMode = 'idle' | 'copied' | 'manual'

export function copyTextWithDomFallback(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', 'true')
  area.setAttribute('aria-hidden', 'true')
  area.tabIndex = -1
  area.style.position = 'fixed'
  area.style.top = '0'
  area.style.left = '0'
  area.style.width = '1px'
  area.style.height = '1px'
  area.style.padding = '0'
  area.style.border = '0'
  area.style.opacity = '0'
  area.style.pointerEvents = 'none'
  document.body.appendChild(area)
  try {
    area.focus({ preventScroll: true })
    area.select()
    area.setSelectionRange(0, text.length)
    return typeof document.execCommand === 'function' && document.execCommand('copy')
  } catch {
    return false
  } finally {
    if (area.parentNode) {
      area.parentNode.removeChild(area)
    }
  }
}

export const HeroSection = memo(function HeroSection({
  dict,
  release,
  basePath,
  onOpenLegal,
  onPrefetchLegal
}: HeroSectionProps): React.JSX.Element {
  const [copyMode, setCopyMode] = useState<CopyFeedbackMode>('idle')
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const scheduleToastReset = useCallback((durationMs: number) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCopyMode('idle')
      toastTimerRef.current = null
    }, durationMs)
  }, [])

  const handleCopyLink = useCallback(async () => {
    const linkToCopy = release.downloadUrl
    let wroteClipboard = false

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(linkToCopy)
        wroteClipboard = true
      } catch {
        wroteClipboard = false
      }
    }

    if (!wroteClipboard) {
      wroteClipboard = copyTextWithDomFallback(linkToCopy)
    }

    if (wroteClipboard) {
      setCopyMode('copied')
      scheduleToastReset(2400)
    } else {
      setCopyMode('manual')
      scheduleToastReset(4800)
    }
  }, [release.downloadUrl, scheduleToastReset])

  const h = dict.hero
  const isCopyActive = copyMode !== 'idle'

  return (
    <section id="top" className="hero-section">
      <div className="hero-container">
        <div className="hero-copy-col">
          <div className="hero-eyebrow-row">
            <span className="hero-eyebrow surface-pill stroke-pill">
              <Sparkles size={13} aria-hidden="true" />
              <span>{h.eyebrow}</span>
            </span>
            <code
              className={`hero-version-tag surface-pill stroke-pill ${release.isDirectInstaller ? 'is-resolved' : ''}`}
              data-testid="hero-release-badge"
              data-direct-installer={release.isDirectInstaller ? '1' : '0'}
            >
              <span className="hero-version-sizer" aria-hidden="true">
                {h.latestReleaseLabel} v99.99.99
              </span>
              <span className="hero-version-live">
                {release.version
                  ? `${h.latestReleaseLabel} ${release.version}`
                  : h.releaseFallbackBadge}
              </span>
            </code>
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
              className={`hero-copy-btn surface-pill stroke-pill stroke-pill--glass-cta ${isCopyActive ? 'is-copied stroke-pill--active' : ''}`}
              onClick={() => void handleCopyLink()}
              data-testid="hero-copy-link-btn"
              data-copy-mode={copyMode}
            >
              <span className="hero-copy-btn-sizer" aria-hidden="true">
                <Copy size={16} />
                <span>{h.copyForPc}</span>
              </span>
              <span className="hero-copy-btn-live">
                {isCopyActive ? (
                  <Check size={16} aria-hidden="true" />
                ) : (
                  <Copy size={16} aria-hidden="true" />
                )}
                <span>{isCopyActive ? h.copiedShort : h.copyForPc}</span>
              </span>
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

      {isCopyActive ? (
        <div
          role="status"
          aria-live="polite"
          className="copy-toast surface-pill"
          data-testid="hero-copy-toast"
          data-copy-mode={copyMode}
        >
          <Check size={15} aria-hidden="true" />
          {copyMode === 'manual' ? (
            <span className="copy-toast-manual-wrap">
              <span>{h.copyManualHint}</span>
              <code className="copy-toast-manual-url" data-testid="hero-copy-manual-url">
                {release.downloadUrl}
              </code>
            </span>
          ) : (
            <span>{h.copiedToast}</span>
          )}
        </div>
      ) : null}
    </section>
  )
})
