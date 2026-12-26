---
tags: [research]
area: cards
status: partial  # gap measured 2026-12-24; art compared on samples only; TCGplayer terms pages not readable today
as_of: 2026-12-24
sources:
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: https://developer.riotgames.com/docs/riftbound
    tier: official
  - url: https://developer.riotgames.com/policies/general
    tier: official
  - url: https://www.riotgames.com/en/legal
    tier: official
  - url: https://playriftbound.com/en-us/news/announcements/the-riftbound-x-t1-2025-worlds-champion-collection/
    tier: official
  - url: https://playriftbound.com/en-us/news/announcements/riftbounds-2026-drawings/
    tier: official
  - url: https://playriftbound.com/en-us/news/organizedplay/riftbound-2027-local-play/
    tier: official
  - url: https://github.com/RiotGames/developer-relations/issues?q=is%3Aissue+riftbound
    tier: forum  # Riot's own tracker; the reports are by users
  - url: https://tcgcsv.com/faq
    tier: community-db
  - url: https://tcgcsv.com/docs
    tier: community-db
  - url: https://rifthunt.com/terms/
    tier: community-db
  - url: https://rifthunt.com/api/
    tier: community-db
  - url: https://riftcodex.com/faq
    tier: community-db
  - url: https://api.riftcodex.com/sets
    tier: community-db
  - url: https://openrift.app/developers
    tier: community-db
  - url: https://openrift.app/api/v1/sets
    tier: community-db
---
# Riot API Gaps and Fallback Sources (2026-12-24)

## Summary
Exploration (RJ, chat, 2026-12-24); this note decides nothing. The stand-in choice that followed is in [[ADR-0017 Stand-in Printings and Scan Matching]] (`accepted` the same day). Riot's API lacks **412 TCGplayer singles** (promos, rune variants, bundles, token pairs, RAD signatures, oversized battlefields); almost all are another printing of a card Riot does have. **No outside image source is permitted by Riot's Riftbound policy** ("only ... assets ... provided by the Riot API"). The route with the least image risk is Riot's own image of the same card, labelled as a stand-in, or a plain placeholder; on the samples opened (one per kind), the art is the same for base-art promos and signatures, and different for T1, K/DA and most rune variants.

## The gap (measured 2026-12-24 by the orchestrator; not re-measured here)
Riot `riftbound-content-v1` 1.5.23 (lastUpdated 2026-12-16): 6 sets, 1,108 cards, 1,415 printings. TCGCSV build 2026-12-24, 13 groups. Matched on set code + collector number: 1,401 TCGplayer singles match, 412 don't; the other 14 Riot printings are single token faces TCGplayer sells as pairs. All 1,415 Riot card images answer 200. The official card gallery (1,407 cards) adds nothing. By name, all but one unmatched card (the "Bomb" token) exists in Riot's data.

| Gap | Products | TCGplayer image | RiftHunt entry | Riftcodex entry | Any |
|---|---|---|---|---|---|
| Organized play promos (OPP) | 249 | 185 | 199 | 127 | 230 |
| Runes (SFD, UNL, VEN, RAD b, OGN b) | 66 | 46 | 66 | 6 | 66 |
| Bundles (T1, K/DA, Worlds, Secret Garden, Gift of the Rift) | 36 | 32 | 18 | 4 | 32 |
| Token pairs | 23 | 9 | 0 | 0 | 9 |
| PR / judge promos | 19 | 18 | 17 | 11 | 18 |
| RAD signatures (168*/167 to 183*/167) | 15 | 3 | 15 | 0 | 15 |
| Oversized battlefields (OGS) | 4 | 4 | 0 | 0 | 4 |

**The image columns count listed URLs, not correct images** (facts 12 to 14). Three more token pairs sit in the OPP and PR rows, so there are 26 pairs in all. Per-product rows: `data/cache/riot-gaps/2026-12-24/coverage.json` (git-ignored).

## Facts

