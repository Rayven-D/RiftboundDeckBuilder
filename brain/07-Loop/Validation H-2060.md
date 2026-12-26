---
tags: [loop, validation]
updated: 2026-12-26
---
# Validation H-2060: floating Next and endless lists

Branch `loop/next-button-endless-lists`, HEAD `f24777c9`. Specs: [[Deck Import]] DECK-173, [[Card Search and Filters]] SEARCH-083, [[Friends and Visibility]] FRND-093. Brief: [[Brief H-2060 Floating Next and Endless Lists]].

## Verdict: FAIL (tests and one spec sentence; no wrong behaviour found)

## Accept
| Point | Result |
|---|---|
| 1. Floating Next, DECK-173, ACs 91 to 93 | Pass |
| 2. Endless card searches, SEARCH-083, ACs 37 to 39 | Fail: F1, F2, F3 |
| 3. Friend's Collection, FRND-093, AC 50 | Pass |
| 4. Beyond RJ's words marked *default, proposed* | Pass |

## Checks run
No tests were run by the validator (the PC's test slot belonged to other sessions). Runs reused from the builder; logs read, and the `web/`, `data/` and `services/` trees of each CI commit match the named commit.

| Check | Result |
|---|---|
| Browser and emulator set, run 51915206221 | Reused (`6df4f707`): 40 of 40 jobs, `--retries=0`. The only two crosses are the `test.fail` cases for H-2063 |
| Friend's Collection emulator, lint, `types:e2e`, run 51916108500 | Reused (`96a87820`): 8 of 8 |
| Types, lint, build, run 51915171463 | Reused (`6df4f707`): green |
| Unit tests, run 51914722618 | Reused (`5873fc4f`): 5455 passed, 1 todo, 340 files; speed tests 2 of 2. Later `web/` changes are one emulator test file |
| Test names | DECK-173, SEARCH-083, FRND-093 and ACs 37 to 39, 50, 91 to 93 are named; content gaps below |
| V-008 | Reused, as above |
| V-010, V-011, V-012 | No hit in the added app code |
| V-009 | Pre-check; its two pin FAILs are the bookkeeper's (board row H-640) |
| L-002 | No unhandled error. `NG0956` 319 messages and `NG0912` 1, not traced to a base run (run 14 had fewer `NG0956`) |
| L-007 | MUSTs with no test title in the three specs are older rows, none from this item |
| Speed figures in Open question 27 | Match run 51914570338, machine 2. Machine 1 was quicker before and after (0.7 to 0.9 s to 0.2 s) |

**Not run, needed before a PASS:** the full browser set on HEAD. Among those not in the chosen set and touched by this change or near it: `new-deck-draft-h1829.emu`, `guide-back-after-save-h1834`, the camera scan files that open the picker (`camera-scan-strip-h1569`, `camera-scan-extra-h1780`). `displayed-cards-h1892.emu` 5 of 5 was reported without saved output. The scan change is the picker's list only, so the two AC 61 batches are for the orchestrator to decide.

## Failures
- **F1, traceability (SEARCH-083 (a), (e), AC 39; SCAN-054, SCAN-101).** Input: AC 39's "Given the scan picker or the Your Displayed Cards picker with focus on the last card listed, an arrow key stays on it and Tab reaches the button". Expected: a test that fails when this is wrong. Actual: none, in either picker. The scan picker has no unit or browser test of its new list at all, so nothing fails if it lists 60 cards for ever. It has its own template and scroller, so the Add cards tests don't cover it. (The code reads correct.)
- **F2, traceability (AC 38).** Input: "When the text, a filter or the sort changes, the first 60 of the new result show". Expected: tested. Actual: only the text and **My cards** are changed by any test. Dropping the filters or the sort from a list's query would pass everything.
- **F3, spec-drift (L-036; SEARCH-083 (e)).** `endless-list.ts` `press()`: a mouse press that takes the last batch moves focus to the first new card. (e) says "pressed by mouse it adds 60, focus stays" and says nothing about the last batch, where the button goes.

## Notes, not failures
- H-2061, H-2062 and H-2063 don't block. H-2061's cause is still unproven; keep its row open. DECK-173 (h) names 390 and 320 only, so H-2062 is outside it.
- No browser test of automatic loading in the trade and Displayed Cards pickers: they use the shared Add cards body, so this doesn't block.
- AC 37's "the only requests are pictures" and "nothing is announced" are not asserted.
- `04-UI/Decks Components.md` still says the results render 60 at a time with a "Show more cards" button.

## New rows proposed
| ID | P | Owner | Item | Accept |
|---|---|---|---|---|
| H-2064 | P1 | builder | Tests for F1 and F2 | Scan picker: more than 60 matches load more, a new query starts at 60, arrows stop at the last card listed and Tab reaches the button. Displayed Cards picker: the same arrow and Tab case. A filter change and a sort change start at 60 in the Add cards body, the deck editor and the guide. Each fails with its behaviour removed |
| H-2065 | P1 | spec-writer | SEARCH-083 (e): a mouse press that takes the last batch (F3) | (e) says where focus goes then, matching the build |
