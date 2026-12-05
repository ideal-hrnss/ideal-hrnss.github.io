;(() => {
  try {
    const root = document.documentElement
    root.dataset.js = '1'

    const DEFAULT_HEX = '#00FFE5'
    const LEGACY_MAP = { lime: '#39FF6C', purple: '#BF6BFF', red: '#FF2E5F' }
    const VALID_ACCENTS = ['standard', 'teal', 'cobalt', 'amber', 'custom']
    const VALID_WALLPAPERS = [
      'kinetic-silk',
      'cybersigilism-gothic',
      'orbital-astrolabe',
      'neural-constellation',
      'neo-tokyo-sumi-e',
      'sacred-alchemy-mandala'
    ]

    const normHex = (raw, fallback) => {
      if (typeof raw !== 'string') return fallback
      const t = raw.trim().replace(/^#+/, '')
      if (/^[0-9a-fA-F]{3}$/.test(t)) {
        return ('#' + t[0] + t[0] + t[1] + t[1] + t[2] + t[2]).toUpperCase()
      }
      if (/^[0-9a-fA-F]{6}$/.test(t)) {
        return ('#' + t).toUpperCase()
      }
      return fallback
    }

    const savedTheme = localStorage.getItem('ideal-site:theme')
    const theme =
      savedTheme === 'light' || savedTheme === 'dark'
        ? savedTheme
        : window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'

    if (localStorage.getItem('ideal-site:tone') !== null) {
      localStorage.removeItem('ideal-site:tone')
    }
    if (localStorage.getItem('ideal-site:hole') !== null) {
      localStorage.removeItem('ideal-site:hole')
    }
    delete root.dataset.tone
    delete root.dataset.holeMode

    const rawAccent = localStorage.getItem('ideal-site:accent')
    const rawCustom = localStorage.getItem('ideal-site:custom-accent-hex')
    let accent = 'standard'
    let customHex = normHex(rawCustom, DEFAULT_HEX)

    if (typeof rawAccent === 'string') {
      const lower = rawAccent.trim().toLowerCase()
      if (Object.prototype.hasOwnProperty.call(LEGACY_MAP, lower)) {
        accent = 'custom'
        customHex = LEGACY_MAP[lower]
        localStorage.setItem('ideal-site:accent', accent)
        localStorage.setItem('ideal-site:custom-accent-hex', customHex)
      } else if (VALID_ACCENTS.includes(lower)) {
        accent = lower
      }
    }

    const savedWallpaper = localStorage.getItem('ideal-site:wallpaper')
    const wallpaper =
      savedWallpaper && VALID_WALLPAPERS.includes(savedWallpaper)
        ? savedWallpaper
        : 'orbital-astrolabe'

    const savedLang = localStorage.getItem('ideal-site:lang')
    const navLang = (navigator.language || 'en').toLowerCase()
    const lang =
      savedLang === 'ru' || savedLang === 'en'
        ? savedLang
        : navLang.startsWith('ru')
          ? 'ru'
          : 'en'

    root.dataset.theme = theme
    root.dataset.accent = accent
    if (accent === 'custom') {
      root.dataset.customAccentHex = customHex
    } else {
      delete root.dataset.customAccentHex
    }
    root.dataset.wallpaper = wallpaper
    root.lang = lang

    const PRESETS = {
      dark: {
        standard: ['#F2F4F8', '#F2F4F8', '#000000', 'rgba(242, 244, 248, 0.14)', 'rgba(242, 244, 248, 0.44)', 'rgba(242, 244, 248, 0.22)', '#1E1E22', '#F2F4F8'],
        teal: ['#00F0DC', '#00F0DC', '#000000', 'rgba(0, 240, 220, 0.16)', 'rgba(0, 240, 220, 0.50)', 'rgba(0, 240, 220, 0.28)', '#093835', '#00F0DC'],
        cobalt: ['#3D99FF', '#5E9BFF', '#000000', 'rgba(59, 130, 255, 0.16)', 'rgba(59, 130, 255, 0.50)', 'rgba(59, 130, 255, 0.30)', '#122954', '#3B82FF'],
        amber: ['#FFB800', '#FFC226', '#000000', 'rgba(255, 184, 0, 0.16)', 'rgba(255, 184, 0, 0.50)', 'rgba(255, 184, 0, 0.30)', '#3F2D05', '#FFB800']
      },
      light: {
        standard: ['#18181B', '#18181B', '#FFFFFF', 'rgba(24, 24, 27, 0.09)', 'rgba(24, 24, 27, 0.36)', 'rgba(24, 24, 27, 0.14)', '#F2F2F4', '#18181B'],
        teal: ['#006358', '#006E62', '#FFFFFF', 'rgba(0, 133, 119, 0.13)', 'rgba(0, 110, 98, 0.40)', 'rgba(0, 133, 119, 0.20)', '#E8FAF7', '#008577'],
        cobalt: ['#1A49CA', '#1D4ED8', '#FFFFFF', 'rgba(29, 78, 216, 0.13)', 'rgba(29, 78, 216, 0.40)', 'rgba(29, 78, 216, 0.20)', '#ECF2FF', '#1D4ED8'],
        amber: ['#8E4007', '#9A4406', '#FFFFFF', 'rgba(180, 83, 9, 0.13)', 'rgba(154, 68, 6, 0.40)', 'rgba(180, 83, 9, 0.20)', '#FEF4E6', '#B45309']
      }
    }

    const setVars = (vals) => {
      const names = [
        '--accent',
        '--accent-ink',
        '--accent-on',
        '--accent-soft',
        '--accent-border',
        '--accent-glow',
        '--accent-deep',
        '--logo-core'
      ]
      for (let i = 0; i < names.length; i++) {
        root.style.setProperty(names[i], vals[i])
      }
    }

    if (accent !== 'custom') {
      setVars(PRESETS[theme][accent])
    } else {
      const s2l = (c) => {
        const s = Math.max(0, Math.min(255, c)) / 255
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
      }
      const l2s = (lin) => {
        const c = Math.max(0, Math.min(1, lin))
        const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
        return Math.max(0, Math.min(255, Math.round(s * 255)))
      }
      const parse = (h) => [
        parseInt(h.slice(1, 3), 16),
        parseInt(h.slice(3, 5), 16),
        parseInt(h.slice(5, 7), 16)
      ]
      const toHex = (r, g, b) =>
        '#' +
        [r, g, b]
          .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0').toUpperCase())
          .join('')
      const lum = (r, g, b) => 0.2126 * s2l(r) + 0.7152 * s2l(g) + 0.0722 * s2l(b)
      const cr = (hA, hB) => {
        const a = parse(hA)
        const b = parse(hB)
        const l1 = lum(a[0], a[1], a[2])
        const l2 = lum(b[0], b[1], b[2])
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
      }
      const hsvToHex = (hd, sp, vp) => {
        const h = ((hd % 360) + 360) % 360
        const s = Math.max(0, Math.min(100, sp)) / 100
        const v = Math.max(0, Math.min(100, vp)) / 100
        const c = v * s
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
        const m = v - c
        let r = 0, g = 0, b = 0
        if (h < 60) { r = c; g = x }
        else if (h < 120) { r = x; g = c }
        else if (h < 180) { g = c; b = x }
        else if (h < 240) { g = x; b = c }
        else if (h < 300) { r = x; b = c }
        else { r = c; b = x }
        return toHex((r + m) * 255, (g + m) * 255, (b + m) * 255)
      }

      const rgb = parse(customHex)
      const rawLum = lum(rgb[0], rgb[1], rgb[2])
      let fill = customHex
      let on = '#000000'
      const cB = cr(customHex, '#000000')
      const cW = cr(customHex, '#FFFFFF')
      if (cB >= 7.0) {
        fill = customHex
        on = '#000000'
      } else if (cW >= 7.0) {
        fill = customHex
        on = '#FFFFFF'
      } else {
        const rn = rgb[0] / 255, gn = rgb[1] / 255, bn = rgb[2] / 255
        const mx = Math.max(rn, gn, bn), mn = Math.min(rn, gn, bn), d = mx - mn
        let h = 0
        if (d > 1e-6) {
          if (mx === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60
          else if (mx === gn) h = ((bn - rn) / d + 2) * 60
          else h = ((rn - gn) / d + 4) * 60
        }
        const sat = mx <= 1e-6 ? 0 : Math.round((d / mx) * 100)
        const val = Math.round(mx * 100)
        let resolved = false
        if (sat >= 75) {
          for (let dh = 1; dh <= 10 && !resolved; dh++) {
            for (const dir of [-1, 1]) {
              const bc = hsvToHex(Math.round(h) + dir * dh, sat, Math.max(val, 96))
              if (cr(bc, '#000000') >= 7.05) { fill = bc; on = '#000000'; resolved = true; break }
              const dc = hsvToHex(Math.round(h) + dir * dh, sat, val)
              if (cr(dc, '#FFFFFF') >= 7.05) { fill = dc; on = '#FFFFFF'; resolved = true; break }
            }
          }
          for (let k = 0.99; k >= 0 && !resolved; k -= 0.005) {
            const cd = toHex(rgb[0] * k, rgb[1] * k, rgb[2] * k)
            if (cr(cd, '#FFFFFF') >= 7.05) { fill = cd; on = '#FFFFFF'; resolved = true; break }
          }
        } else if (cB >= cW) {
          for (let t = 0.01; t <= 1 && !resolved; t += 0.005) {
            const cd = toHex(rgb[0] + (255 - rgb[0]) * t, rgb[1] + (255 - rgb[1]) * t, rgb[2] + (255 - rgb[2]) * t)
            if (cr(cd, '#000000') >= 7.05) { fill = cd; on = '#000000'; resolved = true; break }
          }
        } else {
          for (let k = 0.99; k >= 0 && !resolved; k -= 0.005) {
            const cd = toHex(rgb[0] * k, rgb[1] * k, rgb[2] * k)
            if (cr(cd, '#FFFFFF') >= 7.05) { fill = cd; on = '#FFFFFF'; resolved = true; break }
          }
        }
      }

      const lr = s2l(rgb[0]), lg = s2l(rgb[1]), lb = s2l(rgb[2])
      const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
      const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
      const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
      const okL = Math.max(0, Math.min(1, 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_))
      const okA = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
      const okB = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
      const okC = Math.hypot(okA, okB)
      const okH = okC < 1e-5 ? 0 : ((Math.atan2(okB, okA) * 180) / Math.PI + 360) % 360

      const oklchHex = (L, tC, H) => {
        const sL = Math.max(0, Math.min(1, L)), sC = Math.max(0, tC)
        if (sL <= 0.001) return '#000000'
        if (sL >= 0.999) return '#FFFFFF'
        const raw = (l, c, hDeg) => {
          const rad = (hDeg * Math.PI) / 180, a = c * Math.cos(rad), b = c * Math.sin(rad)
          const l1 = l + 0.3963377774 * a + 0.2158037573 * b
          const m1 = l - 0.1055613458 * a - 0.0638541728 * b
          const s1 = l - 0.0894841775 * a - 1.291485548 * b
          const l3 = l1 * l1 * l1, m3 = m1 * m1 * m1, s3 = s1 * s1 * s1
          return [
            4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
            -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
            -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3
          ]
        }
        const inG = (v) => v[0] >= -0.00015 && v[0] <= 1.00015 && v[1] >= -0.00015 && v[1] <= 1.00015 && v[2] >= -0.00015 && v[2] <= 1.00015
        let lo = 0, hi = sC
        if (inG(raw(sL, sC, H))) lo = sC
        else for (let i = 0; i < 18; i++) { const mid = (lo + hi) * 0.5; if (inG(raw(sL, mid, H))) lo = mid; else hi = mid }
        const mp = raw(sL, lo, H)
        return toHex(l2s(mp[0]), l2s(mp[1]), l2s(mp[2]))
      }

      const bg = theme === 'light' ? '#FFFFFF' : '#000000'
      const pop = theme === 'light' ? '#F2F2F5' : '#141416'
      let ink = customHex
      if (!(cr(customHex, bg) >= 4.5 && cr(customHex, pop) >= 4.2)) {
        const cUse = okC < 0.002 ? 0 : okC
        let curL = okL
        let found = false
        for (let step = 0; step < 64; step++) {
          curL = theme === 'light' ? Math.max(0.12, curL - 0.015) : Math.min(0.96, curL + 0.015)
          const cand = oklchHex(curL, cUse, okH)
          if (cr(cand, bg) >= 4.55 && cr(cand, pop) >= 4.25) { ink = cand; found = true; break }
        }
        if (!found) ink = theme === 'light' ? '#18181B' : '#F2F4F8'
      }

      const irgb = parse(ink)
      if (theme === 'dark') {
        setVars([
          fill,
          ink,
          on,
          rawLum < 0.04 ? 'rgba(255, 255, 255, 0.10)' : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.16)`,
          rawLum < 0.04 ? 'rgba(255, 255, 255, 0.34)' : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.48)`,
          rawLum < 0.04 ? 'rgba(255, 255, 255, 0.16)' : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.30)`,
          oklchHex(0.24, Math.min(okC * 0.65, 0.11), okH),
          rawLum < 0.04 ? '#F2F4F8' : customHex
        ])
      } else {
        setVars([
          fill,
          ink,
          on,
          rawLum > 0.85 ? `rgba(${irgb[0]}, ${irgb[1]}, ${irgb[2]}, 0.10)` : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.13)`,
          rawLum > 0.85 ? `rgba(${irgb[0]}, ${irgb[1]}, ${irgb[2]}, 0.42)` : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.40)`,
          rawLum > 0.85 ? `rgba(${irgb[0]}, ${irgb[1]}, ${irgb[2]}, 0.16)` : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.22)`,
          oklchHex(0.95, Math.min(okC * 0.28, 0.04), okH),
          rawLum > 0.92 ? '#18181B' : customHex
        ])
      }
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#FFFFFF' : '#000000')
    }
  } catch {
    // ignore storage errors
  }
})()
