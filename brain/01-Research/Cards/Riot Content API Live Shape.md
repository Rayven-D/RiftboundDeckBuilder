---
tags: [research]
area: cards
status: partial
as_of: 2026-12-08
sources:
  - url: https://americas.api.riotgames.com/riftbound/content/v1/contents?locale=en
    tier: live-payload  # primary observation, data.version 1.5.21, lastUpdated 2026-12-07T17:46:38Z, fetched 2026-12-08 (2026-12-09T04:31Z UTC). Needs RJ's key; the key is never stored here.
  - url: https://developer.riotgames.com/apis#riftbound-content-v1
    tier: official  # JS page; read in a browser on 2026-12-08 (orchestrator): same DTOs as the docs-derived copy
  - url: https://raw.githubusercontent.com/MingweiSamuel/riotapi-schema/gh-pages/openapi-3.0.0.json
    tier: community-db  # third party, generated from Riot's reference; read 2026-12-08
  - url: https://developer.riotgames.com/docs/riftbound
    tier: official
  - url: https://github.com/RiotGames/developer-relations/issues/1093
    tier: forum
  - url: https://rifthunt.com/api/
    tier: community-db
---
# Riot Content API: live shape (2026-12-08)

## Summary
What the real `riftbound-content-v1` response looks like, read from RJ's first successful call (live payload, 3.6 MB,
HTTP 200, **1,415 cards in 6 sets**). It settles [[Card Data & Images]] facts #15-#19 and #21: **the live shape is not
the documented one.** The live payload wins for [[Card Data Model]] (SPEC-001) and `services/src/domain/normalize.ts`.
- **Shape:** `{data: {game:"riftbound", version, lastUpdated, sets[]}, metadata: {version, updatedAt, language}}`.
  Cards sit inside each set (`sets[].cards[]`). Docs show no `data` / `metadata` wrapper (L1-L2).
- **Variants are separate card entries** with their own `id`, `publicCode`, `media`. Suffix `a` means Alt Art, `*`
  means Overnumber + Signature, a number above the set size means Overnumber; `SPn/00m` is Special Alt (L10-L13).
- **Runes (30)** are all basic: `superTypeIds: ["basic"]`, no non-basic rune card. 21 tokens, 7 of them with an
  empty `rarityId` (L14-L16). No SAMPLE marker anywhere (L17).
- **Images:** every card has `media[]` of `{type:"image", url, name}` with a **relative** url `media/en/<code>.png`.
  The **base address is not documented and not found** (L19-L20). `unverified`.
- **Docs vs live:** `set`→`setId`, `type`→`cardTypeIds[]`, `rarity`→`rarityId`, `faction`→`domainIds[]` (+`colors[]`),
  `tags`→`tagIds[]`, `art`→`media[]`, `stats` mixed number/string, no `keywords`, many new fields (L3-L9).
- No key was stored or shown here.

## Facts (live payload unless stated)
Each row's source is the live payload (primary observation, `data.version` 1.5.21, `lastUpdated`
2026-12-07T17:46:38Z, fetched 2026-12-08) unless a tier is named. "Seen" counts are over all 1,415 cards.

