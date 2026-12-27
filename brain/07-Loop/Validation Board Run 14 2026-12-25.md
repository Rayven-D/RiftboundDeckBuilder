---
tags: [loop, validation]
updated: 2026-12-25
status: done
---
# Validation Board Run 14 2026-12-25

H-1956, H-1970, H-1931, H-1971, H-1846 part (2) · `loop/board-run-14-small-fixes` at ee733a6e · **FAIL: H-1956. PASS: the other four.** H-1845 and H-1846 parts (1), (3) were not validated. **Later: H-1956 PASS on 9a420084 ("Retry 2"); H-1845 FAIL, then PASS on d7e33277 ("H-1845, Retry 2").**

## Verdict
| Item | Verdict | Why |
|---|---|---|
| H-1956 | FAIL | The search closes and the write ends once (tested). No test shows either notice of AC 35 on the Collection page, and none swipes down |
| H-1970 | PASS | Browser tests pass with the fix and all 7 fail without it, on ee733a6e |
| H-1931 | PASS | PRICE-071 and AC 46 say which copies count; built, with pure and page tests |
| H-1971 | PASS | Two tests titled SPEC-003 AC 82: the review with its chips, and the written marks, Card Inbox and notice |
| H-1846 (2) | PASS | No NG0955 in the unit log; with the fix undone the Move dialog test fails |

## Failures
| Item | Category, check | Expected | Actual |
|---|---|---|---|
| H-1956 | traceability, L-003, L-041 | AC 35: closed while it saves, the usual notice "Added 2 copies of 1 card." shows with Undo; given the write fails, its message shows as a notice. Close, Escape, Back, **a swipe down** and the backdrop close it. Accept: "a failure shows as a notice" | `collection-add-dialog.spec.ts` replaces the commit and `failedAfterClose`. It checks that the callback gets the message, not that anything shows. No test calls the page's callback (`collection-page.ts:2267`): an empty function would pass types and all tests. No test reads the success notice after a close. The close tests cover Escape, Back, Close, ✕ and the backdrop, not the swipe. The code is right by reading, which is not a pass |

## H-1956
- `mayClose` and the after-save branch match `set-checklist-dialog.ts`. The five list actions stop while busy, as SEARCH-065 (e) says.
- The builder's "13 of 31 fail without the fix" has no saved log and was not used.
- Specs: SEARCH-065 (e), IMP-082 (c), the Summary, AC 35 and Open question 23 agree. No live note still says the search stays open while it saves. All marked *default, proposed*.

## H-1970
- Read `refused-back.ts` against `dialog-history.ts` and `app-dialog.ts`. The leave question opens during a navigation, so it adds no history entry of its own. A dialog's own Back is a skipped navigation, which clears the state. Two quick Backs and a Back during the way back are tested. A redirect cancel keeps the state until its end. No fault found.
- AC 90: each When/Then has a test (browser; the trade editor and the guide also in unit tests). "Without the Navigation API" is tested only as "does nothing"; the old replace behaviour is what the fix-off browser run shows.
- The trade editor test goes Back only, not Forward. The code path is shared.

## H-1931
- Every caller of `placeTotal` and `collectionTotal` passes `known` (both on the Collection page). Deck and Wishlist totals are untouched.
- The deck chip clause of AC 46 is tested through `deckTotals` and `deckChipName`, not on a page; that code did not change.

## H-1971
- The review test hands the dialog its rows, and does not press **Add 3 copies** on the scan screen. Building those rows from a scan list is covered by the AC 209 browser test in `camera-scan-promo-h1765`.

## Checks
**Reused, from GitHub** (logs read; each test commit differs from the named commit only in `.github/`):
- Run 51902588591 (78668e04): 5350 unit tests in 331 files, 2 speed tests, types, lint, build; 355 browser tests passed (58+43+54+46+9, guided-deck 35, camera-scan-h1229 52+51, refused-back 7); `trades-two-user.emu` 1. Its one red job is the fix-off proof.
- Run 51903549588 (ee733a6e): `refused-back-h1970` 7 passed with the fix, 7 of 7 failed with it off; types and lint passed. ee733a6e changes only that e2e file since 78668e04 apart from H-1845's files and a note.
- Proofs: 51902611026 (Move dialog, 1 failed), 51902633218 (8 failed in three files), 51902655511 (guided deck, 1 failed).
- L-002: no unhandled error, no NG0955. NG0912 (2) and NG0956 (602, `track identity`, mostly `set-checklist-dialog.spec.ts`) in the output; not traced to a base run.

