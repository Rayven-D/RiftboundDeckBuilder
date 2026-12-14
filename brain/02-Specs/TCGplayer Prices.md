---
tags: [spec, prices]
id: SPEC-021
version: 0.1
status: draft
updated: 2026-12-14
depends_on: [SPEC-001, SPEC-003, SPEC-005, SPEC-007, SPEC-010, SPEC-015, SPEC-016, SPEC-020]
pins: "SPEC-001 0.8.0, SPEC-003 0.34, SPEC-005 0.48, SPEC-007 0.45, SPEC-010 0.39, SPEC-015 0.9, SPEC-016 0.3.0, SPEC-020 0.3.0"
research: ["[[TCGplayer Card Prices 2026-12-14]] (as_of 2026-12-14; facts 1.4, 1.6, 3.2, 3.3, 3.6, 4.1, 7.1 to 7.9)"]
decisions: ["[[ADR-0016 TCGplayer Prices via TCGCSV]] (accepted, RJ 2026-12-14)", "[[ADR-0013 Card Data Snapshot]]", "[[ADR-0012 Cloud Functions and Friends]]"]
board: H-1510, H-1511, H-1512, H-1513, H-1514
as_of: 2026-12-14
---
# SPEC-021: TCGplayer Prices

## Summary
> Read this first. Full detail below only if needed.

- **What:** each printing gets one TCGplayer **market price** (USD), pulled **once a week** from TCGCSV by a scheduled Cloud Function, stored in one public Firestore document `prices/tcgplayer`, and shown **only as a chip**. A single card's chip is the **only link to TCGplayer**. Totals (deck, Collection places, Wishlist) are plain chips; the deck chip cycles Deck total, Collected total, Missing total. Riot stays the only source of card data.
- **RJ's words** (verbatim, chat 2026-12-14, numbered as in [[ADR-0016 TCGplayer Prices via TCGCSV]] Summary, W1 to W15) give: TCGCSV as the source (W1); weekly sync (W2); Normal market price, else Foil, never low, mid or high (W3, W4); no match shows "No Price Info", no link, counts as 0.00 (W3); the price is the only link to TCGplayer (W3, W6); a per-user on/off switch in account settings, default on (W5); chips only, in every card info dialog, Wishlist card details, the scan pop-up and scan list, and on Deck detail (W6, W7); the deck chip's three totals, its cycle and that it is not saved (W8, W9); "print specific" deck totals (W9); totals on every Collection place, In decks included, and a Wishlist grand total (W10 to W12); every copy counts (W11); signed-out visitors see prices, no affiliate links, no request to TCGplayer, a foil-marked copy uses the Foil price (W13); FOIL and PROMO shown as printing chips, foil copies their own tiles in Collection only (W13 to W15).
- **Everything else is *default, proposed*** and listed in the Open questions: the Monday 21:00 UTC schedule and the fetch details; the linking rules and the name check; the foil fallback to Normal; a matched product with no market price; the stored shape (both Normal and Foil kept, needed for foil-marked copies); the link URL, new tab and accessible names; the chip texts beyond RJ's ("$1.80", "Total: $4.40", "Wishlist total: …", "Missing total" in sentence case); where each chip sits; the no-price count on totals; the totals' formulas beyond RJ's words; the setting's place, label and storage; the attribution line and notice; the site-wide `enabled` flag; reading at most once a day; the 8-day freshness.
- **One gap for RJ (Open question 1):** foil and promo marks are stored per card, not per place ([[Physical Copies and Folders]] COPY-108). So Master collection can price a foil-marked copy at the Foil price and split it into its own tile, but Card Inbox, folders and In decks cannot tell which of their copies is the foil one. Default: those places price every copy without marks and show one tile per printing; Master's total can then be higher than the sum of the places.
- **Research:** [[TCGplayer Card Prices 2026-12-14]] (as of 2026-12-14). The terms risk (fact 1.4 (c)) is accepted by RJ in the ADR; the exit is the site-wide switch (PRICE-100).
- **Builders:** H-1512 (sync function), H-1513 (chips and totals), H-1514 (FOIL / PROMO chips and mark tiles); design brief H-1511 (ui-engineer) before H-1513 and H-1514.

## Purpose
Show players what a printing costs on TCGplayer, where they look at a card, a deck, a place in their collection or their wishlist, without adding any other card data source. This spec owns the price data, its sync and linking, which price a copy gets, the chip and every place it appears, the totals, the user and site switches and the attribution. The host specs ([[My Collection]], [[Your Decks Ownership View]], [[Wishlist]], [[Camera Card Scan]], [[Accounts and Sync]], [[Physical Copies and Folders]]) point here and add only their placement notes.

## Definitions
- **TCGCSV**: tcgcsv.com, a mirror of TCGplayer's API, updated daily at about 20:00 UTC (research 4.1, as of 2026-12-14).
- **Category 89**: Riftbound on TCGplayer, 16 groups on 2026-12-14 (research 3.1, 3.2).
- **Product**: a TCGplayer product (`productId`). Each printing is its own product (research 3.3).
- **Normal price / Foil price**: the `marketPrice` of a product's `Normal` / `Foil` sub-type row (research 3.6, 7.2). USD (research 7.2).
- **Printing price** `price(p)`: PRICE-030.
- **Copy price**: PRICE-031.
- **No price**: a printing with no linked product (PRICE-040) or with no market price on either sub-type (PRICE-041). It counts **0.00**.
- **Price chip**: the one visual form of a price (PRICE-050). **Link chip**: a single card's chip, a link. **Total chip**: a plain chip with a sum. **Deck chip**: Deck detail's cycling total chip, a button.
- **Prices shown**: the site switch is on, a valid price document is loaded, and the user's switch is on or the visitor is signed out (PRICE-080 to PRICE-101).
- **Marks**: the foil and promo marks of [[Collection Import]] IMP-083.
- **W1 … W15**: RJ's verbatim words, numbered as in [[ADR-0016 TCGplayer Prices via TCGCSV]] Summary.

