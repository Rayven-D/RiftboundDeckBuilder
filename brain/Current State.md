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
| Friends and trades | Built on `dev`; functions, rules and indexes deployed 2026-12-07 (RJ asked), live on the `sync-test` preview, not on the production site yet: unique usernames, friend requests, hiding, friend pages, physical trades, Cloud Functions in `functions/` ([[ADR-0012 Cloud Functions and Friends]], [[Cloud Functions]]). The PR into `dev` is in Waiting on RJ. |
| Firebase | Project `riftbound-deckbuilder`, Blaze (RJ 2026-12-04; Cloud Functions in `us-south1` for friends and trades, deployed 2026-12-07). Hosting serves the SPA; Firestore `(default)`, Standard, `us-south1`, rules and indexes deployed; email-link sign-in is on. Data shape: [[Firestore Data Shape]]. |
| In progress | Invented fixture cards are committed (`data/samples/fixture/`, `web/public/fixture-cards/`; `npm run ingest:fixture`). `data/raw/` holds the fixture, not a live payload. |
| `services/` | TypeScript API (no runtime deps): card ingest pipeline from the Riot API, `/api/health`, `/api/sets`, `/api/cards`. Tested on the fixture only. Not hosted: card data ships as a static snapshot (ADR-0013). Hosting stays on Firebase (RJ 2026-12-09: "stick to firebase for now", ADR-0004 accepted). |
| `data/` | Live card snapshot `data/cards.json` on branch `loop/H-942-card-snapshot` (Riot data 2026-12-07: 6 sets, 1,108 cards, 1,415 printings; [[ADR-0013 Card Data Snapshot]]); refresh: RJ runs `cd services; npm run ingest:cards`, commits, deploys. No card images yet (H-948). |

## Specs ([[Spec Index]])
| Spec | Ver | Notes |
|---|---|---|
| SPEC-001 [[Card Data Model]] | 0.6.4 `review` | CARD-058 one display mapping: domains, rarity, printed type, variant, Riot tags capitalised (RJ 2026-12-09: "Yes keep it consistent. Any others like that also capitalize"; Open question 26 on run-together tags, H-1003); live Riot payload shape; card images from `map.rgpub.io`; set order, identity and Legend names wait on RJ |
| SPEC-002 [[Deck Legality]] | 0.8.7 `review` | Standard + 2v2 formats, ban waves as data, `banStatus()`, display rules |
| SPEC-003 [[Collection Import]] | 0.21.6 `review` | owned-cards import; "Fill your decks?" step before an import that can fill short decks (IMP-081, H-958); "Not in a folder" is now "Card Inbox" (RJ 2026-11-30); CSV export round-trips per printing |
| SPEC-004 [[Tournament Deck Catalog]] | 0.8 draft | Top 8, Add to your decks; example Top 8 panel on Tournaments until real data (RJ 2026-12-01, R-27) |
| SPEC-005 [[Your Decks Ownership View]] | 0.36.3 `review` | card dialog facts one format, OWN-014a (RJ 2026-12-09, H-979 / H-980); full / darkened / partial fill, deck stats, ban labels, held copies, Add to wishlist; Missing behind Show / Hide below 64rem; Card / List keeps the place; clicks land during fades (OWN-162, RJ 2026-12-03) |
| SPEC-006 [[Deck Import]] | 0.28.1 `review` | editor card sheet shows the OWN-014a facts (DECK-149, H-979); community decks, editor, version history; Import deck from the one Add deck entry; "In deck" ribbon on editor results |
| SPEC-007 [[My Collection]] | 0.26.2 `review` | Collection dialog gets the OWN-014a Card section (RJ 2026-12-09, H-981); Select under Sort by; FAB right edge |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3.1 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.29.1 `review` | phones: notice overlays dialogs and swipes away (SYNC-161 (h), SYNC-162 (c), H-971 / H-972); email-link sign-in, Firestore sync, account menu, privacy notice 0.6.1 (friends, trades; approved by RJ 2026-12-06), unique usernames, trade receipts in the pull; notices show above dialogs but never cover their controls, the sign-in trades banner is not a notice (SYNC-161) |
| SPEC-011 [[Keyword Explanations]] | 0.2.4 `review` | keyword engine and hidden section testable on fixtures |
| SPEC-012 [[Changelog]] | 0.1.4 draft | public What's new page |
| SPEC-013 [[Test Data]] | 0.3.10 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.4.19 draft | every card search box reads "Search" (RJ 2026-12-09: "Just say search", SEARCH-010); card-tag search SEARCH-016 ("ksante", "ahri" find the Legend, champion units and other tagged cards; RJ 2026-12-09), labels parked in H-1018; card-number search SEARCH-015; Domain swatches; no Unknown in Energy / Power / Might |
| SPEC-015 [[Physical Copies and Folders]] | 0.4.4 draft | an import fills short unlocked decks, oldest first, after an "ask first" step (RJ 2026-12-09, COPY-067, H-958 / H-960); decks and folders hold physical copies; per-deck locks |
| SPEC-016 [[Wishlist]] | 0.2.2 draft | details Card facts follow OWN-014a (H-979); Add cards overlay "Add 1" / "Remove 1", ×N badge, save on every tap (RJ 2026-12-09, builder H-978); Wishlist tab and Add to wishlist; 6 columns at 1440 (RJ 2026-12-02); phone Account tab text matches SPEC-010 0.25; all nav icons outlined (RJ 2026-12-06, builder H-892) |
| SPEC-017 [[Home Page]] | 0.1.2 draft | reworked Home: showcase bands, Top 8 last, example data, same page signed in or out |
| SPEC-018 [[Friends and Visibility]] | 0.2.3 draft | requests (never expire, RJ 2026-12-06); a deck with hidden cards shows "Legality not shown: N cards hidden" (RJ 2026-12-06, H-931), friends list, hide from friends, the friend view (`getFriendView`) |
| SPEC-019 [[Trades]] | 0.1.12 draft | physical trades: Sending / Receiving, counters, one-sided, accept transaction, receipts rebase; live notice (closes after 10 s) and badge to the other party, sign-in notice is a top banner that pushes the page down (RJ 2026-12-06, H-932); gift wording open |

