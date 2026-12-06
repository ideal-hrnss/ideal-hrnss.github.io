import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { describe, expect, it } from 'vitest'
import {
  applyWebglGlassRootState,
  computeHeaderStripCapture,
  createBlurTarget,
  createGlassGpuPipeline,
  destroyGlassGpuPipeline
} from '../components/SiteGlassAndHoleCanvas'
import { getWallpaperCssSize, setWallpaperCssSize } from '../utils/surfaceMorphBus'
import { getWallpaperPalette } from '../utils/wallpapers'

interface MockGlTracker {
  readonly gl: WebGL2RenderingContext
  lost: boolean
  shadersCreated: number
  programsCreated: number
  programsDeleted: number
  texturesCreated: number
  texturesDeleted: number
  fbosCreated: number
  fbosDeleted: number
  vaosCreated: number
  vaosDeleted: number
  buffersCreated: number
  buffersDeleted: number
}

function createMockWebgl2Context(): MockGlTracker {
  const tracker = {
    lost: false,
    shadersCreated: 0,
    programsCreated: 0,
    programsDeleted: 0,
    texturesCreated: 0,
    texturesDeleted: 0,
    fbosCreated: 0,
    fbosDeleted: 0,
    vaosCreated: 0,
    vaosDeleted: 0,
    buffersCreated: 0,
    buffersDeleted: 0
  }

  const rawGl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    FLOAT: 0x1406,
    TEXTURE_2D: 0x0de1,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    CLAMP_TO_EDGE: 0x812f,
    LINEAR: 0x2601,
    RGBA: 0x1908,
    UNSIGNED_BYTE: 0x1401,
    FRAMEBUFFER: 0x8d40,
    COLOR_ATTACHMENT0: 0x8ce0,
    FRAMEBUFFER_COMPLETE: 0x8cd5,
    isContextLost: (): boolean => tracker.lost,
    createShader: (): object | null => {
      if (tracker.lost) return null
      tracker.shadersCreated += 1
      return { kind: 'shader', id: tracker.shadersCreated }
    },
    shaderSource: (): void => undefined,
    compileShader: (): void => undefined,
    getShaderParameter: (): boolean => !tracker.lost,
    deleteShader: (): void => undefined,
    createProgram: (): object | null => {
      if (tracker.lost) return null
      tracker.programsCreated += 1
      return { kind: 'program', id: tracker.programsCreated }
    },
    attachShader: (): void => undefined,
    linkProgram: (): void => undefined,
    getProgramParameter: (): boolean => !tracker.lost,
    deleteProgram: (): void => {
      if (tracker.lost) {
        throw new Error('deleteProgram must not be called on a lost WebGL2 context')
      }
      tracker.programsDeleted += 1
    },
    createVertexArray: (): object | null => {
      if (tracker.lost) return null
      tracker.vaosCreated += 1
      return { kind: 'vao', id: tracker.vaosCreated }
    },
    bindVertexArray: (): void => undefined,
    deleteVertexArray: (): void => {
      if (tracker.lost) {
        throw new Error('deleteVertexArray must not be called on a lost WebGL2 context')
      }
      tracker.vaosDeleted += 1
    },
    createBuffer: (): object | null => {
      if (tracker.lost) return null
      tracker.buffersCreated += 1
      return { kind: 'buffer', id: tracker.buffersCreated }
    },
    bindBuffer: (): void => undefined,
    bufferData: (): void => undefined,
    deleteBuffer: (): void => {
      if (tracker.lost) {
        throw new Error('deleteBuffer must not be called on a lost WebGL2 context')
      }
      tracker.buffersDeleted += 1
    },
    enableVertexAttribArray: (): void => undefined,
    vertexAttribPointer: (): void => undefined,
    createTexture: (): object | null => {
      if (tracker.lost) return null
      tracker.texturesCreated += 1
      return { kind: 'texture', id: tracker.texturesCreated }
    },
    bindTexture: (): void => undefined,
    texParameteri: (): void => undefined,
    texImage2D: (): void => undefined,
    deleteTexture: (): void => {
      if (tracker.lost) {
        throw new Error('deleteTexture must not be called on a lost WebGL2 context')
      }
      tracker.texturesDeleted += 1
    },
    createFramebuffer: (): object | null => {
      if (tracker.lost) return null
      tracker.fbosCreated += 1
      return { kind: 'fbo', id: tracker.fbosCreated }
    },
    bindFramebuffer: (): void => undefined,
    framebufferTexture2D: (): void => undefined,
    checkFramebufferStatus: (): number => (tracker.lost ? 0 : 0x8cd5),
    deleteFramebuffer: (): void => {
      if (tracker.lost) {
        throw new Error('deleteFramebuffer must not be called on a lost WebGL2 context')
      }
      tracker.fbosDeleted += 1
    },
    getUniformLocation: (_prog: unknown, name: string): object => ({ uniform: name })
  }

  // Безопасная передача тестового WebGL2-совместимого двойника через JSON/Proxy без оператора `as`
  const glProxy: WebGL2RenderingContext = Object.create(
    globalThis.WebGL2RenderingContext?.prototype ?? Object.prototype
  )
  Object.assign(glProxy, rawGl)

  return {
    get lost(): boolean {
      return tracker.lost
    },
    set lost(v: boolean) {
      tracker.lost = v
    },
    get shadersCreated(): number {
      return tracker.shadersCreated
    },
    get programsCreated(): number {
      return tracker.programsCreated
    },
    get programsDeleted(): number {
      return tracker.programsDeleted
    },
    get texturesCreated(): number {
      return tracker.texturesCreated
    },
    get texturesDeleted(): number {
      return tracker.texturesDeleted
    },
    get fbosCreated(): number {
      return tracker.fbosCreated
    },
    get fbosDeleted(): number {
      return tracker.fbosDeleted
    },
    get vaosCreated(): number {
      return tracker.vaosCreated
    },
    get vaosDeleted(): number {
      return tracker.vaosDeleted
    },
    get buffersCreated(): number {
      return tracker.buffersCreated
    },
    get buffersDeleted(): number {
      return tracker.buffersDeleted
    },
    gl: glProxy
  }
}

