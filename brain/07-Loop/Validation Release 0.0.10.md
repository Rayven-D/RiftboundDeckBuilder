---
tags: [loop, validation]
updated: 2026-12-26
---
# Validation Release 0.0.10

The whole of `dev` at `6c0b7461` as the release candidate, compared with `main` (0.0.9). Every item was validated alone before;
this note covers only what the whole can show. Opus validator, 2026-12-26.

**Final verdict: PASS on `b10ba97f` (try 3), see "Retry 3" at the end.** Tries 1 and 2 below are history.

## Verdict (try 1): FAIL for now, nothing that blocks for good
Three faults to fix before the release (H-2100, H-2101, H-2102) and the known ban list gap. Test rounds: see "Test rounds".

| Point | Verdict |
|---|---|
| 1. Pre-check | PASS: 0 fail, 15 warnings, all judged below |
| 2. Reality checks | PASS, except freshness (two research notes and the ban list are too old) |
| 3. Seams | FAIL: three faults, eight missing tests |
| 4. What's new 0.0.10 | PASS: every line is true; one optional line proposed |
| 5. Rows in `verify` | One can close (H-1102), four wait for a named check |

## 1. Pre-check
`precheck.js --base origin/main`: PASS, 1000 files. The 8 quote warnings are the same sentence as a template and as an example.
The 3 "changelog line removed" warnings are lines moved to the archive or kept elsewhere in the note. SYM-042 has a test (its title
is built from a list). SYM-034 and LOG-063 are process rules and can't be tested. The 18 "reread the readers" lines were not redone
as a whole: each item's own validation did its part.

## 2. Reality checks
| Check | Result |
|---|---|
| V-003 names | 8 decklists, 0 unresolved |
| V-001 legality, through the app's engine | 8 of 8 legal on 2026-11-08; on 2026-11-23 and 2026-12-26 all 8 illegal, with exactly the banned cards each note lists; 2v2 the same |
| Ban and format data check | no issue in `banlist.json` or `formats.json` against the live card data |
| V-002 deck import | 8 of 8: written as a section list, read back with the same counts (39, 12, 3, 10), no question, can be saved, same verdict |
| V-002 Collection | export and import of one to three copies of all 1,415 printings: 2,829 copies out and in, 0 differences, nothing to pick. Marks and stand-ins were not in this trip |
| V-004 pictures | 276 addresses (each 6th printing, plus full size and art of each 30th): all 200 `image/png`. All 3,996 addresses are on Riot's host; no printing lacks a picture |
| V-005, L-007 traceability | 176 MUST requirements are new since `main`. Without a test title: SYM-034, LOG-063 (process), SYM-035 (the footer notice has its own older test), DRAW-015 (checked in `test-draw-h1800.e2e.ts`, named only in a comment) |
| V-006 freshness | FAIL: [[Ban List]] is of 2026-11-26 and [[Tournament Results]] of 2026-11-24; the limit is 14 days. Everything else is within 60 days |
| V-010, V-011, V-012 | no statistics in the app, no Firebase import outside the adapters, no Riot key |
| Server parts | `functions/`, `shared/`, the rules and indexes are the same as at the deploy (dev 0d668820), so no new deploy is needed |

**Ban list (known, being fixed).** Riot's 2v2 list now has Fight or Flight. More than `data/banlist.json` must change: AC 22 (14 cards) and
AC 30 ("legal in 2v2") in `legality.spec.ts`, the other tests that use the card as the 2v2 difference, [[Deck Legality]],
[[Ban List]], [[Format Catalog]] and `lastVerified`.

## 3. Seams
Read in code and tests, not tried in a browser.

| Seam | Verdict |
|---|---|
| Guided New deck and the floating Next | FAIL: H-2102 |
| Endless lists with search, filters, sort | OK in all places; tests missing |
| Scanner with marks and stand-ins | FAIL: H-2100, H-2101 |
| Trades with copies, marks, old ids, stand-ins | OK; client and server use the same rule |
| "I own this deck" and Set checklist | OK; tests missing |
| Friends, Your Displayed Cards, hidden cards | OK; the server filters the picks again, so a hidden card never reaches a friend |
| New Home | OK; every claim on it is true |
| Price sort and filter with marks and stand-ins; Test draw with few cards | OK |

