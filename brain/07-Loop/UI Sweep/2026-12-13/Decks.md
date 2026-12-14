---
tags: [loop, ui-sweep]
area: decks
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: Decks

## Covered
- `/decks`, `/decks/:id`, `/decks/:id/history` at 1440×900 and 390×844, light theme; dark theme at 1440 and 390 (list, no-match, detail); reduced motion at 390 (Filters sheet, Add deck sheet: no animations run).
- Accounts: A (3 decks: 1 partly available, 2 locked), C in an isolated tab (empty state, not-found), signed out in an isolated tab (gates). A was never signed out.
- About 45 elements, about 75 scenarios: list header, count line, Add deck menu and phone sheet, ownership chips (keyboard arrows), Lock select, Filters menu and phone sheet, active-filter chips, locked hint, no-match and empty states, tiles; deck header, lock toggle (incomplete), More menu, Rename (empty-name error, Cancel), Delete confirm (Escape, focus return), Rule check (expand, Escape), Deck stats dialog, Card panel and Missing tab, Copy missing list, Add to wishlist + Undo, phone Missing disclosure, phone card sheet (Escape, focus return); history list, phone version sheet; not-found on detail and history.
- Console: no errors or warnings on any route.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | spec-drift | /decks/:id · both | Lock toggle hidden description | Open an incomplete deck (Generated Open); read the lock button's `aria-describedby` (`lock-reason-1`), then press the lock | No "cards short" wording; the visible reason line was removed and the notice says "Can't lock. Missing <x> cards." with x = missing copies (OWN-116, spec v0.16/v0.17) | Screen readers hear "Lock in needs every card available: 3 cards short" (3 = card names short), while the notice says "Can't lock. Missing 11 cards." (11 = copies) and the Missing panel says "11 copies". So the same deck gets three different numbers and units | decks-detail-1440-lock-click.jpg |
| 2 | P2 | ux | /decks/:id · both | Rule check dialog, Not checked list | Open Rule check on Generated Open | Each line names a distinct problem the user can act on (UX judgement, OWN-117) | Three lines read the same, "Missing Signature data for 1 card", "...for 20 cards", "...for 25 cards", each with its own "Show cards". Nothing tells them apart. "Set status unknown" and "Signature data" are developer words | decks-detail-1440-rulecheck.jpg |
| 3 | P2 | layout | /decks · both | Locked hint row | On /decks press ArrowRight from "All" to "Ready to build" (or load ?own=ready) | The chip you are operating stays where it is (UX judgement, H-733 S5) | "Locked decks are under Locked. Show locked decks" appears above the toolbar and pushes the search and chips down 48 px while the keyboard user is in the radiogroup | decks-list-1440-ready-hint.jpg |
| 4 | P2 | layout | /decks/:id/history · 390 | Version sheet meta line | Tap View on Version 1 | The meta row lines up with the 16 px content inset (Design Direction spacing) | The "Dec 13, 2026, 07:00 PM · Before version history · Current" row (`.sub.fact-row`) starts at x=0 and touches the screen edge, while the title sits at x=16 | decks-history-390-view-dialog.jpg |
| 5 | P2 | ux | /decks/:id · 390 | Header counts vs Missing disclosure | Open the deck at 390, then tap Missing › Show | Each count is shown once per screen (UX judgement; audit E5) | "55 of 66 copies available / 28 of 31 cards fully available" shows in the header and again as the first two lines of the open Missing section, about 300 px apart on the same screen | decks-detail-390-missing-open.jpg |
| 6 | P3 | a11y | /decks · both | Deck tile headings | Run the probe | No heading-level skip (WCAG 1.3.1 best practice) | h1 "Decks" is followed by h3 tile names with no h2 (list "Your decks" has no heading) | decks-list-1440-default.jpg |
| 7 | P3 | strings | /decks/:id/history · both | View button accessible name | Inspect "View" | aria "View version <N>" (Coverage, DECK-131) | "View Version 1" (capital V), unlike its neighbour "New deck from version 1" | decks-history-390-default.jpg |
| 8 | P3 | a11y | /decks/:id · both | Rule check "Show cards" buttons | Inspect the five disclosure buttons | Each button is distinguishable out of context | All five are named "Show cards" / "Hide cards" with no reference to their line | decks-detail-1440-rulecheck-expanded.jpg |
| 9 | P3 | layout | /decks/:id · 1440 | Sticky section bar | Scroll the deck down 500 px with the Legend tile selected | The sticky bar covers what scrolls under it | A 3 px teal sliver of the selected tile's outline shows at the bar's left edge (x≈268) above "Legend" | decks-detail-1440-scrolled.jpg |
| 10 | P3 | layout | /decks/:id · 1440 | Missing tab actions | Open the Missing tab in the 320 px side panel | Actions sit in one tidy row or column | "Copy missing list" split button and "Add to wishlist" wrap into two right-aligned rows of different widths, leaving an empty block on the left | decks-detail-1440-missing-tab.jpg |
| 11 | P3 | style | /decks/:id · 390 signed out | Back link on the sign-in gate | Open /decks/:id signed out | Same back link as signed in (icon arrow, no underline; OWN-119 (b)) | Text arrow "← Decks", underlined, a different look from the signed-in back link | decks-detail-390-signedout.jpg |
| 12 | P3 | layout | /decks/:id · 1440 | Delete confirmation | More › Delete | Body text has the same breathing room as other dialogs | "Its 55 copies go back to Card Inbox." sits directly on the divider line with almost no gap | decks-detail-1440-after-delete-click.jpg |
| 13 | P3 | ux | /decks/:id · both | "Rename deck" dialog title | More › Rename | Title describes the dialog | The dialog edits name, description, source and source link; "Rename deck" undersells it (a "Deck details" title would fit) | decks-detail-1440-rename-empty.jpg |

