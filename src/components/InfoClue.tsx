import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties
} from 'react'
import { createPortal } from 'react-dom'
import { masterFrameScheduler } from '../utils/frameScheduler'
import { computeInfoCluePlacement } from '../utils/infoCluePosition'

type CluePhase = 'closed' | 'entering' | 'open' | 'exiting'

interface ClueAnchorInlineStyle extends CSSProperties {
  readonly width?: string
  readonly transform?: string
}

interface ClueCardInlineStyle extends CSSProperties {
  readonly '--clue-origin-x'?: string
  readonly '--clue-origin-y'?: string
}

interface ActiveClueState {
  activeId: string | null
  pinned: boolean
  instant: boolean
  lastClosedAt: number
}

const INSTANT_WINDOW_MS = 260
const HOVER_CLOSE_DELAY_MS = 140
const EXIT_DURATION_MS = 160

const clueState: ActiveClueState = {
  activeId: null,
  pinned: false,
  instant: false,
  lastClosedAt: 0
}

const clueListeners = new Set<() => void>()

function emitClueChange(): void {
  for (const listener of clueListeners) {
    listener()
  }
}

function activateClue(id: string, pinned: boolean): void {
  if (clueState.activeId === id) {
    clueState.pinned = pinned
    emitClueChange()
    return
  }
  const now = Date.now()
  const switchingFromOther = clueState.activeId !== null && clueState.activeId !== id
  const recentClose = clueState.activeId === null && now - clueState.lastClosedAt <= INSTANT_WINDOW_MS
  clueState.instant = switchingFromOther || recentClose
  clueState.activeId = id
  clueState.pinned = pinned
  emitClueChange()
}

function deactivateClue(id?: string): void {
  if (id !== undefined && clueState.activeId !== id) return
  if (clueState.activeId === null) return
  clueState.activeId = null
  clueState.pinned = false
  clueState.lastClosedAt = Date.now()
  emitClueChange()
}

function isFineHoverPointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

export interface InfoClueProps {
  readonly title: string
  readonly body: string
  readonly bullets?: readonly string[]
  readonly ariaLabel?: string
  readonly testId?: string
}

