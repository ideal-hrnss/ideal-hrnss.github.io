import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Gamepad2,
  GitBranch,
  Globe,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Terminal
} from 'lucide-react'
import type { PreviewTabId, SiteDictionary } from '../i18n/translations'
import { masterFrameScheduler } from '../utils/frameScheduler'
import { IdealLogoMark } from './IdealLogoMark'

export interface IdealPreviewWindowProps {
  dict: SiteDictionary
}

const TAB_ORDER: readonly PreviewTabId[] = ['chat', 'browser', 'spiderweb', 'gamelounge'] as const

export const IdealPreviewWindow = memo(function IdealPreviewWindow({
  dict
}: IdealPreviewWindowProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<PreviewTabId>('chat')
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const [sceneKey, setSceneKey] = useState(0)

  const shellRef = useRef<HTMLDivElement>(null)
  const tabBtnRefs = useRef<Record<PreviewTabId, HTMLButtonElement | null>>({
    chat: null,
    browser: null,
    spiderweb: null,
    gamelounge: null
  })
  const touchSwipeRef = useRef<{ x: number; y: number } | null>(null)
  const pointerStateRef = useRef({
    targetX: 50,
    targetY: 20,
    currentX: 50,
    currentY: 20,
    active: false
  })

  const activeIndex = Math.max(0, TAB_ORDER.indexOf(activeTab))

  const handleSelectTab = useCallback(
    (nextTab: PreviewTabId, focusTab = false) => {
      if (nextTab !== activeTab) {
        const prevIdx = TAB_ORDER.indexOf(activeTab)
        const nextIdx = TAB_ORDER.indexOf(nextTab)
        setDirection(nextIdx >= prevIdx ? 'forward' : 'backward')
        setActiveTab(nextTab)
        setSceneKey((n) => n + 1)
      }
      if (focusTab) {
        tabBtnRefs.current[nextTab]?.focus()
      }
    },
    [activeTab]
  )

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      const len = TAB_ORDER.length
      if (len === 0) return
      let nextIdx: number | null = null
      if (e.key === 'ArrowRight') {
        nextIdx = (activeIndex + 1) % len
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (activeIndex - 1 + len) % len
      } else if (e.key === 'Home') {
        nextIdx = 0
      } else if (e.key === 'End') {
        nextIdx = len - 1
      }
      if (nextIdx !== null) {
        e.preventDefault()
        const targetTab = TAB_ORDER[nextIdx]
        if (targetTab) {
          handleSelectTab(targetTab, true)
        }
      }
    },
    [activeIndex, handleSelectTab]
  )

  const handleStageTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0]
    if (!touch) return
    touchSwipeRef.current = { x: touch.clientX, y: touch.clientY }
  }, [])

  const handleStageTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = touchSwipeRef.current
      touchSwipeRef.current = null
      const touch = e.changedTouches[0]
      if (!start || !touch) return
      const dx = touch.clientX - start.x
      const dy = touch.clientY - start.y
      if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.2) return
      const nextIdx = dx < 0 ? activeIndex + 1 : activeIndex - 1
      const targetTab = TAB_ORDER[nextIdx]
      if (targetTab) {
        handleSelectTab(targetTab)
      }
    },
    [activeIndex, handleSelectTab]
  )

  const handleStageTouchCancel = useCallback(() => {
    touchSwipeRef.current = null
  }, [])

  // Specular Rim Spotlight строго под @media (hover: hover) and (pointer: fine) через MasterFrameScheduler
  useEffect(() => {
    const shell = shellRef.current
    if (!shell) return
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!finePointer.matches || reducedMotion.matches) return

    let pendingWrite = false
    const compositeSub = masterFrameScheduler.subscribe(
      'COMPOSITE_FX',
      ({ dtSec }) => {
        const st = pointerStateRef.current
        const lerp = 1 - Math.exp(-12 * dtSec)
        st.currentX += (st.targetX - st.currentX) * lerp
        st.currentY += (st.targetY - st.currentY) * lerp
        pendingWrite = true
        const settled =
          !st.active &&
          Math.abs(st.targetX - st.currentX) < 0.25 &&
          Math.abs(st.targetY - st.currentY) < 0.25
        if (settled) {
          compositeSub.setActive(false)
          writeSub.setActive(false)
        }
      },
      false
    )

    const writeSub = masterFrameScheduler.subscribe(
      'WRITE_DOM',
      () => {
        if (!pendingWrite) return
        pendingWrite = false
        const st = pointerStateRef.current
        shell.style.setProperty('--spot-x', `${st.currentX.toFixed(1)}%`)
        shell.style.setProperty('--spot-y', `${st.currentY.toFixed(1)}%`)
        shell.style.setProperty('--spot-alpha', st.active ? '1' : '0')
      },
      false
    )

    const onPointerMove = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return
      const rect = shell.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      pointerStateRef.current.targetX = ((e.clientX - rect.left) / rect.width) * 100
      pointerStateRef.current.targetY = ((e.clientY - rect.top) / rect.height) * 100
      pointerStateRef.current.active = true
      compositeSub.setActive(true)
      writeSub.setActive(true)
    }

    const onPointerLeave = (): void => {
      pointerStateRef.current.active = false
      compositeSub.setActive(true)
      writeSub.setActive(true)
    }

    shell.addEventListener('pointermove', onPointerMove, { passive: true })
    shell.addEventListener('pointerleave', onPointerLeave, { passive: true })
    return () => {
      compositeSub.unsubscribe()
      writeSub.unsubscribe()
      shell.removeEventListener('pointermove', onPointerMove)
      shell.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [])

  const t = dict.preview

  return (
    <div
      ref={shellRef}
      className="preview-window surface-card"
      data-testid="ideal-preview-window"
      data-active-tab={activeTab}
    >
      <span key={`rim-${String(sceneKey)}`} className="preview-rim-ignition" aria-hidden="true" />
      <div className="preview-titlebar">
        <div className="preview-titlebar-left">
          <IdealLogoMark size={18} variant="glyph" />
          <span className="preview-brand-label">{t.windowBadge}</span>
          <span className="preview-workspace-path">{t.activeWorkspace}</span>
        </div>

        <div className="preview-window-dots" aria-hidden="true">
          <span className="win-dot" />
          <span className="win-dot" />
          <span className="win-dot win-dot--accent" />
        </div>
      </div>

      <div className="preview-tabs-bar" role="tablist" aria-label={dict.a11y.previewTabs}>
        <div
          className="preview-tab-indicator"
          style={{
            transform: `translate3d(${String(activeIndex * 100)}%, 0, 0)`
          }}
          aria-hidden="true"
        />
        {TAB_ORDER.map((tabId) => {
          const isSelected = activeTab === tabId
          const tabMeta = t.tabs[tabId]
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabBtnRefs.current[tabId] = el
              }}
              type="button"
              role="tab"
              id={`preview-tab-${tabId}`}
              tabIndex={isSelected ? 0 : -1}
              aria-selected={isSelected}
              aria-controls={`preview-panel-${tabId}`}
              className={`preview-tab-btn ${isSelected ? 'is-active' : ''}`}
              onClick={() => handleSelectTab(tabId)}
              onKeyDown={handleTabKeyDown}
              data-testid={`preview-tab-${tabId}`}
            >
              {tabId === 'chat' ? <MessageSquare size={15} aria-hidden="true" /> : null}
              {tabId === 'browser' ? <Globe size={15} aria-hidden="true" /> : null}
              {tabId === 'spiderweb' ? <GitBranch size={15} aria-hidden="true" /> : null}
              {tabId === 'gamelounge' ? <Gamepad2 size={15} aria-hidden="true" /> : null}
              <span className="preview-tab-full">{tabMeta.label}</span>
              <span className="preview-tab-short">{tabMeta.shortLabel}</span>
            </button>
          )
        })}
      </div>

      <div
        className="preview-stage"
        data-testid="preview-stage"
        onTouchStart={handleStageTouchStart}
        onTouchEnd={handleStageTouchEnd}
        onTouchCancel={handleStageTouchCancel}
      >
        {TAB_ORDER.map((tabId) => {
          const isActive = activeTab === tabId
          const panelKey = isActive ? `${tabId}-${String(sceneKey)}` : tabId
          return (
            <div
              key={panelKey}
              id={`preview-panel-${tabId}`}
              role="tabpanel"
              aria-labelledby={`preview-tab-${tabId}`}
              aria-hidden={!isActive}
              className={`preview-scene ${isActive ? `is-active dir-${direction}` : 'is-inactive'}`}
            >
              {tabId === 'chat' ? (
                <div className="scene-chat">
                  <div className="scene-meta-row">
                    <span className="scene-chip scene-chip--accent">
                      <Sparkles size={13} aria-hidden="true" />
                      {t.tabs.chat.pillMeta}
                    </span>
                    <span className="scene-chip">
                      <CheckCircle2 size={13} aria-hidden="true" />
                      {t.tabs.chat.statusChip}
                    </span>
                  </div>

                  <div className="chat-msg chat-msg--user">
                    <span className="chat-msg-role">You</span>
                    <p>{t.tabs.chat.userPrompt}</p>
                  </div>

                  <div className="chat-msg chat-msg--assistant">
                    <div className="chat-assistant-head">
                      <span className="chat-msg-role chat-msg-role--accent">{t.tabs.chat.modelChip}</span>
                      <span className="mono-badge">{t.tabs.chat.diffAdded}</span>
                    </div>
                    <strong className="chat-assistant-title">{t.tabs.chat.assistantTitle}</strong>
                    <p className="chat-assistant-body">{t.tabs.chat.assistantBody}</p>
                    <div className="chat-diff-bar">
                      <Terminal size={14} aria-hidden="true" />
                      <code>{t.tabs.chat.diffFile}</code>
                      <span className="diff-pill-ok">✓</span>
                    </div>
                  </div>
                </div>
              ) : null}

              {tabId === 'browser' ? (
                <div className="scene-browser">
                  <div className="browser-url-bar">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <code className="browser-address">{t.tabs.browser.address}</code>
                    <span className="scene-chip scene-chip--accent">{t.tabs.browser.badge}</span>
                  </div>

                  <div className="browser-split">
                    <div className="browser-viewport-mock">
                      <div className="browser-mock-top">
                        <span className="browser-mock-pill" />
                        <span className="browser-mock-pill browser-mock-pill--short" />
                      </div>
                      <div className="browser-mock-hero">
                        <IdealLogoMark size={30} variant="glyph" />
                        <div className="browser-mock-lines">
                          <span className="mock-line mock-line--lg" />
                          <span className="mock-line mock-line--md" />
                        </div>
                      </div>
                      <p className="browser-agent-note">{t.tabs.browser.agentNote}</p>
                    </div>

                    <div className="browser-checklist">
                      <div className="browser-check-item">
                        <span className="check-dot" aria-hidden="true" />
                        <span>{t.tabs.browser.actionOne}</span>
                      </div>
                      <div className="browser-check-item">
                        <span className="check-dot" aria-hidden="true" />
                        <span>{t.tabs.browser.actionTwo}</span>
                      </div>
                      <div className="browser-check-item">
                        <span className="check-dot" aria-hidden="true" />
                        <span>{t.tabs.browser.actionThree}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {tabId === 'spiderweb' ? (
                <div className="scene-spiderweb">
                  <div className="scene-meta-row">
                    <span className="scene-chip scene-chip--accent">
                      <GitBranch size={13} aria-hidden="true" />
                      {t.tabs.spiderweb.pillMeta}
                    </span>
                    <span className="mono-badge">{t.tabs.spiderweb.rootBranch}</span>
                  </div>

                  <div className="worktree-grid">
                    <div className="worktree-node">
                      <div className="worktree-node-head">
                        <code>{t.tabs.spiderweb.worktreeA}</code>
                        <span className="wt-status wt-status--done">{t.tabs.spiderweb.stateReady}</span>
                      </div>
                      <div className="wt-progress-track" aria-hidden="true">
                        <span className="wt-progress-fill" style={{ width: '100%' }} />
                      </div>
                    </div>

                    <div className="worktree-node">
                      <div className="worktree-node-head">
                        <code>{t.tabs.spiderweb.worktreeB}</code>
                        <span className="wt-status wt-status--active">{t.tabs.spiderweb.stateRunning}</span>
                      </div>
                      <div className="wt-progress-track" aria-hidden="true">
                        <span className="wt-progress-fill wt-progress-fill--pulse" style={{ width: '74%' }} />
                      </div>
                    </div>

                    <div className="worktree-node">
                      <div className="worktree-node-head">
                        <code>{t.tabs.spiderweb.worktreeC}</code>
                        <span className="wt-status">{t.tabs.spiderweb.stateReview}</span>
                      </div>
                      <div className="wt-progress-track" aria-hidden="true">
                        <span className="wt-progress-fill" style={{ width: '88%' }} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {tabId === 'gamelounge' ? (
                <div className="scene-gamelounge">
                  <div className="scene-meta-row">
                    <span className="scene-chip scene-chip--accent">
                      <Gamepad2 size={13} aria-hidden="true" />
                      {t.tabs.gamelounge.pillMeta}
                    </span>
                  </div>

                  <div className="lounge-copy">
                    <strong>{t.tabs.gamelounge.heading}</strong>
                    <p>{t.tabs.gamelounge.subtitle}</p>
                  </div>

                  <div className="lounge-cards-grid">
                    {[
                      t.tabs.gamelounge.cardOne,
                      t.tabs.gamelounge.cardTwo,
                      t.tabs.gamelounge.cardThree,
                      t.tabs.gamelounge.cardFour
                    ].map((gameTitle, index) => (
                      <div key={gameTitle} className="lounge-card">
                        <span className="lounge-card-num">0{String(index + 1)}</span>
                        <span className="lounge-card-title">{gameTitle}</span>
                        <span className="lounge-card-tag">{t.tabs.gamelounge.readyTag}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
})
