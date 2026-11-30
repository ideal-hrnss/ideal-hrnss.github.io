import { useEffect, useRef, useState } from 'react'

export interface ScrollRevealResult<T extends HTMLElement> {
  readonly ref: React.RefObject<T | null>
  readonly isVisible: boolean
}

function shouldStartVisible(): boolean {
  if (typeof window === 'undefined') return true
  if (typeof IntersectionObserver === 'undefined') return true
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true
  }
  return false
}

export function useScrollReveal<T extends HTMLElement>(): ScrollRevealResult<T> {
  const ref = useRef<T | null>(null)
  const [isVisible, setIsVisible] = useState<boolean>(shouldStartVisible)

  useEffect(() => {
    if (isVisible) return
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }

    const rect = node.getBoundingClientRect()
    if (rect.top <= window.innerHeight * 0.96) {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      {
        rootMargin: '0px 0px -8% 0px',
        threshold: 0.01
      }
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [isVisible])

  return { ref, isVisible }
}
