---
tags: [moc, state]
updated: 2026-12-01
---
# Current State

> **Read this first.** One screen: what exists, what's decided, what's next. Open other notes
> only when your task needs them. Skip `Archive/` (history only). The `/board` run updates this note.

## Product (ADR-0006)
Product name: **Rift Builder**. Tabs: **Decks**, **Collection**, **Tournaments** and a home page at `/`. **Header decision (RJ 2026-11-24, [[ADR-0006 Two Imports - Collection and Decks]]):** the account sits top right (username with Change username, Theme per device, Delete account and data, Sign out); collection import is **"Add to your collection"** (FAB on Collection), deck import is **"Import deck"** on Decks, both dialogs; `/import` is removed. Username 20 characters, no emoji. RJ to confirm the defaults in **H-185**.
- **Collection:** cards the user owns, from **Owned Cards Import**. Every printing is its own
  entry with a count badge. Tags go on printings, and a tag can be marked "exclude from decks".
  Default order is set → collector number.
- **Decks:** community decks from **Deck Import**, or "Add to your decks" from Tournaments.
  Cards are grouped by name and expand to show owned printings. Decks and Collection folders hold **physical copies** (SPEC-015, replaced the shared pool 2026-11-28);
  a lock freezes a deck's cards (per-deck locks). **Runes are cards like any
  other** (RJ, 2026-11-24: imported, counted and locked; SPEC-009 withdrawn). Available cards are in full colour,
  missing ones darkened, partly owned ones filled left to right (1 of 3 → ⅓). Ban status is shown on
  every card.