## Copy
Measured in the running app at 97fa560. At 390 the /decks lede takes 2 lines (42 px plus 4 px margin) above the count line.

| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| D1 | /decks lede, every state incl. empty, no-match and signed out; 1 line at 1440, 2 lines (46 px) at 390 | "Decks you want to build. Cards you own are shown in full color." | Remove (RJ) | D1 (confirmed) |
| D2 | /decks empty state (account C), both sizes; stacked under the lede, so 2 explanations | "No decks yet" + "Import a deck list to see which of its cards you own." | Heading "No decks yet" + buttons only | D2 (confirmed) |
| D3 | /decks locked hint above the toolbar, own=Ready to build with locked decks hidden, both sizes | "Locked decks are under Locked." + "Show locked decks" | Remove the hint row: the no-match state already has "Show locked decks" (see DECK-C1); this also fixes finding 3 | D3 (confirmed; stronger: duplicate) |
| DECK-C1 | /decks no-match state, both sizes | "Show locked decks" twice (hint row + empty card) and "Clear filters" twice (chip row + empty card) | Keep each button once: in the empty card only | new |
| D8 | /decks Add deck sheet, 390 | "Build it card by card" / "Paste or upload a deck list" | Remove both hints | D8 (confirmed) |
| D10 | /decks Filters (menu at 1440, sheet at 390), Legality option | "Not legal in Standard today" | "Not legal in Standard" | D10 (confirmed; also in the filter, not just tiles) |
| D13 | /decks tile, both sizes | "55 of 66 copies available" / "66 of 66 copies locked in" | "55 of 66 available" / "66 of 66 locked in" | D13 (confirmed) |
| E1 | /decks/:id signed out, 390 | H1 "Deck detail" + "Which cards you own and which you're missing." | Remove the subheader | E1 (confirmed) |
| DECK-C2 | /decks and /decks/:id sign-in panel, signed out, both sizes | "Sign in or create an account to start keeping track of your collections and decks" (no period) | "Sign in to track your cards and decks." | new (shared panel; same on Collection) |
| E5 | /decks/:id header + Missing (tab at 1440, disclosure at 390) | "55 of 66 copies available" / "28 of 31 cards fully available" shown twice | Header only; Missing starts at its list | E5 (confirmed; finding 5) |
| DECK-C3 | /decks/:id header copies line, both sizes | "55 of 66 copies available" + chip "83%" + "28 of 31 cards fully available" (3 figures on one line at 1440) | Keep "55 of 66 copies available" + meter; drop the "83%" chip (the meter shows it) or the cards line | new |
| DECK-C4 | /decks/:id lock toggle, hidden description, both sizes | "Lock in needs every card available: 3 cards short" | Remove (the press notice explains it); see finding 1 | new |
| DECK-C5 | /decks/:id lock notice, both sizes | "Can't lock. Missing 11 cards." (11 = copies) | "Can't lock. Missing 11 copies." to match the Missing panel | new (OWN-116 fixes "cards": RJ to decide) |
| E8 | /decks/:id and /history not found, 390 | "This deck isn't in your decks" + "It may have been deleted on another device." + button "Back to Decks" under a "Decks" back link | Heading + one way back (drop the sentence; keep the back link or the button, not both) | E8 (confirmed; adds duplicate nav) |
| DECK-C6 | /decks/:id Card panel (1440) and card sheet (390), "This deck" block | "Legend, 1 of 1 available" then "This deck / In this deck: 1 of 1" | Drop "In this deck: 1 of 1" (the count is right above); keep the printing line "1 × GNA-037" | new |
| DECK-C7 | /decks/:id Card panel/sheet, "Your printings" | "Counts toward this deck" | Remove | new |
| DECK-C8 | /decks/:id Card panel/sheet, "Card" block | "Card Type: Legend" (type already shown in the line above, "Legend, 1 of 1 available") | Remove the Card Type line, or the whole "Card" block when Domain is Unknown | new |
| DECK-C9 | /decks/:id card sheet, 390 (Cinder Recruit 13) | "2 more are in Generated Locked B" / "2 more are in Generated Locked A" and further down "4 owned but not available: Generated Locked B Holds 2 / Generated Locked A Holds 2" | Keep only the "owned but not available" list | new (duplicate on one sheet) |
| DECK-C10 | /decks/:id Rule check dialog, both sizes | Status "Not fully checked" then heading "Not checked" | Drop the "Not checked" heading | new |
| E14 / DECK-C11 | /decks/:id Rule check lines | "There is no Legend with domain data, so the deck's domains can't be checked." / "Missing Signature data for 20 cards" (x3) / "Set status unknown for 31 cards" | "Domains not checked (no Legend data)." / one line per rule, named for what was not checked: "Signature cards not checked: 20" / "Set legality not checked: 31" | E14 (extends: runtime lines) |
| E15 / DECK-C12 | /decks/:id Deck stats dialog (wide at 1440, sheet at 390), deck with no energy/domain data | "Deck domains unknown: this deck has no known Legend." + "Average might: Not in the card data yet." + "Energy isn't in the card data yet." + "Domains aren't in the card data yet." + "Unknown domain 40 cards 100%" | One line "Stats need card data that isn't loaded yet." and hide the empty charts; or keep the bar and drop the 3 footnotes | E15 (confirmed; 4 notes on one dialog) |
| DECK-C13 | /decks/:id compact Deck stats card, 390 | "Deck stats / 40 cards" + hatched unknown bar (about 115 px tall) | Hide the compact card when no stats can be shown | new |
| DECK-C14 | /decks/:id Missing, Add to wishlist notice | "Added 11 copies of 3 cards to your wishlist." | "Added 3 cards to your wishlist." | new (WISH-051 string: RJ to decide) |
| DECK-C15 | /decks/:id Rename dialog, Description field | "0 of 4,000 characters" (always shown, even when empty) | Show the counter only near the limit | new |
| E18 | /decks/:id/history, both sizes | Deck name 3 times: breadcrumb "Version history: Generated Open", back link "Generated Open", lede "Generated Open" | Remove the lede | E18 (confirmed; 3 times, not 2) |
| DECK-C16 | /decks/:id/history version 1 label, list and sheet | "Before version history" | Remove (or "First version") | new |
| E19 | /decks/:id/history action, both sizes | "New deck from this version" | "New deck from this" or "Copy as new deck" | E19 (confirmed) |
| D9 / E4 | — | "Legal in Standard as of Dec 1, 2026" | Not seen: all of A's decks show "Not fully checked" (test data has no legality data) | D9/E4 (not confirmed in app) |
| E6, E7, D4, D6, D7 | — | read-only, collection/locks unreadable, ban list, "Not available while ownership is unavailable" | Not seen at runtime (needs fault states) | not confirmed |

