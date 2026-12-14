---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-965

2026-12-09 · H-965 · FAIL · lint (pass), build (pass), unit tests (2696 pass on rerun; first run had one unrelated flaky failure in shared/dialog-history.spec.ts "H-699 closeOnBack AC 12", passed on rerun, L-002), no NG0 codes, L-001/L-003/L-004/L-007/L-011/L-014 spec checks, real-browser probe of Collection (1440 and 390, light and dark, real snapshot data, ng serve on 4965, stopped after) · failures: H-966 (runtime), H-967 (traceability), H-968 (docs)

- Runtime: swatches are 10x10, circular, `aria-hidden`, gap 4px, vertically centred on the label; colours equal the `--chart-*` tokens in both themes; chips show one swatch each, accessible names unchanged ("Remove filter: fury"). No console errors from the app (the only errors were requests to blocked Firebase hosts).
- FAIL: phone Filters sheet draws a hollow 1 px ring on No domain and Unknown (H-966).
- FAIL: SEARCH-054 has no test title; AC 16e untested (H-967).
- FAIL: Design Direction names `--color-surface` for the desktop menu panel; the real container is `--color-surface-dialog` (H-968). Contrast numbers recomputed: all match the table; all >= 3:1 on either surface.
- Pins: SPEC-014 0.4.12 in Spec Index, Current State, SPEC-015, SPEC-016, SPEC-019 Depends-on (L-001 ok). Row/next_id ok.
- Not checked in a browser: deck editor, Wishlist, trade pickers (same shared component, covered by the unit tests only).
- Other unnamed MUST IDs of SPEC-014 (SEARCH-007, 013, 035, 036, 038, 055, 064, 072, 081) are untouched by this item.

## Retry 1

2026-12-09 · H-965, H-966, H-967, H-968 · PASS · lint (pass), build (pass), unit tests (172 files, 2698 pass, 0 NG0 or unhandled errors), real-browser probe on ng serve 4965 (stopped after) with a real-snapshot collection of 1108 cards: phone Filters sheet at 390x844 light and dark, desktop Domain menu and chips at 1440x900 light and dark · failures: none

- H-966: No domain and Unknown sheet swatches have class `swatch` only, transparent background, box-shadow none (light and dark); the six coloured ones carry `has-color` and the 1 px ring. Desktop menu: No domain and Unknown have no fill, no ring. L-017 satisfied.
- H-967: tests name SEARCH-054 and AC 16e (card-search.spec.ts line 635), pass.
- H-968: Design Direction relabelled (desktop panel = --color-surface-dialog).
- Chips: body and calm chips show one aria-hidden swatch each, colours match the tokens.
- Still not browser-checked: deck editor, Wishlist, trade pickers (shared component; unit tests only).
