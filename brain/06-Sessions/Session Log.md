---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run, ten items (laptop, `loop/board-2026-12-25-10items`)
- PASS: H-1455, H-1461, H-1538, H-1547, H-1550, H-1583, H-1741, H-1748, H-1749, H-1750, and H-1820, which validation filed ([[Validation Board run 2026-12-25]]).
- The first H-1749 fix passed its own test at 3x slowdown and still moved the page at normal speed; `skeleton-scroll.e2e.ts` on GitHub found it.
- The first H-1748 fix split the trade picker's chip over two lines with a normal font; the before and after pictures showed it.
- H-1547's cause stays unknown. Open: H-1460 (RJ's choice), H-1464 (next board run), H-1821 (new).

## 2026-12-25: PRs 277 to 288 merged; board and agent rules (laptop)
- RJ merged the price batch (PR 278), Test draw (PR 277) and the speed tests (PR 279, H-1735) into `dev`.
- H-1733 passed on try 3: two repeat runs on GitHub found faults the laptop never showed ([[Validation H-1733 H-1503 H-1504 H-1505 H-1771]]).
- `npm test` now runs the speed tests after the unit tests; `ng test` alone skips them.
- Filed: H-1753 to H-1756, H-1779, H-1811 to H-1813. New in `brain/Agents/`: the `orchestrator` skill.
- Then came the agent rules (PR 281), Promo copies in the card details (PR 280), icons and keyword tags (PR 282), stand-in cards (PR 283), the board run (PR 284) and the scanner's automatic extra copy (PR 285), the board notes (PR 286) and the stand-in label (PR 287). H-1460 and H-1757 went into one combined PR, PR 288 (RJ: "Messages and scanner fix can me put on one big pr so nothing is awaiting ones pr").
- H-1795 had no validation when its PR merged; checked afterwards, PASS ([[Validation H-1795]]).
- UI sweep of Friends (all of it, 1440 and 390, both themes): 27 findings, 1 P1, 14 P2, 12 P3; the page has its own version of the search bar, header, blocks and deck layout the others share. Report [[Sweep 2026-12-25]], rows H-1880 to H-1891.
- Deployed to production from dev 5222a9dc, with RJ's OK (relayed: "Yes those can go live", "The daily price job and db access"): the Firestore rules (14:33 UTC) and `syncTcgPrices` (14:44 UTC). Its first run is at 21:00 UTC and not checked yet. Staging got dev e74e2bd6 at 15:41 UTC (RJ, relayed: "Yes, push staging"). RJ tested it and signed it off: "the staging looks good. we can mark it as complete". Stand-in cards and the full Promo row could not be seen yet.
