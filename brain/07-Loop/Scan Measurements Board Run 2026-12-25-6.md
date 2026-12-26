---
tags: [loop, measurement]
updated: 2026-12-25
status: open
---
# Scan Measurements Board Run 2026-12-25-6

All simulated: Riot's own card pictures through a simulated camera and the app's real reader, on the PC, 390 wide. No real card, no phone. Small numbers.

## H-1920: old reading order against new
Measured on ff22a4a7. Same build, same cards in the same sequence and light; one line set in the browser gave the old order back. 66 cards were planned (ordinary, `a`, `*` and their plain prints), each at the PC's speed and at 1.4 s a read; light 1, 0.55 or 1.4 by turns. A failed picture download ended the run after 84 of 132 pairs.

| 84 lays with each order | Old | New |
|---|---|---|
| Right card added first | 64 | 66 |
| Asked (a few are the question of the card before) | 12 | 10 |
| Nothing added | 5 | 6 |
| Wrong card added first | 3 | 2 |
| Median time to add, PC's speed (33 pairs) | 978 ms | 873 ms |
| Median and mean time to add, 1.4 s a read (32 pairs) | 3392, 3523 ms | 3506, 3448 ms |
| Reads per add, PC's speed; 1.4 s a read | 4.58; 4.88 | 4.06; 4.72 |

- **Wrong first, old:** SFD-228 as SFD-225; RAD-078, a late misread of RAD-028 (both H-1914). **New:** OGN-151a as the plain OGN-151, put right by itself (SCAN-186 (b)). **Both:** a late read of the card before (OGN-299, asked about and skipped) was added beside the right card; not a misread.
- **False `a`:** 0 of 118 code reads of plain cards. With board run 3's 302 reads: 0 of 420.
- **Result: the new order does no harm.** The fault H-1920 fixes (the plain card added because one filter was skipped) did not occur here with either order. That the new order helps rests on the unit test (AC 243) and the simulation below.

## H-1920: the simulation
The real `JobPlanner` and `ScanDecider` with made-up reads, no camera and no reader: UNL-113a, 2 readers, confidence 20, 150 lays per case, 48 cases (0.3 and 1.4 s a read; every read or 70 % of them finds something; Otsu or the adaptive filter read last before the card; which filter loses the `a`).
- 1.4 s a read, Otsu last, the adaptive filter loses the `a`: plain card added in 134 of 150 lays with the old order, 0 with the new; 7.76 reads until a decision before, 4.23 after.
- The same with 70 % of the reads finding something: 82 before, 29 after.
- 3 of the 48 cases needed 1 to 2 % more reads (4.61 to 4.67, 24.15 to 24.41, 9.61 to 9.83), the others the same or fewer.
