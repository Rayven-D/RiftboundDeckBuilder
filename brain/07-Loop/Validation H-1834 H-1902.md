---
tags: [loop, validation]
item: H-1834, H-1902, H-1833, H-1832, H-1831, H-1830, H-1907, H-1908
date: 2026-12-25
verdict: PASS
---
# Validation H-1834 H-1902 H-1833 H-1832 H-1831 H-1830 H-1907 H-1908

## Pass 1, reading only
Branch `claude/board-run-11-guide-notices-775df7` at `990ef7f0`, base `5ad16006`. Nothing was built or run except git, grep, the pre-check script and a small script around its AC matching. No test is counted as passed. "PASS" means passes by reading, subject to GitHub.

| Item | Verdict |
|---|---|
| H-1834 | **FAIL** (one spec sentence; the Accept itself reads as met) |
| H-1902 | PASS, one Accept line still open |
| H-1833 | PASS |
| H-1832 | PASS |
| H-1831 | PASS, the test is the proof and has no result yet |
| H-1830 | PASS |
| H-1907 | PASS (run) |
| H-1908 | PASS |

## Failures (no board rows filed, as asked)
| Item | Category | Check | Expected | Actual |
|---|---|---|---|---|
| H-1834 | spec-drift | [[Deck Import]] DECK-165 (c) and AC 81 against `deck-editor.ts` (`leave` and the `NavigationCancel` handler) | New deck opened from Decks; browser Back on the guide's first step, "Keep editing", then Save; Back shows Decks ("the page the guide was opened from", AC 81 names "Keep editing") | The router's default cancel handling (`canceledNavigationResolution` "replace") writes the editor's address over the Decks entry, because the leave warning has no history entry of its own (`app-dialog.ts`, a dialog opened during a navigation). After Save, Back shows the page before Decks, or leaves the app if there is none. It still leaves New deck. The loss of the entry is older than this change; the sentence that promises otherwise is new, and the accepted limit there names only a hand-edited address. The unit and browser tests use a link for "Keep editing", never Back |

Fix options: name this case in the accepted limit and narrow AC 81, or keep the entry. Confirm in a browser.

## Checks done
- **H-1834, read against the router and the dialog history code.** Save from a middle step or Review, after a reload, from the full editor, after a dialog, after "Keep editing" by a link, Save with no change, a redirect from `load()`, Forward afterwards, component destroyed half-way and no `popstate` within 1 s: each ends as described, apart from the failure above. A same-address traversal ends in `NavigationSkipped`, and the router clears `currentNavigation` then, so `routeSettled` does not hang.
- **Unit specs:** they do not use `SpyLocation`. The browser testing module provides the fake navigation (synchronous traversals; a push drops the forward entries, as a browser does), so both new H-1834 unit tests can plausibly pass. Its history is not jsdom's history, which the dialogs use.
- **H-1833:** every `rules.ts` violation with a `cardKey` (LEGAL-001, 002, 004, 005, 007 to 012, 014 to 018) is stopped by `fitsZone`, `guideAllows` or the one-card rules in `guideRules`. LEGAL-006 and LEGAL-019 name no `cardKey`. A rules change while the guide is open sends the draft to the full editor. The sentence holds.
- **H-1832:** `rulesOnly` needs `data.sort`, which only the guide's sheet sets; other hosts unchanged. The new clause is marked *default, proposed*.
- **H-1902:** the selector has three classes against Material's two. With our names Material ends both states on its 200 ms timers, as the style comment says. A swipe still sets `animation: none` inline, which wins. Reduced motion keeps the global 0.01 ms rule.
- **H-1830:** the note in `app.config.ts` and the helper `e2e/console-errors.ts` exist; exactly one message is left out.
- **H-1907, run:** on a temporary checkout of `0310bc98` (base `a2833008`, 25 s) the new script warns "new AC 38 has no test title" for SPEC-001. On the current tree SPEC-001 AC 38 counts as titled. Old and new matching compared over 1,242 ACs: 96 counted before and not now (sampled: titles of another spec), 8 new. They warn only when an AC is new.
- **H-1908:** SPEC-020 Open question 52 (b), Fact 15, SPEC-007 ACs 109, 112 (Jarvan IV half) and 114, the PRICE AC, SYNC-162 (b) and the `deck-import.ts` comment are corrected; no behaviour changes.
- **Spec and e2e files, type reading:** no missing import, fixture field or wrong helper signature found. Nothing has type-checked them.
- **Lessons:** L-001, L-003, L-007 (every MUST DECK-151 to DECK-172, SEARCH-074, SYNC-162 and DECK-098 is in a test title), L-011, L-014, L-035, L-036, L-037, L-041, L-043 (no new shared place). V-012: no `RGAPI-` in code; no address or PC path in the added lines.

## Notes, not failures
- H-1834: `leave` has no guard against a second call. Save with no change does not set `saving`, so a very quick second press on Review's Save could go back twice. Older code was harmless there. Not reproduced.
- H-1834: Discard still leaves the guide's steps in the history; the row asks only about Save.
- H-1832: the new clause is not named in an Open question of [[Card Search and Filters]]; the H-1829 entry names the Filter and sort button only in general. Add it with the version number at the last merge.
- H-1902: the style comment says the 200 ms timers outlast the animations; `notice-in` takes 220 ms. No visible effect by reading. A closed notice now stays, invisible, up to 200 ms (before: 75 ms).
- H-1830: the browser test cannot show that the skipped-transition line was logged at all, so it can pass without exercising the filter. Other e2e files still have their own console listeners.
- H-1907: a new AC titled without any spec ID, in a file whose opening comment names none, will warn.
- H-1908: other comments in `notice-snack-bar.ts` and `fill-notices.ts` still say "View deck"; SPEC-020's Summary still names `RAD-179*/167`, true until the price function is deployed.

