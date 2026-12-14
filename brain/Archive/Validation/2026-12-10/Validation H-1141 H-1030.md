---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1141 H-1030

2026-12-10 · H-1141 H-1030 · FAIL · checks run: L-001 (scripted pin scan, all live specs, Depends-on and pins and Spec Index cells), L-011 (RJ labels, both directions, Summary/Open/Index), L-003, L-007 (not applicable, doc-only), L-014, L-018, L-019 (paren balance on 11 edited specs, new vs HEAD), verbatim quotes (4), COLL-027 ACs 84 to 87 vs Select mode and tag code, H-1144 row, Trades revert vs build (trade-screen.ts, trade-editor.spec.ts), CRLF on board · failures:
- pins: [[My Collection]] line 64 Depends-on still has Card Search and Filters v0.5.2 (SPEC-014 is 0.5.3). [[Collection Import]] line 51 Depends-on has Card Search and Filters v0.5.2 and My Collection v0.34 (now 0.5.3 and 0.35). Filed H-1145.

Passed: quotes "the defaults i accept", "if I approved it, it's approved", "run it", "let's start the bulk tagging now" are verbatim and dated; SEARCH-016 row, Summary bullet, AC 20 and Open question 13 carry no leftover *default, proposed* for the approved clauses (only the history sentences "was default, proposed"); SPEC-007 0.35, SPEC-014 0.5.3, SPEC-019 0.1.14, SPEC-010 0.30.1 match the Spec Index and every other Depends-on/pins; Trades TRADE-011/012/018 and AC 1 match the build (`shared/trades/trade-screen.ts` `l >= 1`, "All `<o>` are in locked decks.", editor spec lines 57 to 64, 233 to 240); SYNC-160 (g) stays `unverified` for production; COLL-027 ACs 84 to 87 are testable, example data consistent with AC 54 (OGN-012 x2 + Gust x3 = 5 copies), tag-key order, `p:`/`u:` targets, 20-tag limit, `SHARING_UNDO_MS` 6000, `excludeConfirm` wording and `schemaVersion` 3 exist; every non-RJ clause is *default, proposed* and listed in Open question 24; H-1144 exists with a usable Accept.

Notes: [[My Collection]] v0.28 Summary bullet (line 32) still says bulk tagging stays deferred (history, superseded by the v0.35 bullet above it). [[Trades]] Open question 19 (b) keeps the sentence "Proposed instead, for RJ to accept or refuse" next to "Not adopted". Both are in H-1145 as optional.

## Retry 1

2026-12-10 · H-1141 H-1030 · PASS · checks run: L-001 scripted pin scan again (Depends-on, pins, Spec Index, 04-UI: no live pin left on SPEC-007 below 0.35, SPEC-014 below 0.5.3, SPEC-019 below 0.1.14, SPEC-010 below 0.30.1; the only hits are history prose such as "0.22 to 0.23.1" and superseded-spec notes, unchanged from try 1), L-019 paren balance on all Depends-on and pins lines, H-1145 cleanups (Trades Open question 19 no longer has the "Proposed instead" sentence; My Collection v0.28 bullet notes bulk tagging active since 0.35) · failures: none. H-1145 set done.
