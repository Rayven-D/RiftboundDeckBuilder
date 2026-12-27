---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-27: Release 0.0.10 is live (laptop, `loop/release-0.0.10-record`)
- PRs 312 and 313 (both dates, 2026-12-27) merged into `dev`; release PR 314 merged by RJ 12:56 UTC, `main` bdaab7df, same files as `dev` 0dd4ed0d. Website deploy 52111910289 success 12:59 UTC; no server deploy needed.
- Live check (Session Orchestrator, signed out, not on a phone): version, /changelog, /privacy and Home as expected.
- No board row closes with the release; H-1840, H-1894 and H-1930 wait for RJ's check.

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
