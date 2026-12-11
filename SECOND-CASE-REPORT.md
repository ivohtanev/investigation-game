# Second Case and Case Selection — Report

## Summary

This task adds a second, larger investigation case and lets the player choose
which case to start from the main menu. The case is original fiction written for
this repository; no external script or transcript was used.

Branch: `feature/second-case-and-selection`
Pull request: https://github.com/ivohtanev/investigation-game/pull/7

## 1. Case selection on the start screen

- `src/domain/content/caseCatalog.ts` fetches and validates the local catalogue
  at `/cases/index.json` with Zod (`catalogSchemaVersion: 1`).
- `npm run case:pack` now packs every authored case, writes each case bundle to
  `public/cases/<id>/`, and regenerates `public/cases/index.json` from the packed
  manifests. Packing a single case by id is still supported; the catalogue is
  rebuilt from the bundles that exist on disk.
- `npm run case:validate` validates every authored case unless an id is given.
- `MenuScreen` renders one card per case with title, version, description and a
  link to `/case/<id>/desk`. Loading, error and retry states are handled.
- `Continue` stays disabled until the persistence milestone (M5).

Tests:

- `src/domain/content/caseCatalog.test.ts` covers valid catalogue, HTTP error
  and an empty catalogue.
- `src/modes/menu/MenuScreen.test.tsx` covers listing both cases and the retry
  flow after a failed request.
- `src/app/App.test.tsx` now reaches the menu with a mocked catalogue.

## 2. New case: „Седмият експонат“ (`seventh-exhibit`)

A private investigator, **Мила Рангелова**, is hired by the sister of a gallery
owner found dead in the storage room after an exhibition opening. The police
call it an accident. The case is a chain of documents, interrogations, a
forged painting, a blackmail ledger and two protected access points.

### Volume (authored content)

| Content       | Perfect Neighbor | Seventh Exhibit |
| ------------- | ---------------- | --------------- |
| Documents     | 7                | 16              |
| Email threads | 3                | 6               |
| Web pages     | 4                | 6               |
| Characters    | 5                | 8               |
| Gates         | 1                | 2               |
| Evidence      | 5                | 16              |
| Scenes        | 2                | 3               |
| Triggers      | 0                | 1               |

The new case also has 16 evidence items, a mid-case cutscene and a six-question
solution instead of three questions.

### New hero and cast

- **Мила Рангелова** (`mila-rangelova`) — private investigator and the case hero;
  she narrates the intro, the cutscene and the outro and conducts the
  interrogations.
- Виктор Ангелов (victim), Ева Ангелова (client and sister), Никола Вранчев
  (restorer), Теодора Кирова (curator), Стоян Петров (guard), Иван Драганов
  (collector) and Борис Хаджиев (police inspector).

### Documents and reading load

The case contains five long interrogation transcripts, a police scene report, an
autopsy summary, a restoration condition report, a pigment analysis, a
handwritten note, a storage access log, a safe inventory and a blackmail ledger.
Six documents are gated or hidden; the rest are split between desk and phone.

### Progression chain

1. The player reads the staff email and finds the admin username in the
   signature, then derives the admin password from the gallery name and its
   founding year on the public site.
2. `gate-gallery-admin` on `https://galeria-korona.example/admin` reveals the
   storage access log and the safe inventory.
3. The access log contains Viktor's hint that the safe code is the seventh
   exhibit's inventory number; the auction page gives `K-0719`.
4. `gate-safe` on the safe inventory reveals the blackmail ledger, the pigment
   analysis and the hidden blackmail email thread.
5. `trigger-safe-opened` starts the cutscene `midnight-call` after the second
   gate.
6. The six-question solution starts the `outro` scene.

`src/domain/content/casePlaythrough.test.ts` loads the real case files and runs
the whole chain through `GameEngine`: both gates, the trigger, the solution and a
wrong safe code. This complements the reference checks in the case validator.

### Media and character photos

Every character now has a `portrait` asset. The generated portraits are WebP
files in `media/portraits/`; they render in Contacts, in the story speaker row
and in the new `doc-photo-lineup.md` photo album. The album uses a new
`photo-grid` Markdown directive that lays portrait figures out as a compact grid
instead of full-width images.

The photos are part of the case logic: the guard identifies archive photo 04
(the only man with glasses and a white lab coat) and excludes photo 08
(Teodora, long hair). The player matches archive numbers to names in Contacts.

`SEVENTH-EXHIBIT-PHOTOS.md` maps every archive number to a character and
contains the generation prompts, output specification and replacement steps.
All raster assets are normalized to WebP: 768×1024 for portraits and 1024×1365
for scenes.

Scene media: the gallery intro, the unknown woman's portrait and the storage
room, now shipped as WebP images. Optional scene prompts remain in the photo
plan.

## 3. Verification

| Check                 | Result                                                          |
| --------------------- | --------------------------------------------------------------- |
| `npm run case:validate` | Pass: perfect-neighbor and seventh-exhibit                      |
| `npm run case:pack`     | Pass: both bundles + `public/cases/index.json`                  |
| `npm test`              | Pass: 31 files, 155 tests                                        |
| `npm run typecheck`     | Pass                                                            |
| `npm run lint`          | Pass                                                            |
| `npm run format:check`  | Pass                                                            |
| `npm run build`         | Pass (existing chunk-size warning, see gaps)                    |

## 4. Problems and architecture gaps

1. **The case catalogue is a build artifact.** `public/cases` is gitignored, so
   a fresh checkout must run `npm run case:pack` before the menu can list cases.
   `predev` and `prebuild` do this automatically, but a static preview of
   `public/` without packing shows the error state. The future M6 registry
   should replace this local file.
2. **No persistence.** The selected case is not remembered and `Continue` is
   disabled; that is M5 work.
3. **Registry metadata is minimal.** The catalogue carries only id, title,
   description, version and locale. There is no cover image, protagonist, order
   or installed/remote distinction. The menu sorts by id for now.
4. **`case:pack` with no argument deletes `public/cases`.** This keeps stale
   bundles out of the catalogue, but it would also delete a manually installed
   case placed there. A future `--keep` flag or the M6 installer should own that
   directory instead.
5. **Content validation checks references, not solvability.** The validator
   cannot know whether a gate password is discoverable. The new playthrough test
   covers the second case, but a generic "every case is solvable" harness would
   be more useful than a per-case test.
6. **The menu has no offline fallback.** If `index.json` is missing or invalid,
   the player sees an error and a retry button; there is no cached case list.
7. **There is no hard bundle-size budget by product decision.** The game is a
   local package (Windows/Linux, mobile APK or local site), so large images,
   audio and long documents are expected. The Vite chunk-size warning is
   informational only; content must not be truncated or downscaled to silence
   it. Compression remains optional.
8. **Case design documents are outside the repo.** `docs/cases` is gitignored,
   so this report lives at the repository root instead of next to the existing
   case story document.

## 5. Suggested follow-ups

- Replace the local catalogue with the M6 registry and keep the same menu
  contract.
- Add save/continue in M5 and remember the last played case.
- Extend the catalogue shape with cover, protagonist and explicit ordering.
- Build a generic solvability check for all cases instead of one playthrough
  test.
- Watch the gzip budget while adding the next case.
