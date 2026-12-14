---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1081 and the RJ-decision spec commit

2026-12-10 · H-1081 (+ 168d9a4 specs) · PASS · lint, unit (6 touched files, 203 tests, no NG0), Playwright probes at 390 and 1440 (port 4347, temp file removed), L-001 scripted pin scan, over-claim check, call-site audit · failures: none blocking; 1 stale doc line (H-1111).

- Page-bound call sites match the row's list (Deck detail wishlist blocked/unavailable/nothing-to-add and locked Edit; editor ignored-tag and locked save; history locked restore (two sites); lock-actions "Can't lock"; Wishlist Add cards blocked). Unmarked, correctly: deck-editor `/edit` locked redirect (DECK-123), copies, trade, collection and fill-notices partial-undo notices, Delete deck Undo.
- Probes: locked `/decks/:id/edit` lands on Deck detail, lock notice shows and stays (also after navigating on, by design); Delete deck shows "Deck deleted" with Undo on `/decks`; after the nothing-to-add notice closes on the Wishlist link, focus stays on the link (L-021). Non-page-bound survives: unit "a notice that is not page-bound stays after a path change". Builder's e2e covers nothing-to-add at both widths.
- Unit names AC 114 / SYNC-087 (L-003, L-007: SYNC-087 is the only changed MUST).
- L-001: SPEC-010 0.30.0 and SPEC-016 0.2.10 pinned in every live Depends-on; no stale pin or prose pin. Spec Index cells match.
- RJ words quoted exactly; no extra attribution. Waiting on RJ no longer lists the three.
- NOTE: Wishlist Open question 24 decided "as built", fine; `brain/04-UI/UI Index.md` line 44 stale (H-1111).

## Retry 1

2026-12-10 · H-1111 · PASS (orchestrator command check) · UI Index line 44 now says decided by RJ 2026-12-09, SPEC-010 0.30.0 SYNC-087, AC 114, built in H-1081; no "Open question 26 for RJ" left (grep).
