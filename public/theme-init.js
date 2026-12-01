;(() => {
  try {
    const root = document.documentElement
    const savedTheme = localStorage.getItem('ideal-site:theme')
    const theme =
      savedTheme === 'light' || savedTheme === 'dark'
        ? savedTheme
        : window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
    const savedHole = localStorage.getItem('ideal-site:hole')
    const hole = savedHole === '1' ? '1' : '0'
    const savedAccent = localStorage.getItem('ideal-site:accent')
    const accents = ['standard', 'lime', 'teal', 'purple', 'red']
    const accent = savedAccent && accents.includes(savedAccent) ? savedAccent : 'standard'
    const savedTone = localStorage.getItem('ideal-site:tone')
    const tone = savedTone === 'soft' ? 'soft' : 'acid'
    const savedWallpaper = localStorage.getItem('ideal-site:wallpaper')
    const wallpapers = [
      'kinetic-silk',
      'cybersigilism-gothic',
      'orbital-astrolabe',
      'neural-constellation',
      'neo-tokyo-sumi-e',
      'sacred-alchemy-mandala'
    ]
    const wallpaper =
      savedWallpaper && wallpapers.includes(savedWallpaper) ? savedWallpaper : 'orbital-astrolabe'
    const savedLang = localStorage.getItem('ideal-site:lang')
    const navLang = (navigator.language || 'ru').toLowerCase()
    const lang =
      savedLang === 'ru' || savedLang === 'en'
        ? savedLang
        : navLang.startsWith('ru')
          ? 'ru'
          : 'en'
    root.dataset.theme = theme
    root.dataset.holeMode = hole
    root.dataset.accent = accent
    root.dataset.tone = tone
    root.dataset.wallpaper = wallpaper
    root.lang = lang
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#FFFFFF' : '#000000')
    }
  } catch {
    // ignore storage errors
  }
})()
