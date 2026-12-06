import { useEffect, useState } from 'react'
import { IDEAL_RELEASES_URL } from '../constants/links'

export const FALLBACK_RELEASES_URL = IDEAL_RELEASES_URL
export const LATEST_MANIFEST_URL =
  'https://github.com/ideal-hrnss/IDEal-releases/releases/latest/download/latest.json' as const
export const TRUSTED_INSTALLER_URL_PREFIX =
  'https://github.com/ideal-hrnss/IDEal-releases/releases/download/' as const
const TRUSTED_INSTALLER_PATH_PREFIX = '/ideal-hrnss/IDEal-releases/releases/download/' as const
export const LATEST_RELEASE_TIMEOUT_MS = 4500 as const
export const RELEASE_SESSION_CACHE_KEY = 'ideal-site:latest-release:v1' as const
const RELEASE_SESSION_TTL_MS = 15 * 60 * 1000

const SAFE_VERSION_RE = /^v?\d{1,3}\.\d{1,3}\.\d{1,4}(?:-[0-9A-Za-z.]{1,16})?$/
const SAFE_INSTALLER_FILE_RE = /^[A-Za-z0-9._+-]+\.(?:exe|msi)$/i
function hasUnsafeUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 0x20 || code === 0x7f || code === 0x5c) {
      return true
    }
  }
  return /\s/.test(value)
}

export interface LatestReleaseInfo {
  readonly version: string | null
  readonly downloadUrl: string
  readonly isDirectInstaller: boolean
  readonly notesUrl: string
}

export interface ReleaseStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface FetchReleaseOptions {
  readonly fetchImpl?: typeof fetch
  readonly storage?: ReleaseStorageLike | null
  readonly timeoutMs?: number
  readonly externalSignal?: AbortSignal
}

