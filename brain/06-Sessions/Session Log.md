---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-06: Friends and trades run, orchestrator (`loop/H-829-friends-trades`)

- Orchestrated parallel sub-sessions (RJ 2026-12-04): specs H-829 / H-835, UI brief H-830, builds H-836, H-831 / H-832, H-833, H-860, H-880, H-881, H-834, H-865, with the follow-ups they filed. Each branch was merged into the run branch as it passed validation; conflicts were in brain notes and `functions/src/index.ts` only (both sides kept; H-884 marked a duplicate of H-863).
- Combined checks after the H-880 merge: lint, build, unit 2389/2389, rules 111/111, functions 97/97 (one earlier functions run failed 74 tests right after the unit run, then passed twice unchanged: emulator start-up, not a code fault). Final checks (validator, H-865 on 3613a02): unit 2596/2596, rules 115/115, functions 99/99, e2e:emulators 1/1 (two-user trade).
- Open: H-864 (P2), H-845 (P3); RJ items in [[Current State]] "Waiting on RJ".

## 2026-12-06: H-865 friend pages on a cold load (builder, `claude/wizardly-bassi-41c318`)

- Root cause fixed in `FriendViews`: it clears every view only on a real account switch (uid A → B) or sign-out (uid → null), not when the first uid arrives at session restore (null → uid). Each clear bumps an epoch and drops calls in flight, so an answer for the old account is never stored under the new one. Friend pages also open the view again after a switch; the trade editor's re-open-an-emptied-view workaround is removed. [[Friend Pages Build H-860]], [[Trade Screens Build H-834]].
- Tests (FRND-068): 5 new in `friend-space.spec.ts` (answer then uid, uid while in flight, switch re-opens, switch in flight never stores the old answer, sign-out clears), 2 in `trade-editor.spec.ts`; the 3 race tests fail on the old code.
- e2e on the emulators now uses `demo-rift-builder` (new `emulators` Angular configuration, `environment.emulators.ts`) and deep-links B into A's wishlist (a real cold load); passed. [[Browser Tests]].

## 2026-12-06: H-834 trade screens (builder, `claude/wizardly-bassi-41c318`)

- Built the trade screen (new and counter), the trade page, the Trades tab and the trade notices on the H-880 back end; `TradesRemote` gains `watchTrade`, `history`, `getReceipt`. Notes: [[Trade Screens Build H-834]], [[API Contracts]] v1.54.
- First emulator e2e: `npm run e2e:emulators` (`web/playwright.emulators.config.ts`, `e2e/trades-two-user.emu.ts`) runs SPEC-019 AC 23 with two fresh accounts; passed. [[Browser Tests]] explains the setup.
- Fixed on the way: History waited for nothing on a cold load; the trade screen re-opens an emptied friend view. Filed H-864 (picker filters) and H-865 (friend pages on a cold load).

## 2026-12-06: H-883, H-886, H-887 trade sync in the specs (spec-writer, `claude/vibrant-bose-1ced42`)

- [[Trades]] 0.1.5 (H-883): TRADE-001 and TRADE-060 (8) agree: the friendship check runs on propose, counter and accept only; decline and cancel can always close a pending trade (as built in H-880, *default, proposed*, Open question 17, new AC 26). Impacts list now says where each item stands.
- [[Accounts and Sync]] 0.28 (H-886, H-887): the receipts query and cursor (SYNC-040, 045, 116, 120: a pull that returned a document is 1 read more, a pull with no changes stays 2; first sign-in 4, was 3; ACs 3, 4, 83, 84, 87, 94), `acceptTrade` server exceptions (SYNC-011, SYNC-018 (g)), receipt bookkeeping in the sync log (SYNC-030, Data contract), trade rebase in SYNC-041, SYNC-173 / 174 (a), new SYNC-175. Counts match `sync-engine-major.spec.ts` (3), `sync-engine-first-sign-in.spec.ts` (4, ≤ 16) and `test-data-ops.spec.ts` (9); tests not re-run here.
- Same pass (L-014 gaps): [[Test Data]] 0.3.10 (Remove 9 reads), [[Wishlist]] 0.1.13 (trade arrival in WISH-070 / 075), [[Privacy Notice Draft]] 0.6.1 (trade retention sentence, needs RJ), ADR-0012 text sync; pins moved in SPEC-005, 015, 017, 018, 019, the Spec Index and ADR-0012. Builder item H-888 (a test for AC 26). Rows set to `verify`.

