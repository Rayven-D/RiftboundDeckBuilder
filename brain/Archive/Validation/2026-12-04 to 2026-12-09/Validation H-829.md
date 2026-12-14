---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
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

## Retry 1

2026-12-04 · H-829 (try 2) and H-837 (try 1) · FAIL · checks run: lessons L-001, L-003, L-004, L-007 (n/a, docs only), L-008, L-009; V-006, V-009 (wikilinks over 18 changed files: only `[[Trades]]` unresolved, expected, H-835); CRLF on 18 changed files (0 LF-only lines); RJ quotes grepped verbatim against the brief and the plan (6 of 6 found: the three brief answers, "add to my decks", "one sided", "yep i'm good with everything", "All the proposed defaults..."); every `§11.n` citation in specs, ADR and Data Shape (about 60) matched to the brief's §11 item (all correct; 1-8, 10-15, 17-19, 21 approved by "agree with all defaults except 9, 16, 20"; 22-29 by "yep i'm good with everything"); spec-to-spec agreement of FRND-002/003/047/059/070 with SYNC-150/151/164, ACs 71/72/79/81/101/102, WISH-001 and AC 1, DECK-148, COLL-118, COPY-024 (nav order Decks, Collection, Wishlist, Friends, Tournaments everywhere; 4 dividers on phones; badge, aria-current, names agree); version pins SPEC-018 to 005 0.35.1, 006 0.27, 007 0.24, 010 0.27, 015 0.3, 016 0.1.12 and the Spec Index rows (all current) · failures: 2.
- spec-drift (H-837, row H-843): AC 68 and Changelog LOG-011 / AC 3 still list the account menu without Friends and say "exactly 3 dividers" with no pointer (SYNC-151, AC 72 were amended).
- pins (H-829, row H-844): Wishlist pins SPEC-010 v0.26 although it cites SYNC-150 (g) / SYNC-164 changed by 0.27 (SPEC-005 0.34 vs 0.35.1); Physical Copies pins SPEC-010 0.25; Test Data pins Accounts and Sync 0.25 and Wishlist 0.1.7.

Notes:
- Try-1 failure (nav text) is fixed: SYNC-150 (h), SYNC-151, SYNC-164, ACs 71, 72, 79, 81, 101, 102, WISH-001 and Wishlist AC 1 carry the Friends item, the badge and the phone group.
- Home Page and Your Decks Ownership View still pin SPEC-010 0.26 (lag from before 0.27; they cite no changed row; L-004 NOTE).
- "RJ-approved" is used for brief §11 defaults and RJ's words only; layout, accessible names, `aria-current` and labels are marked default, proposed. No over-claim found.
- SPEC-019 not yet merged: `[[Trades]]` and the SPEC-019 pin are expected to resolve with H-835.

## Retry 2

2026-12-04 · H-829 (try 3), H-837 (try 2), H-843 (try 1), H-844 (try 1) · PASS · checks run on `git diff 10787cf..HEAD` (12 files): lessons L-001, L-004, L-008; V-009 wikilinks (only `[[Trades]]` unresolved, expected, H-835); CRLF (12 of 12 files, byte counts, no double CR); drift: AC 68, Changelog LOG-011 and AC 3 now carry the v0.27 / 0.1.4 note (above 40rem 3 dividers, phones Friends in its own group and 4 dividers; old text kept) and agree with SYNC-151, AC 72 and FRND-002 (b); no spec in the repo lists the account menu or divider count without Friends or a pointer (grep "exactly 3 dividers" hits are history, notes or already pointed); pins: Wishlist (SPEC-005 0.35.1, SPEC-010 0.27, SPEC-014 0.4.5), Physical Copies, Test Data, Home Page, Your Decks Ownership View, My Collection, Deck Import and Collection Import (SPEC-015 0.3) match the current versions (SPEC-014 and SPEC-005 versions read from the files); Spec Index depends columns of SPEC-012, 013, 015, 016, 017 match; Changelog 0.1.4 in the file and the Index; the pin-check wording for 0.34 / 0.35 / 0.35.1 matches the Ownership View changelog (read, not just counted) · failures: none.

Notes:
- Older pin lag (SPEC-010's own Depends-on, Spec Index depends of the SPEC-010 row and SPEC-007 0.15 / 0.19 rows) is row H-845 (P3), out of scope here.
- The SPEC-019 pin and `[[Trades]]` resolve with H-835.
- The "pin-only ... read against the current text" claims are the spec-writer's reading; I confirmed the version numbers and the changelog entries they cite, not every cited row.
