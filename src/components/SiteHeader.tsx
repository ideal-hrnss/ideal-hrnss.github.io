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
import { ACCENT_SPECS, getAccentHex } from '../types/theme'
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
    const width = Math.min(312, Math.max(260, vw - 24))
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
        <div className="site-header glass-capsule" data-testid="site-header">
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
              onClick={prefs.toggleSurface}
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
                  onClick={() => prefs.setSurface('glass')}
                  data-testid="style-surface-glass"
                >
                  {dict.stylePopover.glass}
                </button>
                <button
                  type="button"
                  className={`seg-btn ${prefs.surface === 'hole' ? 'is-active' : ''}`}
                  onClick={() => prefs.setSurface('hole')}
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
              <div className="segmented-pair segmented-pair--stack">
                <button
                  type="button"
                  className={`seg-btn ${prefs.wallpaper === 'orbital-astrolabe' ? 'is-active' : ''}`}
                  onClick={() => prefs.setWallpaper('orbital-astrolabe')}
                  data-testid="style-wallpaper-orbital-astrolabe"
                >
                  {dict.stylePopover.astrolabe}
                </button>
                <button
                  type="button"
                  className={`seg-btn ${prefs.wallpaper === 'kinetic-silk' ? 'is-active' : ''}`}
                  onClick={() => prefs.setWallpaper('kinetic-silk')}
                  data-testid="style-wallpaper-kinetic-silk"
                >
                  {dict.stylePopover.silk}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  )
})
