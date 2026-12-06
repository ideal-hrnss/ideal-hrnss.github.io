import { Fragment, memo, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText, X } from 'lucide-react'
import { getLegalDocument } from '../content/legalDocuments'
import type { SiteDictionary } from '../i18n/translations'
import type { SiteLang } from '../types/theme'
import { LEGAL_SLUGS, type LegalSlug } from '../utils/legalRouting'

type ModalPhase = 'closed' | 'entering' | 'open' | 'exiting'

export interface LegalDocumentModalProps {
  readonly activeSlug: LegalSlug | null
  readonly lang: SiteLang
  readonly dict: SiteDictionary
  readonly onSelectSlug: (slug: LegalSlug) => void
  readonly onToggleLang: () => void
  readonly onClose: () => void
}

const LINK_SPLIT_RE = /(https?:\/\/[^\s),]+|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g

function renderLinkedText(text: string): React.ReactNode {
  const parts = text.split(LINK_SPLIT_RE)
  return parts.map((part, idx) => {
    if (!part) return null
    if (part.startsWith('https://') || part.startsWith('http://')) {
      const cleaned = part.replace(/[.;,]+$/, '')
      const trailing = part.slice(cleaned.length)
      return (
        <Fragment key={`${cleaned}-${String(idx)}`}>
          <a
            href={cleaned}
            target="_blank"
            rel="noopener noreferrer"
            className="legal-inline-link"
          >
            {cleaned}
          </a>
          {trailing}
        </Fragment>
      )
    }
    if (part.includes('@') && part.includes('.')) {
      const cleaned = part.replace(/[.;,]+$/, '')
      const trailing = part.slice(cleaned.length)
      return (
        <Fragment key={`${cleaned}-${String(idx)}`}>
          <a href={`mailto:${cleaned}`} className="legal-inline-link">
            {cleaned}
          </a>
          {trailing}
        </Fragment>
      )
    }
    return <Fragment key={String(idx)}>{part}</Fragment>
  })
}

