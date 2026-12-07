# Архитектура на играта v2

**Статус:** Чернова за преглед (v2.0)
**Дата:** 2026-12-06
**Замества:** игралната част на `ARCHITECTURE.md` v0.4 (discovery, story, UI насочване).
**Запазва:** техническите решения на v1, освен където е отбелязано изрично.

> Тази версия е направена по `REWORK.md`: играта е разследване, в което играчът сам
> открива истината от документите. UI не го води за ръка, няма известия и няма
> списък с цели, които да се зачеркват.

---

## 0. TL;DR

- **Discovery-first, не objective-driven.** Прогресът идва от знанията на играча, не от отметки в UI.
- **Без известия и без цели.** Няма toasts, badges, unread dots, objective tracker или completion процента.
- **Прочетеното не е прогрес.** Фактите за прочетено/посетено се пазят само за save и debug; game правила не могат да зависят от тях.
- **Съдържанието е пъзелът.** Документите се свързват помежду си: частични линкове, кодове, изчисления, аудиозаписи, логин екрани.
- **Браузърът няма bookmarks.** Играчът въвежда адреси, коит�� е извел от материалите.
- **Скрити слоеве.** Някои документи и страници не се показват никъде в списък; до тях се стига чрез линк, път или парола.
- **Техническата основа на v1 остава:** React Router като един history owner, Zustand command pipeline, декларативно съдържание без отдалечен JS, Zod валидация, IndexedDB save, a11y и debug/replay.

---

## 1. Какво се променя спрямо v1

| Област | v1 | v2 |
|---|---|---|
| Насочване | Objectives + triggers + notifications | Никакво насочване от UI |
| Известия | `NOTIFY` команда и toasts | Премахнати от играта |
| Цели | `OBJECTIVE_*` и tracker | Премахнати |
| Прочетено | Движи story правила | Само save/debug, забранено в правила |
| Story | Сцени, triggers, objectives | Само сцени (intro/outro/cutscene) |
| Browser | Списък с „изв��стни адреси“ | Само адресна лента; нищо не се показва |
| App unlocks | Story отключва приложения | Всички приложения са налични от начало |
| Скрито съдържание | `unlockedByDefault`, conditions | `placement: hidden`, URL пътища, gates |
| Медия | Картинки | Картинки + аудио записи |
| Пароли | Няма модел | Login gates с проверка на име и парола |
| Край на случая | Objective done | Играчът подава заключение, което се валидира |
| Milestone M3 | Story | Discovery (преработен) |

---

## 2. Визия и принципи

Играта е разследване, в което играчът чете документи, рови в чужд(и) телефон(и) и сам стига до заключение. Телефонът и бюрото са интерфейси към разследването.

Принципи v2:

1. **Откриването е играта.** Най-важната механика е как играчът намира информация и я свързва, а не как следва показан маршрут.
2. **UI не подсказва.** Никакви маркери „ново“, „непрочетено“, „заключено“, никакви цели и прогрес.
3. **Честност на пъзела.** Всяка загадка има решение, извлечимо от материалите. Липсата на подсказка не значи липса на ��огика.
4. **Content-first.** Случаите са данни (Markdown + JSON + assets), не код. Нов случай не изисква промяна по UI.
5. **Data-driven, not code-driven.** Никакъв `eval` и никакъв отдалечен `import()`.
6. **Един engine, много случаи.**
7. **Диегетичност.** Всичко във вселената на играта: фалшиви сайтове, логин форми, „счупени“ страници, аудио записи. Meta UI има само в меню и настройки.
8. **Минимализъм сега, разширяемост после.**
9. **Едно място за промяна.** Всяка промяна на състоянието минава през команда.
10. **Играчът може да се загуби.** Това е умишлено: документите и средата дават всичко нужно, но не подреждат пътя.

---

## 3. Основен цикъл на играта

```text
Четеш документ
      │
      ▼
Откриваш частица: линк, код, дата, име, противоречие
      │
      ▼
Правиш хипотеза (на ум или на хартия извън приложението)
      │
      ▼
Проверяваш я в средата: въвеждаш URL, отваряш страница, слушаш запис, пробваш парола
      │
      ▼
Средата отговаря диегетично: нова страница, отказ, 404, друг документ
      │
      ▼
Свързваш с друг документ и продължаваш
      │
      ▼
Стигаш до заключение и го подаваш
```

