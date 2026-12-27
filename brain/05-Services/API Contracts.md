---
tags: [services, contract]
version: 1.121
---
# API Contracts

Owner: **builder**. The UI builds only against this note. Update it *before* behavior
changes, and post breaking changes to the [[Handoff Board]].

**v1.57 (H-941 part a, ADR-0013): the `/api` server below is local-only (development and tests) and not hosted. The deployed web app reads the committed snapshot `data/cards.json` as a lazy chunk instead: see "Card snapshot in the web app".**

**v1.58 (H-943): card shapes follow SPEC-001 0.5 (the live Riot payload); the snapshot `schemaVersion` is `'0.3'`.** **v1.60 (H-948): SPEC-001 0.6, card images: base `https://map.rgpub.io/public/riftbound/latest/`, new `art.illustrationUrl`.**

Implementation: `services/` (Node `http`, TypeScript). Card shapes are the SPEC-001 0.6 data
contract ([[Card Data Model]]); the TypeScript source of truth is `services/src/domain/types.ts`.
The snapshot's own `schemaVersion` is `'0.3'` (from SPEC-001 0.5), so `catalogVersion` starts with `0.3+`: that prefix
is the snapshot schema version, not the spec version (CARD-068). The rest is Riot's `data.lastUpdated` **verbatim**, which
on the live payload carries microseconds and a `+00:00` offset (`0.3+2026-12-07T17:46:38.192749+00:00`): split a
`catalogVersion` at its **first** `+` only.

## Conventions
- **Base URL: `/api` in every environment** (H-055). The web app's `API_BASE_URL` token is `/api`
  in both `environment.ts` and `environment.development.ts`; callers build `${base}/health` and
  never hard-code a host.
  - **Dev:** the API runs at `http://localhost:3000/api` (`npm run dev` in `services/`; CORS below). The `ng serve`
    proxy (`web/proxy.conf.json`) was removed in H-949 (2026-12-08): the web app reads the bundled snapshot and
    calls no `/api` (ADR-0013).
  - **Production: API hosting is pending [[ADR-0004 Hosting (Deferred)]].** Until then
    `firebase.json` has no API target: its only rewrite is the SPA fallback
    `"source": "!/api{,/**}"` → `/index.html`, so `/api` and `/api/**` return Hosting's `404`
    instead of the SPA HTML. When ADR-0004 picks a host, add an `/api/**` rewrite to it **before**
    the SPA fallback (Hosting applies the first matching rewrite), e.g.
    `{ "source": "/api/**", "run": { "serviceId": "<service>", "region": "<region>" } }` or
    `{ "source": "/api/**", "function": { "functionId": "<fn>" } }`, and set the server's
    production CORS origins if the API is not same-origin.
- **Read-only.** `GET` and `HEAD` only; other methods → `405`. `OPTIONS` → `204`.
- JSON (`application/json; charset=utf-8`), `Cache-Control: no-store`.
- **CORS:** only `http://localhost:4200`, and only when `NODE_ENV=development` (the default).
- Every data response carries `catalogVersion` (CARD-068) so the UI can tell which snapshot it got.
- **Null means unknown** (CARD-029): `domains`, `isChampionUnit`, `championTag`, `isSignature`,
  `isPreview`, `CardSet.releaseStatus` are `null` until their API source is verified. Show them as
  "unknown" / not evaluated, never as false or empty. `category: "unknown"` is treated the same way.
- Image URLs are exactly what the Riot API provides (`art.fullUrl`, `art.thumbnailUrl`). The API
  never re-hosts images (CARD-005); the UI hotlinks them.
- `cardKey` contains spaces (e.g. `kaisa survivor`): URL-encode it in paths (`kaisa%20survivor`).
- The Riot API key never appears in any response (CARD-002).

## Endpoints

### `GET /api/health`
Always `200`.
```json
{ "status": "ok", "snapshot": "available", "catalogVersion": "0.3+2026-12-07T17:46:38.192749+00:00" }
```
With no snapshot: `{ "status": "ok", "snapshot": "missing", "catalogVersion": null }`.

### `GET /api/sets`
All sets, in `setOrder` (API order, CARD-071). → `200 SetsResponse` · `503`
```json
{ "catalogVersion": "0.3+2026-12-07T17:46:38.192749+00:00",
  "items": [ { "code": "OGN", "name": "Origins", "size": 298, "setOrder": 0, "releaseStatus": null, "printingCount": 352 } ] }
```

### `GET /api/cards?page=1&pageSize=50`
Playable cards sorted by `cardKey`, each with its printings in `printingSortKey` order (CARD-070).
| Query | Type | Default | Rule |
|---|---|---|---|
| `page` | integer | `1` | ≥ 1; past the end → empty `items` |
| `pageSize` | integer | `50` | 1–200 |

→ `200 CardPage` · `400 bad-request` · `503 snapshot-unavailable`
```json
{
  "catalogVersion": "0.3+2026-12-07T17:46:38.192749+00:00",
  "page": 1, "pageSize": 50, "total": 1108,
  "items": [ { "cardKey": "kaisa survivor", "name": "Kai'Sa, Survivor", "...": "CardWithPrintings" } ]
}
```

### `GET /api/cards/:cardKey`
One card by `cardKey`. The path value is passed through `nameKey` (CARD-030), so the canonical name
also works (`/api/cards/Kai'Sa%2C%20Survivor`). No fuzzy matching or alias table (CARD-033).
Lookup is SPEC-001 CARD-033 / CARD-034 (H-648): exact `nameKey` match first (the article, if any, always
matches); otherwise the leading "a" / "the" is dropped on both sides and one match is returned, so
`/api/cards/Dreaming%20Tree` finds "The Dreaming Tree" and the reverse. If several cards share that loose key
(e.g. `A Pit`, `The Pit`) the answer is `404 not-found` and the message lists the candidate `cardKey`s
(no new code; the client retries with a full `cardKey`). Step 3 (SPEC-001 0.5 CARD-039, H-943): a Legend is also found
by `"<champion name>, <Legend name>"` built from Riot data (`/api/cards/Kai'Sa%2C%20Daughter%20of%20the%20Void` →
`daughter of the void`). No fuzzy matching.
→ `200 CardResponse` · `404 not-found` · `503 snapshot-unavailable`
```json
{
  "catalogVersion": "0.3+2026-12-07T17:46:38.192749+00:00",
  "card": {
    "cardKey": "kaisa survivor",
    "name": "Kai'Sa, Survivor",
    "riotName": "Kai'Sa",
    "subtitle": "Survivor",
    "type": "unit",
    "typeIds": ["unit"],
    "superTypeIds": ["champion"],
    "category": "unit",
    "domains": ["fury"],
    "isChampionUnit": true,
    "championTag": "kaisa",
    "isSignature": false,
    "isPreview": null,
    "stats": { "energy": 4, "might": 4, "mightBonus": null, "cost": "4", "powerPips": null, "power": 0 },
    "keywords": [],
    "tags": ["kaisa"],
    "text": "…official card text…",
    "effect": null,
    "flavorText": "",
    "printingIds": ["OGN-039/298", "OGN-039a/298", "VEN-SP1/006"],
    "defaultPrintingId": "OGN-039/298",
    "printings": [
      {
        "printingId": "VEN-SP1/006",
        "cardKey": "kaisa survivor",
        "setCode": "VEN",
        "collectorNumber": "SP1/006",
        "collector": { "key": "SP1/6", "block": "SP1", "number": 6, "suffix": null, "form": "block" },
        "publicCode": "VEN-SP1/006",
        "rarity": "showcase",
        "variant": { "kind": "special-alt", "label": "Special Alt", "evidence": "VR-003" },
        "recordTypes": ["Special Alt"],
        "orientation": "portrait",
        "newUntil": "2026-07-20T16:00:00.000Z",
        "altText": "…",
        "illustratorIds": ["wildriftsplashteam"],
        "media": { "cardImage": "media/en/vensp1006card_image_mockup.png", "illustration": "media/en/vensp1006illustration.png" },
        "art": { "thumbnailUrl": null, "fullUrl": null, "artist": null },
        "extra": { "availableInProductIds": [], "collectorNumber": 1, "colors": ["Fury"], "watcherText": "…" }
      }
    ]
  }
}
```
(Values from the 2026-12-08 live snapshot; the printing list is shortened.)

### Errors
All errors use one shape:
```json
{ "error": { "code": "snapshot-unavailable", "message": "No card snapshot yet. Run `npm run ingest:cards` in services/ to create data/cards.json." } }
```
| HTTP | `code` | When |
|---|---|---|
| 400 | `bad-request` | invalid `page` / `pageSize`, bad URL encoding |
| 404 | `not-found` | unknown route or `cardKey` |
| 405 | `method-not-allowed` | anything but GET / HEAD / OPTIONS |
| 503 | `snapshot-unavailable` | `data/cards.json` doesn't exist yet |
| 500 | `internal` | unexpected error (details only in the server log) |

## Shared types
SPEC-001 0.6 shapes (snapshot `schemaVersion` `'0.3'`): `CardSnapshot`, `CardSet`, `PlayableCard`,
`Printing`, `CardCategory`, `VariantKind`, `CardLookup`, `VariantRule` / `VariantRulesFile`, `IngestionReport`
(see [[Card Data Model]] → Data contract). Checked field by field against `services/src/domain/types.ts` on
2026-12-08 (H-943): they match. `services/` adds named helper types for inline spec shapes (`CardStats`,
`CollectorInfo`, `CollectorForm`, `VariantRuleWhen`, `RiotRegion`, `NullCountedAttribute`), same fields. Neither
`looseKey` (CARD-034) nor the Legend alias (CARD-039) is stored: both are lookup functions. The SAMPLE marker
(CARD-044) has no field (BLOCKED, H-020). API wrappers:
```ts
interface CardWithPrintings extends PlayableCard {
  printings: Printing[];            // printingSortKey order (CARD-070)
}
interface HealthResponse { status: 'ok'; snapshot: 'available' | 'missing'; catalogVersion: string | null }
interface SetsResponse   { catalogVersion: string; items: CardSet[] }          // setOrder order
interface CardPage       { catalogVersion: string; page: number; pageSize: number; total: number; items: CardWithPrintings[] }
interface CardResponse   { catalogVersion: string; card: CardWithPrintings }
type ErrorCode = 'bad-request' | 'not-found' | 'method-not-allowed' | 'snapshot-unavailable' | 'internal';
interface ErrorResponse  { error: { code: ErrorCode; message: string } }
```
Notes for the UI:
- `Printing.extra` holds API fields we don't map yet (e.g. `faction`); don't build on them, they
  may move into real fields once the live payload is verified.
- `variant.kind` is `"unknown"` for every printing until variant rules exist (CARD-040/041).
- Data files behind the API: `data/cards.json` (`CardSnapshot`) and `data/cards.report.json`
  (`IngestionReport`), written by `npm run ingest:cards`.
- **v1.68 (SPEC-001 0.6.6, H-1115):** `PlayableCard.flavorText` is a `string`, never `null`: Riot's `""` (no flavour
  text) is kept, an empty string never wins a CARD-015 conflict over text and is no `field-conflict`.
  `PlayableCard.championTag` is per card, from the printing CARD-015 keeps; `IngestionReport.championTagMismatches`
  lists **printings** whose own `tagIds` give another tag (or a champion unit whose tag is not its name), e.g.
  `OGN-235/298` while `karma channeler` has `karma`. `isChampionUnit` is `null` when `typeIds` is empty.
  `source.lastUpdated` is Riot's verbatim (`2026-12-07T17:46:38.192749+00:00`), so `catalogVersion` holds a second
  `+`: a reader splits at the **first** `+` only.
- **v1.71 (SPEC-001 0.6.11, H-1260):** `PlayableCard.typeIds` / `type` / `category` come from the type word in Riot's `altText`
  ("Riftbound Spell: ...") when it names exactly one known type, else from `cardTypeIds`; `domains` come from `colors` when every
  value is a domain name, else from `domainIds` (the order of `domainIds` kept when the names agree). New `IngestionReport.sourceOverrides:
  { printingId, field: 'cardTypeIds' | 'domainIds', riot: string[], used: string[] }[]`, sorted by `printingId` then `field`; a different
  order alone is not listed. `unmappedTypes` and `isChampionUnit: null` now follow the resulting `typeIds`. Snapshot shape and
  `schemaVersion` `'0.3'` unchanged; `data/cards.json` re-derived (39 RAD cards changed values).
- **v1.80 (H-1412, RJ 2026-12-14):** new `PlayableCard.friendlyName: string | null`. Set only for Legends whose champion
  name N is known (the `riotName` shared by every champion unit with the Legend's `championTag`; one shared function,
  `legendChampionNames` in `services/src/domain/legend-names.ts`, also used by the CARD-039 lookup; mirrored in
  `web/src/app/core/cards/name-key.ts`): `"<N>, <name>"` (`Evelynn, Agony's Embrace`, `Master Yi, Wuju Bladesman`). `null`
  for every other card and for a Legend with no N. `name`, `riotName`, `subtitle` and `cardKey` are unchanged for every card.
  New `IngestionReport.legendNoChampion: string[]`: `cardKey`s of Legends left without a `friendlyName`, sorted. The CARD-032
  collision check also fails when a Legend's `nameKey(friendlyName)` equals another card's key (CARD-032 now says so, *default, proposed*, H-1416). Screens, messages and
  exports (collection CSV, deck text) show `displayName(card) = friendlyName || name` (`web/src/app/core/cards/display-names.ts`);
  name lookups (`GET /api/cards/:cardKey`, imports) and name search (CARD-038) accept either form. Snapshot `schemaVersion`
  `'0.3'` unchanged; `data/cards.json` re-derived (only `friendlyName` added; 58 non-null, all Legends).

## Browser-side shared types (deck ownership engine, H-059)
**Not an endpoint.** These run in the browser only (OWN-093): nothing here is sent to or served by
`services/`. The engine lives in `web/src/app/core/decks/` (barrel `index.ts`, shapes in `types.ts`)
because its only consumer is the browser, `services/` isn't hosted (ADR-0004) and `web/` can't import
from `services/`. It is pure: no Angular, no storage, no network, no clock. Shapes follow the specs'
data contracts: [[Shared Cards and Lock-in]] v0.4 and [[Your Decks Ownership View]] v0.5 (runes are
cards: counted, shared and locked like any card, SHARE-006 / OWN-028), plus the parts of SPEC-001/002/003/006/007 they read.

| Group | Types |
|---|---|
| SPEC-008 (0.6, H-665) | `NameLock`, `StoredDeckLocks` (schema 2), `DeckLockV1` / `StoredDeckLocksV1` (read only to migrate), `DeckLockStore`, `SharedPoolInput`, `SharedPool`, `CardPool`, `CardUse`, `DeckLockState`, `CardAvailability`, `LockCheck` (`LockFailure`), `NameLockCheck` (`NameLockFailure`), `LockLoss` |
| SPEC-005 | `CollectionOwnership`, `DeckOwnershipView`, `ZoneSection`, `OwnershipCard`, `OwnedPrintingRow`, `MissingLine`, `CardBan`, `DeckTileSummary` (`OwnershipFilter`) |
| Read from other specs | SPEC-006 `UserDeck`, `DeckCard`, `DeckZone`, `DeckSource`; SPEC-007 `DeckOwnershipInput`, `DeckOwnership`, `CollectionCatalogView`, `StoredTags`, `Tag`, `StoredPrintingCodes`; SPEC-003 `StoredCollection`; SPEC-002 `BanListFile`, `BanStatus`; SPEC-001 0.5 `PlayableCard`, `Printing`, `CardSet` (subsets: `Printing` has no `collector`, `recordTypes`, `media`, `extra` and the other display fields; `PlayableCard.riotName` / `subtitle` and `stats.mightBonus` / `powerPips`, `CardSet.size` are optional so older test catalogs still type-check; `stats.cost` is the pip string) |

```ts
computeSharedPool(input: SharedPoolInput): SharedPool                              // SHARE-070
availability(pool: SharedPool, deckId: string, cardKey: CardKey): CardAvailability // SHARE-010/011/015
canLock(pool: SharedPool | null, deck: UserDeck, readOnly: boolean, isLocked: boolean): LockCheck // SHARE-020; null = ownership unavailable; isLocked from the lock store; no-cards = no entry at all
canLockName(pool, deck, cardKey, readOnly, isNameLocked): NameLockCheck              // SHARE-081 (H-665)
storedLockState(locks: readonly NameLock[] | null, deck: UserDeck): DeckLockState | null // SHARE-053 (a): locked when every name has a stored lock
storedLockedNames(locks, deck): CardKey[]                                          // OWN-121 (a) icons while ownership is unavailable
countedEntries(deck: UserDeck): { zone; entry }[]                                  // every entry of COUNTED_ZONES (= ZONE_ORDER, runes included)
lockLosses(before: SharedPool, after: SharedPool): LockLoss[]                      // SHARE-087…091: name locks a change drops, latest first
settleLocks(locks: NameLock[], ownedForDecks: (k) => number, decks): NameLock[]   // SHARE-090: the locks to keep (lock order)
migrateLocksV1(v1: DeckLockV1[], decks, ownership: { collection; tags } | null, now): StoredDeckLocks // SHARE-092
ownedForDecksOf({ collection, tags }): (cardKey) => number                         // COLL-081 without a catalog (merge, migration)
deckNeeds(deck): Map<CardKey, number>; compareLockOrder(a, b)                      // need(D, k); SHARE-030 (+ cardKey)
computeDeckOwnership(deck, ownership: CollectionOwnership, catalog | null, banData | null, today): DeckOwnershipView // OWN-025
summarizeDeck(deck, view, legality: { verdict; asOf } | null, format: { id; name } | null): DeckTileSummary
completionPercent(a: number, r: number): number | null                          // OWN-101 (b); null when r = 0
// text helpers: lockCheckMessage(), nameLockCheckMessage() ("Lock needs every copy available: a of q"), cardsShortText(), sharedIndicator()
// v1.37 removed: lockedShortfalls(), shortfallWarning(), shortfallNotice(), LockedShortfall, DeckLock (now NameLock)
// minimal stand-ins until SPEC-007 / SPEC-002 are built in web/: deckOwnership(input, cardKey) (COLL-081),
//   cachedDeckOwnership() (OWN-083, per input object), banStatus(data, cardKey, format, region, asOf) (LEGAL-B10)
```
Notes for the UI:
- Stored-record shapes (`UserDeck`, `StoredCollection`, `StoredTags` schema 3, `NameLock`, …) are defined once,
  in `web/src/app/shared/storage/records.ts`; `core/decks/types.ts` re-exports them. In code `TagTarget` is
  `string` (the spec's `p:` / `u:` pattern is not enforced by type) and `FormatId` is `'standard'`.
- Treat every input as an immutable snapshot. **H-060 must create a new `DeckOwnershipInput` object
  on every change** to the collection, tags, printing codes or catalog. `cachedDeckOwnership`
  reuses results per input object (WeakMap identity), so mutating an input in place would show
  stale counts.
- Treat `BanListFile` as an immutable snapshot too: `banStatus` builds its banned/upcoming lookup
  once per (file object, format, region, asOf) (OWN-080), so load a new object when the ban data
  changes.
- No rune exception anywhere in the engine (SHARE-006, OWN-028): `COUNTED_ZONES` = `ZONE_ORDER`, rune
  entries are allocated, summed, listed as missing (`Rune Pool:` in `missingText`) and held by locks
  like any entry. `OwnershipCard` has no rune flag. Deck entries must be DECK-096-valid (`qty` 1..999).
- Compute one `SharedPool` per input change and pass it to every deck view and tile (SHARE-071).
- Lock order (SHARE-030) is a total order: parsed `lockedAt` ascending with unparseable values
  after every parseable one, then the raw `lockedAt` string, then `deckId`, then (v0.6) `cardKey`.
- **Card-name locks (v1.37, SPEC-008 0.6):** `computeSharedPool` first keeps only valid name locks (deck in the store,
  name counted in it, one per (deck, name)) and settles them (SHARE-090: per name, in lock order, a lock that no
  longer fits is dropped whole, and every later one on that name too); the dropped ones count as not locked. A kept
  lock holds its deck's whole need (SHARE-031), so a locked name is never short. `DeckLockState` = `{ deckId, locked
  (every counted name locked, SHARE-083), lockedAt (latest name lock of a locked deck, else null), lockedNames,
  complete }`; `short` and `cardsShort` are gone. `CardPool` adds `cardName` and `free`; `CardUse` adds `lockedAt`;
  `CardAvailability` and `OwnershipCard` add `nameLocked`; `heldByThisDeck` is set when the name is locked. A tile
  of a locked name reads "q of q locked in" in any deck.
- `canLock(pool, deck, readOnly, isLocked)` (SHARE-020 v0.4.2; v0.6 the deck-level toggle): `isLocked` = every counted name has a name lock in a
  **readable** lock store (pass `false` when the store is unreadable, SHARE-061). `already-locked` is checked first,
  so it is returned also with a `null` pool (ownership unavailable) and on a read-only deck; the engine no longer
  reads the lock from the pool for this check. Show Unlock (no reason line) for `already-locked`.
- `lockLosses(before, after)` (SHARE-087…091, v1.37): every name lock that is locked in `before` and not in `after`
  for a deck still in `after`, latest lock first, as `{ deckId, deckName, cardKey, cardName, copies (= need),
  deckUnlocks }`; empty when free copies cover the change. Render with `app-lock-removal-notice`.
- Ownership unavailable (OWN-062/063, SHARE-053, OWN-065): `CollectionOwnership` `{ status: 'unavailable', locks? }`
  carries the stored locks (`readonly NameLock[]`; `null` = lock store unreadable; omitted = no lock known, treated
  like `null`). **The page must pass the stored locks** so locked decks keep their badge. Then:
  `OwnershipCard.label` is `''` (no count labels); `DeckOwnershipView.lock` is
  `{ deckId, locked: true, lockedAt, lockedNames, complete: false }` when every counted name has a stored name lock
  (lockedAt = the latest), else `null` (`storedLockState`); tiles still carry `nameLocked` from the stored locks. With `status: 'ok'` and `catalog === null`
  (OWN-063) the same state is built from the pool's lock facts (none when `locksIgnored`), holds discarded.
  `DeckTileSummary`: `ownershipLine` "Ownership unavailable", `ownershipFilter` `'unavailable'` (SHARE-051 rule 0,
  for every deck), `lockBadge` "Locked" for a locked deck, never "… cards short"; `null` otherwise.
- `OwnershipFilter` = `'ready' | 'partial' | 'none' | 'locked' | 'unavailable'`; `unavailable` and `locked` match none
  of the three ownership filter options (OWN-006).
- Completion (SPEC-005 v0.10.2 OWN-100, OWN-101; H-311): `DeckOwnershipView.summary` gains
  `completionFill: number | null` (A / R, exact, 0..1) and `completionPercent: number | null` (0 when A = 0, 100 when
  A = R, else `min(99, max(1, floor(100·A/R)))`; e.g. 34/66 → 51, 65/66 → 98, 1/300 → 1, 299/300 → 99). Both are
  `null` when R = 0 or ownership is unavailable (OWN-101 (c), also `catalog === null`). A and R are `copiesAvailable`
  / `copiesRequired` (every zone, runes and sideboard included); in a locked deck A is the copies locked in (50 of 54
  → 92). **The Deck detail header (OWN-010 (f)) and the list tile both read this value; never recompute it.**
- `DeckTileSummary` v0.9 fields (OWN-100…104), all from the same `DeckOwnershipView` (OWN-073), never stored (OWN-026):
  `legend: { name; imageUrl } | null` (the Legend tile's catalog name and `defaultPrintingId` thumbnail; `null` = no
  Legend, unknown card or catalog not loaded → the deck mark; still set while ownership is unavailable, OWN-100 (e));
  `completionFill`, `completionPercent` (= `view.summary`); `bans: DeckTileBans | null` = `{ banned, upcoming,
  upcomingFrom }` counting distinct `cardKey`s, `upcomingFrom` = earliest upcoming `effective` (`null` when
  `upcoming` is 0); `bans` is `null` when ban data is not loaded (any card `'unknown'`; an empty deck then reads
  `{ 0, 0, null }`, which shows nothing either way); `pilot: string | null` (`source.pilot` for a tournament deck,
  OWN-104); `readOnly: boolean` (`schemaVersion` above 1, DECK-091). `UserDeck`, Firestore rules and every
  `schemaVersion` are unchanged; the description is the deck's existing `notes`.

## Card-name locks and major-action sync (SPEC-008 0.6.1, SPEC-010 0.18.1; H-665, H-667)
- **Superseded for locks by v0.22 (H-721):** the lock record and `state/locks` keys are per deck now; see "Folders,
  deck copies and per-deck locks sync". The major-action and guest-mode notes below still apply.
- **Stored record** `StoredDeckLocks` `{ schemaVersion: 2, updatedAt, locks: NameLock[] }`, `NameLock { deckId, cardKey,
  lockedAt }`, at most one per (deck, name). `LocalDeckLockStore(backend, deckCards, migrate)` reads schema 1 and 2,
  never overwrites a newer or corrupt record, and on save drops name locks whose deck or name is missing (SHARE-062).
  A **v1 record is migrated on load** (SHARE-092) by `migrateLocksV1` (decks, collection and tags read raw) and written
  back as v2 (raw, so the next reconcile stamps the new entries and syncs them); v1 is never written again.
- **Cloud** `users/{uid}/state/locks`: `locks` map keyed `<deckId>|<cardKey>` → `{ lockedAt: timestamp | null,
  updatedAt: timestamp }` (SYNC-017), written with one `FieldPath` per entry. `parseNameLockKey(key)` splits at the
  first `|`; a key without `|` is the old per-deck shape. Migration: a pulled old **live** entry becomes one lock per
  counted name the old rule held in full (same `lockedAt`, stamped now, pending); every old key becomes a pending
  tombstone that the next push removes with `deleteField` (`planPush` purges legacy keys instead of writing a
  tombstone), in the same `update()` as the new entries. `MAP_CAPS.locks` = 6000 (SYNC-112); the rules cap matches.
- **Merge** (`mergePulled`): per-key LWW (SYNC-073); SYNC-071 deleted decks drop their name locks; SYNC-072 /
  SHARE-093 a locked name whose need changed elsewhere (or that left the deck) drops (pending), the notice "'<deck>'
  changed on another device while it was locked." shows when the deck had a lock before the merge; then SHARE-090 /
  SHARE-091: the locks the pull left short drop with one `lockDropNotice` (see "Browser stores and sync").
- **SyncEngine.majorAction()** (SYNC-126): signed in, not stopped / deleting, `isOnline()` and gate `open` → cancels
  the pending debounce and runs one full pass (`pullAndMerge` always, then `pushPending`); if any pass is running
  (`guard` counts them) it sets one follow-up flag and exactly one more pass runs when the last one ends. Offline,
  signed out or gate closed: nothing (stays pending). Deck deletions: `scheduleChange` arms no debounce when the only
  pending items are deletions inside their 10 s window; a separate Undo-window timer calls `majorAction()` when a
  deletion's window has ended and it is still pending (an Undo cancels it, so nothing runs).
- **AppStores.majorAction()** (`core/storage/app-stores.ts`): the app-level hook features call after a local save;
  `SyncService` connects it to the engine (`connect(changed, readOnly, major)`). Callers: `DeckImport.commit`,
  `CollectionImport.commit` / Undo, Deck detail Duplicate, every `DeckLocks` change (not the Delete lock release).
  "Add to your decks" / "Add another copy" (DECK-060 / DECK-064) are not built yet; they must call it when they are.
  Test stubs: since v1.39 (H-679) use the real `AppStores` over test stores, `provideTestStores(stores)`
  (`core/storage/testing/test-stores.ts`, the `ACCOUNT_STORES` token), not a `{ stores, majorAction }` object.
- **Guest test data (v1.39, H-679, SPEC-013 TEST-060…068):** `AppStores.account` is the account cache over
  `localStorage` and is the only store set `SyncService` gives the engine. `AppStores.stores` is a stable facade whose
  members resolve on each access: the guest stores while `AppStores.guest()` is true, else `account`. Guest stores come
  from `createGuestStores()` (a fresh `MemoryBackend`, no sync hooks) and are switched in by `enterGuest()` /
  dropped by `leaveGuest()`; `majorAction()` does nothing in guest mode. `SignInGate.content()` = `open() || guest()`
  decides what Collection, Decks and deck detail render; `open()` alone still gates imports, deck saves and
  Tournaments' deck controls. `GuestTestData.load(set)` (signed-out only) / `discard()`; `changed` emits after a guest
  Load or Change set. `SyncService` calls `leaveGuest()` on the first status that isn't `signed-out` (a sign-in) and
  `externalWrite()` after every status.
- **Pending Undo is bound to its stores (v1.40, H-681):** `AppStores.pin()` → `{ stores, valid(), ended }`: the concrete
  stores instance in use now, valid until the data's owner changes (`endMode()`: guest on / off, and the gate moving
  between open and not open, from `SignInGate.set`). Deck detail's Delete Undo and the collection import's Undo write
  through `pin.stores` only while `valid()`, and close their notice on `ended`, so a guest record never reaches the
  account cache (and an account record never reaches guest stores or a signed-out cache).

## Folders, deck copies and per-deck locks sync (SPEC-010 0.24 v0.22, SPEC-015 0.2.1; H-721)
- **`users/{uid}/state/folders`** (SYNC-020): `{ schemaVersion: 1, updatedAt, syncedAt, folders, placements,
  copiesMigratedAt }`. `folders`: `FolderId` → `{ name, icon, useForDecks, createdAt, updatedAt }` (timestamps) or the
  tombstone `{ deleted: true, updatedAt }`. `placements`: `<folderId>|<cardKey>` (`placementKey` / `parsePlacementKey`
  in `sync-types.ts`; the folder id is the first 8 characters) → `{ c: { <CopyKey>: int >= 1 }, t: ms }`; `{ c: {}, t }`
  is the tombstone. `copiesMigratedAt`: timestamp or `null`. Engine types `FoldersDoc`, `CloudFolder`,
  `CloudPlacement`; `PullResult.folders?`; `PushChanges.folders?` `{ replace, updatedAt, folders, placements,
  purgeFolders, purgePlacements, copiesMigratedAt? }` (an `update()` by `FieldPath` per changed folder / placement,
  `deleteField()` for purged tombstones; a `set()` only for the first write; `copiesMigratedAt` is sent only when set
  locally and never unset; a `set()` without it writes `null`).
- **Sync log** (all optional, filled by `cloneLog` for a log written before v0.22): `folders` and `placements`
  (`ItemStamp` per key), `pending.folders`, `pending.placements`, `pending.copiesMigrated`, `copiesMigratedSynced`,
  `recordUpdatedAt.folders`. `stampFolders` / `reconcileFolders` stamp each folder (hash without `updatedAt`) and each
  placement; a folder delete stamps the folder and its placements as tombstones in one save, so one push sends one
  `update()`. `pendingCount` counts them.
- **Merge** (`mergePulled`, `LocalSnapshot.folders?`, `MergeResult.folders?`): per folder by `updatedAt`, per
  placement by `t`, newer wins as a whole; SYNC-044 absence and SYNC-047 validation (`validFolder`,
  `validPlacement`, `validFolderId`); a placement whose folder is gone after the merge becomes a pending tombstone
  (*default, proposed*); `copiesMigratedAt` = local if set, else the cloud's; a pulled non-null value sets
  `copiesMigratedSynced`. Newer cloud schema → read-only area `'folders'`.
- **Push** (`planPush`): `MAP_CAPS.folders` 200 (live + tombstones), `MAP_CAPS.placements` 6000, `LIVE_FOLDER_CAP` 100;
  oldest tombstones are dropped early to fit (SYNC-119); live entries over a cap → the whole document is not sent,
  `tooLarge: ['folders']`, status "This data is too large to sync." (SYNC-124).
- **Deck documents** (SYNC-018 (a), (d)): `DeckDocLive.copies?` (map `cardKey` → `CopyKey` → int >= 1, empty = absent)
  and `copiesUpdatedAt?` (timestamp in Firestore, ms in the engine); `deckToDoc` / `deckFromDoc` round-trip them;
  `validDeck` checks them. Change time for latest wins = `max(updatedAt, copiesUpdatedAt)` (`deckChangeTime` for a
  `UserDeck`, `docChangeTime` for a document); `knownDecks` and the planned push stamp hold it. **Copies-only save:**
  `TrackedDeckStore.update()` with only `copies` / `copiesUpdatedAt` different from the stored deck
  (`isCopiesOnlyChange`) sets `copiesUpdatedAt = max(now, previous change time + 1 ms)` and keeps the stored
  `updatedAt`; it is pending and pushed like any deck change. A deck tombstone carries no copies.
- **Locks v3** (SYNC-017 v0.22): cloud key `d|<deckId>` (`deckLockKey`, `parseLockKey` in `records.ts`) →
  `{ lockedAt, updatedAt }`; unlock = `{ lockedAt: null, updatedAt }`. `stampLocks` takes a v3 `StoredDeckLocks`; a
  live log entry of an older shape becomes a pending tombstone, and `planPush` purges every old-shape tombstone with
  `deleteField()` in the same lock `update()` (the COPY-093 migration write; a stale key is removed at the next lock
  write). A v1 / v2 local record is **migration input only**: never reconciled, stamped or pushed; the merge keeps
  the local record v1 / v2 (old-shape cloud keys merge into it, `d|` keys are only remembered in the log) until the
  record is v3 or the merged folders record has `copiesMigratedAt`; then it writes v3 (a stored v2 record is replaced
  by the v3 locks the log knows) and old-shape cloud keys are ignored. With no record and no live old key in the
  cloud the merge works in v3. A pre-v0.18 key is never read as a v3 lock. SYNC-071 deletion still drops a lock;
  SYNC-072 keeps the lock and shows the notice; the v0.18 shortfall drops and `lockDropNotice` are withdrawn
  (SYNC-068: the repair does that).
- **Stores:** `BrowserStores.folders` (`TrackedFolderStore` over `LocalFolderStore`, read-only area `'folders'`);
  `LocalAdapters.folders`; `LocalAdapters.locks` is a `RawDeckLockStore` (`load` v3 view, `loadRaw`, `save`, `putRaw`);
  the engine reads `loadRaw()` and writes merges with `putRaw()`. `TrackedDeckLockStore.loadRaw()` gives the copies
  migration the stored record (no stamping); `save()` always writes and stamps v3. `browser-stores.ts` no longer
  converts v1 on load. `AppStores.stores.folders` is on the facade.
- **Repair hook** (SYNC-068 / SYNC-074, COPY-065): `EngineDeps.repairAfterPull?: (input: RepairInput) =>
  RepairOutput | null | Promise<...>`, `RepairInput { collection, folders, decks, locks }` (merged records, locks v3),
  `RepairOutput { folders?, decks?, locks?, notice? }`. Called by the engine after every merge of a pull (first
  sign-in included), inside the same stores-queue job, only when every area is readable, none is read-only and the
  lock record is v3 or absent. The hook must be pure (it must not call the tracked stores). Changed records are saved
  raw and stamped as user changes (decks through `stampDeckSave`, so a copies-only repair moves `copiesUpdatedAt`), so
  the same pass pushes them (no extra pull); `notice` joins the merge notices (info).
- **Account deletion:** `deleteAll` removes `state/folders` after the other state documents (`STATE_DOCS`); a failed
  deck-list read reports `remaining: 5`. Sign-out and every SYNC-142 clear remove `rift.folders` (`clearLocalData`).
- **Rules / indexes:** `state/folders` is a known path (get, delete, create, update for the owner); keys
  `schemaVersion`, `updatedAt`, `syncedAt`, `folders` (map <= 200), `placements` (map <= 6000), optional
  `copiesMigratedAt` (timestamp or null); live deck documents allow `copies` (map) and `copiesUpdatedAt`
  (timestamp); `state/locks` stays <= 6000. `firestore.indexes.json` exempts `state.folders`, `state.placements`,
  `state.copiesMigratedAt`, `decks.copies`, `decks.copiesUpdatedAt` (`history`, `cardsEditedAt`, `forkedFrom` already).
- **Measured (H-721, `locks-size.spec.ts`):** see the test output; 100 locked decks under 15 KB; 2,400 placements
  with 2 copy keys under 700 KB; the 6,000-placement cap with 2 keys under 1 MiB.

## Physical copies engine (SPEC-015 0.2.1 COPY-001…107; SPEC-005 OWN-140, OWN-141; H-721)
Pure, browser-only, in `web/src/app/core/copies/` (`index.ts`); no Angular, storage or clock.
- **Stored shapes** (`shared/storage/records.ts`): `CopyKey` (`printingId` or `u`), `CopyCounts`, `Folder`, `FolderIcon`, `StoredFolders` (`schemaVersion: 1`, key `rift-builder.folders`), `UserDeck.copies?` / `copiesUpdatedAt?` (COPY-101), `DeckLock`, `StoredDeckLocks` **v3** (COPY-102). The SPEC-008 v2 record is now `StoredNameLocks` (migration input only). `LIMITS.maxFolders` 100, `maxFolderName` 40.
- **Stores** (`core/storage/local-stores.ts`): `LocalFolderStore` (newer / damaged never overwritten, COPY-104); `LocalDeckLockStore(backend, deckCardKeys)`: `loadRaw()` v1 / v2 / v3, `load()` v3 (a v1 / v2 record is read as deck locks, `legacyDeckLocks`, never written by a read), `save(v3)` drops locks of missing decks, one per deck; `putRaw()` for the sync engine.
- **`computePlaces(input: PlacesInput): PlacesView`** (COPY-003, 040, 070…081, 103, 107): Card Inbox (`none`) = owned − placements; rows Card Inbox → folders (folder order) → decks (Decks list order); `byDeck[D].cards[k]` = `DeckHolding` (need, held, heldExcluded, missing, extra, heldByCopyKey, availableTo, otherDecks). Builder additions to the spec shape: `PlacesInput.catalog` may be null (take order then by `printingId`), `readOnlyDeckIds`, `locks` null = unreadable; `PlacesView.locksIgnored`; `DeckPlaces.lockedAt`.
- **`autoFill(input, deckId, only?): AutoFillResult`** (COPY-030…036): release (excluded copies, then extras in reverse take order) to Card Inbox, then take free copies Card Inbox → deck-allowed folders; within a place `u` → base → other printings → missing printings. Nothing for a locked or read-only deck.
- **`planImportFill(input, addedCardKeys): ImportFillPlan`** (SPEC-015 0.4 COPY-067, H-960): `ImportFillPlan { decks: ImportFillDeck[]; taken }`, `ImportFillDeck { deckId, deckName, moves, taken }`. Pure and deterministic; `input` = the state as the import commit leaves it (collection after the import, after the COPY-061 / 062 removals and COPY-063 re-keys, without the locks they drop). Unlocked, writable decks only (locked and `readOnlyDeckIds` never take), sorted `createdAt` ascending then `id` (`importFillOrder`); each runs COPY-033's take step for the added cards only (shared with `autoFill`), free copies only (never excluded, never from a deck or a folder not used for decks), each deck to the full before the next; never releases. Only decks taking ≥ 1 copy are listed; empty plan = no step. Helpers: `addedCardKeys(before, after)` (cards whose `quantity` rose, WISH-071 rule), `importFillMoves(plan)`.
- **`applyMoves(state, moves, now)`** → `{ folders | null, decks[] }` (only changed records; decks get `copiesUpdatedAt = now`, `updatedAt` unchanged). **`planUndo(input, moves)`** → `{ moves, partial }` (COPY-035 (d), (e), COPY-023).
- **`planRemoval(input, after)`** (COPY-061…063) → `{ fromNone, lines, reKeyed }`; `suggestedChoice`, `choiceComplete`, `removalMoves(input, plan, choice)` → `{ moves, unlockedDeckIds }`. Builder reading (*default, proposed*): on a printing change, decks holding the removed copy key re-key to the new one before the step (locked decks first), so they keep their count and lock (AC 11).
- **`repairPlacements(input)`** / **`repairStored({ collection, folders, decks, locks, now })`** (COPY-065): folders newest first → unlocked decks least recently updated first → locked decks newest lock first; a locked deck that loses copies is unlocked. `repairStored` returns null or the changed records.
- **`migrateToCopies({ collection, tags, decks, catalog, locksV2, now })`** (COPY-090…093) → `{ decks (changed only), locks v3, folders (copiesMigratedAt), unlockedDeckIds }`.
- **`autoFillNotice(first, result, placeName, folderOrder)`**, `placesPhrase`, `copiesWord` (COPY-035 text).
- **Deck views** (`core/decks/copies-pool.ts`): `computeDeckPool({ decks, locks, ownership, folders })` is what every page computes. After the migration (`folders.copiesMigratedAt` set) it is `computeCopiesPool` (a `SharedPool` with `places: PlacesView`; `availability()` then returns available = held, OWN-140; a deck is locked by its `DeckLock`); before it, the SPEC-008 pool with deck locks read as every name locked (*default, proposed*). `deckLocksFrom`, `nameLocksFrom` convert between lock shapes. `storedLockState` / `storedLockedNames` take deck locks (legacy name locks still read).
- **`repairAfterPull(input, now?)`** (`copies.service.ts`, pure): the COPY-065 repair wired as the sync engine's `EngineDeps.repairAfterPull` by `SyncService`; returns the changed records and the COPY-065 notice, or null.
- **`Copies` service** (`core/copies/copies.service.ts`, root; started by the app shell): `settle()` runs the one-time migration (signed in: only after the first pull) with the COPY-094 notice and a SYNC-126 major action, else the COPY-065 repair with its notice; `input()` (null = unreadable, COPY-026); `fill(deckId, { only?, major? })` → `FillOutcome { result, moves, text(first), places() }` or `'unavailable'` (one write set, decks then folders, rolled back on failure); `undo(moves)` → `{ partial }`; **H-722:** `moveHere(deckId, cardKey, from)` → `{ taken, moves }` or `'unavailable'` (COPY-079 Move here: up to the deck's missing count, take order, never an excluded copy, never out of or into a locked / read-only deck); `holdDeleted(deck)` / `releaseDeleted(deckId)` (COPY-055: a deleted deck's copies are not free while its Undo window is open; `input()` lists it as a read-only deck); `changed` emits after every write. Notice texts `MIGRATION_NOTICE`, `REPAIR_NOTICE`, `PARTIAL_UNDO_NOTICE`, `COPIES_UNREADABLE` (COPY-026), `fillMovedNotice(n, deck, places)` (COPY-080), `CARD_INBOX`; `fillSources(moves, placeName, folderOrder)` in `notices.ts`.
- **Deck side (H-722, SPEC-005 OWN-142…147, SPEC-006 DECK-119 / 132 / 140 / 083, SPEC-015 COPY-035, 052, 053, 077…081):** `FillNotices` (`shared/deck/fill-notices.ts`, root): `afterWrite(deckId, first, action?)` runs auto-fill after a deck write (editor Save, Restore, Fork, Duplicate, Import deck) and shows the COPY-035 notice, with **Undo** (10 s, `FILL_UNDO_MS`) when copies moved and the caller's own action (Open, View deck) beside it; `fillFree(deckId, deckName, only?)` (COPY-080); `moveHere(...)` ("Moved 1 copy of Ion Arc to Kennen Tempo.", COPY-023 wording). Two-action notices: `openTwoActionNotice(snackBar, message, action, extra, config)` and `NoticeData.extra` in `notice-snack-bar.ts`. Pure view: `deckCardCopies({ places, deckId, card, folders, tags, canMove, foldersUnreadable })` → `{ heldLine, keyLines, excludedHeldLine, shortfall[{ text, fill?, move?, placeName? }], notAvailable }` and `fillableCopies(places, deckId)` (`shared/deck-detail/copies-view.ts`); `DeckListEntry.freeHint` and `freeHintText(f)` (OWN-145); `DeleteDialogData.copies` and `deleteCopiesLine(n)` (COPY-055); `freeCopies` = held + free after the migration (COPY-077); `LOCK_TEXT.confirmBody` and `unlockedNotice` are the COPY-053 texts.
- **Withdrawn here:** the per-name Lock / Unlock control (`app-name-lock-action`) and `DeckLocks.lockName` / `unlockName` (COPY-050, OWN-144). The lock texts (COPY-053) and the deck UI are built in H-722 (above); Collection places UI H-723; import removal step H-724; test data shape H-726 (see "Test data on live").

## Wishlist engine, store and sync (SPEC-016 0.1.3 WISH-010…095; SPEC-010 0.24 SYNC-021 v0.23; SPEC-003 IMP-052 / 073 / 075 v0.19.1; H-727)
Pure engine in `web/src/app/core/wishlist/` (`index.ts`); no Angular, storage or clock. The Wishlist page is H-728, Deck detail "Add missing to wishlist" H-729 (SPEC-005 OWN-152: `app-deck-missing` inputs `wishlist`, `wishlistBlocked`, output `wishlistRequested`; the page sends the press to `Wishlist.addMissing` and its notice's 10 s Undo to `Wishlist.undo`; hidden in guest mode).
- **Stored shapes** (`shared/storage/records.ts`): `WishlistEntryId` (`w_` + 6 base-62, `WISHLIST_ENTRY_ID_PATTERN`), `WishlistEntry { id, cardKey, printingId, anyPrinting, want 1..99, fromDecks: deckId → int, createdAt, updatedAt }`, `StoredWishlist { schemaVersion: 1, updatedAt, entries }`, `WishlistStore { load, save }`. Browser key `rift.wishlist` (`LocalWishlistStore`: newer / damaged never overwritten, WISH-083), `TrackedWishlistStore` (per-entry stamping, read-only area `wishlist`), `BrowserStores.wishlist`, `LocalAdapters.wishlist`. Cleared with the cache (SYNC-142: every `rift.` key).
- **Entry rules** (`shared/storage/wishlist-entries.ts`, shared with the sync merge): `WISH_MAX_WANT` 99, `WISH_MAX_ENTRIES` 2000, `newWishlistEntryId(taken)`, `deckPart(e)`, `sameChoice(a, b)`, `olderFirst`, `wishlistLeftSentence(removedCount)` (WISH-074; the import's and an accepted trade's notice, v1.113), `capFromDecks(e, deckOrder)` (WISH-043: least recently updated deck first; unknown deck keys first), `dropGoneDecks(e, existing)`, `combineDuplicates(entries, now)` (WISH-091: older wins; max contribution per deck; larger user part; want capped at 99).
- **Computed types** (`core/wishlist/types.ts`): `WishlistInput { wishlist, decks, keptDeckIds?, places: PlacesView, catalog, banStatus(cardKey) }` (H-758: `keptDeckIds` = `decks.unreadableIds()`, records that exist but can't be read, so their `fromDecks` keys are not dropped; `setWant`, `setPrinting` and `applyArrivals` take the same list as an optional last argument), `NeededFor`, `WishlistEntryView` (spec shape), `WishlistView`, `AddMissingResult`, `ArrivalResult`, and `WishlistUndo` (builder addition: `{ id, before, after }[]`, device-local, the Undo record of Remove, Add missing and the import).
- **Functions** (`core/wishlist/wishlist.ts`): `computeWishlistView(input)` (entries in stored order; `cardCount` / `copiesWanted` over all entries; the page sorts and filters); `neededFor(input, cardKey)` (live, Decks list order, never a locked deck), `chipText`, `printingLabelOf(catalog, printingId)` (COLL-101 (e)); `addCard(w, { cardKey, defaultPrintingId }, now, newId?)` → `'added' | 'max' | 'full'`; `wantedCopies(w, cardKey)`; `setWant(w, id, want, decks, now)`; `setPrinting(w, id, printingId | 'any', catalog, decks, now)` → `{ wishlist, mergedInto, notice }` (WISH-014 merge, "Combined with your other <label> entry."); `removeEntry(w, id, now)` → `{ wishlist, removed, undo }`, `removedNotice(name)`; `undoRecord(before, after)`, `undoWishlist(current, undo, now)` → `{ wishlist, partial, restored }` (an entry changed since is left: partial); `addMissing(input, deckId, now, newId?)` (spec signature + optional id source), `addMissingNotice(result, deckName)` → `{ kind: 'success' | 'info', text }` (WISH-054 (a)–(c)); `applyArrivals(w, before, after, tags, decks, now, catalog?)` (spec signature + optional catalog for the COPY-033 (b) order and WISH-082 (b)); `wishlistLeftSentence(e)` (WISH-074); `mergeWishlist(local, cloud, now)`; `WISH_TEXT`, `emptyWishlist(now)`.
- **Builder choices (*default, proposed*, listed for the spec):** when 99 caps `want` in Add missing, `fromDecks[deck]` grows only by the copies actually added (so Σ fromDecks ≤ want never lowers another deck); a restored (Undo) entry gets `updatedAt = now`, everything else as it was, and a restore that would leave two entries of one choice combines them (WISH-014).
- **`Wishlist` service** (`core/wishlist/wishlist.service.ts`, root): `load()` (empty record when none; `'unreadable'`), `addCard`, `setWant`, `setPrinting`, `remove` (→ `WishlistUndo`), `undo(undo)` → `{ partial }`, `addMissing(deckId, readOnlyDeck?)` (H-729: `decks.list()` leaves a newer, read-only record out, so Deck detail passes it) → `{ status: 'done', result, notice, undo }` or `{ status: 'unavailable', reason }` (WISH-055 reasons: `WISH_TEXT.addMissingUnreadable`, `COPIES_UNREADABLE`, `CARD_DATA_REASON`); each is one save (debounced push, not a major action, WISH-056). `applyImport(stores, before, after, tags, decks, catalog)` / `undoImport(stores, change)` are the import hook; `changed` emits after a write.
- **Import hook** (`core/import/collection-import.ts`): the commit's `saveCollection` runs `applyArrivals` right after the collection write, in the same held change (WISH-070); the commit notice ends with `wishlistLeftSentence(e)` (IMP-073 v0.19.1); `LastCommit.wishlist` keeps the `ImportWishlistChange { removedCount, undo }` and the import Undo restores those entries when unchanged (IMP-052 / IMP-075 v0.19.1, WISH-076). A wishlist that can't be read is skipped and never written; a wishlist failure never fails the import.
- **`users/{uid}/state/wishlist`** (SYNC-021): `{ schemaVersion: 1, updatedAt, syncedAt, entries }`, `entries`: `WishlistEntryId` → `{ cardKey, printingId, anyPrinting, want, fromDecks, createdAt, updatedAt }` (timestamps) or the tombstone `{ deleted: true, updatedAt }`. Engine types `WishlistDoc`, `CloudWishlistEntry`; `PullResult.wishlist?`; `PushChanges.wishlist?` `{ replace, updatedAt, entries, purge }` (one `FieldPath('entries', id)` per changed entry, each entry replaced whole; `deleteField()` for purged tombstones; `set()` only for the first write). Log: `StoredSyncLog.wishlist` stamps, `pending.wishlist`, `recordUpdatedAt.wishlist`, `hashWishlistEntry`; `stampWishlist` / `reconcileWishlist`. Merge (`mergeWishlistDoc` in `merge.ts`): per entry, newer `updatedAt` wins (ties to the cloud), then the WISH-091 duplicate rule, the combined entry and the newer one's tombstone stamped `max(now, pulled + 1 ms)` and pending. `MAP_CAPS.wishlist` 2000 (tombstones dropped early, SYNC-119). `STATE_DOCS` has `wishlist` (deleted with the account, SYNC-096). Rules: `exactKeys(['schemaVersion','updatedAt','syncedAt','entries'])`, `entries` map ≤ 2000; `firestore.indexes.json` exempts `entries`.

## Hide from friends and Collection Select mode (SPEC-018 FRND-040…047; SPEC-010 SYNC-171 (d), SYNC-172; SPEC-007 COLL-118 v0.24; SPEC-015 COPY-024; H-833)
**Not an endpoint.** The owner's side only; the friend view is in "Friend view" below (H-860).
- **Pure helpers** (repo-root `shared/sharing.ts`, imported in web as `@shared/sharing`; no Angular or Firebase, so `functions/` can use them for H-860): `HiddenEntry { h, t }`, `SharingMaps { hiddenDecks, hiddenFolders, hiddenCards }`, `SharingMapName`, `SHARING_CAPS` (400 / 200 / 6000), `SHARING_MAP` (deck / folder / card → map), `isDeckHidden`, `isFolderHidden`, `isCardHidden` (only `h: true` hides; null = nothing hidden, FRND-041), `hiddenSets(s)` → `{ decks, folders, cards }`, `emptySharingMaps()`, `bulkHideAction(s, keys)` → `'hide' | 'show'` (show only when every key is hidden, FRND-047 (b)), `setHidden(s, map, keys, hide, now)` → `{ maps, changed }` (hide skips hidden keys, show writes `{ h: false, t }` for hidden ones), `distinctCardKeys(selection)`, `bulkHideNotice(action, n)`.
- **Stored shape** (`shared/storage/records.ts`): `StoredSharing extends SharingMaps { schemaVersion: 1; updatedAt }`, `SharingStore { load, save }`. Browser key `rift.sharing` (`LocalSharingStore`, newer / damaged never overwritten); `TrackedSharingStore` (read-only area `sharing` throws `ReadOnlyAreaError`); `BrowserStores.sharing`, `AppStores.sharing`, `LocalAdapters.sharing`. **Locally only hidden entries are kept**; "shown again" lives in the sync log as a deleted stamp.
- **Sync:** one log area `sharing`, keys `d:<deckId>`, `f:<folderId>`, `c:<cardKey>` (`sharingLogKey`, `parseSharingLogKey`); a live stamp = hidden, a deleted stamp = the `{ h: false, t }` tombstone (30 days, then `deleteField()`). `stampSharing` / `reconcileSharing`; `SharingDoc`; `PullResult.sharing?`; `PushChanges.sharing?` `{ replace, updatedAt, hiddenDecks, hiddenFolders, hiddenCards, purgeDecks, purgeFolders, purgeCards }` (one `FieldPath(map, key)` per changed entry; `set()` only for the first write). Merge (`mergeSharingDoc`): per entry, newer `t` wins, ties to the cloud; invalid entries skipped (SYNC-047); a newer `schemaVersion` makes the area read-only (SYNC-046). `STATE_DOCS` has `sharing` (pull, clears, account deletion). Rules: `validSharing(d)` in its own `// ---- H-833 sharing` block (exact keys, `schemaVersion` 1, `syncedAt == request.time`, map caps), separate allow lines for `state/sharing`; `firestore.indexes.json` exempts the three maps.
- **`Sharing` service** (`core/sharing/sharing.service.ts`, root): `load()` → `StoredSharing` (empty when none) or `'unreadable'`; `bulkAction(s, keys)`; `set(kind, keys, hide)` → `{ status: 'done', changed, action, undo }` | `{ status: 'too-many' }` (FRND-047 (e): live + unexpired tombstones over the cap) | `{ status: 'unavailable', reason }`; `undo(u)` → boolean (FRND-046); `forget('deck' | 'folder', id)` → was it hidden (FRND-045 (a), (b): silent tombstone); `notice(r, bulk, n?)`; `changed` emits after a write; `now` clock seam. Texts `SHARING_TEXT`, `SHARING_UNDO_MS` 6000. Every change is one save (one debounced `update()`), never a major action (FRND-044).
- **UI:** `app-hidden-badge` (`shared/deck/hidden-badge.ts`, "Hidden from friends"); `DeckTile.hiddenFromFriends` input; Deck detail ⋮ **Hide from friends / Show to friends** (also on locked and read-only decks), the mark in the meta line, Duplicate and Fork of a hidden deck start hidden (FRND-045 (d)), a deck whose delete becomes final is forgotten (FRND-045 (a)); Decks list shows the mark only. Collection: folder ⋮ item and "Hidden from friends" status, `RailRow.hidden` and `railRows(…, hiddenFolders)` (label ends ", hidden from friends"); deleting a folder forgets it (Undo restores it). Card dialog: `CardDialogData.hidden?(cardKey)` / `onHide?(cardKey, hide)` and a **Friends** section (card-level, every printing); `CollectionTile.hiddenFromFriends` (top-left mark outside Select mode).
- **Select mode** (`pages/collection/collection-select.ts`: `COLLECTION_SELECT_TEXT`, `removeManyText(n, c, place)`): Select / Done in every place; tiles become `role="checkbox"`; a sticky bottom bar ("`<n>` cards selected · `<c>` copies", phones "`<n>` selected · …") with Cancel, Hide from friends / Show to friends (on K, the distinct cardKeys), **Move to…** and **Remove from collection** (Card Inbox or a folder only; otherwise disabled with the reason, `disabledInteractive`). `Copies.deleteManyFromCollection(items, from)` → `{ count, removed }` | `'unavailable'`: one write set (folder, then collection; a failed collection write puts the folder back); `deleteFromCollection` now calls it.
- **Move to… with copies in decks (v1.121, H-2196; COLL-118 (h)):** the question is asked by `chooseDialog(dialog, data)` (`shared/dialog/confirm-dialog.ts`) → `true` (the action), `'other'` (the second action) or `false` (anything else). `ChoiceDialogData` is `ConfirmDialogData` plus the optional `other`, the label of an outlined button between Cancel and the action; without it the dialog is the usual one. `confirmDialog` still gives a boolean. Skip cards in decks (`'other'`) shows only when `spreadOutsideDecks(picked, sources)` (`collection-select.ts`: `spreadMoves` without the deck copies) is not empty, and moves just that.

