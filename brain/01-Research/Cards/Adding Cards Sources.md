---
tags: [research, cards, collection]
area: cards
status: unverified
as_of: 2026-12-09
sources:
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: https://playriftbound.com/en-us/news/announcements/collectability-in-riftbound-origins/
    tier: official
  - url: https://cardgamer.com/guides/riftbound-card-anatomy/
    tier: creator
  - url: https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API
    tier: tech-doc
---
# Adding Cards Sources (ways to get physical cards into a collection)

## Summary
Facts for ranking new ways to add owned cards beyond paste/CSV (extends [[Collection Import Formats]]; not a ranking). Cards print set code + collector number, so a printing can be identified by text; no QR/barcode was found. The Riftbound policy is silent on image recognition and scanning but requires that card assets come from the Riot API. Several third-party apps scan Riftbound cards, none documents an open export format, and Riot publishes no random-pack or fixed-product card lists we could confirm. Tiers: official, organizer, community-db, vendor (retail/app listings, marketing), tech-doc. "creator" is used where the source is a content site. Everything below was checked 2026-12-09 by search/fetch snippets; rows marked `unverified` could not be confirmed.

## Facts

### 1. Printed identifiers
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 1.1 | Collector number is "NNN/298" for Origins (example Poro Herder 061/298); 298 is the main set size. | https://playriftbound.com/en-us/news/announcements/collectability-in-riftbound-origins/ | official | 2026-12-09 |
| 1.2 | Overnumbered cards continue past set size (299 and up) and do not count toward set legality. | same | official | 2026-12-09 |
| 1.3 | About 1 in 10 Overnumbers is a Signature Overnumber (artist foil signature). | same | official | 2026-12-09 |
| 1.4 | Rarity gem at card bottom: Common round, Uncommon triangular, Rare square, Epic pentagonal, alt-art hexagonal. Frame filigree also signals rarity. | same | official | 2026-12-09 |
| 1.5 | Alt-art: hexagonal gem and a different art/foil treatment. The official page does not say how the number is printed for alt-art. | same | official | 2026-12-09 |
| 1.6 | Alt-art printings carry a trailing "a" on the collector number (e.g. OGN-030a/298). | https://cardgamer.com/guides/riftbound-card-anatomy/ and https://cardgamer.com/guides/riftbound-spiritforged-card-list/ (via search) | creator | 2026-12-09 |
| 1.7 | **Resolved 2026-12-09 (orchestrator, Riot's own data):** a signed overnumber prints an asterisk after the number: the card reads `OGN • 299*/298`, and its Riot `publicCode` is `OGN-299*/298` (variant `overnumbered`). An alt-art prints `OGN • 030a/298` (`publicCode` `OGN-030a/298`). The snapshot holds 1,415 printings: 1,124 base, 126 alt-art, 154 overnumbered, 11 special-alt. | Riot card images `https://map.rgpub.io/public/riftbound/latest/media/en/ogn299_s_298card_image_mockup.png` and `.../ogn030a298card_image_mockup.png` (viewed 2026-12-09); `data/cards.json` `publicCode` from `riftbound-content-v1` | official | 2026-12-09 |
| 1.8 | **Resolved 2026-12-09 (orchestrator):** the set code and number sit together at the **bottom left** of the card front as `<SET> • <number>/<set size>` in plain white sans-serif on the black bottom band; the artist credit and `©2025RGI` are at the bottom right; the rarity gem is centred above them. Seen on a Unit (OGN-030a) and on a signed overnumber (OGN-299*); other card types (Legend, Battlefield, Rune) not checked. | Riot card images `https://map.rgpub.io/public/riftbound/latest/media/en/ogn299_s_298card_image_mockup.png` and `.../ogn030a298card_image_mockup.png` (viewed 2026-12-09); `data/cards.json` `publicCode` from `riftbound-content-v1` | official | 2026-12-09 |
| 1.9 | Artist credit is printed on every card type. | https://cardgamer.com/guides/riftbound-card-anatomy/ | creator | 2026-12-09 |
| 1.10 | No QR code or barcode on the two card fronts checked (only the code line, the artist credit and icons in the bottom band); card backs not checked. No source mentions one. Treat as **none** until a source says otherwise. | Riot card images `https://map.rgpub.io/public/riftbound/latest/media/en/ogn299_s_298card_image_mockup.png` and `.../ogn030a298card_image_mockup.png` (viewed 2026-12-09); `data/cards.json` `publicCode` from `riftbound-content-v1`; https://cardgamer.com/guides/riftbound-card-anatomy/ | official (image) / creator | 2026-12-09 |
| 1.11 | Language: a Simplified Chinese localization has existed since 2025-08-01 (Origins). Whether a language code is printed on the card is not confirmed. `unverified` | https://wiki.leagueoflegends.com/en-us/Riftbound:Publishing_info | community-db | 2026-12-09 |
| 1.12 | Card backs: Legends have a black back, all other types blue. | https://cardgamer.com/guides/riftbound-spiritforged-card-list/ (via search) | creator | 2026-12-09 |
| 1.13 | Proving Grounds (OGS) cards have no foil version. | search result, https://riftbound.gg/?p=857 | creator | 2026-12-09 |

### 2. Riot policy
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 2.1 | Assets, including cards, must come from the Riot API; the policy bans unofficial or external materials. Quote: "Your App may only use Riftbound assets (including cards) provided by the Riot API." | https://developer.riotgames.com/policies/riftbound | official | 2026-12-09 |
| 2.2 | (a) Image recognition/scanning: the policy page does not mention it (read in full via fetch summary; re-read the raw page before relying on silence). | same | official | 2026-12-09 |
| 2.3 | (b) Third-party data: the policy bars middleman apps that pass API data to third parties and apps that keep metagame-defining data (play/win rates, matchups). It does not name other sites' exports or TCGplayer IDs. A general portal rule (rule 7 in [[Riot Developer Rules]]) bans scraping sources outside the Riot API and documented tools; user-supplied files are not addressed. | same + [[Riot Developer Rules]] | official | 2026-12-09 |
| 2.4 | (c) Product data (booster/precon contents): not addressed on the policy page. | same | official | 2026-12-09 |
| 2.5 | Apps must implement applicable Riftbound rules from the API, including for deckbuilding, and keep card properties current. | same | official | 2026-12-09 |
| 2.6 | Open question for an App Note: may reference fingerprints derived from Riot-API images be computed client-side/stored? Unanswered by policy. `unverified` | n/a | n/a | 2026-12-09 |

### 3. Existing scanners
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 3.1 | Riftbound Companion (iOS): camera scanner (beta) needs the Champion subscription, $3.99/month or $29.99/year; method not described; developer said it was "too strict" and gave wrong matches; reviews report inconsistent results. | https://apps.apple.com/us/app/id6740396103 | vendor | 2026-12-09 |
| 3.2 | Riftbound Companion exports decks as Piltover Archive codes, text file or clipboard; collection export not listed (a user feedback post said a CSV/text import-export was missing). | same; https://riftboundcompanion.featurebase.app/ (via search) | vendor | 2026-12-09 |
| 3.3 | Rift TCG Scanner (iOS, listing says free, iPad-focused): scan, live prices, collection value; lists "Export to text or CSV" for collections; says not endorsed by Riot. Recognition method not stated. | https://apps.apple.com/us/app/id6754607981 | vendor | 2026-12-09 |
| 3.4 | TCG Stacked: phone scanner using "image recognition", needs internet; no accuracy figure; says condition and lighting matter; unlimited scans for Pro (free limits unspecified). | https://www.tcgstacked.com/riftbound/card-scanner-app | vendor | 2026-12-09 |
| 3.5 | Other apps advertising Riftbound scanning (not opened): RIFT.TCG (paid AI scanner), Runehoard (camera/voice, free), RiftScan, Lootstack, DeckTradr. A RiftScan review says it can double-count a card left in view. Details unverified. | https://apps.apple.com/us/app/id6753890668 , https://apps.apple.com/app/id6748241256 , https://chrome-stats.com/d/id6754499336 | vendor | 2026-12-09 |
| 3.6 | TCGplayer app: store listing says it scans "every card from every TCG on our marketplace"; Riftbound support not confirmed. `unverified` | https://apps.apple.com/us/app/tcgplayer/id1247645833 (via search) | vendor | 2026-12-09 |
| 3.7 | No accuracy numbers published by any scanner checked. | above | vendor | 2026-12-09 |

### 4. Other sites, exports and terms
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 4.1 | Piltover Archive: free deckbuilder and library; collection tracker was announced as a future feature, no shipped tracker found. Deck codes via its `@piltoverarchive/riftbound-deck-codes` package. `unverified` that no tracker exists now. | https://piltoverarchive.com/news/introducing-piltover-archive | community-db | 2026-12-09 |
| 4.2 | Piltover Archive ToS: /terms returned 404; ToS not read. `unverified` | https://piltoverarchive.com/terms | community-db | 2026-12-09 |
| 4.3 | TCG Stacked collection import: "Import CSV"; auto-recognizes exports from TCGplayer, Moxfield, Deckbox, Dreamborn; others work if there is a card-name column; unmatched rows are reported. Export exists, format not specified. | https://www.tcgstacked.com/riftbound/collection-tracker | vendor | 2026-12-09 |
| 4.4 | TCG Stacked ToS: /terms returned 404; not read. `unverified` | https://www.tcgstacked.com/terms | vendor | 2026-12-09 |
| 4.5 | TCGplayer legacy app export includes Product ID, condition, language, list names; no Riftbound-specific column list found. Seller "Export Filtered CSV" exists (seller tool). Tools that import it match on TCGplayer Product ID. | https://help.tcgplayer.com/hc/en-us/articles/33797162920599-How-to-Migrate-Your-Data-from-the-Previous-Version-of-the-TCGplayer-App | vendor | 2026-12-09 |
| 4.6 | TCGplayer ToS regarding user data export/scraping: not checked. `unverified` | n/a | vendor | 2026-12-09 |
| 4.7 | Cardmarket: stock and wants CSV exist per third-party tools; official column list not found. Third-party docs (MKMTool) name price, count, idProduct. Cardmarket ToS not checked. `unverified` | https://github.com/alexander-pick/MKMTool | community-db | 2026-12-09 |
| 4.8 | riftbound.gg deckbuilder has a physical-collection tracker (collection value, counts by domain/rarity, "sort decks by Collection"); import/export and collection sharing not described. | https://riftbound.gg/?p=393 | creator | 2026-12-09 |
| 4.9 | Cardsrealm Riftbound deckbuilder: "Import cards" from a decklist file or deck code. | https://riftbound.cardsrealm.com/en-us/decks/deckbuilder | vendor | 2026-12-09 |
| 4.10 | Riftmana, dotGG, Mobalytics, Play Network (carde.io) "My Decks / Export": not found or not checked. `unverified` | n/a | n/a | 2026-12-09 |
| 4.11 | ManaBox guide shows CSV export but does not mention Riftbound. | https://manabox.app/guides/collection/import-export/ | vendor | 2026-12-09 |
| 4.12 | Nothing found about any "share collection link" convention in Riftbound tools. `unverified` | searches above | n/a | 2026-12-09 |

### 5. Sealed product
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 5.1 | Origins booster: 7 Common, 3 Uncommon, 2 Rare-or-better, 1 Foil, 1 Token/Rune slot, plus an info insert (14 cards without insert). Every Rare and Epic is foil. | https://playriftbound.com/en-us/news/announcements/collectability-in-riftbound-origins/ | official | 2026-12-09 |
| 5.2 | Later sets: a retail listing for Unleashed describes 1 foil, 2 "Premium" slots (Rare, Epic, alt-art, overnumber, Ultimate), 1 Token/Rune/alt-art Rune slot. Not from Riot. | https://www.gamestop.com/toys-games/trading-cards/products/riftbound-league-of-legends-unleashed-sleeved-booster-pack-styles-may-vary/446854.html (via search) | vendor | 2026-12-09 |
| 5.3 | Packs are random, so no fixed card list per booster. | 5.1 | official | 2026-12-09 |
| 5.4 | Proving Grounds (Origins): four decks (Annie, Garen, Lux, Master Yi), no foils; second edition with Heimerdinger, Karma, Vladimir, Illaoi listed by retailers (date uncertain). | https://merch.riotgames.com/product/riftbound-proving-grounds ; https://www.phdgames.com/2026/09/11/riftbound-tcg-proving-grounds-box-set-2nd-edition-uvs-games/ | vendor | 2026-12-09 |
| 5.5 | Champion Decks (Jinx, Viktor, Lee Sin) sold by Riot merch store; a riftbound.gg guide says it lists full lists, but the fetched text had headings only. Official Riot decklist URLs not found. `unverified` | https://riftbound.gg/?p=857 | creator | 2026-12-09 |
| 5.6 | UPC/EAN identifies only the product SKU; no source stating otherwise. Product barcodes for Riftbound not looked up. `unverified` | n/a | n/a | 2026-12-09 |

### 6. Browser tech
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 6.1 | getUserMedia needs a secure context (HTTPS, localhost, file) and an explicit user permission prompt; the promise may never settle. | https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia | tech-doc | 2026-12-09 |
| 6.2 | BarcodeDetector: experimental/limited availability, secure context, formats include qr_code, ean_13, upc_a. | https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API | tech-doc | 2026-12-09 |
| 6.3 | caniuse: Chrome Android supported (from the listed version 158), Safari iOS disabled by default, Firefox desktop unsupported; desktop Chrome/Edge partial. Needs a polyfill/WASM library for iOS. | https://caniuse.com/mdn-api_barcodedetector | tech-doc | 2026-12-09 |
| 6.4 | Tesseract.js: Apache-2.0, 100+ languages; v5 files 54% smaller for English; README gives no download size or accuracy numbers. | https://github.com/naptha/tesseract.js | tech-doc | 2026-12-09 |
| 6.5 | ONNX Runtime Web: runs in browser via wasm/webgl/webgpu/webnn; no size figures on the page; model must be supplied. | https://onnxruntime.ai/docs/tutorials/web/ | tech-doc | 2026-12-09 |
| 6.6 | Perceptual-hash and TF.js options: not researched. `unverified` | n/a | n/a | 2026-12-09 |

### 7. Decks and sharing
| # | Fact | Source | Tier | As of |
|---|---|---|---|---|
| 7.1 | Riot publishes event articles with top decks (e.g. RQ Houston) but no machine-readable pasteable lists confirmed; third-party databases (RiftDecks, Mobalytics) hold lists. | https://riftbound.leagueoflegends.com/en-us/news/announcements/from-garen-to-annie-rq-houstons-top-decks ; https://riftdecks.com/ | official / community-db | 2026-12-09 |
| 7.2 | Play Network decklist export format: not checked. `unverified` | n/a | n/a | 2026-12-09 |

## Conflicts / uncertainties
- Signed-card marker (1.7) and the code position (1.8) were checked on two Riot card images on 2026-12-09; other card types (Legend, Battlefield, Rune, Token) are not checked yet.
- Policy silence on recognition (2.2, 2.6) is not permission; ask in an App Note (H-011).
- Tool and listing details come from search summaries; app prices and features change often.
- Not covered: Cardmarket and TCGplayer ToS, Piltover Archive and TCG Stacked ToS, Play Network export, perceptual hashing.

## Impacts
_Which specs this affects:_ [[Collection Import]], [[Card Data Model]], [[Collection Import Formats]], [[Riot Developer Rules]]
