---
tags: [loop, validation]
date: 2026-12-09
items: [H-989, H-992, H-996, H-484, H-092, H-998, H-999, H-1002, H-1004]
---
# Validation RJ answers 2026-12-09

Branch `claude/rj-answers-2026-12-09-8323e9` (HEAD 71286ec), compared with base 3d350ef (`git diff 3d350ef...HEAD`, 55 files). Lessons applied: L-001, L-002, L-003, L-007, L-011, L-014 (no Impacts sections in SPEC-001/014; n/a), L-019. L-016, L-017, L-018 not in scope.

2026-12-09 · H-989 H-992 H-996 H-484 H-092 H-998 H-999 H-1002 H-1004 · FAIL · checks run: V-008 web (lint pass; prod build pass; unit 2842/2843 then 2843/2843 on rerun, no NG0 or unhandled errors; Playwright 206 pass / 1 skipped / 1 fail), emulator e2e (friends-two-user + trades-two-user .emu.ts with JDK 21: 7 pass), V-009 (wikilinks in 8 changed notes resolve; research note has sources, tiers, as_of, status), V-010/V-011/V-012 on the diff (clean), L-001 pins (all live Depends-on first pins = new versions; Spec Index versions match frontmatter), L-019 (7 edited Depends-on lines balanced), L-011 clause check (SPEC-014 SEARCH-010, SPEC-001 CARD-058 (d), SPEC-007 COLL-004/108, LEGAL-R09, DECK-107, OWN-117, Spec Index cells), L-003/L-007 scripted title grep, keyword mention counts re-derived by script (33/33 match), screenshots H-1002/H-1004 viewed · failures:
- docs (L-011 reverse): COLL-004 and the Spec Index SPEC-007 cell label rarity capitalisation *default, proposed*; RJ's "Yes keep it consistent..." answered the rarity question, so it is his → H-1005
- spec-drift: SPEC-001 AC 20 / CARD-058 (d3) "a CSV export of the collection still holds `epic`"; the IMP-055 export has no rarity column (export-csv.ts), clause untestable → H-1006
- docs: Decision Log ADR-0008 cell still "recommends A + ask Riot" (ADR now recommends A2); research note says both "script check" and "no script available" → H-1007
- test-fail: e2e fade-click.e2e.ts:188 OWN-162 (e) AC 87 (1440) fails 4 of 4 runs (line 230, selected = "legend:gilded gambit 37" = P); fails the same at base 3d350ef, so it predates this branch; the builder's "flaky, passed on rerun" did not reproduce → H-1008 (P0)

## Per item
- **H-989 PASS.** Spec Index SPEC-015 0.4 reads "new 19 to 24 (19 to 23 *default, proposed*, 24 RJ's words)"; SPEC-003 0.21 puts only the IMP-081 parenthesis under *default, proposed*, IMP-049 and COPY-067 carry RJ's words. Text only.
- **H-992 PASS.** SPEC-014 0.4.15: Open question 10 (b) records "Just say search"; SEARCH-010 gives the text to RJ and labels (a) hosts, (b) accessible name, (c) withdrawn variants, (d) Decks list *default, proposed*; Open questions 5 and 7 marked superseded; AC 18 added. Note: the Summary bullet's bold sentence says "every card search box" before its *default, proposed* list; the next sentence names it a default, so not filed.
- **H-996 FAIL (H-1005, H-1006).** CARD-058 (d) and its source column are right; AC 20 and COLL-004 are not (above). Open question 26 → H-1003 exists (needs-RJ); builder row H-999 exists.
- **H-484 PASS.** LEGAL-R09 (0.8.6), DECK-107 (f) (0.28.1), OWN-117 (0.36.2): only "Show cards" / "Hide cards" are RJ's; count phrasing and other reasons stay *default, proposed*; row `done`.
- **H-092 FAIL (H-1007).** Note sourced and dated (`status: partial`); mention counts re-derived: 33/33 match. ADR-0008 stays `proposed` with option A2; Research Index row present; H-1000 and H-1001 filed `blocked`.
- **H-998 PASS** (except the shared e2e failure H-1008). No "Search by name" / "Search cards by name" / "Search cards" left in `web/src` or `web/e2e` outside test titles; Decks list keeps "Search decks"; AC 18 tests: search-placeholder.e2e.ts (editor, Collection at 360/390/1440, Decks list), card-search.spec, friend-space.spec, trade-picker.spec, wishlist-add-dialog.spec; emulator tests pass with the new name.
- **H-999 FAIL via H-1006 only.** `slugDisplayName`, `sameSlug`; tests name CARD-058 (d1..d4) / AC 20 and SPEC-014 AC 19 (display-names.spec, card-search-slug-names.spec, legality.spec, collection-view.spec, deck-card-tile.spec). Note: no test names the AC 19 / AC 20 user-tag clause ("trade bait"); there is no user-tag filter group and user tags never pass through `slugDisplayName`, so behaviour holds by construction.
- **H-1002 PASS.** wishlist-add-gap.e2e.ts (390: rest gap = deck editor sheet {bar 8, field 16}, scrolled bar flush 0; 1440 unchanged {12, 20}) passes; before/after screenshots show the 8 px band gone. Note: the board Accept says "the Collection add dialog's" gap; that dialog has no search box, so the builder compared the deck editor sheet (the row's own "other add-cards dialogs" list includes it).
- **H-1004 PASS.** fab-footer.e2e.ts (Collection and Decks, with and without the hidden URL bar) passes; after screenshot shows the FAB 16 px above the footer, clear of the last row. Note: the dock now reads `getBoundingClientRect().bottom`, which includes any hover transform.

## L-007 scripted grep (test titles, whole spec)
- SPEC-014 MUST (45): unnamed SEARCH-007, 013, 035, 036, 038, 055, 064, 072, 081 (none touched by this branch; SEARCH-003, 010, 024, 025, 030, 032 named).
- SPEC-001 MUST (61): unnamed CARD-001, 003, 004, 007, 017, 023a, 027, 040, 046, 047, 051, 057, 062, 067, 068, 071 (CARD-058 named; the rest predate this branch).
