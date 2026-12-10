---
tags: [research]
area: cards
status: partial  # live payload read 2026-12-08; image base address found 2026-12-09 (RJ + GETs, not in Riot docs); hotlink vs. cache open
as_of: 2026-12-08  # live payload (companion note). Facts #1-#22 keep their own as-of date.
sources:
  - url: https://americas.api.riotgames.com/riftbound/content/v1/contents?locale=en
    tier: live-payload  # primary observation by RJ's key, data.version 1.5.21, fetched 2026-12-08 (needs a key; see the companion note)
  - url: https://developer.riotgames.com/apis#riftbound-content-v1/GET_getContent
    tier: official
  - url: https://github.com/RiotGames/developer-relations/issues/1093
    tier: forum
  - url: https://github.com/RiotGames/developer-relations/issues/1200
    tier: forum
  - url: https://raw.githubusercontent.com/MingweiSamuel/riotapi-schema/gh-pages/openapi-3.0.0.json
    tier: community-db
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: https://developer.riotgames.com/docs/riftbound
    tier: official
  - url: https://www.riotgames.com/en/legal
    tier: official
  - url: https://developer.riotgames.com/terms
    tier: official
  - url: https://playriftbound.com/en-us/card-gallery/
    tier: official
  - url: https://glama.ai/mcp/servers/@chirpon9/riot-docs-mcp/blob/bd23bbcbe155efed4c6774a7dde0bb8020d76191/src/riot_docs/riftbound-content-v1.md
    tier: community-db
  - url: https://riftcodex.com/faq
    tier: community-db
  - url: https://riftcodex.com/docs/endpoints/cards
    tier: community-db
  - url: https://api.riftcodex.com/sets
    tier: community-db
  - url: https://github.com/apitcg/riftbound-tcg-data
    tier: community-db
---
# Card Data & Images

