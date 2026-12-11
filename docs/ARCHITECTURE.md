# Архитектура на играта

**Статус:** Ревизирана архитектура v2.0 (Discovery-First, по `REWORK.md`)
**Дата:** 2026-12-07
**Цел на документа:** Да фиксира обновената продуктова и техническа архитектура на играта след прехода към чисто дедуктивно разследване без водене за ръка (`REWORK.md`), запазвайки доказаната основа на v0.4.

> **Ревизия 0.2 накратко:** намален брой модули и store-ове; Zustand е единственият източник на истина, а Event Bus носи само факти; всички промени минават през команди; Story Interpreter е отделен от presentation и GSAP; Save моделът е подсилен с версии, idempotency и replay защита; routing-ът има ясен собственик на history; сигурността на ZIP и HTML е затегната; M0 е свит до Foundation.
>
> **Ревизия 0.3 накратко:** езикът е фиксиран на **български** за UI, случаи и съдържание; ориентацията се решава след тест на телефон и десктоп; подписването на пакети и типизираните връзки са приети като посока.
>
> **Ревизия 0.4 накратко:** единна терминология команда → факт → ефект (`ADD_EVIDENCE` → `EVIDENCE_ADDED`, без `UNLOCK_EVIDENCE`); ясен версионен договор за `registrySchemaVersion`, `manifestSchemaVersion`, `contentSchemaVersion`, `engine`/`engineVersion`, `version` и `saveSchemaVersion`.
>
> **Ревизия 2.0 (`REWORK.md`) накратко:** пълно премахване на UI насочването — без цели (`objectives`), без известия (`NOTIFY` / toasts / lock-screen нотификации), без unread маркери и без списък с неоткрити адреси в браузъра. Прочетеното не отключва прогрес. Въвеждат се **Discovery System** (скрити URL пътища и `hidden` съдържание), **Audio Player** за записи от разговори, **Access Gates** (фалшиви логин/ПИН екрани) и **Case Solution** (форма за крайно заключение от играча). Техническата основа (Zustand command pipeline, React Router history owner, Zod, сигурност, IndexedDB и версиониране) се запазва.
>
> **Ревизия 2.1 накратко:** браузърът получава къса отметка за началните сайтове и автоматично записва всяка вече открита връзка; отметките не съдържат неоткрити адреси. Уликите се закачат на дъската директно при добавяне и остават закачени.

---

## 0. TL;DR

- Играта е **чисто дедуктивно разследване без водене за ръка (discovery-first)**: играчът сам чете материалите, открива скрити връзки и стига до заключение.
- **UI не подсказва:** няма списък с цели, няма нотификации/toasts, няма unread точки или badge-и. Браузърът показва отметки само за началните сайтове и за вече откритите връзки, никога за неоткрити адреси.
- **Прочетеното е без значение за прогреса:** отварянето на документ, имейл, страница или аудио не отключва нищо и не задейства правила.
- **Сложността идва от съдържанието:** частични линкове, скрити под-пътища (`/admin`), аудиозаписи на разговори, кодове/изчисления и логин бариери (`Gate`).
- **UX моделът е хибриден:** постоянно „физическо“ бюро (Desk) + телефон като устройство върху него. Записките на играча са извън приложението (на хартия) или на опционална свободна дъска — без вграден списък със задачи.
- **Технически стек:** React 19 + TypeScript (strict) + Vite + GSAP + Zustand + React Router + Zod. Без backend и без изпълним JS в пакетите на случаите.
- **Zustand е единственият източник на истина.** UI-ът изпраща **команди**, processor-ът ги прилага, а Event Bus съобщава **факти** (без да пази състояние).
- **Пет основни модула (+1 в M6):** Game State, Content System, Discovery System, Investigation & Resolution, Scene System (свита до intro/outro/cutscene), Persistence. Case Distribution идва в M6.
- Новият вертикален срез: *Boot → Desk (папка с начални документи) → частичен URL и аудио запис → скрит `/admin` път + логин бариера → скрит документ → заключение по случая → Outro*.

---

## 1. Визия и принципи

Играта е разследване, в което играчът чете документи, слуша записи, проверява следи в чужд(и) телефон(и) и сам стига до заключение. Телефонът и бюрото са диегетични интерфейси към случая, а не водачи.

Принципи, по които ще мерим всяко решение:

1. **Откриването е играта (Zero Hand-Holding).** Най-добре проектираната част е как играчът извлича парчета информация от различни документи и ги сглобява сам, а не как следва показан маршрут.
2. **UI не намига.** Никакви нотификации, никакви цели и прогрес барове, никакви маркери „непрочетено“, никакви бутони „подсказка“ и никакви списъци със „заключени/предстоящи“ неща.
3. **Прочетеното не движи играта.** Фактът, че играчът е отворил документ, имейл или страница, не отключва ново съдържание. Прогресът идва само от реални действия по разгадания пъзел (въведен URL, вярна парола/код, подадено заключение).
4. **Записките са на играча.** Играчът може да си води записки на физически лист извън приложението. Евентуалната дъска на бюрото е свободен инструмент за подреждане, не задължителен чеклист.
5. **Content-first & Data-driven.** Съдържанието (документи, имейли, страници, аудио, gates, решения) е декларативни данни (Markdown + JSON + assets), без `eval` и без отдалечен JS.
6. **Един engine, много случаи.** Нов случай = нова папка/пакет, не промени по UI кода.
7. **Диегетичност.** Всичко във вселената на играта е част от света: адресна лента, 404 страница, логин форма, аудио запис, папка с документи. Meta UI има само в меню и настройки.
8. **Честност на пъзела.** Липсата на подсказки не означава произволност: всяка скрита следа, URL и парола трябва да са логично изведими от достъпните материали (проверява се статично в `case:validate`).
9. **Едно място за промяна.** Всяка промяна на състоянието минава през контролирана команда в `CommandProcessor`.

---

## 2. Ключово UX решение: Бюро + Телефон (хибрид)

### Решение

**Не всичко е в телефона.** Играта има два свята, между които играчът сменя свободно:

```text
┌────────────────────────────── Бюро (Desk) ───────────────────────────────┐
│  Папка на случая   Печатни документи   Снимки   Заключение по случая     │
│  (по избор: свободна дъска за бележки)                                  │
│                                                                          │
│                          ┌──────────────┐                                │
│                          │   Телефон    │  ← клик/докосване го „вдига“   │
│                          │  (устройство)│                                │
│                          └──────────────┘                                │
└──────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼  (телефонът се отваря на цял екран / overlay)
┌──────────────────────────── Phone OS ────────────────────────────────────┐
│  Lock Screen → Home → Email / Browser (само URL) / Gallery / Files ...   │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Desk** е постоянният „физически“ слой: папка на случая (начални материали), разпечатани документи, снимки и формуляр за подаване на заключението по случая. Опционалната дъска служи само като свободно работно поле. **Без бележник с цели.**
- **Phone** е устройство върху бюрото. Отваря се като overlay/режим със собствен navigation stack.
- **Cutscene / Intro / Outro** е modal overlay над всичко — използва се само за въвеждащи, преходни и финални сцени.

### Защо хибридът остава валиден

- Физическите документи на бюрото дават естествен контраст спрямо дигиталните следи в телефона (напр. печатна бележка с частичен линк, който се проверява в браузъра на телефона).
- Бюрото не е навигационна пречка: всяко действие е достъпно с максимум 2 клика; **Quick switch** (бюро ↔ последен екран в телефона) остава.
- На мобилно телефонът е fullscreen, а изходът към бюрото е винаги на едно докосване.

### Правило за UI: „нищо не подсказва“

Забранено в игралния UI:

- тостове и диегетични известия за улики/насочване;
- badge-и за брой непрочетени неща (на бюрото, на lock screen или върху app икони);
- unread точки в Email, Files, Gallery;
- списък с неоткрити адреси (отметките в браузъра са само начални сайтове и вече открити връзки);
- списък с цели (`ObjectiveTracker`), прогрес бар или completion процент;
- заключване на базови приложения на телефона с цел „етапно пускане“.

Разрешено в UI:

- диегетични отговори на системата при действие на играча (напр. `404 Страницата не е намерена`, `Невалидно потребителско име или парола`);
- системна навигация (назад, към бюрото, home indicator, меню, настройки, skip на интро/аудио контрола).

### Режими на играта

```mermaid
flowchart LR
  Boot[Boot / Splash] --> Menu[Main Menu]
  Menu --> Hub[Case Hub]
  Hub --> Intro[Intro Overlay - optional]
  Intro --> Desk[Desk]
  Desk <--> Phone[Phone OS]
  Desk <--> Board[Freeform Board - optional]
  Desk --> Report[Case Solution Form]
  Report -->|accepted| Outro[Outro Overlay]
  Outro --> Complete[Case Complete]
