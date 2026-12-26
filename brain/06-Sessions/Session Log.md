---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run 8, copies and trades (laptop, `claude/board-run-8-copies-trades-887c38`)
- PASS, closed: H-1770, H-1850, H-1899 on try 1; H-1851 and H-1465 on try 2 ([[Validation Board Run 8 2026-12-25]]).
- An old and a new number of one printing count as one for cards that arrive from the wishlist, and for tags when a trade is accepted. A place's count leaves out cards the card data doesn't have.
- H-1850 (stays as it is) and H-1899 (how often a friend's page reads) are decisions of the run, *default, proposed*.
- The trade part is live only after a deploy of `acceptTrade` (H-1930). New: H-1931. The friend-view test no longer fails when a random id spells a searched word.

## 2026-12-25: Guided New deck (laptop, PR 294, merged as 5ad16006)
- PASS on try 4, closed: H-1829 ([[Validation H-1829]], [[Brief H-1829 Guided Deck Builder]]). New deck leads step by step through Legend, Chosen Champion, Main Deck, Battlefields and an optional Sideboard to a review, and shows only cards that fit. The full editor is still there.
- Try 1 failed on addresses that skipped a step and on Back landing on the wrong one; tries 2 and 3 mostly on access, missing tests and texts that didn't match the code.
- Open: H-1830 to H-1834. Before the release: Riot's ban list again. H-1902 can start once this is in `dev`.
