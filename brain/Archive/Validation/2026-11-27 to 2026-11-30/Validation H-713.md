---
archived: true
archived_on: 2026-12-13
---
# Validation H-713

2026-11-29 · H-713 · PASS · lint, build, full npm test (113 files, 1740 tests), spec string check, excluded-only check, link check · no failures

- Strings match OWN-126 / AC 51: heading "N owned but not available", rows "<deck> · holds <h>", "N excluded from decks".
- Excluded-only case shows just the excluded line with no heading; consistent with OWN-126 (hidden only when u = 0 and e = 0).
- Rows link to /decks/<id> with lock icon; unlocked decks are filtered out and stay under "Other decks using this card".
- Tests named H-713 SPEC-005 AC 51 in detail-view.spec.ts cover the pure view function.
- Not run: browser. Template wiring (deck-card-content.ts) has no component test.
- Follow-up (non-blocking): v0.23 OWN-126 also wants a lock icon only on locked rows and folder rows; both are H-722/SPEC-015 scope.
