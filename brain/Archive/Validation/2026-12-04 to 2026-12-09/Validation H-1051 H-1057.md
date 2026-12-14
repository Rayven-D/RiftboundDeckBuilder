---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1051 H-1057

2026-12-09 · H-1051 H-1057 · FAIL (both) · commit 93dac7d on claude/board-d-spec-design-c6ee3d (brain only; no code changed, so V-008 and other code checks were not run)

## Checks run
- Accept, H-1051: PASS. SPEC-016 WISH-081 (b) and SPEC-014 SEARCH-052 name the text-only message and Clear search; Clear all is not shown with no filter on; H-1080 is filed. The folder view (COPY-017) is stated as not covered (SPEC-014 Open question 17) and has no board row.
- Accept, H-1057: PASS with a note. A recommendation is written ([[Note H-1057 Info Notice on Navigation]], SPEC-010 Open question 26) and H-1081 is filed needs-RJ. It is a proposal: SYNC-087 and SYNC-161 are unchanged until RJ answers.
- As-built claims read against `web/src/app` (text-only states in 5 hosts, `hasFilters`, folder no-match branch, info notice call sites): they agree.
- V-009 wikilinks on added lines (scripted): 0 unresolved. SPEC-016 AC 32 and SPEC-014 AC 24 are Given/When/Then.
- L-001 pin scan (Depends-on lines, `pins:`, Spec Index cells) for SPEC-010, SPEC-014, SPEC-016: SPEC-014 clean; SPEC-010 and SPEC-016 stale pins below.
- L-019 parentheses on every spec "Depends on" line: balanced.
- L-011 labels: no default clause is written as RJ's; one default clause is missing from the Open question.
- L-003, L-007: no code built; test names are due with H-1080.

## Failures
- H-1051 · pins · Test Data and Spec Index cells SPEC-013, 017, 018, 019: expected SPEC-016 0.2.5, actual 0.2.2 (H-1082).
- H-1051 · traceability · SEARCH-052 (c) mode-switch clause: expected an Open question entry and an AC, actual neither (H-1083).
- H-1057 · pins · Spec Index cells SPEC-017 and SPEC-012: expected SPEC-010 0.29.2, actual 0.29 and 0.28.3 (H-1084).
- H-1057 · docs · SPEC-010 0.29.2 changelog: says the Wishlist pin was left; actual Wishlist pins v0.29.2 (H-1085).

## Notes
- Older Spec Index cells (SPEC-003, 005, 006) still name SPEC-010 0.19 / 0.14 among stacked historic pins; they predate this change and are not filed.
- SPEC-008 pins SPEC-010 0.19.1; it is superseded, so not filed.

## Retry 1
2026-12-09 · H-1051 H-1057 · H-1051 FAIL, H-1057 PASS · commit 9df03f7

- Accept, H-1051 and H-1057: still met (the fix commit does not touch the text they rest on, other than adding to SEARCH-052's Open question 17 and AC 24).
- H-1082 met: Test Data and Spec Index cells SPEC-013, 017, 018, 019 pin SPEC-016 0.2.5.
- H-1083 partly met: Open question 17 (b) now lists the mode switch; AC 24 covers Fits only. The row's Accept asks for a Fits and an All mode with no value selected; All has no Given/When/Then.
- H-1084 met: Spec Index cells SPEC-012 and SPEC-017 pin SPEC-010 0.29.2; the SPEC-012 changelog pin line's claim holds (that spec cites neither SYNC-161 nor SYNC-162).
- H-1085 met: the 0.29.2 changelog line lists Wishlist among the moved pins.
- Fix commit: wikilinks on the added lines of the whole range resolve (0 unresolved); parentheses balanced on the edited Depends-on lines and Spec Index rows; no code touched.

Failure: H-1051 · traceability · AC 24, All mode with no value selected plus text only: expected a Given/When/Then, actual none (stays on H-1083; no new row).

## Retry 2
2026-12-09 · H-1051 · PASS · commit 5e73037

- H-1083 met: Open question 17 (b) lists the mode switch; AC 24 covers Fits and Keywords "Has all" with no value selected plus text only (text message, Clear search, no Clear all, mode kept), matching SEARCH-028.
- H-1051 Accept still met; the commit changes only AC 24 in the spec (and the Retry 1 note); wikilinks on added lines resolve.
- Note: the trade and collection-add hosts have no Keywords group (and so no Has all case); AC 24 applies each mode case where the host offers it.

Failures: none.
