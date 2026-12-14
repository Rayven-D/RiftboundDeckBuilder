---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1400 H-1401 H-1402

2026-12-09 · H-1400, H-1401, H-1402 · **FAIL** · checks run: V-008 (lint, build, unit), L-001, L-002, L-003, L-007, L-011, L-014, L-017, L-019, real-browser probe of the real screens · failures: 2 (both docs / pins, board rows H-1410, H-1411)

## Checks
- **V-008:** `npm run lint` clean; `npm run build` OK; `npm test -- --watch=false`: 190 files, 2989 tests passed. L-002: no `NG0` codes in the output.
- **L-007 / L-003 traceability:** test titles name COLL-131 (variant-ribbon.spec.ts: AC 74 chips, place and tokens, tile host, Select shift), COLL-115 / AC 75 (collection-page.spec.ts, variant-ribbon.spec.ts), WISH-005 / AC 32 (wishlist-page-view.spec.ts, variant-ribbon.spec.ts), OWN-164 / AC 93 (variant-ribbon.spec.ts); COLL-122 / 123 / 125 already have titled tests. SIG is covered (title of the first test names AA/ON only, body asserts `SIG|ribbon ribbon--sig`).
- **L-001 pins:** scripted scan of Depends-on, `pins:` and prose. Spec Index cells for SPEC-005 0.38, SPEC-007 0.30, SPEC-016 0.2.5 are current; Friends, Home, Trades, Physical Copies, Test Data pins moved. FAIL: Accounts and Sync pins SPEC-005 at v0.37; Wishlist prose "pinned at 0.37 above" (H-1410).
- **L-019:** parentheses balanced on every edited Depends-on line.
- **L-011:** COLL-131, WISH-005, OWN-164, Summaries, Open questions 20 / 22 / 37 and Index cells give "AA" blue, "ON" green, "SIG" purple, small, hosts (wishlist, collection, decks) to RJ and keep place, size, kinds without ribbon, accessible names, other hosts as *default, proposed*. No over-claim found.
- **L-014:** FAIL: SPEC-015 COPY-076 text unchanged (H-1411).
- **L-017 / real screens:** Playwright on the built app (generated sample, temporary patch giving alt-art and signature kinds, reverted; throwaway browser profile; server stopped by Playwright), 1440 and 390, dark and light, Collection, Wishlist (specific printings), Deck detail. Chips: AA blue (29x18, rgb 37,99,235 dark / 29,78,216 light), ON green (31x18), SIG purple (32x18), white text, `aria-hidden`. Tiles with no variant (unknown) show no chip. Collection tiles: 0 `.band`, 0 lock bands; accessible names keep ", n in <deck>" ("Ashen Warden 1, GNA-001 Alt Art, 1 copy, 1 in Generated Locked A"). Wishlist line reads "Want 2 · GNA-001" with the name keeping "Alt Art" / "Overnumbered". The card dialog's "Where your copies are" still lists Generated Locked A and Generated Open.

## Notes
- The chip sits over the left end of the card's printed name at the top left (visible in the Collection and Deck detail screenshots); COLL-131 (f) asked the builder to confirm this on a real image and no build note records it (the builder's screenshots are styleguide-only).
- On the real snapshot every `variant.kind` is `unknown` until H-020, so live data shows no chips yet (as the spec says).

## Retry 1
2026-12-09 · H-1400, H-1401, H-1402, H-1410, H-1411 · **PASS** (retry 1) · checks run: L-001 (scripted scan of every live spec's Depends-on and `pins:` lines, wrapped lines joined, wikilink-name and SPEC-ID pins, prose "pinned at", Spec Index cells, for SPEC-005 0.38, SPEC-007 0.30, SPEC-015 0.4.6, SPEC-016 0.2.5), L-014, L-011 over-claim check, L-019 (parentheses balanced on every edited Depends-on line), COPY-076 text check; V-008 skipped for H-1401 (no `web/` change since try 1) · failures: none
- **L-001:** every current pin is at the new version, including Accounts and Sync (SPEC-005 v0.38, SPEC-007 v0.30) and Wishlist ("pinned at 0.38 above"); Spec Index cells current. Remaining older numbers are changelog history lines and the superseded Shared Cards and Lock-in spec (not in force; note only).
- **L-014:** COPY-076 now has no deck band on Collection tiles, the accessible name keeps ", n in deck" (default, proposed), friend and Home band kept (Open question 21, default, proposed); matches COLL-115. SPEC-005 OWN-164 and SPEC-016 WISH-005 cite COLL-131.
- **Over-claim:** SIG purple, AA blue, ON green and the Collection band removal are RJ's; place, size, other kinds, friend / Home band and accessible names are default, proposed.
- **Note (carried from try 1):** the chip over the left end of the card's printed name (COLL-131 (f)) still has no real-image confirmation; not a failure.

## H-1403 / H-1404

2026-12-09 · H-1403, H-1404 · **PASS** · checks run: V-008 (ng lint clean; ng test 193 files, 3034 tests, no NG0 codes; ng build ok), L-001 (scripted Depends-on / pins scan of every live spec for SPEC-005 0.38.1, SPEC-007 0.31.1, SPEC-016 0.2.6, plus Spec Index cells and prose "pinned at"; none stale), L-019 (parentheses balanced on every Depends-on line), L-011, L-014, L-003, L-017, real-browser probe · failures: none

- **Real browser (Playwright on `ng serve`, port 4377, generated Large set with a temporary patch of `sample-data.ts` giving alt-art and signature kinds, reverted; temporary probe e2e removed; no server left running):** chip measured against its own art box. Collection 1440: right edge 4 px in, 18 px tall, bottom 32 px above the art with a `x N` badge (gap to badge 4 px, no overlap) and 28 px with one copy (no badge); 390: 34 px / 30 px. Deck detail 1440: 32 / 28 px; 390 (compact tile, ownership chip lifts the badge): 58 / 54 px. Wishlist tile (no badge) 1440: 28 px; 390: 30 px. 40 / 30 Collection, 32 / 32 Deck detail and 12 / 12 Wishlist chips measured at 1440 / 390, all with right gap 4 px. Screenshot of Deck detail at 390 checked by eye (AA chip above the count).
- **Specs:** COLL-135 (f), COLL-125 (a), AC 81, AC 82, OWN-164 (b), AC 93, WISH-005, AC 32 and Open questions SPEC-007 21 (i), SPEC-005 37 all state the new place; RJ's words ("right middle - right above the number count") are quoted where they are claimed, and the 4 px inset and gap, no-badge line, Wishlist height and the reading of "middle" are labelled *default, proposed* and listed in Open question 21 (i). No stale top-left ribbon rule left in the live specs; `--ribbon-shift` is gone from code and tests only assert its absence.
- **L-003 / L-007:** the tests for COLL-135 (f), AC 81, OWN-164 (b) / AC 93 and AC 32 are named in `variant-ribbon.spec.ts`. These unit tests check CSS text and the `ribbon--badge` class (jsdom has no layout); the positions themselves were measured in the browser above.
- **L-014:** no "Impacts on other notes" list in the three specs; the consumer specs (Accounts and Sync, Collection Import, Friends and Visibility, Physical Copies and Folders, Trades, Wishlist, Home Page, Test Data) carry the new pins.
- **Note:** the earlier open point (chip over the printed card name) is resolved by the move; no real-image close-up was taken for the right edge (fixture art only).
