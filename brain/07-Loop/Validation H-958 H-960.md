---
tags: [loop, validation]
items: [H-958, H-960]
date: 2026-12-09
---
# Validation H-958 H-960

Branch `loop/H-958-import-autofill` against `origin/dev`. Items: [[Physical Copies and Folders]] 0.4 (COPY-067), [[Collection Import]] 0.21 (IMP-081), [[Wishlist]] 0.1.16, [[Your Decks Ownership View]] 0.35.2; brief [[Brief H-959 Import Fill Step]].

2026-12-09 · H-958 · FAIL · L-001, L-003, L-004, L-011, L-014, V-009 · ACs 26/29/30 contradict the example data (H-961); SPEC-003 and SPEC-006 Depends-on still pin SPEC-015 v0.3 (H-962); IMP-081 / COPY-067 source labels disagree with Open questions (H-963)
2026-12-09 · H-960 · PASS · V-008 (test 175 files / 2728 tests, lint, build), V-010, V-011, V-012, L-002, L-003, L-007 · none

| Check | Result | Detail |
|---|---|---|
| V-008 unit | PASS | `npm test -- --watch=false`: 175 files, 2728 tests passed, exit 0. |
| L-002 | PASS | No `NG0` code, no unhandled error in the run output (only jsdom `scrollTo` not-implemented lines). |
| V-008 lint / build | PASS | `npm run lint` all files pass; `npm run build` complete, exit 0. |
| V-010 / V-011 / V-012 | PASS | Added web lines: no metagame terms, no Firebase import, no `RGAPI-`. |
| L-003 ACs | PASS | Test titles name SPEC-015 ACs 24 to 33 (`core/copies/import-fill.spec.ts`, `core/import/collection-import-fill.spec.ts`), AC 17 (`shared/deck/fill-notices.spec.ts`), SPEC-003 ACs 51 (Add line, `collection-import-places.spec.ts`) and 52 to 57, SPEC-016 AC 21. `planImportFill` has a test per rule: createdAt then id, take only (e), locked and read-only (h, AC 28), excluded and not-for-decks (AC 27), added cards only (AC 30, (a)), deterministic and pure (j). |
| L-007 | PASS for this item | Scripted grep of every `\| ID \| MUST` row against `it(`/`test(`/`describe(` titles. Every new or changed ID is named: COPY-030, 060, 064, 067, 080, 105; IMP-049, 073, 081; WISH-072. Unnamed, all older and untouched here: SPEC-015 COPY-005, 006, 008, 012, 014, 025, 037, 038, 039, 043, 044, 050, 054, 092, 094, 095, 096, 101, 103, 106; SPEC-003 IMP-001 to 006, 008, 010, 013, 017, 018, 021, 022, 024, 031 to 037, 036a, 039 to 043, 045, 054, 058, 059, 063, 070, 076 to 080; SPEC-016 WISH-007, 010, 011, 016, 031, 050, 053, 056, 073, 077, 085, 090, 092 to 094. |
| L-001 Spec Index | PASS | Index reads SPEC-003 0.21, SPEC-005 0.35.2, SPEC-015 0.4, SPEC-016 0.1.16. |
| L-001 Depends-on pins | **FAIL** | Grep of every live spec's `**Depends on:**` line: [[Collection Import]] 0.21 pins `[[Physical Copies and Folders]] v0.3` (its own frontmatter `pins:` says 0.4, and IMP-081 cites COPY-067); [[Deck Import]] 0.27 pins it at v0.3 too (the H-958 change moved only its SPEC-003 pin). Everything else reads 0.4 / 0.21 / 0.1.16 / 0.35.2. Row H-962. |
| L-004 | PASS | SPEC-015's other pins (SPEC-001 0.6.1, SPEC-006 0.27, SPEC-007 0.24.1, SPEC-010 0.28.3, SPEC-014 0.4.11) and SPEC-003's SPEC-001 0.6.1 match the Index. |
| L-011 labels | **FAIL** | IMP-081's source marks only "title, explanation, button texts, row format, (e) and (i)" as *default, proposed*; the SPEC-003 Open questions H-958 block calls the deck sentence (f), the Undo (g) default too, and (d) one write set (COPY-105) and (h) wishlist (WISH-072) are *default, proposed* in the specs they come from. COPY-067's source does not mark (a)'s "quantity rose" rule default while Open question 22 does. SPEC-015's Open-questions header says "everything below is *default, proposed*" but item 24 is RJ's words. Row H-963. |
| L-014 | n/a | No "Impacts on other notes" list in SPEC-015, SPEC-003 or SPEC-016. |
| Testable ACs (H-958 Accept) | **FAIL** | Example data for ACs 24 to 33: Jinx Aggro, Kennen Tempo, Rakan Midrange all present and each needing 2 Ion Arc "unless an AC says otherwise". AC 26 (Kennen holds 0, import 1 + 1 in Main binder), AC 29 (Kennen holds 0, import 2) and AC 30 (Kennen short 1 Ion Arc) state no holding for Jinx Aggro, which is older; by COPY-067 (b) Jinx takes the copies first, so the stated result needs Kennen alone or Jinx full. The builder tested them with Kennen alone (reasonable, but an assumption). AC 24 "Kennen Tempo takes 1 (held 1 of 2)" reads like a start state next to "Given all three decks hold 0"; the builder read it as the result, which is the only reading consistent with 3 copies. AC 27 is consistent either way (the new copy is excluded). Row H-961. |
| V-009 | PASS | Specs have numbered requirements and Given/When/Then; new wikilinks ([[Brief H-959 Import Fill Step]], [[Physical Copies and Folders]], [[Collection Import]], [[Wishlist]]) resolve. |
| Brief H-959 | NOTE | §3 "Card name at weight 500, the rest muted" is not built: each row is one muted string (`.fill-rows`, `fillRowText`). Not in H-960's Accept; no row filed. |
| Browser a11y / design audit | SKIPPED | Not in the Accept; the step's focus, list labelling, status and alert regions, button order and Saving state are covered by `fill-step.spec.ts`. No real-browser probe run. |
