---
tags: [spec]
id: SPEC-001
version: 0.6.5
status: review
depends_on: []
research: ["[[Riot Content API Live Shape]]", "[[Card Data & Images]]", "[[Sets]]", "[[Deck Construction Rules]]", "[[Collection Import Formats]]", "[[Riot Developer Rules]]", "[[Riot App Application]]", "[[Ban List]]"]
decisions: ["[[ADR-0005 MVP Product Defaults]]", "[[ADR-0006 Two Imports - Collection and Decks]]", "[[ADR-0013 Card Data Snapshot]]", "[[ADR-0008 Keyword Glossary Source]]"]
as_of: 2026-12-09
---
# SPEC-001: Card Data Model

## Summary
> Read this first. Full detail below only if needed.

**Purpose:** how the **live** Riot `riftbound-content-v1` response becomes printings and playable cards in `data/cards.json` (the static snapshot of [[ADR-0013 Card Data Snapshot]]); the source of truth for card shapes in every other spec.

**0.6.4 (H-1006, 2026-12-09; text only):** CARD-058 (d3) and AC 20 no longer say a collection CSV "still holds `epic`" (the export has no rarity column); they say no export writes a display name in place of a stored slug (follows from IMP-055); the clause about a future slug column is *default, proposed*. No builder change.

