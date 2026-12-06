/**
 * 100% чистые векторные Path2D-контуры для каллиграфии, готических рун,
 * лапидарных алхимических надписей и HUD-телеметрии векторных обоев IDEal (1:1 с desktop IDEal).
 * Ноль обращений к ctx.fillText и системным шрифтам.
 */

export type VectorStrokeStyle = 'gothic' | 'lapidary' | 'hud' | 'kanji'

export interface VectorGlyphDef {
  readonly width: number
  readonly paths: readonly string[]
  readonly fillPaths?: readonly string[]
}

export const GOTHIC_GLYPHS: Readonly<Record<string, VectorGlyphDef>> = {
  I: {
    width: 46,
    paths: [
      'M 23 12 L 23 88',
      'M 13 18 L 23 10 L 33 18',
      'M 13 82 L 23 90 L 33 82',
      'M 18 48 L 28 48'
    ]
  },
  D: {
    width: 72,
    paths: [
      'M 18 14 L 18 86',
      'M 12 20 L 22 12 L 50 16 L 62 34 L 62 66 L 48 84 L 14 86',
      'M 25 22 L 25 78'
    ]
  },
  E: {
    width: 64,
    paths: [
      'M 18 16 L 18 84',
      'M 14 20 L 26 12 L 54 16 L 46 24',
      'M 18 50 L 46 48',
      'M 14 80 L 26 88 L 56 82 L 48 74'
    ]
  },
  A: {
    width: 74,
    paths: [
      'M 12 86 L 37 12 L 62 86',
      'M 28 18 L 37 10 L 46 18',
      'M 22 58 L 52 58',
      'M 6 86 L 20 82',
      'M 54 82 L 68 86'
    ]
  },
  L: {
    width: 60,
    paths: [
      'M 18 14 L 18 84',
      'M 10 20 L 18 11 L 27 19',
      'M 14 82 L 26 88 L 54 82 L 48 73'
    ]
  },
  S: {
    width: 64,
    paths: [
      'M 52 22 L 38 12 L 16 20 L 14 38 L 50 56 L 52 78 L 32 88 L 12 78',
      'M 46 16 L 55 24',
      'M 10 74 L 18 84'
    ]
  },
  G: {
    width: 72,
    paths: [
      'M 56 24 L 40 12 L 18 22 L 14 50 L 18 78 L 40 88 L 58 76 L 58 52 L 38 52',
      'M 23 26 L 23 74'
    ]
  },
  N: {
    width: 74,
    paths: [
      'M 16 86 L 16 14 L 58 86 L 58 14',
      'M 10 20 L 16 11 L 24 18',
      'M 50 18 L 58 11 L 64 20',
      'M 10 82 L 22 88'
    ]
  },
  O: {
    width: 72,
    paths: [
      'M 36 12 L 58 26 L 58 74 L 36 88 L 14 74 L 14 26 Z',
      'M 22 30 L 22 70',
      'M 50 30 L 50 70'
    ]
  },
  C: {
    width: 64,
    paths: [
      'M 54 24 L 36 12 L 16 24 L 14 50 L 16 76 L 36 88 L 54 76',
      'M 22 28 L 22 72'
    ]
  },
  T: {
    width: 68,
    paths: [
      'M 10 18 L 34 12 L 58 18',
      'M 34 14 L 34 86',
      'M 24 82 L 34 90 L 44 82'
    ]
  },
  '✦': {
    width: 72,
    paths: [],
    fillPaths: ['M 36 8 L 44 40 L 66 50 L 44 60 L 36 92 L 28 60 L 6 50 L 28 40 Z']
  },
  '✧': {
    width: 72,
    paths: ['M 36 10 L 43 41 L 64 50 L 43 59 L 36 90 L 29 59 L 8 50 L 29 41 Z']
  },
  '☩': {
    width: 72,
    paths: [
      'M 36 10 L 36 90',
      'M 12 46 L 60 46',
      'M 26 12 L 46 12',
      'M 26 88 L 46 88',
      'M 12 36 L 12 56',
      'M 60 36 L 60 56'
    ]
  },
  '✠': {
    width: 74,
    paths: [
      'M 37 46 L 24 12 L 37 22 L 50 12 Z',
      'M 37 54 L 24 88 L 37 78 L 50 88 Z',
      'M 33 50 L 8 36 L 18 50 L 8 64 Z',
      'M 41 50 L 66 36 L 56 50 L 66 64 Z'
    ]
  }
}

