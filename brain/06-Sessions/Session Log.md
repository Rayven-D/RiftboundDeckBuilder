---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-26: Floating Next button and endless card lists (laptop, `loop/next-button-endless-lists`)
- Closed: H-2060 on try 2 ([[Validation H-2060]]). New: H-2061, H-2062, H-2063, H-2070.
- Next floats in the guided deck builder; card searches load 60 more by themselves; a friend's Collection draws only the rows near the view (1,700 cards open in 0.3 s instead of 1.0 s on the same machine). SPEC-006 0.45, SPEC-007 0.60.1, SPEC-014 0.12.0, SPEC-018 0.6.0, SPEC-019 0.1.31, SPEC-020 0.12.1.
- The full browser set found a scroll jump to the top in your own Collection, from this branch; fixed (d11e77c9), never on `dev`. Not run again after the fix: the full set. Chromium only.
- Correction on run 12 (PR 308): its camera set ran the AC 61 tests once each, not the two batches (168 runs) its pass depends on. Run afterwards on f447e1de (run 51924381452): 168 of 168, no wrong card.

## 2026-12-26: Home with real cards (laptop, `loop/home-real-cards`)
- Closed: H-2000 on try 3, H-1943 (2, 3, 5) and H-1981 on try 1 ([[Validation H-2000 H-1943 H-1981]]). New: H-2005, H-2007, H-2008.
- Home shows seven examples with real cards, among them Add cards and Friends, and the real Top 8 of RC Europe. The New deck steps, the scan strip card and the friend tile's face are shared parts now. SPEC-017 0.3.0, SPEC-004 0.9.3, SPEC-005 0.55.1, SPEC-010 0.50.1.
- Not run on the merged code: camera, deck editor and other emulator files. No real phone.