- **Tournaments:** recent events, Top 8 with published placings. Its job is a source of winning constructed decks to add as a goal (RJ, 2026-11-23), not a feature of its own. No meta statistics, ever (ADR-0003).
- **Account required to import (RJ 2026-11-24, [[Accounts and Sync]], [[ADR-0007 Firebase Accounts and Firestore]]):** importing cards or decks needs an account; Tournaments and Home need none; signed out, Tournaments shows no "Add to your decks"; sign-out clears the device; first sign-in clears old browser data, then downloads.
- **Account-only (RJ 2026-11-24, ADR-0007 amendment 2):** local-only mode is dropped. All user data lives in the signed-in account (Firestore); the browser only caches it for speed; deleting the account deletes everything. Card and deck lists scroll smoothly with no pagination. Email link only at launch, no Google OAuth for now (RJ 2026-11-25).
- **Constraints:** free; storage is account-only (ADR-0007 amendment 2), in `dev` and in production since the 2026-11-25 release (PR #58). Riot API is
  the only card data source, no Riot logos, key server-side only, Riot data only (no curated alias or date tables).

## Built
| Area | State |
|---|---|
| `web/` | Direction A applied ([[Design Direction]]): teal accent `#14B8A6`, Archivo headlines, Angular Material, fluid motion, phone bottom tab bar, Home page at `/`, sign-in and Firestore sync (account-required mode). Collection, Decks, Deck detail with editor, version history, stats and Wishlist are built on `dev` per the run notes under Next; the Tournaments page is still a placeholder. |
| Git / deploy | Work lands on `loop/<ID>` branches, `/board` opens a PR into `dev` (plus one `loop/board-<date>` bookkeeping PR per run); the loop merges brain-only PRs, RJ merges the rest and `dev` → `main`. Production (https://riftbound-deckbuilder.web.app) runs the 2026-11-25 sign-in release and the 2026-11-26 Collection + Decks test-data demo; every Actions deploy of `main` removes `riot.txt` (H-056). |
| Firebase | Project `riftbound-deckbuilder`, Spark (free). Hosting serves the SPA; Firestore `(default)`, Standard, `us-south1`, rules and indexes deployed 2026-11-30 from `f9ea1bd`; email-link sign-in is on. Data shape: [[Firestore Data Shape]]. |
| In progress | Invented fixture cards are committed (`data/samples/fixture/`, `web/public/fixture-cards/`; `npm run ingest:fixture`). `data/raw/` holds the fixture, not a live payload. |
| `services/` | TypeScript API (no runtime deps): card ingest pipeline from the Riot API, `/api/health`, `/api/sets`, `/api/cards`. Tested on the fixture only. Not hosted: proposed to ship card data as a static snapshot built in CI instead of a server (ADR-0004 still open). |
| `data/` | No live card snapshot yet (RJ runs `npm run ingest:cards` on his PC). |

## Specs ([[Spec Index]])
| Spec | Ver | Notes |
|---|---|---|
| SPEC-001 [[Card Data Model]] | 0.4.2 `review` | a leading "a" / "the" is optional in search and matching (RJ 2026-11-25); confirm the built result |
| SPEC-002 [[Deck Legality]] | 0.8.2 `review` | Standard + 2v2 formats, ban waves as data, `banStatus()`, display rules |
| SPEC-003 [[Collection Import]] | 0.19.3 `review` | owned-cards import; "Not in a folder" is now "Card Inbox" (RJ 2026-11-30); CSV export round-trips per printing |
| SPEC-004 [[Tournament Deck Catalog]] | 0.7 draft | Top 8, Add to your decks |
| SPEC-005 [[Your Decks Ownership View]] | 0.28.2 `review` | full / darkened / partial fill of available copies, deck stats, ban labels, held copies, Add to wishlist |
| SPEC-006 [[Deck Import]] | 0.25.3 `review` | community decks, editor, version history; Import deck dialog full screen on phones |
| SPEC-007 [[My Collection]] | 0.21.5 `review` | per-printing tiles, tags, folders view; Add to your collection full screen on phones |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.24.1 `review` | email-link sign-in, Firestore sync, account menu, privacy notice, dialog frame and sizes |
| SPEC-011 [[Keyword Explanations]] | 0.2.3 `review` | keyword engine and hidden section testable on fixtures |
| SPEC-012 [[Changelog]] | 0.1.2 draft | public What's new page |
| SPEC-013 [[Test Data]] | 0.3.6 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.4.4 draft | shared card search for Decks and Collection |
| SPEC-015 [[Physical Copies and Folders]] | 0.2.3 draft | decks and folders hold physical copies; per-deck locks |
| SPEC-016 [[Wishlist]] | 0.1.4 draft | Wishlist tab and Add to wishlist |

## Waiting on RJ
- ~~**Firestore rules for copies, folders and wishlist:** deploy them on a preview (run PRs #152, #153 are merged). Privacy notice changelog 0.0.3 is undated: date it at release (H-749).~~ resolved 2026-12-01: production rules equal `dev` (operator check, run #4).
- **Privacy notice changelog 0.0.3** is undated: date it at release (H-749).
- ~~**Gate H-745:** look at the new screens (Collection search and places, deck editor, version history, Wishlist page, deck stats) and the builder departures in [[Collection Components]] and [[Decks Components]] §17–19, on preview channel **`deck-building`** (https://riftbound-deckbuilder--deck-building-b72ij1a4.web.app, `web-preview-f9ea1bd`, expires 2026-12-07). Guest mode shows no New deck button; signed-in save not tried yet.~~ resolved 2026-12-01: RJ approved every departure (H-745, H-776).
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- ~~**Gate H-687:** check the H-064 `/api` regex on a preview channel before the next release.~~ resolved 2026-12-01: preview check PASS (H-687, H-064 done).
- ~~**H-685** (optional): ui-engineer look at H-188.~~ done 2026-12-01 (run #4).
- Kept local by RJ (2026-11-26): `brain/Build Matching.md`, `web/public/import/riot.txt`.
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step (built in H-253, PR #72).
- **SPEC-001 0.4 `review`:** confirm the built result of the leading "a" / "the" rule (H-165).
- **Before real card images ship:** recheck the image host (SYNC-103 item 9). Custom domain later (H-203).
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- ~~**H-138:** first real preview deploy (`cd web; npm run deploy:preview -- sync-test`) to check AC 35 by hand. An empty preview channel `sync-test` already exists (created by mistake in H-078 validation, nothing uploaded, expires 2026-12-01): reuse or delete it.~~ preview part PASS 2026-12-01.
- **H-138:** at the next `main` deploy, check the Actions log prints `build: prod appVersion web-prod-<7 hex>` and the live site shows no Sign in (`/release after`).
- ~~**H-056:** angular.json analytics id; `riot.txt` is still uncommitted (RJ unsure whether it should be in the repo). The 2026-11-24 deploy of `main` removed it again; run `firebase deploy --only hosting` locally to restore it. **Every GitHub Actions deploy of `main` removes it** until it is committed or the workflow adds it.~~ decided 2026-12-01 (RJ): riot.txt stays out of git; analytics off (H-774).
- **riot.txt** stays out of git (RJ 2026-12-01): after every GitHub Actions deploy of `main`, run `firebase deploy --only hosting` locally to restore `/import/riot.txt`.
- **H-020:** fetch the live Riot payload (or `cd services; npm install; npm run ingest:cards`). This unblocks most open card questions.
- **H-042:** recreate the weekly research refresh as a scheduled task inside the Claude project (the old one was deleted; there is no automatic refresh until then).
- **H-011:** apply for the production key once there's a demo ([[Riot App Application]]).

## Next for the loop
**`/board` operator run 4 2026-12-01 (`loop/board-2026-12-01-1840`, one PR):** RJ answered every open question (H-745, H-056, H-653, H-777); preview checks H-687 / H-138 done; built H-753 (rail slide + skeleton), H-778, H-780 (2v2 status hidden on decks, RJ), H-774; specs H-775, H-779, H-782; notes H-776, H-781, H-783. The board has nothing actionable left: next work needs H-020 (Riot API key) or new requests.
**`/board` operator run 2 2026-12-01 (`loop/board-2026-12-01-1516`, one PR):** H-696 (Collection scroll, CLS 0), H-697 (import review pass), H-732 (Firestore Data Shape refresh), H-744 (search loose ends), H-752, H-757, H-762-H-765 (import dialog 44 px targets, radio names, Saving after confirm, stable layout), H-761, H-766, H-767, H-768 (spec wording), all PASS. **Next:** H-753 waits on RJ (H-745); spec-writer H-769 (dialog conventions) and H-770 (Back/Escape, phone sheets) from RJ's dialog work are next. `next_id` 771.

## Biggest unknowns
How the live API represents variants (is a foil its own printing?), domains, champion and
signature flags, and set order. All depend on H-020.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
History: [[Current State History]]
