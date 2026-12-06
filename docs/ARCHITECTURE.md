# Архитектура на играта

**Статус:** Ревизирана чернова след експертно ревю (v0.4)
**Дата:** 2026-12-06
**Цел на документа:** Да фиксира архитектурните решения, преди да започне инициализацията на проекта. Документът е жив — променя се, докато стигнем до консенсус.

> **Ревизия 0.2 накратко:** намален брой модули и store-ове; Zustand е единственият източник на истина, а Event Bus носи само факти; всички промени минават през команди; Investigation е разделен на Evidence / Connection / Deduction; Story Interpreter е отделен от presentation и GSAP; Save моделът е подсилен с версии, idempotency и replay защита; routing-ът има ясен собственик на history; сигурността на ZIP и HTML е затегната; M0 е свит до Foundation, а milestones са пренаредени.
>
> **Ревизия 0.3 накратко:** езикът е фиксиран на **български** за UI, случаи и съдържание; ориентацията се решава след тест на телефон и десктоп; подписването на пакети и типизираните връзки са приети като посока.
>
> **Ревизия 0.4 накратко:** единна терминология команда → факт → ефект (`ADD_EVIDENCE` → `EVIDENCE_ADDED`, без `UNLOCK_EVIDENCE`); ясен версионен договор за `registrySchemaVersion`, `manifestSchemaVersion`, `contentSchemaVersion`, `engine`/`engineVersion`, `version` и `saveSchemaVersion`.

---

## 0. TL;DR

- Играта **не е** поредица от статични HTML страници. Тя е **едно React SPA** с ядро от малки, ясно разделени модули и data-driven съдържание.
- **UX моделът е хибриден:** постоянно „физическо“ бюро (Desk) + телефон като устройство върху него. Телефонът е *инструмент*, не целият свят.
- **Стек:** React + TypeScript + Vite + GSAP + Zustand. Умишлено без Three.js, Motion, Rive, XState, backend и нативен wrapper в първата версия.
- **Zustand е единственият източник на истина.** UI-ът изпраща **команди**, processor-ът ги прилага, а Event Bus съобщава **факти** (без да пази състояние).
- **Съдържанието е декларативно** (Markdown + JSON + assets), не код. Така нови случаи могат да се теглят от GitHub и да се вграждат безопасно.
- **Пет основни модула:** Game State, Story System, Investigation System, Content System, Persistence. Case Distribution идва като отделен модул в M6.
- Първият вертикален срез: *Boot → Desk → Email от агент → документ → улика → цел изпълнена*.

---

## 1. Визия и принципи

Играта е разследване, в което играчът чете документи, рови в чужд(и) телефон(и), свързва улики и стига до заключение. Телефонът е централната атракция, но не единственото място за работа.

Принципи, по които ще мерим всяко решение:

1. **Механиките са центърът.** Телефонът, браузърът, имейлът и документите са *интерфейси към разследването*. Най-добре проектираната част трябва да е как играчът открива информация, свързва доказателства и стига до заключения.
2. **Content-first.** Съдържанието (документи, имейли, страници, герои) е данни, не компоненти. Добавянето на нов случай не бива да изисква пипане на UI кода.
3. **Data-driven, not code-driven.** Никакъв `eval`, никакъв динамичен `import()` на отдалечен код. Свален случай е *данни + assets*, които нашият renderer показва.
4. **Един engine, много случаи.** Нов случай = нова папка/пакет, не нов fork на играта.
5. **Диегетичност.** Всичко, което играчът вижда, е част от света: статус бар, нотификации, „счупен“ сайт, батерия. Без meta UI, освен където е нужно (меню, настройки, skip).
6. **Минимализъм сега, разширяемост после.** MVP с прости анимации и без звук; архитектурата оставя врати за GSAP timeline-и, звук, 3D и локализация.
7. **Играчът не се губи.** Винаги има ясна текуща цел, назад към бюрото и индикатор какво е ново.
8. **Едно място за промяна.** Всяка промяна на състоянието минава през контролирана команда. Няма скрити mutation-и от компоненти или engine-и.

---

## 2. Ключово UX решение: Бюро + Телефон (хибрид)

### Решение

**Не всичко е в телефона.** Играта има два свята, между които играчът сменя:

```
┌────────────────────────────── Бюро (Desk) ──────────────────────────────┐
│  Папка на случая   Печатни документи   Снимки   Дъска с улики   Бележник │
│                                                                          │
│                          ┌──────────────┐                                │
│                          │   Телефон    │  ← клик/докосване го „вдига“   │
│                          │  (устройство)│                                │
│                          └──────────────┘                                │
└──────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼  (телефонът се отваря на цял екран / overlay)
┌──────────────────────────── Phone OS ────────────────────────────────────┐
│  Lock Screen → Home → Email / Browser / Gallery / Files / Contacts ...   │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Desk** е постоянният „физически“ слой: папка на случая, разпечатани документи, снимки, коркова дъска с улики и конци, бележник с цели.
- **Phone** е устройство върху бюрото. Отваря се като overlay/режим със собствен navigation stack.
- **Cutscene/Intro** е overlay над всичко — може да се пуска и на бюрото, и в телефона.

### Защо хибрид, а не phone-only

| Аргумент | Хибрид (Desk + Phone) | Phone-only |
|---|---|---|
| Физическо усещане за разследване | Да — хартия, снимки, конци | Не — всичко е „в стъклото“ |
| Място за дъска с улики | Да, естествено | Изкуствено в app |
| Четене на дълги документи | Хартия = по-добър фокус | Скрол в малък екран |
| Прогрес и „къде съм“ | Бюрото е hub | Само home screen |
| Цена за изработка | Малко повече UI | По-малко |
| Риск от scope creep | Среден | Нисък |

**Важно:** Desk-ът в MVP е **минимален** — статична сцена с 4–5 hotspot-а (папка, телефон, дъска, бележник, снимки). Не правим 3D стая, не правим физика. Просто слой, който продава илюзията и дава дом на „физическите“ документи.

### Бюрото не е навигационна пречка

- Всяко действие е достъпно с **максимум 2 клика** от текущия екран.
- **Quick switch:** от телефон върху бюрото има бутон/жест „към бюрото“; от бюрото — „към последното отворено приложение“.
- На мобилно телефонът е fullscreen, но изходът към бюрото е винаги на едно докосване (home indicator / back).
- Няма задължителни „разходки“ из бюрото, за да стигнеш до функция.

### Режими на играта

```mermaid
flowchart LR
  Boot[Boot / Splash] --> Menu[Main Menu]
  Menu --> Hub[Case Hub]
  Hub --> Intro[Intro Cutscene]
  Intro --> Desk[Desk]
  Desk <--> Phone[Phone OS]
  Desk <--> Board[Evidence Board]
  Phone --> Cutscene[Cutscene Overlay]
  Desk --> Cutscene
  Cutscene --> Desk
  Cutscene --> Phone
  Phone --> Desk
  Desk --> Complete[Case Complete]
