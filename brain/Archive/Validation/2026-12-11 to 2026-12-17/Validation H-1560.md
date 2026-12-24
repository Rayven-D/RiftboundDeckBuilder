---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1560

2026-12-14 · H-1560 · FAIL · V-009 docs hygiene (spec structure, wikilinks, research frontmatter), L-001 pin scan, L-003, L-011, L-014, L-019, L-025, L-026, L-031 · 1 failure

## Checks run
- **Accept, item by item:** SPEC-020 0.3.0 has SCAN-110 to SCAN-115 (78 SCAN IDs, all unique), ACs 66 to 75 (75 ACs, numbering unbroken, no duplicates), Open question 33. Fake-camera ACs present: no reads while a locked card is held (AC 67), reads restart within 0.5 s of a swap (AC 68, 69), a swapped card locks at the end of the countdown when its reads agreed (AC 69), constraints 2560 x 1440 and 15 fps (AC 66). Pause 3.5 s unchanged (SCAN-030, summary). Gate once per camera frame, only when a worker is free (SCAN-114, AC 74). PASS.
- **RJ's words verbatim (scripted `grep -F`, case-sensitive, two spaces after "15"):** all five quotes found in the spec (Q19 to Q22 table, Spec Index cell, board rows); first two also in the research note. PASS.
- **L-001 pins (script over every live spec's Depends-on / `pins:`, board rows, Spec Index cells):** no live spec pins SPEC-020; Spec Index SPEC-020 version cell 0.3.0; changed Index row diffed cell by cell against `origin/dev`: only cell 2 (version) and a prepended clause in cell 3, old history intact. Brief H-1229 and UI Index moved to 0.3.0. Remaining `0.2.9` mentions are changelog lines of other specs (history). PASS.
- **L-003:** each AC in Accept has a numbered AC; no code yet, so no test titles to match (L-007 SKIPPED: no code in this item).
- **L-011:** each new clause is labelled RJ Q19 to Q22 or *default, proposed*; Summary, RJ-words tables and Open question 33 (a to h) agree. PASS.
- **L-014:** old strings: no UI string changed; old "worker A keeps reading during the pause" text replaced in SCAN-030. Open question 26 history (0.2.9 "leaves out the 4K size") is dated history. PASS.
- **L-019:** Depends-on / `pins:` lines unchanged. PASS. **L-025/L-026:** see failure; research note frontmatter has sources, tiers, `as_of`, `status: unverified`; no contradicting older facts. Wikilinks in the two notes all resolve.
- L-002, L-024, L-027 to L-030: SKIPPED (no `web/` change; no new source file; no PNGs changed).

## Failures
- **docs / spec-drift:** [[API Contracts]] "Camera card scan" heading says SPEC-020 0.3.0 SCAN-001..115, but its body (about line 1645) still reads `width: { ideal: 3840 }, height: { ideal: 2160 }` with no frame rate, and about line 1661 "without the 4K size". Expected: body and heading agree on SCAN-032 0.3.0 (2560 x 1440, `frameRate` ideal 15). Filed as H-1562.

## Notes
- Open question 26 and Open question 1 still say 4K as dated history; fine.
- Phone figures are estimates and the spec says so; no phone measured.

## Retry 1
2026-12-14 · H-1560 · PASS · commit 97df2b1b · checks: API Contracts "Camera card scan" heading vs body, H-1561 and H-1562 rows, L-001 on touched files, L-033 grep of 3840 / 2160 / 4K · 0 failures
- Heading now reads "as built: SPEC-020 0.2.14 SCAN-001...107; SPEC-020 0.3.0 SCAN-110...115 and the 2560 x 1440 / 15 fps request land with H-1561"; the body (3840 x 2160 request, "without the 4K size") matches that built state. PASS.
- H-1561 has item (8) updating the heading and body to the built 0.3.0; H-1562 is `done`; next_id 1503. PASS.
- L-001: the fix touched no spec version or pin; no live spec pins SPEC-020. PASS.
- Remaining 3840 / 2160 mentions are in the spec (SCAN-032 history), the research note, board rows and the contract body describing the current build. No stale claim.
- H-1560 set to done on the board.
