# Progress

## Status

- M1 Core UI: complete and merged (PR #1).
- M2 Content: in progress, not complete. All M2 work is uncommitted on
  `feature/m2-content`; the branch has no upstream and no PR yet.
- The M2 quality gates currently fail: typecheck, lint, format check and tests.

## M2 done (uncommitted)

- Content System: frontmatter parsing, Zod schemas, cached case loader,
  condition evaluation, labels and `CaseContentProvider`.
- Renderers: Markdown with directives (`evidence`, `note`, `redact`, `figure`),
  paper document renderer and web page renderer.
- Desk: the case-folder hotspot is enabled; `CaseFile` lists desk documents,
  renders them and dispatches `READ_DOCUMENT` when a document is read.
- Phone apps: Email (inbox, thread, attachments, links), Browser (address bar,
  known pages, 404), Gallery (grid, zoom) and Files (document list/viewer).
  All four are registered and unlocked for the M2 demo.
- Demo case `cases/perfect-neighbor`: manifest plus six Bulgarian documents.
- Tooling: `scripts/case-validate.ts`, `scripts/case-pack.ts`,
  `scripts/validateCase.ts`; `yaml` and `tsx` dependencies added.

## M2 remaining

### Quality gates

- `npm run typecheck` fails in `src/renderers/markdown/MarkdownView.tsx:124,126`:
  the link is rendered as a `button` but receives anchor `type`/`onClick` props.
- `npm run lint` fails with 9 errors:
  - unused `_node` in `MarkdownView.tsx` (5 occurrences);
  - `set-state-in-effect` in `CaseContentProvider.tsx:24`,
    `BrowserApp.tsx:35`, `GalleryApp.tsx:81`;
  - `react-refresh/only-export-components` in `CaseContentProvider.tsx:75`.
- `npm run format:check` fails on 10 files; run Prettier.
- `npm test`: 4 of 41 tests fail.
  - `App.test.tsx` (3): desk tests fail because `CaseContentProvider` fetches
    `/cases/perfect-neighbor/index.json` in jsdom; tests need a content mock.
    One test still expects Email to be locked, contradicting the M2 unlock.
  - `registry.test.ts` (1): expects Email to require an unlock; update the test
    for the M2 registry or restore story gating.
- `npm run build` is not verified; it runs `tsc -b` and will fail until the
  typecheck errors are fixed.

### Demo case content

`npx tsx scripts/case-validate.ts` reports 9 issues:

- missing characters `agent-marshal` and `sheriff-wade` (used as `authorId`);
- missing media assets `media/photo-door.svg` and `media/photo-yard.svg`;
- missing `story/intro.json`, the manifest entry scene;
- no `emails/`, `web/`, `characters/`, `media/` or `story/` folders yet, so the
  Email and Browser apps have no demo content to display.

### Packaging and integration

- `package.json` has no `case:validate` or `case:pack` scripts even though
  `tsx` was added for them.
- The `public/cases/<id>/` bundle has not been generated; the app shows the
  content error screen until `npm run case:pack` succeeds.
- `public/cases` is missing from `.gitignore`, although ARCHITECTURE §5 says the
  demo bundle is a gitignored build artifact.
- Contacts is still a locked placeholder. Confirm whether it belongs to M2;
  README lists only Email, Browser, Gallery and Files.

### Git

- Split the M2 work into logical commits, push `feature/m2-content` to origin,
  open a PR and update this file once the PR exists.
