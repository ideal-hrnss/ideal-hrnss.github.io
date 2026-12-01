import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties
} from 'react'
import { Download, Layers, Moon, Palette, Sparkles, Sun, X } from 'lucide-react'
import type { SitePreferences } from '../hooks/useSitePreferences'
import type { SiteDictionary } from '../i18n/translations'
import {
  ACCENT_SPECS,
  getAccentHex,
  type ThemeAccent,
  type ThemeMode,
  type ThemeTone,
  type WallpaperId
} from '../types/theme'
import { getElementCenterOrigin } from '../utils/surfaceMorphBus'
import { renderWallpaperThumbnail, WALLPAPER_CATALOG } from '../utils/wallpapers'
import { IdealLogoMark } from './IdealLogoMark'

export interface SiteHeaderProps {
  prefs: SitePreferences
  dict: SiteDictionary
  downloadUrl: string
}

type PopoverPhase = 'closed' | 'entering' | 'open' | 'exiting'

interface PopoverInlineStyle extends CSSProperties {
  readonly '--popover-origin-x'?: string
}

interface WallpaperTilePreviewProps {
  readonly id: WallpaperId
  readonly badge: string
  readonly shortName: string
  readonly fullName: string
  readonly active: boolean
  readonly themeMode: ThemeMode
  readonly themeAccent: ThemeAccent
  readonly themeTone: ThemeTone
  readonly onSelect: (id: WallpaperId) => void
}

const WallpaperTilePreview = memo(function WallpaperTilePreview({
  id,
  badge,
  shortName,
  fullName,
  active,
  themeMode,
  themeAccent,
  themeTone,
  onSelect
}: WallpaperTilePreviewProps): React.JSX.Element {
  const hostRef = useRef<HTMLButtonElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const draw = (): void => {
      // Используем неискажённый CSS-трансформацией clientWidth
      const w = Math.max(136, Math.round(host.clientWidth || 156))
      const h = Math.round((w * 9) / 16)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const bw = Math.max(1, Math.round(w * dpr))
      const bh = Math.max(1, Math.round(h * dpr))
      if (canvas.width !== bw) canvas.width = bw
      if (canvas.height !== bh) canvas.height = bh
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      renderWallpaperThumbnail(ctx, id, w, h, themeMode, themeAccent, themeTone)
    }

    draw()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      draw()
    })
    ro.observe(host)
    return () => ro.disconnect()
  }, [id, themeMode, themeAccent, themeTone])

  return (
    <button
      ref={hostRef}
      type="button"
      className={`wallpaper-tile-btn ${active ? 'is-active' : ''}`}
      onClick={() => onSelect(id)}
      aria-pressed={active}
      title={fullName}
      data-testid={`style-wallpaper-${id}`}
    >
      <canvas ref={canvasRef} className="wallpaper-tile-canvas" aria-hidden="true" />
      <span className="wallpaper-tile-scrim" aria-hidden="true" />
      <span className="wallpaper-tile-meta">
        <code className="wallpaper-tile-badge">{badge}</code>
        <span className="wallpaper-tile-name">{shortName}</span>
      </span>
    </button>
  )
})

