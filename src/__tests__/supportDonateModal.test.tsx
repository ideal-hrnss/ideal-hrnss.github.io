import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SupportDonateModal } from '../components/SupportDonateModal'
import { IDEAL_DONATE_URL, IDEAL_LICENSE_API_URL } from '../constants/links'
import { TRANSLATIONS } from '../i18n/translations'
import {
  CRYPTO_DONATE_TIMEOUT_MS,
  CRYPTO_PRESETS_RUB,
  CRYPTO_PRESETS_USD,
  extractCheckoutUrlFromPayload,
  isTrustedCheckoutUrl,
  requestCryptoDonationCheckout,
  sanitizeAmountInput,
  validateCryptoDonationAmount
} from '../utils/cryptoDonate'

const CYRILLIC_RE = /[А-Яа-яЁё]/

describe('S4-B cryptoDonate validation & checkout URL whitelist', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('validates boundary RUB (100..500000) and USD ($1..$5000) amounts and rejects 0, negatives, NaN, out-of-range, and malformed strings', () => {
    expect(CRYPTO_PRESETS_RUB).toEqual([200, 500, 1000, 2500])
    expect(CRYPTO_PRESETS_USD).toEqual([2, 5, 10, 25])

    // Valid RUB
    expect(validateCryptoDonationAmount('100', 'RUB')).toEqual({ ok: true, amount: 100 })
    expect(validateCryptoDonationAmount('500', 'RUB')).toEqual({ ok: true, amount: 500 })
    expect(validateCryptoDonationAmount('2500,50', 'RUB')).toEqual({ ok: true, amount: 2500.5 })
    expect(validateCryptoDonationAmount('500 000', 'RUB')).toEqual({ ok: true, amount: 500000 })

    // Invalid RUB
    expect(validateCryptoDonationAmount('', 'RUB')).toEqual({ ok: false, reason: 'empty' })
    expect(validateCryptoDonationAmount('   ', 'RUB')).toEqual({ ok: false, reason: 'empty' })
    for (const invalidRub of [
      '0',
      '-5',
      '10',
      '50',
      '99.99',
      '500000.01',
      '999999',
      'NaN',
      'Infinity',
      '1e5',
      '0x100',
      '100.123',
      'abc'
    ]) {
      expect(
        validateCryptoDonationAmount(invalidRub, 'RUB'),
        `RUB should reject "${invalidRub}"`
      ).toEqual({
        ok: false,
        reason: 'out_of_range'
      })
    }

    // Valid USD
    expect(validateCryptoDonationAmount('1', 'USD')).toEqual({ ok: true, amount: 1 })
    expect(validateCryptoDonationAmount('5', 'USD')).toEqual({ ok: true, amount: 5 })
    expect(validateCryptoDonationAmount('19.99', 'USD')).toEqual({ ok: true, amount: 19.99 })
    expect(validateCryptoDonationAmount('5000', 'USD')).toEqual({ ok: true, amount: 5000 })

    // Invalid USD
    for (const invalidUsd of ['0', '-5', '0.5', '0.99', '5000.01', '999999', 'NaN']) {
      expect(
        validateCryptoDonationAmount(invalidUsd, 'USD'),
        `USD should reject "${invalidUsd}"`
      ).toEqual({
        ok: false,
        reason: 'out_of_range'
      })
    }

    expect(sanitizeAmountInput('$1,250.50₽abc')).toBe('1,250.50')
  })

  it('allows strictly https:// trusted payment gateways and blocks javascript:, http:, data:, credentials, and unknown origins', () => {
    expect(isTrustedCheckoutUrl('https://pay.rollypay.io/pay/tok_123')).toBe(true)
    expect(isTrustedCheckoutUrl('https://rollypay.io/checkout/abc')).toBe(true)
    expect(isTrustedCheckoutUrl('https://app.lava.top/1163689281?tabId=donate')).toBe(true)

    const untrusted = [
      '',
      '   ',
      null,
      undefined,
      123,
      'javascript:alert(1)',
      'JAVASCRIPT:alert(document.domain)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'http://pay.rollypay.io/pay/tok_123',
      'http://evil.example/pay',
      'https://evil.example/pay',
      'https://rollypay.io.evil.example/pay',
      'https://evilrollypay.io/pay',
      'https://user:pass@pay.rollypay.io/pay/tok_123',
      'https://pay.rollypay.io/pay/tok 123'
    ]
    for (const bad of untrusted) {
      expect(isTrustedCheckoutUrl(bad), `must reject checkout URL: ${String(bad)}`).toBe(false)
    }

    expect(
      extractCheckoutUrlFromPayload({
        ok: true,
        checkoutUrl: 'https://pay.rollypay.io/pay/order_1'
      })
    ).toBe('https://pay.rollypay.io/pay/order_1')

    expect(
      extractCheckoutUrlFromPayload({
        ok: true,
        paymentUrl: 'https://pay.rollypay.io/pay/order_2'
      })
    ).toBe('https://pay.rollypay.io/pay/order_2')

    expect(
      extractCheckoutUrlFromPayload({
        ok: false,
        checkoutUrl: 'https://pay.rollypay.io/pay/order_3'
      })
    ).toBeNull()

    expect(
      extractCheckoutUrlFromPayload({
        ok: true,
        checkoutUrl: 'javascript:alert(1)'
      })
    ).toBeNull()
  })

  it('sends POST /v1/donate/crypto with { amount, currency, lang } and resolves trusted checkoutUrl on 200 OK', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          paymentId: 'rp_test_1',
          checkoutUrl: 'https://pay.rollypay.io/pay/live_session_42'
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await requestCryptoDonationCheckout(
      { amount: 1000, currency: 'RUB', lang: 'ru' },
      { fetchImpl: fetchMock }
    )

    expect(res).toEqual({
      ok: true,
      checkoutUrl: 'https://pay.rollypay.io/pay/live_session_42'
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const callArgs = fetchMock.mock.calls[0]
    expect(callArgs?.[0]).toBe(`${IDEAL_LICENSE_API_URL}/v1/donate/crypto`)
    expect(callArgs?.[1]?.method).toBe('POST')
    expect(JSON.parse(String(callArgs?.[1]?.body))).toEqual({
      amount: 1000,
      currency: 'RUB',
      lang: 'ru'
    })
  })

  it('handles malicious checkoutUrl, HTTP 503/502, network failure, and 10,000ms AbortController timeout cleanly with 0 unhandled rejections', async () => {
    // 1. Malicious javascript: URL in 200 OK
    const evilUrlFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, checkoutUrl: 'javascript:alert(1)' }), {
        status: 200
      })
    )
    const evilRes = await requestCryptoDonationCheckout(
      { amount: 5, currency: 'USD', lang: 'en' },
      { fetchImpl: evilUrlFetch }
    )
    expect(evilRes).toEqual({ ok: false, kind: 'untrusted_url' })

    // 2. HTTP 503 Service Unavailable
    const http503Fetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'crypto_unavailable' }), { status: 503 })
    )
    const err503 = await requestCryptoDonationCheckout(
      { amount: 500, currency: 'RUB', lang: 'ru' },
      { fetchImpl: http503Fetch }
    )
    expect(err503).toEqual({ ok: false, kind: 'http_error', statusCode: 503 })

    // 3. Offline / network rejection
    const offlineFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError('Failed to fetch'))
    const offlineRes = await requestCryptoDonationCheckout(
      { amount: 500, currency: 'RUB', lang: 'ru' },
      { fetchImpl: offlineFetch }
    )
    expect(offlineRes).toEqual({ ok: false, kind: 'network' })

    // 4. 10,000ms AbortController timeout
    vi.useFakeTimers()
    const hangingFetch = vi.fn<typeof fetch>().mockImplementation((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'))
        })
      })
    })

    const pendingPromise = requestCryptoDonationCheckout(
      { amount: 10, currency: 'USD', lang: 'en' },
      { fetchImpl: hangingFetch }
    )
    await vi.advanceTimersByTimeAsync(CRYPTO_DONATE_TIMEOUT_MS)
    const timeoutRes = await pendingPromise
    expect(timeoutRes).toEqual({ ok: false, kind: 'timeout' })
  })
})

