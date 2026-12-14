---
tags: [loop, ui-sweep]
area: collection
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: Collection

## Covered
- `/collection` (Master, Card Inbox, In decks, folders `?in=f_test01` / `f_test02`, deep link with bad params) × 1440 and 390 × light; dark at 1440 and 390 (page, folder, card dialog/sheet); reduced motion at 390 (card sheet, Add menu).
- Accounts: A (Large test set), C (empty, real card snapshot: one card added through Search for a card, checked, then deleted, so C is empty again), signed out (gate, guest Small set).
- About 70 elements, about 120 scenarios: header (Tags, Export CSV + download, Select/Done), rail and phone place sheet, folder menu, Edit folder dialog (empty, duplicate, 40 chars, switch help), Delete folder confirm (cancelled), Tags dialog (empty error, create, exclude, delete confirm), card dialog/sheet (open, Escape, focus return, tags add, Hide/Show to friends + Undo, Move dialog, Delete copies, Keywords on a real card), tag line + Show, select mode (bar, Remove confirm, Move dialog, bulk Tags, all cancelled), Add menu, Add blocked by test data, Change set / Remove test data (cancelled), guest load, empty state, Paste dialog (good, ambiguous, unmatched, no-number lines), filter sheet, no-match states.
- Clean-up: the "Trade binder" tag I made on A was deleted again; the friends flag was put back. No console errors or warnings during the whole run.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | a11y | `/collection?in=f_test02` · 1440 | Folder actions → Rename (Edit folder dialog) | Open the folder menu (mouse or Enter), choose Rename, then press Cancel or Escape | Focus goes back to the "Folder actions for Generated Box" button (Dialog Conventions; WCAG 2.4.3) | Focus lands on `<body>`; keyboard users start again from the top of the page | collection-folderdialog-1440.jpg |
| 2 | P2 | broken | `/collection` · 390 (account C) | Card sheet → Delete from collection… → Delete (last copy of a card) | Own 1 copy, open the card, Delete from collection…, Delete | "Deleted 1 copy of Baccai Sandspinner." with Undo, as other deletes show (`collection-page.ts:1670`) | Only "This card is no longer in your collection." with OK: no Undo, and it reads like an error | collection-deletecopies-390.jpg |
| 3 | P2 | strings | `/collection` · 390 and 1440 (A) | Count line, Filters sheet button, Load test data | Compare the count line with and without a filter, and the filter sheet button | One unit for one number ("cards" means the same thing everywhere) | Unfiltered: "12,502 copies of 1,667 cards"; filtered: "Showing 9 of 5,000"; sheet: "Show 5,000 cards"; test sets say "Large: 5,000 cards" / "Small: 150 cards" but load as 1,667 / 50 cards. 5,000 counts printings and 1,667 counts cards | collection-filtersheet-390.jpg, collection-filtered-390.jpg |
| 4 | P2 | spec-drift | `/collection` · 1440 | Card dialog header (title, Previous, Next, Close) | Open any card and scroll the dialog | Dialog Conventions §8: dialogs scroll inside "with title and actions fixed" | The whole surface scrolls, so the title and Close leave the view (the phone sheet keeps them pinned) | collection-dialog-1440-bottom.jpg |
| 5 | P2 | ux | `/collection` · 1440 and 390 (C, real card) | Card dialog → Keywords → "Assault 2" | Open Baccai Sandspinner | Spec says the merged parenthesis goes to Assault 2 verbatim (KW-034, AC 17, *default, proposed*); users will probably take it as the Assault rule | Under "Assault 2" it reads "Opponents must pay [A] to choose me with a spell or ability. +2 [S] while I'm an attacker." The first sentence is Deflect's rule | collection-dialog-1440-keywords.jpg |
| 6 | P2 | ux | `/collection` · 1440 (account C, no decks) | Snackbar | Add the first card to an empty account, then open it | No deck notice for an account without decks | "Your decks now hold their own copies. Cards that didn't fit stay missing." + OK appears, which means nothing to this user | collection-dialog-1440-keywords.jpg |
| 7 | P2 | layout | `/collection` · 390 | Phone place switcher | Look at the header in Master and in a folder | The current place name can be read | "Master colle…" and "Genera…" (Generated Binder): the four icon buttons squeeze the name down to 6 to 12 characters | collection-collection-390-default.jpg, collection-folder-390-dark.jpg |
| 8 | P3 | a11y | `/collection` · 390 | Test-data banner buttons | Probe | Targets ≥ 44 px on phones (checks.md) | "Change set" 96×40 and "Remove test data" 136×40 | collection-collection-390-default.jpg |
| 9 | P3 | layout | `/collection` · 1440 | Card dialog "1 not counted in your decks" | Tag a card with an exclude tag and reopen it | The usual section gap before "Card" | The line sits right against the "Card" heading | collection-dialog-1440-tagged.jpg |
| 10 | P3 | layout | `/collection` · 1440 | Edit folder dialog, Your tags dialog | Open them | Body padding above the footer rule | The last line ("…stay there.", "You have no tags yet.") touches the footer rule | collection-folderdialog-1440.jpg, collection-tagsdialog-1440.jpg |
| 11 | P3 | ux | `/collection?in=f_test01` · 1440 | Tag line "Show" | Press Show | The line goes away or changes once the filter is on; the label says what it shows | The line and its Show button stay, with the "Excluded from decks" chip under them; "Show" alone doesn't say what is shown | collection-binder-1440-showexcluded.jpg |
| 12 | P3 | strings | `/collection` · 1440 | Delete wording | Master card dialog, folder card dialog, selection bar, bulk confirm | One verb and one ellipsis rule (UX judgement) | "Delete from collection…" (Master), "Delete from collection" (folder, no ellipsis), "Remove from collection" (selection bar), then "Are you sure you want to delete these cards?" | collection-dialog-1440-dark.jpg, collection-select-1440.jpg |
| 13 | P3 | ux | `/collection` · all | Test-catalog tiles and dialog art | Open "Ashen Warden 1" | The art matches the card | The fixture art says "Varrow, Ember Warden · Legend", but the facts say "Unit". Test data only, but it confuses testers | collection-dialog-1440-top.jpg |
| 14 | P3 | ux | `/collection` · 390 | Paste dialog Cancel | Type a list, press Cancel | The same as Search for a card, which asks "Discard your list?" | The typed list is thrown away with no question | collection-paste-390.jpg |
| 15 | P3 | ux | `/collection` · 390 | Paste → Review | Paste "3x Baccai Sandspinner" + "foo bar baz", Continue | The review lists every line that is left out | Step 1 shows "1 line needs fixing", but the review step only says "Ready: 3 copies of 1 card." and the skipped line is never mentioned again | collection-review2-390.jpg |
| 16 | P3 | ux | `/collection` · 1440 (C) | Card facts + Keywords text | Open Baccai Sandspinner | Symbols read as symbols (UX judgement; spec says verbatim) | Raw tokens show: "[Empower] [5]. This ability costs [3] less…", "pay [A]", "+2 [S]" | collection-dialog-1440-keywords.jpg |

