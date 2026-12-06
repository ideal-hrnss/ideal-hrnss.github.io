import { Fragment, memo, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, CheckCircle2, Mail, Monitor, RotateCcw, X } from 'lucide-react'
import { IDEAL_SUPPORT_EMAIL, IDEAL_TELEGRAM_URL } from '../constants/links'
import type { SiteDictionary } from '../i18n/translations'
import type { PaymentReturnStatus } from '../utils/paymentReturn'

type BannerPhase = 'closed' | 'entering' | 'open' | 'exiting'

export interface PaymentReturnBannerProps {
  readonly status: PaymentReturnStatus | null
  readonly dict: SiteDictionary
  readonly onDismiss: () => void
}

export const PaymentReturnBanner = memo(function PaymentReturnBanner({
  status,
  dict,
  onDismiss
}: PaymentReturnBannerProps): React.JSX.Element | null {
  const [renderedStatus, setRenderedStatus] = useState<PaymentReturnStatus | null>(status)
  const [phase, setPhase] = useState<BannerPhase>(status !== null ? 'open' : 'closed')
  const bannerRef = useRef<HTMLElement>(null)
  const enterRafRef = useRef<number | null>(null)
  const exitTimerRef = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (enterRafRef.current !== null) {
      window.cancelAnimationFrame(enterRafRef.current)
      enterRafRef.current = null
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current)
      exitTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    clearTimers()
    if (status !== null) {
      setRenderedStatus(status)
      setPhase((current) => {
        if (current === 'open') return 'open'
        if (typeof document !== 'undefined' && document.hidden) {
          return 'open'
        }
        enterRafRef.current = window.requestAnimationFrame(() => {
          setPhase('open')
          enterRafRef.current = null
        })
        return 'entering'
      })
    } else {
      setPhase((current) => {
        if (current === 'closed') return 'closed'
        exitTimerRef.current = window.setTimeout(() => {
          setPhase('closed')
          setRenderedStatus(null)
          exitTimerRef.current = null
        }, 170)
        return 'exiting'
      })
    }
    return () => clearTimers()
  }, [status, clearTimers])

  useEffect(() => {
    if ((phase !== 'entering' && phase !== 'open') || typeof window === 'undefined') {
      return
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      if (
        typeof document !== 'undefined' &&
        document.querySelector(
          '[data-testid="legal-modal"], [data-testid="style-popover"], [data-testid="support-donate-modal"]'
        )
      ) {
        return
      }
      e.preventDefault()
      onDismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, onDismiss])

  useEffect(() => {
    if (phase === 'open') {
      bannerRef.current?.focus({ preventScroll: true })
    }
  }, [phase])

  if (phase === 'closed' || renderedStatus === null) {
    return null
  }

  const t = dict.paymentReturn
  const copy = renderedStatus === 'success' ? t.success : t.cancel
  const isSuccess = renderedStatus === 'success'

  return (
    <Fragment>
      <div
        className={`payment-return-scrim phase-${phase}`}
        role="presentation"
        onClick={onDismiss}
        data-testid="payment-return-scrim"
      />
      <section
        ref={bannerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-label={t.regionLabel}
        aria-labelledby="payment-return-title"
        aria-describedby="payment-return-desc"
        className={`payment-return-banner payment-return-card payment-return-banner--${renderedStatus} phase-${phase}`}
        data-testid="payment-return-banner"
        data-payment-status={renderedStatus}
        data-phase={phase}
      >
        <div className="payment-return-head">
          <span
            className={`payment-return-status-chip stroke-pill ${isSuccess ? 'stroke-pill--active' : ''} payment-return-status-chip--${renderedStatus}`}
            data-testid="payment-return-badge"
          >
            {isSuccess ? (
              <CheckCircle2 size={15} className="payment-return-status-icon" aria-hidden="true" />
            ) : (
              <RotateCcw size={15} className="payment-return-status-icon" aria-hidden="true" />
            )}
            <span>{copy.badge}</span>
          </span>

          <button
            type="button"
            className="payment-return-close-btn stroke-pill"
            onClick={onDismiss}
            aria-label={t.closeLabel}
            data-testid="payment-return-close"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="payment-return-body">
          <h2
            id="payment-return-title"
            className="payment-return-title"
            data-testid="payment-return-title"
          >
            {copy.title}
          </h2>
          <p
            id="payment-return-desc"
            className="payment-return-desc"
            data-testid="payment-return-desc"
          >
            {copy.body}
          </p>
          <div className="payment-return-step-box stroke-pill" data-testid="payment-return-step">
            <Monitor size={15} className="payment-return-step-icon" aria-hidden="true" />
            <span>{copy.stepHint}</span>
          </div>
        </div>

        <div className="payment-return-footer">
          <div className="payment-return-links">
            <a
              href={IDEAL_TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="payment-return-link-chip stroke-pill"
              data-testid="payment-return-telegram"
            >
              <span>{t.telegramLabel}</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            <a
              href={`mailto:${IDEAL_SUPPORT_EMAIL}`}
              className="payment-return-link-chip stroke-pill"
              data-testid="payment-return-email"
            >
              <Mail size={13} aria-hidden="true" />
              <span>{t.emailLabel}</span>
            </a>
          </div>

          <button
            type="button"
            className="payment-return-primary-btn"
            onClick={onDismiss}
            data-testid="payment-return-dismiss"
          >
            {t.dismissCta}
          </button>
        </div>
      </section>
    </Fragment>
  )
})
