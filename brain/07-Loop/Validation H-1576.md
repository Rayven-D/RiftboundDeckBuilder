---
tags: [loop, validation]
updated: 2026-12-23
---
# Validation H-1576

2026-12-23 · H-1576 · FAIL · commit cf0e5b64, base origin/dev · spec-only change (SPEC-020 0.6.1 to 0.6.2, Spec Index, TCGplayer Prices pin, API Contracts pins); no code, so no unit, lint, build or browser run (SKIPPED: nothing in `web/` changed; the builder ran no browser tests, none needed).

## Checks run
- **Accept 1, AC covers (f3) with a running countdown:** PASS. AC 167 opens with `OGN-030a/298` just locked and "Next card in 2.x s", opens Change printing 1 s in, and checks pause, abandoned countdown (bar empty, no "Next card", nothing added at 3 s), no "Scanning paused." of its own, resume on Escape and on a choice with no countdown, no re-add for 15 s (as AC 92), a card after close read at once (as AC 90), a button pause kept. It agrees with SCAN-121 (d), (f3), SCAN-127 (a). AC numbers 1 to 167 have no duplicate inside the AC section.
- **Accept 2, the 99 announcement written down:** PASS for text. SCAN-091, SCAN-124 (a) and AC 94 carry "You can add up to 99 copies of one printing at once."; the string equals `ADD_LIST_TEXT.atMax` (`web/src/app/shared/import/add-list.ts:43`), and `scan-screen.ts` says it for a lock at 99 (line 889) and a row's + at 99 (line 1150). Matches `web/src`.
- **Accept 3, Open question 35 (k) and (r5) agree:** PASS. (k) now reads "except (r5)"; (r5) says the self-opening pickers start the 3 s countdown and Change printing starts none (SCAN-121 (f3)), SCAN-127 (a) and (f1) say the same.
- **Accept 4, Spec Index names Q33 and Q34:** PASS. Cell-by-cell diff against the base: only the version, the new 0.6.2 prefix and the Q33 / Q34 insertion changed; both quotes equal the Summary's RJ quotes character for character (case-sensitive).
- **L-001 pins:** PASS. SPEC-021 (TCGplayer Prices) is the only spec with SPEC-020 in `depends_on`; its pin is 0.6.2 and its `pins:` parens are balanced. Spec Index cell 0.6.2. No other live spec or board row pins SPEC-020 in a Depends-on, `pins:` or "Current pins" block. API Contracts header (1.99), label and changelog are unchanged (L-025 fine: no new note).
- **L-011:** FAIL, see below.
- **L-014 / old strings:** PASS. No quoted string was changed; the new string equals the code.
- **L-019:** PASS (SPEC-020 and SPEC-021 pins and depends_on lines balanced; unchanged shape).
- **CRLF:** PASS. Blobs are LF with `autocrlf`; the four working files are CRLF throughout (657, 50, 283, 2270 lines).
- **Wikilinks / frontmatter:** PASS. `as_of` 2026-12-23, `board` adds H-1576, no new links.
- **L-030:** no PNGs changed.

## Failures
1. **L-011 / over-claim, `docs`:** the 99 announcement text is new *default, proposed* wording (0.6.2, built in H-1573) but no Open question names it. Open questions 35 and 46 do not mention "You can add up to 99 copies of one printing at once."; it appears only in SCAN-091, SCAN-120, SCAN-124, SCAN-060, ACs 12, 89, 94 and the changelog. Expected: every new default clause appears in an open Open question (H-1416 rule). Actual: absent from lines 571 to 613.

## Notes
- History rewrites by pin move, low: `API Contracts.md` line 1949 (the v1.96 H-1610 bullet) now says "SPEC-020 0.6.2 SCAN-108 (h)" where it said 0.6.1; SCAN-108 (h) did not change in 0.6.2. `TCGplayer Prices.md` 0.2.7 changelog says "pins SPEC-020 0.6.2" while the same line says "as in Camera Card Scan 0.6.1" (a current-pin claim, acceptable).
- API Contracts section heading 1737 now says "as built: SPEC-020 0.6.2"; fine here since 0.6.2 is text-only and describes the build (L-033 holds only for a spec that changes built values).
- Stale and not touched by this diff: UI briefs cite SPEC-020 0.6.0 (`Brief H-1229 Camera Scan.md`, `Brief H-1511 Price Chips.md`, `UI Index.md`); they are briefs, not pins.
- Handoff Board shows a change in the range origin/dev...HEAD, but it comes from commit 261f47a1 (H-1625), not from H-1576's commit.

## Retry 1

2026-12-23 · H-1576 retry 1 · PASS · commit c39c7817 · spec-only, no code (lint, build, unit, browser SKIPPED)
- **L-011 (the failure):** PASS. New Open question 35 (r6) names the 99-copies announcement ("You can add up to 99 copies of one printing at once.", SCAN-091, SCAN-124 (a), AC 94; the row's + at 99) as *default, proposed*, no RJ words, with an "Only RJ can decide" line. The 0.6.2 changelog line and the Spec Index cell both list the defaults (the announcement's text and place, AC 167's wording, Q35 (r6)).
- **L-001 history:** PASS. `API Contracts.md` line 1949 says "SPEC-020 0.6.1 SCAN-108 (h), v1.96" again; the diff of c39c7817 touches only the Open question 35 line, the changelog line, the Spec Index cell and that line. Pins unchanged and still clean (SPEC-021 pin 0.6.2, Index 0.6.2).
- **Whole retry diff re-read:** no other text changed; no RJ quote touched; line endings CRLF in all four files.
- Notes: (r6) sits before (r5) inside the Open question 35 line, out of letter order (cosmetic). Its claim "the countdown still starts" for a lock at 99 was not run against the code (spec-only item).

