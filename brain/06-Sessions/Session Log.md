---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-09: H-960 import fills short decks (builder, `loop/H-958-import-autofill`)

- Built SPEC-015 0.4 COPY-067 (`planImportFill`, `addedCardKeys`; take step shared with `autoFill`) and SPEC-003 0.21 IMP-081 ("Fill your decks?" step per [[Brief H-959 Import Fill Step]], `shared/import/fill-step.ts` + an `import-dialog.ts` branch, `CommitHooks.askFill`). One write set with the import; plan-changed recheck; deck sentence in the notice; Undo restores filled decks deck by deck (COPY-064 v0.4). WISH-072 needed no code (arrivals are judged by quantity and tags only).
- Tests: 39 new (14 engine, 12 commit/Undo, 13 step + dialog). Full unit 2728/2728, lint clean, prod build clean. Not checked in a browser; RJ to look at the step at 390 and 1440.

## 2026-12-09: RJ UI tweaks H-970 to H-975 (builder, `loop/H-970-ui-tweaks`)

- Collection Select / Done moved under Sort by from 40rem (a slot at the end of the search bar's filter row; COLL-118 (k)); the floating button's right edge now subtracts the sidebar's width (COLL-094 (a)); phones: a notice overlays and no longer pushes a dialog down (SYNC-161 (h)) and the swipe is phones only (SYNC-162 (c)); Energy, Power and Might lost Unknown (SEARCH-041) and their number buttons are centred with one style (SEARCH-026).
- Found and fixed: the swipe never worked when it started on the notice's text (the label scrolls, so its own `touch-action: auto` won and the browser cancelled the drag); a swipe over a dialog now gives focus back. Tests named by requirement ID, unit and e2e; after shots in `brain/04-UI/screenshots/H-970`. Choices in SPEC-014 Open question 12 (numbered 10 on the branch; renumbered in the combined PR). Servers stopped.

## 2026-12-08: Preview deploy, two-user friends test, H-939 (orchestrator, `loop/H-939-friend-page-after-loss`)

- Deployed `dev` (d17930f) to the `sync-test` preview channel (production untouched). New emulator test `web/e2e/friends-two-user.emu.ts`: two accounts through requests (decline, cancel, accept), friend pages, hide / show, declined and cancelled trades, Remove friend, removal by the other side and account deletion.
- It found H-939: a lost friend's page still showed their cached collection (FriendViews was dropped only on your own removal). Fixed: every friends snapshot drops views of anyone not on the list, and an open page re-asks the server. Validator PASS (unit 2677, e2e:emulators 7/7); a fade-click e2e failure seen once in the full run did not reproduce on dev or the branch.

## 2026-12-06: Friends and Trades design review (ui-engineer)

- RJ: "Run the ui builder on it for any improvement". Saw it running on the emulators (port 4330, `demo-rift-builder`) with 4 seeded accounts, at 1440 and 390 in light and dark: [[Critique Friends and Trades 2026-12-06]].
- Filed builder H-900…H-914 and H-919, RJ proposals H-915 (legality on a friend's deck with hidden cards) and H-916 (trade notice timing and placement), and spec-writer H-917 and H-918. No code changed. Servers stopped.

## 2026-12-06: Board run `loop/board-2026-12-06-1740` (after PR #174)

- Trimmed 32 done rows. Spec pass H-866 (SPEC-014 trade host), H-845 (pin sweep), H-823 / H-824 proposals; H-890 Trades pins.
- RJ answers 2026-12-06 recorded with his words ("All defaults good" + the four options he selected; "Those 3 open are good on those" for H-823, H-824, H-826): SPEC-018 / SPEC-019 / SPEC-014 open questions, the friend and trade UI choices, privacy notice 0.6.1, ADR-0011 accepted, H-822, H-825. Agent-file sentences H-863 / H-846 added. SPEC-019 Open question 13 reopened (H-896: RJ wasn't told its default).
- Built H-891 (approved privacy notice text), H-892 (outlined nav icons, WISH-002), H-893 + H-895 ("Search cards" phone placeholder, SEARCH-010, unit + e2e). Validation: unit 2611/2611, e2e search-placeholder 3/3, lint, build.

## 2026-12-06: H-891, H-892, H-893 privacy text, outlined nav icons, phone placeholder (builder)

- H-891: `privacy-notice.md` now holds the approved 0.6 / 0.6.1 friends and trades text word for word; "Last updated" is `[set on release: date dev → main ships friends]`, "Effective" unchanged. H-892: no nav item swaps to a filled icon (removed `activeIcon`, `bookmark_filled`, the active-state binding in `app.html`). H-893: `CardSearchBar` placeholder is "Search cards" when `phone()` and the label is the card-level default; aria-label unchanged; Collection keeps "Search by name".
- Tests: new WISH-002 (app.spec), 3 SEARCH-010 (card-search.spec), SYNC-174 (privacy-page.spec); privacy page and release-check specs updated to the friends marker. Lint clean, build clean, unit 2611/2611. No screenshots, no e2e run (only a comment in wishlist.e2e.ts changed).

## 2026-12-06: H-864 trade pickers as the card search (builder, `claude/wizardly-bassi-41c318`)

- The trade pickers (TRADE-011 / TRADE-012) are now the brief H-830 §7.2 `app-card-search` add mode: new SPEC-014 host `trade` (`HOST_GROUPS.trade`: Domain, Type, Set; Owned off), results still one per printing (`pickSearchItems`), same counts, locked-deck reasons and Add with the polite status. `TradePickerData.catalog` added; the shared search bar itself is unchanged. [[Trade Screens Build H-834]] "Pickers (H-864)" lists the choices (*default, proposed*).
- Tests: 6 in the new `trade-picker.spec.ts`, 2 in `trade-screen.spec.ts`, 2 in `card-search.spec.ts`; the H-834 picker tests pass unchanged. Lint clean, build clean, unit 2606/2606, rules 115/115, functions 99/99, e2e on the emulators passed (its picker selectors still fit).
- Filed H-866 (spec-writer): name the trade host in SPEC-014 and the pickers' filters in SPEC-019. Screenshots: `brain/04-UI/screenshots/H-864/`.

## 2026-12-06: Friends and trades run, orchestrator (`loop/H-829-friends-trades`)

- Orchestrated parallel sub-sessions (RJ 2026-12-04): specs H-829 / H-835, UI brief H-830, builds H-836, H-831 / H-832, H-833, H-860, H-880, H-881, H-834, H-865, with the follow-ups they filed. Each branch was merged into the run branch as it passed validation; conflicts were in brain notes and `functions/src/index.ts` only (both sides kept; H-884 marked a duplicate of H-863).
- Combined checks after the H-880 merge: lint, build, unit 2389/2389, rules 111/111, functions 97/97 (one earlier functions run failed 74 tests right after the unit run, then passed twice unchanged: emulator start-up, not a code fault). Final checks (validator, H-865 on 3613a02): unit 2596/2596, rules 115/115, functions 99/99, e2e:emulators 1/1 (two-user trade).
- Open: H-864 (P2), H-845 (P3); RJ items in [[Current State]] "Waiting on RJ".

## 2026-12-06: H-865 friend pages on a cold load (builder, `claude/wizardly-bassi-41c318`)

- Root cause fixed in `FriendViews`: it clears every view only on a real account switch (uid A → B) or sign-out (uid → null), not when the first uid arrives at session restore (null → uid). Each clear bumps an epoch and drops calls in flight, so an answer for the old account is never stored under the new one. Friend pages also open the view again after a switch; the trade editor's re-open-an-emptied-view workaround is removed. [[Friend Pages Build H-860]], [[Trade Screens Build H-834]].
- Tests (FRND-068): 5 new in `friend-space.spec.ts` (answer then uid, uid while in flight, switch re-opens, switch in flight never stores the old answer, sign-out clears), 2 in `trade-editor.spec.ts`; the 3 race tests fail on the old code.
- e2e on the emulators now uses `demo-rift-builder` (new `emulators` Angular configuration, `environment.emulators.ts`) and deep-links B into A's wishlist (a real cold load); passed. [[Browser Tests]].

## 2026-12-06: Friends critique fixes H-900, H-901, H-905…H-908, H-912…H-914 (builder, `loop/board-2026-12-06-2100`)

- H-900: the TRADE-113 live notices open as `TradeNoticeBody` (View + 44 px Dismiss); Dismiss puts focus back where it came from, else the dialog or `#main`. Timing unchanged (H-916 is RJ's).
- H-901: `NoticeLayer` keeps notices above dialogs (H-189, RJ) but, while one is open, opens them below its header (`html.notice-below-dialog-head`, `--notice-dialog-top`); layering them under the dialog would undo H-189.
- H-905 danger label token on `.danger-text`; H-906 History chevron; H-907 phone line grid; H-908 picker bar bleeds by the dialog's 24 px padding; H-912 bar shows `tradeTotals()`; H-913 "Added to Card Inbox" link in Receiving, "Taken from" (`.taken`) under Sending; H-914 one-row phone bar without Cancel.
- Checks: lint clean, build clean, unit 2657/2657, e2e:emulators 1/1 with the new layout and notice checks in `trades-two-user.emu.ts`.

## 2026-12-07: Board run 2026-12-06-2100, orchestrator (`loop/board-2026-12-06-2100`)

- RJ answers recorded (PR #176, merged): Trades OQ 13 "Live notice and badge too", Search OQ 7 "Just search by name", Friends OQ 8 "Never expire"; H-915 / H-916 "Both (a)".
- Built and validated: H-272 / H-421 near-miss import picks, H-930 VARIANT_UNMAPPED note; specs H-898, H-899, H-935, H-937. ui-engineer critique of Friends and Trades filed H-900…H-919; built H-900…H-914, H-919, H-931…H-938. The notice-over-dialog fix took 4 validation rounds (H-901 → H-933 → H-936 → H-938); new lesson L-015 (probe short viewports).
- Final checks: lint, build, unit 2672/2672, full Playwright 176 passed / 1 skipped, e2e:emulators 1/1.
- Left: H-917, H-918 (spec-writer, P3); RJ items in [[Current State]].

## 2026-12-08/09: Riot API key, live card snapshot, orchestrator (`loop/H-942-card-snapshot`)

- RJ 2026-12-08: "we got the Riot API key"; live `riftbound-content-v1` fetched (data.version 1.5.21, lastUpdated 2026-12-07, 6 sets, 1,415 printings). RJ accepted [[ADR-0013 Card Data Snapshot]] ("Accept ADR-0013"): the app reads a committed `data/cards.json` built by our ingest, images linked to Riot, no card server. RJ gave the key's rate limits (Riot Developer Rules #12) and asked to run in parallel ("disregard usage saving") with each step in its own sub-session.
- Done and validated: H-021 / H-945 research ([[Riot Content API Live Shape]]; official API page read in a browser), H-941 SPEC-001 0.5 + API Contracts snapshot contract + COLL-124 spec, H-942 / H-943 app reads the snapshot and ingest builds the live shape (1,108 cards; V-003 8/8), H-944 five consumer specs aligned, H-949 / H-950 traceability fixes (H-943 passed on try 3).
- Final checks: services 120/120, web unit 2,687/2,687, e2e 176 passed / 1 skipped (try 1), V-003 0 unresolved.
- Left: **H-948 (RJ, P0) ask Riot for the image host**, no card images until then; H-946 (COLL-124 build, F1 tests), H-947 (spec gaps), H-951 (P3 tests); RJ's open questions in [[Current State]].

## 2026-12-09: Wishlist Add cards overlay H-978 (builder, `loop/H-970-ui-tweaks`)

- Built SPEC-016 0.2.1 WISH-021…028 and [[Note H-977 Wishlist Overlay]]: no Add button under a result; a full-card overlay "Add 1", split into "Add 1" (top) / "Remove 1" (bottom) from one on; the ×N count reuses `app-count-badge` with a new `min` input (1 here, Collection keeps 2); every tap saves at once; new engine `removeOneCard` (Any entry first) and `Wishlist.removeOneCard`.
- Tests: unit (dialog, count badge, engine AC 25, page AC 24 save count) and e2e `wishlist-overlay.e2e.ts` (desktop hover / focus, Tab order, phone touch, 44 px, contrast both themes, reduced motion); AC 3 e2e updated. After shots in `04-UI/screenshots/H-970`.
- Defaults recorded as SPEC-016 Open question 19. Filed H-982 (dialog jumps under reduced motion, pre-existing). H-976, H-977, H-978 set to `verify`.

## 2026-12-09: Card facts in every card dialog H-980, dialog jump H-982 (builder, `loop/H-970-ui-tweaks`)

- Built SPEC-005 0.36 OWN-014a once: `cardFacts()` and `app-card-facts` (`web/src/app/shared/card-facts/`) in the Deck detail card content, the deck editor card sheet (DECK-149, the `<dl>` is gone), the Wishlist details (WISH-033 (g)) and a new Card section in the Collection dialog (COLL-103 (i)). SPEC-001 CARD-058 `domainDisplayName` / `cardTypeLabel` in `web/src/app/core/cards/display-names.ts`, also used by the Domain filter labels and chips (URL values compare case-insensitively), deck stats and rule-check text.
- H-982: under reduced motion the global 0.01ms transition made `placeNotices` measure a mid-transition box and re-run on its own `transitionend`, so the dialog flipped about 85 px. The room is now measured and set with transitions off, and those transitionends are ignored. The reduced-motion overlay e2e uses hover again and checks the box holds still.
- Tests: unit 2,749 passed; e2e 197 passed / 1 skipped; lint and build clean. After shots `after-*-card-facts.png` (the test data has no domains or stats, so the shots show two lines). Defaults: SPEC-005 Open question 36, SPEC-007 Open question 18. H-979, H-980, H-982 set to `verify`.

## 2026-12-09: H-965 domain colour swatches, orchestrator side session (`loop/H-965-domain-swatches`)
- RJ asked for domain icons and colours in the Domain filter. Research found no official icon source: the Riot payload has no domain entries or icon media, and the media host has no listing. RJ picked "Color swatches only".
- SPEC-014 0.4.12 SEARCH-056 (spec-writer). Builder: swatches on the desktop menu, phone sheet and chips, using the `--chart-*` tokens. Validated: try 1 FAIL (H-966..H-968), try 2 PASS. New lesson L-017.
- H-990 closed: RJ, chat: "Keep the chart colors for now" (swatch colours = `--chart-*` tokens).

## 2026-12-09: H-991 card-number search, orchestrator side session (`loop/H-991-card-number-search`)
- RJ: "Let's also allow the user to search by card number like RAD-090 and it's variants like RAD-090a"; then "For collections, wishlist and everywhere you search for a card" and "rad-090 will still show it's variants. Capital letters and spacing ( , -) don't matter. Every card search screen".
- SPEC-014 0.4.13 SEARCH-015, AC 17 to 17e (spec-writer). Builder: pure parser `card-number.ts`, wired into the shared matcher (deck editor, Collection, Wishlist page and add, trade pickers) and the friend collection. Validated: try 1 FAIL (H-993, friend collection untested), try 2 PASS.
- Parked for RJ: H-992 (label still "Search by name"). No PR: RJ wants one combined PR at the end.

## 2026-12-09: RJ's answers of 2026-12-09, orchestrator side session (combined PR #183, `loop/board-2026-12-09-combined`)
- Recorded RJ's words: H-992 "Just say search", H-996 "Yes keep it consistent. Any others like that also capitalize", H-989 "Patch it", H-969 "Approve", H-011 "I've already registered my product...", H-042 "not yet...", H-092 "yes research these...", H-484 "I like show/hide cards", H-203 "not yet", H-012 "stick to firebase for now" (ADR-0004 accepted). Later in the run: H-1002 Wishlist Add cards gap, H-1004 FAB over the footer, H-1009 / H-1010 card-tag search.
- Specs: SPEC-001 0.6.4, SPEC-002 0.8.7, SPEC-003 0.21.6, SPEC-005 0.36.3, SPEC-006 0.28.1, SPEC-007 0.26.2, SPEC-010 0.29.1, SPEC-014 0.4.19. Research: [[Keyword Definitions in the Riot API]], ADR-0008 option A2 (still `proposed`). Built: H-998, H-999, H-1002, H-1004, H-1008, H-1010, H-1014, H-1017.
- Validation: 4 rounds ([[Validation RJ answers 2026-12-09]]); final gate lint, prod build, unit 2868/2868, e2e 3 x 208 pass, emulator 7/7. Lessons: L-001 and L-011 widened, L-020 new.
- Parked for RJ: H-092 (ADR-0008), H-1018 (+ H-1009, H-1011, H-1016: SEARCH-016 labels after 3 tries), H-1003 (tag display names), H-997 (questions for Riot), H-042, H-203. Blocked on H-092: H-1000, H-1001.