**Run here:** `precheck.js` (2 FAIL, both Handoff Board H-640 pins, for the run's final report). No new Firebase import, no `RGAPI-`. No test, build or browser on this PC.

## Notes
- The set checklist's `failedAfterClose` on the Collection page (`collection-page.ts:2315`, H-1101) has the same gap.
- Not checked: where focus lands when the search is closed while saving on an empty collection, where the button that opened it goes away once the write lands.

## Retry 2
H-1956 at 9a420084 · **PASS**

- **The failure is closed.** `collection-page.spec.ts` now opens the real page, with the real import service, and holds the write open. For the search and the set checklist it reads both notices after the close: "Added 2 copies of 1 card." with only **Undo**, and "Couldn't save your collection. It wasn't changed. Try again." with only **OK**. The write runs once; after a failure nothing is added. The swipe down has its own two close tests, on the phone sheet (AC 35).
- **The tests catch the fault.** Proof A (failure notice and focus undone): the 4 named tests fail, 107 pass. Proof B (focus always moved): only "focus moved to `<body>` stays there" fails, 110 pass. The two success-notice tests have no such proof.
- **New code, `read()`** (L-035, L-036, read only). Its one condition, focus inside the empty state, is the case SPEC-003 IMP-072 describes: the empty state's button "has just been replaced by the grid: then to the floating button". The check sits after the last `await`. `refocusAfterDialog` never takes focus from a real element. If the write lands while the dialog still has the focus, the dialog's own close handler does the same job. It is shared, so the set checklist gets it too (tested). It also acts when cards arrive from another tab or a sync.
- **Is 80 of 355 browser tests enough? Yes.** Since the full green set on 78668e04, app code changed only in `read()`, and that does nothing unless the empty state has the focus. The 11 files include the ones that fill an empty collection from the add menu, search and checklist. The files left out that name the empty state (`redesign-h789`, `tag-editor`, `camera-scan-h1229`) never fill it from its button. No browser test covers the new focus move; the page tests do.

**Reused, from GitHub** (logs read; each test commit adds only `.github/` files): 51904630669 (5365 unit tests in 332 files, 2 speed tests, types, lint, build), 51904701454 (80 browser tests: 45 + 35), 51904648141 and 51904667080 (the proofs, on 93866765 and 3d2ebe8b). No unhandled error; NG0912 and NG0956 as before.

## H-1845
At 3077ded5 (script unchanged since 93bb5a81) · **FAIL** (try 1)

| Accept | Result | Evidence |
|---|---|---|
| One command with a file name runs `new-deck-draft-h1829` to the end on the laptop | Pass | Author's saved output of one run: 1 passed, "Script exited successfully (code 0)", one line per step |
| With too little free memory it stops and says so | **Not shown** | No saved output, and no test |
| Afterwards no server or emulator it started is left | Pass after a normal end | Same output: "ports 4320, 9099, 8080, 5001 are free" |

| Category, check | Expected | Actual |
|---|---|---|
| traceability, L-037 | Saved output of (a) a start with too little memory (`E2E_START_GB=9999`): the message, exit code 2, nothing started; and (b) a real run stopped by the memory watch (`E2E_STOP_GB=9999`, a small `E2E_STOP_SECONDS`): the message, exit code 2, ports free, build folder gone | Both are only the author's word; (b) was tried with stand-in processes. The unit tests cover the timer and the process list, not the refusal, the exit code or the clean-up. The code reads right, which is not a pass |

- Read: no fault found. It ends only processes that descend from its own, checked by start time, and deletes only its own temp folder. File names are checked against the `e2e/` folder before they reach a shell.
- The run used `E2E_START_GB=4.2`, not the default 4.5. The note says so.
- The saved output has no command line and no exit code of the script itself.
- [[Browser Tests]] says the run started with 4.4 GB free; the output shows 4.50 before the first step and 4.41 before the app build.
- Known limit, in the note: a forced end of the script on Windows skips the clean-up.

**Reused:** GitHub 51902910436 (93bb5a81) 5 script tests, also in the full unit run above; the author's run on this PC (9a420084). **Run here:** `precheck.js` (2 FAIL, both Handoff Board H-640 pins, for the bookkeeper), `RGAPI-` and Firebase import searches (none new). No test, build, server or browser.

## Renumbered in the merge with run 13 (2026-12-26)
Run 13 took SPEC-014 0.11.1, AC 35 and Open question 23 first. For H-1956 these are now **0.11.2, AC 36 and Open question 24**; the text above keeps the old numbers. No wording changed.

## H-1845, Retry 2
At d7e33277 · **PASS**. The script, its types, its tests and the static server are unchanged since 93bb5a81 (`git diff`).

All from the author's saved output of real runs on the laptop (3f475cd7), each with command line, exit code and what was left:

| Run | Result | Left afterwards |
|---|---|---|
| `E2E_START_GB=9999` | "build not started: 4.05 GB memory free, 9999.00 GB needed", exit code 2 after 1 s | no port, temp folder or program |
| `E2E_START_GB=3.9`, watch at 125 s | Both builds ran, then "test not started: 3.68 GB memory free, 3.90 GB needed", exit code 2. A real shortage, not the planned watch stop | the same: nothing |
| `E2E_START_GB=3`, watch at 25 s | "stopped: free memory was under 9999.00 GB for 25 s", exit code 2, during the app build; node, esbuild and the build folder were there at 18 s | the same: nothing |

- **Is a watch stop with the emulators running needed? Not for the Accept.** It asks that the script stops and says so with too little memory, and that nothing it started is left. Try 1 asked for one real stop by the watch, and that is shown. The full run shows the emulators gone after a normal end. A forced stop with the emulators up stays untested in a real run; the process list that finds a Java program whose parent has ended has a unit test. [[Browser Tests]] says so openly.
- The new text in [[Browser Tests]] matches the three outputs, and the start memory is corrected to 4.5 GB.
- Not run or checked again: tests, builds, H-1956 after the merge.
