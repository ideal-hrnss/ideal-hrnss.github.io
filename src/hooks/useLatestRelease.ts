import { useEffect, useState } from 'react'

export const FALLBACK_RELEASES_URL = 'https://github.com/ideal-hrnss/IDEal-releases/releases/latest'
export const LATEST_MANIFEST_URL =
  'https://github.com/ideal-hrnss/IDEal-releases/releases/latest/download/latest.json'

export interface LatestReleaseInfo {
  readonly version: string | null
  readonly downloadUrl: string
  readonly isDirectInstaller: boolean
  readonly notesUrl: string
}

const DEFAULT_RELEASE_INFO: LatestReleaseInfo = {
  version: null,
  downloadUrl: FALLBACK_RELEASES_URL,
  isDirectInstaller: false,
  notesUrl: FALLBACK_RELEASES_URL
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function parseLatestManifest(payload: unknown): LatestReleaseInfo {
  if (!isRecord(payload)) return DEFAULT_RELEASE_INFO

  const rawVersion = typeof payload.version === 'string' ? payload.version.trim() : ''
  const version = rawVersion.length > 0 ? (rawVersion.startsWith('v') ? rawVersion : `v${rawVersion}`) : null

  // Поддерживаем формат Tauri updater (platforms['windows-x86_64'].url) и плоский url / installerUrl
  let directUrl: string | null = null
  if (isRecord(payload.platforms)) {
    const winPlatform =
      payload.platforms['windows-x86_64'] ??
      payload.platforms['windows-x86_64-nsis'] ??
      payload.platforms['windows']
    if (isRecord(winPlatform) && isSafeHttpsUrl(winPlatform.url)) {
      directUrl = winPlatform.url
    }
  }
  if (!directUrl && isSafeHttpsUrl(payload.installerUrl)) {
    directUrl = payload.installerUrl
  }
  if (!directUrl && isSafeHttpsUrl(payload.url)) {
    directUrl = payload.url
  }

  return {
    version,
    downloadUrl: directUrl ?? FALLBACK_RELEASES_URL,
    isDirectInstaller: directUrl !== null,
    notesUrl: FALLBACK_RELEASES_URL
  }
}

export function shouldAutoFetchRemoteManifest(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false
  return window.location.protocol === 'https:'
}

export function useLatestRelease(customManifestUrl?: string): LatestReleaseInfo {
  const [release, setRelease] = useState<LatestReleaseInfo>(DEFAULT_RELEASE_INFO)

  useEffect(() => {
    const targetUrl = customManifestUrl ?? (shouldAutoFetchRemoteManifest() ? LATEST_MANIFEST_URL : null)
    if (!targetUrl || typeof fetch !== 'function') return

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 3500)

    void fetch(targetUrl, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) return
        const data: unknown = await res.json()
        const parsed = parseLatestManifest(data)
        setRelease(parsed)
      })
      .catch(() => {
        // Тихий фолбек на страницу релизов без ошибок в консоль
      })
      .finally(() => {
        window.clearTimeout(timeoutId)
      })

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [customManifestUrl])

  return release
}
