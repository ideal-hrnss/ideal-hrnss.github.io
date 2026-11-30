# Обязательные правила проекта IDEal-site (Официальный сайт IDEal для GitHub Pages)

- Всегда общаться с пользователем на русском языке.
- **Строгое разделение директорий и приватность `/dev/`:**
  - **Путь для кода и сборки сайта:** `D:\IDEal-site` (`src/`, `public/`, `.github/workflows/`, конфиги Vite/TS/ESLint/Vitest и статическая сборка `dist/`).
  - **Путь для разработки:** `D:\IDEal-site\dev` (правила, планы, прогресс, JSON-спецификации, QA-скрипты и отчёты). **В `D:\IDEal-site\dev` НЕ должно быть исходного кода сайта ВООБЩЕ, а папка `/dev/` ОБЯЗАНА всегда оставаться в корневом `.gitignore`, чтобы никогда не попасть в публичный репозиторий GitHub!**
- Перед изменениями первым делом прочитать компактное ядро правил [CORE_RULES.md](file:///d:/IDEal-site/dev/CORE_RULES.md) + целевую `.json`-спецификацию задачи и последние записи в [progress.json](file:///d:/IDEal-site/dev/progress.json) (полные [rules.md](file:///d:/IDEal-site/dev/rules.md), [rules-design.json](file:///d:/IDEal-site/dev/rules-design.json) и [animation-rules.json](file:///d:/IDEal-site/dev/animation-rules.json) открывать точечно по нужным секциям, а для поиска строк компонентов и функций вызывать `node D:\IDEal-site\dev\qa\build-code-index.mjs --find <имя>`).

## 1. Единый конвейер сборки и проверки (`PowerShell`)

- Статическая и production-проверка выполняется одной тихой командой:
  `powershell -NoProfile -ExecutionPolicy Bypass -File D:\IDEal-site\dev\qa\build-quiet.ps1`
  (`npm run lint` → `npm run typecheck` → `npm test` → `npm run build` + генерация статических HTML-маршрутов правовых страниц + проверка `0` упоминаний частоты кадров + авторотация `progress.json` + автосинхронизация `CORE_RULES.md` + обновление `code-index.json`).
- В `TS/TSX` включён `consistent-type-assertions: never`: оператор `as` (кроме `as const`) запрещён — используй type guards.
- Никакой регистрации, авторизации, серверного бэкенда, рекламных баннеров и сторонних рекламных/аналитических трекеров на сайте быть не должно.

## 2. Обязательная живая приёмка на Desktop + Tablet + Mobile и в 4 матрицах

- Статических проверок недостаточно: каждый этап обязан проходить живой прогон собранного `dist/` через:
  `node D:\IDEal-site\dev\qa\verify-site-gates.mjs --out D:\IDEal-site\dev\qa\runs\<этап>` (поддерживает `--scenario <путь.mjs>`).
- Скрипт проверяет реальный рендер в Chromium на **Desktop (`1440×900`)**, **Tablet (`768×1024`)** и **Mobile (`390×844` и `360×800`)**, убеждается в `consoleErrors === 0`, `pageErrors === 0`, `horizontalOverflowPx === 0`, `0 px` обрезки тултипов/поповеров `(i)`, полной локализации **RU / EN** (`0` кириллицы в EN-режиме) и снимает живые скриншоты во всех **4 матрицах** (`Liquid Glass Dark`, `Liquid Glass Light`, `Hole Mode Dark`, `Hole Mode Light`), которые агент обязан осмотреть через `read_file`.

## 3. Полная плавность без потолка и запрет упоминания FPS в интерфейсе (СТРОГО)

- Все анимации и интерактивные обои сайта работают синхронно на полной нативной частоте экрана устройства (`MasterFrameScheduler`, `0%` нагрузки вне видимой области и в фоновой вкладке) по канону [animation-rules.json](file:///d:/IDEal-site/dev/animation-rules.json) (`Molten Borosilicate & Dimensional Rift`).
- **КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО упоминать слова `FPS`, `ФПС`, `Гц`, `Hz` или любые цифры частоты кадров где-либо на сайте** (в заголовках, описаниях преимуществ, карточках, подсказках `(i)`, кнопках и мета-тегах).