export const LAPIDARY_GLYPHS: Readonly<Record<string, VectorGlyphDef>> = {
  A: {
    width: 76,
    paths: ['M 12 86 L 38 14 L 64 86', 'M 22 60 L 54 60', 'M 6 86 L 19 86', 'M 57 86 L 70 86']
  },
  C: {
    width: 72,
    paths: ['M 60 26 C 52 14 34 12 22 22 C 11 33 11 67 22 78 C 34 88 52 86 60 74']
  },
  E: {
    width: 64,
    paths: ['M 16 14 L 16 86', 'M 10 14 L 56 14', 'M 16 49 L 48 49', 'M 10 86 L 56 86']
  },
  G: {
    width: 76,
    paths: [
      'M 62 26 C 53 14 34 12 22 22 C 11 33 11 67 22 78 C 34 88 54 86 62 74 L 62 52 L 42 52'
    ]
  },
  I: {
    width: 36,
    paths: ['M 18 14 L 18 86', 'M 9 14 L 27 14', 'M 9 86 L 27 86']
  },
  L: {
    width: 60,
    paths: ['M 16 14 L 16 86', 'M 9 14 L 24 14', 'M 9 86 L 54 86 L 54 78']
  },
  N: {
    width: 76,
    paths: [
      'M 16 86 L 16 14 L 60 86 L 60 14',
      'M 9 14 L 22 14',
      'M 54 14 L 67 14',
      'M 9 86 L 23 86'
    ]
  },
  O: {
    width: 78,
    paths: [
      'M 39 14 C 58 14 67 30 67 50 C 67 70 58 86 39 86 C 20 86 11 70 11 50 C 11 30 20 14 39 14 Z'
    ]
  },
  Q: {
    width: 80,
    paths: [
      'M 39 14 C 58 14 67 30 67 50 C 67 70 58 86 39 86 C 20 86 11 70 11 50 C 11 30 20 14 39 14 Z',
      'M 46 72 C 56 80 62 90 73 92'
    ]
  },
  R: {
    width: 72,
    paths: [
      'M 16 14 L 16 86',
      'M 10 14 L 44 14 C 58 14 62 24 62 34 C 62 44 56 52 42 52 L 16 52',
      'M 38 52 L 62 86',
      'M 10 86 L 24 86',
      'M 54 86 L 68 86'
    ]
  },
  S: {
    width: 66,
    paths: ['M 54 24 C 46 14 26 12 18 22 C 11 31 15 42 33 48 C 52 54 58 65 50 78 C 42 88 20 88 12 76']
  },
  T: {
    width: 70,
    paths: [
      'M 10 14 L 60 14',
      'M 10 14 L 10 21',
      'M 60 14 L 60 21',
      'M 35 14 L 35 86',
      'M 25 86 L 45 86'
    ]
  },
  U: {
    width: 74,
    paths: [
      'M 16 14 L 16 62 C 16 78 25 86 37 86 C 49 86 58 78 58 62 L 58 14',
      'M 9 14 L 23 14',
      'M 51 14 L 65 14'
    ]
  },
  V: {
    width: 74,
    paths: ['M 12 14 L 37 86 L 62 14', 'M 6 14 L 20 14', 'M 54 14 L 68 14']
  },
  '·': {
    width: 34,
    paths: [],
    fillPaths: ['M 17 42 L 24 50 L 17 58 L 10 50 Z']
  },
  ' ': {
    width: 34,
    paths: []
  }
}

