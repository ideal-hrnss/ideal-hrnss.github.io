import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import {
  DEFAULT_CUSTOM_ACCENT_HEX,
  isAccentId,
  isSiteLang,
  isThemeMode,
  isWallpaperId,
  migrateStoredAccentState,
  normalizeHexColor,
  WALLPAPER_IDS,
  type AccentId,
  type SiteLang,
  type ThemeMode,
  type WallpaperId
} from '../types/theme'
import { applySiteAccentTokens } from '../utils/themeAccents'

export const SITE_STORAGE_KEYS = {
  theme: 'ideal-site:theme',
  accent: 'ideal-site:accent',
  customAccentHex: 'ideal-site:custom-accent-hex',
  legacyTone: 'ideal-site:tone',
  legacyHole: 'ideal-site:hole',
  wallpaper: 'ideal-site:wallpaper',
  lang: 'ideal-site:lang'
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface SitePreferences {
  readonly theme: ThemeMode
  readonly accent: AccentId
  readonly customAccentHex: string
  readonly wallpaper: WallpaperId
  readonly lang: SiteLang
  readonly setTheme: (next: ThemeMode) => void
  readonly toggleTheme: () => void
  readonly setAccent: (next: AccentId) => void
  readonly setCustomAccentHex: (nextHex: string) => void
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

function safeRemoveStorage(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key)
    }
  } catch {
    // ignore storage errors
  }
}

export function migrateSiteAccentStorage(
  storage?: StorageLike | null
): { readonly accent: AccentId; readonly customAccentHex: string } {
  const target =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
        ? localStorage
        : null

  if (!target) {
    return { accent: 'standard', customAccentHex: DEFAULT_CUSTOM_ACCENT_HEX }
  }

  let rawAccent: string | null = null
  let rawCustomHex: string | null = null
  try {
    rawAccent = target.getItem(SITE_STORAGE_KEYS.accent)
    rawCustomHex = target.getItem(SITE_STORAGE_KEYS.customAccentHex)
  } catch {
    return { accent: 'standard', customAccentHex: DEFAULT_CUSTOM_ACCENT_HEX }
  }

  const migrated = migrateStoredAccentState(rawAccent, rawCustomHex)
  try {
    if (target.getItem(SITE_STORAGE_KEYS.legacyTone) !== null) {
      target.removeItem(SITE_STORAGE_KEYS.legacyTone)
    }
    if (target.getItem(SITE_STORAGE_KEYS.legacyHole) !== null) {
      target.removeItem(SITE_STORAGE_KEYS.legacyHole)
    }
    if (migrated.migratedFromLegacy) {
      target.setItem(SITE_STORAGE_KEYS.accent, migrated.accent)
      target.setItem(SITE_STORAGE_KEYS.customAccentHex, migrated.customAccentHex)
    } else if (rawAccent !== null && !isAccentId(rawAccent)) {
      target.setItem(SITE_STORAGE_KEYS.accent, migrated.accent)
    }
  } catch {
    // ignore quota errors
  }

  return { accent: migrated.accent, customAccentHex: migrated.customAccentHex }
}

function readInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined' && isThemeMode(document.documentElement.dataset.theme)) {
    return document.documentElement.dataset.theme
  }
  const stored = safeReadStorage(SITE_STORAGE_KEYS.theme)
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

function readInitialAccentBundle(): {
  readonly accent: AccentId
  readonly customAccentHex: string
} {
  const fromStorage = migrateSiteAccentStorage()
  if (typeof document !== 'undefined') {
    const attrAccent = document.documentElement.dataset.accent
    const attrCustomHex = document.documentElement.dataset.customAccentHex
    if (typeof attrAccent === 'string' && attrAccent.length > 0) {
      const migratedAttr = migrateStoredAccentState(
        attrAccent,
        attrCustomHex ?? fromStorage.customAccentHex
      )
      if (migratedAttr.migratedFromLegacy) {
        safeWriteStorage(SITE_STORAGE_KEYS.accent, migratedAttr.accent)
        safeWriteStorage(SITE_STORAGE_KEYS.customAccentHex, migratedAttr.customAccentHex)
      }
      safeRemoveStorage(SITE_STORAGE_KEYS.legacyTone)
      safeRemoveStorage(SITE_STORAGE_KEYS.legacyHole)
      delete document.documentElement.dataset.holeMode
      return {
        accent: migratedAttr.accent,
        customAccentHex: migratedAttr.customAccentHex
      }
    }
  }
  return fromStorage
}

function readInitialWallpaper(): WallpaperId {
  if (
    typeof document !== 'undefined' &&
    isWallpaperId(document.documentElement.dataset.wallpaper)
  ) {
    return document.documentElement.dataset.wallpaper
  }
  const stored = safeReadStorage(SITE_STORAGE_KEYS.wallpaper)
  return isWallpaperId(stored) ? stored : 'orbital-astrolabe'
}

