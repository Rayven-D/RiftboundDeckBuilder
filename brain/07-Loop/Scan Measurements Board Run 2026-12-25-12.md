---
tags: [loop, measurement]
updated: 2026-12-25
status: open
---
# Scan Measurements Board Run 2026-12-25-12

For H-1919, H-1914 and H-1918 ([[Camera Card Scan]] SCAN-150, SCAN-112 (h), SCAN-186). No real phone and no real card in any of it.

## H-1919: the cause, in the browser
GitHub, commit 6e9daca0 (before the fix), the app's real reader, a drawn UNL-113a in a hand that shakes 3 % of the guide box, 1.4 s a read, confidence 20, 14 s a lay: `camera-scan-shake-h1919` with every read and movement printed. 12 lays, 2 added, no other card.
- In the 10 others the right code was read 7 to 9 times a lay, but the scan saw 10 to 12 movements a lay. Each drops the running reads and what was read, and starts the read order again.
- In 7 of the 10 the name was never read. From the second lay on the card is in the pile, so it needs its name (SCAN-152).

**After the fix** (4e378a2c, the same test three times, GitHub run 51902769402): 36 of 36 lays added, none only asked about, each 3.0 to 6.2 s after it was laid, and no other card. 37 movements in the 36 lays.

## The limit: a shake against another card
Riot's pictures of 111 cards, 6105 pairs, on the PC, in memory only. Each pair is compared with shifts of up to 2 px across and 3 px down; counted are the tiles of 24 that still differ at the best shift. A shake needs 0.

| Pair | Pairs | Closest |
|---|---|---|
| The same card, shaken by 1 % or 3 %, with and without grain | 888 | 0 in all |
| A plain card and its `a` print | 20 | 10 (UNL-119a, UNL-119) |
| Same set, colour, type and rarity | 95 | 8 (OGN-087, OGN-091) |
| Signed and unsigned print (same art) | 10 | 0 in 8 pairs, 1 in 2 |
| All others | 5980 | 7 (OGN-006, OGN-087) |

So only a signed card and its unsigned print look like a shake; they hardly showed as movement before either (AC 164).

## Piles, simulated
The real `ScanDecider` and `JobPlanner` with made-up reads and drawn cards, no camera and no reader. 25 piles of 8 cards laid straight on each other, 3 % shake, 1.4 s a read; 80 % of the reads find something, 6 % of those have one digit wrong.

| Reads, order | Cards | Added before, after | Wrong before, after |
|---|---|---|---|
| Unsure (20), by number | 200 | 36, 180 | 0, 1 |
| Unsure, random | 197 | 40, 181 | 0, 0 |
| Unsure, by number, a hand between | 200 | 40, 165 | 0, 1 |
| Unsure, random, a hand between | 197 | 29, 178 | 0, 0 |
| Sure (90), by number | 200 | 190, 189 | 25, 9 |
| Sure, random | 197 | 181, 186 | 55, 41 |
| Sure, by number, a hand between | 200 | 186, 186 | 19, 12 |
| Sure, random, a hand between | 197 | 187, 183 | 49, 38 |

- Without a shake (four kinds of pile with a hand between): the same number added or one more, the same number wrong or fewer.
- The wrong cards come mostly from the made-up rate of wrong digits read surely, which is far higher than measured with real pictures; they compare before and after, they don't predict a rate.
- One alt art alone, 32 lays: 6 not added before, 0 after.
