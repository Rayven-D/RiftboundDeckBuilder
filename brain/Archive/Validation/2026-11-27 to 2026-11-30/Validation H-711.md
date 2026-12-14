---
archived: true
archived_on: 2026-12-13
---
# Validation H-711

2026-11-29 · H-711 · FAIL · lint, build, npm test, test:rules, e2e deck-editor, V-005 traceability, rules and API Contracts review, screenshots · 1 failure (traceability)

## Results
- Lint: pass ("All files pass linting"). Build: pass, no errors.
- `npm test`: 117 files, 1778 tests, all pass.
- `npm run test:rules` (Java 21.0.13): 92 tests pass, includes the new H-711 cases (cardsEditedAt timestamp-only, `sourceFormat: 'manual'`, `format` `standard` | `2v2`, `sealed` denied, tombstone cannot carry cardsEditedAt) and the indexes test with `cardsEditedAt`.
- `npm run e2e -- e2e/deck-editor.e2e.ts` (E2E_PORT 4391): 2 of 2 pass (desktop Edit/Add/leave warning/Save; phone sheet).
- Screenshots (builder's shots, 1440 / 768 / 390): layout matches Brief Part B (two columns at 1440, tabs at 768, deck page plus "Add cards" bar at 390). The "Couldn't sync" snack in two shots is the e2e fixture having no cloud; not a defect.
- Rules diff: owner-only rules, size caps and the key allow-list structure are unchanged; only `cardsEditedAt` (optional, must be a timestamp) and `'2v2'` were added. API Contracts 1.44 matches the code (types, sync, rules, index exemption, writes, not-here list).
- Departures in Decks Components section 17: none breaks a spec requirement. Derived SPEC-008 lock and free count from SPEC-008 availability are the stated interim (DECK-123 / DECK-125 name SPEC-015); no `cardsEditedAt` on a New deck's first Save matches DECK-119 (card change on an existing deck) and AC 49; `2v2` in FormatId and the rules matches DECK-075 / DECK-118 v0.22; 1024 px two columns follows B2; inline phone problems and 60-at-a-time are not forbidden by DECK-117 / DECK-052. The 2v2 selector / ban list is H-720 (not in scope).

## Traceability (V-005)
DECK-080, 110 to 125 and OWN-122 to 125 each have a test naming the ID.
FAIL: DECK-126 (draft listed by zone, rows), DECK-127 (Save is a SYNC-126 major action; no spec asserts `majorAction`) and DECK-128 (Duplicate and Add to your decks unchanged) have no test whose name contains the ID. DECK-126 and 127 appear only in code comments (`deck-editor.html:189`, `deck-editor.ts:672`).

## Failures
1. V-005: no test names DECK-126, DECK-127, DECK-128. Expected: at least one named test each (e.g. Save in `deck-editor.spec.ts` calls `majorAction` once; Duplicate copies the stored deck, never a draft). Actual: none.

## Re-check (attempt 2)
2026-11-29 · H-711 · PASS · V-005 traceability, npm test · 0 failures
- DECK-126, DECK-127, DECK-128 now have tests in `web/src/app/pages/deck-editor/deck-editor.spec.ts` (lines 488, 499, 512). Each tests its text: zone headings with counts in Riot order and rows (126); no write before Save, one `majorAction` on Save, deck stored (127); Duplicate copies the stored deck and the editor opens the copy (128).
- V-005 for H-711: DECK-080, 110 to 128 and OWN-122 to 125 all have an ID-named test.
- `npm test`: 117 files, 1781 tests pass.
