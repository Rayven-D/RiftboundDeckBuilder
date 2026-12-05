---
tags: [spec, friends, sharing, functions]
id: SPEC-018
version: 0.1
status: draft
depends_on: [SPEC-005, SPEC-006, SPEC-007, SPEC-010, SPEC-015, SPEC-016, SPEC-019]
research: ["[[Firestore Data Shape]]"]
decisions: ["[[ADR-0012 Cloud Functions and Friends]]", "[[ADR-0011 Workspace Redesign]]", "[[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]]", "[[ADR-0003 Tournament Results Only]]"]
plan: "[[Plan Friends and Trades]]"
board: H-829
as_of: 2026-12-04
updated: 2026-12-04
---
# SPEC-018: Friends and Visibility

## Summary
> Read this first. Full detail below only if needed.

**Purpose:** players add friends by **unique username**; a request needs the other player's approval. Friends see each other's **collection, decks and wishlist**, except the **decks, folders and single cards** each person hides. Everything is visible by default. A friend's data reaches the viewer only through the **`getFriendView`** callable, which strips hidden items **on the server** ([[ADR-0012 Cloud Functions and Friends]]). Trades are a section of the Friends page and are specified in [[Trades]] (SPEC-019).

**RJ decided (his words, 2026-12-04, as [[Plan Friends and Trades]] records them):**
- "Usernames are now unique per user."
- Friends need a request and an approval.
- Everything is visible by default. Decks, folders and single cards can be hidden.
- Hide and lock are independent. Friends see lock state, and whether a card is locked or in a deck.
- Friends see each other's wishlists, with "X Owned by you".
- Nav: **a Friends tab with Trades inside it.** On phones it goes in the account menu. A badge shows pending requests and trades.
- "I am open to having cloud functions. We need cloud functions for these functionality."

**RJ-approved defaults** (RJ: "All the proposed defaults are good and i agree with them", plan approved 2026-12-04): usernames compare case-insensitively after NFC normalization; friends features need a username; (for trades) received cards land in Card Inbox, the take order, the re-check on accept, the wishlist count-down; the earliest account keeps a duplicate name.

Everything else here is ***default, proposed*** and listed in Open questions.

**Key rules**
- FRND-001…005: `/friends` (gated like Collection). **Friends** is a desktop sidebar item; on phones it is an item of the **account menu**. A **badge** counts pending incoming requests plus trades awaiting me. Friends needs a username (RJ-approved default).
- FRND-010…016: requests by **exact username** (compared by the SPEC-010 username key); accept, decline, cancel; a request to someone who already asked you **accepts both** (*default, proposed*); resolved requests are deleted.
- FRND-020…027: a friendship is two edges, made and removed together; **Remove friend** removes both and cancels open trades ([[Trades]]); at most 200 friends.
- FRND-040…046: the `state/sharing` document (owner-written, synced like every state document); hide a **deck**, a **folder** or a **card**; a hidden card is **card-level** (every printing of the name, *default, proposed*); hide and lock are independent (RJ).
- FRND-050…058: what a friend sees: the collection without hidden cards and without the copies in hidden decks and folders; visible folders and decks with lock state and held copies; a deck that lists a hidden card shows **"1 card hidden" / "N cards hidden"** (N = listed copies, *default, proposed*); the wishlist without hidden cards and with **"N Owned by you"** from the viewer's own collection. Read-only pages: no Move, Delete or edit.
- FRND-060…069: the `getFriendView(friendUid)` contract: auth, username and friendship checks, errors, output shape, what is stripped, about 7 + N reads, a per-session memory cache, Refresh.
- FRND-090…092: account deletion removes edges, requests, the username claim and open trades; a removed or deleted friend's pages show "You're no longer friends".

**Shared types:** `FriendEdge`, `FriendRequest`, `SharingDoc`, `HiddenEntry`, `FriendViewInput`, `FriendView`, `FriendDeckView`, `FriendFolderView`, `FriendWishlistEntry`, `FriendViewError`. Pure function: `buildFriendView()` (shared by `web/` and `functions/`, ADR-0012 §5).
**Depends on:** SPEC-005 0.35.1 (Deck detail, held copies, lock icon), SPEC-006 0.26.1 (`UserDeck`), SPEC-007 0.23.1 (Collection tiles and card dialog), SPEC-010 0.27 (usernames, gate, state-document sync, account deletion, privacy), SPEC-015 0.2.5 (`CopyCounts`, places, per-deck locks), SPEC-016 0.1.11 (`WishlistEntry`; 0.1.11 adds Friends to WISH-001, H-837), SPEC-019 (trades, H-835, in parallel).
**Open:** Open questions 1 to 14 for RJ. Nothing is BLOCKED on research: this spec states no game rule. UI layout is the ui-engineer's brief (H-830); this spec gives behaviour, data and strings.

## Purpose
RJ wants Rift Builder to become social ([[Plan Friends and Trades]]). Today every user's data is readable only by its owner (SPEC-010 SYNC-102). This spec defines how two players become friends, what each one can hide, exactly what a friend sees, and the server contract that guarantees hidden items never leave the server. It is the contract for builds H-832 (friends) and H-833 (visibility and friend view). Trades are SPEC-019; usernames are SPEC-010 (SYNC-167…170).

## Definitions
- **Username, username key:** SPEC-010 SYNC-153 (the display name) and SYNC-167 (the key: lower-cased, NFC, `’` as `'`). Two names are **the same** when their keys are equal.
- **Friend:** a user B such that `users/A/friends/B` and `users/B/friends/A` both exist (FRND-020).
- **Viewer / owner:** the signed-in user looking at a friend's pages / the friend whose data is shown.
- **Request:** a `friendRequests` document (FRND-010). **Incoming** for its `to`, **outgoing** for its `from`.
- **cardKey, copy key, owned(k, c), placed(P, k, c), Card Inbox, counted zones, need(D, k), held(D, k):** SPEC-015 Definitions.
- **Hidden deck / folder / card:** an entry with `h: true` in the owner's `state/sharing` (FRND-040). **H_D, H_F, H_C** are the sets of hidden deck ids, folder ids and cardKeys.
- **Friend view:** the result of `getFriendView` (FRND-062).