```

- Top-level режими: `boot | menu | hub | desk | board | phone | overlay(scene)`.
- `Esc` / Android back: от app → home → lock/desk; по време на сцена показва потвърждение за skip.

---

## 3. Технологичен стек

### Прието

| Категория | Избор | Защо |
|---|---|---|
| Build | **Vite** | Бърз dev, статичен build за статичен хостинг |
| UI | **React 19 + TypeScript (strict)** | Екосистема, строги типове за state и схеми |
| State | **Zustand** | Лек, без boilerplate, лесен за тестване |
| Анимации | **GSAP** (core + timeline) | Intro/outro и преходи бюро ↔ телефон, прекъсваеми timeline-и |
| Routing | **React Router** | Top-level режими + phone routes, с един history owner |
| Валидация | **Zod** | Схеми за случаи, документи, gates, решения, save файлове |
| Markdown | **react-markdown + remark-gfm + remark-directive + rehype-sanitize** | Безопасен runtime render на документи + директиви (`audio`, `gate`, `figure`, `redact`) |
| Аудио | **HTML5 `<audio>` + WebVTT** | Нативно възпроизвеждане на MP3/OGG + достъпни субтитри без външни зависимости |
| Съхранение | **IndexedDB (`idb`) + Cache API** | Инсталирани случаи, saves, медия |
| Архивация | **fflate** | Разархивиране на case пакети (със защити) |
| Стилове | **CSS Modules + CSS variables** | Bespoke phone/desk UI без utility-class шум |
| Тестове | **Vitest + Testing Library + Playwright** | Unit за engine-и, e2e за вертикалния срез |

### Умишлено НЕ в първата версия

- **Three.js / WebGL, Motion, Rive/Lottie, XState, Backend, Electron/Tauri/Capacitor, i18n framework, Storybook/monorepo, Service Worker (до M7)** — същите ограничения като v0.4.
- **Howler.js** — не е нужен за единичен диегетичен аудио плеър в M3; остава опция за M7 при сложен ambient/SFX дизайн.

---

## 4. Модули и слоеве

### Основни модули (MVP)

| # | Модул | Отговорност | Къде живее |
|---|---|---|---|
| 1 | **Game State** | Единствен state, команди, факти, command processor, selectors | `src/domain/game/` |
| 2 | **Content System** | Zod схеми, зареждане, renderers (документ/страница/хартия/аудио/gate) | `src/domain/content/` + `src/renderers/` |
| 3 | **Discovery System** | URL нормализация и резолвиране, скрито съдържание (`hidden`), проверка на login/passcode gates | `src/domain/discovery/` |
| 4 | **Investigation & Resolution** | Подаване и валидация на финално заключение (`CaseSolution`); опционална свободна дъска | `src/domain/investigation/` |
| 5 | **Scene System** | Intro/outro/cutscene интерпретатор и presenter (без цели и progress triggers) | `src/domain/story/` |
| 6 | **Persistence** | IndexedDB, saves, autosave, миграции | `src/domain/persistence/` |

**Case Distribution** (теглене/инсталиране на външни случаи) остава **отделен модул** в M6 (`src/domain/cases/`).

### Слоеве

```mermaid
flowchart TD
  UI[UI: Modes / Phone / Desk] -->|dispatch| CMD[Game State: Commands]
  CMD --> ST[(Zustand State)]
  ST -->|read| UI
  CMD -->|commit| FACTS[Facts / Event Bus]
  FACTS --> DISC[Discovery System]
  FACTS --> SCENE[Scene System]
  FACTS --> INV[Investigation & Resolution]
  FACTS --> SAVE[Persistence / Autosave]
  FACTS --> DEBUG[Debug Log]
  DISC -->|effect commands| CMD
  SCENE -->|effect commands| CMD
  INV -->|effect commands| CMD
  CONTENT[Content System] --> ST
  CONTENT --> UI
```

| Слой | Отговорност | Не прави |
|---|---|---|
| **UI / Modes / Apps** | Рендер, input, локални визуални състояния | Не пише в store; не проверява пароли/отговори локално |
| **Game State** | State, команди, факти, processor, selectors | Не знае за React, GSAP или DOM |
| **Discovery System** | Резолвира URL-и, оценява `Gate` опити, управлява `reveal*` ефекти | Не рендира; не реагира на reading факти |
| **Investigation & Resolution** | Проверява подаденото заключение (`CaseSolution`), пази дъската | Не подсказва и не авто-решава връзки |
| **Scene System** | Изпълнява intro/outro/cutscene стъпка по стъпка | Не управлява цели, нотификации или отключване по „прочетено“ |
| **Content System** | Схеми, зареждане, рендериране на съдържание и медия | Не пази game progress |
| **Persistence** | Запис/възстановяване, миграции | Не решава gameplay |
| **Case Distribution (M6)** | Download, validate, install | Не пуска произволен код |

Правило: **UI-ът dispatch-ва команди; processor-ът (с domain правила) решава; store-ът пази; Event Bus-ът само съобщава.** Никакви `if (caseId === ...)` или пароли в UI компоненти.

---

## 5. Структура на проекта

```text
/
├── REWORK.md
├── docs/
│   └── ARCHITECTURE.md
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── cases/                       # ЕДИНСТВЕН източник на авторски случаи
│   └── perfect-neighbor/
│       ├── case.json
│       ├── documents/
│       ├── characters/
│       ├── emails/
│       ├── web/
│       ├── media/               # изображения + аудио (.mp3/.ogg) + субтитри (.vtt)
│       ├── story/               # само сцени (intro/outro/cutscene)
│       ├── gates/               # логин и ПИН бариери
│       └── solution/            # заключение и валидация
├── scripts/
│   ├── case-validate.ts         # Zod + broken refs + v2 reachability/inert checks
│   └── case-pack.ts             # генерира demo пакет
└── src/
    ├── main.tsx
    ├── app/                     # bootstrap, providers, error boundary, mode router
    ├── modes/
    │   ├── boot/                # M1
    │   ├── menu/                # M1
    │   ├── hub/                 # M6
    │   └── desk/                # M1
    ├── phone/
    │   ├── shell/               # M1 (без story notifications)
    │   ├── lock/                # M1 (само час, дата, отключване)
    │   ├── home/                # M1 (без lock/unread badges)
    │   ├── navigation/          # M1 (един history owner)
    │   └── apps/
    │       ├── email/           # M2 (без unread точки)
    │       ├── browser/         # M2 → M3 rework (адресна лента, отметки, page/404)
    │       ├── gallery/         # M2
    │       ├── files/           # M2 (без unread точки)
    │       ├── contacts/        # M2
    │       └── settings/        # M1/M2
    ├── desk/
    │   ├── scene/               # M1
    │   ├── case-file/           # M2
    │   ├── case-report/         # M4: форма за крайно заключение
    │   └── evidence-board/      # M4: опционално свободно работно поле
    ├── domain/
    │   ├── game/                # M0/M1: state, commands, facts, processor
    │   ├── content/             # M0/M2/M3: schemas, loaders, audio/gate/solution
    │   ├── discovery/           # M3: URL resolver, gates, hidden reveal
    │   ├── story/               # M3: олекотен Scene Interpreter/Presenter (intro/outro)
    │   ├── investigation/       # M4: solution evaluation + freeform board
    │   ├── persistence/         # M5: saves, migrations, storage
    │   └── cases/               # M6: registry, download, install
    ├── renderers/
    │   ├── markdown/            # M2: markdown + directives → React
    │   ├── paper/               # M2: „физически“ документ
    │   ├── web/                 # M2/M3: фалшив сайт + gate интеграция + 404
    │   ├── audio/               # M3: минимален AudioPlayer + WebVTT субтитри
    │   └── gate/                # M3: диегетична логин / ПИН форма
    ├── ui/                      # споделени UI примитиви
    ├── lib/                     # ids, hash, assert, clock, event log, versions
    └── styles/                  # tokens, globals, themes
