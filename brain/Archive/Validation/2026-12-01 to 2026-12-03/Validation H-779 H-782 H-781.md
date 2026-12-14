---
tags: [loop, validation]
updated: 2026-12-01
archived: true
archived_on: 2026-12-13
---
# Validation H-779 H-782 H-781

Earlier attempt (H-779 try 1, commit 76a04a2): [[Validation H-779 H-780 H-778]].

## Retry 1
2026-12-01 · H-779 · PASS · V-009 (numbered reqs, Given/When/Then, new wikilinks resolve), L-001 (Spec Index SPEC-005 0.29.1; every live Depends-on / pins line citing SPEC-005 reads 0.29.1: Test Data, Wishlist, Physical Copies and Folders, Spec Index rows SPEC-013/015/016; other mentions are history or unversioned), L-004 (SPEC-005's own pins SPEC-002 0.8.4, SPEC-006 0.25.4, SPEC-007 0.22, SPEC-010 0.24.1, SPEC-015 0.2.3, SPEC-016 0.1.4 all current), RJ's words "(b) Hide 2v2 status" verbatim in OWN-155, line endings (all edited files CRLF only, 0 LF-only lines) · failures: none
2026-12-01 · H-782 · PASS · AC 76 reads "Banned since Mar 31, 2026" (wave `std-2026-03-31`, effective 2026-03-31) = `data/banlist.json` (std-2026-03-31, Fight or Flight, effective 2026-03-31) = [[Deck Legality]] AC 30 ("First bans, effective Mar 31, 2026") = `deck-detail.spec.ts` AC 76 test (`'Banned since Mar 31, 2026'`); version 0.29.1 in frontmatter, changelog, Spec Index; no `web/` or `data/` change in the diff · failures: none
2026-12-01 · H-781 · FAIL · §19 note quotes RJ exactly ("(b) Hide 2v2 status"), extras labelled *default, proposed*, consistent with OWN-155 (a), (c), (e), (g) and DECK-118; only `Decks Components.md` changed (1 line added, CRLF) · failures: H-783 (the note omits the Decks list legality filter line for a 2v2 deck, OWN-155 (d), which the H-781 request names; the note cites "OWN-155 (c) to (e)" but states nothing from (d))

## Notes
- Board rows H-782 and H-781 Request text still say "[[Your Decks Ownership View]] 0.29"; they describe the state when filed (history), not a live pin.
- `brain/Current State.md` spec table lag noted in the earlier run still applies; left for `/brain-upkeep`.
- Lint, build and unit runs skipped: the diff has no `web/` change (AC 76's test was green in H-780's run).