export const InfoClue = memo(function InfoClue({
  title,
  body,
  bullets,
  ariaLabel,
  testId
}: InfoClueProps): React.JSX.Element {
  const clueId = useId()
  const cardId = `${clueId}-card`
  const [phase, setPhase] = useState<CluePhase>('closed')
  const [isInstant, setIsInstant] = useState(false)
  const [placement, setPlacement] = useState<'top' | 'bottom'>('bottom')
  const [anchorStyle, setAnchorStyle] = useState<ClueAnchorInlineStyle>({})
  const [cardStyle, setCardStyle] = useState<ClueCardInlineStyle>({})

  const triggerRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const cardHeightRef = useRef<number>(148)
  const enterRafRef = useRef<number | null>(null)
  const exitTimerRef = useRef<number | null>(null)
  const hoverCloseTimerRef = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (enterRafRef.current !== null) {
      window.cancelAnimationFrame(enterRafRef.current)
      enterRafRef.current = null
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current)
      exitTimerRef.current = null
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current)
      hoverCloseTimerRef.current = null
    }
  }, [])

  const syncPosition = useCallback((measureCardDom = false) => {
    const trigger = triggerRef.current
    if (!trigger || typeof window === 'undefined') return
    const trigRect = trigger.getBoundingClientRect()
    const cardEl = cardRef.current
    if (measureCardDom && cardEl) {
      cardHeightRef.current = Math.max(88, cardEl.offsetHeight)
    }
    const measuredHeight = cardEl ? Math.max(88, cardHeightRef.current) : 148
    const computed = computeInfoCluePlacement({
      trigger: trigRect,
      cardWidth: 312,
      cardHeight: measuredHeight,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      margin: 12,
      gap: 10
    })
    setPlacement(computed.placement)
    setAnchorStyle({
      width: `${String(computed.width)}px`,
      transform: `translate3d(${String(computed.left)}px, ${String(computed.top)}px, 0)`
    })
    setCardStyle({
      '--clue-origin-x': `${String(computed.originX)}px`,
      '--clue-origin-y': computed.originY
    })
  }, [])

  useEffect(() => {
    const handleSync = (): void => {
      const isNowActive = clueState.activeId === clueId
      if (isNowActive) {
        if (exitTimerRef.current !== null) {
          window.clearTimeout(exitTimerRef.current)
          exitTimerRef.current = null
        }
        if (hoverCloseTimerRef.current !== null) {
          window.clearTimeout(hoverCloseTimerRef.current)
          hoverCloseTimerRef.current = null
        }
        const instantFlag = clueState.instant
        cardHeightRef.current = 148
        setIsInstant(instantFlag)
        syncPosition(false)
        if (instantFlag || (typeof document !== 'undefined' && document.hidden)) {
          setPhase('open')
        } else {
          setPhase('entering')
          if (enterRafRef.current !== null) {
            window.cancelAnimationFrame(enterRafRef.current)
          }
          enterRafRef.current = window.requestAnimationFrame(() => {
            setPhase('open')
            enterRafRef.current = null
          })
        }
      } else {
        if (enterRafRef.current !== null) {
          window.cancelAnimationFrame(enterRafRef.current)
          enterRafRef.current = null
        }
        setPhase((current) => {
          if (current === 'closed') return 'closed'
          // При мгновенном переключении на другой (i) закрываем без задержки
          if (clueState.activeId !== null) {
            return 'closed'
          }
          if (current === 'exiting') return 'exiting'
          exitTimerRef.current = window.setTimeout(() => {
            setPhase('closed')
            exitTimerRef.current = null
          }, EXIT_DURATION_MS)
          return 'exiting'
        })
      }
    }

    clueListeners.add(handleSync)
    return () => {
      clueListeners.delete(handleSync)
      clearTimers()
      if (clueState.activeId === clueId) {
        deactivateClue(clueId)
      }
    }
  }, [clueId, clearTimers, syncPosition])

  useLayoutEffect(() => {
    if (phase === 'closed') return
    syncPosition(true)
  }, [phase, title, body, bullets, syncPosition])

  useEffect(() => {
    if (phase === 'closed') return

    const cardEl = cardRef.current
    const ro =
      cardEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const h = entries[0]?.borderBoxSize?.[0]?.blockSize ?? entries[0]?.contentRect.height ?? 0
            if (h > 40) {
              cardHeightRef.current = Math.max(88, Math.round(h))
            }
          })
        : null
    if (cardEl && ro) {
      ro.observe(cardEl)
    }

    const readSub = masterFrameScheduler.subscribe(
      'READ_LAYOUT',
      () => {
        readSub.setActive(false)
        syncPosition(false)
      },
      false
    )

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        deactivateClue(clueId)
        triggerRef.current?.focus()
      }
    }

    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target
      if (!(target instanceof Node)) return
      if (triggerRef.current?.contains(target) || cardRef.current?.contains(target)) {
        return
      }
      deactivateClue(clueId)
    }

    const onViewportChange = (): void => {
      readSub.setActive(true)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('resize', onViewportChange, { passive: true })
    window.addEventListener('scroll', onViewportChange, { passive: true, capture: true })

    return () => {
      ro?.disconnect()
      readSub.unsubscribe()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('scroll', onViewportChange, true)
    }
  }, [phase, clueId, syncPosition])

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      if (clueState.activeId === clueId && clueState.pinned) {
        deactivateClue(clueId)
      } else {
        activateClue(clueId, true)
      }
    },
    [clueId]
  )

  const handleMouseEnter = useCallback(() => {
    if (!isFineHoverPointer()) return
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current)
      hoverCloseTimerRef.current = null
    }
    if (clueState.activeId !== clueId) {
      activateClue(clueId, false)
    }
  }, [clueId])

  const scheduleHoverClose = useCallback(() => {
    if (!isFineHoverPointer()) return
    if (clueState.activeId !== clueId || clueState.pinned) return
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current)
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null
      if (clueState.activeId === clueId && !clueState.pinned) {
        deactivateClue(clueId)
      }
    }, HOVER_CLOSE_DELAY_MS)
  }, [clueId])

  const cancelHoverClose = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current)
      hoverCloseTimerRef.current = null
    }
  }, [])

  const isVisible = phase !== 'closed'
  const isOpenOrEntering = phase === 'open' || phase === 'entering'

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`info-clue-trigger ${isOpenOrEntering ? 'is-active' : ''}`}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={scheduleHoverClose}
        aria-expanded={isOpenOrEntering}
        aria-controls={isVisible ? cardId : undefined}
        aria-label={ariaLabel ?? title}
        data-testid={testId ?? 'info-clue-trigger'}
      >
        <span className="info-clue-circle" aria-hidden="true">
          i
        </span>
      </button>

      {isVisible && typeof document !== 'undefined'
        ? createPortal(
            <div className="info-clue-anchor" style={anchorStyle}>
              <div
                ref={cardRef}
                id={cardId}
                role="dialog"
                aria-label={title}
                className={`info-clue-card phase-${phase} placement-${placement}`}
                data-instant={isInstant ? '1' : '0'}
                data-placement={placement}
                data-testid="info-clue-card"
                style={cardStyle}
                onMouseEnter={cancelHoverClose}
                onMouseLeave={scheduleHoverClose}
              >
                <strong className="info-clue-title">{title}</strong>
                <p className="info-clue-body">{body}</p>
                {bullets && bullets.length > 0 ? (
                  <ul className="info-clue-list">
                    {bullets.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  )
})