## Card snapshot in the web app (ADR-0013, accepted by RJ 2026-12-08; H-941 part a, builder item H-942)
**Not an endpoint.** The `/api` server above is **local-only (development and tests) and not hosted** (ADR-0013 point 7,
[[ADR-0004 Hosting (Deferred)]] stays deferred). The deployed web app reads its cards from a static file instead.
Part a below states the delivery; the field model is SPEC-001 0.6 (0.5 from **H-943** (2026-12-08, the first live snapshot); 0.6 images from H-948).
- **File:** `data/cards.json`, our normalized catalog in the SPEC-001 0.6 format (`CardSnapshot`, [[Card Data Model]];
  `schemaVersion` `'0.3'`; `catalogFromSnapshot()` treats any other `schemaVersion` like a failed load), written by `npm run ingest:cards` (RJ's PC), **committed to git** (it was git-ignored; `data/raw/` stays
  git-ignored). `data/cards.report.json` stays a local ingest output. Nothing in it is written by hand and no other source feeds it.
- **Load:** `card-data.ts` loads it as a **lazily loaded chunk**, as it does `data/banlist.json` and `data/formats.json`
  (`import('…/data/cards.json')`, outside the main bundle, once per session), **in place of the `/api` fetch** (`/sets` and the paged
  `/cards`). The result is the same `CatalogResult` / `CollectionCatalogView` as today (`catalogVersion`, `sets`, `cards` by `cardKey`,
  `printings` by `printingId`), so no page changes. Test-data mode (SPEC-013 TEST-024, `loadCatalog()` with the stored test marker) and
  the dev `rift.dev.sample` loader are unchanged. `loadApiCatalog()` (imports resolve against the real catalog, TEST-033) now reads the snapshot.
- **If the chunk fails to load:** reuse today's failure behaviour: `{ status: 'error' }`, remembered as failed (`apiFailed`) and forgotten on
  `reload()` or a catalog source change (H-679), so pages show the same card-data error and retry as they do for a failed `/api` fetch.
  No fallback to `/api`, no partial catalog.
- **Images:** the image URL is built from **Riot's address for each `media[]` entry** and is **never downloaded, copied or re-hosted** by us
  (CARD-005). The snapshot keeps the relative urls in `Printing.media` (`cardImage`, `illustration`); `art.thumbnailUrl` = `art.fullUrl` =
  media base + `media.cardImage` (the full printed card, CARD-056, RJ 2026-12-09) and `art.illustrationUrl` = media base + `media.illustration`
  (art only, `null` on 249 printings), joined with one `/` (CARD-055). **Media base (0.6.7):** `https://map.rgpub.io/public/riftbound/<data.version>/` (bare `source.apiVersion`, today `1.5.21`; `RIOT_MEDIA_BASE_URL` overrides, empty = no addresses)
  (SPEC-001 0.6; [[Riot Content API Live Shape]] L28: named by RJ 2026-12-09, checked by GETs, not in Riot's docs), a committed default in the
  ingest, so `data/cards.json` builds the same without `.env`; `RIOT_MEDIA_BASE_URL` overrides it, and an empty value writes no image URLs
  (every `art.*Url` and `source.mediaBaseUrl` `null`, the missing-image placeholder). The base used is `source.mediaBaseUrl`. The browser loads
  each image from Riot's host; battlefields are landscape (SPEC-001 Open question 24).
- **Date:** the snapshot's `source.lastUpdated` (Riot's `data.lastUpdated`) reaches the UI through `catalogVersion` (CARD-068) and is shown as
  "Card data as of `<date>`" on Collection (SPEC-007 COLL-124, *default, proposed*). No new field. Built in H-946 (v1.68):
  `shared/collection/card-data-as-of.ts` `catalogDate(catalogVersion): string | null` (the 10 characters after the **first** `+`, when
  they are a real `YYYY-MM-DD`) and `cardDataAsOf(catalogVersion): string | null` ("Card data as of December 7, 2026", LOG-021 form);
  null for `generated`, `test-data-…`, `0.2+1733600000`, `0.2+2026-02-30`, and the line is left out.
- **Refresh:** RJ runs `npm run ingest:cards` when Riot's `lastUpdated` changes, then commits `data/cards.json` and deploys. A scheduled CI job may
  run it only after the production key (H-011); not before (a development key expires in 24 hours).
- **Ending:** if Riot's agreement ends, delete `data/cards.json` and redeploy (ADR-0013 point 6).
- **Size (H-943, 2026-12-08 live payload):** 6 sets, 1,108 cards, 1,415 printings. `data/cards.json` 3.01 MB (269 KB gzipped); the lazy
  `cards-json` chunk 1.95 MB raw, 234 KB gzip -9 (Angular's transfer estimate 131 kB). Outside the initial bundle (ADR-0013 Consequences).

## Deck legality engine (SPEC-002 0.8.1, H-194, H-720)
**Not an endpoint.** Browser only, pure (LEGAL-R01): `web/src/app/core/legality/` (barrel `index.ts`, shapes in
`types.ts` = the SPEC-002 data contract; `LegalityFormatId = FormatId = 'standard' | '2v2'`, LEGAL-F01). There is no API copy yet (LEGAL-R06 wants
the same evaluator in the API; `services/` has no legality endpoint and is not hosted, ADR-0004).

Data files (versioned JSON in `data/`, LEGAL-B01, LEGAL-C01), bundled into one lazy chunk by
`CardData.loadLegalityData(): Promise<LegalityData | null>` (`{ bans: BanListFile; formats: FormatsFile }`, once per
session, a failed load retries next call); `loadBans()` reads the same promise.
- `data/banlist.json` (`schemaVersion: 1`, `dataVersion: "2026-12-26.1"`, `lastVerified: "2026-12-26"`): `standard`/`global` `verified`, the four
  SPEC-002 waves (B09: 15 cards + 7 battlefields as of 2026-11-23), no `coveredFrom`, no placeholder wave;
  `2v2`/`global` `status: 'unverified'`, **`coveredFrom: "2026-11-23"`** (LEGAL-B11 (e), F05), three waves: the snapshot
  `2v2-before-2026-11-23` (Master Yi + 6 cards + 5 battlefields, not a Riot wave) with **`datesArePlaceholder: true`**
  (its dates only order the waves and are never shown), the real Radiance wave `2v2-2026-11-23`, and
  `2v2-seen-2026-12-26` (Fight or Flight, also `datesArePlaceholder: true`: the first day it was read on the Rules Hub;
  the real date is unknown). 1 Legend, 14 cards and 7 battlefields as of 2026-11-23; 15 cards as of 2026-12-26 (LEGAL-F04).
- `data/formats.json` (**`schemaVersion: 3`**, `dataVersion: "2026-11-30.1"`, `lastVerified: "2026-11-28"`):
  `standard` (deck rules 40 exact / 3 / 3 / 12 / 3 / 10, the nine SPEC-002 set rows, `excludedSets: ['OPP','JDG','PR']`)
  and **`2v2`** (`name: "2v2"`, `supported: true`, the same deck rules, **`setsSameAs: "standard"`**, `sets: {}`,
  `excludedSets: []`; LEGAL-F02, F03). `sideboardStatus` is shelved (LEGAL-F06) and not in the file.
- Shapes added in 0.8: `BanWave.datesArePlaceholder?: boolean`, `BanList.coveredFrom?: IsoDate`,
  `FormatDef.setsSameAs?: LegalityFormatId`, `FormatsFile.schemaVersion: 3`, `LegalityResult.notices: string[]`
  (always `[]`: the single-2v2-deck notice is shelved), `TeamRequest`, `TeamResult`, `TeamRuleResult`, `TeamViolation`,
  `FormatChip`. `BanStatus` (core/decks/types.ts): `banned` has `waveName: string | null` and `bannedSince: IsoDate |
  null` (null for a placeholder-dated wave), and a new `{ status: 'unknown' }` (the list does not cover `asOf`).

```ts
evaluateLegality(req: LegalityRequest, catalog: LegalityCatalog, bans: BanListFile, formats: FormatsFile): LegalityResult
  // every section A rule (LEGAL-001…019 incl. 006a) in ID order; throws Error('Invalid input: format not offered: …')
  // for any id without a supported FormatDef (LEGAL-F01, F07: sealed, draft, 2v2-sealed, free-for-all, …)
evaluateTeam(req: TeamRequest, catalog, bans, formats): TeamResult
  // LEGAL-T01…T04: each deck alone as '2v2', then T02 (Legends differ by cardKey) and T03 (no shared battlefield
  // cardKey, one violation each); verdict = LEGAL-R04 over a.rules, b.rules and teamRules. No screen (T05 shelved).
otherFormatChips(req, catalog, bans, formats): FormatChip[]       // LEGAL-F08: one per offered format other than req.format
chipText(formatName, verdict): string                            // "2v2: legal" / "2v2: not legal" / "2v2: not checked"
OFFERED_FORMATS: ['standard', '2v2']
legalityCatalog(view: CollectionCatalogView): LegalityCatalog   // cached per view object; isSample = NO_SAMPLE_MARKER
toDeckInput(deck: Pick<UserDeck, zones>): DeckInput             // SPEC-006 mapping, canonical names
verdictOf(rules): 'legal' | 'illegal' | 'incomplete'            // LEGAL-R04
supportedFormat(formats, id): FormatDef | null                    // setsSameAs resolved (sets, excludedSets from the
                                                                 // target); null if the target is missing or chained
setStatus(def, region, catalogSets, code, asOf): SetStatus       // LEGAL-C02: legal | excluded | not-yet | preview | rotated | unknown
bannedSet(bans, format: string, region, asOf, keyOf = nameKey): Map<cardKey, { entry, wave }>   // LEGAL-B02 (also used by
                                                                 // banStatus); the evaluator passes the LEGAL-019a lookup
resolverFor(catalog): (name) => cardKey | null                   // LEGAL-019 / 019a: full SPEC-001 lookup (CARD-033/034/039)
checkFormats(file, catalog?, today?): DataIssue[]                // C06, C08 (official Riot host for any date), C09 warnings,
                                                                 // 'sets-same-as' (F03: missing or chained target)
checkBanList(file, catalog?): DataIssue[]                        // dates, B06 sources, B05 names resolve (LEGAL-019a lookup)
                                                                 // with matching kind
```
- `LegalityCatalog { catalogVersion, cards: Record<cardKey, LegalityCardView>, sets: LegalitySetView[], isSample? }`.
  **LEGAL-C10 is stubbed:** `isSample(card, printing)` decides SAMPLE; SPEC-001 CARD-044 has no marker yet (H-020), so
  the browser catalog uses `NO_SAMPLE_MARKER` (always false) and nothing guesses from set code or number. When the
  marker exists, set `isSample` in `legalityCatalog`.
- Names resolve through the full SPEC-001 `nameLookup` with `legendAliases` (CARD-033: exact, CARD-034 article, CARD-039 Legend as
  `"<champion>, <title>"`; LEGAL-019a, v1.68, H-1117; Riot data only, no alias table): exactly one `cardKey`, else LEGAL-019.
  Ban entries are keyed the same way (a miss keeps its `nameKey`), so the 2v2 entry `Master Yi, Wuju Bladesman` bans the Legend
  `wuju bladesman` and LEGAL-016 names it "Wuju Bladesman" (LEGAL-R07). `LegalityCardView.riotName?` (CARD-019) feeds CARD-039.
  `banStatus()` (display) still keys ban entries by `nameKey`. Unknown
  names are skipped by the other rules, which report them as `not_evaluated` ("Unknown cards not checked: …"); count
  rules (003, 008, 010, 013) still count their quantities.
- Dates are calendar dates compared as `YYYY-MM-DD` strings (LEGAL-B12); messages use `formatIsoDate` (LEGAL-R08).
- `upcomingBans` lists only the deck's cards (ban: not banned now; unban: banned now) from waves with
  `announced <= asOf < effective`.
- `notEvaluatedReason` texts: `NOT_EVALUATED_TEXT` in `rules.ts` (not worded by the spec, except LEGAL-F05's
  `banCoverage`: "The 2v2 ban list before Nov 23, 2026 isn't known.").
- **H-720 (SPEC-002 0.8.1 section E):** LEGAL-016 for a list with `coveredFrom > asOf` is `not_evaluated` with the
  coverage reason (no bans, no `upcomingBans`), and `banStatus` returns `unknown`. A name from a
  `datesArePlaceholder` wave fails LEGAL-016 with "{name} is banned in 2v2 as of {asOf}." (no wave, no date, no
  `effectiveDate`; `banWaveId` is kept) and `banStatus` gives `waveName: null, bannedSince: null`; such a wave is never
  an upcoming wave. Team texts: `TEAM_TEXT` in `team.ts` (the T02 / T03 templates; "Deck {A|B} has no Legend."; not
  in the spec: `Deck {A|B}'s Legend "{raw}" is not in the card data.` for an unresolved Legend); an unresolved
  battlefield makes T03 `not_evaluated` with "Unknown cards not checked: …" unless something is shared.
- **UI per format (`web/src/app/shared/deck-detail/format-legality.ts`, H-720):** `formatLegality(data, catalog, deck,
  format, asOf): FormatLegality { format, name, verdict, label, result | null, ruleCheck: RuleCheckContent }`,
  `deckFormats(…, mainFormat, asOf): { main, chips: DeckFormatChip[] }`, `formatChip(l)` (`ruleCheck` and
  `buttonLabel` "{chip}. Open rule check for {Format}" only for a failing chip that was computed, OWN-149 (c), (d)),
  `zoneTarget(deckRules | null, zone)` and `deckRulesOf(data, format)` (DECK-117 heading targets). `RuleCheckContent`
  gains `title` ("Rule check: {Format}", OWN-151) and `notices: string[]`; its ban lines use that format's list (an
  `unknown` status gives no line); `BAN_LINE_TEXT.banned(name, null)` = "{name}, banned". `ruleCheckContent()` and
  `RULE_CHECK_TEXT.noEngine` are removed (Deck detail now runs SPEC-002).
- **H-676 (SPEC-002 0.7, LEGAL-R09):** `RuleResult.notEvaluatedItems?: NotEvaluatedItem[]` next to the unchanged
  `notEvaluatedReason`. `NotEvaluatedItem { text, label?, cardNames? }`: one per reason, in the order of
  `notEvaluatedReason` (the reasons joined by a space); `text` is the full reason line; `label` (the text before the
  colon) and `cardNames` (distinct names, engine order) only on a reason that lists cards (Missing domain / card
  type / champion / Signature data, Set status unknown, Printing type unknown, Unknown cards not checked). Present
  only when `status = 'not_evaluated'`. Types: `web/src/app/core/legality/types.ts`. The `NOT_EVALUATED_TEXT`
  list builders register their label and names under the reason text and `result()` reads them back.
  UI: `ReviewLegality.notCheckedItems` (Deck Import review) and `RuleCheckContent.notCheckedItems` (Deck detail
  Rule check) feed `app-not-checked-list`: "<label> {n} cards" ("1 card"), "{n} unknown cards not checked", names
  behind "Show cards" / "Hide cards". `notChecked: string[]` stays as the plain-text form.

## Browser stores and sync (SPEC-010, H-062)
Not an HTTP API: the browser talks to Firestore directly ([[ADR-0007 Firebase Accounts and Firestore]]).
Shapes are the SPEC-010 data contract ([[Accounts and Sync]]); TypeScript source of truth:
`web/src/app/shared/storage/records.ts` (store records) and `web/src/app/shared/sync/sync-types.ts`
(documents, `StoredSyncLog`, `AuthService`, `RemoteStore`, `SyncStatus`).
- **Stores features use** (`AppStores.stores`, `web/src/app/core/storage/`): `collection`, `tags`, `decks`,
  `locks` implement the SPEC-003/006/007/008 interfaces unchanged and stamp every save in the sync log
  (SYNC-031), signed in or not. Storage: `localStorage`, keys `rift.*` (one key per deck,
  `rift.deck.<id>`). Unreadable or newer records throw `UnreadableRecordError` and are never overwritten.
