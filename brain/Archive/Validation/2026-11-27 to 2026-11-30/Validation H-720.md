---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-720

2026-11-30 · H-720 · PASS (with two spec follow-ups) · lint, build, npm test (120 files, 1837 tests), traceability, data honesty, check:decklists, browser look (390 and 1440)

## Checks
- V-008: `npm run lint` clean; `npm run build` ok; `npm test -- --watch=false` 120 files / 1837 tests green (Standard legality tests included).
- Data honesty (V-009): the 2v2 list in `data/banlist.json` is 1 Legend, 6 + 8 cards, 5 + 2 battlefields, the same names as [[Format Catalog]] fact 6 and [[Ban List]] (1 / 14 / 7). Names were not changed in H-720; the diff only adds `coveredFrom: 2026-11-23`, `datesArePlaceholder: true` on the snapshot wave, and notes. List `status` stays `unverified`. `data/formats.json` schema 3 adds a `2v2` entry (Standard deck rules, `setsSameAs: standard`, no `sideboardStatus`, F06 shelved). Nothing invented.
- AC 34 vs LEGAL-T01: contradiction is real. [[Deck Legality]] AC 34 (line 519) says a Legend-less deck B gives T02 `not_evaluated` and "the verdict is `incomplete`". LEGAL-T01 (line 196) evaluates both decks alone first and takes the verdict by LEGAL-R04 over all their rules; a deck with no Legend fails LEGAL-001 (line 110) alone, so the verdict is `illegal`. The build follows T01/R04. `legality.spec.ts` lines 567-571 document it (comment plus `expect(noLegend.verdict).toBe('illegal')`). Spec follow-up, not a build failure.
- check:decklists: `git diff dev --stat -- services data/cards.json` is empty. The script reads `data/cards.json` (the synthetic fixture) against `brain/01-Research/Decklists/*.md`; V-003's own note says the fixture is expected to fail. Run: 8 decklists, 233 unresolved names. Pre-existing, unrelated to H-720.
- Traceability (V-005, scoped to H-720 IDs, tests named by ID): SPEC-002 ACs 22 (named "AC 22 LEGAL-B11"), 29, 30, 31, 32, 33, 34, 35, 36, 37 each have a test; SPEC-006 (Deck Import) AC 51 (editor + editor-legality specs); SPEC-005 ACs 65, 66, 67 (deck-detail + format-legality specs); LEGAL-F01 to F08, T01, T03, T04 and OWN-149/150/151, DECK-075/118 appear in test names. LEGAL-F07 and LEGAL-T02 have no test named by that exact ID (F07 is covered by AC 37 test, T02 by the "LEGAL-T01…T04" AC 34 test). SPEC-006 AC 61 (Imports start in Standard) is covered by the test named "DECK-075 ... format standard" in `deck-import.spec.ts:663`, but no test name contains "AC 61" and the "stored before v0.22 reads as standard" half has no named test (minor).
- Browser (Playwright, own port 4399, server stopped, generated Large test data): Deck detail at 390 and 1440 shows "Format: Standard" outside the h1, "Rule check" link, chip "2v2: not checked" as a button; the chip opens "Rule check: 2v2" with its reasons. Editor shows the format, "Main Deck · 40 / 40", chip. No console errors. Generated cards have no domain data, so the verdict is "Not fully checked", not legal (correct).
- Builder choices: none breaks a spec requirement. "40 / 40" counting the Chosen Champion matches LEGAL-002/003 (Main deck = Chosen Champion + main). 

## Failures
None.

## Follow-ups
- spec-writer: reconcile AC 34 (Legend-less deck B: `incomplete`) with LEGAL-T01/R04 (`illegal`).
- spec-writer/builder: name a test "SPEC-006 AC 61" including a deck stored before v0.22 reading as `standard`.
- Tidy: untracked `web/public/import/riot.txt` (Riot verification file from 2026-11-23) is not part of H-720; confirm it is meant to be committed.
