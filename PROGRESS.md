# Progress

## Status

- M1 Core UI implemented.
- Boot, main menu, desk placeholder, phone shell, lock/home screens, responsive
  device frame and app registry stubs are wired.
- React Router is the single browser-history owner; phone navigation is ephemeral.
- Phone app availability comes from the registry plus `game.phone.unlockedApps`.
- Lock screen unlocks with the button or an upward swipe; notification taps use
  separate handlers and can deep-link to an app.
- Phone app chrome is edge-to-edge with no rounded top corners on every viewport.
- `START_CASE` is dispatched from the case route; app opens emit `RECORD_APP_OPEN`.
- Verification: `npm run typecheck`, `npm run lint`, `npm run format:check`,
  `npm test` (41 tests), `npm run build` pass.

## Next

- M2 Content: document/email/web renderers, demo case fixture, minimal Email,
  Browser, Gallery and Files apps.

## Known issues

- The demo case has no content yet; desk hotspots other than the phone are disabled.
- Story-driven app unlocks arrive in M3.
