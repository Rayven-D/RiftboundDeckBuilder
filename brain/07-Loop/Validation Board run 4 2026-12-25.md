---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board run 4 2026-12-25

H-1880 to H-1893 · `loop/board-2026-12-25-run4` at 944dfea9 (code and tests as at 0507c244), base dev 92c972e5 · **IN PROGRESS, see "Final pass" for the verdicts, and "H-1893 again" at the end for H-1893.** First pass, by reading only: H-1887 fails, H-1892 has one approval to clear up, the other twelve show no fault and wait for the runs.

Nothing was run here except the pre-check: no tests, build, types, lint, servers or browsers.

## Checks
- **Pre-check:** PASS, 0 fail, 0 warn. CHECK lines (consumer specs) looked at; no contradiction found in the live specs searched.
- **Author's results, relayed, output not opened here:** rules 153 passed, functions 225 passed and 1 skipped at 2ce40d51 (nothing in rules, functions or shared code changed since); unit 4826 of 4828 at a514f96e, both faults since fixed; the changed unit files 1269 of 1270 at 189e55e4, the last fixed in a2b635e7; types and lint 0 errors at 189e55e4.
- **L-007:** every new MUST ID has a test title naming it. Without one: FRND-060, TRADE-002, 035, 067, 096, 097; none is new in this run.
- **L-011:** failed for the privacy lines (H-1896).
- **L-014:** the replaced phone navigation words are left only in history, in struck text and in two old notes (see Notes).
- **V-010 to V-012:** no Firebase import added outside the adapters, no API key in the diff.

## Items (by reading)
| Item | So far | What is missing |
|---|---|---|
| H-1880, H-1881 | no fault found | runs, pictures |
| H-1882 | no fault found | runs, above all the emulator files with the real listeners |
| H-1883, H-1884 | no fault found | runs, pictures at 390 and 1440 |
| H-1885, H-1886 | no fault found | sizes in a browser; the own Deck page must look unchanged |
| **H-1887** | **FAIL** (H-1895) | the fix, then the runs |
| H-1888 | no fault found | `friends-two-user.emu.ts` test 3b measures it |
| H-1889, H-1890, H-1891 | no fault found | runs |
| H-1892 | code, rules and server sound; **approval of the privacy lines unclear** (H-1896) | runs, that answer |
| H-1893 | no fault found | widths, 200 % text, both themes, signed in and out |

## H-1892, looked at hardest
- **Hidden, no longer owned or never owned:** can't come out. The server keeps a pick only if that card and that printing are in the collection the friend may already see (`shared/friend-view.ts`, `buildFriendView`), so a crafted document gains nothing. Only `cardKey` and `printingId` are copied out.
- **Non-friend:** the friend edge is checked before any of the friend's data is read. Nobody but the owner can read the document.
- **At most 3:** in the rules and again on the server.
- **Deletion:** `deleteSocial` deletes the document; the tests cover it, a second delete too.
- **Privacy text:** the three changes match SYNC-174 (f) word for word and match what is shared.

## Shared parts, other screens
- Card search shell, collection tile and card search: the new inputs default to the old behaviour. The Collection and Wishlist pages have no changes.
- The own Decks and Deck pages now use shared parts taken out of them. The markup matches the old one and `deck-detail.spec.ts` is unchanged; that nothing looks different needs the runs and pictures.

