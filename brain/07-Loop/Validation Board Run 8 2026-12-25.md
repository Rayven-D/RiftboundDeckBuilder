---
tags: [loop, validation]
updated: 2026-12-25
status: done
---
# Validation Board Run 8 2026-12-25

H-1770, H-1850, H-1851, H-1899, H-1465 · `claude/board-run-8-copies-trades-887c38`, compared with 693a428d (another run's branch, not under test) · **PASS for all five at 5d81876e, after Retry 1.** The first check, at 57f4ac97, failed on a spec line (H-1851) and a missing test (H-1465); the sections up to Retry 1 describe that check.

## Verdict
| Item | Verdict | Why |
|---|---|---|
| H-1770 | PASS | Specs agree on two tiles (COLL-001, CARD-088, Open question 39, marked *default, proposed*). Arrivals are built in app and server with tests; the trade pre-fill has H-1811's tests; the picker finds the copy by its own number (`printing-of.spec.ts`) |
| H-1850 | PASS | Decided: stays as it is, *default, proposed*, not RJ's decision. The build part of the Accept does not apply |
| H-1851 | FAIL | Code and tests hold. SPEC-001 CARD-094 (a) still says the gap applies |
| H-1899 | PASS | Decision with numbers, *default, proposed*. One number is off, see Notes |
| H-1465 | FAIL | The counting rule holds. Nothing tests that the friend's page uses it |

## Failures
| Item | Category, check | Expected | Actual |
|---|---|---|---|
| H-1851 | spec-drift, L-001 | Every live spec says an accepted trade reads a tag on any id of the printing | `Card Data Model.md` CARD-094 (a): "its known gap, an accepted trade reading the stored id only, applies". TRADE-094, AC 38 and SPEC-007 Open question 38 (c) say it is closed |
| H-1465 | traceability, L-003 | A test for each part of SPEC-007 AC 115: Collection's rail, and the Place select on a friend's Collection | The one test (`places-view.spec.ts:100`) calls `railRows` with the unresolved cards passed by hand. No page test reads a place's count with an unresolved card present. The argument is optional, so if `friend-collection.ts:247` or `collection-page.ts:510` left it out, types and all tests would still pass |

## Checks
**Reused, from GitHub** (job logs read; each run was on a test copy of the commit that differs only in `.github/`):
- Run 51877629617, 57f4ac97: app and test types, functions build, lint, web build, 5038 unit tests in 318 files, 2 speed tests: all passed. The new tests' files ran: `printing-ids` 12, `trade-plan` 35, `wishlist` 25, `places-view` 16, `printing-of` 12.
- Run 51876188256, 024638d5: functions 162 tests in 8 files passed, `trades.test.ts` 50 of them. Since then nothing in `functions/src` or `shared/` changed, and one test name in `functions/test`. The run as a whole is red: its web unit and type jobs failed on a type error in `printing-ids.spec.ts`, fixed in 2f49694c.
- L-002: `NG0912` (`account-header.spec.ts`) and `NG0955` (`move-dialog.spec.ts`) in the unit output. Both are in files this change does not touch. No unhandled error.

**Run here, plain `node` scripts, nothing saved in the repo:**
- Same answer on server and in app: 60,000 random card lists and stand-in lists (replaced, renumbered, taken ids, `!` ids, signatures, special sets, gone, list off), 2,575,424 comparisons of `sameAs` and `tagIds` with `sameAsId` and `tagTargets`, about 754,000 of them on an id that reads as another: 0 differences. `parseCollector` and `collectorKey` agree on 21 written forms and all 1,415 collector numbers.
- Arrivals: up to 20,000 random gifts with four ids of two printings: no copy counted twice, none lost, and `planTradeAccept` and `applyArrivals` leave the same wishlist: 0 differences. Tags and decks were not varied.
- Places: in the same cases, Card Inbox, In decks (empty) and folders add up to Master with an unresolved card present: 0 differences.
- `data/cards.json`: 1,415 printings, no id and no code shared by two cards, as Open question 38 (b) says.

**By reading:**
- `acceptTrade` with the list missing: each id stands for itself, trade accepted (tested). Unknown version: same (tested). Read error or missing card file: same, with a warning (by reading). List off: CARD-091 (unit test).
- A transaction retry reads the wishlists and the list again, so nothing carries over. A repeat after success returns before any of this.
- Labels: the new decisions are marked *default, proposed*, and no new line is given as RJ's. That RJ was told is the board's statement; it can't be checked here.
- V-011, V-012: no Firebase import outside the adapters, no key in the changed folders.
- L-036: each condition in `idsForArrivals` is in TRADE-094.

## Not proven
- **No browser test ran.** The rail, the friend's Place select and the picker's search were not seen on a page.
- **Not run:** Firestore rules tests (no rules changed), and functions `friends`, `friend-view`, `claim-username`, `migrate-usernames`, `username-key`, `price-link-cache`. None covers `acceptTrade`; they would show a side effect of the moved `parseCollector` or of the shared files.
- `acceptTrade` was tested on the emulator, not deployed (H-1930). No test forces a retry or a slow list read.

## Notes
- **Slow list read:** no time limit of its own. If it hangs, the accept fails by timeout with nothing written, and the user can try again. TRADE-094 covers only missing, unreadable and unknown version.
- **A damaged list:** the server drops the whole list for one bad entry or a missing `was`; the app skips that entry (CARD-092). CARD-088's "the same answer as the app" holds only for a sound list. The price job writes sound lists.
- **Rail names on your own Collection:** the count now leaves out unresolved cards, but PRICE-071 still counts them, so a name can read "Card Inbox, 0 copies, total $0.00, 4 copies with no price info". Master already did this; Card Inbox, In decks and folders are new. The Delete folder question also still counts them, which is right: those copies do move.
- **SPEC-018 Open question 26:** "about 60 and 260" is 12 reads a tile for 5 friends and 13 for 20. At 13 it is 65 and 260. The decision stays the same.

## Retry 1
At 5d81876e, compared with 57f4ac97. **H-1851 PASS, H-1465 PASS, overall PASS** (H-1770, H-1850 and H-1899 keep their PASS). "Not proven" above still holds.

- **H-1851:** CARD-094 (a) now says the tag also counts when a trade is accepted, points to TRADE-094 and says it is live after the H-1930 deploy. A search of every live note outside `07-Loop` finds none that still calls the gap open. CARD-088 and TRADE-094 now say what the server does with a damaged list, as the code does.
- **H-1465:** one test per page reads the counts shown in the place rail. Both would fail if the page stopped passing `unresolved` (worked out by reading, not tried):

| Test | Expects | Without `unresolved` |
|---|---|---|
| `collection-page.spec.ts` (Master, Card Inbox, In decks, Main binder, Showcase) | 4, 0, 1, 2, 1 | 4, 4, 3, 5, 1 |
| `friend-space.spec.ts` (Master, Card Inbox, In decks, Main binder) | 6, 1, 4, 1 | 6, 2, 6, 4 |

  The friend's test runs at desktop width; the phone's Place select is given the same rows (by reading).
- **Reused, GitHub run 51879453375** (a test copy of 5d81876e that differs only in `.github/`; logs read): app and test types, functions build, lint, 5040 unit tests in 318 files, 2 speed tests; both new tests passed by name. `NG0912` and `NG0955` as before, no unhandled error.
- **Still valid from before:** the web build at 57f4ac97 (since then only two test files and notes changed) and functions 162 of 162 at 024638d5 (since then one test name in `functions/`, nothing in `shared/` or `data/`).
- SPEC-018 Open question 26 now says 65 and 260. The rail name note is board row H-1931.