export const HUD_GLYPHS: Readonly<Record<string, VectorGlyphDef>> = {
  '0': {
    width: 64,
    paths: ['M 18 16 L 46 16 L 54 24 L 54 76 L 46 84 L 18 84 L 10 76 L 10 24 Z', 'M 18 72 L 46 28']
  },
  '1': { width: 52, paths: ['M 16 28 L 30 16 L 30 84', 'M 14 84 L 46 84'] },
  '2': { width: 64, paths: ['M 12 26 L 22 16 L 46 16 L 54 26 L 54 40 L 12 84 L 56 84'] },
  '3': {
    width: 64,
    paths: [
      'M 12 24 L 22 16 L 46 16 L 54 24 L 54 42 L 44 50 L 24 50',
      'M 44 50 L 54 58 L 54 76 L 46 84 L 20 84 L 12 76'
    ]
  },
  '4': { width: 66, paths: ['M 46 84 L 46 16 L 10 60 L 58 60'] },
  '5': { width: 64, paths: ['M 52 16 L 14 16 L 14 48 L 44 48 L 54 56 L 54 76 L 44 84 L 14 84'] },
  '6': {
    width: 64,
    paths: ['M 50 20 L 42 16 L 20 16 L 12 24 L 12 76 L 20 84 L 46 84 L 54 76 L 54 56 L 46 48 L 12 48']
  },
  '7': { width: 62, paths: ['M 10 16 L 54 16 L 24 84'] },
  '8': {
    width: 64,
    paths: [
      'M 18 50 L 12 42 L 12 24 L 20 16 L 44 16 L 52 24 L 52 42 L 46 50 L 18 50 L 10 58 L 10 76 L 18 84 L 46 84 L 54 76 L 54 58 L 46 50'
    ]
  },
  '9': {
    width: 64,
    paths: ['M 14 80 L 22 84 L 44 84 L 52 76 L 52 24 L 44 16 L 20 16 L 12 24 L 12 44 L 20 52 L 52 52']
  },
  A: { width: 66, paths: ['M 10 84 L 33 16 L 56 84', 'M 18 60 L 48 60'] },
  B: {
    width: 64,
    paths: [
      'M 14 16 L 14 84 L 44 84 L 54 74 L 54 58 L 44 50 L 14 50',
      'M 14 16 L 42 16 L 52 24 L 52 40 L 42 50'
    ]
  },
  C: { width: 64, paths: ['M 54 24 L 44 16 L 20 16 L 12 24 L 12 76 L 20 84 L 44 84 L 54 76'] },
  E: { width: 60, paths: ['M 52 16 L 14 16 L 14 84 L 52 84', 'M 14 50 L 44 50'] },
  K: { width: 64, paths: ['M 14 16 L 14 84', 'M 54 16 L 14 54', 'M 28 42 L 56 84'] },
  L: { width: 58, paths: ['M 14 16 L 14 84 L 52 84'] },
  N: { width: 66, paths: ['M 14 84 L 14 16 L 52 84 L 52 16'] },
  O: { width: 66, paths: ['M 20 16 L 46 16 L 54 24 L 54 76 L 46 84 L 20 84 L 12 76 L 12 24 Z'] },
  R: {
    width: 64,
    paths: ['M 14 84 L 14 16 L 44 16 L 54 26 L 54 44 L 44 52 L 14 52', 'M 34 52 L 54 84']
  },
  S: {
    width: 64,
    paths: ['M 52 24 L 44 16 L 20 16 L 12 24 L 12 40 L 20 48 L 44 52 L 52 60 L 52 76 L 44 84 L 20 84 L 12 76']
  },
  T: { width: 64, paths: ['M 8 16 L 56 16', 'M 32 16 L 32 84'] },
  W: { width: 78, paths: ['M 10 16 L 22 84 L 39 42 L 56 84 L 68 16'] },
  Y: { width: 64, paths: ['M 10 16 L 32 50 L 54 16', 'M 32 50 L 32 84'] },
  Z: { width: 64, paths: ['M 12 16 L 54 16 L 12 84 L 54 84'] },
  '.': { width: 28, paths: [], fillPaths: ['M 10 74 L 18 74 L 18 84 L 10 84 Z'] },
  '·': { width: 32, paths: [], fillPaths: ['M 12 45 L 20 45 L 20 55 L 12 55 Z'] },
  '+': { width: 54, paths: ['M 27 30 L 27 70', 'M 9 50 L 45 50'] },
  '-': { width: 54, paths: ['M 10 50 L 44 50'] },
  '°': {
    width: 38,
    paths: ['M 19 16 C 25 16 29 20 29 26 C 29 32 25 36 19 36 C 13 36 9 32 9 26 C 9 20 13 16 19 16 Z']
  },
  ' ': { width: 34, paths: [] }
}

