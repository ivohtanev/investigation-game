# Investigation Game

A single-page investigation game built with React, TypeScript, Vite, GSAP and Zustand.
The player works across a hybrid Desk + Phone interface, while cases are authored as
declarative content and will be installable from GitHub.

The first release is in Bulgarian: all in-game narrative content (cases, emails,
documents, evidence) is written in Bulgarian. Code and technical documentation are in
English.

## Status

**M0 Foundation is complete.** The project builds, lints and tests cleanly.

Next milestone: **M1 Core UI** — Desk placeholder, Phone Shell, lock/home screen,
single history owner and app registry stubs.

## Getting started

```bash
npm install
npm run dev
```

Useful commands:

| Command             | Purpose                              |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Start the Vite dev server            |
| `npm run build`     | Type-check and build for production  |
| `npm test`          | Run the Vitest suite                 |
| `npm run lint`      | Run ESLint                           |
| `npm run format`    | Format with Prettier                 |
| `npm run typecheck` | Run TypeScript without emitting      |

## Architecture notes

- `ADD_EVIDENCE.origin` is used instead of `source` to avoid a collision with the
  command envelope's `source` field.
- `mailbox.receivedThreads` in `GameState`/`SaveGame` tracks emails received through
  `ADD_EMAIL`, separately from read emails.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture and
[docs/ARCHITECTURE_REVIEW.md](docs/ARCHITECTURE_REVIEW.md) for the expert review.

## Project structure

```text
src/app             Application shell and error boundary
src/domain/game     Commands, facts, effects, processor and Zustand store
src/domain/content  Zod schemas for declarative case content
src/lib             Shared utilities (ids, clock, assert, event log, versions)
src/styles          Design tokens and global styles
```