## Requirements
Source key: *RJ Wn* = RJ's words, chat, 2026-12-14, verbatim in [[ADR-0016 TCGplayer Prices via TCGCSV]] Summary item n. ***default, proposed*** = not RJ's words (including the ADR's own defaults); listed in Open questions. *Research n* = [[TCGplayer Card Prices 2026-12-14]] fact n, as of 2026-12-14.

### A. Scope
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-001 | MUST | **Source.** Prices come from TCGCSV's mirror of TCGplayer category 89 and from nothing else. | *RJ W1* ("Let's plan to use the tcgcsv."); category 89: research 3.1 |
| PRICE-002 | MUST | **Only prices and product ids.** From TCGCSV the app takes, per printing, only the TCGplayer `productId` and the Normal and Foil `marketPrice`. Card names, text, rarity, types and images still come only from Riot ([[Card Data Model]] CARD-050, CARD-051); TCGplayer images, names and extended data are never shown or stored. No other price source is mixed in. | *default, proposed* (ADR decisions 1, 9) |

### B. Weekly sync (a scheduled Cloud Function)
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-010 | MUST | **Once a week.** A scheduled Cloud Function runs once a week, **Mondays at 21:00 UTC**, about an hour after TCGCSV's daily build. Moving to daily later is a schedule change only (TCGCSV allows at most daily, research 7.3). | *RJ W2* ("Only sync once a week for now."); the day and hour *default, proposed* |
| PRICE-011 | MUST | **Check before fetching.** The run first reads `https://tcgcsv.com/last-updated.txt` (one timestamp, research 7.1). If that time is not newer than the `buildAt` of the stored document (PRICE-110), the run stops with nothing written and logs `skipped: not newer`. | *default, proposed*; TCGCSV's rule, research 7.3 |
| PRICE-012 | MUST | **What it fetches and how.** `GET /tcgplayer/89/groups`, then for each group `/tcgplayer/89/{groupId}/products` and `/tcgplayer/89/{groupId}/prices` (research 7.1): about 33 requests (research 7.3). Requests are sequential, **at least 150 ms apart**, with the User-Agent `RiftBuilder/<app version>`. No price archives are fetched. TCGCSV is never called from the browser (its CORS blocks it, research 4.1, 7.3). | *default, proposed* (ADR decision 2; TCGCSV's rules, research 7.3) |
| PRICE-013 | MUST | **All or nothing.** If any request fails, returns a non-JSON body, or category 89 returns no groups, the run writes nothing, keeps the existing document as it is, and logs the failure with the request that failed. The next weekly run tries again. One run writes the document at most once, with `set()` of the whole document (no field-path updates). | *default, proposed* |
| PRICE-014 | MUST | **Run log.** Each run logs (Cloud Logging, not the document): the TCGCSV build time, groups fetched, products read, singles read, printings linked by number and name, linked with a name mismatch (with their printing ids), no match (with their printing ids), TCGplayer singles with no printing of ours, and the request count. The same counts are stored in `stats` (PRICE-110). | *default, proposed* (ADR decision 3 (c), (e)) |

### C. Linking a printing to a product
Run on every sync against the card snapshot the app currently serves ([[ADR-0013 Card Data Snapshot]]; how the function reads it is the builder's choice).

| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-020 | MUST | **By set and number.** A printing links to a product when the product's group `abbreviation` equals the printing's set code and the product's extended-data `Number` equals the printing's `collectorNumber` ([[Card Data Model]] CARD-010: the part of the id after `SET-`, e.g. `027a/298`, `300*/298`), and **exactly one** product in that group has that `Number`. Group abbreviations equal our set codes for all 6 main sets (research 3.2), and the forms of `Number` match ours (research 3.3). Products with no `Number` (sealed products) are never candidates. | *default, proposed* (ADR decision 3 (a)); research 3.3, 3.4 |
| PRICE-021 | MUST | **Name check.** For a linked product, the product name with **all trailing parenthesised groups removed** (`Darius, Trifarian (Alternate Art)` → `Darius, Trifarian`; `… (Metal) (Prize Wall)` → `…`) must equal the printing's card `name`, `friendlyName` or `riotName` ([[Card Data Model]] CARD-019), after both sides are lower-cased and reduced to letters and digits only. | *default, proposed* (ADR decision 3 (b)); suffix forms: research 7.6 |
| PRICE-022 | MUST | **A name mismatch keeps the link.** A number match whose name check fails is **kept** (the printing is priced and linked) and is listed in the run log and in `stats.nameMismatch`. On the 2026-12-14 pull these are the 3 OGN Recruit tokens `271` to `273`, which TCGplayer names "Recruit (271) // Buff" (research 7.5). | *default, proposed* (ADR decision 3 (c)) |
| PRICE-023 | MUST | **No match.** A printing with no product of that set and number, or whose number appears only in a two-sided pair product (`Number` containing ` // `, such as `T01 // T02`), or matches more than one product, is **no match** (PRICE-040). On the 2026-12-14 pull that is 16 tokens: SFD-T01, SFD-T03, UNL-T01 to UNL-T08, VEN-T01 to VEN-T06 (research 7.5). | *default, proposed* (ADR decision 3 (d)) |
| PRICE-024 | MUST | **Products we don't have are ignored.** TCGplayer singles with no printing of ours (promo groups PR, OPP, JDG, rune promos, bundles, RAD signatures not in Riot's data: 395 on 2026-12-14, research 7.8) are not stored and are counted in `stats.unlinkedProducts`. Promo groups are never matched by name (research 3.5). | *default, proposed* (ADR decision 3 (e)) |
| PRICE-025 | MUST | **One product per printing, one printing per product.** If two printings would link to the same product, neither links (both no match) and the run log names them. None did on 2026-12-14 (research 7.5). | *default, proposed* |

### D. Which price
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-030 | MUST | **Printing price.** `price(p)` = the linked product's **Normal `marketPrice`** when it is present, else its **Foil `marketPrice`**. Low, mid, high and direct-low prices are never used or stored. Alt-art, overnumbered and special printings have Foil prices only (research 7.7), so they get the Foil price. | *RJ W4* ("Each copy, if there is a normal price, use that normal price. Always use the current market price, not low or high or med."); *RJ W3* ("Alt arts, overneumber and SIG are all only foiled anyway") |
| PRICE-031 | MUST | **Copy price.** A copy **marked foil** (IMP-083; foil only, or foil and promo) uses the **Foil `marketPrice`**; if the product has no Foil price it falls back to the Normal price. Every other copy uses `price(p)`. The promo mark does not change the price (TCGplayer's promo products sit in promo groups we don't link, research 3.5, 7.8). | *RJ W13* ("if the card was specifically marked as foiled, use the foiled price."); the fallback and the promo rule *default, proposed* (ADR decisions 4, 8a) |
| PRICE-032 | MUST | **Copies with no printing.** Copies counted on a card with no printing (copy key `u`, [[My Collection]] COLL-002) are priced at the card's `defaultPrintingId` (CARD-016), with PRICE-031 for their marks. | *default, proposed* |
| PRICE-033 | MUST | **Which printing a host prices.** A single-card chip prices the printing the host shows. A deck's missing cards, the Wishlist and the scan use **no marks** (decks ignore marks, [[Deck Import]] DECK-015 and DECK-096; the Wishlist and the scan list have none). | *default, proposed* (ADR decision 8) |

### E. No match and no price
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-040 | MUST | **No match.** A printing with no linked product shows **"No Price Info"** in its chip, has **no TCGplayer link** (the chip is plain text, not a link), and counts **0.00** in every total. | *RJ W3* ("Any cards with no matches just won't show the price and have (0.00) as the default price" and "Cards with no matches won't have a link, but have "No Price Info" in replacement") |
| PRICE-041 | MUST | **Linked, but no market price.** A linked product with no `marketPrice` on either sub-type shows "No Price Info" and counts 0.00 like PRICE-040, but **keeps its link** (the chip is a link chip). None of the 1,399 linked printings lacked one on 2026-12-14 (research 7.7). | *default, proposed* (ADR decision 5) |
| PRICE-042 | MUST | **A printing not in the document** (the card snapshot is newer than the last sync) is no match until the next sync. | *default, proposed* |

### F. The chip
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-050 | MUST | **Chips only.** A price or total appears **only as a chip**, never as plain text in a line, a column or a tile. The look (size, colours, icon, both themes) is the ui-engineer brief's (H-1511); it is a different component from the meta chip of [[Your Decks Ownership View]] OWN-170, which stays "not for prices". | *RJ W6* ("The cost will be displayed only as a tag/chip style throughout the whole app."); the brief and OWN-170 note *default, proposed* |
| PRICE-051 | MUST | **Text.** A single-card chip reads the copy price in US dollars, `$` then the amount with two decimals and a thousands comma (`$0.08`, `$1.80`, `$1,234.50`), or **"No Price Info"**. A total chip reads its label, a colon and the amount (PRICE-062, PRICE-064, PRICE-066). Amounts are kept in whole cents: each stored price is rounded to cents once, and totals add cents (no floating-point drift). | "No Price Info": *RJ W3*; the format and cents *default, proposed* |
| PRICE-052 | MUST | **The only TCGplayer link.** A single card's chip is a link to `https://www.tcgplayer.com/product/<productId>` (opens the product page, research 7.9), opening in a **new tab** (`target="_blank"`, `rel="noopener noreferrer"`), with **no affiliate code** or tracking parameter. No other "Buy", "View on TCGplayer" or shop link exists anywhere in the app. | *RJ W3* ("The user can click the price and go directly to tcgplayer. That will be the only way to link to tcgplayer."); *RJ W6* ("Clicking that tag/chip for single cards will take you to the TCGPlayer page."); *RJ W13* ("2no": no affiliate links); the URL form, new tab and `rel` *default, proposed* |
| PRICE-053 | MUST | **Accessible name of a link chip:** "`<display name>`, `<printing label>`: `<price>` on TCGplayer, opens in a new tab" (e.g. "Darius, Trifarian, OGN-… Alt art: $1.80 on TCGplayer, opens in a new tab"); for PRICE-041 "`<display name>`, `<printing label>`: no price info on TCGplayer, opens in a new tab". A PRICE-040 chip is text, read as "No price info". | *default, proposed* (ADR decision 6) |
| PRICE-054 | MUST | **Totals are not links.** Place and Wishlist total chips are plain (not focusable, no link). The deck chip is a **button** (PRICE-062) and links nowhere. | *RJ W6* ("The deck total doesn't link anywhere"); place and Wishlist chips plain *default, proposed* |
| PRICE-055 | MUST | **Accessibility.** Chip text has at least 4.5:1 contrast in both themes; the link chip and the deck chip have a visible focus ring and a target of at least 44 x 44 px on a touch pointer (the hit area may extend past the drawn chip); forced-colours mode shows a border. A price is never conveyed by colour alone. | *default, proposed* (WCAG 2.1 AA) |

### G. Where prices appear
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-060 | MUST | **Every card info dialog.** A link chip for the printing shown, in the dialog's printing heading block (exact spot: brief H-1511), in: the Collection card dialog and phone sheet ([[My Collection]] COLL-103); own Deck detail's desktop Card tab, card dialog and phone sheet ([[Your Decks Ownership View]] OWN-112); the deck editor's card details where it has them ([[Deck Import]]); the Wishlist card details sidebar, dialog and sheet ([[Wishlist]] WISH-033); a friend's Collection, deck and Wishlist card details ([[Friends and Visibility]] FRND-071). A dialog stepped with Previous / Next shows the new card's chip. A Collection mark tile's dialog shows that tile's copy price (PRICE-031; a foil tile shows the Foil price). | *RJ W6* ("This will be displayed in card info dialog across the app as a tag/chip style."); *RJ W7* ("Wishlist card details will show prices still"); the host list, the spot and the friend and editor hosts *default, proposed* (ADR decision 8) |
| PRICE-061 | MUST | **Scan cards.** A link chip for the scanned printing in the card view shown at the bottom after a successful read ([[Camera Card Scan]] SCAN-040) and on every row of the scan list (SCAN-060), the same chip as PRICE-050. A scanned copy has no marks, so it is `price(p)`. | *RJ W6* ("When a user is scanning, it also shows the price in the pop-up at the bottom when a scan is successful and in the full list of all the scans. Show it as the same tag/chip."); no marks *default, proposed* |
| PRICE-062 | MUST | **Deck detail: the deck chip.** Own Deck detail only ([[Your Decks Ownership View]] OWN-172), in the header's ownership row. (a) It opens on **"Deck total: $12.34"**. (b) A press cycles to **"Collected total: $1.20"**, then **"Missing total: $11.14"**, then back to the deck total. (c) The state is **not saved**: a reload, opening another deck or coming back to the page starts on the deck total. (d) It is a `button` whose accessible name says what a press does: "Deck total: $12.34. Show collected total", "Collected total: $1.20. Show missing total", "Missing total: $11.14. Show deck total"; focus stays on it after a press and the new text is announced in a polite status. (e) Nowhere else (Decks list tiles, the editor, a friend's deck) shows a deck total. | *RJ W8* ("For the deck, its default will say "deck today: $12.34" then the user can click to cycle between that, "Collected total: $1.20" and "Missing Total: $11.14" and it'll cycle thru that. It doesn't save the state of it and on refresh always goes back to deck total. This will only be displayed in the deck details screen"); *RJ W9* ("Deck total" as the label, "And yes"; a screen-reader label saying what a click does, "Yes"); the exact accessible names, "Missing total" in sentence case, the place in the header and that a friend's deck has none *default, proposed* |
| PRICE-063 | MUST | **Deck totals, print specific.** Over the deck's counted zones (Legend, Chosen Champion, Main Deck, Battlefields, Runes, Sideboard; [[Physical Copies and Folders]] COPY-005), for each card k: **Collected** = the copies the deck holds and counts, `held(D, k)` (non-excluded copies placed in the deck, at most `need(D, k)`; any surplus is not counted), each at its own copy key's `price(p)` (PRICE-032 for `u`; no marks, PRICE-033). **Missing** = `missing(D, k)` copies at the price of the card's `defaultPrintingId` (decks store no printing, DECK-096). An unknown card (OWN-061) is missing at 0.00. **Deck total = Collected + Missing.** No-price cards add 0.00. When ownership cannot be computed (OWN-062) the chip shows only the deck total with every copy at the default printing, is plain (not a button) and does not cycle. | *RJ W6* ("That deck cost is the total cost of all the cards needed for it."); *RJ W9* ("Yes it'll be print specific", "Yes": held printing for collected copies, the deck's printing for missing cards, no-price cards add 0.00); *RJ W11*; the zone list, the excluded-copy and surplus rules, "default printing" for missing (decks name no printing) and the no-ownership case *default, proposed* |
| PRICE-064 | MUST | **Collection place totals.** Every place in the Collection location rail ([[My Collection]] COLL-112, [[Physical Copies and Folders]] COPY-075) has a total chip: **Master collection**, **Card Inbox**, **In decks** and **each folder**. Single decks get none here. (a) **Desktop (64rem and wider):** a chip on every rail item, reading the amount ("$4.40"), accessible as part of the item's name ("Master collection, 12 copies, total $4.40"). (b) **Below 64rem:** a chip "Total: $4.40" in the selected place's header ([[My Collection]] COLL-113), for Master collection too. (c) The chip ignores the search and filters (it is the place's total). | *RJ W10* ("On mobile, it'll show as a chip when the users selects that folder about the total price of all cards in that folder. On desktop, it'll just show as a chip on the left folder selection."); *RJ W11* ("Every folder in collections, even card inbox, master, and in decks, will show the totals"); *RJ W12* ("In collections there is a default folder called "in decks" that is what I was referring to"); the texts, tablets with phones, ignoring filters *default, proposed* |
| PRICE-065 | MUST | **Place totals, computed.** A place's total = Σ over every copy in it of its copy price. **Master collection** prices each copy with its marks (PRICE-031: foil-marked copies at the Foil price). **Card Inbox, folders and In decks** cannot tell which of their copies carries a mark (marks are per card, not per place: COPY-108, IMP-083 (h)), so they price every copy at `price(p)` (Open question 1). **In decks** = every copy placed in any deck, excluded copies included; it equals the sum of every deck's Collected total when no deck holds an excluded copy or a surplus. Excluded-from-decks tags do not change any place total. | *RJ W11* ("Yes every copy counts as its own for every total amount."); the per-place mark rule, In decks' content and the tag rule *default, proposed* |
| PRICE-066 | MUST | **Wishlist grand total.** One plain chip "Wishlist total: $23.08" in the Wishlist page's title row ([[Wishlist]] WISH-004 (a)), shown when the list has at least one entry. It sums **every entry**, whatever the search and filters: `want` × `price(printingId)` (an Any entry uses its `printingId`, the card's default printing, WISH-011). | *RJ W10* ("Wishlist will also have a grand total cost displayed there too"); *RJ W11*; the label, place and "every entry" *default, proposed* |
| PRICE-067 | MUST NOT | **Nowhere else.** No price or total on tiles, list rows, the Decks list, the deck editor's results, the Add cards results, the trade pickers, Trades, Tournaments, Home, a friend's place rail, notices or exports. | *default, proposed* (ADR decision 8) |

### H. Totals: every copy counts
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-070 | MUST | **Each copy on its own.** Every total adds one copy price per copy: ×3 of a card is 3 × its copy price, each copy at its own printing's price (and, in Master collection, its marks). | *RJ W11* ("x3 a card will *3 the market price for it in calculations") |
| PRICE-071 | MUST | **Copies with no price.** A total that includes at least one 0.00 copy (PRICE-040, PRICE-041, unknown cards) keeps its visible text and adds ", `<n>` copies with no price info" to its accessible name and to a tooltip ("2 copies with no price info"; "1 copy …"). | *default, proposed* (ADR decision 5) |
| PRICE-072 | MUST | **Live.** Totals recompute when the collection, a place, a deck, the wishlist or the price document changes; the deck chip keeps its current step when its amount changes. | *default, proposed* |

### I. The user's switch and signed-out visitors
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-080 | MUST | **A per-user switch, on by default.** The Account Information dialog ([[Accounts and Sync]] SYNC-152, SYNC-187) has a switch **"Show TCGplayer prices"**, on by default. It is saved in the account (`users/{uid}.showPrices`, absent = on) and synced, so it follows the user to every device. | *RJ W5* ("Have the price on)off switch in the account settings for the user. Default is on"); the label, the dialog and the storage *default, proposed* |
| PRICE-081 | MUST | **Off means nothing.** With the switch off the app shows no price chip, no "No Price Info", no TCGplayer link, no total chip, no deck chip and no attribution line, anywhere, and does not read the price document. Turning it on shows them without a reload. | *default, proposed* (ADR decision 7) |
| PRICE-082 | MUST | **Signed-out visitors see prices**, as if the switch were on, wherever a public page shows a card info dialog. | *RJ W13* ("1 yes") |

### J. Attribution
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-090 | MUST | **On every page that shows a price.** At the foot of the page's content (above the footer; on the scan screen at the foot of the list), the line **"Prices from TCGplayer, updated `<date>`"** (`<date>` = the document's `buildAt` in the app's long date form, e.g. "Dec 14, 2026") and the notice **"This product uses TCGplayer data but is not endorsed or certified by TCGplayer."** Home's footer, beside Riot's paragraphs, also carries the notice. Neither shows when prices are not shown. | *default, proposed* (ADR decision 9; the notice text is TCGplayer's for approved API users, research 1.6) |

