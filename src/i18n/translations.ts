import type { SiteLang } from '../types/theme'

export type PreviewTabId = 'chat' | 'browser' | 'spiderweb' | 'gamelounge'

export interface SiteDictionary {
  readonly brandTagline: string
  readonly nav: {
    readonly features: string
    readonly pricing: string
    readonly legal: string
    readonly styleControl: string
    readonly downloadShort: string
  }
  readonly stylePopover: {
    readonly title: string
    readonly surfaceLabel: string
    readonly glass: string
    readonly hole: string
    readonly themeLabel: string
    readonly dark: string
    readonly light: string
    readonly accentLabel: string
    readonly toneLabel: string
    readonly acid: string
    readonly soft: string
    readonly wallpaperLabel: string
    readonly astrolabe: string
    readonly silk: string
  }
  readonly hero: {
    readonly eyebrow: string
    readonly titleLead: string
    readonly titleAccent: string
    readonly subtitle: string
    readonly downloadCta: string
    readonly downloadMeta: string
    readonly latestReleaseLabel: string
    readonly copyForPc: string
    readonly copiedToast: string
    readonly mobileHint: string
    readonly tryMatrixHint: string
    readonly switchGlass: string
    readonly switchHole: string
  }
  readonly preview: {
    readonly windowBadge: string
    readonly activeWorkspace: string
    readonly tabs: {
      readonly chat: {
        readonly label: string
        readonly shortLabel: string
        readonly pillMeta: string
        readonly userPrompt: string
        readonly assistantTitle: string
        readonly assistantBody: string
        readonly diffFile: string
        readonly diffAdded: string
        readonly statusChip: string
        readonly modelChip: string
      }
      readonly browser: {
        readonly label: string
        readonly shortLabel: string
        readonly pillMeta: string
        readonly address: string
        readonly badge: string
        readonly agentNote: string
        readonly actionOne: string
        readonly actionTwo: string
        readonly actionThree: string
      }
      readonly spiderweb: {
        readonly label: string
        readonly shortLabel: string
        readonly pillMeta: string
        readonly rootBranch: string
        readonly worktreeA: string
        readonly worktreeB: string
        readonly worktreeC: string
        readonly stateReady: string
        readonly stateRunning: string
        readonly stateReview: string
      }
      readonly gamelounge: {
        readonly label: string
        readonly shortLabel: string
        readonly pillMeta: string
        readonly heading: string
        readonly subtitle: string
        readonly cardOne: string
        readonly cardTwo: string
        readonly cardThree: string
        readonly cardFour: string
        readonly readyTag: string
      }
    }
  }
  readonly stageBridge: {
    readonly featuresTitle: string
    readonly featuresSubtitle: string
    readonly pricingTitle: string
    readonly pricingSubtitle: string
    readonly legalTitle: string
    readonly legalSubtitle: string
  }
  readonly a11y: {
    readonly mainNav: string
    readonly toggleLang: string
    readonly toggleTheme: string
    readonly toggleSurface: string
    readonly openStylePanel: string
    readonly closeStylePanel: string
    readonly previewTabs: string
  }
}

