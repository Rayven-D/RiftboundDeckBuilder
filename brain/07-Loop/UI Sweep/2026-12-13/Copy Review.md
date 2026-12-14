---
tags: [loop, ui-sweep, copy]
date: 2026-12-13
commit: 97fa560
---

# Copy Review 2026-12-13

Go through the tables and mark **Keep?** with "keep", "cut", or your own wording; the marked rows are then filed as builder rows.

**204 rows**: 42 are **Remove**, 162 shorten or reword (rows that mix both count as shorten). By group: Home & public 19, Sign-in & signed-out panels 9, App shell & account 9, Collection 37, Card dialog & keywords 6, Decks list 11, Deck detail 29, Deck history 5, Deck editor & import 24, Wishlist 11, Friends 16, Trades 22, Notices & errors 6. Audit items judged fine (legal footer, age line, limit errors, delete confirms that state consequences, upcoming-ban labels, friend/trade counts, `Updated 3 days ago`) are left out.

## Patterns
1. Every page has a lede under the h1 that restates the title (D1, C1, H10-H12, E1, E18, T1, T2); removing the lede pattern is one consistent fix.
2. Provenance and "as of" lines carry dates nobody acts on (K1, C3, D9, E2, E14, F7, C33, HOME-C2).
3. The same fact shows twice on one screen (E5 header vs Missing, S11 vs S12, E18 deck name x3, FRND-C13 "One-sided" x3, C22 "invented/not real" in every sentence).
4. Empty states have a heading plus a message that restates it or the buttons beside it (D2, C2, C8, T7-T9, T15, F3, F8).
5. Hints repeat the label they sit under (C12, C24, D8, I7b, C30, D3, EDIT-C3).
6. Home bands use two sentences where one would do (H2, H4-H8), and the hero repeats the How it works strip.
7. "Couldn't X. Check your connection and try again." comes in about 25 variants (F6, T12, S5, S14, I9, W9); one short "Couldn't X. Try again." would do.
8. Notices narrate where copies came from or use spec wording (C21, S23, W7 "to your wishlist", K3, DECK-C11, C22 "invented cards").

## Home & public

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| H1 | `/` hero, under buttons | "Free account" | **Remove** | spec change: HOME-003/013; own row at 390 | |
| H2 | `/` hero lede | "Add the cards you own. Add the decks you want. See which ones you can build and what's missing." | "See which decks you can build and what's missing." | seen at 390: 3 lines | |
| H3 | `/` How it works, 3 step subtitles | "Paste a list, CSV or Excel" / "Paste any deck list" / "Card by card, for every deck" | **Remove** | also in tile link names | |
| H4 | `/` Deck building band | "Add cards from the whole catalog, with your own copies shown in full color. Energy and domain stats update as you build." | "Your own copies show in full color." |  | |
| H5 | `/` Collection folders band | "Sort your cards into folders, see which ones your decks hold, and keep a Card Inbox for what's new." | "Sort your cards into folders." |  | |
| H6 | `/` Wishlist band | "Add what a deck is missing to your wishlist in one step. It shows which decks need each card and shrinks as you add cards to your collection." | "Add a deck's missing cards in one step." |  | |
| H7 | `/` Locks band | "A locked deck keeps its cards and the copies it holds. Every save keeps a version: restore an older one or start a new deck from it." | "Lock a deck's copies. Restore any saved version." |  | |
| H8 | `/` Winning decks band | "The Top 8 decks of recent events, with their placings as published. Add one to your decks and see what you still need to build it." | "Top 8 decks from recent events." | also spec drift: promises a missing action | |
| HOME-C1 | `/` example deck tile | "Example deck" (under "Storm Control (example)" and an "Example" chip) | **Remove** | three "example" labels in one panel | |
| HOME-C2 | `/` example deck tile | "Legal in Standard as of Dec 1, 2026" + "Updated Nov 30, 2026" | **Remove** | provenance; same as D9 | |
| HOME-C3 | `/` example deck tile | chip "Partly available" + "55 of 66 copies available" + "83%" | Drop the "Partly available" chip | three signals, one fact | |
| HOME-C4 | `/` and `/tournaments` Top 8 panel rows | "Example Regional Championship" / "Example Regional Qualifier" / "Example Store Championship", each with a "Top 8" chip | Drop the "Example " prefix and the row "Top 8" chip | caption chip already says Example | |
| H10 | `/tournaments` lede | "Recent events and their Top 8 decks." | **Remove** | subheader restates title | |
| H11 | `/tournaments` example line | "Winning decks will appear here." | **Remove** | larger than the lede above it | |
| H12 | `/changelog` lede | "What's changed in Rift Builder, newest first." | **Remove** | subheader restates title | |
| H13 | `/changelog` entry meta line | "Version 0.0.5" + "December 13, 2026" | "0.0.5 · December 13, 2026", or date only |  | |
| HOME-C5 | `/changelog` bullets on the privacy notice | "Pictures are read on your device and never sent or stored. The privacy notice now covers the camera." / "The privacy notice now covers friends and trades and names the server that sends the card pictures." / "The privacy notice and the Delete account box now say that folders and your wishlist are deleted with your account." | "Pictures stay on your device." / "Privacy notice updated." / "Privacy notice updated." | 3 of 5 entries | |
| HOME-C6 | `/changelog` long bullets (0.0.3, 0.0.4) | "Build decks with New deck and the editor, see deck stats, and open any saved version or start a New deck from this version." | "Build and edit decks, see deck stats, and restore any saved version." | 3 lines at 390; same for other two-clause bullets | |
| S21 | Browser tab title on `/` | "Rift Builder: import your Riftbound cards and see what you can build" | "Rift Builder" | tab-title slogan | |

