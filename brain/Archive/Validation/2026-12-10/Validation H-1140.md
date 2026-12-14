---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1140

2026-12-10 · H-1140 · FAIL · checks run: Accept (specs vs build), RJ quote verbatim in 4 places, default/proposed labelling and Open questions, L-001 pin scan (all Depends-on, pins:, Index cells, wrapped lines), L-011, L-014/L-018 n/a, L-019 paren balance on edited Depends-on lines (0 unbalanced), changelog keep-newest-only, build spot-check (import-dialog.ts: no Upload file for the collection dialog, "Card list", lede, TALL_SHEET_PANEL, NOT_A_SHEET, textarea guard) · failures:
- L-001: Spec Index SPEC-005 row Depends-on cell pins SPEC-007 0.17 (current 0.34) -> H-1142.
- L-011: the tall sheet / handle / swipe / "like the New folder dialog" reading sits under RJ's label in Collection Import Summary, My Collection Summary and OWN-153 (f), while Open question 38 (a) lists it as default, proposed -> H-1143.

Passed: RJ quote verbatim and identical in Collection Import Summary, Open question, IMP-062 (partial quote), AC 65; My Collection Summary and COLL-094 (k); Ownership View Summary, AC 94. Other clauses (label above, lede, drop line, Loaded line, drag guard, Import deck unchanged) are default, proposed and listed in Open questions. All Depends-on / pins: for SPEC-003 0.24, SPEC-005 0.39, SPEC-007 0.34 current in the 9 consumer specs and the Index rows. Newest changelog entry only is live in the three specs; older ones are in the Archive. Unit/e2e not run (docs only; build merged in H-1139).

## Retry 1
2026-12-10 · H-1140 · PASS · re-checked: Spec Index SPEC-005 Depends-on cell now equals SPEC-005 pins (SPEC-007 0.34, SPEC-004 0.8, SPEC-006 0.29); L-001 pin scan again clean for SPEC-003 0.24, SPEC-005 0.39, SPEC-007 0.34; L-011 on the three Summaries, OWN-153 (f), COLL-094 (k), AC 94: RJ label holds the verbatim quote plus a one-line restatement ("should be what the other dialogs are on mobile; Upload file is removed") that adds nothing beyond the quote, which is acceptable; the tall sheet / handle / swipe / New folder reading is marked default, proposed and matches Open question 38 (a). H-1142 and H-1143 moved to done (Completed Items Handoff Board).
