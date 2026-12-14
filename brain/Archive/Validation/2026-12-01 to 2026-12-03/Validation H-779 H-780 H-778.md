---
tags: [loop, validation]
updated: 2026-12-01
archived: true
archived_on: 2026-12-13
---
# Validation H-779 H-780 H-778

2026-12-01 · H-779 · FAIL · V-009 (numbered reqs, Given/When/Then, new wikilinks resolve), L-001 (Spec Index and Depends-on pins: SPEC-002 0.8.4, SPEC-005 0.29, SPEC-006 0.25.4 current in every live pin), L-004, RJ's words quoted verbatim in OWN-155, LEGAL-F08 (f), DECK-118 · failures: AC 76 says Fight or Flight's Standard chip reads "Banned since Nov 23, 2026"; SPEC-002 AC 30 and `data/banlist.json` (`std-2026-03-31`) say Mar 31, 2026, and the AC 76 test asserts Mar 31 (H-782)
2026-12-01 · H-780 · PASS · ng lint (clean), ng build (exit 0; initial budget warning +31 kB, same as H-753's run), ng test (141 files, 2117 tests, 0 NG0 / unhandled errors, L-002), L-003 (ACs 76, 77, 78, 79 each named by a test), live Playwright on the Large test set at 1440 and 390 · failures: none
2026-12-01 · H-778 · PASS · live Playwright at 1440 on `/collection`: 3 rows (folders removed) scrollHeight 232 = clientHeight 232; 5 rows 302 = 302; bar slides (translateY 8 to 52 px on Card Inbox); skeleton unit test (`place-rail.spec.ts` H-753) green · failures: none

## Live checks (H-780), Large test set, "Generated Open" set to `format: '2v2'`, Firebase blocked
- Deck detail 1440 and 390: label "Format: 2v2"; no `.legality`, no Rule check, no `.format-chip`, no ban label, no "2v2:" or legality text.
- Same deck, Standard: label "Format: Standard", legality label and Rule check present, no chip, no "2v2" text.
- Decks list 1440 and 390: the 2v2 tile has no legality line and no ban flag; `?legality=legal|illegal|incomplete` never lists it (incomplete lists only the two Standard decks).
- Editor on the 2v2 deck at 1440 and 390: format selector present; no verdict, chip or Rule check.
- Only console errors: blocked Firebase requests (`net::ERR_FAILED`), expected by the e2e setup.
- Limit: the generated catalog has no ban data, so the live run shows no ban chip either way; the 2v2 ban hiding is covered by unit tests (`format-legality.spec.ts` AC 79, `deck-detail.spec.ts` AC 77 with Stealthy Pursuer and Fight or Flight).
- The temporary e2e file was deleted after the run; Playwright stopped its `ng serve` (port 4377 free).

## Notes
- AC 77 names "Yi Mirror" with Master Yi; the test uses a Stealthy Pursuer 2v2 deck and `FORMAT_DECK` as 2v2. AC 77's Decks list part is covered by `decks-list.spec.ts` and `tile-legality.spec.ts` (titled OWN-155 (c), (d)), not by a test titled AC 77.
- AC 79's `banStatus('Fight or Flight', '2v2')` = `not-banned` is covered by the SPEC-002 AC 30 / 36 tests in `legality.spec.ts`, not by the AC 79 test (which checks Stealthy Pursuer's 2v2 data).
- `brain/Current State.md` spec table lags on several rows (SPEC-002 0.8.2, SPEC-005 0.28.2, SPEC-006 0.25.3, SPEC-007 0.21.5); not a live pin under L-001 (Spec Index and Depends-on are current). Left for `/brain-upkeep`.
- `dialog-history.spec` AC 12 (builder saw one flake): passed in this full run.

## Retry 1 (H-779)
H-779 retried with H-782 and H-781: see [[Validation H-779 H-782 H-781]] (2026-12-01, H-779 PASS).
