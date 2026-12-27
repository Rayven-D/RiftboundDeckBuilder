---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-26: Phone test, price links and bulk move (laptop, `loop/H-2195-price-links`)
- PR 311 merged, `dev` 6d9c31f3; staging updated from it. RJ's phone test of it (relayed): "Everything looks good".
- RJ (relayed): "The one thing I don't like is the prices on the collection list link to the tcg. Only the price in the card details dialog will link to tcgplayer" (H-2195). Privacy sentence, RJ: "A"; What's new, RJ: "Nah keep it the way it is".
- RJ (relayed): "When bulk moving, if some decks contain the cards you're moving, allow a button to move all but the ones in decks alongside the current options of all or cancel" (H-2196).
- RJ, on the new button (relayed): "Can it say "skip cards in decks" instead?"
- RJ, on the buttons (relayed): "And cancel will be on the far left side to be  spaciously different"
- Commits: 39ac79df specs, d8c46967 H-2195, e21dde96 H-2196, 75549685 privacy sentence, 97f2cdda dates, then 80b6543f Escape fix, 4bb26e63 test, 1bb995c1 label and layout (all 2026-12-26). SPEC-007 0.65, SPEC-015 0.18, SPEC-018 0.13.2, SPEC-020 0.13.0, SPEC-021 0.5.0, privacy notice 0.16.
- GitHub full round 52046335772 on 1bb995c1: 123 files, 1,490 passed, 2 failed, 7 not run, 9 skipped (the usual). Red 1, `friends-two-user.emu:494`: test fault, proven (H-2198); the whole file then passed 10 of 10 three times (52046902093), which covers the 7 not run. Red 2, `stand-in-label-h1810:211` at 320 px: seen once, then 20 of 20 green (52049453523); test fault, proven (measuring run 52050096719, 5 of 5: for one frame after the window goes to 320 px the chip still has its 360 size, gap -8.6 px; from the next frame it fits, 3.1 px) (H-2199).
- AC 61 168 of 168 (52046354058); units 5,742 and 1 todo, services 148, functions 166, speed 3.
- PC on 1bb995c1, all green: skip-decks 34 of 34, select-all 6 of 6, second-press-shell 8 of 8, marks-compat 9 of 9, friend-collection 8 of 8, camera-scan-signout 4 of 4.
- Validator: PASS, H-2195, H-2196, H-2190, try 1 ([[Validation H-2195 H-2196]]). Rows up to H-2199. Not on `main`.

## 2026-12-26: Release 0.0.10 review, fixes and UI sweep (laptop, `loop/release-0.0.10-sweep`)
- RJ (relayed): "After the board is merged, run a code reviewer on everything in dev and the validator. There's a lot in dev that's new for the release. Let's update the what's new if needed too. Afterwards, let's run a quick ui-sweep against the entire application. After, let's fix what it found using defaults"
- RJ (relayed): "the fixes for the ui sweep will also go into this release as "appearance improvements and bug fixes"" · "also real qick, can we add a "select all" functionality when selecting multiple cards in one's collection. should be quite simple" · "can we put this "select all" in .10 since is such a small change"
- Sweep [[Sweep 2026-12-26]] on a2915d2c: 58 findings, 5 of them P1; the P1s and most others are fixed. Server hardening live since 15:16 UTC (H-2170). New rows up to H-2189; H-1102 closed.
- On b10ba97f, GitHub: 123 browser files, 1,483 passed, 0 failed, 9 skipped (measurements and screenshots only); AC 61 168 of 168; units 5,718 and 1 todo; speed 3; services 148; functions 166. PC: Select all on the emulators 6 of 6, timing 10 of 10. On 79f80b1e (same rules, functions source and scanner code): rules 153 of 153, functions 130 passed and 1 skipped, real-card recognition as in run 5. Friend filters 340 of 340 on b97b8c52.
- Then: retest by hand on b10ba97f, every fix passed, nine small findings (H-2165 to H-2169, H-2190 to H-2193). PC on b10ba97f: password-sign-in 16, camera-scan-signout 4, displayed-cards 7, new-deck-draft 1, marks-compat 9, friend-collection 8, second-press-shell 8, friend-phone-filters 34, Select all 6 (93, all passed), timing 10 of 10; camera-scan-shots green on a0e3ed74. Price run 21:00:07 UTC: no errors. Validation: PASS on b10ba97f, try 3 ([[Validation Release 0.0.10]]). Only Chromium; no real phone.
