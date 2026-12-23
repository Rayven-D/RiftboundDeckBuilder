---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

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

## 2026-12-22: Board run 2026-12-14-1656 closes (TCGplayer prices and marks per place, one PR into `dev`; `loop/board-2026-12-14-1656`)
- Resumed on RJ's "lets continue" (relayed 2026-12-22). Validated together: H-1513 (try 4, the one extra run RJ allowed), H-1548, H-1549, H-1553 to H-1559, H-1584 to H-1588, H-1609 (try 2 after H-1612's pins), H-1610, H-1612, H-1615, H-1617: all PASS ([[Validation H-1513 H-1514]] Retries 3 and 4, [[Validation H-1559]], [[Validation H-1615]]).
- H-1539 (old 0.0.8 vs new client, emulators only) PASS on try 3 after H-1615 fixed run 2b (trade by an unconverted giver lost marks) ([[Validation H-1539]] Retries 1 and 2). Nothing deployed.
- Filed: H-1611, H-1613, H-1614, H-1618 (flaky or misnamed tests, P3), H-1616 (spec the unconverted-giver trade rule; RJ to confirm the 0.0.8 rule). Validator Lessons: L-025 reinstated, L-031 and L-034 retired.

## 2026-12-22: Trades from a giver the new app hasn't converted (builder, H-1615, `loop/board-2026-12-14-1656`)
- Cause: `take()` in `shared/trade-plan.ts` read Card Inbox's marks as the remainder and the places as unmarked, so with no place marks (the 0.0.8 shape) only Card Inbox's share left, and the card kept more marks than copies (Validation H-1539 run 2b: giver `{q:1, m:{f5,p1,fp2}}`, receiver `{q:9, m:{fp2}}`).
- Fix (*default, proposed*, not in the specs): the whole 0.0.8 shape takes marks as the fa55a9a6 `acceptTrade` did (whole card, unmarked first); half-placed marks run COPY-109's steps in the trade's work first; a written card is clamped to its copies. 2b now gives B 9 [f5 p1 fp3], A 1 [fp1]. API Contracts v1.97.
- Tests: 5 new functions tests (H-1615), 1 new emulator e2e (run 2b in `marks-compat-h1559.emu.ts`).
