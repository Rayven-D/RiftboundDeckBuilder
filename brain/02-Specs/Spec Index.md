---
tags: [moc, specs]
---
# Spec Index

> Every spec starts with a **Summary** block. Read that first. Changelogs live in `Archive/Spec-Changelogs/`.

One short line per spec: what changed goes in the spec's own Changelog, and the versions it depends on in its frontmatter `pins:`. Older rows: [[Spec Index history]].

Owner: **spec-writer**. Status: `draft` · `review` · `approved` · `blocked` · `superseded` · `withdrawn` (kept for history, nothing in force)

| ID | Spec | Version | Status | Research and design notes |
|---|---|---|---|---|
| SPEC-001 | [[Card Data Model]] | 0.12.2 | review | [[Card Data & Images]], [[Sets]], [[Ban List]], [[Deck Construction Rules]], [[TCGplayer Card Prices 2026-12-14]] |
| SPEC-002 | [[Deck Legality]] | 0.8.13 | review | [[Deck Construction Rules]], [[Ban List]], [[Formats]], [[Sets]] |
| SPEC-003 | [[Collection Import]] | 0.49 | review | [[Collection Import Formats]], [[Physical Copies Across Decks]] |
| SPEC-004 | [[Tournament Deck Catalog]] | 0.9.3 | draft | [[Tournament Results]], [[ADR-0003 Tournament Results Only]] |
| SPEC-005 | [[Your Decks Ownership View]] | 0.59.1 | review | [[Physical Copies Across Decks]], [[Decks]], [[Decks Components]] |
| SPEC-006 | [[Deck Import]] | 0.46 | review | [[Collection Import Formats]], [[Deck Construction Rules]], [[Physical Copies Across Decks]], [[Decks]] |
| SPEC-007 | [[My Collection]] | 0.62.1 | review | [[Physical Copies Across Decks]], [[Collection]] |
| SPEC-008 | [[Shared Cards and Lock-in]] | 0.9.1 | superseded by [[Physical Copies and Folders]] | [[Physical Copies Across Decks]], [[Deck Construction Rules]], [[Decks]] |
| SPEC-009 | [[Runes Assumed Owned]] | 0.3.1 | withdrawn | none (no game rules) |
| SPEC-010 | [[Accounts and Sync]] | 0.55.0 | review | [[ADR-0007 Firebase Accounts and Firestore]], [[ADR-0006 Two Imports - Collection and Decks]], [[Brief H-175]], [[Firestore Data Shape]], [[Privacy Notice Requirements]], [[Privacy Notice Draft]] |
| SPEC-011 | [[Keyword Explanations]] | 0.6.0 | review | [[Card Keywords]], [[Card Data & Images]], [[Keyword Definitions in the Riot API]], [[ADR-0008 Keyword Glossary Source]] |
| SPEC-012 | [[Changelog]] | 0.5.0 | draft | none (no game rules) |
| SPEC-013 | [[Test Data]] | 0.5.0 | review | [[Firestore Data Shape]], [[Collection Test Data]] |
| SPEC-014 | [[Card Search and Filters]] | 0.15.1 | draft | [[Card Data & Images]], [[Deck Construction Rules]], [[Card Keywords]], [[Sets]], [[Format Catalog]] |
| SPEC-015 | [[Physical Copies and Folders]] | 0.17 | draft | [[Physical Copies Across Decks]], [[Deck Construction Rules]], [[Firestore Data Shape]] |
| SPEC-016 | [[Wishlist]] | 0.3.12 | draft | [[Firestore Data Shape]], [[Card Data & Images]] |
| SPEC-017 | [[Home Page]] | 0.3.0 | draft | [[UI Redesign Review 2026-12-01]], [[Brief H-2000 Home Real Cards]], [[Tournament Results]] |
| SPEC-018 | [[Friends and Visibility]] | 0.11.1 | draft | [[Firestore Data Shape]] |
| SPEC-019 | [[Trades]] | 0.1.34 | draft | [[Brief H-830 Friends and Trades]], [[Friends and Visibility]] |
| SPEC-020 | [[Camera Card Scan]] | 0.12.2 | draft | [[Adding Cards Options]] (option 3), [[Adding Cards Sources]] (facts 1.6 to 1.8, 2.1, 2.2, 6.1, 6.4); the spike `spikes/card-scan/` (reference behaviour) |
| SPEC-021 | [[TCGplayer Prices]] | 0.4.4 | draft | [[TCGplayer Card Prices 2026-12-14]] |
| SPEC-022 | [[Card Symbols and Keyword Tags]] | 0.2.1 | draft | [[Riot Card Design Elements 2026-12-24]], [[ADR-0018 Riot Icons and Keyword Colors]], [[Brief H-1790 Keyword Tags]], [[Brief H-1791 Card Symbols]] |
| SPEC-023 | [[Test Draw]] | 0.1.3 | draft | [[Rules Overview]], [[Deck Construction Rules]] |

