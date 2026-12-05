---
tags: [spec, friends, trades]
id: SPEC-019
version: 0.1
status: draft
depends_on: [SPEC-001, SPEC-003, SPEC-007, SPEC-010, SPEC-015, SPEC-016, SPEC-018]
research: []
decisions: ["ADR-0012 Cloud Functions and cross-user data (being written in H-829)", "[[ADR-0007 Firebase Accounts and Firestore]]", "[[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]]"]
plan: "[[Plan Friends and Trades]]"
board: H-835, H-834
as_of: 2026-12-04
---
# SPEC-019: Trades

## Summary
> Read this first. Full detail below only if needed.

**Purpose:** friends agree on a **physical** card trade in the app. A trade has two columns, **Sending** and **Receiving**. Nothing moves until the other person **accepts**. On accept, a Cloud Function updates **both** collections in one transaction. Either side can **counter** instead of accepting, and the trade goes back and forth until someone accepts, declines or cancels (RJ 2026-12-04, [[Plan Friends and Trades]]).

**Key rules (RJ, RJ-approved default, or *default, proposed*; see "RJ decided" below)**
- TRADE-001…005: **only between friends** ([[Friends and Visibility]] SPEC-018), the trade itself happens physically, and a **username is needed**. It starts from the **friends list** or from **a friend's wishlist card you own**. It lives in the Friends tab, under Trades.
- TRADE-010…019: the trade screen. **Sending** shows your own copies. **Receiving** shows only the friend's **visible** collection (`getFriendView`). Ticking **"They send nothing"** makes the trade a gift. A counter opens the screen pre-filled with the roles swapped.
- TRADE-030…037: statuses are `pending`, `accepted`, `declined` and `cancelled`. **A counter is not a status.** It is a new **revision** of a pending trade, with the author and the awaiting party swapped. The awaiting party can Accept, Counter or Decline. The author of the current revision can Cancel. Rounds are unlimited, and copies are never reserved.
- TRADE-050…058: `trades/{tradeId}` (`parties`, `proposer`, `awaiting`, `status`, `revision`, `sending`, `receiving`, `oneWay`, `history[]`). **Sending and Receiving are relative to `proposer`, the author of the current revision.** Both parties can read the trade, and only functions write it. Closed trades are kept for 365 days.
- TRADE-060…068: the callables `proposeTrade`, `counterTrade`, `acceptTrade`, `declineTrade` and `cancelTrade`. Each runs its checks in a fixed order inside one transaction and needs the expected revision. Retries are idempotent.
- TRADE-080…085: **send rule (RJ): any copy except one in a locked deck.** At propose and counter time, Sending is checked against the caller's own data and Receiving against what the friend lets the caller see. At accept time both sides are checked again. An error never tells hidden cards apart from cards the friend doesn't own.
- TRADE-090…099: **`acceptTrade` is one all-or-nothing transaction.** RJ-approved defaults: copies are taken from **Card Inbox, then folders, then unlocked decks**, and a deck that loses a copy shows it as missing. Received copies land in the receiver's **Card Inbox**. The receiver's wishlist counts down through **`applyArrivals`**. Every item is stamped with server time and `syncedAt`.
- TRADE-100…109: **sync safety.** `merge.ts` merges per item with "newer wins" and pushes whole item values without checking the cloud first, so a server write and an unpushed edit to the same card would lose one of the two changes. This spec therefore requires **per-user trade receipts and a rebase rule in the merge** (local value plus the trade's delta), a **flush before** each action and a **sync after** accept.
- TRADE-110…115: one `onSnapshot` listener drives the **badge** (pending trades awaiting me) and the open list. The closed list shows the newest 50 first. The trade detail shows each revision from `history[]`.
- TRADE-130…131: **removing a friend** cancels the open trades between the two ("unfriended"). **Deleting an account** cancels its open trades and anonymises the rest.
- TRADE-140…141: limits (*default, proposed*): 50 lines per side, 99 copies per line, 5 open trades per pair and 50 open trades per user.
- TRADE-150: the error messages. TRADE-160…163: rules, indexes, shared logic and tests.

**Shared types:** `TradeLine`, `TradeDoc`, `TradeHistoryEntry`, `TradeReceipt`, `TradeErrorDetails`. **Pure functions** (in the repo-root shared folder, H-836): `tradeAvailability()`, `allowedReceive()`, `planTradeAccept()`, `rebaseOnReceipt()`.
**Depends on:** SPEC-001 v0.4.2 (`cardKey`, printing label), SPEC-003 v0.19.4 (`StoredCollection`), SPEC-007 v0.23.1 (printing label COLL-101 (e)), SPEC-010 v0.26.1 (sync, `syncedAt`, merge, `flush`, `syncNow`), SPEC-015 v0.2.5 (places, `CopyKey`, locks), SPEC-016 v0.1.10 (`applyArrivals`), SPEC-018 [[Friends and Visibility]] (friendship, hide model, `getFriendView`; being written in H-829, so not pinned), and ADR-0012 (Cloud Functions; being written in H-829).
**Open:** nothing is BLOCKED on research, because this spec states no game rule. Open questions 1 to 11 are for RJ. Changes this spec needs in other notes are listed under "Impacts" (SPEC-016, SPEC-010, SPEC-018, [[Firestore Data Shape]], ADR-0012, the privacy notice).

## RJ decided
The plan's "RJ decided (his words, 2026-12-04)" list, as [[Plan Friends and Trades]] records it. Quotation marks are kept only where the plan has them.

**From the plan's RJ list (trade-related bullets, as recorded):**
- Trades: only between friends, done physically, started from the friends list or from a wishlist card you own. The screen has Sending and Receiving columns, and the cards must come from the friend's collection. A "they send nothing" checkbox makes it a gift. The friend gets a badge, and must approve before any cards move. On accept, both collections update automatically. On deny, they can counter, which goes back to the proposer, repeating until someone accepts.
- Send rule: **any copy except one in a locked deck** (Card Inbox, folders, unlocked decks).
- Nav: **a Friends tab with Trades inside it.** On phones it goes in the account menu. A badge shows pending requests and trades.
- Everything is visible by default. Decks, folders and single cards can be hidden.
- Hide and lock are independent. Friends see lock state, and whether a card is locked or in a deck.
- "I am open to having cloud functions. We need cloud functions for these functionality."
- "Our firebase plan is already on blaze... Functions are available."

**RJ-approved defaults.** RJ: **"All the proposed defaults are good and i agree with them"**. These are the defaults that apply here:
- Received cards land in Card Inbox.
- A sent copy is taken from Card Inbox first, then folders, then unlocked decks. A deck that loses a copy shows the card as missing.
- Accepting re-checks availability, and fails with a message if a card is gone.
- The receiver's wishlist counts down (reuses `applyArrivals`).
- Friends features need a username.

Everything else in this spec is the spec-writer's choice and is marked ***default, proposed***. The Open questions list the parts that need RJ.

## Purpose
Players trade cards face to face, or by post. The app doesn't move cardboard. It records what two friends agreed, and once both agree it updates both collections so neither person has to edit their collection by hand. This spec owns the trade itself: who can trade, the trade screen's rules, states and revisions, the trade record, the callables and their checks, the accept transaction, how the two clients stay in sync, the badge and the trade lists. [[Friends and Visibility]] (SPEC-018) owns friendship, the hide model, `getFriendView` and the Friends page shell. [[Physical Copies and Folders]] (SPEC-015) owns places and locks. [[Wishlist]] (SPEC-016) owns `applyArrivals`. [[Accounts and Sync]] (SPEC-010) owns the sync engine. ADR-0012 owns the functions architecture.

## Definitions
- **Party**: one of the two users in a trade. **Friend**: as defined in SPEC-018 (an accepted request, with friendship edges on both sides).
- **Revision**: one version of the trade's offer, numbered 1, 2, 3 and so on. **Proposer**: the party who wrote the **current** revision. It changes on every counter. **Initiator**: the party who wrote revision 1. **Awaiting party**: the other party, whose turn it is while the trade is pending.
- **Line**: `{ cardKey, copyKey, count }`. One printing of one card (SPEC-015 `CopyKey`: a `printingId`, or `u` for copies with no known printing) and a count. Within one side, `(cardKey, copyKey)` is unique.
- **Sending**: the lines the proposer gives. **Receiving**: the lines the proposer gets from the awaiting party. On screen, each viewer sees them as **"You send"** and **"You get"** from their own side (TRADE-018).
- **Gift (one-way trade)**: a revision whose Receiving side is empty and whose `oneWay` is `true` (the "They send nothing" checkbox).
- **owned(u, k, c)**, **placed(P, k, c)**, **Card Inbox**, **folder**, **locked deck**: SPEC-015 Definitions, applied to user u's data.
- **available(u, k, c)** = owned(u, k, c) − Σ placed(D, k, c) over u's **locked** decks − Σ placed(D, k, c) over u's decks whose document the server can't read (a newer `schemaVersion` or an invalid document). These are the copies the send rule allows (TRADE-080).
- **visibleAvailable(f, k, c)**: the copies of (k, c) that friend f's `getFriendView` shows the viewer (SPEC-018: no hidden deck, folder or card), minus the visible copies in locked decks.
- **Open trade**: `status: 'pending'`. **Closed trade**: `accepted`, `declined` or `cancelled`.
- **Server stamp S**: the millisecond time `acceptTrade` writes on every item it changes (TRADE-095).
- **Pending item**, **push**, **pull**, **flush**, **syncNow**: SPEC-010 (SYNC-040 to SYNC-043, SYNC-121, SYNC-126).

## Requirements
Source key: *RJ* = the plan's RJ list (above). *RJ-approved default* = covered by RJ's "All the proposed defaults are good and i agree with them". ***default, proposed*** = the spec-writer's choice, not yet RJ's (see Open questions). *code* = the current `web/` code as read on 2026-12-04 (file named).

### A. Who can trade, and where a trade starts
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-001 | MUST | **Only between friends.** A trade can be proposed, countered or accepted only while the two users are friends (SPEC-018). The server checks the friendship on every action (TRADE-060 (8)). | *RJ* |
| TRADE-002 | MUST | **The trade itself happens physically.** The app records what was agreed and, on accept, updates both collections (TRADE-090). It doesn't handle shipping, payment, prices, card values or ratings. Those are *default, proposed*, in line with SPEC-015's "Prices and trading" being out of scope until now. | *RJ* ("done physically"); the exclusions *default, proposed* |
| TRADE-003 | MUST | **A username is needed.** The caller must have a username for every trade action. Without one, the server refuses with `NO_USERNAME` (TRADE-150), and the app shows no Trade entry points (SPEC-018 decides how the Friends area looks without a username). | *RJ-approved default* ("Friends features need a username") |
| TRADE-004 | MUST | **Two ways to start a trade.** (a) **From the friends list:** each friend's row has **Trade**, which opens an empty trade screen with that friend (RJ). (b) **From a friend's wishlist card you own:** on the friend's wishlist (SPEC-018), a tile or its details show **Trade** when the viewer has at least one available copy (TRADE-080) that matches the entry: any printing of the card for an Any entry, or that printing for a specific entry (SPEC-016 WISH-012, WISH-013). It opens the trade screen with **Sending** pre-filled with the matching copies, up to min(the entry's `want`, the copies the viewer has available), taken from the viewer's copy keys in SPEC-015 COPY-033 (b) order. Receiving starts empty and "They send nothing" starts unticked. | *RJ* (both entry points); the matching rule and the pre-fill *default, proposed* |
| TRADE-005 | MUST | **Where trades live.** A **Trades** section inside the Friends tab (RJ: "a Friends tab with Trades inside it"; on phones in the account menu, RJ). Routes, *default, proposed*, final under SPEC-018 and the ui-engineer brief (H-830): `/friends/trades` (lists), `/friends/trades/new?friend=<uid>` (a new trade) and `/friends/trades/<tradeId>` (one trade). | *RJ* (placement); routes *default, proposed* |

