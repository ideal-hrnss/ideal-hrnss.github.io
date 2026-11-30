import { describe, expect, it } from 'vitest'
import { FALLBACK_RELEASES_URL, parseLatestManifest } from './useLatestRelease'

describe('parseLatestManifest', () => {
  it('extracts version and windows-x86_64 installer URL from Tauri manifest', () => {
    const parsed = parseLatestManifest({
      version: '0.9.4',
      platforms: {
        'windows-x86_64': {
          url: 'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v0.9.4/IDEal_0.9.4_x64-setup.exe'
        }
      }
    })

    expect(parsed.version).toBe('v0.9.4')
    expect(parsed.isDirectInstaller).toBe(true)
    expect(parsed.downloadUrl).toContain('IDEal_0.9.4_x64-setup.exe')
  })

  it('falls back safely when payload is empty or uses non-https URL', () => {
    const bad = parseLatestManifest({
      version: 'v1.0.0',
      url: 'javascript:alert(1)'
    })

    expect(bad.version).toBe('v1.0.0')
    expect(bad.isDirectInstaller).toBe(false)
    expect(bad.downloadUrl).toBe(FALLBACK_RELEASES_URL)

    const empty = parseLatestManifest(null)
    expect(empty.version).toBeNull()
    expect(empty.downloadUrl).toBe(FALLBACK_RELEASES_URL)
  })
})
