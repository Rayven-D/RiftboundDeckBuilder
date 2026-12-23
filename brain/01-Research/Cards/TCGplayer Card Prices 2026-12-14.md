---
tags: [research]
area: cards
status: verified
as_of: 2026-12-14
sources:
  - url: https://docs.tcgplayer.com/docs/getting-started
    tier: official
  - url: https://help.tcgplayer.com/hc/en-us/articles/360061115874-TCGplayer-API-Terms-Conditions
    tier: official
  - url: https://help.tcgplayer.com/hc/en-us/articles/201577976-How-can-I-get-access-to-your-card-pricing-data
    tier: official
  - url: https://docs.tcgplayer.com/reference/pricing_getproductprices-1
    tier: official
  - url: https://docs.tcgplayer.com/reference/pricing_getproductconditionprices-1
    tier: official
  - url: https://docs.tcgplayer.com/docs/tcgplayer-affiliate-program
    tier: official
  - url: https://tcgcsv.com/docs
    tier: community-db
  - url: https://tcgcsv.com/faq
    tier: community-db
  - url: https://tcgcsv.com/tcgplayer/89/groups
    tier: community-db
  - url: https://justtcg.com/pricing
    tier: vendor
  - url: https://www.pricecharting.com/api-documentation
    tier: vendor
  - url: https://rifthunt.com/terms
    tier: community-db
  - url: https://api.cardmarket.com/ws/documentation/API_2.0:PriceGuide
    tier: official
  - url: https://help.tcgplayer.com/hc/en-us/articles/31411199594391-TCGplayer-Partner-Guidelines
    tier: official
  - url: https://www.tcgstacked.com/riftbound/card-prices
    tier: community-db
  - url: https://riftbound.gg/prices/
    tier: community-db
  - url: https://piltoverarchive.com/terms-of-service
    tier: community-db
---
# TCGplayer Card Prices (2026-12-14)

## Summary
RJ, chat, 2026-12-14: "research integration with TCGPlayer on getting specific card prints prices". Research only: no code, no spec, no decision.

**TCGplayer's own API is closed.** Its docs say it is "no longer granting new API access at this time" (page updated 2026-12-07), and no eBay route was found. TCGplayer does list Riftbound (category 89) **per printing**, with one Normal and one Foil price each. Its product numbers match our printing codes almost exactly: 1,401 of our 1,415 printings matched by set code plus collector number, and the only misses are 14 tokens.

**The catch is the terms.** TCGplayer's API Terms forbid using its prices except through an approved key. That includes prices obtained "from a third-party" that collected them by API or by automated means. The free mirrors (TCGCSV, RiftHunt) both come from TCGplayer's API, so showing TCGplayer prices taken from them breaks those terms. This is a reading of the terms, not legal advice.

**Options that don't need TCGplayer's permission:**
- **JustTCG:** a paid or free-tier API covering Riftbound, with its own market data and a `tcgplayerId` on each card.
- **Cardmarket:** an official EU price guide, but only for approved apps.
- **Plain links:** "Check price on TCGplayer" links through its affiliate program on Impact, which show no prices.

Any of these needs an ADR, because today's rule is "Riot API is the only card data source" and ADR-0009 left prices out.

**RJ chose TCGCSV, synced weekly** (chat, 2026-12-14, verbatim: "Let's plan to use the tcgcsv." and "Only sync once a week for now."). That is [[ADR-0016 TCGplayer Prices via TCGCSV]], accepted 2026-12-14. **Amended 2026-12-22:** RJ, "let's do daily at 21:00 UTC" (chat, relayed); the sync now runs daily, which TCGCSV allows (7.3). A full pull and link on 2026-12-14 linked **1,399 of 1,415** printings one-to-one. The other 16 are two-sided tokens; facts 7.x. Facts 6.x cover what other Riftbound sites use: TCG Stacked and NerdSnack name TCGCSV.

## Facts