## Sign-in & signed-out panels

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| S4 | Sign-in panel on all 6 gated pages, signed out | "Sign in or create an account to start keeping track of your collections and decks" | "Sign in to track your collection and decks." (or per page, e.g. "Sign in to add friends and trade.") | no full stop; "collections" is wrong | |
| E1 | `/decks/:id` signed out, under h1 "Deck detail" | "Which cards you own and which you're missing." | **Remove** | subheader restates page | |
| SHELL-C7 | `/decks/:id` signed out, back link | "← Decks" (under breadcrumb "Home > Decks > Deck detail") | **Remove** | duplicate of the breadcrumb at 1440 | |
| S5 | Sign-in panel, session-lost and first-sync states | "You've been signed out. Sign in again to continue." / "Getting your collection and decks from your account…" / "Couldn't get your collection and decks. Check your connection and try again." | "Signed out. Sign in again." / "Loading your account…" / "Couldn't load your account. Try again." | not seen at runtime | |
| S6 | Sign-in dialog intro | "Sign in to import your cards and decks. They're saved to your account, so you'll see them on any device you sign in on. New here? Signing in with your email creates your account." | "We'll email you a sign-in link. New here? That creates your account." | seen at 390: 4 lines | |
| SHELL-C1 | Sign-in dialog, after the link is sent | The S6 intro stays above the sent message | Hide the intro once the link is sent | five paragraphs in one dialog | |
| S7 | Sign-in dialog, sent state | "We sent a sign-in link to {email}. Open it on this device to finish signing in." / "Didn't get it? Check your spam folder." | "We sent a link to {email}. Open it on this device." / "Not there? Check spam." |  | |
| S7b | Sign-in dialog, after Send again | "We sent a new sign-in link to {email}. Open it on this device to finish signing in." | "We sent a new link to {email}." | also in the live region | |
| S9 | Confirm-email dialog (link opened on another device) | "Confirm your email address to finish signing in." | "Confirm your email." | not seen at runtime | |

## App shell & account

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| S3 | Sidebar eyebrow, desktop | "WORKSPACE" | **Remove** | labels four obvious nav items | |
| S10 | Sign out dialog | "Your collection and decks stay in your account and are removed from this device. Sign in again to get them back." | "Your data stays in your account. Sign in to get it back." |  | |
| SHELL-C2 | Account menu, top | "Signed in as a-ka7lr@example.test" | "a-ka7lr@example.test" | username above already reads as the account | |
| S15 | Account menu status (offline) | "Synced" + "8:13 PM" + "You're offline."; spec: "Offline" + "Changes are saved on this device" | "Offline. Changes are saved on this device." (drop "You're offline.") | "Synced" and "offline" contradict (P2) | |
| S11 | Account Information dialog | "Deletes your account and everything saved in it, on every device. This can't be undone." | **Remove** | Delete dialog opens on top and repeats it | |
| S12 | Delete account dialog | "This deletes your account and the collection, folders, tags, decks, locks, wishlist and friends saved in it, including the copy on this device and on every other device that syncs it. This can't be undone." | "Deletes your account and all its data on every device. This can't be undone." |  | |
| SHELL-C5 | Delete dialog, sign-in-first state | S12 paragraph + "To delete your account, sign out, sign in again, then choose Delete account and data within 5 minutes." | "For your safety, sign out and sign in again, then delete within 5 minutes." (drop the S12 paragraph) | no delete button is shown here | |
| S13 | Username dialog, Change and Choose variants | "Friends find you by this name, and it must be unique. You can change it any time in Account Information." / "Your friends see this name." / "Your username "{old}" is no longer available. Usernames are now unique. Choose a new one so friends can find you." | "Friends find you by this name. It must be unique." / **Remove** "Your friends see this name." / "Your username "{old}" is no longer available. Choose a new one." | "Your friends see this name." is on screen twice | |
| S14 | Username errors | "Use letters, numbers, spaces and . _ - ' only. No emoji." / "Couldn't save your username. Check your connection and try again." | "Letters, numbers, spaces and . _ - ' only." / "Couldn't save. Try again." | other errors are short: keep | |

