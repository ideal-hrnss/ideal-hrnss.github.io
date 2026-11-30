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

const PHASE_ORDER: readonly FramePhase[] = [
  'READ_LAYOUT',
  'DRAW_BACKDROP',
  'COMPOSITE_FX',
  'WRITE_DOM'
] as const

export class MasterFrameScheduler {
  private readonly subscriptions = new Map<number, Subscription>()
  private nextId = 1
  private rafId: number | null = null
  private lastFrameMs = 0
  private pausedAtMs = 0
  private originMs = 0
  private hidden = false
  private visibilityAttached = false

  private readonly onVisibilityChange = (): void => {
    const isHidden = typeof document !== 'undefined' && document.hidden
    this.setHidden(isHidden)
  }

  private ensureVisibilityListener(): void {
    if (this.visibilityAttached) return
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
      return
    }
    this.hidden = document.hidden
    document.addEventListener('visibilitychange', this.onVisibilityChange)
    this.visibilityAttached = true
  }

  public setHidden(isHidden: boolean): void {
    if (this.hidden === isHidden) return
    this.hidden = isHidden
    if (isHidden) {
      this.stopLoop(this.getNow())
    } else if (this.hasActiveTasks()) {
      this.startLoop()
    }
  }

  public subscribe(phase: FramePhase, callback: FrameTask, initiallyActive = true): {
    readonly setActive: (active: boolean) => void
    readonly unsubscribe: () => void
  } {
    this.ensureVisibilityListener()
    const id = this.nextId
    this.nextId += 1
    const sub: Subscription = {
      id,
      phase,
      callback,
      active: initiallyActive
    }
    this.subscriptions.set(id, sub)

    if (initiallyActive && !this.hidden) {
      this.startLoop()
    }

    return {
      setActive: (active: boolean) => {
        const current = this.subscriptions.get(id)
        if (!current || current.active === active) return
        current.active = active
        if (active && !this.hidden) {
          this.startLoop()
        } else if (!this.hasActiveTasks()) {
          this.stopLoop(this.getNow())
        }
      },
      unsubscribe: () => {
        this.subscriptions.delete(id)
        if (!this.hasActiveTasks()) {
          this.stopLoop(this.getNow())
        }
      }
    }
  }

  public getActiveCount(): number {
    let count = 0
    for (const sub of this.subscriptions.values()) {
      if (sub.active) count += 1
    }
    return count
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
    const frameCtx: FrameContext = { now, dtSec, elapsedSec }

    for (const phase of PHASE_ORDER) {
      for (const sub of this.subscriptions.values()) {
        if (sub.active && sub.phase === phase) {
          sub.callback(frameCtx)
        }
      }
    }
  }

  public dispose(): void {
    this.stopLoop(this.getNow())
    this.subscriptions.clear()
    if (
      this.visibilityAttached &&
      typeof document !== 'undefined' &&
      typeof document.removeEventListener === 'function'
    ) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange)
      this.visibilityAttached = false
    }
  }

  private hasActiveTasks(): boolean {
    for (const sub of this.subscriptions.values()) {
      if (sub.active) return true
    }
    return false
  }

  private getNow(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now()
  }

  private startLoop(): void {
    if (this.rafId !== null || this.hidden || !this.hasActiveTasks()) return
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
    if (this.hidden || !this.hasActiveTasks()) {
      this.stopLoop(now)
      return
    }
    this.runSingleTick(now)
    if (!this.hidden && this.hasActiveTasks() && typeof window !== 'undefined') {
      this.rafId = window.requestAnimationFrame(this.tick)
    }
  }
}

export const masterFrameScheduler = new MasterFrameScheduler()
