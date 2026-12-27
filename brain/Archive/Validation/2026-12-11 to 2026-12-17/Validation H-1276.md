---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1276

2026-12-13 · H-1276 ([[Camera Card Scan]] SPEC-020 0.2.11, SCAN-021, SCAN-025, SCAN-028, AC 61) on `loop/scan-release-fixes` at 2cda4d2 (tip bf7b782) · **FAIL** · checks: V-008, V-009, V-010, V-011, V-012 (diff grep), lessons L-001, L-002, L-003, L-007, L-019, L-025, L-027, the Accept, my own scanner runs (real reader) · rows filed: H-1279 (P1), H-1280 (P1), H-1281 (P0, pre-existing on dev); evidence added to H-1278.

**Failures**
- spec-drift (H-1279): a held card that shakes still got a wrong card added in **1 of 18** runs of 20 s (Accept: 0). Herald of the Arcane, spot (0.03, -0.03, scale 1.0), list open: `OGN 200/298` read from the **tight** crop at c81 (7266 ms) and c83 (7345 ms) locked as an exact code; Herald then counted again (x2) at 10958. Between the two misreads a band read of the real card (`OGN 265/298` c94, 7285 ms) finished, but it reached the decider only through `noteCode`, and `lastSure` is set only from the tick's chosen read in `handle()`, so the row of "2 code reads in a row" was not broken. The same band read re-learned the tracked crop (`misses: 0`), so the next read was the same tight crop again, not "the whole band in another binarisation".
- spec-drift (H-1280): AC 61's swap clause ("the other card locks within 2 code reads"). With a shaking card, Wildclaw Shaman swapped straight in for Blazing Scorcher did **not** lock in 2 of its 5 shaking swaps (2 of 25 shaking swaps over 3 pairs); the name picker opened instead (list open and list closed). `OGN * 147/298` read sure 5 times with "Wildclaw Shaman" 1.00, but misreads (`DGN 47/298` -> OGN-047) fell between them; `code + name` did not lock because `agreement()` scores all fresh evidence and the last card's own code and name (key -1, earlier) win the tie, which the in-view guard then blocks.

