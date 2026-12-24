---
tags: [adr, cards, scan]
status: accepted
date: 2026-12-24
---
# ADR-0017: Stand-in Printings and Scan Matching

## Summary
**Accepted 2026-12-24 (RJ, words 4).** Printings that Riot's API lacks become entries in the app, listed from TCGplayer's product list (through TCGCSV) and shown with **Riot's own image of the same card**, labelled as a stand-in. The scanner matches against both lists. **Amended the same day:** four special sets come in with their code on the ribbon (words 11), and the scanner is to tick the promo box for a card marked promo (words 12). The tick stays off until a real-frame check passes (*default, proposed*, decision 3). Three follow-ups are RJ's too (words 15).

RJ's words (chat, 2026-12-24, verbatim):
1. "There's a lot of missing data from the official riot api, with missing art, cards and such. THere's a comprehensive list from the new tcgplayer json that we get about all the cards."
2. "let's do the stand in, using only images from Riot's api key. WHen users scan cards, use both riot and tcgplayer to determine the card."
3. "Use TCGplayer names / Same PR and PROMO answers, but go ahead with TCGplayer names plus an off switch" (2026-12-24, relayed by the coordinator session: RJ pressed this button, whose text that session wrote. "Same" refers to its other option: "PR after a clean test run, PROMO mark for shared codes, ask Riot before TCGplayer names.")
4. "Accept, add promo / Accept the plan as written, and add a promo control beside the foil one" (2026-12-24, relayed by the coordinator session: a button whose text that session wrote, answering "Accept the stand-in card plan (ADR-0017)?")

Later the same day (2026-12-24) RJ answered six more questions, relayed verbatim by the Session Orchestrator:

