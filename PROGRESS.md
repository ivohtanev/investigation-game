# Progress

## Status

- M1 Core UI: complete and merged.
- M2 Content: complete and merged.
- M3 Discovery (v2 rework): implemented on `gemini-M3-remaining`, awaiting review.
- Quality gates pass: `case:validate`, `case:pack`, `typecheck`, `lint`,
  `format:check`, `test` (111 tests) and `build`.

## M3 v2 delivered

- Content schema v2: hidden placement, audio clips, web pages, credentials and
  passcode gates, manifest entry points for intro/outro and start URL.
- Discovery: URL normalization and aliases, gate validation in the command
  processor, hidden documents/threads/photos, audio player with WebVTT captions.
- Rework: removed objectives, objective tracker, story toasts and notifications,
  app unlocks, unread badges and browser bookmarks.
- Reading facts (`DOCUMENT_READ`, `EMAIL_READ`, `URL_OPENED`, `AUDIO_PLAYED`) are
  inert; rules and the case validator reject triggers based on them.
- Demo case v2: public archive → dispatch audio → `/admin` login → hidden
  dispatch note; credentials are derived from separate documents.
- Tests cover URL matching, gate behaviour, VTT parsing, hidden filtering and
  inert reading rules.

## Remaining

- M4: evidence board, solution form and validation, outro flow.
- M5: persistence, autosave and replay; gate attempts currently live in memory.
- The demo audio track is a synthetic placeholder with authored WebVTT; replace
  it with recorded speech before release.

## Next

- Review/merge the M3 branch, then start M4.
