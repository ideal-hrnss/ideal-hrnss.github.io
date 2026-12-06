import type { SiteLang } from '../types/theme'
import type { LegalSlug } from '../utils/legalRouting'

export type PreviewTabId = 'chat' | 'browser' | 'spiderweb' | 'desktop'
export type CurrencyCode = 'RUB' | 'USD'

export interface InfoClueCopy {
  readonly title: string
  readonly body: string
  readonly bullets?: readonly string[]
}

export interface FeatureCardCopy {
  readonly id: 'browser' | 'spiderweb' | 'desktop' | 'models' | 'lounge'
  readonly kicker: string
  readonly title: string
  readonly tagline: string
  readonly clue: InfoClueCopy
}

export interface PricingFeatureItem {
  readonly label: string
  readonly clue: InfoClueCopy
}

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
    readonly themeLabel: string
    readonly dark: string
    readonly light: string
    readonly accentLabel: string
    readonly customSpectrumBadge: string
    readonly customHexLabel: string
    readonly customSwatchesLabel: string
    readonly hueLabel: string
    readonly saturationLabel: string
    readonly brightnessLabel: string
    readonly wallpaperLabel: string
    readonly astrolabe: string
    readonly silk: string
  }
  readonly hero: {
    readonly eyebrow: string
    readonly releaseFallbackBadge: string
    readonly titleLead: string
    readonly titleAccent: string
    readonly subtitle: string
    readonly downloadCta: string
    readonly downloadMeta: string
    readonly latestReleaseLabel: string
    readonly copyForPc: string
    readonly copiedShort: string
    readonly copiedToast: string
    readonly copyManualHint: string
    readonly mobileHint: string
  }
  readonly preview: {
    readonly sessionTitle: string
    readonly sessionPath: string
    readonly projectName: string
    readonly projectBranch: string
    readonly dockLoungeBadge: string
    readonly typingPlaceholder: string
    readonly typingModelLabel: string
    readonly typingEffortLabel: string
    readonly typingModeLabel: string
    readonly typingContextPct: string
    readonly widgetMediaTitle: string
    readonly widgetMediaTrack: string
    readonly widgetSystemTitle: string
    readonly tabs: {
      readonly chat: {
        readonly label: string
        readonly shortLabel: string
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
        readonly address: string
        readonly shieldBadge: string
        readonly shieldLatency: string
        readonly profileSandbox: string
        readonly profilePersonal: string
        readonly swarmBadge: string
        readonly swarmMeta: string
        readonly cdpTargetSelector: string
        readonly cdpTargetMeta: string
        readonly cdpLatencyBadge: string
        readonly agentNote: string
      }
      readonly spiderweb: {
        readonly label: string
        readonly shortLabel: string
        readonly rootBranch: string
        readonly nodeBackendTitle: string
        readonly nodeBackendBranch: string
        readonly nodeBackendStatus: string
        readonly nodeUiTitle: string
        readonly nodeUiBranch: string
        readonly nodeUiStatus: string
        readonly gateTitle: string
        readonly gateSubtitle: string
        readonly gateStatus: string
      }
      readonly desktop: {
        readonly label: string
        readonly shortLabel: string
        readonly pillStatus: string
        readonly pillHotkey: string
        readonly pillStopLabel: string
        readonly pillStopHotkey: string
        readonly windowIndexBadge: string
        readonly clipboardGuardBadge: string
        readonly reticleTarget: string
        readonly reticleFocusBadge: string
        readonly summaryTitle: string
        readonly summaryBody: string
        readonly summaryBadge: string
      }
    }
  }
  readonly features: {
    readonly eyebrow: string
    readonly title: string
    readonly subtitle: string
    readonly clueHint: string
    readonly items: readonly FeatureCardCopy[]
    readonly visuals: {
      readonly browserShieldSub: string
      readonly browserSandbox: string
      readonly browserPersonal: string
      readonly browserMiniWin: string
      readonly browserSwarmLabel: string
      readonly browserProfileModeSandbox: string
      readonly browserProfileModePersonal: string
      readonly browserProfileModeMiniWin: string
      readonly browserCdpBadge: string
      readonly browserBrakeBadge: string
      readonly spiderRoot: string
      readonly spiderNodeUi: string
      readonly spiderNodeApi: string
      readonly spiderNodeQa: string
      readonly spiderJunction: string
      readonly desktopIndexBadge: string
      readonly desktopLatencyBadge: string
      readonly desktopFocusBadge: string
      readonly desktopStopLabel: string
      readonly modelsHubLabel: string
      readonly loungeSoundLabel: string
      readonly loungeShortcutLabel: string
    }
  }
  readonly pricing: {
    readonly eyebrow: string
    readonly title: string
    readonly subtitle: string
    readonly currencyLabel: string
    readonly perMonth: string
    readonly forever: string
    readonly comingSoon: string
    readonly noSignupNotice: string
    readonly free: {
      readonly name: string
      readonly badge: string
      readonly tagline: string
      readonly cta: string
      readonly footNote: string
      readonly items: readonly PricingFeatureItem[]
    }
    readonly pro: {
      readonly name: string
      readonly badge: string
      readonly devicesBadge: string
      readonly tagline: string
      readonly cta: string
      readonly paymentMethodsLabel: string
      readonly paymentClue: InfoClueCopy
      readonly items: readonly PricingFeatureItem[]
    }
    readonly future: {
      readonly name: string
      readonly badge: string
      readonly tagline: string
      readonly statusLabel: string
      readonly footNote: string
      readonly highlights: readonly string[]
      readonly clue: InfoClueCopy
    }
    readonly donate: {
      readonly title: string
      readonly description: string
      readonly cta: string
      readonly badge: string
    }
  }
  readonly donateModal: {
    readonly title: string
    readonly closeLabel: string
    readonly clue: InfoClueCopy
    readonly tabsLabel: string
    readonly fiatTabTitle: string
    readonly fiatTabSub: string
    readonly cryptoTabTitle: string
    readonly cryptoTabSub: string
    readonly fiatNote: string
    readonly fiatCta: string
    readonly currencySwitchLabel: string
    readonly presetsLabel: string
    readonly amountLabel: string
    readonly customPlaceholder: string
    readonly rangeHintRub: string
    readonly rangeHintUsd: string
    readonly invalidAmountRub: string
    readonly invalidAmountUsd: string
    readonly legalDisclaimer: string
    readonly refundPolicyLink: string
    readonly cryptoCta: string
    readonly cryptoCreating: string
    readonly apiErrorText: string
    readonly apiTimeoutText: string
    readonly retryCta: string
    readonly fallbackFiatCta: string
  }
  readonly paymentReturn: {
    readonly regionLabel: string
    readonly closeLabel: string
    readonly dismissCta: string
    readonly telegramLabel: string
    readonly emailLabel: string
    readonly success: {
      readonly badge: string
      readonly title: string
      readonly body: string
      readonly stepHint: string
    }
    readonly cancel: {
      readonly badge: string
      readonly title: string
      readonly body: string
      readonly stepHint: string
    }
  }
  readonly legal: {
    readonly sectionTitle: string
    readonly modalTitle: string
    readonly tocTitle: string
    readonly closeLabel: string
    readonly backToSite: string
    readonly effectiveLabel: string
    readonly tabs: Readonly<Record<LegalSlug, string>>
  }
  readonly footer: {
    readonly tagline: string
    readonly operatorLabel: string
    readonly operatorValue: string
    readonly unpLabel: string
    readonly supportLabel: string
    readonly linksTitle: string
    readonly releasesLink: string
    readonly telegramLink: string
    readonly donateLink: string
    readonly socialsTitle: string
    readonly socialsAriaLabel: string
    readonly legalTitle: string
    readonly legalLinks: Readonly<Record<LegalSlug, string>>
    readonly complianceNote: string
    readonly copyright: string
  }
  readonly a11y: {
    readonly mainNav: string
    readonly toggleLang: string
    readonly toggleTheme: string
    readonly openStylePanel: string
    readonly closeStylePanel: string
    readonly previewTabs: string
    readonly currencySwitch: string
    readonly legalModal: string
    readonly legalTabs: string
    readonly infoCluePrefix: string
  }
}

