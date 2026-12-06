# Investigation Game

A single-page investigation game built with React, TypeScript, Vite, GSAP and Zustand.
The player works across a hybrid Desk + Phone interface, while cases are authored as
declarative content and will be installable from GitHub.

The first release is in Bulgarian: all in-game narrative content (cases, emails,
documents, evidence) is written in Bulgarian. Code and technical documentation are in
English.

## Status

**M2 Content is complete.** The Content System loads declarative case packages
(documents, emails, web pages and characters), the desk case file and the Email,
Browser, Gallery, Files and Contacts phone apps render them, and the demo case
`perfect-neighbor` ships with Bulgarian content.

Next milestone: **M3 Story** — scene interpreter, story triggers and
story-driven app unlocks.

## Getting started

```bash
npm install
npm run dev
```

`npm run dev` packs the demo case into `public/cases/` first. The packed bundle is
a gitignored build artifact; `npm run case:pack` regenerates it on demand.

Useful commands:

| Command                | Purpose                              |
| ---------------------- | ------------------------------------ |
| `npm run dev`          | Start the Vite dev server            |
| `npm run build`        | Type-check and build for production  |
| `npm test`             | Run the Vitest suite                 |
| `npm run lint`         | Run ESLint                           |
| `npm run format`       | Format with Prettier                 |
| `npm run typecheck`    | Run TypeScript without emitting      |
| `npm run case:validate`| Validate the demo case content       |
| `npm run case:pack`    | Validate and pack the demo case      |

## Architecture notes

- Browser history has a single owner: React Router. Phone navigation only builds
  routes and carries ephemeral direction state, never a parallel history stack.
- Phone lock state belongs to the phone session; app availability comes from the
  app registry plus `game.phone.unlockedApps` (story unlocks arrive in M3).
- `ADD_EVIDENCE.origin` is used instead of `source` to avoid a collision with the
  command envelope's `source` field.
- `mailbox.receivedThreads` in `GameState`/`SaveGame` tracks emails received through
  `ADD_EMAIL`, separately from read emails.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture and
[docs/ARCHITECTURE_REVIEW.md](docs/ARCHITECTURE_REVIEW.md) for the expert review.

## Project structure

```text
cases               Authoring sources for case packages (manifest, documents, emails, web, characters, media, story)
scripts             Case validation and packing scripts
src/app             Application shell, routes and error boundary
src/modes           Boot, menu and desk mode screens
src/phone           Device shell, lock/home screens, navigation and content apps
src/desk            Desk scene and case file
src/domain/game     Commands, facts, effects, processor and Zustand store
src/domain/content  Case schemas, loader, conditions, labels and content provider
src/renderers       Markdown, paper document and fake web page renderers
src/lib             Shared utilities (ids, clock, assert, event log, versions)
src/styles          Design tokens and global styles
```
