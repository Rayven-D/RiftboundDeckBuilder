---
tags: [services, data, firestore, design]
status: proposed
as_of: 2026-12-04
board: H-061, H-070, H-732, H-829, H-881, H-1168, H-1520, H-1546, H-1559
decisions: ["[[ADR-0007 Firebase Accounts and Firestore]]", "[[ADR-0012 Cloud Functions and Friends]]"]
sources:
  - url: https://firebase.google.com/docs/firestore/quotas
    tier: official
  - url: https://firebase.google.com/docs/firestore/storage-size
    tier: official
  - url: https://firebase.google.com/docs/firestore/pricing
    tier: official
  - url: https://firebase.google.com/pricing
    tier: official
  - url: https://firebase.google.com/docs/firestore/security/rules-conditions
    tier: official
  - url: https://firebase.google.com/docs/reference/rules/rules.firestore
    tier: official
  - url: https://firebase.google.com/docs/firestore/query-data/index-overview
    tier: official
  - url: https://firebase.google.com/docs/firestore/query-data/indexing
    tier: official
---
# Firestore Data Shape and Sizing

## Summary
> Read this first. Input to H-061 (the accounts-and-sync spec). Proposed, not yet specced or built.

- **Layout:** `users/{uid}` (account doc), plus three **single "state" documents**
  (`users/{uid}/state/collection`, `…/state/tags`, `…/state/locks`) and **one document per deck**
  (`users/{uid}/decks/{deckId}`). That makes 4 documents plus one per deck for each user.
- **Why:** reads and writes are what the free plan limits, not bytes. One collection document means an
  import of 300 cards costs **1 write**, and loading the collection costs **1 read**. One document per
  printing would cost 300 writes and 3,000 reads. Decks are a document each because they change one at a time
  and "latest change wins" works per deck.