export const SiteHeader = memo(function SiteHeader({
  prefs,
  dict,
  downloadUrl
}: SiteHeaderProps): React.JSX.Element {
  const [popoverPhase, setPopoverPhase] = useState<PopoverPhase>('closed')
  const [popoverStyle, setPopoverStyle] = useState<PopoverInlineStyle>({})
  const shellRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const exitTimerRef = useRef<number | null>(null)
  const enterRafRef = useRef<number | null>(null)

  const syncPopoverPlacement = useCallback(() => {
    const shell = shellRef.current
    const trigger = triggerRef.current
    if (!shell || !trigger || typeof window === 'undefined') return
    const vw = window.innerWidth
    const shellRect = shell.getBoundingClientRect()
    const trigRect = trigger.getBoundingClientRect()
    const width = Math.min(356, Math.max(280, vw - 24))
    const desiredLeft = trigRect.right - width
    const clampedLeft = Math.max(12, Math.min(vw - 12 - width, desiredLeft))
    const relLeft = Math.round(clampedLeft - shellRect.left)
    const originX = Math.round(
      Math.max(20, Math.min(width - 20, trigRect.left + trigRect.width * 0.5 - clampedLeft))
    )
    setPopoverStyle({
      left: `${String(relLeft)}px`,
      right: 'auto',
      width: `${String(width)}px`,
      '--popover-origin-x': `${String(originX)}px`
    })
  }, [])

  const clearTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current)
      exitTimerRef.current = null
    }
    if (enterRafRef.current !== null) {
      window.cancelAnimationFrame(enterRafRef.current)
      enterRafRef.current = null
    }
  }, [])

  const openPopover = useCallback(() => {
    clearTimers()
    syncPopoverPlacement()
    setPopoverPhase('entering')
    enterRafRef.current = window.requestAnimationFrame(() => {
      setPopoverPhase('open')
      enterRafRef.current = null
    })
  }, [clearTimers, syncPopoverPlacement])

  const closePopover = useCallback(() => {
    clearTimers()
    setPopoverPhase((current) => {
      if (current === 'closed' || current === 'exiting') return current
      exitTimerRef.current = window.setTimeout(() => {
        setPopoverPhase('closed')
        exitTimerRef.current = null
      }, 165)
      return 'exiting'
    })
  }, [clearTimers])

  const togglePopover = useCallback(() => {
    if (popoverPhase === 'open' || popoverPhase === 'entering') {
      closePopover()
    } else {
      openPopover()
    }
  }, [popoverPhase, closePopover, openPopover])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    const root = document.documentElement
    let prevScrolled = ''
    const syncScrolled = (): void => {
      const next = window.scrollY > 12 ? '1' : '0'
      if (next !== prevScrolled) {
        prevScrolled = next
        root.dataset.scrolled = next
      }
    }
    syncScrolled()
    window.addEventListener('scroll', syncScrolled, { passive: true })
    return () => {
      window.removeEventListener('scroll', syncScrolled)
      delete root.dataset.scrolled
    }
  }, [])

  useLayoutEffect(() => {
    if (popoverPhase === 'closed') return
    syncPopoverPlacement()
  }, [popoverPhase, prefs.lang, syncPopoverPlacement])

  useEffect(() => {
    if (popoverPhase === 'closed') return

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        closePopover()
        triggerRef.current?.focus()
      }
    }

    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target
      if (!(target instanceof Node)) return
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return
      }
      closePopover()
    }

    const onResize = (): void => {
      syncPopoverPlacement()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('resize', onResize, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('resize', onResize)
    }
  }, [popoverPhase, closePopover, syncPopoverPlacement])

  const isPopoverVisible = popoverPhase !== 'closed'
  const isHole = prefs.surface === 'hole'
  const isDark = prefs.theme === 'dark'

  return (
    <header className="site-header-wrap">
      <div ref={shellRef} className="site-header-shell">
        <div
          className="site-header glass-capsule"
          data-lg-surface="header"
          data-testid="site-header"
        >
          <a href="#top" className="brand-link" aria-label="IDEal">
            <span className="brand-mark-shell">
              <IdealLogoMark size={24} variant="glyph" />
            </span>
            <span className="brand-wordmark">IDEal</span>
          </a>

          <nav className="header-nav" aria-label={dict.a11y.mainNav}>
            <a href="#features" className="header-nav-link">
              {dict.nav.features}
            </a>
            <a href="#pricing" className="header-nav-link">
              {dict.nav.pricing}
            </a>
            <a href="#legal" className="header-nav-link">
              {dict.nav.legal}
            </a>
          </nav>

          <div className="header-controls">
            <button
              type="button"
              className={`header-chip header-surface-desktop ${isHole ? 'is-active' : ''}`}
              onClick={(e) => prefs.toggleSurface(getElementCenterOrigin(e.currentTarget))}
              aria-label={dict.a11y.toggleSurface}
              aria-pressed={isHole}
              data-testid="header-surface-toggle"
            >
              <Layers size={15} aria-hidden="true" />
              <span>{isHole ? dict.stylePopover.hole : dict.stylePopover.glass}</span>
            </button>

            <button
              type="button"
              className="header-icon-btn"
              onClick={prefs.toggleTheme}
              aria-label={dict.a11y.toggleTheme}
              data-testid="header-theme-toggle"
            >
              {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            </button>

            <div className="style-popover-anchor">
              <button
                ref={triggerRef}
                type="button"
                className={`header-chip style-trigger-btn ${isPopoverVisible ? 'is-active' : ''}`}
                onClick={togglePopover}
                aria-expanded={popoverPhase === 'open' || popoverPhase === 'entering'}
                aria-controls="site-style-popover"
                aria-label={dict.a11y.openStylePanel}
                data-testid="style-popover-trigger"
              >
                <Palette size={15} aria-hidden="true" />
                <span className="style-trigger-label">{dict.nav.styleControl}</span>
                <span
                  className="accent-dot-indicator"
                  style={{ backgroundColor: getAccentHex(prefs.theme, prefs.accent, prefs.tone) }}
                  aria-hidden="true"
                />
              </button>
            </div>

            <button
              type="button"
              className="header-lang-btn"
              onClick={prefs.toggleLang}
              aria-label={dict.a11y.toggleLang}
              data-testid="lang-toggle"
            >
              <span className={prefs.lang === 'ru' ? 'is-selected' : ''}>RU</span>
              <span className="lang-sep" aria-hidden="true">
                /
              </span>
              <span className={prefs.lang === 'en' ? 'is-selected' : ''}>EN</span>
            </button>

            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="header-download-btn"
            >
              <Download size={15} aria-hidden="true" />
              <span>{dict.nav.downloadShort}</span>
            </a>
          </div>
        </div>

        {isPopoverVisible ? (
          <div
            ref={panelRef}
            id="site-style-popover"
            role="dialog"
            aria-label={dict.stylePopover.title}
            style={popoverStyle}
            className={`style-popover surface-popover phase-${popoverPhase}`}
            data-testid="style-popover"
          >
            <div className="style-popover-head">
              <span className="style-popover-title">
                <Sparkles size={14} aria-hidden="true" />
                {dict.stylePopover.title}
              </span>
              <button
                type="button"
                className="popover-close-btn"
                onClick={closePopover}
                aria-label={dict.a11y.closeStylePanel}
                data-testid="style-popover-close"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="style-section">
              <span className="style-section-label">{dict.stylePopover.surfaceLabel}</span>
              <div className="segmented-pair">
                <button
                  type="button"
                  className={`seg-btn ${prefs.surface === 'glass' ? 'is-active' : ''}`}
                  onClick={(e) => prefs.setSurface('glass', getElementCenterOrigin(e.currentTarget))}
                  data-testid="style-surface-glass"
                >
                  {dict.stylePopover.glass}
                </button>
                <button
                  type="button"
                  className={`seg-btn ${prefs.surface === 'hole' ? 'is-active' : ''}`}
                  onClick={(e) => prefs.setSurface('hole', getElementCenterOrigin(e.currentTarget))}
                  data-testid="style-surface-hole"
                >
                  {dict.stylePopover.hole}
                </button>
              </div>
            </div>

            <div className="style-section">
              <span className="style-section-label">{dict.stylePopover.themeLabel}</span>
              <div className="segmented-pair">
                <button
                  type="button"
                  className={`seg-btn ${prefs.theme === 'dark' ? 'is-active' : ''}`}
                  onClick={() => prefs.setTheme('dark')}
                  data-testid="style-theme-dark"
                >
                  {dict.stylePopover.dark}
                </button>
                <button
                  type="button"
                  className={`seg-btn ${prefs.theme === 'light' ? 'is-active' : ''}`}
                  onClick={() => prefs.setTheme('light')}
                  data-testid="style-theme-light"
                >
                  {dict.stylePopover.light}
                </button>
              </div>
            </div>

            <div className="style-section">
              <div className="style-section-row">
                <span className="style-section-label">{dict.stylePopover.accentLabel}</span>
                <div className="tone-pill-toggle" role="group" aria-label={dict.stylePopover.toneLabel}>
                  <button
                    type="button"
                    className={`tone-btn ${prefs.tone === 'acid' ? 'is-active' : ''}`}
                    onClick={() => prefs.setTone('acid')}
                    data-testid="style-tone-acid"
                  >
                    {dict.stylePopover.acid}
                  </button>
                  <button
                    type="button"
                    className={`tone-btn ${prefs.tone === 'soft' ? 'is-active' : ''}`}
                    onClick={() => prefs.setTone('soft')}
                    data-testid="style-tone-soft"
                  >
                    {dict.stylePopover.soft}
                  </button>
                </div>
              </div>
              <div className="accent-swatch-row">
                {ACCENT_SPECS.map((spec) => {
                  const swatchHex = getAccentHex(prefs.theme, spec.id, prefs.tone)
                  const label = prefs.lang === 'ru' ? spec.labelRu : spec.labelEn
                  const selected = prefs.accent === spec.id
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      className={`accent-swatch-btn ${selected ? 'is-active' : ''}`}
                      onClick={() => prefs.setAccent(spec.id)}
                      aria-label={label}
                      aria-pressed={selected}
                      title={label}
                      data-testid={`style-accent-${spec.id}`}
                    >
                      <span
                        className="accent-swatch-dot"
                        style={{ backgroundColor: swatchHex }}
                        aria-hidden="true"
                      />
                      <span className="accent-swatch-name">{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="style-section">
              <span className="style-section-label">{dict.stylePopover.wallpaperLabel}</span>
              <div className="wallpaper-preview-grid" data-testid="wallpaper-preview-grid">
                {WALLPAPER_CATALOG.map((item) => (
                  <WallpaperTilePreview
                    key={item.id}
                    id={item.id}
                    badge={item.badge}
                    shortName={item.shortName}
                    fullName={item.fullName}
                    active={prefs.wallpaper === item.id}
                    themeMode={prefs.theme}
                    themeAccent={prefs.accent}
                    themeTone={prefs.tone}
                    onSelect={prefs.setWallpaper}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  )
})
