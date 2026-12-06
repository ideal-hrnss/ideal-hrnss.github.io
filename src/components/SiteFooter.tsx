import { memo } from 'react'
import { ArrowUpRight, FileText, Heart, Mail } from 'lucide-react'
import {
  IDEAL_DONATE_URL,
  IDEAL_RELEASES_URL,
  IDEAL_SUPPORT_EMAIL,
  IDEAL_TELEGRAM_URL,
  IDEAL_TIKTOK_URL,
  IDEAL_X_URL,
  IDEAL_YOUTUBE_URL
} from '../constants/links'
import type { SiteDictionary } from '../i18n/translations'
import { buildLegalPath, LEGAL_SLUGS, type LegalSlug } from '../utils/legalRouting'
import { IdealLogoMark } from './IdealLogoMark'

export type OfficialSocialId = 'youtube' | 'telegram' | 'x' | 'tiktok'

export interface OfficialSocialItem {
  readonly id: OfficialSocialId
  readonly brand: string
  readonly handle: string
  readonly href: string
}

export const OFFICIAL_SOCIAL_LINKS: readonly OfficialSocialItem[] = [
  {
    id: 'youtube',
    brand: 'YouTube',
    handle: '@IDEal_harness',
    href: IDEAL_YOUTUBE_URL
  },
  {
    id: 'telegram',
    brand: 'Telegram',
    handle: '@IDEal_harness',
    href: IDEAL_TELEGRAM_URL
  },
  {
    id: 'x',
    brand: 'X',
    handle: '@ideal_harness',
    href: IDEAL_X_URL
  },
  {
    id: 'tiktok',
    brand: 'TikTok',
    handle: '@ideal_harness',
    href: IDEAL_TIKTOK_URL
  }
] as const

function SocialBrandGlyph({ id }: { readonly id: OfficialSocialId }): React.JSX.Element {
  switch (id) {
    case 'youtube':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.27 3.6-6.27 3.6Z" />
        </svg>
      )
    case 'telegram':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.94 4.66c.33-1.42-.51-1.98-1.7-1.54L2.58 9.93c-1.2.47-1.18 1.14-.2 1.44l4.53 1.41 10.5-6.62c.5-.3.95-.14.58.19l-8.51 7.68-.31 4.67c.46 0 .66-.21.91-.46l2.19-2.13 4.55 3.36c.84.46 1.44.22 1.65-.78l2.97-14.03Z" />
        </svg>
      )
    case 'x':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      )
    case 'tiktok':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.86 4.43c1.22-1.2 1.91-2.84 1.91-4.55V8.79a8.16 8.16 0 0 0 4.77 1.52V6.86c-.32 0-.64-.06-.95-.17Z" />
        </svg>
      )
  }
}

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
      <div className="site-footer surface-card">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <a href="#top" className="footer-brand-link" aria-label="IDEal">
              <span className="brand-mark-shell">
                <IdealLogoMark size={22} variant="glyph" />
              </span>
              <span className="brand-wordmark">IDEal</span>
            </a>
            <p className="footer-tagline">{f.tagline}</p>

            <div className="footer-operator-card stroke-pill">
              <span className="footer-meta-label">{f.operatorLabel}</span>
              <strong className="footer-operator-name">{f.operatorValue}</strong>
              <div className="footer-meta-chips">
                <code className="mono-badge stroke-pill" data-testid="footer-unp">
                  {f.unpLabel}
                </code>
                <a
                  href={`mailto:${IDEAL_SUPPORT_EMAIL}`}
                  className="footer-email-chip stroke-pill stroke-pill--active"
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

        <nav
          className="footer-socials-section"
          aria-label={f.socialsAriaLabel}
          data-testid="footer-socials-section"
        >
          <span className="footer-socials-title">{f.socialsTitle}</span>
          <div className="footer-socials-grid">
            {OFFICIAL_SOCIAL_LINKS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-social-btn stroke-pill"
                aria-label={`${item.brand} · ${item.handle}`}
                data-testid={`footer-social-${item.id}`}
              >
                <span className="footer-social-icon" aria-hidden="true">
                  <SocialBrandGlyph id={item.id} />
                </span>
                <span className="footer-social-copy">
                  <span className="footer-social-brand">{item.brand}</span>
                  <span className="footer-social-sep" aria-hidden="true">
                    {' · '}
                  </span>
                  <code className="footer-social-handle">{item.handle}</code>
                </span>
                <ArrowUpRight size={13} className="footer-social-arrow" aria-hidden="true" />
              </a>
            ))}
          </div>
        </nav>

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
