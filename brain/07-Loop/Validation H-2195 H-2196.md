---
tags: [loop, validation]
updated: 2026-12-26
---
# Validation H-2195 H-2196, with H-2190

Two late changes for release 0.0.10, checked together on `97f2cdda` (five commits on dev `6d9c31f3`). Opus validator, 2026-12-26.
This is the code review too.

**Final verdict: PASS for H-2195, H-2196 and H-2190 on `1bb995c1`, try 1.** The full round had two reds; both are faults of the tests, with
measured causes, and may wait for 0.0.11. The button first called "Skip decks" is now "Skip cards in decks".

## H-2195, prices are not links outside card details
| Check | Result |
|---|---|
| Collection tile, your own and a friend's | plain text that takes no press, so a press reaches the tile: it opens the card, or selects it in Select mode |
| Card details | every details view keeps its link; the link input is on by default and only the two scan places turn it off |
| Scan strip and rows | plain text; a row's price presses Change printing, the strip's price goes through to the camera view like the rest of the strip |
| Keyboard and screen reader | no extra Tab stop; the tile's name always ends with the price, and the drawn price is hidden from screen readers |
| Tests | mouse and touch, 390 and 1440, no new page and no request to TCGplayer; they expect no link at all, so they would fail with the old links |
| Privacy sentence | starts as RJ approved ("A"), every other word unchanged, the same in app and spec |

The scan screen is a reading of RJ's "Only", marked *default, proposed* with an Open question in both specs. That is right: RJ named the collection list.

## H-2196, Skip decks
| Check | Result |
|---|---|
| Never takes from a deck | places in decks are taken out before the copies are chosen. 200,000 random cases with the real functions (two cards, known and Unknown printing, unmarked, foil, promo and both, lowered numbers, every place as destination): no copy from a deck, never more than the number set, and always exactly the part of Move all that lies outside decks |
| Locked decks | left out before the question, as before, and refused again when writing |
| A deck as destination | that deck gains copies, up to what it needs; no other deck changes. The spec says so |
| Undo | puts back exactly the moves that were written, so no other deck is touched; tested with the decks compared as whole records |
| When Skip decks is missing | all copies in decks, or those outside already in the chosen place: Cancel and Move, as before |
| Other questions | `confirmDialog` still gives yes only for the action; without a second action the dialog has no new class, height or stacking. Cancel, Escape and Back count as no. *Correction:* on `97f2cdda` Escape also ended Select mode, so the selection was lost. I missed that by reading; GitHub's run found it, and `80b6543f` fixes it |
| Double press | acts once (browser test at 390 and 1440, counting the writes) |
| Delete | unchanged |

## RJ's words
Both requests, "Keep the prices shown, just don't have it linked" and "A" were found at the source, word for word. The labels, the order and the focus of the
three buttons are marked *default, proposed*.

## The last three commits
| Commit | Result |
|---|---|
| `80b6543f`, Escape | right: every menu, list, panel, dialog and the search box marks the Escape it uses, and the page now leaves such an Escape alone. An unused one still ends Select mode. The test failed without the fix at 390 and 1440 (52042805020) |
| `4bb26e63`, What's new test | right, no app change: the longer dated entry puts the sheet's handle under the "Couldn't sync." notice, which SYNC-161 (h) allows. `1bb995c1` adds tests that a drag on the entries still closes the sheet, also with the notice there |
| `1bb995c1`, label and layout | as RJ asked: "Can it say "skip cards in decks" instead?" and "And cancel will be on the far left side to be  spaciously different", both found at the source. At 1440 Cancel is at the far left, 48 px from the next button, the other two 8 px apart; on phones 24 px against 8 px. Two-button questions are unchanged |

**H-2190 can be closed.** Its Accept is tested at 1440 with and without motion: the Type menu, Sort, the Price panel and the question.
The other filter menus are the same part of the code and were not pressed one by one.

## Test rounds
| Round | Result, read in the logs |
|---|---|
| GitHub 52045592102 on `1bb995c1`: units, speed, functions, services | 5,742 passed and 1 todo (351 files); 3; 166 (8 files); 148 (11 files) |
| GitHub 52045601599 on `1bb995c1`: the touched files | 157 passed, 0 failed, with the What's new drags and the camera price test 10 times each |
| GitHub 52042833095 on `97f2cdda`: AC 61 twice | 168 of 168 |
| The red runs before it: 52042805020, 52043473480, 52044680584 | explained: Escape (app, fixed); the page's own sideways scroll and the text size measured too early, the What's new handle, and Undo pressed while the notice takes no presses yet (tests, repaired) |
| PC on `1bb995c1`, as reported: `skip-decks-h2196` | 34 of 34 |
| PC on `1bb995c1`, as reported: emulator files | 35 passed: `select-all-h2182` 6, `second-press-shell` 8, `marks-compat-h1559` 9, `friend-collection-h2060` 8, `camera-scan-signout` 4 |
| GitHub 52046316934: units, speed, functions, services again | the same counts as above |
| GitHub 52046335772: full round | 1,490 passed, 2 failed, 7 not run, 9 skipped (the known ones), 124 files. The three known limits show ✘ and count as passed |
| GitHub 52046354058: AC 61 twice | 168 of 168 |
| GitHub 52046902093: `friends-two-user` 3 times | 30 of 30, so the 7 tests that did not run are covered |
| GitHub 52049453523: the 320 px test 20 times | 20 of 20 |

**Not run on `1bb995c1`:** `password-sign-in`, `displayed-cards-h1892`, `new-deck-draft-h1829`, `friend-phone-filters-h2177` and the scanner pictures
`camera-scan-shots-h1777`. All passed for `b10ba97f`. By reading, nothing they check changed since; the nearest is the friend's tile, which
`friend-collection-h2060` and `phone-filters-h2177` cover on `1bb995c1`.

## The two reds of the full round
| Red | Cause | May it wait |
|---|---|---|
| `friends-two-user.emu.ts`:494: "locked in" where "available" was expected | The test opens the friend's first deck. When Load test data saves two decks in the same millisecond, a locked one comes first and rightly says "locked in". Measured in 52047201179: 9 green, 1 red, the red one with a locked deck first | yes. Fix: open "Generated Open" by its name |
| `stand-in-label-h1810.e2e.ts`:211 at 320 px: the "Stand-in" chip over the Select check | The test shrinks the window from 360 to 320 and measures at once. Measured in 52050096719, 5 of 5: in the first frame the chip still has its larger text and lies 8.6 px over the check; from the second frame on it is 3.1 px clear and stays so. Only a window that is being resized shows it, for one frame; COLL-145, AC 111 holds. The chip's code did not change since `97f2cdda` | yes. Fix: wait for the chip's small text before measuring |

## To correct
Both are done on the notes branch (10c7eeb0, pre-check 0 fail, 0 warnings).
1. **`docs`:** [[API Contracts]] still says the tile's price is "a link unless there is no product or Select mode is on" and that `app-price-chip` gains
   `tabStop`. That input is gone; new are `link` on `app-card-price`, `muted` on `app-price-chip`, and `chooseDialog`.
2. **`pins`:** row H-640 on the board needs SPEC-007 0.65. It is the only FAIL of the pre-check.

## Notes, nothing to do now
- A comment in `collection-select.ts` still calls the label of the second button our default; it is RJ's. Correct it with the next code change.
- The older briefs (H-1511, H-1733, H-1229, H-1640) still describe the links. The specs win; one line in each would help.
- What's new and the privacy notice are dated 2026-12-26. If the release goes live on another day, both dates and their tests change.
- Not looked at in a browser here.
