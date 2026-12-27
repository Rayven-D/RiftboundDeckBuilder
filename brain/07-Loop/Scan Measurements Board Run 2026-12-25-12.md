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

## Strong shakes, in the browser
GitHub, the same test, three runs each: the scan code of dev 2d81c06a before (run 51908023074), be52b10c after (run 51907997271; the rerun of its first job is not counted).

| Shake | Added before | Added after | Other cards |
|---|---|---|---|
| 3 % | 6 of 36 | 36 of 36 | none, none |
| 5 % | 2 of 18 (0, 1, 1) | 8 of 18 (1, 3, 4) | none, none |

**What stops the others at 5 %:** not the reader; the right code was read almost every time. About every 1.3 s the picture jumps past the shake limit, which counts as a card being laid and drops what was read. From the second lay on the card also needs its name, about 5 s in all. Open: H-2034.

## Piles, simulated
The real `ScanDecider` and `JobPlanner` with made-up reads and drawn cards, no camera and no reader; before is dev, after is be52b10c. Piles of 8 with a hand between, 9 s a card, 1.4 s a read; 80 % of the reads find something; the same piles before and after. The adaptive filter always misses the `a`, which is an extreme case.

**One alt art, laid first, unsure (20), 100 lays, added before and after:** 1 % 100, 100; 3 % 78, 100; 4 % 68, 99; 5 % 54, 94; 7 % 33, 80. A first lay needs no name, so this is kinder than the browser.

**Unsure (20), 25 piles, one digit wrong in 6 % of the reads:**

| Shake, order | Cards | Added before, after | Wrong before, after |
|---|---|---|---|
| 1 %, number | 200 | 181, 181 | 1, 1 |
| 1 %, random | 197 | 190, 190 | 2, 2 |
| 3 %, number | 200 | 39, 166 | 0, 1 |
| 3 %, random | 197 | 31, 182 | 0, 2 |
| 5 %, number | 200 | 37, 90 | 0, 0 |
| 5 %, random | 197 | 38, 109 | 0, 0 |
| 7 %, number | 200 | 10, 48 | 0, 0 |
| 7 %, random | 197 | 19, 53 | 0, 0 |

**Sure (90), 100 piles, one digit wrong in 1 % of the reads** (measured with Riot's pictures: about 0.3 %, 2 wrong adds in 168 lays of about 4.7 reads, [[Scan Measurements Board Run 2026-12-25-6]]). In brackets the difference per pile in standard errors; set beforehand: over 2 is real.

| Shake, order | Cards | Added before, after | Wrong before, after |
|---|---|---|---|
| 3 %, number | 800 | 755, 752 (-0.4) | 28, 22 (-1.3) |
| 3 %, random | 785 | 746, 742 (-0.6) | 78, 69 (-1.4) |
| 5 %, number | 800 | 755, 730 (**-3.0**) | 22, 28 (1.3) |
| 5 %, random | 785 | 747, 740 (-1.0) | 77, 72 (-0.7) |
| 7 %, number | 800 | 754, 751 (-0.5) | 32, 25 (-1.6) |
| 7 %, random | 785 | 734, 736 (0.3) | 95, 77 (-2.8) |

- **Wrong cards: no row rises beyond chance, the total falls from 332 to 293.** A first set of 25 piles at 6 % wrong digits rose in random order (39 to 47 at 5 %, 41 to 48 at 7 %); 75 new piles did not (110 to 99, 135 to 113).
- **Kinds of wrong card** (5 %, random, 6 %, 149 and 146): a digit of the card on top misread, a missed `a`, a late misread of the card before. The same kinds before and after.
- **Fewer cards at 5 % by number is real.** With the `a` missed at random in 10 % of the reads it stays: 795 and 771 of 800 (-4.9), wrong 12 and 11. Mostly plain cards one number after the card before (5 and 22 missed). Such a number needs a second look (SCAN-152); late reads skip that, and before nearly every read was late. Switching the rule of H-1914 off changed nothing (730).
