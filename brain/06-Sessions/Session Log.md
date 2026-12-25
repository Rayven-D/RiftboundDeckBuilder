---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Board run, ten items (laptop, `loop/board-2026-12-25-10items`)
- PASS: H-1455, H-1461, H-1538, H-1547, H-1550, H-1583, H-1741, H-1748, H-1749, H-1750, and H-1820, which validation filed ([[Validation Board run 2026-12-25]]).
- The first H-1749 fix passed its own test at 3x slowdown and still moved the page at normal speed; `skeleton-scroll.e2e.ts` on GitHub found it.
- The first H-1748 fix split the trade picker's chip over two lines with a normal font; the before and after pictures showed it.
- H-1547's cause stays unknown. Open: H-1460 (RJ's choice), H-1464 (next board run), H-1821 (new).

## 2026-12-25: Three PRs merged; board and agent rules (laptop)
- RJ merged the price batch (PR 278), Test draw (PR 277) and the speed tests (PR 279, H-1735) into `dev`.
- H-1733 passed on try 3: two repeat runs on GitHub found faults the laptop never showed ([[Validation H-1733 H-1503 H-1504 H-1505 H-1771]]).
- `npm test` now runs the speed tests after the unit tests; `ng test` alone skips them.
- Filed: H-1753 to H-1756, H-1779, H-1811 to H-1813. New in `brain/Agents/`: the `orchestrator` skill.

## 2026-12-24: Collection price sort and filter (laptop, `loop/combined-2026-12-24`)
- H-1733, H-1503, H-1504, H-1505 and H-1771 PASS ([[Validation H-1733 H-1503 H-1504 H-1505 H-1771]]). H-1505 needed a second try: the card dialog reopened by Back had no unit test for its wait (H-1751), and two dialogs were missing from [[Dialog Conventions]] (H-1752).
- Faults the browser tests found, fixed on the branch: focus lost after closing a dialog, a slider tap lost after a touch drag, Tab skipping the price chip after a fast arrow key, and quick slider moves undoing each other on a slow device (seen only on GitHub, in 4 of 5 runs).
- Validation asked for saved proof of each point in the brief's checklist, so the price tests grew from 8 to 20 (L-037 extended).
- Filed: H-1747, H-1748, H-1749, H-1750. From other sessions: the results of H-1763 to H-1772, H-1790 to H-1794 and H-1800; lesson L-041, L-033 retired.

