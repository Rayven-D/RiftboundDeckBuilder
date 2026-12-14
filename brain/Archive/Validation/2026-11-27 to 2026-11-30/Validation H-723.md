---
archived: true
archived_on: 2026-12-13
---
# Validation H-723

2026-11-30 · H-723 · PASS · lint clean; `ng build` OK; `ng test --watch=false` 127 files, 1937/1937; `npx playwright test e2e/collection-places.e2e.ts` 2/2 (desktop 1440, phone 390); traceability below (every AC named in a test title) · no failures

| AC | Test or evidence | Result |
|---|---|---|
| SPEC-007 AC 46 (rail, URL, `in=nope`) | places-view.spec.ts "AC 46" x3 (rail counts and glyph, `in=<id>`, `in=nope` ignored, "2 copies of 1 card"); e2e desktop 1440 | pass |
| SPEC-007 AC 47 (deck band) | places-view.spec.ts "AC 47": OGN-012 "1 in Jinx Aggro", OGN-012a none | pass |
| SPEC-007 AC 48 (where your copies are) | places-view.spec.ts "AC 48": Main binder 2, Showcase 1, Jinx Aggro 1 link, each with Move | pass |
| SPEC-007 AC 49 (Remove vs Delete) | places-view.spec.ts "AC 49" (actions per place); copies-places.spec.ts "AC 49" (quantity 3 after delete); e2e Remove from folder | pass |
| SPEC-007 AC 50 (decks that need this card) | places-view.spec.ts "AC 50": "Kennen Tempo · needs 2 more"; empty text | pass |
| SPEC-015 AC 1 (Master and places) | places-view.spec.ts "AC 1": Card Inbox first, rows, Move | pass |
| SPEC-015 AC 5 (tag beats folder, display half) | places-view.spec.ts "AC 5": "Not used for decks: tagged Collector", Move dialog "Tagged Collector" | pass |
| SPEC-015 AC 8 (folder delete) | places-view.spec.ts "AC 8" text; copies-places.spec.ts "AC 8" + partial Undo; e2e Delete folder with Undo | pass |
| SPEC-015 AC 9 (Remove vs delete) | copies-places.spec.ts "AC 9" x2 (quantity 4 stays; byPrinting 2, quantity 3, Undo) | pass |
| SPEC-015 AC 16 (folder names) | places-view.spec.ts "AC 16": case-insensitive warning, Create stays enabled, 40-char max; 100-folder cap in copies-places.spec.ts (COPY-016) and rail `aria-disabled` | pass |
| SPEC-015 AC 22 (Card Inbox) | places-view.spec.ts "AC 22" and AC 46 (c); no earlier name found in `web/src/app` UI strings | pass |

Notes (not failures): SPEC-015 AC 4 ("Jinx Aggro is not listed") differs from COPY-021 (listed disabled "Locked, complete"); the build follows COPY-021 and the test title says so. The builder files a `spec-writer` row to align AC 4. DECKS_UNREADABLE wording and other departures are in `brain/04-UI/Collection Components.md` section 11.