export const TRANSLATIONS: Readonly<Record<SiteLang, SiteDictionary>> = {
  ru: {
    brandTagline: 'Локальная AI IDE',
    nav: {
      features: 'Возможности',
      pricing: 'Тарифы',
      legal: 'Документы',
      styleControl: 'Стиль',
      downloadShort: 'Скачать'
    },
    stylePopover: {
      title: 'Живая эстетика IDEal',
      surfaceLabel: 'Поверхность',
      glass: 'Liquid Glass',
      hole: 'Hole Mode',
      themeLabel: 'Тема',
      dark: 'Тёмная',
      light: 'Светлая',
      accentLabel: 'Акцент',
      toneLabel: 'Оттенок',
      acid: 'Кислотный',
      soft: 'Мягкий',
      wallpaperLabel: 'Живые обои',
      astrolabe: '02 · Orbital Astrolabe',
      silk: '00 · Kinetic Silk'
    },
    hero: {
      eyebrow: 'Rust + Tauri · Windows 10 / 11 · x64',
      titleLead: 'Рабочая среда агентов в эстетике',
      titleAccent: 'жидкого стекла',
      subtitle:
        'Локальная AI IDE без лишнего веса: параллельные ветки Spider Web, встроенный IDEal Browser, управление рабочим столом и Game Lounge во время сборки.',
      downloadCta: 'Скачать для Windows',
      downloadMeta: 'Windows 10 / 11 · x64 · NSIS Installer',
      latestReleaseLabel: 'Релиз',
      copyForPc: 'Скопировать ссылку для ПК',
      copiedToast: 'Ссылка на установщик скопирована',
      mobileHint: 'Установщик предназначен для Windows 10/11 x64 — скопируйте ссылку, чтобы открыть на компьютере.',
      tryMatrixHint: 'Проверьте обе физики прямо сейчас:',
      switchGlass: 'Liquid Glass',
      switchHole: 'Hole Mode'
    },
    preview: {
      windowBadge: 'IDEal Workspace',
      activeWorkspace: 'project/core-engine',
      tabs: {
        chat: {
          label: 'Чат агента',
          shortLabel: 'Чат',
          pillMeta: 'Combo Routing · Без задержек',
          userPrompt: 'Синхронизируй движок тем с Hole Mode и проверь контраст на светлой базе.',
          assistantTitle: 'Готово — обновлены 3 модуля и проверен контраст',
          assistantBody:
            'Парные селекторы для тёмной (#000000) и светлой (#FFFFFF) базы выровнены. Прогон сборки и тестов зелёный.',
          diffFile: 'src/styles/hole-mode.css',
          diffAdded: '+42 / -6 строк',
          statusChip: 'Сборка чиста',
          modelChip: 'Агентный поток'
        },
        browser: {
          label: 'IDEal Browser',
          shortLabel: 'Браузер',
          pillMeta: 'Встроенный WebView без MCP',
          address: 'localhost:5173/preview',
          badge: 'Личный профиль',
          agentNote: 'Агент видит живой DOM, снимает точечный кадр и проверяет клики напрямую.',
          actionOne: 'Живой DOM-снимок без плагинов',
          actionTwo: 'Мини-окно поверх кода',
          actionThree: 'Изолированный профиль сессий'
        },
        spiderweb: {
          label: 'Spider Web',
          shortLabel: 'Spider',
          pillMeta: 'Auto-Git-Worktree · Параллельно',
          rootBranch: 'main',
          worktreeA: 'wt/ui-glass-tokens',
          worktreeB: 'wt/browser-bridge',
          worktreeC: 'wt/desktop-control',
          stateReady: 'Готово к слиянию',
          stateRunning: 'Агент в работе',
          stateReview: 'Проверка диффа'
        },
        gamelounge: {
          label: 'Game Lounge',
          shortLabel: 'Игры',
          pillMeta: '4 встроенные аркады',
          heading: 'Короткая пауза, пока агенты собирают ветки',
          subtitle: 'Мгновенный запуск прямо внутри IDEal — уведомление вернёт вас в чат, как только задача завершится.',
          cardOne: 'Neon Snake',
          cardTwo: 'Prism 2048',
          cardThree: 'Void Breaker',
          cardFour: 'Orbit Pong',
          readyTag: 'Готово'
        }
      }
    },
    stageBridge: {
      featuresTitle: 'Возможности IDEal',
      featuresSubtitle: 'Архитектура с фокусом на скорость и контроль',
      pricingTitle: 'Прозрачные тарифы',
      pricingSubtitle: 'Без регистрации на сайте — активация прямо в приложении',
      legalTitle: 'Документы и реквизиты',
      legalSubtitle: 'Официальная правовая информация IDEal'
    },
    a11y: {
      mainNav: 'Основная навигация',
      toggleLang: 'Переключить язык интерфейса',
      toggleTheme: 'Переключить тёмную и светлую тему',
      toggleSurface: 'Переключить Liquid Glass и Hole Mode',
      openStylePanel: 'Настройки визуального стиля сайта',
      closeStylePanel: 'Закрыть панель стиля',
      previewTabs: 'Режимы живого превью IDEal'
    }
  },
  en: {
    brandTagline: 'Local AI IDE',
    nav: {
      features: 'Features',
      pricing: 'Pricing',
      legal: 'Legal',
      styleControl: 'Style',
      downloadShort: 'Download'
    },
    stylePopover: {
      title: 'Live IDEal Aesthetics',
      surfaceLabel: 'Surface',
      glass: 'Liquid Glass',
      hole: 'Hole Mode',
      themeLabel: 'Theme',
      dark: 'Dark',
      light: 'Light',
      accentLabel: 'Accent',
      toneLabel: 'Tone',
      acid: 'Acid',
      soft: 'Soft',
      wallpaperLabel: 'Live Wallpaper',
      astrolabe: '02 · Orbital Astrolabe',
      silk: '00 · Kinetic Silk'
    },
    hero: {
      eyebrow: 'Rust + Tauri · Windows 10 / 11 · x64',
      titleLead: 'Agentic workspace crafted in',
      titleAccent: 'refractive glass',
      subtitle:
        'A fast local AI IDE built on Rust and Tauri: parallel Spider Web worktrees, built-in IDEal Browser, Desktop Control, and Game Lounge while tasks build.',
      downloadCta: 'Download for Windows',
      downloadMeta: 'Windows 10 / 11 · x64 · NSIS Installer',
      latestReleaseLabel: 'Release',
      copyForPc: 'Copy link for PC',
      copiedToast: 'Installer link copied to clipboard',
      mobileHint: 'The installer is built for Windows 10/11 x64 — copy the link to open it on your desktop.',
      tryMatrixHint: 'Try both material physics live:',
      switchGlass: 'Liquid Glass',
      switchHole: 'Hole Mode'
    },
    preview: {
      windowBadge: 'IDEal Workspace',
      activeWorkspace: 'project/core-engine',
      tabs: {
        chat: {
          label: 'Agent Chat',
          shortLabel: 'Chat',
          pillMeta: 'Combo Routing · Local-first',
          userPrompt: 'Sync the theme engine with Hole Mode and verify contrast on the light canvas.',
          assistantTitle: 'Done — updated 3 modules and verified contrast',
          assistantBody:
            'Paired selectors for pure dark (#000000) and light (#FFFFFF) bases are aligned. Build and unit checks are green.',
          diffFile: 'src/styles/hole-mode.css',
          diffAdded: '+42 / -6 lines',
          statusChip: 'Build green',
          modelChip: 'Agent Stream'
        },
        browser: {
          label: 'IDEal Browser',
          shortLabel: 'Browser',
          pillMeta: 'Built-in WebView without MCP',
          address: 'localhost:5173/preview',
          badge: 'Private Profile',
          agentNote: 'The agent inspects the live DOM, captures targeted frames, and validates clicks natively.',
          actionOne: 'Native DOM inspection with zero plugins',
          actionTwo: 'Floating mini-window over code',
          actionThree: 'Isolated session profile'
        },
        spiderweb: {
          label: 'Spider Web',
          shortLabel: 'Spider',
          pillMeta: 'Auto-Git-Worktree · Parallel',
          rootBranch: 'main',
          worktreeA: 'wt/ui-glass-tokens',
          worktreeB: 'wt/browser-bridge',
          worktreeC: 'wt/desktop-control',
          stateReady: 'Ready to merge',
          stateRunning: 'Agent running',
          stateReview: 'Diff review'
        },
        gamelounge: {
          label: 'Game Lounge',
          shortLabel: 'Games',
          pillMeta: '4 built-in arcades',
          heading: 'Short break while agents compile branches',
          subtitle: 'Launch directly inside IDEal — a subtle cue returns you to chat the moment your run completes.',
          cardOne: 'Neon Snake',
          cardTwo: 'Prism 2048',
          cardThree: 'Void Breaker',
          cardFour: 'Orbit Pong',
          readyTag: 'Ready'
        }
      }
    },
    stageBridge: {
      featuresTitle: 'IDEal Capabilities',
      featuresSubtitle: 'Engineered for clarity, speed, and direct control',
      pricingTitle: 'Honest Pricing',
      pricingSubtitle: 'No website sign-up — activate right inside the app',
      legalTitle: 'Legal & Company Info',
      legalSubtitle: 'Official IDEal legal documentation'
    },
    a11y: {
      mainNav: 'Main navigation',
      toggleLang: 'Switch interface language',
      toggleTheme: 'Toggle dark and light theme',
      toggleSurface: 'Toggle Liquid Glass and Hole Mode',
      openStylePanel: 'Open live style controls',
      closeStylePanel: 'Close live style controls',
      previewTabs: 'Interactive IDEal preview tabs'
    }
  }
} as const
