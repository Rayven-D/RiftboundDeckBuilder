---
tags: [loop, validation]
updated: 2026-12-25
status: done
---
# Validation Board Run 2026-12-25-3

H-1761, H-1762, H-1777, H-1765, H-1782, H-1753, H-1755, H-1825, H-1775, H-1746, H-1484, H-1759, H-1745, H-1828 · `loop/board-2026-12-25-run3` at d9941b51, base 92c972e5 · **PASS for 13 items; H-1745 open until its check has run on the PR. See Final verdict**

Part 1 is reading only: no test, build, type check, lint or browser was run. "Holds" below means by reading.

## Failures found by reading
| Item | Check | Expected | Actual |
|---|---|---|---|
| H-1775 (code) | Accept; COLL-020; no tag moves to another card | A tag on another card's copies never excludes this card's | `tagTargets` (`core/decks/tag-targets.ts:40-48`) leaves out an id only when the catalog lists a second card for it; edits and the tile also look at who owns copies (`ownedTargets`, `tag-edit.ts:275`). Where the catalog doesn't know the other card yet, the tag reaches this card in decks, places, Fill and the Your tags filter, while the tile shows no tag. See below |
| H-1775 (test) | L-003, AC 113 | Both Fury Rune tiles selected: "Tags for 2 cards", the notice says 2 cards, Undo restores `p:SFD-R01` only | `tag-other-ids.spec.ts:198` selects one tile and checks neither text |
| H-1775 (spec) | L-014, SEARCH-036 (d), (e) | SPEC-014 agrees with COLL-020 v0.54 | It still says an entry matches by "its own tag target" only |
| H-1765 (test) | L-003, SCAN-173 (d), AC 215 | A test that the box stays after the last promo row goes | `scan-promo.spec.ts:52` checks only that a promo row gives the box; nothing tests `promoBox` (`scan-screen.ts:304`) |
| H-1765 (test) | L-003, SCAN-174 (d), (e) | Focus moves to the other box when only the focused one goes; the pair's focus ring; forced colours | No test. The older foil tests have one box only |
| H-1777 (test) | L-037, AC 217 | At 390, 360 and 320 only the stand-in's list row is taller | Checked at 320 only (`camera-scan-stand-ins-h1777.e2e.ts:128`) |
| H-1777 (test) | L-003, AC 206 | A failing read now, with a list read before: stand-ins work as with the list; with none, no error shows | No scanner test |
| H-1753 (spec) | L-036, SCAN-155 (b), SCAN-031 | The new order rule is in the spec | SCAN-155 (b) says a direction that gave something "gets its name and both filters next"; `scan-jobs.ts:85-88` starts with the code after 2 name reads. In no spec |
| H-1782 (spec) | L-036, SCAN-004 | The sheets close with the scanner | Only in API Contracts |
| H-1777 (spec) | L-036, SCAN-178 (b) (2) | No question while the card just added lies unmoved, or after a choice or a Skip | `sharedCode` (`scan-decider.ts:984`) also never asks when one of the two cards is the last card. Jarvan IV laid on Aphelios with no name read: no question at any time |

### H-1775: how a tag can reach another card
CARD-087 expects an app with an older card snapshot to read a taken id as the stand-in still.
1. Device A has the new snapshot: Riot gave `SFD-R01` to another card. Fury Rune's stand-in is stored there as `SFD-R01!fury rune`; the other card's copy as `SFD-R01`, with an exclude tag on `p:SFD-R01`.
2. Both sync to device B, whose snapshot is older. There `SFD-R01!fury rune` reads as `SFD-R01`, and no second card is known for that id.
3. On B the Fury Rune copy is excluded from decks, though its tile shows no tag. Fill takes it out of a deck there, and that is saved and synced.

Before this change B read only the copy's own id. `tag-other-ids.spec.ts` ("Fury Rune owned under SFD-R01 only, another card under SFD-R09") checks the tile, counts and edits of this state, not decks. Also on B: if the other card owns no copies, taking a tag off Fury Rune's tile removes that card's resting tag.

Everything else about lost tags holds: reading never writes, sync merge works per stored target and is unchanged, deleting and renaming are unchanged, Undo uses the targets written, and an edit leaves a target another card owns copies under.