### B. The trade screen
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-010 | MUST | **Two columns, Sending and Receiving.** Each column holds any number of lines up to the TRADE-140 limits. On phones the columns stack, Sending first. The layout is the ui-engineer brief's (H-830). | *RJ* (two columns); stacking and limits *default, proposed* |
| TRADE-011 | MUST | **Sending lists your own copies.** The Sending picker searches the caller's **whole** collection: every copy key they own, including cards they have hidden from friends (hiding only changes what friends see, SPEC-018). Each result shows **"`<a>` available"**, and also **"`<l>` in locked decks"** when l ≥ 1. Copies in locked decks can't be added; when a = 0 the result is shown but `aria-disabled`, with the reason "In locked decks". An "exclude from decks" tag (SPEC-015 COPY-040) doesn't limit trading. | *RJ* (send rule); display and tags *default, proposed* |
| TRADE-012 | MUST | **Receiving lists only what the friend lets you see.** The Receiving picker uses only the data `getFriendView(friendUid)` returns (SPEC-018). Hidden decks, folders and cards are stripped on the server, so the viewer can never pick them. Each result shows **"`<v>` available"** (v = visibleAvailable) and **"`<l>` in locked decks"** when l ≥ 1 (RJ: friends see lock state). Results with v = 0 are `aria-disabled`. The counts are as of the view's last load. A **Refresh** control reloads the view, and the server checks again anyway (TRADE-081). Lines the friend offered in an earlier revision of this trade can be picked up to `allowedReceive` (TRADE-019). | *RJ* ("the cards must come from the friend's collection"; friends see lock state); refresh and display *default, proposed* |
| TRADE-013 | MUST | **Lines.** A line is one printing of one card with a count stepper from 1 to min(available, 99). Two printings of the same card are two lines. Each line shows the card image, the name and the SPEC-007 printing label (COLL-101 (e); "no printing" for `u`), and has a **Remove** button. | *default, proposed* |
| TRADE-014 | MUST | **"They send nothing" (gift).** A checkbox labelled **"They send nothing"** sits at the head of Receiving. While it is ticked, the Receiving picker is disabled and `oneWay` is `true`. The checkbox is `aria-disabled` while Receiving holds a line, with the hint "Remove the cards in Receiving to make this a gift." This way ticking it never throws away a line. | *RJ* (the checkbox and its words, quoted in the plan); disabled rule *default, proposed* |
| TRADE-015 | MUST | **Send trade.** The primary button is **"Send trade"**, or **"Send counter-offer"** in a counter (TRADE-019). It is enabled only when (a) the trade holds at least one card in total and (b) Receiving has at least one line or "They send nothing" is ticked. Otherwise it is `aria-disabled` and shows the reason: "Add at least one card to the trade." or "Add a card you'd like from `<friend>`, or tick They send nothing." A revision with an **empty Sending side** (asking for cards and giving nothing) is allowed (Open question 1). | *default, proposed* |
| TRADE-016 | MUST | **Totals.** Above the button, a line reads "You send `<a>` cop(y/ies) · You get `<b>` cop(y/ies)", or for a gift "You send `<a>` cop(y/ies) · a gift". | *default, proposed* |
| TRADE-017 | MUST | **Leaving with unsent changes.** Leaving a trade screen that has changes nobody has sent asks "Discard this trade?" with **Discard** and **Keep editing** (the DECK-111 leave-warning pattern). | *default, proposed* |
| TRADE-018 | MUST | **Viewing a trade.** Both parties open the same trade and see the current revision from their own side: **"You send"** (the viewer's lines) and **"You get"**, the friend's name, "Round `<revision>`", and a status line: "Your turn" (viewer is awaiting), "Waiting for `<friend>`" (viewer is proposer), or the closed text (TRADE-111). The actions shown follow TRADE-032. For the giver, each "You send" line also shows the current available count, and a line that is now short says so: "You have `<a>` available". | *default, proposed* |
| TRADE-019 | MUST | **Counter = the screen pre-filled, with the roles swapped.** **Counter** opens the trade screen with the current revision swapped: the counter author's **Sending** gets the current **Receiving** lines and their **Receiving** gets the current **Sending** lines. "They send nothing" is ticked when the swapped Receiving is empty. The author can change anything. In a counter, a Receiving line may hold up to **allowedReceive(f, k, c) = min(available(f, k, c), max(visibleAvailable(f, k, c), the most of (k, c) that f put in Sending in any revision of this trade))**. A copy the friend offered can therefore be asked for again even if it is hidden from the viewer, because the friend chose to show it in this trade. | *RJ* ("On deny, they can counter, which goes back to the proposer"); pre-fill and `allowedReceive` *default, proposed* |

### C. States and actions
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-030 | MUST | **Four statuses:** `pending` (open), `accepted`, `declined` and `cancelled` (closed, final). **"Countered" is not a status.** A counter creates a new revision of a `pending` trade: the revision number goes up by 1, `proposer` becomes the counter's author, `awaiting` becomes the other party, the lines are replaced, and `history` gains a `countered` entry. Why: one open trade per negotiation, one rule for the badge (`awaiting == me`), and no separate "countered" state to close. The board row for H-835 listed "countered" as a state; this spec records it as a history action instead. | *RJ* (counter goes back, repeating until someone accepts); the state model *default, proposed* |
| TRADE-031 | MUST | **Transitions.** (1) none → `pending`, revision 1: `proposeTrade` by A, with `proposer` = `initiator` = A and `awaiting` = B. (2) `pending` revision n → `pending` revision n+1: `counterTrade` by the awaiting party, after which `proposer` = the caller and `awaiting` = the other party. (3) `pending` → `accepted`: `acceptTrade` by the awaiting party, when the TRADE-090 transaction succeeds. (4) `pending` → `declined`: `declineTrade` by the awaiting party. (5) `pending` → `cancelled`: `cancelTrade` by the proposer (`cancelReason: 'byProposer'`), or by the server when the friendship ends (`'unfriended'`, TRADE-130) or an account is deleted (`'accountDeleted'`, TRADE-131). (6) A closed trade never changes status again. | *default, proposed* |
| TRADE-032 | MUST | **Who may act.** While a trade is `pending`, the **awaiting party** may Accept, Counter and Decline, and the **proposer** may Cancel. Nobody edits a revision in place: a change is always a counter. When the trade is closed, nobody may act. The UI shows only the allowed actions, and the server enforces them (TRADE-060 (7)). | *RJ* ("the friend ... must approve"; "On deny, they can counter"); the rest *default, proposed* |
| TRADE-033 | MUST | **Decline has two forms.** **Decline** ends the trade (`declineTrade`). Its confirmation reads "Decline `<friend>`'s trade? They can't answer it after this." with **Decline**, **Counter instead** and **Cancel**. **Counter** is `counterTrade`, and the trade stays open. There is no "decline with counter" flag: a counter is always `counterTrade`. | *RJ* ("On deny, they can counter"); the forms and wording *default, proposed* |
| TRADE-034 | MUST | **Every revision holds at least one card.** A gift has an empty Receiving side and `oneWay: true`. When `oneWay` is `false`, Receiving needs at least one line. | *RJ* (gift checkbox); the rest *default, proposed* |
| TRADE-035 | MUST | **Nothing moves before accept.** Proposing, countering, declining and cancelling change no collection, folder, deck, lock or wishlist. Copies in an open trade are **not reserved**: the same copy can sit in several open trades, auto-fill and moves still use it, and a later accept that finds it gone fails cleanly (TRADE-099). | *RJ* ("must approve before any cards move"); no reservation *default, proposed* (Open question 4) |
| TRADE-036 | MUST NOT | **No Undo of an accepted trade.** The physical exchange has already happened. To reverse it, the two friends make a new trade. | *default, proposed* |
| TRADE-037 | MUST | **Rounds are unlimited.** There is no cap on revisions. The record stays small because of the history compaction (TRADE-056). | *RJ* ("repeating until someone accepts"); no cap *default, proposed* |

### D. The trade record
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-050 | MUST | **`trades/{tradeId}`**, a top-level collection, with the fields in the Data contract: `schemaVersion`, `parties` (both uids, sorted, for queries and rules), `partyNames`, `initiator`, `proposer`, `awaiting`, `status`, `cancelReason`, `revision`, `sending`, `receiving`, `oneWay`, `history`, `createdAt`, `updatedAt`, `closedAt` and `expireAt`. The `tradeId` is the 20-character id the proposing client sends (TRADE-061). | Plan (field list); the rest *default, proposed* |
| TRADE-051 | MUST | **Sending and Receiving are relative to `proposer`, the author of the current revision.** `sending` is what `proposer` gives and `receiving` is what `proposer` gets from `awaiting`. A counter swaps them by construction (TRADE-019). Each `history` entry stores its lines relative to its own `by`. When closed, `proposer` still names the author of the final revision, so "who gives what" stays readable. | *default, proposed* |
| TRADE-052 | MUST | **Clients only read, functions write.** Both parties can read a trade, and nobody else can. No client can create, update or delete one; every write goes through the TRADE-060 callables or the TRADE-130 / TRADE-131 server functions (Admin SDK). Rules: TRADE-160. | Plan ("readable by both parties, written only by functions") |
| TRADE-053 | MUST | **Canonical lines.** On each side, lines are unique per `(cardKey, copyKey)` and sorted by `cardKey`, then `copyKey`, with integer counts from 1 to 99. The server rejects a duplicate pair with `BAD_LINE` and never merges it silently. | *default, proposed* |
| TRADE-054 | MUST | **`partyNames`** stores each party's username as of the latest action, so a closed trade still shows a name after unfriending. A deleted account shows as `null`, which renders as "Deleted account" (TRADE-131). Open screens show the friend's current username where SPEC-018 provides it. | *default, proposed* |
| TRADE-055 | MUST | **`history[]`.** Each action appends one entry `{ revision, by, action, at, reason?, sending?, receiving?, oneWay? }`, where `action` is `proposed`, `countered`, `accepted`, `declined` or `cancelled`. `proposed` and `countered` entries hold that revision's lines relative to `by`. `by` is `'system'` for server cancellations. `at` is server time. | Plan (`history[]`); fields *default, proposed* |
| TRADE-056 | MUST | **History compaction.** The lines are kept only in the **newest 20** `proposed` / `countered` entries. Older entries keep `revision`, `by`, `action` and `at`, and show "Offer details not kept" (TRADE-112). Size estimate, `unverified` and for the builder to measure: one line ≈ 70 B, so a full revision of 2 × 50 lines ≈ 7 KB, 20 full revisions ≈ 140 KB, and each compact entry ≈ 80 B. That stays far under the 1 MiB document limit ([[Firestore Data Shape]] fact 3) for thousands of rounds. | *default, proposed* |
| TRADE-057 | MUST | **Retention.** A closed trade gets `expireAt` = `closedAt` + 365 days and is deleted after that, by a Firestore TTL policy on `expireAt` or by a scheduled function (ADR-0012 chooses). Open trades never expire. | *default, proposed* (Open question 2) |
| TRADE-058 | MUST | **Trade receipts** `users/{uid}/tradeReceipts/{tradeId}`, one per party per accepted trade. They are written in the accept transaction, can be read by the owner only, are written by functions only, and expire with the trade (`expireAt`). Shape: Data contract; purpose: TRADE-104. | *default, proposed* |

### E. Callables and their checks
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-060 | MUST | **Checks, in this order** (the first that fails decides the error; codes in TRADE-150): (1) signed in, else `UNAUTHENTICATED`; (2) the caller has a username (`NO_USERNAME`); (3) the input has the right shape and types (`BAD_LINE`); (4) the trade exists and the caller is in `parties` (`NOT_FOUND`, the same answer for a stranger so trade ids leak nothing); (5) `status` is `pending` (`TRADE_CLOSED`, with the status); (6) `expectedRevision` equals `revision` (`STALE_REVISION`); (7) the caller's role allows the action (TRADE-032: `NOT_YOUR_TURN`, `NOT_PROPOSER`); (8) the two are friends: both edges exist (`NOT_FRIENDS`); (9) the line rules and limits (TRADE-034, TRADE-053, TRADE-140); (10) availability (TRADE-081, or TRADE-090 on accept). Checks (4) to (10) and the write run in **one Firestore transaction**, so two actions on one revision can't both succeed. `proposeTrade` skips (4) to (7) and checks `friendUid ≠ caller` (`SELF_TRADE`) before (8). | Plan (friendship, "Friends features need a username"); order *default, proposed* |
| TRADE-061 | MUST | **`proposeTrade({ tradeId, friendUid, sending, receiving, oneWay })` → `{ tradeId, revision: 1, status: 'pending' }`.** `tradeId` is 20 random characters [0-9A-Za-z] that the client makes once per new trade. The server creates `trades/{tradeId}` and fails when it already exists. **Retry:** when the trade already exists with `initiator` = the caller and revision 1, the call returns it unchanged, so a lost response never makes two trades. When it exists for anyone else, the call fails with `BAD_LINE`. Checks: TRADE-060 (1) to (3) and (8) to (10), plus the per-pair and per-user open-trade limits (TRADE-140). Effect: TRADE-031 (1), `history` = [`proposed`]. | *default, proposed* |
| TRADE-062 | MUST | **`counterTrade({ tradeId, expectedRevision, sending, receiving, oneWay })` → `{ tradeId, revision, status: 'pending' }`.** The lines are relative to the **caller**, the new proposer. The caller must be `awaiting`. Receiving lines may hold up to `allowedReceive` (TRADE-019). A counter that equals the current revision once swapped (the same exchange) fails with `NO_CHANGE`, because accepting is the way to agree to it. Effect: TRADE-031 (2), `history` += `countered`. | *RJ* (counter); the rest *default, proposed* |
| TRADE-063 | MUST | **`acceptTrade({ tradeId, expectedRevision })` → `{ tradeId, revision, status: 'accepted', receipt }`.** The caller must be `awaiting`. It runs the TRADE-090 transaction. `receipt` is the caller's own receipt without `deltas` (TRADE-114). **Retry:** when the trade is already `accepted` at `expectedRevision` and its last history entry is `accepted` by the caller, the call returns the same result from the caller's receipt and writes nothing, so a lost response never moves copies twice. | *RJ* (approve before cards move; both collections update); the rest *default, proposed* |
| TRADE-064 | MUST | **`declineTrade({ tradeId, expectedRevision })` → `{ status: 'declined' }`.** The caller must be `awaiting`. It sets `status`, `awaiting: null`, `closedAt` and `expireAt`, and `history` += `declined`. Retrying an already declined trade (by the caller, same revision) returns success. | *RJ* ("On deny"); the rest *default, proposed* |
| TRADE-065 | MUST | **`cancelTrade({ tradeId, expectedRevision })` → `{ status: 'cancelled' }`.** The caller must be `proposer` (the awaiting party declines instead: `NOT_PROPOSER`). It sets `cancelReason: 'byProposer'` and closes the trade as in TRADE-064, and `history` += `cancelled`. A retry is idempotent, as in TRADE-064. | *default, proposed* |
| TRADE-066 | MUST | **Errors are `HttpsError`s** with the TRADE-150 code and `details: TradeErrorDetails` (`reason`, plus `lines` for availability errors and `status` for `TRADE_CLOSED`). The server sends no display text, because it has no card names. The client builds the TRADE-150 message from `details` and its own card data. | *default, proposed* |
| TRADE-067 | MUST | **Region, runtime and deploy** follow ADR-0012. The callables live in the `functions/` codebase (H-836) and are tested on the emulators (TRADE-163). | Plan; ADR-0012 |
| TRADE-068 | MUST | **Times.** Every successful action sets `updatedAt` to server time. Closing also sets `closedAt` (server time) and `expireAt` (TRADE-057). | *default, proposed* |

### F. Availability and hidden cards
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-080 | MUST | **Send rule: any copy except one in a locked deck.** A copy can go in a trade when it is owned and not in a locked deck: Card Inbox, any folder (including folders not used for decks, and hidden ones) and unlocked decks (available(u, k, c), Definitions). *Default, proposed*: copies in a deck the server can't read count as unavailable, and "exclude from decks" tags have no effect. | *RJ* (send rule) |
| TRADE-081 | MUST | **At propose and counter time.** For each **Sending** line, count ≤ available(caller, k, c), computed from the caller's cloud data. For each **Receiving** line, count ≤ visibleAvailable(friend, k, c) for a new trade, or ≤ allowedReceive(friend, k, c) in a counter (TRADE-019). Both are computed with the same shared visibility function that `getFriendView` uses (SPEC-018), so the server never allows more than the picker could show. Any short line fails the whole call (`SENDING_UNAVAILABLE` / `RECEIVING_UNAVAILABLE`, listing every short line). | *RJ* ("the cards must come from the friend's collection"); server check *default, proposed* |
| TRADE-082 | MUST | **Errors never reveal hidden cards.** For a Receiving line, the error and its `available` count come from visibleAvailable (or allowedReceive). A hidden card therefore gets **exactly the same response** as a card the friend doesn't own (count 0). | *default, proposed* (follows SPEC-018: hidden items never reach the viewer) |
| TRADE-083 | MUST | **Hiding after a trade is proposed.** When a party hides a deck, folder or card that is already in an open trade, the trade stays as it is. Visibility is checked only for the caller's new Receiving lines at propose and counter time (TRADE-081), never at accept. The awaiting party can still accept, and a line the friend offered can be countered back (TRADE-019). This is the owners' own choice, and it keeps the rule simple. | *default, proposed* (Open question 5) |
| TRADE-084 | MUST | **Data the server can't use.** When a party's `state/folders` has no `copiesMigratedAt`, its `state/locks` isn't schema v3, or any state document needed here has a newer `schemaVersion` than the functions know or is invalid, that party's availability can't be computed. The call then fails with `DATA_NOT_READY`, naming whose data it is. A party with no `state/collection` owns nothing. | design rule |
| TRADE-085 | MUST | **Freshness.** Before `proposeTrade`, `counterTrade` and `acceptTrade`, the client flushes (TRADE-101), so the server sees the caller's latest changes. The friend's side is only as fresh as their last push. That is why accept checks again (TRADE-090). | design rule |

### G. The accept transaction
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-090 | MUST | **One transaction, all or nothing.** `acceptTrade` reads, in one Firestore transaction: the trade; both friendship edges; for **both** users `state/collection`, `state/folders`, `state/locks`, `state/tags` and `state/wishlist`, and every deck document; and `users/{uid}` for the caller's username. It then re-runs TRADE-060 (4) to (9) and **re-checks availability for every line on both sides** against available() (not visibility, TRADE-083): Sending against the proposer, Receiving against the awaiting party (the caller). Only when everything passes does it write TRADE-091 to TRADE-097. Otherwise it writes nothing (TRADE-099). *SHOULD:* deck documents are read with only the fields needed (`schemaVersion`, `deletedAt`, `name`, `updatedAt`, `createdAt`, `copies`, `copiesUpdatedAt`), if the Admin SDK's transactional read allows a field mask (the builder checks). | *RJ-approved default* ("Accepting re-checks availability, and fails with a message if a card is gone"); Plan (one transaction over both users' docs) |
| TRADE-091 | MUST | **Taking the giver's copies.** For each line `(k, c, n)` a party gives, n copies are taken from that party's places in this order: **(1) Card Inbox** (inNone(k, c), SPEC-015 COPY-003); **(2) folders**, first those not used for decks, then those used for decks, each newest first (`createdAt` descending, then `id` descending); **(3) unlocked decks**, least recently changed first (change time `max(updatedAt, copiesUpdatedAt)` ascending, then `createdAt` ascending, then `id`). Locked decks and unreadable decks are never touched. Then the collection drops: `byPrinting[c]` −n (or only `quantity` for `u`) and `quantity` −n. A card that reaches 0 becomes the SYNC-013 tombstone. A placement or deck `copies` count that reaches 0 is removed. **A deck that loses a copy keeps its card list, stays unlocked, and shows the card as missing** (SPEC-015 missing(D, k)). Tags don't change (as for Delete from collection, COPY-073). | *RJ-approved default* (Card Inbox, then folders, then unlocked decks; the deck shows the card as missing); the order inside folders and decks *default, proposed*, following SPEC-015 COPY-062's RJ-approved removal defaults (Open question 9) |
| TRADE-092 | MUST | **Adding the receiver's copies.** For each line `(k, c, n)` a party receives, `quantity` +n and `byPrinting[c]` +n (no `byPrinting` change for `u`). The copies land in **Card Inbox**: no placement is written, and no deck takes them by itself (SPEC-015 COPY-060). A `printingId` the receiver's card data doesn't know shows as SPEC-007 COLL-014's missing printing. | *RJ-approved default* ("Received cards land in Card Inbox") |
| TRADE-093 | MUST | **Removals before additions.** When a party both gives and gets (for example, two printings of one card), availability is checked and the copies are taken **before** anything is added. Copies received in a trade can't be sent in the same trade. | design rule |
| TRADE-094 | MUST | **The receiver's wishlist counts down.** For each party that receives at least one copy, the server runs SPEC-016 `applyArrivals(wishlist, before, after, tags, decks, now)` with `catalog` left null (the server has no card data). **`before` is the receiver's collection after this trade's removals, and `after` is that collection after the additions.** This way a printing swap of one card (send OGN-012, get OGN-012a) counts as an arrival, and WISH-071's rule that a re-keyed printing satisfies nothing doesn't swallow it. Deck-linked entries count only free copies (WISH-072). Received copies sit in Card Inbox, so they are free unless an exclude tag applies. The giver's wishlist never changes (WISH-075: removing copies never raises an entry). | *RJ-approved default* ("The receiver's wishlist counts down (reuses `applyArrivals`)"); before/after *default, proposed* |
| TRADE-095 | MUST | **Stamps and shapes.** Let S = max(server now in ms, 1 + the largest existing stamp of any item the transaction writes). Every item written gets **S** as its change time: a card's `t`, a placement's `t`, a wishlist entry's `updatedAt`, and a deck's **`copiesUpdatedAt`** (`updatedAt` stays unchanged, because this is a copies-only change, SPEC-015 COPY-101). Every document written gets `updatedAt` = S and **`syncedAt` = the server timestamp** (SYNC-011), so both clients pull the change through their normal `syncedAt` cursor (SYNC-040). Values are written in the SPEC-010 shapes (SYNC-013, SYNC-014, SYNC-018, SYNC-020, SYNC-021): one `FieldPath` per changed item, tombstones for removed items, and values that pass the client validators (SYNC-047, `web/src/app/shared/sync/validate.ts`). | Plan (`updatedAt` and `syncedAt` with server time); details *default, proposed* |
| TRADE-096 | MUST | **The trade closes in the same transaction:** `status: 'accepted'`, `awaiting: null`, `closedAt`, `expireAt`, and `history` += `accepted`. | *default, proposed* |
| TRADE-097 | MUST | **Receipts in the same transaction**, one for each party (TRADE-104). | *default, proposed* |
| TRADE-098 | MUST | **Caps.** When the result would break a SPEC-010 cap (6,000 cards in `state/collection` or 6,000 placements, SYNC-112; 2,000 wishlist entries), the accept fails with `TOO_LARGE` and writes nothing. | design rule |
| TRADE-099 | MUST | **A failed accept changes nothing.** No document of either user and nothing in the trade changes. The trade stays `pending` at the same revision with the same awaiting party, so the caller can counter or decline. The error (`ACCEPT_UNAVAILABLE`) lists every short line and its side. The caller's own lines include counts. The friend's lines carry no counts (TRADE-150). | *RJ-approved default* ("fails with a message if a card is gone") |
| TRADE-099a | SHOULD | **Speed.** On the emulator, `acceptTrade` for two users with 50 decks each and a 50-line trade finishes in under 3 s (measured by the builder; `unverified` target). | *default, proposed* |

### H. Sync safety: server writes and unpushed edits
**What the code does today** (*code*: `web/src/app/shared/sync/merge.ts`, `push-plan.ts`, `sync-engine.ts`, `core/sync/adapters/firebase-adapters.ts`, read 2026-12-04):
1. **The merge is per item, and the newer one wins.** A card in `state/collection` (`{ q, t, p }`), a placement (`folderId|cardKey` → `{ c, t }`), a wishlist entry and a lock key are each one item. A deck is one item as a whole, with change time `max(updatedAt, copiesUpdatedAt)`. On pull, a cloud item older than the local log's stamp is skipped and the local item is marked pending (`addPending`, SYNC-042). Otherwise the cloud value **replaces** the local value and leaves the pending set. Items are **absolute values, not deltas**, and the merge never combines two changes to the same item.
2. **Pushes are blind.** `push()` writes each pending item with `updateDoc` and one `FieldPath` per item, or `setDoc` for a whole deck or a `replace`. There is no transaction, no precondition and no comparison with the cloud. The debounced push calls `flush()`, which **pulls first only when the last pull is more than 60 s old** (`PULL_BEFORE_PUSH_MS`). Otherwise it pushes without pulling.
3. **Result without this section:** say the other party (the one who didn't call accept) has an unpushed change to an item the trade also changed (a card, a placement, a deck's copies or a wishlist entry). Then (a) if their change was stamped **before** S, the next pull takes the cloud value and **their change is silently lost**; and (b) if it was stamped **after** S, or if their device pushes within 60 s of its last pull without seeing the trade, **their push overwrites the trade's change** (the copies come back or never arrive). Unpushed changes to *other* items are safe, because the merge is per item. The caller's own devices and the caller's other tabs run the same risk. So **flushing before the call isn't enough**, and per-key merging must be built (TRADE-104 to TRADE-107).

| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-101 | MUST | **Flush before acting.** Before `proposeTrade`, `counterTrade` and `acceptTrade`, the client calls the sync engine's `flush()` and waits for it. When that fails (offline, a write failed, or the gate is closed), the call isn't sent and the client shows `OFFLINE` or `NOT_SYNCED` (TRADE-150). While the call runs, the screen's actions are disabled ("Sending…", "Accepting…"). | Plan ("`flush()` before calling"); *default, proposed* |
| TRADE-102 | MUST | **Sync after accept.** When `acceptTrade` returns success, the client runs `syncNow()` (pull, merge with TRADE-106, push) before it shows the result notice. | Plan ("After accept, the client runs `syncNow()`") |
| TRADE-103 | MUST | **The other party syncs when told.** When the open-trades listener (TRADE-110) sees one of the user's trades leave `pending` as `accepted`, the app runs `syncNow()` once, if it is signed in, online and the SYNC-009 gate is open. When the app is closed, the next normal pull brings the change, and TRADE-106 keeps it safe. | *default, proposed* |
| TRADE-104 | MUST | **Receipts carry the deltas.** Each party's receipt (TRADE-058) holds the stamp **S**, `syncedAt`, the list of documents the transaction wrote for that user, and the **signed delta per item key**: for each card, `q` and each `p[printingId]`; for each placement key, each copy key; for each deck, `cardKey` → copy key; for each wishlist entry, the `want` change or `removed`. It also holds display data: the places taken (the user's own only), the lines sent and received, the number of wishlist entries removed, and the decks left short. | *default, proposed* |
| TRADE-105 | MUST | **Pull reads receipts after the state.** A pull whose `state` or `decks` query returned at least one document then queries `users/{uid}/tradeReceipts` for `syncedAt` greater than a third cursor (`receipts`, kept in the sync log beside `state` and `decks`). That query **starts only after the state and deck queries have returned**, so any trade write the pull saw has its receipt in the same pull. A full read (SYNC-045) reads every receipt. A pull that returned no state or deck document skips the receipts query: no trade has written since the cursor. | *default, proposed* |
| TRADE-106 | MUST | **The rebase rule (per-key merge).** For each receipt R this device hasn't merged yet, and for each item key K that R changed, once a pull has returned K's document: (a) **if K is pending on this device**, K becomes **the device's value ⊕ R's delta for K**, stamped `nextStamp(now, max(local t, cloud t))` and **left pending**, so it is pushed (a new SYNC-041 exception); (b) otherwise, **if the cloud's K carries R's stamp S**, the normal merge applies (the cloud value already holds the delta); (c) otherwise, **if the cloud's K is this device's own last push** (its stamp and hash equal the sync log's entry for K; for a deck, its change time equals `knownDecks[id]`), K becomes the device's value ⊕ R's delta, stamped and pending as in (a), because this device overwrote the trade without seeing it; (d) otherwise (another device wrote K after S), the normal merge applies, and that device rebases by this same rule. Applying a delta: counts add; a result below 0 becomes 0; a card at 0 is a tombstone; when Σ`p` > `q`, `q` is raised to Σ`p` (COLL-002); a wishlist entry at `want` ≤ 0 becomes a tombstone, and `fromDecks` is capped by WISH-043; a placement or deck copy count ≤ 0 is removed; a deck or entry that is a local tombstone stays deleted. R is marked merged (in the device-local sync log, never synced) once every key it changed has been handled. After the merge, the existing SPEC-015 COPY-065 repair runs. | *default, proposed* (Plan: "must merge per card and must not overwrite the trade's change") |
| TRADE-107 | MUST | **A locked deck left short by a rebase is unlocked.** When TRADE-106 leaves a locked deck holding less than it needs (for example, it was locked on a device the server hadn't heard from, and the trade took a copy from it), that deck is unlocked and named in the COPY-065 notice ("'`<deck name>`' is no longer locked."), as SPEC-015 COPY-056 does for changes from another device. | *default, proposed* (follows COPY-056, COPY-065) |
| TRADE-108 | MUST | **Residual risks** (stated, accepted, *default, proposed*): (a) two devices of the **same** user editing the same item still follow SYNC-042's "newer wins", as today, and trades add no new loss to it; (b) a device offline for longer than a receipt lives (365 days, TRADE-057) falls back to the normal merge; (c) a local change that conflicts physically with the trade (the giver deleted the same copies offline) ends at 0, not below. | design rule |
| TRADE-109 | MUST | **Tests** for TRADE-101 to TRADE-107: unit tests in `web/` for `rebaseOnReceipt()` and the merge's cases (a) to (d), for each item kind (card, placement, deck copies, wishlist entry); and one functions-emulator test that runs a real `acceptTrade` against a fake client log holding a pending edit (TRADE-163; ACs 11 to 13). | design rule |

### I. Badge, lists, history and notices
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-110 | MUST | **Badge.** The trades part of the badge counts the user's trades with `status == 'pending'` **and** `awaiting == me`. The Friends nav badge (the sidebar item, and the account-menu entry on phones) shows that number plus SPEC-018's pending friend requests. SPEC-018 owns the total and how the badge looks. The source is **one `onSnapshot` listener**: `trades` where `parties` array-contains me and `status == 'pending'`, ordered by `updatedAt` descending. It also feeds the open lists (TRADE-111) and TRADE-103. It needs the composite index **`trades: parties ARRAY_CONTAINS, status ASC, updatedAt DESC`** (TRADE-161). The listener runs while the user is signed in with a username, and stops at sign-out, at account deletion and when the user leaves the account. | *RJ* ("The friend gets a badge"; "A badge shows pending requests and trades"); listener Plan; query and index *default, proposed* |
| TRADE-111 | MUST | **The Trades section** has three groups: **"Your turn"** (awaiting me), **"Waiting for `<friend>`"**, shown under the heading "Waiting for them" (awaiting the friend), and **"Closed"**. Each row shows the friend's name, "You send `<a>` · You get `<b>`" (copies) or "· a gift", "Round `<n>`", and the date of `updatedAt` (closed: `closedAt`). Closed rows read **"Accepted"**, **"You declined"** / **"Declined by `<friend>`"**, **"You cancelled"** / **"Cancelled by `<friend>`"**, **"Cancelled: you're no longer friends"** or **"Cancelled: account deleted"**. The open groups come from TRADE-110's listener, newest first. "Closed" is read once each time the section opens: `parties` array-contains me, `status` in `['accepted', 'declined', 'cancelled']`, ordered by `closedAt` descending, limit 50, with **Show more** for the next 50. That needs the index **`trades: parties ARRAY_CONTAINS, status ASC, closedAt DESC`**. Empty state: "No trades yet. Start one from a friend's row or from their wishlist." | *default, proposed* |
| TRADE-112 | MUST | **Trade detail and history.** The detail shows the current revision (TRADE-018) and a **History** list from `history[]`, newest first: "Round `<n>` · `<name>` proposed" / "countered" / "accepted" / "declined" / "cancelled" with the date, where `<name>` is "You" for the viewer. Rounds that still have their lines expand to show "`<name>` sends" / "`<name>` gets" relative to that entry's author. Compacted rounds show "Offer details not kept" (TRADE-056). | Plan (per-trade revision history); *default, proposed* |
| TRADE-113 | MUST | **Notices** (top, SYNC-161; *default, proposed* wording). For the person acting: "Trade sent to `<friend>`."; "Counter-offer sent to `<friend>`."; "Trade declined."; "Trade cancelled."; and on accept "Trade accepted. Your collection is updated." plus, for each of the caller's decks left short, " `<deck>` is now `<m>` cop(y/ies) short." (as COPY-023), plus the WISH-074 sentence when entries left the caller's wishlist. For the other party, from the listener while the app is open: "`<friend>` accepted your trade." (with the same deck and wishlist sentences after its TRADE-103 sync, taken from their receipt), "`<friend>` declined your trade.", "`<friend>` sent a counter-offer." and "`<friend>` cancelled the trade." Each notice has **View**, which opens the trade. | *default, proposed* |
| TRADE-114 | MUST | **After accept, each party sees their own places only.** The trade detail shows "Taken from: Card Inbox 1, Trade binder 1, Jinx Aggro 1" and "Added to Card Inbox", read from that user's **own** receipt. The friend's folder and deck names are never shown or sent to the other party. | *default, proposed* (follows SPEC-018's hide model) |
| TRADE-115 | MUST | **Live updates.** An open trade screen whose trade changes under it (a counter, a cancel, a close) shows "This trade changed." with **Show latest**, and disables its actions until the user presses it. The STALE_REVISION check (TRADE-060 (6)) is the server-side backstop. | *default, proposed* |

### J. When a friendship or an account ends
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-130 | MUST | **Removing a friend cancels their open trades.** SPEC-018's remove-friend function also sets every `pending` trade between the two users to `cancelled` with `cancelReason: 'unfriended'`, `awaiting: null`, `closedAt`, `expireAt`, and a `history` entry `{ by: 'system', action: 'cancelled', reason: 'unfriended' }`, in the same transaction or batch as the edge removal. After that, any action on those trades fails with `TRADE_CLOSED`, and `proposeTrade` fails with `NOT_FRIENDS` (TRADE-060 (8)). | Plan (friendship checked; cleanup); *default, proposed* |
| TRADE-131 | MUST | **Account deletion.** The account-deletion function (ADR-0012, SPEC-018) cancels the user's `pending` trades (`cancelReason: 'accountDeleted'`, as TRADE-130), deletes the user's `tradeReceipts`, and in every trade that names the user removes their uid from `parties`, `initiator`, `proposer`, `awaiting` and every `history[].by` (replaced by `'deleted'`), and sets their `partyNames` entry to `null`. The **other party keeps the trade in their history** as "Deleted account" until it expires (TRADE-057). A trade with no party left is deleted. | Plan ("A function cleans up ... open trades"); anonymising *default, proposed* (Open question 3) |

### K. Limits
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-140 | MUST | **Limits:** at most **50 lines per side**; **1 to 99 copies per line**; at least 1 card in total (TRADE-034); at most **5 open trades between the same two users** (either direction); at most **50 open trades per user**, counting both roles. Revisions: no limit (TRADE-037). The trade screen enforces these before sending: no 51st line, stepper max 99. | *default, proposed* (Open question 7) |
| TRADE-141 | MUST | **The limits are the server's.** The callables enforce TRADE-140 even when a client doesn't, and the TRADE-160 rules keep clients from writing trades. | design rule |

### L. Messages
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-150 | MUST | **Error messages** (plain English; the client builds them from `details`, TRADE-066; wording *default, proposed*). A card in a message is "`<card name>` · `<printing label>`" ("`<card name>` · no printing" for `u`). Lists use commas and "and", and after three items read "and `<n>` more". The table below gives each reason. Unknown or `internal` errors show the last row. | *default, proposed* |

| Reason | `HttpsError` code | Message |
|---|---|---|
| `UNAUTHENTICATED` | `unauthenticated` | "Sign in to trade." |
| `NO_USERNAME` | `failed-precondition` | "Pick a username before you trade. You can set one in the account menu." |
| `SELF_TRADE` | `invalid-argument` | "You can't trade with yourself." |
| `NOT_FRIENDS` | `failed-precondition` | "You can only trade with friends." |
| `NOT_FOUND` | `not-found` | "This trade isn't available any more." |
| `TRADE_CLOSED` | `failed-precondition` | by status: "This trade was already accepted." / "This trade was declined." / "This trade was cancelled." |
| `STALE_REVISION` | `aborted` | "This trade changed while you had it open. Here's the latest version." (the screen reloads the trade) |
| `NOT_YOUR_TURN` | `failed-precondition` | "It's `<friend>`'s turn to answer this trade." |
| `NOT_PROPOSER` | `failed-precondition` | "Only `<friend>` can cancel this trade. You can decline it instead." |
| `EMPTY_TRADE` | `invalid-argument` | "Add at least one card to the trade." |
| `RECEIVING_REQUIRED` | `invalid-argument` | "Add a card you'd like from `<friend>`, or tick They send nothing." |
| `GIFT_WITH_RECEIVING` | `invalid-argument` | "They send nothing is ticked, so Receiving must be empty." |
| `NO_CHANGE` | `invalid-argument` | "This counter-offer is the same as the trade. Accept it instead, or change a card." |
| `BAD_LINE` | `invalid-argument` | "Something in this trade isn't right. Reload the page and try again." |
| `TOO_MANY_LINES` | `invalid-argument` | "A trade can have up to 50 different cards on each side." |
| `COUNT_TOO_HIGH` | `invalid-argument` | "You can trade up to 99 copies of one printing at a time." |
| `TOO_MANY_OPEN_PAIR` | `resource-exhausted` | "You already have 5 open trades with `<friend>`. Finish or cancel one first." |
| `TOO_MANY_OPEN_USER` | `resource-exhausted` | "You have 50 open trades. Finish or cancel some first." (for the friend's limit: "`<friend>` has too many open trades right now.") |
| `SENDING_UNAVAILABLE` | `failed-precondition` | "You don't have enough copies to send: `<card>` (you can send `<a>`)…" |
| `RECEIVING_UNAVAILABLE` | `failed-precondition` | "`<friend>` doesn't have enough copies to trade: `<card>` (`<v>` available)…" (v from TRADE-082) |
| `ACCEPT_UNAVAILABLE` | `failed-precondition` | "This trade can't go ahead, so nothing changed." + " You no longer have enough of: `<card>` (you have `<a>`)…" and/or " `<friend>` no longer has enough of: `<card>`…" (no counts for the friend) + " You can counter or decline it." |
| `DATA_NOT_READY` | `failed-precondition` | own data: "Your cards couldn't be read, so this trade can't go ahead right now. Open your Collection, then try again."; friend's: "`<friend>`'s cards can't be traded right now. Try again later." |
| `TOO_LARGE` | `resource-exhausted` | "This trade would make a collection too large to sync, so nothing changed." |
| `OFFLINE` (client) | — | "You're offline. Connect to the internet to trade." |
| `NOT_SYNCED` (client, TRADE-101) | — | "Your latest changes haven't synced yet, so nothing was sent. Try again in a moment." |
| other / `internal` / `unavailable` / `deadline-exceeded` | — | "Couldn't reach Rift Builder, so nothing changed. Try again." |

### M. Rules, indexes, shared logic and tests
| ID | Level | Requirement | Source |
|---|---|---|---|
| TRADE-160 | MUST | **Firestore rules.** `trades/{tradeId}`: `get` and `list` only when `request.auth.uid in resource.data.parties`; `create`, `update` and `delete` are always denied. `users/{uid}/tradeReceipts/{tradeId}`: `get` and `list` for the owner only; writes always denied. Functions write through the Admin SDK, which bypasses the rules. TRADE-110's and TRADE-111's queries filter on `parties` array-contains the caller, so the rules allow them. | Plan ("readable by both parties, written only by functions") |
| TRADE-161 | MUST | **Indexes** in `firestore.indexes.json`: `trades` (`parties` ARRAY_CONTAINS, `status` ASC, `updatedAt` DESC) for the listener (TRADE-110), and `trades` (`parties` ARRAY_CONTAINS, `status` ASC, `closedAt` DESC) for the Closed list (TRADE-111). `history` is exempt from single-field indexing (it is large and never queried). The receipts query (TRADE-105) is a single-field `syncedAt` range and needs no composite index. | Plan (composite index); *default, proposed* |
| TRADE-162 | MUST | **One copy of the logic.** These pure functions live in the repo-root shared folder (H-836) and are imported by both `web/` and `functions/`: `tradeAvailability()` (available and in-locked counts), `allowedReceive()` (TRADE-019), `planTradeAccept()` (TRADE-091 to TRADE-094: the removals, the additions, the arrivals, the deltas and the stamps, as one result with no writes), `rebaseOnReceipt()` (TRADE-106), plus SPEC-016's `applyArrivals()` and SPEC-018's visibility function. They need no card data. Same inputs, same output. | Plan ("Shared pure logic") |
| TRADE-163 | MUST | **Where it's tested.** (a) **Unit tests in `web/`** (`cd web; npm test`), named by TRADE ID: picker counts, the Send-button rules, the counter pre-fill, the error-message building, `planTradeAccept()`, `allowedReceive()`, `rebaseOnReceipt()` and the merge cases. (b) **Rules tests** (`cd web; npm run test:rules`, Java 21): TRADE-160. (c) **Functions emulator tests** (`npm run test:functions`, H-836, on the functions, Firestore and auth emulators): every callable, every error reason, idempotency, concurrency, the accept transaction's writes, and that it writes nothing on failure. (d) **A two-user Playwright e2e on the emulators** (the plan's Verification): A and B sign up and become friends, B offers a trade from A's wishlist, A counters, B accepts, both collections and Card Inboxes update, and the badges clear. | Plan ("Verification") |

## Data contract
```ts
// shapes only; no implementation
import type { CardKey, StoredCollection } from './collection-import';   // SPEC-003
import type { CopyKey } from './physical-copies';                       // SPEC-015: PrintingId | 'u'
import type { WishlistEntryId } from './wishlist';                      // SPEC-016

type Uid = string;
type Ms = number;                               // integer ms since the epoch
type Timestamp = unknown;                       // Firestore Timestamp (server time)
type TradeId = string;                          // 20 chars [0-9A-Za-z], made by the proposing client (TRADE-061)
type TradeStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
type CancelReason = 'byProposer' | 'unfriended' | 'accountDeleted';

interface TradeLine {                           // TRADE-053
  cardKey: CardKey;
  copyKey: CopyKey;                             // a printingId, or 'u' (no known printing)
  count: number;                                // integer 1..99
}

interface TradeHistoryEntry {                   // TRADE-055, TRADE-056
  revision: number;
  by: Uid | 'system' | 'deleted';
  action: 'proposed' | 'countered' | 'accepted' | 'declined' | 'cancelled';
  at: Timestamp;
  reason?: CancelReason;
  sending?: TradeLine[];                        // proposed / countered only, relative to `by`; dropped by compaction
  receiving?: TradeLine[];
  oneWay?: boolean;
}

interface TradeDoc {                            // trades/{tradeId} (TRADE-050)
  schemaVersion: 1;
  parties: Uid[];                               // both uids, sorted; one after an account deletion (TRADE-131)
  partyNames: Record<Uid, string | null>;       // username at the latest action; null = deleted account
  initiator: Uid | 'deleted';                   // author of revision 1
  proposer: Uid | 'deleted';                    // author of the current (or final) revision
  awaiting: Uid | null;                         // the other party while pending; null when closed
  status: TradeStatus;
  cancelReason: CancelReason | null;
  revision: number;                             // 1, then +1 per counter
  sending: TradeLine[];                         // proposer gives (TRADE-051)
  receiving: TradeLine[];                       // proposer gets from awaiting; [] when oneWay
  oneWay: boolean;                              // "They send nothing"
  history: TradeHistoryEntry[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
  closedAt: Timestamp | null;
  expireAt: Timestamp | null;                   // closedAt + 365 days (TRADE-057)
}

type PlaceRef = { kind: 'none' } | { kind: 'folder'; folderId: string } | { kind: 'deck'; deckId: string }; // SPEC-015

interface TradeReceipt {                        // users/{uid}/tradeReceipts/{tradeId} (TRADE-058, TRADE-104)
  schemaVersion: 1;
  tradeId: TradeId;
  revision: number;
  stamp: Ms;                                    // S (TRADE-095)
  syncedAt: Timestamp;
  docs: string[];                               // 'collection' | 'folders' | 'wishlist' | 'deck:<id>' written for this user
  deltas: {
    cards: Record<CardKey, { q: number; p: Record<string, number> }>;               // signed
    placements: Record<string /* folderId|cardKey */, Record<CopyKey, number>>;     // signed
    decks: Record<string /* deckId */, Record<CardKey, Record<CopyKey, number>>>;   // signed
    wishlist: Record<WishlistEntryId, { want: number /* signed */; removed: boolean }>;
  };
  sent: TradeLine[];
  received: TradeLine[];
  taken: { place: PlaceRef; cardKey: CardKey; copyKey: CopyKey; count: number }[]; // own places only (TRADE-114)
  wishlistRemoved: number;                      // e for the WISH-074 sentence
  decksShort: { deckId: string; deckName: string; cardKey: CardKey; missing: number }[];
  expireAt: Timestamp;
}

// Callables (TRADE-061..065). Lines are relative to the caller.
interface ProposeTradeInput { tradeId: TradeId; friendUid: Uid; sending: TradeLine[]; receiving: TradeLine[]; oneWay: boolean; }
interface CounterTradeInput { tradeId: TradeId; expectedRevision: number; sending: TradeLine[]; receiving: TradeLine[]; oneWay: boolean; }
interface TradeActionInput { tradeId: TradeId; expectedRevision: number; }        // accept, decline, cancel
interface TradeResult { tradeId: TradeId; revision: number; status: TradeStatus; }
interface AcceptTradeResult extends TradeResult { receipt: Omit<TradeReceipt, 'deltas'>; }

type TradeErrorReason =
  | 'UNAUTHENTICATED' | 'NO_USERNAME' | 'SELF_TRADE' | 'NOT_FRIENDS' | 'NOT_FOUND' | 'TRADE_CLOSED'
  | 'STALE_REVISION' | 'NOT_YOUR_TURN' | 'NOT_PROPOSER' | 'EMPTY_TRADE' | 'RECEIVING_REQUIRED'
  | 'GIFT_WITH_RECEIVING' | 'NO_CHANGE' | 'BAD_LINE' | 'TOO_MANY_LINES' | 'COUNT_TOO_HIGH'
  | 'TOO_MANY_OPEN_PAIR' | 'TOO_MANY_OPEN_USER' | 'SENDING_UNAVAILABLE' | 'RECEIVING_UNAVAILABLE'
  | 'ACCEPT_UNAVAILABLE' | 'DATA_NOT_READY' | 'TOO_LARGE';

interface TradeErrorDetails {                   // TRADE-066
  reason: TradeErrorReason;
  status?: TradeStatus;                         // TRADE_CLOSED
  whose?: 'self' | 'friend';                    // DATA_NOT_READY, TOO_MANY_OPEN_USER
  lines?: { side: 'self' | 'friend'; cardKey: CardKey; copyKey: CopyKey; available: number | null }[]; // null = not shown (friend at accept)
}

// Shared pure functions (TRADE-162). PlacesInput: SPEC-015 (the catalog part is not needed here).
declare function tradeAvailability(u: { collection: StoredCollection; folders: unknown; decks: unknown[]; locks: unknown },
  cardKey: CardKey, copyKey: CopyKey): { owned: number; inLockedDecks: number; inUnreadableDecks: number; available: number };
declare function allowedReceive(visibleAvailable: number, available: number, offeredBefore: number): number;
declare function planTradeAccept(input: unknown /* both users' docs + the trade + S */):
  | { ok: true; writes: unknown; receipts: Record<Uid, TradeReceipt> }
  | { ok: false; short: NonNullable<TradeErrorDetails['lines']> };
declare function rebaseOnReceipt(local: unknown, cloud: unknown, log: unknown, receipt: TradeReceipt, now: Ms): unknown;
```

## Acceptance criteria
**Example data, unless an AC says otherwise.** Users **Ari** (uid `a`) and **Bea** (uid `b`) are friends and both have usernames. **Ari** owns 5 **Ion Arc** `OGN-012`: 1 in Card Inbox, 1 in folder **Main binder** (Binder, used for decks, created 2026-12-01), 1 in folder **Trade binder** (Box, **not** used for decks, created 2026-12-02), 1 held by deck **Jinx Aggro** (unlocked, needs 2 Ion Arc) and 1 held by deck **Kennen Tempo** (**locked**). So available(Ari, Ion Arc, OGN-012) = 4. **Bea** owns 2 **Lightning Rush** `OGN-030`, both in Card Inbox, and no Ion Arc. Bea's wishlist has an Ion Arc **Any** entry, "Want 2", not deck-linked. Nothing is hidden. Every trade starts with no open trades between them.

1. **Start from a wishlist card (TRADE-004, 011, 014, 015).** **Given** the example, **When** Ari opens Bea's wishlist and presses **Trade** on Ion Arc, **Then** the trade screen shows Sending "Ion Arc · OGN-012" ×2 (min(want 2, available 4)), Receiving is empty, "They send nothing" is unticked, and **Send trade** is `aria-disabled` with "Add a card you'd like from Bea, or tick They send nothing." The Sending picker's Ion Arc result reads "4 available · 1 in locked decks". *Tested:* web unit (pre-fill, button rules) and e2e.
2. **Propose (TRADE-061, 031, 050, 110).** **Given** AC 1, **When** Ari adds Receiving "Lightning Rush · OGN-030" ×1 and presses Send trade, **Then** `trades/{id}` holds revision 1, `proposer` = `initiator` = `a`, `awaiting` = `b`, `status` `pending`, `sending` [Ion Arc OGN-012 ×2], `receiving` [Lightning Rush OGN-030 ×1], `oneWay` false and one `proposed` history entry; no collection document of either user changed; Bea's badge counts 1 trade; Ari sees "Trade sent to Bea." *Tested:* functions emulator, e2e.
3. **A locked deck's copy can't be sent (TRADE-080, 081, 150).** **Given** the example, **When** `proposeTrade` is called with Sending Ion Arc OGN-012 ×5, **Then** it fails with `failed-precondition` and `SENDING_UNAVAILABLE` (`available: 4`), the client shows "You don't have enough copies to send: Ion Arc · OGN-012 (you can send 4).", and no trade document exists. *Tested:* functions emulator, web unit (message).
4. **Gift checkbox (TRADE-014, 034).** **Given** an empty Receiving, **When** Ari ticks "They send nothing" and sends Ion Arc ×1, **Then** the trade has `oneWay: true` and `receiving: []`. **When** `proposeTrade` is called with `oneWay: true` and a Receiving line, **Then** it fails with `GIFT_WITH_RECEIVING`. With `oneWay: false` and no Receiving line, it fails with `RECEIVING_REQUIRED`. **Given** Receiving holds a line, **Then** the checkbox is `aria-disabled` with "Remove the cards in Receiving to make this a gift." *Tested:* functions emulator, web unit.
5. **Counter swaps the roles (TRADE-019, 030, 031, 062).** **Given** AC 2's trade, **When** Bea presses **Counter**, **Then** her screen opens with "You send: Lightning Rush · OGN-030 ×1" and "You get: Ion Arc · OGN-012 ×2". **When** she changes "You get" to ×4 and sends, **Then** the trade reads revision 2, `status` `pending`, `proposer` `b`, `awaiting` `a`, `sending` [Lightning Rush ×1], `receiving` [Ion Arc OGN-012 ×4], and `history` holds `proposed` (by `a`) and `countered` (by `b`). Ari's badge counts 1 and Bea's 0. A counter that only swaps revision 1 back fails with `NO_CHANGE`. *Tested:* functions emulator, web unit (pre-fill), e2e.
6. **Turn and revision checks (TRADE-060, 032).** **Given** AC 5's revision 2, **When** Bea calls `acceptTrade`, **Then** it fails with `NOT_YOUR_TURN` ("It's Ari's turn to answer this trade."). **When** Ari calls `acceptTrade` with `expectedRevision: 1`, **Then** it fails with `STALE_REVISION`. **When** Ari calls `cancelTrade`, **Then** it fails with `NOT_PROPOSER`. **When** a user who is not a party calls any action on the trade, **Then** it fails with `NOT_FOUND`. *Tested:* functions emulator.
7. **Accept moves the copies (TRADE-090 to 096, 113).** **Given** AC 5's revision 2, **When** Ari accepts, **Then** in one transaction: Ari's Ion Arc `quantity` goes 5 → 1, taken from Card Inbox 1, then Trade binder 1 (not used for decks, so first), then Main binder 1, then Jinx Aggro 1. Kennen Tempo (locked) still holds 1, and Jinx Aggro's Ion Arc reads "0 of 2" (missing 2) while staying unlocked. Ari's Lightning Rush OGN-030 `quantity` is 1, in Card Inbox. Bea's Lightning Rush is 1 (Card Inbox), her Ion Arc is OGN-012 ×4 in Card Inbox, and her Ion Arc wishlist entry is a tombstone (4 ≥ 2). The trade is `accepted` with `closedAt` set. Every written item carries the same stamp S, and every written document has `syncedAt` = the commit's server time. Ari sees "Trade accepted. Your collection is updated. Jinx Aggro is now 2 copies short." After both clients sync, both badges show 0. *Tested:* functions emulator (documents), e2e (screens).
8. **A failed accept changes nothing (TRADE-099, 150).** **Given** AC 5's revision 2, and Ari deletes 1 Ion Arc from Card Inbox (COPY-073) and that syncs, **When** Ari accepts, **Then** it fails with `ACCEPT_UNAVAILABLE` and the message "This trade can't go ahead, so nothing changed. You no longer have enough of: Ion Arc · OGN-012 (you have 3). You can counter or decline it."; every document of both users is byte-for-byte unchanged; the trade is still `pending`, revision 2, awaiting `a`. **Given** instead Bea deleted both Lightning Rush, **Then** the message reads "… Bea no longer has enough of: Lightning Rush · OGN-030. …" with no count. *Tested:* functions emulator, web unit (message).
9. **Hidden cards (TRADE-012, 019, 081, 082, 083).** **Given** Bea hides Lightning Rush (SPEC-018), **Then** Ari's friend view and Receiving picker don't list it. **When** `proposeTrade` asks for Lightning Rush ×1 from Bea, **Then** the response is `RECEIVING_UNAVAILABLE` with `available: 0`, **identical** to the response when Bea owns no Lightning Rush. **Given** instead AC 2's trade was open before Bea hid the card, **Then** Bea can still accept it and Lightning Rush moves. **Given** Bea counters with Lightning Rush in her own Sending, **Then** Ari can counter back keeping Lightning Rush in his Receiving (allowedReceive). *Tested:* functions emulator.
10. **Unfriending cancels (TRADE-130).** **Given** AC 2's open trade, **When** Bea removes Ari as a friend, **Then** the trade is `cancelled` with `cancelReason: 'unfriended'` and a `system` history entry. Ari's Closed group shows "Cancelled: you're no longer friends". Ari's `acceptTrade` or `cancelTrade` fails with `TRADE_CLOSED` ("This trade was cancelled."), and his new `proposeTrade` to Bea fails with `NOT_FRIENDS`. *Tested:* functions emulator.
11. **Rebase: unpushed edit before the accept (TRADE-104 to 106).** **Given** Bea's device imported 1 Ion Arc OGN-012 offline before AC 7's accept (pending, `q` 1, stamped before S), and the accept wrote Bea's cloud Ion Arc `q` 4 at S, **When** Bea's device pulls, **Then** the receipt arrives in the same pull, Ion Arc becomes `q` 5 / `p` {OGN-012: 5}, stamped newer than S and pending, the push writes 5, and the cloud ends at 5. Neither the import nor the trade is lost. *Tested:* web unit (`rebaseOnReceipt`, merge case (a)), functions emulator integration.
12. **Rebase: a blind push after the accept (TRADE-106 (c)).** **Given** Bea's device pulled 10 s before AC 7's accept, and then, before any pull, Bea deletes 1 Lightning Rush (local `q` 2 → 1) and the debounced push writes `q` 1 over the trade's `q` 1 (no pull, because under 60 s), **When** Bea's device next pulls, **Then** the cloud Lightning Rush is its own last push (same stamp and hash), so it becomes 1 + (−1) = 0, a tombstone, pending and pushed. The cloud ends at 0. *Tested:* web unit (merge case (c)).
13. **No rebase without a local change (TRADE-106 (b)).** **Given** Ari's second device has no pending item, **When** it pulls after AC 7, **Then** it takes the cloud values, marks the receipt merged, and pushes nothing for those items. *Tested:* web unit.
14. **Badge and lists (TRADE-110, 111).** **Given** Bea has 2 trades awaiting her, 1 awaiting Ari and 3 closed trades, **Then** the trades part of her badge is 2, "Your turn" lists 2, "Waiting for them" lists 1 and "Closed" lists 3, newest `closedAt` first. **When** she declines one, **Then** the badge shows 1 without a reload. *Tested:* e2e on emulators; the queries with the TRADE-161 indexes in the emulator.
15. **Decline and cancel (TRADE-033, 064, 065).** **Given** an open trade awaiting Bea, **When** she presses Decline, **Then** "Decline Ari's trade? They can't answer it after this." offers Decline / Counter instead / Cancel, and Decline closes it as `declined`. **Given** a trade Ari proposed and still awaiting Bea, **When** Ari cancels, **Then** it is `cancelled` with `byProposer`; Bea's screen shows no Cancel. *Tested:* functions emulator, e2e.
16. **Limits (TRADE-140).** **When** a side has 51 lines, **Then** `TOO_MANY_LINES`; a count of 100 gives `COUNT_TOO_HIGH`; a 6th open trade between Ari and Bea gives `TOO_MANY_OPEN_PAIR`. *Tested:* functions emulator, web unit (screen caps).
17. **Idempotent retries (TRADE-061, 063).** **When** `proposeTrade` is called twice with the same `tradeId`, **Then** there is one trade document and both calls return revision 1. **When** `acceptTrade` is retried after it succeeded, **Then** it returns the same result and no document is written a second time (the stamps are unchanged). *Tested:* functions emulator.
18. **Concurrent actions (TRADE-060).** **Given** revision 2 awaiting Ari, **When** Ari's `acceptTrade` and Bea's `cancelTrade` on revision 2 run at the same time, **Then** exactly one succeeds and the other fails with `TRADE_CLOSED`; collections change only if the accept won. *Tested:* functions emulator.
19. **Wishlist on a printing swap (TRADE-094).** **Given** Bea has a **specific** entry for Ion Arc `OGN-012a`, "Want 1", owns 1 OGN-012, and Ari owns 1 OGN-012a in Card Inbox, **When** a trade where Bea sends Ion Arc OGN-012 ×1 and gets OGN-012a ×1 is accepted, **Then** Bea's Ion Arc `quantity` stays 1 and the entry leaves her wishlist. *Tested:* web unit (`planTradeAccept`), functions emulator.
20. **Rules (TRADE-160).** **Then** a party can `get` their trade and run the TRADE-110 and TRADE-111 queries; a third user's `get` is denied; `create`, `update` and `delete` on `trades/` are denied for everyone, parties included; `tradeReceipts` can be read by its owner only and written by no client. *Tested:* `npm run test:rules`.
21. **Account deletion (TRADE-131).** **Given** AC 2's open trade and one accepted trade, **When** Ari deletes his account, **Then** the open trade is `cancelled` (`accountDeleted`), both trades list only `b` in `parties`, and `partyNames.a` is `null`. Bea's Closed group shows them with "Deleted account", and Ari's receipts are gone. *Tested:* functions emulator.
22. **History compaction (TRADE-056, 112).** **Given** a trade countered 25 times, **Then** the newest 20 `proposed` / `countered` entries keep their lines, the older ones don't, and the detail shows "Offer details not kept" for rounds 1 to 6. *Tested:* functions emulator, web unit.
23. **The two-user e2e (TRADE-163 (d)).** **Given** two fresh accounts on the emulators, **When** A and B become friends, B offers a trade from A's wishlist, A counters and B accepts, **Then** both collections and both Card Inboxes show the moved copies, A's wishlist counted down, and both badges are clear. *Tested:* Playwright, two browser contexts.

## Impacts on other notes (for their owners; not edited here)
- **[[Wishlist]] SPEC-016:** WISH-070 and WISH-075 name only a collection import commit as an arrival. Add "a trade accepted on the server (SPEC-019 TRADE-094)", with `before` = after the trade's removals. WISH-075's "a sync pull never runs the update" still holds, because the server ran it.
- **[[Accounts and Sync]] SPEC-010:** the receipts query, its `receipts` cursor and its order after the state and deck queries (TRADE-105); the rebase rule as a new SYNC-041 exception (TRADE-106, TRADE-107); `flush()` before and `syncNow()` after the trade calls (TRADE-101 to TRADE-103); account deletion runs the TRADE-131 function; the privacy notice must say that trades are stored and that the other party keeps an anonymised record after deletion.
- **[[Friends and Visibility]] SPEC-018:** `getFriendView` returns, per (card, copy key), the visible count and the visible count in locked decks (TRADE-012); the visibility function is shared code (TRADE-162); remove-friend cancels open trades (TRADE-130); the Friends badge adds TRADE-110's count.
- **[[Firestore Data Shape]]** and **ADR-0012:** `trades/{tradeId}`, `users/{uid}/tradeReceipts/{tradeId}`, the two indexes, TTL on `expireAt`, the five callables, the accept transaction's reads and writes, and the size estimate (TRADE-056).

## Out of scope
- Trading with someone who isn't a friend, public trade lists, and matching strangers' wishlists.
- Prices, card values, trade fairness scores, ratings and payments.
- Shipping, tracking and confirming that the cards arrived. Accept means it's done (TRADE-002).
- Accepting only part of a trade (per-line accept), and chat or messages on a trade.
- Reserving copies for an open trade (TRADE-035; Open question 4).
- Choosing where received copies go. They always land in Card Inbox (RJ-approved default), and the user moves them afterwards.

## Open questions / BLOCKED
Nothing is BLOCKED. Everything below is *default, proposed* and waits on RJ. RJ's own decisions are in "RJ decided" above.
1. **Asking without giving:** may a revision have an **empty Sending side** (TRADE-015)? Default: yes.
2. **Retention:** closed trades and receipts are deleted **365 days** after closing (TRADE-057). Keep, shorten or keep forever?
3. **Account deletion:** the other party keeps an **anonymised** copy of their trades with the deleted user ("Deleted account") until expiry (TRADE-131). Or should the trades be deleted for both?
4. **Reserving:** proposing doesn't reserve copies (TRADE-035), so a copy can be in several open trades and the first accept wins. OK?
5. **Hiding after proposing:** a trade already open stays valid if a card in it is hidden later (TRADE-083). OK?
6. **Status model:** "countered" is a history action on a `pending` trade, not a status (TRADE-030; the H-835 board row listed it as a state). OK?
7. **Limits:** 50 lines per side, 99 per line, 5 open trades per pair, 50 open per user (TRADE-140).
8. **No Undo** of an accepted trade (TRADE-036). The friends make a new trade to reverse it.
9. **Order inside "folders" and "unlocked decks"** when sending (TRADE-091): folders not used for decks first, newest first; then decks least recently changed first. This follows the RJ-approved Replace-import defaults (COPY-062). RJ approved "Card Inbox, then folders, then unlocked decks", not the order inside them.
10. **A counter identical to the offer** is refused with "Accept it instead" (TRADE-062). OK?
11. **Wording** of the screen, the notices and the TRADE-150 messages.

## Changelog
- 0.1 (H-835, 2026-12-04): first draft from [[Plan Friends and Trades]] (RJ 2026-12-04 and his "All the proposed defaults are good and i agree with them"). Sections A to M, TRADE-001 to TRADE-163, ACs 1 to 23, Open questions 1 to 11. The sync-safety finding comes from reading `merge.ts`, `push-plan.ts`, `sync-engine.ts` and the Firestore adapter on 2026-12-04. It requires receipts and a per-key rebase (TRADE-104 to TRADE-107). Build: H-834 (after H-831 to H-833 and H-836).
