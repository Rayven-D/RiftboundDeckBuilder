---
tags: [moc, state]
updated: 2026-12-25
---
# Current State
> **Read this first.** One screen: what exists, what's decided, what's next. Open other notes
> only when your task needs them. Skip `Archive/` (history only). The `/board` run updates this note.

## Product (ADR-0006)

Product name: **Rift Builder**. Sections: **Decks**, **Collection**, **Wishlist**, **Tournaments** (left sidebar on desktop, bottom tabs on phones) and a home page at `/`. The account menu sits at the foot of the sidebar, or in the phone tab bar ([[ADR-0011 Workspace Redesign]]).
Collection import is **"Add to your collection"** (FAB on Collection); deck import is **"Import deck"** (Decks); `/import` is removed ([[ADR-0006 Two Imports - Collection and Decks]]). Usernames are 20 characters, no emoji. RJ to confirm the defaults in **H-185**.
- **Collection:** cards the user owns, from **Owned Cards Import**. Every printing is its own entry with a count badge. Tags go on printings, and a tag can be marked "exclude from decks". Default order is set → collector number.
- **Decks:** community decks from **Deck Import**, or "Add to your decks" from Tournaments. Cards group by name and expand to owned printings. Decks and folders hold **physical copies** (SPEC-015); a per-deck lock freezes a deck's cards.
  Runes are cards like any other (SPEC-009 withdrawn). Available cards are full colour, missing ones darkened, partly owned ones filled left to right (1 of 3 → ⅓). Ban status is shown on every card.
- **Tournaments:** recent events, Top 8 with published placings. Its job is a source of winning constructed decks to add as a goal (RJ, 2026-11-23), not a feature of its own. No meta statistics, ever (ADR-0003).
- **Accounts:** importing needs an account; Tournaments and Home need none (signed out, Tournaments shows no "Add to your decks"). Email link only, no Google OAuth for now; local-only mode dropped.
- **Data:** lives in the account (Firestore), which the browser only caches; deleting the account deletes everything. Sign-out clears the device; first sign-in clears old browser data, then downloads.
- **Constraints:** free; Riot API is the only card data source, except TCGplayer prices and product IDs from TCGCSV (daily at 21:00 UTC since 2026-12-22, [[ADR-0016 TCGplayer Prices via TCGCSV]] accepted 2026-12-14, [[TCGplayer Prices]] SPEC-021); no Riot logos; key server-side only; Riot data only (no curated alias or date tables), except the hand-kept keyword colors ([[ADR-0018 Riot Icons and Keyword Colors]]). Card and deck lists scroll smoothly with no pagination.

## Built
| Area | State |
|---|---|
| `web/` | Workspace redesign ([[Design Direction]], ADR-0011 `accepted`): sidebar and breadcrumbs on desktop, bottom tabs on phones, sign-in and Firestore sync. Collection, Decks and Wishlist are built on `dev`; Tournaments is still a placeholder. |
| Git / deploy | Work lands on `loop/<ID>` branches and PRs into `dev`; the loop merges brain-only PRs, RJ merges the rest and `dev` → `main`. Production: https://riftbound-deckbuilder.web.app, at 0.0.9 (released 2026-12-23). |
| Staging | The `sync-test` preview channel is staging (RJ 2026-12-14), the only preview channel kept: https://riftbound-deckbuilder--sync-test-5fka7hu0.web.app. Deploy `dev` from an up-to-date `origin/dev` with `npm run deploy:preview -- sync-test 30d` (from `web/`; 30 days is the maximum). It uses the production Auth and Firestore, so accounts made there are real. **This batch (RJ 2026-12-24, relayed by the Session Orchestrator):** "After everything is done in these sessions and everything is merged into dev, we'll do one big push into staging to run the tests." So no staging deploy per PR. |
| Friends and trades | In production: unique usernames, friend requests, hiding, friend pages, physical trades ([[ADR-0012 Cloud Functions and Friends]], [[Cloud Functions]]). |
| Firebase | Project `riftbound-deckbuilder`, Blaze (RJ 2026-12-04). Hosting serves the SPA; Firestore `(default)`, Standard, `us-south1`, rules and indexes deployed; email-link sign-in on. Data shape: [[Firestore Data Shape]]. |
| In progress | Invented fixture cards are committed (`data/samples/fixture/`, `web/public/fixture-cards/`; `npm run ingest:fixture`). `data/raw/` holds the fixture, not a live payload. |
| `services/` | TypeScript API (no runtime deps): Riot card ingest, `/api/health`, `/api/sets`, `/api/cards`; tested on the fixture only. Card data ships as a static snapshot, not hosted ([[ADR-0013 Card Data Snapshot]]); hosting stays on Firebase (ADR-0004). |
| `data/` | Live snapshot `data/cards.json` (Riot data 2026-12-16, version 1.5.23: 6 sets, 1,108 cards, 1,415 printings). Refresh: RJ runs `cd services; npm run ingest:cards`, commits, deploys. Card images link to `map.rgpub.io`. |

