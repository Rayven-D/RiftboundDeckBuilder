---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run 7, browser tests (laptop, `claude/board-run-7-tests-69e9d0`)
- Closed: H-1779, H-1754, H-1756, H-1654, H-1657, H-1660 on try 1; H-1781 on try 2 ([[Validation Board Run 7 2026-12-25]]). H-1742 stays on `verify` until its lesson text is in `dev`. No app code changed.
- The H-1779 test failed only on GitHub, because both filters read its made-up card there; it now draws a card that only one filter reads, and its 2.5 s check is unchanged. The H-1754 test showed that the scanner lost the small "a" of an alternate art; board run 6 fixed that, and the test guards it.
- New: tests for six different cards laid straight on each other with a shaking phone; lint and a type check for `web/e2e` on every PR into `dev` that touches `web/` or `shared/`.
- Two runs on one server: 15 % faster, each about 65 % slower, so GitHub stays as it is (the Session Orchestrator's decision). Full round 1159 passed, 13 skipped; five emulator files are not part of it, two of them wait for the PC (H-1921).

## 2026-12-25: Board run 6, scanner (laptop, PR 300, merged as 228bb5a2)
- PASS, closed: H-1758, H-1920, H-1912, H-1913, H-1915, H-1916, H-1917 on try 1; H-1844 and H-1911 on try 2; H-1853 on try 3 ([[Validation Board Run 2026-12-25-6]]). H-1910 closed, not reproduced.
- One card gives one row (SCAN-186), the filters take turns (SCAN-155 (b)), the strip's number grows with large text, and reads from before a camera restart don't count. The promo tick is built and switched off (SCAN-187, H-1768).
- Measured with Riot's pictures under a simulated camera ([[Scan Measurements Board Run 2026-12-25-6]]). Nothing of this run was tried on a real phone.
- The full camera set ran before the last merge of dev, not on it; the scanner's app code is the same. New: H-1914, H-1918, H-1919.
