import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { PaymentReturnBanner } from '../components/PaymentReturnBanner'
import { IDEAL_SUPPORT_EMAIL, IDEAL_TELEGRAM_URL } from '../constants/links'
import { TRANSLATIONS } from '../i18n/translations'
import {
  buildCleanUrlWithoutPayment,
  buildSearchWithoutPayment,
  clearPaymentParamFromHistory,
  parsePaymentReturnSearch
} from '../utils/paymentReturn'

const CYRILLIC_RE = /[А-Яа-яЁё]/

describe('S4-A paymentReturn URL whitelist parser & history cleanup', () => {
  it('accepts strictly "success" and "cancel" query values', () => {
    expect(parsePaymentReturnSearch('?payment=success')).toBe('success')
    expect(parsePaymentReturnSearch('payment=success')).toBe('success')
    expect(parsePaymentReturnSearch('?ref=app&payment=success&lang=ru')).toBe('success')
    expect(parsePaymentReturnSearch('?payment=cancel')).toBe('cancel')
    expect(parsePaymentReturnSearch('?utm_source=checkout&payment=cancel')).toBe('cancel')
  })

  it('strictly rejects empty, uppercase, duplicate, unknown, and XSS payloads', () => {
    const maliciousOrInvalid = [
      '',
      '?',
      '?foo=bar',
      '?payment=',
      '?payment=true',
      '?payment=1',
      '?payment=ok',
      '?payment=SUCCESS',
      '?payment=CANCEL',
      '?payment=success%20',
      '?payment=%20cancel',
      '?payment=success&payment=cancel',
      '?payment=success&payment=<script>alert(1)</script>',
      '?payment=%3Cscript%3Ealert(1)%3C%2Fscript%3E',
      '?payment=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E',
      '?payment=javascript%3Aalert(1)',
      '?payment="><svg/onload=alert(1)>'
    ]

    for (const query of maliciousOrInvalid) {
      expect(parsePaymentReturnSearch(query), `must reject query: ${query}`).toBeNull()
    }
  })

  it('strips only the payment parameter while preserving safe query parameters and #hash', () => {
    expect(buildSearchWithoutPayment('?payment=success')).toBe('')
    expect(buildSearchWithoutPayment('?payment=cancel')).toBe('')
    expect(buildSearchWithoutPayment('')).toBe('')
    expect(buildSearchWithoutPayment('?ref=desktop&payment=success')).toBe('?ref=desktop')
    expect(buildSearchWithoutPayment('?a=1&payment=cancel&b=2')).toBe('?a=1&b=2')
    expect(buildSearchWithoutPayment('?ref=desktop')).toBe('?ref=desktop')

    expect(
      buildCleanUrlWithoutPayment({
        pathname: '/',
        search: '?payment=success',
        hash: ''
      })
    ).toBe('/')

    expect(
      buildCleanUrlWithoutPayment({
        pathname: '/',
        search: '?payment=cancel',
        hash: '#pricing'
      })
    ).toBe('/#pricing')

    expect(
      buildCleanUrlWithoutPayment({
        pathname: '/IDEal-site/',
        search: '?ref=app&payment=success',
        hash: '#features'
      })
    ).toBe('/IDEal-site/?ref=app#features')
  })

  it('calls window.history.replaceState cleanly without reloading and ignores URLs without payment param', () => {
    const replaceSpy = vi.fn()
    const stateObj = { from: 'checkout' }

    const changed = clearPaymentParamFromHistory({
      location: {
        pathname: '/',
        search: '?ref=app&payment=success',
        hash: '#pricing'
      },
      history: {
        state: stateObj,
        replaceState: replaceSpy
      }
    })

    expect(changed).toBe(true)
    expect(replaceSpy).toHaveBeenCalledTimes(1)
    expect(replaceSpy).toHaveBeenCalledWith(stateObj, '', '/?ref=app#pricing')

    const unchanged = clearPaymentParamFromHistory({
      location: {
        pathname: '/',
        search: '?ref=app',
        hash: '#pricing'
      },
      history: {
        state: stateObj,
        replaceState: replaceSpy
      }
    })

    expect(unchanged).toBe(false)
    expect(replaceSpy).toHaveBeenCalledTimes(1)
  })
})

describe('S4-A PaymentReturnBanner SSR & security invariants', () => {
  it('renders nothing when status is null', () => {
    const noop = (): void => {}
    const html = renderToStaticMarkup(
      <PaymentReturnBanner status={null} dict={TRANSLATIONS.ru} onDismiss={noop} />
    )
    expect(html).toBe('')
  })

  it('renders complete RU and EN copy for payment=success and payment=cancel with 0 Cyrillic in EN', () => {
    const noop = (): void => {}

    const ruSuccess = renderToStaticMarkup(
      <PaymentReturnBanner status="success" dict={TRANSLATIONS.ru} onDismiss={noop} />
    )
    expect(ruSuccess).toContain('data-testid="payment-return-banner"')
    expect(ruSuccess).toContain('data-payment-status="success"')
    expect(ruSuccess).toContain('Оплата принята · Вернитесь в приложение IDEal')
    expect(ruSuccess).toContain('IDEal in deal')
    expect(ruSuccess).toContain('Понятно')
    expect(ruSuccess).toContain(`href="${IDEAL_TELEGRAM_URL}"`)
    expect(ruSuccess).toContain('rel="noopener noreferrer"')
    expect(ruSuccess).toContain(`href="mailto:${IDEAL_SUPPORT_EMAIL}"`)

    const enSuccess = renderToStaticMarkup(
      <PaymentReturnBanner status="success" dict={TRANSLATIONS.en} onDismiss={noop} />
    )
    expect(enSuccess).toContain('data-payment-status="success"')
    expect(enSuccess).toContain('Payment received · Return to the IDEal app')
    expect(enSuccess).toContain('IDEal in deal')
    expect(enSuccess).toContain('Got it')
    expect(enSuccess).not.toMatch(CYRILLIC_RE)

    const ruCancel = renderToStaticMarkup(
      <PaymentReturnBanner status="cancel" dict={TRANSLATIONS.ru} onDismiss={noop} />
    )
    expect(ruCancel).toContain('data-payment-status="cancel"')
    expect(ruCancel).toContain('Оплата отменена · Списание не производилось')
    expect(ruCancel).toContain('СБП')
    expect(ruCancel).toContain('Поддержать IDEal')

    const enCancel = renderToStaticMarkup(
      <PaymentReturnBanner status="cancel" dict={TRANSLATIONS.en} onDismiss={noop} />
    )
    expect(enCancel).toContain('data-payment-status="cancel"')
    expect(enCancel).toContain('Payment canceled · You were not charged')
    expect(enCancel).toContain('SBP')
    expect(enCancel).toContain('Support IDEal')
    expect(enCancel).not.toMatch(CYRILLIC_RE)
  })

  it('contains 0 type assertions (" as " except "as const") and 0 dangerouslySetInnerHTML', () => {
    for (const relPath of [
      'src/utils/paymentReturn.ts',
      'src/components/PaymentReturnBanner.tsx',
      'src/App.tsx'
    ] as const) {
      const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8')
      expect(src).not.toContain('dangerouslySetInnerHTML')
      const stripped = src.replace(/\bas const\b/g, '')
      expect(stripped).not.toMatch(/\bas\s+[A-Z]/)
    }
  })
})
