---
tags: [loop, validation]
updated: 2026-12-22
---
# Validation H-1615

`acceptTrade` with a giver whose places carry no marks (the 0.0.8 shape), found by [[Validation H-1539]] Retry 1 (run 2b). Change: `shared/trade-plan.ts` (`take()`, new `placeTradeMarks`), 5 functions tests, 1 emulator e2e, [[API Contracts]] v1.97. The rule is *default, proposed* and not in the specs yet (row H-1616). Checked on `loop/board-2026-12-14-1656`, uncommitted on top of 62935672.

2026-12-22 · H-1615 · **FAIL** · `test:functions` 159, pre-fix run of the new tests, `test:rules` 138, `e2e:emulators` 41, `ng test` 4,041, lint, `tsc` app and spec, build, full e2e 753 + 1 skipped, 3 load flakes (pass 4 of 4 alone), OLD/NEW browser run 2b (H-1539 Retry 2), docs · docs: [[API Contracts]] has no v1.97 changelog line (→ H-1617); flaky: 3 untouched UI tests failed once under load (→ H-1618, P3)

## Accept, clause by clause
| Clause | Observed | Verdict |
|---|---|---|
| A functions test of 2b with an unconverted giver: marks travel as with fa55a9a6 (B 9[f5 p1 fp3], A 1[fp1]) | `trades.test.ts` "H-1615 / TRADE-091 / TRADE-092 / COPY-109: an unconverted giver (card m f5 p1 fp4, no place marks) gives 9 as with fa55a9a6": passes in my `test:functions` run (159 of 159). Also checks the receipts (giver f −5 p −1 fp −3, receiver +5 +1 +3) and that no place mark is written | PASS |
| The emulator run 2b with an unconverted giver | My real-browser run (OLD fa55a9a6 client proposes in its own UI, NEW client accepts, HEAD functions and rules): giver `{q: 1, m: {fp: 1}}`, receiver `{q: 9, m: {f: 5, p: 1, fp: 3}}`, Void Seeker 1 and 2; OLD-OLD at 390 wide gives the same. Then the giver opens NEW: deck `copyMarks` fp 1, "Synced", nothing unreadable. The builder's `marks-compat-h1559.emu.ts` "Run 2b (H-1615 …)" passes in my `e2e:emulators` run | PASS |
| `acceptTrade` never writes more marks than copies on a card | Every functions test of the H-1615 block checks every card, placement and deck of both users (`noOverflow`). In all nine of my browser trades, a script checked the same over both accounts after the accept and after the next loads: no overflow. Code: every non-tombstone card `take()` writes goes through `clampMarks` | PASS |
| The converted-giver trades still pass | Functions test "the converted giver … gives the same result" passes (receipt place deltas A f −3, B f −2, deck p −1 fp −1). Browser: NEW converts (A 3[f3], B 2[f2], deck 3[p1 fp2]), proposes 9 in NEW, OLD accepts: B 9[f5 p1 fp3], A 1[fp1], deck 1[fp1]. The older SPEC-019 ACs 29, 30 tests and both trades `.emu.ts` files pass | PASS |

**Do the new tests fail without the fix?** In a scratch copy with 62935672's `shared/trade-plan.ts` and the new tests: 4 of the 5 H-1615 functions tests fail (unconverted f5 p1 fp4, unconverted f5 p1 fp2, half placed, places marked beyond the card); the converted-giver test passes, as it should.

