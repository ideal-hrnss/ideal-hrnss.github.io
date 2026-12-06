import { memo } from 'react'
import { ArrowUpRight, FileText, Heart, Mail } from 'lucide-react'
import {
  IDEAL_DONATE_URL,
  IDEAL_RELEASES_URL,
  IDEAL_SUPPORT_EMAIL,
  IDEAL_TELEGRAM_URL
} from '../constants/links'
import type { SiteDictionary } from '../i18n/translations'
import { buildLegalPath, LEGAL_SLUGS, type LegalSlug } from '../utils/legalRouting'
import { IdealLogoMark } from './IdealLogoMark'

export interface SiteFooterProps {
  readonly dict: SiteDictionary
  readonly basePath: string
  readonly onOpenLegal: (slug: LegalSlug) => void
  readonly onOpenDonate?: () => void
  readonly onPrefetchLegal?: () => void
}

export const SiteFooter = memo(function SiteFooter({
  dict,
  basePath,
  onOpenLegal,
  onOpenDonate,
  onPrefetchLegal
}: SiteFooterProps): React.JSX.Element {
  const f = dict.footer

  const handleLegalClick = (e: React.MouseEvent<HTMLAnchorElement>, slug: LegalSlug): void => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return
    }
    e.preventDefault()
    onOpenLegal(slug)
  }

  const handleDonateClick = (e: React.MouseEvent<HTMLAnchorElement>): void => {
    if (!onOpenDonate) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return
    }
    e.preventDefault()
    onOpenDonate()
  }

  return (
    <footer id="legal" className="site-footer-wrap" data-testid="site-footer">
      <div className="site-footer surface-card" data-lg-surface="window">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <a href="#top" className="footer-brand-link" aria-label="IDEal">
              <span className="brand-mark-shell">
                <IdealLogoMark size={22} variant="glyph" />
              </span>
              <span className="brand-wordmark">IDEal</span>
            </a>
            <p className="footer-tagline">{f.tagline}</p>

            <div className="footer-operator-card">
              <span className="footer-meta-label">{f.operatorLabel}</span>
              <strong className="footer-operator-name">{f.operatorValue}</strong>
              <div className="footer-meta-chips">
                <code className="mono-badge" data-testid="footer-unp">
                  {f.unpLabel}
                </code>
                <a
                  href={`mailto:${IDEAL_SUPPORT_EMAIL}`}
                  className="footer-email-chip"
                  data-testid="footer-support-email"
                >
                  <Mail size={13} aria-hidden="true" />
                  <span>{IDEAL_SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="footer-links-col">
            <h3 className="footer-col-title">{f.linksTitle}</h3>
            <ul className="footer-link-list">
              <li>
                <a
                  href={`mailto:${IDEAL_SUPPORT_EMAIL}`}
                  className="footer-link footer-link--accent"
                  data-testid="footer-support-direct"
                >
                  <Mail size={14} aria-hidden="true" />
                  <span>{f.supportLabel}</span>
                </a>
              </li>
              <li>
                <a
                  href={IDEAL_TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link"
                  data-testid="footer-support-telegram"
                >
                  <span>{f.telegramLink}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={IDEAL_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link"
                >
                  <span>{f.releasesLink}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={IDEAL_DONATE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link"
                  onClick={handleDonateClick}
                  data-testid="footer-donate-link"
                >
                  <Heart size={14} aria-hidden="true" />
                  <span>{f.donateLink}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>

          <div className="footer-legal-col">
            <h3 className="footer-col-title">{f.legalTitle}</h3>
            <ul className="footer-link-list">
              {LEGAL_SLUGS.map((slug) => (
                <li key={slug}>
                  <a
                    href={buildLegalPath(basePath, slug)}
                    className="footer-link"
                    onClick={(e) => handleLegalClick(e, slug)}
                    onPointerEnter={onPrefetchLegal}
                    onFocus={onPrefetchLegal}
                    data-testid={`footer-legal-${slug}`}
                  >
                    <FileText size={14} aria-hidden="true" />
                    <span>{f.legalLinks[slug]}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="footer-compliance-note" data-testid="footer-compliance-note">
          {f.complianceNote}
        </p>

        <div className="footer-bottom-bar">
          <span>{f.copyright}</span>
          <span className="footer-bottom-route">
            <code>/terms</code> · <code>/privacy</code> · <code>/refund</code> ·{' '}
            <code>/eula</code> · <code>/cookies</code>
          </span>
        </div>
      </div>
    </footer>
  )
})
