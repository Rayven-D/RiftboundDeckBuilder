---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-749

Delete account dialog and privacy notice name folders and the wishlist ([[Accounts and Sync]] 0.24, [[Privacy Notice Draft]] 0.5).
Branch `loop/board-2026-12-01-0906`, uncommitted changes.

2026-12-01 · H-749 · PASS · checks run below · failures: none

## Checks run
- V-008 (web): `npm run lint` clean; `npm run build` OK; unit tests 131 files, 1991 of 1991 passed.
- L-002: unit output has no `NG0` code and no unhandled error (only jsdom "Not implemented: scrollTo").
- L-003: ACs 38, 55 and 66 each have tests whose titles name them. No test in the repo asserts the paragraph in the type-to-confirm state, so a temporary spec checked title and paragraph in both states (2 of 2 passed, then removed).
- L-001: no spec version is bumped by this diff.
- AC 66 text: `privacy-notice.md` compared word by word with the Draft 0.5 page text. The only differences are the two filled dates and the recorded removal of a Confirm marker.
- `check:privacy-release` passes. `check:changelog-release` fails with the undated-entry message, as expected (LOG-052, LOG-053).
- Changelog 0.0.3: title 21 characters, bullet 115 characters (LOG-022).
- Real browser (Chromium, 390 and 1440): `/privacy` shows the new dates and delete line, `/changelog` shows 0.0.3 "Coming soon"; no console errors, no horizontal overflow. The dialog was checked in unit tests only (it needs a signed-in session). Dev server stopped.
- V-010, V-011 (grep), V-012: clean.
- Not run: Playwright e2e and `test:rules` (no e2e test refers to this text; no rules change).

## Notes (not failures)
- Release step: 0.0.3 already exists, so the releaser must date it, and widen its title and bullets if more ships with it. Following LOG-042 literally ("add the new entry on top") would give two entries for one release, against LOG-040. `changelog.spec.ts` and `changelog-release.spec.ts` pin the undated entry and will need an edit when it is dated.
- Last updated 2026-12-01 is the build day. SPEC-010 does not say how to date a notice change made after the first release, and no check updates it if `dev` reaches `main` later.
- [[Privacy Notice Draft]] "Built page matches this text" row still cites 0.4 / H-250.
- Untracked `web/public/import/` and `brain/Build Matching.md` are not part of H-749; keep them out of its commit.