describe('S4-B SupportDonateModal SSR, CSP whitelist & code invariants', () => {
  it('renders Fiat (Lava.top) and Crypto (RollyPay) tabs in RU and EN with legal /refund/ disclaimer and 0 Cyrillic in EN', () => {
    const noop = (): void => {}

    const closedHtml = renderToStaticMarkup(
      <SupportDonateModal
        open={false}
        lang="ru"
        dict={TRANSLATIONS.ru}
        basePath="/"
        onOpenLegal={noop}
        onClose={noop}
      />
    )
    expect(closedHtml).toBe('')

    const ruFiat = renderToStaticMarkup(
      <SupportDonateModal
        open={true}
        ssrForceMount={true}
        initialTab="fiat"
        lang="ru"
        dict={TRANSLATIONS.ru}
        basePath="/"
        onOpenLegal={noop}
        onClose={noop}
      />
    )
    expect(ruFiat).toContain('data-testid="support-donate-modal"')
    expect(ruFiat).toContain('data-testid="support-donate-scrim"')
    expect(ruFiat).toContain('Карты / СБП')
    expect(ruFiat).toContain('Криптовалюта')
    expect(ruFiat).toContain(`href="${IDEAL_DONATE_URL}"`)
    expect(ruFiat).toContain('rel="noopener noreferrer"')
    expect(ruFiat).toContain('href="/refund/"')
    expect(ruFiat).toContain('IDEal in deal')

    const ruCrypto = renderToStaticMarkup(
      <SupportDonateModal
        open={true}
        ssrForceMount={true}
        initialTab="crypto"
        lang="ru"
        dict={TRANSLATIONS.ru}
        basePath="/"
        onOpenLegal={noop}
        onClose={noop}
      />
    )
    expect(ruCrypto).toContain('data-testid="donate-panel-crypto"')
    expect(ruCrypto).toContain('200 ₽')
    expect(ruCrypto).toContain('500 ₽')
    expect(ruCrypto).toContain('1000 ₽')
    expect(ruCrypto).toContain('2500 ₽')
    expect(ruCrypto).toContain('RollyPay')

    const enCrypto = renderToStaticMarkup(
      <SupportDonateModal
        open={true}
        ssrForceMount={true}
        initialTab="crypto"
        lang="en"
        dict={TRANSLATIONS.en}
        basePath="/"
        onOpenLegal={noop}
        onClose={noop}
      />
    )
    expect(enCrypto).toContain('$2')
    expect(enCrypto).toContain('$5')
    expect(enCrypto).toContain('$10')
    expect(enCrypto).toContain('$25')
    expect(enCrypto).toContain('Refund Policy')
    expect(enCrypto).not.toMatch(CYRILLIC_RE)
  })

  it('whitelists IDEAL_LICENSE_API_URL in index.html and scripts/prerender-legal.mjs CSP connect-src and uses 0 type assertions', () => {
    expect(IDEAL_LICENSE_API_URL).toBe(
      'https://d5dics8vbaeta99ssvac.laqt4bj7.apigw.yandexcloud.net'
    )

    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
    const cspMatch = indexHtml.match(
      /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i
    )
    expect(cspMatch?.[1]).toContain(`connect-src 'self'`)
    expect(cspMatch?.[1]).toContain(IDEAL_LICENSE_API_URL)

    const prerenderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'scripts/prerender-legal.mjs'),
      'utf8'
    )
    expect(prerenderSrc).toContain(IDEAL_LICENSE_API_URL)

    for (const relPath of [
      'src/constants/links.ts',
      'src/utils/cryptoDonate.ts',
      'src/components/SupportDonateModal.tsx',
      'src/components/PricingSection.tsx',
      'src/components/SiteFooter.tsx',
      'src/components/LegalDocumentModal.tsx',
      'src/components/PaymentReturnBanner.tsx',
      'src/App.tsx'
    ] as const) {
      const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8')
      expect(src).not.toContain('dangerouslySetInnerHTML')
      const stripped = src.replace(/\bas const\b/g, '')
      expect(stripped, `${relPath} must have 0 type assertions`).not.toMatch(/\bas\s+[A-Za-z]/)
    }
  })

  it('D04: enforces airy IDEal 1.7 stroke-pill & Snell meniscus optics across PricingSection, donate-strip, modals, and SiteFooter', () => {
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )
    const stage2Css = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/stage2.css'), 'utf8')
    const pricingTsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PricingSection.tsx'),
      'utf8'
    )

    expect(pricingTsx).toContain('donate-strip')
    expect(pricingTsx).toContain('pricing-footnote')
    expect(pricingTsx).toContain('stroke-pill--glass-cta')

    expect(surfacesCss).toContain('color-mix(in srgb, var(--accent) 52%, var(--rim-glass))')
    expect(surfacesCss).toContain('inset 0 0 24px color-mix(in srgb, var(--accent) 10%, transparent)')
    expect(surfacesCss).toContain('.payment-return-banner::after')
    expect(stage2Css).toContain('backdrop-filter: blur(18px) saturate(175%);')
    expect(stage2Css).toContain('.pricing-card--featured::after')
    expect(stage2Css).toContain('.donate-strip::after')
    expect(stage2Css).toContain('.footer-operator-card')
  })
})