## 2026-12-06: H-881 trade sync safety (builder, `claude/vibrant-bose-1ced42`)

- SPEC-019 section H: the receipts pull with its own `receipts` cursor, after the state and deck queries and only when they returned a document (TRADE-105); `shared/trade-rebase.ts` `rebaseOnReceipt()` with cases (a) to (d) for cards, placements, deck copies and wishlist entries, run by `web/src/app/shared/sync/rebase.ts` before the per-item merge (TRADE-106); a locked deck a trade left short is unlocked and named in the COPY-065 notice (TRADE-107). [[API Contracts]] 1.53, [[Firestore Data Shape]] cost note.
- Defaults, proposed: a document counts as handled only when the pull returns it with `syncedAt` at or after the receipt's; a document whose cursor had already passed the write (a log from before H-881) gets no delta; the `removed` flag is display data; TRADE-107 checks every deck a handled receipt took copies from, case (b) included.
- Checks: web unit 2452/2452 (63 new), lint, build; `test:functions` 9 files, 98/98; `test:rules` 13 files, 115/115 (JDK 21). Three read-count pins moved by +1 for the receipts query (SPEC-010 AC 83 and SYNC-116 say 2 queries: a spec-writer follow-up).

## 2026-12-06: H-862 friend view tests (builder, `claude/wizardly-bassi-41c318`)

- Tests only, no code change: `friend-space.spec.ts` gains FRND-068 / FRND-023 removal from the Friends list row and from the friend page's More actions (cache dropped, the next open calls `getFriendView` again), FRND-070 (f) `DECK_LIMIT` and failed write (DECK-092 / DECK-093 messages, nothing created, pressable again) and FRND-070 (d) one write while saving.
- `friend-view.test.ts`: "FRND-065 / AC 19 writes nothing…" renamed to "FRND-065 writes nothing…"; [[Cloud Functions]] says AC 19 / FRND-066 (read count, 8 + max(1, N)) is unchecked. [[Friend Pages Build H-860]] partial line fixed to "couldn't be shown."
- Checks: lint pass; build OK; unit 160 files 2339/2339; test:functions 7 files 67/67 (JDK 21). Not pushed; board statuses untouched.

## 2026-12-05: H-860 the friend view (builder, `claude/wizardly-bassi-41c318`)

