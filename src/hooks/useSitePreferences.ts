import { useCallback, useEffect, useRef, useState } from 'react'
import {
  isSiteLang,
  isThemeAccent,
  isThemeMode,
  isThemeTone,
  isWallpaperId,
  WALLPAPER_IDS,
  type SiteLang,
  type SurfaceMode,
  type ThemeAccent,
  type ThemeMode,
  type ThemeTone,
  type WallpaperId
} from '../types/theme'
import {
  syncInitialHoleMorph,
  triggerHoleModeMorph,
  type MorphOrigin
} from '../utils/surfaceMorphBus'

const STORAGE_KEYS = {
  theme: 'ideal-site:theme',
  hole: 'ideal-site:hole',
  accent: 'ideal-site:accent',
  tone: 'ideal-site:tone',
  wallpaper: 'ideal-site:wallpaper',
  lang: 'ideal-site:lang'
} as const

export interface SitePreferences {
  readonly theme: ThemeMode
  readonly surface: SurfaceMode
  readonly accent: ThemeAccent
  readonly tone: ThemeTone
  readonly wallpaper: WallpaperId
  readonly lang: SiteLang
  readonly surfaceSwitching: boolean
  readonly setTheme: (next: ThemeMode) => void
  readonly toggleTheme: () => void
  readonly setSurface: (next: SurfaceMode, origin?: MorphOrigin) => void
  readonly toggleSurface: (origin?: MorphOrigin) => void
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

function readInitialSurface(): SurfaceMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.holeMode
    if (attr === '1') return 'hole'
    if (attr === '0') return 'glass'
  }
  return safeReadStorage(STORAGE_KEYS.hole) === '1' ? 'hole' : 'glass'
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
  if (typeof document !== 'undefined' && isSiteLang(document.documentElement.lang)) {
    return document.documentElement.lang
  }
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    return navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'
  }
  return 'ru'
}

const SPATIAL_DELAY_SELECTOR =
  '.site-header, .hero-eyebrow, .hero-matrix-bar, .preview-window, .preview-side-widget, .chat-msg, .preview-typing-bar, .bento-card, .pricing-card, .donate-banner, .site-footer, .surface-popover'

function applySpatialDelays(originX: number, originY: number, maxRadius: number): HTMLElement[] {
  if (typeof document === 'undefined' || typeof window === 'undefined') return []
  const vw = window.innerWidth
  const vh = window.innerHeight
  const nodes = document.querySelectorAll(SPATIAL_DELAY_SELECTOR)
  const measured: { el: HTMLElement; delayMs: number }[] = []

  // Phase 1: batch READ_LAYOUT
  for (const node of nodes) {
    if (!(node instanceof HTMLElement)) continue
    const r = node.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    if (r.bottom < -40 || r.top > vh + 40 || r.right < -40 || r.left > vw + 40) continue
    const cx = r.left + r.width * 0.5
    const cy = r.top + r.height * 0.5
    const dist = Math.hypot(cx - originX, cy - originY)
    const ratio = Math.max(0, Math.min(1, dist / Math.max(1, maxRadius)))
    measured.push({ el: node, delayMs: Math.round(ratio * 165) })
  }

  // Phase 2: batch WRITE_DOM
  const touched: HTMLElement[] = []
  for (const item of measured) {
    item.el.style.setProperty('--hole-delay', `${String(item.delayMs)}ms`)
    touched.push(item.el)
  }
  return touched
}

