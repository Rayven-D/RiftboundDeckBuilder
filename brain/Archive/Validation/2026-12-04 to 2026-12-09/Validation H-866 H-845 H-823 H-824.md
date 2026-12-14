---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-866 H-845 H-823 H-824

2026-12-06 · H-866 H-845 H-823 H-824 · **FAIL** (one P1 pin row, H-890) · checks run: L-001, L-003, L-004, L-007, L-008, L-010, L-011, L-014, V-009 (wikilinks in added lines all resolve; specs keep numbered requirements and Given/When/Then), V-010 (no meta statistics added), spec versions vs Spec Index (all 11 match), code facts behind SEARCH-064 (host `trade`, `PICKER_LIMIT = 60`, "Show more cards", groups domain/cat/set in `HOST_GROUPS.trade`) · V-008 SKIPPED (no code changed).

- H-866 PASS on its Accept: SEARCH-064 and AC 15 in SPEC-014, TRADE-011/012 in SPEC-019 name the host and groups; no builder row needed (documents H-864); labelled *default, proposed* (L-011 fine). Test titles name TRADE-011/012, not SEARCH-064 (could not before it existed): NOTE.
- H-845 meets its Accept: every moved pin equals the current version (SPEC-010 line 246, Spec Index rows 21, 22, 25), SPEC-008 pins left as history with a "disagrees" note. NOTE: the moves are by version only (SPEC-005 0.10.2 to 0.35.1, SPEC-006 0.16.1 to 0.27, SPEC-007 0.15 to 0.24); the writer disclosed this in the text.
- H-823 and H-824 PASS as proposals: written with reasons and the other options as Open questions (SPEC-016 OQ 17, SPEC-014 OQ 5); WISH-002 and SEARCH-010 unchanged (diff confirms).
- FAIL (pins, L-001 / L-004): [[Trades]] body Depends-on pins SPEC-016 v0.1.13 (current 0.1.14), SPEC-007 v0.23.1 (0.24), SPEC-015 v0.2.5 (0.3), and omits SPEC-014. Row H-890.
- NOTE: Wishlist, Friends and Privacy Notice still cite Trades 0.1.5; 0.1.6 does not change what they cite (stated in the 0.1.6 changelog), so left.
