---
tags: [adr, cards, prices]
status: proposed
date: 2026-12-14
---
# ADR-0016: TCGplayer Prices via TCGCSV

## Summary
**Proposed 2026-12-14, waiting on RJ.** RJ chose the direction (verbatim, chat, 2026-12-14):
- "Let's plan to use the tcgcsv."
- "Yes draft the ADR and update the note. Only sync once a week for now."

**Proposal:**
- A scheduled Cloud Function pulls Riftbound's TCGplayer products and prices from TCGCSV **once a week**.
- It links them to our printings by set code and collector number.
- It saves one small price document per printing: TCGplayer product ID, Normal and Foil market price.
- The app shows these with TCGplayer's attribution and a link to the product page.

Riot stays the only source of card data; TCGCSV gives prices and TCGplayer product IDs only.

Everything beyond RJ's two sentences is *default, proposed*.

Research: [[TCGplayer Card Prices 2026-12-14]].

## Context
- RJ, chat, 2026-12-14: "research integration with TCGPlayer on getting specific card prints prices".
- **TCGplayer's own API is closed to new users** (docs updated 2026-12-07). Its API Terms forbid obtaining TCGplayer prices "from a third-party" that collected them through the API. TCGCSV is such a third party.
  - **This is a known terms risk that RJ accepts by choosing TCGCSV.** Several Riftbound sites run the same setup openly (TCG Stacked names tcgcsv.com), and no enforcement has been seen.
  - Research facts 1.4 and 6.x.
- TCGCSV (tcgcsv.com) mirrors TCGplayer's API daily at about 20:00 UTC. It is free, needs no key and asks for no attribution.
  - Its rules: check `last-updated.txt` before syncing; set a custom User-Agent; sleep about 100 ms between requests; stay under 10,000 requests a day; never call it from a user-facing app (its CORS blocks browsers anyway).
- Riftbound is TCGplayer category 89, in 16 groups.
  - Linking test (2026-12-14): 1,399 of our 1,415 printings link to exactly one TCGplayer product by `setCode` = group abbreviation and `collectorNumber` = `Number`, with a name check.
  - The other 16 are tokens, which TCGplayer sells only as two-sided pairs.
  - Research section 7.
- Today's rules this ADR touches:
  - "Riot API is the only card data source" ([[Current State]]).
  - ADR-0009 left prices out.
  - [[ADR-0013 Card Data Snapshot]] ships card data as a static file.
  - [[ADR-0012 Cloud Functions and Friends]] put the project on Blaze with Cloud Functions.

