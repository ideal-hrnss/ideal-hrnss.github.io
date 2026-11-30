export interface ClueRectLike {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

export interface CluePlacementInput {
  readonly trigger: ClueRectLike
  readonly cardWidth: number
  readonly cardHeight: number
  readonly viewportWidth: number
  readonly viewportHeight: number
  readonly margin?: number
  readonly gap?: number
}

export interface CluePlacementResult {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly placement: 'top' | 'bottom'
  readonly originX: number
  readonly originY: 'top' | 'bottom'
}

export function computeInfoCluePlacement({
  trigger,
  cardWidth,
  cardHeight,
  viewportWidth,
  viewportHeight,
  margin = 12,
  gap = 10
}: CluePlacementInput): CluePlacementResult {
  const safeViewportW = Math.max(240, viewportWidth)
  const safeViewportH = Math.max(240, viewportHeight)
  const width = Math.min(cardWidth, Math.max(200, safeViewportW - margin * 2))
  const effectiveHeight = Math.min(cardHeight, Math.max(64, safeViewportH - margin * 2))

  const triggerCenterX = trigger.left + trigger.width * 0.5
  const rawLeft = triggerCenterX - width * 0.5
  const maxLeft = Math.max(margin, safeViewportW - margin - width)
  const left = Math.round(Math.max(margin, Math.min(maxLeft, rawLeft)))

  const spaceBelow = safeViewportH - trigger.bottom - margin
  const spaceAbove = trigger.top - margin

  let placement: 'top' | 'bottom'
  let rawTop: number

  if (spaceBelow >= effectiveHeight + gap) {
    placement = 'bottom'
    rawTop = trigger.bottom + gap
  } else if (spaceAbove >= effectiveHeight + gap) {
    placement = 'top'
    rawTop = trigger.top - gap - effectiveHeight
  } else if (spaceBelow >= spaceAbove) {
    placement = 'bottom'
    rawTop = safeViewportH - margin - effectiveHeight
  } else {
    placement = 'top'
    rawTop = margin
  }

  const maxTop = Math.max(margin, safeViewportH - margin - effectiveHeight)
  const top = Math.round(Math.max(margin, Math.min(maxTop, rawTop)))

  const rawOriginX = triggerCenterX - left
  const originX = Math.round(Math.max(16, Math.min(width - 16, rawOriginX)))

  return {
    left,
    top,
    width: Math.round(width),
    placement,
    originX,
    originY: placement === 'bottom' ? 'top' : 'bottom'
  }
}
