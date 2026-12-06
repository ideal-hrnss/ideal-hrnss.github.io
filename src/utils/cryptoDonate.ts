import { IDEAL_LICENSE_API_URL } from '../constants/links'
import type { CurrencyCode } from '../i18n/translations'
import type { SiteLang } from '../types/theme'

export const CRYPTO_PRESETS_RUB = [200, 500, 1000, 2500] as const
export const CRYPTO_PRESETS_USD = [2, 5, 10, 25] as const

export const CRYPTO_DONATE_LIMITS = {
  RUB: {
    min: 100,
    max: 500_000,
    defaultInput: '500'
  },
  USD: {
    min: 1,
    max: 5_000,
    defaultInput: '5'
  }
} as const

export const CRYPTO_DONATE_TIMEOUT_MS = 10_000 as const

const AMOUNT_NUMERIC_RE = /^\d+(?:\.\d{1,2})?$/

function hasControlOrWhitespace(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 0x20 || code === 0x7f || /\s/.test(value[i] ?? '')) {
      return true
    }
  }
  return false
}

export type CryptoAmountValidationResult =
  | { readonly ok: true; readonly amount: number }
  | { readonly ok: false; readonly reason: 'empty' | 'out_of_range' }

export type CryptoDonationErrorKind = 'timeout' | 'network' | 'http_error' | 'untrusted_url'

export type CryptoDonationRequestResult =
  | { readonly ok: true; readonly checkoutUrl: string }
  | {
      readonly ok: false
      readonly kind: CryptoDonationErrorKind
      readonly statusCode?: number
    }

export interface RequestCryptoDonationParams {
  readonly amount: number
  readonly currency: CurrencyCode
  readonly lang: SiteLang
}

export interface RequestCryptoDonationOptions {
  readonly baseUrl?: string
  readonly timeoutMs?: number
  readonly fetchImpl?: typeof fetch
  readonly signal?: AbortSignal
}

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function sanitizeAmountInput(raw: string): string {
  return raw.replace(/[^0-9.,]/g, '').slice(0, 9)
}

export function validateCryptoDonationAmount(
  rawInput: string,
  currency: CurrencyCode
): CryptoAmountValidationResult {
  const compact = rawInput.replace(/\s+/g, '').replace(',', '.')
  if (compact.length === 0) {
    return { ok: false, reason: 'empty' }
  }
  if (!AMOUNT_NUMERIC_RE.test(compact)) {
    return { ok: false, reason: 'out_of_range' }
  }
  const parsed = Number(compact)
  const limits = CRYPTO_DONATE_LIMITS[currency]
  if (!Number.isFinite(parsed) || parsed < limits.min || parsed > limits.max) {
    return { ok: false, reason: 'out_of_range' }
  }
  return { ok: true, amount: parsed }
}

function isAllowedCheckoutHostname(rawHostname: string): boolean {
  const host = rawHostname.trim().replace(/\.+$/, '').toLowerCase()
  if (host.length === 0) {
    return false
  }
  return (
    host === 'rollypay.io' ||
    host.endsWith('.rollypay.io') ||
    host === 'lava.top' ||
    host.endsWith('.lava.top') ||
    host.endsWith('.apigw.yandexcloud.net')
  )
}

export function isTrustedCheckoutUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') {
    return false
  }
  const trimmed = raw.trim()
  if (trimmed.length <= 'https://'.length || hasControlOrWhitespace(trimmed)) {
    return false
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return false
  }
  if (parsed.protocol !== 'https:') {
    return false
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return false
  }
  return isAllowedCheckoutHostname(parsed.hostname)
}

export function extractCheckoutUrlFromPayload(payload: unknown): string | null {
  if (!isPlainRecord(payload)) {
    return null
  }
  if (payload.ok === false) {
    return null
  }
  const candidate =
    typeof payload.checkoutUrl === 'string' && payload.checkoutUrl.trim().length > 0
      ? payload.checkoutUrl.trim()
      : typeof payload.paymentUrl === 'string' && payload.paymentUrl.trim().length > 0
        ? payload.paymentUrl.trim()
        : null

  if (candidate === null || !isTrustedCheckoutUrl(candidate)) {
    return null
  }
  return candidate
}

export async function requestCryptoDonationCheckout(
  params: RequestCryptoDonationParams,
  options: RequestCryptoDonationOptions = {}
): Promise<CryptoDonationRequestResult> {
  const fetchFn =
    options.fetchImpl ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch : null)
  if (!fetchFn) {
    return { ok: false, kind: 'network' }
  }

  const baseUrl = (options.baseUrl ?? IDEAL_LICENSE_API_URL).replace(/\/+$/, '')
  const endpoint = `${baseUrl}/v1/donate/crypto`
  const timeoutMs = options.timeoutMs ?? CRYPTO_DONATE_TIMEOUT_MS

  const controller = new AbortController()
  let timedOut = false
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const onExternalAbort = (): void => {
    controller.abort()
  }
  if (options.signal) {
    if (options.signal.aborted) {
      globalThis.clearTimeout(timeoutId)
      return { ok: false, kind: 'timeout' }
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        amount: params.amount,
        currency: params.currency,
        lang: params.lang
      }),
      signal: controller.signal
    })

    if (!response.ok) {
      return {
        ok: false,
        kind: 'http_error',
        statusCode: response.status
      }
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      return { ok: false, kind: 'http_error', statusCode: response.status }
    }

    const checkoutUrl = extractCheckoutUrlFromPayload(payload)
    if (!checkoutUrl) {
      return { ok: false, kind: 'untrusted_url' }
    }

    return { ok: true, checkoutUrl }
  } catch {
    if (timedOut || controller.signal.aborted) {
      return { ok: false, kind: 'timeout' }
    }
    return { ok: false, kind: 'network' }
  } finally {
    globalThis.clearTimeout(timeoutId)
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort)
    }
  }
}
