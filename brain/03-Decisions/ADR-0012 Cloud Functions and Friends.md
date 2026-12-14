---
tags: [adr, firebase, functions, friends, data]
status: accepted
date: 2026-12-04
approved: "RJ 2026-12-04, chat, plan approved ([[Plan Friends and Trades]])"
board: H-829
sources:
  - url: https://firebase.google.com/docs/functions/locations
    tier: official
    read: 2026-12-04
  - url: https://firebase.google.com/docs/functions/callable
    tier: official
    read: 2026-12-04
  - url: https://firebase.google.com/pricing
    tier: official
    read: 2026-12-04
  - url: https://firebase.google.com/docs/firestore/pricing
    tier: official
    read: 2026-12-04
  - url: https://firebase.google.com/docs/firestore/security/get-started
    tier: official
    read: 2026-12-04
---
# ADR-0012: Cloud Functions and Friends

## Summary
> Read this first.

- **Accepted** (RJ, 2026-12-04, chat: he approved [[Plan Friends and Trades]]). Blaze is active and Cloud Functions are in.
- A repo-root **`functions/`** codebase of **callable** functions (TypeScript, firebase-functions 2nd gen, firebase-admin), deployed in **`us-south1`**, the Firestore region (2nd gen supports it, official page read 2026-12-04).
- New data: `usernames/{normalizedName}`, `friendRequests/{id}`, `users/{uid}/friends/{friendUid}`, `users/{uid}/state/sharing`, `trades/{tradeId}`. **Clients write only `state/sharing`**; the functions write the rest with the Admin SDK.
- A friend's data reaches the viewer only through **`getFriendView`**, which strips hidden decks, folders and cards **on the server**. Hidden items never reach the viewer's browser.
- Visibility, copy add and remove, and the trade move plan are **pure TypeScript written once**, imported by `web/` and `functions/`.
- Account deletion also removes friend edges, requests, the username claim and open trades.
- Specs: [[Accounts and Sync]] (SPEC-010 0.28.3: 0.27 unique usernames; 0.28 the trade sync, H-886, H-887; 0.28.3 only SYNC-161 (the banner exception and notices over dialogs, H-935); 0.28.2 only SYNC-150 (h)'s nav icon, H-823), [[Friends and Visibility]] (SPEC-018), [[Trades]] (SPEC-019 0.1.5, H-835). Data shapes: [[Firestore Data Shape]].

## Context
Rift Builder runs client-only: the browser reads and writes its own user's documents under `users/{uid}`, and the rules allow only the owner ([[ADR-0007 Firebase Accounts and Firestore]], SPEC-010 SYNC-110…119). RJ wants the app to become social: unique usernames, friends who can see each other's collection, decks and wishlist except what each person hides, and physical trades that update both collections once the other person accepts ([[Plan Friends and Trades]]).

Two things cannot be done from one user's browser alone:
1. **Writing another user's data.** An accepted trade moves copies out of one collection and into another. One user's browser cannot be allowed to write the other user's documents.
2. **Hiding on the server.** If a friend's browser read the friend's documents directly, hidden decks, folders and cards would reach that browser and could be read in DevTools. Rules can allow or deny a whole document, not strip parts of a map inside it.

Uniqueness of usernames needs one place that decides who has a name, which a transaction on a server-written index gives.

**RJ decided (his words, 2026-12-04, as the plan records them):**
- "Our firebase plan is already on blaze... Functions are available."
- "I am open to having cloud functions. We need cloud functions for these functionality."
- "Usernames are now unique per user."
- Friends need a request and an approval; everything is visible by default; decks, folders and single cards can be hidden; hide and lock are independent; trades only between friends, approved before any cards move (the full list is in [[Plan Friends and Trades]]).

**RJ-approved defaults** (RJ: "All the proposed defaults are good and i agree with them", plan approved 2026-12-04): usernames compare case-insensitively after NFC normalization; received cards land in Card Inbox; a sent copy is taken from Card Inbox first, then folders, then unlocked decks; accepting re-checks availability; the receiver's wishlist counts down; for existing duplicate usernames the earliest account keeps the name; friends features need a username.

## Options
1. **Cloud Functions (callables) with the Admin SDK** (chosen). The server checks the caller, the friendship and the hide settings, and writes both sides of a trade in one transaction.
2. **Client-only, wider rules.** Let a friend read the other user's `state` and `decks` documents through rules that check a friend edge. Rejected: rules cannot strip hidden entries inside a document, so hidden items would reach the friend's browser; and a trade would need one browser to write the other user's collection, which rules cannot make safe (the writer controls the content).
3. **Client-only with a published "public copy".** Each user's browser writes a filtered copy of their data for friends to read. Rejected: it doubles storage and writes, it trusts the owner's browser to filter (fine for privacy, since it is their own data) but does not solve trades, and the copy goes stale when the owner's other device changes something.
4. **A separate server** (the `services/` API hosted elsewhere). Rejected: a second host, its own auth checks, and [[ADR-0004 Hosting (Deferred)]] is still open; Functions sit beside Firestore and read the Auth token for us.

## Decision
**Option 1** (RJ, 2026-12-04: "We need cloud functions for these functionality.").

### 1. Plan and region
- **Blaze is active** (RJ: "Our firebase plan is already on blaze... Functions are available."). Cloud Functions are not available on Spark: on the official pricing page every Cloud Functions row in the Spark column reads "Not applicable" (firebase.google.com/pricing, read 2026-12-04).
- **This lifts the Spark-only constraint** of [[ADR-0007 Firebase Accounts and Firestore]] ("No server; fits the free Spark plan") and of [[Firestore Data Shape]] decision 1 ("stay on Spark"). Both notes keep their text as history, with a pointer to this ADR.
- **Region `us-south1`** (Dallas), the same as the Firestore `(default)` database (ADR-0007). The official Functions locations page lists `us-south1` in the Tier 1 table as "2nd gen only" (firebase.google.com/docs/functions/locations, read 2026-12-04; the page showed no "last updated" date). The same page recommends the region closest to the Firestore location, and notes that mismatched locations add latency and cost. The web client must name the region when it gets the Functions instance, because the callable page says a client calling a function outside `us-central1` sets the region at initialization (firebase.google.com/docs/functions/callable, read 2026-12-04).

### 2. The `functions/` codebase
- At the **repo root**, `functions/`, TypeScript, **firebase-functions 2nd gen** callables (`onCall`) and **firebase-admin**. Added to `firebase.json`, the emulator suite and CI (board H-836 scaffolds it). No package version is pinned here: the builder takes the current releases at build time and records them in the code, not in this ADR.
- **Callables only** (no HTTP endpoints, no Firestore triggers in this ADR). Each reads the caller from `request.auth` and refuses an unauthenticated call with `HttpsError('unauthenticated')`; errors are thrown as `HttpsError` with a code and a message, and any other error reaches the client as `internal` (callable page, read 2026-12-04). The import path the page uses is `firebase-functions/https` (it also shows `firebase-functions/v2/https`); the builder picks one and uses it everywhere.
- **The functions:**
  - `claimUsername` (SPEC-010 SYNC-167, SYNC-168).
  - `sendFriendRequest`, `acceptFriendRequest`, `declineFriendRequest`, `cancelFriendRequest`, `removeFriend` (SPEC-018 FRND-010…027).
  - `getFriendView` (SPEC-018 FRND-060…069).
  - `deleteSocialData` (account deletion clean-up, SPEC-010 SYNC-173, SPEC-018 FRND-090).
  - `proposeTrade`, `counterTrade`, `acceptTrade`, `declineTrade`, `cancelTrade` ([[Trades]] SPEC-019).
  - The one-time username migration is a **script** run with admin credentials, not a deployed function (SPEC-010 SYNC-170).
- **App Check** is not decided here. The callable page says App Check is optional and links to its own setup page; whether to enforce it is a later decision (Open question 3).

### 3. Data written by the server
All with the Admin SDK. Server client libraries "bypass all Cloud Firestore Security Rules" (firebase.google.com/docs/firestore/security/get-started, read 2026-12-04), so every function checks the caller itself, and the rules below are what **clients** may do.

| Path | Written by | Client read | Spec |
|---|---|---|---|
| `usernames/{normalizedName}` → `{ uid, name, claimedAt }` | functions only | **none** (no get, no list) | SPEC-010 SYNC-167 |
| `friendRequests/{fromUid}_{toUid}` → `{ from, to, fromName, toName, status, createdAt }` | functions only | the `from` user and the `to` user | SPEC-018 FRND-010 |
| `users/{uid}/friends/{friendUid}` → `{ username, since }` | functions only | the owner `uid` | SPEC-018 FRND-020 |
| `users/{uid}/state/sharing` → `{ hiddenDecks, hiddenFolders, hiddenCards, updatedAt, syncedAt }` | **the owner's client** (the only new client-written document) | the owner | SPEC-018 FRND-040 |
| `trades/{tradeId}` | functions only | the two parties | [[Trades]] SPEC-019 |
| `users/{uid}/tradeReceipts/{tradeId}` (text sync 2026-12-06, H-887; settled in SPEC-019, no decision changed here) | functions only (`acceptTrade`; deleted by `deleteSocialData`) | the owner | [[Trades]] TRADE-058, TRADE-104; read by the sync, SPEC-010 SYNC-040 |
| `users/{uid}.username` (existing field) | **now functions only** (`claimUsername`); clients may no longer change it | the owner | SPEC-010 SYNC-167 |

The trade functions also write the parties' existing `state/collection`, `state/folders`, `state/wishlist` and `decks/{deckId}` documents in one transaction, stamping `syncedAt` with server time so both clients pull the change through the normal cursor (plan; detail in [[Trades]]). (Text sync 2026-12-06, H-887, no decision changed: SPEC-019 TRADE-095 sets state documents' `updatedAt` and decks' `copiesUpdatedAt` to the server stamp S, and writes a deck with one `update()` of `copies`, `copiesUpdatedAt` and `syncedAt`; SPEC-010 0.28 records these as server exceptions, SYNC-011, SYNC-018 (g).)

### 4. The friend view
`getFriendView(friendUid)` checks that the caller has a username and a friend edge to `friendUid`, reads the friend's state documents and decks, applies the hide settings with the shared visibility function, and returns only what may be seen (SPEC-018 FRND-060…069). The viewer's browser never holds the friend's hidden decks, folders or cards, their tags, deck notes or deck history. The result is cached in the viewer's memory for the session, never in browser storage.

### 5. Shared pure logic
Visibility (`buildFriendView`), the username key (`usernameKey`) and check (the SYNC-153 function), copy add and remove (`addCopies`, `removeCopies`, `planRemoval`, `applyArrivals`) and the trade move plan are **pure TypeScript with no Firebase import**, written once in a repo-root shared folder, imported by `web/` and `functions/` through a path alias, and unit-tested once (board H-836 creates the folder). The functions and the client therefore agree on what is hidden and on how copies move.

### 6. Account deletion
SPEC-010 SYNC-096 gains a step: after the client has deleted its own documents and before the Auth user is deleted, it calls `deleteSocialData`, which removes both edges of every friendship, every request from or to the user, the `usernames/` claim, and cancels the user's open trades (SPEC-010 SYNC-173, SPEC-018 FRND-090, [[Trades]]). (Text sync 2026-12-06, H-887: it also deletes the user's trade receipts and anonymises the trades that name them, SPEC-019 TRADE-131, built H-880.) A failure leaves the deletion unfinished, and the existing retry continues from there.