Няма стъпка „целта е изпълнена, ето следващата“. Играчът не вижда прогрес, освен собствените си знания.

---

## 4. UX модел: Бюро + Телефон

Запазва се хибридът от v1.

```text
┌──────────────────────────── Бюро (Desk) ─────────────────────────────┐
│  Папка на случая   Печатни документи   Снимки   Дъска с улики         │
│                                                                      │
│                        ┌──────────────┐                              │
│                        │   Телефон    │                              │
│                        └──────────────┘                              │
└──────────────────────────────────────────────────────────────────────┘
                                 │
                                 ▼
┌──────────────────────────── Phone OS ─────────────────────────────────┐
│  Lock Screen → Home → Email / Browser / Gallery / Files / Contacts     │
└─���────────────────────────────────────────────────────────────────────┘
```

- **Desk** е физическият слой: папка с материали, снимки, дъска. Без бележник с цели.
- **Phone** е устройството: имейл, браузър, галерия, файлове, контакти.
- **Cutscene/Intro** е overlay над всичко, само за intro/outro.
- **Quick switch** бюро ↔ телефон остава.

### Правило за UI: „нищо не намига“

Забранено в игралния UI:

- тостове и нотификации;
- badge-и и unread точки;
- списъци със „заключени“ или „предстоящи“ неща;
- прогрес бар или completion процент;
- бутони „подсказка“;
- автоматично маркиране на прочетено.

Разрешено:

- меню, настройки, back навигац��я;
- skip на интро;
- диегетични съобщения вътре в страниците (напр. „Грешна парола“).

---

## 5. Модули и слоеве

### 5.1. Модули (MVP)

| # | Модул | Отговорност | Къде живее |
|---|---|---|---|
| 1 | **Game State** | Единствен state, команди, факти, processor, selectors | `src/domain/game/` |
| 2 | **Content System** | Zod схеми, зареждане, renderers (документ/страница/хартия/аудио) | `src/domain/content/` + `src/renderers/` |
| 3 | **Discovery System** | URL резолвиране, скрити пътища, login gates, аудио достъп | `src/domain/discovery/` |
| 4 | **Investigation System** | Дъска с улики, връзки, подаване на заключение | `src/domain/investigation/` |
| 5 | **Scene System** | Intro/outro/cutscene последователности (без цели и triggers за прогрес) | `src/domain/story/` |
| 6 | **Persistence** | IndexedDB, saves, autosave, миграции | `src/domain/persistence/` |

**Case Distribution** остава отделен модул за M6.

> Scene System наследява `src/domain/story/` от v1. Името на папката може да остане `story`, но отговорността е само presentation на сцени.

### 5.2. Слоеве

```mermaid
flowchart TD
  UI[UI: Modes / Phone / Desk] -->|dispatch| CMD[Game State: Commands]
  CMD --> ST[(Zustand State)]
  ST -->|read| UI
  CMD -->|commit| FACTS[Facts / Event Bus]
  FACTS --> DISCOVERY[Discovery System]
  FACTS --> SCENE[Scene System]
  FACTS --> SAVE[Persistence / Autosave]
  FACTS --> DEBUG[Debug Log]
  DISCOVERY -->|effect commands| CMD
  SCENE -->|effect commands| CMD
  CONTENT[Content System] --> ST
  CONTENT --> UI
```

| Слой | Отговорност | Не прави |
|---|---|---|
| **UI / Modes / Apps** | Рендер, input, локални визуални състояния | Не пише в store; не решава gameplay логика |
| **Game State** | State, команди, факти, processor, selectors | Не знае за React, GSAP или DOM |
| **Discovery System** | Решава кой URL/документ/медия е достъпен и какви ефекти следват от gate | Не рендира; не пази прогрес |
| **Investigation System** | Оценява подадено заключение и дъската | Не подсказва; не авто-маркира решения |
| **Scene System** | Изпълнява сцени стъпка по стъпка | Не отключва съдържание по „прочетено“ |
| **Content System** | Схеми, зареждане, рендериране | Не пази game progress |
| **Persistence** | Запис/възстановяване, миграции | Не решава gameplay |