export const TRANSLATIONS: Readonly<Record<SiteLang, SiteDictionary>> = {
  ru: {
    brandTagline: 'Локальная IDE',
    nav: {
      features: 'Возможности',
      pricing: 'Тарифы',
      legal: 'Документы',
      styleControl: 'Стиль',
      downloadShort: 'Скачать'
    },
    stylePopover: {
      title: 'Живая эстетика IDEal',
      themeLabel: 'Тема',
      dark: 'Тёмная',
      light: 'Светлая',
      accentLabel: 'Акцент',
      customSpectrumBadge: 'Спектр sRGB 1:1',
      customHexLabel: 'HEX-код цвета акцента',
      customSwatchesLabel: 'Быстрые кислотные оттенки',
      hueLabel: 'Оттенок',
      saturationLabel: 'Насыщенность',
      brightnessLabel: 'Яркость',
      wallpaperLabel: 'Живые обои',
      astrolabe: '02 · Orbital Astrolabe',
      silk: '00 · Kinetic Silk'
    },
    hero: {
      eyebrow: 'Rust + Tauri · Windows 10 / 11 · x64',
      releaseFallbackBadge: 'Релиз · GitHub',
      titleLead: 'IDEal — локальная IDE',
      titleAccent: 'для работы с агентами',
      subtitle:
        'Быстрая локальная IDE на Rust и Tauri: параллельные ветки Spider Web, роевой IDEal Browser с единым IDEal Shield, Desktop Control и движок Liquid Glass / Hole Mode.',
      downloadCta: 'Скачать для Windows',
      downloadMeta: 'Windows 10 / 11 · x64 · NSIS Installer',
      latestReleaseLabel: 'Релиз',
      copyForPc: 'Скопировать ссылку для ПК',
      copiedShort: 'Ссылка скопирована',
      copiedToast: 'Ссылка на установщик скопирована',
      copyManualHint: 'Скопируйте ссылку для ПК:',
      mobileHint:
        'Установщик предназначен для Windows 10/11 x64 — скопируйте ссылку, чтобы открыть на компьютере.'
    },
    preview: {
      sessionTitle: 'Новая сессия',
      sessionPath: 'd:/ideal-app',
      projectName: 'ideal-app',
      projectBranch: 'main',
      dockLoungeBadge: 'Lounge · Скоро',
      typingPlaceholder: 'Опишите задачу (@ файлы, / команды, Enter отправить)...',
      typingModelLabel: 'Free Pool (Auto)',
      typingEffortLabel: 'сред.',
      typingModeLabel: 'Combo',
      typingContextPct: '24%',
      widgetMediaTitle: 'Auto Media',
      widgetMediaTrack: 'Focus Session',
      widgetSystemTitle: 'System',
      tabs: {
        chat: {
          label: 'Чат',
          shortLabel: 'Чат',
          userPrompt:
            'Подключи фильтрацию скриптлетов IDEal Shield для пула Swarm на 50 вкладок.',
          assistantTitle: 'Готово — модуль фильтрации Rust подключён к Swarm',
          assistantBody:
            'Сетевые правила IDEal Shield и роевой пул 10×5 вкладок синхронизированы в потоке Tauri (< 0.8 мс на запрос).',
          diffFile: 'src-tauri/src/shield/swarm_bridge.rs',
          diffAdded: '+38 / -4',
          statusChip: 'Cargo check · OK',
          modelChip: 'Free Pool · Combo'
        },
        browser: {
          label: 'Browser',
          shortLabel: 'Browser',
          address: 'localhost:5173/preview',
          shieldBadge: 'IDEal Shield',
          shieldLatency: 'YT JSON < 0.8 мс',
          profileSandbox: 'Sandbox',
          profilePersonal: 'Personal',
          swarmBadge: 'Swarm · 10×5 (50 tabs)',
          swarmMeta: '10×5 потоков DOM',
          cdpTargetSelector: 'button[data-action="deploy"]',
          cdpTargetMeta: 'Semantic Brake · DOM проверен',
          cdpLatencyBadge: 'Direct CDP · < 5 мс',
          agentNote:
            'Субагенты параллельно читают до 50 вкладок и выполняют прямые CDP-действия с защитой Semantic Brake.'
        },
        spiderweb: {
          label: 'Spider Web',
          shortLabel: 'Spider',
          rootBranch: 'main',
          nodeBackendTitle: 'Rust · Shield',
          nodeBackendBranch: 'wt/rust-shield',
          nodeBackendStatus: 'Готово',
          nodeUiTitle: 'UI · Liquid',
          nodeUiBranch: 'wt/ui-liquid',
          nodeUiStatus: 'В работе',
          gateTitle: 'Узел стыка (Gate)',
          gateSubtitle: 'Сборка чистого диффа',
          gateStatus: 'Синхронизация'
        },
        desktop: {
          label: 'Desktop',
          shortLabel: 'Desktop',
          pillStatus: 'Desktop Command Pill',
          pillHotkey: 'Ctrl+Space',
          pillStopLabel: 'Стоп',
          pillStopHotkey: 'Ctrl+Shift+Space',
          windowIndexBadge: 'O(1) · 50+ окон ОС · < 15 мс',
          clipboardGuardBadge: 'Чистый ввод · 0 буфера',
          reticleTarget: 'HWND #14 · build-release.ps1',
          reticleFocusBadge: 'Фокус защищён',
          summaryTitle: 'Итог задачи',
          summaryBody:
            'Индекс 50+ окон ОС за < 15 мс, прямой ввод без касания буфера обмена и возврат фокуса.',
          summaryBadge: 'Готово'
        }
      }
    },
    features: {
      eyebrow: 'Возможности IDEal',
      title: 'Всё для автономной работы — без громоздких связок',
      subtitle: 'Коротко по делу. Нажмите на значок (i) у любой карточки, чтобы раскрыть детали.',
      clueHint: 'Детали в (i)',
      items: [
        {
          id: 'browser',
          kicker: '01 · WebView2',
          title: 'Встроенный IDEal Browser без настройки MCP',
          tagline: 'Единый IDEal Shield, рой Swarm на 50 вкладок и прямой CDP-клик < 5 мс.',
          clue: {
            title: 'IDEal Browser без MCP-серверов',
            body: 'Агент работает с реальным браузером прямо внутри окна IDEal — без расширений, внешних портов и хрупких мостов.',
            bullets: [
              'Профиль Sandbox со встроенными IDEal Shield и IDEal Media Shield (сеть, скриптлеты и IDEal Media Shield < 0.8 мс) бесплатно',
              'Роевой пул Swarm 10×5 (до 50 вкладок параллельно), Personal и Mini-Win в Pro',
              'Прямые CDP-действия за < 5 мс с защитой Semantic Brake без внешних портов'
            ]
          }
        },
        {
          id: 'spiderweb',
          kicker: '02 · Мультиагентность',
          title: 'Spider Web + Auto-Git-Worktree',
          tagline: 'Визуальный граф ролей, изолированные ветки и «Узлы стыка» без конфликтов.',
          clue: {
            title: 'Граф Spider Web и Узлы стыка',
            body: 'Запускайте параллельных агентов на отдельных git worktree и сводите результаты в единой точке проверки.',
            bullets: [
              'Каждый агент редактирует собственную изолированную ветку без взаимных блокировок',
              'Узел стыка синхронизирует зависимости и собирает чистый дифф перед слиянием',
              'Полная прозрачность прогресса каждого узла прямо на холсте'
            ]
          }
        },
        {
          id: 'desktop',
          kicker: '03 · Автоматизация Windows',
          title: 'Desktop Control',
          tagline: 'Индекс 50+ окон ОС за < 15 мс, капсула Ctrl+Space и стоп Ctrl+Shift+Space.',
          clue: {
            title: 'Безопасный контроль рабочего стола',
            body: 'Агент работает с открытыми приложениями Windows через прямой ввод без касания буфера обмена под вашим надзором.',
            bullets: [
              'Мгновенный O(1) индекс 50+ окон Windows (< 15 мс) и защита активного фокуса',
              'Капсула управления Ctrl+Space и мгновенный аварийный стоп по Ctrl+Shift+Space',
              '5 пробных запусков бесплатно — безлимит и автоподтверждение в IDEal in deal'
            ]
          }
        },
        {
          id: 'models',
          kicker: '04 · Провайдеры и ключи',
          title: 'Бесплатный старт + подписки и BYOK',
          tagline: 'Free Pool, Antigravity, локальные CLI и мультиаккаунт подписок с автосменой.',
          clue: {
            title: 'Свобода выбора моделей без наценки',
            body: 'Начинайте работу сразу после установки или подключайте существующие подписки и собственные API-ключи.',
            bullets: [
              'Встроенные Free Pool, OpenRouter Free и бесплатная «Мини-модель» для разведки',
              'Официальный вход в Antigravity + локальные Claude Code CLI и Codex CLI (по 1 бесплатному слоту + 1 BYOK)',
              'В Pro: мультиаккаунт подписок с автосменой, MultiAPI и маршрутизация Combo Routing'
            ]
          }
        },
        {
          id: 'lounge',
          kicker: '05 · Фокус и эстетика',
          title: 'Liquid Glass, Hole Mode и Game Lounge (скоро)',
          tagline: 'Живой WebGL2-движок, 6 векторных обоев и звук Borosilicate & Felt.',
          clue: {
            title: 'Среда, в которой приятно находиться часами',
            body: 'Настоящее преломление Liquid Glass, пространственный Hole Mode и тактильный звук под ваш ритм работы, а в ближайшем обновлении — встроенный Game Lounge.',
            bullets: [
              'Liquid Glass и Pro-режим Hole Mode, 5 слотов акцентов и открытый спектр Custom sRGB',
              '6 живых векторных обоев 00..05, режим Vibe + синхронизация со столом в Pro',
              'Тактильный саунд-дизайн Borosilicate & Felt с тонкой настройкой громкости (Game Lounge — скоро)'
            ]
          }
        }
      ],
      visuals: {
        browserShieldSub: 'YT < 0.8 мс',
        browserSandbox: 'Sandbox',
        browserPersonal: 'Personal',
        browserMiniWin: 'Mini-Win',
        browserSwarmLabel: 'Swarm 10×5 · 50 tabs',
        browserProfileModeSandbox: 'Изоляция',
        browserProfileModePersonal: 'Сессии',
        browserProfileModeMiniWin: 'Поверх кода',
        browserCdpBadge: 'Direct CDP · < 5 мс',
        browserBrakeBadge: 'Semantic Brake',
        spiderRoot: 'main',
        spiderNodeUi: 'UI-агент',
        spiderNodeApi: 'API-агент',
        spiderNodeQa: 'QA-агент',
        spiderJunction: 'Узел стыка',
        desktopIndexBadge: 'O(1) · 50+ окон ОС',
        desktopLatencyBadge: '< 15 мс',
        desktopFocusBadge: 'Чистый ввод · 0 буфера',
        desktopStopLabel: 'Стоп',
        modelsHubLabel: 'Combo Routing',
        loungeSoundLabel: 'Borosilicate & Felt',
        loungeShortcutLabel: 'Скоро'
      }
    },
    pricing: {
      eyebrow: 'Честные тарифы',
      title: 'Бесплатно для старта, прозрачно для Pro',
      subtitle: 'Никаких скрытых списаний и регистрации на сайте. Скачайте приложение и пользуйтесь сразу.',
      currencyLabel: 'Валюта отображения',
      perMonth: '/ мес',
      forever: 'Навсегда',
      comingSoon: 'Скоро',
      noSignupNotice:
        'Без регистрации на сайте: покупка, промокоды и одноразовый код работают внутри IDEal (Lava.top + RollyPay).',
      free: {
        name: 'IDEal but free',
        badge: 'Базовый',
        tagline: 'Полноценная локальная IDE для ежедневной разработки за 0 ₽.',
        cta: 'Скачать бесплатно',
        footNote:
          'Windows 10 / 11 (x64): работает локально сразу после установки без регистрации и привязки карты.',
        items: [
          {
            label: 'Локальная IDE (Rust + Tauri), Liquid Glass и 10 виджетов',
            clue: {
              title: 'Сверхлёгкое ядро и движок Liquid Glass',
              body: 'Редактор кода, терминал, 10 боковых виджетов, Liquid Glass с 5 слотами акцентов (открытый спектр Custom sRGB) и шифрование секретов Windows DPAPI.'
            }
          },
          {
            label: 'Free Pool, OpenRouter Free и Мини-модель',
            clue: {
              title: 'Бесплатный пул без банковской карты',
              body: 'Встроенные Free Pool, OpenRouter Free и вспомогательная «Мини-модель» для быстрой разведки и сжатия диалога без расхода основной квоты.'
            }
          },
          {
            label: 'Официальный вход в Antigravity, Claude Code CLI, Codex CLI + 1 BYOK',
            clue: {
              title: 'Подключение ваших подписок и API',
              body: 'Официальный вход в Antigravity + локальные Claude Code CLI и Codex CLI (по 1 бесплатному слоту без расхода пользовательского слота 1 BYOK).'
            }
          },
          {
            label: 'IDEal Browser (Sandbox + IDEal Shield) и 5 запусков Desktop Control',
            clue: {
              title: 'IDEal Shield и 5 триал-запусков Desktop Control',
              body: 'Песочный профиль IDEal Browser со встроенными модулями IDEal Shield и IDEal Media Shield (сеть, скриптлеты и IDEal Media Shield < 0.8 мс) и 5 бесплатных пробных запусков Desktop Control (O(1) индекс 50+ окон ОС < 15 мс, Ctrl+Space / стоп Ctrl+Shift+Space).'
            }
          },
          {
            label: 'Локальные MCP, Skills, Plugins и прокси-менеджер',
            clue: {
              title: 'Полная расширяемость без ограничений',
              body: 'Подключайте локальные MCP-серверы, навыки, плагины, фоновые процессы и изолированный прокси-менеджер бесплатно.'
            }
          },
          {
            label: 'Все 6 живых обоев 00..05, Vibe, звук и Game Lounge (скоро)',
            clue: {
              title: 'Фирменная эстетика IDEal с первого дня',
              body: 'Все 6 интерактивных векторных обоев 00..05, атмосфера Vibe, тактильный звук Borosilicate & Felt, вход в профиль Google и грядущий Game Lounge (скоро).'
            }
          }
        ]
      },
      pro: {
        name: 'IDEal in deal',
        badge: 'Все 16 Pro-функций',
        devicesBadge: 'До 2 устройств',
        tagline: 'Полная мощь мультиагентности, автоматизации и персонализации.',
        cta: 'Скачать и активировать в IDEal',
        paymentMethodsLabel: 'СБП · RUB · USD · Crypto',
        paymentClue: {
          title: 'Оплата и активация внутри IDEal',
          body: 'На сайте нет личного кабинета и привязки карт — покупка, ввод промокодов и вход по одноразовому коду работают напрямую в десктопном IDEal.',
          bullets: [
            'Карты РФ и СБП в RUB, международные карты в USD через Lava.top',
            'Криптовалюта (USDT, TON и др.) на 30 дней без автосписаний через RollyPay',
            'Одна подписка работает одновременно на 2 активных устройствах Windows'
          ]
        },
        items: [
          {
            label: 'Desktop Control без лимитов + автоподтверждение',
            clue: {
              title: 'Неограниченная автоматизация Windows',
              body: 'Снимает лимит 5 пробных запусков и открывает автоподтверждение действий: O(1) индекс 50+ окон ОС (< 15 мс), капсула Ctrl+Space и мгновенный стоп Ctrl+Shift+Space.'
            }
          },
          {
            label: 'Spider Web + Auto-Git-Worktree и роевые субагенты 2+',
            clue: {
              title: 'Параллельная оркестрация веток и роя',
              body: 'Визуальный мультиагентный граф Spider Web с изолированными git worktree, Узлами стыка и параллельным запуском 2+ субагентов.'
            }
          },
          {
            label: 'Pro-режим Hole Mode, Desktop Sync и свои фото/видео обои',
            clue: {
              title: 'Hole Mode в десктопном IDEal и свои обои',
              body: 'Открывает в десктопном приложении IDEal пространственный режим Hole Mode, синхронизацию с рабочим столом / Wallpaper Engine и свои фото или видео обои.'
            }
          },
          {
            label: 'Swarm Browser (10×5 · 50 tabs), Personal и Mini-Win',
            clue: {
              title: 'Роевой Swarm Browser и постоянные сессии',
              body: 'Параллельное чтение до 50 вкладок (10×5) субагентами с прямым CDP < 5 мс, встроенными IDEal Shield и IDEal Media Shield, личный профиль Personal, плавающее окно Mini-Win и автоподтверждение.'
            }
          },
          {
            label: 'Мультиаккаунт подписок с автосменой, MultiAPI и Combo Routing',
            clue: {
              title: 'Непрерывная работа без упора в лимиты',
              body: 'Автоматическая смена 2+ аккаунтов Antigravity, Claude Code CLI и Codex CLI при исчерпании квоты, пул 2+ ключей MultiAPI и умный Combo Routing.'
            }
          },
          {
            label: 'Google Drive Sync, Gmail/YouTube, Telegram Sync и MCP API',
            clue: {
              title: 'Облачный бэкап, виджеты и удалённый доступ',
              body: 'Бэкап настроек в Google Drive, встроенные виджеты Gmail и YouTube, локальный шлюз MCP API, управление через Telegram Sync и Game Lounge Pro (скоро).'
            }
          }
        ]
      },
      future: {
        name: 'IDEal for real',
        badge: 'Облачный пул',
        tagline: 'Грядущий тариф со встроенным пулом облачных моделей без настройки ключей.',
        statusLabel: 'В разработке · без предзаказа',
        footNote:
          'Сбор email и предзаказы на сайте не ведутся — релиз тарифа появится в Telegram и внутри приложения IDEal.',
        highlights: [
          'Все 16 Pro-возможностей тарифа IDEal in deal',
          'Единый встроенный баланс флагманских облачных моделей',
          'Мгновенная работа из коробки без внешних API-ключей',
          'Умное распределение быстрых и глубоких моделей под задачу',
          'Единый облачный лимит на ваши рабочие устройства',
          'Прозрачная тарификация без скрытых комиссий'
        ],
        clue: {
          title: 'Что готовится в IDEal for real',
          body: 'Единый встроенный баланс облачных моделей прямо внутри IDEal для тех, кто не хочет подключать внешние API-ключи. Сбор заявок и email на сайте не ведётся.'
        }
      },
      donate: {
        title: 'Поддержать IDEal',
        description: 'Ваша поддержка поможет IDEal делать продукт быстрее и качественнее',
        cta: 'Поддержать IDEal',
        badge: 'Добровольный донат'
      }
    },
    donateModal: {
      title: 'Поддержать IDEal',
      closeLabel: 'Закрыть окно поддержки',
      clue: {
        title: 'Добровольная поддержка IDEal',
        body: 'Пожертвование полностью добровольно, безвозмездно и безвозвратно. Оно направлено на ускорение разработки IDEal, не является покупкой подписки и не создаёт автосписаний.',
        bullets: [
          'Карты РФ, СБП и зарубежные карты (RUB · USD · EUR) через Lava.top',
          'Криптовалюта (USDT · TON · Crypto) через защищённую форму RollyPay'
        ]
      },
      tabsLabel: 'Способ добровольной поддержки',
      fiatTabTitle: 'Карты / СБП',
      fiatTabSub: 'RUB · USD · EUR · Lava.top',
      cryptoTabTitle: 'Криптовалюта',
      cryptoTabSub: 'USDT · TON · RollyPay',
      fiatNote:
        'Выберите любую удобную сумму на защищённой странице Lava.top (карты РФ, зарубежные карты и СБП в RUB, USD или EUR).',
      fiatCta: 'Открыть Lava.top (Карты / СБП)',
      currencySwitchLabel: 'Расчётный эквивалент суммы',
      presetsLabel: 'Быстрый выбор суммы поддержки',
      amountLabel: 'Сумма поддержки',
      customPlaceholder: 'Своя сумма',
      rangeHintRub:
        'От 100 ₽ до 500 000 ₽ · автоконвертация в USDT / TON на форме RollyPay',
      rangeHintUsd:
        'От $1 до $5 000 · автоконвертация в USDT / TON на форме RollyPay',
      invalidAmountRub: 'Укажите сумму от 100 ₽ до 500 000 ₽.',
      invalidAmountUsd: 'Укажите сумму от $1 до $5 000.',
      legalDisclaimer:
        'Перечисление является добровольным безвозмездным и безвозвратным пожертвованием на развитие проекта и не активирует подписку IDEal in deal.',
      refundPolicyLink: 'Политика возвратов',
      cryptoCta: 'Перейти к оплате в Crypto',
      cryptoCreating: 'Создаём защищённую ссылку…',
      apiErrorText:
        'Крипто-шлюз временно недоступен. Повторите попытку или поддержите проект картой / СБП.',
      apiTimeoutText:
        'Превышено время ожидания ответа сервера. Проверьте соединение или выберите Lava.top.',
      retryCta: 'Повторить',
      fallbackFiatCta: 'Картой / СБП (Lava.top)'
    },
    paymentReturn: {
      regionLabel: 'Статус оплаты IDEal',
      closeLabel: 'Закрыть уведомление об оплате',
      dismissCta: 'Понятно',
      telegramLabel: 'Telegram',
      emailLabel: 'ideal.hrnss@gmail.com',
      success: {
        badge: 'Оплата принята',
        title: 'Оплата принята · Вернитесь в приложение IDEal',
        body: 'Подписка IDEal in deal или добровольное пожертвование обрабатываются автоматически — статус лицензии обновится прямо в открытом окне десктопного IDEal без регистрации на сайте.',
        stepHint:
          'Откройте запущенный IDEal на Windows — синхронизация профиля и активация ключа проходят автоматически.'
      },
      cancel: {
        badge: 'Оплата отменена',
        title: 'Оплата отменена · Списание не производилось',
        body: 'Платёжная сессия закрыта без списания средств. Повторить оплату картой, СБП или криптовалютой можно в любой момент внутри IDEal или в разделе «Поддержать IDEal».',
        stepHint:
          'Бесплатный тариф IDEal but free остаётся полностью доступным без ограничений по времени.'
      }
    },
    legal: {
      sectionTitle: 'Официальные документы IDEal',
      modalTitle: 'Правовые документы IDEal',
      tocTitle: 'Разделы документа',
      closeLabel: 'Закрыть документ',
      backToSite: 'Вернуться на сайт',
      effectiveLabel: 'Редакция',
      tabs: {
        terms: 'Оферта',
        privacy: 'Конфиденциальность',
        refund: 'Возвраты',
        eula: 'EULA',
        cookies: 'Cookies'
      }
    },
    footer: {
      tagline: 'Локальная IDE для Windows 10/11 (x64) на Rust и Tauri.',
      operatorLabel: 'Оператор и правообладатель',
      operatorValue: 'Самозанятый Батраков Илья Антонович · Республика Беларусь',
      unpLabel: 'УНП BE9308509',
      supportLabel: 'Служба поддержки: ideal.hrnss@gmail.com',
      linksTitle: 'Поддержка и ресурсы',
      releasesLink: 'Релизы на GitHub',
      telegramLink: 'Telegram · @IDEal_harness',
      donateLink: 'Поддержать IDEal',
      socialsTitle: 'Официальные соцсети IDEal',
      socialsAriaLabel: 'Официальные социальные сети IDEal',
      legalTitle: 'Правовые документы',
      legalLinks: {
        terms: 'Пользовательское соглашение',
        privacy: 'Политика конфиденциальности',
        refund: 'Политика возвратов',
        eula: 'Лицензионное соглашение (EULA)',
        cookies: 'Политика Cookie'
      },
      complianceNote:
        'IDEal — открытая десктопная среда разработки программного обеспечения для Windows (просмотр сайта и загрузка установщика доступны публично без входа в аккаунт). Опциональный вход через Google внутри ПК-приложения используется исключительно по инициативе пользователя для отображения профиля, привязки лицензии и резервного копирования настроек в личный Google Диск в соответствии с Google API Services User Data Policy (Limited Use). IDEal соблюдает Google APIs Terms of Service и не создаёт и не обрабатывает контент Non-Consensual Intimate Imagery (NCII).',
      copyright: '© 2026 IDEal · Батраков Илья Антонович'
    },
    a11y: {
      mainNav: 'Основная навигация',
      toggleLang: 'Переключить язык интерфейса',
      toggleTheme: 'Переключить тёмную и светлую тему',
      openStylePanel: 'Настройки визуального стиля сайта',
      closeStylePanel: 'Закрыть панель стиля',
      previewTabs: 'Режимы живого превью IDEal',
      currencySwitch: 'Переключатель валюты тарифов',
      legalModal: 'Просмотр официального правового документа IDEal',
      legalTabs: 'Переключение между правовыми документами',
      infoCluePrefix: 'Подробнее:'
    }
  },
  en: {
    brandTagline: 'Local IDE',
    nav: {
      features: 'Features',
      pricing: 'Pricing',
      legal: 'Legal',
      styleControl: 'Style',
      downloadShort: 'Download'
    },
    stylePopover: {
      title: 'Live IDEal Aesthetics',
      themeLabel: 'Theme',
      dark: 'Dark',
      light: 'Light',
      accentLabel: 'Accent',
      customSpectrumBadge: 'Full sRGB 1:1',
      customHexLabel: 'Custom accent HEX color',
      customSwatchesLabel: 'Quick neon presets',
      hueLabel: 'Hue',
      saturationLabel: 'Saturation',
      brightnessLabel: 'Brightness',
      wallpaperLabel: 'Live Wallpapers',
      astrolabe: '02 · Orbital Astrolabe',
      silk: '00 · Kinetic Silk'
    },
    hero: {
      eyebrow: 'Rust + Tauri · Windows 10 / 11 · x64',
      releaseFallbackBadge: 'Release · GitHub',
      titleLead: 'IDEal — local IDE built for',
      titleAccent: 'autonomous agents',
      subtitle:
        'A fast local IDE built on Rust and Tauri: parallel Spider Web worktrees, Swarm IDEal Browser with unified IDEal Shield, Desktop Control, and live Liquid Glass / Hole Mode.',
      downloadCta: 'Download for Windows',
      downloadMeta: 'Windows 10 / 11 · x64 · NSIS Installer',
      latestReleaseLabel: 'Release',
      copyForPc: 'Copy link for PC',
      copiedShort: 'Copied for PC',
      copiedToast: 'Installer link copied to clipboard',
      copyManualHint: 'Select link for PC:',
      mobileHint:
        'The installer is built for Windows 10/11 x64 — copy the link to open it on your desktop.'
    },
    preview: {
      sessionTitle: 'New session',
      sessionPath: 'd:/ideal-app',
      projectName: 'ideal-app',
      projectBranch: 'main',
      dockLoungeBadge: 'Lounge · Soon',
      typingPlaceholder: 'Describe a task (@ files, / commands, Enter to send)...',
      typingModelLabel: 'Free Pool (Auto)',
      typingEffortLabel: 'med.',
      typingModeLabel: 'Combo',
      typingContextPct: '24%',
      widgetMediaTitle: 'Auto Media',
      widgetMediaTrack: 'Focus Session',
      widgetSystemTitle: 'System',
      tabs: {
        chat: {
          label: 'Chat',
          shortLabel: 'Chat',
          userPrompt:
            'Wire IDEal Shield scriptlet filtering into the 50-tab Swarm pool.',
          assistantTitle: 'Done — Rust shield engine wired into Swarm',
          assistantBody:
            'IDEal Shield network rules and the 10×5 tab pool now run on a native Tauri worker (< 0.8 ms per request).',
          diffFile: 'src-tauri/src/shield/swarm_bridge.rs',
          diffAdded: '+38 / -4',
          statusChip: 'Cargo check · OK',
          modelChip: 'Free Pool · Combo'
        },
        browser: {
          label: 'Browser',
          shortLabel: 'Browser',
          address: 'localhost:5173/preview',
          shieldBadge: 'IDEal Shield',
          shieldLatency: 'YT JSON < 0.8 ms',
          profileSandbox: 'Sandbox',
          profilePersonal: 'Personal',
          swarmBadge: 'Swarm · 10×5 (50 tabs)',
          swarmMeta: '10×5 DOM streams',
          cdpTargetSelector: 'button[data-action="deploy"]',
          cdpTargetMeta: 'Semantic Brake · DOM verified',
          cdpLatencyBadge: 'Direct CDP · < 5 ms',
          agentNote:
            'Subagents read up to 50 tabs in parallel and execute direct CDP actions guarded by Semantic Brake.'
        },
        spiderweb: {
          label: 'Spider Web',
          shortLabel: 'Spider',
          rootBranch: 'main',
          nodeBackendTitle: 'Rust · Shield',
          nodeBackendBranch: 'wt/rust-shield',
          nodeBackendStatus: 'Ready',
          nodeUiTitle: 'UI · Liquid',
          nodeUiBranch: 'wt/ui-liquid',
          nodeUiStatus: 'Running',
          gateTitle: 'Junction Node (Gate)',
          gateSubtitle: 'Clean diff convergence',
          gateStatus: 'Syncing'
        },
        desktop: {
          label: 'Desktop',
          shortLabel: 'Desktop',
          pillStatus: 'Desktop Command Pill',
          pillHotkey: 'Ctrl+Space',
          pillStopLabel: 'Stop',
          pillStopHotkey: 'Ctrl+Shift+Space',
          windowIndexBadge: 'O(1) · 50+ Windows · < 15 ms',
          clipboardGuardBadge: 'Zero Clipboard Touch',
          reticleTarget: 'HWND #14 · build-release.ps1',
          reticleFocusBadge: 'Focus Protected',
          summaryTitle: 'Task Summary',
          summaryBody:
            '50+ OS windows indexed in < 15 ms with direct input, zero clipboard touch, and focus lock.',
          summaryBadge: 'Done'
        }
      }
    },
    features: {
      eyebrow: 'IDEal Capabilities',
      title: 'Everything for autonomous work — without brittle glue',
      subtitle: 'Focused by design. Tap any (i) badge to inspect full technical details.',
      clueHint: 'Details in (i)',
      items: [
        {
          id: 'browser',
          kicker: '01 · WebView2',
          title: 'Built-in IDEal Browser with zero MCP setup',
          tagline: 'Unified IDEal Shield, 50-tab Swarm pool, and direct < 5 ms CDP actions.',
          clue: {
            title: 'IDEal Browser without MCP servers',
            body: 'Agents work with a real embedded browser directly inside IDEal — no extensions, external ports, or fragile bridges.',
            bullets: [
              'Sandbox profile + built-in IDEal Shield & IDEal Media Shield (network, scriptlets & IDEal Media Shield < 0.8 ms) for free',
              'Swarm 10×5 pool (up to 50 parallel tabs), Personal profile, and Mini-Win in Pro',
              'Direct < 5 ms CDP actions guarded by Semantic Brake with zero external ports'
            ]
          }
        },
        {
          id: 'spiderweb',
          kicker: '02 · Multi-Agent',
          title: 'Spider Web + Auto-Git-Worktree',
          tagline: 'Visual role graph, isolated branches, and conflict-free Junction Nodes.',
          clue: {
            title: 'Spider Web graph & Junction Nodes',
            body: 'Run parallel agents inside dedicated git worktrees and converge outputs at a clean verification junction.',
            bullets: [
              'Every agent edits its own isolated branch without lock contention',
              'Junction Nodes synchronize dependencies and prepare a clean merge diff',
              'Real-time visibility of every agent node directly on the canvas'
            ]
          }
        },
        {
          id: 'desktop',
          kicker: '03 · Windows Automation',
          title: 'Desktop Control',
          tagline: '50+ OS windows indexed in < 15 ms, Ctrl+Space capsule, and Ctrl+Shift+Space stop.',
          clue: {
            title: 'Supervised desktop automation',
            body: 'Agents interact with open Windows apps via direct input without touching your clipboard under full supervision.',
            bullets: [
              'Instant O(1) index of 50+ Windows apps (< 15 ms) with active focus protection',
              'Summon Command Pill via Ctrl+Space and instant emergency stop via Ctrl+Shift+Space',
              '5 free trial runs included — unlimited runs & auto-approve in IDEal in deal'
            ]
          }
        },
        {
          id: 'models',
          kicker: '04 · Providers & BYOK',
          title: 'Free start + subscriptions & BYOK',
          tagline: 'Free Pool, Antigravity, local CLIs, and subscription multi-account auto-rotation.',
          clue: {
            title: 'Model freedom with zero markup',
            body: 'Start right after install with built-in free pools or plug in your existing subscriptions and API keys.',
            bullets: [
              'Built-in Free Pool, OpenRouter Free, and free Mini-Model for fast exploration',
              'Official Antigravity sign-in + local Claude Code CLI & Codex CLI (1 free slot each + 1 BYOK)',
              'Pro unlocks subscription multi-account auto-rotation, MultiAPI, and Combo Routing'
            ]
          }
        },
        {
          id: 'lounge',
          kicker: '05 · Flow & Craft',
          title: 'Liquid Glass, Hole Mode & Game Lounge (coming soon)',
          tagline: 'Live WebGL2 engine, 6 vector wallpapers, and Borosilicate & Felt audio.',
          clue: {
            title: 'An environment crafted for deep focus',
            body: 'Authentic Liquid Glass refraction, spatial Hole Mode, and tactile sound tuned to your flow, with the built-in Game Lounge coming soon.',
            bullets: [
              'Liquid Glass and Pro Hole Mode, 5 accent slots, and full-spectrum Custom sRGB',
              '6 live vector wallpapers 00..05, Vibe mode + Desktop / Wallpaper Engine sync in Pro',
              'Tactile Borosilicate & Felt sound design with fine volume controls (Game Lounge coming soon)'
            ]
          }
        }
      ],
      visuals: {
        browserShieldSub: 'YT < 0.8 ms',
        browserSandbox: 'Sandbox',
        browserPersonal: 'Personal',
        browserMiniWin: 'Mini-Win',
        browserSwarmLabel: 'Swarm 10×5 · 50 tabs',
        browserProfileModeSandbox: 'Isolated',
        browserProfileModePersonal: 'Sessions',
        browserProfileModeMiniWin: 'Pin Top',
        browserCdpBadge: 'Direct CDP · < 5 ms',
        browserBrakeBadge: 'Semantic Brake',
        spiderRoot: 'main',
        spiderNodeUi: 'UI agent',
        spiderNodeApi: 'API agent',
        spiderNodeQa: 'QA agent',
        spiderJunction: 'Junction Node',
        desktopIndexBadge: 'O(1) · 50+ Windows',
        desktopLatencyBadge: '< 15 ms',
        desktopFocusBadge: 'Zero Clipboard Touch',
        desktopStopLabel: 'Stop',
        modelsHubLabel: 'Combo Routing',
        loungeSoundLabel: 'Borosilicate & Felt',
        loungeShortcutLabel: 'Soon'
      }
    },
    pricing: {
      eyebrow: 'Honest Pricing',
      title: 'Free to start, straightforward for Pro',
      subtitle: 'No hidden charges and zero website sign-up. Download the desktop app and get going immediately.',
      currencyLabel: 'Display currency',
      perMonth: '/ mo',
      forever: 'Forever',
      comingSoon: 'Coming soon',
      noSignupNotice:
        'No website sign-up: in-app checkout, promo codes & one-time code sign-in via Lava.top + RollyPay.',
      free: {
        name: 'IDEal but free',
        badge: 'Core',
        tagline: 'A complete local IDE for everyday development at $0.',
        cta: 'Download Free',
        footNote:
          'Windows 10 / 11 (x64): runs locally right after install with no sign-up or payment card required.',
        items: [
          {
            label: 'Local IDE (Rust + Tauri), Liquid Glass & 10 widgets',
            clue: {
              title: 'Lightweight core & Liquid Glass engine',
              body: 'Code editor, terminal, 10 side widgets, Liquid Glass with 5 accent slots (full-spectrum Custom sRGB), and Windows DPAPI secret encryption.'
            }
          },
          {
            label: 'Free Pool, OpenRouter Free & Mini-Model',
            clue: {
              title: 'Free model access with no card required',
              body: 'Built-in Free Pool, OpenRouter Free, plus the optional free Mini-Model for quick repo exploration and compaction without spending main quota.'
            }
          },
          {
            label: 'Official Antigravity sign-in, Claude Code CLI, Codex CLI + 1 BYOK',
            clue: {
              title: 'Bring your subscriptions & API key',
              body: 'Official Antigravity sign-in + local Claude Code CLI & Codex CLI (1 free slot each + 1 BYOK without consuming your BYOK slot).'
            }
          },
          {
            label: 'IDEal Browser (Sandbox + IDEal Shield) & 5 Desktop Control trial runs',
            clue: {
              title: 'IDEal Shield & 5 free Desktop Control trial runs',
              body: 'Sandbox IDEal Browser with built-in IDEal Shield and IDEal Media Shield (network, scriptlets & IDEal Media Shield < 0.8 ms) and 5 free trial runs of local Desktop Control (O(1) index of 50+ OS windows < 15 ms, Ctrl+Space / stop Ctrl+Shift+Space).'
            }
          },
          {
            label: 'Local MCP, Skills, Plugins & proxy manager',
            clue: {
              title: 'Unrestricted local extensibility',
              body: 'Connect local MCP servers, skills, plugins, background tasks, and the isolated proxy manager for free.'
            }
          },
          {
            label: 'All 6 live wallpapers 00..05, Vibe, audio & Game Lounge (coming soon)',
            clue: {
              title: 'Signature IDEal craft included from day one',
              body: 'All 6 interactive vector wallpapers 00..05, Vibe mode, tactile Borosilicate & Felt audio, Google profile sign-in, and Game Lounge (coming soon).'
            }
          }
        ]
      },
      pro: {
        name: 'IDEal in deal',
        badge: 'All 16 Pro features',
        devicesBadge: 'Up to 2 devices',
        tagline: 'Full multi-agent orchestration, desktop automation, and deep customization.',
        cta: 'Download & activate in IDEal',
        paymentMethodsLabel: 'SBP · RUB · USD · Crypto',
        paymentClue: {
          title: 'In-app checkout & activation',
          body: 'No website accounts or stored cards — checkout, promo codes, and one-time email code sign-in work directly inside the desktop IDEal app.',
          bullets: [
            'RUB cards & SBP plus international USD cards via Lava.top',
            '30-day one-time Crypto checkout (USDT, TON & more) via RollyPay',
            'One subscription works across up to 2 active Windows devices'
          ]
        },
        items: [
          {
            label: 'Unlimited Desktop Control + auto-approve',
            clue: {
              title: 'Unrestricted Windows automation',
              body: 'Removes the 5-run trial cap and unlocks action auto-approve: O(1) index of 50+ OS windows (< 15 ms), Ctrl+Space capsule, and instant Ctrl+Shift+Space emergency stop.'
            }
          },
          {
            label: 'Spider Web + Auto-Git-Worktree & 2+ swarm subagents',
            clue: {
              title: 'Parallel worktree & swarm orchestration',
              body: 'Visual Spider Web multi-agent graph with automatic isolated git worktrees, Junction Nodes, and 2+ concurrent swarm subagents.'
            }
          },
          {
            label: 'Pro Hole Mode, Desktop Sync & custom photo/video wallpapers',
            clue: {
              title: 'Spatial Hole Mode in desktop IDEal & custom media',
              body: 'Unlocks spatial Hole Mode inside the desktop IDEal app, Desktop / Wallpaper Engine sync, and custom image or video wallpapers.'
            }
          },
          {
            label: 'Swarm Browser (10×5 · 50 tabs), Personal & Mini-Win',
            clue: {
              title: '50-tab Swarm Browser & persistent sessions',
              body: 'Parallel reading across up to 50 tabs (10×5) with direct < 5 ms CDP, built-in IDEal Shield & IDEal Media Shield, Personal profile, floating Mini-Win, and browser auto-approve.'
            }
          },
          {
            label: 'Subscription multi-account auto-rotation, MultiAPI & Combo Routing',
            clue: {
              title: 'Stay flowing without quota stalls',
              body: 'Automatic account rotation across 2+ Antigravity, Claude Code CLI, and Codex CLI accounts on limit, 2+ MultiAPI keys, and intelligent Combo Routing.'
            }
          },
          {
            label: 'Google Drive Sync, Gmail/YouTube, Telegram Sync & MCP API',
            clue: {
              title: 'Cloud backup, widgets & remote control',
              body: 'Google Drive settings backup, built-in Gmail & YouTube widgets, local MCP API gateway, remote Telegram Sync, and Game Lounge Pro extras (coming soon).'
            }
          }
        ]
      },
      future: {
        name: 'IDEal for real',
        badge: 'Cloud Pool',
        tagline: 'Upcoming tier with a built-in cloud model pool requiring zero external keys.',
        statusLabel: 'In development · no waitlist',
        footNote:
          'No email forms or pre-orders on this website — launch news will be posted in Telegram and inside IDEal.',
        highlights: [
          'Includes all 16 Pro features from IDEal in deal',
          'Unified built-in balance for frontier cloud models',
          'Works out of the box with zero external API keys',
          'Smart routing across fast scout and deep reasoning models',
          'Shared cloud balance across your active workstations',
          'Straightforward usage billing with no hidden fees'
        ],
        clue: {
          title: 'What is planned for IDEal for real',
          body: 'An integrated cloud model pool right inside IDEal for teams and solo builders who prefer zero external key setup. No email collection or pre-orders on the website.'
        }
      },
      donate: {
        title: 'Support IDEal',
        description: 'Your support helps IDEal build the product faster and better',
        cta: 'Support IDEal',
        badge: 'Voluntary Support'
      }
    },
    donateModal: {
      title: 'Support IDEal',
      closeLabel: 'Close support dialog',
      clue: {
        title: 'Voluntary Support for IDEal',
        body: 'Donations are completely voluntary, gratuitous, and non-refundable. They go toward IDEal development, do not unlock a paid subscription, and never create recurring charges.',
        bullets: [
          'Cards & SBP (RUB · USD · EUR) on the secure Lava.top checkout page',
          'Cryptocurrency (USDT · TON · Crypto) via RollyPay one-time checkout'
        ]
      },
      tabsLabel: 'Voluntary support method',
      fiatTabTitle: 'Cards & SBP',
      fiatTabSub: 'RUB · USD · EUR · Lava.top',
      cryptoTabTitle: 'Crypto',
      cryptoTabSub: 'USDT · TON · RollyPay',
      fiatNote:
        'Choose any convenient amount on the secure Lava.top page (cards & SBP in RUB, USD, or EUR).',
      fiatCta: 'Open Lava.top (Cards & SBP)',
      currencySwitchLabel: 'Equivalent calculation currency',
      presetsLabel: 'Preset donation amounts',
      amountLabel: 'Donation amount',
      customPlaceholder: 'Custom amount',
      rangeHintRub:
        '100 RUB to 500,000 RUB · auto-converted to USDT / TON at RollyPay',
      rangeHintUsd:
        '$1 to $5,000 · auto-converted to USDT / TON at RollyPay',
      invalidAmountRub: 'Enter an amount between 100 RUB and 500,000 RUB.',
      invalidAmountUsd: 'Enter an amount between $1 and $5,000.',
      legalDisclaimer:
        'This transfer is a voluntary, gratuitous, and non-refundable donation toward project development and does not activate an IDEal in deal subscription.',
      refundPolicyLink: 'Refund Policy',
      cryptoCta: 'Continue to Crypto checkout',
      cryptoCreating: 'Creating secure checkout…',
      apiErrorText:
        'Crypto checkout is temporarily unavailable. Retry or support via Card / SBP.',
      apiTimeoutText:
        'Request timed out. Check your connection and retry, or use Lava.top instead.',
      retryCta: 'Try again',
      fallbackFiatCta: 'Card / SBP (Lava.top)'
    },
    paymentReturn: {
      regionLabel: 'IDEal payment status',
      closeLabel: 'Close payment notice',
      dismissCta: 'Got it',
      telegramLabel: 'Telegram',
      emailLabel: 'ideal.hrnss@gmail.com',
      success: {
        badge: 'Payment received',
        title: 'Payment received · Return to the IDEal app',
        body: 'Your IDEal in deal subscription or voluntary contribution is processed automatically — license status updates directly inside your open desktop IDEal window with no website account required.',
        stepHint:
          'Switch back to IDEal on Windows — profile synchronization and key activation complete automatically.'
      },
      cancel: {
        badge: 'Payment canceled',
        title: 'Payment canceled · You were not charged',
        body: 'The checkout session was closed without any charge. You can retry payment by card, SBP, or crypto anytime inside IDEal or via Support IDEal.',
        stepHint: 'IDEal but free remains available in full with no time limits.'
      }
    },
    legal: {
      sectionTitle: 'Official IDEal Legal Documents',
      modalTitle: 'IDEal Legal Documents',
      tocTitle: 'Contents',
      closeLabel: 'Close document',
      backToSite: 'Back to site',
      effectiveLabel: 'Effective',
      tabs: {
        terms: 'Terms',
        privacy: 'Privacy',
        refund: 'Refunds',
        eula: 'EULA',
        cookies: 'Cookies'
      }
    },
    footer: {
      tagline: 'Local IDE for Windows 10/11 (x64) built with Rust and Tauri.',
      operatorLabel: 'Publisher & Operator',
      operatorValue: 'Self-employed Batrakov Ilya Antonovich · Republic of Belarus',
      unpLabel: 'UNP BE9308509',
      supportLabel: 'Customer Support: ideal.hrnss@gmail.com',
      linksTitle: 'Support & Resources',
      releasesLink: 'GitHub Releases',
      telegramLink: 'Telegram · @IDEal_harness',
      donateLink: 'Support IDEal',
      socialsTitle: 'Official IDEal Channels',
      socialsAriaLabel: 'Official IDEal social channels',
      legalTitle: 'Legal Documents',
      legalLinks: {
        terms: 'Terms of Service',
        privacy: 'Privacy Policy',
        refund: 'Refund Policy',
        eula: 'End User License Agreement (EULA)',
        cookies: 'Cookie Policy'
      },
      complianceNote:
        'IDEal is a publicly accessible desktop software development environment (IDE) for Windows — no login is required to browse this site or download the installer. Optional user-initiated Google Sign-In inside the desktop app is used strictly for profile identification, license synchronization, and optional Google Drive settings backup in compliance with the Google API Services User Data Policy (including Limited Use requirements). IDEal adheres to the Google APIs Terms of Service and never generates or processes Non-Consensual Intimate Imagery (NCII).',
      copyright: '© 2026 IDEal · Batrakov Ilya Antonovich'
    },
    a11y: {
      mainNav: 'Main navigation',
      toggleLang: 'Switch interface language',
      toggleTheme: 'Toggle dark and light theme',
      openStylePanel: 'Open live style controls',
      closeStylePanel: 'Close live style controls',
      previewTabs: 'Interactive IDEal preview tabs',
      currencySwitch: 'Pricing currency switcher',
      legalModal: 'IDEal official legal document viewer',
      legalTabs: 'Switch between legal documents',
      infoCluePrefix: 'More info:'
    }
  }
} as const
