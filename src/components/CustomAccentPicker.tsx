import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent
} from 'react'
import type { SiteDictionary } from '../i18n/translations'
import { DEFAULT_CUSTOM_ACCENT_HEX, normalizeHexColor } from '../types/theme'
import { hexToPickerHsv, pickerHsvToHex, type PickerHsv } from '../utils/themeAccents'

export const QUICK_ACID_SWATCHES: readonly string[] = [
  '#00FFE5',
  '#00FF66',
  '#ADFF00',
  '#7C3AED',
  '#FF244C',
  '#FF00FF'
]

const HUE_RAIL_GRADIENT =
  'linear-gradient(90deg, #FF0000 0%, #FFFF00 16.67%, #00FF00 33.33%, #00FFFF 50%, #0000FF 66.67%, #FF00FF 83.33%, #FF0000 100%)'

export function isCompleteSixHexDraft(raw: string): boolean {
  const trimmed = raw.trim().replace(/^#+/, '')
  return /^[0-9a-fA-F]{6}$/.test(trimmed)
}

export function isValidShortOrFullHexDraft(raw: string): boolean {
  const trimmed = raw.trim().replace(/^#+/, '')
  return /^[0-9a-fA-F]{3}$/.test(trimmed) || /^[0-9a-fA-F]{6}$/.test(trimmed)
}

export function commitHexDraft(raw: string, fallbackHex: string): string {
  const safeFallback = normalizeHexColor(fallbackHex, DEFAULT_CUSTOM_ACCENT_HEX)
  if (!isValidShortOrFullHexDraft(raw)) {
    return safeFallback
  }
  return normalizeHexColor(raw, safeFallback)
}

interface CarriageInlineStyle extends CSSProperties {
  readonly '--hsv-ratio'?: string
}

interface HsvTrackSliderProps {
  readonly testId: string
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly unit: string
  readonly trackBackground: string
  readonly thumbColor: string
  readonly onChange: (nextValue: number) => void
}

const HsvTrackSlider = memo(function HsvTrackSlider({
  testId,
  label,
  value,
  min,
  max,
  unit,
  trackBackground,
  thumbColor,
  onChange
}: HsvTrackSliderProps): React.JSX.Element {
  const trackRef = useRef<HTMLDivElement>(null)
  const activePointerIdRef = useRef<number | null>(null)
  const dragBoundsRef = useRef<{ left: number; width: number } | null>(null)

  useEffect(() => {
    const el = trackRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      dragBoundsRef.current = null
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const measureTrackBounds = useCallback((): { left: number; width: number } | null => {
    const el = trackRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 1) return null
    const bounds = { left: rect.left, width: rect.width }
    dragBoundsRef.current = bounds
    return bounds
  }, [])

  const resolveFromClientX = useCallback(
    (clientX: number, useCachedBounds: boolean): number => {
      const bounds =
        useCachedBounds && dragBoundsRef.current !== null
          ? dragBoundsRef.current
          : measureTrackBounds()
      if (!bounds || bounds.width <= 1) return value
      const thumbPad = Math.min(11, bounds.width * 0.1)
      const usableWidth = Math.max(1, bounds.width - thumbPad * 2)
      const ratio = Math.max(0, Math.min(1, (clientX - (bounds.left + thumbPad)) / usableWidth))
      return Math.round(min + ratio * (max - min))
    },
    [measureTrackBounds, min, max, value]
  )

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      e.preventDefault()
      e.currentTarget.focus({ preventScroll: true })
      activePointerIdRef.current = e.pointerId
      measureTrackBounds()
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // synthetic pointer event without active capture target
      }
      onChange(resolveFromClientX(e.clientX, true))
    },
    [measureTrackBounds, onChange, resolveFromClientX]
  )

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (activePointerIdRef.current !== e.pointerId) return
      const next = resolveFromClientX(e.clientX, true)
      if (next === value) return
      onChange(next)
    },
    [onChange, resolveFromClientX, value]
  )

  const finishPointerDrag = useCallback((e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return
    activePointerIdRef.current = null
    dragBoundsRef.current = null
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // ignore if capture was already released
    }
  }, [])

  const handleLostCapture = useCallback(() => {
    activePointerIdRef.current = null
    dragBoundsRef.current = null
  }, [])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const span = max - min
      const coarseStep = Math.max(5, Math.round(span * 0.1))
      let next: number | null = null

      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        next = value + (e.shiftKey ? coarseStep : 1)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        next = value - (e.shiftKey ? coarseStep : 1)
      } else if (e.key === 'PageUp') {
        next = value + coarseStep
      } else if (e.key === 'PageDown') {
        next = value - coarseStep
      } else if (e.key === 'Home') {
        next = min
      } else if (e.key === 'End') {
        next = max
      }

      if (next !== null) {
        e.preventDefault()
        onChange(Math.max(min, Math.min(max, next)))
      }
    },
    [max, min, onChange, value]
  )

  const clamped = Math.max(min, Math.min(max, value))
  const ratio = max > min ? (clamped - min) / (max - min) : 0
  const carriageStyle: CarriageInlineStyle = {
    '--hsv-ratio': ratio.toFixed(4)
  }

  return (
    <div className="hsv-slider-group">
      <div className="hsv-slider-head">
        <span className="hsv-slider-label">{label}</span>
        <code className="hsv-slider-value">{`${String(clamped)}${unit}`}</code>
      </div>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clamped}
        aria-valuetext={`${String(clamped)}${unit}`}
        data-testid={testId}
        className="hsv-slider-track"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onLostPointerCapture={handleLostCapture}
        onKeyDown={handleKeyDown}
      >
        <span
          className="hsv-slider-rail"
          style={{ background: trackBackground }}
          aria-hidden="true"
        />
        <span className="hsv-slider-carriage" style={carriageStyle} aria-hidden="true">
          <span
            className="hsv-slider-thumb"
            style={{ backgroundColor: thumbColor }}
            aria-hidden="true"
          />
        </span>
      </div>
    </div>
  )
})