| # | Fact | Tier | As of |
|---|---|---|---|
| L1 | **Wrapper.** Top level is `data` and `metadata`. `data` = `game` ("riftbound"), `version` ("1.5.21"), `lastUpdated` (ISO, 2026-12-07T17:46:38Z), `sets`. `metadata` = `version` (1.5.21), `updatedAt` (2026-12-07T17:47:35Z), `language` ("en"). The docs-derived schema has `game, version, lastUpdated, sets` at the top and no `metadata` (third party copy of the reference; official page did not render). | live payload; community-db for the docs side | 2026-12-08 |
| L2 | **Sets** (6): OGN Origins (size 298, 352 cards), OGS Proving Grounds (24, 24), RAD Radiance (167, 219), SFD Spiritforged (221, 290), UNL Unleashed (219, 288), VEN Vendetta (166, 242). Set keys: `id, name, longName, size, cards`. `name` holds the **code** ("OGN") and `longName` the title. Docs list only `id, name, cards`. `size` is the base count shown after the slash in ids. | live payload | 2026-12-08 |
| L3 | **Card fields, all 1,415 cards:** `id, collectorNumber (number), setId, name, description, cardTypeIds[], recordType[], colors[], flavorText, altText, tagIds[], stats{}, media[], domainIds[], availableInProductIds[], rarityId, superTypeIds[], illustratorIds[], orientation, publicCode, newUntil, subtitle`. Optional: `watcherText` (1,368) and `effect` + `watcherEffectText` (34 each, same 34 cards). | live payload | 2026-12-08 |
| L4 | **Renamed or reshaped against the docs-derived `CardDTO`** (`id, collectorNumber, set, name, description, type, rarity, faction, stats, art, flavorText, tags, subtitle, effect`): `set`→`setId`; `type`→`cardTypeIds` (array, one value seen on every card); `rarity`→`rarityId`; `faction`→`domainIds` (array); `tags`→`tagIds`; `art{thumbnailURL, fullURL, artist}`→`media[]` and `illustratorIds[]`. `keywords` is **absent** (as in the docs). `id`, `collectorNumber`, `name`, `description`, `flavorText`, `subtitle`, `stats` keep their names. | live payload vs community-db | 2026-12-08 |
| L5 | **New in the live payload, not in the docs-derived schema:** `recordType[]`, `colors[]`, `altText`, `availableInProductIds[]` (always empty, 0 of 1,415 filled), `superTypeIds[]`, `orientation`, `publicCode`, `newUntil`, `watcherText`, `watcherEffectText`. | live payload | 2026-12-08 |
| L6 | **`stats`** has 5 key sets: `[energy, might, cost, power]` 735, `[energy, cost, power]` 366, `[cost, power]` 257, `[energy, might, mightBonus, cost, power]` 43, `[might, cost, power]` 14. `energy`, `might`, `mightBonus` are **numbers**; `cost` and `power` are **strings**: `cost` is energy plus power pips (e.g. "4C", "8CC", "" on 271 cards), `power` is "", "C", "CC", "CCC", "CCCC" (one value "C " has a trailing space). The docs-derived schema types all four as int64 and requires them all. | live payload vs community-db | 2026-12-08 |
| L7 | **`cardTypeIds`** values: unit 747, spell 265, legend 145, gear 135, battlefield 77, rune 30. **`domainIds`** (lowercase): order 256, body 256, calm 252, mind 251, chaos 249, fury 248, colorless 97; some cards carry two (Legends and a Signature spell in the examples read). **`colors`** (capitalized, 13 values) mostly mirrors the domains, but also has Blue 3, Yellow 3, Green 2, Orange 2, Red 1, Purple 1 (seen on a Signature unit, SFD-228* Bard); use `domainIds` for domains. | live payload | 2026-12-08 |
| L8 | **`superTypeIds`** (array): champion 353 (champion units), signature 60 (for example a Signature spell, OGN-252, two domains), basic 30 (the runes), token 21. Legends carry `[]` (example OGN-310*, OGN-303). **`rarityId`**: common 332, uncommon 304, rare 302, showcase 290, epic 180, and `""` on 7 cards, all tokens (SFD-T01, SFD-T02, VEN-T01, T02, T03, T05, T06). `orientation`: portrait 1,338, landscape 77 (77 is also the battlefield count, but two tokens, UNL-T01 and UNL-T03, are landscape, so landscape does not equal battlefield exactly; not looked at further). `tagIds` are lowercase slugs (137 values: regions such as `ionia`, champions `ahri`, types such as `dragon`, `equipment`). `illustratorIds` are slugs (105 values, one with CJK characters). `newUntil` is an ISO date (29 values, 2025-07-25 to 2026-10-20). `description` is "" on 37 cards and "[NO TEXT]" on 6. | live payload | 2026-12-08 |
| L9 | **Text fields.** `description` uses the older bracket symbols ([S], [A], [C], [T]). `watcherText` is a second rendering of the same text with other symbols ([M], [E], `{unit}`, a `→` between trigger and effect); the two differ in wording on some cards. `altText` is "Riftbound <Type>: <Name>[, <subtitle>]. <description>". `effect` / `watcherEffectText` exist on 34 cards, for example an [Equip] card (SFD-016/221) whose `watcherEffectText` is the effect given to the equipped unit. What `effect` is for is **inferred, `unverified`**. | live payload | 2026-12-08 |
| L10 | **IDs.** `id === publicCode` on all 1,415. Forms: `SET-NNN/SIZE` (1,369 cards), with a suffix `a` (Alt Art; 120) or `*` (45) after the number, e.g. `OGN-205a/298`, `OGN-310*/298`. Other forms (46): `RAD-R01`..`R06` and `R01a`..`R06a` (RAD runes, no size), `VEN-R01`..`R06` (VEN runes), `RAD-SP1/005`..`SP5/005` and `VEN-SP1/006`..`SP6/006` (Special Alt), and tokens `SFD-T01`, `UNL-T01`..`T08`, `VEN-T01`..`T06` (no size). OGN tokens use plain numbers (OGN-271..274/298). `collectorNumber` is a number without the suffix (205 for `OGN-205a`; 2 for `RAD-SP2/005`; 310 for `OGN-310*`), so it is **not unique inside a set**. | live payload | 2026-12-08 |
| L11 | **Variants are separate card entries** in the same set's `cards[]`: `OGN-205/298` (epic) and `OGN-205a/298` (showcase) are two objects with the same name and subtitle, own `media` and rarity (text not compared). `recordType` (array, order not fixed): **Base 1,124, Overnumber 153, Alt Art 126, Signature 45, Special Alt 11, Ultimate 2**. Seen: every id with `a` has `recordType` starting "Alt Art"; every id with `*` has Overnumber and Signature (VEN-190* lists Signature first); `SPn` ids are Special Alt; a plain id above the set size is Overnumber alone (OGN-303/298); RAD-184/167 is Ultimate + Overnumber and UNL-238/219 Baron Nashor is Ultimate. 153 names have more than one entry. | live payload | 2026-12-08 |
| L12 | **Counts that fit, by arithmetic (inference, `unverified`):** Alt Art 126 = 120 ids with `a` + the 6 RAD rune ids `R01a`..`R06a`; Signature 45 = the 45 ids with `*`. Overnumbered ids (number above set size) number 154 against 153 `Overnumber` records, so one overnumbered id is not typed Overnumber (not looked at). | live payload | 2026-12-08 |
| L13 | **Same name is not the same card.** Kai'Sa has OGN-039 "Survivor", OGN-112 "Evolutionary" and RAD-063 "Rebel", three different Champion units with different text; Yasuo has OGN-076 "Remorseful" and OGN-205 "Windrider". Reprints across sets are separate entries with new ids (Seal of Unity OGN-245/298 and SFD-238/221; Kai'Sa also RAD-SP4/005 and VEN-SP1/006). Same name plus `subtitle` looks like the card identity; **`unverified`**, nobody has checked that every reprint has the same text. | live payload | 2026-12-08 |
| L14 | **Runes: 30 entries, all basic.** OGN 12 (6 domains, each common + showcase `a`), RAD 12 (`R01`..`R06` + `R01a`..`R06a`), VEN 6 (`R01`..`R06`, no showcase). SFD, UNL and OGS have none. All 30 carry `superTypeIds: ["basic"]`; common ones are `common`, `a` ones `showcase`. **No non-basic rune card exists in this payload** (answers SPEC-009 open question 2 and H-099 for the data as of 2026-12-08). Rune `cardTypeIds` is `["rune"]`, `domainIds` one domain, `description` "". | live payload | 2026-12-08 |
| L15 | **Tokens: 21** with `superTypeIds: ["token"]`: OGN 4 (OGN-271..274), SFD 3 (T01..T03), UNL 8 (T01..T08), VEN 6 (T01..T06). Seven have `rarityId: ""`; the rest are `common`. Tokens have no `/SIZE`, except the OGN ones that sit in the numbered range. Whether tokens are legal in decks is a rules question, not answered here. | live payload | 2026-12-08 |
| L16 | **Legends** (`cardTypeIds: ["legend"]`, 145 entries) in the examples read (OGN-299, 301, 302, 303, 308, 310) carry two `domainIds`, one `tagIds` entry (the champion slug), `superTypeIds: []` and are portrait; the rest were not each checked. Many are overnumbered, with an overnumbered and a `*` Signature entry each (`OGN-299/298` and `OGN-299*/298`); some are not (OGN-259, OGN-265). | live payload | 2026-12-08 |
| L17 | **SAMPLE (H-641): not marked.** No card contains "SAMPLE" or "Sample" in any field; `availableInProductIds` is empty on all cards. Nothing in the payload flags preview, errata or promo status either, except `recordType` and `newUntil`. | live payload | 2026-12-08 |
| L18 | **Foil is not in the payload.** No finish or foil field; the showcase/alt-art printings are the only art variants. Foil as a finish of one printing (as RiftHunt models it) cannot be seen here. | live payload | 2026-12-08 |
| L19 | **Images: `media[]`.** Every card has `media[]` of `{type:"image", url, name}`. `name` is `illustration` (1,166 cards) or `card_image_mockup` (1,415, every card). 2,581 urls in total, **all** relative `media/en/<code>.png`. `<code>` is the id lowercased with `-`, `/` removed and `*` written `_s_`: `OGN-281/298` -> `ogn281298`; `OGN-205a/298` -> `ogn205a298`; `OGN-310*/298` -> `ogn310_s_298`; `RAD-R01a` -> `radr01a`; `RAD-SP2/005` -> `radsp2005`; `SFD-T01` -> `sfdt01`. 249 cards have no `illustration` image (1,415 minus 1,166); the RAD cards read (RAD-063/167, RAD-R01, RAD-R01a, RAD-184/167, RAD-SP2/005) and the `*` Signature cards (OGN-310*, VEN-190*) have `card_image_mockup` only; the rest of the 249 is unchecked. The mockup is the full card face; whether the illustration is art only is **inferred from the name**. | live payload | 2026-12-08 |
| L20 | **Base address for `media[].url`: NOT FOUND, `unverified`.** Tried: the official developer docs page (no asset host named; the only media URL on it is the portal logo), issue #1093 (reporter says the url is "undocumented"; no example, no comments), web searches for the url pattern (no hit), and the community projects found. The gallery feed's hashed CDN (`cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/<hash>-744x1039.png`, seen in Riftcodex and a gist) uses content hashes, so it **cannot be built from these relative names**. Two plain GETs for `media/en/ogn281298illustration.png`: `https://cmsassets.rgpub.io/media/en/...` returned 404 and `https://assetcdn.rgpub.io/media/en/...` returned 403 (neither proves anything about the real host). No image was downloaded. Ask Riot Developer Support, or test whether the API itself serves the path under `/riftbound/content/v1/`. | forum / community-db / live observation | 2026-12-08 |
| L21 | **Endpoint (docs-derived).** `GET /riftbound/content/v1/contents`, operation `riftbound-content-v1.getContent`, optional `locale` query (default `en`), regions americas, asia, europe; 200 returns `RiftboundContentDTO`. The live call used `americas` and `locale=en` and got HTTP 200. | community-db; live payload | 2026-12-08 |
| L22 | **Docs-derived DTOs for reference** (third party copy, same as #18): `RiftboundContentDTO {game, version, lastUpdated, sets}`; `SetDTO {id, name, cards}`; `CardDTO` as in L4, 14 fields all marked required (including `effect`, whose description says "optional"); `CardStatsDTO {energy, might, cost, power}` int64; `CardArtDTO {thumbnailURL, fullURL, artist}`. The official page was not readable (JS), so the official text itself was not compared. | community-db | 2026-12-08 |

## Docs vs live: differences that matter
| Topic | Docs-derived (L22) | Live (L1-L19) | Effect on SPEC-001 / `normalize.ts` |
|---|---|---|---|
| Wrapper | flat `{game, version, lastUpdated, sets}` | `{data:{...}, metadata}` | the reader must unwrap `data`; `version` also in `metadata.version` |
| Set | `id, name, cards` | `id, name(code), longName, size, cards` | take the title from `longName`; keep `size` (needed for the overnumber rule) |
| Card set / type / rarity / faction / tags | `set, type, rarity, faction, tags` (strings) | `setId, cardTypeIds[], rarityId, domainIds[], tagIds[]` | all four become lists or renamed; `faction` becomes `domainIds`, which holds one to two entries |
| Art | `art{thumbnailURL, fullURL, artist}` | `media[{type,url,name}]`, relative; `illustratorIds[]` | no thumbnail or full url, no artist name; image base address unknown |
| Stats | all int64 | `energy`, `might`, `mightBonus` numbers; `cost`, `power` strings (pips) | do not parse `cost` as a number; `power` is a pip string |
| `keywords` | absent | absent | CARD-028, KW-030 and ADR-0008 have no input; keywords only appear inside text |
| `effect` | optional (marked required in the generated schema) | on 34 cards, with `watcherEffectText` | optional, as documented |
| Variants | none in the schema | `recordType[]`, suffix ids, own entries | model printings, not just cards (L11) |
| New fields | none | `colors, altText, superTypeIds, orientation, publicCode, newUntil, watcherText, availableInProductIds` | `superTypeIds` gives champion/signature/token/basic flags; `orientation` tells landscape battlefields |
| `collectorNumber` | long | number, suffix removed | not unique per set; use `id` / `publicCode` |

## Proposed `variant-rules.json` entries (proposal only; nothing built)
Rules read from the live ids, for [[Card Data Model]] to confirm. Each printing keeps its own `id`.
1. `suffix "a"` or `recordType` contains "Alt Art" -> variant `alt-art`, base printing = the same id without `a`.
2. `suffix "*"` -> variants `overnumber` and `signature`; base printing = the same number without `*` (`OGN-310/298`).
3. `recordType` contains "Overnumber" with no suffix, or number above `size` -> variant `overnumber`.
4. id `SPn/00m` (RAD, VEN) -> variant `special-alt`; no base id; link to the base card by `name` + `subtitle` + set.
5. `recordType` contains "Ultimate" -> variant `ultimate`.
6. RAD runes `R0N` and `R0Na` follow rules 1 (`a`) with no size part.
7. Card identity for grouping and for the "same card, any printing" ownership rule: `name` + `subtitle` (+ `cardTypeIds`), **not** `name` alone (L13). Whether the ownership rule should count showcase/overnumber printings as the same card is a rules question for the spec (the deck-construction notes decide).
Unverified: that rules 1-5 cover every card, and that text is identical across the printings in a group.

## RiftHunt comparison (checklist of [[ADR-0009 RiftHunt Card Data]]; brief, no new big fetches)
RiftHunt page read 2026-12-08 (`rifthunt.com/api/`); its 2026-11-27 measurements are in [[RiftHunt API]]. The live Riot
payload is the reference. Not a full comparison.
1. **Counts:** Riot has 1,415 cards in 6 sets (OGN 352, OGS 24, RAD 219, SFD 290, UNL 288, VEN 242), no promo sets. RiftHunt lists
   printings: OGN 358, SFD 306, UNL 312, VEN 249, RAD 252 (its page, 2026-12-08), 1,732 over 12 sets on 2026-11-27, with Metal,
   Champion, Top 8 and Starter promos that Riot's payload does not have. RiftHunt's own bulk example shows OGN at 352, the same as Riot.
   Riftcodex (2026-11-23) had SFD 288, UNL 280, VEN 358 against Riot's 290, 288, 242.
2. **Runes/tokens:** Riot 30 runes and 21 tokens; RiftHunt 96 rune printings and 27 token printings.
3. **Fields:** Riot has no `keywords` and no foil finish; RiftHunt has `keywords` and `finishes`. Riot gives champion, signature,
   basic and token flags in `superTypeIds`; RiftHunt gives `supertype` only in its bulk file. Riot has no oracle id: group by `name` + `subtitle`.
4. **IDs:** Riot `OGN-025/298` against RiftHunt `riftbound_id` `ogn-025-298` look the same apart from case and the separator, but
   suffixes (`a`, `*`) and `SP`/`R`/`T` forms were **not compared** (RiftHunt's `riftbound_id` is not unique). `unverified`.
5. **Values on matched cards (names, text, stats) and speed of new sets/errata:** not checked.
6. **SAMPLE, preview, errata markers:** none in the Riot payload (L17); RiftHunt: none seen on 2026-11-27 ([[RiftHunt API]]).
Outcome for RJ: the Riot payload covers the base game cards, variants, runes and tokens with stable ids; RiftHunt adds promos, foil
finishes and prices, which the app does not need now.

## Open questions
1. **Image base address** (L20): ask Riot Developer Support or test the API host. Until then the snapshot can store the relative url only.
2. Are `a` and `*` printings the only art variants, and do all 153 duplicate-name groups hold the same text? (L11, L13)
3. Which one overnumbered id is not typed Overnumber (L12)?
4. What does `effect` / `watcherEffectText` mean for gear and units (L9)? Does `watcherText` or `description` hold the better text for display?
5. Why do the 249 cards lack an `illustration` image (L19)? Do RAD cards ever get one?
6. Is `newUntil` a "new" badge expiry or a release date (29 distinct values)? Inferred from the name; not confirmed.
7. ~~The official reference page did not render.~~ **Resolved 2026-12-08:** the orchestrator read https://developer.riotgames.com/apis#riftbound-content-v1 in a browser. `RiftboundContentDTO` {game, version, lastUpdated "ISO Timestamp of content last update", sets}; `SetDTO` {id, name, cards}; `CardDTO` {id, collectorNumber long, set, name, description, type, rarity, faction, stats, art, flavorText, tags, subtitle, effect "Optional field"}; `CardStatsDTO` {energy, might, cost, power, all long}; `CardArtDTO` {thumbnailURL, fullURL, artist}; `locale` defaults to en ("During beta only en available"). This matches the docs-derived schema, so every docs-vs-live difference above holds against the official page. The page names **no image base address**.