**0.6.3 (H-996, 2026-12-09; display only, no data change):** CARD-058 (d). RJ, chat: "Yes keep it consistent. Any others like that also capitalize" (rarity capitalised like domains, and any other label showing a slug). *Default, proposed* (not RJ's words): the one function `slugDisplayName`, the per-value list (rarity, printed type, variant options, Riot tags, illustrators), tags as first letter only (`Masteryi`) in rule-check messages (Open question 26), slugs kept in storage, URLs and exports, case-insensitive matching. AC 20. Builder: H-996 follow-up.
- **CARD-058 (d2) (v0.6.5, H-1003; RJ 2026-12-09, chat: "No filters needed to select. Only by searching for it. Allow "master yi" to search for masteryi" and "Only the tags that will be included in the filters are the user created tags"): Riot tags are shown in no filter any more; they are found only by searching.** RJ's words give that. *Default, proposed* (Open question 26): the first-letter-only form (`Masteryi`) stays in the rule-check sentences that name a champion tag (LEGAL-004, LEGAL-007), which his words do not address. Display and search only here; the filter removal is [[Card Search and Filters]] SEARCH-017. AC 20 follows.

**0.6.2 (H-979, 2026-12-09, RJ; display only, no data change):** new CARD-058 and AC 19: one mapping for how a domain / rune name is shown (first letter capitalised: Chaos, Body, Calm, Fury, Mind, Order; stored slugs stay lower-case) and how the Card Type label is derived (`Champion Unit` = `unit` + `isChampionUnit`), plus what the `C` pip means in a Power line (one Power of the card's own domain). Builder: H-980.

**0.6.1 (H-955, H-954, 2026-12-09, RJ):** battlefields stay in the portrait card frame, letterboxed (CARD-056, Open question 24 closed); image alt = card name, empty where the name is visible beside it (CARD-057).

**0.6 (H-948, 2026-12-09): card images.** The image base is `https://map.rgpub.io/public/riftbound/latest/` ([[Riot Content API Live Shape]] L28: named by RJ in chat on 2026-12-09 and checked by the orchestrator's GETs; Riot's own domain, but no Riot document names it). CARD-055: image URL = base + `media[].url`; the base is a committed default that `RIOT_MEDIA_BASE_URL` can override (*default, proposed*). CARD-056: the shown card image is `card_image_mockup` (**RJ 2026-12-09**); `illustration` is kept as the art-only image. Open question 18 closed; 24 (landscape battlefields, closed 0.6.1) and 25 (versioned paths) new.

**0.5 (H-941 part b, 2026-12-08): the model now describes the live payload, not the invented fixture.** Facts come from [[Riot Content API Live Shape]] (L1-L22, live payload `data.version` 1.5.21, `lastUpdated` 2026-12-07T17:46:38Z) and from counts the spec-writer ran on the same saved payload on 2026-12-08 (marked "payload count, spec-writer"). Every rule chosen here that no source settles is *default, proposed* and listed in the Open questions for RJ.
- **Input (CARD-009):** `{data:{game, version, lastUpdated, sets:[{id, name, longName, size, cards[]}]}, metadata}`; the reader unwraps `data`. `source.lastUpdated` = `data.lastUpdated` verbatim (CARD-062), so COLL-124 "Card data as of" reads it through `catalogVersion`. Snapshot `schemaVersion` becomes `'0.3'`.
- **Printing identity (CARD-010, CARD-011):** every card entry is its own printing, keyed by Riot `id` (= `publicCode`). `Printing.collectorNumber` is the part of `id` after `SET-` (`205a/298`, `310*/298`, `SP2/005`, `R01a`, `T01`), **never** Riot's numeric `collectorNumber`, which drops the suffix. CARD-037 gains a **prefixed** form (`R01a`, `T01`); CARD-036 `lookupPrinting` accepts every live id form.
- **Card identity (CARD-012, CARD-018, *default, proposed*):** printings group by Riot `name` + `subtitle`. The canonical name is `name` alone, except for **champion units**, where it is `"<name>, <subtitle>"` (`Kai'Sa, Survivor`). Payload count: 1,108 groups, 1,108 distinct `cardKey`s, no collision; 88 of 91 decklist names in our notes resolve. Name alone is not enough (three Kai'Sa units, L13). That reprints are the same card is **`unverified`** (111 groups have reworded text).
- **Legends are named by title only** in the payload (`Daughter of the Void`, tag `kaisa`), while decklists write `Kai'Sa, Daughter of the Void`: CARD-039 (*default, proposed*) lets a name lookup find a Legend by `"<champion name>, <legend name>"`, built from Riot data only. Open question 20 for RJ.
- **Flags from `superTypeIds` (CARD-026, CARD-027, CARD-046, CARD-047):** `champion` + `unit` → `isChampionUnit`; `signature` → `isSignature`; `token` → `category: 'token'`; runes are `cardTypeIds: ['rune']` + `basic` (30, all basic: SPEC-009 open question 2 / H-099 answered on the research side). `championTag` = the one `tagIds` entry that names a champion (CARD-026, *default, proposed*). The `recordType` value "Signature" on `*` printings is a **printing variant**, not `isSignature`.
- **Domains (CARD-025):** from `domainIds`; `colorless` means no domain (`[]`); an empty list means unknown (`null`). `colors` is **not used** (kept in `extra`).
- **Variants (CARD-040, CARD-041, CARD-045):** rule list v1 from `recordType` and the id: `base`, `alt-art` (`a`), `overnumbered` (`*`, or number above set `size`), `special-alt` (`SPn/00m`), `ultimate`; `recordType` kept verbatim.
- **Stats (CARD-028):** `energy`, `might`, `mightBonus` numbers; `cost` and `powerPips` kept as Riot's pip strings; `power` = the pip count (*default, proposed*, meaning of the pip **`unverified`**).
- **Images (CARD-005, CARD-055, CARD-056, 0.6):** linked to Riot, never copied: URL = `https://map.rgpub.io/public/riftbound/latest/` + `media[].url` (L28). The card image is `card_image_mockup`, the full printed card (all 1,415; RJ 2026-12-09); `illustration` (art only, 1,166) is stored too. Battlefields are landscape images shown letterboxed in the portrait frame (CARD-056, 0.6.1).
- **Keywords:** the live payload has none; `keywords` is always `[]`; SPEC-011 0.3.2 finds a card's keywords and their reminder text in `text` (a bracketed term directly followed by a reminder in parentheses), not in this field, and `keywords[]` wins if Riot ever fills it ([[ADR-0008 Keyword Glossary Source]], option A2; SPEC-011 KW-004, KW-031); nothing in the data model changes.
- **SAMPLE (CARD-044):** no marker in the live payload (L17); H-641 stays blocked; no printing is treated as SAMPLE.
- **Set order (CARD-071):** the payload returns sets in alphabetical code order (OGN, OGS, RAD, SFD, UNL, VEN), not release order ([[Sets]]); CARD-071 keeps API order as the rule and asks RJ (Open question 13).
- Unchanged from 0.4: CARD-030 `nameKey`, CARD-034 optional leading article, CARD-038 name search, CARD-013 matching by `cardKey`, CARD-016 `defaultPrintingId`, CARD-068 `catalogVersion` form.

**Shared types:** `CardSnapshot` (the file) · `CardSet` (code, title, `size`, `setOrder`) · `PlayableCard` (one card, gameplay fields) · `Printing` (one physical version) · `CardCategory`, `VariantKind` (enums) · `CardLookup` (lookup result) · `cardKey` / `catalogVersion`.
**Consumers:** [[Deck Legality]], [[Collection Import]], [[Tournament Deck Catalog]], [[Your Decks Ownership View]], [[Deck Import]], [[My Collection]], [[Card Search and Filters]], [[Keyword Explanations]]; delivery to the web app: [[API Contracts]] "Card snapshot in the web app".
**Still BLOCKED or open:** preview flags (CARD-006, CARD-008: nothing in the payload marks preview); promo sets and `ARC` (not in the payload as of 2026-12-08, CARD-023, CARD-023a); SAMPLE marker (CARD-044); external IDs (CARD-050, H-011).

## Purpose
Define how Riftbound cards are represented in the app: the **printing** (one physical card version
with an official ID, set, collector number and variant) and the **playable card** (all printings of one
card, which is the key for copy limits and for matching collections to decklists). Define the ingestion
contract from the live Riot API response (`riftbound-content-v1`) into the versioned snapshot
`data/cards.json` (committed, read by the web app, [[ADR-0013 Card Data Snapshot]]), the name-normalization
rules used for matching, and how the model absorbs new sets and new card properties.

This spec is the contract for H-942 (ingest) and the **source of truth for card shapes** used by
SPEC-002 (legality), SPEC-003 (collection import), SPEC-004 (tournament catalog), SPEC-005 (Decks:
ownership view), SPEC-006 (deck import), SPEC-007 (Collection, which uses `printingSortKey` as its
default order) and SPEC-014 (search and filters). Per [[ADR-0005 MVP Product Defaults]] it holds **Riot
data only**: no hand-curated alias, release-date or external-ID tables.

## Definitions
- **Riot API**: `GET /riftbound/content/v1/contents?locale=en`, regional routing AMERICAS / ASIA / EUROPE
  ([[Riot Content API Live Shape]] L21). The **live** response shape is CARD-009 (L1-L3); it differs from Riot's
  documented DTOs (docs-vs-live table in the research note; the live payload wins).
- **Printing**: one entry in a set's `cards[]`, identified by the Riot `id`. Base, Alt Art (`a`), Overnumber,
  Overnumber + Signature (`*`), Special Alt (`SPn/00m`) and Ultimate versions are separate entries with their own
  `id` and `media` (L10, L11).
- **Riot name / subtitle**: the card's `name` and `subtitle` strings as Riot returns them. For a champion unit the
  subtitle is its title (`Kai'Sa` / `Survivor`); for a Signature card it is the champion's name (`Icathian Rain` /
  `Kai'Sa`) or `""`; four OGS Legends have `Starter`; every other card has `""` (payload count, spec-writer, 2026-12-08).
- **Identity pair**: (`name`, `subtitle`), compared verbatim. Printings with the same pair are one playable card (CARD-012).
- **Canonical name**: the display name of a playable card, built from Riot data only (CARD-018): `name`, or
  `"<name>, <subtitle>"` for a champion unit.
- **Name key** (`nameKey`): the normalized form of a name used for lookups and matching (CARD-030…CARD-033).
- **Loose key** (`looseKey`): `nameKey` with one leading article token (`a ` or `the `) removed (CARD-034). It is never a `cardKey`.
- **`cardKey`**: the key of a playable card, `cardKey = nameKey(canonical name)`. It is the only identifier for
  playable cards; there is no `cardId`. All specs reference cards by `cardKey`.
- **Unknown (`null`)**: a gameplay attribute whose source is not verified or is missing in the payload. `null`
  means "not known", never "false" or "none" (CARD-029).
- **Category**: a normalized lower-case deck-building role derived from `cardTypeIds` and `superTypeIds` (CARD-024).
  Rules in SPEC-002 use `category`, not `type`.
- **Collector number**: the part of a printing's `id` after `<SET>-` (e.g. `205a/298`). **Collector key**: its
  normalized form for set + number lookups (CARD-037).
- **Set size**: Riot's `sets[].size`, the count after the slash in ids (`298` for OGN, L2). A number above it is
  overnumbered.
- **`catalogVersion`**: the identifier of one snapshot's card data (CARD-068).
- **`printingSortKey`**: the normative default order of printings (CARD-070).
- **Variant**: what distinguishes printings of one card (CARD-040). Riot states it in `recordType[]` and in the id
  suffix. Overnumbered is expressed only as `variant.kind === 'overnumbered'`.
- **Snapshot**: `data/cards.json`, written by the ingestion job from one Riot response.
- **Public code**: Riot's `publicCode`, equal to `id` on all 1,415 cards (L10).
- **Media**: Riot's `media[]` entries `{type: "image", url, name}` with a **relative** `url` (`media/en/<code>.png`)
  and `name` `card_image_mockup` (all 1,415 cards) or `illustration` (1,166) (L19).
- **Media base**: the address put in front of a relative `media[].url`: `https://map.rgpub.io/public/riftbound/latest/`
  (L28, 2026-12-09).

## Requirements

### Source, secrets, compliance
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-001 | MUST | All card data and card images used by the app come only from the Riot API `riftbound-content-v1`. No Riftcodex, RiftHunt, Card Gallery scraping or other third-party card source feeds `data/cards.json`. | [[Card Data & Images]] #3; [[Riot Developer Rules]] #7; [[ADR-0013 Card Data Snapshot]] |
| CARD-002 | MUST | The Riot API is called only by the ingestion job on RJ's PC (later CI with a production key, ADR-0013 point 5). `RIOT_API_KEY` is read from the environment (`.env`), sent only as a request header, and never appears in `data/`, logs, error messages, the `services/` API responses, or the Angular bundle. | [[Riot Developer Rules]] #2; [[Riot App Application]] |
| CARD-003 | MUST | The Angular app never calls the Riot API. It reads card data only from the committed snapshot `data/cards.json` (lazy chunk, [[API Contracts]] "Card snapshot in the web app"); the `services/` `/api` server is local-only. | [[ADR-0013 Card Data Snapshot]] points 3, 7 |
| CARD-004 | MUST | Card text fields hold the official English text from the API (`locale=en`) unchanged. The app does not rewrite, translate or paraphrase card text. Building the canonical name from `name` and `subtitle` (CARD-018) joins two Riot strings and changes neither. | [[Card Data & Images]] #3 |
| CARD-005 | MUST | Card images are **linked** to Riot's address for each `media[]` entry (CARD-055). The pipeline and the app never download, copy, re-host or transform image files. With the base known (0.6) this still holds: the snapshot stores addresses only, `data/` holds no image file, and the browser loads each image from Riot's host. | [[ADR-0013 Card Data Snapshot]] point 4; [[Card Data & Images]] #7 |
| CARD-006 | MUST | `isPreview: boolean \| null` stays `null` for every card: nothing in the live payload marks preview or unreleased cards (L17; `newUntil` is not read as a preview flag, its meaning is inferred only, research Open question 6). BLOCKED: no source. | [[Riot Content API Live Shape]] L17 |
| CARD-007 | MUST | The snapshot can be deleted and rebuilt entirely from the API (no hand-edited card data mixed into it), so all Riot game information can be removed if the API agreement ends. | [[Card Data & Images]] #7; ADR-0013 point 6 |
| CARD-008 | MUST | Each `CardSet` has `releaseStatus: 'released' \| 'preview' \| null`, from the API only. The live payload has no set status field (L2), so it is `null` for every set. No curated release-date or status table exists. BLOCKED: no source. | [[ADR-0005 MVP Product Defaults]] #4; L2 |
| CARD-009 | MUST | **Live input shape (0.5).** The job reads `{data: {game, version, lastUpdated, sets[]}, metadata: {version, updatedAt, language}}`. It unwraps `data`; `metadata` is read for nothing and is not reported as new. Each set is `{id, name, longName, size, cards[]}`; each card carries the fields of L3 (all 1,415): `id, collectorNumber, setId, name, description, cardTypeIds[], recordType[], colors[], flavorText, altText, tagIds[], stats{}, media[], domainIds[], availableInProductIds[], rarityId, superTypeIds[], illustratorIds[], orientation, publicCode, newUntil, subtitle`, optional `watcherText`, `effect`, `watcherEffectText`. There is **no `keywords`** and **no `art`** (L4). A response without `data.sets` (array) or `data.lastUpdated` fails the run (CARD-064). The old flat fixture shape is not supported; fixtures move to the live shape (H-942). | [[Riot Content API Live Shape]] L1-L5 (live payload, 2026-12-08) |

### Printings and playable cards
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-010 | MUST | Each card entry becomes exactly one `Printing`, keyed by the Riot `id` (`printingId`), **never** by `collectorNumber` (Riot's number drops the `a`/`*` suffix and the `SP` block, so it is not unique in a set: `OGN-205/298` and `OGN-205a/298` both have 205). `printingId` is unique across the snapshot; a duplicate fails ingestion. If `publicCode` differs from `id`, the report lists `public-code-mismatch` (none on 2026-12-08, L10). | L10 |
| CARD-011 | MUST | Each printing stores `setCode` (the enclosing set's code, CARD-020; a card whose `setId` differs is reported as `set-id-mismatch`, none on 2026-12-08), `collectorNumber` = the `id` with its leading `<setCode>-` removed, verbatim (`205a/298`, `310*/298`, `303/298`, `SP2/005`, `R01a`, `T01`), its parsed `collector` (CARD-037), `rarity` (CARD-013a), `variant` (CARD-040), `recordTypes` (Riot `recordType`, verbatim, order kept), `orientation` (verbatim), `newUntil` (verbatim or `null`), `altText` (verbatim, usable as the image's alt text), `illustratorIds` (verbatim slugs), `media` and `art` (CARD-055). Riot's numeric `collectorNumber` is kept only in `extra` (CARD-063, not reported as new). If `id` does not start with `<setCode>-`, ingestion fails naming the id. | L2, L3, L10, L19 |
| CARD-012 | MUST | **Card identity (0.5, *default, proposed*; RJ to confirm, Open question 19).** Printings are grouped into one `PlayableCard` per **identity pair** (`name`, `subtitle`), compared verbatim. `PlayableCard.cardKey` = `nameKey(canonical name)` (CARD-018). Every printing references its card via `cardKey`. **Evidence:** name alone is **not** enough: Kai'Sa has three different champion units (`Survivor`, `Evolutionary`, `Rebel`; L13). That all printings of one pair are the same card is **`unverified`**: payload count, spec-writer: of 1,108 pairs, 111 have printings whose `description` differs in wording (e.g. `Sona` / `Harmonious` OGN-073 vs VEN-SP2/006; `Leona` / `Determined` OGN-238 vs VEN-184 without reminder text), 4 more differ in whitespace only, and none differ in `cardTypeIds` or `domainIds`. These read as reprint re-templating, which CARD-015 handles; nobody has confirmed it. | L13; payload count, spec-writer, 2026-12-08 |
| CARD-013 | MUST | Copy-limit counting and collection/decklist matching use `cardKey` only, never `printingId`, set or variant. Owning `N` copies across any printings of a card counts as owning `N` of that card. | [[Deck Construction Rules]] #5; [[Collection Import Formats]] (Conflicts) |
| CARD-013a | MUST | `Printing.rarity` = Riot `rarityId` verbatim (lower case: `common`, `uncommon`, `rare`, `epic`, `showcase`); `""` (7 tokens) is stored as `null`. | L8 |
| CARD-014 | MUST | Two champion units with the same `name` and different `subtitle` are different cards (`Kai'Sa, Survivor` and `Kai'Sa, Evolutionary`). | L13; [[Deck Construction Rules]] #5 |
| CARD-015 | MUST | Gameplay fields (`type`, `typeIds`, `superTypeIds`, `category`, `domains`, champion/signature attributes, `stats`, `tags`, `text`, `effect`, `flavorText`) live on `PlayableCard`. If printings of one card disagree on a field, ingestion keeps the value of the printing whose set is **latest in set order** (CARD-071), then first in `printingSortKey`, and reports a `field-conflict` listing the printings. A non-null value never loses to `null`. **Note:** with the API's alphabetical set order RAD sorts before SFD, UNL and VEN although it was released last ([[Sets]]), so "latest" is not "newest" today (Open question 13). | [[Sets]] #3; payload count (111 text differences) |
| CARD-016 | MUST | Each `PlayableCard` names a `defaultPrintingId`: the first printing with `variant.kind === 'base'` in `printingSortKey` order (CARD-070); if none is base, the first printing in `printingSortKey` order. Every card has at least one printing, so the value always exists. *Rationale:* SPEC-007 COLL-012 and COLL-014 (MUST) place and illustrate entries at this printing. Example: `The Boss` (Sett's Legend) has `OGN-269/298` (Base), `OGN-310/298`, `OGN-310*/298` → default `OGN-269/298`. | design choice; [[My Collection]] COLL-012, COLL-014 |
| CARD-017 | MUST | A printing keeps its own `setCode`. Whether an overnumbered or out-of-range printing makes a card legal is **not** decided here; SPEC-002 LEGAL-018 decides it from `variant.kind`. | [[Deck Construction Rules]] #13 |
| CARD-018 | MUST | **Canonical name (0.5, *default, proposed*).** `name(card)` = `"<name>, <subtitle>"` when the card is a **champion unit** (CARD-026: `superTypeIds` contains `champion` and `cardTypeIds` contains `unit`) and `subtitle` is not empty; otherwise Riot `name` verbatim. So Signature cards (`Icathian Rain`, subtitle `Kai'Sa`), the four OGS `Starter` Legends (`Dark Child`) and every other card keep `name` alone, and `subtitle` is stored beside it (CARD-019). **Evidence:** decklist notes write champions as `Kai'Sa, Survivor` and Signature cards by name alone (e.g. [[2026-11 RC Europe - 5 - CTCG DZiden - Kai'Sa]]); payload count, spec-writer, 2026-12-08: under this rule the 1,108 pairs give 1,108 distinct `cardKey`s and no `looseKey` ambiguity, and no non-champion `name` occurs with two different subtitles; 88 of the 91 distinct names in the 8 decklist notes resolve (the 3 misses are Legends, CARD-039). If two different pairs ever give the same canonical name, ingestion **fails** naming both (CARD-032). | decklist notes (official OP pages); payload count, spec-writer |
| CARD-019 | MUST | `PlayableCard.riotName` = Riot `name` and `PlayableCard.subtitle` = Riot `subtitle` (`""` stored as `null`) are kept verbatim for display and for CARD-039. | L3 |

### Sets
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-020 | MUST | Each API set becomes a `CardSet` with `code` = `sets[].id` upper-cased (live values `OGN`, `OGS`, `RAD`, `SFD`, `UNL`, `VEN`; `sets[].name` holds the same code), `name` = `sets[].longName` (the title, e.g. `Radiance`; falls back to `sets[].name` if missing) and `size` = `sets[].size` (number, `null` if absent). | L2 |
| CARD-021 | MUST | Set codes are not a fixed enum. A set code not seen before (e.g. `LGC`) is added from the API without code changes and listed in the report as `new-set`. | [[Sets]] |
| CARD-023 | SHOULD | Promo groupings are kept as ordinary sets if the Riot API ever returns them. **The live payload has none** (6 sets, no OPP, JDG, PR; L2, RiftHunt comparison point 1). A promo printing would share the `cardKey` of the same card (CARD-012, CARD-013); legality is SPEC-002's decision (LEGAL-C07). | L2; [[Sets]]; [[Deck Construction Rules]] #17 |
| CARD-023a | MUST | `ARC` is a valid set code and is not a Standard set ([[Sets]] #6, `unverified`). **The live payload has no `ARC`** (L2). Like any code it is added from the API if it ever appears (CARD-021), with no special handling; no `ARC` set is invented. | [[Sets]] #1, #6; L2 |

### Types, domains and deck-building attributes
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-024 | MUST | `PlayableCard.typeIds` = Riot `cardTypeIds` verbatim; `type` = its first entry (one entry on every card that has any, L4), or `""` when empty. `category` comes from the versioned mapping table below (version 2): `superTypeIds` containing `token` → `token` (whatever `cardTypeIds` says); else `cardTypeIds[0]` `unit`/`spell`/`gear`/`legend`/`battlefield`/`rune` → the same word; empty or anything else → `unknown`, reported as `unmapped-type`. `champion` is no longer produced (there is no champion type id; champion units are `unit` with `isChampionUnit: true`); the enum keeps it for consumers. Consumers MUST treat `unknown` like `null` (not evaluated). **Data gap:** 16 cards have `cardTypeIds: []`: 13 RAD cards (e.g. `RAD-009/167` Antagonistic Apparatus) and 3 tokens (`UNL-T04`, `UNL-T08`, `VEN-T01`) (payload count, spec-writer); the 13 RAD cards become `unknown`, the 3 tokens `token`. | L7, L8; payload count, spec-writer |
| CARD-025 | MUST | `domains: string[] \| null` from Riot `domainIds` (lower case: `fury`, `calm`, `mind`, `body`, `chaos`, `order`, `colorless`; L7). Rule (*default, proposed*): drop `colorless`; `["colorless"]` → `[]` (verified no domain, fits any identity); `[]` from Riot → `null` (unknown: 11 RAD cards, all also without `cardTypeIds`). `colorless` never appears together with another domain (payload count, spec-writer: 0 cards). Values stay lower case as Riot gives them; display capitalizes. Legends carry two domains (L16). Riot `colors[]` is **not used** (it mostly mirrors domains but has extra values such as `Blue`, `Purple`; L7) and is kept in `extra`. Supporting: community data treats battlefields' "Colorless" as no domain (SPEC-002 LEGAL-012, community-db). | L7; payload count, spec-writer |
| CARD-026 | MUST | `isChampionUnit: boolean \| null` = `superTypeIds` contains `champion` **and** `cardTypeIds` contains `unit` (349 printings). The four OGS `Starter` Legends carry `champion` too and are **not** champion units (`false`). `championTag: string \| null` (*default, proposed*): let *S* = { `slug(riotName)` of every champion unit }, `slug` = NFD, accents removed, lower case, keep only `a-z0-9`; `championTag` = the one entry *t* of `tagIds` with `slug(t)` in *S* (stored as Riot's tag verbatim). Set for Legends, champion units and Signature cards; `null` for other cards, or when no entry or more than one matches (reported as `champion-tag-unresolved`). Payload count, spec-writer, 2026-12-08: exactly one match for 145 of 145 Legend printings, 60 of 60 Signature printings, and the champion units (348 of 349 by a plain match; `OGN-109/298` Dr. Mundo's tag `dr.mundo` matches once both sides are slugged). **Riot data issue:** `OGN-235/298 Karma` is tagged `vi, ionia`, so its tag resolves to `vi`; the report lists `champion-tag-mismatch` when a champion unit's `championTag` slug differs from `slug(riotName)`. | L8, L16; payload count, spec-writer |
| CARD-027 | MUST | `isSignature: boolean \| null` = `superTypeIds` contains `signature` (60 printings: spells, gear and units, L8). Riot's `recordType` value `Signature` on `*` printings (e.g. the Legend `OGN-310*/298`) is a **printing variant**, never `isSignature` (CARD-040). Signature cards are not champion units. | L8, L11 |
| CARD-028 | MUST | **Stats (0.5).** `stats` stores: `energy`, `might`, `mightBonus` = Riot numbers or `null` when absent; `cost` = Riot `cost` trimmed, `""` → `null` (the pip string, e.g. `"5C"`; payload count, spec-writer: on all 1,144 cards that have `energy`, `cost` = `energy` followed by `power`); `powerPips` = Riot `power` trimmed (`"C "` → `"C"`), `""` → `null`; `power` (*default, proposed*) = the number of characters in `powerPips` when `energy` is a number (`""` → `0`), else `null`. **`unverified`:** that each `C` is one power pip of a generic kind (inferred from the shape only). `keywords` is always `[]` (no `keywords` field live, L4); `tags` = `tagIds` verbatim (lower-case slugs). | L6, L8; payload count, spec-writer |
| CARD-029 | MUST | **Null means unknown.** For `domains`, `isChampionUnit`, `isSignature`, `championTag`, `isPreview` and `CardSet.releaseStatus`, ingestion writes `null` unless the rules above give a value from the card's own fields; it never guesses. Every consumer MUST treat `null` (and `category: 'unknown'`) as "not evaluated". The report counts `null` values per attribute. | L7, L8; SPEC-002 LEGAL-R04 |

### Runes and tokens
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-046 | MUST | **Tokens.** A card whose `superTypeIds` contains `token` has `category: 'token'` (21 printings: OGN-271..274, SFD-T01..T03, UNL-T01..T08, VEN-T01..T06; L15). They are ordinary printings and cards in the snapshot (searchable, importable); whether a token may go in a deck is SPEC-002's decision, not this model's. Token ids may have no `/SIZE` (`SFD-T01`, CARD-037 prefixed form); 7 have `rarityId: ""` (CARD-013a). | L15 |
| CARD-047 | MUST | **Runes.** Runes are `cardTypeIds: ['rune']` with `superTypeIds: ['basic']`, one domain, `description` `""` (30 printings: OGN 12, RAD 12 `R01`..`R06` + `R01a`..`R06a`, VEN 6; L14). There is **no non-basic rune card** in the payload as of 2026-12-08, which answers SPEC-009 open question 2 and H-099 on the research side. Rune printings group by name (`Calm Rune`: `OGN-042/298`, `OGN-042a/298`, `RAD-R02`, `RAD-R02a`, `VEN-R02`), so all rune printings of a domain are one card. `RAD-R02a` has `description` `"[NO TEXT]"` where the others have `""` (a `field-conflict`, CARD-015). | L14; payload count, spec-writer |

### Name normalization (matching key)
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-030 | MUST | `nameKey(s)` is computed in this order: (1) Unicode NFKC; (2) map typographic apostrophes and quotes (`’ ‘ ʼ ´ \``) to `'` and `“ ”` to `"`; (3) map dashes (`‐ ‑ – —`) to `-`; (4) decompose (NFD) and remove combining accent marks; (5) lower-case (Unicode case fold); (6) remove every character that is not a letter, digit or space (this drops `' , - . : ! ? "` etc.); (7) collapse runs of whitespace to one space and trim. | [[Collection Import Formats]] (name matching); decklist notes |
| CARD-031 | MUST | `nameKey` is used for **lookups only**. Displays and exports always use the canonical name (CARD-018). | [[Card Data & Images]] #3 |
| CARD-032 | MUST | Ingestion fails if two different canonical names, or two different identity pairs, produce the same `nameKey` (collision), naming both cards. No silent merge. | design safeguard for CARD-013 |
| CARD-033 | MUST | A name lookup is: exact `nameKey` match first, then CARD-034, then CARD-039. Lookups that match under none return "not found"; fuzzy matching (typos, partial names) is SPEC-003's job, not this model's. | [[Collection Import Formats]] |
| CARD-034 | MUST | **Optional leading article** (v0.4; RJ decision 2026-11-25; there is **no alias table**). `looseKey(s)` = `nameKey(s)` with one leading article token, `a ` or `the `, removed; if nothing would remain, `looseKey(s) = nameKey(s)`. **Name lookup** (the one lookup used by SPEC-003 import and SPEC-006): (1) if `nameKey(s)` equals a card's `cardKey`, that card is `found` and step 2 never runs; (2) otherwise compare `looseKey(s)` with `looseKey(cardKey)` of every card: exactly one → `found`; more than one → `ambiguous` with their `cardKey`s; none → step 3 (CARD-039). The comparison runs both ways. The result is the card's own `cardKey` and canonical name. Not used by the ingestion collision check (CARD-032) or SPEC-002's ban-list name check (LEGAL-B05). **Live payload (0.5):** the card is named **`The Dreaming Tree`** (`OGN-292/298`), so `Dreaming Tree` finds it through step 2 (closes Open question 12). Status: the article rule is an RJ product decision (2026-11-25), not a research finding. | RJ decision 2026-11-25 (H-165); [[Ban List]] #10; payload (OGN-292/298) |
| CARD-035 | MUST | Every card name in our decklist notes resolves to exactly one `PlayableCard` (validation check V-003). Payload count, spec-writer, 2026-12-08: 88 of 91 resolve by CARD-030 and CARD-034; the 3 Legends need CARD-039. | [[Collection Import Formats]]; V-003 |
| CARD-036 | MUST | `lookupPrinting(setCode, collectorNumber)` resolves **without a variant** to the playable card: set code compared upper-case (CARD-020), collector number compared by collector key (CARD-037). Result: `found` with the `cardKey` and the matching printings (no-suffix printing first, then `printingSortKey`); `not-found`; or `ambiguous` if matching printings have different `cardKey`s (also an ingestion warning `collector-collision`). A suffix in the input (`a`, `*`) narrows the printings but never changes the `cardKey`; if no printing has that suffix, the lookup still returns `found` with all printings of that number plus a `variant-not-found` note. **Inputs accepted (0.5, every live id form):** `SET` + number as separate fields; public code `SET-NUMBER[suffix][/SIZE]` split at the **first** `-` (`OGN-205a/298`, `OGN-310*/298`, `OGN-303/298`, `OGN-007a`, `RAD-SP2/005`, `RAD-R01a`, `SFD-T01`, `VEN-T06`); TTS token `SET-NUMBER-ART` (the trailing number is an art number that SPEC-003 IMP-036 / IMP-036a turns into a suffix hint before calling the lookup). The `/SIZE` part is ignored for matching. | L10; [[Collection Import Formats]] (formats table) |
| CARD-037 | MUST | `collectorKey(raw)` normalizes a collector number in this order: (1) Unicode NFKC, trim, remove a leading `#`; (2) upper-case; (3) parse one of: **(a)** block form `^([A-Z]+[0-9]*)/([0-9]+)([A-Z*]*)$` (`SP2/005`) → `block = SP2`, `number = 5`; **(b)** fraction form `^([0-9]+)([A-Z*]*)/([0-9]+)$` (`205A/298`, `310*/298`, `303/298`) → `number` = the part before `/`, the size after `/` is ignored; **(c)** plain `^([0-9]+)([A-Z*]*)$` (`007A`, `7`) → `number`; **(e, new in 0.5)** prefixed form `^([A-Z]+)([0-9]+)([A-Z*]*)$` (`R01A`, `T01`) → `block` = the letters (`R`, `T`), `number` = the digits; **(d)** anything else → `code` = the whole string, `number = null`; (4) numbers compare as integers (`001` = `1`); (5) the trailing letters / `*` are the `suffix` (upper-cased). The key is `block + '/' + number` for (a), `number` for (b)/(c), `block + number` for (e) (`R1`, `T1`), `'#' + code` for (d); the suffix is kept separately. Forms are tried in the order a, b, c, e, d. Examples: `"205a/298"` → key `205`, suffix `A`; `"310*/298"` → key `310`, suffix `*`; `"SP2/005"` → key `SP2/5`; `"R01a"` → key `R1`, suffix `A`; `"T01"` → key `T1`. All id forms listed in L10 parse with forms a, b or e; form (d) catches future forms. | L10 |
| CARD-038 | MUST | **Name search match** (RJ decision 2026-11-25; the one rule for SPEC-007 COLL-040, SPEC-006's catalog search and SPEC-014). For a query `q`, let `T` = the tokens of `nameKey(q)` and `L` = those of `looseKey(q)`. A card matches when **every token of `T` is a substring of its `cardKey`, or every token of `L` is**. An empty query matches everything. Token order is free; ranking is not specified. With 0.5 a champion unit's `cardKey` holds its title, so `kaisa survivor` and `survivor` both find `Kai'Sa, Survivor`. | RJ decision 2026-11-25 (H-165); [[My Collection]] COLL-040 |
| CARD-039 | MUST | **Legend by champion name (0.5, *default, proposed*; RJ to confirm, Open question 20).** Riot names Legends by their title only (`Daughter of the Void`, `The Exile`, `Heart of the Tempest`; L16, payload) while decklists write `Kai'Sa, Daughter of the Void`. Step 3 of the name lookup: for each Legend *G* with a `championTag`, let *N* = the `riotName` shared by every champion unit whose `championTag` equals *G*'s (skip *G* if they don't share one name); if `nameKey(s)` equals `nameKey("<N>, <G.riotName>")`, or its `looseKey` does as in CARD-034, *G* is `found`; two or more Legends → `ambiguous`. Built from Riot data only, no alias table; it never changes a `cardKey` or the canonical name (`Daughter of the Void` stays the display name, Open question 20). Examples: `Kai'Sa, Daughter of the Void` → `daughter of the void`; `Riven, The Exile` → `the exile`; `Kennen, Heart of the Tempest` → `heart of the tempest`. | L16; decklist notes; payload count, spec-writer |

### Variants
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-040 | MUST | Each printing has `variant: { kind, label, evidence }` and `recordTypes` (Riot `recordType`, verbatim). `kind` is one of `base`, `alt-art`, `overnumbered`, `special-alt`, `ultimate`, `showcase`, `signature`, `promo`, `unknown` (`showcase`, `signature`, `promo` are kept for consumers and produced by no rule in rule list v1). `label` = the `recordType` entries joined by `", "` (e.g. `"Overnumber, Signature"`); `evidence` = the id of the rule that set `kind`. | L11 |
| CARD-041 | MUST | Variant detection is a **versioned, data-driven rule list** (`data/variant-rules.json`). Rules are tried in order and the **first** match sets `kind`. A rule matches on one of: a field equal to a value; a field matching a pattern; an array field (`recordType`) containing a value; or the built-in test `overSetSize` (collector `number` above the set's `size`, forms b and c only). Changing rules re-derives variants from the stored raw payload without an API call. | L11; [[Card Data & Images]] #10 |
| CARD-042 | MUST | The ingestion job keeps the unmodified API response (`data/raw/riot-contents-<lastUpdated>.json`, git-ignored) so CARD-041 and new-property handling can be reapplied. It holds no API key. | [[Card Data & Images]] #4, #7; ADR-0013 point 2 |
| CARD-043 | MUST | `variant.kind` never affects `cardKey`, copy limits or matching (CARD-013). It affects display, printing-level lookups, `printingSortKey`, and SPEC-002 LEGAL-018 (`variant.kind === 'overnumbered'`; `unknown` = not evaluated). There is no separate `overnumbered` field. | [[Deck Construction Rules]] #5, #13 |
| CARD-044 | MAY | **Reserved: SAMPLE marker.** SPEC-002 LEGAL-C10 and RJ's H-193 decision (SAMPLE printings left out entirely) need a per-printing marker. **The live payload has none:** no field holds "SAMPLE" or "Sample", and `availableInProductIds` is empty on every card (L17). This spec still defines **no field**; H-641 stays blocked until a source appears. No printing is treated as SAMPLE, and none is guessed from set code, collector number, rarity or `recordType`. | L17; [[Deck Legality]] LEGAL-C10 |
| CARD-045 | MUST | **Rule list version 1 (`variant-rules.json` `version: "1"`, *default, proposed*; the words Alt Art, Overnumber, Special Alt and Ultimate are Riot's own `recordType` values, L11; the precedence is ours).** In order: **VR-001** `recordType` contains `Overnumber` → `overnumbered` (every `*` id, plain overnumbered ids such as `OGN-303/298`, and `RAD-184/167` Ultimate + Overnumber); **VR-002** `overSetSize` → `overnumbered` (catches `UNL-238/219` Baron Nashor, typed `Ultimate` only, L12); **VR-003** `recordType` contains `Special Alt` → `special-alt` (`SPn/00m`); **VR-004** `recordType` contains `Alt Art` → `alt-art` (the 120 `a` ids and `RAD-R01a`..`R06a`); **VR-005** `recordType` contains `Ultimate` → `ultimate`; **VR-006** `recordType` equals `["Base"]` → `base`; nothing matched → `unknown` (counted in the report). Expected on the 2026-12-08 payload, by arithmetic from L11 and L12 (`unverified` until the builder's run): 154 `overnumbered`, 11 `special-alt`, 126 `alt-art`, 0 `ultimate`, 1,124 `base`, 0 `unknown`; the builder's run confirms or reports the difference. | L11, L12 |

### Images
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-055 | MUST | **Image address (0.6).** Each printing stores `media: { cardImage: string \| null; illustration: string \| null }` = the **relative** `url` of the `media[]` entries named `card_image_mockup` and `illustration` (verbatim, e.g. `media/en/ogn205a298card_image_mockup.png`; `null` when the entry is missing), and `art: { thumbnailUrl, fullUrl, illustrationUrl, artist }` for consumers (COLL-006, COLL-101, SPEC-005): `fullUrl` = `thumbnailUrl` = the absolute address of the card image (CARD-056), `illustrationUrl` = the absolute address of `media.illustration` or `null` (0.6, *default, proposed*), `artist` = `null` (Riot gives `illustratorIds` slugs, not names). **Absolute address = media base + relative url**, joined with exactly one `/` between them (*default, proposed*: trailing `/` on the base and leading `/` on the url collapse to one; no other change to the url). **Media base:** `https://map.rgpub.io/public/riftbound/latest/` ([[Riot Content API Live Shape]] L28: named by RJ, chat, 2026-12-09; the orchestrator's GETs on `media/en/ogn281298card_image_mockup.png` and `…illustration.png` returned HTTP 200 PNGs; Riot's own domain, **not named in any Riot document**). **How the ingest gets it (*default, proposed*):** the base is a **committed default** in the ingest code, so a run without `.env` writes the same `data/cards.json`; the environment variable `RIOT_MEDIA_BASE_URL`, when set, overrides it (another host), and when set to an empty value writes no image addresses (`art.*Url` and `source.mediaBaseUrl` `null`, the app's missing-image placeholder of COLL-006 / COLL-101 / OWN-036). The base used is recorded in `source.mediaBaseUrl`. Changing the base re-derives the snapshot from the stored raw payload and does not change `catalogVersion` (CARD-068). **`unverified` (Open question 25):** whether versioned paths exist next to `latest` (the snapshot uses `latest`, so an image can change when Riot updates it), and whether every one of the 2,581 urls resolves (two were fetched). | L19, L28; ADR-0013 point 4; [[My Collection]] COLL-006 |
| CARD-056 | MUST | **Card image (0.6, RJ 2026-12-09).** The image shown for a printing is its `card_image_mockup` (present on all 1,415 cards, L19), the full printed card with frame and text (seen on OGN-281/298, L28). RJ, chat, 2026-12-09: "use the card_image_mockups for it as well sinec those are the full card arts". `illustration` (1,166 cards) is stored in `media.illustration` as the **art-only** image where present (art only seen on OGN-281/298, L28; inferred for the rest); 249 printings have none (`null`), including the RAD cards and `*` Signature printings checked (L19). No spec shows `illustration` yet. **Orientation:** a printing with `orientation: "landscape"` (the 77 battlefields and two tokens, L8) has a landscape image (OGN-281/298 Hallowed Tomb: 1038×744 px, L28); **the UI shows every card in the same portrait card frame, letterboxed (whole image, `object-fit: contain`), with no rotation and no crop (RJ 2026-12-09, Open question 24 closed; 0.6.1).** Portrait size was not measured. | L8, L19, L28; RJ 2026-12-09 |
| CARD-057 | MUST | **Image alt text (0.6.1, RJ 2026-12-09).** The alt text of a card image is the **card name**. RJ, chat, 2026-12-09: "keep card name as alt". Riot's `altText` (the full rules text, stored in `Printing.altText`) is **not** used as image alt text. Where the card name is already shown as visible text next to the image, the image alt is empty (`alt=""`), so a screen reader does not read the name twice (*default, proposed*: this is how it is built; RJ did not say it). | RJ 2026-12-09; WCAG 1.1.1 |
| CARD-058 | MUST | **Display names: one mapping (0.6.2, RJ 2026-12-09).** RJ, chat, 2026-12-09: "rune types (chaos, body, etc) are all lowercase for some reason. keep it normal, with the first letter capitalized (Chaos, Body, etc)". **(a) Domain and rune names.** The stored value stays the lower-case slug of CARD-025 (`domainIds` verbatim: `chaos`, `body`, `calm`, `fury`, `mind`, `order`; storage, matching, URLs and `cardKey` unchanged). The **display name** is the slug with its first letter upper-case (`Chaos`, `Body`, `Calm`, `Fury`, `Mind`, `Order`); a slug of several words is capitalised word by word (*default, proposed*, no such slug today). One function (`domainDisplayName`) does it and **every place that shows a domain or rune name uses it**: card dialogs and sheets, tile lines, filter options and chips, deck stats, rule-check and notice text, the Power line of [[Your Decks Ownership View]] OWN-014. Filters and URLs compare domains case-insensitively (*default, proposed*), so `?domain=Fury` and `fury` match the same cards. **(b) Card Type.** `cardTypeLabel(card)` = the category's name with a capital: `Unit`, `Champion Unit`, `Legend`, `Spell`, `Gear`, `Rune`, `Battlefield`, `Token`; **`Champion Unit` when `category` is `unit` and `isChampionUnit` is `true`** (CARD-026), a `unit` with `isChampionUnit: null` is plain `Unit` (*default, proposed*); `category: 'unknown'` is `Unknown` (CARD-029). Riot's verbatim `type` string is kept in the data but is **not** shown next to it. **(c) The C pip.** In the Power value, each pip is one Power of the card's **own domain** (RJ via the orchestrator, 2026-12-09, H-979; the shape-only meaning in CARD-028 stays `unverified` in research). **(d) Every other slug-valued label (0.6.3, H-996).** H-996 asked RJ whether the Rarity options ("common", "epic") and the other labels that show a raw snapshot slug should be capitalised the way domains are. **RJ, chat, 2026-12-09: "Yes keep it consistent. Any others like that also capitalize".** RJ's words give: rarity is capitalised like domains, and any other label that shows a slug is capitalised too. **Everything below is *default, proposed*** (the function, the list of values, the edge cases). **(d1) One function:** `slugDisplayName(slug)`: split at spaces and hyphens, upper-case the first letter of each word (the rest unchanged), join the words with one space; `domainDisplayName` becomes the same function (no behaviour change for the six domains). **(d2) What each value shows:** **rarity** (printing `rarity`): `common` → `Common`, `uncommon` → `Uncommon`, `rare` → `Rare`, `epic` → `Epic`, `showcase` → `Showcase`; `null` → `Unknown` (the existing Unknown option and "Unknown rarity" chip, SPEC-014 SEARCH-041; a details line with no rarity leaves it out, as today). **Card type:** `cardTypeLabel` of (b) is used **everywhere a type is shown** (Deck detail tiles, the Type filter, rule-check sentences such as "X is a Spell and can't be in the Main Deck"); the **printed type** group of SPEC-014 SEARCH-024 shows `slugDisplayName` of the verbatim `type`, and an empty `type` is `Unknown`. **Variant** (printing `variant`): the snapshot's own `variant.label` (`Base`, `Alt Art`) wherever a printing's variant is shown; the Variant filter's options and chip show `slugDisplayName(kind)` (`base` → `Base`, `alt-art` → `Alt Art`, `overnumbered` → `Overnumbered`, `special-alt` → `Special Alt`, `ultimate` → `Ultimate`), so a filter option and the badge on a printing read the same. **Super types** (`superTypeIds`: `signature`, `champion`, `token`, `basic`): not shown as such today (they set the Signature and Champion Unit flags and the Token category, CARD-024, CARD-026); if one is ever listed it uses `slugDisplayName`. **Riot card tags** (`tagIds`, including the champion tag of CARD-027: run-together slugs such as `masteryi`, `bandlecity`, `mounttargon`, `shadowisles`, `thevoid`): Riot gives **no display name** (only `tagIds`, checked in the saved payload `data/raw/riot-contents-failed-2026-12-09T04-31-12.893Z.json`), and no curated name table is allowed (Riot data only), so they show **first letter only**: `Masteryi`, `Bandlecity`, `Mounttargon`, `Shadowisles`, `Thevoid` (Open question 26 for RJ). **RJ's words, not *default, proposed* (0.6.5, H-1003, chat, 2026-12-09): "No filters needed to select. Only by searching for it. Allow "master yi" to search for masteryi" and "Only the tags that will be included in the filters are the user created tags". So Riot tags are shown in no filter any more (the Champion tag and Card tags groups are removed, [[Card Search and Filters]] SEARCH-017) and are found only by searching, where "master yi" finds `masteryi`. The one place a Riot tag label still shows is a rule-check sentence that names a champion tag ([[Deck Legality]] LEGAL-004, LEGAL-007), where the first-letter-only form above stays (*default, proposed*: RJ's words do not address those messages; Open question 26).** **Illustrator ids** (`illustratorIds`, e.g. `kudosproductions`): never shown (`art.artist` is `null`, CARD-055; SPEC-014 SEARCH-031 is hidden); if shown later, the same first-letter-only rule applies. **Not changed:** set names, card names and subtitles, keywords (Riot-supplied names, not slugs; none today), and **the user's own tags** on printings, deck names, notes and source labels (user text). **(d3) Stored values do not change:** the snapshot, `cardKey`, filter option `value`s, URL keys (`rarity=epic`, `variant=alt-art`) and Firestore keep the slugs, and **no export writes a display name in place of a stored slug** (0.6.4, H-1006): the collection CSV of [[Collection Import]] IMP-055 writes only quantity, name and printing code, so it has no rarity or other slug column; a future export that adds a slug-valued column writes the slug (*default, proposed*). **(d4) Matching is case-insensitive:** filters and URLs compare slug-valued values case-insensitively through one `sameSlug(a, b)` (`sameDomain` is the same function), so `?rarity=Epic` and `?rarity=epic` match the same printings, as `?domain=Fury` does. | RJ 2026-12-09 (a), (b), the rarity and "any others" instruction of (d) (H-996), and the Riot-tag sentence of (d2) that begins "RJ's words" (H-1003: no tag in any filter; the first-letter-only form in rule-check messages is *default, proposed*); (c), (d1) to (d4) and the per-value choices: *default, proposed*; CARD-025, CARD-026, CARD-028, CARD-029 |

### Ordering (default printing order)
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-070 | MUST | `printingSortKey(p)` is the normative default order of printings (CARD-016, SPEC-007's default sort). Printings compare by, in order: (1) `setOrder` of `p.setCode` ascending (CARD-071); (2) **group**: `0` = numeric collector key (forms b/c) and `variant.kind !== 'overnumbered'`; `1` = numeric and `overnumbered`; `2` = block form (a), e.g. `SP2/005`; `3` = prefixed form (e), e.g. `R01`, `T01` (*default, proposed*); `4` = non-numeric code (d); (3) within groups 2 and 3, `block` by its letter part, then its digits as an integer (`SP1` < `SP2`; `R` < `T`); (4) `number` ascending as an integer (group 4: `code` by code point); (5) `collector.suffix`: none first, then by code point (`*` < `A`); (6) `printingId` by code point. Example (OGN): `205/298`, `205a/298`, `298/298`, `303/298` (overnumbered), `310/298`, `310*/298`; (RAD): `001/167`, …, `184/167` (overnumbered), `SP1/005`, …, `R01`, `R01a`. | [[ADR-0006 Two Imports - Collection and Decks]]; L10 |
| CARD-071 | MUST | `CardSet.setOrder` is the 0-based position of the set in the API's `data.sets[]` **as returned**. No curated release-date table (ADR-0005). If a set's relative order changes between snapshots, the report lists `set-order-changed`. **Observed (L2, 2026-12-08):** the API returns `OGN, OGS, RAD, SFD, UNL, VEN`, which is alphabetical code order, not release order (RAD released last, 2026-10-23, [[Sets]]). Whether to keep it is Open question 13 for RJ; until RJ answers, API order stays. | L2; [[Sets]] #1, #4; [[ADR-0005 MVP Product Defaults]] #4 |

### External IDs
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-050 | MAY | Printings MAY carry `externalIds` only if Riot permits a source. The live payload has no external id (L3). **BLOCKED: open question to Riot in the App Note (H-011 (d)).** Until answered, `externalIds` is absent. | L3; [[Card Data & Images]] #9, #11; [[ADR-0005 MVP Product Defaults]] #4 |
| CARD-051 | MUST | If CARD-050 is ever unblocked, external IDs are stored outside the Riot-sourced snapshot (keyed by `printingId`) and joined at load time, so CARD-007 still holds. | [[Card Data & Images]] #7 |

### Ingestion, snapshot and updates
| ID | Level | Requirement | Source |
|---|---|---|---|
| CARD-060 | MUST | The ingestion job writes `data/cards.json` matching `CardSnapshot` (data contract below) through a storage interface. Region is configurable (default `AMERICAS`), locale is `en`. The file is **committed** (ADR-0013 point 2). | [[ADR-0013 Card Data Snapshot]]; [[ADR-0001 Tech Stack]] |
| CARD-061 | MUST | Output is deterministic: sets sorted by `code`, printings by `printingId`, cards by `cardKey`, object keys in a fixed order, so successive snapshots diff cleanly in git. | [[ADR-0001 Tech Stack]] |
| CARD-062 | MUST | The snapshot records `source.apiVersion` = `data.version` and `source.lastUpdated` = `data.lastUpdated` **verbatim** (e.g. `2026-12-07T17:46:38Z`), plus `source.mediaBaseUrl` (CARD-055), `fetchedAt`, `schemaVersion` (`'0.3'` from 0.5 of this spec) and `catalogVersion` (CARD-068). `source.lastUpdated` is the date SPEC-007 COLL-124 shows as "Card data as of", read through `catalogVersion` ([[API Contracts]] v1.57 "Card snapshot in the web app"). | L1; [[My Collection]] COLL-124 |
| CARD-063 | MUST | Fields the model doesn't map are preserved per printing in `extra`. Fields known from L3 and deliberately not mapped (`colors`, `collectorNumber`, `availableInProductIds`, `watcherText`, `watcherEffectText`) go to `extra` **without** a report entry; any other unknown field is listed as `new-property`, so new card properties can be supported quickly. | L3, L5 |
| CARD-064 | MUST | Missing required fields fail the whole run, and the previous snapshot stays in place (write to a temp file, then replace): `data`, `data.sets`, `data.lastUpdated`, and per card `id`, `name`, `setId`. | design safeguard; L1, L3 |
| CARD-065 | MUST | Each run produces a report (`data/cards.report.json`, local only): counts per set, `new-set`, `set-order-changed`, added / removed printings, `new-property`, `unmapped-type`, `field-conflict`, `collector-collision`, `public-code-mismatch`, `set-id-mismatch`, `champion-tag-unresolved`, `champion-tag-mismatch`, counts per `variant.kind`, and `null` counts per CARD-029 attribute. | L1-L19 |
| CARD-066 | SHOULD | A printing present in the previous snapshot but missing now is reported as `removed-printing`, not silently dropped; V-003 then flags any decklist that depended on it. | V-003 |
| CARD-067 | MUST | The job works with a development key run manually on RJ's PC (keys expire every 24 hours), and later with a production key on a schedule, without code changes. One run makes **one** API request (the whole catalog comes in one response, L1), well inside the key's rate limits of 20 requests per second and 100 per 2 minutes ([[Riot Developer Rules]] #12, RJ 2026-12-08); a retry waits before trying again and gives up after a few tries (*default, proposed*). | [[Riot Developer Rules]] #1, #12; ADR-0013 point 5 |
| CARD-068 | MUST | `catalogVersion` is `` `${schemaVersion}+${source.lastUpdated}` ``, e.g. `0.3+2026-12-07T17:46:38Z`. Same raw response + same schema → same `catalogVersion`. Re-deriving variants (CARD-041) or images (CARD-055) does not change it; the rule-list version is recorded as `variantRulesVersion`. SPEC-002, SPEC-003 and others echo `catalogVersion`. | SPEC-002 `LegalityResult.catalogVersion` |

## Data contract
```ts
// shapes only; no implementation. File: data/cards.json (committed, ADR-0013)
export interface CardSnapshot {
  schemaVersion: '0.3';          // was '0.2' before SPEC-001 0.5
  catalogVersion: string;        // `${schemaVersion}+${source.lastUpdated}` (CARD-068)
  variantRulesVersion: string;   // data/variant-rules.json version (CARD-041, CARD-045)
  source: {
    api: 'riftbound-content-v1';
    region: 'AMERICAS' | 'ASIA' | 'EUROPE';
    locale: 'en';
    apiVersion: string;          // data.version, e.g. '1.5.21'
    lastUpdated: string;         // data.lastUpdated verbatim (CARD-062)
    mediaBaseUrl: string | null; // media base used, default 'https://map.rgpub.io/public/riftbound/latest/'; null when turned off (CARD-055)
  };
  fetchedAt: string;             // ISO 8601 UTC
  sets: CardSet[];               // sorted by code
  cards: PlayableCard[];         // sorted by cardKey
  printings: Printing[];         // sorted by printingId
}

export interface CardSet {
  code: string;                  // sets[].id upper case, e.g. 'RAD'
  name: string;                  // sets[].longName, e.g. 'Radiance'
  size: number | null;           // sets[].size, e.g. 167
  setOrder: number;              // 0-based position in data.sets[] (CARD-071)
  releaseStatus: 'released' | 'preview' | null; // null: no source (CARD-008)
  printingCount: number;
}

export type CardCategory =
  'legend' | 'champion' | 'unit' | 'spell' | 'gear' | 'rune' | 'battlefield' | 'token' | 'unknown';

export interface PlayableCard {
  cardKey: string;               // nameKey(name)
  name: string;                  // canonical (CARD-018), e.g. "Kai'Sa, Survivor", "Daughter of the Void"
  riotName: string;              // Riot name verbatim (CARD-019)
  subtitle: string | null;       // Riot subtitle verbatim; "" -> null
  type: string;                  // typeIds[0] or ''
  typeIds: string[];             // cardTypeIds verbatim
  superTypeIds: string[];        // verbatim: champion | signature | basic | token
  category: CardCategory;        // CARD-024 mapping v2
  // null = unknown / not evaluated (CARD-029)
  domains: string[] | null;      // CARD-025; [] = no domain (colorless)
  isChampionUnit: boolean | null;
  championTag: string | null;    // CARD-026
  isSignature: boolean | null;   // CARD-027 (superTypeIds), not recordType
  isPreview: boolean | null;     // always null (CARD-006)
  stats: {
    energy: number | null; might: number | null; mightBonus: number | null;
    cost: string | null;         // pip string, e.g. '5C'
    powerPips: string | null;    // e.g. 'CC'
    power: number | null;        // count of pips when energy is a number (CARD-028)
  };
  keywords: string[];            // always [] (no keywords field live)
  tags: string[];                // tagIds verbatim
  text: string;                  // description verbatim
  effect: string | null;         // Riot effect (34 cards), meaning unverified (L9)
  flavorText: string | null;
  printingIds: string[];         // in printingSortKey order (CARD-070)
  defaultPrintingId: string;
}

export type VariantKind =
  'base' | 'alt-art' | 'overnumbered' | 'special-alt' | 'ultimate'
  | 'showcase' | 'signature' | 'promo' | 'unknown'; // showcase, signature, promo: no v1 rule produces them

export interface Printing {
  printingId: string;            // Riot id, e.g. 'OGN-310*/298'
  cardKey: string;
  setCode: string;
  collectorNumber: string;       // id without 'SET-', e.g. '310*/298', 'SP2/005', 'R01a', 'T01'
  collector: {                   // CARD-037
    key: string;                 // '310', 'SP2/5', 'R1', '#…'
    block: string | null;        // 'SP2', 'R', 'T'
    number: number | null;
    suffix: string | null;       // 'A', '*'
    form: 'block' | 'fraction' | 'plain' | 'prefixed' | 'code';
  };
  publicCode: string;            // Riot publicCode (= id)
  rarity: string | null;         // rarityId; '' -> null
  variant: { kind: VariantKind; label: string | null; evidence: string | null };
  recordTypes: string[];         // Riot recordType verbatim
  orientation: string | null;    // 'portrait' | 'landscape' as given
  newUntil: string | null;
  altText: string | null;
  illustratorIds: string[];
  media: { cardImage: string | null; illustration: string | null }; // relative urls (CARD-055)
  art: {                         // absolute urls (CARD-055); null if no base or no media entry
    thumbnailUrl: string | null; fullUrl: string | null; // card_image_mockup (CARD-056)
    illustrationUrl: string | null;                      // illustration, art only (0.6)
    artist: null;
  };
  // planned, not defined: SAMPLE marker (CARD-044, BLOCKED)
  extra: Record<string, unknown>; // CARD-063
}

export type CardLookup =
  | { status: 'found'; cardKey: string; printingIds: string[]; note?: 'variant-not-found' }
  | { status: 'not-found' }
  | { status: 'ambiguous'; cardKeys: string[] };

// data/variant-rules.json (CARD-041, CARD-045)
export interface VariantRule {
  id: string;                    // e.g. 'VR-001'
  when:
    | { field: string; equals?: string | string[]; pattern?: string; contains?: string }
    | { overSetSize: true };
  kind: VariantKind;
  source: string;                // research note wikilink
}
export interface VariantRulesFile { version: string; rules: VariantRule[] }

// data/cards.report.json (local only)
export interface IngestionReport {
  fetchedAt: string;
  catalogVersion: string;
  countsBySet: Record<string, number>;
  newSets: string[];
  setOrderChanged: string[];
  addedPrintings: string[];
  removedPrintings: string[];
  newProperties: string[];
  unmappedTypes: { printingId: string; typeIds: string[] }[];
  fieldConflicts: { cardKey: string; field: string; printingIds: string[] }[];
  collectorCollisions: { setCode: string; collectorKey: string; cardKeys: string[] }[];
  publicCodeMismatches: string[];
  setIdMismatches: string[];
  championTagUnresolved: string[]; // printingIds
  championTagMismatches: string[]; // printingIds
  variantCounts: Record<VariantKind, number>;
  nullCounts: Record<'domains' | 'isChampionUnit' | 'championTag' | 'isSignature' | 'isPreview' | 'releaseStatus', number>;
}
```

### Category mapping (CARD-024), version 2
| Riot fields | `category` | Status |
|---|---|---|
| `superTypeIds` contains `token` (any `cardTypeIds`) | `token` | live payload, L8, L15 |
| `cardTypeIds[0]` = `legend` / `unit` / `spell` / `gear` / `battlefield` / `rune` | same word | live payload, L7 |
| `cardTypeIds` empty (13 RAD cards) or any other value | `unknown`, reported `unmapped-type` | payload count, spec-writer |

## Acceptance criteria
The builder turns these into tests on an **updated live-shape fixture** (`data/samples/fixture/`: the live wrapper and
field names; invented names allowed) and checks the listed live ids in a run against the saved payload. Real ids and
names below come from the 2026-12-08 payload.

1. **Live wrapper** (CARD-009, CARD-062, CARD-064) **Given** a response `{data:{game:"riftbound", version:"1.5.21", lastUpdated:"2026-12-07T17:46:38Z", sets:[…]}, metadata:{…}}` **When** ingestion runs **Then** it succeeds, `source.apiVersion` is `1.5.21`, `source.lastUpdated` is `2026-12-07T17:46:38Z`, `catalogVersion` is `0.3+2026-12-07T17:46:38Z`, and `metadata` is not in `newProperties`. **Given** a flat `{sets:[…]}` response **Then** it fails naming `data.sets` and `cards.json` is unchanged.
2. **Sets** (CARD-020, CARD-071) **Given** the live set `{id:"RAD", name:"RAD", longName:"Radiance", size:167}` **Then** `CardSet` is `{code:"RAD", name:"Radiance", size:167}` and `setOrder` is its position in `data.sets` (2 in the live order).
3. **Base and Alt Art** (CARD-010, CARD-011, CARD-012, CARD-018, CARD-045) **Given** `OGN-205/298` (`recordType ["Base"]`) and `OGN-205a/298` (`["Alt Art"]`), both `Yasuo` / `Windrider`, champion units **Then** one card `cardKey: "yasuo windrider"`, name `Yasuo, Windrider`, two printings with `collectorNumber` `205/298` and `205a/298`, kinds `base` (VR-006) and `alt-art` (VR-004), `defaultPrintingId` `OGN-205/298`.
4. **`*` printing** (CARD-027, CARD-040, CARD-045, CARD-070) **Given** the Legend `OGN-310*/298` (`The Boss`, `recordType ["Overnumber","Signature"]`, `superTypeIds []`) with `OGN-269/298` (Base) and `OGN-310/298` (Overnumber) **Then** one card `the boss`, `isSignature: false`, `310*/298` has `kind: overnumbered`, `label: "Overnumber, Signature"`, `collector` `{key:"310", suffix:"*"}`, the order is `269/298`, `310/298`, `310*/298`, and the default is `OGN-269/298`.
5. **Overnumber without suffix** (CARD-045) **Given** `OGN-303/298` (`["Overnumber"]`) and `UNL-238/219` Baron Nashor (`["Ultimate"]`, set size 219) **Then** both have `kind: overnumbered` (VR-001 and VR-002), and `RAD-184/167` (`["Ultimate","Overnumber"]`) is `overnumbered` too.
6. **Special Alt** (CARD-036, CARD-037, CARD-045) **Given** `OGN-039/298` and `VEN-SP1/006`, both `Kai'Sa` / `Survivor` **Then** one card `kaisa survivor` with both printings; `VEN-SP1/006` has `collectorNumber "SP1/006"`, `collector.key "SP1/6"`, `kind: special-alt`; `lookupPrinting("VEN","SP1/006")`, `("ven","sp1/6")` and public code `VEN-SP1/006` all return `found` for `kaisa survivor`.
7. **Same name, different cards** (CARD-012, CARD-014) **Given** `OGN-039/298` (`Survivor`), `OGN-112/298` (`Evolutionary`) and `RAD-063/167` (`Rebel`), all `Kai'Sa` champion units **Then** three cards `kaisa survivor`, `kaisa evolutionary`, `kaisa rebel`, and a name lookup for `Kai'Sa` alone returns `not-found` (a partial name is SPEC-003's fuzzy job).
8. **Signature card** (CARD-018, CARD-026, CARD-027) **Given** `OGN-248/298` `Icathian Rain`, subtitle `Kai'Sa`, `superTypeIds ["signature"]`, `tagIds ["kaisa"]` **Then** the card's name is `Icathian Rain` (`cardKey: "icathian rain"`), `subtitle: "Kai'Sa"`, `isSignature: true`, `isChampionUnit: false`, `championTag: "kaisa"`.
9. **Token** (CARD-013a, CARD-024, CARD-037, CARD-046) **Given** `SFD-T01` `Mech` (`cardTypeIds ["unit"]`, `superTypeIds ["token"]`, `rarityId ""`) **Then** `category: "token"`, `rarity: null`, `collectorNumber "T01"`, `collector {form:"prefixed", block:"T", number:1, key:"T1"}`, and `lookupPrinting` of public code `SFD-T01` finds it.
10. **Runes** (CARD-025, CARD-037, CARD-047) **Given** `OGN-042/298`, `OGN-042a/298`, `RAD-R02`, `RAD-R02a`, `VEN-R02`, all `Calm Rune`, `["rune"]`, `["basic"]`, `domainIds ["calm"]` **Then** one card `calm rune`, `category: "rune"`, `domains: ["calm"]`, five printings; `RAD-R02a` has `collector {form:"prefixed", block:"R", number:2, suffix:"A"}` and `kind: alt-art`; the report lists a `field-conflict` on `text` (`"[NO TEXT]"` vs `""`).
11. **Legend** (CARD-024, CARD-025, CARD-026, CARD-039) **Given** `OGN-299/298` `Daughter of the Void` (`["legend"]`, `domainIds ["fury","mind"]`, `tagIds ["kaisa"]`) and the Kai'Sa champion units **Then** `category: "legend"`, `domains: ["fury","mind"]`, `championTag: "kaisa"`, `isChampionUnit: false`, name `Daughter of the Void`; the name lookup of `Kai'Sa, Daughter of the Void` returns `found` for `daughter of the void` (CARD-039). **Given** an OGS `Starter` Legend (`superTypeIds ["champion"]`) **Then** `isChampionUnit: false`.
12. **Battlefield** (CARD-024, CARD-025, CARD-028) **Given** `OGN-281/298` `Hallowed Tomb` (`["battlefield"]`, `domainIds ["colorless"]`, `orientation "landscape"`, `stats {cost:"", power:""}`) **Then** `category: "battlefield"`, `domains: []`, `orientation: "landscape"`, `stats.cost: null`, `stats.power: null`.
13. **Missing type and domain** (CARD-024, CARD-025, CARD-029) **Given** `RAD-009/167` (`cardTypeIds []`, `domainIds []`) **Then** `category: "unknown"`, `domains: null`, and it is listed in `unmappedTypes`.
14. **Stats** (CARD-028) **Given** `OGN-248/298` (`energy 7`, `cost "7CCC"`, `power "CCC"`) **Then** `stats {energy:7, cost:"7CCC", powerPips:"CCC", power:3}`. **Given** `power "C "` **Then** `powerPips "C"`, `power 1`. **Given** `energy 4`, `power ""` **Then** `power 0`. **And** every card has `keywords: []`.
15. **Images** (CARD-005, CARD-055, CARD-056) **Given** `RIOT_MEDIA_BASE_URL` not set **When** ingestion runs **Then** `source.mediaBaseUrl` is `https://map.rgpub.io/public/riftbound/latest/`, `OGN-205a/298` has `media.cardImage "media/en/ogn205a298card_image_mockup.png"` and `art.fullUrl` = `art.thumbnailUrl` = `https://map.rgpub.io/public/riftbound/latest/media/en/ogn205a298card_image_mockup.png`, and `data/` holds no image file. **Given** `OGN-281/298` **Then** `media.illustration` is `media/en/ogn281298illustration.png` and `art.fullUrl` ends in `ogn281298card_image_mockup.png` (the mockup, not the illustration). **And** its `art.illustrationUrl` is `https://map.rgpub.io/public/riftbound/latest/media/en/ogn281298illustration.png`. **Given** a card with no `illustration` entry (`RAD-063/167`) **Then** `media.illustration: null`, `art.illustrationUrl: null` and `art.fullUrl` is still set. **Given** `RIOT_MEDIA_BASE_URL=https://example.test/` (or `https://example.test` without the slash) **Then** `art.fullUrl` is `https://example.test/media/en/ogn205a298card_image_mockup.png`. **Given** `RIOT_MEDIA_BASE_URL` set to an empty value **Then** every `art.*Url` and `source.mediaBaseUrl` are `null`. **And** two runs on the same raw payload without `.env` give the same `data/cards.json` apart from `fetchedAt`.
16. **Champion tag data issue** (CARD-026) **Given** `OGN-235/298` `Karma` champion unit with `tagIds ["vi","ionia"]` **Then** `championTag: "vi"` and the report lists it in `championTagMismatches`.
17. **Unchanged rules** keep their 0.4 tests: name normalization (CARD-030), leading article (CARD-034; `Dreaming Tree` finds `The Dreaming Tree`, `OGN-292/298`), article ambiguity, name search (CARD-038), determinism (CARD-061), secrets (CARD-002), failure keeps the old snapshot (CARD-064), new property in `extra` (CARD-063), new set (CARD-021), SAMPLE not guessed (CARD-044).
18. **Live run** (CARD-035, CARD-045, V-003) **Given** the saved live payload **When** ingestion runs **Then** it succeeds with 6 sets, 1,415 printings and 1,108 cards, 0 collector collisions, variant counts as in CARD-045 (any difference listed in the board note), and V-003 resolves every decklist name in our notes.
19. **Display names** (CARD-058) **Given** `OGN-042/298` `Calm Rune` (`domains ["calm"]`) **Then** `domainDisplayName("calm")` is `Calm` and the stored value is still `calm`. **Given** the six slugs `chaos`, `body`, `calm`, `fury`, `mind`, `order` **Then** they display as `Chaos`, `Body`, `Calm`, `Fury`, `Mind`, `Order`. **Given** a unit with `isChampionUnit: true` (`Kai'Sa, Survivor`) **Then** `cardTypeLabel` is `Champion Unit`; **given** a unit with `isChampionUnit: false` **Then** `Unit`; **given** `category: 'spell'` **Then** `Spell` (never `Spell · Spell`); **given** `category: 'unknown'` **Then** `Unknown`. **And** a search for `?domain=fury` and `?domain=Fury` returns the same cards.
20. **Slug display names** (CARD-058 (d); RJ 2026-12-09, H-996: "Yes keep it consistent. Any others like that also capitalize"; the per-value rules are *default, proposed*) **Given** the printing rarities `common`, `uncommon`, `rare`, `epic`, `showcase` **Then** `slugDisplayName` gives `Common`, `Uncommon`, `Rare`, `Epic`, `Showcase`, and the Rarity filter options, chips and a printing's details line ("Origins (OGN) · #012 · Epic") show those; **given** `rarity: null` **Then** the filter shows `Unknown` and the details line leaves rarity out. **Given** `alt-art` **Then** `Alt Art` (the snapshot's `variant.label` is `Alt Art`), `special-alt` → `Special Alt`, `base` → `Base`. **Given** a card with `type: 'spell'` **Then** Deck detail shows `Spell` (never `spell`) and a rule-check sentence reads "X is a Spell and can't be in the Main Deck"; **given** `type: ''` **Then** the printed-type option is `Unknown`. **Given** the Riot tags `masteryi` and `thevoid` **Then** no filter shows them (RJ, H-1003: found by searching only, [[Card Search and Filters]] AC 21), and a rule-check sentence that names the champion tag `masteryi` reads `Masteryi` (first letter only, *default, proposed*, Open question 26). **Given** a printing tagged by the user "Trade bait" **Then** it is shown exactly as typed. **Given** `domainDisplayName("fury")` **Then** `Fury`, the same as before. **And** `?rarity=Epic` and `?rarity=epic` return the same printings, the option's stored value is still `epic`, and the URL written is `rarity=epic`. **And** (H-1006) the collection CSV (IMP-055, rows such as `11,Chaos Rune`) has no rarity column, so no export holds a display name such as `Epic` in place of a slug.

## Out of scope
- Deck legality, ban list, format/set legality, whether tokens or overnumbered printings may be played (SPEC-002).
- Parsing import formats, fuzzy matching, deck codes (SPEC-003).
- Tournament events and decklists (SPEC-004); completion % and substitutions (SPEC-005).
- Prices, foil finishes (not in the payload, L18), non-English locales, image caching/CDN.

## Open questions / BLOCKED
Items for **RJ** are marked **(RJ)**; every rule they name is *default, proposed* until RJ answers.
1. ~~API schema unverified~~ **closed 0.5:** the live payload settles it (L1-L22).
2. ~~Variant representation~~ **closed 0.5:** separate entries, `recordType` and the id suffix (L10, L11); CARD-045.
3. ~~Champion / Signature / champion tag sources~~ **closed 0.5:** `superTypeIds` and `tagIds` (CARD-026, CARD-027); the `championTag` rule itself is *default, proposed* (see 21).
4. ~~Type and domain lists~~ **closed 0.5:** L7 (CARD-024, CARD-025). **New data gap:** 16 cards have no `cardTypeIds` and 11 no `domainIds` → researcher: Riot's data or a payload error? Check the next payload.
5. **Previewed cards and sets** (CARD-006, CARD-008): no flag in the payload. Stays BLOCKED.
6. **Promo sets and `ARC`** (CARD-023, CARD-023a): not in the 2026-12-08 payload. Recheck each refresh.
7. ~~Token cards~~ **closed 0.5:** 21 tokens, `superTypeIds` `token` (CARD-046). Deck legality of tokens is SPEC-002's question.
8. **TCGplayer IDs** (CARD-050): ask Riot (H-011 (d)).
9. **Image caching / hotlinking** policy: ask Riot (H-011).
10. ~~Set release dates table~~: resolved by ADR-0005.
11. **Gameplay field conflicts across printings** (CARD-015): 111 identity groups have reworded text (reprints in later sets). The latest-set rule depends on set order (13). → RJ / researcher: confirm reprint wording is errata to follow.
12. ~~Canonical spelling of "The Dreaming Tree"~~ **closed 0.5:** the payload names it `The Dreaming Tree` (`OGN-292/298`).
13. **(RJ) Set order** (CARD-071): the API returns sets alphabetically (OGN, OGS, RAD, SFD, UNL, VEN), not in release order (RAD is newest). This drives the Collection default order and which reprint text wins (CARD-015). Options: (a) keep API order (current rule); (b) order sets by a Riot field such as the earliest `newUntil` of their cards (inferred meaning, research Open question 6); (c) another Riot-published source. No curated date table either way (ADR-0005).
14. ~~Collector-number forms~~ **closed 0.5:** every live id form in L10 parses with forms a, b or e (CARD-037).
15. ~~Scope of the leading-article alias~~: closed by RJ 2026-11-25 (CARD-034, CARD-038).
16. **SAMPLE marker** (CARD-044): none in the payload (L17). H-641 stays blocked.
17. ~~Legality of `ARC` printings~~: closed 2026-11-26 (H-645; SPEC-002 LEGAL-C07).
18. ~~Image base address~~ **closed 0.6 (2026-12-09):** `https://map.rgpub.io/public/riftbound/latest/` (L28: RJ named it, the orchestrator's GETs returned the PNGs; not in Riot's docs). CARD-055.
19. **(RJ) Card identity** (CARD-012, CARD-018): group printings by `name` + `subtitle`, and name champion units `"<name>, <subtitle>"`, everything else by `name`? Evidence is a payload count, not a Riot statement; 111 groups have reworded text.
20. **(RJ) Legend names** (CARD-039): Riot names Legends by title (`Daughter of the Void`); decklists, imports and players use `Kai'Sa, Daughter of the Void`. Default: lookups accept both, the app **shows Riot's name**. Alternative: show `"<champion>, <title>"` as the canonical name (changes the `cardKey` of every Legend).
21. **`championTag` rule** (CARD-026): the slug match is ours; one Riot tag looks wrong (`OGN-235/298 Karma` tagged `vi`). → researcher: report to Riot or note it.
22. **Stats meaning** (CARD-028): `power` = pip count is *default, proposed*; the meaning of the `C` pip is `unverified`. (The shown image, `card_image_mockup`, is RJ's decision of 2026-12-09, CARD-056.)
23. **SPEC-014 Power filter** (SEARCH-026): its Power row expects a number; CARD-028 gives the pip count (meaning `unverified`). Board row for spec-writer to check SEARCH-026 against it.
24. ~~Landscape images~~ **closed 0.6.1 (RJ 2026-12-09):** battlefields (and two tokens) have landscape images (1038×744 seen). RJ: "nah keep all cards at the same orientation as it is now" and "Keep letterbox". Every card shows in the portrait card frame, whole, letterboxed, not rotated or cropped. CARD-056.
25. **Versioned image paths and hotlinking** (CARD-055): the base uses `latest`; whether versioned paths exist (e.g. by `data.version` 1.5.21) is `unverified`, and so are the host's CORS and caching headers. Riot has not said whether apps may hotlink or must cache (Open question 9; [[Card Data & Images]] #7). Ask with the draft question in [[Riot Content API Live Shape]].
26. **Open for RJ (0.6.3, H-996; *default, proposed*): Riot tag names.** RJ said "Yes keep it consistent. Any others like that also capitalize". Riot gives card tags (`tagIds`) only as run-together slugs (`masteryi`, `bandlecity`, `mounttargon`, `shadowisles`, `thevoid`) and no display name anywhere in the payload, and the project allows no curated name table (Riot data only), so capitalising the first letter gives `Masteryi`, `Bandlecity`, `Mounttargon`, `Shadowisles`, `Thevoid` (CARD-058 (d)). *Default, proposed:* keep that. The choices: leave tags as the slugs; hide the Champion tag and Card tags filters until Riot supplies names; or allow a small curated table (breaks the "Riot data only" constraint, needs an ADR change). Nothing needs code unless RJ picks another. **Answered in part by RJ (0.6.5, H-1003, chat, 2026-12-09): "No filters needed to select. Only by searching for it. Allow "master yi" to search for masteryi" and "Only the tags that will be included in the filters are the user created tags".** The Champion tag and Card tags filters are removed (the second choice above, without waiting for names; [[Card Search and Filters]] SEARCH-017), Riot tags are found only by search, and no filter shows a tag label. **Still open (*default, proposed*):** the rule-check sentences that name a champion tag (LEGAL-004, LEGAL-007) keep the first-letter-only form (`Masteryi`), since RJ's words do not address them; the other choices are the raw slug or a curated table.

## Changelog
- 0.6.5 (also H-1000, 2026-12-09; text only): the `keywords` bullet of the Summary says SPEC-011 0.3.0 reads keywords from `text`, no model change. (H-1003, 2026-12-09; RJ 2026-12-09, chat: "No filters needed to select. Only by searching for it. Allow "master yi" to search for masteryi" and "Only the tags that will be included in the filters are the user created tags"; text only here, no builder item of its own): CARD-058 (d2) and AC 20: Riot tags are shown in no filter (SPEC-014 SEARCH-017 removes the groups) and are found only by searching; the first-letter-only form stays only in rule-check sentences naming a champion tag, *default, proposed*; Open question 26 answered in part. Pins for consumers.
Current: 0.6.4 (2026-12-09, H-1006; text only): CARD-058 (d3) and AC 20 export clause reworded to what IMP-055 really writes (no rarity column); no builder change. Before: 0.6.3 (2026-12-09, H-996; RJ 2026-12-09, chat: "Yes keep it consistent. Any others like that also capitalize"; display only, no data change): CARD-058 (d) one `slugDisplayName` for every slug-valued label (rarity, printed type, variant options, Riot tags first letter only; stored values, URLs and exports keep the slugs; case-insensitive matching); the per-value rules are *default, proposed*; AC 20; Open question 26 (tag names). Builder: H-996 follow-up. Before: 0.6.2 (2026-12-09, H-979; display only): CARD-058 (domain / rune display names, Card Type label, C pip meaning), AC 19. Before: 0.6.1 (2026-12-09, H-955, H-954; patch, no data change, built as is): CARD-056 landscape images are letterboxed in the portrait card frame (RJ: "nah keep all cards at the same orientation as it is now", "Keep letterbox"; replaces the proposed landscape frame; Open question 24 closed); new CARD-057 image alt = card name (RJ: "keep card name as alt"), empty where the name is visible next to the image (*default, proposed*), Riot `altText` not used. H-953: RJ accepts the API Contracts example printing as is ("example printing thats fine."). Before: 0.6 (2026-12-09, H-948; research [[Riot Content API Live Shape]] L28): card images. CARD-055 media base `https://map.rgpub.io/public/riftbound/latest/` (named by RJ in chat 2026-12-09, checked by the orchestrator's GETs; not in Riot's docs), committed default overridable by `RIOT_MEDIA_BASE_URL` (*default, proposed*); CARD-056 shown image `card_image_mockup` (RJ 2026-12-09), `illustration` kept as art only with new `art.illustrationUrl` (*default, proposed*), landscape note; CARD-005 restated for a known base; data contract comments; AC 15 rewritten; Open question 18 closed, 22 narrowed, 24 and 25 new. `schemaVersion` stays `'0.3'`. Builder: already running under H-948 (no new row). Before: 0.5 (2026-12-08, H-941 part b, live payload). Full history: [[Card Data Model changelog]] (archived). New entries go in the archive note.
