/**
 * 4-фазный MasterFrameScheduler:
 * 1. READ_LAYOUT   -> чтение геометрии/скролла без reflow-чехарды
 * 2. DRAW_BACKDROP -> рендер живого Canvas обоев
 * 3. COMPOSITE_FX  -> расчёт курсорных бликов и параллакса
 * 4. WRITE_DOM     -> батчевая запись transform/CSS-переменных
 *
 * Работает на полной нативной частоте устройства без искусственных задержек.
 * Мгновенно останавливает rAF при document.hidden или отсутствии активных задач.
 */

export type FramePhase = 'READ_LAYOUT' | 'DRAW_BACKDROP' | 'COMPOSITE_FX' | 'WRITE_DOM'

export interface FrameContext {
  readonly now: number
  readonly dtSec: number
  readonly elapsedSec: number
}

export type FrameTask = (ctx: FrameContext) => void

interface Subscription {
  readonly id: number
  readonly phase: FramePhase
  readonly callback: FrameTask
  active: boolean
}

interface MutableFrameContext {
  now: number
  dtSec: number
  elapsedSec: number
}

const PHASE_ORDER: readonly FramePhase[] = [
  'READ_LAYOUT',
  'DRAW_BACKDROP',
  'COMPOSITE_FX',
  'WRITE_DOM'
] as const

function isDocumentHiddenNow(): boolean {
  if (typeof document === 'undefined') return false
  return document.hidden === true || document.visibilityState === 'hidden'
}

export class MasterFrameScheduler {
  private readonly subscriptions = new Map<number, Subscription>()
  private readonly readTasks: Subscription[] = []
  private readonly backdropTasks: Subscription[] = []
  private readonly compositeTasks: Subscription[] = []
  private readonly writeTasks: Subscription[] = []
  private readonly sharedCtx: MutableFrameContext = {
    now: 0,
    dtSec: 1 / 60,
    elapsedSec: 0
  }
  private nextId = 1
  private activeCount = 0
  private rafId: number | null = null
  private lastFrameMs = 0
  private pausedAtMs = 0
  private originMs = 0
  private hidden = false
  private visibilityAttached = false
  private currentPhase: FramePhase | null = null
  private tickCount = 0

  private readonly onVisibilityChange = (): void => {
    this.setHidden(isDocumentHiddenNow())
  }

  private readonly onPageHide = (): void => {
    this.setHidden(true)
  }

  private readonly onPageShow = (): void => {
    this.setHidden(isDocumentHiddenNow())
  }