### 1. TCGplayer API access and terms
| # | Fact | Source | As of |
|---|---|---|---|
| 1.1 | The Getting Started page says "We are no longer granting new API access at this time." It says existing users must follow the API terms, "including … attributions required". Current API version: v1.39.0. The page has no word on eBay, cost or rate limits, and no way to apply. | https://docs.tcgplayer.com/docs/getting-started (page updated 2026-12-07) | 2026-12-14 |
| 1.2 | **No sign of reopening or of an eBay developer route.** Search turned up no TCGplayer or eBay announcement, only third-party vendors who repeat that access has been closed since about late 2024. Treat "closed since late 2024" as `unverified`, since it rests only on vendor claims. | https://tcgapi.dev/compare/tcgplayer-api/ ; https://cardgrader.ai/blog/tcgplayer-api-alternatives (vendors) | 2026-12-14 |
| 1.3 | API Terms (updated 2022-06-08): the API is "solely for" academic research or "promoting and facilitating access to and use of the Site". Use is limited to the purpose TCGplayer approves in writing, and keys can't be shared. | https://help.tcgplayer.com/hc/en-us/articles/360061115874-TCGplayer-API-Terms-Conditions | 2026-12-14 |
| 1.4 | The API Terms forbid, among other things: (a) combining TCGplayer's prices "with your own or a third party's pricing data"; (b) collecting prices from the Site by automated means other than the API; (c) **"Obtain content or information (including pricing information) from a third-party that was collected from the Site using our API or otherwise using automated means"**; (d) distributing TCG Content to end users "for commercial or competitive purposes"; (e) building anything "similar to or that competes with" TCGplayer's offerings. | same | 2026-12-14 |
| 1.5 | The terms say "Access to or use of the TCG Offering constitutes acceptance of these API Terms." TCG Content covers "data or content from TCGplayer.com". | same | 2026-12-14 |
| 1.6 | Attribution for approved users: show "This product uses TCGplayer data but is not endorsed or certified by TCGplayer." prominently. Name TCGplayer as the source of prices, and link each price to the matching TCGplayer product page or search. | same | 2026-12-14 |
| 1.7 | Rate limits: the docs say "There is no limit to the number of requests that can be made with a single key". The Terms keep a "Right to Limit". The docs suggest saving prices "in a local database" instead of calling per display. | getting-started; https://docs.tcgplayer.com/reference/pricing_getproductprices-1 | 2026-12-14 |
| 1.8 | The help article "How can I get access to your card pricing data?" (2022) still promotes the APIs and commission payments. It is older than the closure in 1.1, so 1.1 wins. | https://help.tcgplayer.com/hc/en-us/articles/201577976-How-can-I-get-access-to-your-card-pricing-data | 2026-12-14 |
| 1.9 | **Affiliate program:** it runs through **Impact**, with first-click credit within 48 hours and payment 45 days after month end. Contact: affiliates@tcgplayer.com. The page has no rules on showing prices or on link format. The Impact sign-up terms were not read. | https://docs.tcgplayer.com/docs/tcgplayer-affiliate-program | 2026-12-14 |
| 1.10 | TCGplayer's consumer Terms of Service could not be read (the page loads by script, and the help-centre copy refused automated fetches). Secondary sources say it bars crawling or scraping "without express permission". `unverified` | https://www.scrapingbee.com/blog/how-to-scrape-tcgplayer/ (secondary) | 2026-12-14 |

### 2. Price shape in the TCGplayer API (for reference)
| # | Fact | Source | As of |
|---|---|---|---|
| 2.1 | Product prices (`GET /pricing/product/{productIds}`) return `productId, lowPrice, midPrice, highPrice, marketPrice, directLowPrice, subTypeName`, one row per product and sub-type (`Normal`, `Foil`, …), not per condition. Null means no listings. | https://docs.tcgplayer.com/reference/pricing_getproductprices-1 | 2026-12-14 |
| 2.2 | Prices per **SKU**, which means per condition, language and printing (`GET /pricing/sku/{skuIds}`), return `skuId, lowPrice, lowestShipping, lowestListingPrice, marketPrice, directLowPrice`. | https://docs.tcgplayer.com/reference/pricing_getproductconditionprices-1 | 2026-12-14 |