## Cross-cutting constraints (apply to every spec)
- **Stack:** an Angular front end and a TypeScript (Node) API ([[ADR-0001 Tech Stack]]).
- **Local-first:** build and run everything locally until the MVP is done.
- **Account-only user data** (RJ 2026-11-24, ADR-0007 amendment 2): a user's collection, tags, locks and decks live in their signed-in account; the browser only caches them (SPEC-010 SYNC-140…); no local-only mode. The account-only build is not deployed to production until H-063, H-152 and the Firestore rules are done (SYNC-007). Card and deck lists scroll with no pagination (SPEC-007 COLL-093).
- **Hosting:** Firebase or AWS, whichever is cheaper, decided after the MVP ([[ADR-0004 Hosting (Deferred)]]).
  Specs must not depend on host-specific features. Storage, config, and file access stay behind interfaces.
- **Riot API compliance** ([[Riot Developer Rules]]):
  - Card data and images come only from the Riot API (`riftbound-content-v1`).
  - `RIOT_API_KEY` lives server-side in `.env` and never reaches the Angular app.
  - Development key for local prototyping only; production key before anyone else can use the site.
  - The app is completely free (no paid tiers or exclusive access).
  - No Riot/Riftbound logos and no lookalike of Riot branding.
  - Show the Legal Jibber Jabber notice.
- **Product model:** two imports, owned cards → Collection and community decks → Decks ([[ADR-0006 Two Imports - Collection and Decks]]). Since H-174 they are **"Add to your collection"** (button on Collection) and **"Import deck"** (button on Decks), both dialogs; there is no `/import` page (it goes to Home); the account (username, Account Information, Sign out) is at the foot of the left sidebar above 40rem (v0.26.1, Redesign B, SYNC-165; it was the header's top right) and the ~~fifth~~ fourth bottom tab on phones (40rem and below; the fifth from 0.23 to 0.32; Tournaments left the nav in 0.33, H-1182), and the theme is a per-device light/dark toggle (the phone header, or the sidebar foot above 40rem) with no System option (SPEC-010 SYNC-150…159 and 164…166, 0.26.1).
- **Physical copies (SPEC-015, RJ 2026-11-28, ADR-0010 §3):** each copy is in one place (Card Inbox, a folder or a deck), tracked per printing; decks hold their own copies (two decks that each need 2 need 4) and get them by auto-fill on Save, Restore and Fork or by hand; **locks are per deck only** and freeze cards and copies; runes are cards like any other (RJ 2026-11-24). *(Until 2026-11-28: one shared per-name pool with card-name locks, SPEC-008, now superseded.)*
- **Sync on a major action** (SPEC-010 SYNC-126, RJ 2026-11-26): saving an imported deck, committing a collection import, Undo of an import, deck delete (after its Undo window), Add / Duplicate deck and every lock / unlock sync at once (pull, then push); rename and notes keep the debounce. **v0.22 (SPEC-010, *default, proposed*):** a deck editor Save, a Restore, a fork, deleting a folder and the one-time copies migration are major actions too; single moves and folder edits keep the debounce.
- **No metagame statistics:** tournament results only, the full Top 8 with placing labels ([[ADR-0003 Tournament Results Only]]).
