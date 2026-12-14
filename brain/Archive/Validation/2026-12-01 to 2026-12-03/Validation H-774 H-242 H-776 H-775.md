---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-774 H-242 H-776 H-775

2026-12-01 · H-774 · PASS · `git diff` angular.json: `cli.analytics` false, id gone; `npm run lint` clean; `npm run build` green (one pre-existing initial-bundle budget warning, 531.03 kB vs 500 kB) · none
2026-12-01 · H-242 · PASS (already satisfied) · footer markup `app.html` `.footer-row > p.legal + nav.footer-links` holds Privacy notice first; `app.scss` `.footer-row` is a flex row above 40rem with legal left and links right; SPEC-104 (e) / AC 69 text unchanged ("next to the Riot legal line"); `ng test --include app.spec.ts` 16/16, no NG0 codes (L-002), AC 69 test asserts `:scope > .legal + nav.footer-links` · none
2026-12-01 · H-776 · PASS · Collection Components (search/filters departures, card dialog decks-unreadable text, section 11 departures) and Decks Components 17 and 18 now say "approved by RJ 2026-12-01 (H-745: "i revewed the ui and i liked all the changes")" exactly; Review H-728 Wishlist has the same quote above its three departures; Decks Components 19 (H-720, not in H-745) untouched; no code change · none
2026-12-01 · H-775 · PASS · V-009 + L-001, L-003, L-004: Open question 17 (My Collection) and 11 (Deck Legality) closed with "Drop them, with a notice" and "Data only for now"; COLL-120 + AC 51 (Given/When/Then) added, wording marked default, proposed; versions My Collection 0.22, Deck Legality 0.8.3, Collection Import 0.19.4 match Spec Index rows and live Depends-on pins (My Collection, Deck Import, Wishlist, Test Data, Physical Copies, Your Decks Ownership View); COLL-110 (c) exception for COLL-120 added, no conflict; H-640 row extended; H-777 filed for the 2v2 chip tension · none

Notes
- Deck Import still pins Collection Import v0.16 (pre-existing lag, L-004 NOTE, not from this diff).
- H-745's row also lists Deck stats departures (Critique H-730, Validation H-730); H-776 did not name them, so they are unchanged. RJ's words cover "all the changes".
- Wishlist review item 2 ("change (should-fix)") is now marked RJ-approved as built; correct per RJ's quote, but it contradicts WISH-002 (icon on both bars); a spec-writer follow-up may be wanted.