## Items, by reading
- **H-1761, H-1762:** ACs exist for every case the rows name. Spec and code agree except the rows above. RJ's words match ADR-0017; the rest is *default, proposed* and in Open question 52.
- **H-1777:** matching, Riot first, code shapes, kept rows, the list off and the label hold.
- **H-1765:** the four kinds, 99, moves, kept list, review and commit hold.
- **H-1782:** the sheets, the review, the extra copy dialog and "Discard your list?" close with the scanner; the kept list holds the run and an Undo made over the dialog.
- **H-1753, H-1755, H-1825, H-1828:** the fixes hold and the tests assert the Accept.
- **H-1746:** both briefs and the build say one line.
- **H-1484:** (2) all 16 pictures match 916256be: 11 in `brain/07-Loop/`, 5 moved to `brain/Archive/Validation/` (corrected; I first wrote that 5 were gone). (3), (4) the old prose is gone. (1) the clause is no longer in the Spec Index at all (nor on the base), so "appears once" can't be met as written. (5) is the Setup session's.
- **H-1759:** both notices, singular and plural, SPEC-003 0.44 and SPEC-016 0.3.4 agree; no old string left in live text except as history. Open question 29 is closed.
- **H-1745:** the workflow does what the row says. Still to show: the check on this run's PR.

## Checks
- **Pre-check:** PASS. The three WARN lines are no failures: a text pattern against an example, and the "Current" mark moving to 0.11.1.
- **L-007:** SPEC-020 has no MUST ID without a test title. Older ones untouched here: My Collection 28, Physical Copies 18, Wishlist 13, Collection Import 23.
- **L-011:** no over-claim found. H-1570's "accepted as built" matches its archived row.
- **Privacy, V-010 to V-012:** no address, PC path or photo in the added lines; no package change.
- **Not opened:** the saved output of the builder's runs (counts as relayed).

## Two more checks before the next commit (by reading; working tree on 786b80db)
Nothing was run: no new or changed test has been seen passing.

**A. `camera-scan-prices-h1541.e2e.ts:268`, failed once on GitHub (d9941b51)**
- **A1, when the name check's picture is taken: no change.** `emit`, `snapshotName` and `checkName` (`scan-loop.ts:403`, `:633`, `:651`) are as on 92c972e5. The picture comes from the live video when the card locks, after the code read has ended. A card swapped in between is read as the name: the same race as on the base.
- **A2, more questions, or a later or refused second card: no for this test, one narrow yes elsewhere.** For a read that matches one Riot card, `printingsRead` gives that one card, so `snapOnTop`, `readLast` and the held card act as before. Stand-ins need a loaded list; this test has none. The H-1753 order (`scan-jobs.ts:84-88`) acts only after 2 name reads in a row and a change of direction, and is reset for each new card. There a card that never locked now can, so its name check can ask; and the new direction's first name read moves behind its two code reads. The camera runs of part 2 must cover it.
- **A3, the test fix (`:289`): right.** The test is about price reads and chips; the first card still lying there after reopening is no part of it. It hides no change of this run. The race stays in the app and this test no longer meets it. H-1618, which its comment names, is archived and called the cause "not proven".

**B. The fix for finding 1 (`core/decks/tag-targets.ts:48-56`)**
- Finding 1 is fixed: decks, places, Fill, the filter, the tile, the counts and edits now all use the same targets.
- Holds: Undo and bulk edits (Undo writes only the targets written), both snapshots with the other card owned, and the `owners` cache (import, copies, sync merge and rebase each build a new collection before it is stored).
- **Gap 1, new:** Fury Rune was renumbered `SFD-R01` to `SFD-R09`, with copies under both ids and an exclude tag on `p:SFD-R01`. All are excluded. When the snapshot gives `SFD-R01` to another card, which the user does not own, the `SFD-R09` copies count for decks again: the old id's alias is then `SFD-R01!fury rune` (`shared/cards/stand-ins.ts`, the `was` loop), so `p:SFD-R01` is no target of theirs. The stored tag stays. COLL-020 names no such exception.
- **Gap 2, resting tags:** on an older snapshot, taking a tag off the renumbered printing's tile also deletes the other card's resting tag on the old id. Open question 38 (d) says only that it "reads as" the printing's own. The other way round, a card bought later under `SFD-R01` gets Fury Rune's resting tag there; the base did that too.
- Board row H-1850, which Open question 38 (b) names, is not on the board yet.

