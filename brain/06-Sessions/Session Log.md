---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-26: Board run 12, scanner and a shaking hand (laptop, `claude/board-run-12-scanner-7386a3`)
- Closed: H-1914 and H-1846 (1) on try 1, H-1918 and H-1919 on try 2; H-2031 to H-2033 found and done on the way ([[Validation Board Run 2026-12-25-12]]). New: H-2030, H-2034 (P2).
- A light shake while a card is read is no longer a new card: at 3 %, 36 of 36 drawn cards added (6 before). At 5 % it is 8 of 18 (2 before), and sure reads in number order add 25 of 800 fewer. SPEC-020 0.12.0, API Contracts 1.119.
- Pending when these notes were written: the camera set on the final scan code (run 51910106532). The pass depends on it. No real phone or card was used.

## 2026-12-26: Board run 14, six small fixes (laptop, `loop/board-run-14-small-fixes`)
- Closed: H-1970, H-1931, H-1971 on try 1; H-1956 and H-1845 on try 2 ([[Validation Board Run 14 2026-12-25]]). H-1846 (2) done, the row stays open for (1) and (3).
- Search for a card closes while it saves; Back after "Keep editing" keeps the history; unknown cards no longer count as "no price info"; new `npm run e2e:emulators:low-memory -- <file>` (187 s, at least 2.4 GB free on the laptop).
- SPEC-003 0.46, SPEC-006 0.44, SPEC-014 0.11.2, SPEC-019 0.1.30, SPEC-021 0.4.3; every change is *default, proposed*.
