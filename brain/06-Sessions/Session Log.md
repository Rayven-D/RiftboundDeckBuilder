---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run 6, scanner (laptop, `claude/board-run-6-scanner-c45841`)
- PASS, closed: H-1758, H-1920, H-1912, H-1913, H-1915, H-1916, H-1917 on try 1; H-1844 and H-1911 on try 2; H-1853 on try 3 ([[Validation Board Run 2026-12-25-6]]). H-1910 closed, not reproduced.
- One card gives one row (SCAN-186), the filters take turns (SCAN-155 (b)), the strip's number grows with large text, and reads from before a camera restart don't count. The promo tick is built and switched off (SCAN-187, H-1768).
- Measured with Riot's pictures under a simulated camera ([[Scan Measurements Board Run 2026-12-25-6]]). Nothing of this run was tried on a real phone.
- The full camera set ran before the last merge of dev, not on it; the scanner's app code is the same. New: H-1914, H-1918, H-1919.

## 2026-12-25: Board run 10, "I own this deck" and the set checklist (laptop, PR 299, merged as 8707147b)
- PASS, closed: H-1104 and H-1101 on try 3, with H-1951, H-1952, H-1953 and H-1955 from the first two tries ([[Validation H-1104 H-1101]]).
- "I own this deck" on a deck adds only the missing copies and fills that deck; Set checklist in the Add menu shows a set in number order and only adds. Both end in the existing import, its fill and its Undo.
- RJ, relayed: "your picks on both", "A", "1) a / 2) a / 3)a". The rest is *default, proposed*.
- New: H-1950 (waits for RJ), H-1954, H-1956, H-1846.
