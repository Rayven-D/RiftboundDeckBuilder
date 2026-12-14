---
tags: [loop, validation]
updated: 2026-12-09
archived: true
archived_on: 2026-12-13
---
# Validation H-991

2026-12-09 · H-991 · FAIL · lint, build, unit tests, scripted ID grep, real-data browser · 1 failure (traceability: friend-collection number match untested, row H-993)

## Checks run (worktree G:Projectsb-H-991, spec commit f524367 plus uncommitted code)
- Lint: pass. Build (npm run build): pass.
- Unit tests (ng test): first run 2717/2718, one failure in dialog-history.spec.ts (AC 12, closeOnBack), unrelated to this diff; rerun 2718/2718 in 173 files. No NG0 codes (L-002).
- card-number.spec.ts: SEARCH-015 AC 17 (12 titles), 17a, 17b, 17c, 17d (4), 17e each named.
- L-007 scripted grep of every SEARCH ID of SPEC-014 against *.spec.ts: no test names SEARCH-012, 013, 022, 024, 031, 032, 035, 036, 038, 055, 064, 080, 081. None is part of this change (older items); SEARCH-015 is named. Not filed (pre-existing).
- L-001/L-004 pins: SPEC-014 0.4.13 in the Spec Index, Current State and the pins of Wishlist and Physical Copies; Trades pins 0.4.13 (its 0.4.6 text is history). Pass.
- L-011: RJ clauses quoted exactly; zero-padding, /total, runes, tokens, union, result unit, Wishlist Any rule are marked default, proposed. Pass.
- L-016 real data, Playwright at 1440x900 on data/cards.json (Evelynn RAD-090/090a, RAD-091, OGN-001 seeded): Collection tiles by query: RAD-090 2, RAD-090a 1, rad 090a 1, rad090 2, " Rad - 090 A " 1, RAD-90 2, RAD-091 1, OGN-001 1, 090 0 (name search), ZZZ-090 0, RAD-999 0. Wishlist page (Any entry + two specific): RAD-090 1, RAD-090a 1, RAD-091 1, RAD-091a 0, OGN-001 1. Wishlist add dialog: RAD-090a and rad 090 give Evelynn, Consuming; SFD-T01 gives Mech; zzz-1 gives the no-match text. Deck editor: RAD-090 1 card, RAD-090a 1, SFD-T01 0 (token excluded), RAD-R01 1. Label and placeholder unchanged (Search by name). Console errors only blocked-Firebase ERR_FAILED.
- Hosts not run in a browser (need sign-in and a friend): trade pickers, friend collection. Trade pickers covered by a unit test (AC 17d); friend collection has no test (FAIL below).
- Search boxes: grep of type="search" and app-card-search: deck editor, Collection, Wishlist page, Wishlist add, trade picker, friend collection, styleguide preview. friend-decks searches deck names (not a card search). None missed.

## Failures
- traceability | SEARCH-015 (f) names the friend collection as a host, but no test covers its number match | expected a test named by SEARCH-015 | actual none. Row H-993 (builder).

## Notes
- AC 17e is tested only as emptyFilters having no number key; label and placeholder checked by me in the browser. H-992 (label) parked on purpose.
- The 17b test title says "see report"; harmless.

## Retry 1

2026-12-09 · H-991, H-993 · PASS · lint, build, unit tests, L-007 grep, friend-collection helper check

- Lint pass; build pass; ng test 2721/2721 in 173 files (twice), zero NG0 codes (L-002).
- friend-collection.ts now calls filterByNameOrNumber (shared/search/card-number.ts) with foldName, catalog set codes and the tile printing. Name search is identical to before (fold of trimmed query, includes on folded name; empty query keeps all).
- card-number.spec.ts: 3 new tests named SEARCH-015 AC 17d: friend collection (RAD-090 gives base and a; "rad 090a" only a; name and empty query kept). L-007 grep: AC 17 x13, 17a, 17b, 17c, 17d x7, 17e all named.
- Shared matchers (parseCardNumber, printingMatchesNumber) unchanged in behaviour; card-search.ts diff only wires them. No browser re-run needed.
- H-991 and H-993 marked done on the board.
