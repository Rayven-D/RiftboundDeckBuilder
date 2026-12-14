---
tags: [loop, validation]
date: 2026-12-09
items: [H-989, H-992, H-996, H-484, H-092, H-998, H-999, H-1002, H-1004]
archived: true
archived_on: 2026-12-13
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

## Retry 1

Branch `claude/rj-answers-2026-12-09-8323e9` HEAD 9832da7; changes since the FAIL `git diff f81944f..HEAD` (ae12904, e894e70, 6480ca4, 1401c8b, 9832da7). Lessons applied: L-001, L-002, L-003, L-007, L-011, L-016, L-019, L-020 (L-014, L-017, L-018 not in scope).

2026-12-09 · H-996 H-999 H-092 H-1005 H-1006 H-1007 H-1008 H-1009 H-1010 · FAIL · checks run: V-008 web (lint pass; prod build pass; unit run 1 2860/2868 (page-fab 7 timeouts, dialog-history AC 12 = H-957), run 2 2867/2868 (wishlist-page WISH-040), run 3 2868/2868; no NG0 or unhandled errors), Playwright full 207 pass / 1 skipped / 1 fail (ui-tweaks-h970.e2e.ts:199, then 4/4 on --repeat-each=4), L-020 fade-click.e2e.ts --repeat-each=4 116/116 (1440 and 375), emulator e2e (JDK 21) 7/7, L-016 real snapshot tag search in Wishlist Add cards at 1440 and 390 (temporary copy of card-tag-search.e2e.ts, removed), V-009 (wikilinks on added lines resolve; ADR-0008 note), V-010/V-011/V-012 on the diff (clean), L-001 pins (scripted first-pin scan of every live Depends-on line), L-019 (9 edited Depends-on lines balanced), L-011 clause check (SEARCH-016, AC 20, Open question 13, Summary, Spec Index SPEC-014/SPEC-007/SPEC-002 cells, COLL-004, LEGAL-007/014/015), L-007 scripted grep · failures:
- docs / over-claim (L-011): SPEC-014 0.4.17 Open question 13 omits four *default, proposed* clauses of SEARCH-016 ((e) spells and other non-unit cards found by tag, beyond RJ's "legend and champion units"; (g) result unit; (h) no chip / URL key / mark; (c) whole query one key) → H-1011
- pins (L-001): [[Collection Import]] Depends-on pins SPEC-001 v0.6.1, SPEC-001 is 0.6.4 (stale since 0.6.2, also at base) → H-1012
- spec-drift: OWN-162 / OWN-110 (h) say a click during the fade lands when (d) allows; the builder reports a click before the fade's view change ends the fade and activates nothing; the spec does not cover that window → H-1013
- test-fail (flaky, untouched files): page-fab.spec, wishlist-page.spec WISH-040, ui-tweaks-h970.e2e.ts:199 each failed once and passed on rerun → H-1014 (P2)

### Per item
- **H-996 PASS, H-999 PASS.** COLL-004 (0.26.2) and AC 20 / CARD-058 (d3) (0.6.4) now pass (see H-1005, H-1006).
- **H-092 PASS.** Decision Log ADR-0008 cell reads "proposed (... recommends A2, Riot reminder text, tiers 1 + 2, B and C off, still ask Riot)"; the research note says the mention counts were script-checked and only reminder counts are hand counts.
- **H-1005 PASS.** COLL-004 and the Summary bullet carry RJ's quote, only the per-value rule *default, proposed*; Spec Index SPEC-007 cell likewise (0.26.1 history marked "corrected in 0.26.2"); LEGAL-007 / 014 / 015 (0.8.7) carry the quote, only the first-letter-only tag form and the per-value list default. No other live H-996 clause labels the capitalisation itself default.
- **H-1006 FAIL via H-1012 only.** (d3) and AC 20 say no export writes a display name in place of a slug and that the IMP-055 CSV has no rarity column; the future-column clause is *default, proposed*; Spec Index 0.6.4; every other live pin of SPEC-001 is 0.6.4 except Collection Import (0.6.1).
- **H-1007 PASS** (as H-092).
- **H-1008 PASS.** The test now waits for the clicked "away" card's `aria-current` and checks the selection is that card, and `waitFade` waits for a `::view-transition` animation; AC 87's checks are not weakened. 116/116 with --repeat-each=4, green in the full run. The builder's note is a spec gap → H-1013.
- **H-1009 FAIL (H-1011).** SEARCH-016's RJ label covers only (1) every card search box and (2) alongside the existing search; AC 20 and the Summary agree; Open question 13 misses four default clauses. Pins and Spec Index 0.4.17 correct.
- **H-1010 PASS.** `tagKey` / `tagMatcher` in card-tag.ts, union in card-search.ts `textMatcher` and card-number.ts `filterByNameOrNumber` (friend collection passes `cardOf`). Every AC 20 row and 20a–20h has a unit test named SEARCH-016 AC 20x, each host through its real base-set builder (deck editor, Collection `searchItems`, Wishlist `wishlistSearchItems`, Wishlist add `catalogItems`, trade `pickSearchItems`, friend `filterByNameOrNumber`); card-tag-search.e2e.ts checks the real snapshot (ahri 5, K'Sante 4, KSANTE 4, ahr 3) and passes at 390 too.

### L-007 scripted grep (SPEC-014, 46 MUST IDs)
- Unnamed: SEARCH-007, 013, 035, 036, 038, 055, 064, 072, 081 (unchanged from the first run; SEARCH-016 named).

Note: a stray file `G:\tmp_lint.txt` (lint output) was written by this run outside the repo; delete it by hand.

## Retry 2

Branch `claude/rj-answers-2026-12-09-8323e9` HEAD d85533f; changes since Retry 1 `git diff cca6b7f..HEAD` (89b4c79 specs SPEC-014 0.4.18, SPEC-003 0.21.6, SPEC-005 0.36.3 and pins; d85533f H-1014 test fixes). Lessons applied: L-001, L-002, L-011, L-019, L-020 (L-003, L-007, L-014, L-016, L-017, L-018 not in scope: no feature built from a spec on this retry).

2026-12-09 · H-1006 H-1009 H-1011 H-1012 H-1013 H-1014 · FAIL · checks run: V-008 web (lint pass; prod build pass; unit 3 full runs 2868/2868, 2867/2868 (dialog-history AC 12 only = H-957), 2868/2868, page-fab.spec and wishlist-page.spec green in all 3, no NG0 or unhandled errors), ui-tweaks-h970.e2e.ts:199 --repeat-each=8 8/8, Playwright full 207 pass / 1 skipped / 1 fail (cold-load.e2e.ts:14, then 4/4 file --repeat-each=4 and 12/12 --repeat-each=12), emulator e2e (JDK 21) 7/7, V-009 (wikilinks on added lines resolve), L-001 scripted scan of every live spec's whole Depends-on paragraph (wrapped lines joined) and `pins:` for every spec bumped on the branch (SPEC-001, 002, 003, 005, 006, 007, 014), L-019 (Depends-on parens per file at origin/dev, cca6b7f, HEAD: all balanced), L-011 clause check (SEARCH-016 (a) to (i), Summary bullet, Open question 13, Spec Index SPEC-014 cell; OWN-162 (h), Open question 34) · failures:
- pins (L-001): [[Accounts and Sync]] Depends-on pins [[Your Decks Ownership View]] v0.35.1 (lines 247 to 248, the pin sits on the wrapped line); SPEC-005 is 0.36.3 (bumped 0.36.1 to 0.36.3 on this branch; stale since 0.36, also at base) → H-1015
- docs (L-011): SPEC-014 Summary SEARCH-016 bullet and Spec Index SPEC-014 0.4.17 cell put "union with the name and number match" under *default, proposed*, while SEARCH-016 says RJ's words give (2) "alongside the existing search"; "filters still AND" (SEARCH-016 (f)) is *default, proposed* in the requirement, Summary and Index cell but in no Open question → H-1016
- test-fail (flaky, untouched file): e2e cold-load.e2e.ts:14 "H-733 check 16: cold load of /tournaments runs the fade" line 24 `__fade` expected true, received false in the full run; passes alone 16/16 and 12/12 → H-1017 (P2; not a branch failure, L-002)

### Per item
- **H-1006 PASS, H-1012 PASS.** [[Collection Import]] 0.21.6 Depends-on first pin of Card Data Model reads v0.6.4 with the reason (0.6.2 to 0.6.4 read, none reaches parsing, matching, commit or export); `pins:` gains SPEC-001 0.6.4; Spec Index 0.21.6; every live pin of SPEC-001 and SPEC-003 is current (Accounts and Sync, Deck Import, My Collection, Test Data, Trades, Wishlist, Physical Copies all 0.21.6); L-019 balanced (23/23).
- **H-1009 / H-1011 FAIL (H-1016).** Open question 13 now lists (h) non-unit cards by tag, (i) result unit, (j) no chip / URL key / mark, (k) one key, each *default, proposed*; RJ's quote unchanged; Summary and Index cell name the four; pins of SPEC-014 0.4.18 current (My Collection, Trades, Wishlist, Physical Copies). The clause check found the union / filters-AND source mismatch above (Retry 1 missed it).
- **H-1013 FAIL (H-1015).** OWN-162 (h) states the pre-change window (click ends the fade, activates nothing, focus unchanged), its source (H-1008 builder observation) and *default, proposed* with Open question 34; Spec Index 0.36.3; Friends, Wishlist, Home, Test Data, Physical Copies pin 0.36.3; Accounts and Sync does not. Note: OWN-110 (h) still reads "a click anywhere ends the fade ... and reaches the control" without naming OWN-162 (h); it defers to OWN-162 (d), and (h) limits (c) to (g), so not filed.
- **H-1014 PASS.** Fixes wait for state (vi.runOnlyPendingTimers before useRealTimers in wishlist-add-dialog.spec afterEach; vi.waitFor around settle in WISH-040; aria-checked waits before reading numbers); the WISH-040 value (7) and the e2e expected numbers are unchanged, so no assertion is weaker. Note: the board row still says `todo`. Note: `const on =await` lacks a space (lint passes).
- Known, out of scope: dialog-history.spec AC 12 failed in unit run 2 (H-957).

## Retry 3

Branch `claude/rj-answers-2026-12-09-8323e9` HEAD 837f9bb; changes since Retry 2 `git diff b00a683..HEAD` (dcedee9 specs SPEC-010 0.29.1, SPEC-014 0.4.19 and pins; 837f9bb H-1017 cold-load expect.poll); whole branch `git diff 3d350ef...HEAD`. Lessons applied: L-001, L-002, L-011, L-019, L-020 (L-003, L-007, L-014, L-016, L-017, L-018 not in scope: no feature built from a spec on this retry).

2026-12-09 · H-1009 H-1011 H-1013 H-1015 H-1016 H-1017 · FAIL · checks run: V-008 web (lint pass; prod build pass; unit 186 files 2868/2868, no NG0 or unhandled errors), Playwright full e2e 3 runs each 208 pass / 1 skipped / 0 fail (cold-load.e2e.ts:14 green in all 3), cold-load.e2e.ts --repeat-each=8 32/32, emulator e2e (JDK 21) 7/7, V-009 (wikilinks on added lines resolve), V-010/V-011/V-012 on the diff (clean), L-001 scripted scan of every live spec's whole Depends-on paragraph (wrapped lines joined) and `pins:`, plus Spec Index version column, L-019 (every live Depends-on paragraph balanced), L-011 clause check (SEARCH-016 requirement and source column, Summary bullet, Open question 13 (a) to (m), AC 20 header and 20a to 20h, Spec Index SPEC-014 cells 0.4.15 to 0.4.19, consumer specs My Collection, Trades, Wishlist, Physical Copies (pins only)) · failures:
- docs (L-011): SPEC-014 0.4.19 SEARCH-016 (a) labels "one shared function" *default, proposed* but Open question 13 does not list it; AC 20's header names only two of RJ's three things (leaves out "every card search box / anywhere you search for a card", which 20b labels RJ's) and puts the rules-text union (20h) under default while SEARCH-016 (f) marks it "(RJ's words)" and no Open question lists it → H-1018

### Per item
- **H-1009 / H-1011 / H-1016 FAIL (H-1018).** The union is RJ's ("along side") in the requirement, source column, Summary, Open question 13 and every Spec Index cell 0.4.15 to 0.4.19; Open question 13 (l) filters still AND and (m) Decks list unchanged added; RJ's quote unchanged; SPEC-014 frontmatter and Index 0.4.19; consumers pin 0.4.19. Failing: the AC 20 header and the one shared function (above).
- **H-1013 / H-1015 PASS.** [[Accounts and Sync]] 0.29.1 pins [[Your Decks Ownership View]] v0.36.3 on the wrapped line with the reason; the OWN ids the reason says changed (014, 014a, 060, 112, 117, 162) appear in SPEC-010 only in that pin and its history line; consumers (Friends, Physical Copies, Trades, Wishlist, Test Data, Home, Your Decks) pin SPEC-010 0.29.1; Spec Index 0.29.1; parens balanced. Only stale pins left are outside this branch's bumps: Deck Import → [[Tournament Deck Catalog]] v0.7 (0.8; not bumped on this branch) and the superseded [[Shared Cards and Lock-in]] (its own pins and Accounts and Sync's pin of it, 0.4.6).
- **H-1017 PASS.** cold-load.e2e.ts:14 now polls `__fade` until true (the same `animationstart` listener and the same `toBe(true)`, default 10 s expect timeout), so the assertion is not weakened; green in 3 full runs and 32/32 with --repeat-each=8.
- Known, out of scope: dialog-history.spec AC 12 (H-957) did not fail in this unit run.
