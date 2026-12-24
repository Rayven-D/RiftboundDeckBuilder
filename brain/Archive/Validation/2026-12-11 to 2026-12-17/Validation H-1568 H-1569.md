---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1568 H-1569

2026-12-15 · H-1568 · FAIL · commit d480e87f · docs read-through, pins, quotes, L-001, L-003, L-007, L-011, L-014, L-019, L-032, L-033 · 1 failure group (H-1572)
2026-12-15 · H-1569 · FAIL · commit d480e87f · lint, build, unit (3838), scan e2e (245), AC 61 x 168, emulator sign-out, real card images, picture check, own UI run · 2 failures (H-1571, H-1574)

## Failures
- **spec-drift (SCAN-111, SCAN-112 (a); H-1571):** a card swapped in while "Is this the right card?" is open. Input: confident `OGN-265/298` with Jinx's name, swap to `OGN-247/298`, press the best guess. Expected: the new card differs from the picture at the lock, so it is read and added. Actual: after 10 s still only `OGN-265/298 x1` and "Card already scanned."; "Scan anyway" adds it. Same for the name-only and confirm pickers, on dev too. Skip and every way out of "Not right?" work.
- **spec-drift (L-032, L-011, AC 29; H-1572):** SCAN-107 and SCAN-126 (d) give the pill two different texts at once; RJ's Q33 and Q34 are missing from Source cells and intros that stop at Q27; SCAN-100's table still has the picture check at 12 and 6 (built: 25 and 18 on the whole box); SCAN-096 (a) and AC 64 name a 99-copies pill that no longer shows.
- **test-fail (L-020; H-1574):** `camera-scan-strip-h1569.e2e.ts:739` at 390 in the main run ("guide box", expected at most 1 px, got 1.054). With `--repeat-each=10`: 19 of 20, 1440 failed once (1.128). Cause: the test measures the guide during its 200 ms opening animation. The app's guide does not move.

## Checks run
- **V-008, L-002:** lint 0, build 0, unit 234 files, 3838 tests passed; no `NG0` code.
- **e2e:** six camera-scan files, `AC61_ALL=1`: 244 passed, 1 failed (above). Count badge and icon users (add-cards, add-menu, count-badge, import-marks, wishlist-overlay, wishlist): 47 passed. AC 61 with `--repeat-each=4`, twice: 168 of 168. AC 81 repeats: 40 of 40. `camera-scan-signout.emu.ts` on the emulators: 2 passed (run through `firebase emulators:exec` directly, after `npm ci` in `functions/`).
- **L-029:** build from a `git archive HEAD` copy passes; no untracked files. **L-030:** 14 rewritten PNGs restored.
- **L-003, L-007:** every SCAN MUST and every AC (80 to 118 included) is named in a test title.
- **Docs:** changed wikilinks resolve; 0.4.0 in frontmatter, Spec Index, Current State, brief and API Contracts v1.85; SPEC-020's pins equal the Spec Index; the RJ quotes the script found match the tables; CRLF kept. No default is written as RJ's decision.

## Real Riot images on the fake camera (L-027; 1 % shake, the reader's own confidence, cards swapped back to back)
150 cards; HEAD twice, origin/dev's app once.

| | right | variant of the card | wrong card, no picker | picker | nothing | one card added more than once |
| --- | --- | --- | --- | --- | --- | --- |
| HEAD run 1 | 138 | 4 | 1 | 7 | 0 | 0 |
| HEAD run 2 | 139 | 3 | 0 | 8 | 0 | 0 |
| dev | 127 | 4 | 1 | 10 | 1 | 7 |

- The new name check (RJ Q25) opened 4 pickers in the two HEAD runs, all 4 on a wrong code (for example `UNL-226/219` read as `UNL-026/219`): none on a correctly read card. One correctly read card got the older "name not found" picker (an unsure lock, not new).
- Run 1's wrong card: `SFD-225/221` read as a sure `SFD-025/221`; its name scored 0.76 for Irelia, Fervent, under the spec's 0.8, so no question. As specified (default numbers, H-1570).
- Six real cards held 9 s each, shaking: 0 reader calls.

## Picture check (own harness, 408 card images, 2564 swap pairs, 7 conditions within the limits)
| | HEAD | dev |
| --- | --- | --- |
| Different art, missed swaps (portrait, 1600 pairs) | 0 | 33 |
| Different battlefields, missed (800 pairs) | 8 | 3 |
| Star against plain twin, missed (36) | 36 | 8 |
| Other printing of the card, missed (128) | 10 | 4 |
| Still, shaking, blur, light, shadow, glare, 2 % move: false "new card" (1435) | 0 | 609 |

The builder's direction holds (far fewer missed swaps of different art, no false ones); my sets differ from his, so the counts are not the same. Same-art twins are worse than he reports: all 36 star and plain pairs missed. "Scan anyway" is the way out.

