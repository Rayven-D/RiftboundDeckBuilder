---
archived: true
archived_on: 2026-12-13
---

# Validation H-1105

2026-12-09 · H-1105 · FAIL · checks: versions/Index (3 specs), L-001 pin scan (all live specs), L-019 paren count, L-011 RJ labels (3 specs + Index), L-003/L-007 AC coverage (COLL-131..134, IMP-082, SEARCH-065), L-014 impacts, L-018 AC example data, wikilinks · failures: 1 (H-1107)

- PASS: versions 0.29 / 0.22 / 0.5 match frontmatter, Spec Index and every Depends-on pin (scripted; only superseded SPEC-008 holds old pins, unchanged).
- PASS: RJ quote verbatim (typos kept) in all three specs, the Index and changelogs; "Per printing" and "Build a list first" quoted; recording labelled as the orchestrator's description; every other clause marked default, proposed and listed in Open questions 20 / H-1105 / 16.
- PASS: every new requirement has an AC (COLL-131..134 -> ACs 74-80; IMP-082 -> ACs 58-63; SEARCH-065 -> AC 23a-23i); builder row H-1106 filed with the right AC ranges.
- PASS: L-019 parens balanced on edited Depends-on lines.
- FAIL (spec-drift, H-1107): My Collection AC 31 and Collection Import AC 46 still describe the old behaviour (button / `?add=1` opens the dialog) and were not updated.
- NOTE: Accounts and Sync, Home Page, Test Data still say "opens the dialog"; covered by COLL-132 (e) stand-in sentence and H-1106 (wording only).

## Retry 2

2026-12-09 · H-1105 + H-1107 · PASS · checks: diff 03faf18..2e8c225 read; My Collection AC 31 and Collection Import AC 46 now say the Add menu opens (AC 31: then Paste opens the dialog); both changelogs name H-1107; grep of both specs and the other live specs for "opens the dialog" / button or `?add=1` opening the dialog directly; CRLF count on both edited specs (My Collection 928 CRLF, 0 bare LF; Collection Import 786 CRLF, 0 bare LF) · failures: none
- Remaining "opens the dialog" wording (Accounts and Sync SYNC-159 and its `?add=1` AC at line 1515, Home Page, Test Data) is covered by COLL-132 (e) and H-1106 (wording only). Test Data TEST-002 / AC 2 concern "Load test data", not the menu.
- NOTE: the fix did not bump a patch version (edited inside 0.29 / 0.22, changelogs name H-1107); acceptable because no builder has started H-1106.
- NOTE: H-1107 row still shows todo on the board; the coordinator closes it.
