---
tags: [moc, state]
updated: 2026-12-09
---
# Current State
> **Read this first.** One screen: what exists, what's decided, what's next. Open other notes
> only when your task needs them. Skip `Archive/` (history only). The `/board` run updates this note.

## Product (ADR-0006)

Product name: **Rift Builder**. Sections: **Decks**, **Collection**, **Wishlist**, **Tournaments** (left sidebar on desktop, bottom tabs on phones) and a home page at `/`. The account menu (username, Change username, Theme per device, Delete account and data, Sign out) sits at the foot of the sidebar, or in the bottom tab bar on phones (RJ 2026-12-04, [[ADR-0011 Workspace Redesign]]).
Header decision (RJ 2026-11-24, [[ADR-0006 Two Imports - Collection and Decks]]): collection import is **"Add to your collection"** (FAB on Collection), deck import is **"Import deck"** (Decks); `/import` is removed. Username 20 characters, no emoji. RJ to confirm the defaults in **H-185**.
- **Collection:** cards the user owns, from **Owned Cards Import**. Every printing is its own entry with a count badge. Tags go on printings, and a tag can be marked "exclude from decks". Default order is set → collector number.
- **Decks:** community decks from **Deck Import**, or "Add to your decks" from Tournaments. Cards are grouped by name and expand to show owned printings. Decks and Collection folders hold **physical copies** (SPEC-015, replaced the shared pool 2026-11-28); a lock freezes a deck's cards (per-deck locks).
  Runes are cards like any other (RJ, 2026-11-24: imported, counted and locked; SPEC-009 withdrawn). Available cards are in full colour, missing ones darkened, partly owned ones filled left to right (1 of 3 → ⅓). Ban status is shown on every card.
- **Tournaments:** recent events, Top 8 with published placings. Its job is a source of winning constructed decks to add as a goal (RJ, 2026-11-23), not a feature of its own. No meta statistics, ever (ADR-0003).
- **Account required to import (RJ 2026-11-24, [[Accounts and Sync]], [[ADR-0007 Firebase Accounts and Firestore]]):** importing cards or decks needs an account; Tournaments and Home need none; signed out, Tournaments shows no "Add to your decks"; sign-out clears the device; first sign-in clears old browser data, then downloads.
- **Account-only (RJ 2026-11-24, ADR-0007 amendment 2):** local-only mode is dropped. All user data lives in the signed-in account (Firestore); the browser only caches it for speed; deleting the account deletes everything. Card and deck lists scroll smoothly with no pagination. Email link only at launch, no Google OAuth for now (RJ 2026-11-25).
- **Constraints:** free; storage is account-only (ADR-0007 amendment 2). Riot API is the only card data source, no Riot logos, key server-side only, Riot data only (no curated alias or date tables).

## Built
| Area | State |
|---|---|
| `web/` | Workspace redesign (RJ 2026-12-04, [[Design Direction]], ADR-0011 `accepted`): left sidebar and breadcrumbs on desktop, phone bottom tab bar, sign-in and Firestore sync (account required). Collection, Decks (editor, version history, stats) and Wishlist are built on `dev`; Tournaments is still a placeholder. |
| Git / deploy | Work lands on `loop/<ID>` branches and PRs into `dev` (one `loop/board-<date>` PR per run); the loop merges brain-only PRs, RJ merges the rest and `dev` → `main`. Production: https://riftbound-deckbuilder.web.app. Every Actions deploy of `main` removes `riot.txt` (H-056). |
| Friends and trades | Built on `dev`; functions, rules and indexes are live on the `sync-test` preview, not on production yet: unique usernames, friend requests, hiding, friend pages, physical trades ([[ADR-0012 Cloud Functions and Friends]], [[Cloud Functions]]). |
| Firebase | Project `riftbound-deckbuilder`, Blaze (RJ 2026-12-04). Hosting serves the SPA; Firestore `(default)`, Standard, `us-south1`, rules and indexes deployed; email-link sign-in on. Data shape: [[Firestore Data Shape]]. |
| In progress | Invented fixture cards are committed (`data/samples/fixture/`, `web/public/fixture-cards/`; `npm run ingest:fixture`). `data/raw/` holds the fixture, not a live payload. |
| `services/` | TypeScript API (no runtime deps): Riot card ingest pipeline, `/api/health`, `/api/sets`, `/api/cards`; tested on the fixture only. Card data ships as a static snapshot, not hosted (ADR-0013); hosting stays on Firebase (RJ 2026-12-09: "stick to firebase for now", ADR-0004 accepted). |
| `data/` | Live card snapshot `data/cards.json` (Riot data 2026-12-07: 6 sets, 1,108 cards, 1,415 printings; [[ADR-0013 Card Data Snapshot]]); refresh: RJ runs `cd services; npm run ingest:cards`, commits, deploys. Card images link to `map.rgpub.io` (H-948, RJ 2026-12-09). |