```

### Правила за структурата

- **`cases/` е единственият източник на авторски файлове.** Няма ръчно поддържан `public/demo-case/`.
- **Demo пакетът е build артефакт:** `npm run case:pack` генерира `public/cases/<id>/` в **gitignored** папка.
- **Не създаваме празни папки и `index.ts` файлове „за после“.** Всеки модул се създава в milestone-а, в който започва реалната му употреба.

---

## 6. Game State и Command Pipeline

### 6.1. Правила

1. **Zustand е единственият източник на истина.** Никой друг слой не пази game state.
2. **Всички промени минават през команда.** Store setters не се експортват към UI; единствено `CommandProcessor` ги прилага.
3. **Event Bus носи само факти.** Синхронен, ефимерен, без replay от bus-а.
4. **Абонатите на факти не пишат state.** Те могат само да enqueue-ват команди (ефекти).
5. **Командите са сериализуеми.** Без функции в payload.
6. **Детерминизъм.** Handler-ите не викат `Date.now()` или `Math.random()`; clock-ът идва от контекст. Правилата се оценяват в стабилен ред (`priority`, после `id`).
7. **Идемпотентност.** Ефектите поддържат `appliedEffects`; повторното им прилагане е no-op.
8. **Защита от безкраен цикъл.** Processor-ът има лимит на стъпки на dispatch (`MAX_DISPATCH_STEPS`); при превишаване → явна грешка.
9. **Inert Reading Invariant (ново по `REWORK.md`).** Наблюдателните факти (`DOCUMENT_READ`, `EMAIL_READ`, `URL_OPENED`, `AUDIO_PLAYED`) **не могат** да бъдат условие (`on` / `when`) в правила, gates или тригери. Те служат само за save/restore (напр. последно отворен URL) и debug лог. Това се проверява автоматично в `case:validate`.

### 6.2. Pipeline

```mermaid
flowchart LR
  UI[UI / Apps / Desk] -->|dispatch command| Q[Command Queue]
  Q --> P[Command Processor]
  P -->|validate + apply| S[(Zustand State)]
  P -->|commit| F[Facts / Event Bus]
  F --> R1[Discovery / Gate Rules]
  F --> R2[Scene Rules]
  F --> R3[Solution Rules]
  F --> AU[Autosave]
  F --> LOG[Debug Log]
  R1 -->|effect commands| Q
  R2 -->|effect commands| Q
  R3 -->|effect commands| Q
```

Пример на Discovery поток (без цели, известия и reading тригери):

```text
UI: dispatch(OPEN_URL { url: "https://records.bellcounty.example/incident/4b/admin" })
  → state: browser.visitedUrls += normalized url
  → fact: URL_OPENED { url, pageId: "web-records-admin" }
  → system: BOOKMARK_URL за откритата страница и нейните връзки
  → state: browser.bookmarks += само вече открити адреси
  → UI: страницата има gateId="gate-records-admin" и не е в gates.solved → показва LoginGate

UI: dispatch(SUBMIT_GATE { gateId: "gate-records-admin", username: "wade", secret: "0602-4B" })
  → Discovery validator проверява credentials срещу заредения Gate модел
  → при успех: state.gates.solved += "gate-records-admin"
  → fact: GATE_SOLVED { gateId: "gate-records-admin" }
  → Gate onSuccess effect: revealDocument("doc-hidden-dispatch-log")
  → command: REVEAL_DOCUMENT { documentId: "doc-hidden-dispatch-log" }
  → state: revealed.documents += "doc-hidden-dispatch-log"
  → fact: DOCUMENT_REVEALED { documentId: "doc-hidden-dispatch-log" }
  → UI: страницата показва защитеното съдържание и скрития документ (без toast)
```

### 6.3. Store-ове (4)

| Store | Персистентен? | Съдържа |
|---|---|---|
| `useGameStore` | Да (чрез save) | `caseId`, `reading` (inert), `browser` (`visitedUrls`, `bookmarks`, `currentUrl`), `gates` (`solved`, `attempts` без пароли), `revealed` (`documents`, `threads`), `solution` (`attempts`, `solved`), `investigation` (`evidenceIds`, `pinned`, `connections`), `story` (`flags`, `completedScenes`, `scene`), `appliedEffects`, `commandSeq` |
| `useSessionStore` | Не (само snapshot в save) | текущ режим, phone transition state (посока, scroll), временен локален error message за форма |
| `useLibraryStore` | Да (мета) | инсталирани случаи, registry cache, активен случай |
| `useSettingsStore` | Да | звук, субтитри по подразбиране, reduced motion, език, registry URL |

> Премахнати от `useGameStore`: `objectives`, `phone.unlockedApps`, `phone.unlockedUrls`, `phone.notificationsRead`, `investigation.deductions`, както и `notifications` queue за toasts/lock screen.

### 6.4. Команди, факти и ефекти v2

```ts
export type GameCommandPayload =
  // player intents (наблюдателни — inert)
  | { type: 'START_CASE'; caseId: string }
  | { type: 'READ_DOCUMENT'; documentId: string }
  | { type: 'OPEN_EMAIL'; threadId: string; messageId: string }
  | { type: 'OPEN_URL'; url: string }
  | { type: 'PLAY_AUDIO'; audioId: string }
  | { type: 'RECORD_APP_OPEN'; appId: string }
  // player intents (активни проверки и свободна дъска)
  | { type: 'SUBMIT_GATE'; gateId: string; username?: string; secret: string }
  | { type: 'SUBMIT_SOLUTION'; solutionId: string; answers: Record<string, string> }
  | { type: 'PIN_EVIDENCE'; evidenceId: string; x: number; y: number }
  | { type: 'CONNECT_EVIDENCE'; from: string; to: string; relationId?: string }
  | { type: 'REMOVE_CONNECTION'; connectionId: string }
  // scene / presentation (intro, outro, cutscene)
  | { type: 'START_SCENE'; sceneId: string }
  | { type: 'ADVANCE_SCENE' }
  | { type: 'SKIP_SCENE' }
  | { type: 'CHOOSE_OPTION'; choiceId: string }
  // system effects
  | { type: 'REVEAL_DOCUMENT'; documentId: string }
  | { type: 'REVEAL_THREAD'; threadId: string }
  | { type: 'ADD_EMAIL'; threadId: string }
  | { type: 'ADD_EVIDENCE'; evidenceId: string; origin?: string }
  | { type: 'SET_FLAG'; flag: string; value?: unknown }

export type GameFact =
  | { type: 'CASE_STARTED'; caseId: string }
  | { type: 'DOCUMENT_READ'; documentId: string }
  | { type: 'EMAIL_READ'; threadId: string; messageId: string }
  | { type: 'URL_OPENED'; url: string; pageId?: string }
  | { type: 'AUDIO_PLAYED'; audioId: string }
  | { type: 'APP_OPENED'; appId: string }
  | { type: 'GATE_SOLVED'; gateId: string }
  | { type: 'GATE_REJECTED'; gateId: string }
  | { type: 'SOLUTION_ACCEPTED'; solutionId: string }
  | { type: 'SOLUTION_REJECTED'; solutionId: string }
  | { type: 'EVIDENCE_ADDED'; evidenceId: string }
  | { type: 'EVIDENCE_PINNED'; evidenceId: string }
  | { type: 'CONNECTION_ADDED'; connectionId: string; from: string; to: string }
  | { type: 'CONNECTION_REMOVED'; connectionId: string }
  | { type: 'DOCUMENT_REVEALED'; documentId: string }
  | { type: 'THREAD_REVEALED'; threadId: string }
  | { type: 'EMAIL_ADDED'; threadId: string }
  | { type: 'SCENE_STARTED'; sceneId: string }
  | { type: 'SCENE_ADVANCED'; sceneId: string; cursor: number }
  | { type: 'SCENE_SKIPPED'; sceneId: string }
  | { type: 'CHOICE_MADE'; sceneId: string; choiceId: string }
  | { type: 'SCENE_FINISHED'; sceneId: string }
  | { type: 'FLAG_SET'; flag: string; value?: unknown }

