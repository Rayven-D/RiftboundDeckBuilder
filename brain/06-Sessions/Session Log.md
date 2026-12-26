---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run 9, card text and buttons (laptop, `claude/board-run-9-text-buttons-20cc92`)
- PASS, closed: H-1492, H-1842, H-1898 on try 1; H-1799 and H-1441 on try 2; H-1221 on try 5 ([[Validation Board run 9 2026-12-25]]).
- A gear's details show what it gives its unit: its second text right under the card's own, and its Might with a plus. RJ, relayed: "yes both, no extras". Search with rules text and the Keywords list read that text too (*default, proposed*).
- With text at 200 % buttons grow with their words, and the Collection place name reads in full. Raised cards and the Add button no longer tremble under the pointer.
- New: H-1943, H-1944. For browser tests: Material's select writes `aria-labelledby` with a space in front, so find it by role and name, not by that attribute.

## 2026-12-25: Board run 8, copies and trades (laptop, PR 295, merged as 98eb5dc4)
- PASS, closed: H-1770, H-1850, H-1899 on try 1; H-1851 and H-1465 on try 2 ([[Validation Board Run 8 2026-12-25]]).
- An old and a new number of one printing count as one for cards that arrive from the wishlist, and for tags when a trade is accepted. A place's count leaves out cards the card data doesn't have.
- H-1850 (stays as it is) and H-1899 (how often a friend's page reads) are decisions of the run, *default, proposed*.
- The trade part is live only after a deploy of `acceptTrade` (H-1930). New: H-1931. The friend-view test no longer fails when a random id spells a searched word.