### 3. Riftbound on TCGplayer (read through TCGCSV's mirror of the API, 2026-12-14)
TCGCSV last updated at `2026-12-13T20:06:24+0000`. Files were fetched once for this note: 9 groups, 18 requests, custom User-Agent. They were compared with `data/cards.json` (Riot 2026-12-07).

| # | Fact | Source | As of |
|---|---|---|---|
| 3.1 | Riftbound is TCGplayer **category 89**, "Riftbound: League of Legends Trading Card Game". | https://tcgcsv.com/tcgplayer/categories (read through a summary, then confirmed by the groups file's `categoryId` 89) | 2026-12-14 |
| 3.2 | 16 groups. Main sets: OGN 24344, OGS 24439, SFD 24519, UNL 24560, VEN 24698, RAD 24819. Promos: PR 24343, OPP 24528, JDG 24552. Plus bundles and specials: Worlds Bundle 2025, T1 2025 bundles, K/DA Couture, Riftbound Bundles, Gift of the Rift, Secret Garden, and "Legacy" (LGC, published 2027-01-29). Group abbreviations equal our set codes for all 6 main sets. | https://tcgcsv.com/tcgplayer/89/groups | 2026-12-14 |
| 3.3 | Singles carry `extendedData` **Number** in our printed form (`001/298`, `027a/298`, `300*/298`, `R01a`, `T01 // T02`) plus Rarity, Card Type, Domain, Energy Cost, Power Cost, Might, Tag, Description and Flavor Text. Each printing is its own product: alt art is `(Alternate Art)` with rarity Showcase, signature is `(Signature)` with a `*` number, and overnumbered printings are their own products. Sealed products sit in the same groups without a Number. | https://tcgcsv.com/tcgplayer/89/24344/products and the other set files | 2026-12-14 |
| 3.4 | **Mapping test:** matching on `setCode` equal to the group abbreviation and `collectorNumber` equal to Number matched **1,401 of 1,415** printings (OGN 352/352, OGS 24/24, SFD 290/290, RAD 219/219, UNL 280/288, VEN 236/242). The 14 misses are all tokens (`UNL-T01`…`T08`, `VEN-T01`…`T06`), which TCGplayer sells as two-sided pairs (`T01 // T02`). The match is one-to-one in all 6 main sets. Our script; check method in "Conflicts" below. | TCGCSV files compared with `data/cards.json` | 2026-12-14 |
| 3.5 | TCGplayer has singles we don't: rune promos (`R01a`, `R04b`, …), oversized battlefields (OGS), and 27 RAD signatures such as `168*/167`. One RAD number is shared by two products (`179*/167`: Jarvan IV Signature and Aphelios "Heartsteel Signature"). The promo groups PR, OPP and JDG reuse main-set numbers with suffixes such as `(Metal) (Prize Wall)`, so they need name matching, not number matching. | same | 2026-12-14 |
| 3.6 | Prices are per product with sub-type `Normal` or `Foil` only, for example Blazing Scorcher `652771`: Normal market $0.08, Foil market $0.19. `directLowPrice` was null in every row seen. Market price was missing on 1 to 2 rows per set, and on 12 rows in OPP. No per-condition prices are in the mirror. | https://tcgcsv.com/tcgplayer/89/24344/prices | 2026-12-14 |