export function useSitePreferences(): SitePreferences {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme)
  const [surface, setSurfaceState] = useState<SurfaceMode>(readInitialSurface)
  const [accent, setAccentState] = useState<ThemeAccent>(readInitialAccent)
  const [tone, setToneState] = useState<ThemeTone>(readInitialTone)
  const [wallpaper, setWallpaperState] = useState<WallpaperId>(readInitialWallpaper)
  const [lang, setLangState] = useState<SiteLang>(readInitialLang)
  const [surfaceSwitching, setSurfaceSwitching] = useState(false)
  const switchTimerRef = useRef<number | null>(null)
  const touchedDelayElsRef = useRef<HTMLElement[]>([])

  const clearTransitionArtifacts = useCallback(() => {
    if (typeof document !== 'undefined') {
      delete document.documentElement.dataset.holeTransition
    }
    for (const el of touchedDelayElsRef.current) {
      el.style.removeProperty('--hole-delay')
    }
    touchedDelayElsRef.current = []
  }, [])

  const triggerSurfaceFx = useCallback(
    (nextSurface: SurfaceMode, origin?: MorphOrigin) => {
      const targetHole = nextSurface === 'hole'
      const info = triggerHoleModeMorph(targetHole, origin)
      if (typeof document !== 'undefined') {
        clearTransitionArtifacts()
        touchedDelayElsRef.current = applySpatialDelays(info.originX, info.originY, info.maxRadius)
        const root = document.documentElement
        root.style.setProperty('--hole-origin-x', `${String(Math.round(info.originX))}px`)
        root.style.setProperty('--hole-origin-y', `${String(Math.round(info.originY))}px`)
        root.dataset.holeTransition = targetHole ? 'enter' : 'exit'
      }
      setSurfaceSwitching(true)
      if (switchTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(switchTimerRef.current)
      }
      if (typeof window !== 'undefined') {
        switchTimerRef.current = window.setTimeout(() => {
          setSurfaceSwitching(false)
          clearTransitionArtifacts()
          switchTimerRef.current = null
        }, info.durationMs + 24)
      }
    },
    [clearTransitionArtifacts]
  )

  useEffect(() => {
    syncInitialHoleMorph(surface === 'hole')
  }, [surface])

  useEffect(() => {
    return () => {
      if (switchTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(switchTimerRef.current)
      }
      clearTransitionArtifacts()
    }
  }, [clearTransitionArtifacts])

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
    const nextHole = surface === 'hole' ? '1' : '0'
    if (root.dataset.holeMode !== nextHole) {
      root.dataset.holeMode = nextHole
    }
  }, [surface])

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
        : 'IDEal — Local IDE for Windows'
  }, [lang])

  // Синхронизация при внешнем изменении dataset (например, автоматическими проверками матриц)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const root = document.documentElement
    const observer = new MutationObserver(() => {
      const attrTheme = root.dataset.theme
      if (isThemeMode(attrTheme)) {
        setThemeState((prev) => (prev === attrTheme ? prev : attrTheme))
      }
      const attrHole = root.dataset.holeMode
      if (attrHole === '1' || attrHole === '0') {
        const nextSurface: SurfaceMode = attrHole === '1' ? 'hole' : 'glass'
        setSurfaceState((prev) => {
          if (prev !== nextSurface) {
            syncInitialHoleMorph(nextSurface === 'hole')
          }
          return prev === nextSurface ? prev : nextSurface
        })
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
      attributeFilter: ['data-theme', 'data-hole-mode', 'data-accent', 'data-tone', 'data-wallpaper']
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

  const setSurface = useCallback(
    (next: SurfaceMode, origin?: MorphOrigin) => {
      setSurfaceState((prev) => {
        if (prev !== next) {
          triggerSurfaceFx(next, origin)
        }
        return next
      })
      safeWriteStorage(STORAGE_KEYS.hole, next === 'hole' ? '1' : '0')
    },
    [triggerSurfaceFx]
  )

  const toggleSurface = useCallback(
    (origin?: MorphOrigin) => {
      setSurfaceState((prev) => {
        const next: SurfaceMode = prev === 'glass' ? 'hole' : 'glass'
        triggerSurfaceFx(next, origin)
        safeWriteStorage(STORAGE_KEYS.hole, next === 'hole' ? '1' : '0')
        return next
      })
    },
    [triggerSurfaceFx]
  )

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
    surface,
    accent,
    tone,
    wallpaper,
    lang,
    surfaceSwitching,
    setTheme,
    toggleTheme,
    setSurface,
    toggleSurface,
    setAccent,
    setTone,
    toggleTone,
    setWallpaper,
    toggleWallpaper,
    setLang,
    toggleLang
  }
}
