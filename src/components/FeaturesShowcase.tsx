import { memo, useState } from 'react'
import {
  Cpu,
  Gamepad2,
  GitBranch,
  Globe,
  Layers,
  Lock,
  Monitor,
  ShieldCheck,
  Sparkles,
  Volume2,
  Zap
} from 'lucide-react'
import { useScrollReveal } from '../hooks/useScrollReveal'
import type { FeatureCardCopy, SiteDictionary } from '../i18n/translations'
import { InfoClue } from './InfoClue'

export interface FeaturesShowcaseProps {
  readonly dict: SiteDictionary
}

type BrowserProfilePreview = 'sandbox' | 'personal' | 'miniwin'

const SWARM_SLOT_PATTERNS: Readonly<Record<BrowserProfilePreview, readonly number[]>> = {
  sandbox: [100, 88, 100, 76, 94, 90, 100, 82, 96, 100],
  personal: [92, 100, 84, 100, 90, 100, 78, 96, 100, 88],
  miniwin: [100, 96, 92, 86, 100, 84, 94, 100, 90, 96]
}

const BrowserMiniPreview = memo(function BrowserMiniPreview({
  v
}: {
  readonly v: SiteDictionary['features']['visuals']
}): React.JSX.Element {
  const [profile, setProfile] = useState<BrowserProfilePreview>('sandbox')

  const profileModeLabel =
    profile === 'sandbox'
      ? v.browserProfileModeSandbox
      : profile === 'personal'
        ? v.browserProfileModePersonal
        : v.browserProfileModeMiniWin

  const slotWidths = SWARM_SLOT_PATTERNS[profile]

  return (
    <div className="bento-visual bento-visual--browser">
      <div className="bv-browser-bar">
        <span className="bv-shield-pill stroke-pill" data-testid="bento-browser-shield">
          <ShieldCheck size={12} aria-hidden="true" />
          <code>IDEal Shield</code>
          <span className="bv-shield-sub">{v.browserShieldSub}</span>
        </span>
        <div className="bv-profile-pills" role="group" aria-label="IDEal Browser profiles">
          {(
            [
              ['sandbox', v.browserSandbox],
              ['personal', v.browserPersonal],
              ['miniwin', v.browserMiniWin]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`bv-profile-btn stroke-pill ${profile === id ? 'is-active stroke-pill--active' : ''}`}
              aria-pressed={profile === id}
              onClick={() => setProfile(id)}
              data-testid={`bento-browser-profile-${id}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bv-browser-stage" aria-hidden="true">
        <div className="bv-swarm-panel" data-testid="bento-browser-swarm">
          <div className="bv-swarm-head">
            <span className="bv-swarm-title">
              <Layers size={12} aria-hidden="true" />
              <code>{v.browserSwarmLabel}</code>
            </span>
            <span className="bv-swarm-mode-tag">{profileModeLabel}</span>
          </div>
          <div className="bv-swarm-matrix">
            {slotWidths.map((pct, idx) => (
              <span
                key={`swarm-cell-${String(idx)}`}
                className={`bv-swarm-cell ${pct >= 96 ? 'is-hot' : ''}`}
              >
                <span className="bv-swarm-cell-fill" style={{ width: `${String(pct)}%` }} />
              </span>
            ))}
          </div>
        </div>

        <div className="bv-cdp-bar" data-testid="bento-browser-cdp">
          <span className="bv-cdp-pill stroke-pill">
            <Zap size={11} aria-hidden="true" />
            <code>{v.browserCdpBadge}</code>
          </span>
          <span className="bv-cdp-brake">{v.browserBrakeBadge}</span>
        </div>
      </div>
    </div>
  )
})

const SpiderWebMiniPreview = memo(function SpiderWebMiniPreview({
  v
}: {
  readonly v: SiteDictionary['features']['visuals']
}): React.JSX.Element {
  return (
    <div className="bento-visual bento-visual--spider" aria-hidden="true">
      <svg
        className="bv-spider-svg"
        viewBox="0 0 320 122"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="bv-spider-junction-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
            <stop offset="62%" stopColor="var(--accent)" stopOpacity="0.1" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bv-spider-root-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path d="M56 60 C82 60, 86 21, 114 21" className="bv-spider-edge" />
        <path d="M206 21 C232 21, 236 60, 257 60" className="bv-spider-edge" />
        <path d="M56 60 L114 60" className="bv-spider-edge bv-spider-edge--accent" />
        <path d="M206 60 L257 60" className="bv-spider-edge bv-spider-edge--accent" />
        <path d="M56 60 C82 60, 86 99, 114 99" className="bv-spider-edge" />
        <path d="M206 99 C232 99, 236 60, 257 60" className="bv-spider-edge" />

        <circle cx="43" cy="60" r="21" fill="url(#bv-spider-root-halo)" />
        <circle cx="43" cy="60" r="13" className="bv-spider-node" />
        <circle cx="43" cy="60" r="4" className="bv-spider-dot" />

        <rect x="114" y="9" width="92" height="24" rx="10.5" className="bv-spider-pill" />
        <line x1="126" y1="9.75" x2="194" y2="9.75" className="bv-spider-pill-crown" />

        <rect
          x="114"
          y="48"
          width="92"
          height="24"
          rx="10.5"
          className="bv-spider-pill bv-spider-pill--accent"
        />
        <line
          x1="125"
          y1="48.75"
          x2="195"
          y2="48.75"
          className="bv-spider-pill-crown bv-spider-pill-crown--accent"
        />

        <rect x="114" y="87" width="92" height="24" rx="10.5" className="bv-spider-pill" />
        <line x1="126" y1="87.75" x2="194" y2="87.75" className="bv-spider-pill-crown" />

        <circle cx="274" cy="60" r="28" fill="url(#bv-spider-junction-halo)" />
        <circle cx="274" cy="60" r="15.5" className="bv-spider-junction" />
        <circle cx="274" cy="60" r="5" className="bv-spider-dot bv-spider-dot--accent" />

        <text x="43" y="88" textAnchor="middle" className="bv-svg-label">
          {v.spiderRoot}
        </text>
        <text x="160" y="24.5" textAnchor="middle" className="bv-svg-label">
          {v.spiderNodeUi}
        </text>
        <text x="160" y="63.5" textAnchor="middle" className="bv-svg-label bv-svg-label--strong">
          {v.spiderNodeApi}
        </text>
        <text x="160" y="102.5" textAnchor="middle" className="bv-svg-label">
          {v.spiderNodeQa}
        </text>
        <text x="274" y="93" textAnchor="middle" className="bv-svg-label bv-svg-label--accent">
          {v.spiderJunction}
        </text>
      </svg>
    </div>
  )
})

const DesktopMiniPreview = memo(function DesktopMiniPreview({
  v
}: {
  readonly v: SiteDictionary['features']['visuals']
}): React.JSX.Element {
  return (
    <div className="bento-visual bento-visual--desktop" aria-hidden="true">
      <div className="bv-desktop-windows" data-testid="bento-desktop-index">
        <div className="bv-desktop-index-row">
          <span className="bv-desktop-index-badge stroke-pill">
            <Monitor size={11} aria-hidden="true" />
            <code>{v.desktopIndexBadge}</code>
          </span>
          <code className="bv-desktop-latency">{v.desktopLatencyBadge}</code>
        </div>
        <div className="bv-desktop-panes">
          <code className="bv-win-hwnd">HWND #08</code>
          <span className="bv-win-confirm">
            <Lock size={10} aria-hidden="true" />
            <span>{v.desktopFocusBadge}</span>
          </span>
        </div>
      </div>

      <div className="bv-hotkey-capsule" data-testid="bento-desktop-hotkeys">
        <span className="bv-hotkey-main">
          <span className="bv-stop-dot" />
          <kbd>Ctrl+Space</kbd>
        </span>
        <span className="bv-hotkey-stop">
          <span className="bv-hotkey-note">{v.desktopStopLabel}</span>
          <kbd className="bv-kbd-stop">Ctrl+Shift+Space</kbd>
        </span>
      </div>
    </div>
  )
})

const ModelsMiniPreview = memo(function ModelsMiniPreview({
  v
}: {
  readonly v: SiteDictionary['features']['visuals']
}): React.JSX.Element {
  const chips = ['Free Pool', 'OpenRouter', 'Antigravity', 'Claude Code', 'Codex', 'BYOK'] as const
  return (
    <div className="bento-visual bento-visual--models" aria-hidden="true">
      <div className="bv-model-chips">
        {chips.map((name, idx) => (
          <span
            key={name}
            className={`bv-model-chip stroke-pill ${idx === 0 || idx === 2 ? 'is-accent stroke-pill--active' : ''}`}
          >
            {name}
          </span>
        ))}
      </div>
      <div className="bv-combo-bar">
        <Sparkles size={13} aria-hidden="true" />
        <span>{v.modelsHubLabel}</span>
      </div>
    </div>
  )
})

const LoungeMiniPreview = memo(function LoungeMiniPreview({
  v
}: {
  readonly v: SiteDictionary['features']['visuals']
}): React.JSX.Element {
  return (
    <div className="bento-visual bento-visual--lounge" aria-hidden="true">
      <div className="bv-lounge-top">
        <span className="bv-lounge-key">
          <kbd>6× 16:9</kbd>
          <span>Liquid Glass · Hole Mode (Pro)</span>
        </span>
        <span className="bv-sound-badge stroke-pill">
          <Volume2 size={12} aria-hidden="true" />
          <span>{v.loungeSoundLabel}</span>
        </span>
      </div>
      <div className="bv-lounge-grid">
        <span className="bv-arcade-tile stroke-pill bv-arcade-tile--accent stroke-pill--active">
          00 · Silk
        </span>
        <span className="bv-arcade-tile stroke-pill">02 · Astrolabe</span>
        <span className="bv-arcade-tile stroke-pill">04 · Sumi-e</span>
        <span className="bv-arcade-tile stroke-pill">Game Lounge · {v.loungeShortcutLabel}</span>
      </div>
    </div>
  )
})

function renderFeatureIcon(id: FeatureCardCopy['id']): React.JSX.Element {
  switch (id) {
    case 'browser':
      return <Globe size={16} aria-hidden="true" />
    case 'spiderweb':
      return <GitBranch size={16} aria-hidden="true" />
    case 'desktop':
      return <Monitor size={16} aria-hidden="true" />
    case 'models':
      return <Cpu size={16} aria-hidden="true" />
    case 'lounge':
      return <Gamepad2 size={16} aria-hidden="true" />
  }
}

export const FeaturesShowcase = memo(function FeaturesShowcase({
  dict
}: FeaturesShowcaseProps): React.JSX.Element {
  const { ref, isVisible } = useScrollReveal<HTMLElement>()
  const f = dict.features

  return (
    <section
      id="features"
      ref={ref}
      className={`site-section features-section ${isVisible ? 'is-revealed' : ''}`}
      data-testid="features-section"
    >
      <div className="section-head reveal-lead">
        <span className="section-eyebrow surface-pill stroke-pill">
          <Sparkles size={13} aria-hidden="true" />
          <span>{f.eyebrow}</span>
        </span>
        <h2 className="section-title">{f.title}</h2>
        <p className="section-subtitle">{f.subtitle}</p>
      </div>

      <div className="bento-grid reveal-support">
        {f.items.map((item) => (
          <article
            key={item.id}
            className={`bento-card bento-card--${item.id} surface-card`}
            data-testid={`feature-card-${item.id}`}
          >
            <div className="bento-card-content">
              <div className="bento-card-head">
                <div className="bento-kicker-row">
                  <span className="bento-icon-badge">{renderFeatureIcon(item.id)}</span>
                  <span className="bento-kicker">{item.kicker}</span>
                </div>
                <InfoClue
                  title={item.clue.title}
                  body={item.clue.body}
                  bullets={item.clue.bullets}
                  ariaLabel={`${dict.a11y.infoCluePrefix} ${item.title}`}
                  testId={`feature-clue-${item.id}`}
                />
              </div>

              <h3 className="bento-title">{item.title}</h3>
              <p className="bento-tagline">{item.tagline}</p>

              {item.id === 'browser' ? <BrowserMiniPreview v={f.visuals} /> : null}
              {item.id === 'spiderweb' ? <SpiderWebMiniPreview v={f.visuals} /> : null}
              {item.id === 'desktop' ? <DesktopMiniPreview v={f.visuals} /> : null}
              {item.id === 'models' ? <ModelsMiniPreview v={f.visuals} /> : null}
              {item.id === 'lounge' ? <LoungeMiniPreview v={f.visuals} /> : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
})
