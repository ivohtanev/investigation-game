# Progress

## Status

- M1–M4 complete and merged (M4 deduction merged via PR #6; details in
  `M4-PROGRESS.md`).
- Current task: second case and case selection on
  `feature/second-case-and-selection`.
- Quality gates pass: `case:validate`, `case:pack`, `typecheck`, `lint`,
  `format:check`, `test` (155 tests) and `build`.

## Current task

- New case `seventh-exhibit` („Седмият експонат“): 15 documents, 6 email
  threads, 6 web pages, 8 characters, 2 gates, 15 evidence items, 3 scenes,
  1 trigger and a 6-question solution.
- The main menu lists every packed case from `public/cases/index.json`.
- `case:pack` and `case:validate` now handle all cases by default.
- Character portraits (generated WebP, normalized) render in Contacts, story
  scenes and the photo-album document; `photo-grid` Markdown directive added.
- Photo generation prompts and file plan: `SEVENTH-EXHIBIT-PHOTOS.md`.
- No hard bundle-size budget: the game is a local package and content is not
  truncated or downscaled.
- Integration test `casePlaythrough.test.ts` plays the new case through both
  gates, the cutscene trigger and the solution.
- Report: `SECOND-CASE-REPORT.md`.
- PR: https://github.com/ivohtanev/investigation-game/pull/7.

## Remaining

- M5: persistence, autosave, save migrations and replay protection. Case
  selection and solution attempts currently live only in memory.
- M6: case distribution (registry, download, ZIP protections, install/update).
- M7: polish (animations, audio, accessibility follow-ups, PWA).
- The demo audio track is a synthetic placeholder with authored WebVTT; replace
  it with recorded speech before release.