## Collection

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| C1 | `/collection` lede (empty and signed out) | "Every card you own." | **Remove** | also above the sign-in panel | |
| C2 | `/collection` empty state | "Your collection is empty" + "Add the cards you own and they'll show up here." | Heading only | seen at 390: 2 lines | |
| C3 | `/collection` below list and empty state | "Card data as of December 7, 2026" | **Remove** | provenance date line | |
| C4 | Export CSV button tooltip | "Exports your whole collection." | **Remove** | repeats the label | |
| C5 | `/collection` unresolved section | "These cards aren't in the current card data. Import them again to match them." | "Not in the card data." | not seen at runtime | |
| C6 | `/collection` banner, store unreadable | "Your collection couldn't be read. It may have been saved by a newer version of Rift Builder. Nothing was changed or deleted." | "Your collection couldn't be read. Nothing was changed." | not seen at runtime | |
| C7 | `/collection` banner, card data failed | "Card data couldn't load. Your cards are safe. Names and images will show once it loads." | "Card data couldn't load. Your cards are safe." | not seen at runtime | |
| C8 | Folder empty state | "Nothing in {folder} yet" + "Move copies here from a card's details." | Heading only | not seen at runtime | |
| C10 | `/collection` banner, folders unreadable | "Your folders couldn't be read. Copies are shown in Master collection only." | "Folders couldn't be read." | not seen at runtime | |
| C11 | Folder tag line | "1 copy here isn't used for decks because of a tag." + "Show" | "1 copy excluded by a tag." + "Show it" / "Show them" | seen at 390: 2 rows | |
| C12 | New/Edit folder dialog, switch help | "Decks won't use copies in this folder. Copies already in decks stay there." / "Decks can take free copies from this folder." | **Remove** | switch label says it | |
| C13 | Folder rail with no folders | "Group your copies into binders, boxes and top loaders." | **Remove** | decorative | |
| C16 | Your tags, under Exclude switch | "Cards with this tag stay in your collection but don't count as owned in your decks." | "Doesn't count as owned in decks." |  | |
| COLL-C5 | Your tags dialog, above "Tag name" | Eyebrow "New tag" | **Remove** | title is "Your tags" | |
| COLL-C6 | Your tags list row | Marker "Excluded from decks" beside the "Exclude from decks" switch | **Remove** the marker | switch shows the state | |
| COLL-C7 | Your tags, empty list | "You have no tags yet." | "No tags yet." |  | |
| C17 | Bulk Tags dialog; Delete tag confirm | "2 cards, 5 copies selected. A tag goes on each printing you selected, not on the card's other printings." / "It will be removed from 2 cards (2 copies). Your cards stay in your collection." | **Remove** the first (title says it) / "Removed from 2 cards." (keep "2 copies will count in your decks again.") |  | |
| C18 | Bulk tag, disabled reasons | "All selected cards already have this tag." / "Every selected card already has this tag or has 20 tags." | "Already tagged." / "Can't add (20-tag limit)." | not seen at runtime | |
| C19 | Selection: Remove / Move confirms | "Are you sure you want to delete these cards?" + "Some decks contain some cards you are about to delete. Some cards are in locked decks and will be ignored." | Title "Delete 4 copies?" + "Can't be undone. Locked copies are skipped; some decks lose cards." |  | |
| C20 | Move dialog, destination cap | "{deck} needs {cap}, so {n} copies will move." | "Moving {n} (all {deck} needs)." | not seen at runtime | |
| C21 | Snackbars after a move or delete | "Moved 2 copies of X to Y. Z is now 1 copy short." / "Moved 3 copies into D from A, B and 2 other places." / "Some copies were no longer in your collection, so they were taken out of folders and decks." / "Undid part of the move: some copies had moved again." | "Moved 2 X to Y." / "Moved 3 copies into D." / "Some copies were gone and were removed." / "Partly undone." | narrate where copies came from | |
| C21b | Snackbar after the first add, account with no decks | "Your decks now hold their own copies. Cards that didn't fit stay missing." + OK | Don't show without decks; else "Decks now hold their own copies." | means nothing to this user (P2) | |
| COLL-C9 | Snackbar, last copy deleted from card dialog | "This card is no longer in your collection." + OK | "Deleted 1 copy of Baccai Sandspinner." + Undo | reads like an error; needs a code fix (P2) | |
| C22a | Test-data banner, signed in | "You're looking at test data: invented cards, not yours." | "Test data." | seen at 390: 150 px tall | |
| C22b | Load test data dialog, signed in | "Fill your account with invented cards so you can try Rift Builder before real card data is ready. These are not real cards. You can remove them any time." | "Load invented cards to try the app." | "before real card data is ready" is out of date | |
| C22c | Load test data dialog and banner, guest | "Try Rift Builder with invented cards. These are not real cards. Nothing is saved: it's gone when you reload." / "You're trying Rift Builder with test data. Nothing is saved: it's gone when you reload." | "Try the app with invented cards. Nothing is saved." / "Test data. Nothing is saved." |  | |
| C22d | Remove test data confirm | "This removes the invented cards, the three test decks and the two test folders from your account. Your own decks and folders are not touched." | "Your own decks and folders stay." (title "Remove test data?" says the rest) |  | |
| C22e | Add blocked alert (Add, Paste, with test data) | "Remove your test data before adding cards, so test and real cards don't mix." | "Remove test data first." |  | |
| COLL-C1 | Load test data options | "Small: 150 cards, 3 decks" / "Large: 5,000 cards, 3 decks (a long list, to test scrolling)" | "Small: 50 cards" / "Large: 1,667 cards"; drop the bracket | numbers count printings, not cards (P2) | |
| COLL-C8 | `/collection` bad deep-link notice | "2 filter values not found and were ignored" | "Some link filters were ignored." (or **Remove**) |  | |
| C23 | Paste dialog lede and hint | "Paste the cards you own." + "One card per line with its number: "3x Lightning Rush", "Lightning Rush x3". A set code is optional: "3 Lightning Rush VEN 156/166"." | Drop the lede; hint "e.g. 3x Lightning Rush" | hint is 3 lines at 390 | |
| COLL-C2 | Paste dialog format line | "Read as Plain text: no section labels found." + Change | Hide it for plain text; show only when another format is picked | plain text is the normal case | |
| C24 | Paste review step | "Ready: 12 copies of 10 cards." / "Not matched, left out of the import:" / "Check these:" / "Adds these copies to the cards you already have." / "Your collection becomes exactly this list." / "Lines you don't pick are left out. To type a different name, go Back and fix the line." / "+3 more. To use one of those, go Back and type its full name." / "Lines with problems are left out of the import." | "12 cards ready." / "Left out:" / "Check:" / **Remove** both mode hints, the pick note and the "+3 more" instructions | mode labels Add and Replace say it | |
| C25 | Import fill step | "These decks are short of cards you're adding. They take free copies, oldest deck first." / "Your decks changed. Check the plan and try again." | "Short decks take free copies, oldest first." / "Decks changed. Try again." |  | |
| C27 | Import result and line notices | "{code} is {card}; "{input}" isn't a card name, so the code was used." / "{code} is a promo the card data doesn't have, so it was added as {card} with no printing." / "Your collection changed after this import. Undoing it also loses those changes." | "Used code {code}." / "{code} added as {card}, no printing." / "Undo also reverts later changes." | long per-line explanations | |
| C28 | Scan screen | "Hold one card upright in the box, about 20 to 30 cm away. Tap to focus." / "Still waiting for the camera. Allow camera access in the prompt or in your browser settings." / "Camera access was denied. Allow the camera for this site in your browser settings, then try again." / "Your earlier scan list (N cards) is still here." / "Can't use the camera? Search for a card" / "Already added. Show the next card." | "Hold one card in the box." / "Waiting for the camera. Allow access." / "Camera blocked. Allow it in browser settings." / "Earlier list kept (N cards)." / "Search instead" / "Added. Next card." | distance and tap tips are clutter | |
| C33 | Ban labels on tiles and dialog | "Banned since Dec 1, 2026" / "Banned from Jan 5, 2027" | "Banned" / "Banned from Jan 5" | date only needed for upcoming bans | |

