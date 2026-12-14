---
tags: [ui, build, friends]
board: H-860
date: 2026-12-05
specs: ["[[Friends and Visibility]]", "[[Deck Import]]"]
brief: "[[Brief H-830 Friends and Trades]]"
---
# Friend pages build (H-860)

> (updated H-1423, 2026-12-13; RJ, chat: "Bugs + all copy as proposed") Strings in this build record that the UI sweep replaced: the friend header is the "Read-only" chip and Refresh (no "Friend" line, no "As of {time}"); a stranger or removed friend sees "You're not friends with {name}." ("You're not friends." with no name; breadcrumb "Not a friend") instead of "You're no longer friends with this player."; a friend's wishlist reads "Wants {n}", "Empty." and "Offer {card}"; "Added to your decks. 42 copies moved in." on a friend's deck. Contract: [[Friends and Visibility]] 0.3.3.

Built from SPEC-018 FRND-050…070, SPEC-006 DECK-148 and the H-830 brief §5. Needs RJ's review (`needs-RJ`). Contract: [[API Contracts]] "Friend view".

## What is where
- **Routes:** `/friends/:uid` → Collection; `/friends/:uid/collection`, `/decks`, `/decks/:deckId`, `/wishlist`; one page shell `pages/friend/friend-space.*` with a section per route. `/friends/trades/new` is a placeholder ("Trades aren't ready yet") until H-834.
- **Header:** Back to Friends, avatar and the friend's name (h1), "Friend · read-only" tag, "As of {time}" with Refresh, **Trade with {name}** (icon-only on phones, disabled offline) and ⋮ with Refresh and Remove friend. Sub-nav Collection | Decks | Wishlist in the Friends page's segmented look. Title `{name} · {page} · Rift Builder`; breadcrumb Home › Friends › name › page.
- **States:** signed out (sign-in panel), no username (FRND-004 panel), loading skeleton, "You're no longer friends" (cache dropped), sharing unreadable, offline (cached view kept with a line), failed with Try again, and a "Some of {name}'s data couldn't be shown." line for a partial view.
- **Collection:** `CollectionTile` read-only with in-deck and locked markers; place rail (Master collection, Card Inbox, In decks, folders) from 64rem, a `<select>` below; search; "{name} has N copies of M cards". The card dialog in friend mode: where the friend's copies are (deck links go to the friend's deck), "You own N", **Ask for this card** (or the locked line); no Move, Hide or "Decks that need this card".
- **Decks:** `DeckTile` with the friend's own completion, lock badge and "N cards hidden"; no source or Updated line, no menu. **Deck detail:** name, legality, lock badge, copies line, "N cards hidden", zones of `CardTile`; More actions → **Copy deck list** (visible cards, notice says when some were left out) and **Add to my decks** (DECK-148, offline `aria-disabled`).
- **Wishlist:** `WishlistTile` with "Want N", "{n} Owned by you" chip, **Trade** (your copy in Sending) or "All in locked decks"; pressing a tile opens read-only details.
- **Card details on every friend page (FRND-071, H-1471):** the Collection card dialog in friend mode gets Previous / Next on every size (phone step bar); a deck card tile is a button (`.card-press`) that opens `app-deck-card-dialog` with `friend: true` (`app-deck-card-content` friend mode: zone and the tile's "n of m available", per-zone lines, Card facts, Keywords; no This deck, Your printings, Other decks, lock, Fill or Move here), Previous / Next in section order; the wishlist's `app-friend-wish-dialog` is now the card-details frame (dialog, phone sheet with step bar, Previous / Next in page order) with "Want n", the printing, "{n} Owned by you", Trade, Card facts and Keywords. All read the cached view only; focus returns to the tile last shown.

## Choices to confirm (default, proposed)
1. The chosen place in a friend's collection isn't in the URL (the owner's Collection keeps it in `?place=`). Answered by RJ (2026-12-06): "All defaults good", confirmed by selecting "Friends/trades defaults"; the default stands.
2. No grid virtualization on friend pages (the owner's Collection has it); fine for typical sizes, check with a large collection. Answered by RJ (2026-12-06): "All defaults good", confirmed by selecting "Friends/trades defaults"; the default stands.
3. Friend Decks has search only (no format / status filters). Answered by RJ (2026-12-06): "All defaults good", confirmed by selecting "Friends/trades defaults"; the default stands.
4. Wishlist details are a simple read-only dialog, not the owner's full sheet. Answered by RJ (2026-12-06): "All defaults good", confirmed by selecting "Friends/trades defaults"; the default stands.
5. "N cards hidden" uses the spec text (FRND-053), not the brief's "by Ana". Answered by RJ (2026-12-06): "All defaults good", confirmed by selecting "Friends/trades defaults"; the default stands.
6. The Trade button on Friends-list rows stays hidden (`TRADES_BUILT` false) until H-834. Answered by RJ (2026-12-06): "All defaults good", confirmed by selecting "Friends/trades defaults"; the default stands.

## Later fixes
- **H-865 (2026-12-06):** a cold load or deep link to `/friends/<uid>/…` could stay on the skeleton: `FriendViews` cleared every view when `sync.uid()` went from `null` (session not restored yet) to the uid, after the page's first `getFriendView` answer. Now only a real account switch (uid A → B) or sign-out (uid → `null`) clears (FRND-068); an answer to a call made before a clear is never stored, and the page also opens the view again after a switch.

## Screenshots
`brain/04-UI/screenshots/H-860/`: `friend-collection-1440.png`, `friend-collection-390.png`, `friend-deck-detail-1440.png`, `friend-deck-detail-390.png`, `friend-wishlist-1440.png`, `friend-wishlist-390.png` (generated test data, the friend view faked in the browser, Firebase blocked).