**Findings of part 1**
- 2, 3, 4, 5 and 6 now have tests: `tag-other-ids.spec.ts:209`; `scan-promo.spec.ts`, "the tab on the scan screen itself"; `camera-scan-promo-h1765.e2e.ts`; `camera-scan-stand-ins-h1777.e2e.ts` (390, 360, 320); `scan-stand-ins.spec.ts`, two AC 206 tests.
- 7, 8, 9 and 10 are settled in SCAN-155 (b), SCAN-178 (b), SCAN-004 and SEARCH-036 (d), (e).

## Part 2, first results (GitHub logs opened; nothing run by me; no verdict yet)
Reused from the coordinator's GitHub runs. Each run's commit sits right on the tested commit and adds only workflow and script files.

| Run | On | Result in the logs |
|---|---|---|
| 51829899160 | d747ab04 | Types, lint, build green. Unit 4,754 passed, 1 failed; speed 2 of 2. Main browser set 485 passed, 3 failed, 1 skipped. `camera-scan-promo-h1765` 11 passed, 2 failed. `camera-scan-prices-h1541` 24, `camera-scan-stand-ins-h1777` 18, `prices-h1513` 15, `trades-two-user` 1, `stand-in-label-h1810` 2 passed. AC 61: 168 of 168 |
| 51829906923 | dev 92c972e5 | AC 61: 168 of 168 |
| 51829072006, 51829081466 | d9941b51, dev | `camera-scan-prices-h1541` repeats: 40 of 40 on each |
| 51825579822 | d9941b51 | Whole camera set 491 passed, 2 failed (`prices-h1541`, fixed since; `low-confidence-h1710`, H-1779: 836 ms, at least 2,500 expected) |

The camera results of d9941b51 still count: no scanner code changed up to d747ab04, only its tests. Not opened: the local `camera-scan-signout` run (2 of 2, as relayed).

**Settled**
- Lint, build, speed, AC 61 on both sides, the main set except H-1759, the camera files except the two promo tests.
- L-002: only `NG0912` and the `move-dialog` `NG0955`, as in earlier runs; no unhandled error.
- L-027, shaking and swaps: `camera-scan-left` whole (41) and AC 61 (168) hold a shaking card 20 s, list open and closed.
- Part 1 findings 2, 3, 5 and 6: their tests passed on d747ab04. Finding 4: the focus move passed; the ring and forced colours wait for the patch.
- H-1759: the import notice is not cut off at 390, 375 and 320 (that check passes before the failing one). It covers Location, Select, Tags and Export CSV.

**The two patches (read, not run)**
- `tag-test.patch`: right. `matchItems` ignores a value the group doesn't offer, so with no tile carrying the tag every tile is a result. It still fails on a wrong app: a tag reaching Fury Rune gives an option with count 1 where none is expected, or 2 instead of 1.
- `ring-test.patch`: right. In the same test Promo's ring read 2px and Foil's 3px, so the width was read mid-change; the probe's Highlight came back as the text colour, while the ring was `rgba(0, 230, 255, 0.8)`. A ring that stays 3px, or that loses its Highlight rule, still fails. The cause is likely, not proven, until the settled values are measured.

**Still needed for a PASS**
1. Both patches committed, then `npm test`, lint and `camera-scan-promo-h1765` on that commit.
2. Real cards on the branch and dev: 20 or more `a` and `*` prints, 300 placements each side, with right, picker, wrong and stuck counted; plain prints among them, and on the branch also with the stand-in list loaded.
3. Emulators: `marks-compat-h1559`, `friends-two-user`, `password-sign-in`, `whats-new-h1507` (`dialog-history.ts` and `card-data.ts` changed under them) and all 4 tests of `camera-scan-signout`.
4. "Fails without its fix", one revert at a time:

