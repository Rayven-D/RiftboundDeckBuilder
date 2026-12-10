---
tags: [loop, validation]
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
