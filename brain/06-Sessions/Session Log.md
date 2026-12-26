---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run 5, the star and the swipe (laptop, `loop/board-2026-12-25-run5`)
- PASS on try 2, closed: H-1900 (the scanner finds the `*` on signed cards), H-1901 (a notice follows the finger) ([[Validation H-1900 H-1901]]). Try 1 failed on missing tests and a spec that didn't match the code.
- 45 signed prints in 225 lays: 160 added as signed, 7 as unsigned. No false star on 45 unsigned twins.
- The signed Jarvan IV's right number, `176*/167`, is live only after a deploy (H-1840). New: H-1907, H-1908. H-1902 waits for the guided deck builder.

## 2026-12-25: Board run 4, the Friends pages (laptop, PR 291, merged as a2833008)
- PASS, closed: H-1880 to H-1893, H-1895 to H-1897, H-1841 ([[Validation Board run 4 2026-12-25]]). New for players: friends and trades as tiles with card pictures, search and filters on a friend's pages, Your Displayed Cards, a Friends tab on phones.
- H-1887 failed first: a friend's empty pages had no heading. H-1893 failed first: signed out at 200 % text, Home was wider than a phone screen; fixed as H-1841.
- Your Displayed Cards works only after its own deploy (H-1894). Open: H-1842, H-1898, H-1899.
- The same session then built the slanted green count tag for every card picture (H-1843, PR 292, merged as 528490c8; [[Validation H-1843]]). It failed first: at 200 % text the tag covered the variant chip in the scan strip. The strip's number now stays 14 px (H-1844).
