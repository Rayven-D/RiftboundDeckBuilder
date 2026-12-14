---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-757

2026-12-01 · H-757 · PASS · unit wishlist (3 files, 42 tests), full unit (137 files, 2084 tests, 0 NG0, no unhandled errors), lint, build, Playwright a11y probe (temp spec, removed) · failures: none

- Desktop sidebar (1440x600, tile selected): `aside` holds 0 `[aria-live]`; the page `#wish-count` is `role=status`, `aria-live=polite`, so a Want press is heard once. Dialog at 900 px still opens with its live Want value (1).
- Sidebar body: overflow auto, scrollHeight 1096 vs clientHeight 442; Tab x8 from the stepper moved scrollTop 11 -> 654, so it scrolls by keyboard; shadow cue present (background-image set).
- NOTE: the new unit test "sidebar body is the scroll region" only asserts focusable controls exist, not overflow; the browser probe covered the behaviour. The scroll cue is not pixel-checked.
- Lessons used: L-002 (no NG0), L-003 (no spec AC list on the row; the unit test is titled WISH-040).
