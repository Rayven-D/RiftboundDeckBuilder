---
tags: [loop, validation]
items: [H-1120, H-1121]
date: 2026-12-10
archived: true
archived_on: 2026-12-13
---
# Validation H-1120 H-1121

Branch `loop/board-2026-12-10-0046`, uncommitted working tree. Lessons applied: L-001, L-011, L-019 (others out of scope: spec text only).

2026-12-10 · H-1120 H-1121 · PASS · checks run: L-001 scripted scan of every live spec's joined Depends-on and `pins:` plus prose and Spec Index cells for SPEC-003 0.23 and SPEC-007 0.32.1 (no stale live pin); L-019 paren count on every edited Depends-on / `pins:` line (all balanced); L-011 on [[My Collection]] 0.32.1; V-009 wikilinks on changed specs (0 broken) · failures: none

- **H-1120 PASS.** [[Test Data]], [[Physical Copies and Folders]], [[Trades]] and [[Wishlist]] pin SPEC-003 0.23 with a pin-only note (IMP-064 (e), IMP-055 rule 4, AC 64); the scan finds no other SPEC-003 pin; parentheses balanced.
- **H-1121 PASS.** COLL-124 (a), (c) and AC 57 now agree: an empty Collection loads the card snapshot for the line (as built, H-946), "no new request" dropped. It is labelled *default, proposed*, not RJ's words, in the 0.32.1 Summary bullet, COLL-124, AC 57, Open question 22a and the [[Spec Index]] cell (L-011 both directions). [[Test Data]] TEST-024 / TEST-061 need no change (generated catalog adds no load); no builder row needed because the code is as built.
