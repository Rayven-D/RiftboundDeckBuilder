---
tags: [loop, ui-sweep]
area: friends
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: Friends and trades

## Covered
- Routes: `/friends`, `/friends/trades` (+ `?with=`), `/friends/trades/new` (+ `?with=`, `&card=&ask=`, wishlist offer link, no friend), `/friends/trades/:id` (pending, counter round 2, accepted, declined, cancelled, bad id), `/friends/trades/:id/counter` (open and closed trade), `/friends/:uid/collection` (friend, stranger C, signed out), `/friends/:uid/decks`, `/friends/:uid/decks/:deckId`, `/friends/:uid/wishlist` (empty and filled).
- Viewports: 1440×900 and 390×844 (A at 1440, B mostly at 390, both ways). Light theme throughout; dark theme on `/friends`, `/friends/trades`, friend collection, Add friend sheet (390). Reduced motion at 390 (Add friend sheet: no running animations).
- Flows run end to end through the UI: A requests B (errors: empty, own name, unknown, invalid characters, too long, duplicate), B accepts; A removes B (cancel, Escape, confirm); B requests A, A accepts; A asks for a card from the friend card dialog; picker (search, no match, add, close); review blocked/ok; send; B counters (leave guard, stepper max); A accepts (confirm dialog, receipt, history expand by keyboard); A sends a gift and cancels it from the list; A sends a request (one-sided) and B declines it; Add to my decks and Copy deck list on a friend deck; friend wishlist details dialog and Trade offer link; offline notice on `/friends`; signed-out deep links.
- Counts: about 70 elements tested, about 150 scenario checks.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | a11y | `/friends` · 1440 | Remove friend confirm (from More menu) | More for B → Remove friend → Cancel (or Escape) | Focus returns to the More button (checks.md Cancel/Escape row; Coverage "focus return") | Focus goes to `<body>`; keyboard user restarts from the top of the page | friends-friends-1440-remove-dialog.jpg |
| 2 | P2 | a11y | `/friends/trades` · 1440 | Cancel trade (list row) | Waiting for friends row → Cancel trade → confirm Cancel trade | Focus moves to a stable element (the group heading, as `/friends` does after Accept) | Row moves to History and focus is lost to `<body>` | friends-trades-1440-cancel-dialog.jpg |
| 3 | P2 | a11y | `/friends/trades/:id` · 1440 | Decline trade (detail bar) | B: Review → Decline → Decline trade | Focus lands on the status or heading after the bar disappears | Focus is lost to `<body>` (the bar with the focused button is removed) | friends-detail-1440-decline-dialog.jpg |
| 4 | P2 | a11y | `/friends` · 390 | "Trade waiting for you" link in a friend row | B with a pending trade, phone | Target ≥ 44 px on the phone (checks.md §4.4) | Link is 148×21 px, no padding or touch-target extension | friends-friends-390-tradechip.jpg |
| 5 | P2 | ux | `/friends/<uid of C>/collection` · 1440, and any `/friends/:uid/*` signed out | Friend space header + not-friends state | A opens C's uid (never a friend); also open a friend URL signed out | Unknown person reads as unknown; a stranger is not told "no longer friends" (FRND-060 covers a removed friend) | Header shows avatar "T", name "this player", "Friend · Read-only", breadcrumb "this player", and "You're no longer friends with this player." for someone who never was | friends-fcollection-1440-stranger.jpg |
| 6 | P2 | ux | `/friends/trades/new` (no `?with`) · 1440 | Title + lede above the "Pick a friend" block | Open `/friends/trades/new` directly | Guard block alone (TRADE-001..005) | Page title "Trade with this player" and lede "...Nothing changes until this player accepts." sit above "Pick a friend to trade with". Same pattern on `/counter` of a closed trade: counter lede above "This trade can't be countered" | friends-tradenew-1440-nofriend.jpg |
| 7 | P2 | ux | `/friends/trades` · 1440 (B) | Row for a request trade (I send nothing) | A sends a one-sided request; B opens Trades | Spec gives the list chip "One-sided" and the One-sided tag (TRADE-014a, TRADE-111); users see the same word twice | Row shows "One-sided" chip and "One-sided" tag side by side; the row link's name also reads "One-sided One-sided". Spec says X; users will likely read it as a glitch | friends-trades-1440-B.jpg |
| 8 | P3 | ux | `/friends/trades/new` review · 1440 | Review dialog footer on a gift | Tick "<f> sends nothing (a gift)", add a card, Review trade | Footer matches the trade | Footer says "...your new cards go to your Card Inbox." while the same dialog says "You get nothing. This is a gift." | friends-review-1440-gift.jpg |
| 9 | P3 | ux | `/friends/trades` vs editor/detail · 1440 | Totals order | Compare the editor bar with the list row of the same trade | One order everywhere (TRADE-111 gives "You get" then "You give" in the list) | Editor and detail bars read "You give 2 · You get 1", list rows read "You get 1 · You give 2" | friends-trades-1440-sent.jpg |
| 10 | P3 | ux | `/friends/trades/:id`, `/counter` · 390 | Global banner "<f> sent you a trade." + View trades | B opens the trade from the banner/chip | Banner clears once the trade is open | Banner stays above the trade and the counter editor until B acts | friends-detail-390-incoming.jpg |
| 11 | P3 | spec-gap | `/friends/trades/:id` · 1440 (B), `/friends/:uid/collection` · 390 (B) | Card not in the viewer's card data | B views a trade line / A's collection with cards B's catalog lacks (test sets differ) | A readable fallback (name case, art placeholder) and consistent counts | Name shown as the lower-case key ("ashen charge 1081"), repeated inside the 40 px art box where it overflows; Place select reads "Master collection (376)" next to "Card Inbox (12256)". Seen only across different test sets | friends-detail-1440-request-B.jpg, friends-fcollection-390.jpg |
| 12 | P3 | layout | `/friends/trades` · 390 | Notice after Send counter-offer | Send a counter on the phone | Notice doesn't hide controls the user may need | Notice sits over the h1 and the Add friend button for its lifetime | friends-trades-390-countered.jpg |
| 13 | P3 | ux | `/friends/:uid/decks/:deckId` · 1440 | Navigation stack | Open a friend's deck | One way back besides the breadcrumb | Breadcrumb + "← Friends" + "← <f>'s decks" + two ⋮ menus (friend, deck) stacked within 200 px | friends-fdeck-1440.jpg |

