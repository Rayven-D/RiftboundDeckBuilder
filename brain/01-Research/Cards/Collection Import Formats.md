---
tags: [research]
area: cards
status: unverified
as_of: 2026-12-10
sources:
  - url: https://playriftbound.com/en-us/news/organizedplay/best-ofs-for-the-european-championship
    tier: official
  - url: https://support.carde.io/en/articles/13773699-submit-a-riftbound-deck-for-an-event
    tier: organizer
  - url: https://app.unpkg.com/@piltoverarchive/riftbound-deck-codes@1.0.0/files/README.md
    tier: community-db
  - url: https://piltoverarchive.com/news/piltover-archive-update-whats-new
    tier: community-db
  - url: https://alan-cha.github.io/silhouette-card-maker/plugins/riftbound
    tier: community-db
  - url: https://www.tcgstacked.com/riftbound/collection-tracker
    tier: community-db
  - url: https://riftcodex.com/docs/endpoints/cards
    tier: community-db
  - url: https://raw.githubusercontent.com/andreymarkosov/collection-matcher-riftbound/HEAD/src/core/formats/index.ts
    tier: community-db
  - url: https://github.com/joepboumans/Riftbound-Card-Scanner/issues/13
    tier: community-db
  - url: https://playriftbound.com/en-us/news/announcements/riftbounds-2026-drawings
    tier: official
---
# Collection Import Formats

## Summary
There's **no standard collection export format** for Riftbound yet. Most tools exchange **decklists**,
not collections. The formats worth supporting are: (1) a **plain text list**, `<qty> <card name>` per line,
optionally with section headers like Riot's own (`Legend:`, `Champion:`, `Main Deck:`, `Battlefields:`,
`Rune Pool:`, `Sideboard:`); (2) **Piltover Archive deck codes** (an open, Apache-2.0 base32/varint
format adapted from LoR deck codes, using card codes like `OGN-007a`); (3) **TTS** lines of
space-separated `SET-NUMBER-ART` tokens (the trailing number is an art number, 1 = base and above 1 = alternate art, not a copy count; fact 8); and (4) **CSV** with at least a card-name column (TCGplayer-style exports). Matching by
**name** covers everything. Matching by **set + collector number (+ variant)** is more precise for
collections. Riftcodex exposes `tcgplayer_id`, which helps map TCGplayer CSVs.

**Real collection exports (2026-12-10, facts 11 to 22):** three of RJ's own exports, probably from Piltover Archive,
RiftMana and riftbound.gg. All three have a header row, a printing-code column and a foil split or flag. **The
current import reads no card from any of them.** Read by code, 45 of 52 rows match a catalog printing; read by name
(with the Legend alias), all 52 find a card. Their exact column sets are in "Collection export columns".

## Formats
| Format | Used by | Shape | Identifies cards by | Notes |
|---|---|---|---|---|
| Riot decklist text | Riot event recaps; the Riftbound Play Network "Export → Copy/Download TXT" | Section labels Legend / Champion / Main Deck / Battlefields / Rune Pool / Sideboard, then `<qty> <name>` lines | exact card name (with subtitle, e.g. `Kennen, Storm of Shuriken`) | Layout seen directly on Riot's page. The Play Network export layout itself is **unconfirmed**. |
| Piltover Archive text | piltoverarchive.com | `<qty> <name>` lines, groups separated by blank lines, no headers | name | from the silhouette-card-maker docs |
| Piltover Archive deck code | piltoverarchive.com, npm `@piltoverarchive/riftbound-deck-codes` | base32 string. Header nibble = format/version (V2 from 2025-11-20 adds sideboard) | `SET-NNN[variant]` e.g. `OGN-007a`, with set IDs OGN = 0, OGS = 1, ARC = 2, SFD = 3 and variant IDs a/s/b | Only main deck + sideboard. Doesn't validate rules. The set table in v1.0.0 stopped at SFD; **v1.5.0 adds UNL 4, VEN 5, RAD 6** (see fact 7). |
| Pixelborn code | Pixelborn (online client) | base64-like string ending `==` | — | Pixelborn reportedly **shut down 2025-08-07**. Low priority. |
| TTS | Tabletop Simulator mods | space-separated `SET-NUMBER-ART` tokens, one token listed per physical copy | set + collector number (+ art) | e.g. `OGN-265-1 OGN-265-1` = two copies of the base art. The trailing number is an art number (1 = base, above 1 = alternate art), not a copy index (fact 8; see also variant IDs in fact 7). |
| CSV (collection) | TCGplayer app exports, TCG Stacked (also reads Moxfield, Deckbox, Dreamborn CSVs) | header row. "Card name" is the minimum column | name (+ set/number/printing if present) | Exact TCGplayer Riftbound column set **not verified** |