## Card dialog & keywords

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| K1 | Card dialog and Wishlist details, under every keyword | "Source: reminder text on Confront, as of Dec 7, 2026" | **Remove** | RJ's example; 3 lines per card at 390 | |
| K2 | Card dialog and Wishlist details, "Card" block | "Card Type: Unit" / "Domain: Fury" / "Energy: 6" / "Might: 6" (test data: "Domain: Unknown") | "Unit · Fury · 6 energy · 6 might" on one line; hide "Unknown" | labels repeat on every card || reverted by RJ 2026-12-14 ("Revert the card details to what it was previously, where it had different rows for each and energy and power was split with \|"): labelled rows restored |
| COLL-C3 | Card dialog Tags, no tags | "No tags yet." (under "Tags", label "Add a tag") | **Remove** | the empty field says it | |
| COLL-C4 | Card dialog, card with an exclude tag | "1 not counted in your decks" + chip "Excluded from decks" + Where row "Not used for decks: tagged Trade binder" | **Remove** "1 not counted in your decks" | three lines say one thing | |
| C30 | Card dialog Friends section | "Hides every printing of {name} from friends." / "Friends don't see any printing of {name}." | **Remove** the first; "Hidden from friends." for the second | button label says it | |
| C32 | Card dialog, "Decks that need this card" | "None of your decks need more of this card." / "None of your decks use this card." / "Your decks couldn't be read, so Decks that need this card isn't shown." | Hide the section when empty; "Decks couldn't be read." | empty-section sentences | |

## Decks list

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| D1 | `/decks` lede, every state | "Decks you want to build. Cards you own are shown in full color." | **Remove** | RJ's example; 2 lines at 390 | |
| D2 | `/decks` empty state | "No decks yet" + "Import a deck list to see which of its cards you own." | Heading only, buttons below | repeats the buttons' purpose | |
| D3 | `/decks` locked hint row, above toolbar | "Locked decks are under Locked." + "Show locked decks" | **Remove** the hint row (the no-match card already has the button) | pushes toolbar down 48 px (P2) | |
| DECK-C1 | `/decks` no-match state | "Show locked decks" and "Clear filters" each shown twice | Keep each button once, in the empty card | duplicate buttons | |
| D4 | `/decks` banner, collection unreadable | "Ownership unavailable: your collection could not be read." | "Collection couldn't be read." | not seen at runtime | |
| D7 | `/decks` desktop toolbar hint | "Not available while ownership is unavailable" | **Remove** | redundant with the banner; not seen at runtime | |
| D8 | `/decks` Add deck sheet, phone | "Build it card by card" / "Paste or upload a deck list" | **Remove** | labels New deck / Import deck suffice | |
| D9 | Deck tile and `/decks/:id` header | "Legal in Standard as of Dec 1, 2026" | "Legal in Standard" | "as of" is provenance; not seen in test data | |
| D10 | `/decks` tile and Legality filter | "Not legal in Standard today" | "Not legal in Standard" | "today" is filler | |
| D12 | Deck tile free hint | "2 free copies can fill this" | "2 free copies" |  | |
| D13 | Deck tile count | "55 of 66 copies available" / "66 of 66 copies locked in" | "55 of 66 available" / "66 of 66 locked in" |  | |