## Copy
| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| F3 | `/friends` empty list, both | "No friends yet. Send a request with their exact username." | "No friends yet." | F3 (confirmed) |
| FRND-C1 | `/friends/trades` header, both | "Your username: SweepAka7lr" + Copy (shown on the Trades tab too) | Show only on the Friends tab | F1 (extends) |
| FRND-C2 | `/friends`, no requests, 1440 | h1 "Friends", tab "Friends", h2 "Friends" stacked | Drop the h2 when Requests is empty | new |
| F6 | Add friend dialog errors | "No one has that username. Check the spelling." / "Couldn't send the request. Check your connection and try again." | "No one has that username." / "Couldn't send the request. Try again." | F6 (confirmed) |
| FRND-C3 | `/friends` with a pending trade, 390 | Banner "<f> sent you a trade." + View trades, Trades tab badge "1", row chip "Trade waiting for you", account badge "1" | Hide the banner on `/friends/*` (the tab badge and row chip already say it) | new |
| FRND-C4 | Signed-out `/friends/*`, both | "Sign in or create an account to start keeping track of your collections and decks" (no period, not about friends) | "Sign in to add friends and trade." | new (Shell may own) |
| F7 | Friend space header, all friend pages | "Friend" + "Read-only" + "As of 7:58 PM" + Refresh | "Read-only" chip + Refresh only | F7 (confirmed) |
| F9 | Friend collection, both | "SweepBka7lr has 375 copies of 50 cards" | "375 copies of 50 cards" | F9 (confirmed) |
| F10 | Friend card dialog, 1440 | "SweepBka7lr owns 9 across all printings" / "Where SweepBka7lr's copies are" / "Ask SweepBka7lr for this card" (name 3× in one dialog) | "9 across all printings" / "Where they are" / "Ask for this card" | F10 (confirmed) |
| F8 | Friend space, stranger or removed, 1440 | "You're no longer friends with this player." + "You can't see this player's cards anymore." | Heading only: "You're not friends with <name>." (and no "this player") | F8 (confirmed; see finding 5) |
| FRND-C5 | Friend wishlist rows (unresolved card), 390 | "Card no longer in the card data" twice per row (title and line) | Once | new |
| FRND-C6 | Friend deck, Add to my decks notice, 1440 | "Added to your decks. 42 copies moved in from Card Inbox and Generated Binder." | "Added to your decks. 42 copies moved in." | new (pattern 6) |
| FRND-C7 | Friend deck detail, 1440 | Back links "Friends" and "SweepBka7lr's decks" under the breadcrumb | Keep "<f>'s decks" only | new |
| FRND-C8 | Friend decks tiles, 1440 | "Locked" chip + "66 of 66 copies locked in" + "100%" ring + "Not fully checked" | Same fix as the Decks area tiles | Decks area |
| T1 | `/friends/trades/new` lede, both | "You hand the cards over in person. Nothing changes until SweepBka7lr accepts." | Remove | T1 (confirmed) |
| T2 | `/counter` lede, 390 | "Change what you send or what you get, then send it back to SweepBka7lr." | Remove | T2 (confirmed) |
| T3 | Review dialog footer, both | "Nothing changes until SweepBka7lr accepts. When they do, both collections update and your new cards go to your Card Inbox." | "Nothing changes until SweepBka7lr accepts." (drop the Card Inbox part on a gift; see finding 8) | T3 (confirmed) |
| T4 | Editor empty column, both | "No cards yet. Add the cards you send." / "No cards yet. Add the cards SweepAka7lr sends you." (right under the Add button) | "No cards yet." | T4 (confirmed) |
| FRND-C9 | Editor, gift ticked, 1440 | Checkbox "SweepBka7lr sends nothing (a gift)" + box "SweepBka7lr sends nothing. This is a gift." + bar chip "Gift" | Remove the box sentence (keep "Nothing" box as on the detail page) | T4 (extends) |
| T5 | Editor, other box disabled, 1440 | "A trade needs cards on at least one side." under "I send nothing" | Remove (Review shows "Add a card to send, or tick 'I send nothing'.") | T5 (confirmed) |
| T6 | Editor line at max, 390 | "SweepAka7lr can send 3" + "That's all SweepAka7lr can send." | Drop "That's all..." (+ is disabled at max) | T6 (confirmed, now Remove) |
| T13 | Editor line, own card, both | "3 of 3 can be sent" + "From Card Inbox"; friend side "SweepBka7lr can send 3"; detail "3 available" | One form everywhere: "3 available" (add "n in locked decks" only when locked) | T13 (confirmed) |
| FRND-C10 | Picker tiles (friend), 1440 | "SweepBka7lr can send 3" on every tile; locked tile: overlay "All in SweepBka7lr's locked decks." + "SweepBka7lr can send 0" + chip "1 in locked decks" | "Can send 3"; locked tile: overlay "Locked" + chip only | new |
| FRND-C11 | Picker tile (own) after Add, 1440 | "×2" badge + "3 of 3 can be sent" + "On trade: 2" | "×2" badge + "3 available" | new |
| FRND-C12 | Review dialog, one-sided, 1440 | "One-sided" + "You're giving these cards to SweepBka7lr. You get nothing back." + "You get (0)" + "You get nothing. This is a gift." (request: "You give (0)" + "You give nothing.") | Keep the One-sided line; drop the empty section and its sentence | T10 (extends) |
| FRND-C13 | Trade detail, one-sided, 1440 | "One-sided" tag + sentence in the header, "One-sided" chip in the bar, "One-sided" tag in History | Header tag + sentence only | T10 (extends) |
| FRND-C14 | Trades list row, request trade, 1440 | "One-sided" chip + "One-sided" tag (and "Gift" + "One-sided" on gifts) | One chip ("One-sided" or "Gift") | new (finding 7) |
| FRND-C15 | History chips, 1440 | "Declined by SweepBka7lr" / "Cancelled by SweepBka7lr" next to the bold name | "Declined" / "Cancelled" ("You declined" stays) | new |
| FRND-C16 | Accepted trade, Sending column, 1440 | "Taken from: Card Inbox 3" | "From Card Inbox (3)" | new |
| T7 | `/friends/trades/new` no friend, 1440 | Title "Trade with this player" + lede + "Pick a friend to trade with" + "Open a friend in your list and press Trade." + Friends | Heading + Friends button only | T7 (confirmed; see finding 6) |
| T8 | `/counter` closed trade, 1440 | Counter lede + "This trade can't be countered" + "Only the person it's waiting for can counter it, while it's open." + View | Heading + View only | T8 (confirmed) |
| T9 | `/friends/trades` empty, 1440 | "No trades yet" + "Start one from a friend in your list, or from a card on their wishlist." | Heading only | T9 (confirmed) |
| T11 | Decline confirm, 1440 | "The trade ends. SweepAka7lr can send a new one, or you can counter instead." | "The trade ends." | T11 (confirmed) |
| T15 | Trade not found, 1440 | Breadcrumb "Trades › Trades", back link "Trades", h1 "Trades", "Trade not found", "It may have been cancelled.", button "Back to Trades" | "Trade not found" + Back to Trades; drop the h1 "Trades" and the message | T15 (confirmed, extends) |

