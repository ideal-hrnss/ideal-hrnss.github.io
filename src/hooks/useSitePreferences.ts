import { useCallback, useEffect, useState } from 'react'
import {
  isSiteLang,
  isThemeAccent,
  isThemeMode,
  isThemeTone,
  isWallpaperId,
  WALLPAPER_IDS,
  type SiteLang,
  type ThemeAccent,
  type ThemeMode,
  type ThemeTone,
  type WallpaperId
} from '../types/theme'

const STORAGE_KEYS = {
  theme: 'ideal-site:theme',
  accent: 'ideal-site:accent',
  tone: 'ideal-site:tone',
  wallpaper: 'ideal-site:wallpaper',
  lang: 'ideal-site:lang'
} as const

export interface SitePreferences {
  readonly theme: ThemeMode
  readonly accent: ThemeAccent
  readonly tone: ThemeTone
  readonly wallpaper: WallpaperId
  readonly lang: SiteLang
  readonly setTheme: (next: ThemeMode) => void
  readonly toggleTheme: () => void
  readonly setAccent: (next: ThemeAccent) => void
  readonly setTone: (next: ThemeTone) => void
  readonly toggleTone: () => void
  readonly setWallpaper: (next: WallpaperId) => void
  readonly toggleWallpaper: () => void
  readonly setLang: (next: SiteLang) => void
  readonly toggleLang: () => void
}

function safeReadStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value)
    }
  } catch {
    // ignore private browsing quota errors
  }
}

function readInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined' && isThemeMode(document.documentElement.dataset.theme)) {
    return document.documentElement.dataset.theme
  }
  const stored = safeReadStorage(STORAGE_KEYS.theme)
  if (isThemeMode(stored)) return stored
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    return 'light'
  }
  return 'dark'
}

function readInitialAccent(): ThemeAccent {
  if (typeof document !== 'undefined' && isThemeAccent(document.documentElement.dataset.accent)) {
    return document.documentElement.dataset.accent
  }
  const stored = safeReadStorage(STORAGE_KEYS.accent)
  return isThemeAccent(stored) ? stored : 'standard'
}

function readInitialTone(): ThemeTone {
  if (typeof document !== 'undefined' && isThemeTone(document.documentElement.dataset.tone)) {
    return document.documentElement.dataset.tone
  }
  const stored = safeReadStorage(STORAGE_KEYS.tone)
  return isThemeTone(stored) ? stored : 'acid'
}

function readInitialWallpaper(): WallpaperId {
  if (typeof document !== 'undefined' && isWallpaperId(document.documentElement.dataset.wallpaper)) {
    return document.documentElement.dataset.wallpaper
  }
  const stored = safeReadStorage(STORAGE_KEYS.wallpaper)
  return isWallpaperId(stored) ? stored : 'orbital-astrolabe'
}

function readInitialLang(): SiteLang {
  const stored = safeReadStorage(STORAGE_KEYS.lang)
  if (isSiteLang(stored)) return stored
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string' && navigator.language.length > 0) {
    return navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'
  }
  if (typeof document !== 'undefined' && isSiteLang(document.documentElement.lang)) {
    return document.documentElement.lang
  }
  return 'en'
}

export function useSitePreferences(): SitePreferences {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme)
  const [accent, setAccentState] = useState<ThemeAccent>(readInitialAccent)
  const [tone, setToneState] = useState<ThemeTone>(readInitialTone)
  const [wallpaper, setWallpaperState] = useState<WallpaperId>(readInitialWallpaper)
  const [lang, setLangState] = useState<SiteLang>(readInitialLang)

  useEffect(() => {
    const root = document.documentElement
    if (root.dataset.theme !== theme) {
      root.dataset.theme = theme
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#FFFFFF' : '#000000')
    }
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    if (root.dataset.accent !== accent) {
      root.dataset.accent = accent
    }
  }, [accent])

  useEffect(() => {
    const root = document.documentElement
    if (root.dataset.tone !== tone) {
      root.dataset.tone = tone
    }
  }, [tone])

  useEffect(() => {
    const root = document.documentElement
    if (root.dataset.wallpaper !== wallpaper) {
      root.dataset.wallpaper = wallpaper
    }
  }, [wallpaper])

  useEffect(() => {
    const root = document.documentElement
    if (root.lang !== lang) {
      root.lang = lang
    }
    document.title =
      lang === 'ru'
        ? 'IDEal — Локальная IDE для Windows'
        : 'IDEal — Local Desktop IDE for Windows'
  }, [lang])

  // Синхронизация при внешнем изменении dataset (например, автоматическими проверками тем)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const root = document.documentElement
    const observer = new MutationObserver(() => {
      const attrTheme = root.dataset.theme
      if (isThemeMode(attrTheme)) {
        setThemeState((prev) => (prev === attrTheme ? prev : attrTheme))
      }
      const attrAccent = root.dataset.accent
      if (isThemeAccent(attrAccent)) {
        setAccentState((prev) => (prev === attrAccent ? prev : attrAccent))
      }
      const attrTone = root.dataset.tone
      if (isThemeTone(attrTone)) {
        setToneState((prev) => (prev === attrTone ? prev : attrTone))
      }
      const attrWallpaper = root.dataset.wallpaper
      if (isWallpaperId(attrWallpaper)) {
        setWallpaperState((prev) => (prev === attrWallpaper ? prev : attrWallpaper))
      }
    })
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-accent', 'data-tone', 'data-wallpaper']
    })
    return () => observer.disconnect()
  }, [])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    safeWriteStorage(STORAGE_KEYS.theme, next)
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark'
      safeWriteStorage(STORAGE_KEYS.theme, next)
      return next
    })
  }, [])

  const setAccent = useCallback((next: ThemeAccent) => {
    setAccentState(next)
    safeWriteStorage(STORAGE_KEYS.accent, next)
  }, [])

  const setTone = useCallback((next: ThemeTone) => {
    setToneState(next)
    safeWriteStorage(STORAGE_KEYS.tone, next)
  }, [])

  const toggleTone = useCallback(() => {
    setToneState((prev) => {
      const next: ThemeTone = prev === 'acid' ? 'soft' : 'acid'
      safeWriteStorage(STORAGE_KEYS.tone, next)
      return next
    })
  }, [])

  const setWallpaper = useCallback((next: WallpaperId) => {
    setWallpaperState(next)
    safeWriteStorage(STORAGE_KEYS.wallpaper, next)
  }, [])

  const toggleWallpaper = useCallback(() => {
    setWallpaperState((prev) => {
      const idx = WALLPAPER_IDS.indexOf(prev)
      const next: WallpaperId = WALLPAPER_IDS[(idx + 1) % WALLPAPER_IDS.length] ?? 'orbital-astrolabe'
      safeWriteStorage(STORAGE_KEYS.wallpaper, next)
      return next
    })
  }, [])

  const setLang = useCallback((next: SiteLang) => {
    setLangState(next)
    safeWriteStorage(STORAGE_KEYS.lang, next)
  }, [])

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: SiteLang = prev === 'ru' ? 'en' : 'ru'
      safeWriteStorage(STORAGE_KEYS.lang, next)
      return next
    })
  }, [])

  return {
    theme,
    accent,
    tone,
    wallpaper,
    lang,
    setTheme,
    toggleTheme,
    setAccent,
    setTone,
    toggleTone,
    setWallpaper,
    toggleWallpaper,
    setLang,
    toggleLang
  }
}