## Summary
**Where things stand (2026-12-08): we have a live payload.** RJ's key worked (HTTP 200, `data.version` 1.5.21, 1,415 cards
in 6 sets). Full facts, with sources: [[Riot Content API Live Shape]] (L1-L22). In short:
- **The live shape is not the documented one** (live payload; settles #15, #16, #18, #19): cards have `setId`,
  `cardTypeIds[]`, `rarityId`, `domainIds[]`, `tagIds[]`, `media[]` (not `art`), `superTypeIds[]`, `recordType[]`,
  `publicCode`, `orientation`, `newUntil`; the wrapper is `{data, metadata}`; **no `keywords`**; `stats.cost` and
  `stats.power` are strings.
- **Variants are separate entries** with their own ids (`a` = Alt Art, `*` = Overnumber + Signature, `SPn/00m` =
  Special Alt). **Runes: 30, all basic. Tokens: 21. No SAMPLE marker.** No dev-key 403 happened (#20 did not apply to RJ's key).
- **Images:** `media[].url` is relative (`media/en/ogn281298illustration.png`). **Base address (2026-12-09):
  `https://map.rgpub.io/public/riftbound/latest/`**, named by RJ and checked by the orchestrator's GETs (HTTP 200
  PNGs); Riot's own domain, but no Riot document names it ([[Riot Content API Live Shape]] L28). Versioned paths are
  `unverified`. Hotlink-vs-cache is still unanswered by Riot (#7).
- Approval and policy facts (#1-#8, #20, #22) are unchanged.

**Older state (2026-11-27, superseded by the paragraph above).** The Riot API is still the **only** card source (RiftHunt was evaluated and
[[ADR-0009 RiftHunt Card Data]] is **deferred**). We have **no live Riot data**, and a search found **no recorded
successful `riftbound-content-v1` response** anywhere public (#17; "Evidence on real responses" below).
- **Documented** (official, #15; matches a machine-readable copy of Riot's reference, #18): `CardDTO` has `art`,
  `subtitle` and `effect`, and **no `keywords` field**. The older mirror (#9) and an older generated client (#19)
  do list `keywords`.
- **Observed:** one user's report (Aug 2025, unconfirmed) that live cards had `media[]` instead of `art` (#16); and
  **403 for keys without Riftbound access**, development keys included (#20). Our plan to read a live payload with
  a dev key (SPEC-001 CARD-067, open question 1) may not work.
- **Incomplete data:** **no source found** that says the Riot API is incomplete, lags releases, or misses sets,
  cards or fields (#21). Riot only says it gives access to "select" assets.
- **Approval:** no official review time found; developers report waits of months, some still pending (#22).

**Policy (as of 2026-11-23).** An app **may only use Riftbound assets (card images included) that come from the Riot
API**, which needs an **app-specific key** that Riot approves case by case. Deck builders and card libraries are
approved use cases. Publishing or keeping "metagame-defining data" is forbidden (handled by
[[ADR-0003 Tournament Results Only]]). Riftcodex, an unofficial no-key API, lacked Radiance on 2026-11-23 (#13; not
re-checked). Another unofficial source: [[RiftHunt API]].

**Recommendation:** keep the pipeline on `riftbound-content-v1`, and treat its real field names as unknown until a
live payload is read. Don't ship images that aren't served via the Riot API. Treat images as **hotlink-only, no
self-hosted copies** (the policy doesn't say whether caching is allowed, so ask Riot Developer Support).

**Documented Riot fields next to RiftHunt's measured fields:** [[RiftHunt API#Riot (documented) vs RiftHunt (measured)]].

## Facts
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | Riot's Riftbound developer docs say the Riot API gives authorized access to select Riftbound assets, including card art and rulesets. Use needs a written license or an **app-specific API key**, applied for through the Developer Portal (app description, user flow, URL, and a prototype or mockup). Riot may grant, deny or revoke keys at its discretion. (official) | https://developer.riotgames.com/docs/riftbound | 2026-11-23 |
| 2 | **Approved use cases:** deck builders and card libraries. **Prohibited:** automated rules enforcement in digital play, standalone Riftbound clients, small or personal-audience apps, "middle-man" data resellers, blockchain, gambling, ranked ladders or matchmaking, and **apps that publish or retain metagame-defining data** (for example play rates for decks or cards, win rates, matchup differentials). (official) | https://developer.riotgames.com/policies/riftbound | 2026-11-23 |
| 3 | **Assets rule:** the app may only use Riftbound assets (including cards) provided by the Riot API. No external or unofficial materials. Cards must show official English text, or Riot's official translation from the API. Previewed, unreleased cards are allowed if labelled. (official) | https://developer.riotgames.com/policies/riftbound | 2026-11-23 |
| 4 | Apps must implement the applicable rules from the API. For example, **a built-in deckbuilder must enforce official deckbuilding rules**. Riot expects timely support for new card properties. (official) | https://developer.riotgames.com/policies/riftbound | 2026-11-23 |
| 5 | **Monetization:** the app must be registered and Approved, a free tier is required (ads are allowed in it), and paid content must be transformative. Allowed payment models: subscriptions, donations, crowdfunding, and non-cashable currency. (official) | https://developer.riotgames.com/policies/riftbound | 2026-11-23 |
| 6 | **Required notice:** the app must show Riot's "Legal Jibber Jabber" statement where users can easily find it, ending with the line that Riot Games does not endorse or sponsor the project. It must not imply Riot endorsement. (official) | https://developer.riotgames.com/policies/riftbound ; https://www.riotgames.com/en/legal | 2026-11-23 |
| 7 | **Hotlink vs. cache:** neither the Riftbound policy, the general API policies (last updated 2025-05-29), nor the API Terms (last updated 2013-12-09) has an explicit rule on caching or hotlinking images. The Terms do require deleting all Game Information if the agreement ends. **Unresolved.** (official, by absence) | https://developer.riotgames.com/policies.html ; https://developer.riotgames.com/terms | 2026-11-23 |
| 8 | Riot's general fan-content policy ("Legal Jibber Jabber", last updated Aug 2018) grants a non-commercial license to use Riot IP. Commercial use is allowed for **API projects with a valid key** under the API terms. Riot logos and trademarks can't be used in project names or domains. (official) | https://www.riotgames.com/en/legal | 2026-11-23 |
| 9 | **Older mirror; for the live field list use [[Riot Content API Live Shape]] (2026-12-08).** Endpoint: `GET /riftbound/content/v1/contents?locale=en` (regions AMERICAS, ASIA, EUROPE; only `en` during beta). It returns `{game, version, lastUpdated, sets[{id, name, cards[]}]}`. Each card has `id, collectorNumber, set, name, description, type, rarity, faction, stats{energy, might, cost, power}, keywords[], art{thumbnailURL, fullURL, artist}, flavorText, tags[]`. **No explicit variant field** in this schema. (community mirror of the official docs; not confirmed on developer.riotgames.com, whose page didn't render endpoint details) | https://glama.ai/mcp/servers/@chirpon9/riot-docs-mcp/blob/bd23bbcbe155efed4c6774a7dde0bb8020d76191/src/riot_docs/riftbound-content-v1.md | 2026-11-23 |
| 10 | The official **Card Gallery** (playriftbound.com, formerly riftbound.leagueoflegends.com, which now 302-redirects) lists cards by set, with filters and search. Alternate printings (for example Showcase versions) appear as **separate entries**. The detail view shows a public code such as `RAD-SP1/005`, a URL anchor such as `#card-gallery--rad-sp1-005`, and energy, power, might, domain, type, tags, ability, rarity (for example "Showcase"), artist, and set. No public API or download. (official, seen in browser) | https://playriftbound.com/en-us/card-gallery/ | 2026-11-23 |
| 11 | **Riftcodex** is an unofficial fan REST API ("inspired by Scryfall"), not affiliated with Riot, says it operates under Riot's fan content policy, and needs no auth. Base `https://api.riftcodex.com`, with endpoints `/cards`, `/cards/{id}`, `/cards/riftbound/{id}`, `/cards/tcgplayer/{id}`, `/cards/name`, `/sets`, paginated (max 100). Rate limits and data license aren't stated. (community-db) | https://riftcodex.com/faq ; https://riftcodex.com/docs/endpoints/cards | 2026-11-23 |
| 12 | Riftcodex card shape (sample `ogn-001`): `riftbound_id` `ogn-001-298`, `tcgplayer_id`, `collector_number`, `set{set_id, label}`, `classification{type, supertype, rarity, domain[]}`, `media{image_url, artist, accessibility_text}`, `metadata{alternate_art, overnumbered, signature, updated_on}`. The **`image_url` points to Riot's CDN** (`cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/...png`). (community-db) | https://api.riftcodex.com/cards/riftbound/ogn-001 | 2026-11-23 |
| 13 | Riftcodex `/sets` returns OGN (352), OGS (24), SFD (288), UNL (280), VEN (358), plus promo sets OPP (133), JDG (3) and PR (13). **Radiance (RAD, released 2026-10-23) is missing**, and `?set_id=rad` returns 0 cards. (community-db) | https://api.riftcodex.com/sets | 2026-11-23 |
| 14 | `apitcg/riftbound-tcg-data` on GitHub is a small repo (6 commits) with no stated license or recency. Not suitable as a primary source. (community-db) | https://github.com/apitcg/riftbound-tcg-data | 2026-11-23 |
| 15 | **[Superseded 2026-12-08 by the live payload: [[Riot Content API Live Shape]] L4-L6; the DTO list below is the docs side only. On 2026-12-08 the official page did not render for us again, so the docs-derived copy (#18) was used.]** **Official reference now renders without login** (read in a browser). `CardDTO` = `id, collectorNumber (long), set, name, description, type, rarity, faction, stats, art, flavorText, tags, subtitle, effect (optional)`. **No `keywords` field is listed**, unlike #9's mirror; `subtitle` and `effect` are new compared with it. `stats` = `energy, might, cost, power`; `art` = `thumbnailURL, fullURL, artist`. Only `en` during beta. Live data may differ (#16). [[Keyword Explanations]] and [[ADR-0008 Keyword Glossary Source]] assume `keywords`: check them against the live payload. A numeric `collectorNumber` alone could not hold a suffix such as `007a`. (official) | https://developer.riotgames.com/apis#riftbound-content-v1/GET_getContent | 2026-11-27 |
| 16 | **[Settled 2026-12-08: the live payload returns `media[]` and no `art`; the base address for `url` is still not found. [[Riot Content API Live Shape]] L19-L20. Fact 16 of this note is the one the board asked to settle.]** An **open bug report** (opened 2025-08-18, no comments) says the live response returned `media: [{type, url, name}]` in place of `art`, with `url` values whose base address is undocumented. One user's report, not confirmed by Riot; whether it still happens is unknown. (forum) | https://github.com/RiotGames/developer-relations/issues/1093 | 2026-11-27 |
| 17 | **[Superseded 2026-12-08: a real response now exists, RJ's own, see [[Riot Content API Live Shape]]; the "no live key" worry and the invented-fixture warning stand as history.]** **No real recorded response found** in two limited searches the same day (GitHub code search, web searches, opened repos and issues). Types seen are written from docs. Stackr's sample file is invented and its types include `keywords`. `teunwiersma/Riftbound` types (`keywords`, plus `quantity`, `holoQuantity`, `art.imageURL`) have no comments on where they come from, and its seed script reads a local file named for Piltover, not the Riot API: **not evidence** of live fields. cubebound's adapter is dormant and handles both `art` and `media`; its "observed" note cites #16, so it is **not a second sighting**. RiftPool/TIPool, penguinwokrs/VoiceCrew and braycarlson/rift: repo front pages showed no response evidence (files not read). Kyagara/equinox: see #19. (community-db) | https://github.com/cubebound/cubebound/blob/0244bcccc6c030a3be237700af3a8c46a0d961cb/scripts/card-sources/riot.ts ; https://github.com/TYrueouJeL/Stackr/blob/e3a68ae4b32d5d53ad63f4060459e0e1b2ee2a2c/backend/tests/fixtures/content.json ; https://raw.githubusercontent.com/teunwiersma/Riftbound/main/api/types.ts ; https://raw.githubusercontent.com/teunwiersma/Riftbound/main/scripts/seed.ts | 2026-11-27 |
| 18 | **[Re-read 2026-12-08: unchanged; it still describes `art`, no `media`, no `data`/`metadata` wrapper, all `stats` as int64. Wrong for the live shape.]** `MingweiSamuel/riotapi-schema`, an OpenAPI file generated from Riot's reference (**docs-derived**, third party), lists the same `CardDTO` as #15: `collectorNumber` int64, `art{thumbnailURL, fullURL, artist}`, `subtitle`, `effect`, no `keywords`, no `media`. `stats` values are int64. It marks all 14 card fields required, `effect` included, although `effect`'s own description says "Optional field". (community-db) | https://raw.githubusercontent.com/MingweiSamuel/riotapi-schema/gh-pages/openapi-3.0.0.json | 2026-11-27 |
| 19 | The generated Go client `Kyagara/equinox` v2.8.0 (published 2025-11-19, **docs-derived**) has `keywords` and no `subtitle` or `effect`. **Inference, `unverified`:** Riot's documented schema changed after that date. It says nothing about what the live API sends. (community-db) | https://pkg.go.dev/github.com/Kyagara/equinox/v2/clients/riftbound | 2026-11-27 |
| 20 | **403 without Riftbound access (observed, by users).** (a) Issue opened 2026-10-24, no comments: the developer account lists no Riftbound APIs; the content endpoint returned 403 while an account endpoint worked from the same server. (b) A project's pull request notes its **development key** was refused on `riftbound/content/v1` (403), and its Riot parser "has not been tested live". (c) cubebound's code comment says dev keys get 403 (stated, no log). Not confirmed by Riot. Riot's portal docs: development keys deactivate every 24 hours, and 403 also covers a bad key or path. (forum / community-db) | https://github.com/RiotGames/developer-relations/issues/1200 ; https://github.com/FoxOps/zukan/pull/9 ; https://github.com/cubebound/cubebound/blob/0244bcccc6c030a3be237700af3a8c46a0d961cb/scripts/card-sources/riot.ts ; https://developer.riotgames.com/docs/portal | 2026-11-27 |
| 21 | **[Update 2026-12-08: the live payload has all six sets we expected (OGN 352, OGS 24, RAD 219, SFD 290, UNL 288, VEN 242) incl. Radiance; no promo sets (OPP etc.). Whether anything is missing against the physical product was not checked. [[Riot Content API Live Shape]] L2.]** **Incompleteness of the Riot API: no source found.** No report seen from anyone who read live data and found sets, cards or fields missing or late (apart from the `art` / `media` shape, #16). Checked: web searches, the developer-relations issue search for "riftbound" (7 results; #1093, #1099, #1122, #1153, #1186, #1190, #1200 opened), the project pages in this table, Riftcodex's changelog; no Reddit thread came up. Not a full search. Riot's docs say the API gives access to "**select** Riftbound assets" (official; it does not say what is left out). Two remarks that could look like such a report are **not** one: zukan says the gallery adds "cards the APIs lack (newest set)", but its Riot key got 403 (#20), so that can't come from live Riot data; `Okay-U/Riftbound-Consort` says to count "the catalogue" two ways because "it has shipped short before", without saying which catalogue. | https://developer.riotgames.com/docs/riftbound ; https://github.com/RiotGames/developer-relations/issues?q=riftbound ; https://github.com/FoxOps/zukan/pull/9 ; https://raw.githubusercontent.com/Okay-U/Riftbound-Consort/main/docs/PLAYRIFTBOUND.md ; https://riftcodex.com/changelog/ | 2026-11-27 |
| 22 | **Key approval (user reports, not Riot figures).** Riot's Riftbound and portal docs pages state no review time. #1122 (opened 2026-01-02): Riftbound production key pending about 5 months; a non-staff commenter estimated about 7. #1153 (opened 2026-04-20): Riftbound application from late 2025 still pending; a commenter cited 8-10 months. In #1186 (2026-09-11) and #1099 (2026-10-07) one commenter claims Riftbound applications are being ignored or don't seem to be approved. `Donneh/bun` #90: registered about 14 months earlier, no response (issue date not captured). `GermanAbuArab/RiftCombo` #285: applied 2026-10-07, last read as Pending Review that day. #1122's author says Riot's FAQ promised about one week, up to three (FAQ not checked). #1099, #1186 and #1190 are mainly about other Riot games. No Riot staff reply was seen in #1099, #1122, #1153, #1186, #1190 or #1200. **No public report of a Riftbound key approval was found** (limited search; this does not show that none are approved). (forum) | https://github.com/RiotGames/developer-relations/issues/1122 ; https://github.com/RiotGames/developer-relations/issues/1153 ; https://github.com/RiotGames/developer-relations/issues/1186 ; https://github.com/RiotGames/developer-relations/issues/1099 ; https://github.com/Donneh/bun/issues/90 ; https://github.com/GermanAbuArab/RiftCombo/issues/285 | 2026-11-27 |

### Rune cards in the live payload (H-099, as of 2026-12-10)
Source (live-payload tier): RJ's saved fetch `data/raw/riot-contents-2026-12-07T17-46-38.192749+00-00.json` (metadata version 1.5.21, updatedAt 2026-12-07T17:47:35Z, 1,415 cards), counted by the orchestrator and read on 2026-12-10. It is a snapshot, so later versions may differ.
- **Present as cards with type Rune: yes.** 30 of 1,415 cards have `cardTypeIds` = `rune`; all 30 have `superTypeIds` = `basic`, rarity `common` (Base) or `showcase` (Alt Art), and no `availableInProductIds`.
- **Set codes and collector numbers: one Base printing per rune per set, in three sets.** OGN: Fury 7, Calm 42, Mind 89, Body 126, Chaos 166, Order 214 (ids `OGN-007/298` form, collector numbers inside the set's 298). RAD: `RAD-R01` to `R06` (Fury, Calm, Mind, Body, Chaos, Order; collector number 1 to 6). VEN: `VEN-R01` to `R06`, same order. Other sets (OGS, SFD, UNL) have no rune cards; SFD and UNL have only `T0n` token ids.
- **Alt-art printings are their own cards:** OGN has an `a` suffix printing for each rune (`OGN-007a/298`, same collector number, `recordType` Alt Art, rarity showcase). RAD has `R01a` to `R06a` (Alt Art, showcase). VEN has none. So 6 + 6 (OGN), 6 + 6 (RAD), 6 (VEN) = 30.
- **Foil: no separate records and no foil field in the payload.** We did not infer one. Whether a foil rune printing exists physically can't be told from this data. Fact 11 of [[Physical Copies Across Decks]] says foil runes come in boosters (official, 2026-11-23); the payload neither confirms nor contradicts it (`unverified` for the API).
- **Non-basic runes: none** in this payload (answers H-021's question for version 1.5.21; recheck when the version changes).
- **`recordType` values seen across the whole payload:** Base (1,124), Alt Art (126), Overnumber (107), Signature+Overnumber (36 and 9 in the reverse order), Special Alt (11), Ultimate (1), Ultimate+Overnumber (1). Runes only use Base and Alt Art.
- **Open questions this feeds (specs not edited):** SPEC-003 rune printing codes on lines; SPEC-005 open question 8; SPEC-007 open question 9. Answer in short: runes are ordinary card records with set code, collector number and an `a` alt-art sibling, so printing codes are available; foil is not.
- Cross-check: facts 10 and 11 of [[Physical Copies Across Decks]] (six basic runes, no non-basic, alt-art runes exist) **agree** with the payload; a dated pointer was added there.

### Evidence on real responses (as of 2026-11-27)
| Level | What we have |
|---|---|
| Successful response body, recorded or dumped | **RJ's own, 2026-12-08** (1,415 cards; [[Riot Content API Live Shape]]). Other people: none found as of 2026-11-27 |
| Someone's report of live behaviour | `media[]` in place of `art` (#16, one user, 2025-08-18); 403 without access (#20) |
| Written from the docs | #15, #18, #19, project types (#17), the older mirror (#9) |
| Invented sample data | Stackr's test fixture (#17); our own `services/` fixtures |

**Not the API (public Card Gallery feed, other projects' claims, not checked by us; CARD-001 excludes it):**
cubebound says that at Radiance's launch the feed had a wrong domain on 19 base cards and none on 11 (which also
had no type), and that it carries no promos; `KalimbaPro/riftbound-api` also reports wrong domains and types for
part of Radiance. This says nothing either way about the Riot API.
Sources (community-db): https://github.com/cubebound/cubebound/blob/0244bcccc6c030a3be237700af3a8c46a0d961cb/docs/card-data.md ; https://github.com/KalimbaPro/riftbound-api

## Source comparison
| Source | Tier | IDs | Variants | Images | Freshness | Terms fit |
|---|---|---|---|---|---|---|
| Riot `riftbound-content-v1` | official | `id` = `publicCode` (`OGN-281/298`), `collectorNumber`, `setId` | own entries; `recordType[]` and id suffixes (live, 2026-12-08) | `media[]` relative urls; base address unverified | `lastUpdated` 2026-12-07, version 1.5.21; all six sets incl. RAD | **Required** by policy; needs an approved key |
| Official Card Gallery | official | public code (`RAD-SP1/005`) | separate entries | Riot CDN | current (has Radiance) | Link-out target only (no API) |
| Riftcodex | community | `riftbound_id`, `tcgplayer_id` | `alternate_art` / `overnumbered` / `signature` flags | hotlinks Riot CDN | **lags** (no RAD) | Policy says assets must come via the Riot API |

## Conflicts / uncertainties
**Update 2026-12-08:** the docs-vs-report and mirror-vs-official conflicts below are settled by the live payload (live
wins; no `keywords`, `media[]` instead of `art`). Still open: the image base address, hotlink vs. cache, and the points listed
under "Open questions" in [[Riot Content API Live Shape]]. The bullets below keep the 2026-11-27 text.
- **Metagame-data prohibition vs. our product.** Ranking decks by "competitive strength" or showing play and win rates probably counts as metagame-defining data under the API policy. Listing *published tournament decklists and placings* isn't named explicitly. Needs RJ's call, and possibly a question to Riot Developer Support.
- Caching and hotlinking of images: no explicit rule found. Ask Riot.
- **Conflict, mirror vs. official:** the mirror (#9) lists `keywords`; today's official reference (#15, #18) doesn't,
  and adds `subtitle` and `effect`. The mirror is probably out of date (inference, #19). Whether live cards carry
  `keywords` is unknown.
- **Conflict, docs vs. report:** documented `art`, reported `media[]` (#16). Whether it still happens, and the base
  address for `media[].url`, are unknown.
- Unknown until a live payload: `id` format, what `faction` holds (and how two domains appear), suffixed collector
  numbers in a numeric field, what `description`, `subtitle` and `effect` each contain, and coverage of sets,
  promos, runes and tokens.
- How variants (foil, alt-art, signature, overnumbered, Showcase) show up in the official API is unknown. The gallery lists them as separate cards with their own codes.

## Impacts
_Which specs this affects:_ [[Card Data Model]] · [[Tournament Deck Catalog]] · [[Your Decks Ownership View]] · [[ADR-0001 Tech Stack]]

**Resolved 2026-12-08 by the live payload ([[Riot Content API Live Shape]]):** `keywords` does not exist live
(CARD-028, KW-030, ADR-0008 have no input); `art` does not exist, `media[]` does (CARD-005, `normalize.ts`: image
urls relative, no artist name, base address unknown); `subtitle` is on all cards and is part of card identity (L13);
`effect` is on 34 cards; the dev-key 403 did not occur for RJ's key. New for SPEC-001 and `normalize.ts`: the
`{data, metadata}` wrapper, `longName` and `size` on sets, array-valued `cardTypeIds` / `domainIds` / `tagIds`,
string-valued `stats.cost` and `stats.power`, `recordType`, `superTypeIds`, `publicCode`, ids with `a`, `*`, `SPn` and `T0n` forms.

**Flagged 2026-11-27 (history; the four checks are answered above):**
- **`keywords`:** SPEC-001 (CARD-028), SPEC-011 ([[Keyword Explanations]], KW-030 reads only `keywords[]`) and
  [[ADR-0008 Keyword Glossary Source]] expect it; the documented `CardDTO` doesn't list it (#15, #18). If live
  cards lack it, keyword explanations get no input, and KW-031 forbids deriving keywords from text.
  `services/src/domain/normalize.ts` would store `null`, and an empty list on the grouped card.
- **`art`:** CARD-005 and `normalize.ts` read only `art`. If live cards send `media[]` (#16), image URLs and artist
  would be `null`, and `media` would only be kept in `extra` (reported as `new-property`).
- **`subtitle` / `effect`:** `normalize.ts` doesn't map them (kept only in `extra`). Whether `effect` holds text a
  player needs is unknown.
- **Dev key (H-020):** CARD-067 and open question 1 assume a development key can fetch cards. The reports in #20
  say it gets 403 without Riftbound approval, so H-020 may wait on the H-011 approval (#22). `unverified` for RJ's
  key; only RJ's own test from his PC can settle it.
- **When the first live payload arrives:** check these four before relying on the mapping.