## Options
- **A. Links only.** A TCGplayer product link per printing, no prices. Lowest risk, but no prices.
- **B. TCGCSV prices, weekly (RJ's choice).** TCGplayer market price per printing, Normal and Foil. Free. Carries the terms risk above.
- **C. JustTCG.** A licensed API with per-condition prices. Free tier is non-commercial and limited; paid from $19 a month.
- **D. Cardmarket price guide.** Official EUR prices for approved apps only.

## Decision (proposed)
**RJ's words:** use TCGCSV; sync once a week for now. The rest is *default, proposed*:

1. **Scope.** TCGCSV gives only, per printing: the TCGplayer `productId`, the product link, and prices. Card names, text, rarity and images still come from Riot only. TCGplayer images are not used.
2. **Sync.** A scheduled Cloud Function runs **once a week**, Mondays at 21:00 UTC, about an hour after TCGCSV's daily build.
   - It reads `last-updated.txt` first and skips the run if the build is not newer than the last one saved.
   - It fetches category 89's `groups`, then `products` and `prices` for each group: about 33 requests, 150 ms apart.
   - User-Agent `RiftBuilder/<app version>`, as TCGCSV asks.
   - No price archives are downloaded.
3. **Linking**, run by the function on each sync against the deployed `cards.json` snapshot:
   - (a) Match `setCode` = group `abbreviation` and `collectorNumber` = extended-data `Number`, one product only.
   - (b) Then check the name: the TCG name without its trailing parentheses must match our `name`, `friendlyName` or `riotName`, after lower-casing and keeping letters and digits only.
   - (c) A number match whose name fails is kept and logged. Today that is 3 cases: the OGN Recruit // Buff tokens.
   - (d) Tokens that only exist as two-sided pairs get **no price**.
   - (e) TCGplayer products with no printing of ours are ignored: promo groups, rune promos, oversized cards, K/DA, T1, Secret Garden, and 27 Radiance signatures missing from Riot's data. They count in the run log.
4. **Prices stored.** Per printing: `marketPrice` for `Normal` and for `Foil` when present (the other price types are dropped), plus `productId`. Also kept for the whole document: the TCGCSV build time and our sync time. No history.
5. **Where.** One Firestore document, `prices/tcgplayer`: about 1,400 entries of roughly 40 bytes, well under the 1 MiB limit.
   - Anyone can read it, signed in or out; only the function writes it.
   - The app reads it at most once a day and caches it like the card snapshot.
   - TCGCSV is never called from the browser.
6. **Product links** use `https://www.tcgplayer.com/product/<productId>`. Checked on 2026-12-14 to open the right product (it redirects to `?Language=English`). No affiliate code: affiliate links wait on RJ (open question 3).
7. **Attribution**, followed as if TCGplayer had approved us:
   - Every price names TCGplayer and links to its product page, with the line "Prices from TCGplayer, updated <date>".
   - The app shows "This product uses TCGplayer data but is not endorsed or certified by TCGplayer." on every page that shows prices, and on the About or footer page.
   - No other price source is mixed into these numbers.
8. **Which price a copy uses.** A copy with the foil mark (IMP-083) uses the Foil price, else Normal. When that one is missing, it uses the other, marked as approximate.
   - Alt-art, overnumbered and special printings have Foil prices only on TCGplayer.
9. **Off switch.** A `enabled` flag in the price document, or a config value, hides every price and keeps the plain product links. The app must work fully with no price document.
10. **Freshness.** Prices are up to 8 days old: weekly sync plus TCGCSV's daily lag. Every price shows its date. Moving to daily later is a one-line schedule change (TCGCSV allows daily).

## Consequences
- **Risk.** TCGplayer could ask us to stop at any time (API Terms 1.4 (c)). The exit is decision 9, and links keep working.
  - Optional mitigation: email developers@tcgplayer.com asking for written approval (RJ's call).
- **Riot-only rule.** It gains one exception: third-party **prices and product IDs**, never card data. [[Current State]] Constraints and [[Card Data Model]] CARD-050 need updating after acceptance.
- **Cost.** About 33 HTTP requests and one Firestore write a week, plus one small read per user per day. Expected to stay in the free quotas; not measured against current Firebase pricing (`unverified`).
- **Maintenance.** New sets need no code when TCGplayer's group abbreviation equals Riot's set code. That held for all 6 main sets. If one differs, the run log shows a set with no links.
- **Privacy.** No personal data goes to TCGCSV or TCGplayer. Product links leave the site. The privacy notice needs a line only if affiliate links come.
- **Follow-up after acceptance:** a spec (prices: data shape, sync, linking rules, display, attribution, off switch), then builder items. Nothing is built before RJ accepts.

## Open questions for RJ
1. Which feature first?
   - Cost of the missing cards in a deck (*proposed first*).
   - Collection value.
   - Wishlist total.
   - Trade value.
2. Show prices to signed-out visitors too, for example on Tournaments decks? *Proposed: yes*, since the document is public.
3. Affiliate links (TCGplayer's program on Impact) or plain links? Before turning on affiliate income, check Riot's "don't charge money" rule.
4. Email TCGplayer for written approval, or go ahead without it?
5. Market price only (*proposed*), or also show low and mid?
