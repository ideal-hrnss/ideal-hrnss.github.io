export const LEGAL_SLUGS = ['terms', 'privacy', 'refund', 'eula', 'cookies'] as const

export type LegalSlug = (typeof LEGAL_SLUGS)[number]

export const LEGAL_PAGE_TITLES: Readonly<Record<LegalSlug, Readonly<{ ru: string; en: string }>>> = {
  terms: {
    ru: 'Пользовательское соглашение и публичная оферта IDEal',
    en: 'IDEal Terms of Service'
  },
  privacy: {
    ru: 'Политика конфиденциальности IDEal',
    en: 'IDEal Privacy Policy'
  },
  refund: {
    ru: 'Политика возвратов IDEal',
    en: 'IDEal Refund Policy'
  },
  eula: {
    ru: 'Лицензионное соглашение конечного пользователя IDEal (EULA)',
    en: 'IDEal End User License Agreement (EULA)'
  },
  cookies: {
    ru: 'Политика Cookie и локального хранилища IDEal',
    en: 'IDEal Cookie and Local Storage Policy'
  }
} as const

export function isLegalSlug(value: string | null | undefined): value is LegalSlug {
  if (!value) return false
  for (const slug of LEGAL_SLUGS) {
    if (slug === value) return true
  }
  return false
}

export interface ParsedLegalRoute {
  readonly basePath: string
  readonly slug: LegalSlug | null
}

/**
 * Разбирает pathname с поддержкой и корневого домена (`/privacy`),
 * и подпапки GitHub Pages (`/IDEal-site/privacy` или `/IDEal-site/`).
 */
export function parseLegalRoute(pathname: string): ParsedLegalRoute {
  const clean = pathname.replace(/\/+$/, '')
  if (clean === '' || clean === '/index.html') {
    return { basePath: '', slug: null }
  }

  const withoutIndex = clean.endsWith('/index.html')
    ? clean.slice(0, -'/index.html'.length)
    : clean

  if (withoutIndex === '') {
    return { basePath: '', slug: null }
  }

  const segments = withoutIndex.split('/').filter((s) => s.length > 0)
  const lastSegment = segments[segments.length - 1]?.toLowerCase()
  if (lastSegment && isLegalSlug(lastSegment)) {
    const parentSegments = segments.slice(0, -1)
    const basePath = parentSegments.length > 0 ? `/${parentSegments.join('/')}` : ''
    return { basePath, slug: lastSegment }
  }

  return { basePath: `/${segments.join('/')}`, slug: null }
}

export function buildLegalPath(basePath: string, slug: LegalSlug | null): string {
  const normalizedBase = basePath.replace(/\/+$/, '')
  if (slug === null) {
    return normalizedBase === '' ? '/' : `${normalizedBase}/`
  }
  return `${normalizedBase}/${slug}`
}
