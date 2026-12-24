---
tags: [loop, validation]
updated: 2026-12-23
---
# Validation H-1607 H-1577

2026-12-23 · H-1607, H-1577 · FAIL · commit e1ceb2f6, base origin/dev 233ca29d · lint, `npx eslint` on the touched e2e files, build, unit (4049), full `npx playwright test` (766), AC 61 x 168, misread e2e 40 + 40, misread e2e on the base (10), reruns of 3 e2e failures on HEAD and base, L-001 pin scan, L-007 traceability grep, docs · 3 failures (traceability, pins, docs) + 1 pre-existing test failure on dev · RJ's try on the stand (H-1607 Accept) not checkable here

The diff since origin/dev is the 14 files of these items only (scan code, its tests, `fake-camera.ts`, SPEC-020 0.6.3, Spec Index, TCGplayer Prices pin, API Contracts v1.100 / v1.101, Session Log). The builder ran no full browser run, so nothing was reused: every run below is mine.

## Checks run
- **V-008 lint:** PASS (`npm run lint`: all files pass). `npx eslint` on `camera-scan-misread-h1607.e2e.ts`, `camera-scan-idle-heat-h1608.e2e.ts`, `fake-camera.ts`: clean. `camera-scan-strip-h1569.e2e.ts`: 2 errors (line 72 `no-useless-assignment`, line 191 `consistent-type-definitions`), both also on origin/dev's copy of the file and outside the added lines (1794 to 1868): pre-existing, see Notes.
- **V-008 build:** PASS (`npm run build`).
- **V-008 unit / L-002:** PASS. 242 files, 4049 of 4049; no `NG0` code and no unhandled error in the output.
- **Full browser run** (`E2E_PORT=4327 npx playwright test`, 1.9 h): 761 passed, 3 failed, 2 skipped. Every camera-scan file passed, including the H-1607 misread test (6 + 6), the stack e2e, AC 121 and the six H-1577 tests (strip-h1569 :1797 x3, :1824 x3); the known flakes strip-h1569 :741, :1048, :1657 and stack-h1600 :223 passed. The 3 failures are outside the diff (see L-020 below). Skipped: the H-1608 probe (inert without `H1608_SECONDS`, its `beforeAll` builds nothing) and one older skip.
- **L-020 reruns** (`--repeat-each=4`, alone): `shell-home-h1420.e2e.ts:106` failed 4 of 4 on HEAD and 4 of 4 on origin/dev (clean worktree, own `npm ci`): it expects "Last updated [set on release: date dev → main ships prices]" and gets "Last updated December 23, 2026" since the 0.0.9 release commit `9b23243a` dated the privacy notice. Pre-existing, deterministic: proposed row. `notice-dialog.e2e.ts:69` (SYNC-161 (c)): HEAD 1024x700 2 of 4, 1440x800 0 of 4; origin/dev 1024x700 4 of 4, 1440x800 1 of 4. Pre-existing, already H-1509 and H-1493.
- **AC 61 wrong-card batches (L-027 shaking runs):** PASS. `AC61_ALL=1 camera-scan-left -g "AC 61" --repeat-each=4`, twice: 84 of 84 and 84 of 84 (168 runs; three cards incl. OGN-265/298 at three spots, list open and closed, 1 % shake every 120 ms, real reader).
- **H-1607 Accept, misread at 40 tries each:** PASS. `H1607_TRIES=40 camera-scan-misread-h1607.e2e.ts`: normal speed 40 added, 0 asked before, **0 questions over the lying card**, 40 laid-on cards added, 0 missed, list exactly as added (no second copy, no wrong card); 1.4 s a read with confidence 20: the same, 40 / 0 / 0 / 40 / 0. The same test on origin/dev's scan code (test and `fake-camera.ts` copied into the base worktree, 10 tries, normal speed): **7 of 10 asked over the lying card**, 3 laid-on cards asked instead of added; it fails as it should, so the test is not empty (the builder reported 10 of 10).
- **H-1607 Accept, Skip and "a different card laid on top":** PASS. Unit `scan-stack.spec.ts` H-1607 block (6 tests: no question in and after the countdown, with its own name read now and then, a different card asked by partial code and added by a sure read, Skip over the unmoved card keeps it the last card, A-B-A with B's code in the band, Skip after a move keeps the old rule) passed in the unit run; the e2e above adds all 80 laid-on cards.
- **H-1607 Accept, stack e2e:** PASS in the full run (all `camera-scan-stack-h1600` tests, AC 157 included).
- **H-1607 Accept, RJ tries it on the stand:** SKIPPED (needs RJ and the stand). The item parks as `verify` for that try.
- **H-1577 Accept:** PASS. e2e strip-h1569 :1797 (best guess: list x99, live region "You can add up to 99 copies of one printing at once.", said again, no "Now 99."; Skip: x99; another card: Jinx x1, Viktor x99) and :1824 (Change printing 1 s into the countdown, three ways: (f3) with a running countdown); unit `scan-decider.spec.ts:737`. The string equals `ADD_LIST_TEXT.atMax` (`web/src/app/shared/import/add-list.ts:43`).
- **L-003 / L-007 traceability:** FAIL, see Failures 1. Scripted grep of every `| SCAN-nnn | MUST |` ID (96) and every AC number of SPEC-020 against `it(` / `test(` / `describe(` titles in `web/src` and `web/e2e`: every MUST ID is named; **unnamed ACs: 168, 169** (both new in 0.6.3). Numbers 131 and 137 to 149 are not ACs in the spec.
- **L-001 pins:** FAIL, see Failures 2. SPEC-021 `pins:` has SPEC-020 0.6.3; Spec Index SPEC-020 version cell 0.6.3; no board "Current pins" block and no other live spec Depends-on pins SPEC-020. The Spec Index SPEC-021 row's Depends-on cell still says SPEC-020 0.6.1 (also 0.6.1 on dev: stale since 0.6.2).
- **L-025 API Contracts:** header 1.101; v1.100 has a section note and a changelog line, v1.101 a changelog line; no earlier change uses either number. The "is unchanged" re-check (L-001 proposed) fails, see Failures 3.
- **L-011:** PASS. Every new clause is labelled *default, proposed*, no RJ words; Summary bullet, changelog line and Spec Index cell say so; the new defaults are in Open question 35 (r6) and (r7); (r6) keeps the best-guess text as RJ's to decide.
- **L-014 strings:** PASS. "Is this the right card?" and "You can add up to 99 copies of one printing at once." equal the code; no quoted string was changed.
- **L-019:** PASS (SPEC-021 `pins:` edited, no brackets; balanced as on dev).
- **L-030:** the full run rewrote 14 evidence PNGs in `brain/07-Loop/`; restored with `git checkout`. `git status --short` clean before this note.
- **CRLF:** PASS. The five edited brain files are CRLF on every line (662, 50, 283, 2277, 29).
- **L-027, real card images and wrong printings:** SKIPPED (no real-image harness in the repo: the fake camera draws text cards only, and the "stand profile" with real images is H-1603, not started). The change narrows when a partial code asks; the shaking batches, the misread e2e and the full scan e2e are the evidence instead.
- **Servers:** every run's `ng serve` stopped with its run; ports 4327 and 4328 free at the end; the base worktree was removed.

## Failures
1. **traceability (L-003, L-007), builder:** AC 168 and AC 169 (SPEC-020 0.6.3) are named in no test title. Expected: a test whose title names "AC 168" (the misread e2e and the `scan-stack.spec.ts` H-1607 tests the AC cites) and "AC 169" (strip-h1569 :1797, `scan-decider.spec.ts:737`). Actual: the misread e2e names AC 157, the x99 e2e names SCAN-053 (a) and Open question 35 (r6), its describe names AC 167.
2. **pins (L-001), spec-writer:** [[Spec Index]] SPEC-021 row, Depends-on cell: expected "SPEC-020 0.6.3" (as SPEC-021's `pins:`), actual "SPEC-020 0.6.1". Stale since 0.6.2 (H-1576's validation missed it).
3. **docs (L-001 "unchanged" re-check, L-025), builder:** [[API Contracts]] changelog v1.100 says "SPEC-020 0.6.1 unchanged", but this change moves the "Camera card scan" heading from 0.6.2 to 0.6.3 and SPEC-020 0.6.3 adds SCAN-028 (c) to (e); v1.101 cites "SPEC-020 0.6.2 Open question 35 (r6)", but the built text is recorded in 0.6.3. Expected: both lines name 0.6.3 and the heading's pin move. Actual: 0.6.1 / 0.6.2.

## Proposed rows (validator does not edit the board; IDs reserved H-1700 to H-1709)
- **H-1700** · P1 · builder · from validator · depends none · Test titles name SPEC-020 AC 168 (misread e2e, `scan-stack.spec.ts` H-1607 tests) and AC 169 (strip-h1569 x99 tests, `scan-decider.spec.ts` H-1577 test) · Accept: a scripted grep of test titles finds AC 168 and AC 169; those tests still pass.
- **H-1701** · P1 · spec-writer · from validator · depends none · [[Spec Index]] SPEC-021 Depends-on cell pins SPEC-020 0.6.1; SPEC-021 pins 0.6.3 · Accept: the cell says 0.6.3 and an L-001 scan of SPEC-020 pins is clean.
- **H-1702** · P1 · builder · from validator · depends none · [[API Contracts]] v1.100 says "SPEC-020 0.6.1 unchanged" and v1.101 cites 0.6.2 for (r6); both belong to 0.6.3, and neither says the "Camera card scan" heading moved 0.6.2 → 0.6.3 · Accept: both lines name 0.6.3 and the pin move; header and labels still 1.101 / 1.100.
- **H-1703** · P0 · builder · from validator · depends none · `shell-home-h1420.e2e.ts:106` fails 4 of 4 on origin/dev 233ca29d: it expects "Last updated [set on release: …]" on /privacy, and release 0.0.9 (`9b23243a`) dated it "Last updated December 23, 2026" · Accept: the test passes 4 of 4 with `--repeat-each=4` on dev and still checks the dates read like What's new.

## Notes
- `notice-dialog.e2e.ts:69` at 1024x700 now fails 4 of 4 on origin/dev (alone); H-1509 calls it flaky. Added evidence only; no new row.
- `camera-scan-strip-h1569.e2e.ts` has 2 ESLint errors (lines 72, 191) on dev too; `npm run lint` does not cover `e2e/`. Not filed.
- Behaviour to watch on the stand: while the last card lies unmoved, a partial code never asks, so a card swapped in with no movement the picture check sees (a same-art twin, a star print) and read only partly is not asked about. On a stand the hand moves the picture; the fake camera's instant swaps did not show it (80 of 80 laid-on cards added).
- The builder's claims hold: misread 40 / 40 with 0 questions and 0 second copies, unit 4049, build and lint. The base comparison gave 7 of 10 asked, not 10 of 10.

## Retry 1

2026-12-23 · H-1607, H-1577, H-1566, H-1567, H-1710 · FAIL (H-1710; the other four PASS) · commit e3c90f65, base origin/dev 233ca29d · lint, `npx eslint` on the touched e2e files, build, unit (4060, twice, plus the failing file alone x3), full `npx playwright test` (768), AC 61 x 168, misread e2e 40 + 40, low-confidence e2e x5, the full run's 7 failures alone x4 on HEAD and 3 of them x4 on the base, L-001 pin scan, L-007 traceability grep, L-011 quote diff, L-025, docs · 1 failure (spec-drift) + 1 pre-existing test-fail row · RJ's try on the stand (H-1607 Accept) not checkable here

Nothing was reused from the builder (no full browser run in its brief); every run below is mine. The full run ran in this worktree while the AC 61 batches, then the misread and low-confidence runs, ran in a second worktree of e3c90f65 (own `npm ci`, port 4329): two checkouts, so no shared `test-results` (L-020), but the PC was loaded, so every full-run failure was rerun alone.

### Try-1 failures, re-checked
- **Failure 1 (traceability):** fixed. Scripted grep of every `| SCAN-nnn | MUST |` ID (96) and every AC number (146, 1 to 171) of SPEC-020 0.6.4 against `it(` / `test(` / `describe(` titles in `web/src` and `web/e2e`: none unnamed. AC 168: the misread e2e and the six `scan-stack.spec.ts` H-1607 tests; AC 169: strip-h1569 :1797 and `scan-decider.spec.ts`; AC 170: `scan-decider.spec.ts` (6) and `camera-scan-low-confidence-h1710.e2e.ts` (2); AC 171: `scan-decider.spec.ts` (2).
- **Failure 2 (pins):** fixed. [[Spec Index]] SPEC-021 Depends-on cell says SPEC-020 0.6.4, as SPEC-021's `pins:`.
- **Failure 3 (docs):** fixed. [[API Contracts]] v1.100 and v1.101 cite SPEC-020 0.6.3 and the heading's move 0.6.2 to 0.6.3; v1.102 moves it to 0.6.4.

### Checks run
- **V-008 lint:** PASS (`npm run lint`). `npx eslint` on `camera-scan-low-confidence-h1710.e2e.ts`, `camera-scan-misread-h1607.e2e.ts`, `camera-scan-idle-heat-h1608.e2e.ts`, `fake-camera.ts`: clean; `camera-scan-strip-h1569.e2e.ts`: the same 2 pre-existing errors as try 1 (lines 72, 191).
- **V-008 build:** PASS.
- **V-008 unit / L-002:** PASS for these items. Run 1 (during the full browser run): 4058 of 4060, `copies.spec.ts` COPY-107 (1005 ms, limit 1000) and `decks-list.spec.ts` "SPEC-005 AC 26 tournament tile" (`waitFor` timed out). Run 2: 4059 of 4060, the same AC 26 test, with NG0406 in its teardown only. `decks-list.spec.ts` alone x3: 2 of 3 passed. Neither file is in the diff; AC 26 is already H-1625. Every scan unit test passed in both runs.
- **Full browser run** (`E2E_PORT=4327 npx playwright test`, 2.3 h): 759 passed, 7 failed, 2 skipped (plus `stack-h1600 :223` at 320 x 640, a `test.fail` known limit, failing as expected). All H-1607, H-1577 and H-1710 tests passed (misread x2, low-confidence x2, strip :1797 x3, :1824 x3, the stack AC 157 piles). Failures: `camera-scan-h1229 :1698` ("a card was just added"), `stack-h1600 :320`, `:352`, `strip-h1569 :741`, `:1048`, `shell-home-h1420 :106` (H-1703 of try 1, 0.0.9's dated privacy notice), `skeleton-scroll :62` (/collection 375 x 812, CPU / 6).
- **L-020 reruns alone** (`--repeat-each=4`, nothing else running): `stack-h1600 :320` 8 of 8, `:352` 8 of 8, `strip-h1569 :741` 24 of 24, `stack-h1600 :223` 390 x 844 4 of 4 (320 x 640 failed as `test.fail` expects, 3 "not added", 3 questions, 0 wrong, 0 twice, as in the full run). Repeating: `camera-scan-h1229 :1698` "a card was just added" failed 3 of 4 (strip seen after the due switch: `ids` `['default', 'c0']` at line 1717), `strip-h1569 :1048` (SPEC-020 AC 116) 3 of 4 ("Scan anyway" not clickable within 1.5 s, line 1055), `skeleton-scroll :62` CPU / 6 2 of 4. **On origin/dev 233ca29d** (clean worktree, own `npm ci`, alone): 3 of 4, 1 of 4, 2 of 4; `:1698` also 2 of 4 there under load. Pre-existing on dev: row H-1712.
- **AC 61 wrong-card batches (L-027 shaking runs):** PASS. `AC61_ALL=1 camera-scan-left -g "AC 61" --repeat-each=4`, twice: 84 of 84 (39.4 min) and 84 of 84 (36.8 min); 168 runs, no wrong card, no second count, no picker. AC 61 results unchanged (H-1710 Accept).
- **H-1607 Accept, misread at 40 tries each:** PASS. `H1607_TRIES=40 camera-scan-misread-h1607.e2e.ts`: normal speed 40 added, 0 asked before, **0 questions over the lying card**, 40 laid-on cards added, 0 missed, list exactly as added. 1.4 s a read, confidence 20: 39 added, **1 asked before its add, by the new SCAN-052 (e) picker** ("Read with low confidence (UNL-113a/219)", the right card first; Skipped by the test), **0 questions over the lying card**, 39 laid-on cards added, 1 asked (partial code "SFO 037/22"), 0 missed, list exactly as added (no wrong card, no second copy). Try 1 had 40 / 0 there: the one extra question is SCAN-052 (e) working as specified, not a miss.
- **H-1607 Accept, stack e2e:** PASS (AC 157 piles 4 of 4 in the full run, 0 wrong, 0 twice; the stack failures above passed alone).
- **H-1607 Accept, RJ tries it on the stand:** SKIPPED (needs RJ and the stand).
- **H-1577 Accept:** PASS (strip :1797 x3 and :1824 x3 in the full run; `scan-decider.spec.ts` AC 169 test in both unit runs).
- **H-1566 Accept:** PASS. SCAN-052 (e) and Open question 34 (c) say the same case (2 of the last 3, one filter, below 60, no name, 2.5 s); AC 170 exists; the builder row is H-1710 (filed in bookkeeping).
- **H-1567 Accept:** PASS. SCAN-021's 0.6.4 clause and SCAN-025 (f) carry RJ's "let's just stick with A"; the examples and "no second read" are *default, proposed* in Open question 46 (p); no behaviour change, so no builder row; AC 171's two unit tests pass.
- **H-1710 Accept:** FAIL, see Failures 1. AC 170 and AC 171 have named tests that pass; low-confidence e2e x5: 10 of 10; AC 61 unchanged. The build adds a condition SPEC-020 does not state.
- **AC 170 and the builder's `otsu` deviation:** judged to meet AC 170's behaviour. The rule keys on one filter, whichever (`new Set(fits.map(filterOf)).size === 1`); the unit tests use `adapt` exactly as the AC and cover every When (2 of 3 at 2.5 s, 1 of 3, distance over 0.3, confidence 60, two filters, a name); the e2e drives the same path in the browser with `otsu`, the only filter that reads the fake camera's dark print. But neither test is the AC's Given ("the real print of `VEN-177/166` ... all reads of the `adapt` filter"): there is no real-image harness (H-1603). Part of H-1711.
- **L-001 pins:** PASS. SPEC-020 0.6.4 in its own Index cell, SPEC-021's `pins:` and Index Depends-on cell, and [[API Contracts]]' "Camera card scan" heading; no other live spec's Depends-on or `pins:` and no board "Current pins" block pins SPEC-020 (the remaining 0.6.0 / 0.6.1 hits are clause citations in SPEC-021 history). Spec Index cell-by-cell diff against origin/dev: only SPEC-020's version and cell and SPEC-021's pin changed.
- **L-011:** PASS. Every "H-1566: option B, add the picker case" (9) and "let's just stick with A" (8) is the same text; Q60 and Q61 are in the RJ-words table with the question asked; the defaults (reason line, nothing added, sheet kind, no repeat, "no name read" = 5 s; the `a`-twin examples) are in Open question 34 (h) and 46 (p), the changelog and the Index cell.
- **L-014 strings:** PASS. "Read with low confidence (`VEN-177/166`). Tap the right card." equals `PICKER_REASONS.lowConfidence` and the e2e's `REASON`.
- **L-019:** PASS (SPEC-021 `pins:` has no brackets).
- **L-025:** PASS. Header 1.102; v1.102 has a section note and a changelog line; origin/dev uses none of v1.100 to v1.102.
- **L-027, real card images and wrong printings:** SKIPPED (no real-image harness; H-1603 not started).
- **L-030:** the full run rewrote 14 evidence PNGs in `brain/07-Loop/`; restored with `git checkout`.
- **CRLF:** PASS (the six edited brain files, every line).
- **Servers:** every run's `ng serve` stopped with its run; ports 4327, 4329, 4330 free; both temporary worktrees removed.

### Failures
1. **spec-drift (H-1710 Accept "built exactly"), spec-writer:** `scan-decider.ts` `lowConfidence()` returns false while `this.unmoved` (the card just added lies unmoved), so SCAN-052 (e) never asks then; [[API Contracts]] v1.102 says so ("Not while the last card lies unmoved"), and the unit test "H-1607 / SCAN-028 (c) to (e), SCAN-052 (e): never over the card just added while it lies unmoved" asserts it. SPEC-020 0.6.4 does not: SCAN-052 (e) lists its conditions with no such exception, Open question 34 (h) does not name it, and SCAN-028 (c) covers only a partial code. Expected: the exception in SCAN-052 (e) (or SCAN-028 (c)), *default, proposed*, in Open question 34 (h), AC 170 (or AC 168) and the Index cell. Actual: the spec says (e) opens whenever its conditions hold. The same edit should make AC 170's Given match what the tests can do (fake camera, `otsu` in the browser, `adapt` in unit tests) or say the real-print run waits for H-1603.

### Proposed rows (validator does not edit the board; IDs reserved H-1711 to H-1719)
- **H-1711** · P1 · spec-writer · from validator · depends none · SPEC-020 SCAN-052 (e) and Open question 34 (h) leave out the built rule that (e) never asks while the card just added lies unmoved (`lowConfidence`, `this.unmoved`; API Contracts v1.102); AC 170's Given (real print, `adapt`) is not what its tests run · Accept: SCAN-052 (e) (or SCAN-028 (c)), Q34 (h), an AC and the Spec Index cell state the exception as *default, proposed*; AC 170's Given matches the tests or names H-1603 for the real print; L-001 and L-011 clean.
- **H-1712** · P3 · builder · from validator · depends none · Three browser tests fail repeatedly alone, on HEAD e3c90f65 and on origin/dev 233ca29d: `camera-scan-h1229.e2e.ts:1698` "a card was just added" (SPEC-020 AC 54; HEAD 3 of 4, dev 3 of 4), `camera-scan-strip-h1569.e2e.ts:1048` (AC 116; HEAD 3 of 4, dev 1 of 4), `skeleton-scroll.e2e.ts:62` /collection 375 x 812 CPU / 6 (R-06; HEAD 2 of 4, dev 2 of 4) · Accept: each passes 4 of 4 alone with `--repeat-each=4` on dev and still checks what its title says.

### Notes
- `shell-home-h1420.e2e.ts:106` still fails (try 1's H-1703, not on this branch's board yet).
- `decks-list.spec.ts` AC 26 failed 3 times in 5 runs here (H-1625 has it once on dev); COPY-107's 1 s limit failed once under the browser run's load.
- With SCAN-052 (e) a card read only at low confidence before its first add can now be asked about (1 in 40 at 1.4 s a read): the right card was first. On the stand this is the case RJ chose with option B.
- The SPEC-020 0.6.4 changelog's "[[API Contracts]] still says 0.6.3 as built" was true when written; the contract now says 0.6.4.

## Retry 2

2026-12-23 � H-1710, H-1711 � FAIL (H-1711 PASS; H-1710 FAIL on one test title) � commit 77d0b7a1 (only brain/ changed since e3c90f65: `git diff e3c90f65..HEAD --stat` = Camera Card Scan, Spec Index, TCGplayer Prices, API Contracts, this note; no PNG; `git status` clean) � spec-text check only

### Checks run
- **Code results (lint, build, unit, full browser run, AC 61 x 168, misread, low-confidence e2e):** reused from retry 1 (e3c90f65); no code, test, config or package changed since. Not my run now.
- **Guard vs text:** `lowConfidence()` conditions each compared with SCAN-052 (e): `this.unmoved` (new 0.6.5 clause, SCAN-052 (e) + Open question 34 (h) + AC 170 line, all say default, proposed, builder choice), `noLockMs < partialPickerMs` (2.5 s), `nameRead(now)` (no name in 5 s), same plain code, distance <= `exactDist` 0.3, confidence < 60, at least 2 fits of the last 3, one filter. All present in the spec. Call-site exclusions (last card, pile, `doubted`) are not in SCAN-052 (e) text, only in [[API Contracts]] v1.102; they follow SCAN-028 / SCAN-151, so a NOTE, not a failure.
- **AC 170 / AC 171 tests:** AC 170 has named tests (`scan-decider.spec.ts` :151, :173, :181, :187, :192, :199; e2e `camera-scan-low-confidence-h1710.e2e.ts` :58, :93); AC 171 :244, :253. The test for the unmoved line (:214) is titled "H-1607 / SCAN-028 (c) to (e), SCAN-052 (e) ..." and does not name AC 170. AC 61: unchanged (retry 1).
- **L-001 pins:** PASS. SPEC-020 0.6.5 in frontmatter, its Spec Index cell, SPEC-021 `pins:` (Spec Index Depends-on cell for SPEC-021 says 0.6.5), API Contracts "Camera card scan" heading; no other live spec Depends-on or board "Current pins" pins a stale 0.6.x (hits left are history lines, 0.4.0 and 0.5.0 board prose about those versions). History lines untouched in the diff (additions only on the 0.6.5 lines).
- **L-011:** PASS. The new clause is marked default, proposed, builder choice, in SCAN-052 Source cell, Open question 34 (h) (says RJ's words were only "option B, add the picker case", same text as 0.6.4), the Summary bullet, changelog and Spec Index cell; no RJ-labelled Summary bullet carries it.
- **L-025:** PASS. API Contracts header 1.102, v1.102 section and changelog line share one number; the v1.102 label still says SPEC-020 0.6.4 (describes when built; heading is 0.6.5), a NOTE.
- **L-019:** PASS (SPEC-021 `pins:` has no brackets). **L-030:** PASS (no PNG in diff). **V-009 frontmatter/changelog:** PASS (version 0.6.5, as_of 2026-12-23, 0.6.5 changelog line, Summary bullet). **CRLF:** PASS (Camera Card Scan 0 of 670 lines LF-only; this note).

### Failures
1. **traceability (L-003), builder:** `scan-decider.spec.ts:214` tests the AC 170 unmoved line (SPEC-020 0.6.5) but its title does not contain "AC 170"; expected: title names AC 170 (try 1 failed on the same kind of title). Row **H-1713** (P1, builder, from validator, depends none): rename the title to start "AC 170 / SCAN-052 (e) ...".

### Notes
- Retry 1's other results stand (H-1712 pre-existing failing tests, row proposed there).

## Retry 3 (caller check, 2026-12-23)

H-1713 fixed at 02667bd9: the unmoved-line test in `scan-decider.spec.ts` now starts "AC 170 / SCAN-052 (e)" (one-line title change, nothing else). `scan-decider.spec.ts` 81/81, eslint clean. Retry 2's only failure is closed, so H-1710 and H-1711 **PASS**; code results reused from Retry 1 (e3c90f65), unchanged since apart from this title.
