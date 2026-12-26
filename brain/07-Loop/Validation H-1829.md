---
tags: [loop, validation]
item: H-1829
date: 2026-12-25
verdict: PASS
---
# Validation H-1829 (guided New deck)

## Pass 1, reading only
**Verdict: FAIL** (5 failures; the rules, limits and kept draft read as correct).

Branch `claude/guided-deck-builder-c684d7`, compared with `923eea6d`. Asked for at `3d94bd3a`; two commits (`31959ece`, `8ae0c92f`) landed during this pass, their diff was read too, so this covers `8ae0c92f`. Nothing was run: no build, type check, lint, tests, browser or emulator. Failures below come from reading the code and need a browser check where marked.

## Failures
| # | Category | Where | Expected | Actual | How to reproduce |
|---|---|---|---|---|---|
| 1 | code-bug | `deck-editor.ts`, `guideHost.change` and `step` | DECK-155 (c): no jump after a choice. DECK-153 (a): a step that needs a Legend counts as no step | With `?step=main` (or any later step) and no Legend, the Legend step shows. Choosing a Legend makes that address valid, so the page jumps to Main Deck and skips Chosen Champion | Open `/decks/new?step=main`, choose a Legend. Reached by browser Back after Save or Discard, or a reload with test data |
| 2 | code-bug (confirm in a browser) | the same, with `dialog-history.ts` `trackDialogBack` | DECK-165 (c): Back goes one step back, and from the opening step it leaves, with the question | The step is written to the address only at the first change. If that change is made in a dialog, it replaces the dialog's history entry and the entry with no step stays below. Back then opens the first unfinished step | `/decks/new`, press a Legend's picture, "Add to Legend", close, press Back: Chosen Champion shows instead of "Discard changes?". Also with Card details or the Deck sheet on `/decks/:id/edit` |
| 3 | spec-drift | `deck-editor.ts` line 524 | DECK-151: heading **and tab title** read "New deck", then the Legend's name | The tab title stays "New deck". The test checks it only before a Legend is chosen | Choose a Legend, read the tab title |
| 4 | spec-drift | `privacy-notice.md` line 5 | Privacy Notice Draft 0.13: "Last updated" becomes the release placeholder when the paragraph is added (as H-1622 did) | Still "Last updated 2026-12-23", so the release check would not ask for a new date | Open `/privacy` |
| 5 | accessibility (confirm in a browser) | `editor-search.ts`, both "Show all cards" buttons | Focus stays somewhere useful (WCAG 2.4.3) | The pressed button is removed and nothing takes focus | Main Deck on My cards, Tab to **Show all cards**, Enter |

## Checks
| Check | Result |
|---|---|
| DECK-151 to DECK-168, SEARCH-074, SYNC-091, 103, 141 against the code, clause by clause | read; failures 1 to 4, rest match |
| Limits: tiles, deck list, Card details, Move to, double press | no way past found; all go through `addBlock`, `guideAdd` or `guideMoves` on the current draft |
| Kept draft: Save, Discard, Start over, sign-out, other tab, other account | reads correct at `8ae0c92f`. At `3d94bd3a` a deck still on screen could be saved under the next account; `31959ece` fixes it |
| Leave question | query-only steps don't run the guard; no second question found |
| Full editor | optional inputs only; without them the old markup and handlers run. New for a new deck: Back to steps, the kept draft and its line, as specified |
| Every DECK-151 to DECK-168 and AC 71 to 83 is named in a test (L-003, L-007) | yes |
| RJ's words and *default, proposed* labels (L-011) | no wrong claim; no Open question for the defaults of SPEC-005 0.51, SPEC-010 0.46 and SPEC-014 0.9.2 (row below) |
| V-009 new wikilinks, V-010, V-011, V-012 (`RGAPI-`) | pass by grep |
| `he` or `him` for RJ | none added |