Audit items checked and fine as they are: F2, F4, F5 (one line shown when there are no open trades), F11, T14; Accept confirm ("3 cards leave your collection and 1 card arrives in your Card Inbox.") and Cancel confirm are already short.

## Inventory additions
- Add friend dialog · client errors "Enter a username." and "Use letters, numbers, spaces and . _ - ' only. No emoji."; counter turns red past 20 (26 / 20) · error, long text
- Global trade banner "<f> sent you a trade." + View trades + dismiss (all routes) · default, dismiss, phone target, shown on the trade itself
- Signed-out panel on `/friends/*` ("Sign in or create an account to start keeping track of your collections and decks") · signed out, deep link
- Trade editor bar · Cancel hidden at 390 by design (back link only) · phone-only
- Picker · "No cards match “x”." + Clear search; "Showing n of N cards"; hover "Add 1" overlay; "On trade: n" · search no match, add, keyboard
- Trade detail (accepted) · "Taken from: <place> n" line and "Added to Card Inbox" link · accepted receipt
- Friend deck detail · Add to my decks notice with Open / Undo; Copy deck list notice "Deck list copied." · undo, keyboard
- Friend wishlist · rows for cards not in the viewer's card data ("Card no longer in the card data") · unresolved
- Friend space for a stranger uid · placeholder "this player" in header and breadcrumb · deep link, signed out