## The running app (390 x 844, 1440 x 900, 320 x 640, 390 x 600; dark and light; pictures looked at)
- The strip stays; the bar is visible and shrinks (0.5 s and 2 s), none with reduced motion; badge top left, clear of the AA chip; 44 px buttons; nothing clipped or overlapping; forced colours readable. Only console error: the test's blocked Firebase requests.
- Accent on the strip's background is over 4.5:1, also over white video.
- "Not right?" pauses, focus goes to the first option, Escape gives focus back; None of these removes the copy, notice with Undo, focus on the title. Names and announcements as SCAN-118 and SCAN-124.
- **The tint on "Not right?" after the sheet closes** is the button's normal keyboard-focus state (accent layer at 12 % and the white focus ring); at rest the layer is 0. Not a fault.

## Reported differences, judged
- 4 px gap between the top bar's buttons from 400 px: no mismatch. SCAN-125 (c) sets the gap only for 360 and narrower.
- H-1284's fixed-width test removed: right, SCAN-132 (f) drops the rule.
- Card swapped while a picker is open: failure, H-1571.
- Camera note over "Scanning paused" for 6 s: follows SCAN-107, breaks SCAN-126 (d): the spec has to choose, H-1572.

## Notes
- At 320 px the strip's code line shortens the variant ("OGN-030a/298 Al..."); the number stays whole and the AA chip shows it.
- No changelog entry for this change yet; entry 0.0.5 still says "Tap Add another." Due at release.
- Nits: H-1573. Not measured on a phone.

## Retry 2
2026-12-15 · H-1568, H-1569, H-1571, H-1572, H-1573, H-1574 · PASS · commit 28cf5fc8 (code db5f404c) · lint, build, unit (3845), AC 61 x 168, H-1574 x 40, own picker probes (106 + 28), real card images, emulator sign-out, docs · 0 failures, 3 follow-up rows (H-1575 to H-1577)

**Checks run by the validator**
- **V-008, L-002:** lint 0, build 0, unit 234 files, 3845 tests passed; no `NG0` code.
- **AC 61** (`AC61_ALL=1`, `--repeat-each=4`, twice): 84 + 84 = 168 of 168.
- **H-1574, L-020, L-034:** `--repeat-each=20` on the two tests: 40 of 40, the 1 px tolerance unchanged.
- **`camera-scan-signout.emu.ts`** on the emulators: 2 passed.
- **Traceability (L-003, L-007):** every SCAN MUST and every AC 80 to 122 is in a test title.

**Reused from the builder:** the camera-scan e2e set (commit db5f404c, `AC61_ALL=1`, 271 passed, 0 failed, flaky or skipped; all six `camera-scan-*.e2e.ts` files). Since then only the spec and the board changed; no uncommitted code.

**Own fake-camera runs, each of the four self-opening pickers (RJ Q35, H-1571)**
- Open, also in the search step, after a hidden page, under "Not right?" and Change printing: 0 reads, 0 grabs, 0 picture checks; pill "Scanning paused", button "Resume scanning".
- Card swapped while open: added 3.2 to 3.4 s after the best guess, another option or a search pick (390 and 1440). After Skip, Escape, backdrop, Back and a swipe: added 3.4 to 4.6 s after (no held card, so it reads as a new one; AC 120 sets no time for it).
- Two swaps under the picker, or the second one in the countdown: only the last card is added. Swapped and back, shaking 1 %, page hidden, camera ended and Try again: the chosen card is not added again in 17 to 18 s.
- Change printing: no countdown after it, a running one ends, the held card is not added again, a swapped card is added within 0.7 s. A pause made with the button stays through Change printing and "Not right?".
- No console error or warning besides the blocked network.

**Not a failure, filed as H-1575 (P2):** on a phone with the card list open and few rows, the choice's new row moves the guide box, the reference is dropped and the swapped card is missed (18 of 18 name-only runs at 0 to 3 rows; Q25 only when the choice comes within about 1.5 s of the lock). SCAN-121 (f2) allows this ("the guide moved"), and the list closed and 1440 are right.

**Real card images (L-027; decider and loop changed):** 150 cards, twice: right 133 and 139, variant of the card 6 and 6, picker 11 and 5, wrong card 0 and 0, nothing 0, counted twice 0. Try 1 had 138 and 139, dev 127. Run 1 shared the machine with another probe. The picture-check simulation was not repeated: `scan-watch.ts` and `scan-tuning.ts` are unchanged since d480e87f, so try 1's numbers stand.

**Docs (H-1568, H-1572, 28cf5fc8)**
- SCAN-111's measure matches `pictureDiff`; SCAN-100's table equals `SCAN_TUNING.picture`. No two MUSTs disagree on the pill, the pause or the countdown. RJ's Q35 is verbatim where quoted; (f1) to (f3) are labelled *default, proposed* and listed in Open question 35. Pins are current; wikilinks resolve.
- **H-1573:** the heading names SCAN-132; a scan at 99 announces the limit, and AC 94's "list's 99 text" agrees.
- (f3) has no acceptance criterion; small wording gaps: H-1576. Two edge cases at 99 in the picker, and the missing (f3) test: H-1577.
- No template or style changed since try 1, so its accessibility and look results stand.