### Failures
- **H-2100, before the release (older than this release).** Scan A, then B, then another A on top whose name can't be read. After 6 s the
  question opens with A first. *Choose A:* expected A x2, actual A x1 although "Added A. Now 1." is announced. *Skip:* expected no change,
  actual the earlier A is removed. *Choose C:* the earlier A is removed too. `scan-decider.ts:1135` opens the question as "already
  added" (`confirm`), but nothing was added (SCAN-053, SCAN-152).
- **H-2101, before the release (new).** With A x1 unmarked on the list, scan A again and tick Foil before the name check ends; the
  check fails and the question opens. *Skip:* expected A x1 unmarked stays, actual A x1 foil stays. Choosing another card does the
  same. `scan-list.ts:240` takes the unmarked copy first, not the row the strip shows (SCAN-053 (a), SCAN-162 (a)).
- **H-2102, before the release if cheap.** New deck, choose a Legend, Main Deck with My cards on and more owned cards than fit on the screen,
  scroll to the end, press **Show all cards**. Expected: the list from its top with the focused My cards switch in view (DECK-160 (d),
  SEARCH-083 (c)). Actual, from the code: the switch and its focus ring lie under the sticky step chain, because
  `showListFromTop` allows only for the site header and `.mine` has no `scroll-margin-top`. The exact pixels are not measured.

### Smaller, later
- **H-2104:** in the Your Displayed Cards picker a sync that puts a card before the focused last listed tile leaves no Tab stop (rare).
- **H-2105:** a displayed stand-in stored under its old id drops out once only copies under the new id are left. FRND-084 (b) asks for
  the exact id, CARD-088 treats both as one printing: a question for the spec.
- A slow double press on Next can open two steps; no requirement covers it.

### Missing tests (H-2103; the tests for H-2100 to H-2102 belong to those rows)
1. `refused-back-h1970.e2e.ts`: Back from deep in the guide's or the editor's list, then Keep editing: same place, same number of cards.
2. `collection-import-own-deck.spec.ts`: a free foil copy and a free stand-in go into the deck with mark and id; Undo puts both back.
3. `collection-page.spec.ts`: the checklist's "Own" counts copies under an old id; an added stand-in is saved under its id.
4. `trades.test.ts` (functions): a foil copy under a stand-in id in an unlocked deck moves with mark and id.
5. `displayed-cards-picker.spec.ts`: the Tab stop after a sync (with H-2104).

## 4. What's new, entry 0.0.10
The entry equals LOG-061 word for word. Each of its 15 lines was followed to the code: **all true**. The three added lines are true:
- **Home:** six real cards, the Top 8, and the guide, Test draw, scanner, marks and Friends.
- **Scanner:** a 3 % shake is covered, a strong one is not (H-2034), as the line says.
- **Lists:** about 1,700 cards open in 0.3 s instead of about 1.0 s, on a slow phone 0.7 s instead of 3.3 s or more.

Two lines depend on switches that are on today: prices, and the stand-in list. Look at both again on release day.

**With the three lines:** 7 features become 8 at most, and the scanner and Collection features are then full (3 lines). A Home feature needs a
headline too; proposed: title `A new Home`, no short line.

**Missing, optional:** on phones Friends moved from the account menu to the bottom bar. Proposed third line under "A new look for Friends":
`On phones, Friends now has its own tab at the bottom.` (53 characters). Everything else fits "General app improvements and bug fixes".

## 5. Rows in `verify`
| Row | Verdict | What is left |
|---|---|---|
| H-1840 | open | deployed; the run of 2026-12-26, 21:00 UTC: no errors, both `enabled` switches unchanged, signed Jarvan IV as `176*/167` |
| H-1930 | open | deployed; one accepted trade on staging, best with a copy under an old id |
| H-1894 | open | deployed; a saved pick on a friend's tile, then the account deleted and its document gone |
| H-1607 | open | RJ's try with real cards. Its browser test (`camera-scan-misread-h1607`) passed in the GitHub round. H-2100 is another case of the same sheet, not this one |
| H-1102 | **done** | nothing: spec validated, RJ accepted the spike ("It looks to be good now. Let's implement it"), built as H-1229, released in 0.0.5. The 50-card log its Accept names was not found; RJ's words replace it |