## Failures
1. **H-1887 · spec-drift · FRND-074 (a), FRND AC 39 · H-1895 (builder).** Expected: a friend's empty Collection, Decks and Wishlist show the framed block "with a heading". Actual: the text is passed as `[message]`, so there is no `h2` and the block has no name: `friend-collection.ts:104`, `friend-decks.ts:65`, `friend-wishlist.ts:97`. No test asserts the heading there.
2. **H-1892 · provenance (L-011) · H-1896 (spec-writer, needs RJ's answer).** Expected: an approval that RJ's quoted words support. Actual: the H-1894 row says RJ approved the three privacy lines with "the friends stuff looks good"; SYNC-174 (f) and changelog 0.47 say they still need his approval, and SPEC-018 has those words as being on the design. The words don't mention privacy.

## Open until the runs are in
Main browser set, emulator files, speed tests, full unit suite and build at 0507c244; pictures of the real app at 390 and 1440, both themes.

**Not measured by a browser test, also after the runs (L-037):** SYNC AC 140 and 141 for the signed-out bar, the dark theme, and 200 % text at 390 and 360 (the tests use 320); the own Deck page before and after. Pictures or a hand check can cover these.

## Notes (cosmetic, no rows)
- RJ's H-1893 words are quoted in two ways: "i like in those screenshots" (board) and "also i do like in those screenshots" (specs).
- SYNC-192 (h) lets the web build go at any time; H-1894 wants it last because of the privacy page.
- [[Friends Page Build H-832]] and [[Brief H-830 Friends and Trades]] still describe Friends in the phone account menu, with no pointer to H-1893. [[API Contracts]] still says "the tab bar's fourth `li.tab-account`".
- Picker test "⋮ is missing only when the server refuses; a failed read keeps it" asserts only the refusal; the next test covers the rest.
- `trade-line-details.ts` names H-1884 for TRADE-021; it is H-1883.
- `friends-page.html` keeps its own tab links; the brief asked for one shared component.
- Two sentences are in no spec: "No cards with a printing" and "Your collection couldn't be read. Nothing was changed.".
- After the 20 s write limit the picker says it couldn't save, while the write may still land.

## Proposed ledger line
`Board run 4 (H-1880 to H-1893) | in progress | by reading: 1 FAIL (H-1887 spec-drift, H-1895), 1 provenance (H-1892, H-1896), 12 open for the runs`

## Proposed lesson
When a spec lists several states for one shared component ("with a heading"), grep every use of the component and check which input each passes; a block without its heading looks nearly right and has no accessible name.

## Second pass
At 520134e1, by reading and from saved results; nothing was run here except the pre-check (PASS, 0 fail, 0 warn). **No item fails. 11 pass; 6 pass once a named check is in** (H-1880, H-1882, H-1885, H-1887, H-1889, H-1893).

### Results used
- **GitHub run 51835030748, log opened here.** It tested cbc53468 plus five test-workflow files, nothing else. Unit 4879 of 4879, speed 2 of 2; main browser set 483 passed, 1 skipped; `motion.e2e.ts` 24; prices 15; `friends-two-user` 10 of 10 in each of 3 tries; `trades-two-user` 1 of 1 in each of 2 tries; camera files passed (6 skipped); types, lint and build green. No retries.
- **The red job:** 47 type errors in `fake-camera.ts`, `marks-compat-h1559.emu.ts` and `redesign-h788.e2e.ts`. This branch changes none of the three (H-1781).
- **Since that run:** only `friend-space.scss` (520134e1).
- **PC, output opened:** `displayed-cards-h1892.emu.ts` 5 of 5; the two H-1897 probes. **PC, as relayed:** rules 153, functions 225 passed and 1 skipped at 2ce40d51; confirmed that `functions/`, `shared/`, `firestore.rules` and the rules tests haven't changed since.
- **L-002:** the unit log has NG0955 (duplicate keys, `move-dialog.spec.ts`) and NG0912 (test shells), both in files outside this change; no unhandled error.
- **Pictures:** the four sheets, 390 and 1440, both themes, all from before 520134e1.

### Verdicts
| Item | Verdict | Evidence, or what is missing |
|---|---|---|
| H-1880 | PASS once checked | Missing: the bar stays in view when scrolled, at 1440 and 390, on Collection and Wishlist. Search, filter, sort, no match and Clear are tested |
| H-1881 | PASS | unit tests and pictures; the browser test covers search |
| H-1882 | PASS once checked | Missing: the Accept in a real browser, all Firestore requests blocked, then unblocked, on both tabs. Only unit tests with replaced listeners exist (L-041) |
| H-1883, H-1884 | PASS | brief and drawings; `trades-two-user`, pictures |
| H-1885 | PASS once checked | Missing: a 20-character name at 390 (the test's name is short), and that nothing moves when the cards arrive. The title row itself is measured |
| H-1886 | PASS | pictures and `friends-two-user` 2b; the own Deck page's tests pass unchanged |
| H-1887 | PASS once checked | Missing: the small check of 520134e1 and a picture of the gap. The failure of the first pass is fixed (H-1895) |
| H-1888 | PASS | `friends-two-user` 3b, three times |
| H-1889 | PASS once checked | Missing: focus on the `h1` after Send trade and Send counter-offer in the real app. The unit test only imitates the page change, and the two-user test checks focus after closing a notice, not after Send. Accept and Remove are unit tested |
| H-1890 | PASS | unit tests for both parts |
| H-1891 | PASS | `friends-two-user` 2b at both sizes, pictures |
| H-1892 | PASS | 5 of 5 with the new rules and functions; privacy lines approved. Deploy is H-1894. A picture of a tile with picked cards is still to be looked at |
| H-1893 | PASS once checked | Missing: the signed-out bar, and 200 % text at 390 and 360, in both themes. 320 with 200 %, widths, long name and focus are tested; 390 signed in is in the pictures |
| H-1895 | PASS | three `[heading]` and one test that asserts `h2`, name and no `p` on all three pages |
| H-1896 | PASS | "yes", with the question it answers, stands in SYNC-174 (f), H-1894, changelog 0.47 and [[Privacy Notice Draft]] 0.13; the built notice holds the three lines |
| H-1897 | PASS | new test passed twice on GitHub, six button kinds; real app: 0 of 5 presses opened before, 5 of 5 after, on two trades |

### Notes (no rows)
- **520134e1, one small case:** on a friend's Wishlist with no match the count is only spoken, so nothing shows before "Read-only", yet the chip still moves in by 8 px. The rule's comment says it starts the line then.
- **H-1897:** the test doesn't cover "disabled buttons and reduced motion unchanged". By reading: the rule is off under reduced motion and skips disabled Material buttons; a disabled plain button rose before too and now also gets the invisible strip. On the old build only the first kind (Material filled) is shown to fail.
- **Pictures:** the run that took them failed at the picker step, because the script looked for a tile name that isn't there. So no picks were saved, and the friends list correctly shows three Legends.

- **Not covered by these verdicts:** while this pass ran, uncommitted edits appeared in this worktree that put the release marker back in the privacy notice's "Last updated" line (SYNC-174 (f), AC 145, the notice, two test files). They follow from SYNC-174 (c) and SYNC-101 check 2, which the first pass missed. After the commit, `privacy-page.spec.ts` and `privacy-notice-checks.spec.ts` have to run again before H-1892 is closed.

### Proposed ledger line
`Board run 4 second pass (520134e1) | 11 PASS, 6 PASS once checked, 0 FAIL | H-1895, H-1896 closed | open: sticky bar, blocked network, 20-character name, focus after Send, 520134e1 check, signed-out and 200 % bar`

### Proposed lesson
An Accept that names a real condition (network blocked, a 20-character name, scrolled) needs a run or picture with that very condition; list the condition beside the test that has it before calling the item passed.

## Final pass
At c4a4031e, by reading, git and saved output; only the pre-check was run here (PASS, 0 fail, 0 warn). **16 of 17 pass. H-1893 fails on one sentence of SYNC AC 141**, about the page and not the bar.

### Commits since the second pass
- **52517a2d:** the "Read-only" chip now starts the line when the count is only spoken. By reading; no picture of that case.
- **b9d8dbf1:** "Last updated" holds the release marker, "Effective" is unchanged, and SYNC-174 (f), AC 145 and both test files agree. The release check fails until the date is set, as intended.
- **Merge aec1e360:** in `card-search.ts`, `trade-screen.ts` and `trades-two-user.emu.ts` the changes of both runs are there in full, with nothing added. No conflict marks in the repo. My Collection 0.55, Wishlist 0.3.5; pins pass the pre-check.
- **Merge c4a4031e:** brain only.

### Results used (output opened here)
- **GitHub run 51847405389** (aec1e360 plus five test-workflow files), green: unit 4974, speed 2; main browser set 494 passed, 1 skipped; `friends-two-user` 10 of 10 three times; `trades-two-user` three times; `stand-in-label` 2; prices 15; both AC 61 batches 84 of 84; lint and build. One known failure, H-1779. The idle-heat file was skipped.
- **PC, at the tip:** displayed cards 5, password 16, scan sign-out 4, marks 9, all passed. The new app on dev's rules and functions: no ⋮, tiles and friend pages work, no errors.

### The four steps that failed in the first check run
- **H-1885, script fault:** it measured hidden actions, which have size 0.
- **H-1880, script limit:** the bar left with its list because the Wishlist held one card. In the second run the script made the list 3,000 px tall and the bar stayed at 64 px. A really long friend's Wishlist was not tried.
- **H-1889, inconclusive:** Send was never reached, so it says nothing about focus. The old script isn't saved, so the cause can't be checked. The second run reached both Sends and focus was on the `h1`.
- **H-1882 trades, follows from H-1889:** no trade had been made, so none could come back.
- **Missed in the same run:** the H-1893 step printed the page's extra width but never tested it, so it said OK (see below).

### Verdicts
| Item | Verdict | New evidence |
|---|---|---|
| H-1880 | PASS | the bar stays in view on both pages, 1440 and 390 |
| H-1881, H-1883, H-1884, H-1886, H-1888, H-1890, H-1891 | PASS | as in the second pass, again at the merge |
| H-1882 | PASS | requests blocked: loading rows, then the banner, never "none yet"; both lists came back by themselves |
| H-1885 | PASS | a 20-character name and both actions on one row; the section links stay at 200 px while loading |
| H-1887 | PASS | the gap is in the pictures, both sizes and themes |
| H-1889 | PASS | `h1` after Send trade and after Send counter-offer |
| H-1892 | PASS | a tile with picked cards seen; notice marker right; old server safe |
| **H-1893** | **FAIL**, one sentence of AC 141 | the bar itself is right in every case measured |
| H-1895, H-1896, H-1897 | PASS | tests in the full round; fix on and off measured on one button |
| H-1898 | stays open | floating Add and lifted cards: 0 of 60 frames moved on three rows; the control button with the fix off moved in 59 |

### Failure
**H-1893 · SYNC AC 141 · signed out, text at 200 %.** Expected: "the page has no sideways scroll". Actual on `/`: the page is 107 px too wide at 390 and 122 px at 360. Signed in on `/friends` it fits with the same bar, and neither run changed the Home page, so Home's own content is the likely cause, probably older than this branch (not measured on dev). **To close:** a row for Home at 200 % text, and AC 141 limited to the bar; or fix Home here.

### Notes (no rows)
- The tail of the "g" in "Sign in" is cut off in the bar, at 100 % and 200 % (`account-menu.ts`, `.account-tab .tab-label`: hidden overflow with line height 1.2). The rule is older than this branch.
- With requests blocked on Trades, the banner stands above the loading rows from 0.4 s to 10 s, because the History read fails at once.
- On Friends the banner came after 10.5 s in one run and 14.7 s in the other.

### Proposed ledger line
`Board run 4 final pass (c4a4031e) | 16 PASS, 1 FAIL | H-1893: SYNC AC 141, Home scrolls sideways signed out at 200 % text`

### Proposed lesson
When a check script prints a measurement, make sure it also tests it. "OK" only covers what is asserted: read the printed numbers against the requirement.

## H-1893 again
At 36fa1084, by reading and saved output; only the pre-check was run here (PASS, 0 fail, 0 warn). **H-1893 PASS, H-1841 PASS.** AC 141 was not changed; Home and the account label were.

### SYNC AC 141, sentence by sentence
| Sentence | Proof | Not proven directly |
|---|---|---|
| Only the four tabs' part scrolls sideways | 320 at 200 %, signed in: `wishlist.e2e.ts`. 390 and 360 at 200 %, signed in and out: the list scrolls (145 and 175 px) and the account part lies outside it ("CHECK bar" lines) | 320 signed out |
| Scrolled to either end, the account tab's box is the same (±1 px) and fully visible | both ends at 320, signed in: `wishlist.e2e.ts` | 390 and 360 were measured at one end only; by reading the same holds, as the account tab isn't in the scrolling list |
| A soft edge or a partly shown tab marks each side with more | both edges at 320, by class; seen in the pictures at 390 and 360, both themes | nothing else |
| No scrollbar shows | the pictures; the style hides it (`app.scss`) | no test asserts it |
| The page has no sideways scroll | Home, signed out: 390, 360 and 320, both themes, three tries. Friends and Trades, signed in and out, at the three widths | Decks, Collection, Wishlist and signed-in Home at 200 %; Friends and Trades in one theme |
| No label is cut or overlapped | the four tabs at 320; "Sign in" at 390, at 100 % and 200 %, with the tail of the "g"; pictures at 390 and 360. A long username is cut on purpose (SYNC-191 (d)) | overlap is only seen, not tested |
| Each tab is at least 44 × 44 px | all five at 320, signed in; the account tab at 390 and 360 is at least 111 × 128 px | the four tabs at 390 and 360; they are never narrower than at 320 |

The gaps are the same markup and styles in another size, theme or sign-in state, so they don't hold the row back. ACs 140, 142 and 143 stand as in the final pass.

### Evidence
- **GitHub 51858682535** (bfe254dd plus test-workflow files): new tests 4 of 4 in three tries; home 14, hero 4, motion 24, wishlist 12, tab switch 3; unit 4974, speed 2; types, lint, build. Red: R-32 (below) and the two counter-proofs, as meant.
- **Counter-proof 1** (old Home): red with the very 107 px at 390 found in the final pass. **Counter-proof 2** (old account tab): red at 100 %, the tail 0.6 px outside the box. Each stops at its first case. The Friends and Trades test passes with and without the fixes: it guards, it proves no fix.
- **GitHub 51859200844** (36fa1084): `redesign-h789` 6 of 6, types, lint. That commit changes only this test, so the first run still counts.
- **The full browser set was not run again** after bfe254dd; the files for the changed parts were.

### R-32: not weaker
The requirement is one baseline for all labels. The test compared the labels' boxes, which now differ by the 2 px of room under the "g". It now compares the text itself, and still checks the same size and weight, so it measures the baseline more directly. A label that really sits lower still fails.

### H-1841
All six cases fit, the whole fan is on screen, and at 390 and 360 normal text looks as before (test and pictures). By reading: at 320 px normal text the fan's cards are now about 106 px wide instead of 112; the Accept names 390 and 360.

### Notes (no rows)
- Home Page 0.2.4 is marked *default, proposed*, but no open question there names it (L-011). AC 10 misses a comma after "no horizontal scrolling".
- H-1842 (a wrapped button text runs over its edge) shows in the "after" pictures; it is older and has its own row.

### Proposed ledger line
`H-1893, H-1841 (36fa1084) | PASS | second try; Home fits at 200 % text, account label whole`