## Specs ([[Spec Index]])
| Spec | Ver | Notes |
|---|---|---|
| SPEC-001 [[Card Data Model]] | 0.6.5 `review` | CARD-058 one display mapping (Riot tags capitalised); live Riot payload shape; card images from `map.rgpub.io`; set order, identity and Legend names wait on RJ |
| SPEC-002 [[Deck Legality]] | 0.8.7 `review` | Standard + 2v2 formats, ban waves as data, `banStatus()`, display rules |
| SPEC-003 [[Collection Import]] | 0.22 `review` | Add menu paths and a built list committed as an Add (IMP-082, RJ 2026-12-09: "Build a list first"); owned-cards import; "Fill your decks?" step before an import that can fill short decks (IMP-081); "Card Inbox" for loose cards; CSV export round-trips per printing |
| SPEC-004 [[Tournament Deck Catalog]] | 0.8 draft | Top 8, Add to your decks; example Top 8 panel on Tournaments until real data (RJ 2026-12-01, R-27) |
| SPEC-005 [[Your Decks Ownership View]] | 0.36.4 `review` | `×N` badge at the bottom right of the art (RJ 2026-12-09, H-1200: "Move it to the bottom right"); card dialog facts (OWN-014a); full / darkened / partial fill, deck stats, ban labels; Missing behind Show / Hide below 64rem; clicks land during fades (OWN-162) |
| SPEC-006 [[Deck Import]] | 0.28.2 `review` | editor result `×n` badge at the bottom right (H-1200); editor card sheet shows the OWN-014a facts (DECK-149); community decks, editor, version history; "In deck" ribbon |
| SPEC-007 [[My Collection]] | 0.30 `review` | (0.29, H-1300: phone dialogs are tall sheets) Add menu on the FAB: Paste, Import, Search for a card (COLL-131 to COLL-134, RJ 2026-12-09, H-1105); COLL-125: the `×N` badge at the bottom right on every host (RJ 2026-12-09, H-1200); tag editor in the Collection card dialog and a "Your tags" dialog (COLL-126 to COLL-130; RJ "Bring the tag editor only to collection"); OWN-014a Card section |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3.1 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.29.1 `review` | email-link sign-in, Firestore sync, account menu, privacy notice 0.6.1, unique usernames, trade receipts; phone notices overlay dialogs and swipe away (SYNC-161 / SYNC-162) |
| SPEC-011 [[Keyword Explanations]] | 0.3.7 `review` | definitions from Riot reminder text, option A2 (ADR-0008 accepted 2026-12-09); Empowered blank (RJ); object keywords (Show Off, Stun, Buff) borrow by object phrase (KW-012a, *default, proposed*) |
| SPEC-012 [[Changelog]] | 0.1.4 draft | public What's new page |
| SPEC-013 [[Test Data]] | 0.3.10 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.5.1 draft | new host `collection-add` (SEARCH-065: one result per printing, a list saved once; RJ 2026-12-09; 0.5.1, H-1108: follows Wishlist 0.2.4, count at the middle right, overlay hidden until tapped on touch; builder H-1109); "Search" label; card-tag search with "master yi" = masteryi; Riot tag filters removed, "Your tags" filter in Collection and deck card search only (RJ 2026-12-09); Domain swatches |
| SPEC-015 [[Physical Copies and Folders]] | 0.4.5 draft | decks and folders hold physical copies; per-deck locks; an import fills short unlocked decks, oldest first, after an "ask first" step (COPY-067) |
| SPEC-016 [[Wishlist]] | 0.2.4 draft | Add cards overlay "Add 1" / "Remove 1" with save on every tap (hover on desktop, tap to reveal on phones, H-1046), ×N count at the middle right (RJ, H-1043); Wishlist tab and Add to wishlist; details follow OWN-014a; 6 columns at 1440 |
| SPEC-017 [[Home Page]] | 0.1.2 draft | reworked Home: showcase bands, Top 8 last, example data, same page signed in or out |
| SPEC-018 [[Friends and Visibility]] | 0.2.3 draft | requests never expire; "Legality not shown: N cards hidden" on a friend's deck; friends list, hide from friends, friend view (`getFriendView`) |
| SPEC-019 [[Trades]] | 0.1.12 draft | physical trades: Sending / Receiving, counters, one-sided, accept transaction; live notice and badge to the other party; sign-in notice is a top banner; gift wording open |

