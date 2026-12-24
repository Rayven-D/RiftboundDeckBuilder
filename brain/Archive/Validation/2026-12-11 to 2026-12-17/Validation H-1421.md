---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1421

2026-12-14 · H-1421 (UI sweep 2026-12-13 fixes: Collection, card dialog and keywords; [[My Collection]] 0.42, [[Keyword Explanations]] 0.4.0 and 10 more spec bumps) on `claude/h-1421-sweep-collection-641e9f`, uncommitted on f318a59 · **FAIL** · checks: the Accept, V-008 (lint, prod build; unit and full e2e taken from the caller's run), V-009 (wikilinks in the diff), V-010/V-012 not in scope beyond the diff grep, lessons L-001, L-002, L-003, L-007, L-011 (quote check), L-014, L-019, L-023, L-024, my own browser probe.

**Failures**
- test-fail (H-1442): two-user emulator suite (`npm run e2e:emulators`, L-024): `friends-two-user.emu.ts:83` and `trades-two-user.emu.ts:59` wait for the Load test data option "Small: 150 cards", which COLL-C1 changed to "Small: 50 cards". The friends `beforeAll` times out (240 s) and the trade test times out (600 s): **2 failed, 5 did not run, 2 passed** (camera-scan-signout). The C30 edit at `friends-two-user.emu.ts:313` never ran.
- pins (H-1443, L-001 history clause): [[Spec Index]] SPEC-008 status cell "(0.9.1, H-1211, 2026-12-11: text only, live `·` quotes reworded to match SPEC-005 **0.42**" was rewritten to **0.43**; the 0.9.1 entry in [[Shared Cards and Lock-in]] still says 0.42 and 0.9.1 was made against 0.42.

**Passed**
- Accept, findings: 1 (focus back to the folder ⋮; unit + e2e), 2 (COLL-C9 Deleted 1 copy with Undo; unit), 3 (count unit, "Showing x of y cards"; unit + e2e), 4 (pinned dialog head; e2e), 5 (Baccai Sandspinner: Deflect and Assault 2 each show their own sentence, seen in Chrome at 1440 and 390; leftovers H-1441), 6 (COPY-094 no notice without decks; unit + emu camera-scan-signout test 2 passed), 7 and 8 (e2e at 390), 9 (line removed, COLL-C4), 10 (Edit folder e2e; Your tags: 16 px from "No tags yet." to the footer at 1440 and 390, measured), 11 (unit), 12 (e2e), 13 (sample-data unit), 14 and 15 (seen in Chrome: "Discard your list?" Keep editing / Discard; review lists "Left out:" Line 2 foo bar baz), 16 (H-1440 with reason).
- Copy Review rows (Collection, Card dialog & keywords): old-string grep over `web/src/app` (non-test) finds none of the replaced strings in use; new strings present. Seen in Chrome at 1440 and 390: "Test data." banner, "Remove test data first.", "Some link filters were ignored.", Your tags (no "New tag", "Doesn't count as owned in decks.", "No tags yet.", no "Excluded from decks" marker on a created exclude tag), card dialog (no "No tags yet.", no friends helper line, no Decks that need this card section without decks, "Unit · Fury · 6 energy · 6 might", no "Source:" line), Paste ("e.g. 3x Lightning Rush", no lede, no plain-text format line), review ("3 cards ready.", "Left out:", no mode hints), no "Card data as of" line. COLL-C10 is merged into S4 (Sign-in group, Dropped list), not this item.
- No console errors or page errors at 1440 and 390 (test set: list, card dialog, folder, Add blocked, bad deep link, Your tags; real cards: list, Baccai dialog, Paste, review, discard). L-023: CDP full AX tree swept on each of those screens for `/\s,/` and the removed strings: 0 hits.
- V-008: `npm run lint` clean; `npm run build` OK. Unit 221 files / 3572 tests, 0 NG0, and full e2e 473 passed (2 fixed and rerun) are the caller's runs (not rerun, per brief).
- L-001: every live spec's primary Depends-on / `pins:` pin of the 12 bumped specs is current (scripted; Shared Cards and Lock-in is superseded); Spec Index version cells all current. L-019: edited Depends-on lines balanced. V-009: every wikilink added in the diff resolves.
- L-007: scripted MUST-ID grep of SPEC-007, SPEC-011, SPEC-013, SPEC-015 test titles: no new unnamed IDs against f318a59 (unnamed lists unchanged: 31, 3, 11, 18, all pre-existing).
- L-011: RJ quote "Bugs + all copy as proposed" is identical everywhere it is cited (50 places); builder choices (split rule, "Keep editing") are labelled *default, proposed*.

**Notes**
- SPEC-005 0.43 is also the number the unmerged `loop/H-1221-sr-nits` work uses (board rows H-1225, H-1228 cite SPEC-005 0.43 / 0.43.1 and SPEC-010 0.37); expect a version clash at merge.
- [[Collection Test Data]] still describes the sets as Small (150) / Large (5,000) (printings); the app now says 50 / 1,667 cards.
- I ran `npm ci` in `functions/` (needed by the emulator suite). The temporary probe file was deleted; all servers and emulators I started have stopped.

## Retry 1

2026-12-14 · H-1421 retry 1 (uncommitted on f318a59) · **FAIL** · checks: H-1442 Accept (emulator log), H-1443 Accept (scripted Spec Index history diff), old-label grep over `*.emu.ts`, `web/src` and live brain notes, L-001 history clause, L-024.

**Failures**
- pins (H-1443 reopened): scripted diff of every Spec Index status cell against f318a59 (each old cell must survive verbatim after the new prepended entry): 12 cells changed, 11 only prepend the H-1421 entry; the SPEC-020 ([[Camera Card Scan]]) cell's 0.2.2 clause "(H-1229, 2026-12-11 … SCAN-101 strings, SPEC-001 0.6.12" now reads **0.6.13**. Expected 0.6.12 (history), actual 0.6.13. The SPEC-008 clause is fixed (0.42 again).

**Passed**
- H-1442: `friends-two-user.emu.ts:83` and `trades-two-user.emu.ts:59` use `getByText(/^Small: 1?50 cards$/)`; the caller's `npm run e2e:emulators` log (E2E_PORT 4393) shows ok 1 to 9, "9 passed (3.5m)", "Script exited successfully (code 0)", incl. friends test 2 (the C30 check at :313). Not rerun, per brief. Confirmed done.
- Old labels: no `*.emu.ts`, no `web/src` file and no live spec quotes "Small: 150 cards" / "5,000 cards" as current UI text; [[Collection Test Data]] now says "Small: 50 cards" / "Large: 1,667 cards" (150 / 5,000 printings). Other hits are history (UI Sweep 2026-12-13 reports, the H-1442 row), SEARCH-053's "not 5,000" contrast, and trade-picker printing counts ("Showing 27 of 150 cards", SEARCH-064, Trade Screens Build H-834), which are not the test-data labels.
- No spec changelog entry was rewritten in the diff (no removed `- x.y` changelog lines).

**Notes**
- `brain/07-Loop/UI Sweep/Coverage.md:230` still lists the Load test data dialog as "Fill your account…", Small "150 cards, 3 decks", Large "5,000 cards, 3 decks (a long list, to test scrolling)"; also lines 189, 214, 248 name strings H-1421 removed. It is the sweep inventory stamped per sweep and rewritten by `/ui-sweep`, so not filed as a failure here; the next Collection sweep should refresh it.

## Retry 2

2026-12-14 · H-1421 · PASS · Spec Index row diff (script, all 20 SPEC rows vs f318a59) and spec changelog check · no failures

- Rows: 5 unchanged; 15 changed. In all 15 the status cell differs only by a new H-1421 entry at the front, and the old text is kept verbatim after it (the SPEC-020 0.2.2 clause reads SPEC-001 0.6.12 again). Name and id cells are identical. Version cells and Depends-on / pins differ only in version numbers.
- Changelogs: no spec changelog line was lost, except the old "Current:" line of Card Data Model, which is now the plain 0.6.12 entry with its text kept.
- H-1443 stays done.