## Test rounds
| Round | Result |
|---|---|
| GitHub 51942228788: types, lint, build | green |
| same: unit tests | 5,472 passed, 1 todo, 343 files; speed tests 2 of 2; no unhandled error found; `NG0956` and `NG0912` warnings only, as in earlier runs |
| same: services, functions | 148 in 11 files; 162 in 8 files |
| GitHub 51942260431: browser and two-user files | 1,309 passed, 1 failed, 9 skipped, no reruns, over 109 of the 116 files in `web/e2e` (own count from the log). The other 7 are on the PC list. The skipped tests and the known limits are listed under the table |
| the 1 failed: `camera-scan-heat-h1561.e2e.ts:331` (AC 71, a shaking card, 390, list closed) | the card was not held again after the full scan. Repeated on `6c0b7461` (51943262967) and `f447e1de` (51943285424): this case 10 of 10 on each, the same with the list open 10 of 10 on each. Not reproduced; probably timing, not proven |
| PC: rules | 153 of 153, all 15 files (reported by the PC session, no log read) |
| PC: the 6 functions files that stay there | 70 passed, 1 skipped (reported). The skipped one is the full price linking of `price-link-cache` (1,394 links): its local price data is missing. See "Price run" |
| PC: emulator files | 45 passed, 0 failed, 0 skipped (reported): `friend-collection-h2060` 8, `displayed-cards-h1892` 7, `new-deck-draft-h1829` 1, `marks-compat-h1559` 9, `camera-scan-signout` 4, `password-sign-in` 16. Each number equals the tests in the file. The memory guard stopped `password-sign-in` once during test 10; tests 10 and 11 then passed in a run of their own |
| PC: camera files with real pictures (`camera-scan-shots-h1777` and others) | **not run**: moved by the orchestrator to the final commit of the scanner fixes |
| AC 61 wrong-card batches | not in either round. Last: 168 of 168 at `f447e1de`; the read and lock code is unchanged since. **The fixes for H-2100 and H-2101 touch it, so run both batches again after them** |

**Price run: not yet checked on live data.** `price-link.ts` changed since `main`. That version is the same in dev 5222a9dc, deployed on
2026-12-25 at 14:44 UTC, so the run of that day at 21:00 UTC already used it. But only its stand-in list (117 entries) was recorded, not how many
prices were linked, so it doesn't prove the linking. New with the deploy of 2026-12-26 (dev 0d668820), and never run live: how both `enabled`
switches are kept (H-1766) and Jarvan IV's number (H-1900). The run of 2026-12-26, 21:00 UTC settles both (H-1840): no errors, linked
prices compared with the day before, switches unchanged, signed Jarvan IV as `176*/167`.

**The 9 skipped tests** all need a setting that the round leaves off on purpose; none is a check that should have run:
- `camera-scan-extra-h1780`, 6: the AC 189 measurement of movement and swaps with `resetTiles` 2, 3 and 4 (`AC189=1`).
- `camera-scan-idle-heat-h1608`, 1: a report of processor time (`H1608_SECONDS`).
- `camera-scan-star-h1900`, 1: the star count on real card pictures (`STAR_COUNT`), which may not run on GitHub.
- `redesign-h788`, 1: screenshots only.

**The 3 known limits** (`test.fail`: they failed as expected and count as passed):
- `collection-focus-h2060`, 2 (390 and 1440): deleting the last tile puts the focus on the first one. Open as H-2063.
- `camera-scan-stack-h1600`, 1 (320, 3 s a read): on a very slow phone some quickly laid cards are neither added nor asked about.
  Known since 2026-12-17.

## Not covered
Nothing was tried in a browser or on a phone here. iPhone, real cards, the on-screen keyboard over Next, scroll after "Keep editing", two
devices during a trade, and the live server were not checked. The fixes made after `6c0b7461` need their own check.

## Retry 2
Try 2 of 3, 2026-12-26: `a2915d2c`, 34 commits on top of `6c0b7461`, 94 files.