- **Cheap reopen:** every document carries `syncedAt` (the server's time). On open the app asks only for documents
  newer than its last sync, so opening on the same device costs about **3 reads** (account check + 2 queries) and downloads almost nothing.
- **Per-card and per-tag timestamps** (`t`, `updatedAt`) let the first sign-in merge, and the conflict
  rule, pick the latest change per card count, tag and deck. Deleted cards and decks leave
  **tombstones**, cleaned up after 30 days.
- **Indexing must be switched off** (`fieldOverrides`) for the big maps and the deck card lists. Otherwise one heavy
  collection makes about 10,800 index entries (≈ 2 MB) and could reach the 40,000-entries-per-document limit.
- **Size:** a realistic user (500 printings, 10 decks, 20 tags) uses **≈ 95 KB**. A heavy user (3,000 printings, 100 decks)
  uses **≈ 640 KB**. The largest single document (a heavy collection) is ≈ 180 KB, against a 1 MiB limit.
- **Free-tier headroom (Spark, reads recomputed 2026-11-26, still writes-bound):** **≈ 1,300 daily active signed-in users** at a mix of 90 % realistic and 10 % heavy users.
  Writes run out first, then outbound data. Storage holds **≈ 7,000 accounts** at that mix (storage counts
  every account, active or not).
- **Refresh 2026-12-01 (H-732, see "Refresh 2026-12-01" below):** with deck `history` and `copies`, `state/folders` and `state/wishlist`, the
  upper-bound account is **≈ 220 KB (realistic) to ≈ 2.1 MB (heavy)** (estimates) and the free 1 GiB holds **≈ 2,600 to 2,700 accounts** at the 90 / 10 mix
  (estimate; SPEC-010's figure, reproduced). The size figures above this bullet do not count these four. An index exemption on a map field
  **does cover its subfields** (official, index-overview page, 2026-12-01).
- **Friends (2026-12-04, H-829, see "Friends, usernames and sharing" below):** the project is on Blaze with callable Cloud
  Functions ([[ADR-0012 Cloud Functions and Friends]]); new `usernames/`, `friendRequests/`, `users/{uid}/friends/`,
  `users/{uid}/state/sharing` (the only one clients write) and `trades/` (shape in [[Trades]]). A friend view costs about
  7 + N reads.
- **Decisions for RJ:** see the end of this note.

## Free-tier facts used (Cloud Firestore Standard, Spark plan)
All from the official pages in `sources`, read 2026-11-23. None showed a "last updated" date.

| # | Fact | Source | As of |
|---|---|---|---|
| 1 | Free quota: 1 GiB stored, 50,000 document reads/day, 20,000 writes/day, 20,000 deletes/day, 10 GiB/month outbound data | quotas, pricing, firebase.google.com/pricing | 2026-11-23 |
| 2 | Quotas reset "around midnight Pacific time" | quotas, pricing | 2026-11-23 |
| 3 | Max document size 1 MiB (1,048,576 bytes); max document name 6 KiB; document ID and field name ≤ 1,500 bytes, must not match `__.*__`; max map/array depth 20 | quotas | 2026-11-23 |
| 4 | Max 40,000 index entries per document; 8 MiB of index entries per document | quotas | 2026-11-23 |
| 5 | Max API request 10 MiB; max 500 field transforms per document per commit | quotas | 2026-11-23 |
| 6 | Size: string = UTF-8 bytes + 1; integer, float, timestamp = 8; boolean, null = 1; array = sum of values; map is sized "as for a document"; document = name + field names + values + 32. Document name = its collection IDs and document IDs + 16 | storage-size | 2026-11-23 |
| 7 | Single-field index entry = document name + parent document name + field name + value + 32 bytes. Index entries count as stored data | storage-size | 2026-11-23 |
| 8 | Each set or update is 1 write, however many fields it changes. Each query costs at least 1 read, even if it returns nothing | pricing | 2026-11-23 |
| 9 | A listener that is disconnected for more than 30 minutes (with offline persistence on) is billed as a new query, which re-reads every matching document | pricing | 2026-11-23 |
| 10 | Security-rule `get()`/`exists()` lookups are billed as reads | pricing | 2026-11-23 |

### Rule lookups: billing and limits (H-070, as of 2026-11-26)
Checked against the official pages below. Each point is `verified` only where a page says it plainly.

| Point | Status | What the official pages say | Source |
|---|---|---|---|
| Rule lookups are billed as reads | verified | If rules use `exists()`, `get()` or `getAfter()` to read documents, you are charged for those reads: "reads that are necessary to evaluate" the rules. Billed "even if your rules reject the request" | https://firebase.google.com/docs/firestore/pricing ; https://firebase.google.com/docs/firestore/security/rules-conditions |
| (b) Repeated lookups of the same document | verified (billing only) | "You are only charged one read per dependent document even if your rules refer to that document more than once." This is about billing. The pages do not say whether repeated calls also count once toward the call limit | https://firebase.google.com/docs/firestore/pricing |
| (a) `existsAfter()` billed when the document is written in the same batch | **unverified** | The pricing page names only `exists()`, `get()`, `getAfter()`, not `existsAfter()`. The rules reference says `existsAfter(path)` is "Equivalent to `getAfter(path) != null`" and `getAfter` reads the projected state "as if the current request had succeeded", useful for batched writes and transactions. No page says whether such a lookup is billed when the document is in the same batch | https://firebase.google.com/docs/reference/rules/rules.firestore ; pricing page |
| (c) Per-request lookup limit | verified for `exists()`/`get()`; **unverified** for `getAfter()`/`existsAfter()` | Limit per rule-set evaluation: 10 for single-document requests and query requests; 20 for multi-document reads, transactions and batched writes, and the 10 also applies to each operation in them. Going over gives permission denied. "Some document access calls may be cached, and cached calls do not count towards the limits" (which calls are cached is not stated). The pages list `exists()`, `get()`, `getAfter()` and never mention `existsAfter()` in the limit text | https://firebase.google.com/docs/firestore/security/rules-conditions ; https://firebase.google.com/docs/firestore/quotas |

What this means for sync: if each created document makes one lookup and repeats are not deduplicated for the limit, a
batched write of more than 20 creates could be denied. The pages do not say whether repeats count once for the limit, so
do not rely on it. SPEC-010 0.21 (SYNC-050, SYNC-113) removed the old `PushChanges.batch` split: a push writes one document at
a time, the account document first, so no write creates two documents together and the 20-operation limit is never
approached. The first sign-in creates no `state` or `decks` document (SYNC-050, at most 1 write). The 20-operation advice only
matters if a future change brings batched writes back.

**Not confirmed** (`status: unverified`, check before the spec relies on them):
- Whether documents served from the local cache (`getDocsFromCache`) are free. The pricing page does not say. This design does not depend on it.
- The 1-write-per-second sustained rate per document (a best-practice guideline, not on the quotas page).
- Blaze paid prices for `us-south1`. The Cloud pricing page could not be read on 2026-11-23. They matter only if RJ
  moves off Spark.

## What gets synced
| Browser store (spec) | Synced? | Firestore document |
|---|---|---|
| `CollectionStore` / `StoredCollection` (SPEC-003 IMP-053/054) | yes | `state/collection` |
| `TagStore` / `StoredTags` (SPEC-007 COLL-070/071) | yes | `state/tags` |
| `DeckStore` / `UserDeck` (SPEC-006 DECK-090/091) | yes | `decks/{deckId}` |
| `DeckLockStore` / `StoredDeckLocks` (SPEC-008 SHARE-060/061, draft) | yes | `state/locks` |
| `PrintingCodeStore` / `StoredPrintingCodes` (SPEC-007 COLL-075) | **no** (recommended) | each device rebuilds it from its catalog. Syncing would add ≈ 90 B per printing (≈ 270 KB for a heavy user) |
| `CollectionViewStateStore` (SPEC-007 COLL-060) | no | per browser by design. Saved views (COLL-064) could join `users/{uid}` later |
| Previous collection for undo (IMP-052) | no | device-local, one step |
| Card data, images, ban lists, tournaments | **never** | snapshot and Riot CDN URLs (ADR-0007) |

## Layout
```
users/{uid}                      account doc          1 per user
users/{uid}/state/collection     whole collection     1
users/{uid}/state/tags           tags + assignments   1
users/{uid}/state/locks          deck locks           1
users/{uid}/decks/{deckId}       one deck             1 per deck (deckId = UserDeck.id, UUID v4)
```
Every document has:
- `schemaVersion` (integer): the shape version, for migrations, in the same way as DECK-091. A client that sees a newer
  version than it knows shows the data read-only and never overwrites it.
- `updatedAt` (timestamp, **client** clock): when the user made the change. "Latest change wins" uses it.
- `syncedAt` (timestamp, **server** time, `serverTimestamp()`; rules require `== request.time`): the
  sync cursor. It is the only field the delta queries filter on.

The state documents live in a `state` subcollection, not in the separate `collection/…` and `tags/…` subcollections that ADR-0007 sketched.
The reason is that one query (`state where syncedAt > cursor`) then checks all three in a single read.

### `users/{uid}`
| Field | Type | Notes |
|---|---|---|
| `schemaVersion` | int | account shape version, starts at 1 |
| `createdAt` | timestamp | first sign-in |
| `updatedAt`, `syncedAt` | timestamp | |
| `lastClientVersion` | string | app build that last wrote (debugging migrations) |
| `username` | string, optional | the display name (SPEC-010 SYNC-156); absent until chosen; never set in the create; written only by `claimUsername` and the migration (SYNC-168, SYNC-171); same as `usernames/{key}.name` |
| `usernameReleased` | string, optional | the old name a migration released; set only by the script, removed by `claimUsername` (SYNC-170) |
| `lastSeenRelease` | string, optional | v0.39 (SPEC-010 SYNC-188, SYNC-012): the newest dated release the user dismissed the What's new dialog for, or the one the account was created at; `0.0.X` form, at most 16 characters; set in the create and by one `update()` per dismissal; never lowered by the client; absent on accounts created before v0.39 |
| `showPrices` | bool, optional | v0.42 (SPEC-010 SYNC-187; SPEC-021 PRICE-080; H-1513): the "Show TCGplayer prices" switch; absent = on; never set in the create; written at once (not debounced) by one `update()` per change, or at the next sync when offline; rules: a bool |

### `users/{uid}/state/collection`
SPEC-003 `StoredCollection`, with short field names in the map because it has a field per card:
| Field | Type | Notes |
|---|---|---|
| `schemaVersion` | int | 1 |
| `updatedAt`, `syncedAt` | timestamp | whole document |
| `catalogVersion` | string | IMP-054 |
| `cards` | map `cardKey` → `{ q: int, t: int, p: map printingId → int, m?: map copyKey → { f?, p?, fp? } }` | `q` = `quantity`, `p` = `byPrinting`, `t` = this card's last change (ms since epoch, client). **`q: 0` with `p: {}` is a tombstone** (card removed), dropped after 30 days. **`m` (SPEC-010 0.31 SYNC-013, SPEC-003 0.28.1 IMP-083 `marks`; H-1168):** foil and promo counts per copy key (`printingId` or `u`): `f` foil only, `p` promo only, `fp` both, each 1–9999; per key `f + p + fp` ≤ its count, a printing key is also a key of `p`; absent when no copy is marked (never `{}`), never on a tombstone; an older card with no `m` is all unmarked (no migration). Checked on the client (SYNC-047), not by the rules. Never displayed |

- Edits use `update()` with a `FieldPath('cards', cardKey)` per changed card. Card names contain spaces, commas and
  apostrophes, so a dotted string path must not be used. The server keeps the latest write for each card,
  and an import of 300 cards is one `update()` = **1 write**. A Replace import is one `set()`.
- `StoredCollection` today has only a document-level `updatedAt`. H-061 adds the per-card `t` (and tombstones) to the
  browser record too, otherwise the first sign-in merge cannot tell "removed here" from "never had".

### `users/{uid}/state/tags`
SPEC-007 `StoredTags`, with `tags` stored as a **map by id** (not an array), so one tag can be updated alone:
| Field | Type | Notes |
|---|---|---|
| `schemaVersion` | int | 1 (the browser record is v2. The Firestore shape is versioned separately) |
| `updatedAt`, `syncedAt` | timestamp | |
| `tags` | map `tagId` → `{ label, key, colour \| null, excludeFromDecks: bool, createdAt, updatedAt, deleted?: bool }` | ≤ 200 (COLL-022). A deleted tag is a tombstone for 30 days |
| `assignments` | map `TagTarget` (`p:<printingId>` / `u:<cardKey>`) → array of `tagId` | ≤ 20 per target. Kept when dormant (COLL-029) |

- **Tag ids should be short** (8 characters, e.g. `t_` + 6 random base-62 characters). With a 26-character ULID, the worst
  case SPEC-007 allows (3,000 targets × 20 tags) is ≈ 1.7 MB and goes over the 1 MiB limit. With 8-character ids it is ≈ 620 KB.
  This needs a one-line change to SPEC-007 `TagId` (H-061).

### `users/{uid}/state/locks`
SPEC-008 `StoredDeckLocks` (draft): `schemaVersion`, `updatedAt`, `syncedAt`, `locks`: map `deckId` →
`lockedAt` (timestamp). One document so that the lock order stays in one consistent place. Orphans are dropped on save (SHARE-062).

**v0.18 (SPEC-010 SYNC-017, SPEC-008 0.6 card-name locks; built in H-665, 2026-11-26):** one entry per (deck, card
name): `locks`: map `<deckId>|<cardKey>` → `{ lockedAt: timestamp | null, updatedAt: timestamp }` (null = unlock
tombstone), written with one `FieldPath` per entry; a whole-deck lock or unlock is one `update()`. An old per-deck key is
converted by the first device on this build that loads it and removed with `deleteField` in the same `update()`. The
document's own `schemaVersion` stays 1. Rules cap on the map: **6000** entries (was 400, SYNC-112; emulator test
"SYNC-112 v0.18 (H-665) locks map cap").

**Measured size (H-665, `web/src/app/shared/sync/locks-size.spec.ts`, storage-size rules of this note, 28-character
uid, 36-character deck ids, card names 11 to 28 characters, as the push writes the document):**

| Case | Entries | Document size |
|---|---|---|
| 100 fully locked decks × 40 names (SYNC-017's estimate) | 4,000 | **475,790 B** (≈ 465 KiB; ≈ 119 B per entry) |
| 100 fully locked decks × 60 names (the 6,000-entry cap) | 6,000 | **715,290 B** (≈ 699 KiB) |
| SPEC-013 Large test data (two locked test decks) | 62 | **7,658 B** |

Both are under the 1 MiB document limit. The 40-name case is under SYNC-123's 700 KB warning level; the 6,000-entry cap
is just above it (SYNC-123 is worded for the collection document; the locks document has no warning of its own). A
deck rarely has more than about 30 distinct names (Legend, Champion, ~18 main, 3 battlefields, 2 runes, ~5 sideboard),
so 100 fully locked real decks land near 3,000 entries ≈ 357 KB.

### `users/{uid}/decks/{deckId}`
SPEC-006 `UserDeck` as it is (`id` is the document ID and is not repeated), plus:
| Field | Type | Notes |
|---|---|---|
| `syncedAt` | timestamp | server time, delta cursor |
| `deletedAt` | timestamp \| null | soft delete (tombstone). The zone fields are emptied and the document is hard-deleted after 30 days |

Zones stay as the spec has them: `legend`/`champion` as maps or null, and `main`, `sideboard`, `runes`, `battlefields` as arrays of
`{ cardKey, name, qty }`.

### Why not finer or coarser
| Option | Import 300 cards | Load collection | Verdict |
|---|---|---|---|
| One document per printing (`collection/{printingId}`) | 300 writes | 500–3,000 reads per cold load | no: 3,000 reads per heavy cold open is 6 % of the whole day's free reads |
| **One collection document** | **1 write** | **1 read** | **yes**: a heavy collection is ≈ 180 KB, so 1 MiB leaves about 5× headroom |
| Collection split into 8 hash buckets | ≤ 8 writes | 8 reads | keep as the migration path if a collection ever passes ≈ 700 KB (bump `schemaVersion`) |
| All decks in one document | 1 write | 1 read | no: 100 decks ≈ 370 KB that must be rewritten for every edit, and there is no per-deck conflict rule |
| **One document per deck** | — | N reads cold, ≈ 1 warm | **yes** |

### Indexes (`firestore.indexes.json`, written with the rules in H-062)
Only the `syncedAt` filter needs an index. Everything else gets a single-field exemption (`fieldOverrides` with
`indexes: []`): `cards` and `catalogVersion` on `state`, `tags` and `assignments` on `state`, `locks` on `state`, and
`legend`, `champion`, `main`, `sideboard`, `runes`, `battlefields`, `source`, `notes`, `importRemovedLines` and `updatedAt` on `decks`.
Without these exemptions a heavy collection document carries ≈ 10,800 index entries (≈ 2.1 MB, three times the user's
data), and a collection of 3,000 cards / 10,000 printings would come close to the 40,000-entry limit, after which its writes fail.

### Security rules (shape only; written in H-062)
Owner-only: `match /users/{uid}/{doc=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }`,
plus per-document validation: allowed keys, `schemaVersion` is an int, `syncedAt == request.time`, and caps that rules
can check cheaply (`cards.size()`, `tags.size() <= 200`, deck array sizes ≤ 150). Updates and deletes use no lookups, because each
one is billed as a read (fact 10). Creating a `state` or `decks` document uses one `existsAfter()` on `users/{uid}` (SPEC-010 SYNC-113),
counted as up to 1 read per created document (billing of `existsAfter()` is unverified, see "Rule lookups" above).

## Sync flows (cost per flow)
`N` = number of decks. Reads and writes are Firestore billing units.

| Flow | Reads | Writes | Notes |
|---|---|---|---|
| **First sign-in, new account**, browser has data | 3 (account `get` miss + `state` query + `decks` query, each at least 1) | **at most 1** (SYNC-050): exactly 1 to create `users/{uid}`; 0 if the account already exists (or 1 account `update()` when `lastClientVersion` differs); no `state` or `decks` document written | v0.8: the first sign-in uploads nothing else; later changes go out as regular one-document pushes. The old "4 + N writes in batches" (realistic 14, heavy 104) no longer applies |
| **First sign-in, account already has data** (merge) | 1 + 3 + N | ≤ 3 + changed decks | merge per card by `t`, per tag by `updatedAt`, tag assignments as a union, per deck by `updatedAt`, tombstones win when newer. Realistic 14 reads |
| **Reopen, same device** | 3 (account check `users/{uid}`, `state where syncedAt > cursor`, `decks where syncedAt > cursor`; SYNC-040, SYNC-053) + changed documents | 0 | no long-lived listener on all of `decks` (fact 9). Earlier versions of this note said 2 |
| New deck or first write of a `state` document | 0 | 1 | plus up to 1 billed read for the `existsAfter()` lookup (SYNC-113, SYNC-120) |
| **Open on a second device** (empty cache) | 1 + 3 + N | 0 | realistic 14, heavy 104 |
| **Import 300 cards** (Add or Replace) | 0 | **1** | one `update()` / `set()` on `state/collection` |
| **Edit a deck** | 0 | 1 per save | saves are batched with a ≥ 2 s debounce (also keeps under the 1 write/s guideline) |
| Lock / unlock a deck | 0 (+ the major-action pull, below) | 1 | `state/locks`; v0.18: one `update()` carrying every name of the deck; one name = 1 write |
| **Major action** (SYNC-126, H-667): deck import saved, collection import committed or undone, deck added / duplicated, deck delete after its 10 s Undo window, any lock or unlock | 2 (3 on the first pull after start-up or sign-in) + 1 per returned document | 1 per changed document | an immediate pull, then the push, with no 2 s debounce and no 60 s pull skip; a burst of actions while a pass runs adds exactly one more pass (at most two in total). Offline or signed out: nothing, the change stays pending |
| +/− on collection entries | 0 | 1 per debounce window | |
| Delete account and data | N + 4 | N + 4 deletes | well inside 20,000 deletes/day |

**Trade receipts (H-881, SPEC-019 TRADE-105):** a pull whose `state` or `decks` query returned at least one document then
queries `users/{uid}/tradeReceipts where syncedAt > receipts cursor` (every receipt on a full read): 1 read more (at least 1
billed read, plus 1 per receipt). A pull that returned nothing stays at 2 reads. So the reopen and major-action rows above
are 1 read higher whenever something changed, and a first sign-in is 4 reads (account, `state`, `decks`, receipts).

Offline: the browser stores stay the source of truth. Each keeps a "not yet pushed" set and the last `syncedAt` cursor,
so a closed tab with unsent changes pushes them on the next open. Firestore's persistent cache can queue writes as well,
but correctness does not depend on it.

## Sizing
### Assumptions
`uid` 28 characters, `cardKey` 18 bytes on average (e.g. `lightning rush`), `printingId` 8 bytes (e.g. `OGN-001a`; the real
Riot id format is unknown until H-020), `deckId` UUID 36, tag id 8. Nested maps are counted at +32 like a document
(an upper bound). Each indexed field gets 2 entries (ascending and descending).

| Profile | Distinct printings | Cards | Tags | Tagged targets (avg tags) | Decks | Locks |
|---|---|---|---|---|---|---|
| Realistic | 500 | 350 | 20 | 150 (1.3) | 10 | 3 |
| Heavy | 3,000 | 1,200 | 20 | 1,500 (1.5) | 100 | 20 |
| Worst case the specs allow | 10,000 | 3,000 | 200 | 3,000 (20) | 200 | 200 |

### Bytes per item
- Collection card entry: `cardKey` 19 + map 32 + `q` 10 + `t` 10 + `p` 34 = **105 B**, plus **17 B** per printing (8 + 1 + 8). H-1168 (SYNC-013 v0.31): a card with marked copies adds `m` (2 + 32) plus, per marked copy key, its key (≈ 13 B) + map 32 + 10 B per kind (≈ 55 B for one kind); unmarked cards add nothing. Not re-measured: marks come from imports with `-Foil` or promo codes, trades, and (H-1641, SPEC-003 0.39 IMP-083 (m)) the in-app foil change (the Collection card dialog's Foil copies control and the scan screen's Foil box), which raises `f` on copies the card already has (at most one `f` per copy, so never more bytes than one kind per marked copy key); the 1 MiB check (SYNC-123) still counts the real document.
- Tag: id 9 + map 32 + label 22 + key 20 + colour 14 + flag 18 + 2 timestamps 36 ≈ **153 B**.
  Assignment: target ≈ 15 B + 9 B per tag id.
- Deck card `{cardKey, name, qty}`: 32 + 27 + 24 + 12 = **95 B**. A legal deck (66 cards ≈ 30 entries: 1 + 1 + ~18 main + 2 runes +
  3 battlefields + ~5 sideboard) with a tournament source (≈ 450 B) ≈ **3.7 KB**. The largest allowed deck (150 entries, 4,000-character
  notes, 2 KB of removed lines) ≈ **21 KB**.
- Lock: 37 + 8 = 45 B (v0.5, one per deck). **v0.18 name lock: ≈ 119 B measured** (key `<deckId>|<cardKey>` ≈ 53 B + map
  with `lockedAt` and `updatedAt` timestamps). Account doc ≈ 210 B.
- Index (after the exemptions): ≈ 400 B per document for `syncedAt` (2 entries × ≈ 200 B).

### Per user
| Profile | collection | tags | decks | locks | index + account | **Total** |
|---|---|---|---|---|---|---|
| Realistic | 350×105 + 500×17 ≈ 45.5 KB | 7.3 KB | 10 × 3.7 = 37 KB | 2 decks × 30 names × 119 B ≈ 7 KB (v0.18; was 0.3 KB) | ≈ 5 KB | **≈ 102 KB** |
| Heavy | 1,200×105 + 3,000×17 ≈ 177 KB | 46 KB | 100 × 3.7 = 372 KB | 20 × 30 × 119 B ≈ 71 KB (was 1.1 KB) | ≈ 40 KB | **≈ 710 KB** |
| Worst case | ≈ 485 KB | ≈ 616 KB | 200 × 3.7 = 745 KB | 715 KB at the 6,000-entry cap (measured; was 9 KB) | ≈ 80 KB | **≈ 2.6 MB** |

The largest single document is now the worst-case `state/locks` at the 6,000-entry cap, 715,290 B measured (v0.18), then the worst-case tags document at ≈ 616 KB; both under the 1 MiB limit. A heavy collection document is ≈ 177 KB.

**Accounts per 1 GiB** (2^30 B): realistic 2^30 / 102 KB ≈ **10,500**, heavy ≈ **1,500**, mix of 90 % realistic and 10 % heavy (0.9×102 + 0.1×710 ≈ 163 KB) ≈ **6,600** (v0.18 card-name locks; before: 11,000 / 1,700 / 7,000).

### Per day
Daily active user (DAU) means a signed-in user who opens the app that day. Users who never sign in cost nothing.

| Profile | Reads/day | Writes/day | Outbound/day |
|---|---|---|---|
| Typical (realistic) | 3 reopens × 3 + ≈ 5 changed docs pulled + a cold open about once a week (14/7 = 2) ≈ **16** (+ ≈ 0.1 for new-deck lookups) | 5 collection saves + 5 deck saves ≈ **10** | 2 changed collection pulls × 46 KB + small ≈ **115 KB** |
| Busy heavy | 5 reopens × 3 + 1 cold open (104) + ≈ 20 changed docs ≈ **139** | 1 import + 30 collection saves + 30 deck saves + 2 locks ≈ **63** | cold open 640 KB + 3 collection pulls × 177 KB + decks ≈ **1.3 MB** |

Daily limits: 50,000 reads, 20,000 writes, 10 GiB / 30 ≈ 358 MB outbound.

| Mix | by reads | by writes | by outbound | **DAU supported** |
|---|---|---|---|---|
| All typical | 50,000 / 16 ≈ 3,100 | 20,000 / 10 = 2,000 | 358 / 0.115 ≈ 3,100 | **≈ 2,000** |
| All busy heavy | 50,000 / 139 ≈ 360 | 20,000 / 63 ≈ 320 | 358 / 1.3 ≈ 275 | **≈ 275** |
| 90 % typical / 10 % heavy | 50,000 / 28.3 ≈ 1,770 | 20,000 / 15.3 ≈ 1,300 | 358 / 0.234 ≈ 1,530 | **≈ 1,300** |

New sign-ins also count: a heavy first sign-in is 104 writes, so 100 new heavy users in one day use about 10,400 of the 20,000 free writes.
What makes the biggest difference: **debouncing saves** (each un-debounced +/− click is a write) and
**not listening to the whole `decks` collection** (each reconnect after 30 minutes re-reads every deck).

## Refresh 2026-12-01 (H-732): history, copies, folders, wishlist
Layout additions (from [[Accounts and Sync]] 0.24): `users/{uid}/state/folders` (SYNC-020) and `users/{uid}/state/wishlist` (SYNC-021) join
the `state` subcollection, so the same `state where syncedAt > cursor` query still covers them (a reopen stays 3 reads, a cold open reads
the extra documents). The deck document gains optional `history`, `copies`, `copiesUpdatedAt`, `cardsEditedAt`, `forkedFrom` (SYNC-018 (a)).
Document-size rules used below are the official ones in facts 6 and 7 (storage-size page, re-read 2026-12-01; the quotas, storage-size and index-overview pages each show "Last updated 2026-12-01 UTC", as fetched 2026-12-01).
Each figure is labelled **measured** (a builder test, cited), **spec estimate** (SPEC-010 or the spec it cites, inputs shown) or **unverified**.

| Item | Figure | Label | Inputs / source |
|---|---|---|---|
| Deck `history`, worst case | 441 KB (history alone, plus largest deck) | spec estimate | SPEC-006 DECK-137 (c): 14 deltas × 300 entries + the largest deck, via SYNC-018 (b) |
| Deck `history`, worst case, built | **506,395 B** (≈ 495 KiB); with `copies` ≈ 521 KB | **measured** (H-712, v0.23.1; [[Validation H-712]]) | 47-character card names, ≈ 115 to 120 B per entry, not the 100 B estimated. Not re-read by me; taken from SYNC-018 (b) |
| Deck `history`, typical | ≈ 8 KB (a full 15-version window on a typical deck) | spec estimate | SYNC-018 (b)/(e) |
| Deck `copies` | typical ≈ 2 KB, worst ≈ 15 KB | spec estimate | SPEC-015 COPY-106 via SYNC-018 (b): map `cardKey` → map `CopyKey` → int; copy keys ≈ 17 B each (8 + 1 + 8, item rules above) |
| Deck document, worst case | ≈ 456 KB (shorter names) / ≈ 521 KB (measured, long names) | estimate / measured | both under 1 MiB (fact 3) and the 700 KB level (SYNC-123) |
| Deck document, typical | ≈ 3.7 KB + 2 KB + up to 8 KB ≈ 14 KB | spec estimate | SYNC-018 (e) |
| `state/folders` at heavy use | ≈ 2,400 placements ≈ 300 KB | spec estimate | 1,200 cards in 2 folders each; ≈ 105 B per placement + ≈ 17 B per copy key (SYNC-020). COPY-106's older estimate was ≈ 200 KB |
| `state/folders` at the cap | 6,000 placements ≈ **780 KB** (≈ 130 B each) | spec estimate, **not measured** | above SYNC-123's 700 KB level, under 1 MiB (1,048,576 B, fact 3). The builder was asked to measure it as `locks-size.spec.ts` did; no result found in this refresh |
| `state/wishlist` at the cap | 2,000 entries ≈ **430 KB** | spec estimate, `unverified` (the spec says so) | ≈ 125 B per entry + ≈ 44 B per contributing deck, 2 decks each ≈ 213 B × 2,000 = 426 KB (SYNC-021, WISH-093) |

### Storage per account (estimates, inputs shown)
Firestore counts stored size as document names + field names + values + 32 B per document, **plus index entries** (facts 6 and 7). The
figures below keep the per-profile numbers of "Per user" above and add the four new items; the old totals already include ≈ 400 B of `syncedAt` index per document.
Index entries: with the exemptions below, only `syncedAt` is indexed, so each new `state` document adds ≈ 400 B, and each deck ≈ 400 B (already in the old figures).

| Profile | Old total (above) | + deck `history` and `copies` | + `state/folders` | + `state/wishlist` | **New total (estimate)** |
|---|---|---|---|---|---|
| Realistic (10 decks) | ≈ 102 KB | 10 × (8 + 2) KB = 100 KB | ≈ 15 KB (assumed, a few hundred placements: **my assumption, not a spec figure**) | ≈ 3 KB (assumed ≈ 15 entries × 213 B) | **≈ 220 KB** (SPEC-010 gives ≈ 220 KB) |
| Heavy (100 decks) | ≈ 710 KB | 100 × 10 KB = 1,000 KB | ≈ 300 KB (SYNC-020 heavy case) | ≈ 100 KB (assumed ≈ 470 entries; **my assumption**) | **≈ 2.1 MB** (SPEC-010 says ≈ 2 MB) |

The history term assumes a **full 15-version window on every deck**, so these are upper bounds for the profile (SYNC-018 (e) says the same).

**Accounts per 1 GiB** (2^30 = 1,073,741,824 B; the free storage quota is 1 GiB, fact 1, quotas and pricing pages, as of 2026-12-01):
- realistic: 2^30 / 220 KB ≈ **4,900** (220,000 B) to 4,800 (220 KiB)
- heavy: 2^30 / 2.1 MB ≈ **510** (2,100,000 B)
- 90 / 10 mix: 0.9 × 220 + 0.1 × 2,100 = 408 KB; 2^30 / 408,000 B ≈ **2,630** (≈ 2,600 if KB means KiB). SPEC-010 Open question 21 (e) says ≈ 2,700 (0.9 × 220 + 0.1 × 2,000 = 398 KB gives ≈ 2,700). The two agree within the rounding of the inputs; **estimate**, to be replaced when the builder measures real accounts.
- Storage counts every account, active or not (as before). The 1 GiB is a quota on the whole database, not per user.
- Worst-case single account (every cap full): `state/locks` 715 KB + `state/folders` 780 KB + `state/wishlist` 430 KB + `state/tags` 616 KB + `state/collection` 485 KB + decks. I did not total this: the caps are not meant to coincide and the spec states no such case.

Blaze threshold in Decision 1 ("≈ 4,000 accounts") now sits **above** the free storage capacity (≈ 2,600 to 2,700 at the 90 / 10 mix), so storage, not daily reads or writes, becomes the first limit to approach on account count. This follows from the estimates above and should be re-checked once real accounts are measured.

### Index exemption on a map field: does it cover the subfields? (official, as of 2026-12-01)
**Yes.** Source: https://firebase.google.com/docs/firestore/query-data/index-overview (read 2026-12-01; page shows "Last updated 2026-12-01 UTC"):
- By default Firestore indexes each map subfield recursively and also indexes the whole map value.
- An exemption on a map field applies to its subfields: they inherit its setting. You can still set an exemption on a specific subfield, and if you delete a subfield's exemption it inherits its parent's (or the database-wide default).
- The page advises exempting a large map or array field you do not query, because it can approach the 40,000-index-entries-per-document limit (also quotas page, fact 4; 8 MiB of index entries per document).
- An exemption only affects the automatic single-field indexes; a manual composite index on the field still works.
- Single-field configurations are capped at 200 without billing (1,000 with billing), counted per field path (one entry may hold several settings).

For this app: one exemption each on `history`, `copies`, `placements`, `folders` and `entries` (and `cards`, `tags`, `assignments`, `locks` as before) covers all of their
subfields, so no per-subfield exemption is needed. Because Firestore indexes map subfields, the map keys here (a `cardKey`, `<folderId>|<cardKey>`, a `deckId`) would
otherwise each be an indexed field path, which is why the exemptions matter. Index-entry sizes follow fact 7. The same page does not say whether the exemption
must be declared in `firestore.indexes.json` before the first write; the emulator does not enforce indexes. **`unverified`:** that an exemption on `history` actually keeps
a 14-delta document under 40,000 entries has not been measured on a live database (the estimate of ≈ 42,000 entries without it is the spec-writer's, SYNC-018 (c)).
Index-config limits and the "deleted subfield inherits parent" rule are from the same page. `firestore.indexes.json` lists the exemptions as `fieldOverrides`, as in "Indexes" above; I did not re-read that file in this task.
The indexing page (https://firebase.google.com/docs/firestore/query-data/indexing) was also read and does not discuss map subfields.

**Still `unverified` after this refresh:** the builder's measured size of `state/folders` and `state/wishlist`; the realistic and heavy folder and wishlist inputs
above (my assumptions where marked); the share of accounts that will actually carry a full 15-version history.

### Marks per place (H-1520, 2026-12-14)
RJ, chat, 2026-12-14, verbatim, asked "foil and promo marks are stored per card, not per place: price foil copies only in Master, or track marks per place?": "B. Track where the foils are". The shape is [[Accounts and Sync]] 0.44 and [[Physical Copies and Folders]] 0.12 COPY-108 (*default, proposed* there; trades: [[Trades]] 0.1.24). **H-1559 (2026-12-15) changed no shape, rule or index:**
- `state/collection` keeps `cards[k].m` as the collection's total (SYNC-013, unchanged).
- `state/folders`: a placement `<folderId>|<cardKey>` becomes `{ c, t, m? }`, where `m` is `CopyKey` → `{ f?, p?, fp? }`, the folder's marked copies (SYNC-020). Covered by the existing `placements` exemption.
- `decks/{deckId}`: an optional `copyMarks` field, `cardKey` → `CopyKey` → `{ f?, p?, fp? }` (SYNC-018 (h)), written with `copies` and exempt from single-field indexing like it.
- Card Inbox stays unstored; its marks are the remainder.
- **Marks that can't be true** (more marks than copies, a key without copies; left by an older app version or the older `acceptTrade`) are ignored per copy key by the web app and the functions, and the copies stay (SYNC-190). The user's own app then writes the cleaned value back.
- **The app's own placing, repairing and cleaning of marks keeps every change time** (placement and card `t`, deck `updatedAt` and `copiesUpdatedAt`, SYNC-189): such a write moves only the document's `syncedAt` (and a state document's own `updatedAt`), so a real edit from another device still wins.
- **Size (spec estimate, not measured):** about 20 B per marked copy key in a placement or a deck. A user with no marked copies adds nothing; 200 marked copy keys spread over folders and decks add about 4 KB in all. Writes are unchanged: a mark change rides on the placement or deck write the move already makes, and the one-time placement of existing marks (COPY-109) is one folders write plus one write per deck it changes.

## Friends, usernames and sharing (H-829, 2026-12-04)
From [[ADR-0012 Cloud Functions and Friends]] (accepted, RJ 2026-12-04), [[Accounts and Sync]] 0.27 (SYNC-167…174) and
[[Friends and Visibility]] (SPEC-018). The project is on **Blaze** (RJ: "Our firebase plan is already on blaze... Functions are
available."), so Decision 1 below is superseded. Every field shape, cap and rule below is **default, proposed** unless it
quotes RJ; the sizes are **estimates** by the item rules of "Bytes per item", not measured.

**Who writes what.** Clients write only `users/{uid}/state/sharing` and `users/{uid}/profile/cards` (H-1892). Everything else in this section is written by callable
Cloud Functions with the Admin SDK, which bypasses security rules ("The server client libraries bypass all Cloud Firestore
Security Rules", firebase.google.com/docs/firestore/security/get-started, read 2026-12-04), so the functions check the
caller themselves and the rules below are only what **clients** may do. Reads and writes made by functions are assumed to be
billed like any other (the pricing page states billing per document without separating server clients; `unverified` as a
stated fact, read 2026-12-04).

### Layout additions
```
usernames/{normalizedName}            the uniqueness index        1 per claimed name      functions only
friendRequests/{fromUid}_{toUid}      a pending friend request    1 per pending request   functions only
users/{uid}/friends/{friendUid}       one friendship edge         1 per friend, per side  functions only
users/{uid}/state/sharing             hide settings               1 per user              owner's client
users/{uid}/profile/cards             0 to 3 displayed cards      at most 1 per user      owner's client
trades/{tradeId}                      a trade                     see [[Trades]]          functions only
prices/tcgplayer                      TCGplayer prices            1 for the whole app     `syncTcgPrices` only; public get
```

### `prices/tcgplayer` (SPEC-021 PRICE-110, PRICE-111; H-1512, H-1513)
`TcgPriceDoc` (`shared/tcg-prices.ts`; [[API Contracts]], "TCGplayer prices"): `{ schemaVersion: 1, enabled, source, categoryId, currency, buildAt, syncedAt, p: printingId → { id, n?, f? }, stats }`. Written only by the daily `syncTcgPrices` function (21:00 UTC); anyone may `get` it, nobody may list or write it (rules). `enabled: false`, set by hand, hides every price (PRICE-100). The app reads it at most once per 24 h per browser, only for a page that shows prices (PRICE-112).

### `usernames/{normalizedName}`
The document id is the **username key** of SPEC-010 SYNC-167 (the display name after SYNC-153, lower-cased, NFC again, `’` as
`'`). A key is always a valid document id: the SYNC-153 set has no `/`, its first character is a letter or digit (so never `.`,
`..` or `__…__`), and 20 code points is at most 80 UTF-8 bytes, far under the 1,500-byte id limit (fact 3).
| Field | Type | Notes |
|---|---|---|
| `uid` | string | the owner |
| `name` | string | the display form as the owner typed it (case kept), the same as `users/{uid}.username` |
| `claimedAt` | timestamp | server time |

**Built (H-831, 2026-12-05):** written by `claimUsername` and the migration script ([[Cloud Functions]]); the migration also sets `users/{uid}.usernameReleased` (string, the released old name; removed by `claimUsername`, SPEC-010 SYNC-170).

**Rules:** no client read, list or write (**default, proposed**). Reason: a readable index lets anyone enumerate who uses
which name; the only questions clients need answered ("is this name taken?", "who is this name?") are answered by
`claimUsername` and `sendFriendRequest`, which do not return another user's uid. **Cost:** a claim is 1 transaction (2 to 3
reads, 2 to 3 writes: the new key, the old key's delete, the account document).

### `friendRequests/{fromUid}_{toUid}`
The id is the two uids joined by `_`. That a Firebase Auth uid never holds `_` is **`unverified`** (this note's sizing
assumes 28-character uids); the functions never parse the id (they read `from` and `to`), so a `_` inside a uid would only
matter if two different pairs could make the same id, which needs a fixed-length or `_`-free uid. To check at build; if in
doubt, use a separator outside the uid alphabet. One id per direction makes a duplicate request impossible.
| Field | Type | Notes |
|---|---|---|
| `from`, `to` | string | uids |
| `fromName`, `toName` | string | usernames at the time of the request (display form), so the lists need no extra read |
| `status` | `'pending'` | kept for a later state; a request that is accepted, declined or cancelled is **deleted** (SPEC-018 FRND-014) |
| `createdAt` | timestamp | server time |

**Rules:** a client may `get` or `list` a request only when `request.auth.uid` equals `resource.data.from` or `resource.data.to`;
the two listeners query `where('to', '==', uid)` and `where('from', '==', uid)` (the automatic single-field indexes cover them).
No client write. **Cost:** the two listeners are billed per document returned and, after a disconnect of more than 30
minutes, re-read their documents (fact 9); pending requests are few (SPEC-018 caps outgoing at 50).

### `users/{uid}/friends/{friendUid}`
| Field | Type | Notes |
|---|---|---|
| `username` | string | the friend's display name, refreshed by the friend's `claimUsername` (SPEC-018 FRND-021) |
| `since` | timestamp | server time of the accept |

**Rules:** the owner may `get` and `list`; no client write (the existing `match /users/{uid}/{doc=**}` owner rule must not
cover this subcollection for writes; SPEC-010 SYNC-171). A friendship is always **two** documents, one under each user,
written and deleted together in one transaction. Cap 200 friends per user (SPEC-018 FRND-024). **Size:** ≈ 120 B each, 200
friends ≈ 24 KB (estimate).

**Built (H-832, 2026-12-05):** `friendRequests/` and `users/{uid}/friends/` as above, written only by the friend callables ([[Cloud Functions]]); rules in the H-832 block of `firestore.rules`. The list queries filter on one field and are sorted in the browser, so no composite index. The uid separator `_` is not parsed anywhere (the functions read `from` / `to`). New server-only **`rateLimits/{uid}`** = `{ sendFriendRequest: { start: ms, count } }` (FRND-016, fixed one-hour window), closed to clients, deleted by `deleteSocialData`. Each send costs 1 extra read and write for it.

### `users/{uid}/state/sharing`
A new **state document**, owner-written like `state/folders` and `state/wishlist`: it joins the `state` subcollection, so the
`state where syncedAt > cursor` query still covers it (a reopen stays 3 reads; a cold open reads one more document).
| Field | Type | Notes |
|---|---|---|
| `schemaVersion` | int | 1 |
| `updatedAt`, `syncedAt` | timestamp | as every state document (SYNC-011) |
| `hiddenDecks` | map `deckId` → `{ h: bool, t: int }` | `h: true` hidden; `h: false` is the "shown again" tombstone, kept 30 days; `t` = change time (ms, client) |
| `hiddenFolders` | map `FolderId` → `{ h, t }` | as above |
| `hiddenCards` | map `cardKey` → `{ h, t }` | as above; **card-level** (every printing of the name, SPEC-018 FRND-043) |

Writes use one `FieldPath` per changed entry (never a dotted path, card names hold spaces and apostrophes, as SYNC-014).
**Rules:** owner only; exact keys; `schemaVersion` 1; `syncedAt == request.time`; caps `hiddenDecks` ≤ 400, `hiddenFolders` ≤ 200,
`hiddenCards` ≤ 6,000 (twice the live maximum, tombstones included, as design decision 7); a create uses the one
`existsAfter()` on `users/{uid}` like every state document (SYNC-113). **Indexes:** exempt `hiddenDecks`, `hiddenFolders`,
`hiddenCards` (a map exemption covers its subfields, see above). **Size:** ≈ 80 B per deck or folder entry, ≈ 65 B per card
entry; realistic (3 decks, 1 folder, 10 cards) ≈ 1 KB; worst case at the caps ≈ 32 + 16 + 390 KB ≈ 440 KB (estimate, under
1 MiB). **Cost:** 1 debounced write per hide or show (SPEC-018 FRND-045).
**Implementation (H-833, 2026-12-05):** built as above. The browser keeps only hidden entries (`rift.sharing`); a show is a
deleted stamp in the sync log (area `sharing`, keys `d:` / `f:` / `c:` + id) that the push writes as `{ h: false, t }` and
purges with `deleteField()` after 30 days. Rules sit in their own `// ---- H-833 sharing` block of `firestore.rules`
(`validSharing`), tested in `web/rules-tests/sharing.test.ts` (caps at 400 / 200 / 6,000 pass, one more fails). A bulk hide
of n cards is one `update()` with n FieldPaths. Code and types: [[API Contracts]] "Hide from friends and Collection Select
mode".

### `users/{uid}/profile/cards` (SPEC-010 SYNC-192; H-1892)
`{ schemaVersion: 1, updatedAt, syncedAt, cards: [{ cardKey, printingId }] }`, 0 to 3 cards. Not a state document: read once per
visit to the Friends page, written once per Save, never pulled by the sync. Rules check exact keys, types and lengths (200 and
40) in each of the three places. Only `deleteSocialData` deletes it.

### `trades/{tradeId}`
Owned by [[Trades]] (SPEC-019, written in parallel, H-835): shape, rules (readable by the two parties, written only by
functions) and the **composite index** for the "trades awaiting me" listener are specified there and go in
`firestore.indexes.json` with that build. This note does not repeat them. Built in H-880: `trades/` and
`users/{uid}/tradeReceipts/` rules, the two `trades` composite indexes, `history` and receipt `deltas` exempt from indexing,
and TTL on `expireAt` for both (TRADE-057 picks TTL over a scheduled function). H-881: clients read their own receipts with
the single-field `syncedAt` range query (TRADE-105, TRADE-161: no composite index) and rebase their pending edits on them
(TRADE-106); see [[API Contracts]] "Trade receipts in the sync".

### Cost of the friend view (SPEC-018 FRND-066)
`getFriendView` reads, per call: the caller's friend edge (1), the friend's account document (1), the friend's
`state/collection`, `state/folders`, `state/locks`, `state/wishlist`, `state/sharing` (5), the displayed cards (1, H-1892) and the
friend's live decks (one query: at least 1, else 1 per deck), so **about 8 + max(1, N) reads** for a friend with N decks
(realistic 18, heavy 108). It
writes nothing. The viewer's client caches the result in memory for the session (FRND-068). Outbound data is the reduced
view: no deck `history`, notes or tags, so a heavy friend is roughly the collection (≈ 177 KB) + folders (≈ 300 KB) + decks
without history (≈ 100 × 3.7 KB) ≈ 850 KB, a realistic one ≈ 100 KB (estimates).

## For SPEC-010 SYNC-113 (H-070, as of 2026-11-26)
- **Can be resolved, point (b):** replace "whether repeated identical lookups in one batch are billed once" with: "Firebase bills one read per
  dependent document even if the rules refer to it more than once (pricing page, 2026-11-26)." Caveat: that sentence is about
  billing only, so say nothing about the call limit.
- **Can be resolved, point (c), partly:** "Rule evaluation allows 10 document access calls for single-document and query requests, and 20 for
  multi-document reads, transactions and batched writes, with the 10 also applying to each operation; over the limit is permission denied;
  cached calls do not count (rules-conditions page, 2026-11-26)." The pages name `exists()`, `get()`, `getAfter()`, not `existsAfter()`.
- **Stays `unverified`, point (a):** whether `existsAfter()` is billed when the document is written in the same batch. No Firebase page
  says so (the pricing page does not name `existsAfter()`; the rules reference only defines it as `getAfter(path) != null`).
  Keep the "1 billed read per created document, upper bound" wording.
- **Stays `unverified`, part of (c):** whether `existsAfter()` counts toward the limit, and whether repeated lookups of one document count once
  toward it. The docs are silent. Pushes now write one document at a time (SYNC-050 / SYNC-113, `PushChanges.batch` removed in H-077), so
  1 lookup per create stays far under the limit; if batched writes return, keep them at 20 operations or fewer. The emulator could test the limit but not billing.
- **Spec read figures:** a reopen is 3 reads (account check + 2 queries), matching this note's flows table now.

## Decisions for RJ
1. **What happens when the free tier runs out?** On Spark, sync stops until about midnight Pacific (or, when storage
   is full, writes fail). Browser storage keeps working, so nothing is lost locally. Recommended: stay on Spark, show
   "Sync paused, your changes are saved on this device", and set a usage alert. Move to Blaze with a budget cap
   when daily use passes about 60 % (≈ 800 DAU or ≈ 4,000 accounts).
   *(Superseded 2026-12-04 by [[ADR-0012 Cloud Functions and Friends]]: RJ, "Our firebase plan is already on blaze...
   Functions are available." The project is on Blaze; the no-cost quotas still apply per project, use above them is
   billed. The budget alert stays recommended (ADR-0012 Open question 1). The text above is kept as history.)*
2. **Don't sync printing-code memory or view state** (recommended). The cost: a printing that vanished from the catalog
   shows "(id …)" instead of its old code on a device that never saw it.
3. **Tombstones kept 30 days** (recommended). A device that stays offline longer can bring back a deleted deck or card count.
4. Spec-level choices (H-061 can settle these without RJ): short tag ids; per-card `t` in `StoredCollection`; a single
   collection document with the 8-bucket split as a later migration; the `state/` subcollection instead of ADR-0007's
   sketched `collection/` and `tags/`.

## Impacts
[[Collection Import]] (`StoredCollection` gains per-card `t` and tombstones), [[My Collection]] (`TagId` length,
`StoredTags.tags` as a map in Firestore), [[Deck Import]] (soft delete `deletedAt`), [[Shared Cards and Lock-in]]
(`DeckLockStore` synced), [[ADR-0007 Firebase Accounts and Firestore]].
