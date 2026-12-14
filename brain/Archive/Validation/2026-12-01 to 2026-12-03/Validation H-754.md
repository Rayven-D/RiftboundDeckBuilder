---
tags: [loop, validation]
item: H-754
date: 2026-12-01
verdict: PASS
archived: true
archived_on: 2026-12-13
---
# Validation H-754: SPEC-013 text behind TEST-026

Branch `loop/board-2026-12-01-1420`, uncommitted. Changed: [[Test Data]] 0.3.4, [[Spec Index]] (SPEC-013 and SPEC-016 rows), [[Wishlist]] (pin only). Docs-only item: no code, so V-008, V-010 to V-012 do not apply (SKIPPED, nothing under `web/` or `services/` changed).

**Verdict: PASS.**

## Checks run
| Check | Result |
|---|---|
| Accept: 6 writes (7 after a build change) everywhere | PASS: Summary quota bullet, TEST-026, TEST-051, AC 4, AC 10, writes/reads/deletes table (Load, Remove, Replace rows), headroom lines. Grep for "5 writes" / "five writes" finds only changelog and history text. [[API Contracts]] line 1179 already says 6 |
| Remove 8 reads | PASS: Summary, table, headroom "Reads", AC 10 agree (second device stays about 7, stated as not re-counted) |
| Quota arithmetic | PASS: 20,000 / 6 = 3,333, / 7 = 2,857 (Summary "2,850 to 3,300"); 5,000 / 14 = 357, / 12 = 416; 50,000 / 8 = 6,250 |
| Given/When/Then for TEST-026 / 027 | PASS: AC 28 (TEST-026 a, c, d, TEST-021), AC 29 (the three H-726 defaults), AC 30 (Remove with own placements), AC 31 (TEST-027) |
| AC 9 and AC 12 name the two test folders | PASS: "Generated Binder" and "Generated Box" (`f_test01`, `f_test02`) in both |
| Three H-726 defaults recorded, marked *default, proposed* | PASS: `copiesMigratedAt` kept (TEST-026 (b)), unlocked test deck (TEST-021), 100-folder skip (TEST-026 (b)); all in Open question 9 and the changelog |
| Remove and own placements | PASS: TEST-050 text, AC 30, Open question 9 (d); order and notice text match [[Physical Copies and Folders]] COPY-065 (folders, unlocked decks, locked decks; notice and "is no longer locked" lines) |
| L-001 version pins | PASS for 0.3.4: frontmatter `0.3.4` = Spec Index SPEC-013 row = Wishlist.md depends-on line 33 = Spec Index SPEC-016 row ("SPEC-013 0.3.4 (pin-only, H-754)"). No other live note pins SPEC-013 or Test Data below 0.3.4 except history lines (Accounts and Sync, My Collection, Your Decks changelogs "Test Data 0.2", Build notes, API Contracts v1.19, Wishlist changelog "0.3.2"): all history |
| Conflict check vs SPEC-015 COPY-090 | PASS: COPY-090 (migration only when no `copiesMigratedAt`; a pulled value never migrates again) agrees with "kept when set" |
| Conflict check vs COPY-065 / COPY-056 / COPY-016 / COPY-004 | PASS: repair after Remove, locked deck never short, 100-folder cap, no over-count all agree with TEST-026, TEST-021, TEST-050 |
| Numbers match [[Validation H-726]] | PASS: probe 375 = 172 + 187 + 10 + 6; Generated Open 55 of 66; 8 reads |
| L-003 AC to requirement | PASS: no AC and requirement text disagree; ACs 28 to 31 added for the two uncovered requirements |
| V-009 | PASS: new requirements keep MUST and IDs, ACs are Given/When/Then, sources and `as_of` unchanged, wikilinks used in the diff all resolve ([[Validation H-726]], [[Physical Copies and Folders]], [[Wishlist]], [[Accounts and Sync]], [[API Contracts]]) |

## Notes (not failures)
- Stale SPEC-015 pin, pre-existing from H-725: Spec Index SPEC-013 row and Test Data line 42 pin [[Physical Copies and Folders]] 0.1.3, the spec is 0.2 (SPEC-016 row too). 0.2 changed Card Inbox and Open questions, nothing TEST-026 cites. Not caused by H-754.
- Spec Index SPEC-013 row has a stray closing `**` after "Card Inbox." (the 0.3.4 edit unbalanced the bold). Cosmetic.
- AC 30 is "spec reading, not built or tested" and says so (Open question 9 (d)). Correctly not over-claimed.
- AC 31 depends on the Wishlist build (H-727) existing to be meaningful; the AC says so.
