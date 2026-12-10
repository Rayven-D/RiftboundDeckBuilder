---
tags: [loop, ui-sweep, testing]
updated: 2026-12-09
---
# UI Sweep Coverage

The inventory the `/ui-sweep` skill tests against: every page, every user-facing element and
the scenarios each needs, with the requirement IDs and strings that fix how it should behave.
It is the **floor** of a sweep: `ui-tester` also tests what it finds that isn't listed yet, and
`/ui-sweep` adds those to the section after each run. Built and kept by the skill
(`.claude/skills/ui-sweep/`); method in `.claude/skills/ui-sweep/checks.md`.

Each section's status lines say when it was inventoried and last swept, and at which commit.
A section marked `inventory: not built` is built by the next sweep that covers it.

Reports: one `Sweep <date>.md` per run in this folder, area notes in `<date>/`.

## Home and public pages
key: home
status: inventory: not built
last swept: never
Routes: `/`, `/tournaments`, `/changelog`, `/privacy`, unknown route → `/`
Specs: [[Home Page]] (SPEC-017), [[Tournament Deck Catalog]] (SPEC-004), [[Changelog]] (SPEC-012), [[Privacy Notice Draft]], [[Accounts and Sync]] (signed-out rules)
Briefs: [[Brief H-786 Home and Redesign]], [[Critique H-202 Changelog]], [[Design Direction]]
Files: `web/src/app/pages/home/`, `pages/tournaments/`, `pages/changelog/`, `pages/privacy/`, `shared/changelog/`, `shared/privacy/`

## Collection
key: collection
status: inventory: not built
last swept: never
Routes: `/collection` (tiles, search and filters, folders, tags, card dialog and sheet, Add to your collection, Load test data, export, Card Inbox)
Specs: [[My Collection]] (SPEC-007), [[Collection Import]] (SPEC-003), [[Card Search and Filters]] (SPEC-014), [[Physical Copies and Folders]] (SPEC-015), [[Test Data]] (SPEC-013), [[Keyword Explanations]] (SPEC-011)
Briefs: [[Collection]], [[Collection Components]], [[Brief H-707 Collection Folders]], [[Critique H-723 Collection Places]], [[Brief H-698 Card Dialog Mobile]], [[Dialog Conventions]]
Files: `web/src/app/pages/collection/`, `shared/collection/`, `shared/card-sheet/`, `shared/search/`, `shared/import/`

## Decks
key: decks
status: inventory: not built
last swept: never
Routes: `/decks`, `/decks/:id`, `/decks/:id/history`
Specs: [[Your Decks Ownership View]] (SPEC-005), [[Deck Legality]] (SPEC-002), [[Physical Copies and Folders]] (SPEC-015), [[Deck Import]] (SPEC-006, history)
Briefs: [[Decks]], [[Decks Components]], [[Deck Detail Build H-254]], [[Decks List Build H-463 H-465]], [[Brief H-731 Deck Stats Chart]], [[Critique H-730 Deck Stats]], [[Brief H-733 Motion Fluidity]], [[Scrolling Guidance H-173]]
Files: `web/src/app/pages/decks/`, `pages/deck-detail/`, `pages/deck-history/`, `shared/deck/`, `shared/deck-detail/`, `shared/deck-stats/`, `shared/deck-history/`

## Deck editor and import
key: editor
status: inventory: not built
last swept: never
Routes: `/decks/new`, `/decks/:id/edit`, Import deck (from the Add deck entry)
Specs: [[Deck Import]] (SPEC-006), [[Card Search and Filters]] (SPEC-014), [[Deck Legality]] (SPEC-002)
Briefs: [[Brief H-706 Search and Deck Editor]], [[Direction H-706 Search and Deck Editor]], [[Critique H-341 Deck Import Review]]
Files: `web/src/app/pages/deck-editor/`, `shared/deck-editor/`, `shared/search/`, `shared/import/`

## Wishlist
key: wishlist
status: inventory: not built
last swept: never
Routes: `/wishlist`, Add to wishlist (from Decks and the card dialog)
Specs: [[Wishlist]] (SPEC-016), [[Card Search and Filters]] (SPEC-014)
Briefs: [[Brief H-708 Wishlist]], [[Direction H-708 Wishlist]], [[Review H-728 Wishlist]]
Files: `web/src/app/pages/wishlist/`, `shared/wishlist/`

## Friends and trades
key: friends
status: inventory: not built
last swept: never
Routes: `/friends`, `/friends/trades`, `/friends/trades/new`, `/friends/trades/:tradeId`, `/friends/trades/:tradeId/counter`, `/friends/:uid/collection`, `/friends/:uid/decks`, `/friends/:uid/decks/:deckId`, `/friends/:uid/wishlist`
Specs: [[Friends and Visibility]] (SPEC-018), [[Trades]] (SPEC-019), [[Accounts and Sync]] (unique usernames, trade notices)
Briefs: [[Brief H-830 Friends and Trades]], [[Critique Friends and Trades 2026-12-06]], [[Friends Page Build H-832]], [[Friend Pages Build H-860]], [[Trade Screens Build H-834]]
Files: `web/src/app/pages/friends/`, `pages/friend/`, `pages/trades/`, `shared/friends/`, `shared/trades/`

## App shell and account
key: shell
status: inventory: not built
last swept: never
Surfaces: sidebar, breadcrumbs, phone bottom tab bar, account menu (Change username, Theme, Sign out, Delete account and data), sign-in dialog and sign-in trades banner, notices (snack bars) over dialogs, footer (Legal Jibber Jabber)
Specs: [[Accounts and Sync]] (SPEC-010), [[Wishlist]] (nav icons), [[ADR-0011 Workspace Redesign]]
Briefs: [[Design Direction]], [[Redesign Option B 2026-12-04]], [[Dialog Conventions]], [[Brief H-733 Motion Fluidity]]
Files: `web/src/app/app.*`, `core/sync/`, `shared/account/`, `shared/notice/`, `shared/dialog/`, `shared/theme/`, `shared/sync/`, `shared/fab-dock.ts`, `shared/page-fab.ts`