export const LegalDocumentModal = memo(function LegalDocumentModal({
  activeSlug,
  lang,
  dict,
  onSelectSlug,
  onToggleLang,
  onClose
}: LegalDocumentModalProps): React.JSX.Element | null {
  const [renderedSlug, setRenderedSlug] = useState<LegalSlug | null>(activeSlug)
  const [phase, setPhase] = useState<ModalPhase>(activeSlug ? 'open' : 'closed')
  const articleRef = useRef<HTMLDivElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const enterRafRef = useRef<number | null>(null)
  const exitTimerRef = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (enterRafRef.current !== null) {
      window.cancelAnimationFrame(enterRafRef.current)
      enterRafRef.current = null
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current)
      exitTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    clearTimers()
    if (activeSlug !== null) {
      setRenderedSlug(activeSlug)
      setPhase((current) => {
        if (current === 'open') return 'open'
        if (typeof document !== 'undefined' && document.hidden) {
          return 'open'
        }
        enterRafRef.current = window.requestAnimationFrame(() => {
          setPhase('open')
          enterRafRef.current = null
        })
        return 'entering'
      })
    } else {
      setPhase((current) => {
        if (current === 'closed') return 'closed'
        exitTimerRef.current = window.setTimeout(() => {
          setPhase('closed')
          setRenderedSlug(null)
          exitTimerRef.current = null
        }, 165)
        return 'exiting'
      })
    }
    return () => clearTimers()
  }, [activeSlug, clearTimers])

  useEffect(() => {
    if (articleRef.current) {
      articleRef.current.scrollTop = 0
    }
  }, [renderedSlug, lang])

  useEffect(() => {
    if (phase === 'closed' || typeof document === 'undefined') return

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [phase, onClose])

  useEffect(() => {
    if (phase === 'open') {
      closeBtnRef.current?.focus({ preventScroll: true })
    }
  }, [phase])

  const handleJumpSection = useCallback((sectionId: string) => {
    const container = articleRef.current
    if (!container) return
    const target = document.getElementById(sectionId)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  if (phase === 'closed' || renderedSlug === null || typeof document === 'undefined') {
    return null
  }

  const doc = getLegalDocument(renderedSlug, lang)
  const l = dict.legal

  return createPortal(
    <div
      className={`legal-modal-backdrop phase-${phase}`}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
      data-testid="legal-modal-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={doc.title}
        className={`legal-modal-shell legal-modal-card surface-card phase-${phase}`}
        data-testid="legal-modal"
        data-legal-slug={renderedSlug}
      >
        <div className="legal-modal-topbar">
          <div className="legal-modal-brand">
            <FileText size={16} aria-hidden="true" />
            <span>{l.modalTitle}</span>
          </div>

          <div className="legal-modal-actions">
            <button
              type="button"
              className="header-lang-btn legal-lang-btn"
              onClick={onToggleLang}
              aria-label={dict.a11y.toggleLang}
              data-testid="legal-lang-toggle"
            >
              <span className={lang === 'ru' ? 'is-selected' : ''}>RU</span>
              <span className="lang-sep" aria-hidden="true">
                /
              </span>
              <span className={lang === 'en' ? 'is-selected' : ''}>EN</span>
            </button>

            <button
              ref={closeBtnRef}
              type="button"
              className="legal-close-btn stroke-pill"
              onClick={onClose}
              aria-label={l.closeLabel}
              data-testid="legal-modal-close"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <nav className="legal-tabs-bar" aria-label={dict.a11y.legalTabs}>
          {LEGAL_SLUGS.map((slug) => {
            const isActive = slug === renderedSlug
            return (
              <button
                key={slug}
                type="button"
                className={`legal-tab-btn stroke-pill ${isActive ? 'is-active stroke-pill--active' : ''}`}
                onClick={() => onSelectSlug(slug)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`legal-tab-${slug}`}
              >
                {l.tabs[slug]}
              </button>
            )
          })}
        </nav>

        <div className="legal-modal-body">
          <aside className="legal-toc" aria-label={l.tocTitle}>
            <span className="legal-toc-title">{l.tocTitle}</span>
            <ul className="legal-toc-list">
              {doc.sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    className="legal-toc-btn"
                    onClick={() => handleJumpSection(section.id)}
                  >
                    {section.heading}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <div ref={articleRef} className="legal-article-scroll">
            <article className="legal-article" data-testid="legal-article">
              <header className="legal-article-head">
                <h1 className="legal-article-title">{doc.title}</h1>
                <dl className="legal-meta-grid stroke-pill">
                  {doc.meta.map((entry, idx) => (
                    <div key={`${entry.label}-${String(idx)}`} className="legal-meta-item">
                      {entry.label ? <dt>{entry.label}</dt> : null}
                      <dd>{renderLinkedText(entry.value)}</dd>
                    </div>
                  ))}
                </dl>
              </header>

              {doc.sections.map((section) => (
                <section key={section.id} id={section.id} className="legal-doc-section">
                  <h2>{section.heading}</h2>
                  {section.blocks.map((block, bIdx) => {
                    if (block.type === 'paragraph') {
                      return <p key={String(bIdx)}>{renderLinkedText(block.text)}</p>
                    }
                    if (block.type === 'ul') {
                      return (
                        <ul key={String(bIdx)}>
                          {block.items.map((item, iIdx) => (
                            <li key={String(iIdx)}>{renderLinkedText(item)}</li>
                          ))}
                        </ul>
                      )
                    }
                    return (
                      <ol key={String(bIdx)}>
                        {block.items.map((item, iIdx) => (
                          <li key={String(iIdx)}>{renderLinkedText(item)}</li>
                        ))}
                      </ol>
                    )
                  })}
                </section>
              ))}
            </article>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
})

export default LegalDocumentModal
