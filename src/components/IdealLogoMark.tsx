import { memo, useId } from 'react'

export interface IdealLogoMarkProps {
  size?: number
  variant?: 'obsidian' | 'glyph' | 'mono'
  className?: string
  title?: string
}

const WING_TL_PATH =
  'M 303 167 Q 313 177 303 187 L 284.5 205.5 A 58 58 0 0 0 205.5 284.5 L 187 303 Q 177 313 167 303 L 137 273 Q 120 256 137 239 L 239 137 Q 256 120 273 137 Z'

const WING_BR_PATH =
  'M 209 345 Q 199 335 209 325 L 227.5 306.5 A 58 58 0 0 0 306.5 227.5 L 325 209 Q 335 199 345 209 L 375 239 Q 392 256 375 273 L 273 375 Q 256 392 239 375 Z'

const CORE_LENS_PATH =
  'M 256 218 C 263 239 273 249 294 256 C 273 263 263 273 256 294 C 249 273 239 263 218 256 C 239 249 249 239 256 218 Z'

export const IdealLogoMark = memo(function IdealLogoMark({
  size = 24,
  variant = 'glyph',
  className,
  title
}: IdealLogoMarkProps): React.JSX.Element {
  const uid = useId().replace(/:/g, '_')

  if (variant === 'mono') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="108 108 296 296"
        fill="none"
        className={className}
        aria-hidden={title ? undefined : true}
        role={title ? 'img' : undefined}
        aria-label={title}
      >
        {title ? <title>{title}</title> : null}
        <path d={WING_TL_PATH} fill="currentColor" />
        <path d={WING_BR_PATH} fill="currentColor" />
        <path d={CORE_LENS_PATH} fill="currentColor" />
      </svg>
    )
  }

  if (variant === 'glyph') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="108 108 296 296"
        fill="none"
        className={className}
        aria-hidden={title ? undefined : true}
        role={title ? 'img' : undefined}
        aria-label={title}
      >
        {title ? <title>{title}</title> : null}
        <path d={WING_TL_PATH} fill="var(--logo-wing-tl, currentColor)" />
        <path d={WING_BR_PATH} fill="var(--logo-wing-br, currentColor)" />
        <path d={CORE_LENS_PATH} fill="var(--logo-core, currentColor)" />
      </svg>
    )
  }

  const haloId = `ideal_halo_${uid}`
  const glowFilterId = `ideal_glow_${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="24 24 464 464"
      fill="none"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <radialGradient id={haloId} cx="256" cy="256" r="176" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.42} />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.16} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
        <filter id={glowFilterId} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      <rect
        x="33"
        y="33"
        width="446"
        height="446"
        rx="104"
        fill="#000000"
        stroke="rgba(255, 255, 255, 0.16)"
        strokeWidth="2"
      />
      <circle cx="256" cy="256" r="176" fill={`url(#${haloId})`} />
      <g filter={`url(#${glowFilterId})`} opacity={0.58}>
        <path d={WING_TL_PATH} fill="#FFFFFF" />
        <path d={WING_BR_PATH} fill="#FFFFFF" />
        <path d={CORE_LENS_PATH} fill="#FFFFFF" />
      </g>
      <g>
        <path d={WING_TL_PATH} fill="#FFFFFF" />
        <path d={WING_BR_PATH} fill="#FFFFFF" />
        <path d={CORE_LENS_PATH} fill="#FFFFFF" />
      </g>
    </svg>
  )
})