Правилото остава: **UI dispatch-ва команди; processor-ът решава; store-ът пази; Event Bus-ът само съобщава.**

---

## 6. Game State и Command Pipeline

### 6.1. Правила (запазени от v1)

1. Zustand е единственият източник на истина.
2. Всички промени минават през команда.
3. Event Bus носи само факти, не състояние.
4. Абонатите на факти не пишат state; само enqueue-ват команди.
5. Командите са сериализуеми и детерминистични.
6. Идемпотентност чрез `appliedEffects`.
7. Защита от безкраен цикъл с лимит и depth guard.

### 6.2. Ново правило: reading facts са inert

> **Задължително:** `DOCUMENT_READ`, `EMAIL_READ` и `PAGE_VISITED` не могат да бъдат
> причина за отключване, завършване или промяна на достъпно съдържание.

Тези факти остават, за да може save-ът да възстанови къде е бил играчът и за debug лог. Case валидаторът трябва да отхвърля правила, които реагират на тях.

### 6.3. Pipeline

```mermaid
flowchart LR
  UI[UI / Apps / Desk] -->|dispatch command| Q[Command Queue]
  Q --> P[Command Processor]
  P -->|validate + apply| S[(Zustand State)]
  P -->|commit| F[Facts / Event Bus]
  F --> R1[Discovery Rules]
  F --> R2[Scene Rules]
  F --> AU[Autosave]
  F --> LOG[Debug Log]
  R1 -->|effect commands| Q
  R2 -->|effect commands| Q
```

Пример (без цели и известия):

```text
UI: dispatch(OPEN_URL { url: "https://records.example/incident/4b" })
  → state: browser.visited += normalized url
  → fact: URL_OPENED { url, pageId }
  → Discovery rule: page is public → no effects
  → UI renders the page

UI: dispatch(OPEN_URL { url: "https://records.example/incident/4b/admin" })
  → fact: URL_OPENED { url, pageId: "records-admin" }
  → Discovery rule: page has a login gate → state: pendingGate = "records-admin"
  → UI renders the login form (no toast)

UI: dispatch(SUBMIT_LOGIN { gateId: "records-admin", username: "wade", password: "0602" })
  → fact: GATE_SOLVED { gateId }
  → Discovery rule: effect revealDocument("doc-hidden-internal")
  → command: REVEAL_DOCUMENT
  → fact: DOCUMENT_REVEALED
```

### 6.4. Store-ове

| Store | Персистентен? | Съдържа |
|---|---|---|
| `useGameStore` | Да (чрез save) | caseId, reading, browser history (вътрешен списък за резолвиране), gate attempts/solved, revealed content, board state, scene cursor, flags, appliedEffects |
| `useSessionStore` | Не | текущ режим, phone transition state, отворен app, overlay state |
| `useLibraryStore` | Да (мета) | инсталирани случаи, registry cache, активен случай |
| `useSettingsStore` | Да | звук, reduced motion, език, registry URL |

Без `notifications` store. Без objective state.

### 6.5. Команди и факти v2

