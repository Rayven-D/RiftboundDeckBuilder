
# Validation H-1105

2026-12-09 · H-1105 · FAIL · checks: versions/Index (3 specs), L-001 pin scan (all live specs), L-019 paren count, L-011 RJ labels (3 specs + Index), L-003/L-007 AC coverage (COLL-131..134, IMP-082, SEARCH-065), L-014 impacts, L-018 AC example data, wikilinks · failures: 1 (H-1107)

- PASS: versions 0.29 / 0.22 / 0.5 match frontmatter, Spec Index and every Depends-on pin (scripted; only superseded SPEC-008 holds old pins, unchanged).
- PASS: RJ quote verbatim (typos kept) in all three specs, the Index and changelogs; "Per printing" and "Build a list first" quoted; recording labelled as the orchestrator's description; every other clause marked default, proposed and listed in Open questions 20 / H-1105 / 16.
- PASS: every new requirement has an AC (COLL-131..134 -> ACs 74-80; IMP-082 -> ACs 58-63; SEARCH-065 -> AC 23a-23i); builder row H-1106 filed with the right AC ranges.
- PASS: L-019 parens balanced on edited Depends-on lines.
- FAIL (spec-drift, H-1107): My Collection AC 31 and Collection Import AC 46 still describe the old behaviour (button / `?add=1` opens the dialog) and were not updated.
- NOTE: Accounts and Sync, Home Page, Test Data still say "opens the dialog"; covered by COLL-132 (e) stand-in sentence and H-1106 (wording only).
