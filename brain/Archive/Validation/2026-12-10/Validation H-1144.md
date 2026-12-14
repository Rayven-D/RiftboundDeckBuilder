---
archived: true
archived_on: 2026-12-13
---
# Validation H-1144

2026-12-10 · H-1144 · PASS · lint (clean), build (ok), unit bulk-tags.spec.ts + collection-page.spec.ts (2 files, 105 tests pass, 0 NG0/unhandled), e2e bulk-tags.e2e.ts + tag-editor.e2e.ts (10 of 10 pass, 1440 and 390) · failures: none

- Strings checked against COLL-027 (d), (e), (f), (g), (i) and ACs 84 to 87: exact match (title, line, primary, pick line, errors, confirmations, notices, Undo 6 s).
- L-003 / L-007: tests name COLL-027 and ACs 84, 85, 86, 87; COLL-118 (e), COLL-126 (c), COLL-127 (d) covered by existing and new titles.
- L-021: e2e asserts `toBeFocused` on Tags… after the write, after Escape, and on Cancel in the confirmation (1440). Not probed at 390 (sheet shape only).
- H-1150 points: (1) mixed already-had/at-20 wording, (3) Undo of Remove skipping a target at 20, (4) visible reason under the field are gaps the spec does not state; (2) distinct-card k' follows COLL-127 (d)'s k. None contradicts the spec.
- Side change (Move to… padding 16 px, phones only, scoped to `.move-to` in the bar): harmless; 44 px height kept, e2e at 390 shows one row and no cut label.
- No shared-engine change, so the full unit suite was not run. No screenshot taken at 390 (e2e assertions only). No H-1106 PNGs regenerated.
