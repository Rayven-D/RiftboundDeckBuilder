---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-760

2026-12-01 · H-760 · PASS · checks: V-009 (spec hygiene, wikilinks: no new links added), OWN-129 and AC 54 text against code (deck-stats-compact.ts/.html/.scss, deck-detail.html/.scss/.ts, deck-detail.spec.ts), RJ-words check, version pin grep (L-001), pin lag scan (L-004), AC test mapping (L-003) · failures: none

Verified in code: heading "Deck stats", Expand button (icon + text, 44 px under 40rem), summary line via `statsSummary` ("13 cards · Average might 2.2", cards only when no might), mini energy chart only when a counted card has energy, 1 px zero level, hidden charts with one sentence each ("Energy: ...", "Domains: ..."), one-row domain bar with OWN-136 fills, dialog "Deck stats" with Close, width 52rem and max `100vw - 2rem`, live signal, autoFocus dialog, focus restored by MatDialog default, header-body flex-wrap with stats right of info, card before the section bar (test). RJ's quoted words appear only in the row and are labelled; the rest is tagged default, proposed. DECK-145 / SPEC-006 not in the diff. SPEC-005 0.27 consistent: front matter, Spec Index, Physical Copies pin, Current line, board row.

Notes:
- L-004 lag (pre-existing, not from this diff): SPEC-005 pins are older in Wishlist (0.25.1), Test Data (0.25.1), Shared Cards (0.23), API Contracts (0.26), Decks Components (0.23), Brief H-706 (0.25.1). No row filed.
- The Current line says "the SPEC-015 pin of this spec moves to 0.27"; it means SPEC-015's pin of SPEC-005. Wording is ambiguous, harmless.
- OWN-129 (c) "Escape closes, focus returns to Expand" relies on MatDialog defaults (no explicit restoreFocus); not checked by an app test here (spec-only item).
