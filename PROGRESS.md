# Progress

## Status

- M1 Core UI: complete and merged.
- M2 Content: complete and merged (PR #2).
- M3 Story: in progress on `feature/m3-story-system` (stacked on navigation PR #3).
- Quality gates pass: `case:validate`, `typecheck`, `lint`, `format:check`,
  `test` (71 tests) and `build`.

## M3 delivered

- Story content: Zod schemas and loader for `story/story.json`
  (scenes, objectives, triggers).
- Story Interpreter: pure cursor, step, choice and remaining-effects helpers.
- Story rules: triggers on facts with `match`/`when`, plus automatic objective
  completion from `completeWhen`.
- `StoryProvider`: installs rules per case and auto-starts the intro scene.
- `StoryOverlay` presenter: `say`, `show`, `wait`, `setFlag`, `effect` and
  `choice` steps, skip with confirmation, reduced-motion CSS.
- `ObjectiveTracker` on the desk.
- Story-driven app unlocks: content apps start locked and the intro unlocks them.
- Demo case story: intro scene, 2 objectives and 2 triggers.

## Remaining

- Animation Controller is CSS-only; there is no GSAP timeline layer yet.
- Story notifications are processed but not displayed in the phone UI.
- Navigation intents from triggers are not executed globally (scene effects do
  navigate).
- Scene cursor save/replay arrives with Persistence (M5).

## Next

- Review the M3 PR, then finish the remaining Story items.