## Notes
- DECK-154 says the Sideboard is always complete and a finished step shows a check. The build shows its number while empty (the brief's drawing). The spec should say which.
- Not in the spec: "12 runes is the limit.", "1 copy is the limit.", "No cards for this step."
- A kept draft with a card the card data doesn't know is ignored and then deleted at once. API Contracts says ignored; DECK-166 (c) doesn't list this removal.
- Review's problems are plain text, not links to the card (DECK-117, which DECK-164 cites).
- Each step is a history entry, so Back after Save walks through empty New deck pages.
- "Max" and "Full" are not part of the button's accessible name (WCAG 2.5.3). The names are the spec's.

## Left for pass 2
Type check, lint, build, `npm test` (with a scan for `NG0` codes), the full browser run, `new-deck-draft-h1829.emu.ts` on the emulators, failures 1, 2 and 5 in a real browser, AC 83 at 1440, 768, 390 and 320 in both themes (only 320 has a test, and none checks the last tile), keyboard only, the Deck sheet's scroll position, reduced motion, 200 % text, older browser tests that open New deck.

## Pass 2, reading and GitHub logs
**Verdict: PASS PENDING** the runs under "Still to run". All 5 failures of pass 1 are fixed, each with a test that would catch it. No new failure found.

Read at `5d45eb2a`, compared with `8ae0c92f`. Nothing was run in this pass.

### Pass 1 failures
| # | Fix | Test that catches it |
|---|---|---|
| 1 | An address whose step can't show is replaced with the step shown (`nameStep`) | `guided-deck-page.spec.ts` "DECK-153 (a) DECK-155 (c) AC 71": `?step=main`, choose a Legend, still Legend |
| 2 | The step is written before a step change, and after a dialog has closed and its history entry is gone | browser test "DECK-165 (c) AC 81" (Legend chosen in Card details, Back asks "Discard changes?"), and a unit test for the opening step |
| 3 | Tab title follows the name, and is set again after each step change | title asserts in the AC 78 and AC 81 unit tests |
| 4 | "Last updated" is a release marker | `privacy-page.spec.ts`, `privacy-notice-checks.spec.ts` |
| 5 | Focus moves to **All cards** (all three Show all cards buttons use it) | focus assert in the AC 76 unit test (jsdom, not a browser) |

### Results reused (logs opened)
Each run's commit is the named commit plus workflow files only (`git diff --stat` checked).

| Run | Commit | Result |
|---|---|---|
| 51837569603 | `1c52a25f` | Types, lint, build pass. Guide test 10 of 10 in each of 6 runs. deck-editor 3, sheet-height 4. Main browser set, 8 parts: 490 passed, 1 skipped (`redesign-h788` screenshots). Friends 8, trades 1, stand-in label 2, prices 15 |
| 51836765207 | `5c712f22` | Unit 4730 and speed 2 pass, no unhandled errors. decks-copy-h1422 10, redesign-h789 6. The run itself is red: the guide test failed 1 of 3 (footer over Next at 390) |

- **Unit, decks-copy and redesign-h789 from `5c712f22`:** acceptable. Up to `1c52a25f` only `guide-view.scss`, the guide's browser test and one spec line changed. After that only the privacy date line and its two unit files.
- **Emulator runs on the author's PC:** `new-deck-draft-h1829` 1 of 1 and `camera-scan-signout` 2 of 2 are reported, but no output or exact commit was given, so they are **not verified**. Since `a71fc1db` nothing changed in `kept-draft.ts`, `kept-draft-guard.ts`, `browser-stores.ts` or `app.ts`; `deck-editor.ts` changed only in waits, Start over's included.

### Waiting code (`nameStep`, `settled`, `mayOpen`, `moveOn`, `whenSettled`)
No deadlock found: `nameStep` waits for open dialogs, and `settled` skips it while one is open. `naming`, `moving` and `opening` are reset in `finally`. After leaving the page `settled` gives false. The bar is sticky at every width; its phone rule and the tab bar share the 40rem limit.

### Notes (small, none blocks)
- `guide-actions.ts` `chooseLegend` works out the new deck before the wait. A change made during the wait would be lost on **Change Legend**. The wait is a few frames, so a person can hardly do it.
- `deck-editor.ts` `save` ignores the answer of `settled()` before the "changed in another tab" question, so that question can still open after the user left. The late question itself is older than this item.
- `canLeave` now waits before its question. A second Back or link press in that wait could open the question twice. Not reproduced.
- A change made in a dialog reaches the address only when the dialog closes. On the opening step a reload with the dialog still open comes back at the first unfinished step, not the same one (DECK-166 (b)).
- The "same moment" browser test checks one dialog and a living tab, not that the dialog came after the step change. It would catch a missing wait only through a Chromium crash, and runs at 1440 only. Nothing tests the wait for the leave question, Start over, Test draw or Change Legend.
- New `NG0956` console warnings (development only) in 24 places of the guide's unit run: `guide-view.html` builds a new element per step on purpose.

### Still to run
- `privacy-page.spec.ts` and `privacy-notice-checks.spec.ts` on `5d45eb2a` (they read as correct).
- `new-deck-draft-h1829.emu.ts`, `camera-scan-signout.emu.ts` and `whats-new-h1507.emu.ts` on the final code, output kept.
- AC 83 and brief section 14: 768 px has no guide test at all. The last tile, a focused button behind the bar, a whole deck by keyboard only and both themes have no evidence at any width. Sideways scroll is checked at 320 on every step, at 390 and 1440 on Review only.
- Pictures of the final layout.

## Pass 3, reading, logs and pictures
**Verdict: PASS PENDING** the runs after the merge with dev and the points without evidence below. No failure found.

Read at `30f9d024`, compared with `5d45eb2a`. Nothing was run in this pass.

### Results reused (outputs opened)
Each run's commit is the named commit plus workflow files only.

| Output | Commit | Result |
|---|---|---|
| Run 51840543753 | `4e28723c` | Unit 4733 and speed 2 pass, no unhandled errors; types, lint, build pass. Guide test red in 2 of 3 tries: "too wide" at 768. After it only `guide-view.scss`, one comment and the guide's browser test changed, so the unit result is reused |
| Run 51841282111 | `30f9d024` | Types, lint, build pass. Guide test 13 of 13 in each of 6 runs, 768 and 1024 included. sheet-height 4 |
| Emulators, the author's saved output | `30f9d024` (last line of the output) | new-deck-draft-h1829 1, camera-scan-signout 2, whats-new-h1507 7; none failed. Closes the "not verified" of pass 2 |
| Main browser set, friends, trades, prices | `1c52a25f` | from pass 2. The waits and the clip came later, so the run after the merge is needed |

`NG0` codes: the known `NG0956`, and `NG0955` twice in `move-dialog.spec.ts`, a file this item does not touch.

### The new code and its tests
- **Change Legend:** the count and the change are worked out again after the wait. The unit test would fail without it (it expects one card fewer).
- **`canLeave`:** only the latest leave asks. The unit test would show two dialogs without it. Left: a leave still waiting does not look again at `leaving` or `changed()`, so a Save that finishes in that wait could be followed by the question. A few frames; read, not reproduced.
- **`save`:** stops when the page is left. No test covers this line.
- **Clip below 64rem:** the 768 test failed without it and passes with it.
- **"Last tile focused":** the browser itself scrolls a focused button into view, so this can pass without the scroll padding. It shows the result, not the rule.
- **Whole deck by keyboard:** real keys from the Legend to Save, at 1440 only. It tabs on when focus is not on an Add button, so it does not prove that focus stays. That is asserted elsewhere: a tile at its limit (browser, 390 and 1440), Add and − (unit), the heading after a step change (both).

### Pictures of `30f9d024` (author's saved output, 15 of 55 viewed)
Seen: 390 light and dark, 320 light, 1440 light. In none does the bar lie on the last tile at the end of the page.

- **No name under three-across tiles on phones:** breaks nothing. DECK-160 (f) and brief section 10 ask for the name only on Legend, Chosen Champion and Battlefields, and those show it. "2 missing" in place of "Own 3" is DECK-161 (a).
- **320 x 640:** breaks nothing. At the top of the page the Main Deck shows about 45 px of the first tiles, and the Legend step with a Legend chosen shows none. No requirement sets a minimum, and the brief lets the heading scroll away.
- **Deck sheet at 320:** Main Deck names are cut to about three letters ("Ahr…" three times in a row), so only the small picture tells them apart. At 390 they read well. No requirement forbids it; a row is proposed.
- **1440:** the search bar's faded edge covers a thin strip of the deck list's border. Looks only.

### AC 83 and brief section 14: what has evidence
| Point | Evidence |
|---|---|
| Bars, last tile, focused button, sideways scroll per step | browser test at 320, 390, 768, 1024, 1440, light only |
| Dark | pictures at 390 only; none at 320, 768, 1440. No browser test in dark |
| Keyboard only | 1440 light; none at other widths or in dark |
| Rules that can't be loaded, unreadable collection | unit tests |
| Legal deck per domain pair, limits, no cards owned, Legend change, Back, reload, storage | unit and browser tests (passes 1 and 2) |

**No evidence at all:** 200 % text at 390 (brief section 11), contrast, reduced motion, a screen reader, the page's scroll position after the Deck sheet closes (DECK-155 (g)), the on-screen keyboard on a real phone (brief section 10), pictures at 768.

### Still to run
After the merge with dev: types, lint, build, `npm test`, the main browser set with friends, trades and prices, the guide test, and the three emulator tests if the merge touches sign-in, storage or `deck-editor.ts`.

## Pass 4, reading only
**Verdict: FAIL** (5 small failures: one in high contrast mode, one of missing tests, three in documents). The rules, limits, steps, saving and kept draft read as correct, and nothing the earlier passes checked was lost in the second look.

Read at `bd0cae5d`, compared with `56698e5e` (the end of pass 3) and with dev at `528490c8`. Nothing was run in this pass.

### Failures
| # | Category | Where | Expected | Actual |
|---|---|---|---|---|
| 1 | a11y (from the code, confirm in a browser) | `guide-view.scss`, the `forced-colors` block, `.tag[aria-current]` | DECK-168 (d), WCAG 2.4.7: focus on a tag can be seen | In high contrast the current tag always has the 2 px Highlight outline. That rule is more specific than the app's `:focus-visible` ring, so the current tag looks the same with and without focus |
| 2 | traceability | AC 83, 86, 89 | Each point of the AC is tested or has saved evidence | Four points have neither: the panel stays under its card's row when the window goes from four to three columns; after a reload the panel opens once more and nothing new is in session storage; Review's **Save** has `aria-busy` while saving; the chain in forced colors |
| 3 | docs | `API Contracts.md` line 1577, and its 1.115 changelog line | Describes the build | Names `EditorResultView.guide`, `EditorSearchContext.guide` and `app-editor-row [guide]`. The second look removed them; only `EditorCardData.block` is left. The `tools` option of `app-card-search` and the sort of the filter sheet are not named |
| 4 | docs | `Your Decks Ownership View.md`, last line | The link to the older changelog on its own line | The merge joined it to the 0.49.1 entry: "(SPEC-023 Open question 2).History: …" |
| 5 | spec-drift | `Accounts and Sync.md` line 1836 | Every *default, proposed* clause is in an Open question (L-011) | SYNC-161 (j), a notice over the top bar on wide screens too, is in no Open question. The Summary (line 37) also still says only phones do this |

### Results reused (logs opened)
| Run | Commit | Result |
|---|---|---|
| 51874700471 | `bd0cae5d` plus 4 workflow files | Finished during this pass, all green. Guide browser test 31 of 31 in each of 3 runs; unit 5057 and speed 2, no unhandled errors; types, lint, build; deck-editor 4 |
| 51873214446 | `078f0797` plus the same files | notice-top-bar 20, notice-dialog 10, count-badge 7, wishlist 13, wishlist-overlay 7. Only guide files changed after it, none of which these tests check |

`NG0` codes: the known `NG0956` and `NG0955`, and `NG0912` from two test-only components in `account-header.spec.ts`, not this item.

### The changes after `078f0797`
- **Two across at 200 % text:** the fix works. At 320 the column is 8rem. With three across the card was about 104 px high and the 64 px corner covered its middle; with two it is about 168 px high and the middle is free by about 20 px. Just above the 9.75rem limit, three across still leaves the middle free by about 1 px. The new test would fail without the fix, and the old one did in 3 of 3 runs.
- **Empty Sideboard:** "Optional" on Review and in the deck list, and a check only once the four steps before it are complete, "Next" right after Battlefields. Code, DECK-154, DECK-164, DECK-172, AC 89 and the brief agree; the unit and browser tests check it.
- **List dots:** 1.25rem of padding keeps them inside.

### Checks
| Check | Result |
|---|---|
| DECK-151 to DECK-172, SEARCH-074, SYNC-091, 103, 141, 161 (j) against the code, clause by clause | match, except failure 1 |
| Brief A1 to A10: every function has its new place | yes. Around the cards at 390 there are 11 controls by reading; no test counts them |
| Every one of these IDs and AC 71 to 89 is named in a test | yes; the points in failure 2 are missing inside the tests |
| Points left open by passes 1 to 3 | closed: a leave that waits looks again at `leaving` and the changes; Save on a page that was left has a test; 200 % text, contrast, reduced motion, dark at 320, 768 and 1440, the place after the Deck sheet closes, whole names in the deck list |
| Pre-check WARN 1 (changelog lines) | every entry is still there, word for word: 0.48 and 0.49 moved to the archive. Only the line break of failure 4 was lost |
| Specs that cite SYNC-161 or SEARCH-074 | none contradicts them |
| RJ's words and *default, proposed* (L-011) | no wrong claim; failure 5 |

### Notes
- `styles.scss` line 624: the rule for the guide's old bottom bar (`.step-body`) matches nothing any more, and its comment describes a bar that is gone. It can go.
- `guideRemove` still handles runes; no screen reaches that part since rune rows have no Remove.
- DECK-170 (a) says "every step" shows two across in a narrow column. From 64rem the Battlefields rule (three) would win. That needs a very narrow column in a wide window, so it is hardly reachable.
- The brief (A3) says "Max" stands in the tag; DECK-159 leaves it out on a card narrower than 5.2rem. The brief doesn't say so.
- The 200 % text test covers a point of AC 85 but names only AC 84.
- The 0.51 entry of SPEC-005 names pins SPEC-010 0.46 and SPEC-014 0.9.2; the live pins are 0.48 and 0.9.3. For the last merge, with the version numbers.

### Still to run
- After the fixes: types, lint, build, `npm test`, the guide browser test.
- The main browser set with friends, trades and prices, `sheet-height` and `decks-copy-h1422`: last run at `30f9d024` or earlier, before the second look and the merge with dev.
- The emulator tests `new-deck-draft-h1829`, `camera-scan-signout` and `whats-new-h1507`: last run at `30f9d024`. `deck-editor.ts` and the draft test changed since.
- By hand: forced colors, a screen reader, the on-screen keyboard on a real phone.

## Pass 5, reading only
**Verdict: FAIL** (2 small failures, both one line in a document). No failure found in the code or the tests. Nothing is lost or doubled by the merge.

Read at `5d85f35e`, the merge of `14525b06` and board run 5 (`693a428d`). Nothing was run in this pass. `14525b06` and `5d85f35e` are **not tested yet**: the last full green run is on `bd0cae5d`.

### Failures
| # | Category | Where | Expected | Actual |
|---|---|---|---|---|
| 1 | docs | `Card Search and Filters.md` line 375, the 0.9.3 entry | "Builder: with [[Deck Import]] 0.42" | Says 0.41. That number now belongs to H-1843 (the count tag) |
| 2 | docs | `Accounts and Sync.md`, Summary, **Notices** | On wide screens a notice on New deck can't be swiped (SYNC-162 (c)) and an open dialog makes room for it (SYNC-161 (c)) | The sentence starts with "on phones, and on the guided New deck at every width" and goes on "never moves a dialog and can be swiped away". Read as written, both also hold for New deck on wide screens. The line of `14525b06` brought this in |

### The five failures of pass 4 (`14525b06`)
| # | Result |
|---|---|
| 1 focus in forced colors | Fixed. The current step has a 3 px border, and the outline is only the focus ring. The new test, at 390 and 1440, would fail with the old outline |
| 2 four points without a test | Fixed. All four have a test: the panel from four to three columns, the panel once more after a reload with no new session storage key, `aria-busy` on Save, forced colors. Each checks the behaviour itself |
| 3 API Contracts | Fixed. It names `EditorCardData.block`, `tools` and `sort` |
| 4 the joined line | Fixed |
| 5 SYNC-161 (j) as an Open question | Fixed. The Summary change led to failure 2 above |

The old `.step-body` rule is gone from `styles.scss`; nothing used it.

### The merge (`5d85f35e`)
- **Lost text:** each side's added lines were compared with the result by script, with the version numbers folded. All are there. The few that differ are joined lines (the `board:` list, the Notices line) or carry new pins.
- **Code:** no web or functions file was changed on both sides. Outside the guide's own files the result is run 5's.
- **Numbers:** SPEC-001 0.12.0, 005 0.52, 006 0.42, 010 0.49.0, 014 0.9.3, 020 0.10.0, Privacy Notice Draft 0.14 and API Contracts 1.115 agree in the frontmatter, every pins line and the Spec Index. Failure 1 is the only old number left for this item.
- **Acceptance criteria:** no clash. SPEC-006 has 71 to 89 for the guide; SPEC-010 has 146 to 149 for the swipe.
- No conflict marks are left.

### A notice on New deck: place and swipe
- SYNC-161 (j), SYNC-162 (c), `styles.scss` and `notice-snack-bar.ts` agree. The place is set by the page (`app-guide`), the swipe by the width (40rem) and a touch or pen. Failure 2 is only the Summary.
- **The new test is sound.** At 390 the notice follows the finger and closes. At 1440 the same drag moves nothing and OK closes it. The place check at 1440 would fail without (j). At 390 the phone rule gives the same place, so there it does not prove (j).
- "Choose a Legend first." stays until OK, so it can't close by itself during the test.

### Run 5 against the guide
Nothing disturbs it. The notice change acts only after a touch drag on a phone; a normal press on OK works as before. The rest is the camera scan and one corrected printed number in the stand-in list.

### Notes
- SYNC-161 (j) has no acceptance criterion of its own, and SPEC-006 and the brief don't mention it. Two browser tests and one unit test name it.
- SYNC-161 (i) (3) still says "Above 40rem nothing changes"; (j) right after it states the exception.
- Pre-check: the warning that AC 147 has no test title is wrong; two tests in `notice-dialog.e2e.ts` name "AC 146, AC 147". The Card Data Model warning is run 5's.

### Still to run
- The full run on `5d85f35e` (ordered, not in): types, lint, build, `npm test`, the guide browser test with its new cases, `notice-top-bar-h1460`, `notice-dialog`, the main browser set with friends, trades and prices, `sheet-height`, `decks-copy-h1422`.
- The emulator tests `new-deck-draft-h1829`, `camera-scan-signout` and `whats-new-h1507`, on the PC.
- By hand: forced colors, a screen reader, the on-screen keyboard on a real phone.

### After pass 5
The author fixed both document lines as proposed. No code or test changed after `5d85f35e`.
The author also found one line that passes 4 and 5 missed: DECK-168 (d) still asked for a 2 px `Highlight` outline on the current tag in forced colors. The spec now says the 3 px border that the code and its test have.

## Pass 6, final verdict
**Verdict: PASS once two things are done:** (1) `new-deck-draft-h1829.emu.ts`, `camera-scan-signout.emu.ts` and `whats-new-h1507.emu.ts` are green on this app code, output kept; (2) the brief's line on forced colors is corrected (below). No failure found in the code or the tests.

Read at `41099f67`. Nothing was run in this pass.

### Failure
| # | Category | Where | Expected | Actual |
|---|---|---|---|---|
| 1 | docs | `Brief H-1829 Guided Deck Builder.md` line 62 (A2, which DECK-168 names for the looks) | The current tag has a 3 px `Highlight` border instead, no outline, as in DECK-168 (d), the code and the test | Still "each tag a 1 px `CanvasText` border, the current one also a 2 px `Highlight` outline". `14525b06` changed the code; passes 4 and 5 and the author's own fix missed this line |

### Checks
| Check | Result |
|---|---|
| `5d85f35e` to `41099f67` | Only `brain/` changed. The run on `5d85f35e` counts for this commit |
| The two lines of pass 5 | Fixed: SPEC-014's 0.9.3 entry says 0.42; the Notices line of SPEC-010 keeps "never moves a dialog" and the swipe to phones |
| DECK-168 (d) | Matches `guide-view.scss` (1 px, current 3 px, no outline) and the forced colors test at 390 and 1440, which also checks the focus ring |
| Other text left behind by `14525b06` | None besides failure 1: the old names in API Contracts and `.step-body` are gone everywhere |
| Pre-check | PASS, 0 fail, 0 warn |

### GitHub run 51877742535 (logs opened)
Commit `1114659a` is `5d85f35e` plus five `.github` files. All 45 jobs are green.

- Unit 5100 and speed 2, no unhandled errors. Types, lint and build pass. The build has one budget warning: `app.scss` is 1 byte over.
- Main browser set, 8 parts: 516 passed, 1 skipped (`redesign-h788`, screenshots only). `sheet-height` 4, `decks-copy-h1422` 10, `notice-dialog` 17, `notice-top-bar-h1460` 27 and `deck-editor` 4 are in it, all passed.
- Guide test 35 of 35 in each of 3 tries. `prices-h1513` 15.
- Camera files: one failure, `camera-scan-low-confidence-h1710`, "not before 2.5 s of sharp frames". The workflow lets only that test with that message through (H-1779). Eight measurements skip themselves unless asked for: all of `camera-scan-idle-heat-h1608` (1), 6 in `camera-scan-extra-h1780`, 1 in `camera-scan-star-h1900`.
- `NG0` codes: the known `NG0956`, `NG0955` and `NG0912`.

### Friends and trades (not in this run)
Last green at `1c52a25f` (pass 2). A new run is not needed for this item. Since then it changed two things those pages use:

- **The search bar and the Filters sheet.** The new layout and the Sort section are options that only the guide sets. Without them the search field has the same markup, now from a template, and the sheet keeps its title "Filters". The main set tests both on Collection and Wishlist, on this code.
- **`styles.scss`.** The new notice rule works only on a page with `app-guide`; the other rule is gone again.

Functions, Firestore rules and the sync code are the same as dev's. Other changes to friends and trades since `1c52a25f` came from dev with their own items; this pass did not open their results.

### The Accept
| Point | Evidence |
|---|---|
| From a Legend to a legal, saved deck, phone and desktop | Guide test at 390 and 1440 |
| The rule check agrees | The same test, and AC 80 (each domain pair), read in pass 3 |
| Tests named by requirement ID | Passes 1 and 4 |
| Validated | This pass, with the two conditions |

Every "Still to run" point of passes 2 to 5 is covered, except the three emulator files and the hand checks. Forced colors has a browser test, not a look by a person.

### Notes
- Not done by anyone: a screen reader, and the on-screen keyboard on a real phone.

### Both conditions met (added by the author)
**Verdict: PASS.**
- Emulator files on `41099f67`, whose app code is that of `5d85f35e`: new-deck-draft-h1829 1 of 1, camera-scan-signout 4 of 4, whats-new-h1507 7 of 7. None failed or was skipped. The author ran them on the PC and kept the output.
- Brief line 62 now says the 3 px border.
