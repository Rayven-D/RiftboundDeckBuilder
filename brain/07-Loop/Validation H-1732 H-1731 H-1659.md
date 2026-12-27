---
tags: [loop, validation]
board: H-1732, H-1731, H-1659
date: 2026-12-24
---
# Validation H-1732 H-1731 H-1659

2026-12-24, branch `loop/board-2026-12-24` at 5953b6aa, document changes only. Verdicts: **H-1732 FAIL** (1 failure), **H-1731 PASS**, **H-1659 PASS**.

## Checks run
- No lint, build, unit, rules or browser run: asked not to (a timing-sensitive run was using the laptop) and no code is in these items. No builder run was reused.
- Pre-check passed (not repeated). Its WARN lines (no test titles yet for COLL-141, COLL-142, PRICE-130, PRICE-131, ACs 98 to 102 and 37) are expected: H-1733 is not built.
- RJ's words: the request and five answers match the H-1732 row in both specs; the link answer is in the brief. Source labels read clause by clause (L-011): one failure.
- COLL-141, COLL-142, PRICE-130, PRICE-131 against their ACs, each other, [[H-1733 Price Filter Brief]] and the code (collection-view, collection-page, collection-tile, price-chip, prices.ts): buildable.
- Arithmetic: ACs 98 to 101 and 37 agree with the fixture prices ($0.40, $1.10, $2.50, $5.57, no price); 12 copies, 3 cards, 5 tiles; 14 stops; AC 102's four Right presses give $1.00; COLL-125 (b) tile widths (96, 109, 90.7 px) and the brief's 19.2 and 24.6 px stop gaps hold.
- SPEC-007, 020, 021 bumps (L-001): other live specs on sorting, filtering, tile prices and "only link" agree (SEARCH-061, SEARCH-070, OWN, PRICE-050, 052, 067, AC 31).
- AC 113 against scan-loop.ts, scan-decider.ts, SCAN-027, 032, 150, 158: holds (overdue from the name check's first read; full scan from 2.0 s after the lock). L-027 not triggered (no rule change).
- H-1659: no 16 px overlap limit is left in [[H-1640 Foil Marking Brief]]; 28 px, right third, from 66 % and the measured figures match SCAN-160 (c); items 1, 2, 5, 6 are in SPEC-020.

## Failure
- `over-claim`: PRICE-130 gives Source *RJ* to the price a tile "sorts and filters by". Expected: RJ's label on the sort only, the filter's use of one copy's price *default, proposed* and in an Open question. Actual: both under *RJ*; in neither Open question 31 nor 33. Row H-1740.

## Notes (not failures)
- Brief H-1733 section 7 is stale: the spec now has points 1 to 4, and point 4 still says to build without the line until the spec has it. COLL-142 (b) has it: build it.
- The toggle's explaining line and the one-open-end range text have no AC.
- COLL-108 (c) says the rest of the item is unchanged, yet it lists the stored sort fields without `price`, which COLL-141 (g) adds.
- AC 113 (a) allows SCAN-150 checks in the countdown; the build holds a card only while `scanning` (scan-decider.ts `decide`), so before zero only light reads can occur. An allowance, so nothing fails.
- [[Brief H-1511 Price Chips]] still says never "in a tile" and ADR-0016 says tiles show no price "until RJ adds it". He has, for price sorts; both read as history, and PRICE-131 names the H-1733 brief.

## Retry 1

2026-12-24, uncommitted changes on 5953b6aa. **H-1732 PASS**, **H-1740 PASS** (row marked done). H-1731 and H-1659 not rechecked. No build, test or server run.

- H-1740: PRICE-130 and COLL-142 Sources give RJ the sort price only; the filter's use of it is *default, proposed* in SPEC-021 Open question 31 and SPEC-007 Open question 33; the AC intro and both changelog entries agree.
- AC 99: "Up to $5.00", "$1.00 or more" and the muted line match COLL-142 (a) and (b) word for word; its counts are unchanged and still add up.
- COLL-108 (c) lists `price` and points to COLL-141 (g); they agree.
- RJ's quoted words are unchanged (no quote removed or reworded; the new mentions of "one copy's price" are exact).
- Brief H-1733 section 7 now says the spec adopted all six points; the stale-brief and missing-AC notes above are closed.
