---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run 11, New deck follow-ups and notices (laptop, `claude/board-run-11-guide-notices-775df7`)
- PASS, closed: H-1830, H-1831, H-1832, H-1833, H-1902, H-1907, H-1908 on try 1; H-1834 on try 2 ([[Validation H-1834 H-1902]]). The validator read; the tests ran on GitHub, the kept draft on the emulators (1 of 1).
- Back after Save leaves the guided New deck. Notices play the app's own opening and closing animations. The guide's Legend and Battlefields steps show "Include rules text" without More.
- The pre-check now matches an AC number to its own spec; it found SPEC-003 AC 82 without a test (H-1971). Also new: H-1970.
- H-1831 did not show in Chromium; not tried on a real phone.

## 2026-12-25: Board run 9, card text and buttons (laptop, PR 296, merged as 88159ad1)
- PASS, closed: H-1492, H-1842, H-1898 on try 1; H-1799 and H-1441 on try 2; H-1221 on try 5 ([[Validation Board run 9 2026-12-25]]).
- A gear's details show what it gives its unit: its second text right under the card's own, and its Might with a plus. RJ, relayed: "yes both, no extras". Search with rules text and the Keywords list read that text too (*default, proposed*).
- With text at 200 % buttons grow with their words, and the Collection place name reads in full. Raised cards and the Add button no longer tremble under the pointer.
- New: H-1943, H-1944. For browser tests: Material's select writes `aria-labelledby` with a space in front, so find it by role and name, not by that attribute.