## Waiting on RJ
- **Friends and trades:** the username migration in production is still to do (until then existing names are not claimed as unique). Open for RJ (default, proposed): gift wording ([[Trades]] Open question 18); the card dialog with "Couldn't sync." at 1440 and 390 (H-936 / H-938).
- **Collection import picks (H-272, 2026-12-07):** near-miss names can be picked; the builder's choices (start on "Leave it out", "(best match)" not checked, "Use all best matches", wording, the VARIANT_UNMAPPED note) are one "Needs RJ" Open question in [[Collection Import]] 0.20.
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- Kept local by RJ (2026-11-26): `brain/Build Matching.md`, `web/public/import/riot.txt`.
- **H-1030 to H-1032** tag ideas for discussion (bulk tagging, merging, colours). **H-997** questions for Riot (hotlink vs cache, Riot-article decklists, TCGplayer IDs).
- **Add menu (H-1105, specs 0.29 / 0.22 / 0.5, builder H-1106; all *default, proposed* beyond RJ's words):** `.xlsx` in Import (RJ said csv or txt), the menu on desktop too, the empty-state anchoring, the search groups, 99 per line ([[My Collection]] Open question 20, [[Card Search and Filters]] 16, [[Collection Import]] H-1105).
- **SPEC-005 Open question 34:** during a fade, should a click reach only the same control in the same place (built, default, proposed) or whatever is under the pointer in the new layout?
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step.
- **Card / List switch (H-805, H-808):** a heading scrolled out of view moves, depending on how much the section's height differs between the views (not measured); keep the share rule or hold 4 px? ([[Your Decks Ownership View]] Open question 33, default, proposed).
- **SPEC-001 0.6 `review` (H-941 part b, *default, proposed*):** Open questions 13 (set order; RAD is not last), 19 (identity = `name` + `subtitle`, champion units as "Kai'Sa, Survivor") and 20 (Legends by title only, "Daughter of the Void"). Still: confirm the built result of the leading "a" / "the" rule (H-165).
- **Before real card images ship:** the image host is `map.rgpub.io` (Riot); add it to the privacy notice's card-image host line (SYNC-103 item 9). Custom domain later (H-203).
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- **riot.txt** stays out of git (RJ 2026-12-01): after every GitHub Actions deploy of `main`, run `firebase deploy --only hosting` locally to restore `/import/riot.txt`.
- **Live card data (RJ 2026-12-08), open for RJ (default, proposed):** SPEC-001 Open questions 13 (set order), 19 (identity name + subtitle), 20 (Legend names); SPEC-002 17–19 (tokens in decks, special-alt / ultimate, ban-list Legend names); SPEC-003 H-944a–c; SPEC-014 8.
- **H-042:** weekly research refresh, RJ 2026-12-09: "not yet. I'll let you know when". **H-203** custom domain: "not yet".
- **UI sweep run 2026-12-09 (default, proposed, open for RJ):** close page-bound info notices when leaving the page? ([[Accounts and Sync]] Open question 26, builder H-1081 waits on it); the narrow-tile Needed for chip shows "2 decks" under 12rem ([[Wishlist]] Open question 23); "You can want up to 99 copies." now sits on the card's bottom edge, not under the name as Note H-977 §6 says (confirm or move it).

## Next for the loop
**UI sweep rows done (board run 2026-12-09-2138, one combined PR into `dev`):** H-1049 to H-1057 from [[Sweep 2026-12-09-2]] plus their follow-ups H-1066 to H-1071, H-1080, H-1082 to H-1085 are built and validated. Wishlist focus after actions, Add cards dialog layout, Needed for chip, empty-state Add cards, phone targets, phone tab switch opens pages at the top (app-wide), text-only no-match state with Clear search on every search host. Next sweep: other areas (`/ui-sweep`, RJ's call).

**RJ answers run 2026-12-09 (combined PR #183 into `dev`), parts 1 and 2:** Parts 1 and 2 built RJ's answers: ADR-0008 keyword explanations (accepted), the search changes and the Collection tag editor. Final gate green. Left for the loop: H-946, H-947 (P1), H-957, H-132 (P2), H-951, H-956, H-917, H-918 (P3).

## Biggest unknowns
The live payload (2026-12-08) shows variants as their own printings (`a` and `*` suffixes) and runes as cards; SPEC-001 0.5 maps champion and signature flags from `superTypeIds`; the image host is known (2026-12-09, RJ; not in Riot's docs, versioned paths `unverified`); still open: set order (SPEC-001 Open question 13) and Riot's hotlink-vs-cache rule.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
UI sweep: `/ui-sweep [areas|changed] [--full]` (manual, RJ only; `ui-tester` agent) · inventory [[Coverage]] in `07-Loop/UI Sweep/` (Wishlist built; other areas build on their first sweep)
History: [[Current State History]]