```ts
type GameCommand =
  // player intents
  | { type: 'START_CASE'; caseId: string }
  | { type: 'READ_DOCUMENT'; documentId: string }
  | { type: 'OPEN_EMAIL'; threadId: string; messageId: string }
  | { type: 'OPEN_URL'; url: string }
  | { type: 'LISTEN_AUDIO'; audioId: string }
  | { type: 'SUBMIT_LOGIN'; gateId: string; username: string; password: string }
  | { type: 'SUBMIT_SOLUTION'; solutionId: string; answers: Record<string, string> }
  // scene/presentation
  | { type: 'START_SCENE'; sceneId: string }
  | { type: 'ADVANCE_SCENE' }
  | { type: 'SKIP_SCENE' }
  | { type: 'CHOOSE_OPTION'; choiceId: string }
  // system effects
  | { type: 'REVEAL_DOCUMENT'; documentId: string }
  | { type: 'REVEAL_THREAD'; threadId: string }
  | { type: 'SET_FLAG'; flag: string; value?: unknown }
  | { type: 'ADD_EVIDENCE'; evidenceId: string; origin?: string }
  | { type: 'PIN_EVIDENCE'; evidenceId: string; x: number; y: number }
  | { type: 'CONNECT_EVIDENCE'; from: string; to: string; relationId?: string }
  | { type: 'REMOVE_CONNECTION'; connectionId: string }
  | { type: 'RECORD_APP_OPEN'; appId: string }

type GameFact =
  | { type: 'CASE_STARTED'; caseId: string }
  | { type: 'DOCUMENT_READ'; documentId: string }
  | { type: 'EMAIL_READ'; threadId: string; messageId: string }
  | { type: 'URL_OPENED'; url: string; pageId?: string }
  | { type: 'AUDIO_LISTENED'; audioId: string }
  | { type: 'GATE_SOLVED'; gateId: string }
  | { type: 'GATE_REJECTED'; gateId: string }
  | { type: 'DOCUMENT_REVEALED'; documentId: string }
  | { type: 'THREAD_REVEALED'; threadId: string }
  | { type: 'SOLUTION_ACCEPTED'; solutionId: string }
  | { type: 'SOLUTION_REJECTED'; solutionId: string }
  | { type: 'EVIDENCE_ADDED'; evidenceId: string }
  | { type: 'EVIDENCE_PINNED'; evidenceId: string }
  | { type: 'CONNECTION_ADDED'; connectionId: string; from: string; to: string }
  | { type: 'CONNECTION_REMOVED'; connectionId: string }
  | { type: 'SCENE_STARTED'; sceneId: string }
  | { type: 'SCENE_ADVANCED'; sceneId: string; cursor: number }
  | { type: 'SCENE_SKIPPED'; sceneId: string }
  | { type: 'CHOICE_MADE'; sceneId: string; choiceId: string }
  | { type: 'SCENE_FINISHED'; sceneId: string }
  | { type: 'APP_OPENED'; appId: string }
  | { type: 'FLAG_SET'; flag: string; value?: unknown }
```

**Премахнати спрямо v1:** `START_OBJECTIVE`, `COMPLETE_OBJECTIVE`, `NOTIFY`, `UNLOCK_APP`, `UNLOCK_URL`, `OBJECTIVE_*`, `APP_UNLOCKED`, `URL_UNLOCKED`. Всички приложения са налични от начало; URL-ите се откриват, не се отключват.

### 6.6. Терминология

Запазва се правилото команда → факт → ефект, с едно уточнение:

- `READ_*` / `OPEN_*` / `VISIT_*` са **наблюдателни** команди. Те само записват, че играчът е видял нещо.
- `REVEAL_*` е за скрито съдържание, станало достъпно чрез gate или ефект.
- `SUBMIT_*` е за проверки (парола, заключение).
- Няма `UNLOCK_*` в играта. Ако се появи отново, значи някой връща v1 модела.

---

## 7. Phone OS и навигация

Запазва се §7.2 на v1:

- React Router е единственият собственик на history.
- Back = browser back; без втори стек.
- Един entry на потребителска навигация.
- `Esc` / Android back: app → home → lock/desk.

Промени:

- **Lock screen без нотификации.** Само час, дата и отключване. Диегетичните известия от v1 отпадат.
- **Home screen без lock badge-и.** Всички приложения са налични; няма заключени икони (освен ако случай не реши друго като диегетичен елемент, но не и като guidance).
- **AppFrame без „Начало“ като единствена опция:** back следва историята (виж навигационния PR).
- **Без unread badge-и** в Email, Files, Gallery.

---

## 8. Desk / физически слой

- **DeskScene** — статична композиция с hotspot-ове.
- **CaseFile** — папката с първоначалните материали. Тя е входната точка, не списък с цели.
- **EvidenceBoard** (M4) — коркова дъска за улики и връзки.
- **Phone object**.
- **Без Notebook с цели.** Ако по-късно се добави бележник, той е свободен бележник на играча, не списък със задачи.

### „Физически“ vs „дигитални“ документи

Запазва се един `Document` модел с различен renderer:

