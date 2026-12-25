---
tags: [loop, validation]
board: H-1765
---
# Validation H-1765

2026-12-24 · H-1765 part 1, the Promo copies control in the Collection card dialog (SPEC-007 0.49, SPEC-003 0.40, SPEC-021 0.3.0) · commit 88864612, `loop/H-1765-promo-control` · **PASS for part 1**

Part 2 (the scan strip) waits for SPEC-020, so the row stays open. The validator ran no tests, build or lint (the computer was reserved for a timing test). Test results are GitHub's or the builder's; the rest was read.

### Checks
- **Reused from GitHub, 88864612** ([run 51724710815](https://github.com/Rayven-D/RiftboundDeckBuilder/actions/runs/51724710815); `ci/promo` 0ef5f6e4 is one commit on top and adds only three files under `.github/`): lint and build pass; unit 4247 of 4247 (255 files); emulators 42 of 42; browser 407 passed, 1 skipped, 1 failed. Logs opened.
- **Tests in scope, in those logs:** `collection-promo-h1765` 7 of 7 and `collection-foil-h1641` 3 of 3, both with tests at 1440 and 390; `collection-marks` 24, `set-mark` 20, `card-dialog-promo` 9, `card-dialog-foil` 10, `foil-option` 9, `stand-in-data` 8, `collection-lost-press` 2.
- **Reused from the builder, f314a8e7:** functions 202 passed, 1 skipped; rules 142 of 142. `functions/`, `shared/`, `firestore.rules` and `web/rules-tests` are unchanged since.
- **The skipped browser test** is a screenshot test (`redesign-h788`, page headers).
- **The failed browser test is not caused by H-1765.** `collection-price-h1733.e2e.ts:341` reads the tile order once, right after the Filters sheet closes, and got the five unfiltered tiles. H-1765 changes no filter, sort or sheet code, and that test opens no card dialog. ff32dc27 changes only that test file, to wait for the redraw. It had not been run when it was committed.
- **AC 103:** all seven steps are in one test, with the copies, both numbers and the tile shown after each. The dialog is real and the page is a stand-in that uses the app's own `planSetMark`.
- **AC 104:** every step's copies and numbers, on `planSetMark` and `markCount`. The page test covers its FOIL tile step.
- **AC 105:** each case has a page test, including the list arriving with the focus unmoved, the list off, missing, unusable or failed, copies with no printing, the prices ($3.70, then $4.40), and no row for a friend, the Wishlist or a deck.
- **AC 106:** browser tests at 1440 x 900 and 390 x 844, dark and light; the tab order's two ends, the single announcement, the failed save and the two quick presses are unit tests.
- **ACs 96, 97, SPEC-003 AC 80, SPEC-021 ACs 42, 43:** tested, except one clause of AC 96 (below).
- **Arithmetic, read:** foil is `f` + `fp`, promo is `p` + `fp`, "of" is every copy the app can change. The dialog's count and `setMark` use the same places. A 400-case random test over Card Inbox, two folders and three decks checks the number, the totals, the other mark and the order.
- **Foil control against `setFoil` in `origin/dev`, read:** the same place order, refusals, write set, put-back after a failed write and change times. The differences are those of COLL-139 and COLL-140 0.49: all four tiles, promo copies counted, and the kinds `showcase`, `ultimate`, `promo` and `unknown` now show the row. One more: a second quick press is no longer lost (COLL-144 (e)).
- **ad186a94 (a deck just deleted, Undo open), read:** Master and Card Inbox subtract the held copies, as `setMark` skips them. A folder or In decks needs no subtraction, because the held deck is not among the page's decks. After Undo the deck is back in the list and is skipped until the hold ends; ending it reloads the page.
- **Merge with the price filter, read:** the merge brought its own lines in `collection-page.ts` and changed none of H-1765's.
- **RJ's words:** the row is directly under the foil row and shows only for a printing on the promo list. The one extra case, a printing the user already has a promo copy of, is marked *default, proposed* (SPEC-007 Open question 34).
- **V-010, V-011, V-012 by search:** no statistics words or Firebase imports in the new price and marking files; no key in the repo.
- **Lessons:** L-001, L-002, L-003, L-007, L-014, L-020, L-033, L-035, L-036. For L-020 no rerun was allowed, so the cause was read from the log and the code. For L-002, NG0912 (`account-header.spec`) and NG0955 (`move-dialog.spec`) are in the unit log; H-1765 changes neither spec file.
- **L-007:** COLL-139, 140, 143, 144, IMP-083, PRICE-143, 145 and 146 all have test titles. 31 older SPEC-007 MUST IDs have none: COLL-003, 006, 007, 017, 018, 024, 029, 035, 041, 042, 043, 045, 047, 048, 050, 051, 052, 054, 056, 057, 070, 075, 080, 083, 092, 100, 102, 104, 105, 106, 110.

### Skipped
- **AC 96, last clause** (a stand-in whose list entry has only a foil price has no Foil row): stand-ins are not in the app until H-1764. Its branch puts their prices into the price document this rule reads; no test title there names the clause.

### Failures
None.

### Notes
- **Run the browser tests again after `dev` is merged**, so that `collection-price-h1733` is seen passing with ff32dc27.
- **Known points from the review:** none has to be fixed before `dev`. `setMark` reading before it waits for a repair, and the dialog closing when another tab marks the last copy, are the same in `dev` today. The typed number (H-1773) needs a row to vanish while its box is in use.
- **Test gap:** ad186a94 has one test, in Master. In decks, a folder in view and the restored deck were only read.
- **API Contracts** gives `markCopiesIn` without its new last parameter, `held?`.
