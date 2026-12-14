---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1049 H-1054

2026-12-09 · H-1049, H-1054, H-1050 (d), H-1056 (10, 16, 17) · PASS · unit `ng test` 192 files / 3029 tests pass; `ng lint` clean; Playwright (E2E_PORT 4341) wishlist-add-dialog-h1049 + wishlist-add-gap 12/12 pass (1440 light and dark: surface 1024/1024, field top 218 to 218, title and Close in view after 900 px scroll; phone sheet unchanged; Sign in 92x44 on /wishlist, /collection, /decks; Show more cards 144x44; Want 99 row heights equal 230.8; dupIds and own sort label id; natural Name sort) · failures: none

- Extra check (not in the committed e2e): H-1050 (d) rerun at 390x844 with a temporary copy of the test (deleted): focus lands on the dialog's search input, value empty. The committed e2e covers (d) at 1440 only; the unit test covers the behaviour.
- NOTE for RJ / ui-engineer: H-1056 (17) moved "You can want up to 99 copies." from under the card name (Note H-977 section 6 and AC 8 say "under the name") to a strip on the card's bottom edge (hidden while the overlay shows). SPEC-016 WISH-015/026 and AC 16/26 only say the Add 1 half "shows" the text, so no requirement is broken; only the brief's placement differs. Brief should be updated or the placement confirmed.