| Item | Revert | Run |
|---|---|---|
| H-1753 | `scan-jobs.ts:87` to `this.knownStep = 0;` | `scan-parts.spec.ts` |
| H-1755 | `dialog-history.ts:292`, delete `ended.add(token);` | `dialog-history.spec.ts` |
| H-1828 | `card-data.ts:99`, `!== 'open'` to `=== 'signed-out'` | `catalog-stand-ins.spec.ts`, `trade-late-stand-ins.spec.ts` |
| H-1775 | (a) `tag-targets.ts:55` to `` return [`p:${printingId}`]; `` (b) `:53` without `&& !ownedByAnother(collection, cardKey, id)` (c) `:53` without ``printingId !== `${id}!${cardKey}` &&`` (d) `tag-edit.ts:263-264` to `if (!list) out.set(t, [entry]);` | `tag-other-ids.spec.ts`, once for each |
| H-1782 | `close-with.ts:9` to `.subscribe(() => undefined);` | `close-with.spec.ts`, `scan-discard.spec.ts`, `camera-scan-signout.emu.ts` |
| H-1782, reload | `scan-screen.ts:480` to `if (this.cardData() === 'ready' && !withRun) untracked(() => this.store.save(list));` | `camera-scan-extra-h1780.e2e.ts -g "then a reload before the answer"` |
| H-1825 | `card-search-bar.ts:379` to `if (result) this.apply(result);` | `filters-sheet-back-h1825.e2e.ts` |

5. Not tests: RJ's answer on the H-1759 notice; the pictures for RJ (H-1762, H-1777); the H-1745 check on this run's PR; H-1484 (1), whose clause is gone, so its Accept needs new words.
6. H-1775: the condition was that no tag gets lost or moves to another card because of this change. H-1850 says the deletion on a device with older card data is new with it, and that its acceptance is not RJ's words. That needs a yes from whoever set the condition.

## Part 2, second results (tests at 3b0fd772; HEAD b00361a9 adds two board rows)
**Verdict prepared, not given.** No check fails. Open: the extra card run, and points 1 to 3 under "Before a PASS". I opened every log below; the test runs are reused from the coordinator. The pre-check and the replay scripts I ran myself.

| Check | Result in the logs |
|---|---|
| GitHub 51837684846 | Types, lint, build green; unit 4,755 of 4,755; speed 2 of 2; `camera-scan-promo-h1765` 13 of 13 twice; `notice-top-bar-h1460` 20 of 20 twice |
| GitHub 51837914359 | `friends-two-user` 8 of 8 |
| Emulators on the PC (`marks.log`) | `marks-compat-h1559` 9, `camera-scan-signout` 4, `password-sign-in` 16, `whats-new-h1507` 7: all passed, no retry. The PC was low on memory during the sign-in tests |
| GitHub 51837823183, one fix out at a time | All 10 patches applied and all 10 failed on an assertion: H-1753 1 test, H-1755 8, H-1828 3, H-1775 14, 5, 3 and 9, H-1782 2 (unit) and 1 (reload), H-1825 10 of 10 |
| Focus ring (`ringprobe.log`) | 3 px at focus, 2 px one frame later; in forced colours Highlight one frame later. The old probe gave Highlight as the text colour. So the test was wrong, not the app |
| Pre-check | PASS, 3 WARN (quote patterns and an old changelog line) |

### Real card pictures (304 placements a side)
- My own count of the raw file gives the same table as the PR text. As another print of the same card: dev 6, branch 8. Right and plain both: dev 0, branch 1. A different card: 0.
- **What the replay scripts prove.** The copies they use match 3b0fd772 and dev. Rerun: 3,593 texts, 0 differ; 25,797 replays, 0 differ. So for these texts, in this order, the code matching and the decider give the same result.
- **What they don't prove:** names were not recorded, so the replays put in the card's true name; at most 12 reads a card were kept (62 cards reached 12); the reads with the stand-in list on were replayed without it; and the loop and the read order (H-1753) are not in them.
- **H-1753 as the cause: unlikely.** It acts only after 2 name reads in a row and a change of direction. Every code match in the file is upright. The extra run does log names: in both wrong adds of the branch so far, only one name read came before the first wrong add, so H-1753 had not acted.
- **The first run missed late rows.** It logged locks until about 80 ms after the first one was settled. A plain print added later was not counted, on either side. "What stood in the list at the end" is therefore too strong.

### The extra run (still going when read; totals under Final verdict)
- Limit (a), the three cards 15 times a side, is complete: dev 2 wrong (1 plain instead, 1 right and plain), branch 2 (the same split). The difference is 0; the limit is 4.
- Limit (b), all `a` placements, old and new: open. Before the extra run the branch had 3 wrong more than dev.