## Could not test
- Live-change alerts and "Show it" (friend acts while the other is mid-edit): not attempted, needs timed two-tab choreography.
- Show older trades (needs more than 20 closed trades), request/friend limit errors, crossed request ("had already sent you a request"), "Too many requests".
- Hidden cards/decks (`state/sharing`), partial and load-failed friend states, "Card data not loaded" (need fault injection).
- 20-character username: B is still `SweepBka7lr` (the Shell area had not padded it).
- Offline inside the editor/detail: the dev server has no offline shell, so navigating offline fails; only the `/friends` offline notice was checked.
- Undo on Add to my decks: the notice closed before the click (A now has an extra deck "Generated Open (from SweepBka7lr)").
- Card names and art across A and B: the Large and Small test sets use different invented cards, so B sees A's cards as unresolved (finding 11). Needs real shared card data.

## Good
- Friend request round trip is quick and clear: precise field errors ("That's your username.", "You already sent SweepBka7lr a request."), live updates on both sides, focus moves to the Friends heading after Accept.
- Trade editor guards work: the review is blocked with a clear alert, Discard this trade? appears on the back link after edits, Escape on the picker returns focus to "Add your cards".
- Accept and Cancel confirms are short, state the consequence, and put focus on the safe button.
- Counter flow pre-fills and marks the changed line ("changed"), and History keeps each round with keyboard-expandable details.
- No horizontal scroll, no unnamed controls, one h1 per page and no contrast hits on any route at either size (tile captions over art are probe false positives).