## Deck detail

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| E2 | `/decks/:id` header, tournament decks | "1st, Riftbound Regional Championship: Europe" + "Nov 6, 2026 – Nov 8, 2026" + "Source" link | Keep the source title, **Remove** the dates line | date range is provenance | |
| E5 | `/decks/:id` header and Missing panel | "55 of 66 copies available" / "28 of 31 cards fully available" shown in both | Header only; Missing starts at its list | duplicate on one screen (P2 at 390) | |
| DECK-C3 | `/decks/:id` header counts line | "55 of 66 copies available" + chip "83%" + "28 of 31 cards fully available" | Keep the copies line and meter; drop the "83%" chip or the cards line | three figures on one line at 1440 | |
| E6 | `/decks/:id` read-only banner | "This deck was saved by a newer version of Rift Builder. You can view it, but not change it." | "Saved by a newer version. View only." once | shown twice; not seen at runtime | |
| E7 | `/decks/:id` banners | "Locked decks could not be read; counts ignore locks." / "Ownership unavailable: your collection could not be read." | "Locks unreadable." / "Collection unreadable." | not seen at runtime | |
| D6 | Decks, deck detail, editor notice | "The ban list couldn't load, so ban status is unknown." | "Ban list unavailable." | on 3 pages; not seen at runtime | |
| E8 | `/decks/:id` and `/history` not found | "This deck isn't in your decks" + "It may have been deleted on another device." + button "Back to Decks" under a "Decks" back link | Heading + one way back (back link or button) | also `/decks/<bad id>/edit` | |
| E8b | `/decks/:id` small states | "No cards in this zone" / "This deck has no cards." / "That card is no longer in this deck." / "This card is no longer in this deck." | "Empty" / **Remove** / "Card removed." (one string) | two near-identical lines | |
| E9 | `/decks/:id` copy buttons | "Couldn't copy. Select the list and copy it yourself." | "Couldn't copy." | other copy notices are short | |
| E10 | `/decks/:id` save notices | "Couldn't save the deck. Nothing was changed. Try again." / "This deck changed somewhere else. Your change was not saved; check the deck and try again." | "Couldn't save. Try again." / "Deck changed elsewhere. Not saved." | not seen at runtime | |
| E11 | Rename dialog, tournament decks | "Decks from Tournaments keep their source." | **Remove** | explanatory | |
| DECK-C15 | Rename dialog, Description field | "0 of 4,000 characters" | Show the counter only near the limit | shown even when empty | |
| E14 | Rule check dialog lines | "{card} is banned in Standard as of Dec 1, 2026 (Wave 2, effective Dec 1, 2026)." / "The Standard ban list before Nov 1, 2026 isn't known." / "6 problems found." / "{card} isn't legal in Standard on Dec 1, 2026: its sets (X) are no longer legal." | "{card} is banned." / "Ban list before Nov 1 unknown." / **Remove** the count / "{card}: sets no longer legal." | "as of" and wave names are provenance | |
| DECK-C11 | Rule check and editor Problems, "Not checked" lines | "There is no Legend with domain data, so the deck's domains can't be checked." / "Missing Signature data for 20 cards" (x3) / "Set status unknown for 31 cards" | "Domains not checked (no Legend data)." / "Signature cards not checked: 20" / "Set legality not checked: 31" | three identical lines (P2); developer words | |
| DECK-C10 | Rule check dialog | Status "Not fully checked" then heading "Not checked" | Drop the "Not checked" heading | repeats the status | |
| E15 | Deck stats dialog, deck with no energy or domain data | "Deck domains unknown: this deck has no known Legend." / "Average might: Not in the card data yet." / "Energy isn't in the card data yet." / "Domains aren't in the card data yet." / "Over 52 cards. Cards with no might count as 0." / "3 cards aren't in the card data and aren't counted." / "2 cards have no energy value and aren't in the bars." / "Stats need the card data, which isn't loaded." | One line "Stats need card data that isn't loaded yet." and hide empty charts; else "Over 52 cards." / "3 cards not counted." / "2 cards have no energy." | 4 notes in one dialog | |
| E16 | Deck stats, cards outside domains | "Outside this deck's domains" | "Off-domain" |  | |
| E17 | Deck stats headings | Table caption "Energy distribution by domain" | "By domain" | titles repeat the chart heading | |
| DECK-C13 | `/decks/:id` compact Deck stats card, phone | "Deck stats / 40 cards" + hatched unknown bar (115 px) | Hide the card when no stats can show |  | |
| K3 | Card panel, "This deck" block | "Owned for decks: 4 (1 more excluded from decks)" / "Locked by other decks: 1" / "Available to this deck: 3 (1 extra)" / "This deck needs: 3" / "Locked in by this deck: 3" | "Owned 4 (1 excluded)" / "Locked elsewhere 1" / "Available 3" / "Needs 3" | spec ledger wording | |
| K4 | Card panel, shortfall lines | "2 copies here are tagged X and aren't counted." / "1 free copy can go in" / "3 more in Binder (not used for decks)" / "1 more is in Jinx Aggro" / "In this deck: 2 of 3" | "2 tagged X, not counted" / "1 free copy" / "3 in Binder (not for decks)" / "1 in Jinx Aggro" |  | |
| K5 | Card panel, empty states | "No other deck uses this card." | **Remove** | hide empty sections | |
| DECK-C6 | Card panel and card sheet, "This deck" block | "In this deck: 1 of 1" (under "Legend, 1 of 1 available") | **Remove** | count is right above | |
| DECK-C7 | Card panel, "Your printings" | "Counts toward this deck" | **Remove** |  | |
| DECK-C8 | Card panel, "Card" block | "Card Type: Legend" (type already in the line above) | **Remove** | or the whole block when Domain is Unknown || reverted by RJ 2026-12-14 ("Revert the card details to what it was previously, where it had different rows for each and energy and power was split with \|"): labelled rows restored |
| DECK-C9 | Card sheet, phone | "2 more are in Generated Locked B" / "2 more are in Generated Locked A" plus the "4 owned but not available" list | Keep only the "owned but not available" list | same fact twice | |
| DECK-C5 | `/decks/:id` lock notice | "Can't lock. Missing 11 cards." | "Can't lock. Missing 11 copies." | 11 = copies; spec OWN-116 says "cards" | |
| D16 | Lock dialog and notices | "Its cards and copies stay as they are until you unlock it." / "{deck} is unlocked. You can change its cards and copies again." | "Cards and copies stay put until you unlock." / "{deck} unlocked." |  | |
| D17 | Removing locked cards notice | "Some of the cards you are removing are locked in your decks. Going on unlocks them:" | "Removing these unlocks your decks:" |  | |

## Deck history

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| E18 | `/decks/:id/history` header | Deck name 3 times: breadcrumb, back link, subtitle under "Version history" | **Remove** the subtitle | duplicate on one screen | |
| E19 | History row actions | "Restore this version" / "New deck from this version" | "Restore" / "New deck from this" (or "Copy as new deck") | long button labels | |
| DECK-C16 | History, version 1 label | "Before version history" | **Remove** | or "First version" | |
| E19b | History row and dialog texts | "Your deck's cards will match it." / "Oldest kept version" / "No card changes recorded." | **Remove** / "Oldest" / **Remove** | restore title already says it | |
| E20 | Restore notices | "Version 3 restored." / "New deck created from version 3." | "Restored." / "Deck created." |  | |