- **Behaviour callers must know:** `DeckStore.create/update` make `updatedAt` monotonic
  (`max(now, previous + 1 ms)`, SYNC-031), so read the deck back with `get()` after saving.
  `DeckStore.create(record)` of a deck deleted less than 10 s ago is the Undo and cancels the pending
  tombstone (SYNC-035). `CollectionStore.save(c, { replace: true, snapshotPrevious: true })` marks an
  Owned Cards Import in Replace mode (one `set()`, SYNC-014) and keeps the Undo snapshot (IMP-052).
  With no record yet, `snapshotPrevious` keeps an **empty** snapshot stamped `EMPTY_SNAPSHOT_AT`
  (`1970-01-01T00:00:00.000Z`, `shared/storage/records.ts`), so the first import can be undone (v1.22).
  `DeckStore.newerDecks()` (v1.26, DECK-091): the deck records with `schemaVersion` above 1 that still have the v1
  shape, for read-only display only (`list()` skips them; never written). The lock store counts them as existing
  decks, so a lock on a read-only deck is not dropped as an orphan (SHARE-062).
  `TrackedCollectionStore.clearPrevious()` / `RawCollectionStore.clearPrevious()` remove the snapshot (an Undo
  spends it, IMP-075 b); not stamped, the snapshot is a cache record only.
  Saves to an area whose cloud document is newer throw `ReadOnlyAreaError` (SYNC-046 message).
  `TagStore.load()` migrates long tag ids to `t_` + 6 base-62 (`schemaVersion: 3`, SYNC-016).
- **Several writes as one (v1.120, COPY-105):** the loads and saves of these stores, and the sync's writes, wait their turn in
  `BrowserStores.queue` (`SerialQueue`). `queue.together(job)` runs `job(inner)` as one turn, so a sync comes before or
  after all of it. Inside the job, pass `inner` to each save: `collection.save(c, { queue })`, `folders.save(f, queue)`,
  `locks.save(l, queue)`, `decks.update(d, basedOn, queue)`; read with `stores.raw`. A tracked read or a save without
  `inner` waits for the job to end, so awaiting one inside the job never finishes.
  `collection.save(c, { expected })` throws `ChangedMeanwhileError`, with nothing written, when the stored collection is
  no longer the one the caller read (IMP-049).
