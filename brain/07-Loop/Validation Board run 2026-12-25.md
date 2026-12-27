---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board run 2026-12-25

2026-12-25 · H-1455, H-1461, H-1538, H-1547, H-1550, H-1583, H-1741, H-1748, H-1749, H-1750 (`loop/board-2026-12-25-10items` at 72c1414f, base 7ccad73f) · after Retry 1: all 10 pass, and so does H-1820 (first try: 8 pass, 1 fail (H-1461), 1 not run (H-1741)) · L-001, L-002, L-003, L-007, L-011, L-014, L-020, L-035, L-036, L-037, V-008 to V-012 · no wrong behaviour found

Reading-only pass on this PC: nothing was built or run here. Proof is the builder's GitHub Actions runs and saved logs.

## Checks run
- **Reuse conditions:** met. e50e54ab was run as 3b011414 (only `.github/` files differ); since e50e54ab only the Handoff Board changed; tree clean at the start.
- **Reused from the builder (e50e54ab, run 51767918473, one worker, no retries):** types, lint and build pass (580.04 kB); unit 4,367 of 4,367 and speed tests 2 of 2; emulators 43 passed; browser 444 passed, 0 failed, 1 skipped (`redesign-h788` screenshots). Camera tests not run; no scan code changed.
- **L-002:** `NG0912` and `NG0955` in the unit logs come from files this change does not touch (`account-header`, `move-dialog` and others); no unhandled error.
- **L-007:** no new MUST IDs. V-010 to V-012: no statistics, host SDK or key in the diff. Board keeps CRLF.
- **Tests not loosened:** `card-sheet` waits for the slide-in and still asks for 44 px; the AC 17 drag is the same 50 px at a set slow pace; `cold-load` and `bulk-tags` only wait; `collection-scroll` H-173 limits unchanged.

## Items
- **H-1455 PASS.** No code change (17ffda8f). The full unit logs on this branch and the other saved GitHub runs (33 logs) have `dialog-history.spec` 5 of 5 and `collection-search.spec` 14 of 14 and no "timed out". The one red run on the branch (31b6775a) failed in `gated-pages.spec`, fixed in e50e54ab.
- **H-1461 FAIL** (proof only). The style is in the shared tile and the wishlist override is gone. Ring tests pass for wishlist and Collection at 1440 and 390, and the pictures agree. The trade picker, also a host, has no test or picture of the ring. Row H-1820.
- **H-1538 PASS.** Both tests passed in two full runs and x4 alone at a6809c08. The "on the base" half was not run: AC 96's test and card dialog code are the same as on the base, and the Tab fix exists only on the branch.
- **H-1547 PASS, can close.** Its Accept asks only for passes: two full runs and 30 of 30 alone (a6809c08), and green full runs since. No cause was found and nothing changed; the row says so. A new failure needs a new row with its trace.
- **H-1550 PASS.** Two full runs, x4 alone, x10 of the whole file.
- **H-1583 PASS.** The released-name emulator test (AC 22) passed in three emulator jobs; AC 24 8 of 8 (x4). "SYNC-188 (a) to (g)" is right: SYNC-188 has clauses (a) to (g), and Open question 37 covers them in (d) to (h).
- **H-1741 NOT RUN.** The Accept is a run of one file with `--include`, which no saved log holds. The builder reports 25 of 25 on the laptop. Needs the PC (about 2 minutes).
- **H-1748 PASS.** Home at 320 px with DejaVu Sans fits (x4 and full runs); the trade picker at 1440, 1024 and 390 has no sideways scroll with it, and every chip is on one line with the normal font (e50e54ab emulators).
- **H-1749 PASS.** No layout shift at 3x slowdown, 10 of 10 (31b6775a) and in the e50e54ab full run; `skeleton-scroll` 150 of 150 (31b6775a). App code since then changed only in chip styles. The banner follows TEST-010 and TEST-030; `holdsTestCards` only reads.
- **H-1750 PASS.** `card-sheet` 170, `cold-load` 40, `bulk-tags` 30, all passed (10 times each).

## Failures
- **H-1820 | builder | traceability (L-037), H-1461:** expected: the focus ring shown fully visible in every host of the Add cards tile at 1440 and 390. Actual: measured for wishlist and Collection only; nothing for the trade picker.

## Notes
- On phones the header now has the switcher spacing while loading. If a load ends without the switcher (folders unreadable), content below would move up a little; not tested.
- The test-data banner's Change set and Remove test data can now be pressed while the cards load; a later load replaces the earlier one (by reading).
- With a normal font Home's "3 of 3 available" chip sits about 10 px further left. The new test does not check the gap between the two lower chips at 320 px.

## Retry 1
2026-12-25 · H-1461 (try 2), H-1820 (try 1), H-1741 (try 1), at 91b2c283 · **3 pass, 0 fail** · L-002, L-020, L-037

Reading only again; nothing was run on this PC. Since e50e54ab only `trades-two-user.emu.ts` and `brain/` changed, so the full browser run at e50e54ab (51767918473) is still reused. The new runs tested 199e164f plus `.github/` files only; `web/` and `functions/` are the same as at 91b2c283.

- **Reused from the builder:** types and lint pass (run 51769879645); `trades-two-user` on the emulators 3 of 3, in three separate jobs, no retries (run 51770367317).
- **Three red trades jobs in run 51769879645:** a job setup fault, not the branch. The log says `functions/lib/functions/src/index.js does not exist`; the test stopped at line 66, choosing a username, long before the ring check. The green jobs build `functions/` first.
- **H-1820 PASS.** In the trade picker at a count of 1, the test moves by Tab to Remove 1 and by Shift+Tab to Add 1, at 1440 and at 390. Each time the button has the 3 px keyboard ring and its overlay is above the ×N badge. These are the same two measurements as the wishlist and Collection tests. Without the style the overlay is 1 and the badge 2, so the test would fail (by reading; not run with the style removed). The ring sits inside the button, so its edge doesn't cut it off.
- **H-1461 PASS.** The style is in the shared tile, the wishlist override is gone, and all three users of the tile (wishlist, Collection, trade picker) are now measured at both widths.
- **H-1741 PASS.** `home-page.spec.ts` alone with `ng test --include`: compiles, 25 of 25. `card-image-plain-img.spec.ts` (3) and `variant-chip.spec.ts` (7) also pass alone. No `NG0` code in the logs.

**Failures:** none.

**Note:** the trade picker's 390 check resizes a picker opened at 1440, while the wishlist and Collection tests open at 390. The ring style has no width condition, so the result is the same.