## Deck editor & import

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| I1 | `/decks/new` header under Save | "Add at least one card to save." | **Remove** | Save is disabled; page shifts 25 px | |
| I2 | Editor header after a change | "Unsaved changes" | "Unsaved" | phone already says "Unsaved" | |
| EDIT-C1 | Editor deck panel, every empty zone | "No cards yet" (6 times on a new deck) | **Remove** | zone chip "0 / 40" says it | |
| EDIT-C2 | `/decks/new` empty-state card, phone | "Start with a Legend or any card." | **Remove** | 258 px tall, third empty message | |
| I3 | Editor leave and lock dialogs | "Discard your changes to New deck?" / "This deck changed in another tab. Overwrite or reload?" / "Can't edit cards. This deck is locked." / "Card search needs the card data, which isn't loaded." | "Discard changes?" / "Deck changed in another tab. Overwrite or reload?" / "Deck is locked." / "Card data not loaded." |  | |
| I4 | Editor legality line, rules not loaded | "The rules could not be checked: the card data or the rules data is not loaded." | "Rules couldn't be checked." | not seen at runtime | |
| I5 | Edit-source and restore dialogs | "Your deck's cards will match it." | **Remove** | dialog title says it | |
| EDIT-C8 | Editor Problems and import "Rules not met" | "A deck needs exactly 1 Legend; this deck has 0." / "The main deck must have exactly 40 cards including the Chosen Champion; it has 1 (-39)." / "The rune deck must have exactly 12 runes; it has 0." / "A deck needs exactly 3 battlefields; this deck has 0." | "Legend: 0 of 1" / "Main Deck: 1 of 40" / "Runes: 0 of 12" / "Battlefields: 0 of 3" | fixed by SPEC-002: needs spec change | |
| EDIT-C10 | Editor result tile | "Own 6" + chip "0 in deck"; added card shows ×1 badge + "In deck" ribbon + "1 in deck" chip | Hide the chip at 0; consider dropping it | badge and ribbon already say it | |
| EDIT-C11 | `/decks/:id/edit` top | Deck name 3 times: breadcrumb "Edit {name}", back link, h1 | Breadcrumb last crumb "Edit"; or back link "Deck" | duplicate on one screen | |
| EDIT-C12 | Save snackbar, editor and import | "Deck saved. 8 copies moved in from Card Inbox." + View deck + Undo | "Deck saved." + Undo | COPY-035 wording: needs spec change | |
| I11 | Card details, result not in deck | "Not in this deck yet." (under "In this deck") | **Remove** | obvious | |
| I6 | Import dialog lede | "Paste a deck list, or upload a file. Section labels like "Main Deck:" are kept." | "Paste a deck list or upload a file." | 2 lines at 390 | |
| EDIT-C3 | Import "Card list" hint | "One card per line with its number: "3x Lightning Rush", "Lightning Rush x3". A set code is optional: "3 Lightning Rush VEN 156/166"." | **Remove** (or "One card per line: 3x Card name") | placeholder shows the format | |
| EDIT-C4 | Import Upload file hint | "CSV, Excel (.xlsx) or text. Rows use the same rule." | "CSV, .xlsx or text." |  | |
| EDIT-C5 | Import format line after paste | "Read as Section list: found section label Main Deck on line 1." | "Read as Section list." | reason can sit in the Change menu | |
| EDIT-C6 | Import, Continue with empty box | "Add at least one line with a number and a card name first." | "Add a card line first." |  | |
| I10 | Import live summary, line error | "Line 4: Start the line with a number, like "1 Card name" or "1x Card name". Ashen Hauler 21" | "Line 4: needs a number. Ashen Hauler 21" | repeats the card-list hint | |
| I10b | Import parse errors | "Card group 2 of this deck code is from a set the app doesn't know yet (set number 5), so it is left out." / "Older .xls files aren't supported. Save it as .xlsx or .csv and try again." / "Some of this looks like a deck code, but not all of it, so it was read as plain text." | "Group 2 skipped: unknown set." / "Use .xlsx or .csv." / "Read as plain text." | errors needed; wording long | |
| I7 | Import review step | "Remove a line here, or go Back and fix it in the list." / "This list has no Legend. Pick one, or leave it empty." / "Pick the deck's Chosen Champion. The other Champion cards go in the Main Deck." / "1 line is left out of the deck: line 5 (4 Totally Fake Card). It will be listed on the deck's page." / "These lines had no section label, so they were placed by card type or by your answers. Change any that are wrong." | "Remove the line, or go Back." / "No Legend. Pick one." / "Pick the Chosen Champion." / "1 line left out: line 5 (Totally Fake Card)." / "Placed by card type. Change if wrong." | review is 1.9 screens tall | |
| I7b | Import review, Source and Link hints | "Where the list comes from, e.g. a player or a site." / "An http or https address. It opens only when you click it." | **Remove** | fields are labelled (optional) | |
| EDIT-C7 | Import review, Rule check block | Verdict + "1 unresolved card not checked" + "Rules not met" (5 bullets) + "Not checked" (3 bullets), always open | Verdict and a closed "Problems" toggle, as the editor does | ~350 px at 1440, ~500 at 390 | |
| I8 | Import notices | "{code} is {card}, so that card was used." / "{code} isn't in the card data, so the closest printing was used." / "This list has no Sideboard section, so all cards are in the Main Deck. Move sideboard cards if needed." / "This link isn't an http or https address, so it is kept as text." | "Used {card}." / "Used closest printing." / "No Sideboard section; all cards in Main Deck." / "Link kept as text." |  | |
| I9 | Import save errors | "Card data couldn't load, so the cards can't be matched yet. Try again in a moment." / "You already have 100 decks, the most you can keep. Delete a deck to save this one." / "Couldn't save: this device's storage is full. Nothing was saved." / "Sign in again to save this deck. Nothing was saved." | "Card data didn't load. Try again." / "100-deck limit reached. Delete one to save." / "Storage full. Nothing saved." / "Sign in again. Nothing saved." | not seen at runtime | |

## Wishlist

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| W1 | `/wishlist` empty state | "Your wishlist is empty" + "Add cards you're looking for, or add a deck's missing cards from the deck page." | Heading + "Add cards or a deck's missing cards." |  | |
| W2 | `/wishlist` sidebar, nothing selected | "Select a card to see its details." | **Remove** | also shows beside no-match: two empty messages | |
| W3 | `/wishlist` no-match state | "No wishlist cards match “zzzz”." / "No wishlist cards match these filters." | "No matches." | Clear search says the rest | |
| WISH-C1 | `/wishlist` no-match, title row | Count "0 cards" + chip "0 copies wanted" | Hide the count line at 0 | repeats the message | |
| WISH-C2 | Add cards dialog, no match | "Showing 0 of 1,667 cards" above "No cards match “zzzz”." | Hide the count line at 0 |  | |
| W4 | Wishlist details, Printing | Hint "Any printing counts." (under select "Any printing") | **Remove** | select already says it | |
| WISH-C3 | Wishlist details, Want section | Heading "Want" above stepper value "Want 2" | Stepper value "2", or drop the heading |  | |
| W5 | Wishlist details, stepper at 99 | "You can want up to 99 copies." | "Max 99." |  | |
| W6 | Wishlist details, Needed for | "None of your decks need this card right now." | **Remove** | hide the empty section | |
| W7 | Wishlist notices | "Removed Ashen Charge 381 from your wishlist." / "Added 11 copies of 3 cards to your wishlist." / "Your wishlist already has every missing card from Generated Open." / "Your wishlist is full (2,000 cards)." / "Your wishlist couldn't be read, so cards can't be added right now." / "Undid part of it: some cards had changed since." / "5 cards left your wishlist: you have them now." | "Removed Ashen Charge 381." / "Added 11 copies of 3 cards." (Decks page: "Added 3 cards.") / "Already on your wishlist." / "Wishlist full (2,000)." / "Wishlist unreadable." / "Partly undone." / "5 cards removed: you have them now." | "to your wishlist" on a wishlist screen | |
| W9 | Wishlist banner and disabled Add cards | "Card data couldn't load. Your wishlist is safe. Names and images will show once it loads." / "Card data couldn't load, so cards can't be added right now." | "Card data couldn't load. Your wishlist is safe." / "Card data didn't load." | not seen at runtime | |

