---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-23: H-1641 validator rows H-1651, H-1652, H-1655 (builder, `loop/H-1640-foil-marking`)
- **H-1655:** `npm run build` has no budget warning again: initial total 600.00 kB (599,995 bytes). The Foil tab's styles moved to their own sheet `scan-foil-tab.scss` (a third styleUrl, as `scan-list.scss`); its fade is now a CSS animation, not `animate.enter` (that instruction put about 1 kB of `@angular/core` into `main`); `.foil-chip` moved from `styles.scss` to `import-dialog.scss`. `web/angular.json` unchanged. The margin is 5 bytes.
- **H-1651:** not fixable in code without breaking another rule. The guide box ends 12 px (320 x 568) and 19.6 px (390 x 667) above the strip, not the 24 px [[H-1640 Foil Marking Brief]] 1.2 assumed, so the 40 px drawn tab of [[Camera Card Scan]] SCAN-160 (b) overlaps by 27.0 px (from 75 % of the box) and 19.4 px (from 83 %); 390 x 844 and 1440 x 900 have none. The new SCAN-160 (c) e2e test measures all four sizes against 16 px; the two short sizes are `test.fail` until a spec-writer row settles (b) against (c). No layout change, so no screenshots retaken.
- **H-1652:** tests named for SCAN-164, SCAN-166, IMP-083 (m7), (m8), PRICE-033 / PRICE-061 0.2.8; My Collection AC 97's rail Master totals; Camera Card Scan AC 169 (light, motion on) and AC 170 (prices off, `enabled: false`, warm-up, camera error, import review). The motion test caught that a keyframes name is scoped to the sheet that defines it, so the moved sheet keeps its own `strip-in` frames.
- Checks: lint pass; unit 247 files, 4101 tests; focused e2e 142 passed; AC 61 batches 84 + 84; full e2e at 1437309f 771 passed, 3 failed, 1 skipped (2.2 h): `shell-home-h1420:106` (known, H-1653), `camera-scan-h1229:1699` AC 54 "a card was just added" and `skeleton-scroll:62`, both failing at the same rate with the pre-H-1655 scan and global styles put back (3 of 4 and 3 of 15), so not caused by this change.