### K. Site-wide off switch and a missing document
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-100 | MUST | **Site-wide off.** When the document's `enabled` is `false`, every user and visitor sees what PRICE-081 describes (no chips, links, totals or attribution). The user switch stays in the dialog and keeps its value. It is set by hand in the console; the function never changes it (a run keeps the stored value). | *default, proposed* (ADR decision 11) |
| PRICE-101 | MUST | **Works with no price document.** A missing, unreadable or malformed document (wrong `schemaVersion`, missing `p`) is treated as PRICE-100: no chips, no error notice, nothing else changes. | *default, proposed* (ADR decision 11) |

### L. Store and read
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-110 | MUST | **One document, `prices/tcgplayer`,** with the shape of the Data contract: per printing the `productId` and the Normal and Foil market prices it has (both are kept because foil-marked copies need the Foil price, PRICE-031), plus `buildAt`, `syncedAt`, `enabled` and `stats`. About 1,400 entries (research 7.5), far under Firestore's 1 MiB limit. No history. | *default, proposed* (ADR decision 10; ADR decision 4 stored one price, widened here for PRICE-031) |
| PRICE-111 | MUST | **Rules.** Anyone may read `prices/tcgplayer`, signed in or not; no client may create, update or delete it; only the function (Admin SDK) writes it. | *default, proposed* (ADR decision 10) |
| PRICE-112 | MUST | **Read at most once a day, only when needed.** The app reads the document only when prices are shown and a page is about to show a price chip, at most once per 24 hours per browser, and caches it in the browser like the card snapshot. The cache is public data and is not cleared by sign-out. A signed-out visitor who opens no card details causes no read ([[Accounts and Sync]] SYNC-125's one exception). | *default, proposed* (ADR decision 10) |
| PRICE-113 | MUST | **Freshness.** Prices can be up to about 8 days old (weekly sync plus TCGCSV's daily lag); the attribution line's date says how old. There is no stale cut-off. | *default, proposed* (ADR decision 12) |

### M. FOIL and PROMO (owned by [[My Collection]] and [[Collection Import]])
| ID | Level | Requirement | Source |
|---|---|---|---|
| PRICE-120 | MUST | **Marks shown in Collection only.** FOIL and PROMO are values of the one printing chip of COLL-135 (precedence SIG > ULT > SP > AA > ON > PROMO > FOIL), and foil- and promo-marked copies form their own tiles in Collection (COLL-137, COLL-138), priced by PRICE-031. IMP-083 (j) is reversed for display in Collection only. Decks, Deck detail, the editor, Wishlist and Trades keep one entry per printing and ignore marks. | *RJ W13* ("Also include a FOIL tag like SIG/ON/AA tags are for cards that are FOIL. Treat them as separate cards in the collection only"); *RJ W14* ("Foil will be the printing tag, similar to overnumber/alt art and others"); *RJ W15* ("Foil and promo marks will be shown with FOIL and PROMO"); the precedence and the rest *default, proposed* |

## Data contract
```ts
// Firestore: prices/tcgplayer (PRICE-110). Written whole by the function with set(); read by anyone.
interface TcgPriceDoc {
  schemaVersion: 1;
  enabled: boolean;                 // PRICE-100 site-wide switch; kept as stored by every run
  source: 'tcgcsv';
  categoryId: 89;
  currency: 'USD';
  buildAt: IsoDateTime;             // TCGCSV last-updated.txt of the build read (PRICE-011, PRICE-090)
  syncedAt: IsoDateTime;            // when the function wrote this document
  p: Record<PrintingId, TcgPrice>;  // linked printings only; key = SPEC-001 printingId, e.g. "OGN-027a/298"
  stats: {
    linked: number;                 // number + name match
    nameMismatch: PrintingId[];     // PRICE-022, kept and linked
    noMatch: PrintingId[];          // PRICE-023, PRICE-025
    unlinkedProducts: number;       // PRICE-024
    requests: number;
  };
}
interface TcgPrice {
  id: number;                       // TCGplayer productId (link: https://www.tcgplayer.com/product/<id>)
  n?: number;                       // Normal marketPrice, USD, 2 decimals; absent when none
  f?: number;                       // Foil marketPrice, USD, 2 decimals; absent when none
}

// Browser side (pure functions; names are illustrative)
type Cents = number;                // integer
declare function printingPrice(doc: TcgPriceDoc, p: PrintingId): Cents | null;            // PRICE-030; null = no price
declare function copyPrice(doc: TcgPriceDoc, p: PrintingId, foil: boolean): Cents | null; // PRICE-031
declare function deckTotals(/* deck, places, catalog, doc */): { deck: Cents; collected: Cents; missing: Cents; noPriceCopies: number } | { deck: Cents; noPriceCopies: number; ownershipUnavailable: true }; // PRICE-063
declare function placeTotal(/* place, collection, places, doc */): { total: Cents; noPriceCopies: number };  // PRICE-065
declare function wishlistTotal(/* entries, doc */): { total: Cents; noPriceCopies: number };              // PRICE-066
// Account document (SPEC-010 SYNC-187): users/{uid}.showPrices?: boolean   // absent = true
```

## Acceptance criteria
Fixture prices below are **test data**, not live TCGplayer prices. Fixture document `buildAt` `2026-12-14T20:06:31+0000`. Printings: Ion Arc `OGN-012` (default; `n` 0.40, `f` 1.10), Ion Arc `OGN-012a` (`f` 2.50 only), Lightning Rush `OGN-030` (default; `n` 5.57), Darius `OGN-099a` (productId 652799, `f` 1.80), token `UNL-T01` (not in `p`).

**Sync and linking (H-1512; tests on fixture JSON, no live calls)**
1. **Skip when not newer (PRICE-011).** **Given** a stored document with `buildAt` `2026-12-14T20:06:31+0000` and a fixture `last-updated.txt` with the same time **When** the function runs **Then** it makes exactly 1 request, writes nothing and logs `skipped: not newer`. **Given** the file says `2026-12-21T20:05:10+0000` **Then** it fetches groups, then products and prices per group, in sequence, at least 150 ms apart, each with User-Agent `RiftBuilder/<version>`, and writes the document once.
2. **All or nothing (PRICE-013).** **Given** the third group's `prices` request returns 500 **When** the run ends **Then** the stored document is byte-for-byte unchanged and the log names the failed request.
3. **Link by set + number + name (PRICE-020, PRICE-021).** **Given** a fixture group `OGN` with product 652799 `Darius, Trifarian (Alternate Art)`, `Number` `099a/298`, prices Foil market 1.80, and our printing `OGN-099a/298` named `Darius, Trifarian` **Then** `p["OGN-099a/298"]` is `{ id: 652799, f: 1.8 }` and `stats.linked` counts it.
4. **Name mismatch kept (PRICE-022).** **Given** product `Recruit (271) // Buff`, `Number` `271/298`, and our `OGN-271/298` named `Recruit` **Then** it is linked and listed in `stats.nameMismatch`.
5. **Pairs and duplicates are no match (PRICE-023, PRICE-025).** **Given** only a product with `Number` `T01 // T02` in group UNL **Then** `UNL-T01` and `UNL-T02` are absent from `p` and listed in `stats.noMatch`. **Given** two products in one group both with `Number` `179*/167` **Then** the printing with that number is no match.
6. **Full pull counts (research 7.5).** **Given** the local 2026-12-14 cache (`data/cache/tcgcsv/2026-12-14/`, git-ignored, research 7.4) and `data/cards.json` (Riot 2026-12-07) **When** linking runs **Then** 1,396 printings link with matching names, 3 link with a name mismatch (OGN `271`–`273`), 16 are no match, and no product is claimed twice. (A manual check: the cache is not in the repo; committed tests use small invented fixtures.)
7. **Ignored products (PRICE-024).** **Given** a PR-group product with no printing of ours **Then** it is not in `p` and `stats.unlinkedProducts` counts it.
8. **Rules (PRICE-111).** **Given** the emulator **Then** a signed-out `get` of `prices/tcgplayer` succeeds, and a signed-in client `set`, `update` or `delete` of it is denied.

**Price and chip (H-1513)**
9. **Normal else Foil (PRICE-030, PRICE-051).** **Given** the Collection card dialog on `OGN-012` **Then** its chip reads "$0.40". **Given** `OGN-012a` **Then** "$2.50".
10. **Foil-marked copy (PRICE-031, PRICE-060).** **Given** 3 copies of `OGN-012`, one marked foil, in Master collection **When** the FOIL tile's dialog opens **Then** its chip reads "$1.10"; the plain tile's dialog reads "$0.40". **Given** a foil-marked copy of `OGN-030` (no Foil price) **Then** its chip reads "$5.57".
11. **The link (PRICE-052, PRICE-053).** **Given** the Darius dialog **Then** the chip is an `<a>` with `href` `https://www.tcgplayer.com/product/652799`, `target="_blank"`, `rel` containing `noopener` and `noreferrer`, no query string, and accessible name "Darius, Trifarian, OGN-099a Alt art: $1.80 on TCGplayer, opens in a new tab". **Then** no other element in the app links to `tcgplayer.com` (a DOM scan on Collection, Deck detail, Wishlist and the scan screen).
12. **No match (PRICE-040).** **Given** a deck holding token `UNL-T01` **When** its card details open **Then** the chip reads "No Price Info", is not a link and is not focusable.
13. **Deck chip cycle (PRICE-062, PRICE-063).** **Given** own deck "Jinx Aggro" needing Ion Arc ×3 (holds 3 `OGN-012`) and Lightning Rush ×2 (holds 0) **When** Deck detail opens at 1440 and at 390 **Then** the chip reads "Deck total: $12.34" with accessible name "Deck total: $12.34. Show collected total". **When** pressed **Then** "Collected total: $1.20" and focus stays on it; **pressed again** "Missing total: $11.14"; **again** "Deck total: $12.34". **When** the chip shows "Missing total" and the page reloads **Then** it shows "Deck total: $12.34". **Then** the Decks list tiles show no price.
14. **Print specific (PRICE-063).** **Given** the same deck holding 2 `OGN-012` and 1 `OGN-012a` for Ion Arc **Then** Collected is $3.30 (0.40 + 0.40 + 2.50), Missing $11.14, Deck total $14.44.
15. **No price in a total (PRICE-071).** **Given** the deck also needs `UNL-T01` ×1, held **Then** the totals are unchanged and the chip's accessible name ends ", 1 copy with no price info", with the same tooltip.
16. **Place totals (PRICE-064, PRICE-065).** **Given** owned `OGN-012` ×3 (1 foil-marked) and `OGN-012a` ×1; folder "Main binder" holds 2 `OGN-012`; Card Inbox holds 1 `OGN-012` and 1 `OGN-012a`; no decks **When** Collection opens at 1440 **Then** the rail reads Master collection "$4.40" (2 × 0.40 + 1.10 + 2.50), Card Inbox "$2.90", In decks "$0.00", Main binder "$0.80" (marks not per place, Open question 1). **When** at 390 the user selects Main binder **Then** its header shows "Total: $0.80"; Master collection shows "Total: $4.40". **When** a search for "Lightning" is typed **Then** the totals do not change.
17. **Wishlist total (PRICE-066).** **Given** Ion Arc Any entry want 2 (`OGN-012`) and Lightning Rush want 4 **Then** the title row shows "Wishlist total: $23.08" (0.80 + 22.28); **When** filtered to "Ion" **Then** it still reads $23.08. **Given** an empty wishlist **Then** no total chip.
18. **Scan (PRICE-061).** **Given** a scan of `OGN-030` **Then** the card view at the bottom and the list row each show the link chip "$5.57".
19. **User switch (PRICE-080, PRICE-081).** **Given** a new account **Then** Account Information shows "Show TCGplayer prices" on. **When** turned off **Then** at once no price chip, total chip, deck chip, "No Price Info", TCGplayer link or attribution line shows on Collection, Deck detail, Wishlist and Scan cards, and `users/{uid}.showPrices` is `false` after the sync. **When** the same account signs in on a second device **Then** prices are off there too.
20. **Signed out (PRICE-082, PRICE-112).** **Given** a signed-out visitor on Home and Tournaments who opens no card details **Then** no Firestore request is made.
21. **Attribution (PRICE-090).** **Given** prices shown on Collection **Then** the page foot reads "Prices from TCGplayer, updated Dec 14, 2026" and "This product uses TCGplayer data but is not endorsed or certified by TCGplayer.". **Given** the switch off **Then** neither line shows (Home's footer still carries the notice).
22. **Site-wide off and no document (PRICE-100, PRICE-101).** **Given** `enabled: false` **Then** for a signed-in user with the switch on and for a signed-out visitor, nothing of PRICE-081 shows, and the switch still shows on. **Given** no document (or `schemaVersion: 2`) **Then** the same, and no error notice shows.
23. **Read once a day (PRICE-112).** **Given** the document was read 3 h ago **When** the user opens three card dialogs and Deck detail **Then** no further read happens; **Given** 25 h later **Then** one read.

## Out of scope
- Price history, charts, changes over time, alerts, per-condition prices (TCGCSV has none, research 7.2), EUR or Cardmarket prices.
- Affiliate programmes (RJ W13 "2no"), asking TCGplayer for approval (RJ W13 "3no").
- Prices on tiles, lists, Trades, trade value or fairness, sorting or filtering by price.
- Any price for promo-group products (PR, OPP, JDG) or two-sided token pairs.

## Open questions / BLOCKED
Nothing is BLOCKED on research. Every item below is *default, proposed* until RJ answers.
1. **(RJ) Marks are not per place.** Foil and promo marks live per card, not per place (COPY-108, IMP-083 (h)), so only Master collection can price a foil copy at the Foil price and give it its own tile. Default: Card Inbox, folders and In decks price every copy at `price(p)` and show one tile per printing (PRICE-065, COLL-137 (e)), so Master's total can exceed the sum of the places (AC 16: $4.40 against $3.70). The other choice: record marks per place (a data change to SPEC-015 and SPEC-003, then a migration that puts existing marked copies somewhere by rule).
2. **Sync details:** Mondays 21:00 UTC, 150 ms pacing, User-Agent, all-or-nothing, no archives (PRICE-010 to PRICE-014).
3. **Linking details:** the name check (strip all trailing parentheses, letters and digits only, three name fields), keeping a name mismatch, pairs and duplicates as no match (PRICE-020 to PRICE-025).
4. **Foil fallback:** a foil-marked copy of a printing with no Foil price uses Normal (PRICE-031); `u` copies at the default printing (PRICE-032).
5. **Matched product with no market price** keeps its link (PRICE-041).
6. **Chip texts and places:** "$1.80"; "Total: $4.40" below 64rem and the bare amount on the desktop rail; "Wishlist total: …" in the title row; "Missing total" in sentence case (RJ wrote "Missing Total"); the chip in the dialog's printing heading block; the accessible names (PRICE-051 to PRICE-053, PRICE-062, PRICE-064, PRICE-066). The look is brief H-1511's.
7. **Deck totals:** the counted zones including Sideboard; excluded and surplus copies not in Collected; missing copies at the default printing because decks store no printing (RJ said "Yes" to "the deck's printing", which DECK-096 does not keep); the no-ownership case; no deck chip on a friend's deck (PRICE-062, PRICE-063).
8. **Place totals:** tablets follow phones; the chip ignores search and filters; In decks includes excluded copies (PRICE-064, PRICE-065).
9. **Wishlist total** sums every entry regardless of filters (PRICE-066).
10. **No-price count** only in the accessible name and a tooltip, not in the visible text (PRICE-071).
11. **The setting:** label "Show TCGplayer prices", in Account Information, stored as `users/{uid}.showPrices` (PRICE-080; SYNC-187).
12. **Attribution:** both lines on every page showing prices, at the foot; the notice also in Home's footer (PRICE-090).
13. **Site-wide switch** set by hand; the user switch stays visible while it is off (PRICE-100).
14. **Stored shape** keeps both Normal and Foil (ADR decision 4 said one price; PRICE-031 needs both) (PRICE-110).
15. **Signed-out reads:** one public read per browser per day, only when a card's details open (PRICE-112; SYNC-125 exception).
16. **Fixture for AC 6:** the full 2026-12-14 pull is git-ignored (research 7.4: nothing from TCGplayer is committed, the repo is public), so H-1512's "counts match research 7.5" is a local manual check, not a committed test.

## Changelog
- 0.1 (H-1510, 2026-12-14): new, from [[ADR-0016 TCGplayer Prices via TCGCSV]] decisions 1 to 12 and 8a. RJ's words W1 to W15 as quoted; everything else *default, proposed* (Open questions 1 to 16). Cross-spec edits: [[Card Data Model]] 0.8.0, [[Collection Import]] 0.34, [[Your Decks Ownership View]] 0.48, [[My Collection]] 0.45, [[Accounts and Sync]] 0.39, [[Physical Copies and Folders]] 0.9, [[Wishlist]] 0.3.0, [[Camera Card Scan]] 0.3.0. Builders: H-1512, H-1513, H-1514; brief H-1511.