- `placement: 'desk'` → хартия;
- `placement: 'phone'` → Files/Gallery/Email;
- `placement: 'both'` → и двете;
- `placement: 'hidden'` → **не се показва в нито един списък**; достъпен само чрез линк, прикачен файл, gate или ефект.

---

## 9. Domain модели v2

Всички ID-та са стабилни, lowercase, kebab-case. Всичко се валидира със Zod.

```ts
type AssetRef = {
  path: string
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
  date?: string
  placement: 'desk' | 'phone' | 'both' | 'hidden'
  coverAsset?: AssetRef
  body: string                 // Markdown + directives
  attachments?: string[]
  tags?: string[]
  meta?: Record<string, unknown>
}
```

Нови директиви:

```md
:::audio{id="call-217" caption="Запис от диспечера, 21:01"}
:::

:::login{gate="records-admin"}
:::
```

### 9.2. AudioClip

```ts
type AudioClip = {
  id: string
  title: string
  src: string                 // mp3/ogg в media/
  durationSec?: number
  captionsSrc?: string        // WebVTT за достъпност
  transcript?: string         // Markdown, по избор; НЕ се показва автоматично
}
```

Правила:

- Плеърът е минимален: play/pause, време, без вълни и без списък.
- Субтитрите са задължителни за достъпност, но се показват само при включен бутон „Субтитри“ или при системна настройка. Авторът пише субтитри, които не разкриват цялата загадка.
- `transcript` не е задължителен и ако съществува, е скрит зад изрично действие.

### 9.3. WebPage

```ts
type WebPage = {
  id: string
  url: string                  // точков адрес, напр. https://records.example/incident/4b
  aliases?: string[]           // варианти без/с trailing slash, http/https
  title: string
  site: { name: string; theme?: string }
  body: string                 // Markdown
  links?: { label: string; url: string }[]
  gate?: LoginGate            // ако е зададен, body се показва само след успех
  hidden?: boolean            // не се показва в нищо; достъпна само по URL
  notFoundMessage?: string    // диегетичен текст за тази страница
}
```

### 9.4. LoginGate

```ts
type LoginGate = {
  id: string
  username: string            // очаквано име
  password: string            // очаквана парола
  title?: string
  hintText?: string           // диегетичен текст на самата форма (не подсказва отговора)
  successPageId?: string      // къде отива при успех
  onSuccess?: Effect[]
  failureMessage?: string     // напр. „Невалидно потребителско име или парола.“
}
```

- Паролата е част от пъзела и стои в case пакета. Това не е тайна от играча след инсталация; целта е разгадаване, не криптография. Отбелязваме го явно, за да няма илюзии за сигурност.
- Сравнението е case-sensitive по подразбиране; авторът може да го уточни.
- Няма автоматична подсказка при грешка. Формата просто отказва.

### 9.5. Email

```ts
type EmailMessage = {
  id: string
  from: string
  to: string[]
  subject: string
  date: string
  body: string
  attachments?: string[]
  links?: { label: string; url: string }[]
}

type EmailThread = {
  id: string
  participants: string[]
  subject: string
  messages: EmailMessage[]
  hidden?: boolean
}
```

`unlockCondition` отпада. Скритите нишки не се показват в inbox, докато не бъдат reveal-нати.

### 9.6. Character

Запазва се от v1, без `secrets` като story-driven поле. Ако даден персонаж има скрити данни, те живеят в документ или страница.

### 9.7. CaseManifest v2

```ts
type CaseManifest = {
  manifestSchemaVersion: 1
  contentSchemaVersion: 2      // вдигната заради новите entity-та и премахнатите objectives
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
    introSceneId?: string      // сцена при старт, без цели
    outroSceneId?: string      // сцена при прието заключение
    startUrl?: string          // къде се отваря браузърът първоначално
  }
  solutionId?: string          // кой CaseSolution е каноничният за демото
  bundle?: { file: string; sha256: string; bytes: number }
}
```

### 9.8. CaseSolution

```ts
type CaseSolution = {
  id: string
  title: string
  questions: {
    id: string
    prompt: string             // диегетичен въпрос, напр. „Кой е извършителят?“
    kind: 'character' | 'document' | 'text' | 'choice'
    options?: string[]
    correct: string
  }[]
  outroSceneId?: string
  wrongAnswerPolicy: 'neutral' | 'retry' | 'partial' // MVP: neutral
}
```