## Inventory additions
- /decks/:id · lock toggle hidden description (`aria-describedby` "Lock in needs every card available: n cards short") · incomplete deck, screen reader
- /decks/:id · Card panel / card sheet blocks "This deck" ("In this deck: x of y", "n more are in <deck>"), "Your printings" ("Counts toward this deck", printing links), "<n> owned but not available" (locked-deck links "Holds n"), "Card" (Card Type, Domain) · owned, locked elsewhere
- /decks/:id · Rename dialog also edits Source (placeholder "Where the list is from") and Source link ("https://") · validation, long text
- /decks/:id · Deck stats dialog "Show as table" toggle · with and without energy data
- /decks/:id · More menu item is "Hide from friends" / "Show to friends" (FRND-041), not "Hide/Show deck"
- /decks/:id/history · version sheet (390) meta row date · label · Current chip · alignment
- /decks · Delete confirm is `alertdialog` (initial focus Cancel, focus back to More actions)

## Could not test
- Legal / not legal decks, ban flags, tournament decks, Edited chip, Source link, description Show more: A's test decks are all imported and "Not fully checked".
- Restore and the history side panel's restore controls: each deck has one version (Current).
- Read-only (newer version), collection/locks unreadable, ban list and card-data failure banners: need fault injection; not run (kept proportionate).
- Many decks (200) and long deck names: A has 3 decks.
- New deck from this version, Duplicate, Delete confirm: not confirmed, to keep A's decks unchanged.

## Good
- Escape closes every dialog and sheet tried and returns focus to the opener (Add deck sheet → FAB, card sheet → tile, Rule check, Delete → More actions).
- Ownership chips are a true radiogroup: one Tab stop, arrows select, URL updates (`?own=ready`).
- The phone Filters sheet live-updates its counts and "Show n decks" button.
- Add to wishlist gives an immediate notice with Undo; Copy missing list confirms with "Missing list copied".
- No horizontal overflow, no console errors, reduced motion stops the sheet animations.