```

- Top-level режими: `boot | menu | hub | desk | board | phone | overlay(cutscene)`.
- Телефонът има **вътрешна** навигация (виж §7), но history-то има **един собственик** (виж §7.2).
- `Esc` / Android back: от app → home → lock/desk.

---

## 3. Технологичен стек

### Прието

| Категория | Избор | Защо |
|---|---|---|
| Build | **Vite** | Бърз dev, статичен build за itch.io/хостинг |
| UI | **React 19 + TypeScript (strict)** | Екосистема, типове за сложния state |
| State | **Zustand** | Лек, без boilerplate, лесен за тестване |
| Анимации | **GSAP** (core + timeline) | Кинематографични интро/преходи, прекъсваеми timeline-и |
| Routing | **React Router** | Top-level режими + phone routes, с ясен history owner |
| Валидация | **Zod** | Схеми за случаи, документи, save файлове |
| Markdown | **react-markdown + remark-gfm + remark-directive + rehype-sanitize** | Безопасен runtime render на документи |
| Съхранение | **IndexedDB (`idb`) + Cache API** | Инсталирани случаи, saves, медия |
| Архивация | **fflate** | Разархивиране на case пакети (със защити) |
| Стилове | **CSS Modules + CSS variables** | Bespoke phone UI, без utility-class шум |
| Тестове | **Vitest + Testing Library + Playwright** | Unit за engine-и, e2e за вертикалния срез |

### Умишлено НЕ в първата версия (но с оставени врати)

- **Three.js / WebGL** — само ако по-късно има конкретен hero момент. Не е основа.
- **Motion / Framer Motion** — GSAP + CSS покриват MVP. Може да се добави за layout/gesture анимации.
- **Rive / Lottie** — само ако артистът дава векторни анимации.
- **XState** — story системата е event-driven правила, не строга FSM. Command pipeline + Zustand е достатъчно.
- **Backend / база данни** — всичко е локално в браузъра.
- **Electron / Tauri / Capacitor** — играта е responsive web SPA; PWA по-късно.
- **i18n framework** — не сега. UI, случаите и съдържанието са на **български**; данните пазят locale полета, за да е възможен превод по-късно.
- **Storybook / monorepo** — преждевременно.
- **PWA / Service Worker** — **не сега**, но се планира: IndexedDB и Cache API сами по себе си не правят приложението офлайн. За пълен офлайн ще трябва Service Worker, който кешира app shell-а (виж §18).

---

## 4. Модули и слоеве

### Пет основни модула (MVP)

| # | Модул | Отговорност | Къде живее |
|---|---|---|---|
| 1 | **Game State** | Единствен state, команди, факти, command processor, selectors | `src/domain/game/` |
| 2 | **Story System** | Сцени, условия, triggers, objectives, прогрес | `src/domain/story/` |
| 3 | **Investigation System** | Улики, връзки, дедукции, решения | `src/domain/investigation/` |
| 4 | **Content System** | Zod схеми, зареждане, renderers (документ/страница/хартия) | `src/domain/content/` + `src/renderers/` |
| 5 | **Persistence** | IndexedDB, saves, autosave, миграции | `src/domain/persistence/` |

**Case Distribution** (теглене/инсталиране на външни случаи) е **отделен модул**, който се създава в M6. Не го строим преждевременно.

### Слоеве

```mermaid
flowchart TD
  UI[UI: Modes / Phone / Desk] -->|dispatch| CMD[Game State: Commands]
  CMD --> ST[(Zustand State)]
  ST -->|read| UI
  CMD -->|commit| FACTS[Facts / Event Bus]
  FACTS --> STORY[Story System]
  FACTS --> INV[Investigation System]
  FACTS --> SAVE[Persistence / Autosave]
  FACTS --> DEBUG[Debug Log]
  STORY -->|effect commands| CMD
  INV -->|effect commands| CMD
  CONTENT[Content System] --> ST
  CONTENT --> UI
```

| Слой | Отговорност | Не прави |
|---|---|---|
| **UI / Modes / Apps** | Рендер, input, локални визуални състояния | Не пише в store; не решава gameplay логика |
| **Game State** | State, команди, факти, processor, selectors | Не знае за React, GSAP или DOM |
| **Story System** | Интерпретира сцени и правила | Не пипа директно store; не вика GSAP |
| **Investigation System** | Оценява улики/връзки/дедукции | Не пипа директно store; не рендира |
| **Content System** | Схеми, зареждане, рендериране на съдържание | Не пази game progress |
| **Persistence** | Запис/възстановяване, миграции | Не решава gameplay |
| **Case Distribution** (M6) | Download, validate, install | Не пуска произволен код |

Правило: **UI-ът dispatch-ва команди; processor-ът решава; store-ът пази; Event Bus-ът само съобщава.** Никакви `if (caseId === ...)` в компоненти.

---

## 5. Структура на проекта

```text
/
├── ARCHITECTURE.md
├── ARCHITECTURE_REVIEW.md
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
│       ├── media/
│       ├── story/
│       └── investigation/
├── scripts/
│   ├── case-validate.ts         # Zod + broken refs (M2)
│   └── case-pack.ts             # генерира demo пакет (M2/M6)
└── src/
    ├── main.tsx
    ├── app/                     # bootstrap, providers, error boundary, mode router
    ├── modes/
    │   ├── boot/                # M1
    │   ├── menu/                # M1
    │   ├── hub/                 # M6
    │   ├── desk/                # M1
    │   └── cutscene/            # M3
    ├── phone/
    │   ├── shell/               # M1
    │   ├── lock/                # M1
    │   ├── home/                # M1
    │   ├── notifications/       # M3
    │   ├── navigation/          # M1 (един history owner)
    │   └── apps/
    │       ├── email/           # M2
    │       ├── browser/         # M2
    │       ├── gallery/         # M2
    │       ├── files/           # M2
    │       ├── contacts/        # M2
    │       └── settings/        # M1/M2
    ├── desk/
    │   ├── scene/               # M1
    │   ├── case-file/           # M2
    │   ├── evidence-board/      # M4
    │   └── notebook/            # M3
    ├── domain/
    │   ├── game/                # M0/M1: state, commands, facts, processor
    │   ├── content/             # M0: schemas; M2: loaders
    │   ├── story/               # M3: interpreter, conditions, triggers
    │   ├── investigation/       # M4: evidence, connections, deductions
    │   ├── persistence/         # M5: saves, migrations, storage
    │   └── cases/               # M6: registry, download, install
    ├── renderers/
    │   ├── document/            # M2: markdown + directives → React
    │   ├── paper/               # M2: „физически“ документ
    │   └── web/                 # M2: фалшив сайт (chrome + съдържание)
    ├── ui/                      # design system: Button, Icon, Modal, Toast...
    ├── lib/                     # ids, hash, assert, clock, event log
    └── styles/                  # tokens, globals, themes
```

### Правила за структурата

- **`cases/` е единственият източник на авторски файлове.** Няма ръчно поддържан `public/demo-case/`.
- **Demo пакетът е build артефакт:** `npm run case:pack` генерира `public/cases/<id>/` (или `.zip`) в **gitignored** папка. Така демото минава през същия loader pipeline като външните случаи.
- **Не създаваме празни папки и `index.ts` файлове „за после“.** Всеки модул се създава в milestone-а, в който започва реалната му употреба. Структурата по-горе е *целева*, не се генерира наведнъж в M0.
- `scripts/` се появява в M2, не в M0.

---

## 6. Game State и Command Pipeline

Това е най-важната архитектурна промяна спрямо 0.1. Тя решава риска от „два източника на истина“.

### 6.1. Правила

1. **Zustand е единственият източник на истина.** Никой друг слой не пази game state.
2. **Всички промени минават през команда.** Store setters не се експортват към UI. Единственият, който ги вика, е `CommandProcessor`.
3. **Event Bus носи само факти.** Той е синхронен, ефимерен и не пази състояние. Няма replay от bus-а.
4. **Абонатите на факти не пишат state.** Те могат само да **enqueue-нат команди** (ефекти).
5. **Командите са сериализуеми.** Без функции в payload. IDs се генерират при създаване на командата.
6. **Детерминизъм.** Handler-ите не викат `Date.now()` или `Math.random()`; clock-ът идва от контекст. Правилата се оценяват в стабилен ред (priority, после id).
7. **Идемпотентност.** Всяка команда/ефект може да има `idempotencyKey`; приложените ключове се пазят в save-а. Повторно прочитане на документ не добавя улика втори път.
8. **Защита от безкраен цикъл.** Processor-ът има лимит на команди на flush (напр. 500) и depth guard; при превишаване → dev error + лог, не тих loop.

### 6.2. Pipeline

```mermaid
flowchart LR
  UI[UI / Apps / Desk] -->|dispatch command| Q[Command Queue]
  Q --> P[Command Processor]
  P -->|validate + apply| S[(Zustand State)]
  P -->|commit| F[Facts / Event Bus]
  F --> R1[Story Rules]
  F --> R2[Investigation Rules]
  F --> AU[Autosave]
  F --> LOG[Debug Log]
  R1 -->|effect commands| Q
  R2 -->|effect commands| Q
```

Пример:

```text
UI: dispatch(READ_DOCUMENT { documentId: "doc-report" })
  → state: reading.documents += "doc-report"
  → fact: DOCUMENT_READ { documentId }
  → Story rule: effect completeObjective("read-report")
  → command: COMPLETE_OBJECTIVE
  → fact: OBJECTIVE_COMPLETED
  → Investigation rule: effect addEvidence("ev-timeline")
  → command: ADD_EVIDENCE
  → state: evidence += "ev-timeline"
  → fact: EVIDENCE_ADDED { evidenceId }
  → Story rule: effect notify("Нова улика")
  → command: NOTIFY
  → Autosave (debounced)
