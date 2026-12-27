---
archived: true
archived_on: 2026-12-24
reason: finished validation note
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

## Retry 2

2026-12-11 · H-1229 + H-1235 (retry 2, f102455) · **FAIL** · checks: full set again; lessons L-001, L-002, L-003, L-007, L-014, L-019, L-020, L-023 (names swept at 390 and 1440), L-024; V-008, V-009, V-010, V-011, V-012.
- PASS V-008: lint clean, build OK, unit 3478/3478, no `NG0` or unhandled errors.
- PASS e2e full suite: 344 passed, 1 skipped, 1 failed: `add-cards-h1191.e2e.ts:188` AC 25d (1440) wishlist (`Element is not visible` on the snack-bar button in `dismissNotice`). That file is not touched here. On rerun it passed 4/4 with `--repeat-each=4`, and the whole file passed 10/10: a flaky test (L-002). Row H-1241. The emulator suite ran alone after the e2e: 8/8 passed, including the new `camera-scan-signout.emu.ts` (AC 21); Java 21 first on PATH.
- PASS H-1236: Chrome AX probe (CDP `getFullAXTree`) at 390 gives `102 copies of 2 cards, show list` / `, hide list`. A `/\s,/` sweep of every computed name on the scan screen, picker and search step at 390 and 1440 finds none. The e2e now asserts the exact name.
- PASS H-1237: a scripted grep of test titles finds every SCAN MUST ID and ACs 1 to 30. New tests: AC 2 (empty state and `?add=1`), AC 4 at 75, AC 18 (only `device-scan-chime` added), AC 21 (emulators), AC 27 / SCAN-083 (`riot-wording.spec.ts`), AC 30, SCAN-015, and COLL-134 (g).
- PASS H-1238: SCAN-055 and AC 25 now give `<name>, <code>` plus the variant label; the build matches (`Jinx, Demolitionist, OGN-030a/298 Alt Art`).
- PASS H-1239: H-640's current pins are Collection Import 0.31 and My Collection 0.41. A scripted scan of live specs, Spec Index cells, open board rows, the brief, the UI Index and API Contracts finds no current pin below SPEC-020 0.2.3, SPEC-001 0.6.11, SPEC-003 0.31, SPEC-007 0.41 or SPEC-010 0.36.1. Older versions appear only in history.
- PASS forced colours (390): the guide box keeps a 3 px border and the rows a 1 px border.
- FAIL (spec-drift, L-023): SCAN-055 0.2.3 gives "Overnumbered" and "Signed" as variant labels. The app shows `Overnumber` and `Signature` (e.g. `Loose Cannon, OGN-301*/298 Overnumber, Signature`). Row H-1240.
- NOTE: `check:privacy-release` still fails on "[set on release", as the release pattern expects. The empty list's "Add 1 copy" follows Brief H-1229 §9, and SEARCH-065 shows it the same way.
- NOTE: the e2e run rewrote the two H-1106 menu screenshots; they were restored to the committed files.

## Retry 3