## Facts
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | Riot publishes decklists with labelled sections (Legend, Champion, Main Deck, Battlefields, Rune Pool, Sideboard) and `<qty> <name>` entries. (official) | Riot RC Europe article | 2026-11-23 |
| 2 | The Riftbound Play Network supports deck submission by pasting full text exported from "My Decks → Export" (Copy to Clipboard / Download TXT). (organizer) | https://support.carde.io/en/articles/13773699-submit-a-riftbound-deck-for-an-event | 2026-11-23 |
| 3 | Piltover Archive deck codes: VarInt arrays, base32-encoded, grouped by copy count. Card code = 3-char set + 3-digit number + optional variant letter. Apache-2.0, adapted from Riot's LoRDeckCodes. (community) | npm README | 2026-11-23 |
| 4 | Piltover Archive (2025-06-22 update) switched to LoR-style deck codes and added a Pixelborn export. (community) | https://piltoverarchive.com/news/piltover-archive-update-whats-new | 2026-11-23 |
| 5 | TCG Stacked's collection tracker imports CSV and auto-recognizes TCGplayer, Moxfield, Deckbox and Dreamborn exports. Other CSVs need a card-name column. (community) | https://www.tcgstacked.com/riftbound/collection-tracker | 2026-11-23 |
| 6 | Riftcodex lets you look up cards by `tcgplayer_id` (`/cards/tcgplayer/{id}`) and by Riftbound ID (`ogn-011`, partial match). (community) | https://riftcodex.com/docs/endpoints/cards | 2026-11-23 |
| 7 | **Piltover Archive set and variant tables (npm 1.5.0, 2026-09-19; H-022):** set IDs OGN 0, OGS 1, ARC 2 (Arcane Box Set), SFD 3, UNL 4, VEN 5, RAD 6. Variant IDs: none = base (0), `a` = alternate art A (1), `s` or `*` = signed (2), `b` = alternate art B (3). The code also accepts a special prefix, e.g. `VEN-SP1a`. Format versions: v2 sideboard (2025-11-20), v3 chosen champion (2026-01-10), v4 runes (2026-03-04), v5 sparse copy counts and `SP` cards (2026-07-15), v6 additional legends (2026-09-19). Example codes from the README: `OGN-007a`, `VEN-SP1a`. (community) | https://app.unpkg.com/@piltoverarchive/riftbound-deck-codes@1.5.0/files/README.md ; https://registry.npmjs.org/@piltoverarchive/riftbound-deck-codes | 2026-11-24 |
| 8 | **TTS suffix (H-022):** in `SET-NUMBER-N` the trailing number is an **art number, not a copy count**. In the silhouette-card-maker parser the pattern is `SET-<digits+optional letter>-<art number>`; art 1 = the base card, art above 1 is treated as alternate art (`ABC-012-2` becomes `ABC-012a`). One token is listed per physical copy (`OGN-245-1` three times = three copies), and the tool ignores names and sets quantity 1 per line. This is one community tool's reading; the Riftseer TTS mod page does not document its importer syntax. (community, code) | https://raw.githubusercontent.com/Alan-Cha/silhouette-card-maker/main/plugins/riftbound/deck_formats.py ; https://alan-cha.github.io/silhouette-card-maker/plugins/riftbound ; https://steamcommunity.com/sharedfiles/filedetails/?id=3732199052 | 2026-11-24 |
| 9 | **Riot decklist text, sample (RC Europe article, #1 list):** bold labels with a trailing colon (`Legend:`, `Champion:`, `Main Deck:`, `Battlefields:`, `Rune Pool:`, `Sideboard:`), then `<qty> <full card name>` lines with single line breaks and no blank lines between sections. Short example: `Legend:` / `1 Kennen, Heart of the Tempest`, `Champion:` / `1 Kennen, Storm of Shuriken`, `Battlefields:` / `1 Minefield`, `Rune Pool:` / `9 Chaos Rune`, `Sideboard:` / `2 Decree of Unity`. The labels are markdown bold in the web page, so a copy may arrive as `**Legend:**`; a parser should strip `*` and trailing `:`. (official) | https://playriftbound.com/en-us/news/organizedplay/best-ofs-for-the-european-championship | 2026-11-24 |
| 10 | **CSV and TXT export samples: not obtainable from public sources (H-022).** Tried: TCGplayer help pages (describe only the legacy-app collection export, no Riftbound columns), TCG Stacked's tracker page (only says it auto-detects TCGplayer, Moxfield, Deckbox, Dreamborn CSVs and needs a name column), Riftbound Play Network / carde.io support article (the URL returned 404 on 2026-11-24). Real sample files require exporting from the apps. Status stays `unverified`: the first Collection Import should accept a header row, a name column, and optional quantity, set, number and printing columns. | https://www.tcgstacked.com/riftbound/collection-tracker ; https://help.tcgplayer.com/hc/en-us/articles/17474327281303 | 2026-11-24 |

## Collection export columns
Source: RJ's sample exports (not committed; his own collection), read 2026-12-10. "Site" is from third-party code (fact 11).
All three: ASCII, no BOM, CRLF, comma delimiter, header on row 1, no trailing line break, one row per printing.

**A. `Master_Collection_2.csv` (Piltover Archive, probable).** Quotes only around names that contain a comma.
| Column | Meaning and values seen |
|---|---|
| `Variant Number` | printing code, `SET-NUM` plus `a`, `*` or `-Nexus` (`RAD-021a`, `RAD-172*`, `RAD-132-Nexus`, `KDA-005`); no `/total` |
| `Card Name` | `Champion, Title` with a comma, for units **and** Legends (`"Ahri, Nine-Tailed Fox"`) |
| `Set` / `Set Prefix` | set name (`KDA Couture Collection`) / set code (`KDA`) |
| `Rarity` | `Rare`, `Epic`, `Showcase` |
| `Variant Type` | `Standard`, `Alt Art`, `Overnumbered`, `Overnumbered Signed`, `Promo`, `Standard Foil` (the KDA rows) |
| `Variant Label` | empty, or the promo's name (`Nexus Night Promo`) |
| `Foil` | `true` on every row; the `false` spelling was not seen |
| `Quantity` | one count column |
| `Language` | `English` |
| `Condition`, `Grading Company`, `Grading Value`, `Grading Label`, `Notes` | all empty, so their values are unknown |

**B. `Master_Collection_1.csv` (RiftMana, probable).** No quoting.
| Column | Meaning and values seen |
|---|---|
| `Normal Qty`, `Foil Qty` | two counts; every sample row has Normal 0 |
| `Card Name` | no comma before the title (`Ahri Nine-Tailed Fox`) |
| `Card ID` | printing code with `a`, `*` or `-p` (`RAD-132-p`) |
| `Set` | set name; a promo row says `Riftbound Promotional Cards`, not the set it was reprinted from |
| `Color` | domains as `A / B`, empty for a Battlefield |
| `Rarity` | as in A |
| `Normal Price`, `Foil Price` | two decimals, no currency stated; `0.00` where there is no value |

**C. `Master_Collection.csv` (riftbound.gg, probable).** No quoting. `CardId,Normal,Foil,Name,Set`: the same code,
count, name and set forms as B, with the same rows in the same order.

## Facts, 2026-12-10 (samples, catalog and current import)
Catalog = `data/cards.json`, Riot data of 2026-12-07. Parser facts = `dev` at 62567aa, run on the three files.

| # | Fact | Source | As of |
|---|---|---|---|
| 11 | **Sites (`unverified`).** A public browser extension detects Piltover Archive by `variant number` + `quantity` (reads `Card Name`, `Foil`), RiftMana by `normal qty` + `foil qty` (`Card ID`, `Card Name`) and riftbound.gg by `cardid`, `normal`, `foil` (`Name`). These match A, B and C. No site's own page showing a header was read (riftmana.com answered 403; riftbound.gg's collection page showed no import or export text). (community) | https://raw.githubusercontent.com/andreymarkosov/collection-matcher-riftbound/HEAD/src/core/formats/index.ts ; https://github.com/joepboumans/Riftbound-Card-Scanner/issues/13 | 2026-12-10 |
| 12 | The same extension lists other collection headers: RiftCore (`Card ID`, `Card Name`, `Standard Qty`, `Foil Qty`, after a preamble line), OpenRift (`Card ID`, `Card Name`, `Art Variant`, `Finish`, `Quantity`), CardNexus (`riotId`, `name`, `totalQtyOwned`, `finish`). No sample of these was seen. (community) | formats/index.ts (fact 11) | 2026-12-10 |
| 13 | Code dialects the extension accepts include `OGN-066a/298`, signed `OGN-301*`, `SFD-227-STAR` or `OGN-299S`, promos `UNL-107-P`, `OGN-001-Nexus`, `OGN-263-Worlds`, foil suffix `-Foil`, and `R01` / `T03` / `SP3` numbers. (community, code) | https://raw.githubusercontent.com/andreymarkosov/collection-matcher-riftbound/HEAD/src/core/cardId.ts | 2026-12-10 |
| 14 | The three samples describe one collection: 52 rows each, same printings and counts once `-Nexus` and `-p` are treated as the same promo. Every copy is foil. | RJ's three sample exports | 2026-12-10 |
| 15 | **Catalog by code:** 45 of 52 rows match one printing exactly (`SET-NUM` against `SET-NUM/total`, `a` included). The 7 that don't: 5 `KDA-*`, `RAD-132-p` / `RAD-132-Nexus`, and `RAD-172*`. | samples vs `data/cards.json` | 2026-12-10 |
| 16 | **No `KDA` set** in the catalog or in Riot's content payload of 2026-12-07 (sets OGN, OGS, RAD, SFD, UNL, VEN). All 5 KDA names exist as ordinary cards in other sets (4 Legends, `Packed Amphitheater` at `RAD-164/167`), so the card resolves by name and the KDA printing is lost. The K/DA Couture Collection is a Riot product of 4 Legends and 1 Battlefield, sold by drawing (registration 2026-10-27 to 30). (official for the product; the `KDA` code is the sites') | samples; raw payload; https://playriftbound.com/en-us/news/announcements/riftbounds-2026-drawings (2026-10-22) | 2026-12-10 |
| 17 | **No promo printings** in the catalog or payload. `RAD-132/167` exists; the promo does not. | `data/cards.json`; raw payload | 2026-12-10 |
| 18 | **No signed `RAD` printing** in the catalog: `RAD-172/167` (overnumbered) exists, `RAD-172*` does not, although OGN, SFD, UNL and VEN have `*` printings. | `data/cards.json` | 2026-12-10 |
| 19 | **Legend names** in all three files are champion + title; the catalog name is the title alone (`Nine-Tailed Fox`). Name lookup resolves them through the CARD-039 Legend alias (nameKey ignores the comma), so both name forms work. | samples; `web/src/app/core/cards/name-key.ts` | 2026-12-10 |
| 20 | **Current import, uploads as they are:** all three header rows are dropped (IMP-041), then no card is read. A: 52 × `MISSING_QUANTITY` (the row starts with a code). C: 52 × `MISSING_QUANTITY` (same). B: 52 × `ZERO_QUANTITY`, "Quantity is 0, so this line is skipped" (`Normal Qty` is read as the quantity and `Foil Qty` as part of the name). A B row with a non-zero `Normal Qty` is read with that count and the rest of the row as the name, and is left out as an unknown card. | `parse-card-list.ts` run on the files | 2026-12-10 |
| 21 | **Rewritten as `<qty> <name>` lines, all 52 resolve** (90 of 90 copies, nothing to pick). Rewritten as `<qty> <name> <code>`: (a) the 13 Legend rows each warn "isn't a card name, so the code was used", because the code-and-name check (IMP-068) compares exact names and not the Legend alias; (b) the KDA rows resolve by name with "isn't in the card data"; (c) `RAD-132-p` is not read as a code, so the whole text becomes a name and waits for a pick; (d) `RAD-172*` falls back to the base printing with a note. | same parser and `collection-commit.ts` | 2026-12-10 |
| 22 | **The app stores no foil, language, condition, grading, notes or price.** Collection entries are a `cardKey`, a quantity and per-printing counts, so normal and foil must be added together. | `collection-commit.ts`; [[Collection Import]] IMP-048 | 2026-12-10 |

