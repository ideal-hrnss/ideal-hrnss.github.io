import { Fragment, memo, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CloudOff,
  Coins,
  CreditCard,
  Heart,
  Loader2,
  RotateCw,
  ShieldCheck,
  X
} from 'lucide-react'
import { IDEAL_DONATE_URL } from '../constants/links'
import type { CurrencyCode, SiteDictionary } from '../i18n/translations'
import type { SiteLang } from '../types/theme'
import {
  CRYPTO_DONATE_LIMITS,
  CRYPTO_PRESETS_RUB,
  CRYPTO_PRESETS_USD,
  requestCryptoDonationCheckout,
  sanitizeAmountInput,
  validateCryptoDonationAmount,
  type CryptoDonationErrorKind
} from '../utils/cryptoDonate'
import { buildLegalPath, type LegalSlug } from '../utils/legalRouting'
import { InfoClue } from './InfoClue'

type ModalPhase = 'closed' | 'entering' | 'open' | 'exiting'
export type DonateTabId = 'fiat' | 'crypto'

export interface SupportDonateModalProps {
  readonly open: boolean
  readonly lang: SiteLang
  readonly dict: SiteDictionary
  readonly basePath: string
  readonly onOpenLegal: (slug: LegalSlug) => void
  readonly onPrefetchLegal?: () => void
  readonly onClose: () => void
  readonly onNavigateCheckout?: (checkoutUrl: string) => void
  readonly ssrForceMount?: boolean
  readonly initialTab?: DonateTabId
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

function isTopOverlayBlockingEscape(): boolean {
  if (typeof document === 'undefined') return false
  const legalOpen = document.querySelector('[data-testid="legal-modal"]:not(.phase-exiting)')
  if (legalOpen) return true
  const clueOpen = document.querySelector('[data-testid="info-clue-card"]:not(.phase-exiting)')
  return Boolean(clueOpen)
}

function defaultNavigateCheckout(url: string): void {
  if (typeof window !== 'undefined') {
    window.location.assign(url)
  }
}

export const SupportDonateModal = memo(function SupportDonateModal({
  open,
  lang,
  dict,
  basePath,
  onOpenLegal,
  onPrefetchLegal,
  onClose,
  onNavigateCheckout = defaultNavigateCheckout,
  ssrForceMount = false,
  initialTab = 'fiat'
}: SupportDonateModalProps): React.JSX.Element | null {
  const defaultCurrency: CurrencyCode = lang === 'en' ? 'USD' : 'RUB'

  const [phase, setPhase] = useState<ModalPhase>(open ? 'open' : 'closed')
  const [activeTab, setActiveTab] = useState<DonateTabId>(initialTab)
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency)
  const [amountInput, setAmountInput] = useState<string>(
    CRYPTO_DONATE_LIMITS[defaultCurrency].defaultInput
  )
  const [busy, setBusy] = useState<boolean>(false)
  const [validationError, setValidationError] = useState<boolean>(false)
  const [apiErrorKind, setApiErrorKind] = useState<CryptoDonationErrorKind | null>(null)

  const modalRef = useRef<HTMLDivElement>(null)
  const firstTabRef = useRef<HTMLButtonElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const wasOpenRef = useRef<boolean>(false)
  const enterRafRef = useRef<number | null>(null)
  const exitTimerRef = useRef<number | null>(null)
  const activeAbortRef = useRef<AbortController | null>(null)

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

  const abortInFlight = useCallback(() => {
    if (activeAbortRef.current !== null) {
      activeAbortRef.current.abort()
      activeAbortRef.current = null
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    clearTimers()
    if (open) {
      if (!wasOpenRef.current) {
        if (document.activeElement instanceof HTMLElement) {
          restoreFocusRef.current = document.activeElement
        }
        onPrefetchLegal?.()
        const nextCurrency: CurrencyCode = lang === 'en' ? 'USD' : 'RUB'
        setActiveTab(initialTab)
        setCurrency(nextCurrency)
        setAmountInput(CRYPTO_DONATE_LIMITS[nextCurrency].defaultInput)
        setBusy(false)
        setValidationError(false)
        setApiErrorKind(null)
      }
      wasOpenRef.current = true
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
      wasOpenRef.current = false
      abortInFlight()
      setBusy(false)
      setPhase((current) => {
        if (current === 'closed') return 'closed'
        exitTimerRef.current = window.setTimeout(() => {
          setPhase('closed')
          exitTimerRef.current = null
          const prev = restoreFocusRef.current
          restoreFocusRef.current = null
          if (prev && document.contains(prev)) {
            prev.focus({ preventScroll: true })
          }
        }, 165)
        return 'exiting'
      })
    }
    return () => clearTimers()
  }, [open, lang, initialTab, onPrefetchLegal, clearTimers, abortInFlight])

  useEffect(() => {
    return () => {
      abortInFlight()
    }
  }, [abortInFlight])

  useEffect(() => {
    if (phase === 'open') {
      firstTabRef.current?.focus({ preventScroll: true })
    }
  }, [phase])

  useEffect(() => {
    if ((phase !== 'entering' && phase !== 'open') || typeof window === 'undefined') {
      return
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (isTopOverlayBlockingEscape()) {
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key === 'Tab') {
        const container = modalRef.current
        if (!container) return
        const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null || el.getClientRects().length > 0
        )
        if (nodes.length === 0) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (!first || !last) return
        const active = document.activeElement
        if (e.shiftKey) {
          if (active === first || !container.contains(active)) {
            e.preventDefault()
            last.focus({ preventScroll: true })
          }
        } else if (active === last || !container.contains(active)) {
          e.preventDefault()
          first.focus({ preventScroll: true })
        }
      }
    }

    const onPageShow = (e: PageTransitionEvent): void => {
      if (e.persisted) {
        setBusy(false)
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [phase, onClose])

  const handleSelectCurrency = useCallback((nextCurrency: CurrencyCode) => {
    setCurrency((prev) => {
      if (prev === nextCurrency) return prev
      setAmountInput(CRYPTO_DONATE_LIMITS[nextCurrency].defaultInput)
      setValidationError(false)
      setApiErrorKind(null)
      return nextCurrency
    })
  }, [])

  const handleRefundClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return
      }
      e.preventDefault()
      onOpenLegal('refund')
    },
    [onOpenLegal]
  )

  const handleSubmitCrypto = useCallback(async () => {
    if (busy) return
    const check = validateCryptoDonationAmount(amountInput, currency)
    if (!check.ok) {
      setValidationError(true)
      setApiErrorKind(null)
      return
    }

    setValidationError(false)
    setApiErrorKind(null)
    setBusy(true)

    abortInFlight()
    const reqAbort = new AbortController()
    activeAbortRef.current = reqAbort

    const result = await requestCryptoDonationCheckout(
      {
        amount: check.amount,
        currency,
        lang
      },
      {
        signal: reqAbort.signal
      }
    )

    if (activeAbortRef.current === reqAbort) {
      activeAbortRef.current = null
    }
    if (reqAbort.signal.aborted && !open) {
      setBusy(false)
      return
    }

    if (!result.ok) {
      setBusy(false)
      setApiErrorKind(result.kind)
      return
    }

    setBusy(false)
    onNavigateCheckout(result.checkoutUrl)
  }, [amountInput, busy, currency, lang, open, abortInFlight, onNavigateCheckout])

  if (!ssrForceMount && (phase === 'closed' || typeof document === 'undefined')) {
    return null
  }

  const d = dict.donateModal
  const presets = currency === 'USD' ? CRYPTO_PRESETS_USD : CRYPTO_PRESETS_RUB
  const currentCheck = validateCryptoDonationAmount(amountInput, currency)
  const rangeHint = currency === 'USD' ? d.rangeHintUsd : d.rangeHintRub
  const invalidHint = currency === 'USD' ? d.invalidAmountUsd : d.invalidAmountRub
  const refundHref = `${buildLegalPath(basePath, 'refund').replace(/\/+$/, '')}/`
  const apiErrorMessage = apiErrorKind === 'timeout' ? d.apiTimeoutText : d.apiErrorText

  const modalContent = (
    <Fragment>
      <div
        className={`support-donate-scrim phase-${phase}`}
        role="presentation"
        aria-hidden="true"
        onClick={phase === 'exiting' ? undefined : onClose}
        data-testid="support-donate-scrim"
      />
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-donate-title"
        className={`support-donate-modal donate-modal-card phase-${phase}`}
        data-testid="support-donate-modal"
        data-phase={phase}
        data-active-tab={activeTab}
        data-currency={currency}
      >
        <div className="support-donate-head">
          <div className="support-donate-brand">
            <span className="support-donate-heart-badge" aria-hidden="true">
              <Heart size={15} strokeWidth={2.2} />
            </span>
            <h2 id="support-donate-title" className="support-donate-title">
              {d.title}
            </h2>
            <InfoClue
              title={d.clue.title}
              body={d.clue.body}
              bullets={d.clue.bullets}
              ariaLabel={`${dict.a11y.infoCluePrefix} ${d.title}`}
              testId="donate-modal-clue"
            />
          </div>

          <button
            type="button"
            className="support-donate-close-btn stroke-pill"
            onClick={onClose}
            aria-label={d.closeLabel}
            data-testid="support-donate-close-btn"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="support-donate-tabs" role="tablist" aria-label={d.tabsLabel}>
          <button
            ref={firstTabRef}
            type="button"
            role="tab"
            id="donate-tab-btn-fiat"
            aria-selected={activeTab === 'fiat'}
            aria-controls="donate-tabpanel-fiat"
            className={`support-donate-tab stroke-pill ${activeTab === 'fiat' ? 'is-active stroke-pill--active' : ''}`}
            onClick={() => {
              setActiveTab('fiat')
              setValidationError(false)
              setApiErrorKind(null)
            }}
            data-testid="donate-tab-fiat"
          >
            <span className="support-donate-tab-top">
              <CreditCard size={15} aria-hidden="true" />
              <span className="support-donate-tab-title">{d.fiatTabTitle}</span>
            </span>
            <span className="support-donate-tab-sub">{d.fiatTabSub}</span>
          </button>

          <button
            type="button"
            role="tab"
            id="donate-tab-btn-crypto"
            aria-selected={activeTab === 'crypto'}
            aria-controls="donate-tabpanel-crypto"
            className={`support-donate-tab stroke-pill ${activeTab === 'crypto' ? 'is-active stroke-pill--active' : ''}`}
            onClick={() => {
              setActiveTab('crypto')
              setValidationError(false)
              setApiErrorKind(null)
            }}
            data-testid="donate-tab-crypto"
          >
            <span className="support-donate-tab-top">
              <Coins size={15} aria-hidden="true" />
              <span className="support-donate-tab-title">{d.cryptoTabTitle}</span>
            </span>
            <span className="support-donate-tab-sub">{d.cryptoTabSub}</span>
          </button>
        </div>

        {activeTab === 'fiat' ? (
          <div
            id="donate-tabpanel-fiat"
            role="tabpanel"
            aria-labelledby="donate-tab-btn-fiat"
            className="support-donate-panel"
            data-testid="donate-panel-fiat"
          >
            <p className="support-donate-note">{d.fiatNote}</p>

            <div className="support-donate-legal" data-testid="donate-legal-disclaimer">
              <ShieldCheck size={15} className="support-donate-legal-icon" aria-hidden="true" />
              <span>
                {d.legalDisclaimer}{' '}
                <a
                  href={refundHref}
                  className="support-donate-legal-link"
                  onClick={handleRefundClick}
                  onPointerEnter={onPrefetchLegal}
                  onFocus={onPrefetchLegal}
                  data-testid="donate-refund-policy-link"
                >
                  {d.refundPolicyLink}
                </a>
              </span>
            </div>

            <a
              href={IDEAL_DONATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="support-donate-primary-cta"
              data-testid="donate-fiat-cta"
            >
              <Heart size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>{d.fiatCta}</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        ) : (
          <div
            id="donate-tabpanel-crypto"
            role="tabpanel"
            aria-labelledby="donate-tab-btn-crypto"
            className="support-donate-panel"
            data-testid="donate-panel-crypto"
          >
            <div
              className="support-donate-currency-bar"
              role="group"
              aria-label={d.currencySwitchLabel}
            >
              <button
                type="button"
                className={`support-donate-curr-btn ${currency === 'RUB' ? 'is-active stroke-pill--active' : ''}`}
                aria-pressed={currency === 'RUB'}
                disabled={busy}
                onClick={() => handleSelectCurrency('RUB')}
                data-testid="donate-currency-rub"
              >
                ₽ RUB
              </button>
              <button
                type="button"
                className={`support-donate-curr-btn ${currency === 'USD' ? 'is-active stroke-pill--active' : ''}`}
                aria-pressed={currency === 'USD'}
                disabled={busy}
                onClick={() => handleSelectCurrency('USD')}
                data-testid="donate-currency-usd"
              >
                $ USD
              </button>
            </div>

            <div className="support-donate-presets" role="group" aria-label={d.presetsLabel}>
              {presets.map((val, idx) => {
                const isPresetActive = currentCheck.ok && currentCheck.amount === val
                return (
                  <button
                    key={val}
                    type="button"
                    disabled={busy}
                    className={`support-donate-preset-btn stroke-pill ${isPresetActive ? 'is-active stroke-pill--active' : ''}`}
                    onClick={() => {
                      setAmountInput(String(val))
                      setValidationError(false)
                      setApiErrorKind(null)
                    }}
                    data-testid={`donate-crypto-preset-${String(idx)}`}
                  >
                    {currency === 'USD' ? `$${String(val)}` : `${String(val)} ₽`}
                  </button>
                )
              })}
            </div>

            <div
              className={`support-donate-amount-row ${validationError ? 'is-invalid' : ''}`}
            >
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
                className="support-donate-amount-input"
                placeholder={d.customPlaceholder}
                aria-label={d.amountLabel}
                aria-invalid={validationError}
                aria-describedby="donate-crypto-feedback-msg"
                value={amountInput}
                onChange={(e) => {
                  const cleaned = sanitizeAmountInput(e.target.value)
                  setAmountInput(cleaned)
                  if (validationError) setValidationError(false)
                  if (apiErrorKind !== null) setApiErrorKind(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleSubmitCrypto()
                  }
                }}
                data-testid="donate-crypto-amount-input"
              />
              <span className="support-donate-currency-tag" aria-hidden="true">
                {currency === 'USD' ? 'USD · $' : 'RUB · ₽'}
              </span>
            </div>

            <div
              id="donate-crypto-feedback-msg"
              role={validationError ? 'alert' : undefined}
              className={`support-donate-feedback ${validationError ? 'is-error' : ''}`}
              data-testid={
                validationError ? 'donate-crypto-validation-error' : 'donate-crypto-hint'
              }
            >
              <span
                className="support-donate-feedback-layer support-donate-feedback-layer--hint"
                aria-hidden={validationError ? 'true' : undefined}
              >
                {rangeHint}
              </span>
              {validationError ? (
                <span className="support-donate-feedback-layer support-donate-feedback-layer--error">
                  <AlertCircle
                    size={14}
                    className="support-donate-feedback-icon"
                    aria-hidden="true"
                  />
                  <span>{invalidHint}</span>
                </span>
              ) : null}
            </div>

            <div className="support-donate-legal" data-testid="donate-legal-disclaimer">
              <ShieldCheck size={15} className="support-donate-legal-icon" aria-hidden="true" />
              <span>
                {d.legalDisclaimer}{' '}
                <a
                  href={refundHref}
                  className="support-donate-legal-link"
                  onClick={handleRefundClick}
                  onPointerEnter={onPrefetchLegal}
                  onFocus={onPrefetchLegal}
                  data-testid="donate-refund-policy-link"
                >
                  {d.refundPolicyLink}
                </a>
              </span>
            </div>

            <button
              type="button"
              className="support-donate-primary-cta"
              disabled={busy}
              onClick={() => {
                void handleSubmitCrypto()
              }}
              data-testid="donate-crypto-submit-btn"
            >
              {busy ? (
                <Fragment>
                  <Loader2 size={16} className="support-donate-spinner" aria-hidden="true" />
                  <span>{d.cryptoCreating}</span>
                </Fragment>
              ) : (
                <Fragment>
                  <Coins size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>{d.cryptoCta}</span>
                  <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
                </Fragment>
              )}
            </button>

            {apiErrorKind !== null ? (
              <div
                className="support-donate-api-error"
                role="alert"
                data-testid="donate-crypto-api-error"
                data-error-kind={apiErrorKind}
              >
                <div className="support-donate-api-error-top">
                  <CloudOff size={15} className="support-donate-api-error-icon" aria-hidden="true" />
                  <span>{apiErrorMessage}</span>
                </div>
                <div className="support-donate-api-error-actions">
                  <button
                    type="button"
                    className="support-donate-retry-btn stroke-pill"
                    disabled={busy}
                    onClick={() => {
                      void handleSubmitCrypto()
                    }}
                    data-testid="donate-crypto-retry-btn"
                  >
                    <RotateCw size={14} aria-hidden="true" />
                    <span>{d.retryCta}</span>
                  </button>
                  <a
                    href={IDEAL_DONATE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="support-donate-fallback-btn stroke-pill stroke-pill--active"
                    data-testid="donate-fallback-fiat-btn"
                  >
                    <span>{d.fallbackFiatCta}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Fragment>
  )

  if (ssrForceMount || typeof document === 'undefined') {
    return modalContent
  }

  return createPortal(modalContent, document.body)
})