```

### 6.3. Store-ове (4, не 8)

| Store | Персистентен? | Съдържа |
|---|---|---|
| `useGameStore` | Да (чрез save) | flags, objectives, reading, mailbox, evidence, connections, deductions, scene cursor, phone unlocks, appliedEffects |
| `useSessionStore` | Не (само snapshot в save) | текущ режим, phone transition state (посока, scroll), отворен app switcher, toast/notification UI |
| `useLibraryStore` | Да (мета) | инсталирани случаи, registry cache, активен случай |
| `useSettingsStore` | Да | звук, reduced motion, език, registry URL |

> `useCaseRegistryStore`, `useContentStore`, `useSaveStore` от 0.1 отпадат. Съдържанието е immutable и се зарежда в Content System; save метата е част от Persistence; случаите са в Library.

### 6.4. Команди и факти (чернови)

```ts
type GameCommand =
  // player intents
  | { type: 'START_CASE'; caseId: string }
  | { type: 'READ_DOCUMENT'; documentId: string }
  | { type: 'OPEN_EMAIL'; threadId: string; messageId: string }
  | { type: 'VISIT_PAGE'; pageId: string }
  | { type: 'ADD_EVIDENCE'; evidenceId: string; origin?: string }
  | { type: 'PIN_EVIDENCE'; evidenceId: string; x: number; y: number }
  | { type: 'CONNECT_EVIDENCE'; from: string; to: string; relationId?: string }
  | { type: 'REMOVE_CONNECTION'; connectionId: string }
  // story/presentation
  | { type: 'START_SCENE'; sceneId: string }
  | { type: 'ADVANCE_SCENE' }
  | { type: 'SKIP_SCENE' }
  | { type: 'CHOOSE_OPTION'; choiceId: string }
  // system effects
  | { type: 'COMPLETE_OBJECTIVE'; objectiveId: string }
  | { type: 'START_OBJECTIVE'; objectiveId: string }
  | { type: 'SET_FLAG'; flag: string; value?: unknown }
  | { type: 'UNLOCK_APP'; appId: string }
  | { type: 'UNLOCK_URL'; url: string }
  | { type: 'ADD_EMAIL'; threadId: string }
  | { type: 'NOTIFY'; title: string; body: string; deepLink?: string }
  | { type: 'RECORD_APP_OPEN'; appId: string }

type GameFact =
  | { type: 'CASE_STARTED'; caseId: string }
  | { type: 'DOCUMENT_READ'; documentId: string }
  | { type: 'EMAIL_READ'; threadId: string; messageId: string }
  | { type: 'EMAIL_ADDED'; threadId: string }
  | { type: 'PAGE_VISITED'; pageId: string }
  | { type: 'EVIDENCE_ADDED'; evidenceId: string }
  | { type: 'EVIDENCE_PINNED'; evidenceId: string }
  | { type: 'CONNECTION_ADDED'; connectionId: string; from: string; to: string }
  | { type: 'CONNECTION_REMOVED'; connectionId: string }
  | { type: 'DEDUCTION_SOLVED'; deductionId: string }
  | { type: 'OBJECTIVE_STARTED'; objectiveId: string }
  | { type: 'OBJECTIVE_COMPLETED'; objectiveId: string }
  | { type: 'SCENE_STARTED'; sceneId: string }
  | { type: 'SCENE_ADVANCED'; sceneId: string; cursor: number }
  | { type: 'SCENE_SKIPPED'; sceneId: string }
  | { type: 'CHOICE_MADE'; sceneId: string; choiceId: string }
  | { type: 'SCENE_FINISHED'; sceneId: string }
  | { type: 'APP_UNLOCKED'; appId: string }
  | { type: 'APP_OPENED'; appId: string }
  | { type: 'URL_UNLOCKED'; url: string }
  | { type: 'FLAG_SET'; flag: string; value?: unknown }

// Ефект = декларативно намерение от Story/Investigation.
// EffectExecutor го превръща в команда или в navigation intent.
type Effect =
  | { type: 'addEvidence'; evidenceId: string }
  | { type: 'startObjective'; objectiveId: string }
  | { type: 'completeObjective'; objectiveId: string }
  | { type: 'setFlag'; flag: string; value?: unknown }
  | { type: 'startScene'; sceneId: string }
  | { type: 'notify'; title: string; body: string; deepLink?: string }
  | { type: 'unlockApp'; appId: string }
  | { type: 'unlockUrl'; url: string }
  | { type: 'addEmail'; threadId: string }
  | { type: 'openApp'; appId: string; route?: string }   // navigation intent
  | { type: 'navigate'; to: string }                      // navigation intent
