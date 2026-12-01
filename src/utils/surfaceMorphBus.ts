/**
 * Общая шина синхронизации кадра и CSS-размеров живых обоев (`SiteWallpaperCanvas` -> `SiteGlassAndHoleCanvas`).
 *
 * Ноль React re-render в кадре, 0 операторов `as` (кроме `as const`).
 */

let liveWallpaperCanvas: HTMLCanvasElement | null = null
let wallpaperFrameSeq = 0
let wallpaperCssWidth = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1440
let wallpaperCssHeight = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 900

export function registerWallpaperCanvas(canvas: HTMLCanvasElement | null): void {
  liveWallpaperCanvas = canvas
}

export function getLiveWallpaperCanvas(): HTMLCanvasElement | null {
  return liveWallpaperCanvas
}

export function setWallpaperCssSize(width: number, height: number): void {
  wallpaperCssWidth = Math.max(1, width)
  wallpaperCssHeight = Math.max(1, height)
}

export function getWallpaperCssSize(): { readonly width: number; readonly height: number } {
  return {
    width: wallpaperCssWidth,
    height: wallpaperCssHeight
  }
}

export function notifyWallpaperFramePainted(): number {
  wallpaperFrameSeq += 1
  return wallpaperFrameSeq
}

export function getWallpaperFrameSeq(): number {
  return wallpaperFrameSeq
}
