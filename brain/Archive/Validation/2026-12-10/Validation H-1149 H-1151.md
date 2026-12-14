---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1149 H-1151

2026-12-10 · H-1149, H-1151 · PASS · lint (pass), build (exit 0), full unit suite (204 files, 3211 tests, no NG0, no unhandled errors), e2e `import-format-line-h1149.e2e.ts` (4 of 4: collection and deck at 1440 and 390), grep tts/tabletop in `shared/import` and the new e2e (0 hits) · failures: none

- Format line: "Read as <label>: <reason>." under the text box, Change button (aria-label "Change format"), menu Plain text / Section list / Deck code with the current one marked, `aria-live="polite"` on the line, no alert role, 44 px on touch; matches IMP-012/013 and AC 22 (component tests in `import-dialog.spec.ts` for both dialogs).
- Strings match H-1151 (6): reasons, FORMAT_AMBIGUOUS, VARIANT_UNMAPPED ("the closest printing was used", both `collection-commit.ts` and `deck-import.ts`), COLL-027 (e) `hasOrFull`.
- AC 16/48 fixture: 21 unsectioned entries = 56 copies, 8 sideboard copies (`import-formats.spec.ts`).
- NOTE: `'tts'` still accepted in `DeckSourceFormat` (records.ts) and `firestore.rules` for old saved decks. The spec withdraws the TTS format but states no stored-value rule; this keeps old decks valid and nothing writes it. Not a conflict; H-1158 (4) already asks spec-writer to state it.
- NOTE: AC 22 and AC 18 live-data slips are in H-1158 (spec-writer); tests use live stand-ins.
