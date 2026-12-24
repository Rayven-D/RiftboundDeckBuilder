---
archived: true
archived_on: 2026-12-24
reason: older UI sweep
tags: [loop, ui-sweep]
area: wishlist
date: 2026-12-09
commit: 758debd
---
# UI Sweep 2026-12-09 (run 2): Wishlist

## Covered
- Routes: `/wishlist` (signed-out gate incl. deep link `?q=ashen&sort=name`, empty (A at start, C), ready, text-only no match, Type filter + chips, every sort, `?sort=bogus`, `?q=`, `?cat=`), the Add cards dialog (desktop) and phone sheet, the card details sidebar (desktop) and bottom sheet (phone), Deck detail "Add to wishlist" (`/decks/…0003`: Missing tab at 1440, Missing disclosure "Show" at 390).
- Viewports and themes: 1440×900 light and dark; 390×844 light and dark; reduced motion at 390 (Add cards sheet and details sheet open / close: no running animations). Touch at 390 via CDP (`hover: none`, coarse pointer, touch events) for the WISH-025 tap-to-reveal overlay. Offline Add 1 at 1440.
- Accounts: A (wishlist filled from empty to 13 entries via the Add cards overlay and Deck detail), C (empty state; added and removed one card, left empty), signed out.
- About 50 elements, about 130 scenarios (default, hover, keyboard Tab / Enter / Space, `[` `]`, Escape, backdrop, Close, Back, Add 1 / Remove 1 down to 0, ×N badge, polite status strings, 99 cap in sidebar and dialog, Remove + Undo, printing change + merge, offline add then sync, Deck detail add / Undo / second press, info notice carried to the page, no match, filters, sorts, signed out).

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | layout | /wishlist Add cards · 1440 | Dialog surface | Open Add cards | No sideways scroll inside the dialog (UX judgement) | Still there: the surface scrolls sideways (`scrollWidth` 1022 vs `clientWidth` 1014); a horizontal scrollbar shows along the bottom edge at all times, light and dark. The phone sheet is fine (380 = 380) | wishlist-add-dialog-1440-default.jpg, wishlist-add-dialog-1440-dark.jpg |
| 2 | P2 | ux | /wishlist Add cards · 1440 | Dialog height while typing | Open Add cards, type "zzzz" | The search field stays where the user is typing (UX judgement) | Still there: the dialog shrinks from 810 to 534 px and re-centres, so the search field jumps from y 133 to y 271 while typing | wishlist-add-dialog-1440-nomatch-text.jpg |
| 3 | P2 | a11y | /wishlist · 1440 and 390; Add cards; Deck detail | Focus after an action removes the focused control | (a) Sidebar stepper Remove at Want 1 (1440); (b) Undo in the "Removed …" notice (1440 and 390) and in Deck detail's "Added …" notice; (c) sidebar ✕ Clear selection by keyboard; (d) Add cards: type "zzzz", press the empty-state Clear search; (e) phone sheet: Remove the last entry | Focus lands on a sensible next control so a keyboard user keeps their place (WCAG 2.4.3; Coverage "focus after Remove / Undo / Clear") | `document.activeElement` is `<body>` in all of them; in (d) focus leaves the modal dialog. Fixed since the last run: the Printing merge (focus stays on the select, selection kept), and phone Remove with entries left (focus moves to the next tile) | wishlist-remove-1440-notice.jpg, wishlist-add-dialog-1440-nomatch-text.jpg |
| 4 | P2 | ux | /wishlist · 1440 | No-match state for a text-only search | Load `/wishlist?q=zzzz` (no filters), press Clear all | A way out of the empty result (UX judgement; WISH-081 and SEARCH-050 say "No wishlist cards match these filters." + Clear all that keeps the text) | Still there: the message talks about filters the user never set, and Clear all does nothing (text stays "zzzz", count "0 cards · 0 copies wanted"). The Add cards dialog handles the same case with "No cards match “zzzz”." + Clear search. Spec says X; users will likely press Clear all and see nothing happen (spec-gap for the text-only case) | wishlist-nomatch-1440-text.jpg, wishlist-nomatch-390.jpg |
| 5 | P2 | ux | /wishlist · 1440 | "Needed for" chip on tiles | Add a deck's missing cards, look at the tiles | The chip names the deck, with an ellipsis for long names (WISH-060) | Still there: at 1440 the 112 px tiles cut the chip to "Needed for …", so no part of the deck name ("Generated Open") is visible. The name is only in a `title` tooltip on a non-focusable element. Phones read "Needed for Generated…" | wishlist-tile-1440-needed-chip.jpg, wishlist-ready-1440-default.jpg |
| 6 | P2 | style | /wishlist empty state (code read) | Empty-state Add cards while card data is unavailable | Not reproducible this run (C's card data loads); read `wishlist-page.scss` | A disabled-with-reason button looks disabled (WISH-022; checks.md) | Probably still there: the `[aria-disabled='true']` style (opacity .6, not-allowed) is only on `.add-cards` (title row); the empty-state button is a plain `.button` with the same `aria-disabled` binding and no disabled style | wishlist-empty-390-accountC.jpg |
| 7 | P2 | a11y | /wishlist · 390 | Phone targets | Probe at 390 | Targets at least 44 px (WISH-085) | Add cards sheet **Show more cards** 144×40; signed-out gate **Sign in** 92×40; empty-state **Add cards** 110×40 (new). Fixed since the last run: no-match Clear all is now 44 px high | wishlist-add-sheet-390-default.jpg, wishlist-gate-390-signedout.jpg, wishlist-empty-390-accountC.jpg |
| 8 | P2 | layout | /wishlist · 390 | Scroll position on arrival | On Deck detail scroll to y 900, tap the Wishlist tab | A new page opens at the top (UX judgement) | Still there: Wishlist opens at y 900. Probably app-shell wide | wishlist-ready-390-scroll-carried.jpg |
| 9 | P3 | ux | /wishlist Add cards · 1440 | Dialog title and Close | Open Add cards, scroll the results (surface scrollTop 900) | Close stays reachable (UX judgement) | Still there: the whole surface scrolls; only the search toolbar is sticky, so "Add cards" and ✕ Close scroll away (Close at y −831). Escape still works. The phone sheet keeps its head (the body scrolls) | wishlist-add-dialog-1440-scrolled.jpg |
| 10 | P3 | ux | /wishlist Add cards · 1440 | Sort "Name" | Open Add cards (sort Name); search "Cinder Recruit 13" | Same name order as the page's Name sort (COLL-034, WISH-006) | Still there: plain text order (Ashen Charge 1081, 1181 … 181, 281 …), so the exact match "Cinder Recruit 13" is not first ("Cinder Recruit 1013" is). The page's Name sort is natural (181, 481, 781, 981, 1081). Code: `localeCompare` without `numeric` in `wishlist-add-dialog.ts` | wishlist-add-dialog-1440-default.jpg |
| 11 | P3 | ux | /wishlist sidebar · 1440 | Selection after search / filter | Select Iron Current 49 (Rune), filter Type = Unit | Something useful in the sidebar (UX judgement; WISH-032 (b) covers load only) | Still there: the sidebar falls back to "Select a card to see its details." with 9 matches on screen | wishlist-filter-1440-type.jpg |
| 12 | P3 | ux | /wishlist details · 1440, 390 | "You own" section | Open any card's details | Non-repeating labels (UX judgement) | Still there: heading "You own" followed by "You own 6". (The Card facts part of the old finding is fixed: "Card Type: Unit", "Domain: Unknown" per OWN-014a; "Unknown" is the fixture data) | wishlist-sheet-390-default.jpg |
| 13 | P3 | style | /wishlist empty state · 1440 | Empty-state "Add cards" icon | Look at the filled Add cards in the empty state | Icon and label with the usual gap (Design Direction) | Still there (changed): the `add` icon now sits on the label's line but touches it (gap 0 px, "+Add cards"); the title-row button has a gap | wishlist-empty-1440-add-button.jpg |
| 14 | P3 | ux | /wishlist · 390 | Info notice from Deck detail | Press Add to wishlist on Deck detail when nothing is left to add, tap the Wishlist tab | Spec: info notices stay until OK (SYNC-087) | Still there: "Your wishlist already has every missing card from Generated Open." follows to /wishlist (y 64 to 134) and covers the H1 (y 81) and the Add cards button until OK. Spec says X; on phones users will likely think the page header is missing | wishlist-ready-390-notice-over-header.jpg |
| 15 | P3 | style | /wishlist sidebar · 1440 | Sidebar heading focus ring | Enter on a tile: focus moves to the sidebar heading | Focus ring clear of the text | Still there: the ring sits tight on the glyphs and touches the first letter | wishlist-sidebar-1440-heading-focus.jpg |
| 16 | P3 | a11y | /wishlist + Add cards · 1440 | Sort select label | Open Add cards over the ready page; probe | Unique ids (WCAG 4.1.1 / the combobox's name) | New: two `id="sort-label"` (page search bar and dialog search bar, `card-search-bar.html` l.64); the dialog's Sort combobox `aria-labelledby="sort-label"` resolves to the page's label. It still reads "Sort by", so the impact is small | wishlist-add-dialog-1440-dark.jpg |
| 17 | P3 | layout | /wishlist Add cards · 1440 | Result at the 99 limit | Raise a card to Want 99, open Add cards | Grid rows keep an even rhythm (UX judgement) | New: the help "You can want up to 99 copies." wraps to two lines under the name and makes that row taller than the others (row gap about 80 px vs 39 px) | wishlist-add-dialog-1440-dark.jpg |

## Previous findings rechecked
Run 1 (0a9bd54), `2026-12-09/Wishlist.md`, on 758debd:
1. Add at 99 not `aria-disabled` (P2): **fixed.** "Add 1" now has `aria-disabled="true"`, `aria-describedby` to the help, an `info` icon instead of `add`, cursor not-allowed; a press announces "You can want up to 99 copies." (the overlay rebuild).
2. Dialog surface scrolls sideways (P2): **still there** (finding 1).
3. Dialog height jumps while typing (P2): **still there** (finding 2).
4. Focus to `<body>` after actions (P2): **still there, partly fixed** (finding 3): (a) Remove, (b) Undo, (d) Clear selection, (e) Clear search still drop focus; (c) merge is fixed.
5. Text-only no match, dead Clear all (P2): **still there** (finding 4).
6. "Needed for …" chip shows no deck name at 1440 (P2): **still there** (finding 5).
7. Empty-state Add cards looks enabled while disabled (P2): **could not reproduce** (C's card data loads now); the code still lacks the style, so **probably still there** (finding 6).
8. Phone targets under 44 px (P2): **changed** (finding 7): Clear all fixed; Show more cards and gate Sign in still 40 px; empty-state Add cards 40 px added.
9. Scroll position carried on phone tab switch (P2): **still there** (finding 8).
10. Dialog title and Close scroll away (P3): **still there** (finding 9).
11. Dialog Name sort not natural (P3): **still there** (finding 10).
12. Sidebar falls back to the hint after search / filter (P3): **still there** (finding 11).
13. "You own" / "Unit · Unit" labels (P3): **changed**: Card facts fixed; "You own" + "You own n" still there (finding 12).
14. "+Add" icon touching the label (P3): **changed**: the result Add buttons are gone (overlay); the empty-state Add cards still has a 0 px gap (finding 13).
15. Info notice covers the phone header (P3): **still there** (finding 14).
16. Sidebar heading focus ring tight (P3): **still there** (finding 15).

## Inventory additions
- Add cards dialog · count line "1,667 cards" with no search, "Showing 167 of 1,667 cards" while searching · update on type / clear
- Add cards dialog · "Add 1" at the 99 limit: `info` icon in place of `add`, help under the name, status announces the limit · press, keyboard, row height
- Add cards dialog · single "Add 1" target sits in the upper half (same place as the split "Add 1") · n = 0 vs n ≥ 1
- Add cards dialog · split divider line plus white 3 px focus ring on each half · keyboard focus without hover
- Add cards phone sheet · touch reveal: first tap reveals only, second tap adds, tap another card moves it, tap the count line hides it · touch device
- /wishlist More menu · groups Owned, Ban status, Rules text ("Include rules text"), Card type as printed · each option, counts
- Card details · "Card" facts ("Card Type: …", "Domain: …") · long rules text, keywords
- Printing select · options include variant labels such as "GNA-391 Overnumbered" · long labels on phone
- Deck detail (phone) · Missing disclosure "Show" before Add to wishlist; Deck detail Undo of "Added …" · focus after Undo

## Could not test
- Card-data error banner (WISH-082 (a)), the gone-card placeholder, and the disabled empty-state / title-row Add cards: card data loads for every account now; needs a way to break card data on purpose.
- Unreadable wishlist (WISH-083) on the page, in Add cards ("…couldn't be read, so cards can't be added right now.") and on Deck detail: needs a corrupt `state/wishlist` document.
- Loading skeleton: loads from cache in under 200 ms.
- 2,000-entry cap, partial Undo, import arrivals (WISH-070), two decks summing, live change on deck edit or delete (left the shared test decks alone).
- Ban labels (no banned card in the fixture data); Variant filter group (not offered with this data).
- Long names: the fixture names are short (longest about 20 characters); all result art is the same "Varrow, Ember Warden" fixture image, so art-vs-name checks were by label only.
- Real touch device (swipe-to-dismiss, scroll-starts-on-a-card WISH-025 (d)); touch was emulated over CDP.
- Tablet dialog (40 to 64rem) and forced colours: not in this run's sizes.

## Good
- The Add cards overlay: "Add 1" / "Remove 1" save at once, ×N badge middle right from 1, status strings exact ("Ashen Charge 1081: 5 on your wishlist.", "… removed from your wishlist."), Remove at 1 moves focus to Add 1; both halves are real buttons in the tab order with a visible ring.
- Touch reveal follows WISH-025 (a) to (c): first tap only reveals, second adds, another card moves it, a tap outside hides it.
- The 99 limit is consistent: sidebar + disabled with the visible reason, dialog "Add 1" `aria-disabled` with the same text.
- Offline: Add 1 saves locally, the count updates, and the entry is there after sign-out and sign-in.
- Printing merge: notice "Combined with your other Any printing entry.", details stay on the merged entry and focus stays on the select; reduced motion runs no animations.
