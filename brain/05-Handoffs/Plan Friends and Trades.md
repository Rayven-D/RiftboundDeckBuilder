# Plan: Friends, friend visibility and trades

## Context
RJ wants Rift Builder to become social. Players add friends by a now-unique username. Friends see each other's collection, decks and wishlist, except for the decks, folders and cards each person hides. Friends can then propose physical trades that update both collections once the other person accepts, with counter-offers allowed any number of times.

Today every piece of user data sits under `users/{uid}` and is readable only by its owner (`firestore.rules`, `isOwner`). Usernames are optional and deliberately **not** unique (SPEC-010 decision 19, AC 74). The app is client-only on the Spark plan. RJ has now approved **Cloud Functions**, which means the **Blaze plan**. Functions are needed because one user's browser can't write to another user's collection, and because hidden items have to be stripped out on the server.

**RJ decided (his words, 2026-12-04):**
- "Usernames are now unique per user."
- Friends need a request and an approval.
- Everything is visible by default. Decks, folders and single cards can be hidden.
- Hide and lock are independent. Friends see lock state, and whether a card is locked or in a deck.
- Friends see each other's wishlists, with "X Owned by you".
- Trades: only between friends, done physically, started from the friends list or from a wishlist card you own. The screen has Sending and Receiving columns, and the cards must come from the friend's collection. A "they send nothing" checkbox makes it a gift. The friend gets a badge, and must approve before any cards move. On accept, both collections update automatically. On deny, they can counter, which goes back to the proposer, repeating until someone accepts.
- "I am open to having cloud functions. We need cloud functions for these functionality."
- Send rule: **any copy except one in a locked deck** (Card Inbox, folders, unlocked decks).
- Nav: **a Friends tab with Trades inside it.** On phones it goes in the account menu. A badge shows pending requests and trades.

- "Our firebase plan is already on blaze... Functions are available."
- **"All the proposed defaults are good and i agree with them"**: the following are therefore RJ-approved:
- Usernames compare case-insensitively after NFC normalization.
- Received cards land in Card Inbox.
- A sent copy is taken from Card Inbox first, then folders, then unlocked decks. A deck that loses a copy shows the card as missing.
- Accepting re-checks availability, and fails with a message if a card is gone.
- The receiver's wishlist counts down (reuses `applyArrivals`).
- Existing duplicate usernames: the earliest account keeps the name, and the others are asked to pick a new one at their next sign-in.
- Friends features need a username.

## Approach

### Architecture (ADR-0008, needs RJ approval)
- **Blaze plan:** already active (RJ, 2026-12-04). The ADR records that the Spark-only constraint (ADR-0007, Firestore Data Shape decision 1) has been lifted.
- **New `functions/` codebase** at the repo root: TypeScript, firebase-functions v2, callable functions, in the same region as Firestore if Functions supports it (else `us-central1`). Add it to `firebase.json` and the CI deploy.
- **Data stays where it is.** The new collections are below, and the server writes them all through the Admin SDK.
  - `usernames/{normalizedName}` → `{ uid }`: the uniqueness index.
  - `friendRequests/{id}` → `{ from, to, status, createdAt }`: readable by both parties.
  - `users/{uid}/friends/{friendUid}`: friendship edges. Readable by the owner, written only by functions.
  - `users/{uid}/state/sharing` → `{ hiddenDecks, hiddenFolders, hiddenCards }`: a new owner-written state doc, added to `STATE_DOCS` and the rules.
  - `trades/{tradeId}` → `{ parties, proposer, awaiting, status, revision, sending, receiving, oneWay, history[] }`: readable by both parties, written only by functions.
- **Friend view goes through a callable, `getFriendView(friendUid)`.** It checks the friendship, reads the friend's state docs, applies the visibility rules on the server and returns only what may be seen. Hidden items never reach the viewer's browser.
- **Trades go through callables:** `proposeTrade`, `counterTrade`, `acceptTrade`, `declineTrade`, `cancelTrade`.
  - `acceptTrade` runs one Firestore transaction over both users' collection, folders, decks, locks and wishlist docs.
  - It re-validates every copy: owned, and not in a locked deck.
  - It moves copies out of the sender's places and into the receiver's Card Inbox, then counts the receiver's wishlist down.
  - It stamps `updatedAt` and `syncedAt` with server time, so both clients pull the change through the normal `syncedAt` cursor.
- **Shared pure logic.** Visibility, the trade move plan and copy add/remove (`addCopies`/`removeCopies`/`planRemoval`/`applyArrivals`) are written once as pure TS, imported by both `web/` and `functions/` through a path alias, and tested once.
- **Account deletion.** A function cleans up friend edges, requests, open trades and the username claim.