- Въпросите се показват едва когато играчът отвори формата за заключение (в папката или на скрита страница).
- Без прогрес и без отметки. След подаване: прието → outro; отказано → неутрално съобщение без намек.
- Няма автоматично „позна“ от дъската.

---

## 10. Discovery System

### 10.1. URL резолвиране

- Браузърът приема произволен текст в адресната лента и го нормализира (trim, lowercase host, маха trailing slash).
- Точно съвпадение срещу `url` или `aliases` на страниците.
- Ако има съвпадение → страница (с gate, ако има).
- Ако няма → диегетична 404 страница. Тя не казва дали URL-ът „почти“ съществува.
- Няма автодопълване, предложения или списък с познати адреси.

### 10.2. Скрити пътища

Пример: страницата `https://records.example/incident/4b` съществува, а `/admin` е отделна WebPage с `url: "https://records.example/incident/4b/admin"` и `gate`.

Играчът стига до `/admin`, защото:

- документ казва „провери архива на 4Б“;
- аудиозапис казва „админ панелът е под същия а��рес“;
- друг документ съдържа име и парола.

Никой UI елемент не показва, че `/admin` съществува.

### 10.3. Правила за съдържанието

- Всяка скрита следа трябва да е спомената поне веднъж в достъпен материал (иначе е нечестна).
- Всяка парола трябва да е извлечима от поне два независими източника или от един ясен, но не тривиален документ.
- Противоречията между документите са разрешими.
- 404 и отказ не разкриват дали играчът е близо.

### 10.4. Seed на видимото съдържание

При `START_CASE`:

- видими са документите с `placement: desk|phone|both`;
- видими са имейлите без `hidden`;
- никоя `hidden` страница не е в списък;
- всички приложения са налични.

---

## 11. Scene System (intro/outro)

Запазва се интерпретаторът на сцени от v1, но се свива:

- Сцените са само `intro`, `cutscene`, `outro`.
- Стъпки: `say`, `show`, `wait`, `setFlag`, `effect`, `choice`.
- **Без objectives, без triggers по „прочетено“, без notifications.**
- Skip прилага ефектите, но не и presentation стъпките.
- След последната стъпка интрото се затваря и играта остава на бюрото.
- Ако manifest няма `introSceneId`, няма интро.

Ефектите, които сцената може да дава, са ограничени до: `setFlag`, `startScene`, `revealDocument`, `revealThread`, `addEvidence`, `navigate`, `openApp`.

---

## 12. Investigation System

### 12.1. Дъска (M4)

- Играчът може да pin-ва улики и да чертае връзки.
- Връзките са свободни; грешната връзка не дава наказание.
- Дъската е мисловен инструмент, не чеклист.

### 12.2. Заключение

- Единствената валидация е при подаване на заключение (§9.8).
- Няма автоматично решаване на дедукции с popup.
- Няма „правилна връзка“ индикатор.
- При грешен отговор: неутрално съобщение и възможност за повторен опит.

### 12.3. Улики

Уликите могат да се добавят от content ефекти (напр. скрита страница съдържа улика), но не от „прочетено“. Те са налични на дъската, ако играчът ги pin-не.

---

## 13. Persistence

Запазва се моделът от v1 (IndexedDB + Cache Storage, autosave, миграции, replay защита), с нов save модел:

```ts
type SaveGame = {
  saveSchemaVersion: number
  engineVersion: string
  contentSchemaVersion: number
  caseId: string
  caseVersion: string
  createdAt: string
  updatedAt: string

  reading: {
    documents: string[]
    emails: string[]
    pages: string[]
    audio: string[]
  }

  browser: {
    visitedUrls: string[]
    currentUrl?: string
  }

  gates: {
    solved: string[]
    attempts: { gateId: string; username: string; at: string }[] // без пароли!
  }

  revealed: {
    documents: string[]
    threads: string[]
  }

  investigation: {
    evidenceIds: string[]
    pinned: { evidenceId: string; x: number; y: number }[]
    connections: Connection[]
  }

  solution: {
    attempts: { solutionId: string; answers: Record<string, string>; accepted: boolean }[]
  }

  story: {
    flags: Record<string, unknown>
    completedScenes: string[]
    scene?: { sceneId: string; cursor: number; waitingFor?: 'advance' | 'choice'; choiceId?: string }
  }

  navigation: {
    mode: 'desk' | 'phone'
    phoneAppId?: string
    phoneRoute?: string
  }

  appliedEffects: string[]
  commandSeq: number
}
```

