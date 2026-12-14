---
archived: true
archived_on: 2026-12-13
---
# Validation H-798

2026-12-02 · H-798 · PASS · lint (clean), build prod (ok), unit 145 files / 2158 tests (0 NG0), e2e skeleton-scroll 5/5, list-scroll-back 4/4, card-sheet 17/17, collection-places 3/3, collection-scroll 2/2 (31/31) · failures: none

- Mutation check: with the `[style.min-height.px]` line removed, the three /collection skeleton-scroll tests fail (minY 219 vs 311 at 1440; same shape at 375). Fix restored.
- Lessons: L-002 applied (no NG0 in unit output). L-001/3/4/6/7 out of scope (no spec change, no spec AC list, no dialog).
- Empty search: rows() is 0, so min-height is 0 (the old CSS floor was 1px). Few cards: min-height equals rows x rowHeight, the same height the virtual viewport's spacer reaches, so no extra blank height by construction. Not measured in a browser.
- Flake seen once: a unit run right after the build failed one timing assertion ("expected 161.8 to be less than 150"); the rerun passed 2158/2158.
