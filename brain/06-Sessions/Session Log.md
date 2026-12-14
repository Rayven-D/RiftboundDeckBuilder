---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-14: H-1501 scan heat and countdown lag built (builder, side session)
- Did: built [[Camera Card Scan]] SPEC-020 0.3.0. The camera now asks for 2560 x 1440 at 15 frames a second (SCAN-032). A locked card is held with no reads; a picture check on the gate's 64 px copy decides "left", "another card" or "back" (SCAN-110/111, new `scan-watch.ts`). A card swapped in during the countdown is read at once, and its lock or picker fires when the countdown ends (SCAN-112). Reads burst, then rest (SCAN-113). The gate runs at most once per camera frame (SCAN-114). [[API Contracts]] v1.81.
- Desktop proxy, fake camera, before → after: held card 28.3 → 0 reads/s (main thread 45.8 → 11.5 %); sharp text that never locks 26.5 → 13.2 reads/s in the burst, then 1.0 read/s from 12 s; gate grabs with an empty table 60 → 20 a second. No phone was measured.
- Tuning: the picture measure is the best of the shifts up to 3 px (the thresholds 12 / 6 / 3 checks are unchanged).
- Next: validator for H-1501; RJ to try it on his phone (heat and lag).

## 2026-12-14: Scan heat investigation (research only, side session)
- Did: mapped the Scan cards loop and measured it on desktop Chromium with fake cameras. Answer to RJ ("constant camera or the dual processing"): mostly the processing. Two Tesseract workers read back to back with no rest (on the phone about two cores pinned), even while a card is locked and still held. Second, the 4K camera (preview 6 times the cost of 1080p in the proxy). Third, a 60 Hz main-thread frame grab for the sharpness check that also runs while both workers are busy.
- Changed notes: [[Scan Heat Investigation 2026-12-14]] (new). No code changed.
- Open questions: which fixes RJ wants. Fixes 1, 2, 4 and 5 change SPEC-020 (SCAN-028, SCAN-030, SCAN-032, SCAN-100); fix 3 (pace the gate) does not.
- Next: RJ picks fixes → spec-writer (SPEC-020) → builder; check on RJ's phone.

## 2026-12-14: Merge origin/dev e64c0a5b (PR #242, Legend champion names) into `loop/ui-sweep-fixes-2026-12-13`
- Spec versions dev took first, ours renumbered after them: SPEC-001 0.6.13 → 0.7.1, SPEC-003 0.32 → 0.33, SPEC-002 0.8.11 → 0.8.12, SPEC-020 0.2.13 → 0.2.14; changelog lines relabelled "built as X on the H-14xx branch, renumbered at the merge onto Y"; in-text refs, pins, Depends-on, Spec Index cells, Current State rows and the H-640 "Current pins" block moved. No requirement, AC or Open-question ID clashed.
- Repaired on our side: Deck Import DECK-085 and AC 13 and Collection Import IMP-010 / CSV file rule had literal `\n` / `\r\n` turned into real line breaks by an earlier merge; restored. Spec Index SPEC-001 duplicate 0.6.13 clause removed (H-1484 (1)); dev's unescaped `string | null` in that cell escaped.
- Code: sweep copy kept, card names through `displayName` (deck import notes, removed lines, trade card names with the H-1423 title-case fallback, wishlist dialog keeps `effect`); LEGAL-016 tests expect "Master Yi, Wuju Bladesman is banned."; collection import keeps "Used code VEN-155.".
- Tests: tsc app + spec clean, ng lint clean, ng test 3682/3682 (227 files), no NG0 lines. Scripted pin scan: 279 pin references, 0 stale current pins (the 53 old-version mentions are history text, same set as HEAD); Depends-on brackets balanced.