export const DEFAULT_RELEASE_INFO: LatestReleaseInfo = {
  version: null,
  downloadUrl: FALLBACK_RELEASES_URL,
  isDirectInstaller: false,
  notesUrl: FALLBACK_RELEASES_URL
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function sanitizeReleaseVersion(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > 24) return null
  if (!SAFE_VERSION_RE.test(trimmed)) return null
  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`
}

export function isTrustedInstallerUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (
    trimmed.length <= TRUSTED_INSTALLER_URL_PREFIX.length ||
    trimmed.length > 512 ||
    hasUnsafeUrlChars(trimmed) ||
    trimmed.includes('..') ||
    !trimmed.startsWith(TRUSTED_INSTALLER_URL_PREFIX)
  ) {
    return false
  }

  try {
    const parsed = new URL(trimmed)
    if (
      parsed.protocol !== 'https:' ||
      parsed.origin !== 'https://github.com' ||
      parsed.username !== '' ||
      parsed.password !== '' ||
      parsed.search !== '' ||
      parsed.hash !== '' ||
      !parsed.pathname.startsWith(TRUSTED_INSTALLER_PATH_PREFIX)
    ) {
      return false
    }

    const tail = parsed.pathname.slice(TRUSTED_INSTALLER_PATH_PREFIX.length)
    const segments = tail.split('/')
    if (segments.length !== 2) return false
    const tagSegment = segments[0] ?? ''
    const fileSegment = segments[1] ?? ''
    if (tagSegment.length === 0 || tagSegment === '.' || tagSegment === '..') return false
    return fileSegment.length > 4 && SAFE_INSTALLER_FILE_RE.test(fileSegment)
  } catch {
    return false
  }
}

function extractCandidateInstallerUrl(payload: Record<string, unknown>): string | null {
  if (isRecord(payload.platforms)) {
    const winPlatform =
      payload.platforms['windows-x86_64'] ??
      payload.platforms['windows-x86_64-nsis'] ??
      payload.platforms['windows']
    if (isRecord(winPlatform) && isTrustedInstallerUrl(winPlatform.url)) {
      return winPlatform.url.trim()
    }
  }

  if (isTrustedInstallerUrl(payload.installerUrl)) {
    return payload.installerUrl.trim()
  }

  if (isTrustedInstallerUrl(payload.url)) {
    return payload.url.trim()
  }

  if (Array.isArray(payload.assets)) {
    for (const asset of payload.assets) {
      if (isRecord(asset) && isTrustedInstallerUrl(asset.browser_download_url)) {
        return asset.browser_download_url.trim()
      }
    }
  }

  return null
}

export function parseLatestManifest(payload: unknown): LatestReleaseInfo {
  if (!isRecord(payload)) return DEFAULT_RELEASE_INFO

  const version = sanitizeReleaseVersion(payload.version ?? payload.tag_name)
  const directUrl = extractCandidateInstallerUrl(payload)

  if (version === null || directUrl === null) {
    return DEFAULT_RELEASE_INFO
  }

  return {
    version,
    downloadUrl: directUrl,
    isDirectInstaller: true,
    notesUrl: FALLBACK_RELEASES_URL
  }
}

interface SessionCachedEntry {
  readonly hit: boolean
  readonly info: LatestReleaseInfo
}

function getDefaultSessionStorage(): ReleaseStorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function readSessionCachedRelease(
  manifestUrl: string,
  storage: ReleaseStorageLike | null = getDefaultSessionStorage()
): SessionCachedEntry {
  if (!storage) {
    return { hit: false, info: DEFAULT_RELEASE_INFO }
  }
  try {
    const raw = storage.getItem(RELEASE_SESSION_CACHE_KEY)
    if (!raw) return { hit: false, info: DEFAULT_RELEASE_INFO }
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return { hit: false, info: DEFAULT_RELEASE_INFO }
    if (parsed.manifestUrl !== manifestUrl) return { hit: false, info: DEFAULT_RELEASE_INFO }
    if (typeof parsed.cachedAt !== 'number' || !Number.isFinite(parsed.cachedAt)) {
      return { hit: false, info: DEFAULT_RELEASE_INFO }
    }
    if (Date.now() - parsed.cachedAt > RELEASE_SESSION_TTL_MS) {
      return { hit: false, info: DEFAULT_RELEASE_INFO }
    }

    if (parsed.status === 'fallback') {
      return { hit: true, info: DEFAULT_RELEASE_INFO }
    }

    if (parsed.status === 'direct') {
      const validated = parseLatestManifest({
        version: parsed.version,
        url: parsed.downloadUrl
      })
      if (validated.isDirectInstaller) {
        return { hit: true, info: validated }
      }
    }
    return { hit: false, info: DEFAULT_RELEASE_INFO }
  } catch {
    return { hit: false, info: DEFAULT_RELEASE_INFO }
  }
}

export function writeSessionCachedRelease(
  manifestUrl: string,
  info: LatestReleaseInfo,
  storage: ReleaseStorageLike | null = getDefaultSessionStorage()
): void {
  if (!storage) return
  try {
    const record = info.isDirectInstaller
      ? {
          manifestUrl,
          cachedAt: Date.now(),
          status: 'direct',
          version: info.version,
          downloadUrl: info.downloadUrl
        }
      : {
          manifestUrl,
          cachedAt: Date.now(),
          status: 'fallback',
          version: null,
          downloadUrl: FALLBACK_RELEASES_URL
        }
    storage.setItem(RELEASE_SESSION_CACHE_KEY, JSON.stringify(record))
  } catch {
    // ignore sessionStorage quota or privacy mode errors
  }
}

export async function fetchLatestReleaseInfo(
  manifestUrl: string = LATEST_MANIFEST_URL,
  options: FetchReleaseOptions = {}
): Promise<LatestReleaseInfo> {
  const storage = options.storage === undefined ? getDefaultSessionStorage() : options.storage
  const cached = readSessionCachedRelease(manifestUrl, storage)
  if (cached.hit) {
    return cached.info
  }

  const fetchFn = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined)
  if (!fetchFn) {
    return DEFAULT_RELEASE_INFO
  }

  const timeoutMs = options.timeoutMs ?? LATEST_RELEASE_TIMEOUT_MS
  const controller = new AbortController()
  const onExternalAbort = (): void => {
    controller.abort()
  }
  if (options.externalSignal) {
    if (options.externalSignal.aborted) {
      return DEFAULT_RELEASE_INFO
    }
    options.externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  const timeoutId = setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    const res = await fetchFn(manifestUrl, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal
    })

    if (!res.ok) {
      writeSessionCachedRelease(manifestUrl, DEFAULT_RELEASE_INFO, storage)
      return DEFAULT_RELEASE_INFO
    }

    const data: unknown = await res.json()
    const parsed = parseLatestManifest(data)
    writeSessionCachedRelease(manifestUrl, parsed, storage)
    return parsed
  } catch {
    if (!options.externalSignal?.aborted) {
      writeSessionCachedRelease(manifestUrl, DEFAULT_RELEASE_INFO, storage)
    }
    return DEFAULT_RELEASE_INFO
  } finally {
    clearTimeout(timeoutId)
    options.externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

export function shouldAutoFetchRemoteManifest(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  if (typeof document !== 'undefined') {
    const ds = document.documentElement?.dataset
    if (ds?.disableReleaseFetch === '1') return false
    if (ds?.enableReleaseFetch === '1') return true
  }
  return window.location.protocol === 'https:'
}

function resolveTargetManifestUrl(customManifestUrl?: string): string | null {
  if (typeof customManifestUrl === 'string' && customManifestUrl.trim().length > 0) {
    return customManifestUrl.trim()
  }
  return shouldAutoFetchRemoteManifest() ? LATEST_MANIFEST_URL : null
}

export function useLatestRelease(customManifestUrl?: string): LatestReleaseInfo {
  const [release, setRelease] = useState<LatestReleaseInfo>(() => {
    const targetUrl = resolveTargetManifestUrl(customManifestUrl)
    if (!targetUrl) return DEFAULT_RELEASE_INFO
    return readSessionCachedRelease(targetUrl).info
  })

  useEffect(() => {
    const targetUrl = resolveTargetManifestUrl(customManifestUrl)
    if (!targetUrl || typeof fetch !== 'function') {
      setRelease(DEFAULT_RELEASE_INFO)
      return
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setRelease(DEFAULT_RELEASE_INFO)
      return
    }

    let disposed = false
    const unmountController = new AbortController()

    void fetchLatestReleaseInfo(targetUrl, {
      externalSignal: unmountController.signal
    }).then((resolved) => {
      if (!disposed) {
        setRelease(resolved)
      }
    })

    return () => {
      disposed = true
      unmountController.abort()
    }
  }, [customManifestUrl])

  return release
}
