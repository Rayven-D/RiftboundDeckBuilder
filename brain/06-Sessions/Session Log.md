---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-23: In-app foil marking (builder, H-1641, `loop/H-1640-foil-marking`)
- Built from [[Collection Import]] 0.38 IMP-083 (m), IMP-084 (c), (d); [[My Collection]] 0.47 COLL-139, COLL-140; [[Camera Card Scan]] 0.7.0 SCAN-160 to SCAN-166; [[Your Decks Ownership View]] 0.49 OWN-173; [[TCGplayer Prices]] 0.2.8; brief [[H-1640 Foil Marking Brief]] (spec wins: fade 120 ms). `Copies.setFoil` / `planSetFoil` (a user relabel with new change times, never COPY-109's relabel); the card dialog's Foil copies row; the scan Foil tab (design C with B's shimmer on the outside edges, no timer), rows keyed by (printing, kind), FOIL rows in the list and the review; `listToImport` writes the foil count as marks.
- No `firestore.rules` change: a new emulator rules test shows the foil push (card `m` with new `t`, placement `m`, deck `copyMarks`) is accepted. API Contracts v1.100, Firestore Data Shape, Collection Components, UI Sweep Coverage updated. Screenshots: `brain/04-UI/screenshots/H-1640/build/`.
- Builder choices listed in the H-1641 report (COLL-140 kinds it doesn't name hide the control; control hidden while folders are unreadable; the tab rises with the strip on each entrance).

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
