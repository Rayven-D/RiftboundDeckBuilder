---
tags: [loop, validation]
item: H-1829
date: 2026-12-25
verdict: PASS PENDING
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