## Waits for GitHub
- All items: types, lint, build, unit tests.
- H-1834: the two page specs, `guide-back-after-save-h1834.e2e.ts` at 390 and 1440 (the reload case shows that a real browser walks back across a reload), `guided-deck-h1829.e2e.ts`.
- H-1902: `notice-motion-h1902.e2e.ts`, `notice-dialog.e2e.ts`, `notice-top-bar-h1460.e2e.ts`, `brief-checks.spec.ts`. **Open:** the short-drag test accepting only `notice-out` comes with the last merge of `dev`.
- H-1833: `guided-deck.spec.ts`, `guided-deck-page.spec.ts`.
- H-1832: the unit test and the SEARCH-074 browser test.
- H-1831: `add-deck-sheet-scroll-h1831.e2e.ts` (the item's Accept).
- H-1830: `console-errors-h1830.e2e.ts`, `collection-places.e2e.ts`, `guided-deck-h1829.e2e.ts`.
- Version numbers, pins and changelog lines of the new spec text come at the last merge of `dev`.

## After pass 1 (the author, not yet validated)
- H-1834: DECK-165 (c) names the browser Back case as accepted (*default, proposed*), AC 81 says "Keep editing" on a link. The lost entry itself is older and app-wide: proposed row H-1970.
- H-1834: `leave` ignores a second press while the first one still goes back.
- H-1832: named in the Open question of [[Card Search and Filters]]. H-1902: the style comment is corrected. H-1830: the test also logs the one line that is left out.

## Pass 2
`0b759820` (merge of `87f04b4d` and `a6dae29e`, board run 9 with `dev` `98eb5dc4`). By reading only: git, grep, the pre-check (PASS, 0 fail, 0 warn) and read-only views of GitHub runs. All eight items: **PASS by reading, subject to GitHub.**

| Item | Verdict | Checked |
|---|---|---|
| H-1834 | PASS | The pass 1 failure is closed: [[Deck Import]] DECK-165 (c) names the browser Back case as an accepted limit (*default, proposed*) and AC 81 says "Keep editing" on a link. `if (this.held()) return;` is right: `held` is set before the first await, so a second press does nothing, and the new unit test expects the walk back once |
| H-1902 | PASS | `notice-dialog.e2e.ts` accepts only `notice-out`: the last Accept line is written |
| H-1833 | PASS | The banned-card test opens the Problems list first; the toggle it presses exists |
| H-1832 | PASS | Named in the Open question of [[Card Search and Filters]] |
| H-1831 | PASS | Unchanged; run 9 takes `overflow: hidden` off the floating button and adds a hover strip, neither touches the scroll place by reading |
| H-1830 | PASS | The filter leaves out only "Transition was skipped", with or without "AbortError: ", a final dot, or ". New ViewTransition started". Other reasons, stack traces and page errors still count |
| H-1907 | PASS | Unchanged since pass 1 |
| H-1908 | PASS | Unchanged; now versioned |

- **Merge:** [[My Collection]] ACs 112 to 115 are all there. `git diff a6dae29e 0b759820` holds only run 11's own web changes, so run 9's `styles.scss`, filter sheet and `page-fab.ts` rules stand; none of them undoes run 11's.
- **Versions and changelogs:** SPEC-006 0.43, SPEC-007 0.58.1, SPEC-010 0.49.1, SPEC-014 0.10.1, SPEC-020 0.10.1 and SPEC-021 0.4.2 match the Spec Index; each line says what the diff does, and nothing is written as RJ's decision.
- **GitHub, all before the merge:** guide and notice browser files, units (`112467ac`) and the console test are reported green by their jobs; the counter-proof is red as meant. The type jobs of runs 51886717206 and 51887079868 are red: among the browser-test files the one error is in `e2e/notice-swipe.ts` (`animationName` on `Event`), a file run 11 does not change.

### Notes, not failures
- **Before the PR:** DECK-165 (c) cites H-1970, and the Handoff Board has no such row yet. File it, or drop the number.
- `held` is never cleared. If the last navigation to the deck fails (for example the page's code can't be loaded), Save does nothing more; links, Back and Discard still leave, so nobody is trapped.
- The old line "moved again at the H-1422 merge, 2026-12-14" on the Handoff Board was rewritten with today's version numbers.

### Open (never counted as passed)
- The last round on `0b759820` (run 51887825236 was still running) covers everything above on the merged state.
- `new-deck-draft-h1829.emu.ts` has not run on the PC.

## Results after pass 2 (added by the author, from the test runs)
- **GitHub, merged state `0b759820`** (outside `brain/` and `CLAUDE.md` the same as `ae2b358f`): run 51887825236: types, lint, build, 5136 of 5136 unit tests, 87 browser tests in 10 files. Run 51887959983: 62 browser tests in 8 more files, 1 skipped on purpose (a screenshot test). The type check of the browser tests is red for one line that was already in `dev` (`e2e/notice-swipe.ts`, `animationName`); run 7 fixes it.
- **On the PC, `37bab1bd`:** `new-deck-draft-h1829.emu.ts` passed, 1 of 1, on the emulators, against a finished build with the emulators configuration, not `ng serve`. A first try with `ng serve` was stopped for lack of memory and has no result.
- **Time from Save until the guide is gone** (H-1834; GitHub, development build, before the merge): 390: 229, 195, 332 ms, then 196, 180, 196 ms; 1440: 222, 213, 210 ms. No other step showed and the page did not scroll.
- **H-1970** is filed with the run's notes on the Handoff Board.
