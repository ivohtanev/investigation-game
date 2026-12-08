# M4 — Deduction: completion report

**Branch:** `feature/m4-deduction`
**Milestone:** M4 (evidence board, connections, solution form, validation, outro)
**Status:** Complete and ready for review. M5 persistence is not part of M4.

## 1. Scope assessment

The full M4 scope from `docs/ARCHITECTURE.md` could be completed at this
stage:

- Investigation System lives in `src/domain/investigation/`.
- The game already had the command/fact pipeline and the board state shape
  (`evidenceIds`, `pinned`, `connections`), so M4 only had to add the content
  catalogue, the UI and solution validation.
- Scene support for `outro` already existed; accepted solutions now start it
  through a processor effect.

No M4 work was blocked by M5 (persistence) or M6 (distribution). State is
intentionally in memory until M5.

## 2. What was implemented

### 2.1 Evidence catalogue

`src/domain/investigation/evidence.ts`

- Authored evidence is written next to the material that describes it:

  ```md
  :::evidence{id="ev-door" title="Входната врата" kind="physical"}
  Two bullet holes at different heights.
  :::
  ```

- The loader collects these blocks from documents and web pages into
  `content.evidence` / `content.evidenceById`.
- Duplicate IDs are merged; the first description wins and additional sources
  are attached.
- Board cards use a plain-text summary; the full Markdown stays in the source.
- `kind` falls back to `physical` for unknown values.

### 2.2 Adding evidence is explicit

- `MarkdownView` renders an authored evidence block with a
  „Закачи на дъската“ button when the ID exists in the catalogue.
- The button dispatches `ADD_EVIDENCE`, which adds and pins the evidence in one
  step; the block then shows „Закачено на дъската“.
- There is no second pin step inside the board, and pinned evidence stays
  pinned permanently.
- Reading a document still never adds evidence. Content effects may add
  evidence (the demo admin gate adds `ev-chain`).

### 2.3 Evidence board

`src/desk/board/EvidenceBoard.tsx`

- Opened from the desk „Дъска“ hotspot.
- Evidence appears on the board as soon as it is added from a document; the
  unpinned tray and board-side „Закачи“ action were removed.
- Pinned cards can be dragged from any point on the card; positions are stored
  as percentages through `PIN_EVIDENCE` and clamped inside the board.
- Selecting one card and then another dispatches `CONNECT_EVIDENCE`; the board
  draws free-form threads between pin centres with arrowheads.
- Each connection can be removed through an inline X control on the thread;
  there is no separate connections list.
- There is deliberately no correct/wrong indicator and no deduction popup.
- The board is a thinking tool, not a checklist: no completion state or counter.

### 2.4 Solution content and validation

`src/domain/content/schemas.ts`

- Added `CaseSolution` and `SolutionQuestion` Zod schemas with `character`,
  `document`, `text` and `choice` questions.
- `choice` requires `options` and `correct` must be one of them.
- `wrongAnswerPolicy` defaults to `neutral`.

`src/domain/investigation/solution.ts`

- `isAnswerCorrect` compares character/document/choice answers exactly.
- Text answers are trimmed, whitespace-collapsed and compared case-insensitively.
- `verifySolution` requires every question to be correct.
- `createSolutionValidator` also checks the solution ID and returns
  `outroSceneId` only on success; when the solution omits it, the manifest
  `entry.outroSceneId` is used as the fallback.

`src/domain/investigation/InvestigationProvider.tsx`

- Installs the case solution validator while the case is mounted, mirroring the
  discovery gate validator.

### 2.5 Command pipeline

`src/domain/game/`

- New command: `SUBMIT_SOLUTION`.
- New facts: `SOLUTION_ACCEPTED`, `SOLUTION_REJECTED`.
- New state: `solution.attempts` (answers, sequence, accepted flag).
- Accepted submissions enqueue a `START_SCENE` effect for the outro from the
  solution or manifest; rejected submissions record the attempt and emit a
  neutral fact.
- Accepted submissions are idempotent: a second submit is a no-op.
- Terminology guards and tests were updated.

### 2.6 Solution form

`src/desk/solution/SolutionForm.tsx`