## Friends

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| F3 | `/friends` empty list | "No friends yet. Send a request with their exact username." | "No friends yet." | Add friend button is on the page | |
| FRND-C1 | `/friends/trades` header | "Your username: SweepAka7lr" + Copy | Show it on the Friends tab only | shown on both tabs | |
| FRND-C2 | `/friends`, no requests | h1 "Friends", tab "Friends", h2 "Friends" stacked | Drop the h2 when Requests is empty |  | |
| FRND-C3 | `/friends` with a waiting trade, phone | Banner "{f} sent you a trade." + View trades, plus tab badge, row chip "Trade waiting for you", account badge | Hide the banner on `/friends/*` | four signals for one trade | |
| F5 | Remove friend dialog | "You won't see each other's collections, decks or wishlists any more." | "You'll stop seeing each other's collections, decks and wishlists." |  | |
| F6 | Add friend and row-action errors | "No one has that username. Check the spelling." / "Couldn't send the request. Check your connection and try again." / "{name} had already sent you a request. You're now friends." / "You have 5 requests waiting. Cancel one to send another." | "No one has that username." / "Couldn't send the request. Try again." / "{name} already asked: you're friends." / "5 requests waiting. Cancel one first." | "Check your connection" variants x5 | |
| F7 | Friend pages header | "Friend" + "Read-only" + "As of 7:58 PM" + Refresh | "Read-only" chip + Refresh only | "As of" time is provenance | |
| F9 | Friend collection count | "SweepBka7lr has 375 copies of 50 cards" | "375 copies of 50 cards" | name is in the title | |
| F10 | Friend card dialog | "SweepBka7lr owns 9 across all printings" / "Where SweepBka7lr's copies are" / "Ask SweepBka7lr for this card" / "{name}'s copies are all in locked decks." | "9 across all printings" / "Where they are" / "Ask for this card" / "All in locked decks." | name 3 times in one dialog | |
| F8 | Friend space, stranger or removed friend | "You're no longer friends with this player." + "You can't see this player's cards anymore." | Heading only: "You're not friends with {name}." | shown to strangers too (P2) | |
| F8b | Friend states | "Couldn't load {name}'s collection. Check your connection and try again." / "You're offline. {name}'s cards will load when you're back online." / "{name} hasn't shared any cards yet." / "This deck isn't shared any more" + "{name} may have deleted or hidden it." | "Couldn't load {name}." / "Offline." / "Nothing shared yet." / "No longer shared." | message repeats heading; mostly not seen | |
| F12 | Friend wishlist | "{name}'s wishlist is empty." / "{name} wants 2" / "Trade: offer {card} to {name}" | "Empty." / "Wants 2" / "Offer {card}" |  | |
| FRND-C5 | Friend wishlist row, unresolved card | "Card no longer in the card data" (twice per row) | Show it once | seen at 390 | |
| FRND-C6 | Friend deck, Add to my decks notice | "Added to your decks. 42 copies moved in from Card Inbox and Generated Binder." | "Added to your decks. 42 copies moved in." | narrates where copies came from | |
| FRND-C7 | Friend deck detail, back links | "Friends" and "SweepBka7lr's decks" under the breadcrumb | Keep "{f}'s decks" only | three ways back in 200 px | |
| FRND-C8 | Friend decks tiles | "Locked" chip + "66 of 66 copies locked in" + "100%" ring + "Not fully checked" | Same fix as Decks tiles (D13, D9) | duplicate of D13 | |

