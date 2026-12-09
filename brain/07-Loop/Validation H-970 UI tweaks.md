---
tags: [loop, validation]
date: 2026-12-09
items: [H-970, H-971, H-972, H-973, H-974, H-975, H-976, H-977, H-978, H-979, H-980, H-982]
branch: loop/H-970-ui-tweaks
---
# Validation H-970 UI tweaks

Branch `loop/H-970-ui-tweaks` (worktree `.claude/worktrees/H-966-ui-tweaks`), diff base `origin/dev` (101 files). Board: [[Handoff Board]]. Specs: [[My Collection]] 0.26, [[Accounts and Sync]] 0.29, [[Card Search and Filters]] 0.4.12, [[Wishlist]] 0.2.1, [[Your Decks Ownership View]] 0.36, [[Deck Import]] 0.28, [[Card Data Model]] 0.6.2. Briefs: [[Brief H-972 Notice Swipe]], [[Note H-977 Wishlist Overlay]].

2026-12-09 · H-970…H-982 (12 items) · FAIL · checks run: V-008 web (lint all pass; build ok; unit 179 files / 2,749 tests pass, 0 NG0 codes, no unhandled errors, L-002), e2e (25 committed files, zz-* excluded: 197 passed, 1 skipped (H-788 screenshots, skipped by design)), L-015 probe (temporary, deleted: editor card sheet, Wishlist Add cards at 1024x700 and 1440x800, last control / first Add 1 on screen, `elementFromPoint` hits it; the Collection card dialog with the new Card section is covered by `notice-dialog.e2e.ts` at the same sizes, passed), L-001/L-004 pins (scripted), L-003/L-007 traceability (scripted grep of test titles), L-011 RJ labels on the new WISH/OWN/SEARCH/SYNC rows, L-014 (no Impacts list changed), V-009 (wikilinks in 17 changed notes; Depends-on paren balance), V-010, V-011, V-012, screenshots (before/after pairs at 1440 and 390 present in `04-UI/screenshots/H-970`) · failures:
- pins (L-001): Depends-on lines still pin the version before the bump: Collection Import, Deck Import, Deck Legality, My Collection, Physical Copies, Trades, Your Decks → SPEC-001 0.6.1 (now 0.6.2); Friends, Physical Copies, Test Data, Trades, Wishlist, Your Decks → SPEC-010 0.28.3 (now 0.29); Physical Copies, Trades → SPEC-014 0.4.11 (now 0.4.12); Physical Copies → SPEC-006 0.27 (now 0.28); Friends 0.25.1, Wishlist 0.25, Your Decks 0.25.1, Physical Copies / Test Data / Trades 0.24.1 → SPEC-007 (now 0.26); Test Data, Trades → SPEC-016 0.1.15 (now 0.2.1); Physical Copies, Test Data → SPEC-005 0.35.1 (now 0.36). Spec Index matches all 7 bumps. → H-983
- docs (V-009): Depends-on parentheses unbalanced, new on this branch: Your Decks Ownership View 24 "(" vs 21 ")" (20/20 on dev); Wishlist 49 vs 48 (43/43 on dev). → H-984
- over-claim (L-011): WISH-024 carries RJ's quote as source, but "The badge is not announced by itself; the count is in the button names and the status (WISH-027)" is not in RJ's words and not marked *default, proposed*. → H-984
- traceability (L-003): SPEC-016 AC 28 (WISH-022, no overlay while card data is not loaded) has no test naming it; only "WISH-082 (a) / WISH-022 …" in `wishlist-page.spec.ts`, which does not assert "no overlay". → H-995

**Per item:** PASS: H-970 (COLL-118 (k) / AC 58 unit + e2e at 1024/1440/1920 and 390), H-971 (SYNC-161 (h) / AC 111), H-972 (SYNC-162 (c) / AC 112, 113, Brief ACs 6, 8–11, 13 by name; Brief ACs 1–5, 7, 12 are covered by the SYNC-161 (h) / AC 111 and AC 112 / 113 e2e, as the brief's AC 14 asks: named by requirement ID), H-973 (COLL-094 (a) / AC 59, 60), H-974 / H-975 (SEARCH-041, SEARCH-026 / ACs 3, 3b, 3c), H-977 (10 numbered ACs, all *default, proposed*, every one named in tests), H-980 (OWN-014a / AC 10, 90; CARD-058 / AC 19; DECK-149 / AC 67; COLL-103 (i) / AC 61; WISH-033 (g) / AC 15), H-982 (H-982 / SYNC-161 (c) unit + reduced-motion e2e). FAIL: H-976, H-979 (spec pins and text), H-978 (AC 28 naming).

**L-007 scripted grep** (all SPEC-016 MUST IDs + the changed IDs SYNC-161/162, SEARCH-005/026/041/070, COLL-118/094/103, OWN-014a, DECK-149, CARD-058; 75 IDs): unnamed in any test title: WISH-007, 010, 011, 016, 031, 053, 056, 073, 077, 090, 092, 093, 094. None of them changed on this branch (old gap, NOTE, not filed here).

**Notes (not failures):**
- SPEC-010 AC 89 (old, H-680) changed its swipe clause to phones only; no test title says "AC 89" (the hits are SPEC-005 AC 89), but the changed behaviour is tested as SYNC-162 (c) / AC 112, 113.
- SPEC-014 0.4.12 clashes with a parallel branch on the same number; settle at merge (in H-983).
- `[[Your Decks` / `Ownership View]]` in Accounts and Sync is split over two lines (old; in H-984).
- The H-979 board row quotes RJ's "just use a | between" with an unescaped pipe, so the table splits that cell (old row text; Tries read from the right).
- Generated-fixture Legends show `Domain: Unknown` in the deck view facts (fixture data, not a bug); the builder's real-snapshot shot shows `Card Type: Champion Unit` / `Domain: Calm` / `Energy: 5 | Power: 1 Calm` / `Might: 4`.
- V-010 grep hits are "% of the width" in notice tests (false positives).
- L-016 not in scope (no Accept asks for live data).
