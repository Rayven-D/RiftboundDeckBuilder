---
tags: [adr, cards, prices]
status: accepted
date: 2026-12-14
---
# ADR-0016: TCGplayer Prices via TCGCSV

## Summary
**Accepted 2026-12-14 (RJ, chat: "I accept").**

RJ's words (chat, 2026-12-14, verbatim, typos kept):
1. "Let's plan to use the tcgcsv."
2. "Yes draft the ADR and update the note. Only sync once a week for now."
3. "Alt arts, overneumber and SIG are all only foiled anyway. Any cards with no matches just won't show the price and have (0.00) as the default price. The user can click the price and go directly to tcgplayer. That will be the only way to link to tcgplayer. Cards with no matches won't have a link, but have "No Price Info" in replacement"
4. "Each copy, if there is a normal price, use that normal price. Always use the current market price, not low or high or med."
5. "Have the price on)off switch in the account settings for the user. Default is on"
6. "This will be displayed in card info dialog across the app as a tag/chip style.  Deck detail will also have this in its own tag/chip. That deck cost is the total cost of all the cards needed for it. When a user is scanning, it also shows the price in the pop-up at the bottom when a scan is successful and in the full list of all the scans. Show it as the same tag/chip. The cost will be displayed only as a tag/chip style throughout the whole app. Clicking that tag/chip for single cards will take you to the TCGPlayer page. The deck total doesn't link anywhere"
7. "Wishlist card details will show prices still"
8. "For the deck, its default will say "deck today: $12.34" then the user can click to cycle between that, "Collected total: $1.20" and "Missing Total: $11.14" and it'll cycle thru that. It doesn't save the state of it and on refresh always goes back to deck total. This will only be displayed in the deck details screen"
9. Answers to the five deck-chip points put to RJ (held printing for collected copies, deck's printing for missing cards, no-price cards add 0.00, a screen-reader label saying what a click does, "Deck total" as the label): "Yes it'll be print specific", "Yes", "He's" (*read as "Yes"*), "Yes", "And yes".
10. "And one more thing. We'll also do totals to the users collection. On mobile, it'll show as a chip when the users selects that folder about the total price of all cards in that folder. On desktop, it'll just show as a chip on the left folder selection. Wishlist will also have a grand total cost displayed there too"
11. "Yes every copy counts as its own for every total amount. x3 a card will *3 the market price for it in calculations. Every folder in collections, even card inbox, master, and in decks, will show the totals"
12. "In collections there is a default folder called "in decks" that is what I was referring to"
13. Answers to the four open questions (signed-out visitors see prices; affiliate links; email TCGplayer; foil-marked copies): "1 yes", "2no", "3no", "4 if the card was specifically marked as foiled, use the foiled price. Also include a FOIL tag like SIG/ON/AA tags are for cards that are FOIL. Treat them as separate cards in the collection only"
14. "Foil will be the printing tag, similar to overnumber/alt art and others"
15. "And we're reversing it now. Foil and promo marks will be shown with FOIL and PROMO" (answering that IMP-083 (j) hides both marks)

**In short:**
- A scheduled Cloud Function pulls Riftbound's TCGplayer products and prices from TCGCSV **once a day at 21:00 UTC** (weekly until the 2026-12-22 amendment below) and links them to our printings by set code and collector number.
- Each printing shows one **market price**: Normal when there is one, else Foil. The price is the **only link to TCGplayer**.
- Printings with no match show **"No Price Info"** and no link, and count as 0.00.
- Each user can turn prices off in account settings; they are **on by default**. Signed-out visitors see prices.
- Plain links, no affiliate program, and no request to TCGplayer for approval.
- A copy marked foil uses the Foil price. Both marks are now shown, as **FOIL** and **PROMO** printing chips. In Collection only, foil copies get their own tile, apart from the non-foil copies.
- Prices appear **only as a chip**: in every card info dialog, Wishlist card details included, in the scan pop-up and scan list, and on Deck detail as a deck chip. A single card's chip links to TCGplayer. The deck chip links nowhere; a click cycles Deck total → Collected total → Missing total, and it starts on Deck total after every refresh. Every place in the Collection location rail gets a total chip: Master collection, Card Inbox, In decks and each folder (on the rail on desktop, on the selected place on phones). Every copy counts: ×3 is 3 × the price, and the Wishlist gets a grand total chip.
- Riot stays the only source of card data.

Anything not in RJ's words above is marked *default, proposed*.

Research: [[TCGplayer Card Prices 2026-12-14]].

## Context
- RJ, chat, 2026-12-14: "research integration with TCGPlayer on getting specific card prints prices".
- **TCGplayer's own API is closed to new users** (docs updated 2026-12-07). Its API Terms forbid obtaining TCGplayer prices "from a third-party" that collected them through the API, and TCGCSV is such a third party.
  - **This is a known terms risk that RJ accepts by choosing TCGCSV.** Several Riftbound sites run the same setup openly (TCG Stacked names tcgcsv.com), and no enforcement has been seen.
  - Research facts 1.4 and 6.x.
- **TCGCSV** (tcgcsv.com) mirrors TCGplayer's API daily at about 20:00 UTC. It is free, needs no key and asks for no attribution.
  - Its rules: check `last-updated.txt` before syncing; set a custom User-Agent; sleep about 100 ms between requests; stay under 10,000 requests a day; never call it from a user-facing app (its CORS blocks browsers anyway).
- **Riftbound is TCGplayer category 89**, in 16 groups.
  - Link test (2026-12-14): 1,399 of our 1,415 printings link to exactly one TCGplayer product by `setCode` = group abbreviation and `collectorNumber` = `Number`, with a name check.
  - The other 16 are tokens, which TCGplayer sells only as two-sided pairs.
  - Alt-art, overnumbered and special printings have Foil prices only; base printings mostly have Normal.
  - Research section 7.
- **Rules this ADR touches:**
  - "Riot API is the only card data source" ([[Current State]]).
  - ADR-0009 left prices out.
  - [[ADR-0013 Card Data Snapshot]] ships card data as a static file.
  - [[ADR-0012 Cloud Functions and Friends]] put the project on Blaze with Cloud Functions.

## Options
- **A. Links only.** A TCGplayer product link per printing, no prices. Lowest risk, but no prices.
- **B. TCGCSV prices, weekly (RJ's choice).** TCGplayer market price per printing. Free. Carries the terms risk above.
- **C. JustTCG.** A licensed API with per-condition prices. Free tier is non-commercial and limited; paid from $19 a month.
- **D. Cardmarket price guide.** Official EUR prices, for approved apps only.

## Decision
RJ's words decide the source, the weekly sync (daily since the 2026-12-22 amendment), the price chosen, the link, the no-match display, the user switch and where prices appear. Each point below says which parts are RJ's and which are *default, proposed*.

1. **Scope** (*default, proposed*). TCGCSV gives only, per printing: the TCGplayer `productId`, the product link, and the Normal and Foil market prices. Card names, text, rarity and images still come from Riot only, and TCGplayer images are not used.
2. **Sync.** RJ: "Only sync once a week for now."
   - *Default, proposed:* a scheduled Cloud Function runs Mondays at 21:00 UTC, about an hour after TCGCSV's daily build.
   - **Amended 2026-12-22 (RJ):** "let's do daily at 21:00 UTC". The function runs every day at 21:00 UTC; see Amendments.
   - It reads `last-updated.txt` first and skips the run if the build is not newer than the last one saved.
   - It fetches category 89's `groups`, then `products` and `prices` for each group: about 33 requests, 150 ms apart.
   - User-Agent `RiftBuilder/<app version>`, as TCGCSV asks.
   - No price archives.
3. **Linking** (*default, proposed*), run on each sync against the deployed `cards.json` snapshot:
   - (a) Match `setCode` = group `abbreviation` and `collectorNumber` = extended-data `Number`, one product only.
   - (b) Then check the name: the TCG name without its trailing parentheses must match our `name`, `friendlyName` or `riotName`, after lower-casing and keeping letters and digits only.
   - (c) A number match whose name fails is kept and logged. Today that is 3 cases: the OGN Recruit // Buff tokens.
   - (d) Tokens that exist only as two-sided pairs are **no match**.
   - (e) TCGplayer products with no printing of ours are ignored and counted in the run log.
4. **Which price** (RJ). "Always use the current market price, not low or high or med." and "Each copy, if there is a normal price, use that normal price."
   - So a printing's price is its TCGplayer **Normal `marketPrice`** when there is one, else its **Foil `marketPrice`**.
   - RJ: "Alt arts, overneumber and SIG are all only foiled anyway". Those always get the Foil price, and TCGCSV agrees: all 291 of them are Foil only.
   - **Foil-marked copies (RJ, words 13):** "if the card was specifically marked as foiled, use the foiled price." A copy with the foil mark (IMP-083) uses the Foil `marketPrice`. Every other copy uses Normal, else Foil.
   - *Default, proposed:* a foil-marked copy of a printing with no Foil price falls back to Normal.
   - Stored per printing (*default, proposed*): `productId` and that one market price, plus for the whole document the TCGCSV build time and our sync time. No history; low, mid, high and direct-low are dropped.
5. **No match** (RJ). "Any cards with no matches just won't show the price and have (0.00) as the default price" and "Cards with no matches won't have a link, but have "No Price Info" in replacement".
   - So a printing with no matched product shows **"No Price Info"** in place of a price, has **no TCGplayer link**, and counts as **0.00** in any total.
   - *Default, proposed:*
     - A matched product with no market price on either sub-type is treated the same way: "No Price Info", 0.00, but the link stays.
     - A total that includes any 0.00 card says how many cards had no price info.
     - None of the 1,399 matched printings lacked a market price on 2026-12-14.
6. **The link** (RJ). "The user can click the price and go directly to tcgplayer. That will be the only way to link to tcgplayer." and "Clicking that tag/chip for single cards will take you to the TCGPlayer page. The deck total doesn't link anywhere".
   - So a single card's price chip is the link, the deck total chip is not a link, and there is no separate "Buy" or "View on TCGplayer" link anywhere.
   - *Default, proposed:*
     - The link is `https://www.tcgplayer.com/product/<productId>`, opening in a new tab. Checked 2026-12-14 to open the right product.
     - The link's accessible name names the card and TCGplayer, for example "Darius, Trifarian (Alternate Art): $2.35 on TCGplayer".
     - **Plain links, no affiliate code** (RJ, words 13: "2no").
7. **The user switch** (RJ). "Have the price on)off switch in the account settings for the user. Default is on".
   - *Default, proposed:*
     - The setting is saved in the user's account and synced like other settings.
     - With it off, the app shows no prices, no "No Price Info" and no TCGplayer links.
     - **Signed-out visitors see prices** (RJ, words 13: "1 yes"), as they have no settings.
8. **Where prices appear** (RJ, words 6). "The cost will be displayed only as a tag/chip style throughout the whole app."
   - **Card info dialog**, everywhere it opens: "This will be displayed in card info dialog across the app as a tag/chip style."
   - **Wishlist card details** too: "Wishlist card details will show prices still".
   - **Deck detail only**, a deck chip: "Deck detail will also have this in its own tag/chip." and "This will only be displayed in the deck details screen".
     - It opens on "Deck total: $12.34". RJ wrote "deck today" and confirmed "Deck total" (words 9).
     - A click cycles "Collected total: $1.20" → "Missing Total: $11.14" → back to the deck total.
     - "It doesn't save the state of it and on refresh always goes back to deck total."
     - **Deck total** is "the total cost of all the cards needed for it": the whole decklist, every copy.
     - **Collected total:** the cards the user has for the deck. **Missing total:** the cards still missing. Deck total = Collected + Missing (RJ's example: 1.20 + 11.14 = 12.34).
     - **Print specific (RJ, words 9):**
       - Collected copies use the price of the printing the user holds (SPEC-015 physical copies).
       - Missing cards use the price of the printing the deck names, else the card's default printing.
       - No-match cards add 0.00 (decision 5).
     - **RJ, words 9:** the chip is a button, not a link, and says what a click does, for example "Deck total: $12.34. Show collected total". Exact wording is for the spec.
   - **Collection place totals** (RJ, words 10 and 11). "the total price of all cards in that folder"; "Every folder in collections, even card inbox, master, and in decks, will show the totals".
     - Every place in the Collection location rail gets one (SPEC-015 COPY-075, SEARCH-035): **Master collection** (every copy), **Card Inbox**, **In decks** (RJ, words 12: the default "in decks" place, every copy held by any deck) and **each folder**. Single decks get no chip here; their totals are on Deck detail.
     - **Phones:** a chip when the user selects the place.
     - **Desktop:** a chip on each place in the rail on the left.
     - **Every copy counts on its own (RJ, words 11):** "x3 a card will *3 the market price for it in calculations", each at its own printing's price. This holds for every total: deck, place and Wishlist.
     - *Default, proposed:*
       - In decks equals the sum of every deck's Collected total.
       - No-match cards add 0.00.
       - The chip is plain, not a link.
   - **Wishlist grand total** (RJ, words 10). "Wishlist will also have a grand total cost displayed there too".
     - *Default, proposed:*
       - Each wishlist entry counts at its printing's price times its ×N count (RJ, words 11).
       - An entry with no printing uses the card's default printing.
       - The chip sits in the Wishlist header and is plain, not a link.
   - **Scanning**, "in the pop-up at the bottom when a scan is successful and in the full list of all the scans. Show it as the same tag/chip."
   - *Default, proposed:*
     - The chip shows the printing's price ("$1.80") or "No Price Info" (decision 5).
     - On a single card it is a link chip (decision 6); the deck total chip is plain.
     - Nothing else (tiles, lists, Trades) shows prices until RJ adds it.
     - With the user switch off (decision 7), no chip shows anywhere.
     - Where a card info dialog shows a deck or friend's card, the chip is the price of the printing shown.
8a. **FOIL and PROMO chips, foil tiles in Collection** (RJ, words 13 to 15). "Also include a FOIL tag like SIG/ON/AA tags are for cards that are FOIL. Treat them as separate cards in the collection only".
   - Copies with the foil mark show a **FOIL** tag. RJ, words 14: "Foil will be the printing tag, similar to overnumber/alt art and others". So FOIL joins the one printing chip of [[My Collection]] COLL-135 (SIG / ULT / SP / AA / ON) as one more value.
   - In Collection, foil copies of a printing form **their own tile**, apart from that printing's non-foil copies, each with its own count and price.
   - **Collection only:** Decks, Deck detail, the deck editor, Wishlist and Trades keep one entry per printing, and decks still ignore marks (SPEC-006).
   - **Both marks are shown (RJ, words 15):** "Foil and promo marks will be shown with FOIL and PROMO". This reverses [[Collection Import]] IMP-083 (j) "marks are not displayed" for both marks.
   - *Default, proposed:*
     - PROMO and FOIL come **last** in COLL-135's order, first match wins: SIG > ULT > SP > AA > ON > PROMO > FOIL. Signature, Ultimate, special, alt-art and overnumbered printings are foil-only anyway, so FOIL shows on foil-marked copies of base printings. A copy marked both shows PROMO.
     - Promo-marked copies also get their own tile in Collection, like foil ones. A copy marked both is one tile.
     - The promo mark does not change the price: TCGplayer's promo products sit in promo groups we don't link.
     - Collection only: the marks show nowhere else.
     - Its colour and position are for the ui-engineer brief.
     - The foil tile's card info dialog shows the Foil price.
     - Move, Remove and select mode act on the tile's own copies.
9. **Attribution** (*default, proposed*), followed as if TCGplayer had approved us:
   - Pages that show prices carry the line "Prices from TCGplayer, updated <date>" and the notice "This product uses TCGplayer data but is not endorsed or certified by TCGplayer." The notice also appears on the About or footer page.
   - No other price source is mixed into these numbers.
10. **Store and read** (*default, proposed*).
   - One Firestore document, `prices/tcgplayer`: about 1,400 entries of roughly 30 bytes, far under the 1 MiB limit.
   - Anyone can read it; only the function writes it.
   - The app reads it at most once a day and caches it like the card snapshot. TCGCSV is never called from the browser.
11. **Site-wide off switch** (*default, proposed*; RJ's switch in 7 is per user). An `enabled` flag in the price document hides prices and links for everyone if TCGplayer objects. The app must work fully with no price document.
12. **Freshness** (*default, proposed*). Prices were up to 8 days old with the weekly sync; since the 2026-12-22 amendment, up to about 3 days (TCGCSV's daily lag, the daily sync and a browser's 24-hour re-read). Each price line shows its date.

## Consequences
- **Risk.** TCGplayer could ask us to stop at any time (API Terms 1.4 (c)). The exit is decision 11.
  - Since the price is the only TCGplayer link (decision 6), the site-wide switch also removes the links. Keeping links when prices are off would be a later choice.
  - RJ chose not to ask TCGplayer for approval (words 13: "3no").
- **Riot-only rule.** It gains one exception: third-party **prices and product IDs**, never card data. After acceptance, update [[Current State]] Constraints and [[Card Data Model]] CARD-050.
- **Totals understate.** No-match cards count as 0.00 (RJ). Today that affects only the 16 tokens, which are rarely bought.
- **Cost.** About 33 HTTP requests and one Firestore write a day since 2026-12-22 (a week before), plus one small read per user per day. Expected to stay in the free quotas; not measured against current Firebase pricing (`unverified`).
- **Maintenance.** New sets need no code when TCGplayer's group abbreviation equals Riot's set code, which held for all 6 main sets. If one differs, the run log shows a set with no links.
- **Privacy.** No personal data goes to TCGCSV or TCGplayer. The price setting is account data like the other settings. Product links leave the site. No affiliate links (RJ). **Amended 2026-12-22:** RJ, "yes mention it in the privacy notice": [[Privacy Notice Draft]] 0.12 (H-1622) names the stored price choice and says prices come from our own database with nothing personal sent to TCGplayer.
- **Follow-up after acceptance.** A prices spec (data shape, sync, linking, which price, no-match, user switch, attribution, site-wide switch), plus changes to [[My Collection]] (card info dialog, FOIL tag, foil tiles), [[Collection Import]] (IMP-083 (j), both marks shown), [[Your Decks Ownership View]] (Deck detail chip), [[Physical Copies and Folders]] (folder totals), [[Wishlist]] (grand total and card details), [[Camera Card Scan]] (pop-up and scan list) and [[Accounts and Sync]] (the setting). Then builder items, with a ui-engineer brief for the chip. Accepted 2026-12-14; next is the spec.

## Amendments
- **2026-12-22, daily sync.** Asked "Should the price fetch run daily at 21:00 UTC, or stay weekly for now?", RJ answered (chat, relayed by the coordinator session, verbatim): "let's do daily at 21:00 UTC". This replaces word 2's "Only sync once a week for now." for decision 2: `syncTcgPrices` runs every day at 21:00 UTC (cron `0 21 * * *`, time zone `UTC`), and still skips a day whose TCGCSV build is not newer than the stored one. TCGCSV allows at most daily (research 7.3). [[TCGplayer Prices]] 0.2.7, H-1620.

## Open questions for RJ
None left: RJ answered all four (words 13) and accepted the ADR on 2026-12-14 ("I accept").
