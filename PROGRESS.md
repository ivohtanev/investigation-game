# Progress

## Status

- M1–M5 implementation complete. M5 persistence is on
  `feature/m5-persistence`.
- Quality gates pass: `case:validate`, `case:pack`, `typecheck`, `lint`,
  `format:check`, `test` (183 tests) and `build`.

## Current task

- M5 Persistence: IndexedDB saves, autosave, migrations and replay protection.
- `src/domain/persistence/` owns the save schema, v1 → v2 migration chain,
  IndexedDB storage (with an in-memory fallback for tests), autosave controller
  and case hydration.
- Autosave runs after persistent commands (debounced 800 ms) and on navigation,
  `visibilitychange` (hidden) and `pagehide`.
- Hydration restores `GameState` before story rules mount, never emits replay
  facts and uses `appliedEffects` for one-shot effect idempotency.
- The menu lists saved cases with Continue and start-over actions; a broken or
  newer save shows an explicit error and is never reset silently.
- Gate and solution attempts now persist their timestamps (`at`) instead of
  in-memory sequence numbers.
- PR: https://github.com/ivohtanev/investigation-game/pull/8.

## Remaining

- M6: case distribution (registry, download, ZIP protections, install/update).
  Reference-integrity checks for saves after case updates belong here.
- M7: polish (animations, audio, accessibility follow-ups, PWA).
- The demo audio track is a synthetic placeholder with authored WebVTT; replace
  it with recorded speech before release.