### Terms
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | Riftbound policy, verbatim: "Your App may only use Riftbound assets (including cards) provided by the Riot API." and "No external or unofficial materials." No exception for promos or API gaps, no date on the page. The docs page repeats both sentences and says the API gives access to "select Riftbound assets". | https://developer.riotgames.com/policies/riftbound ; https://developer.riotgames.com/docs/riftbound (official) | 2026-12-24 |
| 2 | **Text-only facts:** the policy does not say whether a printing's existence, name or number counts as an asset or "material". `unverified` either way. The rule's own wording "assets (including cards)" leaves no clear room for card entries from elsewhere. | same | 2026-12-24 |
| 3 | General Policies: products "should use supported services from Riot Games for data ingestion"; non-compliance "may result in either suspension or cancellation of your API access or legal recourse". **The penalty falls on the whole key, not only the outside images.** | https://developer.riotgames.com/policies/general (official) | 2026-12-24 |
| 4 | Legal Jibber Jabber (Aug 2018): non-commercial, revocable licence to Riot IP; bars using a third party's IP without permission. It names no rule for third-party card scans. | https://www.riotgames.com/en/legal (official) | 2026-12-24 |
| 5 | TCGCSV states no image licence or hotlinking rule. Its FAQ says permission is "implicit", calls card-image copyright a grey area, and tells users to check each rights holder's own terms (it names Riot). Its docs give `imageUrl` on TCGplayer's CDN (`_200w`, or `_in_1000x1000`) and ask that user-facing apps not request TCGCSV directly. | https://tcgcsv.com/faq ; https://tcgcsv.com/docs | 2026-12-24 |
| 6 | TCGplayer's API Terms cover "data or content from TCGplayer.com" and forbid getting it from a third party that collected it by API ([[TCGplayer Card Prices 2026-12-14]] 1.3 to 1.5). **Not re-read today** (403). Its site terms could not be read either. Image-specific wording is `unverified`. ADR-0016 (decision 1) says TCGplayer images are not used. | https://help.tcgplayer.com/hc/en-us/articles/360061115874-TCGplayer-API-Terms-Conditions (official, read 2026-12-14) | 2026-12-14 |
| 7 | RiftHunt (terms effective 2026-10-23): grants **no rights** to Riot's names, text, art or images; no image or hotlinking rule; only its own additions are free to use. It says printings without an official render use **a photo**, and `/bulk/cards` `imgUrl` points upstream (Riot CDN, TCGplayer or rifthunt.com). | https://rifthunt.com/terms/ ; https://rifthunt.com/api/ (community-db) | 2026-12-24 |
| 8 | Riftcodex publishes no data licence or image terms; it says it operates under Riot's fan content policy. Sets: OGN, OGS, SFD, UNL, VEN, OPP (133), PR (13), JDG (3); no RAD. | https://riftcodex.com/faq ; https://api.riftcodex.com/sets (community-db) | 2026-12-24 |

### Other sources
| # | Fact | Source | As of |
|---|---|---|---|
| 9 | **OpenRift:** free public API, no key for catalogue reads. Lists RAD, ARC, FND, T1A, T1S, SGN, KDA and W26 besides the main sets, with far more printings than cards, so it likely covers many gaps (promo coverage per printing **not checked**; printing counts may include languages and finishes). Says "Card images and art belong to Riot Games", that it can't grant rights, and asks not to mirror images in bulk. | https://openrift.app/developers ; https://openrift.app/api/v1/sets (community-db) | 2026-12-24 |
| 10 | **Riot's own announcement pages** show some cards on `cmsassets.rgpub.io`: the T1 Player Bundle's five cards in one group render (seen), the K/DA collection in a product photo (seen; cards small and angled). Not per-card files, and **not the Riot API**, so fact 1 still applies. The 2027 Local Play article shows no promo images. No Riot list of organized-play promos was found (limited search). | T1 and drawings articles; 2027 Local Play article (official) | 2026-12-24 |
| 11 | **Cardmarket:** API for approved apps only ([[TCGplayer Card Prices 2026-12-14]] 4.5); site refused fetches again. Image coverage and terms `unverified`; not a practical source. **Piltover Archive:** excluded (terms forbid automated use, [[TCGplayer Card Prices 2026-12-14]] 6.7). **KalimbaPro/riftbound-api** and GitHub gallery dumps: hand-added or gallery-derived, no rights granted, not evaluated further. | https://github.com/KalimbaPro/riftbound-api (community-db) | 2026-12-24 |

