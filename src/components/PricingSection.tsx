import { memo, useState } from 'react'
import { ArrowUpRight, Check, Download, Heart, ShieldCheck, Sparkles } from 'lucide-react'
import { IDEAL_DONATE_URL } from '../constants/links'
import { useScrollReveal } from '../hooks/useScrollReveal'
import type { CurrencyCode, SiteDictionary } from '../i18n/translations'
import type { SiteLang } from '../types/theme'
import { InfoClue } from './InfoClue'

export { IDEAL_DONATE_URL }

export interface PricingSectionProps {
  readonly lang: SiteLang
  readonly dict: SiteDictionary
  readonly downloadUrl: string
  readonly onOpenDonate?: () => void
}

export const PricingSection = memo(function PricingSection({
  lang,
  dict,
  downloadUrl,
  onOpenDonate
}: PricingSectionProps): React.JSX.Element {
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(null)
  const { ref, isVisible } = useScrollReveal<HTMLElement>()

  const currency: CurrencyCode = currencyOverride ?? (lang === 'ru' ? 'RUB' : 'USD')
  const p = dict.pricing

  const freePrice = currency === 'RUB' ? '0 ₽' : '$0'
  const proPrice = currency === 'RUB' ? '500 ₽' : '$5'

  return (
    <section
      id="pricing"
      ref={ref}
      className={`site-section pricing-section ${isVisible ? 'is-revealed' : ''}`}
      data-testid="pricing-section"
    >
      <div className="section-head reveal-lead">
        <span className="section-eyebrow surface-pill">
          <Sparkles size={13} aria-hidden="true" />
          <span>{p.eyebrow}</span>
        </span>
        <h2 className="section-title">{p.title}</h2>
        <p className="section-subtitle">{p.subtitle}</p>

        <div className="pricing-currency-row">
          <div
            className="currency-toggle surface-pill stroke-pill"
            role="group"
            aria-label={dict.a11y.currencySwitch}
          >
            <button
              type="button"
              className={`currency-btn ${currency === 'RUB' ? 'is-active stroke-pill--active' : ''}`}
              onClick={() => setCurrencyOverride('RUB')}
              aria-pressed={currency === 'RUB'}
              data-testid="currency-rub"
            >
              ₽ RUB
            </button>
            <button
              type="button"
              className={`currency-btn ${currency === 'USD' ? 'is-active stroke-pill--active' : ''}`}
              onClick={() => setCurrencyOverride('USD')}
              aria-pressed={currency === 'USD'}
              data-testid="currency-usd"
            >
              $ USD
            </button>
          </div>
        </div>
      </div>

      <div className="pricing-grid reveal-support">
        {/* Tier 1: IDEal but free */}
        <article className="pricing-card surface-card" data-testid="tier-free">
          <div className="pricing-card-body">
            <div className="pricing-card-head">
              <span className="pricing-badge stroke-pill">{p.free.badge}</span>
              <h3 className="pricing-tier-name">{p.free.name}</h3>
            </div>

            <div className="pricing-price-row">
              <span className="pricing-amount">{freePrice}</span>
              <span className="pricing-period">{p.forever}</span>
            </div>

            <p className="pricing-tagline">{p.free.tagline}</p>

            <ul className="pricing-list">
              {p.free.items.map((item, idx) => (
                <li key={item.label} className="pricing-list-item">
                  <span className="pricing-check" aria-hidden="true">
                    <Check size={14} />
                  </span>
                  <span className="pricing-item-text">{item.label}</span>
                  <InfoClue
                    title={item.clue.title}
                    body={item.clue.body}
                    bullets={item.clue.bullets}
                    ariaLabel={`${dict.a11y.infoCluePrefix} ${item.label}`}
                    testId={`pricing-free-clue-${String(idx)}`}
                  />
                </li>
              ))}
            </ul>

            <div className="pricing-card-foot">
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pricing-cta-secondary surface-pill stroke-pill stroke-pill--glass-cta"
              >
                <Download size={16} aria-hidden="true" />
                <span>{p.free.cta}</span>
              </a>

              <div className="pricing-honest-note pricing-footnote stroke-pill">
                <ShieldCheck size={15} aria-hidden="true" />
                <span>{p.free.footNote}</span>
              </div>
            </div>
          </div>
        </article>

        {/* Tier 2: IDEal in deal (Pro) */}
        <article
          className="pricing-card pricing-card--featured surface-card"
          data-testid="tier-pro"
        >
          <div className="pricing-card-body">
            <div className="pricing-card-head">
              <div className="pricing-badges-row">
                <span className="pricing-badge pricing-badge--accent stroke-pill stroke-pill--active">
                  {p.pro.badge}
                </span>
                <span className="pricing-badge stroke-pill">{p.pro.devicesBadge}</span>
              </div>
              <h3 className="pricing-tier-name">{p.pro.name}</h3>
            </div>

            <div className="pricing-price-row">
              <span className="pricing-amount pricing-amount--accent">{proPrice}</span>
              <span className="pricing-period">{p.perMonth}</span>
            </div>

            <p className="pricing-tagline">{p.pro.tagline}</p>

            <ul className="pricing-list">
              {p.pro.items.map((item, idx) => (
                <li key={item.label} className="pricing-list-item">
                  <span className="pricing-check pricing-check--accent" aria-hidden="true">
                    <Check size={14} />
                  </span>
                  <span className="pricing-item-text">{item.label}</span>
                  <InfoClue
                    title={item.clue.title}
                    body={item.clue.body}
                    bullets={item.clue.bullets}
                    ariaLabel={`${dict.a11y.infoCluePrefix} ${item.label}`}
                    testId={`pricing-pro-clue-${String(idx)}`}
                  />
                </li>
              ))}
            </ul>

            <div
              className="pricing-pay-strip stroke-pill"
              data-testid="pricing-pro-payment-note"
            >
              <span
                className="pricing-item-text pricing-pay-methods"
                data-testid="pricing-pro-payment-methods"
              >
                <ShieldCheck size={15} aria-hidden="true" />
                <span>{p.pro.paymentMethodsLabel}</span>
              </span>
              <InfoClue
                title={p.pro.paymentClue.title}
                body={p.pro.paymentClue.body}
                bullets={p.pro.paymentClue.bullets}
                ariaLabel={`${dict.a11y.infoCluePrefix} ${p.pro.paymentMethodsLabel}`}
                testId="pricing-pro-payment-clue"
              />
            </div>

            <div className="pricing-card-foot">
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hero-download-btn pricing-cta-primary"
              >
                <span className="hero-download-sheen" aria-hidden="true" />
                <Download size={17} aria-hidden="true" />
                <span>{p.pro.cta}</span>
              </a>

              <div className="pricing-honest-note pricing-footnote stroke-pill">
                <ShieldCheck size={15} aria-hidden="true" />
                <span>{p.noSignupNotice}</span>
              </div>
            </div>
          </div>
        </article>

        {/* Tier 3: IDEal for real (Coming soon) */}
        <article
          className="pricing-card pricing-card--future surface-card"
          data-testid="tier-future"
        >
          <div className="pricing-card-body">
            <div className="pricing-card-head">
              <div className="pricing-head-inline">
                <span className="pricing-badge stroke-pill">{p.future.badge}</span>
                <InfoClue
                  title={p.future.clue.title}
                  body={p.future.clue.body}
                  bullets={p.future.clue.bullets}
                  ariaLabel={`${dict.a11y.infoCluePrefix} ${p.future.name}`}
                  testId="pricing-future-clue"
                />
              </div>
              <h3 className="pricing-tier-name">{p.future.name}</h3>
            </div>

            <div className="pricing-price-row">
              <span className="pricing-amount pricing-amount--soon">{p.comingSoon}</span>
            </div>

            <p className="pricing-tagline">{p.future.tagline}</p>

            <ul className="pricing-list pricing-list--future">
              {p.future.highlights.map((line) => (
                <li key={line} className="pricing-list-item">
                  <span className="pricing-check" aria-hidden="true">
                    <Sparkles size={12} />
                  </span>
                  <span className="pricing-item-text pricing-item-text--dim">{line}</span>
                </li>
              ))}
            </ul>

            <div className="pricing-card-foot">
              <div className="pricing-soon-pill stroke-pill">{p.future.statusLabel}</div>

              <div className="pricing-honest-note pricing-footnote stroke-pill">
                <Sparkles size={15} aria-hidden="true" />
                <span>{p.future.footNote}</span>
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Voluntary Support Card (Lava.top + RollyPay Crypto) */}
      <div
        className="donate-banner donate-strip surface-card reveal-support"
        data-testid="donate-card"
      >
        <div className="donate-banner-inner">
          <div className="donate-copy-group">
            <div className="donate-heart-shell" aria-hidden="true">
              <Heart size={22} className="donate-heart-icon" />
            </div>
            <div className="donate-text-block">
              <div className="donate-title-row">
                <h3 className="donate-title">{p.donate.title}</h3>
                <span className="pricing-badge stroke-pill">{p.donate.badge}</span>
              </div>
              <p className="donate-desc">{p.donate.description}</p>
            </div>
          </div>

          {onOpenDonate ? (
            <button
              type="button"
              onClick={onOpenDonate}
              className="donate-cta-btn surface-pill stroke-pill stroke-pill--glass-cta"
              data-testid="site-donate-btn"
            >
              <Heart size={16} className="donate-cta-heart" aria-hidden="true" />
              <span>{p.donate.cta}</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <a
              href={IDEAL_DONATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="donate-cta-btn surface-pill stroke-pill stroke-pill--glass-cta"
              data-testid="site-donate-btn"
            >
              <Heart size={16} className="donate-cta-heart" aria-hidden="true" />
              <span>{p.donate.cta}</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </section>
  )
})