### 4. Alternatives
| # | Fact | Source | As of |
|---|---|---|---|
| 4.1 | **TCGCSV:** a one-person hobby mirror of TCGplayer's API, updated daily at about 20:00 UTC, with price archives back to 2024-02-08. FAQ: "Permission is implicit"; attribution is optional. Its docs ask: sync at most daily, check `last-updated.txt` first, set a custom User-Agent, stay under about 10,000 requests a day, and send no requests from user-facing apps. CORS is restrictive. It states no licence. | https://tcgcsv.com/docs ; https://tcgcsv.com/faq | 2026-12-14 |
| 4.2 | **RiftHunt:** free, no key, open CORS, commercial use allowed. It gives TCGplayer market, low, mid and high (USD) and Cardmarket trend and low (EUR) per printing and finish, daily, with history since 2026-11-09. Its terms say prices "are daily estimates from TCGplayer". TCGplayer links are affiliate links, and you may make your own from `tcg_id`. See [[RiftHunt API]]. | https://rifthunt.com/terms (effective 2026-10-23) ; https://rifthunt.com/api/ | 2026-12-14 |
| 4.3 | **JustTCG:** lists Riftbound ("2k+ cards") among 20 games. Prices are per condition (Near Mint to Damaged) and per printing, built from "online marketplace sales" and partner store sales. Cards carry `tcgplayerId`. Plans: Free $0 (1,000 requests a month, 100 a day, 20 cards per request, "personal, non-commercial"), Starter $19 a month, Professional $49, Enterprise $149. Paid plans may cache server-side while subscribed but may not resell the raw data. Its docs quickstart lists 7 games and not Riftbound, so the depth of Riftbound coverage is `unverified`. Its Terms page was not read. | https://justtcg.com ; https://justtcg.com/pricing ; https://justtcg.com/docs | 2026-12-14 |
| 4.4 | **PriceCharting:** has a Riftbound set page (OGN, 536 items, variants as rows: `[Signature] #303`, `[Alternate Art] #39a`). Prices are ungraded, PSA 9 and PSA 10, from eBay and other sales. The API needs a paid subscription and allows 1 call a second. Data is for "internal use only", and sharing with others needs "a commercial license and express written permission". Fit is poor: graded and eBay-focused, with no foil split seen. | https://www.pricecharting.com/api-documentation ; https://www.pricecharting.com/console/riftbound-origins | 2026-12-14 |
| 4.5 | **Cardmarket (EU):** API 2.0 offers a price guide file per game, but only to widget, third-party and dedicated apps of power sellers and professionals. API 1.x shut down in October 2025. Whether Cardmarket lists Riftbound and has a game ID for it was not confirmed (the site refused automated fetches); RiftHunt says it reads "Cardmarket's daily price guide", so likely yes. `unverified` | https://api.cardmarket.com/ws/documentation/API_2.0:PriceGuide (search summary) ; https://rifthunt.com/api/ | 2026-12-14 |
| 4.6 | **TCG API (tcgapi.dev):** a paid vendor that says it covers Riftbound, with plans from $9.99 a month. The data appears to come from TCGplayer, so 1.4 (c) would apply. `unverified` | https://tcgapi.dev/compare/tcgplayer-api/ (vendor) | 2026-12-14 |
| 4.7 | **Riftcodex:** has a single `tcgplayer_id` (productId) per card and a `/cards/tcgplayer/{id}` lookup, but no prices. Whether each printing has its own ID is not stated. | https://riftcodex.com/docs/endpoints/cards | 2026-12-14 |
| 4.8 | **Scraping** TCGplayer or Cardmarket pages is ruled out: TCGplayer's API Terms forbid it (1.4 b), and Apify-style scrapers would break the same terms. Not recommended. | 1.4 | 2026-12-14 |

