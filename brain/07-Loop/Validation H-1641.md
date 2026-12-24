---
tags: [loop, validation]
board: H-1641
date: 2026-12-23
---
# Validation H-1641

2026-12-23 · H-1641 (in-app foil marking: My Collection 0.47 COLL-139, COLL-140; Collection Import 0.38 IMP-083 (m), IMP-084 (c), (d); Camera Card Scan 0.7.0 SCAN-160 to SCAN-166; Your Decks Ownership View 0.49 OWN-173; TCGplayer Prices 0.2.8 PRICE-033, PRICE-061) · **FAIL** (2 failures caused by the change; 1 pre-existing failure filed) · branch `loop/H-1640-foil-marking` at ef86c59a (code commits 929d02ef, ef86c59a on 65062648). `firestore.rules` unchanged (empty diff).

## Checks run
- **V-008 lint:** `npm run lint` all files pass.
- **V-008 build:** `npm run build` exit 0, but with **two new budget warnings** (base 65062648 builds with none): initial total 601.58 kB against the 600 kB warning (base exactly 600.00 kB), and `scan-screen.scss` 11.11 kB against the 10 kB component warning (error at 12 kB). → H-1655.
- **V-008 unit (L-002):** `npm test -- --watch=false` 247 files, 4098 tests passed; no `NG0` code or unhandled error in the output.
- **Rules:** `npm run test:rules` (JDK 21 first on PATH) 14 files, 139 tests passed, including the new IMP-083 (m3), (m4) folders-adapter test.
- **e2e full run (my own; the builder's run was not reused):** `npx playwright test` at ef86c59a: 757 passed, 5 failed, 1 skipped (1.9 h). Failures, each classified:
  - `shell-home-h1420.e2e.ts:106` (/privacy dates): **pre-existing**. Fails at 65062648 too (separate worktree, own `npm ci`), and the test on `origin/dev` 233ca29d still expects "Last updated [set on release: …]" while the page reads "Last updated December 23, 2026". No board row covers it. → H-1653.
  - `camera-scan-left.e2e.ts:159` (AC 61 swap, 390): the pill read "Scanning paused" where "Card already scanned." was expected. Passed 8 of 8 in the two AC 61 batches at HEAD and 4 of 4 at the base: **flaky under load**. → H-1654.
  - `camera-scan-strip-h1569.e2e.ts:1754` (AC 109, AC 110: "the card is held again after the full scan at zero" was null): passed 16 of 16 at HEAD (4 repeats of 4 variants) and 16 of 16 at the base: **flaky**. → H-1654.
  - `card-sheet.e2e.ts:290` (AC 17 reduced motion; 60 s timeout waiting for the sheet panel): passed 4 of 4 at HEAD and 4 of 4 at the base: **flaky**. → H-1654.
  - `camera-scan-strip-h1569.e2e.ts:1657` (AC 113, 3 reader calls where at most 2 are allowed): passed 4 of 4 at HEAD; already covered by H-1618. No new row.
  - `notice-dialog.e2e.ts:69`: passed in my full run at 1024x700 and 1440x800. At the base, 1440x800 failed (818 > 800), as the builder said. Already covered by H-1509 and H-1493.
  - `camera-scan-stack-h1600.e2e.ts:223` at 320 x 640: marked `test.fail` (known limit), counted as passing.
- **Builder's claims (L-020):** `camera-scan-h1229.e2e.ts:196` (AC 10 " Foil box available.") passes at both sizes in my full run, so ef86c59a fixed it. `camera-scan-heat-h1561.e2e.ts:262`, `camera-scan-strip-h1569.e2e.ts:602` and `camera-scan-stack-h1600.e2e.ts:282` passed in my full run, 4 of 4 each with `--repeat-each=4` at HEAD, and at the base. These are load flakes, as the builder said (heat:262 is already H-1611).
- **AC 61 wrong-card batches (both, always run):** `AC61_ALL=1 npx playwright test e2e/camera-scan-left.e2e.ts -g "AC 61" --repeat-each=4`, run twice: 84 of 84 passed, then 84 of 84 (168 runs, no wrong card). `camera-scan-heat-h1561.e2e.ts:323` (both variants) passed in the full run and 8 of 8 with `--repeat-each=4`.
- **L-027:** not in scope for lock rules. The diff does not touch `scan-decider.ts` or `scan-loop.ts`. The same-card check still compares printings (`printingListed`, SCAN-162 (e)), and `evidence` stays keyed by printing. The AC 61 batches above cover the count side.
- **Accept, tests named for every listed AC (L-003):** My Collection 95, 96, 97 (`collection-foil-h1641.e2e.ts`, `card-dialog-foil.spec.ts`, `foil-option.spec.ts`, `set-foil.spec.ts`); Camera Card Scan 168 to 172 (`camera-scan-foil-h1641.e2e.ts`, `scan-foil.spec.ts`); Collection Import 80 (`set-foil.spec.ts`), 81 (`import-dialog.spec.ts`, `scan-foil.spec.ts`, e2e); Your Decks Ownership View 99 (`foil-marks-decks.spec.ts`, e2e). Every one is found.
- **L-007 scripted grep of test titles (`it(`, `test(`, `describe(`) for every MUST in scope:** COLL-139 20, COLL-140 5, IMP-083 48, IMP-084 10, SCAN-160 4, SCAN-161 9, SCAN-162 6, SCAN-163 4, **SCAN-164 0**, SCAN-165 4, **SCAN-166 0**, OWN-173 7, PRICE-033 2, PRICE-061 1. IMP-083 (m1) 4, (m2) 6, (m3) 10, (m4) 4, (m5) 1, (m6) 1, **(m7) 0, (m8) 0**. Unnamed: SCAN-164 (asserted only under a code comment, `$1.50` in the e2e), SCAN-166, IMP-083 (m7), (m8). The PRICE-033 and PRICE-061 titles that exist (`prices.spec.ts`, `prices-h1513.e2e.ts`) test the clauses from before 0.2.8, not the new clause that prices a scan's foil row at the Foil price. → H-1652.
- **AC parts no test asserts:** AC 97's rail Master totals ($1.20 at 0 foil, $1.90 at 1 foil); AC 169's light theme and "with motion on the border animates" (the e2e runs dark and reduced motion only); AC 170's prices-off and `enabled: false` cases, and "no tab" in the warm-up, an error and the import review; SCAN-160 (c) "to be measured at those four sizes" (the e2e measures only 390 x 844 and 1440 x 900). → H-1652 (and H-1651 for the sizes).
- **My browser probe (temporary e2e file, deleted after the run; 9 cases x 4 repeats, all stable):** tab 83 x 40, right edge inset 14.0 px from the strip's right edge, fill = the strip's (`rgba(16, 19, 22, 0.92)`), label white 16 px, guide and slot unmoved (0 px). The shimmer animates with motion on (1 animation, `foil-shimmer`). The tab covers none of the pill, price chip, "Not right?" or badge. Tab goes from the box to the price chip. Focus ring: 2 px solid white, `outline-offset: -3px` on `.foil-check`, so it is inset 5 px from the tab's top, left and right and 3 px from its bottom, with a 9 px radius. Prices off: no tab on `OGN-030a/298` (alt-art), tab on `OGN-055/298` (base). **Overlap with the guide box's lower edge (SCAN-160 (c), at most 16 px, right part only):** 320 x 568: **27.0 px**, from 75 % of the box's width; 390 x 667: **19.4 px**, from 83 %; 390 x 844 and 1440 x 900: none (20.4 px and 65.5 px clear). Light and dark give the same numbers. → H-1651.
- **L-025 API Contracts:** header `version: 1.100`, the new section label "v1.100" and the changelog entry "v1.100 (2026-12-23, H-1641)" agree. No earlier entry uses 1.100.
- **L-033:** the built constants match the spec: tab 40 px drawn plus a 4 px hit extension (44 px), 2 px border, `--radius-lg` 14 px (inset and top corners), a 3 s linear shimmer loop, fade `--dur-fast` 120 ms with `--ease-out` (SCAN-165 (e), which wins over the brief's 150 ms). [[API Contracts]] and [[Firestore Data Shape]] describe what is built.
- **L-001 pins:** the build bumps no spec. The pins in the new API Contracts section (SPEC-003 0.38, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-005 0.49, SPEC-021 0.2.8) match each spec's `version:`.
- **L-014 / L-030 / L-024:** the specs have no Impacts lists to check. My runs overwrote 14 tracked PNGs under `brain/07-Loop/`, and all 14 were restored from HEAD. The 28 PNGs the build added under `brain/04-UI/screenshots/H-1640/build/` are new files, not overwritten evidence. L-024 does not apply: the global CSS adds only new classes (`.foil-chip`, `.foil-check`, `--foil-shimmer`), and the full e2e run covered the rest.
- **V-010 / V-011 / V-012:** no metagame words, no Firebase or AWS imports in the diff; `RGAPI-` appears only in brain notes that describe the check; `.env` is ignored.
- **Screenshots:** I looked at `scan-foil-tab-checked-390-light.png` and `collection-dialog-foil-some-390-dark.png`. They match the brief: the tab is joined to the strip at its right end, and the Foil copies row sits above Move… / Delete.

## Builder-reported gaps (judged)
- COLL-140 (2) hides the control for variant kinds the rule does not name (showcase, signature, ultimate, promo, unknown). **Acceptable default.** `data/cards.json` today has only base 1124, alt-art 126, overnumbered 154 and special-alt 11, so this branch can't be reached. If a new kind appears, the spec-writer should name it.
- The control is hidden while the folders record can't be read. **Acceptable default.** `setFoil` can't write then (COPY-026), so the control would be useless. This matches COLL-139 (g)'s rule for an unreadable collection.
- SCAN-160 (h): the tab rises with the strip's entrance, otherwise it fades in 120 ms. **Matches the spec** (SCAN-160 (h), SCAN-165 (e)).
- COLL-140 rule (1) applies only while prices are shown. **Matches the spec:** `PriceData.shown()` = the user's switch is on and `docAllowsPrices(doc)`, which is COLL-140's "usable".
- The scan tab is hidden while the phone list is open, and focus moves to "Not right?" or the title. **Matches** SCAN-160 (a) (no tab under a phone's open list) and (f) (the focus fallback).

## Failures
1. spec-drift · SCAN-160 (c) measured · the tab overlaps the guide box's lower edge by at most 16 px, right part only. Actual: 27.0 px at 320 x 568 and 19.4 px at 390 x 667 (the spec computed 16 px and about 9 px). → **H-1651** (builder)
2. traceability · L-007 / Accept · Expected a test title naming every listed MUST. Actual: SCAN-164, SCAN-166, IMP-083 (m7) and (m8) are not named, and no title names the 0.2.8 foil-row clause of PRICE-033 or PRICE-061. Parts of AC 97, 169 and 170 are not asserted. → **H-1652** (builder)
3. test-fail (pre-existing, not caused by H-1641) · `shell-home-h1420.e2e.ts:106` expects "Last updated [set on release: …]", the page reads "Last updated December 23, 2026"; it fails at 65062648 and on origin/dev. → **H-1653** (builder)

## Rows filed
- H-1651 (P1 builder, SCAN-160 (c) overlap), H-1652 (P1 builder, traceability), H-1653 (P1 builder, pre-existing /privacy dates test), H-1654 (P3 builder, flaky e2e under full-suite load), H-1655 (P2 builder, new build budget warnings).

## Retry 1
2026-12-23 · H-1641 retry 1 with H-1651, H-1652, H-1655, H-1656, H-1658 · **PASS** (every Accept met; 2 follow-up rows filed that no Accept covers: a stale brief figure and one new load flake) · branch `loop/H-1640-foil-marking` at ef3841d5. `firestore.rules` unchanged since 65062648 (empty diff). Specs: no version bump (Camera Card Scan 0.7.0 amended in place), so no pin moves (L-001); no Depends-on or `pins:` line edited (L-019).

### Checks run
- **V-008 lint:** all files pass. **Build:** exit 0, **no budget warning**; initial total 600.00 kB (at the 600 kB warning, not over); `web/angular.json` unchanged since 65062648, so the budgets are unchanged (H-1655). **Unit (L-002):** 247 files, 4101 tests passed; no `NG0` code and no unhandled error in the output. **Rules:** `npm run test:rules` (JDK 21 first on PATH) 14 files, 139 tests passed.
- **e2e full run (my own at ef3841d5; the builder's run at 1437309f was not clean and code changed since, so not reused):** `npx playwright test`: 769 passed, 5 failed, 1 skipped (2.0 h). `camera-scan-stack-h1600.e2e.ts:223` at 320 x 640 is `test.fail` (known limit) and counted as passing. Each failure, classified (L-020: each rerun `--repeat-each=4` at HEAD, 4 of 4 each):
  - `camera-scan-h1229.e2e.ts:1699` (AC 54, both variants): **pre-existing**, H-1657 (fails at 65062648 too). 8 of 8 at HEAD in my repeat run.
  - `camera-scan-heat-h1561.e2e.ts:262` (AC 70): the picker came 14.3 ms before the test's "6 s after zero" (13370.9, expected at least 13385.2). Covered by H-1611 (the check has no lower tolerance); 4 of 4 alone.
  - `camera-scan-strip-h1569.e2e.ts:1657` (AC 108, 111, 113): covered by H-1618; 4 of 4 alone.
  - `shell-home-h1420.e2e.ts:106` (/privacy dates): **pre-existing**, H-1653.
  - `camera-scan-strip-h1569.e2e.ts:1048` (AC 116, 390): `locator.click` on "Scan anyway" timed out at 1500 ms, the button was detached from the DOM and re-rendered (line 1055). 4 of 4 at HEAD, and 12 of 12 at 65062648 (separate worktree, own `npm ci`, `-g "AC 116 \(390\)" --repeat-each=6`). A load flake, not caused by H-1641 (the diff does not touch the scan countdown or "Scan anyway"); no row covered it. → **H-1660**.
  - `notice-dialog.e2e.ts:69` passed in this run (H-1509, H-1493 stay). `skeleton-scroll.e2e.ts:62` (CPU / 6) passed in the full run and 4 of 4 alone with the other 4 variants (20 of 20), so no row is needed; the base was not needed.
- **AC 61 wrong-card batches (both):** `AC61_ALL=1 npx playwright test e2e/camera-scan-left.e2e.ts -g "AC 61" --repeat-each=4`, twice: 84 of 84, then 84 of 84 (168 runs, no wrong card).
- **L-037 (numbered L-036 on this branch; renumbered at the merge with dev), SCAN-160 (c) measured myself** (temporary probe e2e, deleted after; `OGN-055/298` locked, prices on, after 1.5 s settle, dark and light, reduced motion and motion on: 16 cases, all equal across theme and motion): 320 x 568 **27.0 px** overlap, drawn tab from **69.3 %** of the box's width (its 44 px hit area from 67.3 %); 390 x 667 **19.4 px** from **78.2 %** (hit area 76.7 %); 390 x 844 and 1440 x 900 **none**. All within 28 px, right third (66 % or later), never the left 60 %. These match the figures in SCAN-160 (c) and Open question 49 (u). Screenshot of 320 x 568 light checked: the tab sits on the strip's right end, over the guide's lower right corner only.
- **H-1651:** `camera-scan-foil-h1641.e2e.ts:269` names SCAN-160 (c), runs at all four sizes, asserts at most 28 px and a start at 66 % or later, waits for the animations to end (L-034 style) and checks the strip, slot and guide do not move; no `test.fail` left. Passed in the full run.
- **H-1652 / L-007 scripted grep of test titles (`it(`, `test(`, `describe(`, 5503 lines):** SCAN-160 10, SCAN-161 9, SCAN-162 6, SCAN-163 4, SCAN-164 1, SCAN-165 5, SCAN-166 1, COLL-139 20, COLL-140 6, IMP-083 52 ((m) 4, (m1) 4, (m2) 6, (m3) 10, (m4) 4, (m5) 1, (m6) 1, (m7) 3, (m8) 2), IMP-084 10 ((c) 3, (d) 2), OWN-173 7, PRICE-033 3, PRICE-061 2 (the 0.2.8 scan foil row: `camera-scan-foil-h1641.e2e.ts:312`). ACs: My Collection 95, 96, 97; Camera Card Scan 168 to 172; Collection Import 80, 81; Your Decks Ownership View 99: each named. **Unnamed: none.** The new tests assert their rules (read): the AC 97 rail Master totals $1.20, $1.90, $3.30, $1.20; AC 169 light theme with motion on, the shimmer running and moving, contrast at least 4.5:1, fill = strip's; AC 170 prices off, `enabled: false`, warm-up, camera error and the import review; SCAN-166 no foil or promo control in the list, "Not right?", Change printing or the picker; IMP-083 (m7) deck figures equal the unmarked data at 0 to 3 foil; (m8) the scan review shows the FOIL chip and ", foil", a text import's review shows no foil word.
- **H-1656 / H-1658 (L-011):** the 28 px, right-third, from-66 % default and the measured figures are the same in SCAN-160 (c), the requirement's Source cell ("(c; 49 (j), (p), (u))"), Open question 49 (p) and (u), the 0.7.0 changelog line, the Summary and the [[Spec Index]] cell, each *default, proposed*. No "right 30 %", "from 75 %", "from 83 %" or "at most 16 px" is left in any spec. Brief §1.2 carries the "Superseded (H-1656)" line. But two later places in the brief still give the old limit (see Rows filed).
- **L-030:** my runs overwrote 14 tracked PNGs under `brain/07-Loop/`; all restored from HEAD. The commits since try 1 add or change no PNG.
- **V-010 / V-011 / V-012:** no metagame words in the diff, no Firebase or AWS import outside the adapter folders, no `RGAPI-` outside `brain/`, `.env` ignored.
- No server or emulator left running; the base worktree was removed (its `node_modules` deleted with `rmdir /s /q` first).

### Failures
none for the six items. Follow-ups that no Accept covers:
1. docs · old-value grep (L-033) · [[H-1640 Foil Marking Brief]] check 4 (320 x 568 and 390 x 667, "overlap with the box ≤ 16 px, right part only") and open item 6 ("to keep the guide-box overlap at ≤ 16 px on 320 x 568") still give the superseded limit; the "Superseded (H-1656)" line covers only the §1.2 text above it. → **H-1659** (ui-engineer)
2. test-fail (load flake, not caused by H-1641) · `camera-scan-strip-h1569.e2e.ts:1048` (AC 116) failed once in the full run, passed 4 of 4 at HEAD and 12 of 12 at the base. → **H-1660** (builder)

### Rows
- H-1641, H-1652, H-1655 set to `done`; H-1651, H-1656, H-1658 stay `done`. Filed H-1659 (P1 ui-engineer), H-1660 (P3 builder).

## Retry 2 (after merging dev)
2026-12-23 · H-1640, H-1641 retry 2 (re-validation of the merge of `origin/dev` into `loop/H-1640-foil-marking`) · **FAIL** (2 rows: stale references the renumbering missed, and a race in the item's own e2e) · HEAD ea96a9f3 (merge of origin/dev into fd341db4). `firestore.rules`, `web/package.json`, `package-lock.json` and `angular.json` unchanged vs origin/dev (empty diff).

### Checks run
- **V-008 lint:** all files pass. **Build:** exit 0, no warning; initial total **599.99 kB** (at or below 600 kB). **Unit (L-002):** 247 files, 4130 tests passed; no `NG0` code and no unhandled error in the output. **Rules:** `npm run test:rules` (JDK 21.0.13 first on PATH) 14 files, 139 tests passed.
- **e2e full run (my own at ea96a9f3; the builder ran only a focused set after the merge, so nothing to reuse):** `npx playwright test`: **787 passed, 1 failed, 2 skipped** (1.8 h). The second skip is dev's report-only `test.skip(!SECONDS, …)` (H-1715, H-1608), not ours.
  - **Failed:** `camera-scan-foil-h1641.e2e.ts:104` (390), line 171: after `box.uncheck()` the kept list read `[{ p: "OGN-055/298", n: 1, f: 1 }]` where `[{ p: W, n: 1 }]` was expected. Rerun `--repeat-each=4` at HEAD: 8 of 8 passed (both sizes). Cause, read from the test and code: the test reads `sessionStorage` with a one-shot `expect(await kept(page))` right after the click, while `scan-screen.ts` saves the list in an `effect()`; `uncheck()` returns once the DOM box is unchecked, which can be before the effect runs. Lines 157, 202, 240, 251 have the same one-shot read (183 already uses `expect.poll`). A race in the item's own new test. → **H-1726**.
  - The five known pre-merge failures all **passed**: `camera-scan-h1229.e2e.ts:1699` (H-1657), `camera-scan-heat-h1561.e2e.ts:262` (H-1611), `camera-scan-strip-h1569.e2e.ts:1657` (H-1618), `:1048` (H-1660), `shell-home-h1420.e2e.ts:106`. The last is fixed by dev's H-1675 (821ab571, the test accepts a placeholder or a date) → **H-1653 set to `done`**.
- **AC 61 wrong-card batches (both):** `AC61_ALL=1 npx playwright test e2e/camera-scan-left.e2e.ts -g "AC 61" --repeat-each=4`, twice: 84 of 84, then 84 of 84 (168 runs, no wrong card).
- **Merge conflict code read:** `applyPickerChoice` takes dev's `guessAdded` (H-1577) and applies it to our foil-aware `removeOneOf(list, guessKey)`; `picked()` keeps dev's `fullLock` / `full` with our `rowCount` and `printingListed` / `keyPrinting`. Same behaviour as each side; the unit and e2e runs above cover both.
- **L-001 pins (scripted, every live spec's joined Depends-on, `pins:`, Spec Index cells and board rows, HEAD against origin/dev):** every current pin is SPEC-003 0.39, SPEC-005 0.49, SPEC-006 0.40, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8; each spec's own Spec Index version cell matches its `version:`; H-640's "Current pins" are current. HEAD has no mismatch that dev does not have (the rest are history lines, and the superseded Shared Cards and Lock-in). Changelog "Pins" claims checked (My Collection 0.47, Camera Card Scan 0.7.0): the pins exist. **But the old-value grep found three stale references from the renumbering** (see Failures).
- **L-019:** every edited Depends-on and `pins:` line has balanced parentheses (scripted against origin/dev).
- **L-011:** the Q63 to Q67 quotes in [[Camera Card Scan]] section S and in [[H-1640 Foil Marking Brief]] equal the pre-merge Q59 to Q63 text character for character once renumbered (scripted diff on fd341db4); every foil citation now says Q63 to Q67 in specs, code comments and test titles; dev's Q59 to Q62 rows are other decisions. No new default written as RJ's.
- **L-025:** [[API Contracts]] header `version: 1.103`, the section label "v1.103" and the changelog line "v1.103 (2026-12-23, H-1641)" agree; v1.100 to v1.102 are dev's H-1607, H-1577, H-1710. **"Foil and promo marks" heading at SPEC-003 0.39:** right, the section covers IMP-083 including the built (m), which is 0.39; dev's 0.38 was text only (IMP-012, AC 22), not cited there (L-033).
- **L-003 / L-007:** test titles name ACs 172 to 176 (Camera Card Scan), 80, 81 (Collection Import), 95 to 97 (My Collection), 99 (Your Decks Ownership View) and SCAN-160 to SCAN-166, COLL-139, COLL-140, IMP-083 (m), IMP-084, OWN-173, PRICE-033, PRICE-061. No old AC 168 to 171 or Q59 to Q62 foil cite in the tests.
- **L-030:** my runs rewrote 14 tracked PNGs under `brain/07-Loop/` (H-1106, H-1229, H-1250, H-1252, H-1266 sets); all restored with `git checkout`. `git status` clean afterwards.
- No server or emulator left running.

### Failures
1. pins · L-001 old-value grep after the merge renumbering · expected SPEC-003 0.39 and RJ Q63 to Q67 · actual: [[UI Index]] line 28 (the H-1640 brief's entry) says "SPEC-003 0.38 IMP-084" and "RJ Q59 to Q63"; [[Firestore Data Shape]] line 265 says "(H-1641, SPEC-003 0.38 IMP-083 (m))". → **H-1725** (builder)
2. test-fail · full e2e · `camera-scan-foil-h1641.e2e.ts:104` (390) failed at line 171 in the full run (kept list still `f: 1` after uncheck), 8 of 8 alone: a one-shot `sessionStorage` read races the save `effect()`. → **H-1726** (builder)

### Notes
- Done board rows still carry the pre-merge numbers in their text (H-1641 "RJ Q59 to Q63", "[[Collection Import]] 0.38 IMP-083 (m)"; H-1652 "AC 169", "AC 170"): records of what was asked then, not failed.
- [[Current State]]'s spec table still shows SPEC-003 0.38, SPEC-005 0.48, SPEC-007 0.46, SPEC-020 0.6.6, SPEC-021 0.2.7 (not changed by this branch; for /brain-upkeep).

### Rows
- Filed H-1725 (P1 builder), H-1726 (P2 builder); `next_id` 1725 → 1727 (the reserved H-1641 to H-1660 range is used up). H-1653 set to `done`.

## Retry 3 (H-1725, H-1726; focused)
2026-12-23 · H-1641 retry 3 (H-1725, H-1726) · **PASS** · branch `loop/H-1640-foil-marking` at 58819938 (fix commit on 22ebe64a). Focused re-check by the orchestrator's instruction: the full e2e run is not repeated (787 passed at ea96a9f3 apart from the :104 flake; since then only a test wait and two notes changed).

### Checks run
- **Scope:** `git diff 22ebe64a..HEAD --stat` = `brain/04-UI/UI Index.md`, `brain/05-Services/Firestore Data Shape.md`, `web/e2e/camera-scan-foil-h1641.e2e.ts` (8 lines); `git diff 22ebe64a..HEAD -- web/src` empty. The e2e diff turns the 7 one-shot `expect(await kept(page))` reads into `expect.poll(() => kept(page), { timeout: 15_000 })`; no one-shot `kept(page)` read is left in either foil e2e file (grep).
- **H-1725 / L-001 (incl. the H-1641 retry 2 MISSED clause):** scripted grep of brain/02-Specs, 04-UI, 05-Services (live tree and lines added vs origin/dev 9ad12dd1) for `SPEC-003 0.38`, `[[Collection Import]] 0.38`, Q59 to Q62 and "Q59 to Q63" in foil context: no foil citation left. Remaining hits are history only: the two "Numbering: ... were Q59 to Q63 before the merge" notes ([[Camera Card Scan]] 0.7.0 line, [[H-1640 Foil Marking Brief]]), dev's own 0.38 (H-1453, H-1454, text only) changelog and pin-history entries, dev's Q62 (H-1715). [[UI Index]] now says SPEC-003 0.39 IMP-084 and RJ Q63 to Q67; [[Firestore Data Shape]] says SPEC-003 0.39 IMP-083 (m). Open board rows: no stale foil cite besides H-1725's own text.
- **Line endings:** both edited notes have 0 CR bytes at 22ebe64a, at HEAD and on origin/dev (LF-only before and after; style unchanged).
- **H-1726 / L-020:** `npx playwright test e2e/camera-scan-foil-h1641.e2e.ts -g "SCAN-160 to SCAN-163, SCAN-165 / SPEC-020 ACs 172" --repeat-each=10`: **20 passed** (10 at 390, 10 at 1440; 12.4 min). The base run of L-020 is not needed: the failure was in the test's own one-shot read, already shown at ea96a9f3.
- **L-035:** whole foil files once, `npx playwright test e2e/camera-scan-foil-h1641.e2e.ts e2e/collection-foil-h1641.e2e.ts`: **18 passed**, 0 failed, 0 flaky (3.1 min). The new polls assert the same values the one-shot reads did (no expectation changed).
- **V-008:** `npm run lint` all files pass; `npx eslint e2e/camera-scan-foil-h1641.e2e.ts` clean; `npm test -- --watch=false` 247 files, **4130 passed**, no NG0 code or unhandled error (L-002); `npm run build` exit 0, initial total **599.99 kB**, no warning.
- **Full e2e:** SKIPPED (orchestrator's focused scope; no app, config or package change since ea96a9f3, where 787 passed and the only failure was this test).
- **L-030:** no tracked PNG changed (`git status --short` clean after all runs). Playwright's own server stopped with each run.

### Failures
none

### Rows
- H-1725 and H-1726 set to `done`. No row filed; `next_id` stays 1727.
