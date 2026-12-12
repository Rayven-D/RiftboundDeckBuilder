---
tags: [loop, validation]
---
# Validation H-1102 (spec stage)

2026-12-11 · H-1102 (spec stage, SPEC-020 0.2 and companions) · **FAIL** · checks: lessons L-001, L-003, L-007, L-011, L-014, L-019 applied; V-009 (wikilinks of SPEC-020 and ADR-0014 resolve, requirement IDs and Given/When/Then present); pins scan of every live spec (SPEC-003 0.31, SPEC-007 0.41, SPEC-020 0.2, notice 0.8) with joined Depends-on lines; paren balance of edited Depends-on lines (balanced); the spike's tuned values against SCAN-100 (all match `spikes/card-scan/public/js/app.js` DEFAULTS); RJ quotes Q2 to Q5, Q10, Q11 against the chat words (verbatim); IMP-084 / AC 78, COLL-131 (a), COLL-134 (g), ACs 74 and 76 read; research facts 1.8, 2.2, 6.1, 6.4 compared with the spec's claims (accurate, silence not over-claimed).
- FAIL (spec-drift) SCAN-044 says the mute's localStorage value is "cleared ... on sign-out (SYNC-091)"; SYNC-141 (d) says per-device preferences specified elsewhere are not cleared, SYNC-091 clears a closed list. Row H-1231.
- FAIL (pins) My Collection 0.41 Summary bullet: "Pin: [[Camera Card Scan]] 0.1" (spec is 0.2). Row H-1232.
- FAIL (docs) ADR-0014 (accepted) Decision item 4 says notice 0.8 "proposed"; Consequences says it "needs RJ's approval before the build ships". Row H-1233.
- FAIL (traceability) 18 SCAN IDs in no AC (ranges expanded): SCAN-004, 011, 012, 013, 014, 016, 017, 022, 027, 029, 031, 032, 055, 075, 082, 083, 084, 100. Row H-1234.
- NOTE: SCAN-083 and the Summary say RJ "approved" the App Note question; the only RJ words are "ok that plan works for me" to a plan that listed it (Adding Cards Options option 3). Worded as RJ's approval; acceptable, but RJ may want to confirm.
- NOTE: Q1 quote and the words of questions Q6 to Q9 could not be checked against chat text given; only RJ's answers ("Approve (Recommended)", "Import review first", "Torch button" and "Chime mute") match.
- NOTE: the privacy 0.8 mute sentence was added after RJ's approval and is marked default, proposed only in the changelog line, not at the block itself (SCAN-084 says it too). The notice's status header says 0.8 approved.
- NOTE: Adding Cards Sources 1.8 says "a Unit and a signed overnumber"; SCAN Definitions and Open question 11 say "two Units". Small, pre-existing wording in Adding Cards Options.

## Retry 2

2026-12-11 · H-1102 (spec stage, f028615) · **PASS** · checks: lessons L-001 (scripted pin scan, joined Depends-on lines, of every live spec for SPEC-003 0.31, SPEC-007 0.41, SPEC-020 0.2, SPEC-010 0.36.1, notice 0.8; only dated history mentions are older; Spec Index cells all 0.36.1), L-003, L-007 (63 SCAN IDs, ranges expanded: 0 missing from the 29 ACs), L-011, L-014 (sign-out and storage rules vs SYNC-091 and SYNC-141 (d): now consistent, mute not cleared, scan list cleared), L-019 (parens balanced); V-009 (wikilinks resolve); SCAN-100 values vs spike (unchanged, match); RJ quotes (unchanged, match).
- H-1231 fixed: SCAN-044, SCAN-063, SYNC-091, SYNC-141 (d), privacy 0.8 sentence agree; Accounts and Sync 0.36.1 pinned in consumers.
- H-1232 fixed: My Collection pin is Camera Card Scan 0.2; no live note cites 0.1 as current.
- H-1233 fixed: ADR-0014 says 0.8 approved by RJ.
- H-1234 fixed: ACs 21 to 29 name all 18 IDs (written checks, spot-read; each has Given/When/Then).
- NOTE: [[Adding Cards Options]] line 100 still says "two Unit cards" for fact 1.8 (fact says a Unit and a signed overnumber); not in SPEC-020 any more, trivial.
- NOTE: SPEC-020 AC 24 names `0GN 03Oa/298` read twice; AC 4's distance 0.6 is consistent.
