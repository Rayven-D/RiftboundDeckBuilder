---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1148 H-1150

2026-12-10 · H-1148, H-1150 (+ H-1149 layout, TTS withdrawal) · **FAIL** · L-001, L-003, L-011, L-014, L-018, L-019 scripted scans; (a) texts vs code; (b) unsectioned reading; (c) AC 16 fixture decoded; (d) TTS grep; (e) H-1151 Accept; (f) pins; docs links

Failures (rows H-1152 to H-1156, all spec-writer P1):
- H-1152 (d): live TTS wording left in SPEC-003 (Definitions, IMP-047/048, IMP-056, data-model comments) and SPEC-006 (DECK-076 `tts`, DECK-096, lines 115, 158).
- H-1153 (c): AC 16 fixture decodes to 21 distinct main-deck cards = 56 copies (7+5+3x11+2x3+1x5), sideboard 8 copies; spec, Summary and H-1151 say 21 copies. Sections none 56, sideboard 8; reason "the input is a Piltover Archive deck code (version 2)", no issues.
- H-1154 (a): reason and FORMAT_AMBIGUOUS wording disagree (AC 16 vs AC 22 and IMP-012; IMP-014 bold text vs label form); H-1151 does not list reason or FORMAT_AMBIGUOUS text changes.
- H-1155 (b, L-011): IMP-031 "only the sideboard carries `sideboard`" is not RJ's words and is not labelled default, proposed (DECK-039 labels it).
- H-1156: H-1149 row Accept still names Tabletop Simulator.

Passed: texts of VARIANT_UNMAPPED (deliberate change), UNKNOWN_SET_INDEX, DECK_CODE_INVALID, IMP-014 threshold match the code; built unsectioned main deck and `sideboard` section match DECK-039; pins scan (SPEC-003 0.26, SPEC-006 0.31, SPEC-007 0.37) found no live stale pin and no unbalanced Depends-on (stale hits are history parentheticals); Spec Index cells carry the new versions; H-1150: four points answered with RJ's quote, AC 86 extended, builder row H-1151 (4) filed.

Notes: COLL-027's lead still says "Everything else below is default, proposed" though (d) to (g) are now labelled RJ-approved inline; code comments at `parse-card-list.ts:352` and `import-formats.ts:23` still say "BLOCKED" (H-1151 build). Throwaway spec used for (c) deleted.

## Retry 1

2026-12-10 · H-1152 to H-1156 · **FAIL** · fresh grep of TTS / Tabletop / tts over SPEC-003 and SPEC-006 (live vs history), pins scan (SPEC-003 0.26, SPEC-006 0.31, SPEC-007 0.37: no live stale pin, no unbalanced Depends-on), wording consistency (AC 16, AC 22, IMP-012, IMP-014), H-1151 (6) and (7), H-1149 row, COLL-027 lead
- PASS: H-1153 (56 copies / 21 cards / 8 sideboard everywhere), H-1154 (one reason and ambiguity text; H-1151 (6) lists the strings), H-1155 (IMP-031 labelled default, proposed; Needs-RJ Open question; H-1151 (7)), H-1156 (H-1149 row rewritten), COLL-027 lead now names the four RJ-approved points.
- FAIL H-1157: SPEC-003 Summary bullet line 37 still lists `tts` among the detected formats. Definitions, IMP-047/048/056/067, data-model comments, DECK-076, DECK-096 and Deck Import definitions are clean (H-1152 otherwise fixed).

## Retry 2

2026-12-10 · H-1152, H-1157 · **PASS** · SPEC-003 Summary line 37 rechecked (tts now only as "tts withdrawn 2026-12-10, RJ: Lets remove it"); live-TTS grep over SPEC-003 and SPEC-006 finds only withdrawn rows and history; no unbalanced Depends-on; versions 0.26 / 0.31 / 0.37 unchanged; file CRLF. H-1148 and H-1150: **PASS** (all rows H-1152 to H-1157 done).
