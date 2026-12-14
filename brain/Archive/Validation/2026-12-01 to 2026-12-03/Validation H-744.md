---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-744

2026-12-01 · H-744 · PASS · lint (clean), unit 137 files / 2082 tests green with 0 NG0/unhandled lines (L-002), prod build ok, e2e card-search 3/3 (incl. the new H-744 preview, dark + reduced-motion test) · failures: none

- (1) Keywords "Filter keywords" focus on open, ArrowDown/Up to rows, Escape: spec + e2e pass.
- (2) `/styleguide` preview: `search-preview.spec.ts` pass.
- (3) Comma round trip: `card-search.spec.ts` and `collection-search.spec.ts` H-744 tests pass; API Contracts updated.
- (4) Unknown vs unresolved: recorded as kept (default, proposed) in [[Collection Components]], with a test.
- (5) Keyboard + reduced-motion pass: e2e pass; forced-colors and screen reader stated as not covered.
- L-001 / L-004: no spec version bumped, n/a. L-003: no spec AC list on the row.