export const SUMI_KANJI_GLYPHS: Readonly<Record<string, VectorGlyphDef>> = {
  東: {
    width: 100,
    paths: [
      'M 20 21 Q 50 18 80 19',
      'M 24 34 L 76 32 L 73 59 L 27 60 Z',
      'M 27 46 Q 50 45 73 45',
      'M 50 9 L 50 92',
      'M 49 60 Q 35 76 16 88',
      'M 51 60 Q 66 76 86 87'
    ]
  },
  京: {
    width: 100,
    paths: [
      'M 49 10 L 51 20',
      'M 14 25 Q 50 22 86 24',
      'M 28 37 L 72 36 L 69 57 L 31 58 Z',
      'M 50 58 L 50 86 Q 48 92 41 88',
      'M 32 69 Q 24 79 16 85',
      'M 68 69 Q 77 78 85 84'
    ]
  },
  靜: {
    width: 100,
    paths: [
      'M 15 21 L 45 20',
      'M 19 32 L 42 31',
      'M 11 43 L 48 42',
      'M 30 11 L 30 42',
      'M 18 52 L 42 52 L 42 89 L 36 86',
      'M 18 52 L 18 90',
      'M 19 64 L 41 64',
      'M 19 75 L 41 75',
      'M 82 12 Q 68 18 56 20',
      'M 58 26 L 62 34',
      'M 70 23 L 72 32',
      'M 84 22 L 79 33',
      'M 56 41 L 84 40 L 82 65 L 55 66',
      'M 51 53 L 90 52',
      'M 70 39 L 70 88 Q 68 93 61 89'
    ]
  },
  寂: {
    width: 100,
    paths: [
      'M 49 10 L 51 19',
      'M 18 23 L 15 36',
      'M 18 24 Q 50 21 84 23 L 80 35',
      'M 34 33 L 34 55',
      'M 35 43 L 49 42',
      'M 17 56 L 50 55',
      'M 34 56 L 34 88 Q 32 92 27 88',
      'M 24 67 Q 20 77 15 84',
      'M 42 66 L 48 76',
      'M 55 46 L 81 45 Q 74 71 53 88',
      'M 58 55 Q 69 73 86 88'
    ]
  },
  零: {
    width: 100,
    paths: [
      'M 20 15 L 80 15',
      'M 16 28 L 16 46',
      'M 16 28 L 84 28 L 82 45',
      'M 50 16 L 50 48',
      'M 26 35 L 36 37',
      'M 26 42 L 36 44',
      'M 64 35 L 74 37',
      'M 64 42 L 74 44',
      'M 50 51 Q 34 64 16 71',
      'M 50 51 Q 66 64 84 71',
      'M 45 64 L 55 66',
      'M 27 74 L 73 74 L 54 88',
      'M 44 82 L 62 91'
    ]
  }
}

const path2DCache = new Map<string, Path2D>()

function getCachedPath2D(svgPath: string): Path2D | null {
  if (typeof Path2D === 'undefined') return null
  const existing = path2DCache.get(svgPath)
  if (existing) return existing
  const created = new Path2D(svgPath)
  path2DCache.set(svgPath, created)
  return created
}

