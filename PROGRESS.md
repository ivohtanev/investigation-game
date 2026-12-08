# Progress

## Status

- M1 Core UI: complete and merged.
- M2 Content: complete and merged.
- M3 Discovery (v2 rework): complete and merged.
- M4 Deduction: implemented on `feature/m4-deduction`, awaiting review.
- Quality gates pass: `case:validate`, `case:pack`, `typecheck`, `lint`,
  `format:check`, `test` (148 tests) and `build`.

## M4 delivered

- Evidence catalogue collected from authored `:::evidence` blocks in documents
  and web pages; the player adds evidence explicitly, never by reading alone.
- Evidence board with pinning, free dragging, connections, connection removal
  and no correct/wrong markers.
- `CaseSolution` content schema, loader, `SUBMIT_SOLUTION` command, neutral
  rejection and accepted submission that starts the outro scene.
- Demo solution and outro scene; the admin gate now also adds the chain evidence.
- Case validator checks solution references, outro scenes and `addEvidence` IDs.
- Manual-review fixes: the whole desk board opens it, dragging keeps the grab
  point and clamps cards inside the board, the pin action is a shared animated
  button, and connections use arrows with an inline X removal control.
- Second review round: evidence is added and pinned in one permanent action
  (no board-side tray), the document button uses the shared high-contrast CTA,
  and the phone browser keeps bookmarks for short main-site addresses and every
  discovered link.
- Detailed M4 report: `M4-PROGRESS.md`.

## Remaining

- M5: persistence, autosave, save migrations and replay protection. Solution
  attempts and board state currently live only in memory.
- M6: case distribution (registry, download, ZIP protections, install/update).
- M7: polish (animations, audio, accessibility follow-ups, PWA, second case).
- The demo audio track is a synthetic placeholder with authored WebVTT; replace
  it with recorded speech before release.

## Next

- Review/merge the M4 branch, then start M5.
