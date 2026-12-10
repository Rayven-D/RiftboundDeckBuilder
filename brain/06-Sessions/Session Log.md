---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-09]], [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-10: Board run 2026-12-10-1545 (one PR, code; `loop/board-2026-12-10-1545`)
- Spec text: H-1158, H-1160, H-1161, H-1162 (SPEC-003 0.27, SPEC-006 0.32; builder rows H-1163, H-1164). PASS try 1: [[Validation H-1158 H-1160 H-1161 H-1162]]. Build PASS try 1: [[Validation H-1163 H-1164]]. Follow-ups H-1165 (spec-writer), H-1166 (builder).
- H-1163 (SPEC-003 0.27 IMP-046, IMP-064 (f), IMP-067, IMP-069 (c)): `.csv`/`.xlsx` uploads whose title row matches shape A, B or C are read by column name into `<count> <name> <code>` lines (B, C sum counts), `UploadInfo.exportShape`, reason "uploaded file <name>, read by its column names"; `-p`/`-Nexus`/`-Worlds` promo (card only, `UNKNOWN_PRINTING` promo text), `-STAR` as `*`, `S`/`*` tried for each other, `-Foil` dropped; `PrintingHint.suffixWord`. Deck Import shares it (promo note does not block).
- H-1164: IMP-068 (a)/(b) match through the CARD-039 Legend alias (both imports); hint now "3 Lightning Rush VEN 156/166" in both dialogs; AC 16/18/33 and SPEC-006 AC 22 test titles; DECK-076 legacy `'tts'` tests (pull check, Firestore rules, no import writes it).
- Tests: new `collection-export-shapes.spec.ts` (ACs 66 to 72, IMP-046 (c) count cases, shape order), deck-import-f1, import-dialog, deck-fields, rules test, `e2e/import-export-shapes-h1163.e2e.ts` (1440, 390). Lint, build, 3247 unit tests, 116 rules tests, 10 e2e pass. Fixture rows invented. Contracts updated.

## 2026-12-10: Board follow-up 2026-12-10-1700 (one PR, stacked on #199; `loop/board-2026-12-10-1700`)
- RJ answered H-1148 / H-1149 / H-1150 in chat: "A", "Cleanup deck import ac with what we have now", "Both specs unsectioned", "Those are good for everything else"; on Tabletop Simulator: "Lets remove it".
- Spec text (SPEC-003 0.26, SPEC-006 0.31, SPEC-007 0.37; fixes H-1152 to H-1157; PASS on retry 2). [[Validation H-1148 H-1150]]. Build H-1149 (Read as … Change line, both dialogs) + H-1151 (TTS removed, README deck-code fixture, wording). [[Validation H-1149 H-1151]]. Follow-up H-1158 (spec-writer).
- Side session `csv-formats`: RJ's three collection CSV exports (Piltover Archive, RiftMana, riftbound.gg) researched on `claude/csv-formats-research-6777bb`; rows H-1160 to H-1162. GitHub refused PR creation (server errors) at the time.

## 2026-12-10: Builder H-1149 + H-1151, format line and Tabletop Simulator removal (`loop/board-2026-12-10-1700`)
- H-1149: both import dialogs show "Read as <label>: <reason>." under the text box once it holds text, with **Change** (name "Change format") opening a `mat-menu` of Plain text, Section list, Deck code (`menuitemradio`, current checked); a choice re-parses at once, stays while editing, clears with an empty box or a file. Polite live region, no alert; Change 44 px on touch and phones.
- H-1151: TTS removed from `shared/import` (format, detection, token parser, `ttsPrinting`, `UNPARSEABLE_TOKEN`, art-number hint, tests); labels and reasons renamed; `FORMAT_AMBIGUOUS` one deck-code text; `VARIANT_UNMAPPED` says "closest printing"; README deck code is the AC 16 / AC 48 fixture (21 cards = 56 copies, sideboard 5 = 8); BLOCKED notes dropped; COLL-027 (e) mixed-case error. `DeckSourceFormat` keeps `'tts'` for old stored decks.
- Tests: import specs, `bulk-tags.spec.ts`, collection page AC 86 mixed case, `e2e/import-format-line-h1149.e2e.ts` (both dialogs, 1440 and 390). Lint, build, 3211 unit tests pass. Spec slips filed as H-1158.

## 2026-12-10: Board run 2026-12-10-0922, `/board` (one session, one PR; `loop/board-2026-12-10-0922`)
- Before the run: H-1139 paste dialog as the phone form sheet without Upload file (PR #198, merged by RJ). RJ answered the blockers in chat: "the defaults i accept" (SEARCH-016), "yes to all, but will implement at a later time" (H-1101 to H-1104), "if I approved it, it's approved" (H-1124 closed unbuilt), "run it" (H-683: `main`'s rules deployed to production with `firebase deploy --only firestore:rules`; production AC 22 check still open), "archive this. Not needed anymore" (H-997), "let's start the bulk tagging now" (H-1030; H-1031, H-1032, H-203, H-042 wait at lower priority).
- Round 1: H-1140 spec text for the paste dialog (Collection Import 0.24, SPEC-005 0.39, My Collection 0.34; fixes H-1142, H-1143; PASS on retry 1). [[Validation H-1140]].
- Round 2: H-1141 RJ's answers in the specs and H-1030 bulk tagging spec (My Collection 0.35, builder row H-1144; fix H-1145; PASS on retry 1). [[Validation H-1141 H-1030]].
- Round 3: H-099 rune cards in the live payload (30 basic runes, OGN/RAD alt arts, no foil field) and H-641 (no SAMPLE marker in API 1.5.21, CARD-044, Deck Legality 0.8.10; fixes H-1146, H-1147; PASS on retry 1). [[Validation H-099 H-641]].
- Round 4: H-057 + H-047 import (Opus). [[Validation H-057 H-047]]. Round 5: H-1144 bulk tagging (Opus), follow-up H-1150. [[Validation H-1144]].
- One PR into `dev` (code, so RJ merges).

## 2026-12-10: Builder H-1144, bulk tagging (COLL-027) (`loop/board-2026-12-10-0922`)
- Select mode's **Tags…** (between Hide and Move to…; `sell` icon button on phones; hidden when `canEditTags()` is false; aria-disabled at n = 0) opens the new `BulkTagsDialog` (`shared/collection/bulk-tags-dialog.ts`): Add / Remove, type-ahead over all tags, chip with "On k of n selected cards.", one `TagStore.save`, exclude-flag confirmation, notice with 6 s Undo, Select mode kept. Pure `bulkTag` / `bulkUndo` / `bulkFlagEffect` / `bulkNotice` in `tag-edit.ts`. On phones Move to… gets 16 px padding so five bar buttons fit one row at 390.
- Tests: `bulk-tags.spec.ts`, page spec (ACs 54, 70, 84 to 87), `e2e/bulk-tags.e2e.ts` (1440, 390), `tag-editor.e2e.ts` AC 70 updated. Lint, build, 3202 unit tests and the e2e pass.

## 2026-12-10: Builder H-057 + H-047, import formats and printing resolution (`loop/board-2026-12-10-0922`)
- H-047: shared parser detects csv / piltover-code / tts / riot-text / plain-text with a reason, takes a user override (`format`), reads TTS tokens (art number, one copy each) and Piltover deck codes V1 to V6 (npm 1.5.0 layout, checked against codes the library wrote), `MULTIPLE_DECKS` for decks, `FORMAT_AMBIGUOUS` info. New `import-formats.ts`.
- H-057: per-line resolution records (`method: 'printing'`, `printingId`, issue codes), `inputName` absent on code-only lines, signed `s` / `*` retry, Deck Import `VARIANT_UNMAPPED` note, `AMBIGUOUS_PRINTING` choices, `UNKNOWN_SET_INDEX` blocks Save. Contracts updated.
- Rows: H-1148 (spec-writer: SPEC-006 ACs 23/25 still on pre-live F1 codes; IMP-031 vs DECK-039; chosen behaviour), H-1149 (builder: format override control in the dialogs). SPEC-003 ACs 16 and 48 real-code parts stay BLOCKED.

## 2026-12-10: Board run 2026-12-10-0830, `/board` (one session, one PR; `loop/board-2026-12-10-0830`)
- Before the run, RJ asked in chat for Collection Select mode Move to… and Remove in every place, with deck and locked-deck confirmations; built as H-1136, PR #195 (merged by RJ), and RJ said "Stay where they are" for locked decks.
- Trimmed 1 done row (H-1136). Round 1: H-1137 spec text (My Collection 0.33, Physical Copies and Folders 0.5, pins in ten specs and the Spec Index); validation failed on try 1 (COPY-024 intro, Open questions, read-only unmarked), fix row H-1138, PASS on retry 1. [[Validation H-1137]].
- Not filed: [[Collection Components]] line 281 still says "Select only in Card Inbox and folders" (UI note, outdated).
- Board empty of actionable items at the end. One brain-only PR into `dev`, merged by the loop (step e3).
