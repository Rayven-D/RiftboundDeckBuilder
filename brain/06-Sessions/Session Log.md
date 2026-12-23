---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-22: Board run 2026-12-14-1656 closes (TCGplayer prices and marks per place, one PR into `dev`; `loop/board-2026-12-14-1656`)
- Resumed on RJ's "lets continue" (relayed 2026-12-22). Validated together: H-1513 (try 4, the one extra run RJ allowed), H-1548, H-1549, H-1553 to H-1559, H-1584 to H-1588, H-1609 (try 2 after H-1612's pins), H-1610, H-1612, H-1615, H-1617: all PASS ([[Validation H-1513 H-1514]] Retries 3 and 4, [[Validation H-1559]], [[Validation H-1615]]).
- H-1539 (old 0.0.8 vs new client, emulators only) PASS on try 3 after H-1615 fixed run 2b (trade by an unconverted giver lost marks) ([[Validation H-1539]] Retries 1 and 2). Nothing deployed.
- Filed: H-1611, H-1613, H-1614, H-1618 (flaky or misnamed tests, P3), H-1616 (spec the unconverted-giver trade rule; RJ to confirm the 0.0.8 rule). Validator Lessons: L-025 reinstated, L-031 and L-034 retired.

## 2026-12-22: Trades from a giver the new app hasn't converted (builder, H-1615, `loop/board-2026-12-14-1656`)
- Cause: `take()` in `shared/trade-plan.ts` read Card Inbox's marks as the remainder and the places as unmarked, so with no place marks (the 0.0.8 shape) only Card Inbox's share left, and the card kept more marks than copies (Validation H-1539 run 2b: giver `{q:1, m:{f5,p1,fp2}}`, receiver `{q:9, m:{fp2}}`).
- Fix (*default, proposed*, not in the specs): the whole 0.0.8 shape takes marks as the fa55a9a6 `acceptTrade` did (whole card, unmarked first); half-placed marks run COPY-109's steps in the trade's work first; a written card is clamped to its copies. 2b now gives B 9 [f5 p1 fp3], A 1 [fp1]. API Contracts v1.97.
- Tests: 5 new functions tests (H-1615), 1 new emulator e2e (run 2b in `marks-compat-h1559.emu.ts`).
