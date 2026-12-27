---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
item: H-1422
date: 2026-12-14
---
# Validation H-1422

UI sweep fixes for Decks, deck detail, history, editor and deck import ([[Your Decks Ownership View]] 0.44, [[Deck Import]] 0.37, [[Deck Legality]] 0.8.11, [[Physical Copies and Folders]] 0.7.2). Diff checked against HEAD (uncommitted on `loop/ui-sweep-fixes-2026-12-13`).

2026-12-14 · H-1422 · FAIL · unit x3, e2e full, lint, build, pin scan (L-001), paren balance (L-019), RJ-quote diff (L-011), traceability of touched MUST IDs (L-007), wikilinks (V-009), V-010, V-012, browser spot check at 1440 and 390 · 1 failure

## Checks
- **V-008 unit:** run 1 (with the e2e run going at the same time) had 5 failures: timeouts in collection-search, deck-editor AC 43, decks-list AC 23, wishlist R-06, and one scroll-timing assert in deck-detail OWN-110. The 5 files pass alone (209/209). Runs 2 and 3 on an idle machine: 3565/3565 each. No `NG0` codes (L-002). Counted as load flakes; H-1455 already covers flaky unit tests.
- **V-008 lint:** all files pass. **Build:** production build OK.
- **e2e full** (port 4433): 479 passed, 1 skipped, 2 failed, both in `camera-scan-h1229.e2e.ts` (SCAN-003 AC 2 at 390, SCAN-102 (c) AC 54 at 390), which this change does not touch. Rerun `--repeat-each=4` on an idle machine: 12/12 passed. The failures came from load, not from this change.
- **Browser spot check** (temporary Playwright file, since deleted) at 1440 and 390 on /decks, the Add deck sheet, /decks/:id, the Rename dialog, a card panel, history, the version view, /decks/new, /edit, and not-found on all three routes: none of 27 old strings is present; the AX tree has no `/\s,/`; no console errors. Seen: tiles "55 of 66 available" and "66 of 66 locked in"; no percent chip; Rename is titled "Deck details"; history shows "View" and "New deck from this"; not-found shows "Deck not found" with no Back to Decks button; the phone Save button is 44 px; the version sheet meta text starts at x=16, the same as the title (Decks finding 4); the phone editor h1 is nowrap with an ellipsis (Editor finding 6).
- **L-001 pins:** SPEC-002 0.8.11, SPEC-005 0.44, SPEC-006 0.37 and SPEC-015 0.7.2 match the Spec Index version cells. Every live spec this session owns pins the new versions. **FAIL:** Wishlist Depends-on keeps the prose "SPEC-005 (pinned at 0.42 above" (H-1456). The pin-only diffs changed no history lines.
- **L-019:** the edited Depends-on lines have balanced parentheses (Deck Import 9/9, My Collection 7/7, Wishlist 48/48, Physical Copies 35/35, Trades 12/12).
- **L-011:** every new RJ quote is exactly "Bugs + all copy as proposed" (51 occurrences). The first-option picks, the 90 % threshold, "Locked in 3", "Deck details" and the omitted "Imported" are marked *default, proposed* and named in SPEC-005 Open question 40.
- **L-007:** 71 MUST rows changed. 68 are named in test titles. Not named: DECK-099, OWN-066, OWN-128.
- **V-009:** every new wikilink resolves. **V-010 / V-012:** clean.

## Failures
- pins · L-001 prose pin · brain/02-Specs/Wishlist.md Depends on: expected "pinned at 0.44 above", actual "pinned at 0.42 above" → H-1456 (spec-writer)

## Notes
- Stale pins in specs owned by other sessions (merge-time item): SPEC-010, SPEC-003, SPEC-017 and SPEC-018 still pin SPEC-005 0.42, SPEC-006 0.36 and SPEC-015 0.7.1. Their Spec Index status cells too. Board rows H-1225 and H-1228 cite SPEC-005 0.42/0.43 (WIP on loop/H-1221-sr-nits).
- Specs owned by other sessions that still quote the old strings: SPEC-004 CAT-045 (verdict labels) and SPEC-016 WISH-054 ("Added 2 copies of 1 card"). SPEC-006 already states the EDIT-C11 "Edit" crumb, which the app does not show yet (H-1451).
- Follow-ups H-1450 to H-1455 cover findings and rows outside this session's files.

## Retry 2

2026-12-14 · H-1422 · PASS · pin scan (L-001, scripted, 4 bumped specs, 62 hits read), paren balance (L-019), traceability (L-007, scripted, 72 changed MUST IDs), unit (2 edited files, 23/23 x2, no NG0), e2e decks-copy-h1422 (10/10, port 4437), lint · 0 failures

Only the Wishlist prose pin and three test titles changed since try 1; no product code changed, so the try-1 full unit, full e2e and browser results stand.

- **L-001 pins:** scripted scan of every live spec's joined Depends-on line and `pins:`, prose "pinned at X" next to each bumped spec, the [[Spec Index]] version and Depends-on cells, and open/todo/blocked board rows, for SPEC-002 0.8.11, SPEC-005 0.44, SPEC-006 0.37 and SPEC-015 0.7.2. Wishlist now reads "SPEC-005 (pinned at 0.44 above; ..." (H-1456 fixed, marked done). Every spec this session edits pins the new versions; the Index version cells match. The other 62 hits are history entries (pin checks, "was" lists, superseded SPEC-008) or specs and rows owned by other sessions (see Notes).
- **L-019:** Wishlist Depends-on has 48 "(" and 48 ")" (dev 46/46).
- **L-007:** every changed MUST ID (72) is named in a test title. DECK-099 (deck-import-text.spec.ts describe), OWN-066 (decks-copy-h1422.e2e.ts SHELL-C7), OWN-128 (deck-history.spec.ts line 174) are now named. Unnamed: none.
- **Unit:** `ng test --include` on deck-history.spec.ts and deck-import-text.spec.ts: 2 files, 23/23, twice; no `NG0` or unhandled errors (L-002).
- **e2e:** decks-copy-h1422.e2e.ts on port 4437: 10/10 at 1440 and 390. The server stopped with the run; no brain/07-Loop PNG changed.
- **Lint:** all files pass.

### Notes
- Other sessions' specs still pin older versions (merge-time item): SPEC-010 Accounts and Sync, SPEC-003 Collection Import, SPEC-018 Friends and Visibility, SPEC-017 Home Page `pins:`, and their Spec Index cells (SPEC-005 0.42, SPEC-006 0.36, SPEC-015 0.7.1).
- Board rows H-1225, H-1228 and H-640 cite SPEC-005 0.43 / 0.43.1, a version that exists only on another session's WIP branch (this branch goes 0.42 to 0.44, origin/dev is 0.42). Reconcile when the branches merge.