## 2026-12-23: In-app foil marking (builder, H-1641, `loop/H-1640-foil-marking`)
- Built from [[Collection Import]] 0.38 IMP-083 (m), IMP-084 (c), (d); [[My Collection]] 0.47 COLL-139, COLL-140; [[Camera Card Scan]] 0.7.0 SCAN-160 to SCAN-166; [[Your Decks Ownership View]] 0.49 OWN-173; [[TCGplayer Prices]] 0.2.8; brief [[H-1640 Foil Marking Brief]] (spec wins: fade 120 ms). `Copies.setFoil` / `planSetFoil` (a user relabel with new change times, never COPY-109's relabel); the card dialog's Foil copies row; the scan Foil tab (design C with B's shimmer on the outside edges, no timer), rows keyed by (printing, kind), FOIL rows in the list and the review; `listToImport` writes the foil count as marks.
- No `firestore.rules` change: a new emulator rules test shows the foil push (card `m` with new `t`, placement `m`, deck `copyMarks`) is accepted. API Contracts v1.100, Firestore Data Shape, Collection Components, UI Sweep Coverage updated. Screenshots: `brain/04-UI/screenshots/H-1640/build/`.
- Builder choices listed in the H-1641 report (COLL-140 kinds it doesn't name hide the control; control hidden while folders are unreadable; the tab rises with the strip on each entrance).

## 2026-12-23: Board run 2026-12-23 (four groups, PRs into `dev`; `loop/board-2026-12-23-*`)
- RJ (relayed): "Feel free to run any tasks in parallel, however, group up similar tasks in the same pr." The run made four groups:
  - **Spec:** H-1576 (SPEC-020 0.6.2, AC 167), plus the H-1625 row. PR #263, merged by the loop.
  - **Copy wording:** H-1450, H-1451, H-1453, H-1454, H-1462, H-1463 (SPEC-003 0.38, SPEC-006 0.40, SPEC-017 0.2.3), plus the H-1675 row. PR #267, for RJ.
  - **Flaky tests:** H-1493 and H-1509 (`placeNotices` keeps scroll positions), H-1611, H-1613, H-1614, H-1618 (partial), H-1625, H-1675. PR #268, for RJ.
  - **Scan:** H-1607, H-1577, H-1566 and H-1710 (RJ: "option B, add the picker case"), H-1567 (RJ: "let's just stick with A"), H-1711 and H-1713. SPEC-020 at 0.6.5. PR #269, for RJ. H-1607 is `verify` until RJ tries it on the stand.
- Validation: [[Validation H-1576]], [[Validation H-1450 to H-1463]], [[Validation Flaky Tests 2026-12-23]], [[Validation H-1607 H-1577]]. Every group passed after its retries.
- Not done: H-1608 (idle heat) needs RJ to decide on SCAN-114 (H-1715). H-1603 is blocked: there is no real-image harness.
- Filed: H-1690, H-1691, H-1712, H-1714, H-1716 (flaky and failing tests, eslint) and H-1717 (needs-RJ: builder.md sentence on test titles).
- Lessons: L-036 added (match every guard condition to the spec), L-024 retired, L-003 proposed upstream (H-1717).

## 2026-12-23: Scan group part 2: H-1710, validation fixes for H-1607 and H-1577 (builder, `loop/board-2026-12-23-scan`)
- H-1710 done: SCAN-052 (e) (RJ Q60, option B): a full code at distance 0.3 or less on 2 of the last 3 reads, one filter, each below confidence 60, no name read in the last 5 s, opens "Is this the right card?" after 2.5 s with the reason "Read with low confidence (VEN-177/166). Tap the right card." (partial-code sheet, nothing added until a choice; a skipped guess is not asked again until it has left). Never while the card just added lies unmoved, and not for codes the AC 61 rules doubt (`nearCode`, builder's choice). [[API Contracts]] v1.102. Unit tests for AC 170 and AC 171; e2e `camera-scan-low-confidence-h1710.e2e.ts` (fails on the code before). The fake camera's dark print is read only by Otsu, so the e2e's one filter is `otsu`, not the AC's `adapt`.
- Validation fixes: test titles name AC 168 and AC 169; v1.100 and v1.101 cite SPEC-020 0.6.3.
- Checks: lint, build, unit 4060 of 4060; e2e low-confidence, misread, stack and strip-h1569: 118 passed; AC 61 x4 twice: 84 and 84 passed.

## 2026-12-23: Scan group H-1607, H-1608, H-1603 (builder, `loop/board-2026-12-23-scan`)
- H-1607 done: while the card just added lies unmoved, a partial code opens no question (SCAN-028, SCAN-052 (c)); a Skip of a question that opened over it keeps it the last card; a pile card's code beside the held card's in one band stays a candidate (A, B, A still adds A by code and name). [[API Contracts]] v1.100. New e2e `camera-scan-misread-h1607.e2e.ts` (a reader that misreads `113a/219` as `132/21` once the card is added): 40 tries at normal speed and 40 at 1.4 s a read with confidence 20: 0 questions over the lying card, 0 second copies, every card laid on it added (40 and 40). The same e2e on the code before: 10 of 10 asked over the lying card. Stack e2e: 25 passed (AC 157: 0 of 20 missed at 390, 360, 320 and with the list open).
- H-1608 not done: on the PC (fake camera, nothing in view, 5 min) the look's `createImageBitmap` costs what dev's draw from the video cost (about 9 to 10 ms a look, 20 looks a second); the extra is the read-back of the look and the picture math on every look (about 40 ms a second). With and without the copy: 220 / 249 against 218 / 182 ms a second, so the copy is not the cause; dev `5ff9d17c` 170. Fewer looks with nothing in view would need SCAN-114 to change. No phone. Report-only test `camera-scan-idle-heat-h1608.e2e.ts` (`H1608_SECONDS`).
- H-1603 not started: the simulated camera with real card images (the "stand profile") is not in the repo.

## 2026-12-23: Release 0.0.9 to production (/release)
- Prices PR #259 merged into `dev` (99d3fdea) by RJ; `sync-test` redeployed from it and checked (main-RTHGGFTO.js, authorized domains unchanged). RJ approved the privacy notice 0.12 lines: "As written. I'll approve it soon after the fix is in"; kept the TCGplayer attribution on price pages ("Keep it there, ship the release as is").
- `check`: READY after prep (73 commits; no open PRs into `dev`; H-1607 open, RJ "Ship, fix later"; lint, build pass; one flaky decks-list AC 26 unit test once, 4042/4042 on rerun). Rules, indexes and functions were already in production since 2026-12-22 (e9d8d569, syncTcgPrices from 26b210bf) and equal `dev`.
- `prep`: PR #260 (changelog 0.0.9 "TCGplayer prices" in RJ's words, "Use it as written"; privacy notice Last updated 2026-12-23). Release PR #261 merged by RJ, `main` f575f3cf.
- `after`: `origin/dev` still there (237e3233); Actions deploy success (run 51277563138); live `/changelog` shows 0.0.9 December 23, 2026 and `/privacy` Last updated December 23, 2026 (main-XXW2QECP.js). Cloud Functions release step 7 (one test account on production) left to RJ.
