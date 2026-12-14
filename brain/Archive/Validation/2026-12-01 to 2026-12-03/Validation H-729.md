---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-729

Branch `loop/board-2026-12-01-0906` (uncommitted working tree). Item: Deck detail "Add missing to wishlist" ([[Your Decks Ownership View]] OWN-152; [[Wishlist]] WISH-050…056; [[Brief H-708 Wishlist]] §5, §10 item 9).

2026-12-01 · H-729 · FAIL · Accept (ACs 68, 69), V-008, V-009, V-010, V-011, V-012, L-001…L-003, WISH-050…056, Brief §5 / §10.9 · 1 failure ([[Handoff Board]] H-758)

## Checks
- `npm run lint`: pass. `npm run build`: pass.
- `npx ng test --watch=false`: 133 files, 2021 tests passed. No `NG0` or "Unhandled" in the output (L-002).
- `npx playwright test wishlist deck-detail-section-bar`: 10 / 10 passed. No server left listening.
- ACs 68, 69: each has tests that name it, and they pass (L-003). The "Needed for" chip is checked in the browser test.
- Brief §5 / §10.9: 1440, 1024, 768, 390, 320 pass in the browser test (order, 44 px, no horizontal scroll). Screenshots at 1440, 1024 and 320 viewed (light theme): the buttons stack right-aligned. Dark theme was not viewed.
- V-010: no metagame terms in added lines. V-011: no SDK import outside the adapters. V-012: no `RGAPI-` in tracked files or `web/dist`; `.env` ignored.
- V-009: only [[API Contracts]] changed. L-001: no spec version changed.
- Temporary probe spec (deleted afterwards): a fast double press adds once (pass); read-only contribution (fail, below).

## Failure
- **WISH-052 (never twice), WISH-043.** Input: read-only (newer) deck R misses 1 Lightning Rush, deck K misses 2, none free, empty wishlist; press Add to wishlist on R, on K, on R. Expected: third press shows "Your wishlist already has every missing card from …", Want 3. Actual: after K, `fromDecks` is `{K: 2}` (R dropped, Want 3); the third press shows "Added 1 copy of 1 card to your wishlist.", Want 4. Cause: only the pressed read-only deck is added to the deck list, so `dropGoneDecks` treats other read-only decks as deleted. `setWant`, `setPrinting` and `applyImport` use the same list (read in code, not run). Routed: H-758 (builder).

## Notes
- The card-data reason (WISH-055) looks unreachable on Deck detail: without a catalog, ownership is unavailable and the button is hidden (OWN-152 (d)). Not tested.
- The accessible name "Add missing cards to wishlist" does not contain the visible text "Add to wishlist" (WCAG 2.5.3 Label in Name). The build follows OWN-152 (a) and the brief; changing it is a spec decision.
- The button is hidden in guest mode (recorded in [[API Contracts]]).

## Retry 1
2026-12-01 · H-729 + H-758 · PASS · Accept (SPEC-005 ACs 68, 69; H-758 repro), V-008, V-010, V-011, V-012, L-002, L-003 · no failures

- `npm run lint` and `npm run build`: pass. `npx ng test --watch=false`: 133 files, 2022 tests passed; no `NG0` or "Unhandled" in the output. `npx playwright test wishlist deck-detail-section-bar`: 10 / 10; no server left listening.
- H-758: the test 'H-758 / WISH-052 / WISH-043' passes (third press adds nothing, Want stays 3; the read-only key survives the stepper, a Printing change and an import).
- The builder's test changes the Printing on a single entry, which doesn't reach the key-dropping merge path. A temporary probe (deleted afterwards) merged two entries: the read-only key stayed and a new press said "already has". Pass.
- V-010, V-011, V-012 searches: no hits.
- H-758 marked `done`. H-729 status left to the coordinator.
- Note: when `want` goes down, `capFromDecks` gets only the readable Decks list, so a read-only deck's contribution is lowered first, whatever its last update (WISH-043 says least recently updated first). From code reading, not run. No row filed.
