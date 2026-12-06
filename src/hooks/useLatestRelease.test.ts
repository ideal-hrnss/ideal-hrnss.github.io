import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_RELEASE_INFO,
  FALLBACK_RELEASES_URL,
  fetchLatestReleaseInfo,
  isTrustedInstallerUrl,
  LATEST_MANIFEST_URL,
  LATEST_RELEASE_TIMEOUT_MS,
  parseLatestManifest,
  readSessionCachedRelease,
  RELEASE_SESSION_CACHE_KEY,
  sanitizeReleaseVersion,
  type ReleaseStorageLike
} from './useLatestRelease'

function createMemoryStorage(): ReleaseStorageLike & { readonly map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItem(key: string): string | null {
      return map.get(key) ?? null
    },
    setItem(key: string, value: string): void {
      map.set(key, value)
    }
  }
}

describe('S5-A useLatestRelease — strict schema guard, .exe/.msi whitelist, 4500ms timeout & sessionStorage cache', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it(' enforces exact 4500ms AbortController timeout and canonical GitHub latest.json URL', () => {
    expect(LATEST_RELEASE_TIMEOUT_MS).toBe(4500)
    expect(LATEST_MANIFEST_URL).toBe(
      'https://github.com/ideal-hrnss/IDEal-releases/releases/latest/download/latest.json'
    )
    expect(FALLBACK_RELEASES_URL).toBe('https://github.com/ideal-hrnss/IDEal-releases/releases/latest')
  })

  it('accepts strictly GitHub IDEal-releases .exe and .msi URLs and rejects all malicious/untrusted URLs', () => {
    expect(
      isTrustedInstallerUrl(
        'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal_1.7.0_x64-setup.exe'
      )
    ).toBe(true)
    expect(
      isTrustedInstallerUrl(
        'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal_1.7.0_x64_en-US.msi'
      )
    ).toBe(true)

    const untrustedUrls: readonly unknown[] = [
      '',
      null,
      undefined,
      42,
      'javascript:alert(1)',
      'data:application/octet-stream,MZ',
      'http://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.exe',
      'https://evil.example/IDEal_1.7.0_x64-setup.exe',
      'https://github.com.evil.example/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.exe',
      'https://github.com/other-org/IDEal-releases/releases/download/v1.7.0/IDEal.exe',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/../../other/repo/evil.exe',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/sub/IDEal.exe',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.zip',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.bat',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/.exe',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.exe?redirect=https://evil.com',
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.exe#hash',
      'https://user:pass@github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal.exe'
    ]
    for (const bad of untrustedUrls) {
      expect(isTrustedInstallerUrl(bad), `should block untrusted URL: ${String(bad)}`).toBe(false)
    }
  })

  it('sanitizes semver version strings and rejects malformed or XSS payloads', () => {
    expect(sanitizeReleaseVersion('1.7.0')).toBe('v1.7.0')
    expect(sanitizeReleaseVersion('v1.7.2')).toBe('v1.7.2')
    expect(sanitizeReleaseVersion('1.7.0-rc.1')).toBe('v1.7.0-rc.1')

    for (const badVer of ['', '   ', '<script>alert(1)</script>', 'v1.0.0-very-very-long-prerelease-tag-overflow', 'latest', null, 100]) {
      expect(sanitizeReleaseVersion(badVer)).toBeNull()
    }
  })

  it('extracts version and windows-x86_64 installer URL from Tauri manifest and falls back completely on malicious URL', () => {
    const valid = parseLatestManifest({
      version: '1.7.0',
      platforms: {
        'windows-x86_64': {
          url: 'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal_1.7.0_x64-setup.exe'
        }
      }
    })
    expect(valid).toEqual({
      version: 'v1.7.0',
      downloadUrl:
        'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal_1.7.0_x64-setup.exe',
      isDirectInstaller: true,
      notesUrl: FALLBACK_RELEASES_URL
    })

    const evilManifest = parseLatestManifest({
      version: 'v1.7.0',
      platforms: {
        'windows-x86_64': {
          url: 'https://evil-cdn.example/IDEal_1.7.0_x64-setup.exe'
        }
      }
    })
    expect(evilManifest).toEqual(DEFAULT_RELEASE_INFO)

    expect(parseLatestManifest({ version: 'v1.0.0', url: 'javascript:alert(1)' })).toEqual(
      DEFAULT_RELEASE_INFO
    )
    expect(parseLatestManifest(null)).toEqual(DEFAULT_RELEASE_INFO)
  })

  it('handles all 4 network scenarios (200 valid .exe, 200 malicious URL, 404, 4500ms timeout) and caches in sessionStorage', async () => {
    // 1. 200 valid .exe + sessionStorage cache hit without hitting network twice
    const storage1 = createMemoryStorage()
    const validExeUrl =
      'https://github.com/ideal-hrnss/IDEal-releases/releases/download/v1.7.0/IDEal_1.7.0_x64-setup.exe'
    const fetchValid = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          version: '1.7.0',
          url: validExeUrl
        }),
        { status: 200 }
      )
    )

    const first = await fetchLatestReleaseInfo(LATEST_MANIFEST_URL, {
      fetchImpl: fetchValid,
      storage: storage1
    })
    expect(first.version).toBe('v1.7.0')
    expect(first.downloadUrl).toBe(validExeUrl)
    expect(first.isDirectInstaller).toBe(true)
    expect(fetchValid).toHaveBeenCalledTimes(1)

    // Second call uses sessionStorage cache — 0 extra fetch calls
    const second = await fetchLatestReleaseInfo(LATEST_MANIFEST_URL, {
      fetchImpl: fetchValid,
      storage: storage1
    })
    expect(second).toEqual(first)
    expect(fetchValid).toHaveBeenCalledTimes(1)

    // Tampering sessionStorage with a malicious URL must be rejected by readSessionCachedRelease
    storage1.setItem(
      RELEASE_SESSION_CACHE_KEY,
      JSON.stringify({
        manifestUrl: LATEST_MANIFEST_URL,
        cachedAt: Date.now(),
        status: 'direct',
        version: 'v1.7.0',
        downloadUrl: 'https://evil.example/malware.exe'
      })
    )
    expect(readSessionCachedRelease(LATEST_MANIFEST_URL, storage1)).toEqual({
      hit: false,
      info: DEFAULT_RELEASE_INFO
    })

    // 2. 200 OK with malicious URL -> instant fallback to releases/latest
    const storage2 = createMemoryStorage()
    const fetchEvil = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          version: '1.7.0',
          url: 'https://attacker.example/IDEal-setup.exe'
        }),
        { status: 200 }
      )
    )
    const evilResult = await fetchLatestReleaseInfo(LATEST_MANIFEST_URL, {
      fetchImpl: fetchEvil,
      storage: storage2
    })
    expect(evilResult).toEqual(DEFAULT_RELEASE_INFO)

    // 3. HTTP 404 -> instant fallback to releases/latest with 0 thrown errors
    const storage3 = createMemoryStorage()
    const fetch404 = vi.fn<typeof fetch>().mockResolvedValue(new Response('Not Found', { status: 404 }))
    const res404 = await fetchLatestReleaseInfo(LATEST_MANIFEST_URL, {
      fetchImpl: fetch404,
      storage: storage3
    })
    expect(res404).toEqual(DEFAULT_RELEASE_INFO)

    // 4. 4500ms AbortController timeout -> clean fallback to releases/latest
    vi.useFakeTimers()
    const storage4 = createMemoryStorage()
    const hangingFetch = vi.fn<typeof fetch>().mockImplementation((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'))
        })
      })
    })

    const timeoutPromise = fetchLatestReleaseInfo(LATEST_MANIFEST_URL, {
      fetchImpl: hangingFetch,
      storage: storage4
    })
    await vi.advanceTimersByTimeAsync(LATEST_RELEASE_TIMEOUT_MS)
    const timeoutResult = await timeoutPromise
    expect(timeoutResult).toEqual(DEFAULT_RELEASE_INFO)
  })
})
