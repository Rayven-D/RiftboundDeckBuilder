---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-099 H-641

2026-12-10 · H-099 H-641 · FAIL · checks run: payload facts (script), "sample" scan, pins scan (L-001, L-019), wikilinks, line endings, MUST/RJ-label read (L-011), impacts (L-014) · failures: 2 spec-writer rows

## H-099 (research): PASS
- Payload `data/raw/riot-contents-2026-12-07T17-46-38.192749+00-00.json` (version 1.5.21, 1,415 cards) checked by script: 30 Rune cards, all `superTypeIds` basic; OGN 6 Base + 6 `a` Alt Art, RAD R01-R06 + `a`, VEN R01-R06 only; none in OGS, SFD, UNL (SFD/UNL have T0n tokens); rarity common (18) / showcase (12); `availableInProductIds` empty; no foil field. recordType counts match the note.
- Section has source, as-of and tier; foil marked unverified with reason. Note: it says "no `products`" where the field is `availableInProductIds` (cosmetic). Physical Copies Across Decks stays LF.

## H-641 (spec): FAIL
- Pass: "sample" (case-insensitive) in any key or value of the payload: 0 hits; CARD-044 finding is true. Versions SPEC-001 0.6.8, 003 0.25, 006 0.30, 005 0.40, 007 0.36 match frontmatter and Index. IMP-077 (b), DECK-106 (d), OWN-120 (e), COLL-110, COLL-120 (f) agree with CARD-044. My Collection Open question 17 keeps "Drop them, with a notice". No RJ words invented (default clauses labelled). Depends-on parens balanced; no stale pin on live spec bodies; wikilinks resolve; CRLF intact.
- FAIL (L-001) -> H-1146: Spec Index cells for SPEC-003 and SPEC-019 still say "SPEC-001 0.5".
- FAIL (L-014) -> H-1147: LEGAL-C10, COLL-110 (b), IMP-077 Summary line still say marker unknown / needs research.

## Retry 1

2026-12-10 · H-641 (H-1146, H-1147) · PASS · checks: Index cells SPEC-003/SPEC-019 now SPEC-001 0.6.8; LEGAL-C10, Deck Legality blocked line and OQ 7/12, COLL-110 (b), Summaries now match CARD-044; SPEC-002 0.8.10 pins scanned in all specs (Depends-on, pins:, Index): none stale outside history prose (Index lines 17, 28; superseded SPEC-008); parens balanced; 7 changed specs all CRLF, no mixed endings; research "products" nit fixed. AC 42/51 "BLOCKED on CARD-044: runs on test data that carries a marker" judged valid test notes (the marker is absent, so test data is the only way). H-1146 and H-1147 set done.
