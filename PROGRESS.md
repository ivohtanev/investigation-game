# Progress

## Status

- M1 Core UI: complete and merged.
- M2 Content: complete and merged (PR #2).
- M3 Story: in progress on `feature/m3-story-system` (PR #4, base `main`).
- Quality gates pass: `case:validate`, `typecheck`, `lint`, `format:check`,
  `test` (75 tests) and `build`.

## M3 delivered

- Story content: Zod schemas and loader for `story/story.json`
  (scenes, objectives, triggers).
- Story Interpreter: pure cursor, step, choice and remaining-effects helpers.
- Story rules: triggers on facts with `match`/`when`, plus automatic objective
  completion from `completeWhen`.
- `StoryProvider`: installs rules per case and auto-starts the intro scene.
- `StoryOverlay` presenter: `say`, `show`, `wait`, `setFlag`, `effect` and
  `choice` steps, skip with confirmation, speaker portraits.
- Animation Controller: GSAP timelines for scene content, figures, choices and
  speakers, skipped under `prefers-reduced-motion`.
- `StoryToasts`: story notifications outside Game State, auto-dismiss.
- `NavigationController`: executes navigation intents emitted by story effects.
- `ObjectiveTracker` on the desk.
- Story-driven app unlocks: content apps start locked and the intro unlocks them.
- Demo case story: intro scene with background and photo step, 2 objectives,
  2 triggers; intro desk SVG and Marshal portrait.

## Remaining

- Scene cursor save/replay arrives with Persistence (M5).
- The intro does not yet auto-navigate to the desk after its last step.
- Phone notification badge and deep links from story notifications are not
  wired into the lock screen yet.

## Next

- Review PR #4, then close the remaining Story items.