## Consequences
- **Cost on Blaze.** The project now pays for use above the no-cost quotas. Official no-cost limits on Blaze for Cloud Functions: 2M invocations a month, 400K GB-seconds, 200K CPU-seconds and 5 GB outbound networking (firebase.google.com/pricing, read 2026-12-04). The page states that no-cost quotas apply at the project level. **A budget alert is recommended** (Firestore Data Shape decision 1 already suggested one); setting it is RJ's (Open question 1).
- **Reads by functions are billed.** The Firestore pricing page states billing per document read, write and delete without separating server clients from web clients (read 2026-12-04); this ADR assumes Admin SDK reads and writes are billed the same way. `unverified` as a stated fact (the page does not say it in so many words); it does not change the design.
- **Read cost of the friend view:** about 7 reads plus one per live deck of the friend per call (SPEC-018 FRND-066). The client caches each friend's view in memory for the session (FRND-068), so browsing a friend's pages costs one call.
- **Server writes vs. pending local edits** (risk from the plan): a client holding unpushed edits to a document a trade changed must not overwrite the trade's change. SPEC-010 merges `state/collection`, `state/folders` and `state/wishlist` per item by change time (SYNC-060) and decks per deck; whether that alone is enough, or whether `acceptTrade` makes the accepting client flush first, is settled in [[Trades]] (SPEC-019), which owns the accept flow. (Text sync 2026-12-06, H-887: settled as per-user trade receipts plus a per-item rebase in the merge, flush before and `syncNow()` after, SPEC-019 TRADE-101…108, built H-881; in SPEC-010 0.28, SYNC-041 and SYNC-175.)
- **Privacy.** The privacy notice promised that only the owner can read the data (SPEC-010 SYNC-102, SYNC-103 item 11). That changes: friends see what is not hidden, and Google's servers run parts of the app. New notice text is proposed in [[Privacy Notice Draft]] 0.6 and **was approved by RJ on 2026-12-06**; the built notice must carry it before the friends features ship to production (SPEC-010 SYNC-174).
- **Usernames are now visible to others** (friends, and the person a request is sent to), so the SPEC-010 lines "Only you can see it" change (SYNC-152, SYNC-154).
- **Deploys.** `firebase deploy` gains `--only functions`; the CI deploy of `main` must deploy functions before the web build that calls them. Rules for the new paths ship with the functions that write them.
- **Testing.** Functions are tested on the emulators (`firebase emulators:exec --only functions,firestore,auth`), plus a two-user end-to-end test (plan, Verification).
- Specs: SPEC-010 0.28.3 (was 0.27; H-886, H-887; 0.28.2: H-823; 0.28.3: H-935), SPEC-018 0.3.1 (pin-only, 0.3.1: labels only; 0.3, H-1470: FRND-071, card details on a friend's pages, no ADR rule touched; 0.2.4, H-918: FRND-005 (f) chip, no ADR rule touched; was 0.2.3, 0.2.2; FRND-053 (b), the legality line of a deck with hidden cards, H-931; 0.2.2: text only), SPEC-019 0.1.5 (H-835; H-883), [[Firestore Data Shape]] (new collections). Builds: H-831 (usernames), H-832 (friends), H-833 (visibility and friend view), H-834 (trades), H-836 (scaffold).

## Open questions for RJ (default, proposed)
1. A **budget alert** on the Blaze project (amount is yours to set). Default, proposed: yes, set one.
2. **Region** `us-south1` for functions, next to Firestore (default, proposed; `us-central1` was the plan's fallback, not needed because `us-south1` supports 2nd gen).
3. **App Check** on the callables: not now (default, proposed); revisit if abuse shows up.
4. Account deletion clean-up through a callable step in the client's deletion flow (default, proposed) rather than an Auth-deletion trigger (not checked whether 2nd gen offers one; not needed).
