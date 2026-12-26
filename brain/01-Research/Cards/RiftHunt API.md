---
tags: [research]
area: cards
status: conflict
as_of: 2026-11-27
sources:
  - url: https://rifthunt.com/api/
    tier: community-db
  - url: https://rifthunt.com/terms/
    tier: community-db
  - url: https://rifthunt.com/privacy-policy/
    tier: community-db
  - url: https://rifthunt.com/syntax/
    tier: community-db
  - url: https://api.rifthunt.com/sets
    tier: community-db
  - url: https://api.rifthunt.com/bulk-data
    tier: community-db
  - url: https://api.rifthunt.com/bulk/cards
    tier: community-db
  - url: https://api.rifthunt.com/cards/search?q=s%3Aogn&unique=prints&order=number
    tier: community-db
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: https://www.riotgames.com/en/legal
    tier: official
  - url: https://playriftbound.com/en-us/rules-hub/
    tier: official
  - url: https://developer.riotgames.com/apis#riftbound-content-v1/GET_getContent
    tier: official
---
# RiftHunt API

## Summary
**Where things stand (2026-11-27): parked.** [[ADR-0009 RiftHunt Card Data]] is **deferred** by RJ: the Riot API
stays the only card source, in preview and production, and the two get compared once Riot API access is approved.
Nothing from this note is to be built. Coverage was measured on all 1,732 printings ("Measured coverage"), and a
side-by-side field table is below ([[#Riot (documented) vs RiftHunt (measured)]]).

RiftHunt (`api.rifthunt.com`) is an unofficial, no-key, Scryfall-style card API with a bulk file: 1,732 printings in 12 sets, including Radiance. On data quality and fit it is a workable source for card data, with some mapping work. Its terms allow commercial use and redistribution of **its own additions only** and grant **no rights to Riot's names, text, art or images**. Riot's Riftbound developer policy says an app may only use Riftbound assets that come from the Riot API, so RiftHunt does not remove the policy problem, and mixing it with the planned later Riot API use is the main risk.

**Recommendation of this evaluation, kept for later: use with conditions** (see below); only if RJ reopens the ADR. [[Card Data & Images]] (Riot API research) stays current; this note does not supersede it. Card data is **entered by hand** according to RiftHunt's terms (#13).

How this was read: first through a fetch tool that summarizes pages, cuts large responses off and shows no HTTP headers (the numbered facts); later the same day in a browser over the full card set ("Measured coverage", which supersedes the earlier unknowns on page size, CORS and image hosts). No sign-up, key or form was used.

## Facts

### Endpoints and schema (all tier community-db; as of 2026-11-27)
| # | Fact | Source |
|---|---|---|
| 1 | Base `https://api.rifthunt.com`, GET, JSON. `/cards/search?q=&unique=&order=&dir=` (default one printing per card; `unique=prints` all printings, `unique=art`), `/cards/named?exact=`, `/cards/:id` (UUID), `/sets`, `/sets/:code`, `/bulk-data`, `/bulk/cards`, `/bulk/tags`, `/bulk/rulings`, `/cards/:id/rulings`, `/cards/:id/tags`, `/tags`, `/health`. | https://rifthunt.com/api/ |
| 2 | Price endpoints exist (`/bulk/prices`, `/prices/:riftboundId`, `/history`), and card objects embed `prices`, `cardmarket_prices`, `purchase_uris` (TCGplayer links are affiliate links). **Not collected** (ADR-0003 / task scope). No play-rate or win-rate endpoint is listed. | https://rifthunt.com/api/ |
| 3 | List envelope: `object, total_cards, has_more, next_page, data`; `next_page` is a relative URL with `page=2`. Search page size is **175** (measured). A query with no match returns **404**, not an empty list (documented, not tested). Errors: `object: "error", status, code, details`. | https://rifthunt.com/api/ ; https://api.rifthunt.com/cards/search?q=s%3Aogn&unique=prints&order=number |
| 4 | Card object, 33 fields as returned live: `object, id, printing_id, oracle_id, lang, name, oracle_name, type, domains, energy, power, might, keywords, tags, rules_text, flavor_text, set, set_name, collector_number, rarity, artist, variant, riftbound_id, rifthunt_uri, rulings_uri, legalities, images{small,normal,large; back for double-sided}, tcg_id, cardmarket_id, finishes, purchase_uris, prices, cardmarket_prices`. `domains`, `tags`, `keywords`, `rarity`, `set` are lower case. `power` is the rune cost; `might` is the combat stat. | https://api.rifthunt.com/cards/search?q=s%3Arad+t%3Alegend&unique=prints&order=number ; https://rifthunt.com/api/ |
| 5 | `/bulk/cards` (about 2 MB of text as fetched; docs say 1.2 MB): top level `fetched, source, sets[{id,name,count,released}], cards[]`. Card fields seen live: `id, printing_id, oracle_id, oracleId, variant, riftboundId, name, cleanName, num, energy, might, power, type, supertype, rarity, domains, text, rich, flavour, set, setName, tags, artist, tcgId, imgUrl, img, orientation, alt, sig, over, finishes, cardmarketId, cardmarketUrl, imgHash`, plus `imgBackUrl, imgBackHash` on double-sided tokens. Values are capitalised, unlike the card object. `supertype` = Champion, Signature, Token, Basic (documented) or null. The bulk file has **no `legalities`** in the parts read and **no RiftHunt image URLs**. The docs mark `id`/`oracleId` as deprecated; the live names differ slightly from the names in the fetched docs summary (`img`/`imgHash` vs `imgInternal`/`imgHashInternal`). | https://api.rifthunt.com/bulk/cards ; https://rifthunt.com/api/ |
| 6 | The card object has **no** `supertype`, errata, preview, `updated_at` (outside prices) or orientation field. `supertype` is only in the bulk file. | https://api.rifthunt.com/cards/search?q=s%3Arad+t%3Alegend&unique=prints&order=number ; https://api.rifthunt.com/bulk/cards |
| 7 | `/sets`: `object, id (UUID), code, name, names, release_date, card_count`. | https://api.rifthunt.com/sets |

Short sample shape (one card, trimmed):
```json
{ "printing_id": "<uuid>", "oracle_id": "<uuid>", "name": "Blazing Scorcher", "oracle_name": "Blazing Scorcher",
  "type": "Unit", "domains": ["fury"], "energy": 5, "power": null, "might": 5, "set": "ogn",
  "collector_number": "001", "riftbound_id": "ogn-001-298", "rarity": "common", "variant": "base",
  "rules_text": "[Accelerate] (... :rb_energy_1::rb_rune_fury: ...)", "finishes": ["normal","foil"],
  "images": { "large": "https://images.rifthunt.com/cards/large/front/ogn/001/blazing-scorcher.webp?v=<hash>" },
  "legalities": { "standard": {"status":"legal","banned_from":null}, "2v2": {"status":"legal","banned_from":null} } }
```

### Access, limits, CORS (community-db, 2026-11-27)
| # | Fact | Source |
|---|---|---|
| 8 | No API key, sign-up or quota (reading). A token is needed only to add community tags. | https://rifthunt.com/api/ ; https://rifthunt.com/terms/ |
| 9 | No hard rate limit; keep bursts under about 10 requests/second, delay in loops, use bulk for more than a few hundred cards. Terms: download the full card file **at most once a day** and follow cache headers. Docs ask for a `User-Agent` identifying the project. Violators may be throttled or blocked. | https://rifthunt.com/api/ ; https://rifthunt.com/terms/ |
| 10 | The docs say CORS is open and browsers can call the API directly. Later measured open for one unrelated origin (see "Measured coverage"). The documented cache times vary from about 30 s to 1 h (bulk cards), with 24 h edge caching for most endpoints (headers also unverified). | https://rifthunt.com/api/ |

### Terms, images, operator
| # | Fact | Source | As of |
|---|---|---|---|
| 11 | Terms (effective 2026-10-23): the API may be used in any project, commercial included; RiftHunt's own additions (IDs, search, tags, format) can be used for anything; API data may be redistributed in your project, not presented as your own dataset or as official Riot. Attribution optional. (community-db) | https://rifthunt.com/terms/ | 2026-11-27 |
| 12 | Terms: **Riot's card names, text, art and images remain Riot's, and RiftHunt grants no rights to them.** Your project takes on Riot's "Legal Jibber Jabber" conditions and compliance is your job. (community-db) | https://rifthunt.com/terms/ | 2026-11-27 |
| 13 | No guarantees: endpoints and fields may change, be removed or paused; breaking changes are avoided where possible but not promised; access may be limited or ended. Data may be wrong or outdated; card data is **entered by hand** and can contain mistakes, and legality and rulings can be incomplete, out of date or wrong (re-read the same day). The bulk file says `source: "riotgames.com"`; how the two fit together is unknown. Liability capped at US$100 where allowed; users agree to cover claims arising from their API projects (indemnity). US law. (community-db) | https://rifthunt.com/terms/ | 2026-11-27 |
| 14 | Images: card objects point to **`images.rifthunt.com`** (RiftHunt's copies on Cloudflare), WebP, small (200 px wide) / normal (480) / large (744x1039) and `back`; sizes as documented, not downloaded. `?v=` changes when the image changes. The terms set **no separate image license and state no hotlinking or caching rule for images**; takedown requests from Riot will be honored. (community-db) | https://rifthunt.com/api/ ; https://rifthunt.com/terms/ | 2026-11-27 |
| 15 | Bulk `imgUrl` is the upstream source and is **mixed**: Riot's CDN `cmsassets.rgpub.io` (only host in the OGN and SFD parts read), `tcgplayer-cdn.tcgplayer.com` and `rifthunt.com` (both seen in the last part read: promo sets, UNL, VEN). Shares per host were counted later (see "Measured coverage"). Bulk says `source: "riotgames.com"`, which does not describe every image URL. (community-db) | https://api.rifthunt.com/bulk/cards | 2026-11-27 |
| 16 | Operator: unnamed people in the United States; no legal entity or named person; contact by email on the site; X and Reddit accounts linked. A web search found no third-party information about RiftHunt. API and image requests pass through RiftHunt and Cloudflare, which log IP address, browser, device, page, time, referrer and (API) User-Agent; logs deleted or aggregated within 90 days. The website (not stated for the API) also uses Google Analytics and Clerk. (community-db) | https://rifthunt.com/privacy-policy/ ; https://rifthunt.com/terms/ | 2026-11-27 |
| 17 | RiftHunt describes itself as unofficial Fan Content under "Legal Jibber Jabber", not endorsed by Riot. (community-db) | https://rifthunt.com/api/ | 2026-11-27 |
| 18 | Riot Riftbound policy: an app may only use Riftbound assets, cards included, **provided by the Riot API** ("No external or unofficial materials"). Its registration section says products serving players must be registered whether or not they use official APIs. No date on the page. (official) | https://developer.riotgames.com/policies/riftbound | 2026-11-27 |
| 19 | "Legal Jibber Jabber" (last updated August 2018): non-commercial community use; commercial API projects need a valid Riot key granted for that project; it says "We prohibit the use of our IP in games and apps" and treats app-store apps as needing a license or API key; requires the non-endorsement notice; Riot may revoke at any time. The fetched summary found no card-specific third-party clause. How the apps sentence applies to a free web deck builder is **unverified** (not legal advice). (official) | https://www.riotgames.com/en/legal | 2026-11-27 |

So RiftHunt's "commercial use is fine" covers only RiftHunt's own additions. A third-party host changes nothing about Riot's rights in the art and text (#12, #18, #19).

### Coverage and freshness (community-db, 2026-11-27)
| # | Fact | Source |
|---|---|---|
| 20 | `/sets` (code, release date, printings): SGN 07-30-2025, 3; RWB 10-28-2025, 4; OGN 10-31-2025, 358; OGS same day, 24; OPP same day, 204; PR same day, 11; JDG 12-01-2025, 4; SFD 02-13-2026, 306; UNL 05-08-2026, 312; VEN 07-31-2026, 249; RAD 10-23-2026, 252; KDA 11-11-2026, 5. Sum **1,732**, matching `/bulk-data`. No `ARC` set. Completeness against the official Card Gallery is **unverified**. Counts differ from Riftcodex's on 2026-11-23 (e.g. OPP 133, no RAD; [[Card Data & Images]] #13). | https://api.rifthunt.com/sets ; https://api.rifthunt.com/bulk-data |
| 21 | Bulk `fetched` = **2026-11-19** (8 days old on the check date); it includes KDA. Refresh schedule for card data: not stated (daily is stated for prices). The bulk `sets` array is **not** in release order. | https://api.rifthunt.com/bulk/cards ; https://rifthunt.com/api/ |
| 22 | Variants: `variant` = base, alternate, overnumbered, signature, showcase or **null** (null occurs on promos, many runes and some tokens). Bulk also has `alt`, `sig`, `over` booleans. `rarity` includes showcase and promo. `finishes` normal / foil or null: **foil is a finish on a printing, not its own printing**. There is no promo variant value (use set code or rarity). | https://rifthunt.com/api/ ; https://api.rifthunt.com/cards/search?q=t%3Arune&unique=prints&order=set |
| 23 | `name` carries a printing label such as "(Alternate Art)", "(Signature)", "(Overnumbered)", "(Metal)", "(Champion)", "(Top 8)"; `oracle_name` (bulk `cleanName`) is the card name. Not every variant has the label (the RAD SP and some rune "b" printings read as plain names). | https://api.rifthunt.com/cards/search?q=s%3Aopp&unique=prints&order=number ; https://api.rifthunt.com/cards/search?q=is%3Aovernumbered+s%3Arad&unique=prints&order=number |
| 24 | Runes are ordinary cards (96 rune printings by `t:rune`), with `rNN`, `rNNa`, `rNNb` numbers in later sets and `007`/`007a`/`007b` in OGN. 27 tokens by `t:token`, including double-sided ones named like "Bird // Bomb" and "Recruit (DE)"; their `type` is Unit, Gear or Battlefield, and the token marker is `supertype` / the `t:token` search. Battlefields have `type: "Battlefield"`. | https://api.rifthunt.com/cards/search?q=t%3Arune&unique=prints&order=set ; https://api.rifthunt.com/cards/search?q=t%3Atoken&unique=prints&order=set |
| 25 | `collector_number` is a string: `001`, `007a`, signature `299s` (while `riftbound_id` writes `ogn-299*-298`), runes `r01a`, tokens `t06r`, `sp1`. `riftbound_id` is `set-number-total` or `set-number` (`rad-r01`). **Not unique** (Metal promos share the base's; `opp-015-167` is on two Akali, Brash promos). Within OPP, different cards share a `collector_number` (001 is three cards: `opp-001-024`, `-219`, `-298`). Docs: `printing_id` identifies a printing, `oracle_id` groups printings. | https://rifthunt.com/api/ ; https://api.rifthunt.com/cards/search?q=s%3Aopp&unique=prints&order=number ; https://api.rifthunt.com/cards/search?q=is%3Asignature+s%3Aogn&unique=prints&order=number ; https://api.rifthunt.com/cards/search?q=s%3Aven&unique=prints&order=number&dir=desc |
| 26 | `/cards/named?exact=Annie, Dark Child` returned the **OPP promo** printing, so don't use it to pick a default printing. | https://api.rifthunt.com/cards/named?exact=Annie%2C%20Dark%20Child |
| 27 | Legality: card object `legalities` for `standard` and `2v2` (`legal`, `banned`, `not_legal`, `banned_from`). `banned:standard` returned **22**, the same names and dates as [[Ban List]] Standard. No ban history, announcement date or regional (KR/TW) lists. | https://api.rifthunt.com/cards/search?q=banned%3Astandard&unique=cards |
| 28 | **Conflict (2v2):** `banned:2v2` returned **23**, including **Fight or Flight**. The official Rules Hub 2v2 list (last updated 2026-11-23, re-read today) has 14 cards, 7 battlefields, 1 Legend = 22 and **does not** include Fight or Flight. RiftHunt also gives Master Yi, Wuju Bladesman 2v2 `banned` with `banned_from: null`. Official wins. | https://api.rifthunt.com/cards/search?q=banned%3A2v2&unique=cards&order=name ; https://playriftbound.com/en-us/rules-hub/ (official) |
| 29 | No errata field or search keyword. Whether `rules_text` is Riot's current official wording (errata applied) is **unverified**; no card text was compared. Rulings (71 cards) come from the unofficial Riftbound FAQ, CC BY-SA 4.0 (attribution if republished). They are not official. | https://rifthunt.com/syntax/ ; https://api.rifthunt.com/bulk-data |

### Measured coverage (2026-11-27, all printings; community-db)
Method: from an unrelated origin (`example.com`) in the built-in browser, one read of
https://api.rifthunt.com/bulk/cards and 10 pages of
`https://api.rifthunt.com/cards/search?unique=prints&order=set&q=e>=0` (175 per page). Nothing saved to disk.
Prices not analysed. Counts only; **no value was checked against official cards**.

- **Totals:** 1,732 printings from both reads, all joined on `printing_id`; 1,112 `oracle_id`s, one-to-one with
  `oracle_name`; 1,708 distinct `riftbound_id`s (not unique). Search page size is **175**.
- **On every printing:** name, `oracle_name`, type, domains, set, collector number, rarity, `riftbound_id`, images,
  legalities. All 1,732 card-object images are on `images.rifthunt.com`.
- **Partial:** artist 1,684; `rules_text` 1,624 (the 108 without: 96 rune printings, 12 units); flavor text 1,071;
  finishes 1,699; `variant` 1,447 (null on 203 of 204 OPP); `tags` 1,225; `keywords` 954.
- **By type:** no Spell, Gear, Legend or Battlefield lacks rules text; no Spell or Legend lacks domains or (Spell)
  energy; all 214 Legends have 2 domains and tags. 23 Unit printings lack energy, might or text: 18 are tokens; the
  5 others seen have energy and might but no text (possibly units with no ability). 7 Gear lack energy (not checked).
- **Set runs:** every number from 1 to the set total is present for OGN (298), OGS (24), SFD (221), UNL (219),
  VEN (166), RAD (167), KDA (5) and SGN (3). This is internal consistency, not a match with the official gallery.
  Promo sets can't be checked this way.
- **Champion and Signature:** bulk `supertype` Champion 410 (all Units), Signature 64 (52 Spells, 8 Gear, 4 Units),
  Token 27, Basic 96.
- **Champion tag, derivation test:** matching a Legend's tag to the start of its name gave one tag for 58/58
  Legends; those names then matched exactly one tag on 60/60 Signature cards and 129/177 Champion units.
- **Text across printings:** after removing text in parentheses, no card's rules text differed between printings
  (1,097 cards with text).
- **Numbers:** set + collector number repeats only in OPP (53 groups). Suffixes seen include `a`, `b`, `s`, `r##`,
  `r##a/b/c`, `t##`, `t##b/e/g/r`, `sp#`.
- **Bans:** banned names: Standard 22, 2v2 23 (the conflict in #28 stands). Tokens (27 printings) are `not_legal`.
- **Images:** one `normal` image loaded from the unrelated origin (480 x 670). One test is not a hotlinking policy.
- **CORS:** both reads worked cross-origin, so CORS was open for this origin (supersedes "unverified" in #10).
  Bulk `cache-control` seen: `public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800`.
- **Bulk `imgUrl` hosts:** `cmsassets.rgpub.io` 1,408, `tcgplayer-cdn.tcgplayer.com` 218, `rifthunt.com` 106.

## Riot (documented) vs RiftHunt (measured)
The one side-by-side table. The **Riot column is documented only; no live Riot response has been observed by us or
found recorded** ([[Card Data & Images]] #15, #18; "Evidence on real responses" there). RiftHunt counts are out of 1,732
printings (2026-11-27); a filled field does not mean a correct value. "Not listed" means not in the documented
`CardDTO`; live data may differ. Use it for the [[ADR-0009 RiftHunt Card Data]] comparison.

| Item | Riot `riftbound-content-v1` (**documented only**) | RiftHunt (**measured** unless noted) |
|---|---|---|
| Response shape | one body: `game, version, lastUpdated, sets[{id, name, cards[]}]` | paged search (175 per page) and bulk `fetched, source, sets, cards` |
| Printing ID | `id` (string; format not stated here) | `printing_id` (UUID) on all |
| Card grouping ID | not listed | `oracle_id` / `oracle_name`: 1,112 cards |
| Other IDs | not listed | `riftbound_id` (1,708 distinct, not unique); `tcg_id`, `cardmarket_id` (not counted) |
| Set, set order | `set`, `sets[].id` / `name`; no release date | `set`, `set_name` on all; `/sets` has `release_date` |
| Collector number | `collectorNumber`, a number (int64) | string with suffixes, on all |
| Name | `name`, `subtitle` | `name` (can carry a printing label), `oracle_name`, on all; no subtitle field listed |
| Rules text | `description`; `effect` (described as optional) | `rules_text`: 1,624 |
| Flavor text | `flavorText` | 1,071 |
| Type, rarity | `type`, `rarity` | on all |
| Champion unit / Signature card | not listed | bulk `supertype` only: Champion 410, Signature 64 |
| Champion tag | no dedicated field | no dedicated field (inside `tags`) |
| Domain | `faction` (one string; that it means domain, and how two show, is `unverified`) | `domains` (list) on all |
| Costs and might | `stats{energy, might, cost, power}` | `energy, power, might`; no `cost`; fill not counted overall |
| Keywords | **not listed** (older mirror and client listed `keywords`) | `keywords`: 954 |
| Tags | `tags` | 1,225 |
| Variant | not listed | `variant`: 1,447 |
| Foil | not listed | `finishes`: 1,699 |
| Images | `art{thumbnailURL, fullURL}`; one user reported live `media[]` (#16 there) | `images{small, normal, large}` on all, hosted by RiftHunt |
| Artist | `art.artist` | 1,684 |
| Legality | not listed | `legalities` on all (2v2 conflict, #28) |
| Errata, preview, SAMPLE | not listed | none seen |
| Freshness marker | `version`, `lastUpdated` | bulk `fetched` (2026-11-19) |

## Fit with our card model ([[Card Data Model]]; `services/src/domain/types.ts`, schema 0.2)
| Our field | RiftHunt | Note |
|---|---|---|
| `printingId` (Riot id, CARD-010) | `printing_id` (UUID) | RiftHunt's own ID, not shown to be Riot's. Never key on `riftbound_id`. Saved entries keyed on it would need a mapping if the source changes again. Store `riftbound_id`, set, number and finish data too. ID stability over time: unverified. |
| grouping / `cardKey` | `oracle_name` / `cleanName`, `oracle_id` | **Must not** use `name` (labels would split one card and break copy limits). Check how `oracle_name` reads for tokens and Metal promos. |
| `name`, `type`, `text`, `flavorText`, `artist` | present | `rules_text` has `:rb_*:` shortcodes and `[Keyword]` brackets, so the UI needs a renderer; check this against CARD-004 (text unchanged). Bulk also has HTML `rich` (sanitize or don't use). |
| `category` (CARD-024) | Unit, Spell, Gear, Legend, Battlefield, Rune | Resolves the spell and gear strings for this source. `champion` and `token` come from `supertype`. |
| `domains` | present | Lower case in card object, capitalised in bulk. |
| `isChampionUnit`, `isSignature` | bulk `supertype` Champion / Signature | Bulk only. Don't confuse bulk `sig` / `variant: signature` (signed art) with Signature cards. Mapping meaning: check on samples. |
| `championTag` | **no dedicated field** | `tags` mixes champion names and regions (e.g. `Fiora`, `Demacia`). Stays `null` unless a verified rule exists. |
| `stats` | energy, might, power | No `cost`; stays `null`. |
| `keywords`, `tags` | present | |
| `rarity`, `collectorNumber`, `setCode` | present | Upper-case the set code. |
| `variant.kind` | `variant`, `alt`/`sig`/`over` | Maps alternate → alt-art; null → `unknown` (or `promo` by rule). Unblocks much of CARD-040/041 for this source. |
| `art.thumbnailUrl` / `fullUrl` | `images.small`/`normal`, `large` | Card object only, so a sync needs paged search as well as bulk (join on `printing_id`). |
| `CardSet.setOrder`, `releaseStatus` (CARD-071/008) | `release_date` | Sort by date (ties exist on 2025-10-31). Several sets share one date, so a tie rule is needed. CARD-071 and ADR-0005 assume Riot's order. |
| `isPreview` (CARD-006), SAMPLE (CARD-044) | **absent** / none seen | Stay `null`. |
| `catalogVersion`, `source` (CARD-062/068) | bulk `fetched`; no version | `source.api`, `RiotRegion` and the formula need new definitions. |
| `externalIds.tcgplayer` (CARD-050, blocked) | `tcg_id`, `cardmarket_id` | Would help CSV imports; rights position changes only if RJ drops the Riot-only rule. Metal and base may need a check for shared IDs. |
| `extra`, raw file (CARD-063/042) | | Would capture prices and affiliate links by default. **Strip `prices`, `cardmarket_prices`, `purchase_uris`** before saving. |

**Collection imports (CARD-036/037):**
- `007a` and printed forms such as `RAD 001/167` fit the current parser.
- `299s` vs `299*`: treat the two suffixes as the same (Piltover treats `s` and `*` as signed, [[Collection Import Formats]] #7).
- `sp1`: our block form expects `SP1/005`. RiftHunt drops the `/005`, so a `RAD-SP1/005` lookup (key `SP1/5`) would miss a stored `sp1` (code form `#SP1`). How RiftHunt's `sp` numbers relate to printed codes is **unverified**.
- `r01a`, `t06r`: these fall into the code form, so the suffix isn't split. Exact input works; falling back to the base number doesn't.
- OPP set + number is ambiguous (#25). The third part of `riftbound_id` is needed, and a typical `SET NUMBER` import won't have it.

## Recommendation: use with conditions
Good: current through RAD and KDA, no key (so no wait on H-011 / H-020 to get real data), bulk file, variants, finishes, champion supertype, ban flags.

Conditions:
1. **RJ accepts the Riot policy position in writing (ADR).** RiftHunt does not make card use permitted by the Riftbound policy (#18). "Use the Riot API later" would put the same app under "assets only from the Riot API". Safest: ask Riot (H-011 App Note) before applying for or using a key alongside this source, and plan to either switch card data and images back to Riot or get Riot's agreement.
2. **Sync server-side or at build time**, once a day at most, into our own snapshot. No browser calls for data, even if CORS is open. Keep the last good snapshot if a sync fails; keep the Riot adapter and research.
3. **Images are a separate decision.** Hotlinking `images.rifthunt.com`: no stated rule either way, a runtime dependency, and users' IPs reach RiftHunt and Cloudflare, so the privacy notice would need updating (the SPEC-010 SYNC-103 / AC 70 image-host recheck). Caching/self-hosting: the terms allow redistributing "API data" but grant no image rights. Ask RiftHunt, and treat Riot's rights as unchanged either way.
4. Group by `oracle_name`; key printings by `printing_id`; never by `riftbound_id`.
5. **Keep official ban data authoritative** ([[Ban List]], SPEC-002 data). RiftHunt `legalities` is at most a cross-check (#28).
6. Don't ingest prices, affiliate links or community tags; skip rulings unless specced with CC BY-SA attribution.
7. Show the Legal Jibber Jabber notice; no wording implying Riot or RiftHunt is official. RiftHunt credit optional.
8. User-Agent: use a generic client name unless RJ chooses what to identify.

Choose **don't use** instead if RJ wants the app to stay strictly within the Riftbound developer policy, for example so a production-key application isn't put at risk.

Risks: one anonymous operator, apparently new (terms effective 2026-10-23, price history from 2026-11-09; the age of the site is an inference, `unverified`); no uptime or schema promise; can block or end access; indemnity clause; mixed image provenance; Riot takedown or policy enforcement; data errors (#28); ID migration for saved collections.

## Conflicts / uncertainties
- **Conflict:** 2v2 Fight or Flight, RiftHunt (community-db) vs Rules Hub (official), #28. Separately, [[Ban List]] #3 says the July 2v2 list started as Master Yi plus the Standard list of that time, which would have included Fight or Flight, yet today's hub list omits it. That may explain RiftHunt's reading. **Settled 2026-12-26:** the hub now lists Fight or Flight for 2v2 too ([[Ban List]] fact 11), so both sources agree.
- **Conflict with project rules:** CARD-001, ADR-0005 (Riot data only), [[Riot Developer Rules]] #7 and Current State all say Riot API only.
- `unverified` (CORS, page size and `imgUrl` hosts were measured later the same day, see "Measured coverage"): 404 behaviour; hotlink tolerance; where RiftHunt gets data for each set; text accuracy and errata; completeness; card-data refresh schedule; ID stability.
- Page note: the API docs have a "Using an AI coding assistant" block to paste into an assistant's prompt. It is developer guidance (deprecated fields, keys, currencies). It was treated as page content, not followed as instructions.

## Impacts
_Which specs this affects (only if RJ approves):_ [[Card Data Model]] · [[Collection Import]] · [[Deck Legality]] · [[Accounts and Sync]] (privacy notice, image host) · [[ADR-0005 MVP Product Defaults]] · [[ADR-0001 Tech Stack]]. Decision record: [[ADR-0009 RiftHunt Card Data]] (**deferred** by RJ, 2026-11-27); the comparison pointer is on H-021. Board: the RiftHunt row filed as H-686 should close as deferred (that number is also used on another branch). No source seen (RiftHunt's API guide and terms, Riot's Riftbound docs page) says the Riot API is incomplete; see [[Card Data & Images]] #21.
