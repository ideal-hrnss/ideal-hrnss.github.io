import { describe, expect, it } from 'vitest'
import { IDEAL_DONATE_URL } from '../constants/links'
import { buildLegalPath, isLegalSlug, parseLegalRoute } from './legalRouting'

describe('legalRouting & links', () => {
  it('parses root-domain legal routes cleanly', () => {
    expect(parseLegalRoute('/')).toEqual({ basePath: '', slug: null })
    expect(parseLegalRoute('/privacy')).toEqual({ basePath: '', slug: 'privacy' })
    expect(parseLegalRoute('/terms/')).toEqual({ basePath: '', slug: 'terms' })
    expect(parseLegalRoute('/cookies/index.html')).toEqual({ basePath: '', slug: 'cookies' })
  })

  it('parses GitHub Pages subpath legal routes cleanly', () => {
    expect(parseLegalRoute('/IDEal-site/')).toEqual({ basePath: '/IDEal-site', slug: null })
    expect(parseLegalRoute('/IDEal-site/refund')).toEqual({ basePath: '/IDEal-site', slug: 'refund' })
    expect(parseLegalRoute('/IDEal-site/eula/')).toEqual({ basePath: '/IDEal-site', slug: 'eula' })
  })

  it('builds legal and home paths for both root and subpath deployments', () => {
    expect(buildLegalPath('', 'privacy')).toBe('/privacy')
    expect(buildLegalPath('', null)).toBe('/')
    expect(buildLegalPath('/IDEal-site', 'terms')).toBe('/IDEal-site/terms')
    expect(buildLegalPath('/IDEal-site', null)).toBe('/IDEal-site/')
  })

  it('validates legal slugs and donate URL constant', () => {
    expect(isLegalSlug('terms')).toBe(true)
    expect(isLegalSlug('unknown')).toBe(false)
    expect(IDEAL_DONATE_URL).toBe('https://app.lava.top/1163689281?tabId=donate')
  })
})