export type Effect =
  | { type: 'revealDocument'; documentId: string }
  | { type: 'revealThread'; threadId: string }
  | { type: 'addEmail'; threadId: string }
  | { type: 'addEvidence'; evidenceId: string }
  | { type: 'setFlag'; flag: string; value?: unknown }
  | { type: 'startScene'; sceneId: string }
  | { type: 'openApp'; appId: string; route?: string }   // navigation intent
  | { type: 'navigate'; to: string }                      // navigation intent
```

- **Навигацията не е game команда.** `openApp` и `navigate` се изпълняват от `NavigationController` чрез React Router.
- **Паролите не влизат в persist-натия state и event log.** `SUBMIT_GATE.secret` се проверява синхронно при обработка на командата и се изчиства преди запис в log/save (в `gates.attempts` се пазят само `gateId`, `username`, `at`, `ok`).

### 6.5. Единна терминология: команда → факт → ефект

| Домейн | Команда (императив) | Факт (минало) | Ефект (декларативен) |
|---|---|---|---|
| Стартиране | `START_CASE` | `CASE_STARTED` | — |
| Документ (прочитане, inert) | `READ_DOCUMENT` | `DOCUMENT_READ` | — |
| Документ (разкриване) | `REVEAL_DOCUMENT` | `DOCUMENT_REVEALED` | `revealDocument` |
| Имейл (прочитане, inert) | `OPEN_EMAIL` | `EMAIL_READ` | — |
| Имейл (разкриване на скрит) | `REVEAL_THREAD` | `THREAD_REVEALED` | `revealThread` |
| Имейл (получаване) | `ADD_EMAIL` | `EMAIL_ADDED` | `addEmail` |
| Браузър URL (inert) | `OPEN_URL` | `URL_OPENED` | — |
| Аудио (inert) | `PLAY_AUDIO` | `AUDIO_PLAYED` | — |
| Бариера (логин/ПИН) | `SUBMIT_GATE` | `GATE_SOLVED` / `GATE_REJECTED` | — |
| Заключение по случая | `SUBMIT_SOLUTION` | `SOLUTION_ACCEPTED` / `SOLUTION_REJECTED` | — |
| Улика | `ADD_EVIDENCE` | `EVIDENCE_ADDED` | `addEvidence` |
| Улика (pin) | `PIN_EVIDENCE` | `EVIDENCE_PINNED` | — |
| Връзка | `CONNECT_EVIDENCE` | `CONNECTION_ADDED` | — |
| Връзка | `REMOVE_CONNECTION` | `CONNECTION_REMOVED` | — |
| Флаг | `SET_FLAG` | `FLAG_SET` | `setFlag` |
| Сцена | `START_SCENE` | `SCENE_STARTED` | `startScene` |
| Сцена | `ADVANCE_SCENE` | `SCENE_ADVANCED` | — |
| Сцена | `SKIP_SCENE` | `SCENE_SKIPPED` | — |
| Сцена | `CHOOSE_OPTION` | `CHOICE_MADE` | — |
| Сцена | — (internal) | `SCENE_FINISHED` | — |
| App | `RECORD_APP_OPEN` | `APP_OPENED` | — |
| Навигация | — | — | `openApp` / `navigate`\* |

\* `openApp` / `navigate` са navigation intents, не state команди.

Правила (валидирани от guard test в `terminology.test.ts`):

1. **Команда = `VERB_NOUN`** в императив. **Факт = `NOUN_PAST_PARTICIPLE`**.
2. **`UNLOCK_*` не се използва никъде** — нито за улики, нито за приложения, нито за URL-и. Скритото съдържание се `REVEAL_*` чрез gate или сцена, а URL-ите се откриват свободно.
3. **Всяка state-changing команда има дефиниран факт** (или двойка outcome факти при валидационните команди `SUBMIT_GATE` и `SUBMIT_SOLUTION`).
4. **Всеки не-навигационен `Effect` сочи 1:1 към съществуваща команда.**
5. **`DOCUMENT_READ`, `EMAIL_READ`, `URL_OPENED`, `AUDIO_PLAYED` са inert** — никое правило в играта не може да реагира на тях.

---

## 7. Phone OS слой

### 7.1. Компоненти

- **DeviceShell** — фиксиран aspect ratio (≈ 9:19.5), рамка, notch, home indicator. На мобилно е fullscreen; на десктоп е центриран обект.
- **StatusBar** — час, батерия, сигнал (диегетични стойности от случая/устройството).
- **LockScreen** — **само час, дата и swipe/tap за отключване**. Без списък с известия и без notification badges.
- **HomeScreen** — grid от икони. **Всички налични приложения са достъпни от началото** — без lock иконки и без unread/notification badge-и.
- **PhoneNavigation** — стекова навигация върху React Router без собствен history стек.

> **NotificationCenter и StoryToasts отпадат.** Телефонът не прекъсва играча с известия и не го насочва към конкретни приложения.

### 7.2. Кой управлява browser history

**Един собственик: React Router.** Всички правила от v0.4 се запазват:

1. Всички навигации минават през `navigate()` на React Router.
2. URL схема:
   - `/case/:caseId/desk`
   - `/case/:caseId/board` (опционална дъска)
   - `/case/:caseId/phone/home`
   - `/case/:caseId/phone/:appId/*`
3. **Back = browser back.** Няма custom `popstate` handler.
4. При влизане в случай има един history entry за `desk`; всяка потребителска навигация добавя по един entry.
5. `PhoneNavigation` пази само ефимерни преходи (посока, scroll позиция).
6. **Scene overlay** не е route; Back по време на сцена показва „Skip?“ потвърждение.
7. Вътрешни преходи (напр. клик върху валиден линк в имейл или документ към уеб страница) използват React Router, а при липсваща страница водят към диегетичния 404 екран на браузъра.
8. `RECORD_APP_OPEN` остава само за телеметрия/debug (не може да отключва цели или съдържание).

### 7.3. App registry

```ts
type PhoneApp = {
  id: string
  name: string
  icon: PhoneAppIconName
  component: React.LazyExoticComponent<React.ComponentType>
  defaultRoute: string
}
```

- Премахват се `initiallyUnlocked` и `badge?: () => number`.

### 7.4. MVP apps

| App | MVP поведение (Discovery-First) | По-късно |
|---|---|---|
| **Email** | Inbox само на не-скритите (и reveal-натите) нишки, thread view, прикачени документи/аудио, линкове; **без unread точки** | reply, drafts, търсене |
| **Browser** | **Адресна лента + отметки** на началните сайтове и вече откритите връзки + page renderer + gate login екран + диегетичен 404; **без неоткрити адреси** | табове, локална сесийна история (само back/forward) |
| **Gallery** | Снимки с `placement: 'phone' \| 'both'` (и reveal-нати), zoom; скрити снимки не се листват предварително | метаданни / EXIF следи |
| **Files** | Документи и аудио клипове с `placement: 'phone' \| 'both'` (и reveal-нати), опционален `PasscodeGate` за заключени файлове; **без unread точки** | папки, търсене |
| **Contacts** | Профили на герои (read-only) | обаждания, SMS |
| **Settings** | Минимално (затваряне на случая, субтитри по подразбиране, достъпност, изтриване на save) | език |
| **Messages** | — | чат симулация / SMS логове |

---

## 8. Desk / физически слой

- **DeskScene** — статична композиция с hotspot-ове (без phone notification badge).
- **CaseFile** — папката на случая с физическите документи (`placement: 'desk' | 'both'` и reveal-натите). Тя е отправната точка, не списък с мисии.
- **CaseReport (`case-report`)** — формулярът „Заключение по случая“ на бюрото / в папката, чрез който играчът подава финалния си отговор (§11.2).
- **EvidenceBoard** (M4, опционален) — коркова дъска за свободно подреждане на бележки/улики с конци за играчи, които не искат да пишат на хартия. Системата **не проверява** и не оценява връзките на дъската.
- **Phone object** — телефонът лежи на бюрото; клик → phone mode.
- **Без Notebook с цели.**

### „Физически“ vs „дигитални“ vs „скрити“ документи

Един `Document` модел с четири нива на видимост (`placement`):

- `'desk'` → хартиен стил в папката на бюрото;
- `'phone'` → дигитален стил в `Files` / `Gallery`;
- `'both'` → наличен и на двете места;
- `'hidden'` → **не се показва в нито един списък** при старт. Достъпен е само чрез директен линк/прикачен файл, след успешен `Gate` (`revealDocument`) или от скрита уеб страница.

---

## 9. Domain модели (съдържание)

Всички ID-та са стабилни, lowercase, kebab-case. Всичко се валидира със Zod.

```ts
type AssetRef = {
  path: string               // относителен път в case пакета
  alt?: string
  width?: number
  height?: number
}
```

### 9.1. Document

```ts
type Document = {
  id: string
  type: 'memo' | 'report' | 'email-print' | 'article' | 'transcript' | 'photo' | 'note' | 'webpage' | 'audio'
  title: string
  authorId?: string
  date?: string              // ISO
  placement: 'desk' | 'phone' | 'both' | 'hidden'
  gateId?: string            // по избор: напр. ПИН/парола за заключен файл
  coverAsset?: AssetRef
  audioId?: string           // при type: 'audio' или прикачен запис
  body: string               // Markdown + custom directives
  attachments?: string[]     // document IDs
  tags?: string[]
  meta?: Record<string, unknown>
}
```

Markdown директиви (рендират се от наши компоненти, не са HTML):

```md
:::evidence{id="ev-phone-log" title="Обаждания от 2 юни"}
Извадка от журнала на обажданията...
:::

:::figure{src="media/photo-01.webp" caption="Мястото на инцидента"}
:::

:::audio{id="call-217" caption="Запис от диспечера, 21:01"}
:::

:::gate{id="gate-records-admin"}
:::
```

> Забележка: `:::redact{until="flag:..."}` остава поддържана за диегетично разкриване чрез gate flag (никога чрез `documentRead`).

### 9.2. AudioClip (ново в v2.0)

```ts
type AudioClip = {
  id: string
  title: string
  src: string                // относителен път в media/ (.mp3 / .ogg)
  captionsSrc: string        // задължителен WebVTT (.vtt) за достъпност
  durationSec?: number
  transcript?: string        // Markdown по избор; НЕ се показва автоматично
}
```

Архитектурни правила за аудиото (отговаря на отворения въпрос в `REWORK.md`):

1. **Формат:** `.mp3` или `.ogg` в `media/` + задължителен `.vtt` файл за достъпност.
2. **Плеър:** минималистичен (`AudioPlayer` в `src/renderers/audio/`) — play/pause, timeline scrub, текущо време / продължителност и бутон „Субтитри“. Без плейлист и без подсказващи маркери „Изслушано“.
3. **Съдържание на субтитрите:** показват се само при включен toggle „Субтитри“ (или системна настройка за достъпност). `transcript` остава скрит зад изрично действие за достъпност, за да не обезсмисля слушането.
4. **Не променя прогреса:** пускането на аудио може да запише `PLAY_AUDIO` → `AUDIO_PLAYED` единствено в debug лога, но не отключва нищо.

### 9.3. Gate — Логин и ПИН бариери (ново в v2.0)

Отговаря на отворения въпрос в `REWORK.md`: *„Дали логин екраните са страници от съдържанието с проверка на парола, или отделен механизъм?“*

**Решение:** Отделен декларативен механизъм **`Gate`**, който се прикачва към `WebPage` (чрез `gateId`), към `Document` (заключен файл) или вътре в Markdown (чрез `:::gate{id="..."}`).

```ts
type Gate = {
  id: string
  kind: 'credentials' | 'passcode' // логин (име+парола) или само код/ПИН
  username?: string                // задължително при kind: 'credentials'
  secret: string                   // очаквана парола или код
  caseSensitive?: boolean          // default: true за парола, false за username
  title?: string
  prompt?: string                  // диегетичен надпис на формата (без подсказка)
  failureMessage?: string          // default: „Невалидни данни за достъп.“
  successPageId?: string           // опционално пренасочване след успех
  onSuccess?: Effect[]             // напр. revealDocument, revealThread, setFlag
}
```

Защо отделен `Gate` вместо логика в самата страница:

1. Позволява един и същ механизъм да обслужва фалшив уеб логин (`/admin`), защитен документ/архив в `Files` или диегетичен ПИН.
2. Валидацията минава през `SUBMIT_GATE` в `CommandProcessor` (никога директно в React компонент), генерира `GATE_SOLVED` / `GATE_REJECTED` и се пази детерминистично в `SaveGame.gates.solved`.
3. **Модел на заплахата:** Паролата стои в case пакета, защото това е single-player офлайн пъзел (играчът я разгадава от документите). Това е диегетична игрова механика, не криптографска защита.

### 9.4. WebPage

```ts
type WebPage = {
  id: string
  url: string                // каноничен адрес, напр. https://records.bellcounty.example/incident/4b
  aliases?: string[]         // алтернативни адреси / пътища
  title: string
  site: { name: string; theme?: string }
  gateId?: string            // ако е зададен, body се скрива зад LoginGate до GATE_SOLVED
  body: string               // Markdown + directives
  links?: { label: string; url: string }[]
  notFoundMessage?: string   // опционален диегетичен текст
}
```

- Премахва се `unlockedByDefault`. Всички страници в браузъра са достъпни единствено чрез въвеждане на точния URL (или клик на вътрешен линк от вече отворена страница/имейл), като защитените показват своя `Gate`.

### 9.5. Email

```ts
type EmailMessage = {
  id: string
  from: string
  to: string[]
  subject: string
  date: string
  body: string
  attachments?: string[]     // document IDs (вкл. hidden документи или аудио)
  links?: { label: string; url: string }[]
}

type EmailThread = {
  id: string
  participants: string[]
  subject: string
  messages: EmailMessage[]
  hidden?: boolean           // не се вижда в inbox до revealThread
}
```

- Премахва се `unlockCondition` (особено условия по прочетено). Скритите нишки се появяват само чрез `revealThread` от `Gate` или сцена.

### 9.6. Character

```ts
type Character = {
  id: string
  name: string
  role: string
  age?: number
  portrait?: AssetRef
  bio: string                // Markdown
  contacts?: { phone?: string; email?: string; address?: string }
  tags?: string[]
}
```

- Премахва се story-driven полето `secrets`. Всички разкрития за героите живеят в документи, имейли, аудиозаписи и страници.

### 9.7. CaseManifest v2

```ts
type CaseManifest = {
  manifestSchemaVersion: 1
  contentSchemaVersion: 2    // вдигната за Discovery модела (AudioClip, Gate, CaseSolution, без objectives)
  id: string
  title: string
  version: string
  engine: string
  description: string
  authors: string[]
  defaultLocale: string
  locales: string[]
  cover?: AssetRef
  entry: {
    deskId: string
    introSceneId?: string    // по избор; само атмосфера/контекст
    outroSceneId?: string    // по избор; епилог при прието заключение
    startUrl?: string        // опционална начална адресна стойност в браузъра
  }
  solutionId: string         // каноничното заключение за случая
  bundle?: {
    file: string
    sha256: string
    bytes: number
  }
}
```

### 9.8. CaseSolution (край на случая)

Отговаря на отворения въпрос в `REWORK.md`: *„Как играчът разбира, че е стигнал до края на случая?“*

```ts
type SolutionQuestion = {
  id: string
  prompt: string             // напр. „Кой е подал втория сигнал в 21:01?“
  kind: 'character' | 'document' | 'choice' | 'text'
  options?: string[]         // IDs или текстови опции при choice
  accepted: string[]         // нормализирани приемливи отговори (trim/lowercase за text)
}

type CaseSolution = {
  id: string
  title: string
  description?: string       // диегетичен увод на формуляра
  questions: SolutionQuestion[]
  outroSceneId?: string
  wrongAnswerMessage?: string // неутрално съобщение без подсказка кой отговор е грешен
}
```

- **Как работи:** Играчът може да отвори формата „Заключение по случая“ на бюрото по всяко време. Само когато **всички** въпроси съвпадат с `accepted`, `SUBMIT_SOLUTION` излъчва `SOLUTION_ACCEPTED` → пуска се `outroSceneId` (ако има) и случаят приключва. При грешка се показва единно неутрално съобщение (без „2 от 3 верни“), което предотвратява налучкването въпрос по въпрос.

---

## 10. Discovery и Scene System (заменя старата Story System)

### 10.1. Discovery System (`src/domain/discovery/`)

Отговаря на скритите слоеве без UI насочване:

1. **URL нормализация и резолвиране:**
   - Адресната лента на браузъра нормализира въведения адрес (`trim`, lowercase на протокол/host, премахване на излишен trailing slash, добавяне на `https://` при липса на схема).
   - Търси точно съвпадение по `page.url` или `page.aliases`.
   - При съвпадение: ако страницата има `gateId` и не е в `gates.solved` → показва `Gate` формата; иначе рендира `WebPage`.
   - При липса на съвпадение: показва **диегетична 404 страница**, която не разкрива дали домейнът или пътят са „почти верни“.
   - **Без автодопълване, предложения или история от налични страници.**
2. **Скрити пътища (пример от `REWORK.md`):**
   - В документ се споменава адрес (без да е в браузъра).
   - В аудио запис се чува, че административният вход е на `<адрес>/admin`.
   - На `<адрес>/admin` има `WebPage` с `gateId`.
   - Играчът събира име и парола от други два документа и отключва достъпа.
3. **Seed на видимото съдържание при `START_CASE`:**
   - В папката на бюрото: документи с `placement: 'desk' | 'both'`.
   - В телефона (`Files`/`Gallery`): документи с `placement: 'phone' | 'both'`.
   - В `Email`: нишки без `hidden: true`.
   - В `Browser`: празна начална страница с адресна лента (освен ако случаят не задава неутрален `startUrl`, напр. локална търсачка/портал).

### 10.2. Проектиране на пъзели и дълбочина за MVP

Отговаря на отворения въпрос в `REWORK.md`: *„Колко слоя скрити връзки и колко документа са разумни за MVP?“*

- **Оптимален обхват за MVP (демо случай):** **2–3 слоя дълбочина** и **8–12 артефакта**:
  - **Слой 0 (стартов пакет):** 3–4 документа на бюрото + 1–2 имейла + 1–2 базови файла/снимки.
  - **Слой 1 (първо извличане):** частичен адрес или име на публичен архив в документ → играчът го сглобява и въвежда в браузъра.
  - **Слой 2 (комбинация от източници):** аудио запис разкрива под-пътя (`/admin`) и контекста; два отделни документа дават елементите на потребителското име и паролата/изчислението.
  - **Слой 3 (разкритие и решение):** успешният логин разкрива скрития вътрешен запис/документ → противоречието става очевидно → играчът попълва `CaseSolution`.
- **Правило за честност:** всяка парола и скрит под-път трябва да има ясна логическа следа в материалите (без гадаене на случайни низове).

### 10.3. Scene System (`src/domain/story/`)

Старата Story System се свива до чист **Scene System** за `intro`, `outro` и `cutscene`:

- **Запазват се трите отговорности от v0.4:**
  - **Scene Interpreter** (чист модул, без React/GSAP/DOM) — cursor, steps, remaining effects при skip;
  - **Scene Presenter** (`StoryOverlay`) — рендира `say`, `show`, `wait`, `setFlag`, `effect`, `choice`;
  - **Animation Controller** (`useSceneAnimation`) — GSAP timelines с `prefers-reduced-motion` fallback.
- **Премахват се:** `Objective`, `ObjectiveTracker`, `StoryToasts`, `notify` ефекти и `Trigger` правила, слушащи за `DOCUMENT_READ`/`EMAIL_READ`/`PAGE_VISITED`.
- **Интро поведение:** ако `manifest.entry.introSceneId` е зададен, пуска се като overlay при старт; след последната стъпка (или при Skip, който прилага оставащите `setFlag` / `reveal*` ефекти) играта преминава директно към `desk` **без стартови цели и без нотификации**.

---

## 11. Investigation System и край на случая

### 11.1. Какво отпада от v0.4

- Отпадат автоматичните `Deduction` правила, които изскачат при свързване на улики.
- Отпадат `ObjectiveTracker` и вътрешните `objectives` („Дали целите остават само вътрешна логика?“ → **Не.** Прогресът се измерва само чрез решени `gates`, `revealed` съдържание и `CaseSolution`).

### 11.2. Какво остава и се добавя (M4)

1. **Заключение по случая (`CaseReport` / `CaseSolution`):**
   - Единствената формална проверка в случая.
   - Без точки за напредък, без подсказка кой въпрос е сгрешен.
   - При `SOLUTION_ACCEPTED` → пуска `outroSceneId` (ако има) и маркира случая като завършен.
2. **Опционална свободна дъска (`EvidenceBoard`):**
   - Остава незадължителен инструмент за играчи, които искат визуално да си закачат картички и конци на бюрото (алтернатива на лист хартия).
   - Грешните или непълните връзки не се оценяват и не блокират нищо.

---

## 12. Case Distribution (M6)

Модулът се създава едва при външни случаи; дотогава демо случаят се зарежда локално през Content System.

### 12.1. Модел на разпространение

- Всеки случай е **пакет**: `case.json` + `documents/` + `emails/` + `web/` + `characters/` + `media/` + `story/` + `gates/` + `solution/`, архивиран като `case.zip`.
- **Registry** файл `index.json` изброява случаите и версиите, сервиран през **jsDelivr** (пиннат `@<commit>`) с fallback към `raw.githubusercontent.com`.

### 12.2. Registry формат

```json
{
  "registrySchemaVersion": 1,
  "cases": [
    {
      "id": "perfect-neighbor",
      "title": "Перфектната съседка",
      "version": "0.4.0",
      "engine": ">=0.1.0 <1.0.0",
      "manifestSchemaVersion": 1,
      "contentSchemaVersion": 2,
      "description": "Разследване на смъртта на А. Дж. Колман.",
      "cover": "https://cdn.jsdelivr.net/gh/org/cases@<commit>/perfect-neighbor/cover.webp",
      "bundle": {
        "url": "https://cdn.jsdelivr.net/gh/org/cases@<commit>/perfect-neighbor/case.zip",
        "sha256": "…",
        "bytes": 1234567
      }
    }
  ]
}
```

### 12.3. Pipeline (инсталация)

```mermaid
sequenceDiagram
  participant UI as Case Hub
  participant L as Case Loader
  participant Net as jsDelivr / GitHub
  participant V as Zod + SemVer
  participant DB as IndexedDB / Cache
  UI->>L: install(caseEntry)
  L->>Net: GET case.zip
  Net-->>L: bytes
  L->>L: SHA-256 + размер
  L->>L: ZIP защити (брой, размер, пътища)
  L->>L: unzip (fflate)
  L->>V: validate case.json + content (v2)
  V-->>L: ok / errors
  L->>L: version checks (12.6)
  L->>DB: атомарен запис на case + assets
  L->>L: migrations (ако е update)
  L-->>UI: installed -> play intro (if configured)
```

### 12.4. Правила

- **Никакъв отдалечен JS.** Пакетът съдържа само JSON/Markdown/медия (изображения + MP3/OGG + WebVTT).
- Всички файлове се валидират с Zod; непознати полета се отхвърлят.
- `sha256`, `bytes`, `engine` range, `manifestSchemaVersion` и `contentSchemaVersion` се проверяват преди инсталация.
- Инсталацията е **атомарна**; ъпдейтът пази save-а при съвместими схеми.

### 12.5. Offline

- След инсталация текстовете са в IndexedDB, медията (вкл. аудио и `.vtt`) в Cache Storage.
- Пълният офлайн (app shell) идва с Service Worker в M7.

### 12.6. Версиониране и съвместимост (общ договор)

Запазва се пълният 7-версионен договор от v0.4, като `contentSchemaVersion` се вдига на **2** заради новите Discovery модели (`AudioClip`, `Gate`, `CaseSolution`, `placement: 'hidden'`) и премахването на `objectives`/`notifications`:

| Поле | Къде живее | Какво описва | Кой го вдига |
|---|---|---|---|
| `registrySchemaVersion` | `index.json` | Формат на registry файла | Engine |
| `manifestSchemaVersion` | `case.json` + registry | Формат на `case.json` | Engine |
| `contentSchemaVersion` | `case.json` + registry + save | Формат на content entity схемите | Engine |
| `engine` (semver range) | `case.json` + registry | Поддържани engine версии | Автор на случая |
| `version` (case semver) | `case.json` + registry | Версия на съдържанието | Автор на случая |
| `saveSchemaVersion` | `SaveGame` | Формат на save файла | Engine |
| `engineVersion` | `SaveGame` | Кой engine е писал save-а | Engine |

#### Engine константи

```ts
const ENGINE_VERSION = '0.2.0'
const SUPPORTED_REGISTRY_SCHEMAS = [1]
const SUPPORTED_MANIFEST_SCHEMAS = [1]
const SUPPORTED_CONTENT_SCHEMAS = [2]   // при нужда v1 се адаптира през adapters.ts
const CURRENT_SAVE_SCHEMA = 2
```

#### Правила за съвместимост и миграции

- Registry entry и `case.json` трябва да съвпадат по `manifestSchemaVersion` и `contentSchemaVersion`.
- `domain/persistence/migrations.ts` притежава веригата за `saveSchemaVersion`; `domain/content/adapters.ts` притежава read-time нормализацията за `contentSchemaVersion`.
- Case пакетите никога не носят миграционен код.
- Липсваща миграция или счупена референция при update → ясен диалог, **никога** тих reset.

---

## 13. Persistence и версии

### 13.1. IndexedDB & Cache Storage

Запазват се 5-те IndexedDB store-а (`cases`, `caseFiles`, `saves`, `settings`, `registryCache`) и `Cache Storage` (`case-assets-v1` за изображения, аудио и `.vtt` файлове).

### 13.2. SaveGame v2

```ts
type SaveGame = {
  saveSchemaVersion: 2
  engineVersion: string
  contentSchemaVersion: 2
  caseId: string
  caseVersion: string
  createdAt: string
  updatedAt: string

  // Inert телеметрия / вътрешен контекст (не се показва като unread, не отключва прогрес)
  reading: {
    documents: string[]
    emails: string[]
    audio: string[]
  }

  browser: {
    visitedUrls: string[]
    bookmarks: { url: string; label: string; siteName?: string }[]
    currentUrl?: string
  }

  gates: {
    solved: string[]
    attempts: { gateId: string; username?: string; at: string; ok: boolean }[] // БЕЗ пароли!
  }

  revealed: {
    documents: string[]
    threads: string[]
  }

  solution: {
    solved: boolean
    attempts: { solutionId: string; at: string; accepted: boolean }[]
  }

  investigation: {
    evidenceIds: string[]
    pinned: { evidenceId: string; x: number; y: number }[]
    connections: Connection[]
  }

  story: {
    flags: Record<string, unknown>
    completedScenes: string[]
    scene?: {
      sceneId: string
      cursor: number
      waitingFor?: 'advance' | 'choice'
      choiceId?: string
    }
  }

  mailbox: {
    receivedThreads: string[]
  }

  navigation: {
    mode: 'desk' | 'phone' | 'board'
    phoneAppId?: string
    phoneRoute?: string
  }

  appliedEffects: string[]
  commandSeq: number
}
```

> **Критично правило:** Паролите/секретите, въведени в `SUBMIT_GATE`, **никога** не се записват в `SaveGame` или в debug лога.

### 13.3. Autosave, миграции и replay защита

- Autosave след персистентна команда (debounce ~800ms) + `visibilitychange` (hidden) + `pagehide`; навигационните промени също се записват.
- При load: state се хидрира преди включване на правила; не се emit-ват повторни факти; `appliedEffects` пази идемпотентност на еднократните ефекти; `completedScenes` предотвратява повторно пускане на intro; текуща сцена се възстановява от `story.scene.cursor`.
- Счупен, по-нов или немигрируем save показва явен екран с опции за повторен опит или изтриване. Никога не се прави тих reset.
- `src/domain/persistence/` притежава IndexedDB хранилището (`saves` и подготвените за M6 `cases`, `caseFiles`, `settings`, `registryCache`), миграционната верига и autosave контролера.

---

## 14. Content System и authoring workflow

### 14.1. Формат

- **Език:** всичко — UI, случаи, документи, имейли, страници, аудио субтитри — е на **български**. ID-та и ключове са английски, `kebab-case`.
- **Документи / имейли / страници:** Markdown + frontmatter/JSON + custom directives. Без HTML, без JS.
- **Герои, сцени, gates, решения:** JSON/YAML, валидирани със Zod.
- **Медия:** WebP/AVIF (PNG/JPEG fallback) за изображения; **MP3/OGG + WebVTT (`.vtt`)** за аудио.
- **HTML страници:** не се поддържат в MVP.

### 14.2. Workflow на автора

1. Създава папка `cases/<case-id>/`.
2. Пише `case.json` (`contentSchemaVersion: 2`, `solutionId`).
3. Слага видимите материали и скритите слоеве (`documents/`, `emails/`, `web/`, `characters/`, `media/`).
4. Дефинира `gates/` (логин/ПИН бариери) и `solution/` (въпроси и приемливи отговори).
5. Пише `story/story.json` само ако има intro/outro/cutscene.
6. Пуска `npm run case:validate -- <case-id>`.
7. Пуска `npm run case:pack -- <case-id>` → пакет + SHA-256.

### 14.3. Статична валидация (`case:validate`)

Освен проверките от v0.4 (Zod, duplicate IDs, broken refs, escape на asset пътища), `case:validate` гарантира и правилата на `REWORK.md`:

1. **Забранени v1 елементи:** отхвърля `objectives`, `notify`, `unlockApp`, `unlockUrl`.
2. **Inert Reading проверка:** отхвърля всякакви правила или условия, които зависят от `DOCUMENT_READ`, `EMAIL_READ`, `URL_OPENED`, `AUDIO_PLAYED` или `reading.*`.
3. **Аудио цялост:** всеки `AudioClip` трябва да сочи към наличен аудио файл и наличен `.vtt` файл със субтитри.
4. **Gate и Solution цялост:** всяка референция към `gateId` и `solutionId` трябва да съществува; всеки `credentials` gate трябва да има `username` и `secret`.
5. **Reachability проверка (графова):** всяко `hidden` съдържание (`placement: 'hidden'`, `email.hidden`, или страница с `gateId`) трябва да е достижимо от поне един публичен URL, вътрешен линк, прикачен файл или `Gate.onSuccess`. Недостижим скрит файл = грешка при валидация.

---

## 15. Анимации

- **GSAP** остава само в **Animation Controller**: intro/outro/cutscene стъпки, преход бюро ↔ телефон, отваряне/затваряне на app.
- **CSS** за: hover/press, fade, skeleton, redaction reveal.
- **Премахнати:** анимации за notification toasts, badge pulse и objective completion.
- Всичко спазва `prefers-reduced-motion`, ползва `gsap.context()` с cleanup и анимира само `transform`/`opacity`.

---

## 16. Сигурност и доверие към свалено съдържание

Запазва се пълният модел от v0.4:

- **Trust model:** HTTPS (транспорт), SHA-256 + размер (цялост), SemVer + Zod schema (съвместимост), пиннат git commit (версия на registry), бъдещо Ed25519 подписване (произход).
- **ZIP защити в Case Loader:** отхвърляне на абсолютни пътища, `..`, symlinks/hardlinks, case-insensitive колизии, encrypted entries; allowlist `^[a-z0-9][a-z0-9._/-]*$`; лимити: 2000 entries, 10 MB на файл, 100 MB общо, max ratio 100:1, 1 MB на текст; атомарно разархивиране.
- **Markdown и HTML:** `react-markdown` + `rehype-sanitize`; без raw HTML и без JS в случаите; при евентуален статичен HTML по-късно — `sandbox=""` + строг CSP.
- **Явна бележка за `Gate` пароли:** Паролите и кодовете в `gates/` са **игрова механика**, не механизъм за сигурност. Те присъстват в локалния case пакет; целта е честна дедукция от играча, не защита на поверителни данни.

---

## 17. Debug и Game Event Replay

Запазва се от v0.4:

- Ring buffer log (`src/lib/eventLog.ts`) с export като JSON и филтри в dev режим.
- Детерминистичен replay от save + command log.
- **Обновен Inspector („Discovery & Gate Inspector“):** показва кои URL-и са въведени (вкл. 404), кои gates са решени и кои ресурси са reveal-нати — **без да записва въведените пароли в лога** и без „защо не се отключи цел“.

---

## 18. Responsive, достъпност и производителност

- Запазват се изискванията от v0.4: mobile fullscreen телефон / desktop рамка, touch зони ≥ 44×44 px, focus management, keyboard navigation, `prefers-reduced-motion`.
- **Без твърд бюджет за размер:** играта е локална (Windows/Linux, mobile APK или локален сайт), затова няма максимална цел за bundle size. Съдържанието (документи, аудио, изображения) не се съкращава и не се downscale-ва, за да се пести размер; компресията е по избор.
- **Достъпност на аудиото (ново):** аудио плеърът е изцяло управляем с клавиатура (Space/Enter за play/pause, стрелки за превъртане), има задължителни `.vtt` субтитри и никога не стартира автоматично (autoplay е забранен).

---

## 19. Вертикален срез (demo v2)

**Цел:** доказва целия Discovery pipeline без нито една UI подсказка.

```text
Boot → Menu → Desk (Папка с начални документи)
  → Документ 1: споменава инцидента и не-кликаемо име на местен архив/портал
  → Документ 2 / Имейл: споменава частичен URL и служебен идентификатор
  → Телефон → Browser (адресна лента + отметки само на началните сайтове): играчът сглобява и въвежда URL
  → Публична страница: споменава наличен диспечерски аудиозапис
  → Файл / Имейл с прикачен аудио запис → AudioPlayer: записът споменава „админ панелът е на /admin“
  → Телефон → Browser: играчът добавя /admin → отваря се LoginGate
  → Играчът извежда име и парола от 2–3 различни документа и влиза
  → Скрита страница + скрит документ обръщат версията в първоначалния доклад
  → Бюро → CaseReport (Заключение по случая) → валидация → Outro сцена
```

**Acceptance criteria:**

- Никъде в UI няма toast, badge, unread точка или списък с цели; отметките в браузъра показват само начални сайтове и вече открити връзки.
- Прочитането на документ, имейл, страница или слушането на аудио не отключва нищо.
- Грешен URL дава неутрален 404; грешна парола дава неутрален отказ.
- Аудио плеърът поддържа play/pause, scrub и toggle за субтитри.
- Back бутонът се държи коректно (един history owner).
- `npm run case:validate`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` минават.

---

## 20. Milestones (обновени по REWORK)

| # | Milestone | Какво получаваме | Статус |
|---|---|---|---|
| **M0** | **Foundation** | Проект, зависимости, конфигурации, основни типове/схеми, command pipeline скелет + тестове | Готов |
| **M1** | **Core UI** | Desk сцена, Phone Shell, lock/home, навигация с един history owner, app registry | Готов |
| **M2** | **Content** | Document/Email/WebPage renderers, demo fixture, Email/Browser/Gallery/Files/Contacts | Готов |
| **M3** | **Discovery & Rework** | Премахване на цели/известия/unread/app-locks; `AudioPlayer` + `.vtt`; `Gate` (логин/ПИН); URL discovery & 404; олекотена Scene System (само intro/outro); обновен demo case | Готов |
| **M4** | **Resolution & Desk** | `CaseSolution` форма и валидация, outro flow, свободна дъска на бюрото с директно и постоянно закачане, отметки в браузъра | Готов |
| **M5** | **Persistence** | IndexedDB, save/load, autosave v2, миграции, replay защита | Готов |
| **M6** | **Case Distribution** | Registry, download, ZIP защити, install/update/uninstall, offline content | Следва |
| **M7** | **Polish** | По-добри анимации, звук, accessibility, PWA/Service Worker, втори случай | Следва |

---

## 21. Отхвърлени алтернативи

| Алтернатива | Защо не |
|---|---|
| Objectives, checklists и `ObjectiveTracker` | Водят играча и разкриват структурата на разследването |
| Notifications (`NOTIFY` / toasts / lock badges) | Подсказват накъде да се ходи и прекъсват собственото темпо |
| Read state като условие за прогрес | Играчът може да отвори всичко механично, без да мисли |
| Списък с всички адреси, включително неоткрити | Унищожава откриването на скрити URL-и и под-пътища |
| Заключени базови приложения на телефона | Изкуствен гейтинг, нелогичен спрямо концепцията за реален телефон |
| Автоматично решаване на дедукции на дъската | Отнема момента на осъзнаване от играча |
| Поредица от статични HTML страници / `iframe` | Губи контрол над state, навигация, сигурност и save |
| Два history owner-а (React Router + PhoneRouter) | Back бутоните си пречат |
| Динамичен JS в случаите / опит паролите да са „криптографска защита“ | Сигурност, debugging; паролите са част от пъзела |

---

## 22. Решения и отворени въпроси

Всички отворени въпроси от `REWORK.md` са адресирани архитектурно:

| # | Въпрос | Архитектурно решение | Статус |
|---|---|---|---|
| 1 | Бюро + телефон vs phone-only | **Хибрид, минимално бюро** (без списък с цели) | **Прието** |
| 2 | Как играчът разбира, че е стигнал до края на случая? | **Диегетична форма „Заключение по случая“ (`CaseSolution`)** с неутрален отказ при грешка и outro при успех | **Прието (v2.0)** |
| 3 | Остават ли целите като вътрешна логика без UI? | **Не.** Прогресът е само решени `gates`, `revealed` ресурси и `CaseSolution` | **Прието (v2.0)** |
| 4 | Колко слоя скрити връзки и документи за MVP? | **2–3 слоя дълбочина, 8–12 артефакта** с графова reachability проверка | **Прието (v2.0)** |
| 5 | Формат на аудиото и отбелязване на изслушано? | **MP3/OGG + задължителен WebVTT**; без UI маркер „изслушано“ и без отключване по слушане | **Прието (v2.0)** |
| 6 | Логин екраните страници ли са или отделен механизъм? | **Отделен `Gate` механизъм** (`credentials` / `passcode`), прикрепен към `WebPage` или `Document`, валидиран в `CommandProcessor` | **Прието (v2.0)** |
| 7 | Отделно GitHub repo за случаи | `cases` repo + jsDelivr с пиннат commit в M6 | Прието принципно |
| 8 | Език и стилове | Български за UI и съдържание; CSS Modules + tokens; без HTML/JS в пакети | **Прието** |
| 9 | Ориентация | Портрет за телефон като начална хипотеза; финално след тест | Отложено |

---

## 23. Промени в документа

| Версия | Дата | Промяна |
|---|---|---|
| 0.1 | 2026-12-05 | Първа чернова: стек, слоеве, Desk+Phone, engine-и, case loader, MVP |
| 0.2 | 2026-12-06 | Ревизия по експертно ревю: 5 модула, 4 store-а, Zustand command pipeline, Event Bus само за факти, отделен Animation Controller, подсилен Save, сигурност на ZIP/HTML |
| 0.3 | 2026-12-06 | Български език за UI/съдържание; решения за подписване и типизирани връзки |
| 0.4 | 2026-12-06 | Единна командна терминология с guard test; пълен 7-версионен договор |
| 2.0 | 2026-12-07 | Пълно интегриране на `REWORK.md`: преход към Discovery-First модел; премахване на цели, известия, unread маркери, bookmarks и reading-triggered прогрес; добавени `AudioClip` + WebVTT, `Gate` (логин/ПИН), `CaseSolution`, скрити пътища (`placement: 'hidden'`), обновени Command/Fact/Effect речник, SaveGame v2, `case:validate` правила, вертикален срез и M3–M4 milestones |
| 2.1 | 2026-12-08 | Отметки в браузъра за начални сайтове и вече открити връзки; директно и постоянно закачане на улики; къси адреси на началните сайтове чрез aliases; `BOOKMARK_URL` → `BOOKMARK_ADDED` |