Важно: **пароли не се записват в save-а.** Само `solved` gate ID-та и опити без парола.

---

## 14. Content System и authoring

### 14.1. Формат

- Език: български за UI, случаи и съдържание. ID-та и ключове: английски, kebab-case.
- Документи/имейли/страници: Markdown + frontmatter/JSON + директиви. Без HTML, без JS.
- Аудио: MP3/OGG + WebVTT субтитри.
- Медия: WebP/AVIF + PNG/JPEG fallback.
- HTML страници: не се поддържат в MVP.

### 14.2. Структура на случай

```text
cases/<case-id>/
├── case.json
├── documents/
├── emails/
├── web/
├── characters/
├── media/          # изображения + аудио + субтитри
├── story/          # само сцени (intro/outro)
├── gates/          # по избор: логин gate дефиниции
└── solution/       # заключение и отговори
```

### 14.3. Авторски workflow

1. Създава папка `cases/<case-id>/`.
2. Пише `case.json`.
3. Слага материалите и скритите слоеве.
4. Пише `story/story.json` само ако има intro/outro.
5. Дефинира gates и solution.
6. `npm run case:validate -- <case-id>`: Zod, broken refs, duplicate IDs, забранени reading-based правила, липсващи субтитри, недостижими скрити следи.
7. `npm run case:pack -- <case-id>`.
8. Качва в cases repo.

### 14.4. Допълнителни валидации v2

- Скрито съдържание трябва да е достижимо по поне един път от видимо съдържание.
- Всяка парола/код трябва да има поне един източник в документ/страница/аудио.
- Забранени: `notify`, `objective`, trigger на `DOCUMENT_READ`/`EMAIL_READ`/`PAGE_VISITED`.
- Всяка страница с gate трябва да има `failureMessage` или default.
- Всяка аудио референция трябва да има файл и субтитри.

---

## 15. Анимации

Запазва се GSAP само в Animation Controller:

- intro/outro стъпки;
- бюро ↔ телефон преход;
- app отваряне/затваряне;
- фигури и из��ори в сцени.

**Премахнати:** notification toasts, badge pulse, objective completion анимации.

Всичко с `prefers-reduced-motion` fallback. Без безкрайни анимации зад текст.

---

## 16. Сигурност

Запазва се trust model-ът от v1:

- без отдалечен JS;
- SHA-256 + размер на пакета;
- ZIP защити (пътища, размери, брой, compression ratio);
- Zod strict валидация;
- Markdown с `rehype-sanitize`;
- без мрежови заявки от случая;
- registry host allowlist.

Допълнение за login gates: те са игрална проверка, не сигурност. Паролата стои в данните и може да бъде намерена от играча, който инспектира пакета. Това е приемливо за single-player пъзел и се отбелязва явно, за да не се разчита на нея като защита.

---

## 17. Debug и replay

Запазва се от v1:

- command/event log ring buffer;
- inspector „защо това е отключено?“;
- replay от save + log.

Ново: inspector за gate опити (кой gate, кой URL, кой документ е бил отворен), без пароли в лога.

---

## 18. Responsive, достъпност и производителност

- Запазва се от v1: mobile fullscreen телефон, desktop рамка; touch зони ≥ 44px; focus management; reduced motion.
- Аудио: субтитри/транскрипт като достъпна алтернатива; плеърът е keyboard-достъпен.
- Без звук по подразбиране до изрично включване (autoplay е забранен от браузърите и не е желан).
- Бюджет: начален JS ≤ ~250 KB gzip без lazy apps.
- Без безкрайни `requestAnimationFrame` цикли.

---

## 19. Вертикален срез v2 (demo)

