---
tags: [loop, validation]
updated: 2026-12-09
archived: true
archived_on: 2026-12-13
---
# Validation H-1080 H-1067

Branch `loop/board-e-nomatch` (5c29b7f), base `loop/board-2026-12-09-2138`. Items: H-1080 (builder, [[Wishlist]] WISH-081 AC 32, [[Card Search and Filters]] SEARCH-052 AC 24), H-1067 (spec-writer, [[Wishlist]] 0.2.6 WISH-060).

2026-12-09 · H-1080 H-1067 · PASS (both Accepts met) · V-008, V-010, V-011, V-012, V-009, L-001, L-002, L-003, L-007, L-011, L-014, L-018, L-019, L-020, L-021, browser probe · rows: H-1068 spec-drift (AC 32b Given cannot be set), H-1069 spec-drift (Home AC 5 / OWN AC 68 chip text vs WISH-060 0.2.6), H-1070 test-fail pre-existing flake (WISH-042 / H-1050 (b) unit test, fails on base too)

## H-1080 (builder): PASS
- **V-008:** `npm run lint` all files pass; `npm run build` exit 0; unit run 1: 193 files, 3052 tests passed, no `NG0` codes, no unhandled errors (L-002). Unit run 2 and the flake reruns: see below.
- **E2E** `wishlist-no-match-h1080.e2e.ts` (E2E_PORT 4345): 2/2 pass (1440, 390): 32a, 32c, 32d with focus on the field, `q` gone, `rules=1` kept.
- **Validator probe (Playwright, 1440 and 390, L-021):** 32a by keyboard (Enter on Clear search): `document.activeElement` = `INPUT#search` at +100, 500, 1500, 3000 ms, 3 tiles, no `q`. 32b with Owned = Not owned: "No wishlist cards match these filters." + Clear all only; Enter on Clear all: 3 tiles, focus on `INPUT#search`. `/wishlist?q=zzzz&domainMode=fits`: text state (the page drops the mode from the URL). `/collection?q=zzzz&rules=1`: "No cards match “zzzz”." + Clear search only (the Rules text chip still shows above). Screenshots: 32a 1440 and 390 look right (centred message, one filled Clear search button).
- **AC 24 hosts (L-003):** a test titled "SPEC-014 AC 24 / SEARCH-052 (b), (c) (H-1080)" exists for the Collection page, deck editor, Collection add dialog, Wishlist Add cards dialog and trade picker, each for Include rules text, Fits with no domain and Has all with no keyword; the Wishlist page has AC 32a to 32d tests; the shared `hasNoMatchFilters` test covers Fits + Fury (filters state).
- **Builder note (a):** accepted. The Wishlist page cannot hold a Fits / Has all mode with no value from the URL (probe confirms), so the mode cases there are covered by the shared function's test; the page uses the same function.
- **Builder note (b):** accepted for H-1080, spec-drift filed. AC 32b's "Type filter that no entry has" cannot be set: the Type group lists only the entries' types and `/wishlist?type=Legend` (entries all Unit) shows all 3 tiles, no empty state, `type` dropped from the address (1440 and 390). Not owned is a real filter with no match and meets the intent. Row **H-1068** (spec-writer).
- **Builder note (c), flake (L-020):** it repeats, and it fails on the base too: pre-existing, row H-1070. See "Flake reruns".
- **L-007 scripted grep** (63 WISH MUST IDs, 48 SEARCH MUST IDs): WISH-081 and SEARCH-052 are named; AC 32, 32a to 32d and SPEC-014 AC 24 are named. Unnamed (untouched here, same list as [[Validation H-970 UI tweaks]] and [[Validation H-965]]): WISH-007, 010, 011, 016, 031, 053, 056, 073, 077, 090, 092, 093, 094; SEARCH-007, 013, 035, 038, 055, 064, 072, 081.
- **V-010, V-011, V-012:** no metagame terms in the added lines; no Firebase/AWS import outside the adapter folder; no `RGAPI-`; `.env` ignored.
- The Accept cites "[[Wishlist]] 0.2.6 WISH-081"; WISH-081 changed in 0.2.5 (0.2.6 is H-1067's chip text). Harmless.

## H-1067 (spec-writer): PASS
- WISH-060 has a "Narrow tiles" paragraph: under 12rem "Needed for " is hidden, the chip shows the icon plus the deck name (ellipsis) or "`<m>` decks", full text in the tooltip and the tile's accessible name; Summary bullet, **Open:** line and Open question 23 all carry *default, proposed* (L-011). Matches the build (`wishlist-tile.ts` container query, `.lead` clipped).
- **L-001 scripted scan** (Depends-on lines joined, `pins:`, prose "pinned at", Spec Index cells): every current SPEC-016 pin reads 0.2.6 (Friends and Visibility, Trades, Home Page, Your Decks Ownership View, Test Data, Spec Index row and the SPEC-013/014/017/018/019 cells). Older versions found are changelog history only.
- **L-019:** edited Depends-on lines balanced: Friends 18/18 (17/17 on base), Trades 19/19, Test Data 42/42, Your Decks l.83 32/32 (31/31); `pins:` lines have none.
- **Spec-writer's question (Home Page, Your Decks still say "Needed for 2 decks"):** it is a conflict for what shows. Probe on `/`: the band 5 example chip is 160 px wide at 1440 and 153 px at 390 (under 12rem = 192 px), so it reads "2 decks" on screen; `textContent` and `title` keep "Needed for 2 decks". Home AC 5 and OWN AC 68 state the full text as the chip's text; OWN's pin note mentions the narrow-tile reading but the AC is unchanged; Home has no note. [[Brief H-786 Home and Redesign]] band 5 row too. Row **H-1069** (spec-writer).

## Flake reruns (L-020)
- Unit suite run 2: 193 files, 3052 passed, no `NG0` codes.
- `ng test --include=src/app/pages/wishlist/wishlist-page.spec.ts`, branch: 3 of 6 runs fail "WISH-042 / H-1050 (b): Undo in the "Removed …" notice puts focus on the restored tile and selects it again" (l.380, `aside .hint` null); with `--filter=WISH-042`: 2 of 6 fail.
- Base `loop/board-2026-12-09-2138` (9d6637a) in a clean worktree with its own `npm ci`: whole file 0 of 6; `--filter=WISH-042` 4 of 8 fail, same test (l.310, l.315). So the flake is **pre-existing** (from H-1050 (b)), not caused by H-1080. Row **H-1070** (builder, `test-fail`).

## Housekeeping
- A stray file `G:\tmp_unused` (73 bytes, `npm run lint` output, written by a mistyped redirect in this run) could not be deleted by the validator (blocked by the safety check); safe to delete by hand.