function readInitialLang(): SiteLang {
  const stored = safeReadStorage(SITE_STORAGE_KEYS.lang)
  if (isSiteLang(stored)) return stored
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.language === 'string' &&
    navigator.language.length > 0
  ) {
    return navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'
  }
  if (typeof document !== 'undefined' && isSiteLang(document.documentElement.lang)) {
    return document.documentElement.lang
  }
  return 'en'
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

export function useSitePreferences(): SitePreferences {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme)
  const [accentState, setAccentBundle] = useState<{
    readonly accent: AccentId
    readonly customAccentHex: string
  }>(readInitialAccentBundle)
  const [wallpaper, setWallpaperState] = useState<WallpaperId>(readInitialWallpaper)
  const [lang, setLangState] = useState<SiteLang>(readInitialLang)

  const { accent, customAccentHex } = accentState

  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement
    delete root.dataset.holeMode
    applySiteAccentTokens(root, theme, accent, customAccentHex)
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#FFFFFF' : '#000000')
    }
  }, [theme, accent, customAccentHex])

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

  // Синхронизация при внешнем изменении dataset (например, автоматическими проверками тем и акцентов)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const root = document.documentElement
    const observer = new MutationObserver(() => {
      const attrTheme = root.dataset.theme
      if (isThemeMode(attrTheme)) {
        setThemeState((prev) => (prev === attrTheme ? prev : attrTheme))
      }
      const attrAccent = root.dataset.accent
      const attrHex = root.dataset.customAccentHex
      if (typeof attrAccent === 'string' && attrAccent.length > 0) {
        setAccentBundle((prev) => {
          const migrated = migrateStoredAccentState(
            attrAccent,
            attrHex ?? prev.customAccentHex
          )
          if (
            prev.accent === migrated.accent &&
            prev.customAccentHex === migrated.customAccentHex
          ) {
            return prev
          }
          return {
            accent: migrated.accent,
            customAccentHex: migrated.customAccentHex
          }
        })
      }
      const attrWallpaper = root.dataset.wallpaper
      if (isWallpaperId(attrWallpaper)) {
        setWallpaperState((prev) => (prev === attrWallpaper ? prev : attrWallpaper))
      }
    })
    observer.observe(root, {
      attributes: true,
      attributeFilter: [
        'data-theme',
        'data-accent',
        'data-custom-accent-hex',
        'data-wallpaper'
      ]
    })
    return () => observer.disconnect()
  }, [])

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next)
    safeWriteStorage(SITE_STORAGE_KEYS.theme, next)
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark'
      safeWriteStorage(SITE_STORAGE_KEYS.theme, next)
      return next
    })
  }, [])

  const setAccent = useCallback((next: AccentId) => {
    setAccentBundle((prev) => {
      if (prev.accent === next) return prev
      return { accent: next, customAccentHex: prev.customAccentHex }
    })
    safeWriteStorage(SITE_STORAGE_KEYS.accent, next)
  }, [])

  const setCustomAccentHex = useCallback((nextHex: string) => {
    const normalized = normalizeHexColor(nextHex, DEFAULT_CUSTOM_ACCENT_HEX)
    setAccentBundle({ accent: 'custom', customAccentHex: normalized })
    safeWriteStorage(SITE_STORAGE_KEYS.accent, 'custom')
    safeWriteStorage(SITE_STORAGE_KEYS.customAccentHex, normalized)
  }, [])

  const setWallpaper = useCallback((next: WallpaperId) => {
    setWallpaperState(next)
    safeWriteStorage(SITE_STORAGE_KEYS.wallpaper, next)
  }, [])

  const toggleWallpaper = useCallback(() => {
    setWallpaperState((prev) => {
      const idx = WALLPAPER_IDS.indexOf(prev)
      const next: WallpaperId =
        WALLPAPER_IDS[(idx + 1) % WALLPAPER_IDS.length] ?? 'orbital-astrolabe'
      safeWriteStorage(SITE_STORAGE_KEYS.wallpaper, next)
      return next
    })
  }, [])

  const setLang = useCallback((next: SiteLang) => {
    setLangState(next)
    safeWriteStorage(SITE_STORAGE_KEYS.lang, next)
  }, [])

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: SiteLang = prev === 'ru' ? 'en' : 'ru'
      safeWriteStorage(SITE_STORAGE_KEYS.lang, next)
      return next
    })
  }, [])

  return {
    theme,
    accent,
    customAccentHex,
    wallpaper,
    lang,
    setTheme,
    toggleTheme,
    setAccent,
    setCustomAccentHex,
    setWallpaper,
    toggleWallpaper,
    setLang,
    toggleLang
  }
}