## 2026-12-24: PR #273 finished on the laptop
- H-1690 and H-1730 PASS ([[Validation H-1690 H-1691 H-1712 H-1714 H-1716]], Retry 2): AC 61 168 of 168 with no wrong card or second count; camera-scan files 377 passed, 3 failed, 1 skipped; not slower than dev (the same reads per filter, picker at about 2.9 s, no locks, in 16 runs).
- The 3 failures were tests, not the app. AC 76 twice: written before the low confidence picker (H-1710), and they fail on dev's scan files too (H-1743). AC 70: the test took the lock time 43 to 85 ms late (H-1744). The corrected tests passed 20 of 20; AC 54 and AC 116 12 of 12.
- H-1734: `app.config.spec.ts` left route view transitions running for the next spec file. Full unit run on the merged code: 4137 of 4137 with two workers, on the second clean try; the first had WISH-095 at 163 ms (limit 150). It takes 34 ms alone or when its file runs first, and 159 ms or more when it runs after many others in the same worker (H-1735).
- Merged code (dev incl. PR #274 to #276): lint passes; build 599.99 kB of 600.
- Filed H-1735 (two unit timing limits miss under load, pass alone). H-1657 and H-1660 stay open: their Accepts ask for `--repeat-each=10` alone, and only x4 was run twice.

## 2026-12-24: Board run 2026-12-23 (second part), parked at 08:00 (RJ moving to the laptop)
- PR #273 (`loop/board-2026-12-23-flakes` into dev, RJ merges): H-1691, H-1712, H-1714, H-1716 done (PASS try 1, [[Validation H-1690 H-1691 H-1712 H-1714 H-1716]]). H-1690 failed try 1 on AC 113 only (a read reached the worker 10 to 40 ms after a lock: the guard ran before tesseract's canvas encode); fix H-1730 (bb4ecc2d) encodes first, then checks. Retry 1 INCOMPLETE, no failures: AC 113 12/12, AC 61 batch 1 84/84, unit 4078/4078, lint, build 599.99 kB; still to run AC 61 batch 2 and the camera-scan e2e files.
- New from RJ (chat): Collection price sort (low to high, high to low) and a price range filter, H-1732 (spec) and H-1733 (build); RJ answered the four design questions (tile prices while sorting by price: yes; slider: yes; no-price cards: a 'no price info' toggle, not $0.00; one copy's price). Spec not started: the spec-writer cannot write outside this session's worktree (hook). Rows merged in from `loop/board-2026-12-23-price-sort` (pushed, no PR, nothing else on it).
- Filed: H-1730 (P1, fix built), H-1731 (P3 spec-writer, AC 113 wording). Lessons: L-036 extended (follow a guard into the call it protects); hits L-003, L-020, L-036.
- Resume first: H-1730 validation (then H-1690), then H-1732, H-1733.

## 2026-12-23: H-1641 validator rows H-1651, H-1652, H-1655 (builder, `loop/H-1640-foil-marking`)
- **H-1655:** `npm run build` has no budget warning again: initial total 600.00 kB (599,995 bytes). The Foil tab's styles moved to their own sheet `scan-foil-tab.scss` (a third styleUrl, as `scan-list.scss`); its fade is now a CSS animation, not `animate.enter` (that instruction put about 1 kB of `@angular/core` into `main`); `.foil-chip` moved from `styles.scss` to `import-dialog.scss`. `web/angular.json` unchanged. The margin is 5 bytes.
- **H-1651:** not fixable in code without breaking another rule. The guide box ends 12 px (320 x 568) and 19.6 px (390 x 667) above the strip, not the 24 px [[H-1640 Foil Marking Brief]] 1.2 assumed, so the 40 px drawn tab of [[Camera Card Scan]] SCAN-160 (b) overlaps by 27.0 px (from 75 % of the box) and 19.4 px (from 83 %); 390 x 844 and 1440 x 900 have none. The new SCAN-160 (c) e2e test measures all four sizes against 16 px; the two short sizes are `test.fail` until a spec-writer row settles (b) against (c). No layout change, so no screenshots retaken.
- **H-1652:** tests named for SCAN-164, SCAN-166, IMP-083 (m7), (m8), PRICE-033 / PRICE-061 0.2.8; My Collection AC 97's rail Master totals; Camera Card Scan AC 169 (light, motion on) and AC 170 (prices off, `enabled: false`, warm-up, camera error, import review). The motion test caught that a keyframes name is scoped to the sheet that defines it, so the moved sheet keeps its own `strip-in` frames.
- Checks: lint pass; unit 247 files, 4101 tests; focused e2e 142 passed; AC 61 batches 84 + 84; full e2e at 1437309f 771 passed, 3 failed, 1 skipped (2.2 h): `shell-home-h1420:106` (known, H-1653), `camera-scan-h1229:1699` AC 54 "a card was just added" and `skeleton-scroll:62`, both failing at the same rate with the pre-H-1655 scan and global styles put back (3 of 4 and 3 of 15), so not caused by this change.

## 2026-12-23: In-app foil marking (builder, H-1641, `loop/H-1640-foil-marking`)
- Built from [[Collection Import]] 0.38 IMP-083 (m), IMP-084 (c), (d); [[My Collection]] 0.47 COLL-139, COLL-140; [[Camera Card Scan]] 0.7.0 SCAN-160 to SCAN-166; [[Your Decks Ownership View]] 0.49 OWN-173; [[TCGplayer Prices]] 0.2.8; brief [[H-1640 Foil Marking Brief]] (spec wins: fade 120 ms). `Copies.setFoil` / `planSetFoil` (a user relabel with new change times, never COPY-109's relabel); the card dialog's Foil copies row; the scan Foil tab (design C with B's shimmer on the outside edges, no timer), rows keyed by (printing, kind), FOIL rows in the list and the review; `listToImport` writes the foil count as marks.
- No `firestore.rules` change: a new emulator rules test shows the foil push (card `m` with new `t`, placement `m`, deck `copyMarks`) is accepted. API Contracts v1.100, Firestore Data Shape, Collection Components, UI Sweep Coverage updated. Screenshots: `brain/04-UI/screenshots/H-1640/build/`.
- Builder choices listed in the H-1641 report (COLL-140 kinds it doesn't name hide the control; control hidden while folders are unreadable; the tab rises with the strip on each entrance).


## 2026-12-24: Flaky and failing tests H-1690, H-1691, H-1712, H-1714, H-1716 (builder, `loop/board-2026-12-23-flakes`)
- App fix (SPEC-020 SCAN-121 (a), AC 90; SCAN-027, AC 113): a read whose crop was still being cut out of the video, or whose worker was still being set for it, when scanning paused or a card locked was still handed to the reader. On a loaded PC that put a reader call inside "Not right?"'s quiet 5 s and a read beside the lock's name check. `scan-loop.ts` now drops such a read before it starts (`stillWanted`, `OcrWorker` `go`), and a look cut out while paused grabs nothing. Unit tests: `scan-loop-drop.spec.ts`.
- Test waits: AC 116 empties the box under a frozen picture check and held reads, then presses (the press raced the hold's end); AC 54 makes the switch come due once the card is added and reads the cameras in the pause's last second; AC 88/90 counts its 5 s from the press on the page clock; AC 113 counts the name check's reads by worker, other reads only after 1.5 s (SCAN-032, SCAN-158); the prices test waits for the Discard question (`isVisible` ignores its timeout); R-06 at CPU / 6 waits up to 60 s for the cards; COPY-107 takes the fastest of three runs (limits unchanged); OWN-110 runs the quiet moment's frame itself. H-1716: the 2 eslint errors fixed.
- H-1691: nothing to fix. The 320 x 640 run is a `test.fail` known limit (H-1600); Playwright's list prints its expected failure as `x`, and it counts as passed.
- Checks: lint, build, unit 4074 of 4074 three times; the fixed tests alone with `--repeat-each=4`: 64 of 64; two full `npx playwright test` runs (772 tests each): 770 passed, 2 skipped, 0 failed, both times.