## Waiting on RJ
- **Friends and trades:** merged into `dev` (PR #174, #175). Functions, rules and indexes are deployed (2026-12-07); preview https://riftbound-deckbuilder--sync-test-5fka7hu0.web.app (expires 2026-12-16). **Still to do:** the username migration in production (until then existing names are not claimed as unique). Open for RJ (default, proposed): gift wording ([[Trades]] Open question 18); look at the card dialog with "Couldn't sync." showing at 1440 and 390 (dialogs now make room under a notice, H-936 / H-938).
- **Collection import picks (H-272, 2026-12-07):** near-miss names can be picked; the builder's choices (start on "Leave it out", "(best match)" not checked, "Use all best matches", wording, the VARIANT_UNMAPPED note) are one "Needs RJ" Open question in [[Collection Import]] 0.20.
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- Kept local by RJ (2026-11-26): `brain/Build Matching.md`, `web/public/import/riot.txt`.
- **RJ answers 2026-12-09 (combined PR #183):** recorded and built: "Search" label (H-992), capitalised slugs (H-996), H-989 patched, H-969 approved, H-011 done (product registered), H-484 "Show / Hide cards", hosting stays Firebase (ADR-0004), Wishlist Add cards gap (H-1002), Collection FAB over the footer (H-1004), card-tag search (H-1010). **Open for RJ:** **H-092 / ADR-0008** (keyword definitions: new option A2 takes them from the reminder text in Riot's own card text; 27 of 28 keywords defined on some cards, Empowered none; [[Keyword Definitions in the Riot API]]); **H-1018** SEARCH-016 label lines (patch or accept, after 3 tries); **H-1003** run-together Riot tags show as "Masteryi"; **H-997** questions for Riot (hotlink vs cache, Riot-article decklists, TCGplayer IDs).
- **SPEC-005 Open question 34:** during a fade, should a click reach only the same control in the same place (built, default, proposed) or whatever is under the pointer in the new layout?
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step.
- **Card / List switch (H-805, H-808):** a heading scrolled out of view moves, depending on how much the section's height differs between the views (not measured); keep the share rule or hold 4 px? ([[Your Decks Ownership View]] Open question 33, default, proposed).
- **SPEC-001 0.6 `review` (H-941 part b, all *default, proposed*):** Open questions 13 (set order: the API returns sets alphabetically, RAD is not last), 19 (card identity = `name` + `subtitle`, champion units shown as "Kai'Sa, Survivor") and 20 (Legends: Riot names them by title only, "Daughter of the Void"; lookups also accept "Kai'Sa, Daughter of the Void"). Still: confirm the built result of the leading "a" / "the" rule (H-165).
- **Before real card images ship:** the image host is `map.rgpub.io` (Riot); add it to the privacy notice's card-image host line (SYNC-103 item 9). Custom domain later (H-203).
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- **riot.txt** stays out of git (RJ 2026-12-01): after every GitHub Actions deploy of `main`, run `firebase deploy --only hosting` locally to restore `/import/riot.txt`.
- **Riot API key (RJ 2026-12-08):** live card data is in (ADR-0013, PR from `loop/H-942-card-snapshot` into `dev`). **H-948 done (RJ 2026-12-09):** images link to `https://map.rgpub.io/public/riftbound/latest/` + `media[].url`, showing `card_image_mockup` (SPEC-001 0.6). **Open for RJ (default, proposed):** SPEC-001 Open questions 13 (set order), 19 (identity name + subtitle), 20 (Legend names); SPEC-002 17–19 (tokens in decks, special-alt / ultimate, ban-list Legend names); SPEC-003 H-944a–c; SPEC-014 8.
- **H-042:** weekly research refresh, RJ 2026-12-09: "not yet. I'll let you know when". **H-203** custom domain: "not yet".

## Next for the loop
**Board run 2026-12-06-2100 (`loop/board-2026-12-06-2100`, PR into `dev`):** H-272 / H-421 near-miss import picks, H-930 VARIANT_UNMAPPED note, H-898 / H-899 spec; ui-engineer critique of Friends and Trades (H-900…H-919) and its fixes built (H-900…H-914, H-919, H-931…H-938, after 4 validation rounds); RJ answered Trades OQ 13, Search OQ 7, Friends OQ 8 and H-915 / H-916 ("Both (a)"). Left: H-917, H-918 (spec-writer, P3); everything else waits on RJ or H-020.

## Biggest unknowns
The live payload (2026-12-08) shows variants as their own printings (`a` and `*` suffixes) and runes as cards; SPEC-001 0.5 maps champion and signature flags from `superTypeIds`; the image host is known (2026-12-09, RJ; not in Riot's docs, versioned paths `unverified`); still open: set order (SPEC-001 Open question 13) and Riot's hotlink-vs-cache rule.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
History: [[Current State History]]