**My runs (real reader, card fixed in the stream, 390 unless said; my own spots, not the builder's)**
- Shaking (1 % of the box every 120 ms), 20 s, Herald of the Arcane, Battle Mistress, Daughter of the Void at (-0.04, -0.02, 0.97), (0.02, 0.03, 1.05), (0.03, -0.03, 1.0), list open and closed: **17 of 18** stayed x1 with one buzz; 1 failed (above). Confident reads of another code (c60+) per run: Herald 10, 1, 0, 0, 4, 4; Battle Mistress 0, 1, 0, 0, 0, 1; Daughter 0 in all 6.
- Still card 20 s: 7 of 7 x1 with one buzz (Wildclaw Shaman, Blazing Scorcher, Herald of the Arcane list open; Blazing Scorcher, Battle Mistress, Daughter of the Void list closed; Herald at 1440); taken away 1 s and shown again: x2 in 7 of 7.
- Layout changes, 15 s with the card in view (two rows scanned with the real reader, list open): Remove, Remove another row, Undo at 390 and Remove, Undo at 1440: nothing added in 5 of 5; taken away and shown again: added in 5 of 5. Start over (it shows only with the kept-list line, so run with a kept list): nothing added for 15 s, then added at x1.
- Add another, then 15 s still, list open and closed: x2 stays; away 1.2 s and back: x3 (2 of 2).
- Hide and show 3 times with the card in view, list open and closed: no extra count; away and back counts (2 of 2).
- Swap to another card with no gap: locked in 30 of 30 swaps with the card still (3 unit pairs) and in 23 of 25 with it shaking (the 2 pickers are H-1280); see the H-1278 probe below for copies added again.

**Suites (one heavy suite at a time)**
- `web/`: lint clean; build OK, no size warnings (initial 598.16 kB, scan-screen chunk 97.29 kB); unit 220 files, 3540 of 3540, no `NG0` or unhandled errors (L-002).
- Full e2e: 453 passed, 1 skipped, 1 failed (41.2 min), AC 61's 10 tests included. The failure is `add-cards-h1191.e2e.ts:188` AC 25d (1440) wishlist, a file this branch does not touch (known flake H-1241); rerun alone with `--repeat-each=4`: 8 of 8 pass. The screenshots the run rewrote in `brain/07-Loop/` were restored.
- Emulator suites on JDK 21.0.13 (ports free before and after): two-user e2e 9 of 9; rules suite `npm run test:rules` **116 of 117**: `indexes.test.ts` SYNC-115 expects every deck field but `syncedAt` exempt, and the 2026-12-11 hotfix c6fd9c7 (on origin/dev, not this branch) indexed `decks.deletedAt`. Not caused by H-1276; filed as H-1281 (P0, spec-writer).

**Read and checked**
- AC 61 is named in test titles (unit: 5 tests in `scan-decider.spec.ts`, 3 renamed; e2e: 9 shaking runs plus 1 swap in `camera-scan-left.e2e.ts`). Every one of the 63 MUST IDs and ACs 1 to 61 is named in a test title (scripted grep; AC 56 sits in `preview-deploy.spec.ts`'s `it.each`). The e2e AC 61 swap test runs one pair once, so it cannot show the 2-in-16 picker.
- [[API Contracts]]: header 1.76, section pin 0.2.11, changelog v1.76; no earlier change uses 1.76 (L-025). The H-1276 note there says the second read "is from the whole band in another binarisation"; the run above shows a tight read after a band re-learn (H-1279).
- Pins (L-001): Spec Index, UI Index, brief and API Contracts give SPEC-020 0.2.11; other 0.2.9/0.2.10 mentions are change history. The todo row H-1274 still links SPEC-020 0.2.10 (stale since b9a2487, not this diff; noted, not filed). No Depends-on line changed (L-019).
- CRLF kept in the changed brain files; `git diff --check b9a2487..2cda4d2` clean. V-010/V-011/V-012: nothing in the diff.

**H-1278 probe (not part of the verdict)**
- Back-to-back swaps, A then B with no gap, 5 swaps per run, list open and closed, card still and shaking: **6 of 55** swaps locked the card just taken away again (Herald/Battle Mistress 3 of 20, Daughter/Battle Mistress 2 of 20, Wildclaw Shaman/Blazing Scorcher 1 of 15, two runs stopped at the picker of H-1280); 4 of the 6 with the card shaking. Every one was rule `code + name`. (A first pair with Altar to Unity, a Battlefield shown upright, was dropped: it never read; it showed the same re-lock once.)
- Read log, Herald/Battle Mistress, list open, shaking: Battle Mistress locked at 8858 ms. Herald shown; `OGN 265/298` c93 at 15742, 16232, 16457 with "Herald of the Arcane" 0.94. The tick at 16457 decided `LOCK SFD-203/221 (code + name)`: the third read of another code made the last card count as left (SCAN-028 (b)) inside the same `handle()`, then `agreement()` still held `SFD 203/221` c93 (15468) and "Battle Mistress" 1.00 (15308) from the last 3 s, which beat Herald's pair, and `lastInView()` no longer guarded it. Same in Daughter/Battle Mistress (16880: two sure `OGN 247/298` reads, then `LOCK SFD-203/221 (code + name)`) and Wildclaw Shaman/Blazing Scorcher (9968: a tick with only the name "Blazing Scorcher" 0.93, after the last card had left by missing reads, locked Wildclaw Shaman again).
- Written into H-1278's Request.

**Notes**
- My harness (`zz-validator-h1276.e2e.ts`, not committed) wrapped the live `ScanDecider` through `window.ng` to log every read and decision; logs are in the scratchpad, not the repo.

## Retry 1

2026-12-13 · H-1276 (try 2), H-1278, H-1279, H-1280, H-1282, plus the release redate (d628da0) on `loop/scan-release-fixes` at d628da0 (changes since try 1: bed485e, d3904a1, d628da0) · **PASS** (all five rows done) · checks: V-008, V-009, V-010, V-011, V-012 (diff grep), lessons L-001, L-002, L-003, L-007, L-019, L-020, L-025, L-027, each row's Accept, my own scanner runs (real reader) · rows filed: H-1283 (P1, spec-writer, pins), H-1284 (P2, builder, flaky e2e).

**Failures (outside the five rows' Accept; filed)**
- pins (H-1283, L-001): the SPEC-010 0.36.3 bump (d3904a1, H-1281) left the [[Spec Index]] row SPEC-010 at version `0.36.2` (frontmatter says 0.36.3; the other specs' Index cells already say 0.36.3), and rewrote history in the [[Camera Card Scan]] Changelog 0.2.9 entry, which now reads "[[Accounts and Sync]] 0.36.3 SYNC-141 (d) ... (pins moved to 0.36.2)". Every live Depends-on and `pins:` of SPEC-010 says 0.36.3 (scripted scan; older mentions are history).
- test-fail, flaky (H-1284): full e2e, `camera-scan-h1229.e2e.ts:1833` AC 52 (390) "a double tap adds two": x3 where x4 was expected, once. Alone with `--repeat-each=6`: 12 of 12 pass (390 and 1440). Not one of the known flakes.

**My runs (real reader, card fixed in the stream, 390 unless said; harness `zz-validator-h1276b.e2e.ts` in the scratchpad, not committed; every code and name read, including reads that lose a tick's race via `noteCode`, every tick and decision, and each card shown, logged)**
- H-1279 / H-1276 shaking holds (1 % of the box every 120 ms, 20 s): Herald of the Arcane, Battle Mistress, Daughter of the Void at (-0.04, -0.02, 0.97), (0.02, 0.03, 1.05) and (0.03, -0.03, 1.0), list open and closed: **18 of 18** stayed x1 with one buzz, one lock each, no picker. Confident (c60+) code reads of another card still happen (Herald 5, 4, 2, 3, 7, 9; Battle Mistress 0, 0, 0, 0, 0, 2; Daughter 1, 0, 1, 2, 2, 2 per run), but the row of sure reads of another card never reached 2 in any tick.
- H-1278 / H-1280 back-to-back swaps (A, B, A, B, A, B with no gap; 5 swaps per run), Herald of the Arcane/Battle Mistress, Daughter of the Void/Battle Mistress, Wildclaw Shaman/Blazing Scorcher, list open and closed, still and shaking 1 %: **60 of 60** swaps (30 shaking) locked the new card once, **0** pickers, **0** re-locks of the card taken away, **0** double counts (list checked 2.5 s after each lock). All 60 swap locks were `code + name` while the last card was still in view. Swap-to-lock (card shown to lock): 149 to 448 ms, median about 280 ms (still 149 to 448, shaking 155 to 420).
- Still card 20 s: 7 of 7 x1 with one buzz (Wildclaw Shaman, Blazing Scorcher, Herald of the Arcane list open; Blazing Scorcher, Battle Mistress, Daughter of the Void list closed; Herald at 1440); taken away 1 s and shown again **twice**: x2 then x3 in 7 of 7, nothing more in the next 5 s.
- Layout changes, 15 s with the card in view (two rows scanned, list open): Remove, Remove another row, Undo at 390 and at 1440: nothing added in 6 of 6; taken away and shown again: added in 6 of 6. Start over with a kept list: nothing added for 15 s, then x1.
- Add another, then 15 s still, list open and closed: x2 stays; away 1.2 s and back: x3 (2 of 2). Hide and show 3 times, list open and closed: no extra count; away and back counts (2 of 2).

**Suites (one heavy suite at a time)**
- `web/`: lint clean; build OK, no size warnings (initial 598.16 kB, scan-screen chunk 98.00 kB); unit 220 files, 3548 of 3548, no `NG0` or unhandled errors (L-002).
- Full e2e: 455 passed, 1 skipped, 1 failed (42.4 min; the flake above). The new back-to-back swap tests in `camera-scan-left.e2e.ts` passed. The screenshots the runs rewrote in `brain/07-Loop/` were restored.
- Emulators on JDK 21.0.13 (ports free before and after): two-user e2e 9 of 9; `npm run test:rules` **117 of 117** (H-1282). H-1282 mutation check: with `decks.deletedAt` set back to `indexes: []`, and with a second (descending) index added, the renamed SYNC-115 test fails (1 of 9 in `indexes.test.ts`); `firestore.indexes.json` restored byte for byte.

**Read and checked**
- Accept clauses: H-1279's unit test (a sure read of the last card via `noteCode` only between two sure reads of another card: no lock) and an unsure-read variant are in `scan-decider.spec.ts`; H-1280's AC 61 swap test with misreads between the new card's sure reads is there too; H-1278 has unit tests and two back-to-back swap e2e tests (still/closed, shaking/open). L-007: all 63 MUST IDs and ACs 1 to 61 of SPEC-020 are named in test titles (scripted grep).
- [[API Contracts]] (L-025): header 1.77, the note's label v1.77 and changelog v1.77 agree; no earlier change uses 1.77; the H-1276 note about the second read is corrected.
- Release redate (d628da0): `changelog.json` 0.0.5 and `privacy-notice.md` "Last updated" both 2026-12-13; `npm run check:changelog-release` and `check:privacy-release` pass; SPEC-012 0.1.9 in the spec, its Changelog, LOG-057, AC 12 and the [[Spec Index]] (no other spec pins SPEC-012); the unit specs moved with it. Note: the SPEC-012 Summary still names the 0.0.5 date under "v0.1.8"; harmless.
- CRLF kept in the changed brain files; `git diff --check 95da314..d628da0` clean. V-010/V-011/V-012: nothing in the diff.
