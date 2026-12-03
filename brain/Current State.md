---
tags: [moc, state]
updated: 2026-12-02
---
# Current State

> **Read this first.** One screen: what exists, what's decided, what's next. Open other notes
> only when your task needs them. Skip `Archive/` (history only). The `/board` run updates this note.

## Product (ADR-0006)
Product name: **Rift Builder**. Tabs: **Decks**, **Collection**, **Tournaments**, and a home page at `/`. Account menu top right: username with Change username, Theme per device, Delete account and data, Sign out.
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
| `web/` | Direction A ([[Design Direction]]): teal `#14B8A6`, Archivo headlines, Angular Material, phone bottom tab bar, Home at `/`, sign-in and Firestore sync (account-required). Collection, Decks (editor, version history, stats) and Wishlist are built on `dev`; Tournaments is still a placeholder. |
| Git / deploy | Work lands on `loop/<ID>` branches and PRs into `dev` (one `loop/board-<date>` PR per run); the loop merges brain-only PRs, RJ merges the rest and `dev` → `main`. Production: https://riftbound-deckbuilder.web.app, released 2026-12-01 as `web-prod-8b46226` ([PR #163](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/163), changelog 0.0.3). Every Actions deploy of `main` removes `riot.txt` (H-056). |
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
| SPEC-004 [[Tournament Deck Catalog]] | 0.8 draft | Top 8, Add to your decks; example Top 8 panel on Tournaments until real data (RJ 2026-12-01, R-27) |
| SPEC-005 [[Your Decks Ownership View]] | 0.31 `review` | full / darkened / partial fill of available copies, deck stats, ban labels, held copies, Add to wishlist; redesign picks: compact header, one Add deck entry, 3-across phone grid, dialog titles in Archivo |
| SPEC-006 [[Deck Import]] | 0.26.1 `review` | community decks, editor, version history; Import deck from the one Add deck entry; "In deck" ribbon on editor results |
| SPEC-007 [[My Collection]] | 0.23.1 `review` | per-printing tiles, tags, folders view; Add to your collection full screen on phones; phone header and one-line deck band (redesign picks) |
| SPEC-008 [[Shared Cards and Lock-in]] | 0.9 superseded | replaced 2026-11-28 by SPEC-015 (physical copies; locks per deck) |
| SPEC-009 [[Runes Assumed Owned]] | 0.3 withdrawn | withdrawn 2026-11-24 (RJ: runes are cards) |
| SPEC-010 [[Accounts and Sync]] | 0.25 `review` | email-link sign-in, Firestore sync, account menu (phone tab shows the username), privacy notice, dialog frame and sizes |
| SPEC-011 [[Keyword Explanations]] | 0.2.3 `review` | keyword engine and hidden section testable on fixtures |
| SPEC-012 [[Changelog]] | 0.1.2 draft | public What's new page |
| SPEC-013 [[Test Data]] | 0.3.6 `review` | guest and fixture test data |
| SPEC-014 [[Card Search and Filters]] | 0.4.4 draft | shared card search for Decks and Collection |
| SPEC-015 [[Physical Copies and Folders]] | 0.2.3 draft | decks and folders hold physical copies; per-deck locks |
| SPEC-016 [[Wishlist]] | 0.1.4 draft | Wishlist tab and Add to wishlist |
| SPEC-017 [[Home Page]] | 0.1 draft | reworked Home: showcase bands (deck building + stats, collection folders, wishlist, locks + history), Top 8 last, example data, same page signed in or out (H-785; build H-787) |

## Waiting on RJ
- **H-795:** Card ↔ List at 1440 loses the heading when the List page is too short; pick A (fixed space), B (temporary space) or C (accept the page end, return exactly).
- **H-797:** Wishlist at 1440: 6 smaller columns (A) or 4 larger ones (B).
- **Open questions for you (all default, proposed):** Collection dialog deck names as links? ([[Collection Components]] §6); no-op restore wording ([[Deck Import]] Open questions).
- **H-790 (not asked yet):** how to get the first card section on a 375x812 phone Deck detail (A: Missing behind a disclosure, recommended; B: Missing after the card sections; C: keep 885 px and drop the target) and the Decks lede: [[Your Decks Ownership View]] Open question 32.
- Kept local by RJ (2026-11-26): `brain/Build Matching.md`, `web/public/import/riot.txt`.
- **Decks screen reviews:** **H-382** Decks list still open (deferred by RJ 2026-11-25). **H-340**: try the deck import review step (built in H-253, PR #72).
- **SPEC-001 0.4 `review`:** confirm the built result of the leading "a" / "the" rule (H-165).
- **Before real card images ship:** recheck the image host (SYNC-103 item 9). Custom domain later (H-203).
- **Java PATH:** on the old PC agent shells still find Oracle Java 17 first (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin`). The new PC (2026-11-25) has only JDK 21 and Node 22.23.5 (Node 24.17 breaks `firebase login`); rules tests run as-is.
- **riot.txt** stays out of git (RJ 2026-12-01): after every GitHub Actions deploy of `main`, run `firebase deploy --only hosting` locally to restore `/import/riot.txt`.
- **H-020:** fetch the live Riot payload (or `cd services; npm install; npm run ingest:cards`). This unblocks most open card questions.
- **H-042:** recreate the weekly research refresh as a scheduled task inside the Claude project (the old one was deleted; there is no automatic refresh until then).
- **H-011:** apply for the production key once there's a demo ([[Riot App Application]]).

## Next for the loop
**Board run 2026-12-02 (`loop/board-2026-12-02-2054`, one PR into `dev`):** H-791 (section bar jump), H-794 (SPEC-005 0.31), H-796 (card-sheet e2e) and H-798 (Collection scroll kept after the skeleton) done; H-790, H-795 and H-797 wait on RJ; H-799 (deck-editor e2e, intermittent, also on `dev` code) is next.
**Home rework + UI redesign 2026-12-02 (`loop/H-787-home-rework`, one PR into `dev`):** RJ asked for a reworked Home and a full UI redesign. Review [[UI Redesign Review 2026-12-01]] (H-784), RJ picked the top 10 plus R-53, R-27, R-32; SPEC-017 [[Home Page]] and spec updates (H-785); [[Brief H-786 Home and Redesign]]; built H-787 (Home), H-788 (wider canvas, page header, skeletons, compact Deck detail header, dialogs), H-789 (3-across phone tiles, Add deck menu, Collection phone header, In deck badge, Tournaments example, phone username tab); validated (H-792, H-793 traceability fixes). Follow-ups: H-790 (phone Legend below the fold, spec), H-791 (section bar on short pages).

## Biggest unknowns
How the live API represents variants (is a foil its own printing?), domains, champion and
signature flags, and set order. All depend on H-020.

## Where things live
Board: [[Handoff Board]] · Decisions: [[Decision Log]] · Research: [[Research Index]] ·
Loop rules: [[Loop Protocol]] · Checks: [[Validation Checks]] · History: `Archive/` (low priority)
History: [[Current State History]]
