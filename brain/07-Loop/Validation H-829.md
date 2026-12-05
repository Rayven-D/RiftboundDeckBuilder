---
tags: [loop, validation]
---
# Validation H-829

2026-12-04 · H-829 · FAIL · checks run: lessons L-001, L-003, L-004, L-007 (n/a, no build), L-008, L-009; V-006 (as_of), V-009 (wikilinks, numbered IDs, Given/When/Then, sources), V-010 (grep, only false positive "Tier 1"); CRLF on 9 files (all lines CRLF); pins of SPEC-018 to SPEC-005 0.35.1, 006 0.26.1, 007 0.23.1, 010 0.27, 015 0.2.5, 016 0.1.10 (all current); SYNC-/COPY-/COLL-/WISH-/OWN-/DECK- IDs cited by SPEC-018 resolve (17 of 17); FRND ranges in the Summary match the rows (104 FRND mentions, 7 ranges); 20 ACs use Given/When/Then, worked numbers re-computed (AC 9, 10, 11, 14, 19) · failures: 1 (spec-drift: SPEC-010 and SPEC-016 navigation rows not amended for FRND-002, row H-837).

Notes:
- Wikilinks: the only unresolved link is `[[Trades]]` (expected, H-835). `Your Decks
Ownership View` in Accounts and Sync is a line-wrapped link that is already on `dev`.
- ADR-0012 and the Decision Log say "accepted (RJ ... plan approved)". The plan itself still says "ADR-0008, needs RJ approval" and holds no approval line for the ADR; RJ's words support the decision (Cloud Functions, Blaze), so this is reported as a NOTE, not a failure.
- Other specs (Home Page, Your Decks Ownership View) still pin SPEC-010 0.26; this lag existed before 0.27 (0.26.1 was never propagated) (L-004 NOTE).
- `Privacy Notice Draft` 0.6 is `review`, labelled as needing RJ approval. Good.
- FRND-066 read counts and sizes are labelled estimates; the callable response-size limit is stated as unchecked. Good (L-008).
