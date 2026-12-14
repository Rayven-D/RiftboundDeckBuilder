---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-751

2026-12-01 · H-751 · PASS · doc validation (no code changed): AC 4 vs COPY-021 and COLL-117 read, COLL-109 (b)/(c) and AC 40 vs built string (`DECKS_UNREADABLE` in `web/src/app/shared/collection/collection-view.ts:469`, asserted in `collection-page.spec.ts:465,470`), version bumps vs frontmatter, Spec Index rows (SPEC-007 0.21.2, SPEC-015 0.2.1), API Contracts pins (lines 302, 365), wikilinks (Collection Components, Brief H-707 Collection Folders, Validation H-723 all resolve), lessons L-001, L-003, L-004 · failures: none

Notes (not failures):
- SPEC-007 AC 34 and AC 35 (My Collection.md lines 724, 725) still describe the superseded COLL-106 "Locked in" / "Could fit in" sections. AC 50 covers COLL-117, so they contradict COLL-117 but predate H-751 and are outside its Accept.
- Other specs still pin older versions (L-004): Test Data, Wishlist, Your Decks Ownership View, Brief H-707 cite SPEC-015 0.1.3 and SPEC-007 0.21. Lag only, no conflict with this text-only change.
- COLL-109 (c) says the page also shows the unreadable-decks text as a notice; the spec test at `collection-page.spec.ts:465` confirms this.