**Verdict: FAIL on one point, H-2109** (Deck Import AC 90 on a phone; no data is lost). A second browser test fails now and then. Everything
else passes. The PC round comes with try 3, on the commit after the UI sweep's fixes.

| Fix | Fault gone, by reading | Its test fails without the fix |
|---|---|---|
| H-2100 pile card without its name | yes: the picker opens as "nothing added yet"; a choice adds one, Skip changes nothing | yes, proof a |
| H-2101 name check after a Foil or Promo tick | yes: the screen remembers which row has the lock's copy, also through a tick, a removal and its Undo | yes, proof a (5 tests) |
| H-2102 My cards switch behind the step chain | yes: the switch keeps clear of the chain, its ring too | the ring: yes, seen red at 390 and 1440 before the last commit (51946091343). The scroll distance: **no run shows it** |
| H-2103 missing tests | all five are there | own deck and checklist: yes, proof e. Trade with a foil stand-in: behaviour that was already right, no proof run. **"Keep editing" deep in a list: the new test fails at 390, see H-2109** |
| H-2104 Tab stop in Your Displayed Cards | yes; the list also goes on by a full 60 | yes, proofs b and e |
| Fight or Flight banned in 2v2 | yes: 15 cards from 2026-12-26, never a date shown | yes, 9 tests with the additions below (51943410968) |
| What's new: three additions | word for word as approved, same in spec and app; within the limits | yes, same run |
| An import or its Undo overwrites changes | yes: compared and written as one step, planned again up to 3 times | yes, proofs c (4 tests) and d (7) |
| Back on "Start over" | yes | yes, proof a |
| Undo with copies marked since | yes | yes, proofs a and e |
| Test draw without a message | yes | yes, proof a |
| A late scan read counts the top card twice | yes: the covered card is added, the one on top stays the last card | yes, proof a (3) |
| Trade A to B shows A | yes | yes, proof b (4) |
| "Show N cards" counts the whole Collection | yes: the same filter as the list | yes, proof b |
| Closing the card details loses a typed count | yes, also through a link | Close, Back and backdrop: yes, proof a. **Deck link: no, see H-2108** |
| Late stand-ins on friend tiles | yes | yes, proof a |
| A friend's cached cards after they accept my trade | yes | yes, proof a (2) |
| Older trades lose one | yes | yes, proof b (2) |
| Stand-in retry list after sign-out | yes, stored and held | yes, proof a (2) |
| Web tests on data-only changes | yes: `data/**` is in the trigger | not testable here |

**H-2108, a test fault, not an app fault (later).** The two tests "a typed foil/promo count ..., then a deck link" in `collection-marks.spec.ts`
stay green when the save in `leave()` is taken out (proof a, both passed). They send `blur` in the same moment as the click, and that saves
the count too. Accept: the save is checked before `blur` is sent, and both tests fail without the save in `leave()`.