export interface CustomAccentPickerProps {
  readonly customAccentHex: string
  readonly copy: SiteDictionary['stylePopover']
  readonly onChangeHex: (nextHex: string) => void
}

interface HsvOverrideState {
  readonly forHex: string
  readonly hsv: PickerHsv
}

export const CustomAccentPicker = memo(function CustomAccentPicker({
  customAccentHex,
  copy,
  onChangeHex
}: CustomAccentPickerProps): React.JSX.Element {
  const activeHex = normalizeHexColor(customAccentHex, DEFAULT_CUSTOM_ACCENT_HEX)
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const [hsvOverride, setHsvOverride] = useState<HsvOverrideState | null>(null)

  const effectiveHsv = useMemo<PickerHsv>(() => {
    if (hsvOverride !== null && hsvOverride.forHex === activeHex) {
      return hsvOverride.hsv
    }
    return hexToPickerHsv(activeHex)
  }, [activeHex, hsvOverride])

  const satTrackGradient = useMemo(() => {
    const vRef = Math.max(24, effectiveHsv.value)
    const neutral = pickerHsvToHex(effectiveHsv.hue, 0, vRef)
    const vivid = pickerHsvToHex(effectiveHsv.hue, 100, Math.max(36, effectiveHsv.value))
    return `linear-gradient(90deg, ${neutral} 0%, ${vivid} 100%)`
  }, [effectiveHsv.hue, effectiveHsv.value])

  const valTrackGradient = useMemo(() => {
    const peak = pickerHsvToHex(effectiveHsv.hue, effectiveHsv.saturation, 100)
    return `linear-gradient(90deg, #050608 0%, ${peak} 100%)`
  }, [effectiveHsv.hue, effectiveHsv.saturation])

  const pureHueThumbHex = useMemo(
    () => pickerHsvToHex(effectiveHsv.hue, 100, 100),
    [effectiveHsv.hue]
  )

  const handleHueChange = useCallback(
    (nextHue: number) => {
      const clampedHue = Math.max(0, Math.min(360, nextHue))
      const nextSat = effectiveHsv.saturation < 10 ? 100 : effectiveHsv.saturation
      const nextVal = effectiveHsv.value < 12 ? 100 : effectiveHsv.value
      const nextHex = pickerHsvToHex(clampedHue % 360, nextSat, nextVal)
      setHexDraft(null)
      setHsvOverride({
        forHex: nextHex,
        hsv: { hue: clampedHue, saturation: nextSat, value: nextVal }
      })
      onChangeHex(nextHex)
    },
    [effectiveHsv.saturation, effectiveHsv.value, onChangeHex]
  )

  const handleSaturationChange = useCallback(
    (nextSat: number) => {
      const clampedSat = Math.max(0, Math.min(100, nextSat))
      const nextVal = effectiveHsv.value < 8 ? 100 : effectiveHsv.value
      const nextHex = pickerHsvToHex(effectiveHsv.hue % 360, clampedSat, nextVal)
      setHexDraft(null)
      setHsvOverride({
        forHex: nextHex,
        hsv: { hue: effectiveHsv.hue, saturation: clampedSat, value: nextVal }
      })
      onChangeHex(nextHex)
    },
    [effectiveHsv.hue, effectiveHsv.value, onChangeHex]
  )

  const handleBrightnessChange = useCallback(
    (nextVal: number) => {
      const clampedVal = Math.max(0, Math.min(100, nextVal))
      const nextHex = pickerHsvToHex(effectiveHsv.hue % 360, effectiveHsv.saturation, clampedVal)
      setHexDraft(null)
      setHsvOverride({
        forHex: nextHex,
        hsv: { hue: effectiveHsv.hue, saturation: effectiveHsv.saturation, value: clampedVal }
      })
      onChangeHex(nextHex)
    },
    [effectiveHsv.hue, effectiveHsv.saturation, onChangeHex]
  )

  const handleQuickSwatch = useCallback(
    (swatchHex: string) => {
      const normalized = normalizeHexColor(swatchHex, DEFAULT_CUSTOM_ACCENT_HEX)
      setHexDraft(null)
      setHsvOverride(null)
      onChangeHex(normalized)
    },
    [onChangeHex]
  )

  const handleHexInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const rawValue = e.target.value.slice(0, 9)
      setHexDraft(rawValue)
      if (isCompleteSixHexDraft(rawValue)) {
        const normalized = normalizeHexColor(rawValue, activeHex)
        setHsvOverride(null)
        onChangeHex(normalized)
      }
    },
    [activeHex, onChangeHex]
  )

  const finalizeHexDraft = useCallback(() => {
    if (hexDraft === null) return
    if (isValidShortOrFullHexDraft(hexDraft)) {
      const committed = commitHexDraft(hexDraft, activeHex)
      setHsvOverride(null)
      onChangeHex(committed)
    }
    setHexDraft(null)
  }, [activeHex, hexDraft, onChangeHex])

  const handleHexKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        finalizeHexDraft()
        e.currentTarget.blur()
      } else if (e.key === 'Escape') {
        setHexDraft(null)
      }
    },
    [finalizeHexDraft]
  )

  const displayedHex = hexDraft ?? activeHex
  const isDraftInvalid =
    hexDraft !== null &&
    hexDraft.trim().length > 0 &&
    !/^#?[0-9a-fA-F]{0,6}$/.test(hexDraft.trim())

  return (
    <div
      className="custom-accent-panel"
      data-testid="style-custom-picker"
      role="group"
      aria-label={copy.customHexLabel}
    >
      <div className="custom-picker-top-row">
        <div className="custom-picker-live-chip">
          <span
            className="custom-picker-live-swatch"
            style={{ backgroundColor: activeHex }}
            data-testid="custom-accent-live-swatch"
            aria-hidden="true"
          />
          <span className="custom-picker-spectrum-tag">{copy.customSpectrumBadge}</span>
        </div>

        <div className="custom-hex-field">
          <input
            type="text"
            inputMode="text"
            maxLength={9}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            aria-label={copy.customHexLabel}
            aria-invalid={isDraftInvalid}
            data-testid="custom-accent-hex-input"
            className={`custom-hex-input ${isDraftInvalid ? 'is-invalid' : ''}`}
            value={displayedHex}
            onChange={handleHexInputChange}
            onBlur={finalizeHexDraft}
            onKeyDown={handleHexKeyDown}
          />
        </div>
      </div>

      <div
        className="custom-acid-grid"
        role="group"
        aria-label={copy.customSwatchesLabel}
        data-testid="custom-accent-quick-swatches"
      >
        {QUICK_ACID_SWATCHES.map((swatchHex) => {
          const isSelected = activeHex === swatchHex
          const swatchSlug = swatchHex.slice(1).toLowerCase()
          return (
            <button
              key={swatchHex}
              type="button"
              className={`acid-swatch-btn ${isSelected ? 'is-active' : ''}`}
              onClick={() => handleQuickSwatch(swatchHex)}
              aria-label={swatchHex}
              aria-pressed={isSelected}
              title={swatchHex}
              data-testid={`custom-quick-swatch-${swatchSlug}`}
            >
              <span
                className="acid-swatch-dot"
                style={{ backgroundColor: swatchHex }}
                aria-hidden="true"
              />
            </button>
          )
        })}
      </div>

      <div className="custom-hsv-stack">
        <HsvTrackSlider
          testId="custom-hsv-hue"
          label={copy.hueLabel}
          value={effectiveHsv.hue}
          min={0}
          max={360}
          unit="°"
          trackBackground={HUE_RAIL_GRADIENT}
          thumbColor={pureHueThumbHex}
          onChange={handleHueChange}
        />
        <HsvTrackSlider
          testId="custom-hsv-saturation"
          label={copy.saturationLabel}
          value={effectiveHsv.saturation}
          min={0}
          max={100}
          unit="%"
          trackBackground={satTrackGradient}
          thumbColor={activeHex}
          onChange={handleSaturationChange}
        />
        <HsvTrackSlider
          testId="custom-hsv-brightness"
          label={copy.brightnessLabel}
          value={effectiveHsv.value}
          min={0}
          max={100}
          unit="%"
          trackBackground={valTrackGradient}
          thumbColor={activeHex}
          onChange={handleBrightnessChange}
        />
      </div>
    </div>
  )
})
