---
tags: [loop, validation]
item: H-860
archived: true
archived_on: 2026-12-13
---
# Validation H-860

The friend view: `getFriendView` with `buildFriendView()` / `readFriendViewInput()` in repo-root `shared/friend-view.ts` (FRND-050…070), read-only friend Collection, Decks, deck detail and Wishlist pages, Copy deck list and Add to my decks (DECK-148), Refresh and the session cache. Branch `claude/wizardly-bassi-41c318`, diff base `origin/loop/H-829-friends-trades` (40 files). Links: [[Friends and Visibility]] · [[Plan Friends and Trades]] · [[Friend Pages Build H-860]].

## Run 1 (2026-12-06)

2026-12-06 · H-860 · FAIL · V-008 (lint, build, unit), test:functions, test:rules, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008, L-013 · 1 traceability failure (H-862)

**Checks run**
- V-008 web: `npm run lint` all files pass; `npm run build` OK; `ng test --watch=false` 160 files, 2334/2334 pass, exit 0.
- L-002: unit output scanned: 0 `NG0` codes, 0 unhandled errors (only jsdom's "Not implemented: scrollTo" lines).
- test:functions (JDK 21.0.13; the first try found 8080/9099 held by another session's emulators, so it waited about 100 s until they were free): 7 files, 67/67 pass. `friend-view.test.ts` (16 cases) calls the real callable on the emulators and checks the serialized response: a hidden deck's id and name, a hidden folder and a hidden card's cardKey are absent, and no FRND-057 fields (notes, source, history, tags, useForDecks, fromDecks, timestamps, sharing maps) are in it. Accept's "hidden items never leave the server" holds.
- test:rules: 11 files, 99/99 pass. Emulators stopped afterwards (ports 8080/9099/5001 free).
- V-010 (no metagame terms in added lines), V-011 (no Firebase imports outside `core/sync/adapters/`; `shared/friend-view.ts` imports only `./sharing`), V-012 (`RGAPI-` only in docs that describe the check): pass.
- V-009: every wikilink added in the brain diff resolves; 6 screenshots in `brain/04-UI/screenshots/H-860/`.
- L-008: the caller's and the brain's counts (unit 2334, functions 67, rules 99, "16 cases" in [[Cloud Functions]]) match this run.
- L-003 / L-007: every MUST ID FRND-050…065, 067…070 and DECK-148 has at least one test naming it; FRND-066 (SHOULD) has none. ACs 9, 10, 11, 12, 14, 15, 16, 17, 18, 21, 24 are named in test titles. Strings in `FRIEND_VIEW_TEXT` match FRND-053, 056, 059 (d), 064, 067, 070 (e). "Trade only with a sendable copy" follows brief §5.5 / §8 item 9 (not spec drift).
- L-013: new `(click)` handlers are on buttons and links that return `void` (`leave()`, `refresh()`, `addToMine()`), none cancels the native action. Not in scope beyond that.

**Failures**
- traceability · L-007 · FRND-068 "cleared on a removal (FRND-023)": expected a test that removes a friend and shows the cached view gone and the next open fetching again; actual: `FriendsService.remove()` calls `FriendViews.drop()` but no test covers it (only sign-out, 10-minute expiry and `not-friends` are tested).
- traceability · L-007 · FRND-070 (f) and (d): expected tests for `DECK_LIMIT` / a failed write (DECK-092 / save-failed message, nothing created) and the no-double-press guard; actual: only success (AC 24) and offline are tested.
- traceability · L-003 · AC 19: the test "FRND-065 / AC 19 writes nothing…" asserts no writes but not AC 19's "about 17 document reads"; the title over-states what it checks.
(One row: H-862.)

**Notes**
- `readFriendView` makes 8 + max(1, N) reads (the extra one is the caller's username check), against FRND-066's estimate of 7 + max(1, N); the builder disclosed this in the code comment and the session log.
- [[Friend Pages Build H-860]] says the partial line reads "Some of {name}'s data couldn't be read"; the code and FRND-064 say "couldn't be shown." (fix folded into H-862).
- No browser accessibility or design audit run: the build note marks the pages `needs-RJ`; RJ reviews the screenshots.
- Screenshot data uses sample art whose printed name differs from the tile title (generated test data), not an app bug.

## Run 2 (2026-12-06)

H-860 try 2 and H-862 try 1, commit `232d489` (H-862: five new tests in `friend-space.spec.ts`, AC 19 dropped from a `friend-view.test.ts` title, [[Cloud Functions]] marks AC 19 / FRND-066 unchecked with 8 + max(1, N) reads, [[Friend Pages Build H-860]] partial line fixed).

2026-12-06 · H-860 · PASS · V-008 (lint, build, unit), test:functions, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008 · none
2026-12-06 · H-862 · PASS · V-008 (lint, build, unit), test:functions, V-009, L-002, L-003, L-007, L-008 · none

**Checks run**
- V-008 web: `npm run lint` all files pass; `npm run build` OK; `ng test --watch=false` 160 files, 2339/2339 pass, exit 0 (+5 against run 1). A first unit run done while the functions emulators and the build ran at the same time had 1 timeout (`decks-list.spec.ts` "SPEC-005 AC 26 tournament tile", `waitFor` timed out); that file alone passed 34/34 and the full rerun with nothing else running passed. Load flake, not a failure.
- L-002: the passing run's output has 0 `NG0` codes and 0 unhandled errors.
- test:functions (JDK 21.0.13): 7 files, 67/67 pass. Two earlier tries were environment problems, not failures: one ran beside the web build and the functions code did not load within 10 s; one found the ports held by another worktree's emulators (waited until free). Emulators stopped afterwards (8080/9099/5001/4400 free).
- H-862 (a) FRND-068: two tests named "FRND-068 / FRND-023" remove the friend from the Friends list row and from the friend page's More actions; each checks `remove('uB')` was called, the `FriendViews` view is `null`, and the next open calls `getFriendView` again (calls 1 → 2).
- H-862 (b) FRND-070 (f): "FRND-070 (f) / DECK-092" checks the DECK-092 `limit` text (matches the [[Deck Import]] error table word for word), no deck created, the item pressable again; "FRND-070 (f) / DECK-093" checks "Couldn't save the deck. Nothing was saved. Try again." (FRND-070 (f) word for word), nothing created, a retry saves "Open Deck (from Zoë)". FRND-070 (d): one `create` call while saving, `aria-busy` and `aria-disabled` "true", then cleared.
- H-862 (c) AC 19: no `functions/test` or friend test title names AC 19 now; FRND-065's test asserts no writes only, and its title now says that.
- L-008: 8 + max(1, N) in [[Cloud Functions]] is stated "by the code" and matches `functions/src/friend-view.ts` (2-document `getAll` + 6-document `getAll` + the decks query). The session log's counts (unit 2339, functions 67/67) match this run.
- V-009: the two wikilinks added in `232d489` resolve. V-010, V-011, V-012: nothing new in the added lines (`RGAPI-` only in docs that describe the check).

**Notes**
- SPEC-018 AC 19 / FRND-066 (SHOULD, an estimate) now has no test; the code's 18 reads for 10 decks sits within AC 19's "about 17". Disclosed in [[Cloud Functions]]; no row filed (a SHOULD estimate, not a MUST).
- Not re-run in run 2: test:rules (no rules or rules-test change since run 1's 99/99) and the browser checks (only spec and brain files changed).
