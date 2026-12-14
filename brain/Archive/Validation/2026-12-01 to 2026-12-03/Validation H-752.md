---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-752

2026-12-01 · H-752 · PASS · lint (clean), build (ok), unit 137 files / 2082 tests green with 0 NG0 (L-002), e2e collection-places 3/3 (incl. new "H-752 phone 390"), contrast recomputed independently, scss read (`.row-move` and `.locked` min-height 44px, card-dialog.scss) · failures: none
- Contrast (muted text, rail count uses `--color-text-muted`, 12px): light #56606b on #f4f6f8 5.91, on #e9edf1 5.44; dark #9aa3ad on #1b1f24 6.48, on #2d343c 4.93. All >= 4.5. Matches builder's numbers.
- Kept-decision recorded in [[Collection Components]] "H-752 places polish". L-001/L-003/L-004/L-005 not in scope (no spec change, no AC list, no web source).
- Note: the e2e asserts only the height; it does not assert `.locked` is present in the seed (count > 0 across both selectors).