## Copy
| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| C1 | `/collection` lede, empty collection and signed-out gate, 1440 + 390 (one 21 px line plus margin) | "Every card you own." | Remove. Confirmed: on the list view the count line takes its place, so it only shows when empty or signed out | C1 |
| C2 | Empty state, 1440 + 390 (2 lines at 390) | "Your collection is empty" + "Add the cards you own and they'll show up here." | Heading only (the button below says "Add to your collection") | C2 |
| C3 | Below the list or empty state, account with real card data, 1440 + 390. Not shown with test data | "Card data as of December 7, 2026" | Remove. Confirmed in both the empty and the list state | C3 |
| C4 | Export CSV tooltip, desktop hover only | "Exports your whole collection." | Remove | C4 |
| C11 | Folder tag line, 1440 (1 line) and 390 (2 rows, with Show on its own row) | "1 copy here isn't used for decks because of a tag." + "Show" | "1 copy excluded by a tag." + "Show it" / "Show them" | C11 |
| C12 | Edit/New folder switch help, 1440 (2 lines) | "Decks won't use copies in this folder. Copies already in decks stay there." / "Decks can take free copies from this folder." | Remove both (the switch label says it), or keep only "Copies already in decks stay there." when off | C12 |
| C13 | Rail with no folders (C), 1440 | "Group your copies into binders, boxes and top loaders." | Remove | C13 |
| C16 | Your tags, under the Exclude switch, 1440 (2 lines) | "Cards with this tag stay in your collection but don't count as owned in your decks." | "Doesn't count as owned in decks." | C16 |
| C17 | Bulk Tags dialog and Delete tag confirm, 1440 | "2 cards, 5 copies selected. A tag goes on each printing you selected, not on the card's other printings." / "It will be removed from 2 cards (2 copies). Your cards stay in your collection." + "2 copies will count in your decks again." | Remove the first (title "Tags for 2 cards" says it) / "Removed from 2 cards." + keep "2 copies will count in your decks again." (a real consequence) | C17 |
| C19 | Selection → Remove from collection confirm, 1440 | "Are you sure you want to delete these cards?" + "4 copies will be deleted from your collection. This can't be undone." + "Some decks contain some cards you are about to delete. Some cards are in locked decks and will be ignored." | Title "Delete 4 copies?" + "Can't be undone. Locked copies are skipped; some decks lose cards." | C19 |
| C21 | Snackbar on account C, which has no decks, after the first add | "Your decks now hold their own copies. Cards that didn't fit stay missing." + OK | Don't show without decks; otherwise "Decks now hold their own copies." | C21 |
| C22 | Test-data banner (signed in), 390: 150 px tall, about 18% of the screen | "You're looking at test data: invented cards, not yours." | "Test data." | C22 |
| C22 | Load test data dialog (signed in, Change set) | "Fill your account with invented cards so you can try Rift Builder before real card data is ready. These are not real cards. You can remove them any time." | "Load invented cards to try the app." ("before real card data is ready" is out of date: the snapshot ships) | C22 |
| C22 | Load test data dialog (guest) | "Try Rift Builder with invented cards. These are not real cards. Nothing is saved: it's gone when you reload." | "Try the app with invented cards. Nothing is saved." | C22 |
| C22 | Guest banner | "You're trying Rift Builder with test data. Nothing is saved: it's gone when you reload." | "Test data. Nothing is saved." | C22 |
| C22 | Remove test data confirm | "This removes the invented cards, the three test decks and the two test folders from your account. Your own decks and folders are not touched." | "Your own decks and folders stay." (title "Remove test data?" says the rest) | C22 |
| C22 | Add blocked alert (FAB → Paste with test data) | "Remove your test data before adding cards, so test and real cards don't mix." | "Remove test data first." | C22 |
| COLL-C1 | Load test data options | "Small: 150 cards, 3 decks" / "Large: 5,000 cards, 3 decks (a long list, to test scrolling)" | "Small: 50 cards" / "Large: 1,667 cards" (or say printings); drop "(a long list, to test scrolling)". See finding 3 | new |
| C23 | Paste dialog, 390 (lede 1 line + hint 3 lines) | "Paste the cards you own." + "One card per line with its number: "3x Lightning Rush", "Lightning Rush x3". A set code is optional: "3 Lightning Rush VEN 156/166"." | Drop the lede; hint "e.g. 3x Lightning Rush" | C23 |
| COLL-C2 | Paste dialog, format line, 390 | "Read as Plain text: no section labels found." + Change | Hide it for plain text (it is the normal case); show it only when another format is picked | new |
| C24 | Paste → Review, 390 | "Lines you don't pick are left out. To type a different name, go Back and fix the line." / "Adds these copies to the cards you already have." / "Your collection becomes exactly this list." / "Not matched, left out of the import:" / "Lines with problems are left out of the import." | As in the audit: remove the pick note and both mode hints; "Left out:" | C24 |
| C30 | Card dialog Friends, 1440 (1 line), 390 (2 lines) | "Hides every printing of Ashen Warden 1 from friends." / "Friends don't see any printing of Ashen Warden 1." | Remove the first; "Hidden from friends." for the second | C30 |
| C32 | Card dialog, account with no decks at all, 1440 + 390 | "Decks that need this card" + "None of your decks need more of this card." | Hide the section when empty | C32 |
| K1 | Card dialog Keywords, one line under every keyword (3 on Baccai Sandspinner, 18 px each at 390). Real card data only; the test catalog has no keywords | "Source: reminder text on Punching Poro, as of Dec 7, 2026" | Remove | K1 |
| K2 | Card dialog "Card" block, every card | "Card Type: Unit" / "Domain: Fury" / "Energy: 6" / "Might: 6" (test data: "Domain: Unknown") | "Unit · Fury · 6 energy · 6 might" on one line; drop "Domain: Unknown" | K2 |
| COLL-C3 | Card dialog Tags, no tags, 1440 + 390 (about 40 px) | "Tags" + "No tags yet." + label "Add a tag" | Remove "No tags yet." (the empty field says it) | new |
| COLL-C4 | Card dialog with an exclude tag, 1440: three lines say one thing | "1 not counted in your decks" + chip "Excluded from decks" + Where row "Not used for decks: tagged Trade binder" | Keep the chip and the Where row; remove "1 not counted in your decks" | new |
| COLL-C5 | Your tags dialog, 1440 | Eyebrow "New tag" above the label "Tag name" (under the title "Your tags") | Remove "New tag" | new |
| COLL-C6 | Your tags list row, 1440 | Marker "Excluded from decks" next to the name and the switch "Exclude from decks" on the same row | Remove the marker (the switch shows the state) | new |
| COLL-C7 | Your tags, empty list | "Tags" + "You have no tags yet." | "No tags yet." | new |
| COLL-C8 | Bad deep link notice, 1440 | "2 filter values not found and were ignored" | "Some link filters were ignored." (or Remove: the filters simply don't apply) | new |
| COLL-C9 | Snackbar after deleting the last copy from the card dialog | "This card is no longer in your collection." + OK | "Deleted 1 copy of Baccai Sandspinner." + Undo (see finding 2) | new |
| COLL-C10 | Signed-out gate, 1440 + 390 (2 lines, no period) | "Sign in or create an account to start keeping track of your collections and decks" | "Sign in to track your collection and decks." | S4 |

Not seen at runtime (needs faults or rare data): C5, C6, C7, C8, C9, C10, C20; C33 (no bans in the test data). Shown as the templates say: C14, C15, C29, C31 (keep).

## Inventory additions
- `/collection` rail · "In decks" place (`?in=decks`, count, "0" for an account without decks) · default, phone sheet, empty
- Tiles · "ON" ribbon (Overnumbered, green) · contrast, meaning without the aria label, with the ×N badge
- Card dialog · "In this folder: N copy" + "Remove from folder" + "Delete from collection" (folder) vs "Delete from collection…" (Master); hidden when every copy is locked · Master vs folder, locked
- Card dialog · "1 not counted in your decks" line and the Where row note "Not used for decks: tagged <tag>" · exclude tag
- Card dialog · status "Added tag “x”." · add tag
- Your tags · row marker "Excluded from decks", "No copies", status "Created tag “x”." · create, exclude
- Delete tag confirm "Delete the tag “x”?" + "It will be removed from N cards (N copies). Your cards stay in your collection." + "N copies will count in your decks again." · cancel, confirm
- Add blocked alertdialog (from the FAB menu with test data): Cancel / Remove test data · focus back to the FAB
- Paste step · "Read as Plain text: no section labels found." + Change; "N cards from N lines, N lines need fixing"; "Add at least one line with a number and a card name first." · no-number lines, all bad, mixed
- Search for a card · Add 1 / Remove 1 overlay on the tile, status "<name>: 1 on your list.", filters Domain/Type/Set/Variant/More, "Showing 2 of 1,415 cards" · add, remove
- Snackbars · "Hidden from friends." / "Shown to friends." + Undo; "Added 1 copy of 1 card." + Undo; "Exported N copies of M cards." + OK; "This card is no longer in your collection." + OK; "Your decks now hold their own copies. Cards that didn't fit stay missing." + OK · each
- Bad deep link notice exact text "N filter values not found and were ignored" (help icon) + Dismiss
- Signed-out gate · "Load test data" under Sign in (guest Small/Large)
- Filters persist across visits: `/collection` came back as `?cat=legend` after a filter was left on · reload, new visit

## Could not test
- Unreadable, catalog-error and folders-unreadable banners, locked-decks / decks / ban-list notices: need fault injection.
- Offline and sync failure; Import file picker and file drop; Scan cards (camera).
- Replace collection, fill-decks and removal steps; bulk Remove and Move confirmed on A (I left them cancelled to keep A's set intact for other areas).
- Limits: 100 folders, 200 tags, 20 tags per printing, 99 per printing in Search; unresolved cards section; empty folder and empty Card Inbox states (C8, C9).
- Tablet width (place button menu): not in this run's sizes.
- Ban labels (C33): the test data has no bans.

## Good
- No console errors or warnings during the whole run; the 1440 probe is clean (no overflow, nameless controls, contrast hits or broken images).
- Focus goes back to the tile after the card dialog closes and to the Add button after the Add menu or the blocked alert.
- Folder name checks are live with exact strings ("Give the folder a name.", "You already have a folder called Generated Binder.", hard 40-character cap).
- Hide / Show to friends in the card dialog with Undo works both ways.
- Export CSV: CRLF lines, a "Quantity,Card Name" header, 5,000 rows, a dated file name and a short notice.