5. "Row under. Only show the row if there is a promo version of that card" (asked about the promo control in the card details)
6. "Yes. But promo cards should have the word promo or something on it right? Can we run the resesrcher agent on that but not stop the work, like in a subsession to report back to this session?" (asked about the Promo tab when scanning)
7. "We have a tier list for what to show. Promo will be one of the labels, but it can get overshadowed right?" (asked about the PROMO label on special cards)
8. "One stand in" (asked about one stand-in for a normal and oversized pair)
9. "Yes" (asked about a price and link on stand-ins)
10. "Yes same rule, only show if that card has a promo version" (asked about the scan screen's Promo tab)

Still later the same day (2026-12-24), after the plan was accepted, relayed verbatim by the Session Orchestrator (these amend it):

11. "For the ones with their own special set codes, use the set codes on the collections ribbon to notate that specific card if to that set. It'll look like foil/promo but have that specific set name." (**H-1767**; reopens part of decision 9)
12. "And for promo, if it has that promo marked, auto select promo on the checkbox" (**H-1768**; amends decision 3). *Context, not his words:* it answers a question about the extra "P" printed in the code line, and RJ had been told that the user can untick it, that a missing P proves nothing, and that a test on real phone frames was recommended first.
13. "I don't have any cards on hand." *Context, not his words:* it answers a request to film cards for that test.
14. "Some battlefields also are prome, let's remember that too" ("prome" is promo)
15. "Yes, because all special sets are foiled actually / 2. Yes / 3. Yes". *The three questions as put, not his words, each recommended yes:*
    - When someone marks one of these cards as foil or promo, the collection keeps showing the set code, and the mark shows when you open the card.
    - The set label also shows on the Wishlist and in decks.
    - The five serial-numbered T1 cards are added as the ordinary T1S card, at that card's price. (RJ was told the value shown would probably be too low.)

    RJ was also told about the Jinx, Rebel correction and the 13 PROMO labels and did not object; both stay *default, proposed*.

Before answering, RJ was shown the main proposals: the stand-in label, what the off switch does, Riot's printing replacing the stand-in, the Firestore list, and what is left out. Three points are covered by "as written" but **were not shown to RJ separately**: which Riot image a stand-in uses, a Riot printing winning when both lists have the code, and the name deciding when one code has two products.

Points marked *default, proposed* below are not RJ's words. RJ accepted them as part of the plan, except two that came later and were put to him afterwards: the promo control (decision 4; words 5, 6 and 10), and the one stand-in for a normal and oversized pair (last bullet of decision 5; words 8).

## Context
- Riot 1.5.23 has 1,415 printings. TCGplayer lists 412 singles that match none of them; only the Bomb token is a card Riot lacks entirely ([[Riot API Gaps and Fallback Sources 2026-12-24]]).
- Riot's policy: "Your App may only use Riftbound assets (including cards) provided by the Riot API." It does not say whether a printing's name and number count as an asset. This ADR uses no outside image, but it does use outside names and numbers. **RJ chose to go ahead with an off switch (words 3); the risk to the API key remains.**
- Today the scanner matches only the Riot snapshot (SPEC-020 SCAN-082), so a printing Riot lacks can't be matched by its own code.
- What a scan can tell apart depends on the **printed code** (counts from the TCGplayer numbers, 2026-12-24; the set is inferred from the number's total, and the cards themselves were not checked):

| Kind | Products | What the scanner can do |
|---|---|---|
| Same code as a Riot printing (promos, metal, Champion, Top 8, OGS oversized) | 256, on 195 codes | Finds the card, but the code can't say which version it is |
| Its own code (runes, RAD signatures, alt-art promos, some bundle cards) | 101, on 97 codes | Can match once the code is in the list |
| Two-sided token pairs (23 in the main sets, 3 in the promo groups) | 26 | One face at a time, as today |
| Set code not known from TCGplayer's data (T1, K/DA, Worlds, Secret Garden, Gift of the Rift) | 29 | Needs the printed codes checked first (18 reopened by H-1767, decision 9) |

## Options
Images: outside images, placeholders only, or Riot stand-ins. RJ chose stand-ins (words 2).

For the 256 that share a code with a Riot printing:
- **A. Use the promo mark (chosen by RJ, words 3).** The copy stays on Riot's printing and gets the existing promo mark (IMP-083). No new entries and no guess by the scanner. It can't tell metal, Champion and Top 8 versions apart, and it shows the ordinary card's price.
- **B. Every version is its own entry.** Exact versions and prices. Each scan of those 195 codes then has to ask which version it is.

## Decision
1. **Images (RJ).** Only images from the Riot API. No TCGplayer, RiftHunt or other image is loaded, linked or copied.
2. **Stand-in printings (RJ for the idea; the rest *default, proposed*).** A TCGplayer single with its own printed code, whose name matches a Riot card, becomes a printing of that card. It counts as that card for decks and copy limits.
   - It shows Riot's image of the same card, with the label "Stand-in picture. This printing may look different."
   - Which image: the same number without its suffix (`171*/167` shows `171/167`), else the card's default printing.
   - The label is on every stand-in, because the data can't say reliably whether the art is the same.
   - *Added by H-1767 (RJ, words 14; the reading default, proposed):* a stand-in of a promo product is "Promo" with the PROMO chip, not "Alt Art", battlefields included ([[Card Data Model]] CARD-084).
3. **Shared codes (RJ, words 3).** Option A: the copy stays on Riot's printing with the PROMO mark.
   **Amended (H-1768, RJ, words 12): when the card is marked as a promo, the box is ticked by itself.** This replaces "the scanner never sets it". Everything below is *default, proposed*:
   - The mark that counts first is the P in the code line; the PROMO banner only if a measurement shows the reader can read it ([[Promo Card Markings 2026-12-24]]).
   - Only on a card that has a promo version (PRICE-146), the same check as the Promo tab.
   - A user's own untick is never overruled for that copy.
   - Reading the P never slows or changes the card match.
   - Order: (1) a simulated measurement with Riot's own images through the project's fake camera, with a drawn "• P"; (2) the SPEC-020 part; (3) the build, after the Promo tab, with the automatic tick switched off by one constant; (4) a check on real phone frames once RJ has cards (words 13), and RJ accepts the false-tick rate before the switch goes on, since a wrong tick changes the copy's mark and price.
   - Until step 4 passes, the scanner sets no mark.
4. **Promo control (RJ, words 4: "add a promo control beside the foil one").** Today a promo mark comes only from an import (IMP-083), and the scan screen has no promo box (SCAN-166). *RJ:* in the card details it is a row under the foil one (words 5), and the scan screen has a Promo tab (words 6); each shows only when the card has a promo version (words 5 and 10). *Default, proposed:* the tab's place and both controls' look, which follows the foil one.
5. **Scanning (RJ: "use both riot and tcgplayer").** The scan list is Riot's printings plus the stand-ins.
   - *Default, proposed:* a Riot printing wins when both have the code.
   - *Default, proposed:* when one code has two products with different names (only `RAD 179*/167`: Jarvan IV and Aphelios), the name decides, else the picker opens. TCGplayer's Jarvan IV number is wrong; the card prints `176*/167`.
   - *Added after RJ accepted the plan:* three codes (`OGN 276a`, `278a` and `293a`, all `/298`) have a normal and an "(Oversized)" product of the same card. Neither code nor name can tell them apart, so each code gives **one** stand-in (RJ, words 8), linked to the normal product (*default, proposed*).
6. **Where the list lives (*default, proposed*).** The daily price function already downloads these products. It also writes the stand-in list (set, number, name, product ID) to its own Firestore document beside `prices/tcgplayer`. `data/cards.json` stays Riot-only, and no TCGplayer data is committed to the public repo.
7. **When Riot adds a printing (*default, proposed*).** The Riot printing replaces the stand-in with the same code, and owned copies carry over.
8. **Off switch (RJ, words 3: "plus an off switch"; the details *default, proposed*).** One site-wide switch, set by hand in Firestore like `enabled` on `prices/tcgplayer` (PRICE-100), with no deploy. When off, stand-ins can't be scanned, searched or added. Copies already owned are kept and still count for their card, shown as Riot's default printing.
9. **Left out for now (*default, proposed*).** The Bomb token, token pairs, and the products with an unknown set code. An unmatched name is never guessed.
   - **Reopened in part (H-1767).** It first left out all 29 of them. 18 are now stand-ins in four **special sets**: `SGN` (3), `T1A` (5), `T1S` (5) and `KDA` (5), codes read off listing pictures ([[Promo Card Markings 2026-12-24]]). Still out: the 5 serial-numbered `T1S` products and the 6 Gift of the Rift runes. Two listed numbers are corrected (K/DA Packed Amphitheater, and Jinx, Rebel `202b`, which becomes one more stand-in). RJ, words 15: a serial-numbered copy is added as the ordinary `T1S` card at its price. Which products, the corrections and the other rules are *default, proposed* ([[Card Data Model]] CARD-093, CARD-094).
10. **Special-set ribbon (H-1767; RJ, words 11).** The collection shows the set's code (`SGN`, `T1A`, `T1S`, `KDA`) on a ribbon like FOIL and PROMO, also on the Wishlist and in decks, and a copy marked foil or promo keeps the set code, with the mark shown when the card is opened (both RJ, words 15; [[My Collection]] COLL-135 (m); colour and order *default, proposed*).

## Consequences
- Amends ADR-0016 decision 1 (TCGplayer gives prices and product IDs only) and SPEC-001 CARD-001 (Riot is the only card source): names and numbers of printings Riot lacks may come from TCGCSV.
- Specs to change: [[Card Data Model]], [[Camera Card Scan]] (SCAN-082, and SCAN-166 for the promo control), [[TCGplayer Prices]] (PRICE-024 ignores these products today), [[Collection Import]], [[My Collection]].
- If the Firestore list can't be read, the app works as it does today, on Riot's printings only. Copies already owned of a stand-in must still show.

## Open questions for RJ
None on the plan itself. The two later details were answered: the promo control in the card details (words 5) and one stand-in for a normal and oversized pair (words 8). The scan screen's Promo tab follows the same rule as the card details row (words 10).

Words 15 answered the three follow-ups of the amendments. Still *default, proposed*: what is left of [[Card Data Model]] Open questions 34 and 35 and [[My Collection]] Open question 35, and the H-1768 defaults in decision 3.