## Specs ([[Spec Index]])
| Spec | Ver | Notes |
|---|---|---|
| SPEC-001 [[Card Data Model]] | 0.12.2 `review` | Stand-in printings for cards Riot lacks (ADR-0017); TCGplayer `productId` allowed; Legend display name is "<champion>, <title>"; set order and identity wait on RJ |
| SPEC-002 [[Deck Legality]] | 0.8.12 `review` | Standard + 2v2 formats, ban waves as data, `banStatus()`, display rules; short messages and three not-checked lines |
| SPEC-003 [[Collection Import]] | 0.46 `review` | Add menu paths; owned-cards and export imports read by column name; foil and promo marks per copy, recorded per place; builds' choices in Open question (15) |
| SPEC-004 [[Tournament Deck Catalog]] | 0.9.3 draft | Top 8, Add to your decks; example Top 8 panel on Tournaments until real data (RJ 2026-12-01, R-27) |
| SPEC-005 [[Your Decks Ownership View]] | 0.55.1 `review` | Deck price chip cycling Deck / Collected / Missing total; card details show Keywords; tiles keep the fill (*default, proposed*); Missing behind Show / Hide below 64rem |
| SPEC-006 [[Deck Import]] | 0.44 `review` | Price chip in card details; community decks, editor, version history; deck codes unsectioned except the sideboard (H-1155 open); a deck ignores foil and promo marks |
| SPEC-007 [[My Collection]] | 0.60 `review` | FOIL / PROMO chips and mark tiles; Promo copies in the card details; price chip and place totals; price sorts and price range filter (H-1733); Previous / Next over the tiles shown; Add menu with Scan cards; select mode Move and Remove in every place |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9.1 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3.1 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.50.1 `review` | Email-link and password sign-in; Firestore sync; account menu; privacy notice 0.6.1; unique usernames; `lastSeenRelease` for the What's new dialog (*default, proposed*); "Show TCGplayer prices" switch |
| SPEC-011 [[Keyword Explanations]] | 0.6.0 `review` | Keywords on own deck card details; Definitions from Riot reminder text (ADR-0008); object keywords borrow by object phrase (*default, proposed*) |
| SPEC-012 [[Changelog]] | 0.4.0 draft | Public What's new page; What's new dialog on load for signed-in users; big features open for more; entry 0.0.10 written, no date yet |
| SPEC-013 [[Test Data]] | 0.5.0 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.11.2 draft | Add search (host `collection-add`); "Your tags" filter in Collection and deck search; Domain swatches |
| SPEC-015 [[Physical Copies and Folders]] | 0.15 draft | Decks and folders hold physical copies; per-deck locks; foil / promo marks per place; an import fills short unlocked decks (COPY-067) |
| SPEC-016 [[Wishlist]] | 0.3.7 draft | Price chips and wishlist total; Add cards overlay "Add 1" / "Remove 1", saved on every tap |
| SPEC-017 [[Home Page]] | 0.3.0 draft | Showcase bands, Top 8 last, example data; same page signed in or out; TCGplayer notice in the footer |
| SPEC-018 [[Friends and Visibility]] | 0.5.1 draft | Friends as tiles with card pictures, Your Displayed Cards (up to 3), hiding and friend view with search and filters; read-only card details on a friend's Collection, deck and Wishlist; "Trade waiting for you" chip (*default, proposed*) |
| SPEC-019 [[Trades]] | 0.1.30 draft | Physical trades: Sending / Receiving, counters, accept transaction; a traded copy keeps its foil / promo marks; gift, picker and "N available" wording open for RJ |
| SPEC-020 [[Camera Card Scan]] | 0.12.0 draft | "Scan cards" in the Add menu: on-device camera scan of the printed code, picker (incl. low-confidence case SCAN-052 (e)), list to the import review (IMP-084); ADR-0014 accepted; privacy 0.8 approved |
| SPEC-021 [[TCGplayer Prices]] | 0.4.3 draft | Daily (21:00 UTC) TCGCSV market prices in `prices/tcgplayer`, chips only, totals; places add up to Master; Collection tiles show a price while sorting by price (H-1733) |
| SPEC-022 [[Card Symbols and Keyword Tags]] | 0.2.1 draft | Keyword tags and Riot's symbols in card text, Card facts, filters and chips; one switch turns the icons off; Riot has not allowed them (ADR-0018) |
| SPEC-023 [[Test Draw]] | 0.1.1 draft | A dialog on Deck detail and in the deck editor that draws 4 random Main Deck cards; one mulligan of up to 2; nothing is saved |