2026-12-11 · H-1235 / H-1240 spec fixes + RJ's SCAN-021 decision (50107b0) · **FAIL** · scope set by the coordinator (H-1229's build passed in retry 2). Checks: L-011, L-023 (variant labels against `variantLabel`), L-001 (SPEC-020 0.2.4), L-007 (MUST IDs and ACs 1 to 31), lint, unit, and the scan e2e file.
- PASS lint; unit 3479/3479 with no `NG0` or unhandled errors; `camera-scan-h1229.e2e.ts` 24/24.
- PASS H-1240: SCAN-055 and AC 25 now take the label from `variantLabel` (the printing's `variant.label`, else `slugDisplayName(kind)`; null for base and unknown). This matches `collection-view.ts` lines 135 to 138, and the example "Loose Cannon, OGN-301*/298 Overnumber, Signature" is the Chrome AX name read in retry 2. The spec no longer lists any labels.
- PASS L-001: a scripted scan of live specs, Spec Index cells, open board rows, the brief, the UI Index and API Contracts finds no current pin below SPEC-020 0.2.4. Older versions appear only in history (the H-1102 and H-1235 row texts).
- PASS L-007: all 58 SCAN MUST IDs are named in test titles. ACs 1 to 31 are all named; AC 31 is in `scan-decider.spec.ts` (a confident `OGN-299/298` read at 75 locks with no picker, and Change printing moves the count to `OGN-299*/298`).
- FAIL (docs, L-011): SCAN-021's new sentence includes "the player fixes it with Change printing (SCAN-061)", which is not in RJ's words and is not marked *default, proposed*. AC 31's header gives the whole AC to RJ. The Summary's RJ table (Q6 to Q12) leaves out the new answer. Row H-1242.
- NOTE: "Just trust the read for now.." cannot be checked against the chat from here. The quote is consistent in SCAN-021, AC 31, the changelog, the Spec Index and the test title.

## Retry 4

2026-12-11 · H-1235 / H-1242 (f2b1844, SPEC-020 0.2.5) · **FAIL** · checks: L-011 in full on SPEC-020 (every RJ-labelled Source cell, the Summary table and bullets in both directions, the AC 31 header, the Spec Index cell); L-001 (0.2.5); L-007 (MUST IDs and ACs 1 to 31); lint; unit.
- PASS lint; unit 3479/3479 with no `NG0` or unhandled errors.
- PASS H-1242: the Q13 row quotes the question exactly as the coordinator gave it (both options) and RJ's answer "Just trust the read for now..". SCAN-021 gives RJ only option 1's text (trust the read; fix a wrong one via Change printing) and marks the rest *default, proposed*. The AC 31 header marks the printings and the steps as default. The Spec Index 0.2.5 cell agrees.
- PASS L-001: no current pin below SPEC-020 0.2.5 (My Collection, Spec Index, brief, UI Index, H-1229 row, API Contracts). Older versions appear only in the row texts of H-1235 and H-1242.
- PASS L-007: all 58 SCAN MUST IDs and ACs 1 to 31 are named in test titles.
- FAIL (docs, L-011): the Summary's default list names "the chime's sound", which SCAN-042 gives to RJ Q12. It also names "the recognition rules" with no carve-out for Q4 and Q13. SCAN-031's sentence on the band order and the last orientation sits under an RJ-only Source (Q3) with no label. The Summary's torch reference says SCAN-013 instead of SCAN-019. Row H-1243.

## Retry 5

2026-12-11 · H-1235 / H-1243 (7d16faa, SPEC-020 0.2.6) · **FAIL** · checks: L-011 in full (all RJ-labelled Source cells, the Summary both ways, the Open questions against the defaults, the AC 30 and AC 31 headers, the Spec Index cell); L-001 (0.2.6); L-007 (MUST IDs and ACs 1 to 31; AC numbers and titles unchanged against 0.2.5). Only brain notes changed since retry 4, so no code checks.
- PASS H-1243: the Summary's default list no longer names the sounds or the reader. It carves out RJ's Q2, Q4 and Q13 parts of the recognition rules, and a new bullet lists Q6 to Q13. The new Source-column intro says a row citing RJ gives only the clause that says so. SCAN-031's band order and last-orientation rule are labelled default. The torch reference is SCAN-019. SCAN-012, 024, 042, 044, 052 and 081 and the AC 30 header split RJ's part from the defaults. The Spec Index 0.2.6 cell agrees and adds no RJ words.
- PASS L-001: no current pin below SPEC-020 0.2.6. Older versions appear only in the row texts of H-1235, H-1242 and H-1243.
- PASS L-007: all 58 MUST IDs and ACs 1 to 31 are named in test titles. AC numbering is unchanged.
- FAIL (docs, L-011, open-question coverage): the Summary points "everything else" to Open questions 1 to 19. These defaults have no open question: the layout and the guide box's look (SCAN-012, SCAN-016); the torch's and mute's names, states and look (SCAN-019, SCAN-044); the remembered mute (only in closed OQ 4); the card view and list details (SCAN-040, 053, 060, 061). Row H-1244 (P2).

## Retry 6

2026-12-11 · H-1235 / H-1244 (5ac1ae0, SPEC-020 0.2.7) · **FAIL** · checks: L-011 in full (attribution; coverage of the Summary's default list by open questions only; every quoted RJ phrase in the Open questions checked against the Q1 to Q13 tables); L-001 (0.2.7); L-007 (MUST IDs and ACs 1 to 31, numbering unchanged). No code changed since 50107b0 (`git diff 50107b0..HEAD -- web functions` is empty).
- PASS H-1244: every item in the Summary's default list maps to an open question (6, 20, 16 and 11, 9 and 16, 17, 7, 16, 18, 15, 21, 22, 14, 2; none struck through). New questions 20 to 22 cover the layout and guide box, the torch and mute details with the remembered mute, and the card view and list. Question 6 now covers the availability rule and question 16 the 3.5 s pause. The Spec Index 0.2.7 cell agrees.
- PASS L-001: no current pin below SPEC-020 0.2.7. Older versions appear only in history row texts.
- PASS L-007: all 58 MUST IDs and ACs 1 to 31 are named in test titles; the AC numbering and titles are unchanged.
- FAIL (docs, L-011 verbatim): Open question 22 quotes RJ as "see the card it scanned"; his Q5 words are "see the card it canned". Row H-1245 (P2).
- NOTE: H-1229's build stands PASS from retry 2; no code has changed since.

## Retry 7

2026-12-11 · H-1235 / H-1245 (42c270e, SPEC-020 0.2.7) · **FAIL** · checks: a scripted diff of every quoted phrase near an RJ or Q cite in SPEC-020 (outside the RJ tables, split at `...`) against the Q1 to Q13 tables; L-001 pins for 0.2.7.
- PASS H-1245: open question 22 now reads "see the card it canned"; all three uses in the spec match Q5.
- PASS L-001: My Collection, Spec Index, brief, UI Index, the H-1229 row and API Contracts are at 0.2.7. The scripted scan of live specs and Index cells finds no lower current pin.
- FAIL (docs, L-011 verbatim): the script found three more quotes, older than this retry, that differ from RJ's words. "...material library we're using" should be "were using" (Q11); "get another card ready" should be "get a nother card ready" (Q2, SCAN-028 Source); "a list of cards to add" should be "the list of cards to add" (Q1, SCAN-060 Source). Also "The add your collections button" is capitalised. Row H-1246 (P2).
- Overall: H-1229 PASS (build passed in retry 2; no code has changed since 50107b0). H-1235 FAIL until H-1246 is fixed.

## Retry 8

2026-12-11 · H-1235 / H-1246 (7d4075a, SPEC-020 0.2.7) · **FAIL** · checks: a scripted diff of every quoted phrase in the whole of SPEC-020 (outside the RJ tables, split at `...`, case-sensitive) against the Q1 to Q13 tables, with each miss triaged by hand (UI strings, fact quotes and note titles are not RJ's); L-001 pins for 0.2.7.
- PASS H-1246: "get a nother card ready", "material library were using", "the list of cards to add" and the lower-case "the add your collections button" now match Q2, Q11, Q1 and Q5.
- PASS L-001: no current pin below 0.2.7 (My Collection, Spec Index, brief, UI Index, the H-1229 row, API Contracts; live specs and Index cells scanned).
- FAIL (docs, L-011 verbatim): the bullet headed "RJ's words (verbatim ...)" quotes "is it the right card?", which RJ did not write (Q4: "ask the user if it's the right card"); the Spec Index cell and the 0.1 changelog quote it too. "Flash symbol" and "A circle spinner from the material library were using" capitalise RJ's words, the same issue H-1246 fixed for "the add your collections button". Row H-1247 (P2).
- Overall: H-1229 PASS (build passed in retry 2; no code has changed since 50107b0). H-1235 FAIL until H-1247 is fixed.

## Retry 9

2026-12-11 · H-1235 / H-1247 (0014747, SPEC-020 0.2.7) · **FAIL** · checks: H-1247's Accept as written, a case-sensitive script over every quoted phrase in the whole of SPEC-020 and in its Spec Index cell, checked against the Q1 to Q13 tables; L-001 pins for 0.2.7.
- PASS H-1247: in SPEC-020, every quote that refers to RJ is now an exact substring of the tables. Compared with retry 8, only "Flash symbol", "A circle spinner ..." and "is it the right card?" left the miss list; the other 104 misses are UI strings, fact quotes and note titles, the same set triaged in retry 8. "ask the user if it's the right card" appears 6 times and matches Q4.
- PASS L-001: no current pin below 0.2.7.
- FAIL (docs, L-011 case): the Spec Index SPEC-020 cell quotes "... no need for any settings ..."; Q5 has "No need for any settings" (capital N). Row H-1248 (P3, one character).
- Overall: H-1229 PASS. H-1235 FAIL on this one character in the Spec Index cell; with it fixed, the Accept script passes.

## Retry 10

2026-12-11 · H-1235 / H-1248 (a25f6e8, SPEC-020 0.2.7) · **PASS** · check: H-1247 / H-1248 Accept script (case-sensitive, every quoted phrase in SPEC-020 and its Spec Index cell against the Q1 to Q13 tables).
- 088e0c4 did not change the cell (the script still found the miss); a25f6e8 does: the cell quotes "implement it in the add your collections button. No need for any settings ... see the card it canned, ...", which matches Q5. No miss in the cell; the spec's quote list is unchanged from retry 9 (UI strings, fact quotes and note titles only). H-1248 verified.
- Overall: H-1229 PASS (retry 2; no code has changed since 50107b0). H-1235 PASS.
