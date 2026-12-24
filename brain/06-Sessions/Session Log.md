---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-24: Board run 2026-12-23 (second part), parked at 08:00 (RJ moving to the laptop)
- PR #273 (`loop/board-2026-12-23-flakes` into dev, RJ merges): H-1691, H-1712, H-1714, H-1716 done (PASS try 1, [[Validation H-1690 H-1691 H-1712 H-1714 H-1716]]). H-1690 failed try 1 on AC 113 only (a read reached the worker 10 to 40 ms after a lock: the guard ran before tesseract's canvas encode); fix H-1730 (bb4ecc2d) encodes first, then checks. Retry 1 INCOMPLETE, no failures: AC 113 12/12, AC 61 batch 1 84/84, unit 4078/4078, lint, build 599.99 kB; still to run AC 61 batch 2 and the camera-scan e2e files.
- New from RJ (chat): Collection price sort (low to high, high to low) and a price range filter, H-1725 (spec) and H-1726 (build); RJ answered the four design questions (tile prices while sorting by price: yes; slider: yes; no-price cards: a 'no price info' toggle, not $0.00; one copy's price). Spec not started: the spec-writer cannot write outside this session's worktree (hook). Rows merged in from `loop/board-2026-12-23-price-sort` (pushed, no PR, nothing else on it).
- Filed: H-1730 (P1, fix built), H-1731 (P3 spec-writer, AC 113 wording). Lessons: L-036 extended (follow a guard into the call it protects); hits L-003, L-020, L-036.
- Resume first: H-1730 validation (then H-1690), then H-1725, H-1726.

## 2026-12-24: Flaky and failing tests H-1690, H-1691, H-1712, H-1714, H-1716 (builder, `loop/board-2026-12-23-flakes`)
- App fix (SPEC-020 SCAN-121 (a), AC 90; SCAN-027, AC 113): a read whose crop was still being cut out of the video, or whose worker was still being set for it, when scanning paused or a card locked was still handed to the reader. On a loaded PC that put a reader call inside "Not right?"'s quiet 5 s and a read beside the lock's name check. `scan-loop.ts` now drops such a read before it starts (`stillWanted`, `OcrWorker` `go`), and a look cut out while paused grabs nothing. Unit tests: `scan-loop-drop.spec.ts`.
- Test waits: AC 116 empties the box under a frozen picture check and held reads, then presses (the press raced the hold's end); AC 54 makes the switch come due once the card is added and reads the cameras in the pause's last second; AC 88/90 counts its 5 s from the press on the page clock; AC 113 counts the name check's reads by worker, other reads only after 1.5 s (SCAN-032, SCAN-158); the prices test waits for the Discard question (`isVisible` ignores its timeout); R-06 at CPU / 6 waits up to 60 s for the cards; COPY-107 takes the fastest of three runs (limits unchanged); OWN-110 runs the quiet moment's frame itself. H-1716: the 2 eslint errors fixed.
- H-1691: nothing to fix. The 320 x 640 run is a `test.fail` known limit (H-1600); Playwright's list prints its expected failure as `x`, and it counts as passed.
- Checks: lint, build, unit 4074 of 4074 three times; the fixed tests alone with `--repeat-each=4`: 64 of 64; two full `npx playwright test` runs (772 tests each): 770 passed, 2 skipped, 0 failed, both times.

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
