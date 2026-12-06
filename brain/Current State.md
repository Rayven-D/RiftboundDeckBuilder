---
tags: [moc, state]
updated: 2026-12-06
---
# Current State
> **Read this first.** One screen: what exists, what's decided, what's next. Open other notes
> only when your task needs them. Skip `Archive/` (history only). The `/board` run updates this note.

## Product (ADR-0006)

Product name: **Rift Builder**. Sections: **Decks**, **Collection**, **Wishlist**, **Tournaments** (the left sidebar's items on desktop, the bottom tabs on phones), and a home page at `/`. Account menu: username with Change username, Theme per device, Delete account and data, Sign out; on desktop it sits at the foot of the left sidebar with the theme toggle (RJ 2026-12-04, [[ADR-0011 Workspace Redesign]]), on phones in the bottom tab bar.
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
| `web/` | Workspace redesign (RJ 2026-12-04, [[Design Direction]], ADR-0011 `proposed`, build H-820): left sidebar + breadcrumbs on desktop, 10 px control corners, uniform borders, on Direction A's teal, Archivo, Angular Material, phone bottom tab bar, sign-in and Firestore sync (account required). Collection, Decks (editor, version history, stats) and Wishlist are built on `dev`; Tournaments is still a placeholder. |
| Git / deploy | Work lands on `loop/<ID>` branches and PRs into `dev` (one `loop/board-<date>` PR per run); the loop merges brain-only PRs, RJ merges the rest and `dev` → `main`. Production: https://riftbound-deckbuilder.web.app, live build `web-prod-8b46226`. Every Actions deploy of `main` removes `riot.txt` (H-056). |
| Friends and trades | Built on `loop/H-829-friends-trades` (PR into `dev`, not deployed): unique usernames, friend requests, hide decks / folders / cards from friends, friend pages (collection, decks, wishlist with "X owned by you"), physical trades with counters and one-sided trades, Cloud Functions in `functions/` ([[ADR-0012 Cloud Functions and Friends]], [[Cloud Functions]]). |
| Firebase | Project `riftbound-deckbuilder`, Blaze (RJ 2026-12-04; Cloud Functions in `us-south1` for friends and trades, not deployed yet). Hosting serves the SPA; Firestore `(default)`, Standard, `us-south1`, rules and indexes deployed; email-link sign-in is on. Data shape: [[Firestore Data Shape]]. |
| In progress | Invented fixture cards are committed (`data/samples/fixture/`, `web/public/fixture-cards/`; `npm run ingest:fixture`). `data/raw/` holds the fixture, not a live payload. |
| `services/` | TypeScript API (no runtime deps): card ingest pipeline from the Riot API, `/api/health`, `/api/sets`, `/api/cards`. Tested on the fixture only. Not hosted: proposed to ship card data as a static snapshot built in CI instead of a server (ADR-0004 still open). |
| `data/` | No live card snapshot yet (RJ runs `npm run ingest:cards` on his PC). |

## Specs ([[Spec Index]])
| Spec | Ver | Notes |
|---|---|---|
| SPEC-001 [[Card Data Model]] | 0.4.2 `review` | a leading "a" / "the" is optional in search and matching (RJ 2026-11-25); confirm the built result |
| SPEC-002 [[Deck Legality]] | 0.8.4 `review` | Standard + 2v2 formats, ban waves as data, `banStatus()`, display rules |
| SPEC-003 [[Collection Import]] | 0.19.4 `review` | owned-cards import; "Not in a folder" is now "Card Inbox" (RJ 2026-11-30); CSV export round-trips per printing |
| SPEC-004 [[Tournament Deck Catalog]] | 0.8 draft | Top 8, Add to your decks; example Top 8 panel on Tournaments until real data (RJ 2026-12-01, R-27) |
| SPEC-005 [[Your Decks Ownership View]] | 0.34 `review` | full / darkened / partial fill, deck stats, ban labels, held copies, Add to wishlist; Missing behind Show / Hide below 64rem; Card / List keeps the place; clicks during the Card / List, theme and Decks-list fades land (OWN-162, RJ 2026-12-03; built H-814, as-built text 0.34) |
| SPEC-006 [[Deck Import]] | 0.26.1 `review` | community decks, editor, version history; Import deck from the one Add deck entry; "In deck" ribbon on editor results |
| SPEC-007 [[My Collection]] | 0.23.1 `review` | per-printing tiles, tags, folders view; Add to your collection full screen on phones; phone header and one-line deck band (redesign picks) |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.28 `review` | email-link sign-in, Firestore sync, account menu, privacy notice 0.6.1 (friends, trades; RJ to approve), unique usernames, trade receipts in the pull |
| SPEC-011 [[Keyword Explanations]] | 0.2.3 `review` | keyword engine and hidden section testable on fixtures |
| SPEC-012 [[Changelog]] | 0.1.2 draft | public What's new page |
| SPEC-013 [[Test Data]] | 0.3.8 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.4.4 draft | shared card search for Decks and Collection |
| SPEC-015 [[Physical Copies and Folders]] | 0.2.5 draft | decks and folders hold physical copies; per-deck locks |
| SPEC-016 [[Wishlist]] | 0.1.8 draft | Wishlist tab and Add to wishlist; 6 columns at 1440 (RJ 2026-12-02); phone Account tab text matches SPEC-010 0.25 |
| SPEC-017 [[Home Page]] | 0.1 draft | reworked Home: showcase bands, Top 8 last, example data, same page signed in or out |
| SPEC-018 [[Friends and Visibility]] | 0.2 draft | requests, friends list, hide from friends, the friend view (`getFriendView`) |
| SPEC-019 [[Trades]] | 0.1.5 draft | physical trades: Sending / Receiving, counters, one-sided, accept transaction, receipts rebase |

## Waiting on RJ
- **Friends and trades (2026-12-06):** merge the `loop/H-829-friends-trades` PR into `dev`; approve the privacy notice text (SPEC-010, Privacy Notice Draft 0.6.1); SPEC-018 / SPEC-019 open questions (SPEC-019 Open question 17: decline and cancel skip the friendship check); 6 + 9 UI defaults in [[Friend Pages Build H-860]] and [[Trade Screens Build H-834]]; H-846, H-863 (H-884 duplicate) agent-file lines. **On release:** `firebase deploy --only functions,firestore`, then run the username migration against production.
- **Redesign (2026-12-04):** accept [[ADR-0011 Workspace Redesign]] (H-827); check the signed-in account menu in the sidebar, Safari, Firefox and a phone keyboard (H-826); answer phone notice position (H-822, conflicts with H-671) and the narrow-window gutter strip (H-825).
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- Kept local by RJ (2026-11-26): `brain/Build Matching.md`, `web/public/import/riot.txt`.
- **SPEC-005 Open question 34:** during a fade, should a click reach only the same control in the same place (built, default, proposed) or whatever is under the pointer in the new layout?
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step (built in H-253, PR #72).
- **Card / List switch (H-805, H-808):** a heading scrolled out of view moves, depending on how much the section's height differs between the views (not measured); keep the share rule or hold 4 px? ([[Your Decks Ownership View]] Open question 33, default, proposed).
- **SPEC-001 0.4 `review`:** confirm the built result of the leading "a" / "the" rule (H-165).
- **Before real card images ship:** recheck the image host (SYNC-103 item 9). Custom domain later (H-203).
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- **riot.txt** stays out of git (RJ 2026-12-01): after every GitHub Actions deploy of `main`, run `firebase deploy --only hosting` locally to restore `/import/riot.txt`.
- **H-020:** fetch the live Riot payload (or `cd services; npm install; npm run ingest:cards`). This unblocks most open card questions.
- **H-042:** recreate the weekly research refresh as a scheduled task inside the Claude project (the old one was deleted; there is no automatic refresh until then).
- **H-011:** apply for the production key once there's a demo ([[Riot App Application]]).

## Next for the loop
**Friends and trades (2026-12-04 to 2026-12-06, `loop/H-829-friends-trades`, one PR into `dev`, RJ merges):** H-829…H-888 done (specs, ADR-0012, functions, usernames, friends, hiding, friend view, trades back end, trade screens, receipts rebase, H-865 cold-load fix). Next: H-864 (trade picker uses the full card search, P2), H-845 (pin sweep, P3).
**Redesign B (2026-12-04):** merged into `dev` (PR #172); H-820 build, H-821 spec pass and H-828 brain sync after the merge done. Next: H-823 (filled nav icons, spec-writer), H-824 ("Search cards" on phones, spec-writer).
**Board run 2026-12-04 (`loop/board-2026-12-03-2337`, PR into `dev`, RJ merges):** H-815, H-816, H-819 (SPEC-005 0.34, SPEC-016 0.1.8) and H-817, H-818 (card-sheet e2e cause found and fixed; long-username tab test) done. No actionable agent items are left: the rest wait on RJ or on H-020 (live Riot payload).

## Biggest unknowns
How the live API represents variants (is a foil its own printing?), domains, champion and
signature flags, and set order. All depend on H-020.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
History: [[Current State History]]