## Trades

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| T1 | `/friends/trades/new` lede | "You hand the cards over in person. Nothing changes until SweepBka7lr accepts." | **Remove** | review dialog repeats it | |
| T2 | `/counter` lede | "Change what you send or what you get, then send it back to SweepBka7lr." | **Remove** | obvious | |
| T3 | Trade review dialog footer | "Nothing changes until SweepBka7lr accepts. When they do, both collections update and your new cards go to your Card Inbox." | "Nothing changes until SweepBka7lr accepts." | says "new cards" on a gift (P3) | |
| T4 | Trade editor empty columns | "No cards yet. Add the cards you send." / "No cards yet. Add the cards SweepAka7lr sends you." | "No cards yet." | right under the Add button | |
| FRND-C9 | Trade editor, gift ticked | Checkbox "SweepBka7lr sends nothing (a gift)" + box "SweepBka7lr sends nothing. This is a gift." + chip "Gift" | **Remove** the box sentence (keep "Nothing") | three signals | |
| T5 | Trade editor, other box disabled | "A trade needs cards on at least one side." | **Remove** | Review shows "Add a card to send, or tick 'I send nothing'." | |
| T6 | Trade editor line at max | "That's all SweepAka7lr can send." / "That's all you can send." | **Remove** | + is already disabled | |
| T13 | Trade editor and detail, availability lines | "3 of 3 can be sent" + "From Card Inbox" / "SweepBka7lr can send 3" / "3 available" / "All 3 are in locked decks." | "3 available" everywhere (add "n in locked decks" only when locked) | three wordings for one fact | |
| FRND-C10 | Trade picker tiles, friend side | "SweepBka7lr can send 3"; locked tile: overlay "All in SweepBka7lr's locked decks." + "can send 0" + chip "1 in locked decks" | "Can send 3"; locked tile: overlay "Locked" + chip only |  | |
| FRND-C11 | Trade picker tile after Add | "×2" badge + "3 of 3 can be sent" + "On trade: 2" | "×2" badge + "3 available" |  | |
| T7 | `/friends/trades/new` with no friend | Title "Trade with this player" + lede + "Pick a friend to trade with" + "Open a friend in your list and press Trade." | Heading + Friends button only | guard block should stand alone (P2) | |
| T8 | `/counter` on a closed trade | "This trade can't be countered" + "Only the person it's waiting for can counter it, while it's open." | Heading + View only | counter lede also shows above it | |
| T9 | `/friends/trades` empty | "No trades yet" + "Start one from a friend in your list, or from a card on their wishlist." | Heading only |  | |
| T10 | Trade detail, one-sided and done lines | "You're asking {f} for these cards and sending nothing back." / "You're giving these cards to {f}. You get nothing back." / "A gift: 2 cards arrive in your Card Inbox and nothing leaves your collection." / "Trade done. 3 cards are in your Card Inbox." | "Sending nothing back." / "A gift: nothing back." / "Gift: 2 cards go to your Card Inbox." / "Done. 3 cards in your Card Inbox." | repeats the One-sided chip | |
| FRND-C12 | Review dialog, one-sided trade | "You get (0)" + "You get nothing. This is a gift." (request: "You give (0)" + "You give nothing.") | Drop the empty section and its sentence; keep the One-sided line |  | |
| FRND-C13 | Trade detail, one-sided | "One-sided" tag in header, chip in the bar, tag in History | Header tag and sentence only | three labels | |
| FRND-C14 | Trades list row, request trade | "One-sided" chip + "One-sided" tag (gifts: "Gift" + "One-sided") | One chip ("One-sided" or "Gift") | link name reads "One-sided One-sided" (P2) | |
| FRND-C15 | Trade History chips | "Declined by SweepBka7lr" / "Cancelled by SweepBka7lr" | "Declined" / "Cancelled" | bold name sits beside it | |
| FRND-C16 | Accepted trade, Sending column | "Taken from: Card Inbox 3" | "From Card Inbox (3)" |  | |
| T11 | Decline and cancel confirms | "The trade ends. SweepAka7lr can send a new one, or you can counter instead." | "The trade ends." |  | |
| T12 | Trade errors | "You're offline. Connect to the internet to trade." / "Your latest changes haven't synced yet, so nothing was sent. Try again in a moment." / "Couldn't reach Rift Builder, so nothing changed. Try again." / "This trade changed while you had it open. Here's the latest version." / "Only {friend} can cancel this trade. You can decline it instead." / "This counter-offer is the same as the trade. Accept it instead, or change a card." | "Offline." / "Changes not synced. Try again." / "Couldn't reach the server. Try again." / "Trade updated." / "Only {friend} can cancel. Decline instead." / "Same as the trade. Accept or change a card." | not seen at runtime | |
| T15 | `/friends/trades/:id` not found | Breadcrumb "Trades › Trades", back link "Trades", h1 "Trades", "Trade not found", "It may have been cancelled.", button "Back to Trades" | "Trade not found" + Back to Trades; drop the h1 and the message | four "Trades" labels | |

## Notices & errors

| ID | Where | Current text | Proposed | Note | Keep? |
|---|---|---|---|---|---|
| S16a | Sync notices, session | "Sign-in didn't complete. Your data on this device is unchanged." / "You've been signed out. Sign in again to sync." / "Some data on this device could not be read, so it isn't being synced." / "Couldn't sync. Your changes are saved on this device. Try again." | "Sign-in didn't finish." / "Signed out. Sign in to sync." / "Some data couldn't be read." / "Couldn't sync. Try again." | not seen at runtime | |
| S16b | Account deletion notices | "This account was deleted. Its data has been removed from this device." / "This account is being deleted, so you've been signed out and its data was removed from this device." / "To delete your account, sign out, sign in again, then choose Delete account and data within 5 minutes." | "Account deleted." (merge the first two) / "To finish, sign out, sign in again, then Delete account within 5 minutes." | "Your account and its data were deleted." is short: keep | |
| S16c | Sync clock warning | "Your device clock is off by about 12 minutes. If you edit on several devices, the wrong change may win." | "Your clock is 12 minutes off, which can cause sync conflicts." |  | |
| S17 | Sync notice, newer schema | "Update Rift Builder to change this: your account data was saved by a newer version. Reload the page." | "Saved by a newer version. Reload." |  | |
| S20 | Loading skeletons | "Loading card data…" / "Loading the trade…" | "Loading…" | "Loading your wishlist…" kept by Wishlist area | |
| S23 | Notices after moves | "{n} copies moved in from A and 2 other places." / "{n} copies went back to Card Inbox." | "{n} moved in." / "{n} back to Card Inbox." | provenance already visible | |

## Dropped
Not in the tables above because the area notes found them screen-reader-only, unreachable, or duplicates:
- H9 (Home example panel alt texts), K6 ("opens in a new tab"), W8 (Add cards dialog live status), DECK-C4 (lock button hidden description): screen-reader only. DECK-C4's wrong "3 cards short" number is a P2 finding, see [[Sweep 2026-12-13]].
- H14 ("Nothing to show yet." on /changelog): not reachable, there are 5 entries.
- SHELL-C8, COLL-C10, DECK-C2, FRND-C4, wishlist row 14: the same sign-in panel line as S4, merged into S4 (per-page wording is in S4's Proposed).
- E4, F13, D16 first half, W10, C9, C14, C15, C29, C31, D5, D11, D14, D15, D18, E3, E12, E13, F1, F2, F4, F11, T14, S1, S2, S8, S18, S19, S22, K5 empty-state variant: audit "Keep" or area note "fine as is".
