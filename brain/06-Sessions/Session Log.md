---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-26: Release 0.0.10 review, fixes and UI sweep (laptop, `loop/release-0.0.10-sweep`)
- RJ (relayed): "After the board is merged, run a code reviewer on everything in dev and the validator. There's a lot in dev that's new for the release. Let's update the what's new if needed too. Afterwards, let's run a quick ui-sweep against the entire application. After, let's fix what it found using defaults"
- RJ (relayed): "the fixes for the ui sweep will also go into this release as "appearance improvements and bug fixes"" · "also real qick, can we add a "select all" functionality when selecting multiple cards in one's collection. should be quite simple" · "can we put this "select all" in .10 since is such a small change"
- Sweep [[Sweep 2026-12-26]] on a2915d2c: 58 findings, 5 of them P1; the P1s and most others are fixed. Server hardening live since 15:16 UTC (H-2170). New rows up to H-2189; H-1102 closed.
- On b10ba97f, GitHub: 123 browser files, 1,483 passed, 0 failed, 9 skipped (measurements and screenshots only); AC 61 168 of 168; units 5,718 and 1 todo; speed 3; services 148; functions 166. PC: Select all on the emulators 6 of 6, timing 10 of 10. On 79f80b1e (same rules, functions source and scanner code): rules 153 of 153, functions 130 passed and 1 skipped, real-card recognition as in run 5. Friend filters 340 of 340 on b97b8c52.
- Then: retest by hand on b10ba97f, every fix passed, nine small findings (H-2165 to H-2169, H-2190 to H-2193). PC on b10ba97f: password-sign-in 16, camera-scan-signout 4, displayed-cards 7, new-deck-draft 1, marks-compat 9, friend-collection 8, second-press-shell 8, friend-phone-filters 34, Select all 6 (93, all passed), timing 10 of 10; camera-scan-shots green on a0e3ed74. Price run 21:00:07 UTC: no errors. Validation: PASS on b10ba97f, try 3 ([[Validation Release 0.0.10]]). Only Chromium; no real phone.

## 2026-12-26: Floating Next button and endless card lists (laptop, `loop/next-button-endless-lists`)
- Closed: H-2060 on try 2 ([[Validation H-2060]]). New: H-2061, H-2062, H-2063, H-2070.
- Next floats in the guided deck builder; card searches load 60 more by themselves; a friend's Collection draws only the rows near the view (1,700 cards open in 0.3 s instead of 1.0 s on the same machine). SPEC-006 0.45, SPEC-007 0.60.1, SPEC-014 0.12.0, SPEC-018 0.6.0, SPEC-019 0.1.31, SPEC-020 0.12.1.
- The full browser set found a scroll jump to the top in your own Collection, from this branch; fixed (d11e77c9), never on `dev`. Not run again after the fix: the full set. Chromium only.
- Correction on run 12 (PR 308): its camera set ran the AC 61 tests once each, not the two batches (168 runs) its pass depends on. Run afterwards on f447e1de (run 51924381452): 168 of 168, no wrong card.