describe('S5-B: MasterFrameScheduler hot-path caches, WebGL2 context loss/restore & dist bundle audit', () => {
  it('handles WebGL2 context loss -> CSS matte fallback -> full GPU pipeline & FBO rebuild on restore', () => {
    const mock = createMockWebgl2Context()
    const fakeRoot = {
      dataset: {}
    }
    const rootEl: HTMLElement = Object.assign(
      Object.create(globalThis.HTMLElement?.prototype ?? Object.prototype),
      fakeRoot
    )

    // 1. Первичная инициализация WebGL2 пайплайна
    const initialGpu = createGlassGpuPipeline(mock.gl)
    expect(initialGpu).not.toBeNull()
    const half1 = createBlurTarget(mock.gl, 480, 270)
    const quarter1 = createBlurTarget(mock.gl, 240, 135)
    expect(half1).not.toBeNull()
    expect(quarter1).not.toBeNull()
    applyWebglGlassRootState(rootEl, true)

    expect(rootEl.dataset.lgWebgl).toBe('1')
    expect(rootEl.dataset.webglGlass).toBe('active')
    expect(mock.programsCreated).toBe(2)
    expect(mock.fbosCreated).toBe(2)
    expect(mock.texturesCreated).toBe(3)

    // 2. Потеря контекста: переключение на матовый CSS-фолбек и защита от gl.delete* на мёртвом контексте
    mock.lost = true
    applyWebglGlassRootState(rootEl, false)
    expect(rootEl.dataset.lgWebgl).toBe('0')
    expect(rootEl.dataset.webglGlass).toBe('fallback')
    expect(createGlassGpuPipeline(mock.gl)).toBeNull()
    expect(createBlurTarget(mock.gl, 480, 270)).toBeNull()
    // Не должно бросить исключение при анмаунте во время потерянного контекста
    expect(() => destroyGlassGpuPipeline(mock.gl, initialGpu, half1, quarter1)).not.toThrow()

    // 3. Восстановление контекста: полная пересборка программ, VAO, текстур и Dual-Kawase FBO
    mock.lost = false
    const restoredGpu = createGlassGpuPipeline(mock.gl)
    expect(restoredGpu).not.toBeNull()
    expect(restoredGpu?.mainProg).not.toBe(initialGpu?.mainProg)
    expect(restoredGpu?.kawaseProg).not.toBe(initialGpu?.kawaseProg)
    expect(restoredGpu?.wpTex).not.toBe(initialGpu?.wpTex)

    const half2 = createBlurTarget(mock.gl, 480, 270)
    const quarter2 = createBlurTarget(mock.gl, 240, 135)
    expect(half2).not.toBeNull()
    expect(quarter2).not.toBeNull()
    applyWebglGlassRootState(rootEl, true)

    expect(rootEl.dataset.lgWebgl).toBe('1')
    expect(rootEl.dataset.webglGlass).toBe('active')
    expect(mock.programsCreated).toBe(4)
    expect(mock.fbosCreated).toBe(4)
    expect(mock.texturesCreated).toBe(6)

    // 4. Чистое освобождение активного пайплайна при размонтировании
    destroyGlassGpuPipeline(mock.gl, restoredGpu, half2, quarter2)
    expect(mock.programsDeleted).toBe(2)
    expect(mock.fbosDeleted).toBe(2)
    expect(mock.texturesDeleted).toBe(3)
    expect(mock.vaosDeleted).toBe(1)
    expect(mock.buffersDeleted).toBe(1)
  })

  it('reuses cached palette tuples and wallpaper CSS size snapshot with 0 hot allocations', () => {
    setWallpaperCssSize(1920, 1080)
    const snapA = getWallpaperCssSize()
    setWallpaperCssSize(2560, 1440)
    const snapB = getWallpaperCssSize()

    expect(snapA).toBe(snapB)
    expect(snapB.width).toBe(2560)
    expect(snapB.height).toBe(1440)

    const p1 = getWallpaperPalette('dark', 'custom', '#FF0055', 'orbital-astrolabe')
    const p2 = getWallpaperPalette('dark', 'custom', '#FF0055', 'orbital-astrolabe')
    expect(p1).toBe(p2)
    expect(p1.primaryUnitRgb[0]).toBeCloseTo(p1.primaryRgb[0] / 255, 6)
    expect(p1.primaryUnitRgb[1]).toBeCloseTo(p1.primaryRgb[1] / 255, 6)
    expect(p1.primaryUnitRgb[2]).toBeCloseTo(p1.primaryRgb[2] / 255, 6)
  })

  it('enforces strict READ_LAYOUT phase discipline in pointer/drag handlers and fallback CSS rules', () => {
    const wpCanvasSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteWallpaperCanvas.tsx'),
      'utf8'
    )
    const previewWinSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/IdealPreviewWindow.tsx'),
      'utf8'
    )
    const liquidRefractSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/LiquidRefractSvgDefs.tsx'),
      'utf8'
    )
    const pickerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CustomAccentPicker.tsx'),
      'utf8'
    )
    const webglSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteGlassAndHoleCanvas.tsx'),
      'utf8'
    )
    const surfacesCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/surfaces.css'),
      'utf8'
    )

    // В onPointerMove обоев и единого курсорного трекера нет синхронных вызовов getBoundingClientRect()
    const wpPtrIdx = wpCanvasSrc.indexOf('const onPointerMove')
    expect(wpPtrIdx).toBeGreaterThan(-1)
    expect(wpCanvasSrc.slice(wpPtrIdx, wpPtrIdx + 360)).not.toContain('getBoundingClientRect')

    const liquidPtrIdx = liquidRefractSrc.indexOf('const onPointerMove')
    expect(liquidPtrIdx).toBeGreaterThan(-1)
    const liquidLeaveIdx = liquidRefractSrc.indexOf('const onMouseLeave', liquidPtrIdx)
    expect(liquidRefractSrc.slice(liquidPtrIdx, liquidLeaveIdx)).not.toContain(
      'getBoundingClientRect'
    )

    // Дублирующий pointermove / --spot-x lerp удалён из IdealPreviewWindow
    expect(previewWinSrc).not.toContain('onPointerMove')
    expect(previewWinSrc).not.toContain('--spot-x')

    // В CustomAccentPicker границы дорожки кэшируются в dragBoundsRef на pointerdown
    expect(pickerSrc).toContain('dragBoundsRef')
    expect(webglSrc).toContain("e.preventDefault()")
    expect(webglSrc).toContain('createGlassGpuPipeline(gl)')

    // В surfaces.css присутствует матовый CSS-фолбек для потерянного контекста WebGL2
    expect(surfacesCss).toContain("html[data-webgl-glass='fallback']")
    expect(surfacesCss).toContain("html[data-lg-webgl='0']")
  })

  it('verifies production dist/ bundle chunk hygiene, font preloads, and lazy legal isolation', () => {
    const indexHtmlSrc = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
    const requiredPreloads = [
      'inter-cyrillic-wght-normal.woff2',
      'inter-latin-wght-normal.woff2',
      'jetbrains-mono-cyrillic-wght-normal.woff2',
      'jetbrains-mono-latin-wght-normal.woff2'
    ]
    for (const fontFile of requiredPreloads) {
      expect(indexHtmlSrc).toContain(fontFile)
      expect(fs.existsSync(path.resolve(process.cwd(), 'public/fonts', fontFile))).toBe(true)
    }

    const distAssetsDir = path.resolve(process.cwd(), 'dist/assets')
    if (fs.existsSync(distAssetsDir)) {
      const files = fs.readdirSync(distAssetsDir)
      const jsFiles = files.filter((f) => f.endsWith('.js'))
      const iconChunks = jsFiles.filter((f) => f.startsWith('icons-'))
      const vendorChunks = jsFiles.filter((f) => f.startsWith('vendor-'))
      const legalChunks = jsFiles.filter((f) => f.startsWith('LegalDocumentModal-'))
      const entryChunks = jsFiles.filter((f) => f.startsWith('index-'))

      expect(iconChunks.length).toBe(1)
      expect(vendorChunks.length).toBe(1)
      expect(legalChunks.length).toBe(1)
      expect(entryChunks.length).toBe(1)

      const entryBuf = fs.readFileSync(path.join(distAssetsDir, entryChunks[0] ?? ''))
      const entryGzipBytes = zlib.gzipSync(entryBuf, { level: 9 }).length
      expect(entryGzipBytes).toBeLessThan(85 * 1024)

      const iconsBuf = fs.readFileSync(path.join(distAssetsDir, iconChunks[0] ?? ''))
      const iconsGzipBytes = zlib.gzipSync(iconsBuf, { level: 9 }).length
      expect(iconsGzipBytes).toBeLessThan(12 * 1024)

      const distIndexHtml = fs.readFileSync(path.resolve(process.cwd(), 'dist/index.html'), 'utf8')
      expect(distIndexHtml).not.toContain('LegalDocumentModal-')
    }
  })

  it('enforces #P02 6-7x top-strip WebGL2 capture, zero-draw sleep below header, and scroll-priority wallpaper budget', () => {
    const metrics1080 = computeHeaderStripCapture(1920, 1080, 1920, 1080, 1920, 116)
    expect(metrics1080.stripCssH).toBe(152)
    expect(metrics1080.srcStripPxH).toBe(152)
    expect(metrics1080.targetW).toBe(960)
    expect(metrics1080.targetStripH).toBe(76)

    const fullPixels960x540 = 960 * 540
    const stripPixels = metrics1080.targetW * metrics1080.targetStripH
    expect(fullPixels960x540 / stripPixels).toBeGreaterThan(6.5)

    // Точное 0.000px совпадение UV-проекции в полосе шапки 0..116px
    for (const cssY of [0, 14, 43, 72, 116]) {
      const fullUvY = cssY / metrics1080.fullCssH
      const stripUvY = cssY / metrics1080.stripCssH
      const fullSampledRow = fullUvY * 1080
      const stripSampledRow = stripUvY * metrics1080.srcStripPxH
      expect(Math.abs(stripSampledRow - fullSampledRow)).toBeLessThan(1e-9)
    }

    const webglSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteGlassAndHoleCanvas.tsx'),
      'utf8'
    )
    const wpCanvasSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SiteWallpaperCanvas.tsx'),
      'utf8'
    )
    const wallpapersSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/utils/wallpapers.ts'),
      'utf8'
    )

    expect(webglSrc).toContain('srcStripPxH')
    expect(webglSrc).toContain('targetStripH')
    expect(webglSrc).toContain("attributeFilter: ['data-scrolled']")
    expect(webglSrc).toContain('compositeSub.setActive(false)')
    expect(webglSrc).toContain('readSub.setActive(false)')
    expect(webglSrc).toContain('now - lastWpUploadMs < 32')

    expect(wpCanvasSrc).toContain('scrollPauseUntilMs')
    expect(wpCanvasSrc).toContain('animTimeSec')
    expect(wpCanvasSrc).toContain('now - lastPaintNowMs < 22')
    expect(wpCanvasSrc).toContain('1366 * 768')
    expect(wpCanvasSrc).toContain('isTouchViewport ? 1.15 : 1.35')

    expect(wallpapersSrc).toContain('ctx.translate(-sx, -sy)')
  })
})
