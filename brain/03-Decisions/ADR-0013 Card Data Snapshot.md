---
tags: [adr, cards, hosting]
status: accepted
date: 2026-12-08
---
# ADR-0013: Card Data Snapshot

## Summary
**Accepted (RJ 2026-12-08: "Accept ADR-0013"):** the web app reads its cards from a **static snapshot of Riot's data** (`data/cards.json`), made by
our own ingest from `riftbound-content-v1` and bundled with the web build, the same way `data/banlist.json` is.
No card server, the key stays on RJ's PC, and card images are linked to Riot, never copied. This settles the card
part of [[ADR-0004 Hosting (Deferred)]]. Approved in H-940.

## Context
- **RJ, 2026-12-08:** "we got the Riot API key". The key works: the live `riftbound-content-v1` response came back
  (HTTP 200, 3.6 MB, `data.version` 1.5.21, `lastUpdated` 2026-12-07, 6 sets, 1,415 cards). It is saved in
  `data/raw/` (git-ignored).
- **RJ, 2026-12-08:** "let's link the two together. should we create our own local card data for it?" RJ then said
  "Yes, go ahead" to writing this ADR and filing the board items.
- Constraints ([[Current State]]): the Riot API is the only card data source, the key stays server-side only,
  Riot data only (no curated alias or date tables).
- Today the app fetches the catalog from the `/api` server in `services/` (`web/src/app/core/cards/card-data.ts`),
  which is built but not hosted ([[ADR-0004 Hosting (Deferred)]]). On the live site cards come from test data.
- The ingest (`npm run ingest:cards`) already turns the Riot response into our own catalog format and writes
  `data/cards.json`. Against the live response it fails (`response.sets is missing or not an array`): it was built
  on the invented fixture, while the live response wraps the sets in `data.sets` and uses other field names
  (`cardTypeIds`, `domainIds`, `rarityId`, `media[]`, `publicCode`). See H-021, H-941, H-942.
- A development key expires every 24 hours, so CI can't refresh the data until the production key (H-011).
- Policy (from [[Card Data & Images]], [[Riot Developer Rules]], as of 2026-11-23): only Riftbound assets that
  come from the Riot API may be used; no explicit rule on caching or hotlinking; the API Terms require deleting all
  Game Information if the agreement ends. Storing a snapshot is already App Note question (c) in H-011.

## Options
- **A. Static snapshot bundled with the web build (recommended).** RJ runs the ingest on his PC; the generated
  `data/cards.json` is committed and loaded by the app as a lazy chunk. No server, no cost, the key never leaves
  RJ's PC. Updates need an ingest run and a deploy.
- **B. Host the `/api` server** (Cloud Functions or Cloud Run) that reads the snapshot or calls Riot. A server to
  run, secure and pay for, with the same data in the end; the key would live in Secret Manager.
- **C. Call Riot from the browser.** Not allowed: the key would be public.

## Decision
Option **A** (RJ 2026-12-08: "Accept ADR-0013", accepting it as written, its two defaults below included).
1. **Source:** `riftbound-content-v1` only, normalized by the ingest into our own catalog format
   ([[Card Data Model]]). Nothing is written by hand; no data from any other source.
2. **File:** the ingest writes `data/cards.json`; it is **committed** (now git-ignored) so builds and CI see it.
   `data/raw/` stays git-ignored.
3. **App:** `card-data.ts` loads `data/cards.json` as a lazily loaded chunk, as it does for `data/banlist.json`,
   in place of the `/api` fetch. Test data mode stays as it is.
4. **Images:** linked to Riot's address for each `media[]` entry, never downloaded, copied or re-hosted. The base
   address for the relative `media[].url` (`media/en/…png`) is not known yet (H-021).
5. **Refresh:** RJ runs the ingest when Riot's `lastUpdated` changes, then commits and deploys. Once the production
   key arrives, a scheduled CI job can run it (key in a CI secret). Not before.
6. **Ending:** if Riot's agreement ends, remove `data/cards.json` and redeploy.
7. **`services/` `/api`:** kept for local use and tests, not hosted. ADR-0004 stays deferred for anything else.

## Consequences
- The snapshot is about 1,400 printings; the file size is checked when built (load it lazily, only where cards
  are shown).
- Cards change only when someone runs the ingest and deploys; the app shows the snapshot's `lastUpdated`
  (spec decides where).
- H-011's App Note asks Riot about keeping this snapshot (question (c)) and about image hotlinking (question (a)).
  If Riot says no to a stored copy, switch to option B.
- Work: H-021 (researcher: live payload against the official docs), H-941 (spec-writer: [[Card Data Model]] live
  shape and the snapshot contract), H-942 (builder: ingest for the live shape, commit the snapshot, app reads it).

## Settled with the ADR (RJ 2026-12-08: "Accept ADR-0013", as written)
- Commit `data/cards.json` to git (default) or build it in CI later only.
- Show "Card data as of <date>" somewhere in the app (default: yes, place decided in the spec).
