---
tags: [moc, state]
updated: 2026-12-22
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
- **Accounts:** importing needs an account; Tournaments and Home need none, and signed out, Tournaments shows no "Add to your decks". Sign-out clears the device; first sign-in clears old browser data, then downloads. All data lives in the account (Firestore) and the browser only caches it; deleting the account deletes everything. Email link only, no Google OAuth for now; local-only mode dropped.
- **Constraints:** free; Riot API is the only card data source (exception: TCGplayer prices and product IDs from TCGCSV, weekly, [[ADR-0016 TCGplayer Prices via TCGCSV]] accepted 2026-12-14, [[TCGplayer Prices]] SPEC-021), no Riot logos, key server-side only, Riot data only (no curated alias or date tables). Card and deck lists scroll smoothly with no pagination.

## Built
| Area | State |
|---|---|
| `web/` | Workspace redesign ([[Design Direction]], ADR-0011 `accepted`): sidebar and breadcrumbs on desktop, bottom tabs on phones, sign-in and Firestore sync. Collection, Decks and Wishlist are built on `dev`; Tournaments is still a placeholder. |
| Git / deploy | Work lands on `loop/<ID>` branches and PRs into `dev`; the loop merges brain-only PRs, RJ merges the rest and `dev` → `main`. Production: https://riftbound-deckbuilder.web.app, last release 2026-12-18 (0.0.8, PR #257). |
| Staging | "Staging" means the `sync-test` preview channel: https://riftbound-deckbuilder--sync-test-5fka7hu0.web.app (RJ 2026-12-14). It is the only preview channel kept; the others were deleted. Deploy `dev` there from an up-to-date `origin/dev` checkout: `npm run deploy:preview -- sync-test 30d` (from `web/`, 30 days is the maximum, each deploy resets it). It uses the production project's Auth and Firestore, so accounts made there are real. Last deploy: `dev` 5b8f657b on 2026-12-14, expires 2027-01-13. |
| Friends and trades | In production (What's new 0.0.4; functions, rules and indexes live): unique usernames, friend requests, hiding, friend pages, physical trades ([[ADR-0012 Cloud Functions and Friends]], [[Cloud Functions]]). |
| Firebase | Project `riftbound-deckbuilder`, Blaze (RJ 2026-12-04). Hosting serves the SPA; Firestore `(default)`, Standard, `us-south1`, rules and indexes deployed; email-link sign-in on. Data shape: [[Firestore Data Shape]]. |
| In progress | Invented fixture cards are committed (`data/samples/fixture/`, `web/public/fixture-cards/`; `npm run ingest:fixture`). `data/raw/` holds the fixture, not a live payload. |
| `services/` | TypeScript API (no runtime deps): Riot card ingest, `/api/health`, `/api/sets`, `/api/cards`; tested on the fixture only. Card data ships as a static snapshot, not hosted ([[ADR-0013 Card Data Snapshot]]); hosting stays on Firebase (ADR-0004). |
| `data/` | Live snapshot `data/cards.json` (Riot data 2026-12-07: 6 sets, 1,108 cards, 1,415 printings). Refresh: RJ runs `cd services; npm run ingest:cards`, commits, deploys. Card images link to `map.rgpub.io`. |

## Specs ([[Spec Index]])
| Spec | Ver | Notes |
|---|---|---|
| SPEC-001 [[Card Data Model]] | 0.8.0 `review` | TCGplayer `productId` allowed, outside the snapshot (CARD-050, H-1510); card facts are labelled rows again (RJ 2026-12-14); Live Riot payload shape; Legend `friendlyName` "<champion>, <title>" is the display name (RJ 2026-12-14); set order and identity wait on RJ |
| SPEC-002 [[Deck Legality]] | 0.8.12 `review` | Standard + 2v2 formats, ban waves as data, `banStatus()`, display rules; short messages and three not-checked lines (H-1422) |
| SPEC-003 [[Collection Import]] | 0.37 `review` | Add menu paths; owned-cards and export imports read by column name and the Legend alias (RJ 2026-12-10); foil and promo marks per copy, shown as FOIL / PROMO in Collection (RJ 2026-12-14, IMP-083 (j)), recorded per place (RJ 2026-12-14, IMP-083 (h), H-1520); builds' choices in Open question (15) |
| SPEC-004 [[Tournament Deck Catalog]] | 0.9.2 draft | Top 8, Add to your decks; example Top 8 panel on Tournaments until real data (RJ 2026-12-01, R-27) |
| SPEC-005 [[Your Decks Ownership View]] | 0.48 `review` | Deck price chip cycling Deck / Collected / Missing total (OWN-172, H-1510); own deck card details show Keywords (OWN-112 (h), RJ 2026-12-14); card facts back to labelled rows, `Energy: 1 \| Power: 2 Body` (RJ 2026-12-14, K2 reverted); Decks and Deck detail copy pass (RJ 2026-12-13); card details art always full colour (OWN-171, RJ 2026-12-14); tiles keep the fill (*default, proposed*); `×N` badge at the bottom right (RJ 2026-12-09); Missing behind Show / Hide below 64rem |
| SPEC-006 [[Deck Import]] | 0.39 `review` | Price chip in the editor's card details (DECK-150, H-1519); editor and import review copy pass (H-1422); community decks, editor, version history; deck codes unsectioned except the sideboard (H-1155 open); a deck ignores foil and promo marks |
| SPEC-007 [[My Collection]] | 0.46 `review` | FOIL / PROMO chips and mark tiles in every place, price chip and place totals that add up to Master (COLL-137, COLL-138, H-1510, H-1520); card facts labelled rows again (RJ 2026-12-14, K2 reverted); dialog header copy (H-1421); Previous / Next over the tiles shown, `[` / `]` keys (COLL-136, *place and phone bar default, proposed*); Add menu with Scan cards (H-1102) on the FAB; select mode Move and Remove in every place (COLL-118); SAMPLE drop removes marks too (COLL-120 (h)) |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9.1 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3.1 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.44 `review` | `lastSeenRelease` for the What's new dialog (H-1506, *default, proposed*); Place marks in sync (SYNC-018 (h), SYNC-020, H-1520); "Show TCGplayer prices" switch, default on (SYNC-187, H-1510); email-link and password sign-in (sign-in dialog polish, Open question 36 *default, proposed*), Firestore sync (`cards[k].m` marks), account menu, privacy notice 0.6.1, unique usernames |
| SPEC-011 [[Keyword Explanations]] | 0.4.1 `review` | Keywords also on own deck card details (KW-057, RJ 2026-12-14); Definitions from Riot reminder text, option A2 (ADR-0008); object keywords borrow by object phrase (KW-012a, *default, proposed*) |
| SPEC-012 [[Changelog]] | 0.3.0 draft | public What's new page; What's new dialog on load for signed-in users (RJ 2026-12-14, H-1506; builder H-1507) |
| SPEC-013 [[Test Data]] | 0.5.0 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.8.2 draft | Add search (host `collection-add`); "Your tags" filter in Collection and deck search; Domain swatches |
| SPEC-015 [[Physical Copies and Folders]] | 0.11 draft | Foil / promo marks recorded per place, one-time placement and repair (COPY-108, COPY-109, RJ 2026-12-14, H-1520); price total on every rail place (COPY-075, H-1510); save notice "Deck saved." + Undo, short lock notices (H-1422); decks and folders hold physical copies; per-deck locks; an import fills short unlocked decks (COPY-067) |
| SPEC-016 [[Wishlist]] | 0.3.0 draft | Price chips and a wishlist total (H-1510); details card facts labelled rows again (RJ 2026-12-14); Add cards overlay "Add 1" / "Remove 1", saved on every tap; ×N count at the middle right (RJ, H-1043) |
| SPEC-017 [[Home Page]] | 0.2.2 draft | TCGplayer notice in Home's footer (HOME-005, H-1519); reworked Home: showcase bands, Top 8 last, example data, same page signed in or out |
| SPEC-018 [[Friends and Visibility]] | 0.3.4 draft | Price chip in a friend's card details, no marks in the view (FRND-071 (g), H-1519); card details on a friend's Collection, deck and Wishlist, read-only, Previous / Next (FRND-071, RJ 2026-12-14); "Trade waiting for you" chip on the friend row (*default, proposed*); friends list, hiding and friend view |
| SPEC-019 [[Trades]] | 0.1.24 draft | Physical trades: Sending / Receiving, counters, accept transaction; a traded copy keeps its foil / promo marks, taken unmarked first within each place (H-1520); gift, picker and "N available" wording open for RJ |
| SPEC-020 [[Camera Card Scan]] | 0.6.0 draft (2026-12-18, H-1609: the released scanner and the TCGplayer price chip in one spec; chip in the strip and in each list row, no price room; details *default, proposed*; builder H-1610); 0.4.2 (2026-12-17, patch, RJ Q56 to Q58 "Suggested is good": a sure read of a frame from before a change still adds its card with two guards, the gate keeps looking at 8 a second while every reader is busy, the name-only question opens 6 s after zero); 0.4.1 (2026-12-16, RJ Q36 to Q45: the card list is an overlay that never moves the scan box (SCAN-157, AC 159); scanning a stack, a new card on top during or after the countdown is scanned with minimal human intervention, reading never stops while a card is held, SCAN-150 to SCAN-156, ACs 150 to 158; simulated camera only; H-1601); 0.4.0 (2026-12-15, RJ Q24 to Q35: the card strip stays with "Not right?" and a count badge, a pause / play button, 3 s countdown, a clearly different name opens the picker for a confident lock, "Card already scanned." with a "Scan anyway" button in place of "Add another"; builder H-1569; details *default, proposed*, H-1570) | "Scan cards" in the Add menu: on-device camera scan of the printed code, picker, list to the import review (IMP-084); ADR-0014 accepted, privacy 0.8 approved; builder H-1229 todo; 0.3.0 (H-1560, RJ 2026-12-14): 1440p and 15 fps, no reads while a card is held, burst then rest, a swap in the countdown locks when it ends; built (H-1561 to H-1564); 0.3.1 (RJ 2026-12-14): "2 of 3" needs two agreeing reads of different filters (adaptive vs Otsu) |
| SPEC-021 [[TCGplayer Prices]] | 0.2.6 draft | Weekly TCGCSV market prices in `prices/tcgplayer`, chips only, totals (H-1510); validation fixes and marks per place, places add up to Master (H-1515 to H-1520); builders H-1512 to H-1514, H-1521 |

## Waiting on RJ
- **Board run 2026-12-14-1656 (TCGplayer prices and marks per place), one PR into `dev`:** merge it, then approve the production steps in the order in [[Cloud Functions]] (rules keep `lastSeenRelease` beside `showPrices`; `decks.copyMarks` index; all functions incl. `syncTcgPrices`, then one Force run; hosting last). Confirm the 0.0.8 mark rule for trades by an unconverted giver (H-1616, *default, proposed*). Open questions: [[Camera Card Scan]] 40, [[Accounts and Sync]] 39 to 44, [[Physical Copies and Folders]] 31, [[Trades]] 22 to 23, [[TCGplayer Prices]] 27 to 29.
- **Board run 2026-12-14-1040:** H-1179 needs your decision; new defaults to confirm in [[Accounts and Sync]] Open question 36, [[Your Decks Ownership View]] Open question 44, [[Home Page]] Open question 10, [[Tournament Deck Catalog]] (CAT-080 caption capitals).
- **Camera card scan (H-1102, all *default, proposed* beyond RJ's words):** still open in [[Camera Card Scan]]: time-per-card target (1), reader size limit (2), IMP-084's no-Replace and Back rules (14), warm-up details (15), ultra-wide lens switch (5), Riot's App Note answer (12).
- **Board run 2026-12-11-1142:** H-1224: approve a [[Validator Lessons]] L-023 sentence for `builder.md`.
- **Select mode defaults (H-1137; *default, proposed* beyond RJ's words):** a tile's copies are the ones it counts, read-only decks treated like locked, Card Inbox and folders before decks, the all-locked reason, the Move / Delete labels ([[My Collection]] Open question 23, [[Physical Copies and Folders]] Open question 27).
- **Board run 2026-12-10 (all *default, proposed*):** [[Friends and Visibility]] Open question 19 (chip forms); [[Card Data Model]] Open question 27 (`description` vs `watcherText`) and the versioned image base (CARD-055, RJ may reverse); [[My Collection]] Open question 22a (empty Collection loads the snapshot for the date line).
- **Friends and trades (default, proposed):** gift wording ([[Trades]] Open question 18); the card dialog with "Couldn't sync." at 1440 and 390 (H-936 / H-938).
- **Collection import picks (H-272, 2026-12-07):** near-miss names can be picked; the builder's choices (start on "Leave it out", "(best match)" not checked, "Use all best matches", wording, the VARIANT_UNMAPPED note) are one "Needs RJ" Open question in [[Collection Import]] 0.20.
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- Kept local by RJ (2026-11-26): `brain/Build Matching.md` (`web/public/import/riot.txt` no longer used, 2026-12-10).
- **Bulk tagging (H-1144, COLL-027; *default, proposed*):** [[My Collection]] Open question 24; the builder's four choices are H-1150. **Lower priority (RJ 2026-12-10):** H-1031, H-1032 (tag merge, colours), H-1101 to H-1104 (new ways to add cards, approved for later).
- **Production rules check (H-683):** the AC 22 check still needs a throwaway account or the `projects.test` API; production stays `unverified` until then ([[Accounts and Sync]] SYNC-160 (g)).
- **Import, foil and promo (default, proposed):** open choices are listed in [[Collection Import]] Open question H-1167, plus [[Collection Import]] Open question (15) and [[Trades]] Open question 20 (e), (f). Sideboard in unsectioned deck codes: H-1155.
- **Add menu (H-1105, specs 0.29 / 0.22 / 0.5, builder H-1106; all *default, proposed* beyond RJ's words):** `.xlsx` in Import (RJ said csv or txt), the menu on desktop too, the empty-state anchoring, the search groups, 99 per line ([[My Collection]] Open question 20, [[Card Search and Filters]] 16, [[Collection Import]] H-1105).
- **SPEC-005 Open question 34:** during a fade, should a click reach only the same control in the same place (built, default, proposed) or whatever is under the pointer in the new layout?
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step.
- **Card / List switch (H-805, H-808):** a heading scrolled out of view moves, depending on how much the section's height differs between the views (not measured); keep the share rule or hold 4 px? ([[Your Decks Ownership View]] Open question 33, default, proposed).
- **SPEC-001 0.6 `review` (H-941 part b, *default, proposed*):** Open questions 13 (set order; RAD is not last), 19 (identity = `name` + `subtitle`, champion units as "Kai'Sa, Survivor") and 20 (Legends by title only, "Daughter of the Void"). Still: confirm the built result of the leading "a" / "the" rule (H-165).
- **Before real card images ship:** add `map.rgpub.io` to the privacy notice's card-image host line (SYNC-103 item 9). Custom domain later (H-203).
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- **Live card data (RJ 2026-12-08), open for RJ (default, proposed):** SPEC-001 Open questions 13 (set order), 19 (identity name + subtitle), 20 (Legend names); SPEC-002 17–19 (tokens in decks, special-alt / ultimate, ban-list Legend names); SPEC-003 H-944a–c; SPEC-014 8.
- **H-042:** weekly research refresh, RJ 2026-12-09: "not yet. I'll let you know when". **H-203** custom domain: "not yet". Both wait at lower priority (RJ 2026-12-10).

## Next for the loop
**Board run 2026-12-14-1656 (prices and marks, one PR):** all items validated, H-1539 passes. Next: H-1616 (spec), H-1611, H-1613, H-1614, H-1618 (P3 tests), then H-1221, H-1503 to H-1505.

## Biggest unknowns
The live payload (2026-12-08) shows variants as their own printings (`a` and `*` suffixes) and runes as cards; SPEC-001 0.5 maps champion and signature flags from `superTypeIds`; the image host is known (2026-12-09, RJ; not in Riot's docs, versioned paths `unverified`); still open: set order (SPEC-001 Open question 13) and Riot's hotlink-vs-cache rule.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
UI sweep: `/ui-sweep [areas|changed] [--full]` (manual, RJ only; `ui-tester` agent) · inventory [[Coverage]] in `07-Loop/UI Sweep/` (Wishlist built; other areas build on their first sweep)
History: [[Current State History]]
