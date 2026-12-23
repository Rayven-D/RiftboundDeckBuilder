---
tags: [loop, validation]
updated: 2026-12-22
---
# Validation H-1559

Marks per place next to older versions (H-1553 to H-1559), from [[Validation H-1539]]. Specs: [[Physical Copies and Folders]] 0.11 COPY-109, [[Accounts and Sync]] 0.44 SYNC-189, SYNC-190, SYNC-118, SYNC-124, [[Trades]] 0.1.24 TRADE-084, TRADE-090, TRADE-106, [[Collection Import]] 0.37 IMP-083 (i), [[TCGplayer Prices]] PRICE-112. Checked at HEAD af014a69 on `loop/board-2026-12-14-1656` (code b9b61b44, 60521e39, docs b2d7a5e3). Raw outputs: scratchpad `final-run\val-*`.

2026-12-22 · H-1553 · **PASS** · emulator e2e, pre-fix run, code read · none
2026-12-22 · H-1554 · **PASS** · spec check, emulator e2e · none (COPY-109 and SYNC-189 let a real edit win; SPEC-015 AC 41; runs 1e and 1f keep the offline edit)
2026-12-22 · H-1555 · **PASS** · spec check, emulator e2e, pre-fix run · none (SYNC-118, SYNC-124, Open question 43, SPEC-010 AC 135; run 3d recovers on a pressed Sync now and on the next load)
2026-12-22 · H-1556 · **PASS** · spec check, emulator e2e · none (SYNC-047, SYNC-190, TRADE-084, TRADE-090; SPEC-010 AC 136, SPEC-019 AC 30; run 3e shows the deck on a fresh device)
2026-12-22 · H-1557 · **PASS** · read [[Cloud Functions]] against [[Validation H-1539]] · none
2026-12-22 · H-1558 · **PASS** · spec check, unit · none (PRICE-112: a missing document is remembered 1 hour; SPEC-021 AC 36, Open question 29)
2026-12-22 · H-1559 · **PASS** · lint, typecheck, `ng test`, `test:rules`, `test:functions`, full e2e, `e2e:emulators`, pre-fix run, code read · none

**Checks run (my own runs)**
- Lint, `tsc` (app, spec, functions), build, `ng test` 4,041, `test:rules` 138, `test:functions` 154: all pass. `e2e:emulators` 40 of 40, with all seven tests of `marks-compat-h1559.emu.ts` (runs 1e, 1f, 1g and its rollback variant, 3d, 3d after a reload, 3e, SPEC-010 AC 134). Full `npx playwright test`: 755 passed, 1 skipped, 1 load flake in a scanner test (see [[Validation H-1513 H-1514]] Retry 3, row H-1613), the sync, trade and price files all pass.
- **Do the tests fail without the fix?** Four of the seven run on the app, shared and functions code of 60e78882 (before the WIP and the fix), with HEAD's test file, in a scratch worktree (removed): Run 1g and its rollback variant fail on exactly H-1553 (Folder A `{ c: 1, m: { f: 3 } }`, expected `{ f: 1 }`); Run 3d fails on the status ("Some data couldn't be synced: decks (Compat Deck). 1 change not synced yet", expected "Synced"); Run 3d after a reload fails on the deck's `copyMarks` (undefined, expected the promo Gust). A smaller mutation (no cleaning in `cleanFolders` and `cleanPulled` only) still passes Run 1g: the COPY-109 repair also writes the clamped marks back, so two layers guard it.
- **No mark code changes owned copies:** `shared/marks.ts` `readMarks` / `readCardMarks` / `readPlaceMarks` return only marks; `relabel.ts` rebuilds a card or placement from its own `q`, `t`, `p` / `c`, `t` and takes only marks from the caller; Run 1e checks Gust still `q: 10` in the cloud, Run 3e the deck's `copies` unchanged, Run 1g "5 foils stay 5".
- **Two devices settle:** SPEC-010 AC 134 (two open browsers convert the same account; four more Sync now presses write nothing: `syncedAt` of folders, deck and collection unchanged after 5 s; no relabel left in either log): passes.
- **Rules:** `firestore.rules` unchanged since 54eb1801. A create with `lastSeenRelease` is allowed (rules test AC 129); `showPrices` is allowed only on `update()` and the client never sends it at sign-up (`firebase-adapters.ts`); sign-up and What's new emulator tests pass.
- **Release order:** [[Cloud Functions]] "Release order" has the same steps as [[Validation H-1539]] (0 safety copy, 1 indexes, 2 wait, 3 rules with a 10-minute wait, 4 all functions, 5 first price run by Force run, 6 hosting last by the merge, 7 one test account), says the same for `sync-test`, never rolls back rules, nor functions once an account has opened the new app, and gives the undo for one account; no line deploys only `syncTcgPrices` and the rules. It states the 1-hour recheck of a missing document (PRICE-112 0.2.3).
- **Traceability (L-003, L-007):** every AC the row lists is in a test title (SPEC-015 ACs 40 to 42; SPEC-010 ACs 29, 115, 130, 133 to 136; SPEC-019 ACs 29, 30; SPEC-021 AC 36; SPEC-020 AC 141 (a)); every MUST ID the build cites (COPY-109, SYNC-013, SYNC-018, SYNC-020, SYNC-043, SYNC-047, SYNC-118, SYNC-124, SYNC-189, SYNC-190, TRADE-084, TRADE-090, TRADE-106, IMP-083, PRICE-112, SCAN-108) is named.
- **Docs:** [[API Contracts]] v1.94 and [[Firestore Data Shape]] describe relabels, the shared reader and the retry; pins of SPEC-010 0.44, SPEC-015 0.11, SPEC-019 0.1.24 and SPEC-003 0.37 match the [[Spec Index]]. The stale SPEC-021 pins found in this run belong to H-1609 (row H-1612).

**Lessons used:** L-002, L-003, L-007, L-014, L-019, L-020, L-030, L-035. Held: L-001 (for these specs), L-011 (every new clause *default, proposed*, with Open questions), L-024.