- Built `buildFriendView()` / `readFriendViewInput()` in repo-root `shared/friend-view.ts` (reuses `shared/sharing.ts`), the `getFriendView` callable (own H-860 block in `functions/src/index.ts`), the `FriendViews` session cache, and read-only friend Collection, Decks, deck detail and Wishlist pages with Copy deck list, Add to my decks (DECK-148), Ask for this card, wishlist Trade links and a `/friends/trades/new` placeholder for H-834.
- Choices (default, proposed): see [[Friend Pages Build H-860]]; getFriendView reads 8 + N documents (spec 7 + N, plus the caller's username check).
- Checks: see the H-860 report (lint, build, unit, functions on the emulators with JDK 21). Screenshots: `brain/04-UI/screenshots/H-860/`. Not pushed; H-860 not set to done.
## 2026-12-05: Trades back end (H-880, builder, `claude/vibrant-bose-1ced42`)

- Built SPEC-019 0.1.4 without screens: the five trade callables (`functions/src/trades.ts`, `trade-data.ts`), one accept transaction over both users' documents with S stamps and server `syncedAt`, receipts with deltas, remove friend cancelling open trades in its own transaction (TRADE-130) and account deletion cancelling and anonymising trades (TRADE-131); pure logic in repo-root `shared/trades.ts` and `shared/trade-plan.ts` (availability, visibility, move plan, `applyArrivals` port); `trades/` and `tradeReceipts/` rules, two composite indexes, TTL; web `TradesRemote` adapter, `SyncService.flushForTrade()`, `TradesService` feeding the Friends badge.
- Choices (default, proposed, listed in the report): decline and cancel need no friendship; old lock keys ignored once copies are migrated; a missing `state/collection` is created with `catalogVersion: ''`; TTL chosen over a scheduled function. The rebase merge (TRADE-104…107) is split out as H-881.
- Checks: functions build pass, `test:functions` 78/78; web lint pass, build pass, unit 2342/2342 (first full run had 2 timing failures in decks-list and collection-search, both pass alone and on the rerun); `test:rules` 111/111 (JDK 21). Not pushed; H-880 set to `verify`.

## 2026-12-05: H-833 owner-side hiding and Collection Select mode (builder, `claude/competent-neumann-676854`)

- Built `users/{uid}/state/sharing` end to end (store, sync area with tombstones, merge, push by FieldPath, rules in a separate H-833 block, index exemptions), pure helpers in repo-root `shared/sharing.ts`, Hide from friends on decks, folders and cards (card dialog, card-level) with Undo and owner marks, and Collection Select mode (Hide / Show, Move to…, Remove from collection as one write set).
- Spec over brief: the mark reads "Hidden from friends", hide and show have Undo (FRND-046), the folder hide is a ⋮ item (FRND-042), the card control is a button. Decks list shows the mark only (a tile is one link).
- Checks: lint pass, build pass, unit 2213/2213, rules 121/121 (JDK 21). Screenshots: `brain/04-UI/screenshots/H-833/`. Not pushed; H-833 not set to done.

## 2026-12-05: Friends (H-832, builder, worktree `claude/nice-curie-5cb4dc`)

- Built SPEC-018 FRND-001…005, 010…016, 020…027, 090…092 hooks: six callables (`functions/src/friends.ts`), rules for `friendRequests/`, `users/{uid}/friends/`, `rateLimits/`; `/friends` and `/friends/trades` (Trades = empty state until H-834), Add friend dialog, requests, friends list, Remove friend, the sidebar Friends item with the red badge, the phone account-menu item (4 dividers) and the active account tab; account deletion step 2b (`deleteSocialData`, releases the username).
- Choices (default, proposed): spec strings over the brief where they differ (OQ 15: "Remove {name}?" / **Remove**; no notice after decline or cancel); View and Trade on friend rows hidden until H-860 / H-834 build their routes; badge and listeners run app-wide from the account menu; the phone menu item is rendered only at the 40rem query.
- Checks: web lint pass, build pass, unit 2245 pass; `test:rules` 88 pass; `test:functions` 51 pass. UI not checked in a live browser (needs a signed-in two-user emulator session).

## 2026-12-05: Unique usernames (H-831, builder, `loop/H-829-friends-trades` worktree)

- Built SPEC-010 0.27 SYNC-167…171: `shared/username.ts` (SYNC-153 check moved here, `usernameKey`, callable types), the `claimUsername` callable (transaction on `usernames/{key}`, old key freed, friend edges refreshed), the one-time migration (`functions/src/tools/`, dry run by default, `--write` to apply, `--project` required; run command in [[Cloud Functions]]), the client call via `getFunctions(app, 'us-south1')`, the "That username is taken. Try another." inline error, the "Choose a new username" prompt for released names, the v0.27 lines ("Your friends see this name.", the new prompt line), and rules: `usernames/` closed, `username` / `usernameReleased` unchangeable by clients (`validUsername` removed).
- Checks: web lint pass, build pass, unit 2201/2201; `test:rules` 76/76; `test:functions` 34/34. Migration CLI smoke-run on the emulators only; never against production.
- Open: deleting an account leaves its `usernames/` claim until `deleteSocialData` (H-832); between the rules deploy and the new web build the old web cannot save a username.

## 2026-12-04: Brain sync after the Redesign B merge (H-828, `loop/H-828-brain-redesign-sync`)

- RJ merged PR #172 and asked for the specs to match. spec-writer (Sonnet) swept the live brain: SPEC-010 0.26.1 (Sign in, theme and account wording at the sidebar foot above 40rem; 23(b) copy still open), SPEC-005 0.35.1, SPEC-016 0.1.10, SPEC-017 0.1.2 (branch wording now `dev`), Spec Index, ADR-0011 (still `proposed`), API Contracts, Design Direction (old bullets marked superseded), UI Index (App shell row), Current State (Wishlist listed as a section). Text only; dated briefs, reviews and validation notes left as records.
- Left: the `web/src/app/app.html` comment still says the rail runs 40 to 64rem; the code uses 80rem (comment only).

## 2026-12-04: Workspace redesign, three options to Redesign B (orchestrator, `loop/H-820-workspace-redesign`)

- RJ asked for a professional enterprise look with smooth ease-out motion; three sessions built A (crisp), B (workspace) and C (premium) on their own branches. RJ picked B's sidebar and breadcrumbs with C's roundness, then iterated: uniform borders, a 10 px control corner, Sign in and theme at the foot of the sidebar, icon-only Collapse.
- ui-engineer audit (desktop, motion, phone): 36 findings, 32 fixed in round 6; validator FAIL on round 6 (stale e2e, Wishlist columns, small checks), PASS on round 7 (e2e 167/0 failed). spec-writer aligned SPEC-010, 005, 016, 017, 012, 013, 014 and the UI notes (H-821). [[ADR-0011 Workspace Redesign]] `proposed` (H-827); open items H-822 to H-826.

## 2026-12-04: /board run, operator mode (`loop/board-2026-12-03-2337`)

- H-815, H-816 (spec text after the fade build; SPEC-005 0.34, SPEC-016 0.1.8) PASS on try 2 (one stale pin, H-819, fixed); H-817, H-818 PASS on try 1. The first H-815 / H-816 worker stopped before writing anything and was resumed by message. PR: [#171](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/171), RJ merges.
- H-817 cause shown: the card-sheet test measured the sheet during its 220 ms slide-in after a fixed 350 ms wait (one-by-one runs failed up to 21 of 100); it now waits until the sheet has no animation and its top holds for three frames: 100 of 100. Parallel load as a trigger not shown. H-818: 20-character username test at 360 x 780 passes on the current app.
- Checks: lint, build, unit 2173; builder's full e2e 167 passed, 1 skipped (not identified). Not run: rules tests. Text-only pin lag left: Home Page, Physical Copies and Folders, Test Data pin SPEC-005 0.33.

## 2026-12-03: RJ's H-811 answers, H-812 to H-814 (`loop/board-2026-12-03-2204`)

- RJ (chat): "1 second is good", "yes" to the dev-build logs, "yes" to clicks landing during fades. One sub-session (spec-writer then builder). H-812 PASS try 2 (stale pins), H-813 PASS try 3 (AC 89's setup could not exist, then a misread Clear filters button; lesson L-009), H-814 PASS try 1: `shared/fade-click.ts` for the Card / List, theme and Decks-list fades. SPEC-005 0.33 (OWN-162).
- A click lands only on the same control in the same place before and after, otherwise it just ends the fade (*default, proposed*; SPEC-005 Open question 34 for RJ). Dev-build-only logs are not established (no production build tested).
- Checks: unit 2173, fade-click 29/29, motion 23/23, section bar 8/8, card-search, cold-load, home-h787, guest-test-data, wishlist pass; card-sheet 16/17 then 3/3 (H-817). Filed: H-815, H-816, H-817. PR: [#170](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/170), RJ merges.
