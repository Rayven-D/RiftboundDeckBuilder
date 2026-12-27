---
tags: [loop, validation]
updated: 2026-12-23
---
# Validation H-1720

2026-12-23 · H-1720 (SPEC-020 0.6.6, text only; uncommitted on `loop/H-1715-rj-decision`) · **FAIL** · L-001, L-011, L-019, L-003, L-014, V-009, CRLF · 2 failures

## Checks run
- **Accept, AC 166 (c):** PASS. (c) is "report-only since 0.6.6"; the "less heat than dev" rule now binds (a) only; (b) still binds quality. SCAN-114 and AC 74 untouched.
- **Agreement:** PASS. SCAN-159, Open question 46 (o) (6), the "What Q46 to Q55 give" paragraph, the v0.6.6 changelog (top and bottom) and AC 166 all say the same; the old Eighth-pass history line is untouched.
- **RJ quote:** PASS. "H-1715: option A, keep SCAN-114" is identical in all 6 places (case-sensitive scripted compare). RJ's part is only option A; the reading "(c) stays reported, no phone comparison" is marked *default, proposed* in AC 166 and both changelogs.
- **L-001 pins:** PASS. SPEC-020 is 0.6.6 in frontmatter, Spec Index cell, SPEC-021 Depends-on cell (Index) and TCGplayer Prices `pins:`. No other live spec has a SPEC-020 Depends-on or `pins:` entry. No history line was rewritten (diff is 14 changed lines, all in the intended places). The board has no live "Current pins" block for SPEC-020 0.6.x.
- **L-033 / API Contracts:** PASS. Heading stays "as built: SPEC-020 0.6.5" (nothing built changed); v1.102 is not touched.
- **L-019:** PASS. Parentheses balance on every edited Depends-on and `pins:` line.
- **V-009 / frontmatter:** PASS. `version` 0.6.6, `as_of` 2026-12-23, `board:` gains H-1715 and H-1720, changelog entry present. CRLF kept in all three files (counts of CRLF equal LF).
- **L-003 / L-014:** no AC or string drift found. NOTE: AC 166's "about 40 ms a second" (the question as put to RJ) and the measured "220 to 253 against 170" (a gap of 50 to 83) do not add up; the board row H-1715 says the same, so it is inherited, not new.

## Failures
- **H-1721 | spec-writer | docs (L-011):** the Summary RJ-words table (Q54 to Q61, rows 97 to 104 of `Camera Card Scan.md`) has no row for the H-1715 answer. Expected: a new row (Q62) with the question as put to him and his verbatim reply, as Q60 and Q61 have. Actual: H-1715 is quoted only in the changelog, the "What Q46 to Q55 give" paragraph, SCAN-159 and AC 166.
- **H-1722 | spec-writer | docs (L-011, H-1420 retry 5 rule):** the new *default, proposed* clause ("(c) stays a reported figure; no phone comparison is required") is in no Open question. Expected: named in an open question (Open question 46 (o) (6) or a new one), and in the [[Spec Index]] SPEC-020 cell's list of defaults. Actual: `no phone comparison` appears only in the two changelog entries and AC 166; Open question 46 (o) (6) says only "reported only since 0.6.6, RJ H-1715" and the Index cell names no default.

## Retry 1
2026-12-23 · H-1720 retry 1 (uncommitted) · **PASS** · L-001, L-011, L-019, V-009, CRLF
- **H-1721:** fixed. Summary row Q62 gives the question as put (options A and B, the figures) and the verbatim answer.
- **H-1722:** fixed. Open question 46 (o) (6) names the default (c stays reported, no phone comparison) as the open point for RJ; the Spec Index SPEC-020 cell lists it as *default, proposed* with a pointer to (o) (6).
- **Figure:** AC 166 now reads "50 to 83 ms a second more ... explain about 40 of it"; consistent with the measured 220 to 253 against 170.
- **Rechecks:** the quote "H-1715: option A, keep SCAN-114" is identical in all 5 places; L-001 pins unchanged (0.6.6 in all four places, nothing else moved); L-019 parentheses balance (8 and 8 on the changed Depends-on/pins lines); CRLF counts equal in all three files; version 0.6.6, as_of 2026-12-23; the board and API Contracts are untouched.
