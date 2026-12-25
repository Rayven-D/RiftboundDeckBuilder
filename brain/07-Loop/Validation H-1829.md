---
tags: [loop, validation]
item: H-1829
date: 2026-12-25
verdict: FAIL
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