## 2026-12-14: Merge H-1422 (Decks, deck detail, history, editor, deck import) into `loop/ui-sweep-fixes-2026-12-13`
- Specs renumbered onto HEAD: SPEC-005 0.44 → 0.47 (its Open question 40 → 42), SPEC-015 0.7.2 → 0.8.1; SPEC-006 0.37 and SPEC-002 0.8.11 kept. Pins, Spec Index and Current State moved; scripted pin scan clean.
- Reconciled: editor/import save notice "Deck saved." + Undo (EDIT-C12); Restore, Fork, Duplicate keep H-1421's short copy sentences (S23); Deck detail Add to wishlist keeps H-1423's "Added N cards." (H-1422's override removed); DECK-C8 removes nothing since K2's one-line facts (H-1452); OWN-171 full-colour art kept.
- Tests: tsc app + spec clean, ng lint clean, ng test 3671/3671 (227 files) first run; playwright --list 507 tests in 54 files.

## 2026-12-14: Card details everywhere (H-1471), `loop/H-1470-card-details-everywhere`
- Builder: COLL-136 Previous / Next in the Collection card dialog on every size (phone step bar, `[` / `]` skip text fields, focus to the tile last shown or the nearest one, disabled when the card leaves the tiles shown); FRND-071 card details on a friend's collection (step bar), deck (tiles are buttons; `app-deck-card-dialog` friend mode) and wishlist (`app-friend-wish-dialog` rebuilt as the card-details frame with Card facts, Keywords, Previous / Next); OWN-171 deck details art always full colour.
- Tests: lint clean; ng test 3611/3611 (225 files); e2e full run 476 passed, 1 skipped, 2 failed (both new H-1471 tests, timing; fixed, then 4/4 clean runs of the file); emulator e2e 20/20 incl. new 2b (ACs 26 to 28). H-1471 to `verify`.
## 2026-12-13: H-1422 Decks, deck detail, history, editor and deck import sweep fixes (builder, uncommitted)
- RJ "Bugs + all copy as proposed": Decks findings 1 to 11 and 13, Editor findings 1 to 9, and the Decks list, Deck detail, history and editor/import copy rows. Shorter strings throughout, one missing-copies number (lock notice = Missing panel), one not-checked line per rule, Show cards and View buttons named per line/version, tile names as level-2 headings, no "Imported" on editor-built decks, the import review behind a closed Problems toggle and naming every left-out line.
- Also from sibling sessions: no back link above 40rem on the signed-out deck page (SHELL-C7), the shorter promo note (C27), and the ban labels "Banned" and "Banned from Jan 5" (C33).
- Left for other sessions: Delete confirm spacing (shared dialog), the "Edit" breadcrumb (app shell), the Card Type line (card facts), the sign-in panel line, the shared parser strings. [[Decks]] and [[Decks Components]] quote the new strings.

## 2026-12-13: UI sweep of dev, copy focus (`loop/ui-sweep-2026-12-13` @ 97fa560)
- All 7 areas at 1440 and 390, both themes, ui-tester on Opus, on the emulators; inventories built for 6 areas. P1 0, P2 24, P3 46. [[Sweep 2026-12-13]]
- RJ's focus was too much text: [[Copy Review]] lists 204 rows (42 Remove, 162 shorten) for RJ to mark keep or cut. No board rows filed yet, RJ decides first.
- Setup: sign-in is email link only now ("Send link"), `.claude/skills/ui-sweep/setup.md` updated; the Functions emulator needed a restart after a cold-start timeout.

## 2026-12-13: Release 2026-12-13, password sign-in (PR #239, merge 1d37a3c)
- Shipped email + password sign-in and the required Set a password (PR #236, SPEC-010 0.38, with the sign-in UI sweep fixes), What's new 0.0.6 "Sign in with a password" and privacy notice 0.10 (prep PR #238; RJ: console "Done", privacy "Approve", entry "Add as proposed"). No rules change.
- Check on `dev` 03f8032: lint clean, ng test 3595/3595, build OK. After: `origin/dev` still there (de527e7); Actions deploy run 49210537106 success; live `/changelog` shows 0.0.6 December 13, 2026, `/privacy` "Last updated 2026-12-13" with the password line, and the live Sign in dialog has Password, Email me a sign-in link and Create account.

## 2026-12-13: Hotfix 2026-12-13, scanner polish (PR #232, merge 47d399a)
- Shipped H-1274 and H-1284 (PR #231) to production straight from `dev`, on RJ's call ("just do a hotfix"), with no What's new entry.
- After: Actions deploy run 49161467347 success; build `web-prod-47d399a`; site 200; the live scanner chunk has "Skipped. Show the next card.", "Put back" and "Turn your phone upright to scan."; `origin/dev` still there (86237f6). Not checked on a real phone; `sync-test` preview not updated.

## 2026-12-13: Email + password sign-in (H-1310, H-1311, H-1314), `loop/H-1310-password-sign-in`
- Research note, ADR-0015 accepted (RJ: "A: email + password"), SPEC-010 0.37/0.38: password sign-in by default with the email link as an option (one row, active link way, RJ's layout), Create account, Forgot password?, Account Information password row, and a required Set a password dialog for email-link accounts (RJ: "require a password").
- Built and tested: unit 3592, emulator e2e 17 + Enter test; validation took 5 passes (Back/swipe closing the required dialog, a gate race that skipped it, Enter on the link way, spec labels and pins). Rows H-1315 to H-1324 done; H-1312 (RJ console steps, privacy notice 0.10 approval) and H-1313, H-1322 (flaky/pre-existing) open. New lesson L-028.
- UI sweep of the sign-in area ([[Sweep 2026-12-13 Sign-in]]): 2 P1, 7 P2, 8 P3. Offline Sign out in Set a password, phone tab order, the link-way hint and the Account Information spacing fixed on the branch; H-1325 to H-1327 filed, H-1322 raised to P2.

## 2026-12-13: Scanner polish (H-1274) and the flaky double tap (H-1284), `loop/H-1274-scan-polish`
- Builder: SPEC-020 0.2.12: "Skipped. Show the next card." after Skip, Undo announced, focus on an error at once, 320 px rows and pill, Back arrow centred, "Turn your phone upright to scan." sideways. H-1284 cause: the pill got shorter on the first tap ("Added, now ×2") and the centred button moved 63 px, so a second tap could miss; the pill now keeps its width. Screenshots in `brain/04-UI/screenshots/H-1274/`; rows left `todo` for the validator.

## 2026-12-13: Release 2026-12-13 (PR #229, merge 1aa541a)
- Shipped camera card scan (What's new 0.0.5 "Scan your cards"), the privacy notice's camera text, the Radiance type fix and the scanner fixes of PR #228 (H-1271 to H-1283).
- After: `origin/dev` still there (03bf420); Actions deploy run 49124452390 success; live `/changelog` shows 0.0.5 December 13, 2026, `/privacy` "Last updated 2026-12-13", no console errors; build `web-prod-1aa541a`; `/scan-reader/**` served with the immutable cache header. No rules or index changes. Not tested: iPhone.

## 2026-12-12: Shaking card, no wrong card (H-1276, `loop/scan-release-fixes`)
- SPEC-020 0.2.11 AC 61: while the last card is in view, another card locks only on 2 sure code reads in a row (or code and name); the second read comes from the whole band in another binarisation, since the same crop of the same frame repeated a misread.

## 2026-12-12: Scanner release blockers (H-1271 to H-1273, `loop/scan-release-fixes`)
- A card left in the box counts once, a removed card stays out while in view, a skipped card stays quiet, focus survives a camera restart, the empty phone tray says its line once (SPEC-020 0.2.10, ACs 57 to 60).
- Cause beyond the spec: after a layout change the reader could remember a misread and repeat it for seconds, so even "3 reads over 0.8 s" fired. An unsure other code is no longer remembered while the last card is in view.
- Chose (*default, proposed*): a missing code alone does not let the last card's name ask or add again; after Skip on a name-only card, none of its printings is added until it has left; another card's name or partial code opens the picker only once the last card has left.
- Swap to another card: sure codes as fast as before (about 0.12 s), unsure ones about 1 s (was 0.2 s), the price of the 0.8 s rule.

## 2026-12-12: Release prep (`loop/release-2026-12-12`)
- What's new 0.0.5 "Scan your cards" added and dated 2026-12-12.
- Privacy notice "Last updated" dated 2026-12-12; release-state tests moved to the dated state.

## 2026-12-12: Scan camera let go, right camera first, Add another (H-1265 to H-1268, `loop/H-1102-scan-spike`)
- RJ: "it's taking a while for the camera to start and i can't choose another camera". A scanner tab in the background kept its camera; it now stops when the page is hidden and reopens when shown. The autofocus camera is opened first; a picked camera that fails is named. "Add another" on the same-card message (SPEC-020 ACs 42 to 52).
- Chose (*default, proposed*): notices over the scanner open below the status row; Undo after Remove brings back only that row; no "Add another" after a skipped "Is this the right card?".

## 2026-12-11: Scan camera, no zoom (H-1256, `loop/H-1102-scan-spike`)
- Built SPEC-020 0.2.8 section M: no zoom anywhere (RJ: "no need for zoom omg i had to have 1x on my camera on my phone"), the Triple/Dual rear camera preferred (labels unverified on iOS), and the no-focus hint "Hold one card upright in the box, about 25 cm away." with taps ignored. Tests named for ACs 21 and 32 to 38.
- Chose: with no label on the open camera, nothing is switched; one listed rear camera still replaces an ultra-wide one (SCAN-013).

## 2026-12-11: Scan sweep fixes (H-1249 to H-1255, `loop/H-1102-scan-spike`)
- Fixed the 2026-12-11 scan sweep: same card re-added (a name-only tick read as "no code"), phone tray overflow, the COPY-094 line hiding the add notice with Undo (it now waits), the guide's dim over the pill, the search step's duplicate Back ("Back to printings", 44 px), late reads from before a gap or choice counting as evidence (likely cause of the stale Kai'Sa picker), and polish #8 to #23. Findings table in [[Camera Card Scan]] sweep note marked.
- Chose (*default, proposed*): "Other printings" label in Change printing; Remove shows the app's Undo notice (10 s); scan lists of an account not signed in are cleared on load and when another tab signs out; Tesseract `debug_file: /dev/null`.

## 2026-12-11: Scan cards build (H-1229, `loop/H-1102-scan-spike`)
- Built SPEC-020 0.2 in `web/src/app/shared/scan/` from the spike (reference only): the fourth Add pill "Scan cards" (camera API only), a full-screen scan view with the warm-up spinner, continuous locks with the card strip, buzz and chime, the "Is this the right card?" picker with search, the list with −, +, Remove and Change printing, and Done into the IMP-084 review (Add, Undo). Reader: Tesseract.js 5.1.1 self-hosted under `/scan-reader/5.1.1/`, lazy. Sign-out clears the scan lists (SYNC-091). Privacy notice 0.8 text swapped in; "Last updated" holds the release marker until release prep dates it.
- RJ mid-build (SCAN-042): "do the bright triad for a fully successfull scan, and the planned one already for one that we don't know fully so the user has to select a possible card". Lock = C6-E6-G6; picker opening = the 880/1320 two-note; no sound after the pick (default, proposed).
- Questions for spec-writer: AC 4's 0.6 example reads as distance 0 (confusables normalised); CARD-072's wording vs canvas reads of camera frames; privacy text annotations "(SCAN-063)", "(SCAN-044)" left out of the user text. A real phone camera is RJ's check.

## 2026-12-11: Camera scan spike (H-1102, `loop/H-1102-scan-spike`)
- RJ: "ok that plan works for me ... i'd also like to keep it continuous ... waits like 3/4 seconds for the user to get a nother card ready then look for another card"; "yes build it and push it up to another preview environment so i can test with my phone's camera". Built a throwaway static page in `spikes/card-scan/` (outside `web/`, no npm deps, Tesseract.js v5 from jsdelivr): rear camera, card-shaped guide box, OCR of the bottom-left code strip plus the name area, snap to the 1,415 known codes by confusion-weighted edit distance, lock on 2 equal reads, pending list, 3.5 s pause (setting), no re-add until the card changes, measurement log with JSON and CSV export. Local checks: snap samples pass, Playwright with a fake canvas camera locks OGN-030a, OGN-247 and OGN-275 (landscape) and counts a second copy after a swap; no camera shows the message. Real phone camera not tested. Deploy: `firebase hosting:channel:deploy scan-spike --config spikes/card-scan/firebase.json`.
- Follow-up after RJ's phone test: "the cameras aren't focusing enough to read the texts" and "usually card scanners don't need inputs on portrait or landscape ... (portrait) even for battlefields". Added continuous focus, tap to focus, zoom (default 2x), lens picker, manual focus, a 4K request, a smaller guide box (55%), a sharpness gate that skips soft frames before OCR, and a camera capabilities readout; removed the portrait/landscape button: a Battlefield held turned either way is found by trying the turned code strip after an upright miss. Fake-stream checks: Unit, Legend and Battlefield (both turns) lock; empty or blurred frames cost about 1 ms per tick.
- Second phone test, RJ: "it's too strict and can't read the cards that well still. it read the battlefield, but can't do normal cards or legends". Made the upright code band generous (bottom 20% of the box plus 10% below, left 2/3) read as sparse text with the code searched anywhere, upscaling to ~48 px text, a polarity retry, single-read lock (distance <= 0.6 and name >= 0.7) or 2 of the last 3 reads, min sharpness 15, crops shown by default and a live line (resolution, sharpness, raw read). Older saved settings are not reused. Fake stream: Unit and Legend lock centred, 10% high, 10% low and 15% smaller; both Battlefield turns lock.
- RJ: "is it possible to lock on faster?", then "let's do the frist two first". Lock on the code alone (distance <= 0.3 locks on one read, else 2 of the last 3), with the name read after the lock for the flag only; and track where the code is from Tesseract word boxes, reading a tight single-line crop there first (back to the band after 2 misses). Fake stream: a card in the same place as the last one locks in about 60 to 155 ms from appearing (was 480 to 620 ms); a first or moved card still needs the band (about 350 to 640 ms).
- RJ's 61-card phone log (Chrome Android, 4K): OCR ~1.5 s per read, names mostly misread, two false locks from OCR that dropped "/167". RJ: "some cards are too light to not see the bottom left text... fall back to names... ask the user if it's the right card... relax the battlefield zones... implement the 2 parallel if possible and the smaller images". Built: name fallback (lines matched against every card name) into an "Is this the right card?" picker, the picker after a lock when the name points elsewhere and the code read was not a confident exact one, relaxed turned bands, two Tesseract workers in parallel, code text 32 px (downscaled on 4K), a size-less read only matching size-less codes, exact lock needs word confidence 60. Fake 4K stream: all 17 code scenes lock (old build: 13), both washed-out cards open the name picker, no unwanted picker.
- RJ's third log (077bfcc): "It's having trouble reading some full art cards where the card number and set aren't that clear and it's not falling back to names", and "It also kept missing helarald of the arcane. It couldn't even scan it" (his copy is the base OGN-265/298). Cause on OGN-265: Viktor's pale gold arm crosses "/298", so OCR reads "OGN 265/" with no size, which the snapper could never match; the name banner fades from blue to yellow and Otsu puts the white name and the yellow half on the same side, so "Arcane" became a black block. On OGN-308 the white code sits on light grey and Otsu turns it white-on-white. Round 6: a local-threshold binarisation (reads all 18 Riot test images, full-art included), partial codes ("SFD 203/2", "SFD 203" go to SFD-203/221, never a token; never lock alone), the name read after 1.2 s without a lock, code + name agreement locks without the picker, every printing of a name in the picker, per-stage timings and tracking-drop reasons in the export. Fake 4K: all 13 new full-art scenes reach the right card (11 locks, 2 pickers with the right card offered).

## 2026-12-11: Board run 2026-12-11-1142 (one PR, code; `loop/board-2026-12-11-1142`)
- Done: H-1194 (already fixed in the tree, no edits), H-1218 (app: a jump end waits one frame for a late scroll event), H-1185 (app: anchor share no longer capped at 1), H-1220 (test: reduced-motion check waits out earlier animations, fails on any animation over 1 ms), H-1222 (Trades row hidden ", " inside the time). [[Validation H-1194 H-1218 H-1185 H-1220 H-1221]], [[Validation H-1221 H-1222 H-1223]].
- Failed, WIP on local `loop/H-1221-sr-nits`: H-1221 (try 3, now needs-RJ), H-1223, H-1225, H-1226 (spec lines for nits 1, 2, 4, OWN-110 (f), OWN-160 (a), pins). Gaps left: HOME-024 caption line and Home Summary count (H-1227), Card Search 0.8 history entry rewritten (H-1228).
- Filed H-1224 (needs-RJ, builder.md sentence on hidden separators). Lessons: L-021, L-022 retired; L-023 extended. Round cap 5 reached.

## 2026-12-11: Silent hotfix (PR #219, merge `187a564`)
- RJ: "Let's do a hotfix to prod as well for this". Shipped PR #218: no middle dot on screen (chips, muted second lines, "Page | Rift Builder" titles, stacked privacy dates) and the card dialog details line "Origins (OGN) 066a/298" with the rarity on its own line. No rules, indexes, functions, undated changelog or privacy placeholders. Hosting deploy succeeded; live check: /, /collection, /privacy and /riot.txt return 200, /privacy shows "Effective 2026-11-25" and "Last updated 2026-12-10" on separate lines, and the tab title reads "Privacy notice | Rift Builder". The card dialog needs a signed-in account and was not opened on production. `origin/dev` kept. H-1220 (flaky redesign e2e) is filed in this PR.

## 2026-12-13: Camera scan swap fixes (H-1278, H-1279, H-1280) and H-1282 (`loop/scan-release-fixes`)
- Builder: `ScanDecider` drops the last card's own code and name evidence when it counts as left (and from later reads of older frames), SCAN-025 skips candidates that may not lock, and "2 code reads in a row" counts every code read (`sureRow`). Real reader, 390: back-to-back swaps 6 re-locks and 2 pickers in 60 before, 0 and 0 in 60 after (median 269 ms, max 501 ms to lock); shaking holds 18 of 18 x1 with one buzz (45 confident other-code reads); still, layout, Start over, Add another and hide/show checks unchanged. H-1282: `indexes.test.ts` keeps one ascending index on `decks.deletedAt` (SYNC-115 0.36.3). [[API Contracts]] v1.77 corrects the H-1276 note. Rows left `todo` for validation.
