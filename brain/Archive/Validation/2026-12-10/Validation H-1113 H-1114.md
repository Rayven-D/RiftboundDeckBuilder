---
tags: [loop, validation]
updated: 2026-12-10
archived: true
archived_on: 2026-12-13
---
# Validation H-1113 H-1114

2026-12-10 · H-1113, H-1114 · PASS · unit run (3081 passed, 0 NG0/ERROR lines), dialog-history spec x3 isolated and dialog-reopen + deck-history e2e x3 (all pass, L-020), real-snapshot browser probe (L-016), L-001 pin scan, L-019 paren balance, L-007/L-003 test-title grep, L-011 RJ-words check · failures: none

## Real data (key risk)
- `data/cards.json` (the snapshot the app bundles, `catalogFromSnapshot` passes printings through) carries `recordTypes` on all 1415 printings: Base 1124, Alt Art 126, Overnumber 107, Overnumber+Signature 36, Signature+Overnumber 9, Special Alt 11, Ultimate 1, Ultimate+Overnumber 1.
- Playwright (Chromium, dev server E2E_PORT 4349, Firebase blocked, real catalog, seeded through the app's own Load test data code, temp spec deleted afterwards) on /collection at 1440 and 390, dark and light. Chips: VEN-SP1/006 SP; OGN-299*/298 SIG (not ON); UNL-238/219 ULT; RAD-184/167 ULT (not ON); OGN-299/298 ON; OGN-007a/298 AA (also RAD-R01a, UNL-147a, OGN-039a). Same at both widths.
- Contrast (white text on fill): SP 5.18 both themes, ULT 6.04 both, SIG 5.70 dark / 7.10 light, AA 5.17 / 6.70, ON 5.02 / 7.13. All >= 4.5. Chips 27 to 34 x 18 px. Wishlist and Deck detail not probed in a browser; covered by unit specs (WISH-005 / AC 32, OWN-164 / AC 93) only.

## Docs
- Pins: SPEC-007 0.32, SPEC-016 0.2.11, SPEC-005 0.38.3 current in Spec Index, Friends, Physical Copies, Trades, Wishlist and the `pins:` line (scripted, nested parens stripped). No stale current pin. Parens balanced on edited Depends-on lines.
- RJ's words are quoted verbatim in the three specs; SIG over ULT order, colours, AA position, kind fallback are marked default, proposed (Open question 21 (j)).
- AC 83 (SPEC-007) has tests whose titles name COLL-135 (k) / AC 83, WISH-005 / AC 32, OWN-164 / AC 93.

## Notes
- Builder choices OK: deck editor results show no chip (COLL-135 (d)); recordTypes with no chip type gives ON only for kind overnumbered.
- dialog-history "flaky" did not reproduce (5/5 x3 isolated; e2e x3 green).