## Waiting on RJ
### Before the next release (0.0.10): the one list
RJ, 2026-12-25 (relayed): "After everything that's running now is done and merged, let's get a release planned with what's new notes". That is no OK for `main`; the Session Orchestrator asks for each further deploy, staging push and the release. The order below is *default, proposed*.
1. **Merged into `dev` first:** board run 13, then runs 14 and 12 and the Home page as they get ready, then the Next button and endless lists as the last one. RJ on that last one (relayed, 2026-12-25): "For the guided deck builder, the next button going to the next step, when it's clickable, like when the user selects a legend or a chose lm champ, don't keep it at the bottom, have it float on the bottom right, like the add to collections button so it's quickly reachable. Also can we do pagination for the cards, but have it in a "infinity scrolling" way so the user doesn't have to keep pressing "show more cards" every time. Do this for collections and anywhere you can search for a large number of cards"; "Start it now. Do the full spec writing, building testing. It'll go out in this release all together". Board IDs H-2060 to H-2069.
2. **Server parts: live since 2026-12-26** (dev 0d668820, on RJ's OK; [[Cloud Functions]]). Still to check: a saved pick on a friend's tile and its deletion with the account (H-1894); an accepted trade (H-1930); the price run of 2026-12-26, 21:00 UTC: no errors, both `enabled` switches unchanged, the signed Jarvan IV as `176*/167` (H-1840). If anything from step 1 changes functions or rules, those need a deploy of their own.
3. **Staging: updated 2026-12-26 05:21 UTC** to dev 0d668820 (until 2027-01-24). RJ (relayed): "While it here, we pushed a bunch to dev today. Can we update the staging env". What step 1 brings needs one more push, on RJ's OK. RJ tries on a phone:
   - Scanner: its speed, most of all in the dark; a signed card held in the hand (moving it during the closer look adds the unsigned card); a card with a small "a" in its code lies still and no second question opens (H-1607); the low-confidence picker (SCAN-052 (e)).
   - Swiping a notice; the Decks list stays still when "Add deck" closes (H-1831); Your Displayed Cards (H-1894).
   - After the next push (run 13): in Collection, open a folder with a longer name, its name reads in full; with the largest text size, the Add button, the deck tiles, "Search" and the footer links read in full (Chrome on Android has its own text size under Settings, Accessibility).
   - After the next push (run 14): in Search for a card, add some and close it right after pressing Add, they show up once; open a deck from Decks, change something, go Back, "Keep editing", Back again and leave, you land on Decks (tested in Chromium only, so an iPhone is the most useful check).
   - After the next push (run 12): scan 10 cards one-handed with a light, natural shake, each is added without holding still on purpose; lay cards quickly on each other while the hand shakes, each counts and none twice; a plain card with its `a` print right on it gives two rows, an alt art alone one; with a strong shake cards are missed, but no wrong card appears. No real phone or card was used in any test.
   - After the next push (Home): Home shows real cards and the Top 8, on the phone in both themes; the steps bar reads in full. The pictures and tests used no real phone.
   - Stand-in cards and the full Promo row, not seen yet; a browser may take up to 24 hours to load the new list.
4. **What must be true for the What's new entry** (SPEC-012 LOG-063; `/release prep` dates it without checking this). If one doesn't hold, its sentence changes, and that needs RJ, who approved the text ("yes", relayed).
   - Your Displayed Cards is live (server part: yes, step 2). If not: the Friends line "Choose yours in Your Displayed Cards." and the line about the privacy notice.
   - The card icons are on (`RIOT_SYMBOLS_ON`, ADR-0018; on in `dev`). If not: "Keywords and icons in card text".
   - Prices are on in production (`enabled` in `prices/tcgplayer`: yes on 2026-12-25, look again before the release). If not: "Sort and filter by price".
   - What step 1 brings is not in the entry. If they change something a player sees, RJ decides whether it gets a line.
     - Proposed by run 13: "On narrow phones, folder names in Collection are shown in full." and "With large text on a phone, the Add button, the deck tiles, the search field and the links at the bottom can be read in full."
     - Proposed by run 12: "The scanner now adds cards much more reliably when your hand shakes a little, and one shake no longer loses what it has just read." Not solved: with a strong shake it still misses many cards.
     - What run 14 changes for players: Search for a card can be closed while it saves, and the cards are added anyway; after Back and "Keep editing", Back still goes to the page before.
     - Proposed by the Home page session: "Home now shows real cards and the newest features."
5. **Riot's ban list:** check it again and update `data/banlist.json` if it changed; the guided New deck hides banned cards.
6. **Both dates,** set by `/release prep` on RJ's word: the What's new entry's date and the privacy notice's "Last updated". Production can't deploy without them (PR 291).
7. **`dev` → `main`,** only by RJ, then `/release after`. The clean start comes after the release.

### Everything else
- **Board run 13, new defaults for large text on phones (*default, proposed*):** [[Your Decks Ownership View]] Open question 48, [[My Collection]] 40, [[Accounts and Sync]] 47, [[Card Search and Filters]] 23.
- **Board run 14, new defaults (*default, proposed*, no RJ words):** closing a saving search, Keep editing after Back and the no-price count, in SPEC-003, 006, 014, 019 and 021 (for example [[Card Search and Filters]] Open question 24, [[TCGplayer Prices]] 34).
- **Home with real cards (H-2000):** done, its PR brings these notes; new: H-2005, H-2007, H-2008. SPEC-017 0.3.0 shows seven examples with real cards and the real Top 8 of RC Europe. RJ confirmed the three changed texts (2026-12-25): "use new ones for all". Still unanswered by RJ: how wide the green step in the deck example is at 1440 (A as built, B wide); A stays until then.
- **What's new, new defaults (*default, proposed*):** [[Changelog]] Open question 26, with the few words on closed rows. RJ has seen them and asked for no change.
- **H-1852:** a second look before the plain print of a card with an `a` print? Run 5's figures are in the row; run 6 answers it in part.
- **Board run 2, new defaults (*default, proposed*):** [[My Collection]] Open question 37, [[Trades]] Open question 26, [[Wishlist]] Open question 28.
- **Staging signed off, 2026-12-25** (dev e74e2bd6; RJ, relayed): "the staging looks good. we can mark it as complete". No details per item, and not an OK for a release. Still *default, proposed*: [[My Collection]] Open question 33, [[Test Draw]] Open question 2.
- **Board run 2026-12-23:** still parked: H-1606.
- **Left from the 0.0.9 TCGplayer release:** Cloud Functions release step 7 (one test account on production) and the open questions below.
  Open questions: [[Camera Card Scan]] 40, [[Accounts and Sync]] 39 to 44, [[Physical Copies and Folders]] 31, [[Trades]] 22 to 23, [[TCGplayer Prices]] 27 to 29.
- **Board run 2026-12-14-1040:** new defaults to confirm in [[Accounts and Sync]] Open question 36, [[Your Decks Ownership View]] Open question 44, [[Home Page]] Open question 10, [[Tournament Deck Catalog]] (CAT-080 caption capitals).
- **Camera card scan (H-1102, all *default, proposed* beyond RJ's words):** still open in [[Camera Card Scan]]: time-per-card target (1), reader size limit (2), IMP-084's no-Replace and Back rules (14), warm-up details (15), ultra-wide lens switch (5), Riot's App Note answer (12).
- **Clean-up, only on RJ's word:** the old `ci/*` test branches on GitHub, and old folders in `.claude/worktrees/` (first check that nothing exists only there). **Never delete `.claude/orchestrator/kept/`** in the main checkout: only there are the original icon drawings ([[Riot Card Design Elements 2026-12-24]]) and, in `scanner-measuring/`, the scripts that measure the scanner with Riot's card pictures (needed for H-1914, and for H-1768 if its measurement is repeated).
- **Local events (researched 2026-12-25):** no public API. Parked by RJ, 2026-12-25 (H-2020, H-2021); don't ask again until RJ brings it up, then check first whether an events API exists. ([[Local Riftbound Events 2026-12-25]])
- **Site address (H-1178):** parked by RJ, 2026-12-25, until the branding is worked out; don't ask again.
- **Select mode defaults (H-1137; *default, proposed* beyond RJ's words):** a tile's copies are the ones it counts, read-only decks treated like locked, Card Inbox and folders before decks, the all-locked reason, the Move / Delete labels ([[My Collection]] Open question 23, [[Physical Copies and Folders]] Open question 27).
- **Board run 2026-12-10 (all *default, proposed*):** [[Friends and Visibility]] Open question 19 (chip forms); [[Card Data Model]] Open question 27 (`description` vs `watcherText`) and the versioned image base (CARD-055, RJ may reverse); [[My Collection]] Open question 22a (empty Collection loads the snapshot for the date line).
- **Friends and trades (default, proposed):** gift wording ([[Trades]] Open question 18); the card dialog with "Couldn't sync." at 1440 and 390 (H-936 / H-938).
- **Collection import picks (H-272, 2026-12-07):** near-miss names can be picked; the builder's choices (start on "Leave it out", "(best match)" not checked, "Use all best matches", wording, the VARIANT_UNMAPPED note) are one "Needs RJ" Open question in [[Collection Import]] 0.20.
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- Kept local by RJ (2026-11-26): `brain/Build Matching.md` (`web/public/import/riot.txt` no longer used, 2026-12-10).
- **Bulk tagging (H-1144, COLL-027; *default, proposed*):** [[My Collection]] Open question 24; the builder's four choices are H-1150. **Lower priority (RJ 2026-12-10):** H-1031, H-1032 (tag merge, colours), H-1103 (exports from other apps, approved for later).
- **Production rules check (H-683):** the AC 22 check still needs a throwaway account or the `projects.test` API; production stays `unverified` until then ([[Accounts and Sync]] SYNC-160 (g)).
- **Import, foil and promo (default, proposed):** open choices are listed in [[Collection Import]] Open question H-1167, plus [[Collection Import]] Open question (15) and [[Trades]] Open question 20 (e), (f). Sideboard in unsectioned deck codes: H-1155.
- **Add menu (H-1105, specs 0.29 / 0.22 / 0.5, builder H-1106; all *default, proposed* beyond RJ's words):** `.xlsx` in Import (RJ said csv or txt), the menu on desktop too, the empty-state anchoring, the search groups, 99 per line ([[My Collection]] Open question 20, [[Card Search and Filters]] 16, [[Collection Import]] H-1105).
- **SPEC-005 Open question 34:** during a fade, should a click reach only the same control in the same place (built, default, proposed) or whatever is under the pointer in the new layout?
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step.
- **Card / List switch (H-805, H-808):** a heading scrolled out of view moves, depending on how much the section's height differs between the views (not measured); keep the share rule or hold 4 px? ([[Your Decks Ownership View]] Open question 33, default, proposed).
- **SPEC-001 `review` (H-941 part b, *default, proposed*):** Open questions 13 (set order; RAD is not last) and 19 (identity = `name` + `subtitle`, champion units as "Kai'Sa, Survivor"). Still: confirm the built result of the leading "a" / "the" rule (H-165).
- **Custom domain:** later (H-203).
- **Laptop test browser:** the full Chromium starts when `PLAYWRIGHT_BROWSERS_PATH` is set to the browser's real folder ([[Browser Tests]], "spawn UNKNOWN"; seen 2026-12-25). Nothing needs repair.
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- **Live card data (RJ 2026-12-08), open for RJ (default, proposed):** SPEC-001 Open questions 13 (set order) and 19 (identity name + subtitle); SPEC-002 17–19 (tokens in decks, special-alt / ultimate, ban-list Legend names); SPEC-003 H-944a–c; SPEC-014 8.
- **H-042:** weekly research refresh, RJ 2026-12-09: "not yet. I'll let you know when". **H-203** custom domain: "not yet". Both wait at lower priority (RJ 2026-12-10).

## Next for the loop
**Next:** the open sessions below. Merged 2026-12-25: board run 2 (PR 289), 3 (PR 290), 4, the Friends pages (PR 291), the slanted green count tag (H-1843, PR 292), 5, the `*` on signed cards and notices that follow a swipe (PR 293), the guided New deck (H-1829, PR 294), 8, copies and trades (PR 295), 9, card text and buttons (PR 296), the bookkeeper and GitHub tester agents (PR 297), 11, New deck follow-ups and notices (PR 298), 10, new ways to add cards (PR 299), 6, scanner (PR 300), 7, browser tests (PR 301), the local events research (PR 302), the What's new entry (PR 303), and the GitHub test tools with the first clean-start notes (PR 304), and 13, large text on phones (PR 305, dev 2d81c06a). Every PR into `dev` that touches `web/` or `shared/` now runs lint and the unit tests on GitHub (H-1745), and lint and types of `web/e2e` (H-1781). **After the release RJ archives every session and starts new ones** (RJ 2026-12-25, relayed): so whatever a later session needs is written in `brain/`, not only in a session or a notes folder; the bookkeeper checks that once after the last merge. **Merge order** (Session Orchestrator): as in the release list, step 1; the clean-start notes last. **Runs 12 to 14** (RJ 2026-12-25, relayed: "Can we start more board runs"): **12:** done, its PR brings these notes (H-1914, H-1918, H-1919, H-1846 (1)): a 3 % shake of the hand is covered, 5 % is not solved (H-2034, P2); new: H-2030. **13:** done, in `dev`; the rest of H-1943 is done with Home; new: H-2040, H-2041. **14:** done, its PR brings these notes (H-1956, H-1970, H-1931, H-1971, H-1846 (2), H-1845). Each takes its spec version numbers when it merges `dev`, and SPEC-010 0.46 may stay unused. **Side by side since 2026-12-25** (RJ asked for several runs at once): **run 6, scanner:** in `dev`. The promo tick is built and switched off (`promoTick`) until RJ has promo cards for a phone check (H-1768); H-1607 waits for a try on staging; open: H-1914, H-1918, H-1919. **Run 7, tests:** in `dev`, done. **Open from run 11:** H-1970, H-1971. **Open from run 9:** H-1943, H-1944. **Run 10, new ways to add cards** (RJ 2026-12-25, relayed: "your picks on both"): "I own this deck" on Deck detail, which adds only the missing copies (H-1104), and the Set checklist in the Add menu, which only adds (H-1101). H-1950 waits for RJ: keep an unfinished checklist when the tab closes (needs a privacy line). Open from it: H-1954, H-1956, H-1846. **Guided New deck** (H-1829) is in `dev`. **On staging since 2026-12-26 05:21 UTC:** dev 0d668820, everything merged up to PR 304 (see the release list). RJ signed off the version before it, dev e74e2bd6. **Stand-in list, deployed 2026-12-25 from dev 5222a9dc** (RJ, relayed: "Yes those can go live", "The daily price job and db access"): the Firestore rules at 14:33 UTC and `syncTcgPrices` at 14:44 UTC. Its first run at 21:00 UTC went well: 117 stand-in cards stored, `enabled: true` ([[Cloud Functions]]). Stand-ins (H-1764, H-1810) need the new web app, so the public site doesn't show them before the next release. The "Scan anyway" fault (H-1757) is fixed in `dev`, not yet in `main`. H-1221 waits for its desktop branch.

## Biggest unknowns
The live payload (2026-12-08) shows variants as their own printings (`a` and `*` suffixes) and runes as cards; SPEC-001 0.5 maps champion and signature flags from `superTypeIds`; the image host is known (2026-12-09, RJ; not in Riot's docs, versioned paths `unverified`); still open: set order (SPEC-001 Open question 13) and Riot's hotlink-vs-cache rule.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
UI sweep: `/ui-sweep [areas|changed] [--full]` (manual, RJ only; `ui-tester` agent) · inventory [[Coverage]] in `07-Loop/UI Sweep/` (Wishlist built; other areas build on their first sweep)
History: [[Current State History]]
