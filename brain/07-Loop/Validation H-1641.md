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
