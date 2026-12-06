export type PaymentReturnStatus = 'success' | 'cancel'

export interface LocationSnapshot {
  readonly pathname: string
  readonly search: string
  readonly hash: string
}

export interface HistoryWindowLike {
  readonly location: LocationSnapshot
  readonly history: {
    readonly state: unknown
    replaceState: (data: unknown, unused: string, url?: string | URL | null) => void
  }
}

/**
 * Безопасный белый список парсинга query-параметра `?payment=success|cancel`.
 * Любые пустые, дублирующиеся или мусорные/XSS значения строго отклоняются (`null`).
 */
export function parsePaymentReturnSearch(search: string): PaymentReturnStatus | null {
  if (!search || search.trim().length === 0) {
    return null
  }
  const normalized = search.startsWith('?') ? search.slice(1) : search
  if (normalized.length === 0) {
    return null
  }

  let params: URLSearchParams
  try {
    params = new URLSearchParams(normalized)
  } catch {
    return null
  }

  const values = params.getAll('payment')
  if (values.length !== 1) {
    return null
  }

  const value = values[0]
  if (value === 'success') {
    return 'success'
  }
  if (value === 'cancel') {
    return 'cancel'
  }
  return null
}

/**
 * Удаляет параметр `payment` из query-строки, сохраняя все остальные безопасные параметры.
 */
export function buildSearchWithoutPayment(search: string): string {
  if (!search || search.trim().length === 0) {
    return ''
  }
  const normalized = search.startsWith('?') ? search.slice(1) : search
  if (normalized.length === 0) {
    return ''
  }

  let params: URLSearchParams
  try {
    params = new URLSearchParams(normalized)
  } catch {
    return ''
  }

  if (!params.has('payment')) {
    const untouched = params.toString()
    return untouched.length > 0 ? `?${untouched}` : ''
  }

  params.delete('payment')
  const nextSearch = params.toString()
  return nextSearch.length > 0 ? `?${nextSearch}` : ''
}

/**
 * Формирует чистый относительный URL без параметра `payment`, сохраняя `pathname`, прочие query и `#hash`.
 */
export function buildCleanUrlWithoutPayment(loc: LocationSnapshot): string {
  const pathname = loc.pathname && loc.pathname.length > 0 ? loc.pathname : '/'
  const cleanSearch = buildSearchWithoutPayment(loc.search)
  const rawHash = loc.hash || ''
  const cleanHash =
    rawHash.length > 0 ? (rawHash.startsWith('#') ? rawHash : `#${rawHash}`) : ''
  return `${pathname}${cleanSearch}${cleanHash}`
}

/**
 * Безопасно очищает параметр `payment` из адресной строки через `history.replaceState` без перезагрузки.
 */
export function clearPaymentParamFromHistory(
  win: HistoryWindowLike | undefined = typeof window !== 'undefined' ? window : undefined
): boolean {
  if (!win || !win.location || typeof win.history?.replaceState !== 'function') {
    return false
  }
  let hasPayment = false
  try {
    const raw = win.location.search.startsWith('?')
      ? win.location.search.slice(1)
      : win.location.search
    hasPayment = new URLSearchParams(raw).has('payment')
  } catch {
    hasPayment = false
  }
  if (!hasPayment) {
    return false
  }
  const nextUrl = buildCleanUrlWithoutPayment(win.location)
  win.history.replaceState(win.history.state, '', nextUrl)
  return true
}