## What the app would need
1. Recognise these exports by header and read columns by name, not position (IMP-046; changes the positional rule RJ set on 2026-11-23, H-043).
2. Sum split counts (`Normal` + `Foil`, `Normal Qty` + `Foil Qty`) per row; read A's single `Quantity`; ignore price, color, rarity, condition and grading columns.
3. Take the printing from the code column first; use the name only when the code finds nothing.
4. Accept promo suffixes (`-p`, `-Nexus`, and others in fact 13) and decide which printing they count as.
5. Decide what happens to printings Riot's data lacks (KDA, promos, signed Radiance): count on the card with no printing, or on the base printing.
6. Don't warn on a Legend written as champion + title beside its code.

## Conflicts / uncertainties
- Names are ambiguous across printings (base vs. alt-art vs. Showcase vs. signature). For *collection* import, ask for or keep set + number when available. For *matching*, collapse printings by name (the copy limit is per name: [[Deck Construction Rules]]).
- The full export layouts of the Play Network, TCGplayer and other trackers weren't confirmed. Three collection exports are now known from samples (facts 11 to 22); the TXT layouts and TCGplayer's CSV are still unconfirmed.
- Unknown from the samples: how a `false` foil, a non-zero normal count, other languages, conditions or grades are written, and whether a name holding a quote or comma is quoted in B and C.
- Possible apps to check: Riftbound Companion (iOS), Rift TCG Scanner, DeckTradr. Their exports haven't been reviewed.

## Impacts
_Which specs this affects:_ [[Collection Import]] · [[Card Data Model]] (name normalization, set/number/variant keys, external IDs such as TCGplayer)