- **Browser cache (SPEC-010 SYNC-140…146, H-172):** the stores are the signed-in account's cache. There is no
  browser-only delete (SPEC-007 COLL-074 and SYNC-052 withdrawn; `BrowserStores.clearCollectionData()` and
  `COLLECTION_DATA_KEYS` removed in H-172). `clearLocalData(backend)` (every `rift.*` key) is the only clear, and
  only the SYNC-142 events call it: sign-out (SYNC-091), account deletion (SYNC-096), the SYNC-097 deleted /
  half-deleted sign-outs and the first-sign-in clear (SYNC-048). Keys outside `rift.*` (the browser's HTTP cache of
  the card catalog and images, Firebase Auth's own session, and the device theme `device-theme`, v1.16) are not
  touched. There is no `SyncService.deleteLocalData()`.
- **Engine form of documents:** every Firestore `Timestamp` is milliseconds inside the engine; the adapter
  (`web/src/app/core/sync/adapters/firebase-adapters.ts`, the only Firebase import, lazy-loaded) converts
  and writes `syncedAt` with `serverTimestamp()`.
- **Additions to the SPEC-010 contract** (needed to build it; listed for the spec): `RemoteStore.getAccount(uid)`
  (the 1-read account check), `pull(..., { withAccount })`, `push()` returns a per-document `PushOutcome`
  instead of `void`; `PushChanges` carries `replace` per state document, `updatedAt`, and the account
  write as `{ create, createdAt, updatedAt, lastClientVersion }` (no `batch` flag since v1.5: `push()` writes
  one document at a time, in order, account first); `AuthService.restore()`,
  `sendEmailLink(email, returnTo?)` (H-145), `isEmailLinkReturn()`, `needsRecentSignIn()`, `canReauthenticate()` (H-143), `signIn(providerId, email?)`;
  `StoredSyncLog.cloudDocs` (documents known to exist, for create vs update), `pending.collectionReplace`,
  `locks[id].h` (lockedAt), `deckTombstones[id].createdAt` and `.wasPending`; after H-062 round 1 also
  `deckCreated` (deck createdAt for tombstones), `lastBuild` (this device's build: SYNC-118 retry and the
  once-per-build account update), `uploadingUid` (v0.7 only: no longer written since H-081, an old value is
  ignored and dropped by the first-sign-in clear), `deletingUid` (this device's unfinished deletion: sync stopped, Delete retryable);
  `AuthService.reauthenticate()` may return `'needs-sign-in'` (email link); `RemoteErrorCode` adds
  `'unconfirmed'` (a write not acknowledged in 20 s: kept pending, confirmed by the next pull).
- **Unfinished deletion and Cancel deletion (SYNC-096, H-127):** `RemoteStore.deleteAll(uid)` returns
  `DeleteAllResult = 'ok' | { remaining: number; removedAny: boolean }`. `removedAny` is true when this
  attempt removed a document, or when the failing delete timed out (`'unconfirmed'`, may still land); a failed
  deck-list read (before the first delete) returns `{ remaining: 4, removedAny: false }`. Sync log
  `deletingRemovedAny?: boolean`: false when `deletingUid` is first recorded (a retry keeps it), true once an
  attempt reports `removedAny` or `deleteAll` returns `'ok'`, never back to false; cleared with `deletingUid`.
  A log that has `deletingUid` without the field (older build) counts as "something removed".
  `SyncEngine.unfinishedDeletion(): { canCancel } | null` and `cancelDeletion(): Promise<boolean>`
  (exposed as `SyncService.deletion` and `cancelDeletion()`): Cancel is allowed only while
  `deletingRemovedAny === false`; it clears both fields, notifies "Your account wasn't deleted." and runs a
  normal sync (account check, pull, push).
- **Email + password (v1.79; SPEC-010 v0.37, SYNC-176…SYNC-181; H-1311):** `AuthProviderId` adds `'password'`
  (environment default `['password', 'email-link']`). `AuthService.signInWithPassword(email, password, create)`
  (Firebase `signInWithEmailAndPassword` / `createUserWithEmailAndPassword`; rejects with the Firebase error) and
  `AuthService.sendPasswordReset(email)` (`sendPasswordResetEmail`). `SyncEngine.passwordAuth(email, password, create):
  Promise<uid>` runs only the Firebase step and notifies nothing; `SyncEngine.finishSignIn(uid)` is the shared
  after-sign-in path ("You're signed in.", sync log, first-sign-in flow) that `signIn()` now also uses;
  `SyncEngine.sendPasswordReset(email)`. `SignInDialogData.passwordSignIn?` / `sendPasswordReset?` (set by
  `SyncService.openSignIn` when `password` is enabled; the dialog closes with `'password'` and the service calls
  `finishSignIn`). `AccountInfoDialogData.sendPasswordReset?` → `SyncService.sendPasswordResetToMe()` (notice on
  success or failure). Error texts: `PASSWORD_TEXT`, `passwordErrorText(e, create)`, `resetLooksSent(e)`,
  `PASSWORD_ROW_TEXT`. v0.38 (SYNC-184, SYNC-185): `AuthService.hasPassword(): Promise<boolean | null>` (one Identity
  Toolkit `accounts:lookup` with the ID token; true when `passwordUpdatedAt` is present; null when unknown) and
  `AuthService.setPassword(pw): Promise<'ok' | 'needs-recent-sign-in'>` (`updatePassword`); `SyncEngine.hasPassword()`,
  `setPassword()`; engine dep `onSessionOpened(how)` ('email-link', 'password', 'google', 'restored') before the
  session's first sync; `SyncService` opens `SetPasswordDialog` (`disableClose`) for 'email-link' and 'restored' when
  `hasPassword()` is false, and the username prompts wait for it. No Firestore path, rule or callable changes. The password is never stored by the app.
- **Account menu identity and deletion state (SYNC-003, SYNC-084, SYNC-096, SYNC-100; H-141, H-142):**
  `AuthService.currentEmail(): string | null` (the signed-in user's address as Auth reports it; Firebase
  adapter: `auth.currentUser?.email ?? null`), exposed as `SyncEngine.currentEmail()` (null while signed out
  or stopped) and `SyncService.currentEmail()`. Read on every call (the menu template calls it as it renders);
  never cached, stored, synced or logged. `SyncEngine.status()` order: signed-out, then this device's
  unfinished deletion (Error "Some data couldn't be deleted. Try again.", above Offline and Paused: SYNC-084
  and SYNC-096 have no offline carve-out), then offline, paused, other errors, syncing, synced.
  `statusText()` drops the pending count for that deletion Error; other statuses keep it.
  `SyncStatus.pendingCount` still carries the real count.
- **Delete dialog state at open (SYNC-095, SYNC-096 step 1; H-143):** `AuthService.canReauthenticate(): boolean`,
  true only when Google is an enabled provider (SYNC-006) and `currentUser.providerData` has `google.com`
  (Firebase adapter; `reauthenticate()` uses the same check before the popup). `SyncEngine` and `SyncService`
  expose `needsRecentSignIn()` and `canReauthenticate()`; both return false while no session is loaded or the
  engine is stopped. The account menu reads `needsRecentSignIn() && !canReauthenticate()` once when it opens the
  delete dialog (`DeleteAccountDialogData.signInFirst`); the dialog closes with `true` (delete), `'sign-out'`
  (open the SYNC-090 dialog) or nothing. The engine's step 1 check on confirm is unchanged.
- **Sign-in gate and device clears (SYNC-009/048/086/090/091/097, H-081; every build since H-172):** there is no
  build flag (`signInEnabled` and the `SIGN_IN_ENABLED` token were removed in H-172, SYNC-007); the header account
  control and `SyncService.start()` run in every build and load `firebase` only on a SYNC-002 trigger.
  `AUTH_PROVIDERS` (SYNC-006) now lives in `core/sync/auth-providers.ts` (was `sign-in-flag.ts`).
  - Sync log `sessionLostUid?: string | null`: set to the linked uid when a lost session is detected (SYNC-086);
    cleared by a successful sign-in with that uid, by a start-up whose restore returns the linked uid and passes
    the account check, and by every log clear (`emptySyncLog()` writes `sessionLostUid: null` and no longer writes
    `uploadingUid`).
  - Gate (pure, `web/src/app/shared/sync/gate.ts`): `gateState(log, { firstSyncFailed?, sessionLost? })`
    → `'open' | 'signed-out' | 'session-lost' | 'first-sync' | 'first-sync-failed'` (H-172: the first
    `signInEnabled` parameter is gone). `LocalSyncLogStore.peek()` reads the log synchronously so the gate is right at the first frame.
    `SyncEngine.gate()` adds the session's runtime state. Angular: `SignInGate` (`core/sync/sign-in-gate.ts`):
    `state`, `open`, `deckControls` (Tournaments Add to your decks / In your decks / Add another copy render only
    while true), `signIn(trigger?: HTMLElement)` (H-172: `offerDeleteLocalData` removed),
    `retry()`; kept current by `SyncService`. **H-125:** `SyncService.openSignIn(trigger?: HTMLElement)`: the header
    and panel Sign in pass their button; the dialog opens with `restoreFocus: trigger ?? true`, and after close
    `refocusAfterDialog(trigger)` (exported from `sync.service.ts`) puts focus on the trigger, or `#main` when the
    trigger is gone, only if focus ended on `<body>`. **H-108:** an email link opened with no stored address
    (`rift.emailForSignIn`) opens `ConfirmEmailDialog` (`sync-dialogs.ts`), which closes with the trimmed address
    or `undefined` (Cancel, Escape, backdrop: no sign-in, no message); no native browser prompt. It opens at
    `width: '28rem'`, and after close `focusDocumentStart()` (exported from `sync.service.ts`) focuses `<body>`
    with a temporary `tabindex="-1"` if focus was left on `<body>`, so one Tab reaches Skip to content. Gated pages render `<app-sign-in-panel page="collection|decks|import">` instead of
    their content.
  - `SyncEngine.signOut(): Promise<'ok' | 'offline'>` (no mode): clears every local store and the sync log;
    refused offline. `SyncService.deleteLocalData()` removed. First sign-in: clear, full read, download or create
    the account (or the SYNC-048 f half-deleted branch), link; no Combine, no upload, no `batch`. Removed:
    `EngineDeps.confirmCombine`, `CombineQuestion`, `CombineDialog`, `MESSAGES.uploaded`/`differentAccount`,
    `LocalAdapters.clearSynced` (SYNC-097 `deleted` now uses `clearAll`), `mergePulled`'s `mode` and the Combine
    union, `liveCounts`, `cloudCounts`.
  - First-sign-in writes (SYNC-050, H-077): the flow sends at most one `push()`, carrying only `account`
    (`planAccountPush` in `push-plan.ts`): case a `create: true`; cases c / e `create: false` only when the
    account's `lastClientVersion` differs from this build; case f nothing. Anything the download leaves to write
    (an expired deck tombstone to purge, a merge repair) waits for the first regular push. `PushChanges.batch`,
    `PlanOptions.batch` and the adapter's `writeBatch` chunking are removed.
  - Sign-out dialog data: `{ pending: () => number; online: Signal<boolean>; syncNow: () => Promise<void> }`; it
    closes with `true` to sign out.
- **Email link return and "You're signed in." (SYNC-006, AC 52, AC 39; H-145):**
  - Pure helpers (`web/src/app/shared/sync/return-path.ts`): `LINK_PARAMS` = `mode`, `oobCode`, `apiKey`, `lang`,
    `continueUrl`; `safeReturnPath(raw, origin): string` returns `raw` as an app path and query, or `/` unless it
    starts with exactly one `/` (not `//` or `/\`), resolves to `origin`, and does not normalize to `//…`; it drops
    the five parameters by name (wherever they are; the user's own query text is kept as written) and any
    `#fragment`. `returnTarget(href)` = `safeReturnPath` of the location's own path and query; the `continueUrl`
    parameter is never read.
  - Sending: `AuthService.sendEmailLink(email, returnTo = '/')`; the Firebase adapter sends
    `{ url: location.origin + safeReturnPath(returnTo, location.origin), handleCodeInApp: true }`.
    `SyncEngine.sendEmailLink(email, returnTo?)` passes it through; `SyncService.sendEmailLink(email)` reads
    `safeReturnPath(router.url, location.origin)` when Send link or Send again is pressed (header and panels alike).
    Nothing is stored beside the address (`rift.emailForSignIn` is unchanged).
  - Completing: the adapter no longer edits the URL (`history.replaceState` removed). New optional
    `EngineDeps.leaveSignInLink(): Promise<void>`, called by `SyncEngine.signIn('email-link', …)` after Firebase
    accepts the code (before the notice and the first-sign-in flow) and when Firebase rejects the code itself
    (`SPENT_LINK_CODES` = `auth/invalid-action-code`, `auth/expired-action-code`; `isSpentLinkError(e)` reads the
    error's `code` duck-typed). Every other failure (the lazy chunk didn't load, `auth/network-request-failed`,
    `auth/invalid-email`, no code), a cancel (no address) and offline keep the URL, so a reload can retry; the
    SYNC-005 error shows for every failure. An error from `leaveSignInLink` is ignored. `SyncService` implements it as
    `router.navigateByUrl(returnTarget(location.href), { replaceUrl: true })`, with `history.replaceState` as a
    fallback only if the Router refuses and the code is still in the URL.
  - `MESSAGES.signedIn` = "You're signed in.", notified as `success` in `SyncEngine.signIn()` (email link and
    Google) right after the uid arrives, before `openSession()`; `start()` (restore) never sends it.
  - **Name locks a pull leaves short (SYNC-068, SYNC-074 v0.18, H-665; supersedes H-148's text):** the merge itself
    drops them (SHARE-090 with `settleLocks` over the merged collection and tags via `ownedForDecksOf`, no catalog),
    stamps the drops as pending unlock tombstones and adds **one** `info` notice: `lockDropNotice(lines)` (exported
    from `merge.ts`) = "Locks removed after a change on another device." + one sentence per deck, "'<deck>' is no
    longer locked: <names> unlocked." (deck was locked) or "'<deck>': <names> unlocked." (partly locked), joined by
    spaces (H-148's single-notice form). Only locks the pull caused are dropped: one that fitted before the merge, or
    one that arrived with it. `EngineDeps.shortfalls` and `lockedShortfallNotice` are removed.
  - **Major action (SYNC-126, H-667):** `SyncEngine.majorAction()`; see "Card-name locks and major-action sync".
  - **Firebase continue URL with a query (verified on the Auth emulator, firebase-tools 15.37.0, 2026-11-24;
    `web/rules-tests/email-link-return.test.ts`):** the emailed link is
    `http://127.0.0.1:9099/emulator/action?mode=signIn&lang=en&oobCode=…&apiKey=…&continueUrl=<encoded continue URL>`.
    Opening it answers `303` to the continue URL with Firebase's parameters **appended** to the continue URL's own
    query: `…/import?type=deck` lands on `…/import?type=deck&mode=signIn&lang=en&oobCode=…&apiKey=…` (`/` lands on
    `/?mode=signIn&…`). The query is not nested, the landing URL has **no `continueUrl`** parameter, and a
    `#fragment` stays at the end (`/decks?x=1#a` → `/decks?x=1&mode=…#a`; the app never sends one). The emulator
    does **not** check the continue URL's domain (`https://example.org/evil` is redirected to as is), which is why
    the app checks the path on both sides. Production (Hosting's `/__/auth/action` handler, authorized domains)
    is still `unverified`; the app strips by name, so it works whether production appends or adds `continueUrl`.
- **SYNC-097 Auth codes (verified on the Auth emulator, 2026-11-23):** deleted user → `reload()`
  `auth/user-token-expired`, forced refresh `auth/invalid-refresh-token`; revoked → `reload()`
  `auth/user-token-expired` (refresh still works in the emulator); disabled → `auth/user-disabled`.
  `checkAccount()` forces a refresh first; `auth/invalid-refresh-token` / `auth/user-not-found` → `deleted`.
- **Rules and indexes:** `firestore.rules` (owner only, known paths, field validation, `existsAfter()` on
  creates) and `firestore.indexes.json` (every field but `syncedAt` exempt). Not deployed: deploy with
  `firebase deploy --only firestore` before sign-in ships (SYNC-117).

- **Header account, username, theme, imports from their pages (SPEC-010 v0.14 SYNC-150…159, H-176; username limits v0.15, H-207; rules check v0.16, H-213):**
  - **Account document:** `AccountDoc.username?: string` (SYNC-156): absent until chosen, never written at creation. `AccountDoc.showPrices?: boolean` (SYNC-187, v1.92): absent = on, never written at creation (see "Account switch").
    Rules (`firestore.rules`): `validAccount` (create) allows exactly the five keys, so a `username` on create is
    denied; `validAccountUpdate(d, resource.data)` (update) allows `username` when the request has no `username`
    key, **or** it equals the stored one (unchanged, not re-checked), **or** `validUsername(d.username)` holds
    (SPEC-010 v0.16 SYNC-160, SYNC-112; H-213). `validUsername(u)`, cheapest test first: `u is string`;
    `u.size()` 1 to 80 (a bound that keeps long strings away from the pattern, not the user limit);
    `u.matches("^[\\p{L}\\p{Nd}][\\p{L}\\p{Mn}\\p{Mc}\\p{Nd} ._'’-]{0,19}$")` (the SYNC-153 (4) allowed set and
    **1 to 20 code points**: RE2 repetitions count code points); `!u.matches('.*[\\x{FE00}-\\x{FE0F}\\x{E0100}-\\x{E01EF}].*')`
    (no variation selector; they are `Mn`, so the class admits them); `!u.matches('.* $')` (no trailing space);
    `!u.matches('.*  .*')` (no two spaces in a row). The first pattern is a **double-quoted** rules string: the rules
    compiler refuses `\'` inside a single-quoted one (`Unexpected ']'`, H-213; SYNC-160 (c) allows either). Only
    U+0020 is a space for the rules (U+00A0 is denied); line terminators are refused by the first pattern. The rules
    cannot check NFC: an NFD name (`Zoe` + U+0301) passes them; the client always sends NFC (SYNC-160 (f)). An update
    that leaves the stored name as it is (or absent) passes without any username test, so a name saved under v0.14
    (emoji, up to 456 UTF-16 units) never blocks the per-build `lastClientVersion` update; setting a *different*
    name that breaks the rules (e.g. `😀`) is denied. **Verified on the Firestore emulator 2026-11-25 (H-213,
    `web/rules-tests/firestore.rules.test.ts`): `\p{L}`, `\p{Nd}`, `\p{Mn}`, `\p{Mc}` and `\x{..}` (BMP and
    supplementary) work, `{0,19}` counts code points (20 × U+1D400 allowed, 21 denied; 20 × `a` allowed, 21
    denied), the literal `’` in the rules source works (`O’Neil` allowed), and `a` + U+FE0F is denied by the
    variation-selector clause (with that clause removed it is allowed). Production: `unverified` until the SYNC-160
    (g) production check after the deploy.** **`string.size()` counts UTF-16 code units on the Firestore emulator**
    (verified 2026-11-25 by the H-183 probe; since H-213 the probe runs on `lastClientVersion` (≤ 40), because no name
    the pattern allows can exceed 80 in any unit: 15 × U+1F600 = 30 units allowed, 25 × U+1F600 = 50 units denied;
    production `unverified`).
  - **Shared username test data** (`web/src/app/shared/account/username-cases.ts`, test-only, not imported by the
    app): `ALLOWED_USERNAMES`, `DENIED_USERNAMES` (`{ label, value }[]`, the AC 22 lists plus `a` + U+E0100 and
    `RJ` + line feed + `Smith`), `BOLD_A`. `username.spec.ts` runs them through `checkUsername`; the rules tests run
    them through the rules, and assert the SYNC-160 (f) invariant: every name with `normalizeUsername(n) === n` gets
    the same verdict from both.
  - **`RemoteStore.setUsername(uid, username): Promise<'ok' | RemoteErrorCode>`** (SYNC-155): one `updateDoc` of
    `users/{uid}` with `username`, `updatedAt` (client ms) and `syncedAt: serverTimestamp()`; never a `set()` (a missing
    account is `not-found`, not recreated); 20 s timeout as other writes (`'unconfirmed'`); never throws.
    `getAccount()` returns `username` when the stored field is a string. Not a push: no `PushChanges` field, no pending item.
  - **Sync log:** `StoredSyncLog.username?: string | null` (SYNC-156 b): written from every account-document read (the
    first-sign-in full read, the session's account check, the `getAccount` recheck) and after a successful save;
    `emptySyncLog()` writes `username: null`, so every SYNC-142 clear removes it.
  - **Engine:** `SyncEngine.username(): string | null`; `SyncEngine.setUsername(value)` →
    `'ok' | 'offline' | 'not-ready' | 'failed'` (`value` already normalized; `'not-ready'` while the gate is not open,
    SYNC-154); new optional `EngineDeps.onAccountCreated()` (SYNC-154): called once per uid per page load when the
    first-sign-in full read finds no account and no cloud data (SYNC-048 a), before the account create.
    `SyncService`: `username` (signal, first value read synchronously from the log), `accountReady` (gate open),
    `saveUsername(value)` (notifies "Username saved." as `success`), `promptUsername()`; `signedIn` is also true while
    the log expects a session that is not lost (gate `open` / `first-sync` / `first-sync-failed`), so the header shows
    the account control at the first frame; `statusLine` reads "Syncing…" until the restore finishes.
  - **Username rules (pure, `web/src/app/shared/account/username.ts`, SPEC-010 v0.15 SYNC-153):**
    `normalizeUsername` (NFC, trim, collapse every `\p{Zs}` run to one space), `checkUsername(raw)` →
    `{ ok: true, value } | { ok: false, error: 'empty' | 'too-long' | 'not-allowed' }` (order: empty, then over
    `USERNAME_MAX` = 20 code points, then not matching `^[\p{L}\p{Nd}][\p{L}\p{Mn}\p{Mc}\p{Nd} ._'’-]*$` (`u`) or
    holding a variation selector), `usernameLength` (the `n / 20` counter: code points of the normalized value),
    `graphemes` (`Intl.Segmenter`, code points as the fallback; used only for `usernameInitial`, never for counting),
    `usernameInitial`, `USERNAME_TEXT` (`tooLong` "Use 20 characters or fewer.", `notAllowed` "Use letters, numbers,
    spaces and . _ - ' only. No emoji."). The dialog closes on a Save of the unchanged value before checking it, so a
    stored v0.14 name that breaks the v0.15 rules is never rewritten unless the user changes it.
  - **Theme (SYNC-157, 158; v0.17.0 light/dark toggle, H-246):** `THEME_KEY = 'device-theme'`
    (`web/src/app/shared/theme/theme.ts`). `ThemeChoice = 'light' | 'dark'` (no System). Pure: `parseTheme(raw)` →
    `ThemeChoice | null` (`null` = nothing stored, also for `system` or junk); `effectiveTheme(stored, osPrefersLight)`
    (stored wins, else the OS); `toggledTheme(effective)` (the opposite). `ThemeService` (`core/theme/theme.service.ts`):
    `effective` signal (stored value, else `matchMedia('(prefers-color-scheme: light)')`, followed live by a `change`
    listener) and `toggle()` (stores and applies the opposite of `effective`); an unknown stored value is removed on
    read; writes `html[data-theme]` (absent while nothing is stored) and both `theme-color` metas; follows the
    `storage` event. The control is `ThemeToggle` (`app-theme-toggle`, `core/theme/theme-toggle.ts`): a native button
    named "Dark theme" with `aria-pressed`, icon `dark_mode` / `light_mode` (`shared/icon.ts`), `matTooltip`, rendered
    in the header's `.header-actions` on phones and, above 40rem, in the sidebar foot's `.sidebar-tools` row (Redesign B,
    SYNC-165; on `dev` since 2026-12-04, PR #172; it was before the account menu in the header) (not deferred). Removed: `ThemeSwitch`
    (`app-theme-switch`), `THEME_CHOICES`, `ThemeService.choice` / `set()`, the menu Theme group. The inline script in
    `web/src/index.html` sets `data-theme` before the first paint, only for `light` / `dark`, and removes any other
    value (a future CSP needs its hash). `styles.scss`: the light
    tokens are the `light-tokens` mixin, applied by `@media (prefers-color-scheme: light) :root:not([data-theme='dark'])`
    and by `:root[data-theme='light']`; an explicit choice sets `color-scheme`.
  - **Phone account tab (SYNC-150 g, H-246):** `AccountTab` (`core/sync/account-tab.ts`, root service) holds
    `template: signal<TemplateRef | null>`. `AccountMenu` (still one instance, deferred, in the sidebar foot's `.sidebar-account` since Redesign B, SYNC-165, not in the header; one
    `SyncService.start()`) declares the tab button in `<ng-template #accountTab>` and hands it over after its first
    render; the app shell renders it with `ngTemplateOutlet` in the tab bar's last `li.tab-account` (the fifth since H-1893's Friends tab; empty until
    then). Both triggers (`.account-trigger` in the sidebar foot above 40rem, `.account-tab` in the bar) open the same `mat-menu`; it
    opens `above` while `matchMedia('(max-width: 40rem)')` matches. Dialogs opened from the menu return focus to the
    trigger that opened it. The username prompt returns focus to whichever of the two is displayed.
  - **Dialogs** (`core/sync/account-dialogs.ts`): `UsernameDialog` (data `{ mode: 'choose' | 'change' | 'add', current,
    online, ready, save }`, closes with the saved name or nothing; `disableClose`, Escape closes) and `AccountInfoDialog`
    (data `{ username, online, deletionError, editUsername(opener), deleteAccount(opener) }`). The SYNC-095 dialog now
    opens from Account Information with `restoreFocus` on its Delete button; its `'sign-out'` result closes Account
    Information first, then opens SYNC-090; a completed deletion closes every dialog.
  - **Imports (SYNC-159):** no `/import` route (the `**` catch-all sends it to Home, keeping any query as for every
    unknown path). One-shot parameters `IMPORT_PARAMS = { collection: 'add', deck: 'import' }` and the pure
    `launchDecision(value, 'waiting' | 'ready' | 'cannot')` → `'none' | 'wait' | 'open' | 'drop'`
    (`shared/import/import-launch.ts`): only the value `1` acts. Collection drops `add` with `Location.replaceState`
    (its `q` / `sort` mirroring keeps any other parameter now); Decks drops `import` with a `replaceUrl` router
    navigation. A dialog opened by the address waits until no other dialog is open. Shared UI: `app-page-fab`
    (sets `html.has-fab`: page-end clearance and snack bars above the button, `styles.scss`), `app-file-drop`,
    `app-import-pending` (the parsed list, "Not saved yet", moved from the removed Import page). The collection
    dialog title is "Add to your collection".
- **Deletion step 3 text and collection size warning (v1.41, H-682 part 2, H-075; SPEC-010 0.21.0):**
  `MESSAGES.reauthNeededAfterData` (SYNC-096 step 3 (b), `info`): shown instead of `MESSAGES.reauthNeeded` when every
  document is deleted and the Auth delete's re-authentication returns `'needs-sign-in'`; step 1 keeps
  `reauthNeeded`; `deleteAccount()` still returns `'needs-sign-in'`. SYNC-123: `PushPlan.collectionBytes?` (set when
  the push writes `state/collection`; Firestore storage size of the whole document as this device leaves it, from
  `collectionDocBytes(collection, log)` / `firestoreValueBytes(v)` in `push-plan.ts`); above
  `COLLECTION_WARN_BYTES` (700 KB) the engine calls the new optional `EngineDeps.warn(message)` (default
  `console.warn`) once per page load with `collectionSizeWarning(bytes)` (sizes only, no uid). No user notice.

## Unique usernames: `claimUsername` (SPEC-010 0.27 SYNC-167…171; H-831)
- **Callable** `claimUsername`, region `us-south1` (Firebase callable protocol, `httpsCallable`). Request `ClaimUsernameRequest { username: string }`; result `ClaimUsernameReply { username: string }` (the display name as stored: SYNC-153 normalized, case kept). Types in `shared/username.ts`.
- **Errors** (`HttpsError` code / `details.reason`): `unauthenticated` (signed out); `invalid-argument` / `empty`, `too-long`, `not-allowed` (the shared SYNC-153 check, run again on the server); `failed-precondition` / `no-account` (no `users/{uid}`); `already-exists` / `name-taken` (another account holds the key). Example: `{"error":{"status":"ALREADY_EXISTS","message":"That username is taken.","details":{"reason":"name-taken"}}}`.
- **Key:** `usernameKey(display)` = `toLowerCase()`, U+2019 → `'`, NFC. `usernames/{key}` = `{ uid, name, claimedAt }`, functions only.
- **Client:** `RemoteStore.setUsername(uid, value)` → `'ok' | 'name-taken' | RemoteErrorCode` (one callable call, no Firestore write); `SyncEngine.setUsername` → `'ok' | 'offline' | 'not-ready' | 'name-taken' | 'failed'`; `UsernameSaveResult` adds `'name-taken'` (inline "That username is taken. Try another."). `AccountDoc.usernameReleased?: string` (SYNC-170) is read by `getAccount`; `EngineDeps.onUsernameReleased(old)` fires once per uid per page load (and again on each sign-in) when the account check reads `usernameReleased` and no `username`; `SyncService.promptUsername(old)` opens the `released` mode of `UsernameDialog` ("Choose a new username").
- Run command for the one-time migration and the deploy order: [[Cloud Functions]].

## Friends: requests, friends list, social clean-up (SPEC-018 0.2.3 FRND-001…027, FRND-090; SPEC-010 SYNC-171, SYNC-173; H-832)
- **Callables**, region `us-south1`, types in `shared/friends.ts`: `sendFriendRequest({ username })`, `acceptFriendRequest({ fromUid })`, `declineFriendRequest({ fromUid })`, `cancelFriendRequest({ toUid })`, `removeFriend({ friendUid })`, `deleteSocialData({})`. Result `FriendCallReply { ok: true, friendsNow?, name? }` (`name` = the other user's stored display name; `friendsNow` = a crossed request, FRND-012).
- **Errors** (`HttpsError` code / `details: { reason, name? }`): `unauthenticated`; `invalid-argument` / `empty`, `too-long`, `not-allowed` (SYNC-153; a username over 80 UTF-16 units is `too-long`), `bad-argument` (uid not a non-empty string without `/`), `self`; `failed-precondition` / `no-username` (every call except `deleteSocialData`); `not-found` / `no-such-user`, `no-request`; `already-exists` / `already-friends`, `already-sent` (with `name`); `resource-exhausted` / `friend-limit`, `their-friend-limit` (with `name`), `request-limit` (50 outgoing), `rate-limited` (30 sends per user per fixed hour, every authenticated call counts).
- **Writes:** send creates `friendRequests/{from}_{to}` `{ from, to, fromName, toName, status: 'pending', createdAt }` or, when the other side already asked, writes both edges and deletes their request (one transaction); accept writes both `users/{x}/friends/{y}` `{ username, since }` and deletes the request (one transaction); decline / cancel delete the request; remove deletes both edges and, in the same transaction, cancels the open trades between the two (SPEC-019 TRADE-130, H-880; idempotent). `deleteSocialData` deletes the friend's edge then the user's edge for every friend, every request from or to the user, every `usernames/` doc with `uid` = caller, `rateLimits/{uid}` and `users/{uid}/profile/cards` (H-1892), after cancelling and anonymising the user's trades (TRADE-131, H-880); idempotent; needs no account document.
- **Browser port** `FriendsRemote` (`web/src/app/shared/friends/friends.ts`, implemented by `core/sync/adapters/friends-adapter.ts`): `watchIncoming / watchOutgoing(uid)` (one `where` each, sorted newest first in the browser, so no composite index), `watchFriends(uid)`, and `send / accept / decline / cancel / remove`, which never throw (`{ ok: false, code, reason?, name? }`). `createFirebaseAdapters` returns `{ auth, remote, friends }`; `SyncService.friendsRemote()` shares the one loaded app. `FriendsService` (core/friends) runs the request listeners while the gate is open and the user has a username (started by the account menu, so the badge works on every page) and the friends-list listener while a page calls `watchList()`. `FriendsBadge` (no dependencies, read by the shell): `count = active ? requests + trades : 0`; `TradesService` (H-880) sets `trades` and fills `FriendsService.openTrades` (uid → count), the hook for the Remove friend dialog's trade line.
- **Account deletion:** `FirestoreRemoteStore.deleteAll` runs SYNC-096 step 2, then step 2b `deleteSocialData`; a failed 2b returns `{ remaining: 1, removedAny: true }` and Try deleting again reruns both (missing documents are no error).

## Friend view: `getFriendView` and the friend pages (SPEC-018 FRND-050…070; SPEC-006 DECK-148; H-860)
- **Callable** `getFriendView`, region `us-south1` (`functions/src/friend-view.ts`, exported from `index.ts` in its own H-860 block). Request `GetFriendViewRequest { friendUid: string }`; result `FriendView` (below). Types and the pure builder in repo-root `shared/friend-view.ts` (`@shared/friend-view` in web, relative import in functions); the name constant is `GET_FRIEND_VIEW`.
- **Checks, in order** (`HttpsError` code / `details.reason`, type `FriendViewError`): `unauthenticated` (signed out); `invalid-argument` / `invalid-argument` (`friendUid` missing, not a string, empty, over 128, has `/`, or is the caller); `failed-precondition` / `no-username` (the caller's `users/{uid}` has no username); `permission-denied` / `not-friends` (no `users/{me}/friends/{friendUid}` edge, or the friend's account is gone); `unavailable` / `sharing-unreadable` (the friend's `state/sharing` can't be read: fail closed, nothing is sent). Example: `{"error":{"status":"PERMISSION_DENIED","message":"You are not friends.","details":{"reason":"not-friends"}}}`.
- **Reads:** the caller's account, the edge, the friend's account, `state/collection`, `folders`, `locks`, `wishlist`, `sharing` (one `getAll`), `users/{friend}/profile/cards` (on its own, so a failure only means no picks), and `users/{friend}/decks where deletedAt == null`: 9 + max(1, N) reads (FRND-066 counts 8 + max(1, N); the extra one is the caller's username check). No writes. Logs uids and counts only, never names or card data.
- **`FriendView`** (`{ uid, username, collection, folders, decks, wishlist, profileCards?, partial, asOf }`; nothing else ever leaves the server, FRND-057):
  - `collection: CopyCounts` (cardKey → copy key (printing id or `u`) → n): owned copies minus copies held by hidden decks minus hidden-folder placements, floored at 0, zeros dropped; hidden cards absent.
  - `folders: { id, name, icon, placements }[]`: visible folders in `createdAt`, then id order; placements without hidden cards.
  - `decks: { id, name, format, legend, champion, main, sideboard, runes, battlefields, copies, locked, hiddenCount }[]`: visible live decks, `updatedAt` desc, `createdAt` desc, id; hidden cards removed from every zone and from `copies`; `hiddenCount` = Σ qty of the removed entries ("N cards hidden", FRND-053). No source, notes, history or dates.
  - `wishlist: { id, cardKey, printingId, anyPrinting, want }[]`: entries of cards not hidden, newest first (`createdAt` desc, id). No `fromDecks`.
  - `profileCards?: { cardKey, printingId }[]` (H-1892, FRND-084): 1 to 3 picked cards in the owner's order; absent when there are none. `readProfileCards` reads the stored document without trusting it; `buildFriendView` keeps only printings with a copy in the `collection` above. Nothing tells the viewer that a pick was dropped.
  - `partial`: a state document had another schema or didn't parse and was left out (FRND-064). `asOf`: server time, ISO.
- **Hidden rules** reuse `shared/sharing.ts` (`hiddenSets`); `readSharing` fails closed (an entry that isn't exactly `{ h: false }` counts as hidden).
- **Browser:** `FriendsRemote.friendView(uid)` → `FriendViewResult` (`{ ok: true, view }` | `FriendCallFailure` with `reason: FriendViewError | …`), never throws. `FriendViews` (`core/friends/friend-view.service.ts`, root): `state(uid)` signal `{ view, loading, error }`, `open(uid, force?)` (cached in memory 10 minutes, `FRIEND_VIEW_MAX_AGE_MS`; Refresh forces), `drop(uid)` (Remove friend; H-834 calls it after an accepted trade), `clear()` on sign-out (uid → null) or an account switch (uid A → B), not when the session restores on a cold load (null → uid, H-865); an answer to a call made before a `clear()` is never stored. Never stored in browser storage.
- **Pure web helpers** (`web/src/app/shared/friends/friend-view.ts`): `friendViewToStores(view)` turns the view back into owner-shaped records (folders marked migrated so a deck's "available" is what it holds) for `buildDeckList`, `computePlaces`, `computeWishlistView`; `ownedByYou(entry, mine)`; `sendable(places, cardKey, copyKey | null, catalog?)` → `{ count, first, owned }` (skips locked decks; with `catalog`, copies under every id of that printing count, CARD-088, and `first` is one stored id; a friend's Wishlist passes it, Ask for this card asks for one exact copy key and does not); `friendDeckListText(deck, catalog)` (DECK-085 text, visible cards only); `deckFromFriend(deck, friendName, id, now, catalog)` (DECK-148: name `"{name} (from {friend})"` cut to 80, source `{ kind: 'user', text: 'Copied from {friend}' }`, history `created`).
- **Routes:** `/friends/:uid` → `/friends/:uid/collection`; `/friends/:uid/collection`, `/decks`, `/decks/:deckId`, `/wishlist`; `/friends/trades/new` is a placeholder until H-834 (declared before `friends/:uid…`).
- **Trade links** (for H-834's screen, `TRADE_NEW_PATH` = `/friends/trades/new`): header Trade `?with={uid}` (`tradeQuery`); card dialog Ask for this card `?with={uid}&card={cardKey}&ask={copyKey}` (`askQuery`); wishlist Trade `?with={uid}&card={cardKey}&printing={printingId}&count={n}` (`offerQuery`, n = min(want, your sendable copies)).
## Displayed cards: `users/{uid}/profile/cards` (SPEC-010 SYNC-192; SPEC-018 FRND-078 to FRND-084; H-1892)
- **Document:** `{ schemaVersion: 1, updatedAt, syncedAt, cards: { cardKey, printingId }[] }`, 0 to 3 cards in order. The owner's client gets, creates and updates it; no list, no delete, no read by anyone else (`firestore.rules`). `deleteSocialData` deletes it. Friends get it only as `FriendView.profileCards`.
- **Browser port** `ProfileCardsRemote` (`web/src/app/shared/friends/profile-cards.ts`): `read(uid)` (the document or null; 10 s limit) and `write(uid, cards)` (one transaction with one attempt, so nothing is queued while offline). Both throw `RemoteError`; `permission-denied` = refused by the rules. `SyncService.profileCardsRemote()`.
- **Service** `ProfileCards` (`core/friends/profile-cards.service.ts`): `visit()` → end function (one read per visit; call it from `FriendsGate`), signals `status` (`idle`, `loading`, `ready`, `offline`, `failed`, `refused`), `cards`, `retrying`, `saving`, `menuShown` (false only when refused), `retry()`, `save(cards)` → `'ok' | 'offline' | 'failed'`. In memory only; another account never sees it.
- **Picker rules** (`web/src/app/shared/friends/displayed-cards.ts`, pure): the three places (`toPlaces`, `addToPlaces`, `movePlace`, `clearPlace`, `pickedCards`); `friendsSee(own)` runs `buildFriendView` on the user's own records and `hiddenReason(view, collection, card)` gives "Hidden from friends", "Not in your collection" or null, so the picker and the server agree. `tilePictures(view, catalog)` (`friend-tile-view.ts`) reads `profileCards` first.
- **For tests:** `FakeProfileCardsRemote`; `fakeSync(remote, { profileCards })`.

## Trades back end (SPEC-019 0.1.4 TRADE-050…068, TRADE-080…099, TRADE-110, TRADE-130, TRADE-131, TRADE-160, TRADE-161; H-880)
- **Callables**, region `us-south1`, types in `shared/trades.ts`; lines are relative to the **caller**:
  - `proposeTrade(ProposeTradeInput { tradeId, friendUid, sending, receiving, emptySide })` → `TradeResult { tradeId, revision: 1, status: 'pending' }`. `tradeId` = 20 characters [0-9A-Za-z] made once by the client (`newTradeId()`); a retry with the same id by the same initiator returns the trade unchanged.
  - `counterTrade(CounterTradeInput { tradeId, expectedRevision, sending, receiving, emptySide })` → `TradeResult { revision: n + 1, status: 'pending' }`; the caller (must be `awaiting`) becomes `proposer`.
  - `acceptTrade(TradeActionInput { tradeId, expectedRevision })` → `AcceptTradeResult { tradeId, revision, status: 'accepted', receipt }`, `receipt` = the caller's `TradeReceipt` without `deltas`, times in ms (`stamp` = S, `docs`, `sent`, `received`, `taken` (own places only), `wishlistRemoved`, `decksShort`, `syncedAt`, `expireAt`). A retry after success returns the same receipt and writes nothing.
  - `declineTrade` (awaiting party) / `cancelTrade` (proposer) `(TradeActionInput)` → `TradeResult` with `status: 'declined' | 'cancelled'`; retries by the same caller at the same revision succeed.
- **Errors:** `HttpsError` with `message` = the reason and `details: TradeErrorDetails { reason, status?, whose?, lines? }` (no display text; the client builds it with `tradeErrorText()`). Codes per reason in `TRADE_ERROR_CODE` (TRADE-150): `unauthenticated` UNAUTHENTICATED; `failed-precondition` NO_USERNAME, NOT_FRIENDS, TRADE_CLOSED (`status`), NOT_YOUR_TURN, NOT_PROPOSER, SENDING_UNAVAILABLE / RECEIVING_UNAVAILABLE / ACCEPT_UNAVAILABLE (`lines: { side: 'self' | 'friend', cardKey, copyKey, available }[]`, `available: null` for the friend's lines at accept), DATA_NOT_READY (`whose`); `not-found` NOT_FOUND (also for a stranger); `aborted` STALE_REVISION; `invalid-argument` SELF_TRADE, EMPTY_TRADE, SENDING_REQUIRED, RECEIVING_REQUIRED, SIDE_NOT_EMPTY, NO_CHANGE, BAD_LINE, TOO_MANY_LINES, COUNT_TOO_HIGH; `resource-exhausted` TOO_MANY_OPEN_PAIR, TOO_MANY_OPEN_USER (`whose`), TOO_LARGE. Example: `{"error":{"status":"FAILED_PRECONDITION","message":"SENDING_UNAVAILABLE","details":{"reason":"SENDING_UNAVAILABLE","lines":[{"side":"self","cardKey":"Ion Arc","copyKey":"OGN-012","available":4}]}}}`.
- **Check order** (TRADE-060): username, shape (`BAD_LINE`), trade + party (`NOT_FOUND`), retry, status, revision, role, friendship (propose, counter, accept only), line rules and limits, then availability, all in one transaction. Decline and cancel don't need the friendship (TRADE-001 names propose, counter and accept).
- **Data:** `trades/{tradeId}` = `TradeDoc` (TRADE-050; `history[].at` is a `Timestamp` made with `Timestamp.now()`, because `serverTimestamp()` can't go in an array). `users/{uid}/tradeReceipts/{tradeId}` = `TradeReceipt` (deltas per item key, TRADE-104). Both written by functions only. Accept writes the parties' `state/collection` (one `FieldPath` per card, with `m` when the card has foil or promo marks, SPEC-019 0.1.15 / H-1168; created whole with `catalogVersion: ''` when missing), `state/folders` (placements), `state/wishlist` (entries) with `updatedAt` = S and `syncedAt` = server time, and each changed deck with one `update()` of `copies`, `copiesUpdatedAt` = S, `syncedAt`; `state/locks`, `state/tags`, `users/{uid}` are only read.
- **Shared pure logic** (`shared/trade-plan.ts`, on the stored shapes with times in ms): `tradeAvailability(user, k, c)`, `visibleAvailability(user, k, c)` (FRND-050 minus visible locked copies; H-860's `buildFriendView()` should give the same counts), `offerShortLines()`, `planTradeAccept()` (TRADE-091 order, TRADE-092 Card Inbox, TRADE-093, TRADE-094 `applyArrivals` with no catalog, TRADE-095 S, TRADE-098 caps, receipts). `shared/trades.ts`: `parseSides`, `checkLineRules`, `sortLines`, `isSameExchange`, `swappedRevision`, `viewerSides`, `allowedReceive`, `offeredBefore`, `compactHistory`, `awaitingCount`, limits, `TRADE_ERROR_CODE`.
- **Browser port** `TradesRemote` (`web/src/app/shared/trades/trades.ts`, implemented by `core/sync/adapters/trades-adapter.ts`): `watchOpen(uid)` (`trades` where `parties` array-contains uid, `status == 'pending'`, `orderBy updatedAt desc`), `getTrade(id)`, and `propose / counter / accept / decline / cancel`, which never throw (`TradeCallResult<T> = { ok: true, value } | { ok: false, code, details, client? }`). `TradeRow` = `TradeDoc<number> & { id }` (times in ms). `createFirebaseAdapters` returns `{ auth, remote, friends, trades }`; `SyncService.tradesRemote()`; `SyncService.flushForTrade()` → `'ok' | 'offline' | 'not-synced'` (TRADE-101: flush, then nothing pending).
- **`TradesService`** (`web/src/app/core/trades/trades.service.ts`, started by the account menu): `open`, `awaitingMe`, `awaitingFriends`, `loaded`, `loadFailed`, `me` signals; `propose(NewTrade)` (returns `tradeId` for a retry), `counter(ref, offer)`, `accept(ref)` (flush, call, then `syncNow()`), `decline(ref)`, `cancel(ref)`, `get(id)`, `retry()`. Client failures: `{ ok: false, code: 'client', client: 'OFFLINE' | 'NOT_SYNCED' }`. Feeds `FriendsBadge.trades` (pending, awaiting me) and `FriendsService.openTrades`; runs one `syncNow()` when a trade leaves the open list as `accepted` and this device didn't accept it (TRADE-103).
- **Rules and indexes:** `firestore.rules` H-880 block (TRADE-160); `firestore.indexes.json`: `trades (parties CONTAINS, status ASC, updatedAt DESC)`, `(parties CONTAINS, status ASC, closedAt DESC)`, and (H-1230) `(parties CONTAINS, status ASC)` for the open-trade queries in `trades.ts` / `trade-hooks.ts`, `history` and receipt `deltas` exempt from indexing, TTL on `trades.expireAt` and `tradeReceipts.expireAt` (TRADE-057). H-1230: `functions/test/firestore-indexes.test.ts` (`npm run test:indexes` in `functions/`, also in CI) fails with file and line when a query in `functions/src` or `web/src` has no usable index here.
- **Sync safety** (H-881, SPEC-019 section H, TRADE-104…109): see "Trade receipts in the sync" below.

## Trade receipts in the sync (SPEC-019 TRADE-104…109; H-881)
Not an endpoint: how the browser sync pulls and merges `users/{uid}/tradeReceipts`, so a trade's server write and an unpushed (or blindly pushed) edit to the same item both survive.
- **Pull (TRADE-105):** `RemoteStore.pull()` runs the `state` and `decks` cursor queries first; only when they returned at least one document (or on a full read) does it query `users/{uid}/tradeReceipts` where `syncedAt > cursors.receipts` (no cursor, or a full read: every receipt). `PullResult.receipts?: PulledReceipt[]` (`{ tradeId, stamp, syncedAt, docs, deltas }`, times in ms; absent when skipped) and `PullResult.cursors.receipts`. The sync log keeps the third cursor (`StoredSyncLog.cursors.receipts`, absent in an older log). Cost: a pull that returned a document is 1 read more (the receipts query, at least 1 billed read); a pull with no changes stays 2 reads.
- **Bookkeeping** (device-local, never synced): `StoredSyncLog.receipts = { pending: Record<tradeId, PulledReceipt & { left: string[] }>, merged: Record<tradeId, stamp> }`. A receipt document (`'collection' | 'folders' | 'wishlist' | 'deck:<id>'`) is handled once a pull returned it with `syncedAt` ≥ the receipt's (same commit, same server time); the receipt is merged when every document is handled. A document whose cursor had already passed the receipt's write before this pull (a log from before H-881) gets no delta. A full read prunes merged ids the cloud no longer has; entries older than 365 days are dropped (TRADE-108 (b)). An invalid receipt shape is ignored.
- **Rebase (TRADE-106)**, pure, before the per-item merge (`web/src/app/shared/sync/rebase.ts` → `shared/trade-rebase.ts`): `rebaseOnReceipt(local, cloud, log, receipt, now)` → `{ rebased: { cards, placements, decks, wishlist }: Record<key, { value | null, t }>, cases: Record<'<kind>:<key>', 'a' | 'b' | 'c' | 'd'> }`. (a) pending on this device, or (c) the cloud equals this device's last push (stamp and hash; a deck: change time = `knownDecks[id]`): the device's value ⊕ the delta, stamped `max(now, max(local t, cloud t) + 1)` and left pending (a deck gets it as `copiesUpdatedAt`, its `updatedAt` stays); (b) the cloud carries S, (d) another device wrote after S: the normal merge. Delta rules: counts add, below 0 → 0, `q` raised to Σ`p`, a card at 0 / an empty placement / a wishlist `want` ≤ 0 is a tombstone, `fromDecks` capped by WISH-043, a deck or entry deleted on this device stays deleted. Helpers: `applyCardDelta`, `applyCopiesDelta`, `applyDeckCopiesDelta`, `applyWishDelta`, `rebaseCase`. `shared/trade-plan.ts` now exports `capFromDecks`.
- **Unlock (TRADE-107):** after the merge, a locked deck (v3 locks) that a receipt handled in this pull took copies from and that now holds less than it needs is unlocked (a pending unlock stamp). `MergeResult.rebaseUnlocked?: string[]` (deck names); the engine adds "'<deck name>' is no longer locked." to the COPY-065 repair notice, or shows those lines as their own info notice when the repair had nothing to say. Then the COPY-065 repair runs as before.
- **Flush before, sync after** (TRADE-101…103): unchanged from H-880 (`TradesService`).

## Trade screens (SPEC-019 0.1.5 TRADE-004…019, 030…037, 064, 065, 099, 101, 102, 110…115, 150; H-834)
No endpoint change. The screens use the H-880 callables and port, plus three port reads added here.
- **`TradesRemote` additions** (`web/src/app/shared/trades/trades.ts`, adapter `core/sync/adapters/trades-adapter.ts`):
  - `watchTrade(id, next)` (TRADE-115): `onSnapshot` on `trades/{id}`; `next(null)` when it is gone or can't be read (permission-denied after an unfriend). Returns the unsubscribe.
  - `history(uid, cursor, limit)` (TRADE-111): `trades` where `parties` array-contains uid, `status in ['accepted','declined','cancelled']`, `orderBy closedAt desc`, `startAfter(cursor)`, `limit` (the H-880 index `(parties, status, closedAt)`). Returns `{ rows, cursor }` (`cursor` = the last document when the page was full, else null; opaque `TradeHistoryCursor`), or **null** when the read failed (never throws).
  - `getReceipt(uid, tradeId)` (TRADE-114): `users/{uid}/tradeReceipts/{tradeId}` (owner-only), the display part `TradeReceiptView` = `TradeReceiptSummary & { tradeId, revision, stamp }` (stamp in ms), or null.
- **`TradesService` additions:** `watch(id, next)`, `history(cursor, limit = 20)` (null while the account isn't known yet, so callers wait for `me()`), `receipt(id)`.
- **`TradeNotices`** (`core/trades/trade-notices.ts`, root, started by the account menu next to `TradesService`): the TRADE-110a sign-in notice (`TradeNoticeBody` via `MatSnackBar.openFromComponent`: icon, text, **View trades** → `/friends/trades` with focus to `#trades-tab`, **Dismiss**), once per signed-in session, and the TRADE-113 notices for the other party's accept / decline / counter / cancel (with **View** → the trade).
- **Routes:** `/friends/trades/new` (query `with`, plus `card` + `ask` or `card` + `printing` + `count`, as H-860 wrote them), `/friends/trades/:tradeId/counter`, `/friends/trades/:tradeId`, all before `/friends/:uid`. The editor routes have a leave guard (TRADE-017).
- **Pure screen rules and words:** `web/src/app/shared/trades/trade-screen.ts` (`TRADE_TEXT`, the draft operations, `prefillFromQuery` (fills the linked copy key, then other ids of the same printing, then your other printings, each up to what you can send of that key), `counterDraft`, `myCounts`, `friendCounts`, `takeSources`, `oneSidedSentence`, `rowSummary`, `acceptBody`, `signInNoticeText`, `friendActionText`, `liveChange`, `acceptDoneText`).
- **Pickers (H-864, TRADE-011, TRADE-012):** `TradePicker` (`pages/trades/trade-picker.ts`) is the `app-card-search` add mode with host `trade` over the side's results, one `SearchItem` per printing: `pickSearchItems(rows, catalog)` (id `pickId(r)` = `cardKey|copyKey`; `printings` = the result's own printing, empty for `u` or a printing the card data doesn't know; a card the card data doesn't know becomes an all-Unknown card with its name, so the name search still finds it). `TradePickerData` gained `catalog: Signal<CollectionCatalogView | null>` (the filters' data). The rows (`PickRow`), counts, locked-deck reasons and Add are unchanged; the polite "Added `<card>`." status is the first element in the dialog's content (`.pick-status`). `TRADE_TEXT.pickerSearch` / `pickerEmpty` are gone (the search's own label and empty states replace them).

## Collection page (H-086)
Not an endpoint: the first web consumer of `GET /api/sets` and `GET /api/cards`, plus the pure
Collection view model. TypeScript source of truth: `web/src/app/shared/collection/`.
- **Catalog load** (`web/src/app/core/cards/card-data.ts`, `CardData`): `GET /api/sets`, then
  `GET /api/cards?page=N&pageSize=200` until `total` is reached, folded into the SPEC-007
  `CollectionCatalogView` (`printings` keyed by `printingId`; the `CardWithPrintings.printings`
  array is split off). Once per session; `reload()` retries. Any failure → `{ status: 'error' }`
  (page state S10). In production this fails until ADR-0004 hosts the API or a static snapshot.
- **Source follows the test marker (v1.39, H-679, TEST-070):** `loadCatalog()` resolves the source on every call
  (`test-data-<n>` → generated catalog, else `/api`). `CardData.sourceChanged: Subject<void>` emits when
  `checkSource()` finds a source other than the one last served; it runs on `AppStores.written` (a tracked save,
  guest mode on/off, and `externalWrite()` from `SyncService` after each engine status: first sync, pull, sign-out).
  A failed `/api` result is dropped on a source change, so it is fetched again rather than kept for the session.
  Collection, Decks, deck detail and Wishlist re-read on `sourceChanged`; the trade pages, a friend's pages and the deck
  editor swap only the catalog, so what the user is doing stays (H-1776). Test stubs of `CardData` must provide `sourceChanged`.
- **Ban data:** `CardData.loadBans()` returns `data/banlist.json` (bundled, H-194/H-344, see "Deck legality
  engine"); only a failed chunk load gives `null`, and then every card's `EntryBan` is `unknown` ("Ban status
  unknown", COLL-008).
- **Printing order:** `printing-sort.ts` ports CARD-037 `collectorKey` and the CARD-070 comparator
  from `services/src/domain/` (keep them in step); it reads `collectorNumber`, not the API's `collector`.
- **View model** (`collection-view.ts`): `buildCollectionView({ ownership: DeckOwnershipInput, decks,
  locks | null, banData | null, today })` → `CollectionView` (`tiles` in COLL-031/033 order, one per
  `deckOwnership()` entry; `cards` per cardKey with `locked` holds from `computeSharedPool()`, never
  per printing; `unresolved` (COLL-015); `totals`; `pool`). `queryTiles(tiles, q, 'set'|'name'|'copies')`,
  `cardDetail(view, entryId)` (dialog; Could fit in = unlocked uses with `availability()`), URL helpers
  for `q` / `sort` only. The page mirrors them with `Location.replaceState` (no router navigation, so no
  route view transition and no history entry; H-095). Stored view state keeps SPEC-007 `CollectionQuery` fields `text` and `sort`
  (`{ field: 'default'|'name'|'quantity', dir }`) and leaves the rest of a stored query untouched.
- **Export** (`export-csv.ts`): `exportCollectionCsv(input)` → `{ csv, copies, cards, notices }`
  per SPEC-003 IMP-055 rules 1–10. The rule 6 self-check uses the shared parser plus nameKey, the
  exact-name guard and per-code printing order, not a catalog resolver (none in web yet, H-057).
- **Dev only:** `localStorage['rift.dev.sample'] = 'large'` makes `CardData` return a generated
  5,000-entry catalog (`sample-data.ts`), set by the `/styleguide` sample loader.

## Card search and filters (SPEC-014 0.4.1, SEARCH-001…081; H-710)
Not an endpoint: the pure query model every search host uses, and the `app-card-search` component. Source of truth:
`web/src/app/shared/search/` (`card-search.ts` model, `search-sections.ts` layout, `card-search-bar.*` component,
`card-filters-sheet.*` phone sheet). Built on the Collection host only; the deck editor (H-711) and the Wishlist add
mode (H-728) reuse it unchanged.
- **Hosts (`CardSearchHost`):** `collection`, `deck-editor`, `wishlist`, and **`trade`** (H-864, the SPEC-019 trade
  pickers, brief H-830 §7.2; *default, proposed*, not yet named in SPEC-014): `HOST_GROUPS.trade = ['domain', 'cat',
  'set']` (name search, Domain, Type, Set; no Owned, since everything listed is owned). The component's More button
  still holds "Include rules text".
- **Shapes (as built, differs from the SPEC-014 data contract in three places):** `CardFilters` is the filter part of
  `CardSearchQuery`; `CardSearchQuery = CardFilters & { text }` (the sort is the host's). (1) Every multi-select value is
  a **string token**, numbers too (`'2'`, `'7plus'`, `'_unknown'`), so one path reads, matches, chips and writes them.
  (2) There is **no `cost` field**: the Cost group is the `energy` and `power` rows (SEARCH-026; `stats.cost` has no
  row, `unverified` until H-020). (3) The input is a base set of `SearchItem { id, card, printings }` (one per result:
  a card with all its printings in card-level hosts, a Collection entry with its own printing or none), plus `sets`,
  optional `ownedQuantity(cardKey)` and `banStatus(cardKey) → 'banned'|'upcoming'|'not-banned'|'unknown'` or null
  (not loaded → group hidden). No `location` group (SEARCH-035).
- **Your tags (SEARCH-036, H-1027, SPEC-014 0.4.21):** group id `tag` (label "Your tags", `kind: 'multi'`, under More),
  in `HOST_GROUPS.collection` and `HOST_GROUPS['deck-editor']` only (never `wishlist` or `trade`). `CardFilters.tag:
  string[]` holds tag ids (OR within the group). `CardSearchInput` gains `tags?: StoredTags | null` (null / missing / no
  tags → group hidden) and, for the deck editor, `ownedTargets?(cardKey) → string[]` (the card's `p:<printingId>` with
  count ≥ 1 and `u:<cardKey>` with unassigned copies; the editor builds it from `cachedDeckOwnership(...).entries`, so
  dormant assignments never count; no `ownedTargets` → hidden). **As built:** the Collection host needs no target
  function: a Collection item carries its entry's targets in `SearchItem.tagTargets` (v1.113; without it, its `id`). Options
  = tags some item carries (ids not in `tags.tags` ignored), label as typed, sorted by `Tag.key`, count = items. Chip
  `Tag: <label>` (key `tag=<id>`). URL key `tag` (Collection) holds ids; `tagMode` joins `ctag` / `ctags` as a retired
  key (cleared, never read, never counted). The search text never reads user tags.
- **Collection tag editor (SPEC-007 0.28 COLL-126…130, H-1029):** no endpoint and no stored-shape change (`StoredTags`
  schema 3, `Tag`, `TagStore` as above). Pure edits in `web/src/app/shared/collection/tag-edit.ts`: `normalizeTagLabel`,
  `tagKeyOf` (COLL-021), `labelError` (COLL-022), `createTag` / `renameTag` / `setExclude` / `deleteTag` / `assignTag` /
  `addTagByLabel` / `unassignTag` → `{ ok: true, tags: StoredTags, tag } | { ok: false, error }` (every new record has
  `schemaVersion: 3` and a new `updatedAt`; new ids from `newTagId`, never a live or tombstone id), `tagUsage` /
  `flagEffect` (cards and copies on owned entries; `flagEffect` = entries carrying no other excluded tag). The page writes
  each edit through `TagStore.save` only (the collection record is never written); a failed save shows "Your tags
  couldn't be saved.". `CardDialogData.tags?: CardDialogTags` (`tags()`, `add(target, {id} | {text})`, `remove(target, id)`)
  is passed by the Collection page only (COLL-126 (b)). Deleting a tag removes its id from the Collection `tag`
  selection and URL with the COLL-062 notice; the deck editor re-reads tags on a `storage` event for `rift.tags` and on
  `AppStores.written`, and drops a selected id the Your tags group no longer offers with the same notice.
- **Tags and the ids of one printing (CARD-088, H-1775, v1.113):** the stored shape doesn't change; ids are resolved when tags
  are read. `tagTargets({ collection, catalog }, cardKey, printingId | null)` (`core/decks/tag-targets.ts`) gives every stored target of
  those copies: their own first, then the ones under the printing's other ids; left out are an id another card owns copies
  under and, for copies under `<id>!<cardKey>`, the plain `<id>` (only their own with no other id, no catalog or the list off); `tagIdsOn(tags, targets)` the tags on any of them. `deckOwnership`,
  `excludingTags({ tags, collection, catalog }, cardKey, copyKey)`, `ownedForDecksOf({ …, catalog? })`, the Your tags
  filter and the tag editor read them. `ownedTargets(collection, catalog?)` → `OwnedTargets`: per stored target a **list** of
  `{ cardKey, count, targets }`, so two cards under one id are both counted. `tagsOn`, `tagSuggestions`, `assignTag`,
  `addTagByLabel`, `unassignTag`, `bulkCount`, `bulkRemoveOptions` and `bulkTag` take an optional last `owned`: a tag is put on
  the target itself and taken off every id of the printing; `BulkDone.written` holds the stored targets written, which Undo
  uses. `CardDialogTags.owned?()` and `BulkTagsDialogData.owned?()` carry it to the dialogs. Two cards whose copies are
  stored under the same id still share that stored target (SPEC-007 AC 109).
- **Functions:** `buildGroups(input)` → the groups with data, in display order (`HOST_GROUPS[host]`; a group whose
  field is Unknown or empty for every item is left out, SEARCH-004), each `{ id, label, kind: 'multi'|'stat'|'choice',
  more, options: { value, label, count }[] }` (Unknown last and only when present). `matchItems(input, groups, query)`
  → matching ids in base-set order (groups not passed are ignored, SEARCH-063); `searchCards(input, query)` → `{ results,
  total, groups }`. `catalogItems(catalog, host)` builds a card-level base set (the editor drops tokens, SEARCH-037).
  Hosts sort the ids themselves (Collection: COLL-108 `sortTiles`). Name match is CARD-038 (`nameMatcher`, now also
  used by Collection's `queryTiles` / unresolved list: `nameKey` or `looseKey` tokens).
- **Chips:** `filterChips(filters, groups)` → `{ key, text, group }[]`; `removeChip(filters, key)`; texts "Fury",
  "Fits: Fury, Calm", "Unknown domain", "Energy 2–4" (a run of numbers), "Energy 7+", "All of: Shield, Tank", "Champion
  Unit: yes", "Variant: Showcase", "Printed type: Unit", "Hide banned", "Not owned", "Rules text".
- **URL and memory (Collection, SEARCH-070/071):** `filterParams(filters)` → `[key, value]` pairs in SEARCH-070 order,
  values URI-encoded per item and comma-joined, defaults omitted (`domain`, `domainMode=fits`, `cat`, `type`, `rarity`,
  `might`, `energy`, `power`, `set`, `kw`, `kwMode=all`, `champ`, `sig`, `preview`, `variant`, `artist`,
  `ban=hide|only`, `owned`, `rules=1`). **SEARCH-017 (H-1020):** the Champion tag and Card tags groups are gone from
  every host (no `ctag` / `ctags` in `FilterGroupId`, `CardFilters`, labels, chips or `filterParams`); Riot tags are found
  only through the search text (SEARCH-016, "master yi" = `masteryi`). `FILTER_PARAM_KEYS` still lists `ctag` and
  `ctags` as retired keys, so an old link counts as carrying filters and the keys are cleared from the URL, but
  `parseFilterParams` never reads them (ignored silently, nothing counted for COLL-062). `parseFilterParams(get, groups)` → `{ filters, dropped }`: a key of a
  hidden group is ignored silently, a value the group doesn't offer (or a bad mode) is counted for the COLL-062
  notice. **`cost=` is read as the Energy row** (AC 13's key from before the two rows; written back as `energy=`;
  H-742). **A value containing a comma round-trips (H-744):** `filterParams` values hold each token `encodeURIComponent`'d
  (`Fury%2C%20Fire,Shield`), `get` hands that text back and `parseFilterParams` decodes each token after splitting on `,`;
  `urlValue(v)` is the one more encoding the Collection address bar gets, with the separating commas kept readable
  (`kw=Fury%252C%2520Fire,Shield`). `pruneFilters`
  re-checks the query whenever the data changes (SEARCH-043). Collection applies URL / remembered filter params only
  once the card data (so the groups) is in, and keeps them in the URL meanwhile.
- **Stored view state:** `StoredViewState` stays **schemaVersion 2**; the filters ride in `query.filters` as
  `Record<SEARCH-070 key, the `filterParams` value>` (tokens encoded, comma-joined; H-744, an older record with plain values reads the same). An older record has none (= no filters), so no migration;
  unknown keys or non-string values are ignored on load. (COLL-111 (g) left a bump to 3 to the builder; not needed.)
- **Component** `app-card-search`: inputs `label`, `groups`, `sorts`, `disabled`, `phone`, `stuck`,
  `countMatches(filters) → number` (the sheet's live "Show n cards"), `countText` (null = the host shows its own count
  line, as Collection does), `countId`; two-way `text` (committed 150 ms after typing), `filters`, `sort`; methods
  `focus()`, `clear()`, `clearAll()`. It never filters on its own.

### Collection price sorts and price filter (SPEC-007 0.48 COLL-141, COLL-142; SPEC-021 0.2.9 PRICE-130, PRICE-131; H-1733; v1.104)
Collection only, and only while prices are shown (`PriceData.shown()`); no endpoint, document, rules or storage-shape
change, and no price read beyond PRICE-112.
- **Pure** (`shared/collection/price-filter.ts`): `PRICE_STOPS` (14 stops in cents, $0 to $1,000); `PriceRange { min:
  number | null; max: number | null; noPrice: boolean }` (cents; null = no limit; a filter is on only with `min` or
  `max`); `tilePrice(doc, tile, defaultPrintingId) → CopyPrice` (the tile's mark kind; no printing = the default one);
  `priceMatches(cents | null, range)` (both ends included; no price only with `noPrice`); `parsePriceParams(get) →
  { range, ignored }`, `priceParams(range)`.
- **URL and memory:** `sort=price-asc|price-desc`, `priceMin`, `priceMax` (dollars that are stops), `noPrice=1`, e.g.
  `/collection?sort=price-desc&priceMin=1&priceMax=5&noPrice=1`. A value that is not a stop, or `priceMin` not below
  `priceMax`, is dropped with "Some link filters were ignored."; `noPrice` with no range is ignored silently. The view
  state keeps the sort as `{ field: 'price', dir }` and the price keys inside its `filters` record.
- **`app-card-search`** gains `price: PriceRange | null` (null = not offered), `priceChange`, `cleared` (Clear all in the
  row or the sheet); `countMatches` is `(filters, price?) → number`. The phone sheet closes with `CardFiltersSheetResult
  { filters, price, cleared }`.
- **Components:** `app-price-filter` (heading, slider, toggle) loads `app-price-slider` with `@defer`;
  `app-collection-tile` gains `price: CopyPrice | null`: plain text over the art, never a link (v1.121, H-2195). It is
  hidden from screen readers and takes no press, so a press on it is a press on the tile, whose name always ends with
  the price (", price $1.10" or ", no price info"). `app-price-chip` gains `muted` (kind `plain`: the muted text of
  "No Price Info").

## Keyword explanations engine (SPEC-011 0.3.5, ADR-0008 option A2; H-1001, H-1026, H-1038)

Pure module `web/src/app/core/cards/keywords.ts` (no Angular, no runtime imports). Shapes are SPEC-011's data contract:
`ReminderIndex { asOf, entries }`, `ReminderEntry { keywordId, displayName, valued, objectPhrase?, template, cardCount,
sourceCardKey, sourceName }`, `CardKeyword { keywordId, label, values, reminder, tier: 1|2, sourceCardKey, sourceName }`,
`KeywordReportRow { code, keywordId, reason?, rawStrings, wordingCounts?, cardCount, cardKeys }`. Definitions are the
reminder text Riot prints in the card `text` only (never `altText` / `watcherText`, KW-005); no glossary file.

- `parseKeyword(raw)` / `keywordKey(term)`: unchanged (KW-032/033).
- `textKeywords(text)` → `{ raw, keywordId, value, reminder | null }[]` in text order (KW-004): a term is a bracket
  starting with a letter, 2+ chars. Direct reminder: after `]` an optional `.`, cost tokens (bracketed 1 to 3 chars that
  are not terms, single spaces allowed), an optional space, then a balanced `(...)`. Trailing reminder (no direct one;
  0.3.2): the first `(` after the term on the same line, balanced, not taken by another term (direct reminders first, a
  parenthesis belongs to one term only), and the term is the first term on its line. Then either the **opener shape**
  (`[>]` or ` — ` right after its `]`, a value inside the term being part of it; no other term before the `(`; the `(`
  follows `. `, or for ` — ` just one space, no period needed) or the **object shape** (not an opener; one space and a
  letter right after `]`; the `(` follows `. ` and the character before that period does not close a symbol token;
  other terms and tokens may lie in between, and stay keywords of the card). A parenthesis that holds the term itself
  in brackets (same `keywordId`) is never that term's reminder, in either shape (0.3.3, Mystic Vortex). Terms inside a
  recognised reminder are skipped (builder's choice, H-1001: they belong to that explanation). Each item may carry
  `objectPhrase` (KW-012a, 0.3.6): when the term is first on its line and the verb of its clause (the text before it on
  the line is empty or ends with `: `, `, `, `- `, `→ `, `— `, `. ` or the word `to `, so a grant line such as
  `Give a unit [Assault 3] this turn. (` never carries one), one space and a letter follow its `]`, and the
  first `(` after it on the line follows `. ` (no symbol token before that period), the text between `]` and `. (`,
  whitespace collapsed, trimmed, lower-case (`a card with [hidden]`); set whether or not the term took that parenthesis;
  absent otherwise (also on a line with no `. (`, builder's choice, H-1038).
- `buildReminderIndex(snapshot)` → `ReminderIndex` (KW-010…014): tier 1 reminders grouped by (`keywordId`, valued),
  one per card; valued wordings get `{N}` for the card's value; wording = most cards, tie = lowest `printingIds[0]`;
  source card = lowest first printing id with that wording; wordings starting with `[` are never used (KW-032a).
  KW-012a (0.3.6): a keyword whose object-shape reminders show at least two distinct `objectPhrase`s is an **object
  keyword**; for it the index also holds one entry per (kind, `objectPhrase`), the KW-012 winner among that phrase's
  cards, with `objectPhrase` set. The KW-012 entry of each kind (no `objectPhrase`) stays. Entries sorted by id,
  value-less first, the KW-012 entry first, then the phrase entries by KW-012 rank (most cards, lowest first printing
  id). `asOf` = date part of `source.lastUpdated`. No snapshot / no cards → `EMPTY_REMINDER_INDEX`.
- `cardKeywords(card, index, { tier2? })` → `CardKeyword[]` (KW-030…036, KW-052): `keywords[]` wins when non-empty;
  else terms with a reminder plus bare terms whose id is in the index. One row per id, first-appearance order, label
  "<spelling> <values, joined ', '>"; reminder = the first tier 1 reminder of the id on the card, else the index entry
  of the first instance's kind with `{N}` filled (tier 2). For an object keyword (KW-012a) tier 2 uses the card's own
  `objectPhrase` (the first one of that id in its text): (1) the phrase entry with the same phrase, (2) else the one
  whose phrase is the longest whole-word prefix of it (equal, or followed by a space), (3) else the generic phrase's
  entry (a whole-word prefix of the most other phrases of that kind; tie: index order), else the KW-012 entry.
  `KEYWORD_TIER_2` (true) is the KW-003 switch. `keywordReport` reads only the KW-012 entries (unchanged).
- `keywordReport(snapshot)` → `KeywordReportRow[]` (KW-035, KW-038): `keyword-mixed-value`, `keyword-no-reminder`
  (`no-reminder-anywhere` | `no-entry-for-kind`), `keyword-wording-variants` (`rawStrings` = wordings, the winner
  first; `wordingCounts` their card counts, same order); sorted by code then id; `cardKeys` in card order, max 20.
  Run it with `npm run report:keywords [-- <cards.json>]` in `web/` (`scripts/keyword-report.mjs`, Node type stripping;
  prints `{ asOf, indexEntries, rows }` as JSON). Next to SPEC-001 CARD-065's `cards.report.json`, not part of the
  services ingest.
- UI (`shared/collection/keyword-list.ts`): `KEYWORD_INDEX` (`Signal<ReminderIndex>`, root default: empty, then
  `buildReminderIndex` of the bundled `data/cards.json` once `CARD_SNAPSHOT` loads; stays empty on a failed load,
  KW-056); `keywordRowsFor(index, card)` → computed rows; `keywordSourceLine(row, asOf)` → "Source: reminder text on
  Blazing Scorcher, as of Dec 7, 2026"; `app-keyword-list [rows] [asOf]` (chip, reminder, source; not focusable,
  KW-055). Hosts: the Collection `CardDialog` and the Wishlist details (KW-057), each with its own "Keywords" heading
  shown only when there are rows (KW-053).

## Shared import parser: formats, override, per-line resolution (SPEC-003 IMP-011…016, IMP-031…035, IMP-066…070; H-047, H-057, H-1149, H-1151)
Not an endpoint. Pure, no catalog in the parser.
- `parseCardText(text, { upload?, format?, deck? })` → `ParseResult { entries, issues, format, formatDetected, formatReason, upload?, summary }`.
  `SourceFormat` = `riot-text | plain-text | piltover-code | csv` (Tabletop Simulator tokens removed, SPEC-003 0.26,
  H-1151: no `tts` format, detection, token parser or `UNPARSEABLE_TOKEN`; stored decks keep `'tts'` in
  `DeckSourceFormat` so older records stay valid). IMP-011 order: `csv` (upload type) → `piltover-code` (every non-blank
  line one base32 token that decodes) → `riot-text` (a section label) → `plain-text`. `FORMAT_LABELS`: Plain text,
  Section list, Deck code, CSV or Excel rows; `OVERRIDE_FORMATS` = `plain-text`, `riot-text`, `piltover-code` (the Change
  menu, IMP-013). `formatReason` (IMP-012): "the input is a deck code (version <n>)", "<n> lines are deck codes", "found
  section label <Label> on line <n>", "no section labels found", "uploaded file <name>" ("uploaded file <name>, read by
  its column names" when `upload.exportShape` is set, SPEC-003 0.27 IMP-046 (f)), and with `format` set = the
  user's choice (IMP-013): `formatDetected: false`, "you chose <label>". `deck: true` = SPEC-006 (DECK-012: more than one
  code → input-level `MULTIPLE_DECKS`, no entries). IMP-014: info `FORMAT_AMBIGUOUS` (severity `'info'`, line 0; not
  counted in `summary.errors`) when there is no section label and the whole input is one base32 word of 16+ letters that
  doesn't decode: "Some of this looks like a deck code, but not all of it, so it was read as plain text."
- Format line (`import-dialog.ts`, both dialogs, H-1149): once the box holds text, "Read as <FORMAT_LABELS[format]>:
  <formatReason>." (`FORMAT_LINE_TEXT.line`) with a **Change** button (accessible name "Change format") opening a menu of
  `OVERRIDE_FORMATS` (`menuitemradio`, current one checked); a choice re-parses with `parseCardText(text, { format })`,
  stays while the text is edited, and is cleared by an empty box or a loaded file.
- `ParsedEntry` adds `inputName?` (absent for a code-only line or deck-code card; `name` stays, `''` there) and `token?`
  (IMP-035). `PrintingHint` adds `altCollectorNumber?` (deck-code signed card: `…s`, then `…*`, IMP-033) and (SPEC-003
  0.27, H-1163) `suffixWord?: 'p' | 'nexus' | 'worlds' | 'star'` (IMP-064 (f): a `-p`, `-Nexus`, `-Worlds` or `-STAR`
  right after the code, any case; `text` keeps it, `collectorNumber` does not) and (SPEC-003 0.28.1, H-1168) `foil?: true`
  (the code ends in `-Foil`, alone or after one of those words: `OGN-007a-Foil`, `OGN-169-p-Foil`; `'foil'` is no longer
  a `suffixWord`; any other pair, a third word or `-Promo` is not a code). `UploadInfo` adds
  `exportShape?: 'A' | 'B' | 'C'` (IMP-046 (a): the collection-export title row `readImportFile` recognised; its rows
  become `<count> <name> <code>` lines; `rowsToImport(rows) → { text, exportShape? }`, `rowsToText` = its `text`).
  **SPEC-003 0.28.1 (H-1168), IMP-046 (b), (c):** shape A's `Foil` cell `true` (trimmed, any case) adds `-Foil` to a
  non-empty code; shapes B and C with a code write up to two lines, normal first (`<normal> <name> <code>`, then
  `<foil> <name> <code>-Foil`; `0` and `0` → one `0 …` line; `-Foil` never added twice); with an empty code cell the
  row stays one line with the sum (the mark is lost); a non-digit count cell is written as it is (one line). `ParseIssue`
  adds `token?`; new codes `UNKNOWN_SET_INDEX` (error per card group, others import), `DECK_CODE_INVALID` (forced
  piltover-code), `MULTIPLE_DECKS`, `FORMAT_AMBIGUOUS`.
- Deck codes (`import-formats.ts` `decodeDeckCode(code) → { version, groups[{ index, part: main|sideboard|legends, count,
  setIndex, setCode|null, variant, numbers }], chosenChampion } | null`): the npm 1.5.0 layout (V1…V6), strict (no bytes
  left over). Each card → code-only entry `SET-NUMBERletter`, quantity = group count, `token` = group index; sideboard →
  section `sideboard`, main and V6 legends → unsectioned (DECK-039); the chosen champion is not counted (it points at a
  main-deck card).
- Resolution (`collection-commit.ts`): `lookupHint(lookup, hint)` (alt spelling; SPEC-003 0.27: `-STAR` looked up as
  `*`, a text code's `S` and `*` tried for each other, every suffix word left out of the lookup); `isPromo(hint)` (`-p`,
  `-Nexus`, `-Worlds`): card only, no `printingId`, warning `UNKNOWN_PRINTING` "<code> is a promo the card data doesn't
  have, so it was added as <card> with no printing." (Deck Import: note kind `promo`, not blocking); IMP-068 (a)/(b)
  also match a name through the CARD-039 Legend alias; `VARIANT_UNMAPPED` text "<code> isn't
  in the card data, so the closest printing was used." (IMP-067, H-1151; same in Deck Import);
  `ReviewLine` adds `code?` and `token?`; `ResolvedCollectionImport.lines: ResolvedLine[]` = SPEC-003 `ParsedLine` after
  resolution `{ line, token?, quantity, inputName?, printing (null after the exact-name guard), status: resolved |
  needs-review | error, resolved?: { cardKey, displayName, printingId?, method: exact | article | legend | printing,
  confidence: 1 }, issues: { code, severity }[] }`; `resolvedExact` / `needsReview` counts.
- Deck Import (`deck-import.ts`): `VARIANT_UNMAPPED` note (`noteKind: 'variantUnmapped'`, does not block);
  `AMBIGUOUS_PRINTING` carries the code's cards as `choices` (a name that is one of them resolves); a parse issue
  `UNKNOWN_SET_INDEX` becomes an attention line (`qty: 0`) that blocks Save until removed (DECK-041).

## Foil and promo marks (SPEC-003 0.39 IMP-083, SPEC-015 0.12 COPY-108, SPEC-010 0.44, SPEC-019 0.1.25; H-1168, H-1559)

RJ 2026-12-10: "Track at least foil per printing and per card. Same card/prtinign can ben foiled or not. Not display for
it yet"; "Track if a card is promo". Everything below the tracking itself is *default, proposed* (spec Open question
H-1167). **Nothing in the app shows a mark**: no screen, notice, review line, count or export changes because of one.

- **Module:** `shared/marks.ts` (repo root, pure; web imports `@shared/marks`, functions `../../shared/marks`):
  `MarkKind = 'f' | 'p' | 'fp'`; `MarkCounts { f?, p?, fp? }` (integers ≥ 1, a 0 left out); `CopyMarks =
  Record<copyKey, MarkCounts>` (copy key = `printingId` or `u`; an empty entry and an empty map are left out).
  `markOf(foil, promo)`, `cleanMarks`, `copyMarks`, `addMarks(a, b)`, `addMark(m, ck, kind, n)`,
  `takeMarks(m, ck, owned, n) → { marks, taken }` (unmarked copies first, then `f`, `p`, `fp`; a copy key left with no
  copy loses its entry), `dropMarksOf(m, ck)` (whole entry, for the SAMPLE drop of SPEC-007 COLL-120 (h), which H-640
  builds once a marker exists), `clampMarks(m, owned)` (a key with no copy goes; `f`, then `p`, then `fp` lowered until
  `f + p + fp` fits), `marksDelta(before, after)`, `applyMarksDelta(m, d)`, `readCardMarks(m, q, p, max = 9999)` (SYNC-190, next section).
- **Stored shape:** `CollectionCard` (SPEC-003 `StoredCollection.cards[k]`) adds `marks?: CopyMarks`; absent = every
  copy unmarked; `schemaVersion` stays 1 and nothing is migrated (IMP-083 (c)). Rule per copy key c:
  `f + p + fp ≤ owned(k, c)` and a printing key is also a `byPrinting` key.
- **Import (`collection-commit.ts`):** `lineMark(hint) → MarkKind | null` (foil = `hint.foil`, promo = `isPromo(hint)`;
  null with no hint, so the exact-name guard and name-only lines carry none). Resolution adds the line's mark on its copy
  key (`printingId` or `u`) to `ResolvedCollectionImport.cards[k].marks`; `PickLine.mark?` keeps it for a pick
  (IMP-067 (4)), which `applyPicks` puts on the picked printing or `u`. `addToCollection` adds the import's marks,
  `replaceCollection` makes them exactly the import's, the import Undo restores the snapshot (marks included).
  `cloneCard(c)` copies a card with `marks` only when it has some. The Search for a card list adds unmarked copies.
  Deck Import ignores marks (SPEC-006 DECK-015): a deck stores cards, not copies.
- **Copies (`copies.service.ts`):** `removeCopies` (COPY-073 Delete, COPY-024 (b) Remove / `deleteAcross`) takes
  unmarked copies first; `removeCopiesWithMarks(…) → { collection, taken }`. `deleteFromCollection` now returns
  `{ count, marks: MarkCounts }` (the marked copies it took) and `deleteManyFromCollection`'s `removed[]` items carry
  `marks`; `undoDelete(cardKey, ck, count, from, marks = {})` and `addCopies(…, marks = {})` put those marks back
  (builder choice: the Undo restores what the delete took). Moves, auto-fill, import fill, folder delete, repair and the
  migration never read or write `marks` (COPY-108); no place record has a mark field.
- **Sync:** `CloudCard` adds `m?: CopyMarks` (SYNC-013 v0.31; never `{}`, never on a tombstone). `cardFromCloud(c)` /
  `cardToCloud(card, t)` in `sync-types.ts` convert (push one `FieldPath` per card with `m` when present; pull into
  `marks`). `hashCard` hashes `{ q, p, m }` only when the card has marks, so a card without marks hashes as before and
  nothing is re-pushed; a marks-only change is a card change. `validCard` (SYNC-047) does not look at
  `m`: marks that can't be true are ignored per copy key by the one reader (SYNC-190, next section). No `firestore.rules` change (map entries are not checked by the rules, SYNC-112);
  the emulator test `SPEC-010 AC 115 / SYNC-114 v0.31` allows a `set()` and a one-card `update()` with `m`.
- **Trades (`shared/trade-plan.ts`, `shared/trade-rebase.ts`):** `PlanCard.m?`, `CardValue.m?`. TRADE-091: the giver's
  copies leave unmarked first (`takeMarks`), and the marked ones that left go to the receiver on that line (TRADE-092).
  `UserWrites.cards[k]` carries `m` when the card has marks (the functions write it whole per card; `trade-data.ts`
  reads `m` with the same reader, so a bad entry never hides the card). `TradeDeltas.cards[k].m?: Record<copyKey, MarkCounts>` is
  the signed change per copy key and kind (absent when no mark changed). `applyCardDelta` adds `d.m` and clamps
  (`clampMarks`) after the `q`/`p` arithmetic.

## Marks per place (SPEC-015 0.12 COPY-108, COPY-109; SPEC-010 0.44 SYNC-018 (h), SYNC-020, SYNC-115, SYNC-118, SYNC-189, SYNC-190; SPEC-019 0.1.25 TRADE-084…106; SPEC-018 0.3.4 FRND-062; H-1521, H-1559, H-1615, H-1616; v1.91, v1.94, v1.97, v1.98)

RJ 2026-12-14, chat: "B. Track where the foils are". The shapes, orders and the silent repair are *default, proposed*
(SPEC-015 Open question 30, SPEC-010 Open question 38). Supersedes the "no place record has a mark field" line of the
section above. Decks still ignore marks for need, held, missing, legality and every deck view; the Collection mark
tiles, FOIL / PROMO chips and price chips are H-1514 / H-1513.

- **`shared/marks.ts` additions:** `PlaceMark = 'n' | MarkKind` (`n` = unmarked); `PLACE_MARK_ORDER = ['n','f','p','fp']`
  (take order; a release goes the other way, `RELEASE_MARK_ORDER` in `core/copies`); `PlaceMarks = Record<cardKey,
  CopyMarks>`; `kindCount(count, m, x)`; `clampToCounts(m, counts)`, `clampPlaceMarks(m, counts)` (a key with no copy
  goes; `f`, then `p`, then `fp` lowered); `copyPlaceMarks(m)`.
- **The one reader of marks (SYNC-190, v1.94), used by the stores, the merge, the trade rebase and the functions:**
  `readMarks(m, counts)`, `readCardMarks(m, q, p)` and `readPlaceMarks(m, copies)` → `ReadMarks { marks, ignored }`. An
  entry whose copy key has no copies, with a key other than `f` / `p` / `fp`, a count that is not an integer from 1 to
  9999, or more marks than copies is **ignored whole**, per copy key; the other entries and every copy stay, and
  `marks` is `undefined` when none is left. `validCountMarks`, `validPlaceMarks` and `validMarks` are gone.
- **Stored shapes (`records.ts`):** `StoredFolders.placementMarks?: Record<FolderId, PlaceMarks>` and
  `UserDeck.copyMarks?: PlaceMarks`, both absent when no copy there is marked (never `{}`). Card Inbox's marks are the
  remainder: `marks[c].x` − every folder's and deck's x (`CopiesLedger.marksAt(NONE, k, c)`, floored at 0 and kept
  within inNone).
- **Engine (`core/copies`):** `CopyMove.mark?: PlaceMark`. A move with `mark` moves that kind (capped at that kind in
  From); a move without one is resolved at From unmarked first, then f, p, fp. Every move the engine returns carries a
  `mark` (`autoFill`, `planImportFill`, `planUndo`, `repairPlacements`, `planRemoval.reKeyed`, `applyMoves(...).moves`).
  `autoFill` and the import fill take unmarked first within each place and copy key; the release gives back fp, p, f,
  then unmarked. `CopiesState.collection?` lets `applyMoves` resolve a Card Inbox move with no kind (without it such a
  move takes unmarked copies); `AppliedMoves.moves` are the moves as applied (what an Undo reverses).
  `CardPlaceRow.marks?: MarkCounts` (Card Inbox: the remainder). New `place-marks.ts`: `placeMarks(input) → { relabels:
  MarkRelabel[] }` (COPY-109 steps 1 and 2, mark order folders by COPY-014 then decks by OWN-005, locked decks
  included) and `placeMarksStored({ collection, folders, decks }) → { folders, decks } | null` (marks only: no time moves).
- **Service (`copies.service.ts`):** `move` caps per kind and returns the moves with their kinds; `moveHere` takes
  unmarked first; `deleteFolder` returns `DeletedFolder.marks?` and `restoreFolder` puts each kind back as far as Card
  Inbox still holds it; `deleteFromCollection(cardKey, ck, n, from, mark?)` and `deleteManyFromCollection` items
  `{ …, mark? }` take from the place they act on (of the tile's kind, else unmarked first within that place) and lower
  the collection's `marks` by exactly the marked copies taken (`removeCopiesWithMarks(…, takenMarks?)`); `deleteAcross`
  the same per requested move (`CopyMove.mark`); `undoDelete` puts the copies back in the same folder with the same
  kinds. The settle (every load and store write) and `repairAfterPull` run COPY-065 and then COPY-109; COPY-109 writes
  the marks of the folders record and of every deck whose `copyMarks` changed as a **relabel** (next bullet), with no notice. The
  copies migration (COPY-090) still writes no marks: the next settle places them (COPY-109 (a)). `duplicateDeck` drops
  `copies`, `copyMarks` and `copiesUpdatedAt` (the copy fills itself, COPY-038).
- **Sync:** `CloudPlacement.m?: CopyMarks` (never on a tombstone); `DeckDocLive.copyMarks?: PlaceMarks` (only beside a
  non-empty `copies`). `hashPlacement(c, m?)` hashes `{ c, m }` only when there are marks, so an unmarked placement
  hashes as before and nothing is re-pushed; a change to `m` alone is a placement change. `isCopiesOnlyChange` counts a
  `copyMarks`-only change as copies-only. `validPlacement` / `validDeck` (SYNC-047) do not look at marks.
- **Relabels (SYNC-189, COPY-109; v1.94, H-1559; `shared/sync/relabel.ts`):** a write that only places, repairs or cleans
  marks keeps every change time (`t`, deck `updatedAt` and `copiesUpdatedAt`, the records' `updatedAt`). The one way to
  make it is `BrowserStores.relabel.run(place)` (`MarkRelabeler`) or the engine after a pull (`repairAfterPull` returns
  `relabels`); both save the sync log first, then the records. Device-local `StoredSyncLog.relabels?: string[]` =
  `<item ref>@<change time>`, counted only while that item is pending with that very time, so an edit made by an older build in
  the same browser is never read as a relabel. A push that carries one always pulls first; an equal change time goes to
  the cloud's copy, then COPY-109 runs again; an item leaves pending only when the value sent is still the stored one.
  Not a user edit for the trade rebase (TRADE-106). Records read with marks that can't be true are stored cleaned and
  queued the same way (`settleCollection`, `settleFolders`, `settleDecks`, `cleanPulled`). The first sign-in on a browser
  writes only the account (SYNC-050), so the first regular push carries the relabels.
- **Refused changes (SYNC-118, SYNC-124; v1.94):** an item in `rejected` is sent again when its content changes, in a new
  build, at the first sync of each page load, and at a pressed Sync now (account menu or Sign out dialog:
  `SyncService.syncNowPressed()` = `SyncEngine.syncNow({ retryRejected: true })`; plain `syncNow()` never retries). While one
  waits the status is `{ kind: 'error', refused: true }` ("Some data couldn't be synced: …"), never "Synced"; Offline comes
  first. `StoredSyncLog.rejectedTooLarge?: string[]` keeps the too-large text after a reload.
- **Rules / indexes:** `validLiveDeck` allows `copyMarks` (map, 1 to 150 entries, only with `copies`); placements are
  map entries (unchecked by the rules, SYNC-112). `firestore.indexes.json`: `decks.copyMarks` exempt (SYNC-115).
- **Trades:** `PlanPlacement.m?`, `PlanDeck.copyMarks?` (`trade-data.ts` reads them with the shared
  reader, so marks that can't be true are ignored and the deck, placement and card stay tradable, TRADE-084). TRADE-091: Card Inbox, folders, unlocked decks, each
  **unmarked first**; a folder's `m` and a deck's `copyMarks` drop by the marked copies taken; `marks[c]` drops by all
  of them, which go to the receiver (Card Inbox, no placement). `UserWrites.placements[key].m?`;
  `UserWrites.deckMarks: Record<deckId, PlaceMarks | null>`; the deck `update()` writes `copies`, `copyMarks` (or
  `FieldValue.delete()` when none is left), `copiesUpdatedAt`, `syncedAt`. Receipts: `TradeDeltas.placementMarks?:
  Record<placementKey, Record<copyKey, MarkCounts>>` and `TradeDeltas.deckMarks?: Record<deckId, Record<cardKey,
  Record<copyKey, MarkCounts>>>` (signed, absent when no place mark changed; separate fields so older receipts still
  read). Rebase: `RebaseLocal.placementMarks?` / `deckMarks?`, `Rebased.marks?`, `applyPlacementMarksDelta`,
  `applyDeckMarksDelta` (add, then clamp to the rebased counts); COPY-065 then COPY-109 run after the merge.
- **Trades with marks not (yet) placed (v1.97, H-1615; v1.98, H-1616: TRADE-091 and COPY-109 "In a trade"; (1) is RJ's decision, 2026-12-22, "Confirm"; (2) and (3) *default, proposed*):** `take()` in
  `shared/trade-plan.ts`, per giver line (k, c). **(1) The 0.0.8 shape** (no folder or deck records a mark of (k, c),
  and Card Inbox holds fewer copies than the card's marks): the marked copies leave as with the 0.0.8 `acceptTrade`
  (fa55a9a6): over the whole card, unmarked first, then f, p, fp (`takeMarks`); no place mark is written and the
  receipts carry no place mark deltas; the owner's app places the rest (COPY-109). **(2) Half-placed marks** (some
  place marks, but Card Inbox's remainder below 0 for a kind): COPY-109's steps run on the giver's (k, c) in the
  trade's work only (mark order: folders by `createdAt`, then id; live decks in OWN-005 order), then the per-place
  take; places the trade doesn't change are not written; receipt deltas count from the placed marks. **(3) Always:**
  a written card never holds more marks than copies of a copy key (clamped after the take). Example (Validation
  H-1539 run 2b): Gust x10, card `m` f5 p1 fp4, no place marks, 9 given: giver `{ q: 1, m: { fp: 1 } }`, receiver
  `{ q: 9, m: { f: 5, p: 1, fp: 3 } }`.
- **Friend view:** `readFriendViewInput` builds counts only, so `m`, a placement's `m` and a deck's `copyMarks` never
  reach `getFriendView`'s response (FRND-062; emulator test `FRND-062 v0.3.4 / AC 29`).

## In-app foil marking (SPEC-003 0.39 IMP-083 (m), IMP-084 (c), (d); SPEC-007 0.47 COLL-139, COLL-140; SPEC-020 0.7.0 SCAN-160…166; SPEC-005 0.49 OWN-173; SPEC-021 0.2.8 PRICE-031, PRICE-033, PRICE-061; H-1640, H-1641; v1.103)

RJ 2026-12-23: "Yes, add a foil option to the card dialog. A user can mark any number of their copies of a card as
foiled."; "Only show it if that specific card print has a non foil version"; "But they'll still count as the named card
in decks"; scan Q63 to Q67 (a Foil box on the strip, foil cards their own rows with the FOIL chip). Everything else is
*default, proposed* (the specs' Open questions). No endpoint, no new document, no new field, no `firestore.rules` change.

**v1.105 (H-1765; SPEC-003 0.40, SPEC-007 0.49 COLL-139, COLL-140, COLL-143, COLL-144):** foil and promo are two
independent marks set by one operation, `setMark` (was `setFoil`, foil only).

- **Engine (`core/copies/set-mark.ts`, pure):** `MarkName = 'foil' | 'promo'`; `MarkScope = { kind: 'master' } |
  { kind: 'decks' } | PlaceRef`. `markPlaces(input, scope)`: the places a change covers in order (Master: Card Inbox,
  folders in folder order, then writable decks in Decks list order; In decks: those decks; a place: itself). A deck the
  app can only read (`readOnlyDeckIds`, or `schemaVersion > 1`) is skipped and its copies don't count.
  `markCount(input, cardKey, ck, scope, mark) → { count, max }`: foil = `f` + `fp`, promo = `p` + `fp`, `max` = every
  copy in the scope. `planSetMark(input, cardKey, ck, scope, mark, n, match, now) → MarkPlan | null | 'refused'`:
  refused for a non-integer, `n < 0` or `n > max`; null when `n` = the count now; else `{ collection, folders | null,
  decks[], before, after, max }`. The mark is turned on or off on copies already there (foil: unmarked ↔ `f`, `p` ↔ `fp`;
  promo: unmarked ↔ `p`, `f` ↔ `fp`), so the other mark's number and every count stay. `match` = the copies whose other
  mark is on change first; that group is taken from every place (a raise in place order, a lowering in reverse) before
  the rest. The collection's `marks[ck]` changes by the totals (Card Inbox's marks are the remainder, COPY-108); folder
  placements change `placementMarks`, decks `copyMarks` (with `copiesUpdatedAt = now`, `updatedAt` kept, locked decks
  included).
- **Service:** `Copies.setMark(cardKey, ck, scope, mark, n, match) → Promise<{ count, max } | 'unavailable' |
  'refused'>`. One write set through the stores' own saves (`decks.update`, `folders.save`, `collection.save`), so every
  changed card, placement and deck is stamped with a new change time and sent like any user edit (IMP-083 (m3)); never
  through `stores.relabel` (COPY-109's relabel keeps the times). A failed save puts back what was written before it.
  `'unavailable'` when the folders record can't be read (COPY-026).
- **Card dialog (`shared/collection/card-dialog.ts`):** `CardDialogData` has `foil?(entryId)` and `promo?(entryId)` →
  `MarkControl | null` (`{ count, max, printingLabel }`, null = no row), `onSetMark?(entryId, mark, n) → Promise<void>`
  and `shownHere?(entryId) → boolean`. The dialog queues the changes of both rows and sends each from the tile then
  shown; when a change empties that tile it shows `otherMarkTile(entryId, mark)` in place (COLL-144 (d), (e)).
  `shared/collection/foil-option.ts`: `hasNonFoilVersion(printing, doc)` (COLL-140: a document entry with a price
  decides; else every kind but `alt-art`, `overnumbered`, `special-alt`, `signature`), `hasPromoVersion(printingId,
  promo)` (COLL-143: on the list; false without one; for the row and the scan screen), `markCopiesIn(places, selection,
  cardKey, ck, mark, readOnlyDeck?, held?)`, `typedCopies(text, max)`, `MARK_TEXT.foil` / `.promo`. The Collection page passes
  `doc` only while prices are shown (`PriceData.shown()`).
- **The stand-in list in the browser (v1.107; SPEC-021 PRICE-145, PRICE-146, SPEC-001 CARD-092):** `StandInData`
  (`core/prices/stand-in-data.ts`), one for the whole app. `want()`: reads `prices/standins` through
  `SyncService.readStandInDoc()` for a signed-in user only, whatever the price switch says: at most once per 24 hours per
  browser, 1 hour after a missing document, 5 minutes after a failed read (the cached list stays). `doc()`: the
  `StandInDoc | null` (`readStandInDoc`, null when missing or unusable; `enabled` false when off). `promo()`: the ids
  for `hasPromoVersion`, null unless the list is usable and on. Cache: `localStorage['riftPrices.standins']` =
  `{ readAt, doc, tried? }`, kept through sign-out as the price document's. Asked for when the catalog loads for a
  signed-in user (v1.109; section "Stand-in list", **Browser**). Tests replace the read with `STAND_IN_READER`.
- **Scan list (`shared/scan/scan-list.ts`, v1.112, H-1765):** `ScanLine.foil?: true`, `promo?: true`; a row is
  `(printingId, kind)` with key `rowKey(id, foil, promo = false)` = `id`, `id~f`, `id~p` or `id~fp` (`keyMark(key)` gives the
  kind back). `moveMark(list, key, 'foil' | 'promo') → list | 'full'` (one copy to the row that differs in that mark only,
  `markedKey(key, mark)`; refused at 99). Every row action takes a key. Kept list line `{ p, n, f?: 1, pr?: 1 }` (absent =
  not marked; older lists read as before). `listToImport` adds a marked line's copies to `marks[id].f`, `.p` or `.fp`.
  `ScannedRow` for the review has `foil?`, `promo?` and `word?: 'Foil' | 'Promo' | 'Promo foil'`, the marks its one chip doesn't say.
- **Deck figures:** `deckOwnership`, the pools, availability, tiles, Fill and every deck price ignore marks (OWN-173);
  a test proves `deckOwnership` never reads `marks`.

## Owned Cards Import commit and Undo (SPEC-003 IMP-049…052, IMP-072…075; H-158)
Not an endpoint. Writes go through the **tracked** `stores.collection` only.
- **Pure logic** (`web/src/app/shared/import/collection-commit.ts`): `resolveCollectionImport(parse, catalog)` →
  `ResolvedCollectionImport { cards, copies, cardCount, leftOut, notes, toPick, lines?, resolvedExact?, needsReview?, catalogVersion }`: names through the
  shared name lookup (IMP-025, see "Name lookup" below: exact `nameKey`, then the optional leading "a" / "the") and
  printing codes through `printingLookup(catalog)(setCode, collectorNumber)` (CARD-036 over the browser
  catalog: `found` with the first printing / `not-found` / `ambiguous` with `choices: { cardKey, printingId }[]`, each
  card's first printing for the code, by `cardKey`; IMP-067 exact-name guard, IMP-068 a/c, IMP-069, the guard and
  IMP-068 compare names exactly). **H-272:** a line that needs the user's pick goes to `toPick: PickLine[]` (`{ line,
  quantity, code: 'FUZZY_MATCH' | 'AMBIGUOUS_NAME' | 'PRINTING_NAME_MISMATCH' | 'AMBIGUOUS_PRINTING', message,
  suggestions: Suggestion[] (≤ 3), more }`) and is **not** in `cards` (IMP-027): a name several cards share under
  CARD-034 or by its comma prefix (IMP-029, "+N more" in `more`), a near-miss name (IMP-026 / IMP-028, from
  `shared/import/fuzzy-match.ts`: `similarity` = 1 − Damerau–Levenshtein (OSA) / longer `nameKey`, `fuzzySuggestions`,
  `sharedPrefixCards`), IMP-068 (b) (the code's card with its `printingId`, then the name's card) and an ambiguous code
  (IMP-067, a name that is exactly one of its cards settles it). `Suggestion { cardKey, displayName, similarity,
  confidence: 'high' | 'low', preselected, printingId | null }`. A name with no suggestion ≥ 0.60 is in `leftOut`
  (IMP-030). `applyPicks(resolved, picks: Map<index in toPick, cardKey>)` → a new `ResolvedCollectionImport` with the
  picked lines counted (on the suggestion's printing when it has one; a pick that is no suggestion of its line is
  ignored); `pickAllPreselected(toPick, picks)` (IMP-028 one action, keeps existing picks). Line texts: `PICK_TEXT`.
  The dialog passes `applyPicks(...)` as `prepared.resolved` to `commit`. `addToCollection(before, imp, at)`,
  `replaceCollection(imp, at)`, `replaceChanges` + `replaceConfirmText` (IMP-050, AC 19 form),
  `commitNotice(mode, imp, written)` (IMP-073), `changedSinceCommit`, `snapshotIsOurs`, `nextUpdatedAt(now, previous)`
  (monotonic), `UNDO_TEXT`.
- **Name lookup** (`web/src/app/core/cards/name-key.ts`, v1.29, H-343): `looseKey(name)` (CARD-034: `nameKey` with
  one leading `a ` / `the ` token removed; a bare article stays) and `nameLookup(cardKeys)` → `(name) =>
  NameLookupResult`: `{ status: 'found', cardKey, method: 'exact' | 'article' }` (an exact `nameKey` match always
  wins), `{ status: 'ambiguous', cardKeys }` (sorted) or `{ status: 'not-found' }`. Built once per catalog; the one
  lookup both imports use (IMP-025, DECK-040). Not used by catalog search (CARD-038) or the exact checks (CARD-032,
  LEGAL-B05).
- **Dialog seam** (`ImportCommitter<P = PreparedOk, C = CommitMode> { prepare(parse, text), commit(prepared, choice) }`,
  passed as `ImportDialogData.committer`): with it, Continue shows the review step and the dialog closes with `'committed'`
  only after `{ status: 'written' }`; `{ status: 'error', message }` stays in the dialog; `'cancelled'` (Replace
  confirmation cancelled) stays too. Without a committer the dialog closes with the `ParseResult` (no caller does
  this any more since H-253). v1.24: generic over the review shape `P` and the action's choice `C`; `prepare` also
  gets the text box as parsed (`text`, used by Deck Import for `importRemovedLines`; the collection ignores it).
  **v0.21 (H-960, SPEC-003 IMP-081):** `CommitHooks.askFill?: AskFill` = `(step: FillStep, note: FillNote) =>
  Promise<FillAnswer>` (`shared/import/fill-step.ts`): the committer calls it before anything is written when the
  `planImportFill` plan moves ≥ 1 copy; `FillAnswer` `'fill' | 'skip' | 'back' | 'cancel'`; `FillNote { changed?, error? }`
  re-shows the step after a plan change (IMP-081 (e)) or a failed write (IMP-081 (d)). Without the hook the commit
  writes no fill. Back on an Add returns `'cancelled'` (review step); on a Replace it reopens the Replace
  confirmation (`ImportConfirmData.initialChoice` keeps the removal counts). `fillStep(input, plan, mode)` →
  `{ mode, plan, groups[{ deckId, deckName, rows }], total }` or null; `FILL_TEXT`, `fillRowText`, `fillSentence(plan)`
  (IMP-073 deck sentence, " 3 copies went into 2 decks."), `sameFillPlan`. The accepted fill's moves are written with
  the import in the one `Copies.writeWithCollection` change (COPY-105): one job of the stores' queue, which first compares
  the stored collection, tags, folders, locks and decks with the ones the import was planned on and throws
  `ChangedMeanwhileError`, with nothing written, when they differ. The commit and its Undo then plan again, 3 times at most,
  before the usual error (IMP-049, IMP-075). `CommitPlaces` gains `fill` and `fillDecks`
  (`deckCopiesKey` per filled deck): when other places changed since the commit, Undo first takes the fill's copies
  out of each filled deck whose copies are unchanged (`planUndo`), then plans the removal (COPY-064 v0.4).
- **Service** (`web/src/app/core/import/collection-import.ts`, `CollectionImport`, root): implements
  `ImportCommitter`; `prepare` reads `CardData.loadApiCatalog()` (never the generated test catalog, H-233); `undo()`;
  `written: Subject<void>` (fires after a commit or Undo this tab wrote; Collection
  reloads in place, COLL-091). Notice: `MatSnackBar` `(message, 'Undo', { duration: COMMIT_NOTICE_MS = 10_000,
  politeness: 'polite' })`. Undo: Nothing to undo unless the stored snapshot's `updatedAt` equals the one this commit
  kept; COLL-058 confirmation when the stored record's `updatedAt` differs from the commit's; IMP-050a lock lines from
  `lockLosses` over `computeSharedPool` (v1.37: a lock-only Undo asks with "Unlock cards in your decks?" / "Unlock and
  continue"; Confirm then `DeckLocks.dropLosses(losses, { sync: false })`); a written commit or Undo calls
  `AppStores.majorAction()`; restore = `save({ ...snapshot, updatedAt: next }, { replace: true })`
  then `clearPrevious()`. Error strings: `COMMIT_TEXT`.

## "I own this deck" and Set checklist (SPEC-003 0.45 IMP-085, IMP-086; SPEC-005 0.54 OWN-174 to OWN-177; SPEC-014 0.11.0 SEARCH-075 to SEARCH-079, SEARCH-082; SPEC-015 0.15 COPY-067 (l); H-1104, H-1101; v1.116)
No endpoint, document or rules change. Both end in the import commit, its deck fill and its Undo; there is no second way
to write copies.
- **`CollectionImport.commitOwnDeck(deckId, shown: OwnDeckList) → Promise<OwnDeckOutcome>`:** one import Add that fills
  `deckId` only, with no fill step. The list is computed again from the state it writes over: when it differs from
  `shown`, or the deck can't take copies, nothing is written and the outcome says why.
- **Pure** (`shared/import/own-deck.ts`): `ownDeckList(input, places, deckId)`, `ownDeckRefusal`, `setOwnDeckCount`,
  `carryOwnDeckCounts`, `sameOwnDeckList`, `ownDeckTotals`, `preparedFromOwnDeck` (copies with no printing),
  `planOwnDeckFill` (every other deck counts as read-only for this one plan).
- **Screens:** `openOwnDeckDialog` (`shared/deck-detail/own-deck-dialog.ts`), opened by Deck detail;
  `SetChecklistDialog` (`shared/set-checklist/`), opened by Collection with `SetChecklistDialogData`; it commits through
  `CollectionImport.commit` with `askFill`.
- **Shared tile** `app-card-count-tile` (`shared/add-cards/`): presentational; the host keeps the number and its limits.
  `app-count-badge` gains `plus` (a + at 0; off by default).
- **Stored view state:** `checklistSet?: string`, the set shown last; `StoredViewState` stays **schemaVersion 2**.

## Deck Import save (SPEC-006 DECK-001…098; H-253)
Not an endpoint. "Import deck" on `/decks` reuses the H-158 dialog seam (folds in H-273): `ImportDialogData.deckCommitter`
is an `ImportCommitter<PreparedDeck, DeckSaveRequest>`. Writes go through the **tracked** `stores.decks.create()` only
(one new `decks/{id}` document per Save, stamped for sync, SYNC-031); nothing else is written (DECK-002), and Continue
writes nothing (DECK-003).
- **Pure logic** (`web/src/app/shared/import/deck-import.ts`): `prepareDeckImport(parse, sourceLines(text), catalog)` →
  `PreparedDeck { lines: DeckImportLine[], sourceFormat, catalogVersion, sections, legends, champions, catalog }`
  (names through the shared name lookup, exact then leading "a" / "the" (DECK-040, CARD-034), and printing codes
  through `printingLookup`, as the collection commit; a line that can't resolve carries `attention: { code:
  'UNKNOWN_CARD' | 'AMBIGUOUS_NAME' | 'UNKNOWN_PRINTING' | 'PRINTING_NAME_MISMATCH' | 'AMBIGUOUS_PRINTING', message }`
  and, for a code/name mismatch, two `choices`; for `AMBIGUOUS_NAME` (several cards share the loose key, message
  `"<name>" matches more than one card. Pick one.`) the cards it matches as `choices`, by `cardKey`, none picked).
  `reviewDeck(prepared, state: DeckReviewState, today)` → `DeckReview { attention, lines: ReviewLine[], slots,
  questions: ZoneQuestion[], issues, notes, byZone, defaultName, name, nameError, sourceError, blockers, canSave, draft }`.
  `DeckReviewState` = the user's choices: `removed`, `picks`, `zones` (PICK_ZONE answers, "Move to", changed inferred
  zones), `legend` / `champion` (`cardKey` or `'empty'` = Leave empty), `typedName` (null = follow the Legend,
  DECK-070), `sourceText`, `sourceUrl`. `draft` is the `UserDeck` without `id`, `createdAt`, `updatedAt`:
  `schemaVersion: 1`, `format: 'standard'`, `source: { kind: 'user', text, url }`, `sourceFormat` (`riot-text` /
  `plain-text` / `csv`), `notes: ''`, `catalogVersion`, `importRemovedLines` only when non-empty (removed lines,
  rejected tokens, Legend lines not picked), zones merged by `cardKey` per zone. Helpers: `deckSource()`
  (DECK-071), `displayDate()` (`MMM D, YYYY`), `expectedZone()`, `isChampionUnit()`; strings `DECK_REVIEW_TEXT`.
  Zone rules in code: DECK-020…026 and DECK-030…038 as specified. 2+ Legends (`Legend:` or unsectioned): the
  user picks one (PICK_LEGEND) and the others are left out into `importRemovedLines` (Legends are never Main Deck
  cards). 2+ cards under `Champion:` (e.g. a precon's Champion Unit Options): the user picks one (PICK_CHAMPION);
  one copy of the pick goes to `champion` and every other copy (unpicked cards, extra copies of the pick) goes to
  `main` with `zoneMethod: 'user'` and the line reason `DECK_REVIEW_TEXT.championNotPicked` /
  `.championExtraToMain` (DECK-034 "copies not picked stay in `main`", as for unsectioned lists); "Leave empty"
  puts them all in `main`. Save still waits for every answer (DECK-038). **`draft.champion.qty` is always 1**
  (DECK-027, H-410): when one card's lines in `champion` (from `Champion:`, or placed there by the user) add up to more
  than one copy (`Champion: 2 X`, or X on two lines under `Champion:`), 1 copy is the Chosen Champion and the rest
  are added to `main` (merged by `cardKey`); each such line has `zone: 'main'`, keeps its `zoneMethod` (`section` /
  `user`) and gets the reason `championExtraToMain`; nothing goes to `importRemovedLines`. A champion entry under
  `Champion:` plus another under `Main Deck:` (DECK-025) is kept as written. **DECK-104 (H-500):** while any line
  with `section: 'legend'` is in `attention`, `questions` holds no `PICK_LEGEND`, the Legend lines that resolved wait
  with it (no zone, no `PICK_ZONE`), `draft.legend` is null and the name is the fallback; Save is blocked by
  `blockers.unresolvedLines`. **H-452 additions:** `ReviewLine.movedToMain`
  (copies of the line that were in the Chosen Champion zone and went to `main`, else 0); `DeckReview.notes` items are
  `ReviewNote { id, line, message, removable }` (`removable` = the code's card was used over the typed name: IMP-068 (c),
  or the user picked the code's card on a `PRINTING_NAME_MISMATCH` line); `DeckReview.removedLines` (`{ line, name }[]`
  in `importRemovedLines` order; name = the card's name, or the line's text when unresolved); `DeckImportLine.code`
  (the printing code as written, or null) and `noteKind` (`'codeUsed' | 'nameUsed' | null`);
  `DECK_REVIEW_TEXT.championExtraToMain` is a function of the extra copies (`(n: number) => string`).
  **Back keeps answers (H-480, DECK-100…102):** `lineIdentities(prepared)` → one identity per `DeckImportLine.id`
  (DECK-101: trimmed `raw`, section context = the line's `section` zone or none, occurrence number among lines with
  the same text and context; position is not part of it). `carryReviewAnswers(prev, state, next, today)` →
  `DeckReviewState` for the next review: `removed` and `zones` entries of unchanged lines (a zone answer only when the
  line resolves without a pick), and the `legend` / `champion` answer only when `next` asks that question again with
  the same lines (mapped by identity) and the same candidate `cardKey`s; `picks`, `typedName`, `sourceText`,
  `sourceUrl` start empty. The dialog holds the review left with Back in memory only and passes the result to
  `app-deck-review` as the `initialState` input; `DeckReview.answers()` returns the current state.
- **Parser additions** (`parse-card-list.ts`): `sourceLines(text)` (the parser's line split), `sectionLabelOf(raw)`;
  section labels accept `*` bold marks (`**Legend:**`, `**Legend**:`, SPEC-003 IMP-016 v0.14).
- **Service** (`web/src/app/core/import/deck-import.ts`, `DeckImport`, root): `prepare` loads the catalog
  (`CardData.loadCatalog()`; error → `DECK_SAVE_TEXT.catalogError`, retried on the next Continue); `commit(prepared,
  { draft })` refuses while the SYNC-009 gate is closed (DECK-097), creates `{ ...draft, id: NEW_DECK_ID(),
  createdAt: now, updatedAt: now }` (the store stamps the monotonic `updatedAt`), reads it back, emits
  `saved: Subject<UserDeck>` and opens the snack bar `Deck saved.` / `View deck` (`noticeOptions('success')`: 6 s,
  polite; the action navigates to `/decks/<id>`). Errors (`DeckStoreError` codes) → `{ status: 'error', message }`:
  `DECK_LIMIT` → `DECK_SAVE_TEXT.limit`, `DECK_TOO_LARGE` → `.tooLarge`, `STORAGE_FULL` → `.storageFull`, other →
  `.failed`; `ReadOnlyAreaError` → its message. `NEW_DECK_ID` is an `InjectionToken<() => string>`
  (`crypto.randomUUID()`), replaceable in tests.
- **Decks page:** passes `deckCommitter: inject(DeckImport)`; `DeckImport.saved` re-reads the count in place (the
  list itself is H-060). `ImportPending` is removed (no import closes with a bare `ParseResult` any more).
- **Legality in the review (DECK-050…056, H-344):** `DeckImport.prepare` also loads `CardData.loadLegalityData()`
  (null on failure) into `PreparedDeck.legalityData`; `reviewDeck` sets `DeckReview.legality: ReviewLegality | null`
  from `reviewLegality(data, catalog, draft, unresolvedLines, today)` = SPEC-002 on `toDeckInput(draft)`
  (`standard`, `global`, `asOf = localIsoDate(today)`), re-run on every review change. `ReviewLegality { verdict,
  label, failed: string[], notChecked: string[], banned: { text, zone, waveName, upcoming }[], unresolved: string |
  null, result: LegalityResult | null }`; `null` while the draft has no card. Never in the draft (DECK-055). No data →
  `incomplete`, "Not fully checked", `notChecked = [RULE_CHECK_TEXT.noBans]`. The review shows it as a "Rule check"
  block (OWN-117 words, `RULE_CHECK_WORDS`).
- **Not built:** fuzzy suggestions in Deck Import
  (DECK-043, IMP-026…030; the Owned Cards Import has them since H-272), the optional leading article (CARD-034), deck codes (DECK-012, DECK-039, H-047).

## Decks list and shared lock pieces (SPEC-005 OWN-002…008, OWN-084, OWN-100…105; SPEC-008 SHARE-020…029, SHARE-050…063; H-060)
Not an endpoint. `/decks` lists every deck (no pagination, OWN-084) in a 3 / 2 / 1 column grid
(`minmax(min(var(--deck-tile-min, 22rem), 100%), 1fr)`). The lock pieces live in `web/src/app/shared/deck/` so the
Deck detail header (H-254) uses the same ones. Writes: only `stores.locks` (through `DeckLocks`).
- **Pure list logic** (`shared/deck/deck-list.ts`): `buildDeckList({ decks, locks, collection, catalog, banData,
  today, format, legality? })` → `DeckListModel { entries: { deck, view, summary }[], pool, collectionUnreadable,
  catalogMissing, locksUnreadable, banUnknown }`: one `computeSharedPool` when collection and catalog are both
  readable, else `CollectionOwnership { status: 'unavailable', locks }` with the **stored** locks (`null` = lock store
  unreadable). `DeckListQuery { text, own, lock, legality, source, sort }`, `DEFAULT_DECK_QUERY`,
  `parseDeckQuery(params)` → `{ query, ignored }` (unknown values ignored and counted, OWN-105 (e)),
  `deckQueryParams(q)` (defaults left out; keys `q`, `own`, `lock`, `legality`, `source`, `sort`),
  `queryDecks(entries, q)` (OWN-005 default order, ties `createdAt` desc then `id`; `name` = `Intl.Collator('en',
  base, numeric)`; `added` = `createdAt` desc; search = accent-folded substring of the name),
  `ownershipCounts` (faceted: every filter but ownership), `hiddenLockedCount`, `deckCountLine(shown, total,
  filtered)` ("3 decks" / "Showing 1 of 3 decks"), `activeFilters`, `clearFilters` (keeps the search),
  `menuFilterCount`, option lists `DECK_SORTS`, `OWN_OPTIONS`, `LOCK_OPTIONS`, `SOURCE_OPTIONS`,
  `legalityOptions(formatName)`.
- **Pure lock logic** (`shared/deck/deck-locks.ts`): `deckLockCheck({ pool, deck, readOnly, lock, locksUnreadable })`
  wraps `canLock` (`isLocked` = `view.lock` unless the store is unreadable; `ownership-unavailable` becomes
  `locks-unreadable` when it is); `nameLockCheck({ pool, deck, cardKey, readOnly, nameLocked, locksUnreadable })` the
  same for one name; `readLocks(store)` → `NameLock[]` (`[]` when none) or `null` (unreadable, never overwritten);
  record edits `withDeckLocked(stored, deck, now)`, `withDeckUnlocked`, `withNameLocked`, `withNameUnlocked`,
  `withoutLosses`, `saveLocks(store, change)`; `lockRemovalLines(losses)`, `LOCK_REMOVAL_TEXT`,
  `noLongerFullyLockedNotice`, `cantLockDeckNotice(n)`, `cantLockNameNotice(n)` (H-670); `otherDecksLine(view)`
  (SHARE-021, at most 3 names then "and r more"); texts `LOCK_TEXT`, `lockInTitle`, `lockedInNotice`,
  `unlockedNotice`.
- **Service** `DeckLocks` (`shared/deck/deck-locks.service.ts`, root): `load(): Promise<NameLock[] | null>`,
  `lockDeck(deck)`, `unlockDeck(deckId, { sync? })`, `lockName(deckId, cardKey)`, `unlockName(deckId, cardKey)`,
  `dropLosses(losses, { sync? })` (reject on a failed or refused save, nothing changed), `changed: Subject<void>`
  after each save this tab wrote; each change then calls `AppStores.majorAction()` unless `sync: false`. Uses
  `AppStores.stores.locks`.
- **Components** (standalone; all text from the helpers above):

| Selector | Inputs | Outputs | Needs |
|---|---|---|---|
| `app-deck-tile` | `summary: DeckTileSummary` (required), `eager: boolean` | none | Router. One link to `/decks/<id>` (whole tile), Legend art with the completion fill or the deck mark, "51%" + hidden "51 percent of copies available / locked in", status chip (ownership group only) and next to it `app-lock-badge` with `label` = `lockBadge`, `showDate` false (v1.27; a locked complete deck has no chip, only "Locked"; a short one has its group chip and "Locked · n cards short"; "Locked" while ownership is unavailable), source, pilot, legality, ban flags, Updated date, "Read-only" tag |
| `app-deck-status-chip` | `filter: OwnershipFilter` (required), `lockBadge: string \| null` | none | `lockBadge` wins (warning style when it says "short"); `unavailable` or `locked` without a badge shows nothing. Unchanged in v1.27; the deck tile no longer passes `lockBadge` |
| `app-lock-badge` | `lock: DeckLockState \| null` (optional since v1.27, default `null`), `label: string \| null` (required, = `summary.lockBadge`), `showDate` (default true) | none | "Locked · Locked in on <MMM D, YYYY>" (date left out when `lockedAt` doesn't parse or `lock` is null). Renders when `label` is set unless `lock.locked` is false (v1.27; before, it also needed `lock`). Size through `--lock-badge-font-size` (default `--font-size-sm`) and `--lock-badge-icon-size` (default 16px) |
| `app-lock-actions` | `deck: UserDeck` (required), `view: DeckOwnershipView` (required), `pool: SharedPool \| null`, `readOnly: boolean`, `locksUnreadable: boolean` | `changed: void` | `DeckLocks`, `MatDialog`, `MatSnackBar`. Lock in (`aria-disabled` + reason line as `aria-describedby`, SHARE-020) → `LockInDialog` confirmation (SHARE-021) → "Locking in…" → snack "<name> is locked in."; Unlock at once (SHARE-023); failure snack "Couldn't save the lock. Try again." (SHARE-063). The host re-reads on `DeckLocks.changed` and passes the new `view` |
| `app-lock-removal-notice` (v1.37, replaces `app-shortfall-warning`) | `losses: readonly LockLoss[]` (required) | none | SHARE-088 block inside a confirmation: intro "Some of the cards you are removing are locked in your decks. Going on unlocks them:" then `lockRemovalLines(losses)`; nothing without losses; no `role="alert"` |
| `app-name-lock-action` (v1.37) | `card: OwnershipCard` (required), `context: NameLockContext { deck, pool, readOnly, locksUnreadable }` (required) | none | `DeckLocks`, `MatSnackBar`. "Lock these copies" / "Unlock these copies" (SHARE-094 (a)), reason line as `aria-describedby`; a not-full name answers with "Can't lock. Missing n copies." (H-670); the last name → "<deck> is locked in."; unlocking a name of a locked deck → "<deck> is no longer fully locked." |

- `CardArt` gains `animateChange` (fill transition `var(--dur-fill, 180ms)`, OWN-035). Global tokens
  `--deck-tile-min: 22rem`, `--dur-fill: 180ms`.
- `ImportConfirmData.losses: readonly LockLoss[]` (v1.37; was `shortfalls`) renders `app-lock-removal-notice`; an
  empty `text` renders no paragraph.
- **Not built:** legality verdicts (the SPEC-002 engine exists since H-194, but the list does not pass `legality`
  yet: every deck reads "Not fully checked" and the Legality filter only matches that); the format name in filter
  labels is the constant "Standard".

## Deck detail (SPEC-005 OWN-010…119, SPEC-006 DECK-081…085, SPEC-008 SHARE-024/025; H-254)
Not an endpoint. `/decks/:id` reads and writes through the **tracked** stores only; no new stored shape.
- **Pure logic** (`web/src/app/shared/deck-detail/detail-view.ts`): `headerSummary(view)` → `{ copies, percent, cards }`
  (`percent` is `view.summary.completionPercent` as it is, `null` → no percentage at all; locked decks read
  "… copies locked in"); `sectionCounts`, `navLabel` (Legend and Champion show no count); `cardId(card)` =
  `` `${zone}:${cardKey}` ``, `deckCards`, `firstCardId` (OWN-111 (b)), `findCard`, `neighbourId`; card text
  `labelParts`, `banText`, `cardAccessibleName`, `allocationLine`, `breakdownLines`, `printingRowText/Label`,
  `otherUseText`, `cardFacts`, `fullArtUrl`; missing list `missingGroups`, `missingCopies`, `mergedMissingText`
  ("Copy as one list": one line per card, sections merged, Riot order); `exportDeckText(deck, catalog)` /
  `exportFileName` (DECK-085); `duplicateDeck(deck, id, now)` (DECK-084: `<name> (copy)` within 80 characters,
  the name is shortened to keep the suffix, `duplicatedFrom`, never locked); `applyRename(deck, form, sourceOf)` →
  `{ status: 'ok', deck, changed: { name, other } } | { status: 'invalid', errors }` (OWN-118: name, description,
  and for user decks source text and URL via `deckSource()`; tournament sources never change; lock untouched);
  `isReadOnlyDeck`, `newerDeckRecord(raw, id)` (OWN-064: a record with a newer `schemaVersion` the store refuses
  is shown read-only); `DECK_VIEW_KEY = 'deck-view'` + `parseViewMode` (OWN-114, a device
  setting outside `rift.*`, so not synced and not cleared on sign-out). Copy strings in `DETAIL_TEXT`,
  `RENAME_TEXT`, `RULE_CHECK_TEXT`.
- **Page** (`web/src/app/pages/deck-detail/deck-detail.ts`, `DeckDetail`): reads deck, all decks, locks
  (unreadable → `locksIgnored`), collection + tags (unreadable → ownership unavailable, OWN-062), printing codes,
  catalog (`CardData.loadCatalog`, error → banner + stored names, OWN-063) and the SPEC-002 data (`CardData.loadLegalityData`, H-720; null or
  error → one page notice, OWN-015); `computeSharedPool` over every deck, then `computeDeckOwnership` and
  `summarizeDeck`. Re-reads on `storage` events for `rift.*` keys (not view state), `DeckImport.saved`,
  `CollectionImport.written`, and on focus/visibility when the date changed (OWN-119 (d)). Injection tokens
  `RAW_DECK_RECORD: (id) => string | null` (raw read for the read-only path) and `DEVICE_STORAGE` (view mode),
  replaceable in tests.
- **Writes:** Rename → `stores.decks.update(deck, basedOnUpdatedAt)` (`'conflict'` → `DETAIL_TEXT.saveConflict`, the
  dialog stays open); Duplicate → `stores.decks.create(copy)`, snack "Deck duplicated." / Open; Delete →
  `stores.decks.delete(id)` (v1.37: the deck's name locks stay stored and leave with the deck tombstone after the Undo
  window; an Undo keeps them, SYNC-035 / AC 87), navigate to `/decks`, snack "Deck
  deleted." / Undo for 10 s; Undo → `stores.decks.create(removed)` (unlocked, SHARE-024) then
  `DeckImport.saved.next(removed)` so an open list re-reads. Read-only decks: Rename, Duplicate and Delete disabled.
- **Lock pieces (H-060):** the header uses `app-lock-badge [lock]="view.lock" [label]="tile.lockBadge"` and
  `app-lock-actions [deck] [view] [pool] [readOnly] [locksUnreadable]` (its own reason line, confirmation and
  SHARE-029 snack bars). `Loaded` carries `pool` (the `SharedPool`, null while ownership is unavailable) and
  `locksUnreadable`. The page re-reads on `DeckLocks.changed` and on the component's `(changed)` (coalesced), so
  a lock written in this tab updates the badge, copies line and tiles without a storage event. Delete removes the
  deck's name locks through `DeckLocks.unlockDeck` (only when one is stored; an unreadable lock store is never
  overwritten). v1.37: no "cards short" state anywhere; the card content gets `[lockContext]` (`NameLockContext`)
  for `app-name-lock-action`, and the card dialog data has `lockContext()`. Duplicate calls `AppStores.majorAction()`.
  v1.38 (H-668…H-670): the title row is name (two-line clamp, expandable) + `app-lock-actions variant="icon"` + More;
  no header actions row; Copy missing list is in `app-deck-missing` (`copyPlacement="heading"` in the desktop panel).
- **Legality (H-720):** the page reads `CardData.loadLegalityData()` and runs `deckFormats(data, catalog, deck,
  deck.format, today)` (`format-legality.ts`): the main format's `LegalityResult` feeds `summarizeDeck` (label and
  verdict), the other format is a chip (OWN-149), Rule check opens `main.ruleCheck` or a failing chip's (OWN-151).
  Ban data is `data.bans` (null = the OWN-015 notice).

## Deck editor and New deck (SPEC-006 DECK-080, DECK-110…128; SPEC-005 OWN-122…125; H-711)
Not an endpoint. `/decks/:id/edit` and `/decks/new` read and write through the **tracked** stores only.
- **Guided New deck (H-1829, SPEC-006 P2):** the same two routes take `?step=legend|champion|main|battlefields|sideboard|review`
  (the guide's step; an unknown one, or one that needs a Legend, gives the default step) and `?editor=full` (the full
  editor). `DeckEditor` owns the one draft and shows `app-guide` (`shared/deck-editor/guide-view.ts`) through the
  `GuideHost` interface, or the full editor. Pure rules: `shared/deck-editor/guided-deck.ts` (`guideRules(data, catalog,
  asOf)` runs the SPEC-002 evaluator once over all cards; `fitsZone`, `addBlock`, `guideAdd`, `guideAllows`,
  `opensInGuide`, `firstUnfinishedStep`, `setLegend`, `setChampion`, `runeUp`, `runeDown`, `missingInDeck`).
  `core/legality/rules.ts` now exports `fits` and `isChampionUnit` for it.
- **Kept draft of a new deck (DECK-166, SYNC-091):** session storage `rift.new-deck.<uid>` =
  `{ v: 1, name: string | null, zones: { legend, champion, main, battlefields, runes, sideboard: [cardKey, qty][] } }`
  (`shared/deck-editor/kept-draft.ts`). Never synced. A value that isn't exactly this, or has a card the card data
  doesn't know, is ignored whole. Removed on Save, Discard, Start over, sign-out and device clear.
- **Shared parts with an option for the guide:** `EditorCardData.block` (Card details), `app-card-search [tools]` (the guide's
  tools row, SEARCH-074) and `sort` in the Filters sheet's data and result (its Sort section, title "Filter and sort") are
  optional; without them each part is as before.
- **Stored shape (v1.44):** `UserDeck` gains optional **`cardsEditedAt?: IsoDateTime`** (DECK-122; the last Save with a
  card change; absent = never edited; `schemaVersion` stays 1). `FormatId` is now `'standard' | '2v2'` (DECK-075 /
  DECK-118; `FORMAT_IDS` both); `sourceFormat: 'manual'` = built with New deck (DECK-124, already in
  `DECK_SOURCE_FORMATS`). Sync: `DeckDocLive.cardsEditedAt?: Ms` (ISO ↔ ms in `deckToDoc` / `deckFromDoc`, a
  Firestore `Timestamp` in the adapter, SYNC-018 (a)); the pull check (`validDeck`) accepts it when it is a time.
  Firestore rules (`firestore.rules`, `validLiveDeck`): optional key `cardsEditedAt` (must be a `timestamp`),
  `format in ['standard', '2v2']`, `'manual'` source format; `firestore.indexes.json` exempts `decks.cardsEditedAt`
  (SYNC-115). `history` and `forkedFrom`: see "Deck version history and fork" (H-712). Not yet: `copies`,
  `copiesUpdatedAt` (H-721/H-722).
- **Pure logic** (`web/src/app/shared/deck-editor/editor-draft.ts`, no Angular): `defaultZone(card)` (DECK-113; token →
  null), `allowedZones(card | null)` (DECK-114; null or `unknown` → every zone), `canBeChosenChampion`,
  `addCard(deck, card) → { deck, zone, replacedLegend }` (DECK-112: +1 merged in place or appended at the end, 999 cap
  per entry, no copy cap; a new Legend replaces the old one, which leaves the deck), `addToZone`, `setQty` (below 1
  removes), `removeEntry`, `moveCard(deck, from, cardKey, to, count | 'all')` (DECK-115/116: into Chosen Champion one
  copy, the old champion goes to Main Deck merged), `isCardChange(stored, draft)` (DECK-121: (zone, cardKey, qty)
  multisets, order ignored), `hasChanges(stored | null, draft)` (card or format change; New deck: any card),
  `newDraft(catalogVersion)` (DECK-124), `newDeckName(legend, typed)` ("New deck" → Legend name → typed, 80 max),
  `savedRecord(stored | null, draft, { id, now, catalogVersion, name })` (DECK-119: keeps name, notes, source,
  sourceFormat, createdAt and every other stored field; takes zones and format; `cardsEditedAt = now` only for a card
  change; New deck gets id / createdAt / updatedAt, no `cardsEditedAt`), `ownershipText(N, M, F)` (DECK-125),
  `freeCopies(pool, deckId, cardKey, ownedForDecks)` (COPY-077, H-722: with SPEC-015 places F = held + free; before the
  migration SPEC-008 `availability().available`, or all owned-for-decks copies when no deck uses the card), `addLabel`, `DECK_FORMATS`, `EDITOR_TEXT`.
  `editor-legality.ts`: `editorLegality(data, catalog, draft, format, asOf)` → `{ verdict, label, problems[{ text,
  cardKey, zone }], notChecked }` (SPEC-002 with region `global`; a format without a supported `FormatDef` is "Not
  fully checked"; 2v2 is evaluated since H-720), `otherFormatChips(...)` (H-720: the shared `DeckFormatChip` of
  `format-legality.ts`, "2v2: legal | not legal | not checked", a failing chip carries its `ruleCheck`), `verdictLine`.
  H-720: zone headings and the phone tray show targets from `deckRulesOf(data, draft.format)` / `zoneTarget` (Main
  Deck counts the Chosen Champion).
  `isEditedTournamentCopy(deck)` (core/decks) feeds `DeckTileSummary.edited?` (OWN-124).
- **Page** (`pages/deck-editor/`, `DeckEditorPage` gate wrapper → `DeckEditor`): the draft is a signal, never stored
  (DECK-111); legality re-runs `EDITOR_DEBOUNCE_MS` (150, a token) after the last change; the search is the SPEC-014
  deck-editor host (`catalogItems(catalog, 'deck-editor')`, Owned and Ban groups, sorts Name / Set & number), query
  state owned by the page (kept while the phone sheet closes). Route guard `canDeactivate` → `canLeave()` (DECK-120
  dialog), `beforeunload` while changed. Locked (SPEC-008 derived deck lock, `storedLockState`) or read-only decks
  never open: `/edit` goes to Deck detail (`replaceUrl`), locked with "Can't edit cards. This deck is locked."
- **Writes:** Save → existing: re-read locks and the deck (locked → refused, draft kept), `stores.decks.update(record,
  stored.updatedAt)`; `'conflict'` → "This deck changed in another tab. Overwrite or reload?" (Overwrite = update over
  the latest record; Reload = reopen on the stored deck). New: `stores.decks.create(record)` (`NEW_DECK_ID`). After a
  write: `AppStores.majorAction()` (SYNC-126), navigate to `/decks/<id>` (`replaceUrl`), snack "Deck saved.". Errors
  (`DECK_LIMIT`, `DECK_TOO_LARGE`, `STORAGE_FULL`) keep the editor and the draft. Save with no change writes nothing.
- **Not here:** SPEC-015 copy auto-fill and the COPY-035 notice (H-722), deck stats (H-730; an empty slot under the
  legality block), the 2v2 rules and ban list (H-720). Since H-712 `savedRecord` also records versions (next section).

## Deck stats (SPEC-005 OWN-129…139, SPEC-006 DECK-145; H-730)
Pinned to SPEC-005 0.27: on Deck detail the stats are a compact header card with an Expand dialog (OWN-129; RJ 2026-12-01, H-760), not an always-open section. The data below is unchanged.
Browser only, nothing stored or synced (OWN-138 (d)). `web/src/app/core/decks/deck-stats.ts`:
- `computeDeckStats(zones: { legend, champion, main }, catalog: Record<CardKey, PlayableCard>): DeckStats`, pure; the shapes are the SPEC-005 data contract (`DeckStats`, `EnergyBar`, `StatsSegment`, `DomainSegmentKind`). Counted set = Champion + Main by `qty`; cards not in the catalog go to `notInCatalog`; energy reads `stats.energy` (whole, ≥ 0; `unverified`, OWN-139), might `stats.might`, domains `domains`. `averageMight` is half up to one decimal, null when N = 0 or no counted card has a might. With no known Legend the non-deck sets are kind `outside` with `outsideDeck: false`.
- Text helpers (`barHeading`, `segmentLine`, `deckDomainsLine`, `statsSummary`, `STATS_TEXT`) hold the OWN-133 / OWN-137 strings.
- View: `app-deck-stats` (`web/src/app/shared/deck-stats/`), inputs `stats: DeckStats | null` (null = card data not loaded) and `disclosure` (editor only). Deck detail passes the stored deck; the editor passes the ~150 ms-behind draft (`checkedDraft`, as DECK-117). Fixture values: `core/decks/deck-stats-fixtures.ts` (SPEC-005 AC 54's deck).

## Deck version history and fork (SPEC-006 DECK-130…144; SPEC-005 OWN-127, OWN-128; SPEC-010 SYNC-018; H-712)
Not an endpoint. `/decks/:id/history` reads and writes through the **tracked** stores only.
- **Stored shape (v1.45; `schemaVersion` stays 1):** `UserDeck` gains optional **`history?: DeckHistory`** and
  **`forkedFrom?: { deckId: string; version: number }`** (`web/src/app/shared/storage/records.ts`).
  `DeckHistory = { current: DeckVersionMeta; older: { meta: DeckVersionMeta; toNext: DeckDeltaEntry[] }[] }`: the
  deck's own zones are the current version in full; `older` is newest first, at most **14** (window of 15, DECK-137);
  `older[i].toNext` is the reverse delta from version `older[i].meta.n` to the next one.
  `DeckDeltaEntry = { cardKey, zone, oldQty, newQty, name }` (0 = absent; one per (zone, cardKey) that differs; never
  equal qtys). `DeckVersionMeta = { n, savedAt: IsoDateTime, kind, restoredFrom?, fromName? }`, `kind` one of
  `imported | added | created | duplicated | forked | baseline | edit | restore`. **As built:** `fromName` is also set
  on `duplicated` (the original's name, for "Duplicated from <name>"; the spec names it only for `forked`); the
  `forked` label's version number is read from the deck's `forkedFrom.version`; `added` reads the event name from the
  deck's `TournamentDeckSource.eventName`.
- **Example** (an imported deck after one card Save):
  ```json
  { "current": { "n": 2, "savedAt": "2026-11-29T10:01:00.000Z", "kind": "edit" },
    "older": [ { "meta": { "n": 1, "savedAt": "2026-11-29T10:00:00.000Z", "kind": "imported" },
                 "toNext": [ { "cardKey": "ion arc", "zone": "main", "oldQty": 0, "newQty": 2, "name": "Ion Arc" } ] } ] }
  ```
- **Who records what:** Import deck save → version 1 `imported` (`DeckImport.commit`); New deck → `created`;
  Duplicate → its own version 1 `duplicated` (the original's history and `forkedFrom` are not copied); fork →
  `forked`; an editor Save with a **card change** → `edit` on top (`savedRecord`); a format-only change, a rename or a
  description change records nothing (DECK-134). A deck with no `history` (saved before H-712) is treated as one
  version 1 `baseline` with `savedAt = updatedAt` (*builder's choice*), stored at its first card Save, which is
  version 2. "Add to your decks" (`added`) has no code path yet (Tournaments has no Add); `initialHistory('added', …)`
  is ready for it.
- **Sync (SYNC-018):** `history` and `forkedFrom` ride in the deck document **as they are** (`deckToDoc` /
  `deckFromDoc`; `savedAt` stays an ISO string, not a Firestore `Timestamp`: the rules don't check it). Pull check
  (`validDeck` → `validHistory`, `validForkedFrom` in `shared/deck-history/history-shape.ts`, SYNC-047): `current` and
  every `older` meta valid (n ≥ 1, known kind, `fromName` ≤ 80, `restoredFrom` ≥ 1), ≤ 14 older, every delta entry
  valid (zone known, qty 0…999, old ≠ new); `forkedFrom` `{ deckId ≤ 36, version int ≥ 1 }`. A Save, a Restore and a
  fork are each **one** deck write.
- **Rules** (`firestore.rules`, `validLiveDeck`): optional keys `forkedFrom` (exactly `deckId` string ≤ 36 and
  `version` int ≥ 1) and `history` (exactly `current` and `older`; `older` a list ≤ 14; `current.kind` one of the eight;
  `current.fromName`, when present, a string ≤ 80). The `older` entries and deltas are not checked by the rules
  (lists can't be looped). `firestore.indexes.json` exempts `decks.history` and `decks.forkedFrom` (SYNC-115). Rules
  tests: `web/rules-tests/firestore.rules.test.ts` (H-712 block), `indexes.test.ts`.
- **Size (DECK-137 (c), measured):** the worst case (150 entries, 14 deltas of 300 entries each, 47-character names)
  is **506,395 bytes** as JSON (spec estimate ≈ 441 KB), under the 1 MiB document limit and SYNC-123's 700 KB level
  (`deck-history.spec.ts`). Firestore's own size count differs slightly from JSON (field names + 1 byte each).
- **Pure logic** (`web/src/app/shared/deck-history/deck-history.ts`, no Angular): `deltaBetween(older, newer)` (zone
  order, then stored order, then entries only the older had), `withNewVersion(stored, nextZones, { savedAt, kind,
  restoredFrom? })` (drops past 15), `effectiveHistory(deck)`, `keptVersions`, `versionMeta`,
  `versionZones(deck, n) → zones | null` (applies newer deltas backwards; checks each entry's `newQty` against the
  cards first and returns null on a mismatch = **damaged**; a re-added entry goes to the end of its zone),
  `changeLines(delta)` ("Added 2 Ion Arc to Main Deck", "Removed Gust from Sideboard", "Lightning Rush: 2 → 3 in Main
  Deck", "Moved 1 Gust from Main Deck to Sideboard" for the same amount down in one zone and up in another),
  `versionLabel`, `listVersions(deck) → VersionRow[]` (newest first; `lines` = the forward delta from the version
  before; `oldestKept` only when the oldest kept n > 1), `shownLines` (3 + "and n more"),
  `restoredRecord(stored, n, { now, catalogVersion? }) → UserDeck | 'same' | null` (zones of n, `updatedAt` and
  `cardsEditedAt` = now, a `restore` version on top; `'same'` = the cards already match: nothing is written, the
  notice still shows, *builder's choice*), `forkName(name, n)` (suffix kept whole, the name part shortened with "…"),
  `forkedDeck(original, n, { id, now }) → UserDeck | null` (DECK-142: format, notes, source, sourceFormat,
  catalogVersion copied; not `importRemovedLines`, `duplicatedFrom`, locks; `cardsEditedAt = now` only for a
  tournament source whose forked version's kind is not `added` / `baseline`), `addedCopiesOf(decks, decklistId)`
  (DECK-064 lookup that skips forks and counts Duplicates; for the Tournaments build), `HISTORY_TEXT`.
- **Page** (`pages/deck-history/`, `DeckHistoryPage` gate wrapper → `DeckHistory`): entry Deck detail ⋮ → **Version
  history** (a menu link, on every deck, read-only included). Desktop ≥ 64rem: list + a sticky 24rem panel with the
  opened version (default the current one); below: View opens `VersionDialog` (`shared/deck-history/version-dialog.ts`,
  H-698 sheet on phones, a dialog on tablets) which closes with `'restore' | 'fork'`. Restore: read-only →
  `disabled` + `disabledInteractive` (`aria-disabled`) with the OWN-119 (c) reason; locked (SPEC-008 derived lock,
  `storedLockState`) → "Can't restore. This deck is locked.", no dialog; else `confirmRestore` (Cancel first; opened
  with `closeOnNavigation: false` so the sheet's history clean-up does not close it) → re-read the deck and locks,
  "changed in another tab" question when `updatedAt` moved, `stores.decks.update(record, latest.updatedAt)`,
  `majorAction()`, "Restored version n.". Fork: no confirmation, never blocked by a lock, read-only included (the
  original is only read), `stores.decks.create`, `majorAction()`, "New deck created from version n." with **Open**;
  the page stays. Errors: `DECK_LIMIT` / `DECK_TOO_LARGE` / `STORAGE_FULL` texts; a damaged version → "Can't create a
  deck from this version." / "Can't restore this version.".
- **Not here:** SPEC-015 copy auto-fill after a Restore / fork and the COPY-035 sentences (H-722).

## Test data on live (SPEC-013, H-205)
Not an endpoint and no new Firestore field: test data is ordinary account data told apart by reserved values
([[Test Data]] TEST-030). No `firestore.rules` change (rules test `web/rules-tests/test-data.test.ts`).
- **Marker and ids** (`web/src/app/shared/collection/test-data.ts`, pure, no generator import): `TEST_SETS`
  (`small` 150, `large` 5000 entries), `TEST_MARKER_PREFIX = 'test-data-'`, `testMarker(n)`, `testEntries(catalogVersion)`
  (`n` or null), `isTestCollection(c)` (≥ 1 card **and** the prefix; an empty collection never is),
  `TEST_DECK_IDS` (`00000000-0000-4000-8000-00000000000{1,2,3}`, same as `sampleDeckId(1…3)`), `isTestDeck(d)` (reserved
  id **and** the prefix, so the dev tool's `catalogVersion: 'sample'` decks are not test decks), `canLoadTestData(c)`,
  `planTestLoad(sample, n, locks, nowIso, own?)` → `{ collection, decks (with copies), locks, folders }`,
  `planTestRemove(collection, decks, locks, nowIso, { removeCollection?, folders? })`, `withoutTestFolders(record, now)`,
  `TEST_FOLDER_IDS` (`f_test01`, `f_test02`), `isTestFolder(f)` (reserved id only; ids in `test-ids.ts`) and the spec
  strings `TEST_TEXT`.
- **SPEC-015 shape (H-726, TEST-026):** `placeTestCopies({ catalog, collection, decks, own? }, now)`
  (`shared/collection/test-places.ts`, pure) fills the test decks in deck order with `autoFill` (COPY-033, from Card
  Inbox only), then puts printings no deck or own folder holds into "Generated Binder" (4, used for decks) and
  "Generated Box" (3, not). The user's own folders and decks are never changed and their copies count as taken.
  `generateLargeSample(n)` returns decks with `copies`, `folders`, and `locks: DeckLock[]` (two). `copiesMigratedAt` is
  the load time, or kept when the account already has one. *Default, proposed:* a test deck that can't get all its
  copies (own places hold them) is not locked; test folders are added only up to the 100-folder limit (COPY-016).
- **Operations** (`web/src/app/core/test-data/test-data-ops.ts`, over the **tracked** stores `collection`, `decks`,
  `locks`, `folders` only; a Load or Remove is 6 writes): `loadTestData(stores, 'small'|'large', now) → 'ok' | 'real-cards'` (decks by id: `create` when
  missing, then always `update`, so a Load inside a just-removed deck's Undo window is still stamped; then the
  collection `save(…, { replace: true })`, one `set()`; then the locks with the two test locks added; then the
  folders record with the two test folders added);
  `removeTestData(stores, now)` (locks without the test ids, the test decks deleted (tombstones after the 10 s Undo
  window), the folders record without the two test folders, the collection saved with `cards: {}` and `catalogVersion: ""`: one `update()` with a tombstone per card);
  `removeTestDecks(stores, now)`: the TEST-033 part for a Replace import (test decks, their locks and the test
  folders; the import's removal step plans without them).
  `CollectionImport.commit` calls it on **every Replace**, right after the collection write (H-233; a no-op without
  test decks, and it also clears a stray test deck, TEST-034); an Add never calls it (TEST-032 blocks Add first).
- **Catalog** (`CardData.loadCatalog()`): reads the stored collection (`stores.raw.collection`, read only); with the
  marker it returns `generateLargeSample(n).catalog` (dynamic import, its own lazy chunk), with no `/api` call and no
  dev key; the cached catalog follows the marker (a Remove goes back to `/api`). The dev key path is unchanged.
  `CardData.loadApiCatalog()` (H-233) always returns the `/api` catalog (own cache, cleared by `reload()`), even
  with the marker: the Owned Cards Import resolves against it, so a Replace over test data writes the real
  `catalogVersion` (AC 12).
- **Flag:** `environment.testDataEnabled` (true in `environment.ts` and `environment.development.ts`), injected as
  `TEST_DATA_ENABLED` (`core/test-data/test-data-flag.ts`). False hides Load and Change set; the banner and Remove stay.

## Builds and deploys (SPEC-010 SYNC-007, SYNC-012, H-078)
- **`appVersion` per build (SYNC-012).** `web/scripts/build.mjs` computes it and passes it to `ng build` as the
  define `APP_VERSION` (nothing is written into the source tree). Format `web-<prod|preview>-<id>`: `<id>` is
  the first 7 characters of the full commit id, lowercased (`git rev-parse HEAD`, else `GITHUB_SHA`), or the
  UTC build time `YYYYMMDDTHHMMSSZ` when neither gives a full id. ≤ 40 characters of `[0-9A-Za-z._+-]`; the
  script fails the build rather than ship anything else. Pure logic: `web/scripts/app-version.mjs`
  (`appVersion`, `resolveCommitId`, `formatBuildTime`, `ngBuildArgs`). `environment.ts` (used by
  both the production and the preview build since H-172; `environment.preview.ts` was removed) reads `APP_VERSION`; a bare `ng build` without the define falls back to `web-dev`.
  The dev server keeps `web-dev` (`environment.development.ts`); unit tests inject their own value.
  The id is the commit checked out: uncommitted changes do not change it.
- **Builds** (from `web/`): `npm run build` = production (`web-prod-…`, output `web/dist/web`);
  `npm run build:preview` = `ng build --configuration preview` (`web-preview-…`, output `web/dist/web-preview`).
  Since H-172 the two differ only in `appVersion` and output path: both are account-only (SYNC-007), and the
  production build must not be deployed until the SYNC-007 release rule is met (H-063, H-152, rules deployed).
- **Production deploys (unchanged):** `firebase deploy --only hosting` and the GitHub Actions deploy of `main`
  run the `firebase.json` predeploy `npm --prefix web run build` and upload `web/dist/web/browser`.
- **Preview deploy (SYNC-007), the only supported way to put the account-only build on a URL until the release rule is met:**
  `npm run deploy:preview -- <channel> [expires]` from `web/` (e.g. `npm run deploy:preview -- sync-test`).
  It runs `firebase hosting:channel:deploy <channel> --config firebase.preview.json [--expires <expires>]` from
  the repo root. `firebase.preview.json` has the same hosting rules as `firebase.json`, but its predeploy is
  `node web/scripts/build.mjs preview --channel-deploy` and its `public` is `web/dist/web-preview/browser`, so
  the uploaded folder is the preview build and no production build runs in between. `<channel>`: required,
  1–36 lowercase letters, digits or inner hyphens, never `live`. `[expires]`: e.g. `12h`, `3d`, `2w`, at most
  30 days; without it Firebase's default (7 days) applies. The preview predeploy refuses to build unless
  `deploy:preview` started it (env `RIFT_PREVIEW_CHANNEL`), so `firebase deploy --config firebase.preview.json`
  cannot put a preview build on `live`. **Preview URLs are public to anyone who has the link:** share them
  privately and let them expire.

## Release changelog, "What's new" (SPEC-012, H-202)
- **Data:** `web/src/app/core/changelog/changelog.json`, a JSON array of `ChangelogEntry` (`version` `0.0.X`,
  `date` `YYYY-MM-DD` or `null`, `title`, optional `features`, `bullets`), newest first. `features` (LOG-032, H-1980):
  1–8 `ChangelogFeature` (`title` 1–60 characters, optional `short` 1–30 with no full stop, `lines` 1–3 of 1–140), left
  out when there are none; one bad feature makes the whole entry skipped. The screen shows the `bullets` of an entry with
  features as its last row, `OTHER_SMALL_THINGS` in `changelog.ts` (LOG-026); the data does not change for it.
  Imported at build time (no fetch); the page reads it through the `CHANGELOG_DATA` token (`core/changelog/changelog-data.ts`) so tests can provide other data.
- **Pure logic:** `web/src/app/shared/changelog/changelog.ts`: `entryErrors` (LOG-031 fields + LOG-022 and LOG-032 limits and
  the hash guard), `showableEntries` (LOG-024: the page shows only entries with no `entryErrors`, in file order),
  `validateChangelog` (LOG-041 whole-file rules and the full stop rule for `short`, used by the data unit test), `formatReleaseDate` (LOG-021).
- **Page:** `/changelog` (`pages/changelog/changelog-page.ts`), public, injects nothing from sync (no Firebase, no
  storage). Linked from the footer row and the account menu (after Privacy notice, before the last divider; no Theme group since H-246).
- **Release check (LOG-053):** `npm --prefix web run check:changelog-release` (`web/scripts/check-changelog-release.mjs`,
  pure logic in `web/scripts/changelog-release.mjs`) exits 1 with `Changelog has an undated entry: set its date before
  releasing.` while any `date` is `null`, and on a file that is not a JSON array; 0 otherwise. Not part of test, lint
  or either build. The GitHub Actions deploy of `main` runs it right after `npm ci`, before the deploy step.
- **Release step (LOG-042), in the `dev` → `main` release PR:** add the new entry on top with version = previous + 1
  (or, for `0.0.1`, set its `date`); fill every `null` date with the release day; read the features and bullets once for plain
  words (title 1–60 characters, 1–5 bullets of 1–140); then run `npm --prefix web run check:changelog-release` and
  `npm --prefix web test -- --watch=false` before merging. Preview deploys get no entry. The release version is never
  injected into the build or `appVersion` (LOG-043).

- **What's new dialog (SPEC-012 0.4.0 section H LOG-080…095, SPEC-010 0.39 SYNC-188; H-1507):**
  - **Account field:** `users/{uid}.lastSeenRelease?: string` (`0.0.X`, LOG-031 form, ≤ 16). `AccountDoc.lastSeenRelease`
    (read by `getAccount` when it is a string). The first-sign-in create carries it (`PushChanges.account.lastSeenRelease`,
    = `EngineDeps.newestRelease`, the newest dated release of the bundled file; left out when there is none).
    `PushChanges.account` is now `{ create, createdAt, updatedAt, lastClientVersion?, lastSeenRelease? }`: an `update()`
    writes `updatedAt`, `syncedAt` and only the fields it carries (`lastClientVersion` when the build changed, SYNC-012;
    `lastSeenRelease` after a dismissal), so one dismissal = one `update()` of three fields.
  - **Rules:** `firestore.rules` `validAccount` / `validAccountUpdate` allow the optional key; `validSeenRelease(d)`:
    absent, or a string `size() <= 16` matching `^0\.0\.[1-9][0-9]*$`. Not compared with the stored value.
    **Deploy order:** rules before any client that writes it (a create with the key is denied by the old rules).
  - **Sync log:** `StoredSyncLog.lastSeenRelease?: string | null` (cache; set in the first-sign-in completion, refreshed
    by every read of the account, `mergeSeenRelease` keeps a newer pending value) and `lastSeenReleasePending?: true`
    (pushed with the next push; not counted in `pendingCount`).
  - **Engine:** `lastSeenRelease(): string | null`, `accountUid(): string | null` (the signed-in uid, or the linked uid
    while the gate is open when the restore could not run), `markReleaseSeen(version)` (raises the cache at once, never
    lowers, saves nothing when the stored log is no longer this account's, then `flush()` when online with a session), `EngineDeps.onSessionSynced()` (after every `syncNow` pass).
  - **Pure logic:** `shared/changelog/whats-new.ts`: `newestDatedRelease`, `seenRelease`, `isNewerRelease`,
    `whatsNewFor(data, lastSeen) → { version, entries } | null`, `mergeSeenRelease`.
  - **UI:** `shared/changelog/changelog-entries.ts` (`ol[app-changelog-entries]`, `headingLevel` 2 on the page, 3 in the
    dialog; `quietTitleId` only for a lone entry in the dialog, LOG-095) is the one entry renderer; the dialog's title is
    `What's new` and the line under it `WHATS_NEW_LEAD` in `shared/changelog/whats-new.ts` (LOG-086 (a));
    `core/changelog/whats-new-dialog.ts` (`WhatsNewDialog`, `openWhatsNewDialog`, panel class `whats-new-panel`). `SyncService` opens it after a sync pass (or a failed start-up, cached value) once
    the app's own dialogs, any open dialog and `routeSettled()` are done; once per `uid|release` per page load; any close
    calls `markReleaseSeen` on `beforeClosed`.

## Privacy notice (SPEC-010 SYNC-101, SYNC-103, SYNC-104, H-180)
- **Notice text source (the one file the SYNC-101 checks scan):** `web/src/app/core/privacy/privacy-notice.md`, the
  text of [[Privacy Notice Draft]] "Proposed page text" with the **Confirm** markers and the notes for RJ removed
  (the built page shows none), `[set on release: date dev → main ships sign-in]` kept as written, and "the What's new
  page" linked to `/changelog` (SYNC-103 item 3). A Markdown subset: `#` (the one `<h1>`), `##`, paragraphs, `- `
  lists, `**strong**`, `*em*`, `` `code` ``, `[text](href)` (`/…` = in-app same-tab link, `mailto:` for the support
  address). Bundled at build time (`import … with { loader: 'text' }`, typed by `web/src/markdown.d.ts`); nothing is
  fetched. Exposed through the `PRIVACY_NOTICE_TEXT` token (`core/privacy/privacy-notice-text.ts`) so tests can
  provide other text.
- **Pure parser:** `web/src/app/shared/privacy/notice-markdown.ts` (`parseNoticeMarkdown`, `parseNoticeInline`):
  blocks of text parts; the page binds text, never HTML. Other bracketed text stays text.
- **Page:** `/privacy` (`pages/privacy/privacy-page.ts`), tab title `Privacy notice · Rift Builder`, public, injects
  nothing from sync (no Firebase, no storage, no request). The paragraph under the `<h1>` is the date line.
- **Links:** footer (`.footer-links`, first, before What's new; `routerLinkActive` + `aria-current="page"`); account
  menu (`<a mat-menu-item routerLink="/privacy">` after Account Information (no Theme group since H-246), before What's new and the last divider;
  enabled offline and during an unfinished deletion); sign-in dialog (`.fine-print` line under the form in every
  state: `AGE_LINE` "For ages 16 and over." then `<a href="/privacy" target="_blank" rel="noopener">Privacy notice</a>`,
  described by a visually hidden "Opens in a new tab.").
- **Check 1 (every build and the unit tests):** `web/scripts/privacy-notice-checks.mjs` `findNoticeBlanks` returns the
  case-sensitive substrings `[RJ` / `[builder` found in the notice file. `web/scripts/build.mjs` (so `npm run build`,
  `build:preview` and both hosting predeploys) exits 1 with `Privacy notice has unfilled blanks: "[RJ" in
  src/app/core/privacy/privacy-notice.md.` before `ng build`; `src/tooling/privacy-notice-checks.spec.ts` runs it on the
  real file. Markdown links, template bindings and the release-day date never match.
- **Check 2 (release step and production deploy only):** `npm --prefix web run check:privacy-release`
  (`web/scripts/check-privacy-release.mjs`, pure `checkPrivacyRelease`) exits 1 with `Privacy notice still has "[set on
  release": replace it with the release date (effective and last updated) before releasing.` while the marker remains;
  0 otherwise. Run by: the GitHub Actions deploy of `main` (step after the changelog check, before the deploy) and the
  first `firebase.json` hosting predeploy (so a local `firebase deploy --only hosting` is held too). Not run by
  `npm run build`, test, lint or the preview deploy (`firebase.preview.json`).
- **Release step (SYNC-101), in the `dev` → `main` release PR:** replace both `[set on release: …]` markers in
  `privacy-notice.md` with the release day (`YYYY-MM-DD`), then run `npm --prefix web run check:privacy-release`. Only
  after RJ has approved [[Privacy Notice Draft]]. Manual (AC 70): if DevTools shows any card image loaded from a host
  other than Rift Builder's own hosting, the notice must already name it in "Who receives it" (SYNC-103 item 9).

## Camera card scan (as built: SPEC-020 0.9.0 SCAN-001…132, 150…181, with the prices of SCAN-108 and SCAN-164; SPEC-003 IMP-084, SPEC-007 COLL-131 (a) / COLL-134 (g), SPEC-010 SYNC-091 / SYNC-141 (d), ADR-0014; H-1229, H-1561, H-1564, H-1569, H-1600, H-1602, H-1588, H-1610, H-1780, H-1765, H-1777)
No endpoint. Everything runs in the browser; no camera picture or frame leaves the device.
- **Reader assets (ADR-0014, SCAN-081):** Tesseract.js `5.1.1` (npm, exact) and `@tesseract.js-data/eng@1.0.0`
  (`4.0.0_best_int`). `angular.json` copies them to the app's own origin under **`/scan-reader/5.1.1/`**:
  `worker.min.js` (123,724 B), `tesseract-core-simd-lstm.wasm.js` (3,938,657 B) and `tesseract-core-lstm.wasm.js`
  (3,938,277 B; the browser fetches one of the two), `lang/eng.traineddata.gz` (2,952,873 B). About 7.0 MB on the first
  open, then the browser cache (the folder is versioned because `firebase.json` caches `*.js` immutably). The library's
  ESM entry is in the lazy `scan-screen` chunk; nothing is requested on page load. A version bump changes the folder name;
  the unit test checks the folder name against `package.json`.
- **Code:** `web/src/app/shared/scan/`: pure parts (`snap.ts` code parsing and snapping, `scan-decider.ts` lock rules,
  `scan-geometry.ts`, `image-ops.ts`, `scan-jobs.ts`, `scan-list.ts`, `scan-search.ts`, `scan-tuning.ts` = the SCAN-100
  table, `scan-watch.ts` = the picture check and the read pace, v1.84, `scan-strip.ts` = what the card strip and "Not right?" show, v1.85), browser parts (`scan-camera.ts`, `scan-signals.ts`, `scan-reader.ts`, `scan-loop.ts`) and the UI
  (`scan-screen.*`, `scan-picker.*`). Canvas reads in `shared/scan/` are of the live `<video>` only (CARD-072's image test
  excludes the folder and has a test of its own that the scan never draws or fetches a card image).
- **Stand-ins (SCAN-177 to SCAN-181, H-1777, v1.112):** `ScanPrinting` gains `standIn` and `foilOnly`. `ScanCatalog.printings` has
  only what is matched, offered and searched (no `gone` stand-in, no alias id); `byId` knows every id, for kept rows.
  `Snap.shared?: ScanPrinting[]`: one code on two or more cards, all stand-ins; `printing` is null then. `printingsRead(snap)` = the
  matched printing, or the shared ones, or none. A shared code locks only with one of the cards' names; else the picker asks
  (`PickerRequest.shared`, `PICKER_REASONS.shared`).
- **Camera (`scan-camera.ts`, H-1256; v1.84, H-1561, SCAN-032 0.3.0):** `cameraConstraints(deviceId)` = `{ audio: false,
  video: { facingMode: 'environment' | deviceId: { exact }, width: { ideal: 2560 }, height: { ideal: 1440 }, frameRate:
  { ideal: 15 } } }` (`SCAN_TUNING.camera`), no `max`, no other `exact`, never a `zoom` key, and no
  `applyConstraints` sets zoom (SCAN-103); `cameraConstraints(deviceId, false)` (the retry) is `{ audio: false, video:
  { facingMode | deviceId } }`, unchanged; `setUpTrack` sets only `focusMode: 'continuous'` where offered.
  `bestRearCamera(openLabel, rearCams)` (rank by `cameraRank`: Triple 3, Dual 2, plain back 1, ultra-wide or tele only 0,
  no label -1) gives the one silent switch (SCAN-102, SCAN-013). `hasFocusControl(caps)` (`focusMode` with `single-shot` or `continuous`; manual only = none, H-1267) picks
  the hint and whether a tap focuses (SCAN-104).
  H-1265: capabilities are read after the video plays and re-read for up to 2 s (`watchCaps`), without holding `ready`.
  `hasTorch(caps)`: `true`, or a list with `true`. `setTorch` returns `'done' | 'unconfirmed' | 'refused'` (checked
  against `getSettings().torch` where reported); focus requests carry the torch state, torch requests continuous focus.
- **Chosen camera (SCAN-105 to SCAN-107, H-1266):** `localStorage['device-scan-camera']` = one `deviceId`, written only
  when the user picks a camera that opens, removed when that camera will not open; outside the `rift.` prefix so sign-out
  keeps it (SYNC-141 (d)). Opening order: the one just picked, the one this screen had open, the remembered one, then the
  default (SCAN-011 with SCAN-102's one switch). `rearCameras(inputs, openId)` and `cameraName(label, index)` make the menu.
- **Letting the camera go (SCAN-017, SCAN-080, SCAN-102 (c)/(d), SCAN-107, H-1267):** one camera at a time.
  `releaseStream(stream, lit)` waits for a running `applyConstraints` and turns a lit torch off (each 300 ms at most),
  then stops; `stopStream` stops at once (`pagehide`). The next open waits for it. Hidden page: camera stopped, reopened
  when shown; a request already running is kept, so a prompt is never asked twice. `openSteady(media, id, live)`: one retry
  after 300 ms, without the size request (the 2560 x 1440 one; nor the frame rate, as before), on `NotReadableError` / `AbortError`; null when the view moved on. `firstChoice(inputs,
  refused)`: the camera to open first when labels are readable already; `lowestNumbered` is the Android number rule.
- **Scan anyway (SCAN-132, RJ Q31, Q32, H-1569; replaced Add another, `addedByHand`):** `ScanDecider.scanAnyway(now)` with
  `ScanLoop.forgetReads()`: adds nothing itself; the held card, its evidence, its picture and the last-card rules go, reads in
  flight count for nothing and a burst starts. The next lock or picker is a normal one, after which the card is held again.
  Its printing also leaves the pile (SCAN-152). `restoreLine(list, line, index)`: Undo brings back only that row. Since v1.110 only
  with "Skipped." and "Removed."; the latter also when the list's Remove took the last row of the card in view.
- **The same card back to back (SCAN-167 to SCAN-172, H-1780, v1.110):** no new storage or request. `SCAN_TUNING.extraCopyMs` 2000,
  `extraCopiesMax` 3, `picture.resetTiles` 2 (*default, proposed*; measured in SPEC-020 AC 189), read through the decider's `t` each time.
  - `ScanDecider.extraCopy(now)` → `'starts' | 'runs' | 'pause' | 'wait'`: the screen asks it on every 'same-card' status; `starts`
    begins the 2 s. `extraDue(now)`: they are over and the last look was sharp; `ScanLoop` asks after each look's picture check and
    calls `ScanLoopHost.extraCopy()`. The screen adds one unmarked copy and calls `extraAdded(now)` (3 s, last card kept, no name
    check). `stopExtra()`: no copy, count 0; `resetExtras()`: count 0 only; `extraCopies`, `extrasFull`: the count.
  - A missed check or a blur starts the full scan beside the message (`lookBeside`); movement, another card read, or 0.8 s with no
    card stop it. The count goes to 0 on `resetTiles` changed tiles over the hand's own, from look to look or twice from the
    picture of the last extra copy.
  - The pause after 3: `scan-extra-dialog.ts` `openExtraDialog(dialog, { name, count, max }, scanner)` closes with the number to add (0:
    Discard), or with none when the `scanner`'s dialog starts to close. `scan-list.ts`: `ExtraRun` = the copies' row keys, earliest first; `takeRun`, `runTop` (99 at most), `answeredRun`, `answerRun`,
    `answerNow` (the same on a list an older notice's Undo changed under the dialog),
    `moveInRun`, `undoRun(list, before, added)` (Undo of the Add: no row goes below what it had in `before`). `viewFollows`: whether Change
    printing on one row moves the card in view too (SCAN-168 (a)). While it is open the kept list (SCAN-063) is not saved, so it still holds the copies.
- **The last card (SCAN-028, SCAN-156, SCAN-158; v1.87):** `ScanDecider` remembers the last card (locked, chosen, or skipped in
  the picker) until 0.8 s of soft frames that show no card (`detailOf` under `emptyBelow`), another card is added, or Scan
  anyway. Until then its code and name add nothing. Reads that find no code never make it leave. `guideMoved(now)` (the loop
  compares the guide box in stream pixels, `guideSlack` 1 %): what was read before is dropped, and for 1.5 s (`layoutSettleMs`)
  no frame counts as movement or as the card leaving. `PickerRequest.otherName?`: the other card a name check read.
  **v1.100 (H-1607, SCAN-028):** while the last card lies unmoved (`unmoved`: nothing moved since it was added, skipped or
  chosen), a partial code (SCAN-052 (c)) opens no question and counts for nothing: it is taken for a misread of that card
  (`UNL 132/21` for `UNL-113a/219`). A full code read surely, and anything laid on top (movement), go on as before. A question
  that opened while the last card lay unmoved and is left by Skip keeps that card the last card beside the skipped guess, so
  the card still lying there is not added again.
  **v1.102 (H-1710, SCAN-052 (e), SPEC-020 0.6.4):** a full code at distance 0.3 or less read on 2 of the last 3 reads, all of one
  filter (`filterOf`), each below confidence 60, with no name read in the last 5 s, opens the picker 2.5 s after the sharp stretch
  began (`partialPickerMs`): `PickerRequest` `mode: 'partial'` (the partial-code kind of sheet, nothing added until a choice), that
  printing first, `reason` = `PICKER_REASONS.lowConfidence(code)` = "Read with low confidence (`VEN-177/166`). Tap the right card."
  (Open question 34 (h), *default, proposed*). Not while the last card lies unmoved (as v1.100), and not for a code taken as a
  misread of the last card or the pile (`doubted`, SCAN-151, SCAN-158 (b)). A skipped guess is the last card, so it is not asked
  about again until it has left. No new shape, storage or string besides the reason.
  A read counts for what its own frame showed (`frameAt`, taken before the preprocessing; `evidenceFloor`).
  H-1274 (0.2.12, v1.78, UI only): after a Skip in the picker the status text for the card still in view is `SCAN_TEXT.skipped`
  ("Skipped. Show the next card.") in place of `sameCard`, with Scan anyway (SCAN-053, RJ Q32); Undo of a Remove announces
  `putBackAnnounce(name, code, count)` (SCAN-091); an error that is there when the screen opens takes focus (the dialog's
  `autoFocus` is `app-scan-screen .error-message, #scan-title`, SCAN-092); `(orientation: landscape) and (max-height: 499.98px)`
  swaps the hint for `hintSideways` (SCAN-097); rows keep code and variant whole and the arrow of Back is centred (SCAN-096).
- **Heat and lag (SCAN-110 to SCAN-115, H-1561, v1.84):** no new storage, request or string; the picture check keeps two
  small grey pictures in memory only (SCAN-080).
  - `scan-watch.ts`: `Picture { w, h, g: Uint8Array }` (grey); `pictureOf(rgba, w, h, rect)` = `rect` of an RGBA copy at
    45 x 63 px, each the mean of what it covers (v1.87); `changedTiles(a, b)` (v1.87, replaces `pictureDiff`) = how many of the
    24 tiles (9 px; 4 x 6) show something else: the local light is taken off (6 px), a tile over 40 % blown out (over 244) in either
    picture does not count, and one counts as changed over `tileChanged` 0.45 (0: the same drawing, 1: nothing in common);
    `detailOf(pic)`; `PictureStreak(checks = 2).see(hit)`; `ReadPace` (`sharp(now)`, `pause()`, `reset()`, `resting`,
    `slots(now, free, busy)`, `started(now)`): past `restAfterMs` one read at a time, a new one at most every `restGapMs`.
  - `ScanDecider(printingsOf, t = SCAN_TUNING)`: see "Cards scanned as a pile". `picture(pic, now)` → `'another' | null`, on every
    sharp look. A lock or picker reached in the pause is kept (`isPending`), fired by `endPauseIfDue(now)` and read with
    `takeFired()` (once); movement to another picture, an empty table or `interrupted(now)` (SCAN-115) drops it.
    `readSlots(now, free, busy)` = reads that may start now; `readStarted(now)`; `pace` is the `ReadPace`.
  - `scan-loop.ts`: `lookAt(source, box, band, canvas, copy?)` → `{ sharp, pic } | null` (v1.87, replaces `sharpnessOf` and `boxPicture`)
    = the one grab of a look, the sharpness gate and the picture from the same pixels, on a canvas that is not made for reading back, so
    the camera frame is scaled on the graphics chip. `lookArea(box, band)` → `{ r, w, h, k }` = the part of the video a look copies and
    its size in the copy. `cutOut(source, r)` → `Promise<{ image: ImageBitmap, x, y } | null>` (v1.87, H-1600) = the whole pixels
    around `r` copied out of a `<video>` by `createImageBitmap`, unscaled, off the main thread (a phone spent 64 to 124 ms of it on a
    draw from the video); null when the source is not a video, the browser has no `createImageBitmap`, or it fails. `lookAt` and
    `preprocess(source, r, canvas, opts, cut?)` draw from the copy when given, with the same source rectangle and scale, else from the
    video: at 1:1 the pixels are identical, scaled they differ by the browser's filter (sharpness within 1 near `minSharpness`; a
    copy scaled by `createImageBitmap` itself came out up to 5 times sharper, so it is not used). `nextVideoFrame(video)` = the next `requestVideoFrameCallback` (or after
    `frameWaitMs` 250 ms), else `1000 / gateHz`. `FramePace(video, now, live)` (H-1563): at most one look per camera frame.
    Reads run beside the loop (v1.87, `firstHit` is gone): each is decided on when it ends, and counts for nothing once the picture
    moved, a card was added or the guide box moved. The name check (SCAN-027, H-1563) snapshots the lock's frame with both
    binarisations; when the local one's read does not confirm the lock (`ScanDecider.nameConfirms(lock, read)`), the Otsu copy
    is read too and a confirming read wins.
  - **A sure read of a frame from before a change (SCAN-112 (h), 0.4.2, RJ Q56, v1.88):** a read that ends after the picture
    changed counts for nothing, except that the loop hands a code read to `ScanDecider.lateRead(read, now, frameAt?, pic?)` → `Decision | null`
    unless its card is on the list (`ScanLoopHost.listed?(printingId)`, new, optional). It locks (rule `'exact code'`, `nameCheck:
    false`: the frame is gone) only when the read is sure (SCAN-021) and its card is neither the last card added nor in this pile,
    and no decision waits; in the countdown the lock waits for zero as any other. Never a read from before a "Scan anyway" (SCAN-132 (b), H-1757), a pause or a camera restart (SCAN-126 (a), H-1758), nor the plain number of an `a` or `*` card just added or in the pile (SCAN-186 (a)). A frame from before the last card was laid
    there (`frameAt`), or from before the picture was compared again after a menu or a move of the guide box, never
    puts that card's row right (H-1911, H-1915). **v1.119 (SPEC-020 0.12.0, H-1914):** nor does it lock a card whose code is one
    character from that of a pile card a read added, when nothing moved between that read and this frame. `Lock.frameAt?`: a late
    read's lock, when its frame was taken. `pic`: the
    picture of that frame, used inside the decider only (it is not on the `Lock`).
  - **One card, one row (SCAN-186, H-1853):** `Decision` has a new kind `{ kind: 'corrected', from, to }`: the plain print just added turned out to be its `a` print
    while it lay unmoved. The loop calls `ScanLoopHost.corrected?(from, to)` (new, optional); the screen moves one copy, with its marks, to the
    row of `to`. `SCAN_TUNING.nameLead` (0.1): how much better a name must fit another card than the last card before it counts for that one.
    A card added while something moves lies unmoved only when the picture at the end of that movement is the one of the frame the card
    was read from (`lateRead`'s `pic`), at most shifted; with no such picture it counts as moved (v1.119, H-1918).
  - **A shake is no movement (SCAN-150, 0.12.0, H-1919, v1.119):** while a card is being read (scanning; nothing held, waiting, looked at for a
    star, no same-card message, no movement waiting its turn), `ScanDecider.picture` returns null for a picture that is the one before, only
    shifted: the reads that run, what was read and the read order stay. The shake takes one of the 4 moves in 6 s (`held.movesMax`) while one is free. `scan-watch.ts`: `changedTiles(a, b, dx?, dy?, most?)` compares `b`
    with `a` moved by `dx`, `dy` px and stops counting past `most`; `onlyShifted(a, b)` tries every shift of up to `SCAN_TUNING.shake.x` 2 and
    `shake.y` 3 px for one with at most `shake.tiles` 0 changed tiles (false when over 40 % of either picture is blown out).
  - **Promo by the printed P (SCAN-187, H-1768), switched off by `SCAN_TUNING.promoTick: false`:** `showsPromo(raw, code)` (`snap.ts`) and `LockEvidence.promo?`.
  - **The spare worker (v1.87, *default, proposed*):** the screen loads a third reader once scanning runs
    (`ScanLoop.addWorker(ocr)`). A read over `max(overdueMs 1500, 2.5 x the median of the last 9)` no longer blocks its place, so
    two others run beside it; its late result still counts while the picture is the same. Without the spare the two go on.
  - `SCAN_TUNING`: `camera: { width: 2560, height: 1440, frameRate: 15 }`, `picture: { w: 45, h: 63, tilePx: 9,
    tileChanged: 0.45, tileGrey: 8, blown: 244, otherTiles: 4, checks: 2, lightPx: 6, jitterOver: 9, jitterMax: 6 }` (v1.87), `shake: { x: 2, y: 3, tiles: 0 }` (v1.119), `restAfterMs: 10_000`, `restGapMs: 1000`, `gateHz: 15`, `heldHz: 8` (while a card is held, and while every reader is busy (SCAN-114, 0.4.2, RJ Q57), the gate looks at most this often; `FramePace.next(hz)`), `frameWaitMs: 250`.
- **Cards scanned as a pile (SCAN-150 to SCAN-156, SCAN-158, SCAN-159, H-1600, v1.87):** no new storage, request or string. Every number is
  *default, proposed*.
  - **The countdown and zero (SCAN-158):** in the 3 s one read at a time (the first 0.3 s after the add, then one a second), none while
    the picture moves. From `earlyScanMs` (1000) before zero (RJ Q53, SCAN-158) whatever lies there is scanned as a new card: both
    workers (`readSlots` gives every free slot; a running name check no longer blocks one), reads of any frame since the card lay
    still. What such a read finds is decided at zero, never before: a different card fires then (`takeFired`), and the old card
    gets no notice until a read of a frame from after zero. `halt` ends the countdown; `resume` starts the same full scan.
  - **Held (SCAN-150, SCAN-153, SCAN-154), `isHeld`:** only once the last card was positively read in a frame since zero, the last
    movement or the resume: its own name, and, when another print has that name, its own code too (or no sign of the other print
    for `printWaitMs`). Its code alone never holds it (RJ 2026-12-16): no notice, no light pace, nothing added. Reads of frames
    from before the last movement or zero never take it back, as hold, lock or picker; the name check of a lock never holds up the
    zero scan (`ScanLoop`: a running name check counts as busy only in the countdown).
    `heldStatus(now)` = 'paused' | 'same-card' | 'looking': 'same-card' never before the 3 s of the add are over.
    `checkDue(now)`, `nextCheck()` → `'name' | 'band'`, `checkStarted(now, kind)`, `checkDone(now)`: one read a second for 10 s, then
    one every 3 s. A check that misses the card starts the full scan again (both workers).
  - **Movement (SCAN-150, SCAN-155):** 4 tiles changed from one look to the next (plus what a hand holding the phone changes by itself, the
    median of the last 9 looks), or 4 tiles from the held picture on 2 looks in a row: what was read is dropped, and the full
    scan starts once the picture has stood still for `stillMs` 120, at most `settleMs` later. At most `movesMax` 4 in
    `movesMs` 6 s; one more waits for its turn, it is never dropped. No picture takes the last card back.
  - **Another print of the last card (SCAN-025, SCAN-158):** its own code read by both filters is added; read by one filter only
    (twice or more), the app asks 6 s after zero, with the other print as the best guess (an `a` print over a card that lies unmoved since its add: the row is put right instead, SCAN-186). A sure read of the last card's own code
    cancels an unsure read of the other print, never a sure one. A code one character from any card of the pile (its `a` or `*` left
    out) counts as a possible misread of it (both filters, or its name, needed). The last card's or a pile card's code does not steer
    the next reads (`seen()`): they look for a new card. A pile card's code read surely 3 times (`held.codeReads`) with no name for
    6 s asks, unless the last card's own code was read too since zero or the last movement.
  - **Another card (SCAN-151), whatever the picture says:** its code and name together, or its code by the usual rules. A code that may be a
    misread of the last card (one character from its code, another print's, or any code while the last card's own name was read and nothing moved since) needs
    both filters; read by only one, the app asks after `namePickerMs`. A strong other name ends the hold and adds nothing.
  - **The pile (SCAN-152):** `inPile(p)` = one of the last 12 cards added. Its code locks only together with its own name
    (`agreement`). Another pile card's code, sure 3 times with no name read and 6 s without a lock, opens the picker (`mode:
    'confirm'`, that card as the best guess, reason `confirmNone`); it is never added by itself. `snapOnTop(text, o, index,
    old, held)` = `snapFor`, but lines with pile codes give way to another code in the same text, and among pile codes the
    last card's own (`isLast`) wins.
  - **Which print (SCAN-025, H-1604, *default, proposed*):** a code and a name prove the card; when the same number also has an
    `a` or `*` print, the code must settle the printing (`ScanDecider.settle`; at most one such print exists per number). A read
    of the last 5 s whose number has one character more, and which is at least as near to the `a` or `*` print, is that print at
    once (`hasAddedCharacter` in `snap.ts`: `UNL 1132/219` = `UNL-113a/219`; without a slash only an `a` or `*` counts, since
    `RAD 114/167` is also read `RAD 1144`). A number without one is the plain print when that read was sure (SCAN-021), when
    both filters read it so, or `SCAN_TUNING.printWaitMs` (3 s) after the card was known. If by then no read had exactly the
    plain number (`OGN 2022`), the picker opens (`mode: 'partial'`, the plain print first). Until then the status is `reading`;
    a held card is released at once. "Exact code" and "2 of 3" use the same evidence: a read that misses the character, within
    5 s of one that showed it, adds the `a` or `*` print. `plainCode(code)` = the code without its `a` or `*`.
  - **Evidence (SCAN-155):** a code and a name combine over 5 s; a name alone asks after 6 s without a lock.
  - **Blur (SCAN-156):** `Tick` `{ soft: true, pic? }` carries the soft frame's picture; two in a row over a held card end the hold, so
    it is read again. Only frames with hardly any detail for 0.8 s (an empty table) forget the last card.
  - **`JobPlanner` (`scan-jobs.ts`; replaces `plan(PlanInput)`):** `Job { kind: 'band' | 'name', o, bin }`, always the whole
    code band or name area of one direction; `Seen { o, bin }` = where something was read (`ScanDecider.seen()`).
    `next(n, pref, seen)`: the next `n` reads of a card not locked yet: the code in every direction (adaptive), then the names
    and the other filters, names in both filters too, the likely direction's code every third read; with `seen`, first that direction's name and its code in the other filter, then the rest; the filter that found something there first
    sets that order, and it stays while the direction does (H-1920).
    `check(kind, o)`: a held card's one read, with the filter that last found it (`found(job)`). `reset()`: the directions from the
    start; `added(read)`: a card was added, `read` = how its code was read (v1.87).
  - **The list is an overlay (SCAN-157, H-1602):** on a phone the stage keeps room for the closed tray only (`--tray-row`), and
    the open list lies over it (`--tray-max`, worked out in `scan-screen.scss` from the sizes the guide box uses), so opening,
    filling or closing the list never calls `guideMoved`; a resized window or a turned phone still does.
  - **Gone:** the tracked spot and its tight reads (`Tracked`, `CropInfo`, `tightFraction`, `canvasBoxToStream`,
    `ScanLoop.resetTracking`), `PlanInput`, `CodeRead.how`, `nameDue()`, and `nameAfterMs`, `tightMissLimit`, `tightPad`.
    `scan-reader.ts` `readCode(image)` always reads sparse text and returns `lines` (empty, never null) without boxes.
  - **`SCAN_TUNING`:** `held: { firstMs: 300, everyMs: 1000, slowAfterMs: 10_000, slowMs: 3000, stirTiles: 2, movesMax: 4,
    movesMs: 6000, pile: 12, codeReads: 3, stillMs: 120, settleMs: 1000 }`, `overdueMs: 1500`, `earlyScanMs: 1000` (v1.87),
    `evidenceMs: 5000` (was 3000), `namePickerMs: 6000`, `readTimeoutMs: 8000` (a read that takes longer counts as one that
    found nothing). The reading areas (`crops`, `landscapeCrops`) are unchanged, but for a
    Battlefield's name band: `landscapeCrops.name` = `{ x: -0.02, y: 0.63, w: 0.68, h: 0.18 }` (v1.89, *default, proposed*;
    was `{ x: 0.04, y: 0.65, w: 0.6, h: 0.14 }`, which lies wholly inside it).
- **Two filters for "2 of 3" (SCAN-022 0.3.1, RJ Q23, H-1564, v1.84):** `CodeRead.bin` (`'adapt' | 'otsu' | 'flip'`) is the
  binarisation the read was made with (its job's `bin`).
  `filterOf(bin)` maps it to a `Filter` (`'adapt' | 'otsu'`; `flip` is Otsu with the other polarity, so one filter). `lockRule`'s "2 of 3"
  needs at least 2 agreeing full reads among the last 3 **and** both filters among them; two reads of one filter never
  lock, from one frame or several (AC 76). SCAN-021's one confident read is unchanged, as is SCAN-112 (b) after a swap (reads of the held card were already dropped from the last 3).
  In the rest (SCAN-113 (c), Open question 34 (d)) the loop
  takes one job at a time from `JobPlanner.next`, so its order brings both filters (v1.86). The e2e scan log (`installScanLog`) records each read's `bin`.
- **The card strip, "Not right?" and the pause (SCAN-116 to SCAN-132, RJ Q24 to Q35, H-1569, v1.85):** no new storage,
  request or read; `SCAN_TUNING.pauseMs` is 3000 (RJ Q27).
  - `scan-strip.ts` (pure): `AddedOrder` = the printing ids added on this opening, the newest last (memory only).
    `markAdded(order, id)`, `stripPrinting(order, list)` (the newest one still on the list, or null: the hint),
    `renameAdded(order, from, to, listed)` (Change printing). `notRightOptions(p, evidence, index, printingsOf)` = the sheet's
    other options (at most 9); `nearestCodes(p, index)` (other cards, distance at most 2, at most 5); `withNames(evidence, matches)`.
  - `ScanDecider`: `halt(now)` / `resume(now)` (the one paused state: the countdown, a held decision, the evidence and a
    running name check are dropped; the resume starts no countdown, and the held card stays held against its picture from
    before the pause). `alsoCard(p)`: after a swap the chosen printing is the card in view too. `Lock.evidence: LockEvidence { sure, names, codes }`: what its reads saw, for "Not right?".
    `checkName(lock, reads)` takes every read of the check: a 2-of-3 lock as before; a **confident** lock opens the picker only
    when no read names its own card at 0.7 and one names another card at 0.8 (RJ Q25), with `PickerRequest.quiet` (no two-note). v1.86: its answer counts after the countdown too, unless a newer card was added.
  - **Every picker pauses scanning while it is open (RJ Q35, SCAN-121 (f)):** one place, `ScanScreen.openPicker(data, done)`,
    for the four that open by themselves, "Not right?" and Change printing. After a choice or Skip in the first four the 3 s
    run; a pause made with the button stays on, with no countdown. A scan of a printing at 99 is announced with
    `ADD_LIST_TEXT.atMax`, not "Added".
  - `ScanLoop.halt()`: reads in flight and a running name check count for nothing. `nameChecked(lock, asked, reads)`.
  - `ScanPickerData.mode` `'added'` (the sheet "Not right?" opens): the first option is "Added as", one footer button None of
    these, no search and no Skip; `full?: ReadonlySet<string>` = the printings at 99, whose options refuse. It closes with
    `ScanPickerResult = ScanPrinting | 'remove'`, or nothing (the card is kept). `swapOne(list, from, to)` (`scan-list.ts`)
    changes one copy, or nothing at 99. None of these and the row's Remove share one notice with Undo (`sayRemoved`).
  - `app-count-badge`: new input `topLeft` (default false: every other host is unchanged).
  - **Price chip (SCAN-108, v1.95, H-1588; v1.96, H-1610; v1.121, H-2195):** plain text, `[link]="false"`. The strip's price takes no press; a press
    on a row's price is Change printing, which lies under it. The strip's third line is always `app-card-price` for the printing it shows, with no
    empty line; the strip and its slot keep one height (80 px). Every list row has the same `app-card-price`, right after its
    Change printing button and drawn as the third line of its text, inside the row's 64 px; `app-price-attribution` is the last
    thing inside `#scan-rows`. Nothing is reserved for prices: chips and attribution come and go with `PriceData.shown()`, in
    the strip and the list together (`priceRoom` and the attribution's `reserve` input are gone). CSS hooks of `app-price-chip`
    for its host: `--price-chip-icon` (`none` hides the chip's icons: the list, and the strip at 22.5rem and narrower),
    `--price-chip-size` and `--price-chip-pad` (the
    list's chip at 22.5rem and narrower: 12 px text, 4 px side padding).
- **`ScanScreenData`** `{ loadCatalog(), uid, review(list, catalog, rows) => Promise<'committed' | 'back'>, chime, loadReader? }`;
  `loadCatalog() → Promise<ScanCards | null>` (null = can't load), `ScanCards { catalog, promo }` (v1.112): the catalog with its
  stand-ins and `StandInData.promo()`, both kept until the screen closes. It
  closes with `'committed' | 'search' | undefined`. Opened by the collection page as a full-screen `AppDialog`
  (`FULL_SCREEN_DIALOG_PANEL = 'scan-screen-panel'`, never a phone sheet).
- **Dialogs over the scanner (SCAN-004, H-1782, v1.112):** `closeWith(ref, under)` (`shared/dialog/close-with.ts`) closes `ref` with no
  answer as soon as the dialog `under` it starts to close, and returns `ref`. The scanner's sheets, the extra copies dialog,
  "Discard your list?" and the review use it.
- **Back with stacked dialogs (`shared/dialog-history.ts`, H-1755, v1.112):** a dialog that closes while its history entry lies under
  another dialog's leaves the entry; it is taken off as soon as the one above it has gone. So one Back closes one dialog and no
  Back does nothing. `trackDialogBack` keeps its signature.
- **Session list (SCAN-063):** `sessionStorage['rift.scan-list.<uid>']` = `{ v: 1, lines: [{ p: printingId, n: count, f?: 1, pr?: 1 }] }`,
  1 ≤ n ≤ 99, order kept. Cleared on Start over, Discard, a written Add, SCAN-004 (sign-out or the collection
  becoming unavailable) and by `BrowserStores.clearAll()` (SYNC-091, every `rift.scan-list.*` key); H-1255: also when another tab signs out
  or switches account (a `storage` event that drops the account in `rift.syncLog`, or a cleared localStorage), and on
  app load every key but the signed-in account's (`clearOtherScanLists`, `accountLeft`, `signedInUid` in `scan-list.ts`).
- **Chime choice (SCAN-044):** `localStorage['device-scan-chime']` = `on` | `off`, written only on toggle; outside the
  `rift.` prefix so sign-out keeps it. **Sounds (SCAN-042, RJ 2026-12-11):** `Chime.play('confirmed')` on a confident
  lock = C6, E6, G6 (1047, 1319, 1568 Hz) at 0, 70, 140 ms; `Chime.play('choose')` when the picker opens = 880 Hz then
  1320 Hz at 90 ms. Sine, 10 ms attack, exponential decay, gain 0.1. A pick from the picker plays nothing more.
- **Add menu:** `AddAction` adds `'scan'` and `'checklist'` (H-1101); `addMenuItems(camera = cameraAvailable())` returns
  five pills when `navigator.mediaDevices.getUserMedia` exists, else four (COLL-131 (a)).
- **Review (IMP-084):** `ImportDialogData.scan?: { prepared: PreparedImport, rows: ScannedRow[] }` with
  `ScannedRow { printingId, name, label, count, foil?, promo?, word? }`. Opens on the review (Add only), lists "Scanned cards", and closes with
  `'committed'` after a written Add or `'back'` (nothing written; the scan screen keeps its list and restarts the camera).
  The commit is the existing Owned Cards Import Add (one write, one Undo).

## TCGplayer prices: `syncTcgPrices` and `prices/tcgplayer` (SPEC-021 0.3.0 PRICE-001…025, PRICE-031, PRICE-033, PRICE-061, PRICE-030, PRICE-041, PRICE-100, PRICE-110, PRICE-111; ADR-0016; H-1512; v1.90)
- **Scheduled function** `syncTcgPrices` (`functions/src/price-sync.ts`, exported from `index.ts` in its H-1512 block), region `us-south1`, cron `0 21 * * *` in `UTC`, every day at 21:00 UTC (PRICE-010; daily since v1.99, H-1620), no retries, 300 s, 512 MiB. Not callable; nothing in the browser calls it or TCGCSV.
- **Run** (`runPriceSync(deps)`, every effect injected): GET `https://tcgcsv.com/last-updated.txt`; if that time is not after the stored `buildAt` of **both** documents (a missing one never skips; with an unusable stand-in list the price document alone decides; v1.106), log `syncTcgPrices skipped: not newer` and stop (1 request, no write). Else GET `/tcgplayer/89/groups`, then per group `/{groupId}/products` and `/{groupId}/prices`, one at a time, at least 150 ms between request starts, header `User-Agent: RiftBuilder/1.0.0` (`PRICE_SYNC_VERSION`). Any non-2xx, network error, non-JSON body, `success: false`, unreadable timestamp or zero groups: log `syncTcgPrices failed, nothing written` with `{ url, reason, requests }` and write nothing (PRICE-013). A failed read of the stored documents stops the run the same way and logs `{ document, reason, requests }` (v1.106). A fault in the stand-in step never stops the prices: see "Stand-in list". Otherwise one transaction with a `set()` of each whole document (this one and `prices/standins`) and one log entry `syncTcgPrices written` with `{ tcgcsvBuild, groups, productsRead, singlesRead, linked, nameMismatch[], noMatch[], sharedProduct[], unlinkedProducts, requests, standIns }` (PRICE-014; `standIns` in "Stand-in list").
- **Document** `prices/tcgplayer` = `TcgPriceDoc` (repo-root `shared/tcg-prices.ts`, also `TCG_PRICE_DOC_PATH`, `TCG_PRICE_SCHEMA_VERSION`): `{ schemaVersion: 1, enabled, source: 'tcgcsv', categoryId: 89, currency: 'USD', buildAt, syncedAt, p: Record<printingId, { id, n?, f? }>, stats: { linked, nameMismatch[], noMatch[], unlinkedProducts, requests } }`. `buildAt` and `syncedAt` are ISO strings in UTC (`"2026-12-14T20:06:31.000Z"`; TCGCSV's `+0000` form is normalised). `n` / `f` = Normal / Foil `marketPrice` rounded to cents once, absent when null (PRICE-041 keeps `{ id }`). `enabled` is kept as stored (true on the first write, PRICE-100); the function reads it again inside the write's transaction, so a change made during a run is kept (H-1766). Id lists sorted. Example: `p["OGN-099a/298"] = { "id": 652799, "f": 2.35 }` (made-up price; the id and number are the real [[TCGplayer Prices]] example).
- **Linking** (`functions/src/price-link.ts`, pure): `linkPrices(printings, groups)`: candidates = products of the group whose `abbreviation` is the set code with extended-data `Number` equal to the `collectorNumber`; exactly one links; pair products (`T01 // T02`) and duplicates are no match; name check on the name with all trailing `(…)` groups removed, NFD, accents dropped, lower case, letters and digits only, against `name`, `friendlyName`, `riotName`; a failed check keeps the link in `nameMismatch`; a product two printings would share links neither (PRICE-025); every product with a `Number` nobody links counts in `unlinkedProducts`. On the 2026-12-14 cache: 1,394 / 7 / 14, 412 unlinked (`functions/test/price-link-cache.test.ts`, runs only where the git-ignored cache exists).
- **Printings source:** the build (`npm run build` in `functions/`, also the deploy's predeploy) runs `lib/functions/src/tools/price-printings.js`, which writes `lib/price-printings.json` (`{ sets: { code, size }[], printings: { printingId, cardKey, setCode, collectorNumber, names }[] }`, `SnapshotRefs`; `sets` and `cardKey` are for the stand-in list, v1.106) from `data/cards.json`. A new card snapshot reaches the sync on the next functions deploy; until then new printings are no match (PRICE-042).
- **Rules** (`firestore.rules` H-1512 block, PRICE-111): `get` for anyone, signed in or not; no `list`, `create`, `update`, `delete`; the only other path under `prices/` is `prices/standins`. Tests: `web/rules-tests/prices.test.ts`.
- **Errors to the client:** none; the app treats a missing or malformed document as prices off (PRICE-101, H-1513).
- **Browser (v1.92, H-1513; v1.93, H-1541; v1.96, H-1610):** `PriceData` (`web/src/app/core/prices/price-data.ts`) reads the document through `SyncService.readPriceDoc()` (adapter `prices.read`, a public `getDoc` of `TCG_PRICE_DOC_PATH`) only when a page about to show a price calls `want()`, the user's switch is on (or nobody is signed in) and the cache is older than 24 h, or than 1 hour when that read found no document (`PRICE_NO_DOC_READ_EVERY_MS`, v1.94; a switched-off or malformed document keeps its 24 h); one read at a time; the switch turned on reads for an open page without a reload (PRICE-081); a failed read keeps the cache, no notice (PRICE-101, PRICE-112), and is tried again after 5 minutes at the earliest (`PRICE_RETRY_AFTER_MS`), after a reload, or when the switch is turned off and on. Opening the scan screen calls `want({ scanScreen: true })`, which reads inside that 5-minute wait too when no fresh document is cached (SCAN-108 (g); v1.95, H-1586); chips, also on that screen, call plain `want()` and wait. The scan screen reserves no room for prices: the strip and the list show them as soon as they are there (SPEC-020 0.6.1 SCAN-108 (h), v1.96). Cache: `localStorage['riftPrices.tcgplayer']` = `{ readAt: epochMs, doc: unknown }` (outside `rift.*`, so sign-out keeps it). `shown` = switch on and `readPriceDoc(doc)` valid with `enabled !== false`; `PriceNotice` (`core/prices/price-notice.ts`, no `SyncService` import, so the sync side stays out of the initial bundle) holds the cache and the switch (`switchOn`, first read from `rift.syncLog`) and `homeNotice` = switch on and (no cache, or the cached document valid and enabled); it never reads. Reading the document's shape: `shared/prices/price-doc.ts`. Pure rules in `web/src/app/shared/prices/prices.ts` (`copyPrice`, `chipText`, `linkChipName`, `placeTotal`, `collectionTotal`, `deckTotals`, `deckTotalOnly`, `wishlistTotal`, `deckChipText` / `deckChipName`, `attributionLine`, whole cents); the chip is `app-price-chip` (`link` / `plain` / `button`), hosts use `app-card-price` and `app-price-attribution` (`shared/prices/card-price.ts`). `app-card-price` takes `link` (default true, v1.121, H-2195): a link to TCGplayer in every card details view; the scan screen passes false and gets plain text with no name of its own.
- **Collection sorts, filter and tile chips (v1.104, H-1733):** they read the same document; see "Collection price sorts and price filter" under "Card search and filters".
- **Account switch (v1.92, H-1513, SYNC-187):** `users/{uid}.showPrices?: boolean` (`AccountDoc.showPrices?`; absent or `true` = on). Written at once (not debounced) by `RemoteStore.setShowPrices(uid, on)` = one `updateDoc` of `{ showPrices, updatedAt: client now, syncedAt: serverTimestamp() }`; read by `getAccount` into `StoredSyncLog.showPrices` (`false` only; absent = on) at the account check unless `showPricesPending` (a change not written yet, flushed at the next sync pass). `SyncEngine.showPrices()` / `setShowPrices(on)`; `SyncService.showPrices` (= `PriceNotice.switchOn`) / `setShowPrices(on)`. Rules: `validAccountUpdate` allows `showPrices` as a bool (`firestore.rules`; tests in `web/rules-tests/firestore.rules.test.ts` "SYNC-187 (b)").

## Stand-in list: `prices/standins` (SPEC-001 0.10.0 CARD-080…084, 088, 090, 093, 094; SPEC-021 0.4.0 PRICE-011, 013, 014, 140…144, 146; ADR-0017; H-1763, H-1769; v1.106, v1.108)
- **Document** `prices/standins` = `StandInDoc` (repo-root `shared/stand-ins.ts`, also `StandInEntry`, `STAND_IN_DOC_PATH`, `STAND_IN_SCHEMA_VERSION` = 1, `SPECIAL_SETS`): `{ schemaVersion: 1, enabled, source: 'tcgcsv', categoryId: 89, buildAt, syncedAt, s, was, promo }`. `buildAt` and `syncedAt` equal the price document's of the same run.
  - `s: Record<printingId, { set, number, name, cardKey, id, n?, f?, gone?: true, promo?: true }>`: `number` and `name` are TCGplayer's (`name` is never shown; `number` with block letters in upper and suffix in lower case, as Riot writes ids, corrected by CARD-094 and without a special set's prefix), `set` a Riot set code or a special set's, `id` the `productId`, `n` / `f` the Normal / Foil market price as in `TcgPrice`, absent when there is none and on a `gone` entry. The key is `<set>-<number>`, or `<set>-<number>!<cardKey>` (CARD-082); read the card from `cardKey`, never from the key. `promo: true` (v1.108, CARD-084) means the product is a promo product (group `OPP`, `PR` or `JDG`, or one of the four Worlds Bundle 2025 cards), so the printing itself is a promo; a `gone` entry keeps it. Entries are never removed. Example (invented id and price): `s["SFD-R01"] = { "set": "SFD", "number": "R01", "name": "Fury Rune", "cardKey": "fury rune", "id": 900033, "n": 0.1 }`.
  - **Special sets** (v1.108, CARD-093): `SPECIAL_SETS: readonly { code, name }[]` = `SGN` "Secret Garden", `T1A` "T1 Player Bundle", `T1S` "T1 Signature Edition", `KDA` "K/DA Couture", in display order; never Riot sets. The run finds `SGN` and `KDA` by `productId` and `T1A` / `T1S` by the prefix of the `Number`; example key `T1S-001/005`. Corrected numbers (CARD-094 (a)): 732655, 678052; only the listed wrong number is replaced, and price linking does not use it. Products named "(Serial Numbered)" give no entry and are never linked.
  - `was: Record<oldId, currentId>`: numbers changed by TCGplayer or by our own corrections (CARD-088, CARD-094 (a)); every value is a key of `s`, no key is.
  - `promo: string[]`: Riot printing ids with a promo version (a product in group `OPP`, `PR` or `JDG`, `PROMO_GROUPS`, on that printing's code and card), sorted, each once, rebuilt by every run (PRICE-146). Not the entries' `promo` flag.
- **Function side** (`functions/src/stand-ins.ts`, pure): `buildStandIns(groups, printings, sets, stored)` returns `{ s, was, promo, stats }`; `readStandInList(raw)` checks the stored document (another `schemaVersion`, no `s` or `was`, an entry without its fields or with a wrongly typed one, or a `was` value that is no entry makes it unusable).
- **A fault in the stand-in step** (an unusable stored list, `buildStandIns` throwing, or a new list that `readStandInList` finds unusable, H-1772) never stops the prices: `prices/standins` stays exactly as stored, `prices/tcgplayer` is written as usual, the error log `syncTcgPrices: stand-in list left as stored` has `{ document, reason, requests }`, and the result has `standIns: null` and `standInsSkipped: <reason>` (PRICE-013).
- **Off switch:** `enabled` is set by hand in the console. The function writes `true` only when the document or field does not exist; it reads the field again inside the write's transaction, so a change made during a run is kept (PRICE-142).
- **Run log:** `standIns: { listed, codes, gone[], wasAdded[], leftOut: { pair, noSet, name, serial }, promo }` (`listed` includes the gone ones; `promo` is a count), or `{ skipped: <reason> }` after a fault.
- **Rules** (H-1763 block, PRICE-143): `get` when signed in; no `list` or client write. Tests: `web/rules-tests/prices.test.ts`.
- **Errors to the client:** none.
- **Browser** (v1.109, H-1764, H-1769; the scanner still gets Riot printings only, through `catalog.riot`):
  - **Join:** `withStandIns(base, doc) → { view, prices }` (`shared/cards/stand-ins.ts`, pure; `base` itself without a usable list). `CatalogStandIns` (`core/cards/catalog-stand-ins.ts`, own chunk, signed-in only) applies it in `CardData.loadSnapshotCatalog()` with the cached list, never waiting for a read; `CardData.sourceChanged` also emits when a newer list gives other printings, not for prices or dates.
  - **`Printing`** gains optional `standIn`, `imagePrintingId`, `gone`, `setName`, `setRank`, `foilOnly`, `aliasOf` (an id kept only for stored copies; it reads as that printing) and `aliasOff` (the same while the list is off). `CollectionCatalogView.riot?` is the snapshot catalog without stand-ins; legality always reads it (CARD-085). `card.printingIds` holds only stand-ins that are offered.
  - **Lookups** (`core/decks/printing-of.ts`): `printingOf(catalog, cardKey, id)` for every stored id, undefined when it resolves to none, never another card's printing; `catalogId` for the id to price; `sameAsId` and `copiesOfPrinting` to add up copies under several ids of one printing (CARD-088); `codedPrintings(catalog)` for code lookups. Text never shows an id's part from `!` (CARD-082).
  - **Prices:** `PriceData.doc()` includes the stand-ins' own prices (PRICE-144); its reads are unchanged. `placeTotal`, `collectionTotal` and `deckTotals` take an optional `idOf(cardKey, copyKey)`.
  - **List reads:** `StandInData.mayReread()` and `reread(ids)`: one early re-read for stored ids that resolve to nothing, each id at most once per 24 hours (PRICE-145); `changed` emits after a read that ended well. `CardData.checkPrintings(lines: { cardKey, copyKey }[])` does the same for a trade's lines (H-1776): the trade pages call it with the trade's and its rounds' lines.

## Changelog
Oldest first; the 3 newest entries stay here.
- v1.102 (2026-12-23, H-1710): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.6.4 (was 0.6.3): SCAN-052 (e), AC 170 (RJ Q60, option B), the picker for a full code read only in one filter, below confidence 60, with no name; new reason `PICKER_REASONS.lowConfidence` (Open question 34 (h) defaults: the reason line, nothing added until a choice, the partial-code kind of sheet, not asked again until the card has left). AC 171 (H-1567) needs no code; its test is in `scan-decider.spec.ts`.
- v1.103 (2026-12-23, H-1641): no endpoint, document or rules change. New section "In-app foil marking": `Copies.setFoil`, `planSetFoil`, the card dialog's `foil` / `onSetFoil` / `shownHere` data, `hasNonFoilVersion`, scan rows keyed by (printing, kind) with `moveFoil`, kept-list `f: 1`, `ScannedRow.foil`, `listToImport` marks. Pins: SPEC-003 0.39, SPEC-020 0.7.0, SPEC-021 0.2.8 (SPEC-007 0.47, SPEC-005 0.49 in the new section). "Camera card scan" moves from SPEC-020 0.6.5 to 0.7.0 (adds SCAN-160…166 and SCAN-164; dev's SCAN-028 (c) to (e), SCAN-052 (e) and SCAN-053 at 99 unchanged). Numbered v1.103 at the merge with `dev` (was v1.100 on the H-1641 branch; v1.100 to v1.102 are H-1607, H-1577, H-1710).
- v1.104 (2026-12-24, H-1733): no endpoint, document or rules change. New subsection "Collection price sorts and price filter" under "Card search and filters": two price sorts, the price range and toggle with their URL keys, `app-card-search` inputs `price` / outputs `priceChange`, `cleared`, the price chip on Collection tiles (SPEC-007 0.48, SPEC-021 0.2.9).
- v1.105 (2026-12-24, H-1765): no endpoint, document or rules change. "In-app foil marking": `Copies.setMark`, `planSetMark`, `markCount` replace `setFoil`, `planSetFoil`, `foilCount`; the card dialog's `promo` and `onSetMark`; `hasPromoVersion`; `hasNonFoilVersion` by SPEC-007 0.49.
- v1.106 (2026-12-24, H-1763): new document `prices/standins` (`StandInDoc`, `shared/stand-ins.ts`) written by `syncTcgPrices` in one transaction with `prices/tcgplayer`, whose shape and content do not change; signed-in `get` only. New section "Stand-in list". The run skips only when both documents are current; a fault in the stand-in step leaves the list as stored and never stops the prices.
- v1.107 (2026-12-24, H-1765): no document or rules change. The app reads `prices/standins`: `StandInData`, `SyncService.readStandInDoc`, browser cache `riftPrices.standins` (section "In-app foil marking").
- v1.108 (2026-12-24, H-1769): `prices/standins` entries gain `promo?: true` and may have a special set's code in `set`; new shared `SPECIAL_SETS`; corrected numbers, no serial-numbered products, and `leftOut.serial` in the run log. `schemaVersion` stays 1; `prices/tcgplayer` does not change.
- v1.109 (2026-12-24, H-1764, H-1769): no document or rules change. The app joins `prices/standins` to the card snapshot: section "Stand-in list", **Browser**. New optional `Printing` fields, `CollectionCatalogView.riot`, `printingOf` and its helpers. The CSV export writes `T1A` and `T1S` codes and keeps the code of a copy whose printing isn't known (SPEC-003 IMP-055 rule 5a).
- v1.110 (2026-12-24, H-1780): no endpoint, document or rules change. "Camera card scan": the same card back to back (SPEC-020 0.8.0 SCAN-167 to SCAN-172).
- v1.111 (2026-12-25, H-1811, H-1776): no endpoint, document or rules change. `sendable` takes an optional `catalog`; `prefillFromQuery` takes the other ids of the linked printing before other printings; `CardData.checkPrintings`; the trade pages, a friend's pages and the deck editor follow `sourceChanged`, which now also comes when someone signs in on an open page and the stand-ins change its cards (H-1826). "TCGplayer prices": the daily run reads the price switch again inside its write (H-1766; live after a deploy).
- v1.112 (2026-12-25, H-1765, H-1777, H-1782, H-1755): no endpoint, document or rules change. "Camera card scan" (SPEC-020 0.9.0): the scanner matches stand-ins (`ScanPrinting.standIn`, `Snap.shared`, `printingsRead`), `ScanScreenData.loadCatalog` gives `ScanCards { catalog, promo }`, `closeWith`, and Back with stacked dialogs. "In-app foil marking": promo rows in the scan list (`ScanLine.promo`, keys `~p` and `~fp`, kept-list `pr: 1`, `ScannedRow.promo` and `word`); `moveMark` replaces `moveFoil`.
- v1.113 (2026-12-25, H-1775, H-1759): no endpoint, document or rules change. Tags are read under every id of a printing (`tagTargets`, `tagIdsOn`, `SearchItem.tagTargets` instead of `tagTarget`, `excludingTags` takes `{ tags, collection, catalog }`, `ownedTargets` gives lists, `BulkDone.written`); `wishlistLeftSentence` moved to `shared/storage/wishlist-entries.ts` and replaces the trades' `wishlistSentence`.
- v1.114 (2026-12-25, H-1892): new document `users/{uid}/profile/cards` with rules; `FriendView` gains optional `profileCards`; `deleteSocialData` deletes the document. New section "Displayed cards". Deploy order: the two functions first, then the rules (SYNC-192 (h)).
- v1.115 (2026-12-25, H-1829): the guided New deck (`?step=`, `?editor=full`), the kept draft of a new deck in session storage, and the options the guide uses in Card details, the search bar and the Filters sheet. No change to stored or synced data.

History: [[API Contracts changelog]]
- v1.116 (2026-12-25, H-1104, H-1101): no endpoint, document or rules change. New section ""I own this deck" and Set checklist": `CollectionImport.commitOwnDeck`, `own-deck.ts`, the two dialogs, `app-card-count-tile`, `plus` on the count tag, and `checklistSet` in the stored view state. The Add menu has five pills, four without a camera.
- v1.117 (2026-12-25, H-1853, H-1758, H-1768, H-1911, H-1915, H-1920): no endpoint, document or rules change. "Camera card scan" (SPEC-020 0.11.0): `Decision` kind `corrected` and `ScanLoopHost.corrected?`, `ScanDecider.lateRead(read, now, frameAt?)`, `SCAN_TUNING.nameLead` and `promoTick` (off), `showsPromo`, `LockEvidence.promo?`, and the filters' order in `JobPlanner.next`.
- v1.118 (2026-12-25, H-1980): no endpoint, document or rules change. Release entries may have `features` (`ChangelogFeature`); the bullets of such an entry show as the last row, `OTHER_SMALL_THINGS`; the What's new dialog has `WHATS_NEW_LEAD` under its title. SPEC-012 0.4.0.
- v1.119 (2026-12-25, H-1919, H-1914, H-1918): no endpoint, document or rules change. "Camera card scan" now follows SPEC-020 0.12.0 (was 0.11.0): `changedTiles(a, b, dx?, dy?, most?)`, `onlyShifted`, `SCAN_TUNING.shake`, `Lock.frameAt?`, `lateRead`'s `pic?`, and what `ScanDecider.picture` and `lateRead` no longer count.
- v1.120 (2026-12-26, H-2071, H-2072, H-2100 to H-2104): no endpoint, document or rules change. `SerialQueue.together`, the `queue` argument of the stores' saves, and `Copies.writeWithCollection` as one job that checks first that nothing changed since the import was planned (`ChangedMeanwhileError`; SPEC-003 0.47, SPEC-015 0.16). `data/banlist.json` `2026-12-26.1`: Fight or Flight on the 2v2 list.
- v1.121 (2026-12-26, H-2195, H-2196): no endpoint, document or rules change. Only the price in card details is a link to TCGplayer: `link` on `app-card-price`, `muted` on `app-price-chip`; `tabStop` and the `--price-chip-hit`, `-hover-bg`, `-active-bg` and `-trail-size` hooks are gone (SPEC-021 0.5.0, SPEC-007 0.64, SPEC-020 0.13.0). A bulk move can skip the copies in decks: `chooseDialog`, `ChoiceDialogData.other`, `spreadOutsideDecks` (SPEC-007 0.65, SPEC-015 0.18).