### 5. Fit with Rift Builder today
| # | Fact | Source | As of |
|---|---|---|---|
| 5.1 | Current State constraint: "Riot API is the only card data source"; ADR-0009 lists prices under "Left out". The Product Vision has "price data" on its later list. | [[Current State]] ; [[ADR-0009 RiftHunt Card Data]] ; [[Product Vision]] | 2026-12-14 |
| 5.2 | Our printing IDs are `<SET>-<collectorNumber>` (`OGN-001/298`, `OGN-027a/298`, `OGN-300*/298`). 1,415 printings: base 1,124, alt-art 126, overnumbered 154, special-alt 11. Every collection copy carries a foil mark and a promo mark (IMP-083, stored, not displayed). So a Normal or Foil price can be chosen per copy. | `data/cards.json` ; [[Collection Import]] | 2026-12-14 |
| 5.3 | Riot's general rules say "don't charge money", and the project stays free ([[Riot Developer Rules]]). Whether affiliate income counts as charging money is not covered there. `unverified` | [[Riot Developer Rules]] | 2026-12-14 |

### 6. Follow-ups (RJ's questions, chat, 2026-12-14)
| # | Fact | Source | As of |
|---|---|---|---|
| 6.1 | **Free tiers.** JustTCG Free is 1,000 requests a month, 100 a day and 20 cards per request, for "personal, non-commercial projects". A full refresh of our 1,415 printings is about 71 requests. Daily (about 2,130 a month) does not fit. Every 3 days (about 710) or weekly (about 300) fits. Cardmarket's price guide is free but needs approval. TCGCSV and RiftHunt are free but carry the 1.4 (c) risk. | https://justtcg.com/pricing ; 4.1–4.5 | 2026-12-14 |
| 6.2 | **TCGplayer Partner Guidelines** (updated 2025-04-14): the partnership must be disclosed "in an unavoidable way" (FTC). Affiliate links are for your audience, not personal use. Partners must stay in good standing with TCGplayer and eBay. TCGplayer may end a partnership "for any reason". The commission was 3.5% in older docs (v1.38.0) and on third-party sites; the current page gives no rate. `unverified` | https://help.tcgplayer.com/hc/en-us/articles/31411199594391-TCGplayer-Partner-Guidelines ; https://docs.tcgplayer.com/v1.38.0/docs/tcgplayer-affiliate-program | 2026-12-14 |
| 6.3 | **TCG Stacked** says its Riftbound prices "come from TCGplayer (tcgcsv.com)", and it uses TCGplayer and eBay affiliate links. **NerdSnack** also takes TCGplayer prices "via TCGCSV". **Piltover Archive** and **TCGIndex** show "on TCGplayer" prices without naming a feed. | https://www.tcgstacked.com/riftbound/card-prices ; https://nerdsnack.com/riftbound-card-prices/ ; https://piltoverarchive.com/ ; https://tcgindex.io/riftbound/price-guide | 2026-12-14 |
| 6.4 | **Riftbound.gg** (DotGG network) loads prices from its own `api.dotgg.gg`. Per card it has the TCGplayer product ID, Normal and Foil price, day and 7-day change, and the Cardmarket ID, URL and Normal / Foil prices. Its feed is not stated. Its Cardmarket URLs (`cardmarket.com/en/Riftbound/Products/Singles/...`) show that Cardmarket lists Riftbound. | https://riftbound.gg/prices/ (network request `api.dotgg.gg/cgfw/getcards?game=riftbound&part=prices`) | 2026-12-14 |
| 6.5 | **RiftAtlas** terms say "Card data and prices can be wrong", so it shows prices, but no source is named. | https://riftatlas.com/terms-of-service | 2026-12-14 |
| 6.6 | **Scanner apps** (store listings): Rift TCG Scanner ("live prices"), RIFT.TCG (prices in PLUS, shop buttons to TCGplayer, Cardmarket and eBay) and Riftbound Companion (TCGplayer and Cardmarket prices for Champion subscribers). None names its feed. No app called "Rift Scan" was found. | https://apps.apple.com/app/id6754607981 ; https://apps.apple.com/us/app/id6753890668 ; https://apps.apple.com/dm/app/id6740396103 | 2026-12-14 |
| 6.7 | **Piltover Archive has no public API.** It has no docs. Its own `/api/external/v1/...` endpoints answer 403 outside its pages. Its terms (updated 2026-12-02) license "personal, non-commercial use" and forbid automated scraping. | https://piltoverarchive.com/terms-of-service | 2026-12-14 |
| 6.8 | **TCGCSV's reach:** running since 2023-08 (GitHub repo created 2023-08-06, about 100 stars, 10 forks, last push 2026-10-17); Patreon and Discord; 95 TCGplayer categories. Community wrappers exist (Apify, Pokémon price tools). No sign of TCGplayer acting against it was found. | https://github.com/CptSpaceToaster/tcgcsv (GitHub API) ; https://apify.com/jungle_synthesizer/tcgcsv-tcgplayer-pricing-wrapper | 2026-12-14 |
| 6.9 | **RJ's decision (verbatim, chat, 2026-12-14):** "Let's plan to use the tcgcsv." and "Only sync once a week for now." Written up as [[ADR-0016 TCGplayer Prices via TCGCSV]] (`accepted` 2026-12-14). **2026-12-22:** RJ, "let's do daily at 21:00 UTC", replacing the weekly sync (ADR-0016 Amendments). | chat | 2026-12-14; 2026-12-22 |