  private ensureVisibilityListener(): void {
    if (this.visibilityAttached) return
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
      return
    }
    this.hidden = isDocumentHiddenNow()
    document.addEventListener('visibilitychange', this.onVisibilityChange)
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', this.onPageHide)
      window.addEventListener('pageshow', this.onPageShow)
    }
    this.visibilityAttached = true
  }

  private getPhaseBucket(phase: FramePhase): Subscription[] {
    switch (phase) {
      case 'READ_LAYOUT':
        return this.readTasks
      case 'DRAW_BACKDROP':
        return this.backdropTasks
      case 'COMPOSITE_FX':
        return this.compositeTasks
      case 'WRITE_DOM':
        return this.writeTasks
    }
  }

  public setHidden(isHidden: boolean): void {
    if (this.hidden === isHidden) return
    this.hidden = isHidden
    if (isHidden) {
      this.stopLoop(this.getNow())
    } else if (this.activeCount > 0) {
      this.startLoop()
    }
  }

  public isHidden(): boolean {
    if (this.visibilityAttached) {
      this.hidden = isDocumentHiddenNow() || this.hidden
    }
    return this.hidden
  }

  public getCurrentPhase(): FramePhase | null {
    return this.currentPhase
  }

  public getTickCount(): number {
    return this.tickCount
  }

  public subscribe(phase: FramePhase, callback: FrameTask, initiallyActive = true): {
    readonly setActive: (active: boolean) => void
    readonly unsubscribe: () => void
  } {
    this.ensureVisibilityListener()
    if (this.visibilityAttached) {
      const docHidden = isDocumentHiddenNow()
      if (docHidden !== this.hidden) {
        this.setHidden(docHidden)
      }
    }
    const id = this.nextId
    this.nextId += 1
    const sub: Subscription = {
      id,
      phase,
      callback,
      active: initiallyActive
    }
    this.subscriptions.set(id, sub)
    this.getPhaseBucket(phase).push(sub)
    if (initiallyActive) {
      this.activeCount += 1
    }

    if (initiallyActive && !this.hidden) {
      this.startLoop()
    }

    return {
      setActive: (active: boolean) => {
        const current = this.subscriptions.get(id)
        if (!current || current.active === active) return
        current.active = active
        this.activeCount += active ? 1 : -1
        if (this.activeCount < 0) this.activeCount = 0
        if (this.visibilityAttached) {
          const docHidden = isDocumentHiddenNow()
          if (docHidden !== this.hidden) {
            this.setHidden(docHidden)
          }
        }
        if (active && !this.hidden) {
          this.startLoop()
        } else if (this.activeCount === 0) {
          this.stopLoop(this.getNow())
        }
      },
      unsubscribe: () => {
        const existing = this.subscriptions.get(id)
        if (!existing) return
        if (existing.active) {
          existing.active = false
          this.activeCount = Math.max(0, this.activeCount - 1)
        }
        this.subscriptions.delete(id)
        const bucket = this.getPhaseBucket(phase)
        const idx = bucket.indexOf(existing)
        if (idx !== -1) {
          bucket.splice(idx, 1)
        }
        if (this.activeCount === 0) {
          this.stopLoop(this.getNow())
        }
      }
    }
  }

  public getActiveCount(): number {
    return this.activeCount
  }

  public isRunning(): boolean {
    return this.rafId !== null
  }

  public runSingleTick(now: number): void {
    if (this.originMs === 0) {
      this.originMs = now
    }
    if (this.pausedAtMs > 0) {
      this.originMs += Math.max(0, now - this.pausedAtMs)
      this.pausedAtMs = 0
    }
    const dtSec =
      this.lastFrameMs > 0
        ? Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000))
        : 1 / 60
    this.lastFrameMs = now
    const elapsedSec = Math.max(0, (now - this.originMs) / 1000)

    const ctx = this.sharedCtx
    ctx.now = now
    ctx.dtSec = dtSec
    ctx.elapsedSec = elapsedSec
    this.tickCount += 1

    try {
      for (let p = 0; p < PHASE_ORDER.length; p++) {
        const phase = PHASE_ORDER[p]
        if (!phase) continue
        this.currentPhase = phase
        const bucket = this.getPhaseBucket(phase)
        for (let i = 0; i < bucket.length; i++) {
          const sub = bucket[i]
          if (sub && sub.active) {
            sub.callback(ctx)
          }
        }
      }
    } finally {
      this.currentPhase = null
    }
  }

  public dispose(): void {
    this.stopLoop(this.getNow())
    this.subscriptions.clear()
    this.readTasks.length = 0
    this.backdropTasks.length = 0
    this.compositeTasks.length = 0
    this.writeTasks.length = 0
    this.activeCount = 0
    this.currentPhase = null
    if (
      this.visibilityAttached &&
      typeof document !== 'undefined' &&
      typeof document.removeEventListener === 'function'
    ) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange)
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('pagehide', this.onPageHide)
        window.removeEventListener('pageshow', this.onPageShow)
      }
      this.visibilityAttached = false
    }
  }

  private hasActiveTasks(): boolean {
    return this.activeCount > 0
  }

  private getNow(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now()
  }

  private startLoop(): void {
    if (this.rafId !== null || this.hidden || !this.hasActiveTasks()) return
    if (this.visibilityAttached && isDocumentHiddenNow()) {
      this.hidden = true
      return
    }
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return
    }
    this.lastFrameMs = 0
    this.rafId = window.requestAnimationFrame(this.tick)
  }

  private stopLoop(now: number): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    if (this.originMs > 0 && this.pausedAtMs === 0) {
      this.pausedAtMs = now
    }
    this.lastFrameMs = 0
  }

  private readonly tick = (now: number): void => {
    this.rafId = null
    if (this.visibilityAttached && isDocumentHiddenNow()) {
      this.hidden = true
    }
    if (this.hidden || !this.hasActiveTasks()) {
      this.stopLoop(now)
      return
    }
    this.runSingleTick(now)
    if (!this.hidden && !isDocumentHiddenNow() && this.hasActiveTasks() && typeof window !== 'undefined') {
      this.rafId = window.requestAnimationFrame(this.tick)
    } else if (isDocumentHiddenNow()) {
      this.hidden = true
      this.stopLoop(now)
    }
  }
}

export const masterFrameScheduler = new MasterFrameScheduler()
