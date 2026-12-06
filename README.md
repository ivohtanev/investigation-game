# Investigation Game

A single-page investigation game built with React, TypeScript, Vite, GSAP and Zustand.
The player works across a hybrid Desk + Phone interface, while cases are authored as
declarative content and will be installable from GitHub.

The first release is in Bulgarian: all in-game narrative content (cases, emails,
documents, evidence) is written in Bulgarian. Code and technical documentation are in
English.

## Status

**M1 Core UI is complete.** Boot, main menu, the desk placeholder, the phone shell
with lock/home screens, a responsive device frame and the phone app registry stubs
are in place. React Router is the single owner of browser history.

Next milestone: **M2 Content** — document/email/web renderers, the demo case fixture
and minimal Email/Browser/Gallery/Files apps.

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
src/app             Application shell, routes and error boundary
src/modes           Boot, menu and desk mode screens
src/phone           Device shell, lock/home screens, navigation and app registry
src/desk            Desk scene composition
src/domain/game     Commands, facts, effects, processor and Zustand store
src/domain/content  Zod schemas for declarative case content
src/lib             Shared utilities (ids, clock, assert, event log, versions)
src/styles          Design tokens and global styles
```
