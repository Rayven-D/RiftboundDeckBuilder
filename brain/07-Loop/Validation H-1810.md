---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation H-1810

2026-12-25 · H-1810 ([[Card Data Model]] CARD-086 and its host specs; `loop/H-1810-stand-in-label` at 88b491f1, against 8ca759b0) · **FAIL** · L-001, L-002, L-003, L-007, L-011, L-014, L-036, L-037, V-005, V-008 to V-012 · 2 failures, both proof; no wrong behaviour found

Reading-only pass: nothing was built or run on this PC. Test proof comes from the builder's GitHub Actions runs 51753129839 and 51754159560.

## Checks run
- **Reuse conditions:** met for what ran. `git diff 19375a0e 88b491f1` is one test file (`stand-in-label-h1810.e2e.ts`); the tree was clean; the CI commits differ by `.github/` files only.
- **Reused from GitHub (19375a0e):** types, lint and build pass; unit 4,567 of 4,567 in 287 files, speed tests 2 of 2; emulators 42 of 42; nine older browser files pass. `stand-in-label-h1810` 11 passed, 4 failed (the test expected the wrong tile name).
- **Reused from GitHub (88b491f1):** `stand-in-label-h1810` 15 of 15.
- **Not run:** the rest of the browser set and the camera files (see below).
- **L-002:** `NG0912` (`account-header.spec.ts`) and `NG0955` (`move-dialog.spec.ts`), both in files this change does not touch; no unhandled errors.
- **L-003, ACs:** CARD AC 37 (part (e), H-1815), COLL ACs 110 and 111, SEARCH AC 27, WISH AC 35 have named tests that assert them. FRND AC 30 and TRADE AC 32 are proved by component tests only (H-1814).
- **L-007, MUST IDs:** CARD-086, COLL-145, SEARCH-073, WISH-086, FRND-072, TRADE-020 each have a named test.
- **L-011:** every Source column gives RJ only the label on every place and the chip (the chip reading marked as the orchestrator's); the rest is *default, proposed* and named in an open question (CARD 36, COLL 36, SEARCH 21, WISH 27, FRND 23, TRADE 25).
- **L-036, guards:** `!entry.anyPrinting` (WISH-086, Any entries show the default printing) and `copyKey !== 'u'` (CARD-086 (a)) both match a clause.
- **Places with a stand-in picture (by reading):** Collection and Wishlist tiles (yours and a friend's), card, wishlist and friend details, Collection add results, trade lines and pickers: all labelled. Decks, deck editor, deck history, Test draw and Wishlist Add cards use the default printing; Home uses samples; the scanner gets Riot printings only (`collection-page.ts` `openScan`). No unlabelled or wrongly labelled place found.
- **V-010 to V-012:** no statistics, host SDK or key in the added lines. **V-009:** CRLF kept; changelog moves are moves.

## Browser files not run
- App changes that reach a page without a stand-in list: one only, `wishlist-tile.ts` adds `position: relative` to `.art` on every Wishlist tile. No size changes. Every other change needs a stand-in printing.
- Files that open a Wishlist and did not run: `add-cards-h1191`, `card-tag-search`, `home-h787`, `motion`, `no-space-comma-h1219`, `page-bound-notice-h1081`, `prices-h1513`, `redesign-h788`, `skeleton-scroll`, `tab-switch-top`, `tag-editor`, `user-tags-filter`, `wishlist-add-dialog-h1049`, `wishlist-add-gap`, `wishlist-no-match-h1080`. Low risk, but a PASS needs the full set once.
- Camera files: not affected (the scanner reads Riot printings only and seeds no stand-in list).

## Failures
- **H-1814 | builder | traceability (L-037), FRND AC 30 and TRADE AC 32:** expected: pass at 1440 and 390 in both themes (ACs and the row's Accept). Actual: component tests with no width or theme; no browser run or picture of a friend's page or a trade line with the label. SEARCH AC 27 runs at both widths in the dark theme only. TRADE AC 32 says "Tested: web unit", which does not measure its two sizes.
- **H-1815 | builder | traceability (L-003), CARD AC 37 (e):** expected: counts, prices, sort order, filter results and stored records the same as without the label. Actual: `stand-in-label.spec.ts` compares counts, three sorts and a text search; nothing compares a price, a price sort, a filter or a stored record.

## Open, not failures
- Pictures of the chip for RJ before the PR.
- The label part of H-1777 is done here; the scanner's label stays with H-1777.

## Retry 2
2026-12-25 · H-1810, H-1814, H-1815 (7defe7e7) · **PASS** · L-001, L-002, L-003, L-007, L-036, L-037, V-008 · no failures; H-1814 and H-1815 closed

Reading-only pass again: nothing was built or run on this PC. Counts were read in the saved logs.

### Checks run
- **Reused from GitHub (ed8fb12d, run 51757577497):** types, lint and build pass; unit 4,570 of 4,570, speed tests 2 of 2; main browser set 459 passed, 0 failed, 1 skipped; emulators 44 of 44.
- **Reused from GitHub (7defe7e7, run 51758818838):** lint and build pass; `stand-in-label-h1810` e2e 17 of 17, `wishlist` 8 of 8, `wishlist-overlay` 7 of 7, label on emulators 2 of 2.
- **Reuse conditions, one exception:** 7defe7e7 changes two `font-size` lines of `.stand-in-note` after the full runs, so unit and the full browser set did not run on it. Accepted: the lines reach only the sentence in Wishlist details (own and a friend's), and the files that open it ran again. CI commits differ by `.github/` only.
- **L-002:** the unit log's `NG0912` and `NG0955` are the same as before, in untouched files.
- **H-1815 closed:** `stand-in-label-effects.spec.ts` compares the same data with and without `standIn`: prices, counts, every sort, price range, filter and search results, totals, stored records. It first shows the two runs differ in the label and that the answers are real. The two page tests compare order, price chips, count line, names and the stored collection and wishlist. A label that changed any of these would fail them.
- **H-1814 closed:** `stand-in-label-h1810.emu.ts` runs AC 30 and AC 32 at 1440 and 390, dark and light, with exact names and line texts, the chip's place, the sentence under the picture, and nothing on OGN-007, the deck page or a picture. It waits until the app has read the list, so the "none" checks are not empty. AC 27 now runs in both themes.
- **Real art (builder's report, not checked here):** 17 of 17 on 88b491f1's app code, 12 of 12 on 7defe7e7.

### Untested, notes only
- AC 30 "list off", AC 32 "gone" and "list off", AC 110 "gone": component tests only, with no width. Bea's Receiving has no `gone` case.
- "Muted" (CARD-086 (d), SEARCH-073, TRADE-020), the chip's colour tokens and its 10 px type under 22rem are not asserted; contrast, edge, height and whole text are.
- Not run: camera files and `prices-h1513` (CI leaves them out). The only change reaching them without a stand-in is `position: relative` on the Wishlist tile's `.art`; `prices-h1513` opens that page, so the risk is low, not nil. Functions and rules tests: no code of theirs changed.
- [[Trades]] AC 32's "Tested" note was edited with no version bump.

### Open, not failures
- None. RJ saw four phone pictures (Collection, Wishlist, Wishlist details, add results) and was asked "Is the stand-in label OK like in the pictures?": "Iyes that works" (2026-12-25, relayed by the Session Orchestrator). Trade lines were not in the pictures.
