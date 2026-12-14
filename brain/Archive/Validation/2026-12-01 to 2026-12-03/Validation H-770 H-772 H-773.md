---
archived: true
archived_on: 2026-12-13
---
# Validation H-770 H-772 H-773

2026-12-01 · H-770 H-772 H-773 · PASS · checks run: real browser (temporary Playwright spec on its own port, deleted after) for Import deck and Add to your collection at 390 x 844 and 1440 x 900 (pane size and classes, handle, 240 px title drag, Escape, Back), control dialog (Deck filters) at 390 px, V-008 (lint, build, unit), L-002 (NG0 / unhandled scan), L-003 (test names), L-001 / L-004 pins, L-006 (`updateSize`, `addPanelClass`, `NOT_A_SHEET`), V-009 (OWN-153 (a)-(h), AC 74, RJ quote, *default, proposed* marks, wikilinks), V-011 / V-012 greps, no spec claims a phone sheet for either import · failures: none

Passed:
- Import deck, 390 px: pane `import-deck-panel`, 375 x 844 at top 0 (full screen), 0 handles, no `dialog-sheet-panel`; a 240 px drag on the title leaves it open; Escape closes (URL `/decks`); Back closes and stays on `/decks`; no console errors.
- Add to your collection, 390 px (signed-in empty collection; seeded test data blocks the import by design): pane `import-deck-panel`, 375 x 844 at top 0, 0 handles, no `dialog-sheet-panel`; drag leaves it open; Escape and Back close it and stay on `/collection`; no console errors. (Try 2's failure, a 608 px sheet, is gone.)
- Desktop 1440 px: Import deck 720 px = 45rem, Add to your collection 640 px = 40rem, both centred, no handle; Escape and Back close both.
- Control: Deck filters at 390 px is still a sheet (`dialog-sheet-panel`, 1 handle).
- `npm run lint` clean; `npm run build` OK (initial bundle 531 kB over the 500 kB budget warning, already known); `npm test -- --watch=false` 140 files, 2114 tests passed, 0 `NG0`, no unhandled errors.
- New test `H-773 / COLL-094 / OWN-153: the collection import at 390px opens full screen, with no handle and no sheet` (app-dialog.spec.ts) and the renamed H-453 / H-773 test in import-dialog.spec.ts.
- Versions 0.28.2 / 0.25.3 / 0.21.5 / 0.3.6 / 0.2.3 / 0.1.4 match the Spec Index and each header; SPEC-005 `pins:`, SPEC-013 / 015 / 016 Depends-on carry the new versions; `board:` lists hold H-772 (and H-773 where the build is cited).
- RJ quote in OWN-153 is word-for-word the H-770 board row; the import exceptions are marked *default, proposed*, builder's rule.
- Wikilinks on changed lines resolve; no Firebase import added; no `RGAPI-` outside `brain/`.

Notes:
- L-004 lag (not blocking): SPEC-006 and SPEC-007 "Depends on" still pin SPEC-015 v0.1.3 (now 0.2.3) and SPEC-003 v0.16 (now 0.19.3).
- SPEC-006 DECK-103 build note still says H-453 is "on the not-yet-merged code branch" (old wording).
- At 390 px every full-width pane measures 375 px in headless Desktop Chrome (scrollbar width); the same for the sheet control, not specific to this change.
- `CLAUDE.md` has an uncommitted 2-line edit (`/release`, `/brain-upkeep`) outside these items; leave it out of this item's commit unless the operator owns it.
- AC 74 has no single test named for it; the new test names OWN-153 and COLL-094.