**Extra browser shapes (all PASS, no overflow, counts right):** half placed (NEW converts, OLD moves 1 from each folder and drops their marks, OLD proposes 9, NEW accepts: B 9[f5 p1 fp3], A 1[fp1]); a counter-offer (OLD proposes, NEW counters adding 1 Charm, OLD accepts: same Gust split, Charm 5 / 1); 2c (7 traded while the giver's OLD client was offline with a move: 3 left [fp3], all in the deck).

## Other checks
- **Unit and build:** `ng test` 242 files, 4,041 tests pass; no `NG0` code and no unhandled error in the output (L-002). `ng lint` clean; `tsc --noEmit` app and spec clean; `npm run build` (prod) passes. `shared/trade-plan.ts` is also used by the web app's trade screens: covered by the unit run and the trades e2e.
- **`test:functions`** 13 files, 159 tests; **`test:rules`** 14 files, 138 tests (rules unchanged).
- **`e2e:emulators`:** 41 of 41 (`npm run e2e:emulators`, my run after the full suite), with the new "Run 2b (H-1615 …)", all of `marks-compat-h1559.emu.ts`, `trades-two-user.emu.ts` (SPEC-019 AC 23: wishlist, counter, accept) and `friends-two-user.emu.ts` (decline, cancel).
- **Full `npx playwright test`:** 757 tests, 1.7 h, at the branch's working tree: 753 passed, 1 skipped, 3 failed: `camera-scan-prices-h1541.e2e.ts:264` (390), `camera-scan-strip-h1569.e2e.ts:1657` (390) and `card-details-h1471.e2e.ts:306` (390, a dialog count 1, expected 0). None of these files or the code they test is touched by the change. They ran while I built two scratch clients, ran `npm ci` twice and drove the OLD/NEW browser runs on the same PC. Alone, `--repeat-each=4`: 16 of 16 pass (L-002, L-020: not a repeat, so a flaky row, H-1618). `camera-scan-stack-h1600.e2e.ts:223` at 320 is an expected failure (`test.fail`, known limit) and counts as passed. Output: scratchpad `v1615\e2e-full.txt`, `e2e-rerun.txt`.
- **Scanner unchanged:** `git diff af014a69 -- web/src/app/shared/scan/` and `git status` show nothing, so no AC 61 batch was run.
- **[[API Contracts]] version:** the header says 1.97 and the new "Trades with marks not (yet) placed (v1.97, H-1615 …)" note and the Session Log say v1.97, but the **Changelog has no v1.97 line** (it ends at v1.96); the "Marks per place" heading still lists only v1.91, v1.94. → H-1617.
- **The contract note against the code:** "folders by `createdAt`, then id; live decks in OWN-005 order" matches `placeTradeMarks` (OWN-005: `updatedAt` desc, `createdAt` desc, id). The H-1616 example (f5 p1 fp2: the 0.0.8 rule sends f5 p1 fp1, the place-by-place rule f5 fp2) recomputed by hand: right; the f5 p1 fp1 half is the second H-1615 functions test.
- **V-010, V-011, V-012:** no metagame words, Firebase imports or `RGAPI-` in the diff.
- **Spec pins (L-001):** no spec changed, nothing to move. The rule is unspecified; H-1616 (spec-writer) carries it, with the RJ question as an Open question.

**Lessons used:** L-002 (NG0 scan), L-020 (the three failures rerun alone 4 times each; none repeated), L-030 (PNGs restored), L-001 (no bump). L-025 is retired, but the caller asked for its version check, which found H-1617.

## Retry 1

2026-12-22 · H-1615 (try 2) and H-1617 · PASS · no code, test, config or package changed since try 1 (diff vs 62935672: only API Contracts.md differs in brain/05-Services), so try 1's suite results stand and were not re-run.

- **H-1617 Accept:** the Changelog has `- v1.97 (2026-12-22, H-1615)` (no endpoint or document shape change; `take()` for the 0.0.8 shape and half-placed givers, the clamp, *default, proposed*, H-1616); the "Marks per place" heading names H-1615 and v1.97. Pass.
- **Version 1.97 everywhere:** frontmatter, heading, section note, changelog, Session Log all say 1.97; no other 1.97 use, earlier changelog ends at v1.96.
- **Text vs code and note:** 3 cases (0.0.8 shape: unmarked first then f, p, fp, no place deltas; half-placed: COPY-109 steps in the trade only; clamp) match `takeMarks`, `clampToCounts` and the "Trades with marks not (yet) placed" note; H-1616 row exists.
- ***Default, proposed*** label kept in the note, the changelog and the heading context.
- **Brackets:** added lines have 25 "(" and 25 ")", 0 "[" and 0 "]".
- **CRLF:** 2266 CRLF, 0 bare LF, 0 bare CR.

**Lessons used:** L-025 (retired; version check done as asked), L-001 (no spec changed), L-033 (contract text vs code), L-030 (no PNG change).