```

- Командите се валидират срещу state (напр. `READ_DOCUMENT` за несъществуващ документ → no-op + debug warning).
- Ефектите от правилата се превръщат в команди от `EffectExecutor`, не се прилагат директно.
- **Навигацията не е game команда.** `openApp`/`navigate` ефекти се изпълняват от NavigationController чрез React Router; route observer-ът после dispatch-ва `RECORD_APP_OPEN`, за да могат story triggers да реагират. Така history-то остава с един собственик (§7.2).
- Всяка команда носи `source` (`player`, `story:<id>`, `investigation:<id>`, `system`) за debug лога.

### 6.5. Единна терминология: команда → факт → ефект

Това е задължителен речник. Не смесваме `UNLOCK_*` и `ADD_*` за едно и също нещо.

| Домейн | Команда (императив) | Факт (минало) | Ефект (декларативен) |
|---|---|---|---|
| Стартиране | `START_CASE` | `CASE_STARTED` | — |
| Документ | `READ_DOCUMENT` | `DOCUMENT_READ` | — |
| Имейл (прочитане) | `OPEN_EMAIL` | `EMAIL_READ` | — |
| Имейл (получаване) | `ADD_EMAIL` | `EMAIL_ADDED` | `addEmail` |
| Страница | `VISIT_PAGE` | `PAGE_VISITED` | — |
| Улика | `ADD_EVIDENCE` | `EVIDENCE_ADDED` | `addEvidence` |
| Улика (pin) | `PIN_EVIDENCE` | `EVIDENCE_PINNED` | — |
| Връзка | `CONNECT_EVIDENCE` | `CONNECTION_ADDED` | — |
| Връзка | `REMOVE_CONNECTION` | `CONNECTION_REMOVED` | — |
| Дедукция | — (internal) | `DEDUCTION_SOLVED` | — |
| Цел | `START_OBJECTIVE` | `OBJECTIVE_STARTED` | `startObjective` |
| Цел | `COMPLETE_OBJECTIVE` | `OBJECTIVE_COMPLETED` | `completeObjective` |
| Флаг | `SET_FLAG` | `FLAG_SET` | `setFlag` |
| Сцена | `START_SCENE` | `SCENE_STARTED` | `startScene` |
| Сцена | `ADVANCE_SCENE` | `SCENE_ADVANCED` | — |
| Сцена | `SKIP_SCENE` | `SCENE_SKIPPED` | — |
| Сцена | `CHOOSE_OPTION` | `CHOICE_MADE` | — |
| Сцена | — (internal) | `SCENE_FINISHED` | — |
| App | `UNLOCK_APP` | `APP_UNLOCKED` | `unlockApp` |
| App | `RECORD_APP_OPEN` | `APP_OPENED` | — |
| URL | `UNLOCK_URL` | `URL_UNLOCKED` | `unlockUrl` |
| Нотификация | `NOTIFY` | — (presentation) | `notify` |
| Навигация | — | — | `openApp` / `navigate`* |

\* `openApp`/`navigate` са navigation intents, не state команди. Route observer-ът после dispatch-ва `RECORD_APP_OPEN` (виж §7.2).

Правила:

1. **Команда = `VERB_NOUN`** в императив. **Факт = същият noun + минало причастие**: `ADD_EVIDENCE` → `EVIDENCE_ADDED`.
2. **`UNLOCK_*` е само за apps и URL-и.** Уликите се `ADD_*` / `*_ADDED`; никога `UNLOCK_EVIDENCE`.
3. **Ефектът е camelCase и сочи 1:1 към команда**: `addEvidence` → `ADD_EVIDENCE`, `unlockApp` → `UNLOCK_APP`. Изключение са navigation intents `openApp`/`navigate`.
4. Всяка команда, която променя **персистентен game state**, emit-ва факт. Единственото изключение е `NOTIFY` — той е presentation-only и живее в session state.
5. Имената на фактите са в минало време и **не се преизползват** с друго значение.
6. Payload ключовете са еднакви навсякъде: `documentId`, `threadId`, `messageId`, `pageId`, `evidenceId`, `connectionId`, `objectiveId`, `sceneId`, `appId`, `url`, `flag`.
7. **Guard test в M0:** unit тест проверява, че всеки `Effect` се map-ва към съществуваща команда и че всяка state-changing команда има дефиниран факт. Това пази речника от разпадане.

### 6.6. Защо така

- **Един път за промяна** → лесно тестване, лесна репродукция, лесни миграции.
- **Фактите са история**, а не state → debug/replay става възможен (виж §17).
- **Няма дублирани ефекти** → idempotency ключове + applied log.
- **По-малко store-ове** → по-малко cross-store зависимости и re-render-и.

---

## 7. Phone OS слой

### 7.1. Компоненти

- **DeviceShell** — фиксиран aspect ratio (първоначално ≈ 9:19.5, портрет), рамка, notch, home indicator. На тесен екран телефонът е fullscreen; на десктоп е центриран обект. **Финалната ориентация се решава след тест на реален телефон** (виж §23).
- **StatusBar** — часовник, батерия, сигнал. Стойностите са диегетични и могат да се контролират от story системата (напр. time jump).
- **LockScreen** — час, дата, нотификации, swipe/click за отключване.
- **HomeScreen** — grid от икони; apps могат да са заключени/отключени от story-то; badge-и за нови неща.
- **AppSwitcher** — назад/напред stack, „скорошни“ (по-късно).
- **NotificationCenter** — queue от нотификации; tap → deep link.
- **PhoneNavigation** — стекова навигация вътре в телефона, но **без собствен history**.

### 7.2. Кой управлява browser history (важно)

**Един собственик: React Router.** `PhoneNavigation` не вика `pushState`/`replaceState` и не поддържа паралелен history стек.

Правила:

1. Всички навигации минават през `navigate()` на React Router.
2. URL схема:
   - `/case/:caseId/desk`
   - `/case/:caseId/phone/home`
   - `/case/:caseId/phone/:appId/*`
   - `/case/:caseId/board`
3. **Back = browser back.** Android back и browser back са едно и също нещо. Няма custom `popstate` handler, който да пренарежда втори стек.
4. За да има къде да се върнеш, при влизане в случай се прави **един** history entry за `desk`; всяка потребителска навигация добавя по един entry.
5. Системни преходи (напр. автоматично отваряне на имейл от нотификация) използват `replace`, когато заменят контекста, и `push`, когато добавят екран.
6. `PhoneNavigation` пази само **ефимерни** неща: посока на прехода, scroll позиции, дали е отворен app switcher. Те не са източник на истина за „къде съм“.
7. **Cutscene** е modal overlay, не route. Back по време на cutscene не навигира; показва „Skip?“ потвърждение.
8. Deep links (`phone://...`) се резолвват до React Router път; ако app е заключен → нотификация/подсказка, не грешка.
9. **Навигацията не е game команда.** Route observer dispatch-ва `RECORD_APP_OPEN`, за да получат story triggers факт `APP_OPENED`; самите `navigate()` извиквания не минават през Game State.

### 7.3. App registry

```ts
type PhoneApp = {
  id: string
  name: string
  icon: string
  component: React.LazyExoticComponent<React.ComponentType>
  defaultRoute: string
  initiallyUnlocked: boolean
  badge?: () => number
}
```

Apps се зареждат lazy. Заключените apps се виждат като сиви иконки (или не се виждат — решава се от story-то).

### 7.4. MVP apps

| App | MVP | По-късно |
|---|---|---|
| **Email** | inbox, thread, attachments, links, read state | reply, drafts, search |
| **Browser** | address bar, известни URL-и, page renderer, 404 | история, bookmarks, „търсене“ |
| **Gallery** | снимки от случая, zoom | албуми, метаданни |
| **Files** | документи по папки | тагове, търсене |
| **Contacts** | профили на герои (read-only) | обаждания, съобщения |
| **Settings** | минимално (затваряне на случая, изтриване) | достъпност, език |
| **Messages** | — | чат симулация |

> Email е задължителен за MVP: той е „директивният“ канал — агентът на ФБР праща инструкции, вложки и линкове.

---

## 8. Desk / физически слой

- **DeskScene** — статична композиция (CSS слоеве / една фонова картинка) с hotspot-ове.
- **CaseFile** — папката на случая: списък документи, доказателства, профили. „Физическият“ аналог на Files.
- **EvidenceBoard** — коркова дъска: pinned улики, връзки (SVG конци), свободно местене (drag).
- **Notebook** — цели, въпроси, заключения на играча (auto-generated + свободни бележки).
- **Phone object** — телефонът лежи на бюрото; клик → phone mode.

### „Физически“ vs „дигитални“ документи

Един и същ `Document` модел, различен renderer:

- `placement: 'desk'` → хартиен стил (жълтеникава хартия, печат, кламери, redaction с маркер).
- `placement: 'phone'` → в Files/Gallery/Email.
- `placement: 'both'` → наличен и на двете места (напр. снимка, която герой показва).

Това е ключово: **не дублираме съдържание**, само темата на показване е различна.

### MVP обхват на бюрото

- 1 фонова сцена.
- 5 hotspot-а: папка, телефон, дъска, бележник, снимки.
- Без 3D, без физика, без свободна камера.
- Преход бюро ↔ телефон с кратък GSAP timeline (fade/scale), skip при повторно отваряне.

---

## 9. Domain модели (съдържание)

Всички ID-та са стабилни, lowercase, kebab-case. Всичко се валидира със Zod при зареждане.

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
  type: 'memo' | 'report' | 'email-print' | 'article' | 'transcript' | 'photo' | 'note' | 'webpage'
  title: string
  authorId?: string
  date?: string              // ISO
  placement: 'desk' | 'phone' | 'both'
  coverAsset?: AssetRef
  body: string               // Markdown + custom directives
  attachments?: string[]     // document/asset IDs
  tags?: string[]
  meta?: Record<string, unknown>
}
```

Markdown директиви (рендират се от наши компоненти, не са HTML):

```md
:::evidence{id="ev-phone-log" title="Обаждания от 2 юни"}
Извадка от журнала на обажданията...
:::

:::redact{until="flag:case-opened"}
Име: ████████
:::

:::figure{src="media/photo-01.webp" caption="Мястото на инцидента"}
:::
```

### 9.2. Character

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
  secrets?: string[]         // отключват се от story-то
}
```

### 9.3. Email

```ts
type EmailMessage = {
  id: string
  from: string               // character ID или адрес
  to: string[]
  subject: string
  date: string
  body: string               // Markdown
  attachments?: string[]     // document IDs
  links?: { label: string; url: string }[]
}

type EmailThread = {
  id: string
  participants: string[]
  subject: string
  messages: EmailMessage[]
  unlockCondition?: Condition
}
```

### 9.4. WebPage

```ts
type WebPage = {
  id: string
  url: string                // фалшив URL
  title: string
  site: { name: string; theme?: string }
  body: string               // Markdown
  links?: { label: string; url: string }[]
  unlockedByDefault?: boolean
}
```

### 9.5. Case manifest

```ts
type CaseManifest = {
  manifestSchemaVersion: 1   // формат на самия case.json
  contentSchemaVersion: 1    // формат на документите/имейлите/сцените и т.н.
  id: string
  title: string
  version: string            // semver на съдържанието на случая
  engine: string             // semver range, напр. ">=0.1.0 <1.0.0"
  description: string
  authors: string[]
  defaultLocale: string      // MVP: 'bg'
  locales: string[]          // MVP: ['bg']; разширяемо за преводи
  cover?: AssetRef
  entry: {
    introSceneId: string
    deskId: string
  }
  bundle?: {
    file: string             // case.zip
    sha256: string
    bytes: number
  }
}
```

---

## 10. Story System

### 10.1. Три отделни отговорности

| Компонент | Отговорност | Знае за |
|---|---|---|
| **Story Interpreter** | Решава *какво* е следващото събитие; изчислява cursor; връща ефекти за flags/objectives | Само domain модели |
| **Scene Presenter** | Рендира текста, изображенията и изборите | React, Content System |
| **Animation Controller** | Изпълнява GSAP timeline-и по семантични инструкции | GSAP, DOM |

**Story Interpreter не импортва React, GSAP или DOM.** Това е тестваем, чист модул. Анимациите са *реакция* на presentation state, не част от историята.

### 10.2. Семантични стъпки

Стъпките описват *смисъл*, не конкретна анимация:

```ts
type SceneStep =
  | { type: 'say'; speakerId?: string; text: string; style?: 'narration' | 'speech' | 'system' }
  | { type: 'show'; asset: AssetRef; transition?: 'fade' | 'slide' | 'none'; holdMs?: number }
  | { type: 'wait'; ms: number }
  | { type: 'setFlag'; flag: string; value?: unknown }
  | { type: 'effect'; effect: Effect }
  | { type: 'choice'; options: { id: string; text: string; effects: Effect[] }[] }

type Scene = {
  id: string
  kind: 'intro' | 'cutscene' | 'dialogue'
  background?: AssetRef
  steps: SceneStep[]
}
```

`transition: 'fade'` е семантична подсказка. Animation Controller решава дали да е GSAP fade, CSS fade или instant при `prefers-reduced-motion`.

### 10.3. Условия и triggers

```ts
type Condition = {
  all?: Condition[]
  any?: Condition[]
  not?: Condition
  flag?: string
  documentRead?: string
  emailRead?: string
  pageVisited?: string
  evidence?: string
  connection?: { from: string; to: string; relationId?: string }
  deductionSolved?: string
  objectiveDone?: string
}

type Trigger = {
  id: string
  on: GameFact['type']
  match?: Record<string, unknown>
  when?: Condition
  run: Effect[]
  priority?: number
}
```

### 10.4. Objectives

```ts
type Objective = {
  id: string
  title: string
  description: string
  order: number
  completeWhen: Condition
  optional?: boolean
}
```

### 10.5. Интро на случай

1. Case Distribution инсталира случая (M6).
2. Hub-ът показва „Нов случай“.
3. `entry.introSceneId` се пуска като overlay.
4. След последната стъпка → `desk` + първа цел + нотификация.
5. Intro е skip-ваем; skip-ът прилага същите flags/objectives, но без presentation стъпките.

MVP интро: 3–5 стъпки (fade на 2–3 картинки + текст). Без сложни ефекти.

---

## 11. Investigation System

### 11.1. Три различни понятия

| Понятие | Какво е | Кой го създава | Може ли да се променя |
|---|---|---|---|
| **Evidence** | Открито доказателство (факт от света) | Story/Content при прочитане/добавяне | Не се трие; може да се маркира като „ново“ |
| **Connection** | Връзка между две улики, направена от играча | Играчът (pin + draw) | Да — добавя се и се премахва |
| **Deduction** | Логическо заключение, валидирано от системата | Правило в случая, задействано от условия | Веднъж решено, остава решено (по подразбиране) |

Това разделение дава свобода: играчът може да прави и маха връзки, без да „чупи“ открити заключения.

### 11.2. Модел

```ts
type Evidence = {
  id: string
  title: string
  summary: string
  kind: 'document' | 'photo' | 'testimony' | 'digital' | 'physical'
  sourceRef?: { type: 'document' | 'email' | 'page' | 'gallery'; id: string }
  media?: AssetRef
  tags?: string[]
}

type Connection = {
  id: string
  from: string               // evidence ID
  to: string                 // evidence ID
  relationId?: string        // опционално, от case-defined relations
}

type Deduction = {
  id: string
  title: string
  description?: string
  requires: {
    evidenceAll?: string[]
    evidenceAny?: string[]
    connections?: { from: string; to: string; relationId?: string }[]
    flags?: string[]
    deductions?: string[]
  }
  effects: Effect[]
  once?: boolean             // default true
  retractable?: boolean      // default false
  priority?: number
  hint?: string
}

// Край на случая: един или няколко възможни пътя.
type CaseSolution = {
  id: string
  alternatives: {
    id: string
    title?: string
    requires: {
      deductions?: string[]
      evidenceAll?: string[]
      flags?: string[]
    }
    outcomeSceneId?: string
    partialCredit?: number
  }[]
}
```

### 11.3. Отговори на важните въпроси

| Въпрос | Решение |
|---|---|
| Грешна връзка между две улики? | Разрешена е. Не дава наказание и не блокира. Правилата просто не я удовлетворяват. След N опита може да се покаже мека подсказка (по-късно). |
| Една улика в няколко дедукции? | Да, по дизайн. Уликата е факт; дедукциите са различни заключения. |
| Повторно изпълнение на дедукция? | Идемпотентно. `solved` сет + `appliedEffects` ключове. Ефектите не се прилагат втори път. |
| Премахване на връзка? | Да. По подразбиране вече решените дедукции **остават** решени (monotonic), за да не се губи прогрес. При `retractable: true` дедукцията може да се „свали“, ако връзката се махне. |
| Противоречиви доказателства? | Моделират се явно: дедукция/флаг `contradiction`, който показва конфликт и може да отключи допълнителна сцена. Системата не „съди“ автоматично кой е прав. |
| Няколко възможни решения? | `CaseSolution` поддържа `alternatives`; завършването на който и да е вариант може да приключи случая. MVP: един вариант. |

### 11.4. Оценка (детерминистична)

1. След релевантен факт (`EVIDENCE_ADDED`, `CONNECTION_ADDED/REMOVED`, `FLAG_SET`, `DOCUMENT_READ`...) се пуска evaluation.
2. Всички дедукции се сортират по `priority`, после по `id` (стабилно).
3. За всяка: проверява се `requires` срещу текущия state.
4. Ако е изпълнена и не е решена → маркира се `solved`, факт `DEDUCTION_SOLVED`, ефектите се превръщат в команди.
5. Ако е `retractable` и условията вече не са изпълнени → `unsolved` + ефект (по избор на случая).
6. Новите факти могат да задействат нови правила; processor-ът ги обработва в опашка с лимит.

### 11.5. MVP

- 5–8 улики, 1–2 дедукции, 1 ключова цел.
- Връзките се чертаят с SVG; drag на pin-ове.
- Без автоматично „позна“ — играчът трябва да направи връзката.
- Единствено решение.

---

## 12. Case Distribution (M6)

Модулът се създава едва когато стигнем до външни случаи. До тогава демо случаят се зарежда локално през Content System.

### 12.1. Модел на разпространение

- Всеки случай е **пакет**: `case.json` + `documents/` + `emails/` + `web/` + `characters/` + `media/` + `story/` + `investigation/`, архивиран като `case.zip`.
- **Registry** файл `index.json` изброява случаите и версиите.
- Registry-то и пакетите живеят в **отделно GitHub repo** (препоръчително), сервирано през **jsDelivr** (CORS + CDN + versioning) с fallback към `raw.githubusercontent.com`.
- MVP: един демо случай, генериран от `cases/`. До M6 се зарежда директно от Content System; след M6 минава през същия install pipeline като външните.

### 12.2. Registry формат

```json
{
  "registrySchemaVersion": 1,
  "cases": [
    {
      "id": "perfect-neighbor",
      "title": "The Perfect Neighbor",
      "version": "0.1.0",
      "engine": ">=0.1.0 <1.0.0",
      "manifestSchemaVersion": 1,
      "contentSchemaVersion": 1,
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

> `@<commit>` вместо `@main` е важна детайл: пинва конкретна версия и намалява риска от подмяна на registry-то. Виж §16.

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
  L->>V: validate case.json + content
  V-->>L: ok / errors
  L->>L: version checks (12.6)
  L->>DB: атомарен запис на case + assets
  L->>L: migrations (ако е update)
  L-->>UI: installed -> play intro
```

### 12.4. Правила

- **Никакъв отдалечен JS.** Пакетът съдържа само JSON/Markdown/статични HTML (без JS)/изображения/аудио.
- Всички файлове се валидират с Zod; непознати полета се отхвърлят или игнорират явно.
- `sha256` и `bytes` се проверяват преди инсталация.
- `engine` range, `manifestSchemaVersion` и `contentSchemaVersion` се проверяват по общия договор в §12.6.
- Инсталацията е **атомарна**: при грешка не оставя половин случай.
- Ъпдейт: запазва save-а, ако схемите са съвместими; иначе миграция или ясен warning.
- Деинсталация: трие case + assets, но пази save по избор.

### 12.5. Offline

- След инсталация текстовете са в IndexedDB, медията в Cache Storage.
- **Но:** пълният офлайн (включително app shell) изисква Service Worker. До M7 играта работи офлайн само ако вече е заредена; виж §18.

### 12.6. Версиониране и съвместимост (общ договор)

Има **седем различни версии**. Не се смесват и не се използват една вместо друга.

| Поле | Къде живее | Какво описва | Кой го вдига |
|---|---|---|---|
| `registrySchemaVersion` | `index.json` (top-level) | Формат на registry файла | Engine |
| `manifestSchemaVersion` | `case.json` + registry entry | Формат на `case.json` | Engine |
| `contentSchemaVersion` | `case.json` + registry entry + save | Формат на content entity схемите (Document, Email, Character, WebPage, Evidence, Deduction, Scene, Trigger...) | Engine |
| `engine` (semver range) | `case.json` + registry entry | С кои engine версии работи случаят | Автор на случая |
| `version` (case semver) | `case.json` + registry entry | Версия на съдържанието на случая | Автор на случая |
| `saveSchemaVersion` | `SaveGame` | Формат на save файла | Engine |
| `engineVersion` | `SaveGame` | Кой engine е писал save-а (диагностика и миграции) | Engine |

Ключови разграничения:

- **`manifestSchemaVersion` ≠ версия на случая.** Вдига се само когато се промени *формата* на `case.json` (полета, структура).
- **`contentSchemaVersion` ≠ версия на случая.** Вдига се, когато се промени *формата* на content entity-тата. Всички случаи, които използват новите полета, трябва да декларират новата стойност.
- **`version` (case semver)** е версията на *съдържанието*: нов документ, поправена печатна грешка, баланс. Не променя схемите.
- **`engine`** е *диапазон*, който случаят поддържа, а `engineVersion` в save-а е *конкретната* версия, която го е записала.
- **`contentSchemaVersion` е едно глобално число** за всички content entity-та (документ, имейл, герой, страница, улика, дедукция, сцена, trigger). Не версионираме всяка схема поотделно — иначе комбинациите стават неуправляеми.

#### Engine константи (M0)

```ts
const ENGINE_VERSION = '0.1.0'
const SUPPORTED_REGISTRY_SCHEMAS = [1]
const SUPPORTED_MANIFEST_SCHEMAS = [1]
const SUPPORTED_CONTENT_SCHEMAS = [1]   // по-стари се нормализират с read-time adapters
const CURRENT_SAVE_SCHEMA = 1
```

#### Правила за съвместимост

| Проверка | Кога | При несъвместимост |
|---|---|---|
| `registrySchemaVersion` | при fetch на registry | Отказ + „обнови играта“ |
| `engine` range | преди install и преди старт | Отказ; предложение за ъпдейт |
| `manifestSchemaVersion` | при install (след unzip) | Отказ |
| `contentSchemaVersion` (install) | при install | По-стар + adapter → нормализация; по-нов → отказ |
| `contentSchemaVersion` (save) | при load | Save по-стар + adapter → миграция; save по-нов → отказ (downgrade) |
| `saveSchemaVersion` | при load | Миграционна верига; ако липсва → диалог |
| `caseVersion` | при update / load | Reference integrity check; при липсващи ID-та → диалог |

Допълнително:

1. **Registry entry vs manifest:** `manifestSchemaVersion` и `contentSchemaVersion` в registry-то трябва да съвпадат с тези в `case.json` вътре в пакета. Разминаване → отказ (stale registry или подмяна).
2. **По-нов save срещу по-стар случай:** downgrade не се поддържа автоматично. Играчът избира: запази старата версия на случая (ако е инсталирана) или започни наново.
3. **Същият `contentSchemaVersion`, различна `caseVersion`:** пуска се reference integrity check върху всички ID-та в save-а (документи, имейли, улики, цели, сцени, връзки). Ако всичко съществува → продължава; иначе → диалог.
4. **Никакъв тих reset.** Липсваща миграция или липсващ ID винаги води до ясен диалог с опции.

#### Кой притежава миграциите

- **Engine** притежава:
  - `domain/persistence/migrations.ts` — `saveSchemaVersion` верига `vN → vN+1`;
  - `domain/content/adapters.ts` — read-time нормализация на по-стари `contentSchemaVersion` към текущата.
- **Case пакетът не носи код за миграции.** Той само декларира версии и вдига `version`. Това е следствие от правилото „без отдалечен JS“.
- Ако case премахне ID, което save-ът ползва, и няма adapter → диалог, не crash.

#### Кога се вдига кое

| Промяна | Вдига се |
|---|---|
| Нов/редактиран документ, имейл, сцена, улика | `version` (case semver) |
| Промяна във формата на content entity | `contentSchemaVersion` (engine) + всички засегнати случаи |
| Промяна във формата на `case.json` | `manifestSchemaVersion` (engine) |
| Промяна във формата на `index.json` | `registrySchemaVersion` (engine) |
| Промяна във формата на `SaveGame` | `saveSchemaVersion` (engine) + миграция |
| Нов engine release | `engineVersion`; при нужда — нови поддържани schema диапазони |

---

## 13. Persistence и версии

### 13.1. IndexedDB stores

| Store | Ключ | Стойност |
|---|---|---|
| `cases` | `caseId` | manifest + install meta |
| `caseFiles` | `caseId + path` | текстови файлове |
| `saves` | `caseId + slot` | SaveGame |
| `settings` | key | настройки |
| `registryCache` | url | последен index.json |

### 13.2. Cache Storage

- Медия на инсталирани случаи (`case-assets-v1`).
- Ключове: `caseId/assetPath`.

### 13.3. SaveGame (подсилен)

```ts
type SaveGame = {
  saveSchemaVersion: number       // формат на този save (виж §12.6)
  engineVersion: string           // кой engine го е писал
  contentSchemaVersion: number    // content схема на случая при записа
  caseId: string
  caseVersion: string             // semver на съдържанието на случая
  createdAt: string
  updatedAt: string

  story: {
    flags: Record<string, unknown>
    completedScenes: string[]
    scene?: {
      sceneId: string
      cursor: number
      waitingFor?: 'advance' | 'choice'
      choiceId?: string
    }
    objectives: Record<string, 'active' | 'done' | 'failed'>
  }

  investigation: {
    evidenceIds: string[]
    pinned: { evidenceId: string; x: number; y: number }[]
    connections: Connection[]
    deductions: Record<string, 'solved'>
  }

  reading: {
    documents: string[]
    emails: string[]           // threadId/messageId
    pages: string[]
  }

  mailbox: {
    receivedThreads: string[]  // ADD_EMAIL; разграничено от прочетените (reading.emails)
  }

  phone: {
    unlockedApps: string[]
    unlockedUrls: string[]
    notificationsRead: string[]
  }

  navigation: {
    mode: 'desk' | 'phone'
    phoneAppId?: string
    phoneRoute?: string
  }

  appliedEffects: string[]     // idempotency ключове на приложени ефекти
  commandSeq: number           // последна обработена команда (за debug/replay)
}
```

### 13.4. Autosave

- След **всяка успешно приложена персистентна команда** (debounce ~800ms).
- Допълнително при `visibilitychange` → hidden и `pagehide` (за мобилни браузъри).
- Autosave listener е абонат на факти, но записва **snapshot от store**, не собствени данни.

### 13.5. Миграции

- `saveSchemaVersion` се вдига при промяна на формата на save-а.
- `domain/persistence/migrations.ts` съдържа верига `vN → vN+1`; всяка стъпка е чиста функция `SaveGameVn → SaveGameVn+1`.
- `domain/content/adapters.ts` нормализира по-стари `contentSchemaVersion` стойности към текущата при четене (без промяна на файловете на случая).
- При load се проверяват подред: `saveSchemaVersion` → `contentSchemaVersion` → `caseVersion` (reference integrity). Пълните правила са в §12.6.
- Ако няма миграция или липсва референция → **ясен диалог** с опции (запази стара версия / нов save / export). Никога тих reset.
- Case пакетите не носят миграционен код; те само декларират версии.

### 13.6. Replay защита (критично)

При зареждане на save:

1. State се хидрира **преди** да се включат rule listener-ите (`hydrating` флаг).
2. Не се emit-ват факти за вече прочетени документи, добавени улики и завършени сцени.
3. `appliedEffects` пази ключовете на еднократните ефекти; повторното им прилагане е no-op.
4. Intro не се пуска отново, ако `completedScenes` съдържа неговия ID.
5. Текуща сцена се възстановява от `story.scene.cursor`; ако е била в избор — чака избор, не преиграва.
6. Навигацията се възстановява от `navigation`, но ако app вече не е отключен → fallback към desk.

---

## 14. Content System и authoring workflow

### 14.1. Формат

- **Език:** всичко — UI, случаи, документи, имейли, страници — е на **български**. ID-та и ключовете са езиково неутрални.
- **Документи/имейли/страници:** Markdown + frontmatter/JSON + custom directives. Без HTML, без JS.
- **Герои, улики, връзки, дедукции, сцени:** JSON/YAML, валидирани със Zod.
- **Медия:** WebP/AVIF + при нужда PNG/JPEG fallback; аудио MP3/OGG по-късно.
- **HTML страници:** в MVP **не се поддържат**. Всички „сайтове“ са Markdown, рендирани от нашия renderer. Ако по-късно потрябва статичен HTML — само без JS, в sandbox (виж §16).

### 14.2. Workflow на автора

1. Създава папка `cases/<case-id>/`.
2. Пише `case.json` (мета, entry).
3. Слага документи в `documents/`, имейли в `emails/`, страници в `web/`, герои в `characters/`, медия в `media/`.
4. Пише `story/intro.json` + `story/triggers.json`.
5. Дефинира улики, връзки, дедукции и решение в `investigation/`.
6. Пуска `npm run case:validate -- <case-id>` (Zod + broken refs + duplicate IDs).
7. Пуска `npm run case:pack -- <case-id>` → пакет + sha256.
8. Качва в cases repo → registry-то се обновява.

### 14.3. Валидация

- Всички референции (`authorId`, `attachments`, `evidenceId`, asset пътища) се проверяват.
- Липсващ файл = build error, не тихо счупена игра.
- Дублирани ID-та = error.
- Непознати полета = error (strict schema).

### 14.4. Бъдещи authoring tools

- Zod схемите са single source; от тях се генерира **JSON Schema** за autocomplete в редактор.
- Възможен е лек case editor по-късно (форма за мета, списък документи, visual triggers), но **не е MVP**.
- Схемите трябва да са удобни за генериране от tool, не само за ръчно писане (стабилни ID-та, явни ref-ове, без скрити default-и).

---

## 15. Анимации

### 15.1. MVP

- **GSAP** само в **Animation Controller**: intro стъпки, бюро ↔ телефон преход, notification toast, app отваряне/затваряне.
- **CSS** за: hover/press, fade, skeleton, badge pulse, redaction reveal.
- Всичко с `prefers-reduced-motion` fallback (instant/fade).
- Skip бутон за intro; skip прилага състоянието, не само визуално прескача.
- Без звук, без частици, без 3D.

### 15.2. По-късно

- GSAP timeline-и за по-богати cutscene-и (camera, glitch, typewriter).
- Motion за layout/gesture анимации (app icon → screen).
- Three.js за 1–2 изолирани момента (3D доказателство, CRT ефект).
- Rive/Lottie, ако има векторни анимации от артиста.
- Howler.js за звук и ambience.

### 15.3. Технически правила

- Всяка GSAP анимация в `gsap.context()` и cleanup при unmount.
- Не анимираме layout-свойства; само `transform`/`opacity`.
- Пауза на анимации при скрит таб.
- Никакви безкрайни анимации зад текстове за четене.
- Story Interpreter не знае за GSAP; само подава семантични стъпки.

---

## 16. Сигурност и доверие към свалено съдържание

Тъй като случаите идват от GitHub, третираме ги като **полу-доверени**.

### 16.1. Trust model

| Механизъм | Какво гарантира | Какво НЕ гарантира |
|---|---|---|
| HTTPS | Транспортна цялост | Произход на съдържанието |
| SHA-256 | Пакетът не е повреден/променен спрямо registry записа | Че registry записът е автентичен |
| Semver + schema | Съвместимост | Добронамереност |
| Пиннат git commit | Конкретна версия на registry-то | Подмяна на commit-а в upstream |
| Цифров подпис (бъдеще) | Произход и автентичност | — |

> **Важно:** SHA-256 е проверка за **цялост**, не за **произход**. Ако някой подмени пакета и едновременно подмени hash-а в registry-то, проверката минава. За MVP разчитаме на доверен registry URL; при публично разпространение добавяме подписване (ed25519) с вграден public key.

### 16.2. ZIP защити (задължителни в Case Loader)

- Отхвърляне на:
  - абсолютни пътища (`/`, `C:\`), `..`, backslash, NUL, drive letters;
  - symlinks и hardlinks;
  - дублирани пътища и case-insensitive колизии;
  - encrypted entries.
- Allowlist за пътища: `^[a-z0-9][a-z0-9._/-]*$` (lowercase, без интервали).
- Лимити (конфигурируеми):
  - max брой entries: **2000**;
  - max размер на файл: **10 MB**;
  - max общ uncompressed размер: **100 MB**;
  - max compression ratio: **100:1**;
  - max дължина на текст: **1 MB** на документ.
- Валидация на всеки път срещу списъка във `case.json`; непознат файл → отказ.
- Разархивиране със **стриктно отчитане на размера** (не разчитаме на zip header-а).
- Атомарност: разархивира се във временен namespace; при грешка се изтрива.

### 16.3. HTML и Markdown

- **MVP: без HTML в случаите.** Само Markdown, рендиран от нашия renderer.
- Markdown: `react-markdown` + `rehype-sanitize`; raw HTML е забранен.
- Custom directives се рендират от **наши** компоненти с allowlist на props.
- Ако по-късно има статичен HTML:
  - `sandbox=""` (без `allow-scripts`, без `allow-same-origin`);
  - CSP: `default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'`;
  - `referrerpolicy="no-referrer"`, без top navigation;
  - **никакъв** `postMessage` bridge в MVP на HTML страниците.
- Ако някога потрябва JS в страниците → отделно решение + подписване + sandbox с уникален origin; не се допуска по подразбиране.

### 16.4. Други

- Zod валидация на всеки файл; strict schema.
- Лимити за брой/размер на медия.
- Без мрежови заявки от страна на случай-а.
- Registry host allowlist в настройки (за custom registry).

---

## 17. Debug и Game Event Replay

Инструменти, които се строят рано, защото спестяват дни при сложни случаи.

### 17.1. Command/Event Log

- Ring buffer (напр. последните 1000 записа) в `lib/event-log.ts`.
- Всеки запис: `seq`, timestamp, `source`, command/fact, преди/след (минимален diff), причина (кое условие е изпълнено), приложени ефекти.
- В dev mode: панел с филтри по тип, case ID, source.
- Export като JSON за bug report.

### 17.2. „Защо не се отключи?“

- Inspector за дадена цел/дедукция: показва `requires` и кое условие е изпълнено/не е.
- Показва последните факти, които са релевантни.
- Показва дали ефектът вече е приложен (idempotency) и защо е пропуснат.

### 17.3. Replay

- Save + command log + content версия → детерминистично възпроизвеждане.
- Replay режим в dev: стъпка по стъпка, без анимации.
- Това е възможно само защото командите са сериализуеми и handler-ите са детерминистични (§6).

---

## 18. Responsive, достъпност и производителност

### 18.1. Responsive

- **Телефонът** е с фиксиран aspect ratio и се скалира; на mobile е fullscreen.
- **Бюрото** е responsive: на десктоп виждаш сцената + телефон; на mobile — сцената, а телефонът се отваря fullscreen.
- Quick switch бюро ↔ последен app (виж §2).
- Touch зони ≥ 44×44 px; жестовете имат алтернатива с бутон.

### 18.2. Достъпност

- Keyboard: Tab навигация, Enter/Space, Esc за назад.
- Focus management при смяна на app/екран; връщане на фокуса при затваряне на modal.
- `prefers-reduced-motion`; skip на всички cutscene-и.
- Контраст, font scaling, screen reader labels за phone chrome.
- Text-heavy игра → ясна типография, четим размер, без дребни hitbox-ове.

### 18.3. Производителност

- WebP/AVIF, responsive размери, lazy loading, preload на следващите scene assets.
- Cap на DPR за тежки визуализации (по-късно).
- Пауза на анимации при скрит таб.
- Бюджет: начален JS ≤ ~250 KB gzip (без lazy apps); всяка нова зависимост се обосновава.
- Без безкрайни `requestAnimationFrame` цикли; GSAP само при активна сцена.

### 18.4. Офлайн

- IndexedDB + Cache API пазят случаи и медия.
- **Пълен офлайн** (app shell) изисква **Service Worker**; планира се за M7/PWA.
- Дотогава: прогресът се пази при затваряне на таба (`pagehide` autosave), но самото приложение може да не зареди без мрежа.

---

## 19. Вертикален срез (demo)

**Цел:** да докаже целия pipeline с минимум съдържание.

```text
Boot → Menu → Hub (демо случай) → Intro (3 стъпки)
  → Desk (папка + телефон)
  → Phone → Email от „Агент Маршал“ (инструкции + прикачен документ)
  → отваряне на документа → прочитане
  → улика се добавя → цел „Прегледай доклада“ е изпълнена
  → нотификация „Нова улика“ → Desk / дъска
  → свързване на 2 улики → дедукция → край на среза
```

**Acceptance criteria:**

- Работи на телефон и десктоп.
- Back бутонът се държи коректно (един history owner).
- Save/load връща точно състоянието (след M5).
- Няма hardcode-нат текст на случая в компоненти.
- `npm run build` минава; `npm test` минава.
- Command log показва цялата верига `READ_DOCUMENT → DOCUMENT_READ → ADD_EVIDENCE → EVIDENCE_ADDED → COMPLETE_OBJECTIVE → OBJECTIVE_COMPLETED`.

> Срезът е напълно играем след M4 (in-memory). След M5 става и персистентен.

---

## 20. Milestones

| # | Milestone | Какво получаваме |
|---|---|---|
| **M0** | **Foundation** | Проект, зависимости, конфигурации, основни типове/схеми, command pipeline скелет + тестове. Без UI. |
| **M1** | **Core UI** | Desk сцена (placeholder), Phone Shell, lock/home, навигация с един history owner, app registry stubs |
| **M2** | **Content** | Document/Email/WebPage renderers, demo case fixture, Email/Browser/Gallery/Files минимално |
| **M3** | **Story** | Story Interpreter, presenter, animation controller, intro overlay, objectives, triggers |
| **M4** | **Investigation** | Evidence, board, connections, deductions, solutions |
| **M5** | **Persistence** | IndexedDB, save/load, autosave, migrations, replay защита |
| **M6** | **Case Distribution** | Registry, download, ZIP защити, install/update/uninstall, offline content |
| **M7** | **Polish** | По-добри анимации, звук, accessibility, PWA/Service Worker, втори случай |

> M6 може да върви паралелно след M2, защото зависи основно от Content схемите. M5 идва след M4, за да знаем какво точно пазим.

---

## 21. M0 Foundation checklist (задачата за изпълнение)

M0 е **само основата**, не играта.

1. `npm create vite@latest . -- --template react-ts`
2. Зависимости:
   - runtime: `react react-dom react-router-dom zustand zod gsap react-markdown remark-gfm remark-directive rehype-sanitize idb fflate clsx`
   - dev: `eslint prettier vitest @testing-library/react @testing-library/jest-dom jsdom @playwright/test`
3. `tsconfig` strict + path alias `@/*`.
4. ESLint + Prettier конфигурация.
5. Минимален `src/app` (празен shell, error boundary).
6. `src/domain/game/`:
   - `types.ts` — `GameCommand`, `GameFact`, `Effect`, `GameState`;
   - `processor.ts` — минимален dispatch loop;
   - `store.ts` — Zustand store (setters не се експортват);
   - unit тестове за `dispatch → state → fact → effect command` верига (с тестово правило);
   - **terminology guard test** — всеки `Effect` сочи към съществуваща команда; всяка state-changing команда има факт (§6.5).
7. `src/domain/content/` — Zod схеми за Document/Email/Character/WebPage/CaseManifest + тестове.
8. `src/lib/` — ids, clock, assert, event log (ring buffer), `versions.ts` с константите от §12.6.
9. `src/styles/` — tokens + globals.
10. `npm run dev` показва празен shell; `npm run build`, `npm run lint`, `npm test` минават.

**Не в M0:** phone shell, apps, demo case, renderers, IndexedDB, case loader, анимации, празни папки за бъдещи модули.

**Definition of Done за M0:** проектът се билдва и тества; command pipeline-ът има работещ unit тест; няма UI обещания.

---

## 22. Отхвърлени алтернативи

| Алтернатива | Защо не |
|---|---|
| Поредица от статични HTML страници | Няма общ state, трудно свързване на улики, всеки случай = нов сайт |
| Всичко в един iframe „браузър“ | Губим контрол над навигация, нотификации и save; чупливо |
| Phone-only (без бюро) | По-бедно усещане, няма естествено място за дъска и хартия |
| Three.js като основа | Тежко за mobile, лош текст, бавна разработка |
| XState за всичко | Overkill; rules + commands са по-подходящи за разследване |
| Backend + акаунти | Не е нужно за single-player; добавя разходи и сложност |
| Динамичен JS в случаите | Сигурност, debugging, версии, непредвидимост |
| 8 отделни store-а от ден 1 | Cross-store зависимости, дублирани ефекти, труден debug |
| Story система, която вика GSAP | Смесва логика и презентация; сменяемостта на визията става скъпа |
| Два history owner-а (React Router + PhoneRouter) | Back бутоните си пречат; непредвидима навигация |
| `script-src 'unsafe-inline'` за case HTML | Противоречи на „без изпълним код“; разширява атаката |

---

## 23. Решения и отворени въпроси

| # | Въпрос | Моята препоръка | Статус |
|---|---|---|---|
| 1 | Бюро + телефон vs phone-only | **Хибрид, минимално бюро** | **Прието** |
| 2 | Отделно GitHub repo за случаи | **Да, `cases` repo + jsDelivr; може да започне в същото repo и да се отдели в M6** | Прието принципно |
| 3 | Доверие към свалено съдържание | **Само декларативно, без JS** | **Прието** |
| 4 | Формат на документите | **Markdown + директиви** | **Прието** |
| 5 | Стилове | **CSS Modules + tokens** | **Прието** |
| 6 | Save модел | **Autosave, 1 слот/случай; ръчни слотове по-късно** | **Прието** |
| 7 | Език | **Български за UI, случаи и съдържание** | **Прието** |
| 8 | Ориентация | **Портрет като начална хипотеза; финалното решение — след тест на телефон и десктоп** | Отложено |
| 9 | Подписване на case пакети | **По-късно, преди публично разпространение (M6+)** | **Прието** |
| 10 | Типизирани връзки (relationId) | **Схемата ги позволява; MVP без типове** | **Прието** |

---

## 24. Промени в документа

| Версия | Дата | Промяна |
|---|---|---|
| 0.1 | 2026-12-05 | Първа чернова: стек, слоеве, Desk+Phone, engine-и, case loader, MVP |
| 0.2 | 2026-12-06 | Ревизия по експертно ревю: 5 модула вместо много engine-и; 4 store-а; Zustand като единствен source of truth + команден pipeline; Event Bus само за факти; Evidence/Connection/Deduction разделение; Story Interpreter отделен от presentation/GSAP; подсилен Save с версии, idempotency и replay защита; ясен history owner; `rehype-sanitize`; без JS в HTML; ZIP защити; единствен източник на cases + генериран demo пакет; M0 → Foundation и нови milestones; debug/replay; authoring и a11y/perf изисквания |
| 0.3 | 2026-12-06 | Затворени решения: български език за UI, случаи и съдържание; ориентацията се решава след тест; подписване и типизирани връзки приети |
| 0.4 | 2026-12-06 | Единна командна терминология (команда/факт/ефект) с guard test; пълен версионен договор и правила за съвместимост между registry, manifest, content, engine и save. M0 уточнения: `ADD_EVIDENCE.origin` (без колизия с command `source`); `mailbox.receivedThreads` за получени имейли |