- Reached from the case folder through a „Заключение“ tab, so questions are not
  visible until the player opens the form.
- Selects characters and available documents from case content; hidden
  documents appear only after they are revealed.
- Submit is disabled until all questions are answered.
- Rejection shows one neutral message and allows another attempt.
- Acceptance shows „Заключението е прието.“ and the outro overlay starts.

### 2.7 Demo case

- Added `cases/perfect-neighbor/solution/solution-perfect-neighbor.json`.
- Added an `outro` scene to `story/story.json`.
- `case.json` now declares `solutionId` and `entry.outroSceneId`.
- The admin gate now also adds `ev-chain`; the hidden dispatch note authors that
  evidence block for the board.
- The demo already contained five evidence blocks in documents and pages.

### 2.8 Browser bookmarks

`src/phone/apps/browser/`

- `BOOKMARK_URL` / `BOOKMARK_ADDED` record main sites and discovered links in
  `GameState.browser.bookmarks`.
- The case manifest seeds two short main-site bookmarks through `bookmarks`.
- Opening a page bookmarks it and its link metadata; opening an email thread
  bookmarks its message links. Repeated discoveries are de-duplicated.
- The browser start screen shows a „Отметки“ shelf with compact addresses
  (no `https://`), so main sites are easy to type and click.
- Deep links resolve to the same page as the authored main-site bookmark, so
  the short main-site address wins instead of duplicating the entry.
- Web pages gained root/domain `aliases` for the main sites; the validator
  rejects manifest bookmarks that point to unknown pages.

## 3. Validator changes

`scripts/validateCase.ts`

- Collects the evidence catalogue and rejects `addEvidence` effects that point
  to unknown evidence.
- Loads the solution named by `manifest.solutionId` and validates it with Zod.
- Checks that solution questions reference existing characters/documents and
  that `outroSceneId` exists.
- Warns when solution files exist but `case.json` has no `solutionId`.
- Existing v2 checks remain: hidden-content reachability, audio assets and
  captions, forbidden inert reading triggers, manifest scene references.
- `case-pack` now copies the `solution/` folder into the bundle.

## 4. Tests

New coverage:

- Evidence directive parsing, summary cleanup, duplicate merging and kind
  fallback.
- Exact/default answer matching, text normalization and solution validator
  behaviour.
- `SUBMIT_SOLUTION` rejection, acceptance, outro start, idempotency and missing
  validator.
- Investigation provider installing the validator.
- Evidence board pinning, connecting, removing, dragging and Escape close.
- Direct add-and-pin flow, including the Markdown CTA and the processor facts.
- Solution form disabled state, neutral rejection and acceptance.
- Markdown evidence button adding and pinning an item in one action.
- Browser bookmark merging, compact addresses and the authored/discovered
  bookmark shelf.
- Loader coverage for evidence and solution; schema tests for `CaseSolution`.

## 5. Quality gates

All pass:

- `npm run case:validate` — 7 documents, 3 threads, 4 pages, 5 characters,
  1 audio, 1 gate, 5 evidence, 1 solution, 2 scenes, 0 triggers.
- `npm run case:pack`
- `npm run typecheck`
- `npm run lint`
- `npm run format:check`
- `npm test` — 148 tests
- `npm run build` — main bundle 248.81 KB gzip (budget ~250 KB)

## 6. Known limitations / follow-ups

- Board and solution attempts are memory-only until M5 persistence.
- Drag uses pointer events; keyboard users can select and connect cards, but
  keyboard repositioning of pins is not implemented yet.
- `wrongAnswerPolicy` accepts `neutral | retry | partial`; only `neutral` is
  implemented, which is the MVP requirement.
- Text answers use normalization, not fuzzy matching.
- Evidence is collected only from documents and web pages. An `:::evidence`
  block inside an email body renders as plain content without an add button;
  email attachments can still add evidence through content effects.
- Connection relation types are supported by the domain but the demo does not
  use them.
- Photo desk hotspot remains disabled; it is not part of M4.

## 7. Next milestone

M5 persistence: IndexedDB save/load, autosave, save migrations and replay
protection for reading, gates, revealed content, board, solution attempts, story
flags and applied effects. Passwords must never be written to saves.
