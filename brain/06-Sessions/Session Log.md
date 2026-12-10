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