**Цел:** доказва discovery pipeline-а без подсказки.

```text
Boot → Menu → Desk (папка с 3 документа)
  → документ 1: частичен линк към вестникарска статия
  → документ 2: име на архив и дата
  → телефон → Browser: играчът въвежда URL от статията
  → архивна страница: споменава запис от диспечера
  → телефон → Email: нишка с прикачен запис
  → аудио: „админ панелът е под същия адрес“
  → Browser: <url>/admin → логин екран
  → играчът въвежда име и парола, изведени от 3 документа
  → скрита страница с улика и документ
  → папка на случая: форма за заключение
  → прието → outro сцена
```

**Acceptance criteria:**

- Никъде няма toast, badge, unread точка или списък с цели.
- Прочитането на документ не отключва нищо.
- Линкът към `/admin` не се показва в браузъра като bookmark или предложение.
- Паролата не е директно написана в нито един документ като готов отговор.
- Грешен URL дава 404, който не разкрива скрито съдържание.
- `npm run case:validate`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` минават.

---

## 20. Milestones v2

| # | Milestone | Какво получаваме | Статус |
|---|---|---|---|
| **M0** | **Foundation** | Проект, конфигурации, типове/схеми, command pipeline + тестове | Готов |
| **M1** | **Core UI** | Desk сцена, Phone Shell, lock/home, навигация с един history owner, app registry | Готов |
| **M2** | **Content** | Document/Email/WebPage renderers, demo fixture, Email/Browser/Gallery/Files/Contacts | Готов |
| **M3** | **Discovery** | Content v2 схеми, скрити пътища, login gates, аудио плеър, премахване на цели/известия, demo case v2 | В процес (PR #4) |
| **M4** | **Deduction** | Evidence board, connections, форма за заключение, валидация | Следва |
| **M5** | **Persistence** | IndexedDB, save/load, autosave, миграции, replay защита | Следва |
| **M6** | **Case Distribution** | Registry, download, ZIP защити, install/update/uninstall | Следва |
| **M7** | **Polish** | Анимации, звук, accessibility, PWA, втори случай | Следва |

> M3 се преработва спрямо v2. Вече написаният Story код се запазва само за intro/outro; objectives, triggers за прогрес и toasts се махат.

---

## 21. Отхвърлени алтернативи

| Алтернатива | Защо не |
|---|---|
| Objectives и checklists | Водят играча и разкриват структурата на случая |
| Notifications като guidance | Същият проблем; освен това шумят |
| Read state като условие за прогрес | Играчът може да отвори всичко и да „изчерпа“ играта без да разбира |
| Списък с известни URL-и | Подсказва къде да се ходи |
| Всички документи видими в папката | Скритите слоеве трябва да се откриват |
| Автоматично решаване на дедукции | Отнема откриването от играча |
| Да се разчита на паролата като сигурност | Тя е част от пъзела, не защита |
| JS в страниците на случая | Сигурност и непредвидимост |

---

## 22. Решения и отворени въпроси

| # | Въпрос | Препоръка | Статус |
|---|---|---|---|
| 1 | Как се разпознава краят на случая? | Форма за заключение с валидация (§9.8) | За преглед |
| 2 | Остават ли цели като вътрешна логика? | Не; само flags и gates | За преглед |
| 3 | Колко скрити слоя за MVP? | 2–3 (линк → admin → скрит документ) | За преглед |
| 4 | Аудио формат? | MP3 + WebVTT; OGG по-късно | За преглед |
| 5 | Логин екраните страници ли са? | Да, WebPage с `gate` | За преглед |
| 6 | Какво става при грешно заключение? | Неутрално съобщение, без намек, повторен опит | За преглед |
| 7 | Дали прочетеното се показва някъде на играча? | Не | За преглед |
| 8 | Дали дъската е задължителна? | Не; свободен инструмент | За преглед |

---

## 23. Промени в документа

| Версия | Дата | Промяна |
|---|---|---|
| 2.0 | 2026-12-06 | Нова игрална посока по `REWORK.md`: discovery вместо objectives, без известия и подсказки, скрити пътища и login gates, аудио, заключение с валидация, M3 преработен като Discovery |