## Requirements
Source key: *RJ* = RJ's words of 2026-12-04 in [[Plan Friends and Trades]]; *RJ-approved default* = covered by RJ's "All the proposed defaults are good and i agree with them" (plan approved 2026-12-04); ***default, proposed*** = the spec-writer's choice, listed in Open questions.

### A. Page, navigation, badge
| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-001 | MUST | **Route `/friends`**, gated like Collection (SPEC-010 SYNC-009: signed out or with a lost session the page header and the one-line sign-in panel show). The friend pages are `/friends/:uid` (the friend's collection), `/friends/:uid/decks`, `/friends/:uid/decks/:deckId` and `/friends/:uid/wishlist`, gated the same way. The uid in the address is the friend's Firebase Auth uid (*default, proposed*: stable across renames; a username in the address would break on a rename). | *RJ* (a Friends tab); route names *default, proposed* |
| FRND-002 | MUST | **Navigation.** (a) **Above 40rem:** a **Friends** item in the left sidebar (SPEC-010 SYNC-164, [[ADR-0011 Workspace Redesign]]), icon `group`, **after Tournaments**, so the order is Decks · Collection · Wishlist · Tournaments · Friends (*default, proposed*: the four existing items keep their places). It is shown signed out too, like the other items, and opens the gated page. In the rail it behaves like the other items (tooltip, caption on touch). (b) **At 40rem and below** (phones): no new tab; the bottom bar keeps its five tabs (SYNC-150 (h)). **Friends** is an item of the **account menu** (SYNC-151), the **first item of the third group**: [Friends, Account Information, Privacy notice, What's new] (*default, proposed*; still exactly 3 dividers). It navigates to `/friends` in the same tab and closes the menu. The desktop account menu has no Friends item (the sidebar has it). (c) **Trades are a section of the Friends page**, not a nav item of their own (*RJ*: "a Friends tab with Trades inside it"); its content is SPEC-019. | *RJ* (Friends tab with Trades inside; on phones in the account menu); placement details *default, proposed* |
| FRND-003 | MUST | **Badge.** The count **b = pending incoming requests (FRND-015) + trades awaiting me ([[Trades]])**. (a) Shown when b ≥ 1, as a small filled number in the accent colour: `1` to `9`, then `9+` (*default, proposed*). (b) **Where:** on the sidebar Friends item (on the icon in the rail, after the label when expanded); on phones on the **account tab's avatar** (SYNC-150 (g)) and on the account menu's **Friends** item. Inside the Friends page, the Requests and Trades sections show their own counts. (c) **Accessible names:** the sidebar item becomes "Friends, 3 waiting" (the number is not read twice); the phone account tab's name becomes "Account: {username}, 3 waiting"; with b = 0 the names are unchanged. (d) **Live:** b follows the request listeners (FRND-015) and the trades listener ([[Trades]]) while the app is open and signed in; it is not shown while the gate is closed. Outgoing requests never count. | *RJ* ("A badge shows pending requests and trades"); look and wording *default, proposed* |
| FRND-004 | MUST | **Friends needs a username** (*RJ-approved default*). With no username (SYNC-153, SYNC-169), `/friends` shows, under its page header, only the line "Choose a username so friends can find you." and the button **Add username**, which opens the SPEC-010 SYNC-155 dialog; when a name is saved the page shows its content without a reload. No request can be sent, accepted or listed, no friend view loads, and the badge is not shown. A user whose name was released by the migration (SYNC-170) is in this state until they pick a new one. **Existing friendships stay** while a user has no username (they can only exist if the user had one); the friend pages show this same panel instead of the friend's data. | *RJ-approved default* ("Friends features need a username"); wording *default, proposed* |
| FRND-005 | MUST | **Friends page sections**, top to bottom (*default, proposed*; layout is the H-830 brief's): (1) **Add a friend**: a field "Friend's username" and a filled **Send request** button (Enter sends); (2) **Requests**: incoming (each with **Accept** and **Decline**) then outgoing (each "Waiting for {name}" with **Cancel request**); the section is left out when both lists are empty; (3) **Friends**: one row per friend, sorted by display name (case-insensitive, then key), each with **View** (opens `/friends/:uid`), **Trade** ([[Trades]]) and a ⋮ menu with **Remove friend**; empty: "No friends yet. Send a request with their exact username."; (4) **Trades**: SPEC-019. | *default, proposed* |

### B. Requests
| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-010 | MUST | **Send a request by exact username.** The typed text is normalized as SYNC-153 (NFC, trim, collapse) and looked up by its **username key** (SYNC-167): `Rj smith`, `RJ SMITH` and `rj smith` find `RJ Smith`; `RJSmith` does not; there is no search, no suggestion and no partial match (*RJ-approved default* for the case-insensitive NFC compare; no partial match *default, proposed*). It goes through the callable **`sendFriendRequest({ username })`**, which in one transaction checks FRND-011 and FRND-012 and creates `friendRequests/{fromUid}_{toUid}` = `{ from, to, fromName, toName, status: 'pending', createdAt }` (server time). On success: the field clears and the notice "Request sent to {toName}." shows (SYNC-087 success); the request appears under outgoing. | *RJ* (request and approval); *RJ-approved default* (NFC case-insensitive); data shape [[Firestore Data Shape]] |
| FRND-011 | MUST | **Request refusals** (each an `HttpsError` with a `reason`; the message shows under the field, the field keeps the text; strings *default, proposed*): (a) the text fails SYNC-153 → the SYNC-153 error; (b) **no account has that name** → `not-found` / `no-such-user`: "No one has that username. Check the spelling."; (c) **yourself** → `invalid-argument` / `self`: "That's your username."; (d) **already friends** → `already-exists` / `already-friends`: "You're already friends with {name}."; (e) **already sent** → `already-exists` / `already-sent`: "You already sent {name} a request."; (f) **caller has no username** → `failed-precondition` / `no-username` (the page shows FRND-004 instead, so this is a backstop); (g) **your friend limit** (FRND-024) → `resource-exhausted` / `friend-limit`: "You can have up to 200 friends."; (h) **their friend limit** → `resource-exhausted` / `their-friend-limit`: "{name} can't add more friends."; (i) **50 outgoing requests pending** → `resource-exhausted` / `request-limit`: "You have 50 requests waiting. Cancel one to send another."; (j) offline → **Send request** is `aria-disabled` with "You're offline." (SYNC-081); (k) any other failure → "Couldn't send the request. Check your connection and try again.". | *default, proposed* |
| FRND-012 | MUST | **Crossed requests accept both** (*default, proposed*). When A sends a request to B while B's request to A is pending, the callable does not create a second request: it runs FRND-020 (friends at once), deletes B's request, and A sees "You're now friends with {name}." B's listeners drop the outgoing request and the friend appears in B's list. | *default, proposed* (both already asked) |
| FRND-013 | MUST | **Accept or decline** an incoming request: callables **`acceptFriendRequest({ fromUid })`** and **`declineFriendRequest({ fromUid })`**, called by the request's `to`. Accept runs FRND-020 and deletes the request in the same transaction; notice "You're now friends with {name}.". Decline deletes the request; **no message goes to the sender**: the request simply leaves their outgoing list (*default, proposed*). A request already gone (cancelled, or accepted elsewhere) → `not-found` / `no-request`: "This request is no longer there." and the lists refresh. Accept re-checks FRND-011 (d), (g), (h). | *RJ* (approval); decline behaviour *default, proposed* |
| FRND-014 | MUST | **Cancel** an outgoing request: **`cancelFriendRequest({ toUid })`**, called by the request's `from`; deletes it; no notice to the other user. **A request is deleted** when it is accepted, declined or cancelled (no history is kept; `status` stays `'pending'` while it exists). Requests do not expire (*default, proposed*). | *default, proposed* |
| FRND-015 | MUST | **Request lists.** While the gate is open and the user has a username, the app keeps two listeners: `friendRequests where to == uid` (incoming) and `where from == uid` (outgoing), each newest first by `createdAt`. Each row shows the other user's name from `fromName` / `toName` (the name when the request was sent; *default, proposed*). The listeners stop on sign-out and while offline the lists show the last known state. Listener cost: [[Firestore Data Shape]] "friendRequests". | *default, proposed* |
| FRND-016 | SHOULD | **Rate limit.** `sendFriendRequest` refuses more than **30 calls per user per hour** with `resource-exhausted` / `rate-limited`: "Too many requests. Try again later." (*default, proposed*; it slows anyone trying names one by one, because FRND-011 (b) tells whether a name exists). How the count is kept is the builder's choice (no new client-readable data). | *default, proposed* |

### C. Friends list and removal
| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-020 | MUST | **A friendship is two edges** written in **one transaction**: `users/{A}/friends/{B}` = `{ username: B's display name, since }` and `users/{B}/friends/{A}` = `{ username: A's display name, since }` (`since` = server time). Edges are written and deleted only by functions (SYNC-171). | ADR-0012 §3 |
| FRND-021 | MUST | **Friends list** reads `users/{uid}/friends` (a listener while the Friends page is open, *default, proposed*). A friend's shown name is the edge's `username`. When a user renames (`claimUsername`, SYNC-168), the function updates `username` on every one of their friends' edges after the claim (best effort; a failed update is retried by the next rename or corrected by the next `getFriendView`, which returns the current name, FRND-062). | *default, proposed* |
| FRND-022 | MUST | **Remove friend** (⋮ on the friend's row, and on the friend's pages). Confirmation (`ConfirmDialog`, small): title "Remove {name}?", text "You won't see each other's collections, decks or wishlists any more." and, when there are open trades with this friend, "Your open trades with {name} will be cancelled."; buttons **Cancel** and **Remove** (danger). On confirm the callable **`removeFriend({ friendUid })`** deletes **both** edges in one transaction and cancels every open trade between the two ([[Trades]] owns what "cancelled" means; *default, proposed*). Notice "{name} was removed from your friends.". **No message goes to the removed friend**; their list loses the row. Removing someone who already removed you succeeds with the same notice (idempotent). | *RJ* (friends by approval); remove and trade cancel *default, proposed* |
| FRND-023 | MUST | After a removal (by either side) or a deletion (FRND-091), the viewer's cached view of that friend is dropped (FRND-068) and any open friend page shows FRND-067 (b). | *default, proposed* |
| FRND-024 | MUST | **Limits:** at most **200 friends** per user and **50 outgoing pending requests** (*default, proposed*; they bound the edge count, the rename fan-out of FRND-021 and the request listeners). Incoming requests have no cap of their own (each sender's 50 bounds them). | *default, proposed* |
| FRND-025 | MUST | **Friend pages header.** Every friend page has the page header "{name}" with the line "Friend · read-only" (*default, proposed*), section links **Collection · Decks · Wishlist**, a **Trade** button ([[Trades]]) and a ⋮ with **Refresh** (FRND-069) and **Remove friend** (FRND-022). | *default, proposed* |
| FRND-026 | MUST | **Callable contract for B and C:** every call needs `request.auth` (else `unauthenticated`), a caller with a username (else `failed-precondition` / `no-username`), and arguments of the right type (else `invalid-argument`). A uid argument is a non-empty string; a username argument is a string of at most 80 UTF-16 units before normalization. Calls are idempotent where they can be (cancel or decline of a gone request returns `not-found`, remove of a gone edge succeeds). | ADR-0012 §2 |
| FRND-027 | SHOULD | **Cost** (estimates, [[Firestore Data Shape]]): send about 6 reads and 1 write; accept 3 to 4 reads and 3 writes; remove 2 reads and 2 deletes plus the trade cancels; a rename 3 writes plus one per friend. | estimate |

### D. Hiding
| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-040 | MUST | **The sharing document** `users/{uid}/state/sharing` = `{ schemaVersion: 1, updatedAt, syncedAt, hiddenDecks, hiddenFolders, hiddenCards }`, each map id → `{ h: boolean, t: ms }` (`h: false` = shown again, a tombstone kept 30 days, SYNC-034). It is a **state document** like `state/folders` and `state/wishlist`: in the state-document list the sync engine reads and writes (`STATE_DOCS`), pulled by the same `state where syncedAt > cursor` query, merged **per entry, newer `t` wins** (SYNC-060), written with one `FieldPath` per changed entry, cached, cleared on sign-out and deleted with the account (SPEC-010 SYNC-172). Rules and caps: [[Firestore Data Shape]] "`state/sharing`". | ADR-0012 §3; storage *default, proposed* |
| FRND-041 | MUST | **Everything is visible by default** (*RJ*): an account with no sharing document, or an empty one, hides nothing. **Hide a deck:** Deck detail's ⋮ (More) menu has **Hide from friends** / **Show to friends** (*default, proposed* label). A hidden deck shows a `visibility_off` icon with the label "Hidden from friends" next to its name on Deck detail and on its Decks-list tile (the owner's own screens). Works on every deck: locked, read-only and tournament copies too. | *RJ* (decks can be hidden); controls *default, proposed* |
| FRND-042 | MUST | **Hide a folder:** the folder's ⋮ (SPEC-015 COPY-013) has **Hide from friends** / **Show to friends**; a hidden folder shows the same icon in the location rail and its page header. **Card Inbox cannot be hidden** (it has no ⋮, COPY-009 (a)); to hide copies there, hide the card or move them into a hidden folder (*default, proposed*). | *RJ* (folders can be hidden); Card Inbox *default, proposed* |
| FRND-043 | MUST | **Hide a card, keyed by `cardKey`** (*default, proposed*): hiding is **card-level**: it hides **every printing and every copy** of that card name (all `CopyCounts` entries under the cardKey, including `u`), wherever the copies are. The control is in the Collection card dialog (SPEC-007), **Hide from friends** / **Show to friends**, with the line "Hides every printing of {card name} from friends." on hide. A hidden card's tiles show the icon on the owner's Collection. **Reasoning:** (1) a deck lists cards by `cardKey` only (SPEC-006 DECK-096; SPEC-015 COPY-006: any printing counts for any entry), so a printing-level hide could not remove the card from a deck list; (2) hiding one printing while showing another still tells friends you own the card, which is what hiding is for; (3) the wishlist and trades match by `cardKey` first. **Alternative (Open question 3):** printing-level hiding (key `cardKey` + copy key), e.g. hide only a showcase printing while the base printing stays visible. | *RJ* ("single cards can be hidden"); key *default, proposed* |
| FRND-044 | MUST | **Hide and lock are independent** (*RJ*). Hiding never locks, unlocks, moves or changes a copy; locking never hides or shows. A hidden deck can be locked and a locked deck can be hidden; a hidden card's copies stay in their decks and folders. Hiding is not a SYNC-126 major action (it uses the 2 s debounce; *default, proposed*). | *RJ* |
| FRND-045 | MUST | **Clean-up and copies.** (a) When a deck's delete becomes final (after its Undo window, SYNC-035), its `hiddenDecks` entry becomes a tombstone in the same push; Undo inside the window keeps it hidden. (b) Deleting a folder (COPY-015) tombstones its `hiddenFolders` entry; the folder's Undo restores the entry. (c) Removing the last copy of a card does **not** clear its `hiddenCards` entry (the card stays hidden if it comes back; *default, proposed*). (d) A **Duplicate, Add another copy or fork** of a hidden deck **starts hidden** (*default, proposed*: privacy errs on the hidden side; Open question 6). (e) An entry for a deck, folder or card that no longer exists hides nothing and does no harm; tombstones and orphans are dropped after 30 days or when a cap is reached (SYNC-119). (f) Cost: one debounced write per hide or show. | *default, proposed* |
| FRND-046 | MUST | **Undo.** A hide or show shows the notice "Hidden from friends." / "Shown to friends." with **Undo** (SYNC-162: only the action), 6 s (*default, proposed*). | *default, proposed* |

### E. What a friend sees
All of E is computed by the shared pure function `buildFriendView()` **on the server** inside `getFriendView` (FRND-063). The viewer's browser receives only its output.

| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-050 | MUST | **Collection after hiding.** For every cardKey k **not in H_C** and every copy key c: **visible(k, c) = owned(k, c) − Σ_{D ∈ H_D} placed(D, k, c) − Σ_{F ∈ H_F} placed(F, k, c)**, floored at 0 (a broken stored state, COPY-004, never shows a negative). Entries at 0 are left out; a card whose visible copies are all 0 is left out. The friend's Master collection shows exactly these counts, per printing like SPEC-007 (tiles per printing with a count badge). Cards in H_C appear **nowhere**: not in the collection, folders, decks or wishlist (FRND-052, FRND-055). | *RJ* (a hidden deck's or folder's copies don't appear; a hidden card is shown nowhere: plan); formula *default, proposed* |
| FRND-051 | MUST | **Folders.** Visible folders are the folders not in H_F, in folder order (COPY-014), each with its name, icon and its placements of cards not in H_C. **Card Inbox** is shown and is the remainder of the visible counts (visible(k, c) minus the visible folders' and visible decks' placements; the hidden places' copies were already removed in FRND-050, so it equals the owner's own Card Inbox minus hidden cards). `useForDecks` is not shown. | *RJ*; *default, proposed* |
| FRND-052 | MUST | **Decks.** Visible decks are the owner's live decks not in H_D (deleted decks never), in Decks-list order (OWN-005). Each shows its name, format, Legend art, its zones with every entry whose cardKey is **not in H_C**, the copies it **holds** per entry (SPEC-015 `copies`, the same full / darkened / partial fill as the owner sees, SPEC-005, computed from held copies only, never from the viewer's collection), and its **lock state** (locked or not, with the SPEC-005 lock icon). Entries of hidden cards are removed from every zone whether or not the deck holds copies of them, and the deck shows the FRND-053 line. | *RJ* (friends see lock state); *default, proposed* |
| FRND-053 | MUST | **"X card(s) hidden".** When a visible deck lists hidden cards, its Deck detail (under the copies line) and its tile show **"1 card hidden"** when X = 1 and **"{X} cards hidden"** otherwise, where **X = Σ `qty` over the counted zones (SPEC-015 COPY-005) of the entries whose cardKey is in H_C**, i.e. the **listed copies**, so the deck's shown total plus X is its full size (*default, proposed*). Nothing about which cards they are is sent (no names, no zones, no printings). A deck with X = 0 shows no line. Accessible text: the same words. **Alternatives (Open question 4):** X = copies the deck holds of hidden cards (the plan's "physically holds"), or X = distinct hidden card names. | plan ("X card(s) hidden"); count *default, proposed* |
| FRND-054 | MUST | **Locked and in-deck markers** (*RJ*: friends see "whether a card is locked or in a deck"). On the friend's collection, each tile and the read-only card dialog show where the visible copies are, like the owner's "Where your copies are" (COPY-070): Card Inbox, each visible folder by name, and each visible deck by name with a lock icon when that deck is locked; the tile band reads like SPEC-007's deck band (COLL-115, COLL-122). Copies in hidden decks and folders are not counted (FRND-050), so no marker names a hidden place. | *RJ* |
| FRND-055 | MUST | **Wishlist.** The friend's wishlist shows every entry whose cardKey is **not in H_C** (*default, proposed*: a hidden card is shown nowhere, wishlist included), with its card art in full colour, the printing (or "Any printing") and **"Want {n}"**, in the owner's default wishlist order (SPEC-016). **Not shown:** `fromDecks` and the "Needed for" chips (they name the owner's decks, some of which may be hidden; *default, proposed*), entry dates. | *RJ* (friends see wishlists); scope *default, proposed* |
| FRND-056 | MUST | **"X Owned by you"** (*RJ*) on each entry of a friend's wishlist, computed **in the viewer's browser from the viewer's own collection** (never sent to the server, never shown to the owner): for an **Any printing** entry **X = owned(k)** (every printing and unassigned copy of the card, SPEC-003 `quantity`); for a **specific printing** entry **X = owned(k, printingId)** (*default, proposed*: the same matching the wishlist itself uses, SPEC-016 WISH-012, WISH-013). X counts every copy the viewer owns, wherever it is (locked decks included; whether a copy can be **sent** is SPEC-019's send rule). Shown as "{X} Owned by you" when X ≥ 1; nothing when X = 0 (*default, proposed*, Open question 7). It updates when the viewer's collection changes. Where the viewer owns the card, the entry also offers **Trade** ([[Trades]]). | *RJ* ("X Owned by you"); X *default, proposed* |
| FRND-057 | MUST NOT | **Never sent to a viewer** (stripped on the server): hidden decks, folders and cards and everything about them except FRND-053's count; tags and their assignments (and so "exclude from decks"); deck notes (description), source, import data, removed lines, version history, `forkedFrom`, `cardsEditedAt`; folder `useForDecks`; every timestamp (`createdAt`, `updatedAt`, `lockedAt`, `syncedAt`); wishlist `fromDecks`; the owner's email; the sharing document itself. Deck, folder and wishlist-entry ids of **visible** items are sent, as opaque keys only. | ADR-0012 §4; list *default, proposed* |
| FRND-058 | MUST | **Read-only friend pages.** The friend's Collection, Decks, Deck detail and Wishlist pages reuse the owner's tiles and dialogs (input-only components: `CollectionTile`, `DeckTile`, `CardTile`, `WishlistTile`) but offer **no** Move, Remove from folder, Delete, Lock, Hide, Edit cards, Rename, Add to wishlist, Fill, Want stepper, import or export. The only actions are View (open a card's read-only details), **Trade** ([[Trades]]), **Refresh** and **Remove friend**. Search and filters work on the friend's view as on one's own (SPEC-014 hosts, reading the view, *default, proposed*). Nothing on these pages writes to the viewer's or the owner's data. | plan (no Move/Delete); *default, proposed* |

### F. The `getFriendView` callable
| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-060 | MUST | **Input** `{ friendUid: string }`. Callable, region `us-south1` (ADR-0012 §1). | ADR-0012 |
| FRND-061 | MUST | **Checks, in order, each an `HttpsError` with a `reason`:** (1) no `request.auth` → `unauthenticated`; (2) `friendUid` not a non-empty string, or equal to the caller → `invalid-argument`; (3) the caller has no username → `failed-precondition` / `no-username`; (4) **`users/{caller}/friends/{friendUid}` does not exist** → `permission-denied` / `not-friends` (also when the friend deleted their account or removed the caller: the error does not say which, so it reveals nothing about another account; *default, proposed*); (5) the friend's account document is missing → `permission-denied` / `not-friends` (the same answer). | ADR-0012 §4; *default, proposed* |
| FRND-062 | MUST | **Output** `FriendView` (data contract): `{ uid, username, collection, folders, decks, wishlist, partial, asOf }`: `username` = the friend's current display name; `collection` = FRND-050 as `CopyCounts`; `folders` = FRND-051 (id, name, icon, placements); `decks` = FRND-052 (id, name, format, the zones with `{ cardKey, name, qty }` entries, `copies` held, `locked`, `hiddenCount` = FRND-053's X); `wishlist` = FRND-055 (`{ id, cardKey, printingId, anyPrinting, want }`); `partial` (FRND-064); `asOf` = server time of the read. Ids are the owner's own ids, used only as keys and in friend-page addresses. | *default, proposed* |
| FRND-063 | MUST | **Stripped on the server.** The callable reads the friend's documents with the Admin SDK, runs the shared **`buildFriendView()`** and returns **only** its output. No raw document, no field outside `FriendView`, and nothing listed in FRND-057 is in the response. The function does not log card, deck or folder content (only uids, counts and errors). A unit test of `buildFriendView` and an emulator test of the callable check that a hidden deck, folder and card are absent from the serialized response (no id, no name, no cardKey). | *RJ* (functions needed); ADR-0012 §4 |
| FRND-064 | MUST | **Unreadable owner data.** If one of the friend's documents has a `schemaVersion` newer than the shared code knows, or fails to parse, that part is left out (an empty collection, no folders, that deck skipped, no wishlist) and `partial: true`; the viewer's page shows "Some of {name}'s data couldn't be shown." (*default, proposed*). An unreadable `state/sharing` makes the **whole call fail** with `unavailable` / `sharing-unreadable` and **nothing** is returned (never show data whose hide settings are unknown). | *default, proposed* (fail closed) |
| FRND-065 | MUST | The callable **writes nothing**: it changes neither user's documents and leaves no trace of the view (no "seen by" record). | *default, proposed* |
| FRND-066 | SHOULD | **Cost:** about **7 + max(1, N)** document reads per call for a friend with N decks (edge, account, five state documents, the decks query), 0 writes ([[Firestore Data Shape]] "Cost of the friend view"); response roughly 100 KB realistic, 850 KB heavy (estimates). Whether the callable's response size limit is above that is **to check at build** (`unverified`, not looked up). | estimate |
| FRND-067 | MUST | **Viewer's messages** (*default, proposed*): (a) `no-username` → the FRND-004 panel; (b) `not-friends` → "You're no longer friends with {name}." (the name from the cached edge, else "this player"), a **Back to Friends** button, and the friend leaves the list at the next listener update; (c) `unavailable` / network → "Couldn't load {name}'s collection. Check your connection and try again." with **Try again**; (d) `sharing-unreadable` → "{name}'s collection can't be shown right now." (e) offline with no cached view → "You're offline." | *default, proposed* |
| FRND-068 | MUST | **Client cache, memory only.** The viewer keeps each friend's last `FriendView` **in memory for the tab's session**, keyed by friend uid, so moving between that friend's Collection, Decks, a deck and Wishlist makes **one** call. It is **never** written to browser storage (it is not part of the SPEC-010 SYNC-141 cache, which holds only the signed-in account's own data), is cleared on sign-out, on a removal (FRND-023), and on reload. A cached view older than **10 minutes** is refetched when a friend page is opened (*default, proposed*). | plan (cache for the session; read-cost risk); details *default, proposed* |
| FRND-069 | MUST | **Stale data.** Each friend page shows "As of {time}" (`asOf`, local time, e.g. "As of 14:32") beside **Refresh**, which refetches. A trade accepted with this friend drops the cached view ([[Trades]]). The view is a snapshot: it does not update live when the friend changes something (*default, proposed*; no listener on another user's data). | *default, proposed* |

### G. Deletion and removal
| ID | Level | Requirement | Source |
|---|---|---|---|
| FRND-090 | MUST | **Account deletion** (SPEC-010 SYNC-096, SYNC-173): the callable **`deleteSocialData()`** deletes every edge `users/{uid}/friends/*` **and the matching edge under each friend**, every request with `from` or `to` = uid, the `usernames/` claim of the user, and cancels the user's open trades ([[Trades]]). The client deletes `state/sharing` with its other state documents. Idempotent: a second call after a partial failure finishes the rest. | ADR-0012 §6; plan (account deletion) |
| FRND-091 | MUST | **A friend who deleted their account** disappears from the viewer's list (their edge is gone) and their pages show FRND-067 (b). Their pending requests disappear. | *default, proposed* |
| FRND-092 | MUST | **Removing a friend while a trade is open** cancels it (FRND-022; *default, proposed*); what the parties see is [[Trades]] SPEC-019. | *default, proposed* |

## Data contract
```ts
// shapes only; no implementation. CardKey, PrintingId, CopyKey, CopyCounts, FolderId, FolderIcon: SPEC-001, SPEC-015.

// Firestore, written by functions only (ADR-0012 §3)
interface FriendEdge { username: string; since: Timestamp; }            // users/{uid}/friends/{friendUid} (FRND-020)
interface FriendRequest {                                               // friendRequests/{from}_{to} (FRND-010)
  from: string; to: string; fromName: string; toName: string;
  status: 'pending'; createdAt: Timestamp;
}

// Firestore, written by the owner's client (FRND-040, SPEC-010 SYNC-172)
interface HiddenEntry { h: boolean; t: number; }                        // h false = shown again (tombstone, 30 days)
interface SharingDoc {
  schemaVersion: 1; updatedAt: Timestamp; syncedAt: Timestamp;
  hiddenDecks: Record<string, HiddenEntry>;                            // deckId, cap 400
  hiddenFolders: Record<FolderId, HiddenEntry>;                         // cap 200
  hiddenCards: Record<CardKey, HiddenEntry>;                            // card-level (FRND-043), cap 6000
}

// Shared pure function (web/ and functions/, ADR-0012 §5)
interface FriendViewInput {
  uid: string; username: string;
  collection: StoredCollection; folders: StoredFolders; decks: UserDeck[];   // live decks only
  locks: StoredDeckLocks; wishlist: StoredWishlist; sharing: SharingDoc | null;
}
declare function buildFriendView(input: FriendViewInput, asOf: string): FriendView;

// getFriendView({ friendUid }) → FriendView (FRND-062)
interface FriendView {
  uid: string; username: string;
  collection: CopyCounts;                                              // FRND-050 (visible counts)
  folders: FriendFolderView[];                                         // folder order (COPY-014)
  decks: FriendDeckView[];                                             // Decks-list order (OWN-005)
  wishlist: FriendWishlistEntry[];
  partial: boolean;                                                    // FRND-064
  asOf: string;                                                        // ISO, server time
}
interface FriendFolderView { id: FolderId; name: string; icon: FolderIcon; placements: CopyCounts; }
interface FriendDeckView {
  id: string; name: string; format: 'standard' | '2v2';
  legend: DeckCard | null; champion: DeckCard | null;
  main: DeckCard[]; sideboard: DeckCard[]; runes: DeckCard[]; battlefields: DeckCard[];   // hidden cards removed
  copies: CopyCounts;                                                  // held, hidden cards removed
  locked: boolean;
  hiddenCount: number;                                                 // FRND-053 X
}
interface DeckCard { cardKey: CardKey; name: string; qty: number; }
interface FriendWishlistEntry { id: string; cardKey: CardKey; printingId: PrintingId; anyPrinting: boolean; want: number; }

type FriendViewError =
  | 'unauthenticated' | 'invalid-argument' | 'no-username' | 'not-friends' | 'sharing-unreadable';

// Request callables (FRND-010…014, FRND-022): sendFriendRequest({ username }), acceptFriendRequest({ fromUid }),
// declineFriendRequest({ fromUid }), cancelFriendRequest({ toUid }), removeFriend({ friendUid }), deleteSocialData().
// Results: { ok: true, friendsNow?: boolean, name?: string } or HttpsError with details.reason (FRND-011).
```

## Acceptance criteria
Users in the examples: **A** (username `RJ Smith`), **B** (`Zoë`), **C** (`Kai`), each with a username unless the AC says so.

1. **Send and accept** (FRND-010, FRND-013, FRND-020) **Given** A on `/friends` **When** A types `zoë` and presses Send request **Then** one `friendRequests/{A}_{B}` exists with `fromName` `RJ Smith`, `toName` `Zoë`, `status` `pending`, the notice "Request sent to Zoë." shows, and A's outgoing list reads "Waiting for Zoë"; B's incoming list shows `RJ Smith` with Accept and Decline and B's badge reads `1`. **When** B presses Accept **Then** in one transaction both `users/A/friends/B` and `users/B/friends/A` exist and the request is gone; both friend lists show the other; B's badge clears; B sees "You're now friends with RJ Smith.".
2. **Name matching** (FRND-010, SYNC-167) **Given** B is `Zoë` **When** A sends to `ZOË`, to `  zoë ` or to `Zoe` + U+0308 **Then** each finds B. **When** A sends to `Zoe` **Then** "No one has that username. Check the spelling." shows and nothing is written.
3. **Refusals** (FRND-011) **Given** A and B are friends **When** A sends to `Zoë` **Then** "You're already friends with Zoë."; **When** A sends to `rj smith` **Then** "That's your username."; **Given** A's request to C is pending **When** A sends to `Kai` again **Then** "You already sent Kai a request."; **Given** A has 50 outgoing pending **When** A sends a 51st **Then** "You have 50 requests waiting. Cancel one to send another." and nothing is written. **Given** A has 200 friends **Then** "You can have up to 200 friends.".
4. **Crossed requests** (FRND-012) **Given** C's request to A is pending **When** A sends a request to `Kai` **Then** no `{A}_{C}` request is made, A and C are friends, C's request is deleted, and A sees "You're now friends with Kai.".
5. **Decline and cancel** (FRND-013, FRND-014) **Given** A's request to C **When** C declines **Then** the request is deleted, A's outgoing list loses it and A gets no notice. **Given** A's request to C **When** A presses Cancel request **Then** it is deleted and C's incoming list and badge lose it. **When** C then presses Accept on a stale screen **Then** "This request is no longer there." shows and nothing else changes.
6. **No username** (FRND-004, SYNC-169) **Given** D has no username **When** D opens `/friends` **Then** only "Choose a username so friends can find you." and **Add username** show under the header; no listener runs; **When** D saves `Dee` **Then** the page shows its sections without a reload. **Given** D calls `sendFriendRequest` directly **Then** `failed-precondition` / `no-username`.
7. **Navigation and badge** (FRND-002, FRND-003) **Given** 1440 x 900, signed in, 2 pending incoming requests and 1 trade awaiting A **Then** the sidebar shows Decks, Collection, Wishlist, Tournaments, Friends in that order, Friends carries the badge `3` and its accessible name is "Friends, 3 waiting". **Given** 390 x 844 **Then** the bottom bar still has five tabs, the account tab's avatar carries `3`, and the account menu's third group starts with **Friends** with `3`, still with exactly 3 dividers. **Given** 12 waiting **Then** the badge reads `9+`. **Given** signed out **Then** Friends is in the sidebar, no badge, and `/friends` shows the sign-in panel.
8. **Remove friend** (FRND-022, FRND-023, FRND-092) **Given** A and B are friends with one open trade **When** A chooses Remove friend **Then** the dialog reads "Remove Zoë?", "You won't see each other's collections, decks or wishlists any more." and "Your open trades with Zoë will be cancelled."; **When** A presses Remove **Then** both edges are deleted in one transaction, the trade is cancelled as SPEC-019 says, A sees "Zoë was removed from your friends.", and B's list loses A without a notice. **When** B opens a cached `/friends/{A}` page **Then** "You're no longer friends with RJ Smith." with Back to Friends.
9. **Hidden deck** (FRND-041, FRND-050, FRND-052) **Given** B owns 3 `Ion Arc` (`OGN-012`): 1 in Card Inbox, 2 held by deck `Jinx Aggro` **When** B hides `Jinx Aggro` **Then** A's view of B shows `Ion Arc` ×1 (Card Inbox) and no `Jinx Aggro` anywhere (decks list, markers, card dialog), and the serialized `getFriendView` response contains neither the deck id nor "Jinx Aggro".
10. **Hidden folder** (FRND-042, FRND-051) **Given** B's folder `Trade binder` holds 4 `Gust` and Card Inbox 1 **When** B hides `Trade binder` **Then** A sees `Gust` ×1 in Card Inbox, no `Trade binder` in the rail, and the response holds no folder named `Trade binder`.
11. **Hidden card** (FRND-043, FRND-050, FRND-052, FRND-053, FRND-055) **Given** B owns `Hextech Ray` in two printings, deck `Jinx Aggro` (visible) lists `Hextech Ray` ×3 in Main and holds 2, and B's wishlist has an Any entry `Hextech Ray` want 1 **When** B hides `Hextech Ray` from its card dialog (the line "Hides every printing of Hextech Ray from friends." shows) **Then** A's view has no `Hextech Ray` in the collection (both printings), no `Hextech Ray` entry in `Jinx Aggro`'s Main, no wishlist entry, and `Jinx Aggro` shows "3 cards hidden"; the response holds no `hextech ray` cardKey. **Given** instead the deck listed it ×1 **Then** "1 card hidden".
12. **Hide and lock independent** (FRND-044, FRND-052, FRND-054) **Given** B's `Kennen Tempo` is locked and visible **Then** A sees it with the lock icon and A's view of `Ion Arc` names "Kennen Tempo" with a lock. **When** B hides it **Then** it stays locked on B's devices and its lock state is unchanged; **When** B unlocks it while hidden **Then** it stays hidden.
13. **Hide sync and clean-up** (FRND-040, FRND-045) **Given** B hides a deck on the laptop at 10:00 and shows it on the phone at 10:05 **When** both sync **Then** it is shown (newer `t`). **Given** B deletes a hidden deck **When** the 10 s Undo window ends **Then** its `hiddenDecks` entry becomes `{ h: false, t }` in the same push. **Given** B duplicates a hidden deck **Then** the copy is hidden.
14. **Owned by you** (FRND-056) **Given** A owns 2 `Ion Arc` `OGN-012` and 1 `OGN-012a`, B's wishlist has an Any `Ion Arc` want 3 and a specific `OGN-012a` want 1 **Then** A sees "3 Owned by you" on the Any entry and "1 Owned by you" on the `OGN-012a` entry; on an entry for a card A does not own, nothing. **When** A imports one more `OGN-012` **Then** the Any entry reads "4 Owned by you" without a refresh. No request carries A's counts.
15. **Read-only pages** (FRND-058) **Given** A on `/friends/{B}` and `/friends/{B}/decks/{id}` **Then** no Move, Remove from folder, Delete, Lock, Hide, Edit cards, Rename, Add to wishlist, Fill, stepper, import or export control is in the DOM; the card dialog opens read-only; Trade, Refresh and Remove friend are the only actions.
16. **getFriendView errors** (FRND-061, FRND-067) **Given** an unauthenticated call **Then** `unauthenticated`. **Given** A calls with C's uid and they are not friends **Then** `permission-denied` / `not-friends` and nothing of C is returned; **Given** B deleted the account **Then** the same error. **Given** A calls with A's own uid **Then** `invalid-argument`.
17. **Fail closed** (FRND-064) **Given** B's `state/sharing` has `schemaVersion` 2 **Then** the call fails with `sharing-unreadable` and A sees "Zoë's collection can't be shown right now."; **Given** instead one deck has `schemaVersion` 2 **Then** that deck is left out, `partial` is true and A sees "Some of Zoë's data couldn't be shown.".
18. **Cache and refresh** (FRND-068, FRND-069) **Given** A opens B's Collection, then Decks, then a deck, then Wishlist within 10 minutes **Then** exactly one `getFriendView` call is made and each page shows "As of {time}". **When** A presses Refresh **Then** a second call is made. **When** A reloads **Then** the next page opening makes a new call. **Then** no friend data is in `localStorage`, `sessionStorage` or IndexedDB at any point.
19. **Reads** (FRND-066) **Given** B has 10 decks **When** A's call runs on the emulator **Then** it performs about 17 document reads and no writes.
20. **Account deletion** (FRND-090, SYNC-173) **Given** A has friends B and C, a pending request to D, an incoming request from E and one open trade with B **When** A deletes the account **Then** after `deleteSocialData`: no `users/A/friends/*`, no `users/B/friends/A` or `users/C/friends/A`, no request from or to A, no `usernames/rj smith`, the trade is cancelled ([[Trades]]); B's and C's lists lose A and their cached views of A fail with `not-friends`.

## Out of scope
- **No chat** or messages between friends; no notes on requests.
- **No public profiles**: nothing of a user's data is visible to anyone who is not an accepted friend.
- **No search by email**, no contact import, no "people you may know", no partial-name search (exact username only).
- No blocking list (Remove friend and declining are the tools; Open question 11).
- No live view of a friend's changes (snapshot plus Refresh).
- No per-friend visibility (a hide applies to every friend).
- No meta statistics or counts across users (ADR-0003): nothing compares collections across friends.
- Trades: [[Trades]] (SPEC-019).

## Open questions / BLOCKED
Nothing is BLOCKED. All for RJ; every item is ***default, proposed*** until he answers.
1. **Friends in the sidebar after Tournaments** (Decks · Collection · Wishlist · Tournaments · Friends), and on phones as the first item of the account menu's third group. Or before Tournaments?
2. **Crossed requests accept both** (FRND-012), instead of telling the sender "Kai already sent you a request".
3. **Hidden cards are card-level** (every printing of the name, FRND-043). Alternative: printing-level (hide one printing, e.g. a showcase, and keep the base visible); then a deck entry could not be hidden consistently, because decks list names, not printings.
4. **"X cards hidden" counts listed copies** (FRND-053), so the shown total plus X is the deck size. Alternatives: copies the deck holds, or distinct hidden card names.
5. **A hidden card is also hidden from the wishlist** (FRND-055), and friends do not see "Needed for" chips.
6. **A copy of a hidden deck starts hidden** (FRND-045 (d)).
7. **"X Owned by you"**: X = all your copies of the card for an Any entry, of that printing for a specific entry; shown only when X ≥ 1 (FRND-056).
8. **Decline is silent** (the sender only sees the request leave their list) and requests never expire (FRND-013, FRND-014).
9. **Limits:** 200 friends, 50 outgoing requests, 30 sends an hour (FRND-016, FRND-024).
10. **Removing a friend cancels open trades** (FRND-022, FRND-092), and the removed friend gets no notice.
11. **Blocking:** none for now. Should a declined user be prevented from asking again?
12. **Card Inbox can't be hidden** (FRND-042).
13. **Friend view cache:** memory only, refetched after 10 minutes or on Refresh; no live updates (FRND-068, FRND-069).
14. **Strings** in FRND-004, 005, 010…016, 022, 025, 041…046, 053, 064, 067 are the spec-writer's; the H-830 brief may restyle them with RJ.

## Changelog
- 0.1 (2026-12-04, H-829): first draft from [[Plan Friends and Trades]] (approved by RJ 2026-12-04) and [[ADR-0012 Cloud Functions and Friends]]. FRND-001…005, 010…016, 020…027, 040…046, 050…058, 060…069, 090…092; ACs 1 to 20; Open questions 1 to 14. Builds: H-832 (requests, friends, nav, badge), H-833 (sharing document, hide controls, `getFriendView`, friend pages, "Owned by you"); design brief H-830.