### Phases (board items, worked one at a time on one branch + PR per run, per the usage-saving rules)
1. **Research, ADR and specs** (spec-writer; RJ approves the ADR):
   - ADR-0008 Cloud Functions and cross-user data.
   - SPEC-010 amendment: unique usernames, migration, privacy notice text ("friends can see…"). RJ re-approves the privacy notice.
   - **SPEC-018 Friends and Visibility**: requests, the list, removal, the hide model, what a friend sees, the "X card(s) hidden" rule, and lock and in-deck markers.
   - **SPEC-019 Trades**: states, counters, the gift checkbox, send rules, the accept transaction, and failure messages.
   - Each requirement gets a testable ID: FRND-xxx and TRADE-xxx.
2. **ui-engineer brief**: the Friends page (list, requests, Trades section), the friend's collection, deck and wishlist screens, Hide controls on decks, folders and cards, the trade screen (two columns), the badge, and the phone account-menu entry. It writes to `brain/04-UI/`.
3. **Build: unique usernames.** The `claimUsername` callable with a transaction on `usernames/`. The one-time migration script. The Change username dialog now reports when a name is taken. Rules: `usernames/` is read-only to clients. Files: `web/src/app/shared/account/username.ts`, `core/sync/account-dialogs.ts`, `core/sync/adapters/firebase-adapters.ts` (`setUsername` → callable), `firestore.rules`.
4. **Build: friends.** Callables for request, accept, decline, cancel and remove. A `Friends` service that listens to incoming requests. A `/friends` route and a Friends nav item (`app.ts` `nav` array, `app.html`). On phones the entry and the badge go in `core/sync/account-menu.ts` and `account-tab.ts`.
5. **Build: visibility and friend view.**
   - The sharing state doc and its sync (`browser-stores.ts`, `tracked-stores.ts`, `push-plan.ts`, `STATE_DOCS`, rules).
   - Hide toggles in the Collection dialogs (`card-dialog.ts`), on folders, and on decks.
   - `getFriendView`.
   - Read-only friend pages that reuse the input-only tiles: `CollectionTile`, `DeckTile`, `CardTile`, `WishlistTile`, fed by `buildCollectionView`/`computePlaces` over the returned data, with no Move or Delete actions.
   - The friend's wishlist shows "X Owned by you", computed from the viewer's own stores.
6. **Build: trades.**
   - The trade screen (Sending from your copies, Receiving from the friend's visible collection, the gift checkbox).
   - "Trade" entry points from the friends list and from a friend's wishlist tile when you own the card.
   - A Trades list with Accept, Decline and Counter; a counter opens the screen pre-filled, with the roles swapped.
   - Badges from an `onSnapshot` listener on trades where `awaiting == me` (plus a composite index in `firestore.indexes.json`).
   - After accept, the client runs `syncNow()`.
7. **Validate** each item with `/validate`, then `/brain-upkeep`. Update `Current State.md` and `Firestore Data Shape.md`, and add the session log.

### Risks to settle in the specs
- **Server writes vs. pending local edits.** Check `shared/sync/merge.ts`: a client holding unpushed edits to `state/collection` must merge per card and must not overwrite the trade's change. Either the engine merges per key, or `acceptTrade` makes the client flush first (`flush()` before calling).
- **Read cost.** `getFriendView` reads about 6 docs plus the decks for each view. Cache it on the client for the session.
- **Privacy notice.** It currently promises that only the owner can read the data. It must change before release, and RJ approves the new text.

## Verification
- `cd web; npm test`: unit specs named by FRND / TRADE / requirement IDs, covering visibility (hidden deck → its copies leave the collection; hidden card → gone everywhere, and decks show "X card(s) hidden"), the trade move plan, the counter flow and username normalization.
- `cd web; npm run test:rules`: new rules (clients can't write `usernames/`, `friends/` or `trades/`; parties can read their own trades and requests; strangers are denied). Java 21 on PATH.
- Functions tests against the emulators (`firebase emulators:exec --only functions,firestore,auth`): duplicate username rejected, request → accept creates both edges, `getFriendView` strips hidden items, `acceptTrade` moves the copies atomically and fails cleanly on a locked or missing copy, and counters swap the roles.
- **Two-user Playwright e2e on the emulators:** sign up A and B, A sends a request and B accepts, A hides a deck and B can't see it, B offers a trade from A's wishlist, A counters, B accepts, both collections and the Card Inbox update, and the badges clear.
- Manual preview check of the Friends page, friend view and trade screen on desktop and at phone width (preview_start, screenshots).
