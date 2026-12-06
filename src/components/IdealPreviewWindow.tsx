import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Crown,
  Gamepad2,
  GitBranch,
  Globe,
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Minus,
  Monitor,
  Play,
  Plus,
  RotateCw,
  ShieldCheck,
  Square,
  Terminal,
  X,
  Zap
} from 'lucide-react'
import type { PreviewTabId, SiteDictionary } from '../i18n/translations'
import { masterFrameScheduler } from '../utils/frameScheduler'
import { IdealLogoMark } from './IdealLogoMark'

export interface IdealPreviewWindowProps {
  dict: SiteDictionary
}

const TAB_ORDER: readonly PreviewTabId[] = ['chat', 'browser', 'spiderweb', 'desktop'] as const
const SWARM_CLUSTER_WEIGHTS = [100, 92, 100, 84, 96] as const

const PreviewTypingBar = memo(function PreviewTypingBar({
  placeholder,
  modelLabel,
  effortLabel,
  modeLabel,
  contextPct,
  activeKey,
  onSelectTab
}: {
  readonly placeholder: string
  readonly modelLabel: string
  readonly effortLabel: string
  readonly modeLabel: string
  readonly contextPct: string
  readonly activeKey: PreviewTabId
  readonly onSelectTab: (tab: PreviewTabId) => void
}): React.JSX.Element {
  return (
    <div
      className="preview-typing-bar"
      data-testid={`preview-typing-bar-${activeKey}`}
    >
      <div className="typing-bar-top">
        <span className="typing-bar-placeholder">{placeholder}</span>
      </div>

      <div className="typing-bar-footer">
        <div className="typing-bar-selectors" aria-hidden="true">
          <span className="typing-sel-plus">
            <Plus size={13} />
          </span>
          <span className="typing-sel-item typing-sel-item--model">
            <span className="typing-sel-text">{modelLabel}</span>
            <ChevronDown size={11} />
          </span>
          <span className="typing-sel-dot">·</span>
          <span className="typing-sel-item typing-sel-item--effort">
            <span>{effortLabel}</span>
            <ChevronDown size={11} />
          </span>
          <span className="typing-sel-dot typing-sel-dot--combo">·</span>
          <span className="typing-sel-item typing-sel-item--combo">
            <span>{modeLabel}</span>
            <ChevronDown size={11} />
          </span>
        </div>

        <div className="typing-bar-actions">
          <div className="typing-context-ring" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9.5" stroke="var(--rim-subtle)" strokeWidth="1.8" />
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="var(--accent)"
                strokeWidth="1.8"
                strokeDasharray="15 60"
                strokeLinecap="round"
                transform="rotate(-90 12 12)"
              />
            </svg>
            <span className="typing-context-pct">{contextPct}</span>
          </div>

          <button
            type="button"
            className={`typing-key-btn ${activeKey === 'chat' ? 'is-soft-active' : ''}`}
            onClick={() => onSelectTab('chat')}
            aria-label="Quick prompt Q"
          >
            Q
          </button>
          <button
            type="button"
            className={`typing-key-btn ${activeKey === 'browser' ? 'is-accent' : ''}`}
            onClick={() => onSelectTab('browser')}
            aria-label="IDEal Browser Tab"
          >
            Tab
          </button>
          <button
            type="button"
            className={`typing-key-btn ${activeKey === 'desktop' ? 'is-accent' : ''}`}
            onClick={() => onSelectTab('desktop')}
            aria-label="Desktop Control V"
          >
            V
          </button>
          <button
            type="button"
            className="typing-send-btn"
            onClick={() => onSelectTab(activeKey === 'chat' ? 'spiderweb' : 'chat')}
            aria-label="Send"
          >
            <ArrowUp size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
})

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
    desktop: null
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

  // Specular Rim Spotlight строго под @media (hover: hover) and (pointer: fine)
  useEffect(() => {
    const shell = shellRef.current
    if (!shell) return
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!finePointer.matches || reducedMotion.matches) return

    let pendingWrite = false
    let rectDirty = true
    let pointerDirty = false
    let rawClientX = 0
    let rawClientY = 0
    let cachedLeft = 0
    let cachedTop = 0
    let cachedWidth = 0
    let cachedHeight = 0

    const readSub = masterFrameScheduler.subscribe(
      'READ_LAYOUT',
      () => {
        if (rectDirty) {
          const rect = shell.getBoundingClientRect()
          cachedLeft = rect.left
          cachedTop = rect.top
          cachedWidth = rect.width
          cachedHeight = rect.height
          rectDirty = false
        }
        if (pointerDirty) {
          pointerDirty = false
          if (cachedWidth > 0 && cachedHeight > 0) {
            pointerStateRef.current.targetX = ((rawClientX - cachedLeft) / cachedWidth) * 100
            pointerStateRef.current.targetY = ((rawClientY - cachedTop) / cachedHeight) * 100
          }
        }
        if (!rectDirty && !pointerDirty) {
          readSub.setActive(false)
        }
      },
      false
    )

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

    const markRectDirty = (): void => {
      rectDirty = true
      if (pointerStateRef.current.active) {
        readSub.setActive(true)
      }
    }

    const onPointerMove = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return
      rawClientX = e.clientX
      rawClientY = e.clientY
      pointerDirty = true
      pointerStateRef.current.active = true
      readSub.setActive(true)
      compositeSub.setActive(true)
      writeSub.setActive(true)
    }

    const onPointerLeave = (): void => {
      pointerStateRef.current.active = false
      compositeSub.setActive(true)
      writeSub.setActive(true)
    }

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(markRectDirty) : null
    ro?.observe(shell)

    shell.addEventListener('pointermove', onPointerMove, { passive: true })
    shell.addEventListener('pointerleave', onPointerLeave, { passive: true })
    window.addEventListener('scroll', markRectDirty, { passive: true })
    window.addEventListener('resize', markRectDirty, { passive: true })
    return () => {
      readSub.unsubscribe()
      compositeSub.unsubscribe()
      writeSub.unsubscribe()
      ro?.disconnect()
      shell.removeEventListener('pointermove', onPointerMove)
      shell.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('scroll', markRectDirty)
      window.removeEventListener('resize', markRectDirty)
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

      {/* Ярус 1: парящие капсулы окна 1:1 с IDEal (Refractive Aperture, однострочная .session-tab--active + [+], кнопки окна) */}
      <div className="preview-titlebar">
        <div className="preview-titlebar-brand stroke-pill" aria-hidden="true">
          <IdealLogoMark size={16} variant="glyph" />
        </div>

        <div className="preview-session-cluster">
          <div className="preview-session-tab" data-testid="preview-session-tab">
            <Crown size={12} className="preview-session-crown" aria-hidden="true" />
            <span className="preview-session-title">{t.sessionTitle}</span>
            <span className="preview-session-sep" aria-hidden="true">
              ·
            </span>
            <code className="preview-session-path">{t.sessionPath}</code>
          </div>
          <span className="preview-session-plus stroke-pill" aria-hidden="true">
            <Plus size={12} />
          </span>
        </div>

        <div
          className="preview-win-capsule stroke-pill"
          aria-hidden="true"
          data-testid="preview-win-controls"
        >
          <span className="preview-win-btn">
            <Minus size={11} />
          </span>
          <span className="preview-win-btn">
            <Square size={9.5} />
          </span>
          <span className="preview-win-btn">
            <Maximize2 size={9.5} />
          </span>
          <span className="preview-win-btn preview-win-btn--close">
            <X size={11} />
          </span>
        </div>
      </div>

      {/* Ярус 2: парящая стеклянная полоса top-chrome-bar со световым швом */}
      <div className="preview-top-chrome">
        <div className="preview-project-chip" aria-hidden="true">
          <IdealLogoMark size={12} variant="glyph" />
          <span className="preview-project-name">{t.projectName}</span>
          <span className="preview-project-sep">/</span>
          <span className="preview-project-branch">
            <GitBranch size={11} />
            <span>{t.projectBranch}</span>
          </span>
        </div>

        <div className="preview-tabs-bar" role="tablist" aria-label={dict.a11y.previewTabs}>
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
                className={`preview-tab-btn ${isSelected ? 'is-active stroke-pill--active' : ''}`}
                onClick={() => handleSelectTab(tabId)}
                onKeyDown={handleTabKeyDown}
                data-testid={`preview-tab-${tabId}`}
              >
                {tabId === 'chat' ? <MessageSquare size={13} aria-hidden="true" /> : null}
                {tabId === 'browser' ? <Globe size={13} aria-hidden="true" /> : null}
                {tabId === 'spiderweb' ? <GitBranch size={13} aria-hidden="true" /> : null}
                {tabId === 'desktop' ? <Monitor size={13} aria-hidden="true" /> : null}
                <span className="preview-tab-full">{tabMeta.label}</span>
                <span className="preview-tab-short">{tabMeta.shortLabel}</span>
              </button>
            )
          })}
        </div>

        <div className="preview-chrome-right">
          <span className="preview-dock-lounge stroke-pill" data-testid="preview-lounge-soon">
            <Gamepad2 size={11} aria-hidden="true" />
            <span>{t.dockLoungeBadge}</span>
          </span>
          <span className="preview-avatar-sep" aria-hidden="true" />
          <span className="preview-avatar-badge" aria-hidden="true">
            I
          </span>
        </div>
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
                  <div className="scene-chat-workspace">
                    <aside className="preview-side-widgets" aria-hidden="true">
                      <div className="preview-side-widget">
                        <span className="side-widget-head">{t.widgetMediaTitle}</span>
                        <div className="side-media-row">
                          <span className="side-media-play">
                            <Play size={10} fill="currentColor" />
                          </span>
                          <span className="side-media-track">{t.widgetMediaTrack}</span>
                        </div>
                        <div className="side-eq-bars">
                          <span className="side-eq-bar" style={{ height: '65%' }} />
                          <span className="side-eq-bar" style={{ height: '100%' }} />
                          <span className="side-eq-bar" style={{ height: '45%' }} />
                          <span className="side-eq-bar" style={{ height: '82%' }} />
                        </div>
                      </div>

                      <div className="preview-side-widget">
                        <span className="side-widget-head">
                          <Cpu size={11} />
                          <span>{t.widgetSystemTitle}</span>
                        </span>
                        <div className="side-metric-list">
                          <div className="side-metric-row">
                            <code>CPU</code>
                            <span className="side-metric-bar">
                              <span style={{ width: '24%' }} />
                            </span>
                            <code>12%</code>
                          </div>
                          <div className="side-metric-row">
                            <code>GPU</code>
                            <span className="side-metric-bar">
                              <span style={{ width: '16%' }} />
                            </span>
                            <code>8%</code>
                          </div>
                          <div className="side-metric-row">
                            <code>RAM</code>
                            <span className="side-metric-bar">
                              <span style={{ width: '42%' }} />
                            </span>
                            <code>4.2G</code>
                          </div>
                        </div>
                      </div>
                    </aside>

                    <div className="scene-chat-stream">
                      <div className="chat-user-bubble">
                        <p>{t.tabs.chat.userPrompt}</p>
                      </div>

                      <div className="chat-assistant-block">
                        <div className="chat-assistant-meta">
                          <span className="chat-msg-role chat-msg-role--accent">
                            {t.tabs.chat.modelChip}
                          </span>
                          <code className="chat-diff-stat">{t.tabs.chat.diffAdded}</code>
                        </div>
                        <div className="chat-msg chat-msg--assistant">
                          <strong className="chat-assistant-title">
                            {t.tabs.chat.assistantTitle}
                          </strong>
                          <p className="chat-assistant-body">{t.tabs.chat.assistantBody}</p>
                          <div className="chat-diff-bar">
                            <Terminal size={12} aria-hidden="true" />
                            <code>{t.tabs.chat.diffFile}</code>
                            <span className="diff-pill-ok">
                              <CheckCircle2 size={12} aria-hidden="true" />
                              <span>{t.tabs.chat.statusChip}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <PreviewTypingBar
                    placeholder={t.typingPlaceholder}
                    modelLabel={t.typingModelLabel}
                    effortLabel={t.typingEffortLabel}
                    modeLabel={t.typingModeLabel}
                    contextPct={t.typingContextPct}
                    activeKey="chat"
                    onSelectTab={handleSelectTab}
                  />
                </div>
              ) : null}

              {tabId === 'browser' ? (
                <div className="scene-browser">
                  <div className="browser-url-bar" data-testid="preview-browser-omnibox">
                    <div className="browser-nav-icons" aria-hidden="true">
                      <ArrowLeft size={13} />
                      <ArrowRight size={13} />
                      <RotateCw size={12} />
                    </div>

                    <div className="browser-address-pill">
                      <Globe size={11} aria-hidden="true" />
                      <code className="browser-address">{t.tabs.browser.address}</code>
                    </div>

                    <span
                      className="stroke-pill stroke-pill--active browser-shield-chip"
                      data-testid="preview-browser-shield"
                    >
                      <ShieldCheck size={12} aria-hidden="true" />
                      <strong>{t.tabs.browser.shieldBadge}</strong>
                      <code className="browser-shield-sub">{t.tabs.browser.shieldLatency}</code>
                    </span>

                    <div
                      className="browser-profile-switch"
                      data-testid="preview-browser-profiles"
                      aria-hidden="true"
                    >
                      <span className="browser-profile-seg is-active">
                        {t.tabs.browser.profileSandbox}
                      </span>
                      <span className="browser-profile-seg">{t.tabs.browser.profilePersonal}</span>
                    </div>
                  </div>

                  <div className="browser-viewport-mock">
                    <div className="browser-swarm-strip" data-testid="preview-browser-swarm">
                      <div className="browser-swarm-head">
                        <span className="browser-swarm-badge">
                          <Layers size={12} aria-hidden="true" />
                          <span>{t.tabs.browser.swarmBadge}</span>
                        </span>
                        <code className="browser-swarm-meta">{t.tabs.browser.swarmMeta}</code>
                      </div>
                      <div className="browser-swarm-lanes" aria-hidden="true">
                        {SWARM_CLUSTER_WEIGHTS.map((pct, idx) => (
                          <span key={`swarm-lane-${String(idx)}`} className="browser-swarm-lane">
                            <span
                              className="browser-swarm-lane-fill"
                              style={{ width: `${String(pct)}%` }}
                            />
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="browser-cdp-card" data-testid="preview-browser-cdp">
                      <div className="browser-cdp-node">
                        <IdealLogoMark size={20} variant="glyph" />
                        <div className="browser-cdp-copy">
                          <code className="browser-cdp-selector">
                            {t.tabs.browser.cdpTargetSelector}
                          </code>
                          <span className="browser-cdp-meta">{t.tabs.browser.cdpTargetMeta}</span>
                        </div>
                      </div>
                      <span className="stroke-pill stroke-pill--active browser-cdp-badge">
                        <Zap size={11} aria-hidden="true" />
                        <span>{t.tabs.browser.cdpLatencyBadge}</span>
                      </span>
                    </div>

                    <p className="browser-agent-note">{t.tabs.browser.agentNote}</p>
                  </div>

                  <PreviewTypingBar
                    placeholder={t.typingPlaceholder}
                    modelLabel={t.typingModelLabel}
                    effortLabel={t.typingEffortLabel}
                    modeLabel={t.typingModeLabel}
                    contextPct={t.typingContextPct}
                    activeKey="browser"
                    onSelectTab={handleSelectTab}
                  />
                </div>
              ) : null}

              {tabId === 'spiderweb' ? (
                <div className="scene-spiderweb">
                  <div className="spider-canvas-stage">
                    <svg
                      className="spider-bezier-svg"
                      viewBox="0 0 520 180"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M 250 45 C 268 45, 270 90, 286 90"
                        className="spider-edge-path"
                      />
                      <path
                        d="M 250 135 C 268 135, 270 90, 286 90"
                        className="spider-edge-path spider-edge-path--accent"
                      />
                      <path
                        d="M 250 45 C 268 45, 270 90, 286 90"
                        className="spider-edge-pulse"
                      />
                      <path
                        d="M 250 135 C 268 135, 270 90, 286 90"
                        className="spider-edge-pulse spider-edge-pulse--delayed"
                      />
                    </svg>

                    <div className="spider-nodes-col">
                      <div className="worktree-node">
                        <div className="worktree-node-head">
                          <strong>{t.tabs.spiderweb.nodeBackendTitle}</strong>
                          <span className="wt-status wt-status--done">
                            {t.tabs.spiderweb.nodeBackendStatus}
                          </span>
                        </div>
                        <code className="worktree-branch-tag">
                          {t.tabs.spiderweb.nodeBackendBranch}
                        </code>
                        <div className="wt-progress-track" aria-hidden="true">
                          <span className="wt-progress-fill" style={{ width: '100%' }} />
                        </div>
                      </div>

                      <div className="worktree-node">
                        <div className="worktree-node-head">
                          <strong>{t.tabs.spiderweb.nodeUiTitle}</strong>
                          <span className="wt-status wt-status--active">
                            {t.tabs.spiderweb.nodeUiStatus}
                          </span>
                        </div>
                        <code className="worktree-branch-tag">{t.tabs.spiderweb.nodeUiBranch}</code>
                        <div className="wt-progress-track" aria-hidden="true">
                          <span className="wt-progress-fill" style={{ width: '78%' }} />
                        </div>
                      </div>
                    </div>

                    <div className="spider-gate-col">
                      <div className="worktree-node worktree-node--gate">
                        <div className="gate-head-row">
                          <span className="stroke-pill stroke-pill--active gate-branch-pill">
                            <GitBranch size={11} aria-hidden="true" />
                            <span>{t.tabs.spiderweb.rootBranch}</span>
                          </span>
                          <code className="chat-diff-stat">+68 / -11</code>
                        </div>
                        <strong className="gate-title">{t.tabs.spiderweb.gateTitle}</strong>
                        <span className="gate-subtitle">{t.tabs.spiderweb.gateSubtitle}</span>
                        <div className="gate-merge-list" aria-hidden="true">
                          <span className="gate-merge-item">
                            <CheckCircle2 size={11} />
                            <code>{t.tabs.spiderweb.nodeBackendBranch}</code>
                          </span>
                          <span className="gate-merge-item is-active">
                            <GitBranch size={11} />
                            <code>{t.tabs.spiderweb.nodeUiBranch}</code>
                          </span>
                        </div>
                        <span className="wt-status wt-status--active">
                          {t.tabs.spiderweb.gateStatus}
                        </span>
                      </div>
                    </div>
                  </div>

                  <PreviewTypingBar
                    placeholder={t.typingPlaceholder}
                    modelLabel={t.typingModelLabel}
                    effortLabel={t.typingEffortLabel}
                    modeLabel={t.typingModeLabel}
                    contextPct={t.typingContextPct}
                    activeKey="spiderweb"
                    onSelectTab={handleSelectTab}
                  />
                </div>
              ) : null}

              {tabId === 'desktop' ? (
                <div className="scene-desktop">
                  <div className="desktop-pill-mock" data-testid="preview-desktop-pill">
                    <div className="desktop-pill-lead">
                      <span className="desktop-pill-dot" aria-hidden="true" />
                      <span className="desktop-pill-label">{t.tabs.desktop.pillStatus}</span>
                    </div>
                    <div className="desktop-pill-hotkeys">
                      <kbd className="stroke-pill stroke-pill--active desktop-pill-kbd">
                        {t.tabs.desktop.pillHotkey}
                      </kbd>
                      <span className="desktop-stop-group">
                        <span className="desktop-stop-label">{t.tabs.desktop.pillStopLabel}</span>
                        <kbd className="stroke-pill desktop-pill-kbd desktop-pill-kbd--stop">
                          {t.tabs.desktop.pillStopHotkey}
                        </kbd>
                      </span>
                    </div>
                  </div>

                  <div className="desktop-index-stage" data-testid="preview-desktop-index">
                    <div className="desktop-index-bar">
                      <span className="stroke-pill stroke-pill--active desktop-index-chip">
                        <Monitor size={11} aria-hidden="true" />
                        <span>{t.tabs.desktop.windowIndexBadge}</span>
                      </span>
                      <span className="desktop-clipboard-chip">
                        <Lock size={11} aria-hidden="true" />
                        <span>{t.tabs.desktop.clipboardGuardBadge}</span>
                      </span>
                    </div>

                    <div className="desktop-reticle-box" aria-hidden="true">
                      <span className="reticle-corner reticle-corner--tl" />
                      <span className="reticle-corner reticle-corner--tr" />
                      <span className="reticle-corner reticle-corner--bl" />
                      <span className="reticle-corner reticle-corner--br" />
                      <code className="reticle-target-label">{t.tabs.desktop.reticleTarget}</code>
                      <span className="reticle-focus-chip">{t.tabs.desktop.reticleFocusBadge}</span>
                    </div>
                  </div>

                  <div className="desktop-result-mock" data-testid="preview-desktop-summary">
                    <div className="desktop-result-head">
                      <strong>{t.tabs.desktop.summaryTitle}</strong>
                      <span className="wt-status wt-status--done">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>{t.tabs.desktop.summaryBadge}</span>
                      </span>
                    </div>
                    <p>{t.tabs.desktop.summaryBody}</p>
                  </div>

                  <PreviewTypingBar
                    placeholder={t.typingPlaceholder}
                    modelLabel={t.typingModelLabel}
                    effortLabel={t.typingEffortLabel}
                    modeLabel={t.typingModeLabel}
                    contextPct={t.typingContextPct}
                    activeKey="desktop"
                    onSelectTab={handleSelectTab}
                  />
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
})
