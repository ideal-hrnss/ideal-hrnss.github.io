import { memo, useState } from 'react'
import {
  Cpu,
  Gamepad2,
  GitBranch,
  Globe,
  Monitor,
  ShieldCheck,
  Sparkles,
  Volume2
} from 'lucide-react'
import { useScrollReveal } from '../hooks/useScrollReveal'
import type { FeatureCardCopy, SiteDictionary } from '../i18n/translations'
import { InfoClue } from './InfoClue'

export interface FeaturesShowcaseProps {
  readonly dict: SiteDictionary
}

type BrowserProfilePreview = 'sandbox' | 'personal' | 'miniwin'

const BrowserMiniPreview = memo(function BrowserMiniPreview({
  v
}: {
  readonly v: SiteDictionary['features']['visuals']
}): React.JSX.Element {
  const [profile, setProfile] = useState<BrowserProfilePreview>('sandbox')

  const cursorPos: Readonly<Record<BrowserProfilePreview, { x: string; y: string }>> = {
    sandbox: { x: '66%', y: '56%' },
    personal: { x: '34%', y: '44%' },
    miniwin: { x: '76%', y: '34%' }
  }
  const activePos = cursorPos[profile]

  return (
    <div className="bento-visual bento-visual--browser">
      <div className="bv-browser-bar">
        <span className="bv-shield-pill">
          <ShieldCheck size={12} aria-hidden="true" />
          <code>AdGuard</code>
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
              className={`bv-profile-btn ${profile === id ? 'is-active' : ''}`}
              onClick={() => setProfile(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bv-browser-stage" aria-hidden="true">
        <div className="bv-browser-wireframe">
          <div className="bv-wire-block bv-wire-block--left">
            <span className="bv-wire-line bv-wire-line--accent" />
            <span className="bv-wire-line" />
            <span className="bv-wire-line bv-wire-line--short" />
          </div>
          <div className="bv-wire-block bv-wire-block--right">
            <span className="bv-wire-pill" />
            <span className="bv-wire-card" />
          </div>
        </div>

        <div
          className="bv-agent-cursor"
          style={{
            transform: `translate3d(${activePos.x}, ${activePos.y}, 0)`
          }}
        >
          <span className="bv-cursor-ring" />
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M2.5 2L13 6.8L8.4 8.4L6.8 13L2.5 2Z"
              fill="var(--accent)"
              stroke="var(--bg-canvas)"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
          <span className="bv-cursor-tag">{v.browserCursorLabel}</span>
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
        viewBox="0 0 320 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M58 60 C84 60, 88 21, 116 21" className="bv-spider-edge" />
        <path d="M204 21 C232 21, 236 60, 256 60" className="bv-spider-edge" />
        <path d="M58 60 L116 60" className="bv-spider-edge bv-spider-edge--accent" />
        <path d="M204 60 L256 60" className="bv-spider-edge bv-spider-edge--accent" />
        <path d="M58 60 C84 60, 88 99, 116 99" className="bv-spider-edge" />
        <path d="M204 99 C232 99, 236 60, 256 60" className="bv-spider-edge" />

        <circle cx="44" cy="60" r="13" className="bv-spider-node" />
        <circle cx="44" cy="60" r="4" className="bv-spider-dot" />

        <rect x="116" y="9" width="88" height="24" rx="12" className="bv-spider-pill" />
        <rect x="116" y="48" width="88" height="24" rx="12" className="bv-spider-pill bv-spider-pill--accent" />
        <rect x="116" y="87" width="88" height="24" rx="12" className="bv-spider-pill" />

        <circle cx="274" cy="60" r="16" className="bv-spider-junction" />
        <circle cx="274" cy="60" r="5.5" className="bv-spider-dot bv-spider-dot--accent" />

        <text x="44" y="88" textAnchor="middle" className="bv-svg-label">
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
        <text x="274" y="92" textAnchor="middle" className="bv-svg-label bv-svg-label--accent">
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
      <div className="bv-desktop-windows">
        <div className="bv-win-pane">
          <span className="bv-win-bar" />
          <span className="bv-win-body" />
        </div>
        <div className="bv-win-pane bv-win-pane--focused">
          <span className="bv-win-bar bv-win-bar--accent" />
          <span className="bv-win-confirm">{v.desktopConfirmBadge}</span>
        </div>
      </div>
      <div className="bv-hotkey-capsule">
        <span className="bv-stop-dot" />
        <kbd>Ctrl+Space</kbd>
        <span className="bv-hotkey-note">{v.desktopStopLabel}</span>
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
          <span key={name} className={`bv-model-chip ${idx === 0 || idx === 2 ? 'is-accent' : ''}`}>
            {name}
          </span>
        ))}
      </div>
      <div className="bv-combo-bar">
        <Sparkles size={13} />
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
          <span>Liquid Glass / Hole Mode</span>
        </span>
        <span className="bv-sound-badge">
          <Volume2 size={12} />
          <span>{v.loungeSoundLabel}</span>
        </span>
      </div>
      <div className="bv-lounge-grid">
        <span className="bv-arcade-tile bv-arcade-tile--accent">00 · Silk</span>
        <span className="bv-arcade-tile">02 · Astrolabe</span>
        <span className="bv-arcade-tile">04 · Sumi-e</span>
        <span className="bv-arcade-tile">Game Lounge · {v.loungeShortcutLabel}</span>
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
        <span className="section-eyebrow surface-pill">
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
            data-lg-surface="card"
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