**H-2109, an app fault, found by the new test of H-2103 (before the release; doesn't lose data).** On a phone: Decks, Add deck, New deck, scroll
far down the Main Deck's cards, browser Back past the first step, **Keep editing**. The list is back at its top; DECK-120 and AC 90 say the same
place. The listed cards stay (180). It fails every time at 390 (once in the full round, 10 of 10 on `a2915d2c` and 10 of 10 on `11c6d931`);
1440 passes. The width doesn't decide it, the way in does: New deck opened from the phone's Add deck sheet fails 6 of 6, also when used
at 1440; opened from the desktop menu it passes 6 of 6, also at 390 (51950670401). Cause, by the scroll log and the code: an open sheet sets the
browser's scroll memory to "manual" (`dialog-history.ts`), the pages opened from the sheet inherit that, and only an older entry gets
"auto" back. So the browser doesn't return to the place. The fixes didn't touch that file or `refused-back.ts`, so `6c0b7461` must have it too
(not run there). Accept: the test passes at 390 and 1440, 10 of 10 each.
*Correction:* an earlier version of this note called this behaviour "already right". That was from reading only, and it was wrong.

**H-2078: Next folds by itself now and then on a phone (later).** `guide-next-h2060.e2e.ts:455` (DECK-173 (e)) failed once in the full round
and 3 of 10 repeats on `a2915d2c`; on `6c0b7461` it passed the full round and all 10 repeats. When the page grows above the cards and the browser scrolls along, Next should stay
unfolded. Likely cause, by reading and not proven: `page-fab.ts` learns of the growth only after the frame's scroll event when something reads the
layout in between, and the test itself does that. `page-fab.ts` is the same in both commits, so the fixes probably didn't cause it; the small
numbers don't settle it. Next keeps its name and still works. Accept: 20 of 20 passed.

**Nothing else changed.** Every changed app file belongs to a fix above. The server code, `shared/`, rules and indexes are the same as at
the deploy (0d668820); in `functions/` only a test was added, so no new deploy is needed.

**Specs, tests and texts agree.** Spec, API Contracts (1.120) and code say the same, and the new ACs have tests. What the fixes decided
is marked *default, proposed*, without RJ's words. The short line "Real cards and what's new" and the place of the Home feature are
defaults too. The optional Friends line was not added.

**Checks run again on this commit:** 8 tournament decks legal on 2026-11-08, illegal now for exactly the noted bans, deck import 8 of 8; Collection export and import 0
differences. Pre-check: **4 fail, all the pins row H-640** on the board (SPEC-003 0.47, SPEC-005 0.55.2, SPEC-006 0.45.1, SPEC-007 0.60.3).
The board isn't part of this branch, so run `--fix-pins` with the bookkeeping. The 1 warning is a relabelled changelog line.
[[Ban List]] is fresh again; [[Tournament Results]] is still too old (H-2106).

### Counts
Each test copy differs from `a2915d2c` only in its test setup; the proof copies also in the fix they take out.

| Round | Result |
|---|---|
| GitHub 51946785215: lint, types, build | passed |
| same: unit and speed tests | 5,590 passed, 1 todo (347 files: 343 and the 4 new ones); speed 3 of 3 |
| same: functions (8 files) | 163 passed (162 and the new one) |
| GitHub 51947040872: services | 148 passed (11 files) |
| Proofs a to e: 51946847300, 51946879632, 51946908264, 51946938567, 51946968650 | 21, 10, 4, 7 and 19 tests failed, as they should; the rest passed |
| GitHub 51946814562: `endless-lists-h2060`, with the H-2102 test at 390 and 1440 | 33 passed |
| GitHub 51947553160: full browser and two-user round | 1,313 passed, **2 failed** (H-2109; Next folding), 9 skipped as in try 1, no retries. 104 browser and 5 two-user files, all ran; the 3 known limits fail as expected |
| GitHub 51947584256: AC 61 twice | 168 of 168 |
| Repeats, 10 each: "Keep editing" (51949807677, 51949835804) | 390: 0 of 10 passed on both commits; the rest passed |
| Repeats, 10 each: Next folding (51950485217 on this commit, 51950509218 on `6c0b7461`) | 7 of 10; 10 of 10 |
| PC: whole list, real card pictures, `camera-scan-shots-h1777` | comes with try 3 |

### Not covered in try 2
- The server hardening on its own local branch isn't part of this.
- Known and on the board for 0.0.11: H-2073 to H-2077 and H-2107.
- Two limits of the import fix, written in COPY-105: other open tabs don't share the one save step, and a newer version of the filled deck from another device wins.
- Whether a second press on Test draw can load the code without a reload depends on the browser; not tried.
- Price linking on live data, and everything under "Not covered" above that needs a phone, a browser or real cards.

## Retry 3
Try 3 of 3, 2026-12-26: `b10ba97f`, on top of try 2's `a2915d2c`, 188 files. **Verdict: PASS. Nothing found blocks the release.**
All changed app code was read. The tests ran in other sessions: the GitHub logs were checked here, the PC figures and the retest by hand are as reported.

| Point | By reading | Its test fails without the fix |
|---|---|---|
| H-2109 Keep editing, place on a phone | gone | yes, 10 of 10; with the fix 40 of 40 (51951410357) |
| H-2108 typed count, then a deck link | test repaired | yes (51947981315 passes, 51947946049 fails) |
| H-2078 Next folding | gone | yes: unit, and the forced order 10 of 10 (51952720926) |
| Decks and guide: H-2110, H-2112, H-2114 to H-2116, champion move, focus after the last copy, "Runes" | gone | yes (51952720926, 51952692409, 51954217973) |
| Double press: H-2122 to H-2128, H-2131, H-2132, H-2137, H-2139, H-2143, H-2151, H-2164, H-2184 | gone; +/−, Previous/Next, filter rows, keyboard and screen readers stay free | yes, every one: most in 5 or 10 repeats, H-2122 and H-2123 in the browser once (H-2122 also as a unit test); the pasted list of H-2122 at 1440 is a guard only |
| Collection: H-2129, H-2130, H-2133, H-2134 | gone | yes, 10 of 10 (51960189066); H-2133 at 1440 and H-2134 at 1366 are guards only |
| Decks: H-2138, H-2140, H-2142 | gone | yes (51966517314, 51966486852); H-2142 at 844 px height is a guard only |
| Friends: H-2144 to H-2147, H-2149, H-2150 | gone | yes (51968740952, 51968904832, 51973973959, 51973943049) |
| Wishlist and Home: H-2152, H-2154, H-2158 to H-2160 | gone | yes (51977169056, 51977147707, 51977190327, 51978425448, 51978404375) |
| H-2177 phone filters, with H-1825 | gone; every scenario ends with one Back that leaves the page | own pages: yes, 5 of 5 (51985128473, 51985150363). A friend's pages ran on the PC (figures as reported, logs not seen here): yes for Decks, "Clear all" on Wishlist and text typed just before; **"Clear all" on Collection only once in three, and a filter after a search on Collection and Wishlist passes without it too** |
| H-2182 Select all | takes every card the search and filters leave, also those not drawn yet; a card hidden later leaves the selection, so Move and Delete never touch an unseen card; Delete still asks; locked decks keep their copies | yes: units (51997646059), double press 5 of 5 (51997672666) |

- **Texts:** What's new 0.0.10 is the same in spec and app. The new privacy sentence is word for word the one RJ approved.
- **RJ's words** ("yes", "yes use it", "Answer: A", "select all", "appearance improvements and bug fixes") were checked at the source: quoted correctly.
- **Server:** `functions/src`, `shared/`, rules and indexes are the same as the version that is live, so no new deploy.
- **Pre-check:** 4 fail, all the pins row H-640 (live: SPEC-003 0.49, SPEC-005 0.61, SPEC-006 0.46, SPEC-007 0.63). The 1 warning is the 2v2 ban list text of try 1.
- **Select all on the server:** Move, Delete, Hide and Undo with 1,200 tiles and 3,000 copies selected arrive whole, a second browser shows the same, and a Delete cut off halfway is finished later (6 tests on the PC, read here).
- **Not serious:** H-2187, at 200 % text on a phone the search row covers the top of the selection bar near the top of the page, and Select all makes that bar 74 px higher. A row for 0.0.11.
- **Not serious:** H-2181, pressing A, then B, then A again within 400 ms, does nothing the second time. It is a row for 0.0.11.

### Counts of try 3

| Round | Result |
|---|---|
| GitHub 52001394727 on `b10ba97f`: units, speed, functions, services | 5,718 passed and 1 todo (351 files); 3 of 3; 166 (8 files); 148 (11 files). Every file ran; the other 6 functions files run on the PC |
| GitHub 52001433314 on `b10ba97f`: full round | 1,483 passed, 0 failed, 9 skipped as before, no retries; 123 files (117 browser, 6 emulator). The 3 known limits fail as expected |
| GitHub 52001500530 on `b10ba97f`: AC 61 twice | 168 of 168 |
| PC, as reported: `camera-scan-shots-h1777` on `a0e3ed74`; real card pictures on `79f80b1e` | green; 6 stars missed in 85 signed lays, 0 false stars. One block stalled and passed when run again. No scanner code changed after either commit, so both count for `b10ba97f` |
| PC on `b10ba97f`, as reported: emulator files | 93 passed, 0 failed: `password-sign-in` 16 (in three parts), `camera-scan-signout` 4, `displayed-cards-h1892` 7, `new-deck-draft-h1829` 1, `marks-compat-h1559` 9, `friend-collection-h2060` 8, `second-press-shell` 8, `friend-phone-filters-h2177` 34, `select-all-h2182` 6. With the full round, every browser and emulator file ran |
| PC on `79f80b1e`, as reported: rules and functions | rules 153 of 153; functions 130 passed, 1 skipped (`price-link-cache.test.ts`, "full pull on the local 2026-12-14 cache": its data is missing; the price run below covers it). Nothing in `functions/`, `shared/` or the rules changed after that commit |
| GitHub 51991682848 on `79f80b1e`: full round | 1 failed, a hasty test, repaired in c7d8ccba |
| GitHub 51991719627 on `79f80b1e`: AC 61 twice | 168 of 168 |
| GitHub 51999199943 on `d009729e`: Select all and Hide pressed twice, 10 each | 260 of 260 |

### Retest by hand on `b10ba97f`
Done by the UI sweep on the emulators, 390 x 844 with touch and 1440 x 900 (its report: `UI Sweep/2026-12-26/Retest.md`, commit d1cf205d). Read here in full, not repeated.
- Every sweep fix planned for 0.0.10 is in its list, and each one passed. No copy, tag, deck, friend, trade or gift was lost by a double press with finger or mouse.
- H-2078, H-2108 and H-2109 are not in that list; they rest on their tests.
- A friend's Collection and Wishlist (H-2177) kept the filter in every try. Why the sweep lost it there on `a2915d2c` is not explained; at worst a filter has to be chosen again.

New findings. All can wait for 0.0.11:

| Row | Judgement |
|---|---|
| H-2191, P2: by keyboard at 1440, Enter twice opens the Delete question twice; answering both deletes a second copy, and Undo brings back only one | **Later, but first in 0.0.11**: it is the only one that can cost a copy. It takes two quick key presses and then a second Delete in a question that is still open. Very likely older than this release: `openDelete` and `dialogConfig` are the same on `main`, and the new double-press rule leaves keys alone on purpose. 0.0.9 was not run |
| H-2190, P3: Escape closes the filter menu and ends Select mode | later; the selection is lost, no card |
| H-2168, P3: "You're offline." stays until OK | later. New in 0.0.10, but every error notice in the app stays until it is closed |
| H-2192, H-2193, H-2165, H-2166, H-2167, H-2169, all P3 | later; nothing is lost |

### Conditions
- The pins of row H-640 are corrected with the bookkeeping, before the PR.
- If any app code changes after `b10ba97f`, that change needs its own check.

### Not covered in try 3
- A real phone with its on-screen keyboard, Safari and Firefox.
- A counter-offer really sent by hand, and a real Delete after Select all by hand at 1440 (the emulator test covers that Delete).
- At 1440 some controls had only text under the second press, and some places were not tried there. For those the tests count, not the retest.
- One browser tab grew to about 1 GB during the retest, not explained. Measured afterwards, the app went from 25.5 to 32.5 MB in 30 rounds, most of it in the first; adding cards for a long time was not measured.
- The switch of the stand-in list (H-1840, see below), the checks named for H-1930, H-1894 and H-1607, and [[Tournament Results]], which is still too old (H-2106).

### Price run of 2026-12-26, 21:00 UTC (H-1840)
The public price document was read here after the run; the log figures are as reported by the orchestrator.
- **Price linking works on live data.** No error; 13 groups, 28 requests, 1,394 printings linked, the same as the day before. The document holds 1,401 prices: the 1,394 and the 7 whose name check failed, which keep their link by PRICE-022. The 14 without a match are tokens only (UNL, VEN).
- **Signed Jarvan IV: yes, by the log and the code.** The run moved the old id `RAD-179*/167!exemplar of demacia` to a new one. The list still has 117 entries, now with 117 different codes instead of 116, so the card no longer shares its number with another. The list itself was not read, because it needs a sign-in.
- **Switches: half shown.** `prices/tcgplayer` is on after the run. The switch of `prices/standins` was not read, and neither was read just before the run. That a switch set to off survives a run is shown by the tests of H-1766 only.
- H-1840 stays open until the stand-in list's switch has been read once. It doesn't block the release: this function is live already and is the same in this release.
