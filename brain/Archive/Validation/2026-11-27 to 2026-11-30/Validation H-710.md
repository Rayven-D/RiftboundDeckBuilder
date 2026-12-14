---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-710

2026-11-29 · H-710 · **PASS** · lint, build, `npm test` (113 files, 1,738 tests), e2e `card-search.e2e.ts` (2 of 2), traceability, V-010, V-011, brief A9 · failures: none

## Checks run
- `npm run lint`: all files pass. `npm run build`: complete, no errors. `npm test -- --watch=false`: 113 files, 1,738 tests passed.
- `E2E_PORT=4391 npm run e2e -- e2e/card-search.e2e.ts`: 2 passed (desktop 1440 menu applies at once, chips, Clear all; phone 390 sheet applies on Show, Back keeps the query). Screenshots read: the desktop Type menu sits over the grid with a count per option and a checked Unit; the 390 sheet has toggle chips, Show 111 cards, Clear all; the page behind shows the Filters button with a "1" badge and the chip row. No overflow.
- SPEC-014 ACs 1 to 14 (with 3a) and SPEC-007 AC 45 each have a test named by ID in `web/src/app/shared/search/card-search.spec.ts` or `web/src/app/pages/collection/collection-search.spec.ts`. AC 14 is tested on the model (`catalogItems`, editor host); the editor itself is H-711.
- Traceability (V-005 is `planned` and SPEC-014 is `draft`, so informational): 34 of 41 SEARCH MUST rows carry an ID in a test name or body. Not named in any test: SEARCH-001 (structural), 013 (no ranking, follows from the sort), 035 and 036 (absence of Location and tag groups, partly covered by the AC 9 "no Owned and no Location group" test), 054 (text labels), 055 (44 px, one live region; built in scss and html, checked by reading), 081 (no pagination, existing Collection scroll).
- V-010: no metagame terms in `shared/search` or the Collection page. V-011: no Firebase imports in `shared/search`.
- Brief A9 (11 points): 1 to 8 covered by tests and the e2e; 9 (`/` focuses the field, handler at `collection-page.ts:678`) and 10 to 11 (one live region in the bar, `min-height: 44px`, forced-colors blocks present) checked in code only, not in a browser (not run: Escape focus return, reduced motion, dark contrast).

## Builder departures
- AC 13 key `cost=` read as Energy and written as `energy=`: SEARCH-070 lists `cost`, `energy` and `power` together, so the spec contradicts itself. Reasonable. The URL the build writes is not literally AC 13's string (`energy=2,7plus`), so AC 13's literal URL needs the spec fix (already open as the SEARCH-070 vs AC 13 gap). Not a build failure.
- Count line stays in the page header: matches COLL-111 (e) and COLL-010; the brief's A7 puts it under the chips. No spec conflict.
- Phone sheet: all options as toggle chips: SEARCH-053 and the brief allow it; no spec conflict. Recorded in [[Collection Components]].
- Filters in `query.filters`, `StoredViewState` still version 2: COLL-111 (g) leaves the bump to the builder; older records load as no filters. Reasonable. Recorded in [[API Contracts]] 1.43.
- Unresolved cards hidden while any filter is on: COLL-111 (b) says unassigned entries are Unknown for printing-level filters, so an "Unknown" selection could in principle match them. Minor; the builder's comment says they have no card data. Follow-up only.
- Desktop Keywords filter field reachable by pointer only (mat-menu limit): noted in [[Collection Components]]; hidden on real data until H-020. Follow-up.

## Follow-ups (not failures)
- AC 13 literal URL vs SEARCH-070 (`cost` vs `energy`), already tracked.
- `/styleguide` preview of the bar with every group populated is missing.
- Keyboard-only and reduced-motion passes in a real browser are still open.
- `web/public/import/riot.txt` is untracked and unrelated to this item (known, H-056).
