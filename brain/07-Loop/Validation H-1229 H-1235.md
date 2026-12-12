---
tags: [loop, validation]
---
# Validation H-1229 H-1235

2026-12-11 · H-1229 (build of [[Camera Card Scan]] 0.2.2) + H-1235 (spec alignment) · branch `loop/H-1102-scan-spike` at d48a77b · **FAIL** · checks: lessons L-001, L-002, L-003, L-007, L-011 (spot), L-014, L-017, L-019, L-020, L-023, L-024; V-008 (lint, build, unit), V-009 (wikilinks of the changed brain notes), V-010, V-011, V-012; Accept of both rows.
- PASS V-008: lint clean; build OK (main 552 kB raw, no Tesseract code in `main`; `/scan-reader/5.1.1/` worker 124 KB + core 3.94 MB per variant + `eng.traineddata.gz` 2.95 MB, about 7.0 MB fetched); unit 3476/3476, no `NG0` or unhandled errors (L-002).
- PASS e2e (L-024 full suite): 342 passed, 1 skipped, 1 failed: SCAN-072 (1440) failed with `ENOENT` on its trace artifact because the emulator suite ran at the same time in the same `test-results` folder (my run, env). L-020: rerun `--repeat-each=4`: 4/4 passed. Emulator two-user suite: 7/7 passed.
- PASS screenshots (L-024): Add menu at 390 and 1440, base vs head: same pills and positions, the fourth pill "Scan cards" added above the button. Scan screen, picker, lock, review screenshots read.
- PASS Accept items: sign-out clears the scan list (`createBrowserStores().clearAll` test, chime key stays; SYNC-091, SYNC-141 (d) agree, L-014); IMP-084 / AC 78 tests pass; no third-party request on open (e2e AC 16); privacy notice 0.8 blocks in `/privacy` word for word (AC 28 test), no spec IDs in the shown text.
- PASS forced colours (probe, 390): guide box 3 px solid, list rows 1 px solid borders.
- PASS H-1235: scripted pin scan (wrapped Depends-on joined, `pins:`, Spec Index cells, open board rows) finds no live pin below SPEC-001 0.6.11 or SPEC-020 0.2.2; CARD-072 carve-out present; notice text has no spec IDs; SCAN-004/018/028/031/042/063/081 additions marked *default, proposed*, builder; every SCAN-101 string and every status/error string quoted in the spec exists in the code; L-019 parentheses balanced on every edited Depends-on line.
- PASS `check:privacy-release` fails on "[set on release" as expected: the established pattern (placeholder added in be08cbc, dated by the release commit cec9665).
- FAIL (a11y, L-023) Chrome AX name of the 390 tray button is `102 copies of 2 cards , show list` (and `, hide list`); expected `102 copies of 2 cards, show list` (SCAN-101). Row H-1236.
- FAIL (traceability, L-003/L-007) unnamed: AC 2, AC 30, SCAN-015, SCAN-083 (MUST); untested clauses: AC 27 string search, AC 2 empty-state pills, AC 21 sign-out while open, AC 4 one-read lock at 75, AC 18 "only" the chime key; COLL-134 (g) in no title. Row H-1237.
- FAIL (spec-drift, L-023) picker option names carry the variant (`Jinx, Demolitionist, OGN-030a/298 Alt Art`); SCAN-055 / AC 25 say `<name>, <code>` ("Jinx, Demolitionist, OGN-030a/298"). Row H-1238.
- FAIL (pins, L-001) blocked row H-640 "Current pins" still [[Collection Import]] 0.30 and [[My Collection]] 0.40 (now 0.31, 0.41). Row H-1239.
- NOTE: while the picker is open the scan screen's list buttons stay in Chrome's AX tree (stacked Material dialogs share the overlay container; focus is trapped). Same as other stacked dialogs in the app; not filed.
- NOTE: an empty list's disabled button reads "Add 1 copy" (`copies || 1`), the same as the SEARCH-065 dialog; spec says "Add `<n>` copies" disabled when empty.
- NOTE: [[API Contracts]] heading still says "SPEC-020 0.2 SCAN-001…100" (now 0.2.2, SCAN-101).
- NOTE: board rows H-1179 and H-1225 cite SPEC-010 0.37, which is not on `origin/dev` (0.36) or this branch (0.36.1): a version clash to watch when those branches merge.
- NOT TESTED (RJ's or out of reach): a real camera, iOS, real audio and vibration, Riot's answer on scanning.