### 7. TCGCSV API and the full link (2026-12-14)
| # | Fact | Source | As of |
|---|---|---|---|
| 7.1 | Endpoints: `/tcgplayer/categories`, `/tcgplayer/{categoryId}/groups`, `/tcgplayer/{categoryId}/{groupId}/products` (TCGplayer "List All Products" with `getExtendedFields=true`) and `/tcgplayer/{categoryId}/{groupId}/prices` ("Product Prices by Group", no `totalItems`). Also `Categories.csv`, `Groups.csv` and per-group CSVs, `/last-updated.txt` (one timestamp), and daily price archives `/archive/tcgplayer/prices-YYYY-MM-DD.ppmd.7z` (about 2–4 MB each, from 2024-02-08; never re-download one). Responses are TCGplayer's JSON as-is, with pages already merged. | https://tcgcsv.com/docs ; https://tcgcsv.com/faq ; https://tcgcsv.com/ | 2026-12-14 |
| 7.2 | Field notes from the docs: `productId` is one-to-many with prices; the key is `productId` + `subTypeName`. `marketPrice` comes from recent sales and leans towards Near Mint / Lightly Played; it can be null when sales are few. `highPrice` is unreliable because of "price parking". All prices are USD. No SKU, condition or listing data. Image URLs can be made larger (`_in_1000x1000`), but we don't use TCGplayer images. | https://tcgcsv.com/docs | 2026-12-14 |
| 7.3 | Usage rules: sync at most once a day, after checking `last-updated.txt`; custom User-Agent `App/X.Y.Z`; about 100 ms sleep; more than 10,000 requests a day may be banned; restrictive CORS, server-side only. A full Riftbound pull is 33 requests (groups plus 16 × products and prices). | https://tcgcsv.com/docs | 2026-12-14 |
| 7.4 | **Full pull:** build `2026-12-14T20:06:31+0000`, 16 groups, 1,900 products (1,813 singles, 87 sealed), against our `cards.json` (Riot 2026-12-07). The files are saved locally in `data/cache/tcgcsv/2026-12-14/` (git-ignored: TCGplayer content, re-fetchable). The research script `link.mjs` and the result `linked.json` (about 800 KB) are there too, and the script is copied to the side-session notes folder. Nothing from TCGplayer is committed, because the repo is public. | our pull | 2026-12-14 |
| 7.5 | **Link result:** **1,396** printings link to exactly one product by set + number with matching names. **3** match by number but not name (OGN `271`–`273` Recruit tokens, which TCGplayer names "Recruit (271) // Buff"). **16** tokens appear only in two-sided pair products, 1 to 5 candidates each (SFD-T01/T03, UNL-T01…T08, VEN-T01…T06). **0** printings have no candidate, and no product is claimed twice. | `linked.json` | 2026-12-14 |
| 7.6 | TCG name suffix by our variant kind: base → none (4 "(Starter)"); alt-art → "(Alternate Art)" 114, "(A)" 6, rune "(R0Na)" 6; overnumbered → "(Overnumbered)" 101, "(Signature)" 45, "(Heartsteel Overnumbered)" 6, "(Ultimate)" 2; special-alt → "(K/DA Special Art Card)" 5, none 6. | `linked.json` | 2026-12-14 |
| 7.7 | Price sub-types by variant kind: base has Normal + Foil on 606, Normal only on 38, Foil only on 464. Alt-art (126), overnumbered (154) and special-alt (11) are **Foil only**. Every linked printing has at least one market price. | `linked.json` | 2026-12-14 |
| 7.8 | 395 TCGplayer singles have no printing of ours (corrected 2026-12-14, Validation H-1510 retry 2). By group: OPP promos 249 (includes 1 token pair product), RAD 27 (15 signatures `168*/167` to `183*/167`, e.g. Ekko, not in Riot's data on 2026-12-07, two products sharing `179*/167`; plus 6 token pair products `T01 // T02` to `T06 // T07`; plus 6 runes `R01b` to `R06b`), UNL / SFD / VEN rune promos 24 / 18 / 12, PR 15 (includes 2 token pair products), T1 2025 bundles 15, Worlds Bundle 7, OGN rune "(B)" 6, Gift of the Rift 6, K/DA 5, OGS oversized 4, JDG 4, Secret Garden 3. Only the RAD, PR and OPP groups are broken down; the other groups have not been checked for pair products. | `linked.json` | 2026-12-14 |
| 7.9 | `https://www.tcgplayer.com/product/<productId>` (no slug) opens the right product page and redirects to `?Language=English`. Example: 652799 → "Darius, Trifarian (Alternate Art) - Origins". | browser check | 2026-12-14 |

## Conflicts / uncertainties
- **Whether TCGCSV or RiftHunt prices can be used.** Both are free and ask for no permission. But TCGplayer's API Terms, fact 1.4 (c), forbid getting its prices from any third party that collected them through the API, and TCGCSV says its files come "directly" from TCGplayer's API. Most hobby apps use TCGCSV anyway, but that doesn't make it permitted. TCGplayer could object at any time, and a public app with an account system is easy to see. This is a reading of the terms, not legal advice. Status: **legal risk, not settled.**
- **JustTCG's sources:** it does not name TCGplayer, but "online marketplace sales" may include it. Its own terms govern our use. Ask JustTCG in writing whether its Riftbound prices are cleared for display in a free public app.
- **The mapping check** matched on number only, within each set group. Names were not compared, so a wrong-name match is possible but unlikely, given the one-to-one result. A builder should add a name check, and add name matching for tokens and promo groups.
- **Cardmarket and Riftbound:** listing and game ID not confirmed.
- **Freshness:** every source is daily at best, so prices are "as of yesterday".

## Options (ranked)
| Rank | Option | What it gives | Effort | Risk |
|---|---|---|---|---|
| 1 | **Affiliate "Buy on TCGplayer" links only**: no prices shown. Links are built from TCGplayer product IDs mapped once by set and number (3.4), stored in our snapshot and refreshed when card data is. | Missing cards in a deck, a wishlist or a trade get a link to the exact printing. Users see the price on TCGplayer. | S. A mapping script beside the ingest, one field per printing, one link. | Low. Links are allowed; we join Impact and follow its terms. The ID mapping uses TCGCSV's product list, not prices, which is greyer than links alone (1.4 c covers "content or information"). It could instead come from RiftHunt `tcg_id` or Riftcodex. The Riot "no money" rule must be checked if the links earn commission, or we use plain links. |
| 2 | **JustTCG paid Starter ($19 a month)** through a scheduled Cloud Function. It fetches all printings daily (1,415 ÷ 100 per request is about 15 requests) and writes one `prices.json` to Firestore or Storage. Shows market or Near Mint price per printing and foil. | Deck cost of missing cards, collection value, wishlist and trade totals. | M. A function, a secret key, a cache document, UI. | Medium. Riftbound depth `unverified`. A monthly cost. A vendor that may disappear. Its terms on public display need written confirmation. The free tier (1,000 requests a month) would cover a weekly refresh, but it is marked non-commercial. |
| 3 | **Cardmarket price guide (EUR)**, if Riftbound is listed and we qualify as a "3rd party app". | EU prices, the trend price per product. | M, plus an application. | Medium to high. Approval is not certain, there is no USD, and its product IDs need mapping. |
| 4 | **TCGCSV or RiftHunt TCGplayer prices** shown in the app, with the TCGplayer notice and links. | Exactly the data RJ asked for: TCGplayer market per printing, Normal and Foil, daily. Free. | S to M. | **High on terms (1.4 c).** Do it only with written permission from TCGplayer (developers@tcgplayer.com). |
| 5 | Re-apply to TCGplayer's API | Official data | n/a | Closed (1.1). Worth one email asking whether a free fan app could get access or a written OK for option 4. |
| n/a | Scraping | n/a | n/a | Breaks the terms (4.8). Not an option. |

**Architecture, whichever source is chosen:**
- **Server-side cache, never client-side.** TCGCSV blocks browser CORS and asks for no user-facing requests. JustTCG and Cardmarket need a secret key. All sources are daily anyway.
- **Recommended shape:** a scheduled Cloud Function (Blaze is already on, [[ADR-0012 Cloud Functions and Friends]]) runs once a day after the source updates (TCGCSV at about 20:00 UTC). It writes one compact document or a Hosting/Storage JSON keyed by our `printingId`: `{ n: market, f: foilMarket, at: date }`. About 1,415 rows, roughly 60 to 80 KB. The app reads it once per day per user, like the card snapshot.
- **Static JSON instead:** a price file next to `data/cards.json` would only update when RJ runs the ingest and deploys. That is too stale for prices, unless a weekly refresh is acceptable.
- **Cost:** one function run a day plus one document read per user per day stays in the free quota at today's scale. `unverified` estimate, not checked against Firebase pricing today.
- **Features that could use prices:** missing-card cost per deck ("about $42 to complete"), collection value (Normal or Foil per copy from IMP-083 marks), wishlist total, and a trade's value on both sides. Every price needs its source, its date and a link to the product page.

## Open questions for RJ
Questions 1, 2, 5 and 6 are answered by RJ's choice of TCGCSV (6.9). The remaining ones moved to [[ADR-0016 TCGplayer Prices via TCGCSV]].

1. **Prices or links?** Show prices in the app, or only link each printing to TCGplayer, which needs no price licence?
2. **Is a paid source acceptable?** For example JustTCG at about $19 a month. Or must it stay free, which today leaves links only, or TCGplayer-derived data with terms risk?
3. **Affiliate income:** join TCGplayer's Impact affiliate program, or use plain links? This needs a check against Riot's rules on charging money.
4. **USD only, or EUR (Cardmarket) too?**
5. **Contact TCGplayer?** Should we email developers@tcgplayer.com to ask for access, or for written permission to show TCGCSV-mirrored prices with attribution?
6. **Exception to the Riot-only data rule:** an ADR would need to allow a third-party source for prices and IDs only, never card data.

## Impacts
_Decision:_ [[ADR-0016 TCGplayer Prices via TCGCSV]] (`accepted` 2026-12-14).
_Which specs this affects:_ [[Card Data Model]] (CARD-050 external IDs: TCGplayer productId per printing is now shown to be mappable by set and number), [[Your Decks Ownership View]] (missing-card cost), [[My Collection]] (collection value), [[Wishlist]], [[Trades]], [[Riot Developer Rules]]. An ADR is needed before any build.