### Per item
| Item | State |
|---|---|
| H-1753 | Ready to pass; **depends on the extra run** |
| H-1777, H-1761 | Tests and specs hold; H-1777 needs point 2 and **depends on the extra run** (same scanner code) |
| H-1762, H-1765 | Tests and specs hold, RJ's answer on the box is in SCAN-173 (a); needs point 2 for the look |
| H-1782 | Needs point 1 |
| H-1775 | Tests hold; needs point 3. The condition was the Session Orchestrator's, who accepted H-1850. RJ was told and has not answered |
| H-1755, H-1825, H-1828 | Ready to pass |
| H-1759 | Ready to pass: RJ's answer is in SYNC-161 (i) (1); not cut off, Search, Filters and Sort free, swipe and Undo tested at 390, 375 and 320 |
| H-1746 | Ready to pass |
| H-1484 | Ready to pass with new Accept words, below |
| H-1745 | Can only be shown on this run's PR |

### Before a PASS (all settled, see Final verdict)
1. **H-1782:** its Accept asks for a browser test per sheet that fails without the fix. Only the unit tests and the reload test were run without it. Run `camera-scan-signout -g "H-1782"` with `h1782a.patch` on the emulators; it fits GitHub. Expected: both fail. If a sheet closes anyway, the row says so.
2. **H-1777, H-1762:** the rows want RJ to see the strip, the taller row and the Promo box. The pictures exist; I found no record that RJ saw them.
3. **H-1775:** the Accept says another card with the same id is not excluded. Two cards stored under exactly one id still share the tag (AC 109, H-1850). Proposed Accept: "With a tag on the old id, a copy under the new id of the same printing is excluded too; another card's copies under a different stored id are not; copies of two cards under exactly one stored id share its tags until H-1850 is decided; both cards' copies are counted, each once."

**H-1484, proposed Accept:** "The SPEC-001 clause `0.6.13, H-1421` appears at most once in the Spec Index; the 16 PNGs match `916256be` (11 in `brain/07-Loop/`, 5 moved to `brain/Archive/Validation/`); 'pinned at v0.7 above' and 'SPEC-003 0.26, pinned at 0.28' are gone; Current State no longer lists SPEC-001 Open question 20 as waiting." All four hold now.

## Final verdict (2026-12-25; tests at 3b0fd772, only brain files changed since)

| Item | Verdict | Reason or open point |
|---|---|---|
| H-1753, H-1755, H-1825, H-1828 | PASS | Tests hold; each fails without its fix |
| H-1759 | PASS | RJ's answer is in SYNC-161 (i) (1); fit, swipe and Undo tested at 390, 375 and 320 |
| H-1761 | PASS | Its ACs hold in the H-1777 tests |
| H-1762, H-1765, H-1777 | PASS on the checks | **The look isn't approved.** Pictures for H-1762 and H-1777 went to RJ 2026-12-25, no answer yet. Those two rows wait for RJ (`needs-RJ`), not `done` |
| H-1775 | PASS on the narrowed Accept | Narrowed by the Session Orchestrator, not RJ. H-1850 stays open |
| H-1782 | PASS | Without the fix both sheet tests fail: 1 dialog still open, 0 expected |
| H-1746 | PASS | |
| H-1484 | PASS on the new Accept words | All 16 pictures match 916256be: 11 in `brain/07-Loop/`, 5 in `brain/Archive/Validation/2026-12-11 to 2026-12-17/` (H-1266 three, H-1268 two) |
| H-1745 | **No verdict yet** | Its check can only run on the PR |

**Closing H-1745:** keep the row open (`verify`) until the PR into `dev` exists. If "Web lint and unit tests" starts by itself on that PR and lint, unit and speed tests are green: PASS. If it doesn't start, or is red: FAIL, to the builder. The other half is shown already: in run 51829899160 a failing unit test made the job red, and the speed limits held on GitHub.

**The extra run, finished:** 354 placements in pairs, recorded until the next card; counted again by me from the file.

| | dev wrong | this branch wrong |
|---|---|---|
| Three cards, 45 a side | 2 | 2 |
| 44 `a` prints, 132 a side | 2 | 2 |
| Both runs together, 353 a side | 4 | 7 |

- The limits (4 more on the three cards, 5 more over all) were not reached. The branch has 3 more over all, all from the first run. That is too few to call a difference, and it doesn't prove there is none.
- In all eight wrong cases of this run at most one name was read before the first wrong add. H-1753 needs two, so it had not acted.
- The missed small `a` and the late second row happen on `dev` too: H-1852, H-1853.

**Not tested:** a real phone. The browser and emulator results are the builder's runs, whose output I opened; I ran only the replays and the counts myself.
