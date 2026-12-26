---
tags: [moc, research]
---
# Research Index

Owner: **researcher**. Every note needs sources and an *as-of* date. Status: `todo` · `unverified` · `verified` · `conflict` · `stale`

## Queue (initial)
| Topic | Note | Status | Key questions |
|---|---|---|---|
| Core rules | [[Rules Overview]] | verified | Latest official rules doc & version? Turn structure, win condition |
| Deck construction | [[Deck Construction Rules]] | verified | Deck size, copy limits, legend/champion, runes, battlefields, domain restrictions |
| Card keywords | [[Card Keywords]] | unverified | 28 keywords (Core Rules 805-832, rev. 2026-10-09), set added, values and stacking, reminder text, API `keywords[]` (format needs H-020), policy on showing rules text (H-089) |
| Keyword definitions in the Riot API (H-092) | [[Keyword Definitions in the Riot API]] | partial | 2026-12-09: no keyword/glossary/ruleset resource in the payload or docs; but card text carries reminder text. 27 of 28 Core Rules keywords have a reminder on at least some cards (Empowered none; Deathknell, Legion, Level partial), plus Predict, Burn, Stun, Buff, Mighty. Wording varies; missing on some cards. Option A2 for [[ADR-0008 Keyword Glossary Source]] (needs RJ). Counts by text search, approximate |
| Physical copies across decks | [[Physical Copies Across Decks]] | verified | Which sections share physical cards (champion = main pool; Legend / Battlefields separate but physical); can runes be ignored? |
| All formats incl. 2v2, per-format rules and bans (H-700) | [[Format Catalog]] | partial | Standard + 2v2 official with Hub ban lists; 2v2 team rule (no shared Legend or battlefield); 2v2 sideboard unverified; no regional lists published |
| Organized play formats | [[Formats]] | partial | Rotation conflict resolved 2026-11-24 (H-022): first rotation start of 2028, Sets 1-5 leave; OGS membership unconfirmed; promos legal by name |
| Ban & restriction list | [[Ban List]] | verified | Current official list for organized play, effective dates, change history. 2v2 conflict closed 2026-11-24; effective-date time zone unpublished |
| Sets & release schedule | [[Sets]] | partial | OGN to VEN dates now from Riot press releases (H-022); RAD/LGC/PG2/REC official; ARC = Arcane Box Set code |
| Card data & images: live Riot payload | [[Riot Content API Live Shape]] | partial | 2026-12-08 (H-021): first live `riftbound-content-v1` read (1,415 cards, 6 sets, v1.5.21). Live shape differs from the docs (`media[]`, `cardTypeIds`, `domainIds`, no `keywords`); variants are own entries (`a`, `*`, `SPn`); runes 30 all basic; tokens 21; no SAMPLE marker. H-945 (2026-12-08): image base address not found in ~35 tries; **found 2026-12-09 (L28): `https://map.rgpub.io/public/riftbound/latest/`**, named by RJ and checked by GETs, not in Riot's docs (versioned paths `unverified`); `C` pip = 1 Power of the card's domain (official gallery); `description` = printed text, `watcherText` = text with errata (inferred); empty types/domains and Karma's `vi` tag are in Riot's gallery data too. Open: hotlink vs. cache, versioned image paths |
| Card data & images | [[Card Data & Images]] | partial | Live payload read 2026-12-08 (see the row above); notes below are the 2026-11-27 state: Updated 2026-11-27: no recorded successful Riot response found; docs list no `keywords`; one report of `media[]` instead of `art`; reports of 403 without Riftbound access (dev keys too); no source on incomplete data; approval waits of months. Open: **hotlink vs. cache**, the live payload (H-020) |
| Card data alternative: RiftHunt API | [[RiftHunt API]] | conflict | Evaluated 2026-11-27 as the card data source (RJ): use with conditions; Riot asset rule still applies; 2v2 ban flag disagrees with the Rules Hub. Coverage measured the same day. Deferred ([[ADR-0009 RiftHunt Card Data]]): compare with the Riot API once approved |
| Riot API gaps and fallback sources | [[Riot API Gaps and Fallback Sources 2026-12-24]] | partial | 2026-12-24 (RJ, exploration): 412 TCGplayer singles with no Riot printing; Riot policy allows Riot API assets only; least-risk fallback is Riot's image of the same card, labelled, or a placeholder; art differs for T1, K/DA and most rune variants; no Riot statement on adding them. RJ then chose labelled stand-ins ([[ADR-0017 Stand-in Printings and Scan Matching]]) |
| How promo cards are marked | [[Promo Card Markings 2026-12-24]] | partial | 2026-12-24 (RJ request): most promos print a small curved PROMO over the rarity gem, tournament promos a swirl ring, T1 and K/DA neither; many also print a P in the code line, none of 115 ordinary cards does; no P on Origins and Proving Grounds store and metal promos or Spiritforged store promos; three wrong listing numbers; not tested with the scanner |
| Card-style tags, rune and type icons | [[Riot Card Design Elements 2026-12-24]] | partial | 2026-12-24 (RJ): keyword tags come in four colours; Riot hosts SVG rune and type symbols but not through the API, which its policy requires; our own tags are approved; RJ chose exact SVG copies of Riot's icons (source: the League of Legends Wiki and card images), made but kept local; release waits for Riot's answer (question in the note) |
| Card prices: TCGplayer and alternatives | [[TCGplayer Card Prices 2026-12-14]] | verified | 2026-12-14: TCGplayer API closed to new users; its terms bar TCGplayer prices from third-party mirrors; full link 1,399/1,415 one-to-one (16 two-sided tokens); RJ chose TCGCSV weekly, ADR-0016 accepted; daily at 21:00 UTC from 2026-12-22 |
| Meta overview | [[Meta Overview]] (archived) | archived | Background only; app shows no meta stats (ADR-0003) |
| Tournaments | [[Tournament Results]] | unverified | Major events worldwide (Regionals, Nationals, Worlds…), placings, decklist sources |
| Local events (Nexus Nights, Skirmishes, Pre-Rifts) | [[Local Riftbound Events 2026-12-25]] | partial | 2026-12-25 (RJ): no public API; Riot's own finder at playriftbound.com/events is the official list and may not be read by program; TopDeck.gg's documented API has almost no local Riftbound events; pick: a button to the finder, and ask Riot (draft in the note). RJ, 2026-12-25: "Not now for both"; H-2020 and H-2021 are parked |
| Import formats | [[Collection Import Formats]] | partial | Piltover table (to RAD), TTS suffix = art number, Riot text sample done (H-022); real CSV/TXT export samples still unobtainable |
| Ways to add cards | [[Adding Cards Options]] · [[Adding Cards Sources]] | partial | 2026-12-09 (RJ request): ranked options to add owned cards (quick add by number, set checklist, camera read of the printed code, other apps' export presets, "I own this deck"); the code prints bottom-left as `OGN • 030a/298` / `OGN • 299*/298`, no card barcode; Riot policy silent on scanning (App Note); third-party exports and terms mostly unverified. Board H-1100…H-1104 `needs-RJ` |

## Policy
| Topic | Note | Status | Notes |
|---|---|---|---|
| Applying for a production key | [[Riot App Application]] | verified | Register Product, then the application; needs a reachable URL to a prototype or mockup |
| Riot developer rules | [[Riot Developer Rules]] | verified | Development key = prototype only; the app stays free; no Riot logos or lookalike design; Riot API is the only data source |
| Password sign-in with Firebase Auth (2026-12-13) | [[Password Sign-in with Firebase Auth]] | verified | Email/Password provider, email link is a mode of it, no native username login, enumeration protection, password policy, limits, App Check ([[ADR-0015 Password Sign-in]]) |
| Riot policy compliance audit (2026-12-10) | [[Riot Policy Compliance 2026-12-10]] | partial | App meets notice, branding, key handling, Riot-only snapshot, no meta data; gaps: product Approved / production key unconfirmed (H-1175, blocks release), General Policies boilerplate (H-1176), image host in privacy notice (H-1177), "riftbound" in hosting name (H-1178), public styleguide fixtures (H-1179) |
| Privacy notice for accounts (H-069) | [[Privacy Notice Requirements]] | partial | Not legal advice. CalOPPA most likely applies; write to GDPR standard anyway; Google = processor; no cookie banner needed (strictly necessary storage, no analytics); Riot sets no user-data rule; ends with the SYNC-101 checklist |

## Decklists
Stored one per note in `Decklists/` using the Decklist template.

| Event | Note | Status |
|---|---|---|
| RC Europe 2026 (Stuttgart, 2026-11-06 to 08), #1 | [[2026-11 RC Europe - 1 - ASC Evansrhim - Kennen]] | verified · banned cards now |
| RC Europe 2026, #2 | [[2026-11 RC Europe - 2 - Sonecon - Riven]] | verified · banned cards now |
| RC Europe 2026, #3 | [[2026-11 RC Europe - 3 - DiamondHat - Riven]] | verified · banned cards now |
| RC Europe 2026, #4 | [[2026-11 RC Europe - 4 - BQO Caravaggio - Riven]] | verified · banned cards now · identical to #6 in source |
| RC Europe 2026, #5 | [[2026-11 RC Europe - 5 - CTCG DZiden - Kai'Sa]] | verified · banned cards now |
| RC Europe 2026, #6 | [[2026-11 RC Europe - 6 - lets see lol - Riven]] | verified · banned cards now · identical to #4 in source |
| RC Europe 2026, #7 | [[2026-11 RC Europe - 7 - HXN Gonkra - Kennen]] | verified · banned cards now |
| RC Europe 2026, #8 | [[2026-11 RC Europe - 8 - On Curve Willy - Kennen]] | verified · banned cards now |

_First pass 2026-11-23. Headlines: the Riot API policy limits image sources and bans "metagame-defining data"
(see [[Card Data & Images]]). A new ban wave takes effect 2026-11-23 (see [[Ban List]]). Rotation timing conflicts (see [[Formats]])._