### Image quality and correctness (samples opened today)
| # | Fact | Source | As of |
|---|---|---|---|
| 12 | **Riftcodex adds no new art.** For the promos sampled, its image is the **base printing's** Riot-CDN file (same hash): Teemo, Swift Scout (OPP, Metal, PR alt-art), Ahri, Nine-Tailed Fox (OPP, Metal), Teemo, Scout (GG EZ). Its "Fury Rune OGN 007b" is the **VEN R01** image, which is not what 007b looks like. | https://api.riftcodex.com/cards/name?fuzzy=Teemo%2C%20Swift%20Scout and the same query for Ahri and Fury Rune | 2026-12-24 |
| 13 | **RiftHunt's SFD R01 and UNL R01 images are Riot's OGN 007 Fury Rune** (the picture reads "OGN • 007/298"). So its 66/66 for runes overstates what it has; how many other entries are stand-ins was not counted. | https://rifthunt.com/img/cards/sfd-r01.webp ; .../unl-r01.webp | 2026-12-24 |
| 14 | TCGplayer images vary: clean renders (some promos, T1) and photos of physical cards with glare (Teemo OPP, SFD R01a, RAD 171* signature); small or soft in places (Poppy promo); the OGS oversized sample carries a large **"OVERSIZE CARD" band** across the art. | `tcgplayer-cdn.tcgplayer.com/product/{662886,678224,724653,709101,664567}_in_1000x1000.jpg` | 2026-12-24 |
| 15 | **TCGplayer number error:** Jarvan IV, Exemplar of Demacia (Signature) is listed as `179*/167`, but the card prints **176\*/167** (RiftHunt's photo, filed as `rad-176-star`). This likely explains the two products sharing `179*/167` ([[TCGplayer Card Prices 2026-12-14]] 3.5). The app corrects the number itself ([[Card Data Model]] CARD-094 (a)), live once the price function is deployed again. | https://rifthunt.com/img/cards/rad-176-star.webp | 2026-12-24 |

## Fallback without an outside image: is the art the same?
"Confirmed" means both pictures were opened and compared today, on the sample named only. Everything else is inferred or unknown.

| Gap kind | Same art as a Riot printing? | Confirmed on | Inferred / unknown |
|---|---|---|---|
| OPP base-art promos | **Same art**; adds a PROMO mark, foil | Teemo OGN 263 | Most "Promo" rows with a base number |
| Metal legends (Best Of, Prize Wall) | **Same art**; finish differs (metal not visible in the pictures) | Kai'Sa 247 Best Of and Prize Wall | The other metals |
| Champion / Top 8 stamped promos | **Same art plus a stamp** | Akali, Brash (Champion) vs RAD 015 | Top 8 and the other Champion stamps |
| Alt-art promos | Unknown; may be a Riot alt-art, the base art or new | none | Poppy and others: `unverified` |
| RAD signatures | **Riot's overnumbered art (`NNN/167`) plus a signature** | Orianna 171* vs Riot RAD-171/167 | The other 14 (176* art not compared) |
| SFD / UNL basic runes (R01 to R06) | Same design as OGN / VEN basic runes; set line differs | VEN R01 = OGN 007 design (Riot files) | SFD / UNL physical cards: RiftHunt substitutes OGN for at least the two Fury Runes (fact 13). TCGplayer lists an image for only 1 of the 12 (SFD R04, product 678180), and it shows the VEN R04 card |
| SFD `a` runes | **Same art as OGN `007a` alt art** | SFD R01a vs Riot OGN-007a | Other five colours |
| UNL `a`, VEN `a` runes | **Different art** from any Riot image seen | UNL R01a, VEN R01a | Other colours |
| `b` runes (promo) | **Differs:** RAD and VEN are new art; OGN `b` is the basic design in a full-art frame | RAD R01b, VEN R01b, OGN 007b | SFD / UNL `b` and `c`, other colours |
| Gift of the Rift runes (`R0Nc`) | Basic design, full-art frame, PROMO | R01c | Other colours |
| T1 bundles | **New art**, different frame; Player and Signature editions have different art (Riot says so) | Ambessa T1A vs no Riot equivalent seen | Signature images not compared |
| K/DA Couture | **New art** | Ahri KDA 001* | The other four |
| Worlds bundle, Secret Garden | Unknown | none | `unverified` |
| Oversized (OGS) | Same card at another size | Fortified Position | Other three |
| Token pairs | A pair is two faces; Riot has single faces for some, none for Bomb | none | Which faces match |

- The collector number or the name does not tell reliably whether the art is the same (SFD `a` reuses OGN art, UNL `a` does not). Exact per-printing answers would need a hand-made table, which the current "no curated alias or date tables" constraint ([[Current State]]) rules out. A stand-in therefore needs a label that is true in every case, for example "Stand-in picture: OGN 263/298. This printing may look different."

## Reporting missing cards to Riot
| # | Fact | Source | As of |
|---|---|---|---|
| 16 | Riot's stated channel is the Developer Support Platform; the docs page also links an Issue Tracker (`RiotGames/developer-relations`, label `scope: riftbound`). | https://developer.riotgames.com/docs/riftbound (official) | 2026-12-24 |
| 17 | Open there: data-mismatch reports per set (#1221 to #1226, 2026-12-10), a "Data Error List" (#1244, 2026-12-23; attachment not read) and the response-format bug (#1093, 2025-08). The ones opened or seen show **no Riot reply**. None seen is about missing promos, runes or signatures (first results page only; CSV and #1221 to #1223, #1225 bodies not opened). | issues linked from the search above (user reports) | 2026-12-24 |
| 18 | **No statement found** that Riot will add promos, rune variants or signatures to the API (limited search; this does not show there is none). | web searches, policy and docs pages | 2026-12-24 |

Routes, none used (nothing was submitted): Developer Support ticket, a new issue on the tracker, or an App Note / product update in the Developer Portal, which could also ask for written permission to use stand-in data for gaps.

## Options
| Option | What it covers | Image terms risk | Data terms risk |
|---|---|---|---|
| A. Riot's image of the same card, labelled as a stand-in | All but the Bomb token (pairs need two faces) | Low: a Riot API image | The list of missing printings (names, numbers) comes from TCGplayer: see facts 2 and 6, and it goes beyond ADR-0016 ("prices and product IDs, never card data") |
| B. Plain placeholder with name and number | All 412 | None | Same as A |
| C. Ask Riot to add them / for permission | Possibly everything | None | None; no reply times known |
| D. Hotlink TCGplayer images | 297 of 412 have a listed image | **High:** against fact 1; TCGplayer terms `unverified`; photos and watermarks | High |
| E. OpenRift or RiftHunt images | Most (RiftHunt 315 listed; OpenRift not counted) | **High:** against fact 1; neither can grant rights; some are stand-ins or photos | Unofficial, hand-entered |
| F. Riot announcement-page images | A few bundle cards | Medium to high: Riot-hosted but not the API; group pictures | Manual |
| G. Self-host or copy any outside image | As the source | **Highest** | Highest |

## Recommendation per gap kind (ranked; not a decision)
Do C in every case; it costs a ticket. "A" means only with the label above.

| Gap | 1st | 2nd | Not recommended |
|---|---|---|---|
| OPP and PR / judge promos | A | B | D, E |
| RAD signatures | A with the overnumbered `NNN/167` image | B | D, E |
| SFD / UNL basic runes | A with the OGN or VEN rune | B | E (same substitute, less honest) |
| Rune `a` / `b` / `c` variants | A for SFD `a`, OGN `b`, `c`; B where the art is new (UNL `a`, VEN `a`, RAD / VEN `b`), since a basic rune picture misleads a collector | A everywhere with the label | D, E |
| T1, K/DA | B | A (correct card, wrong art) | D, E, F |
| Worlds, Secret Garden | B until the art is checked | A | D, E |
| Token pairs | B | A with both faces where Riot has them | D |
| Oversized | A (cleaner than TCGplayer's watermarked picture) | B | D |

If RJ accepts outside images despite fact 1, D is the widest single source already linked by product ID, E lists more (315 against 297, notably signatures and runes), though many of its images are TCGplayer's own and some runes are OGN substitutes (fact 13), and both need the ADR, the privacy notice (a new image host sees visitors' IP addresses; SPEC-010 SYNC-103 item 9) and a site-wide off switch. That choice risks the production key (fact 3).

## Conflicts / uncertainties
- The brain's figures move: TCGCSV showed 16 groups on 2026-12-14 ([[TCGplayer Card Prices 2026-12-14]] 3.2) and the 2026-12-24 measurement used 13. Not checked why.
- Art comparisons are one sample per kind, by eye.
- Number matching can be wrong where TCGplayer's number is wrong (fact 15); OPP and PR reuse main-set numbers. A missing printing should be keyed on the TCGplayer `productId`, and would need remapping if Riot later adds it, since saved copies point at printing IDs.
- TCGplayer's image and site terms, OpenRift's promo coverage, and whether card names and numbers are a Riot "asset" are `unverified`.

## Open questions for RJ
**Answered by RJ on 2026-12-24 ([[ADR-0017 Stand-in Printings and Scan Matching]]):** 1 (yes, with an off switch), 2 (stand-in), 3 (no, Riot images only) and 6 (the PROMO mark). RJ went ahead without asking Riot first (4). Question 5 is open.

1. Do stand-in entries (name and number from TCGplayer, no outside image) count as acceptable under the "Riot is the only card data source" rule, or wait for Riot?
2. Stand-in picture or placeholder when the art differs (T1, K/DA, new rune art)?
3. Are outside images acceptable at all, knowing they break Riot's asset rule and put the API key at risk?
4. Should someone ask Riot first (ticket, issue or App Note)? Who sends it?
5. Which gaps matter: what do you own that you cannot record today?
6. Do Metal, stamped and oversized versions need to be separate collection entries, or is a mark on the base card enough (like FOIL / PROMO today)?

## Impacts
_Which specs this affects (only if RJ picks an option):_ [[Card Data Model]] · [[Collection Import]] · [[My Collection]] · [[TCGplayer Prices]] · [[Accounts and Sync]] (image host) · [[ADR-0016 TCGplayer Prices via TCGCSV]] · [[ADR-0009 RiftHunt Card Data]] (its "compare once Riot access exists" condition is now met).