function resolveGlyphTable(style: VectorStrokeStyle): Readonly<Record<string, VectorGlyphDef>> {
  switch (style) {
    case 'gothic':
      return GOTHIC_GLYPHS
    case 'lapidary':
      return LAPIDARY_GLYPHS
    case 'hud':
      return HUD_GLYPHS
    case 'kanji':
      return SUMI_KANJI_GLYPHS
  }
}

export function measureVectorTextWidth(
  text: string,
  style: VectorStrokeStyle,
  fontSizePx: number,
  trackingEm = 0.08
): number {
  const table = resolveGlyphTable(style)
  const scale = fontSizePx / 100
  const len = text.length
  let totalUnits = 0
  let glyphCount = 0
  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i)
    let ch: string
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < len) {
      ch = text.slice(i, i + 2)
      i += 1
    } else {
      ch = text.charAt(i)
    }
    const def = table[ch] ?? (code >= 97 && code <= 122 ? table[ch.toUpperCase()] : undefined)
    totalUnits += def ? def.width : 46
    glyphCount += 1
  }
  if (glyphCount > 1) {
    totalUnits += (glyphCount - 1) * trackingEm * 100
  }
  return totalUnits * scale
}

export interface VectorGlyphDrawContext {
  strokeStyle: string | CanvasGradient | CanvasPattern
  fillStyle: string | CanvasGradient | CanvasPattern
  lineCap: CanvasLineCap
  lineJoin: CanvasLineJoin
  lineWidth: number
  save(): void
  restore(): void
  translate(x: number, y: number): void
  scale(x: number, y: number): void
  stroke(path?: Path2D): void
  fill(path?: Path2D): void
}

export interface DrawVectorTextOptions {
  align?: 'left' | 'center' | 'right'
  color: string
  lineWidth: number
  trackingEm?: number
  lineCap?: CanvasLineCap
  lineJoin?: CanvasLineJoin
}

export function drawVectorPathText(
  ctx: VectorGlyphDrawContext,
  text: string,
  x: number,
  y: number,
  fontSizePx: number,
  style: VectorStrokeStyle,
  opts: DrawVectorTextOptions
): void {
  const table = resolveGlyphTable(style)
  const scale = fontSizePx / 100
  const trackingVal = opts.trackingEm ?? (style === 'lapidary' ? 0.22 : 0.09)
  const tracking = trackingVal * 100
  const totalWidth = measureVectorTextWidth(text, style, fontSizePx, trackingVal)
  const startX =
    opts.align === 'center' ? x - totalWidth * 0.5 : opts.align === 'right' ? x - totalWidth : x
  const startY = y - fontSizePx * 0.5

  ctx.save()
  ctx.strokeStyle = opts.color
  ctx.fillStyle = opts.color
  ctx.lineCap = opts.lineCap ?? (style === 'kanji' ? 'round' : 'square')
  ctx.lineJoin = opts.lineJoin ?? (style === 'gothic' ? 'miter' : 'round')
  ctx.lineWidth = Math.max(0.75, opts.lineWidth) / Math.max(0.001, scale)

  let cursorX = startX
  const len = text.length
  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i)
    let ch: string
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < len) {
      ch = text.slice(i, i + 2)
      i += 1
    } else {
      ch = text.charAt(i)
    }
    const def = table[ch] ?? (code >= 97 && code <= 122 ? table[ch.toUpperCase()] : undefined)
    if (!def) {
      cursorX += (46 + tracking) * scale
      continue
    }
    ctx.save()
    ctx.translate(cursorX, startY)
    ctx.scale(scale, scale)
    for (let p = 0; p < def.paths.length; p++) {
      const d = def.paths[p]
      if (!d) continue
      const p2d = getCachedPath2D(d)
      if (p2d) {
        ctx.stroke(p2d)
      }
    }
    if (def.fillPaths) {
      for (let p = 0; p < def.fillPaths.length; p++) {
        const d = def.fillPaths[p]
        if (!d) continue
        const p2d = getCachedPath2D(d)
        if (p2d) {
          ctx.fill(p2d)
        }
      }
    }
    ctx.restore()
    cursorX += (def.width + tracking) * scale
  }
  ctx.restore()
}
