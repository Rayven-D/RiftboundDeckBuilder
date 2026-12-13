---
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
