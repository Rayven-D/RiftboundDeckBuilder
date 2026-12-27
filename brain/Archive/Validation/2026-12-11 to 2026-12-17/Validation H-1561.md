---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1561

2026-12-14 · H-1561 · FAIL · commit bed21286 · lint, build, unit (3714), 4 scan e2e files (179 tests, AC61_ALL=1), L-020/L-027 repeats on HEAD and base, L-001, L-003, L-007, L-025, L-029, L-030, L-033, V-008, V-009, V-011, V-012 · 1 failure

## Checks run
- **V-008:** `npm run lint` all files pass; `npm run build` exit 0; `ng test --watch=false` 228 files, 3714 tests passed. L-002: no `NG0` code, no unhandled error in the output.
- **e2e (E2E_PORT 4371, `AC61_ALL=1`, one worker, 29.1 min):** `camera-scan-heat-h1561`, `camera-scan-h1229`, `camera-scan-polish-h1274`, `camera-scan-left`: 178 passed, **1 failed** (see Failures). All 19 heat tests (ACs 66 to 75) passed; ACs 52, 57, 58 passed; AC 61 failed once.
- **L-020 / L-027 repeats:** the failing test's 6 OGN-265/298 shaking runs (3 spots, list open and closed) with `--repeat-each=4`: HEAD 24 of 24 passed; base 4b45ea42 (scan code and e2e checked out in this worktree, then restored) 24 of 24 passed. Total on HEAD: 1 wrong card in 25 runs; base 0 in 24.
- **L-003 / L-007 (scripted):** all 69 `| SCAN-nnn | MUST |` IDs of SPEC-020 0.3.0 are named in an `it(`/`test(`/`describe(` title; none unnamed. ACs 66 to 73 and 75 are named in unit and e2e titles; AC 74 only in e2e titles (its unit tests are named SCAN-114).
- **L-025:** API Contracts header `version: 1.81`, the section line and the changelog entry v1.81 agree; v1.81 is not used on `origin/dev` (1.80). PASS.
- **L-033:** scripted grep of `3840`, `2160`, `4K` in live notes: only history lines (SPEC-020 SCAN-032/107, AC 24/49 history, Open questions 1/26), the research note (as of its date) and done board rows. The contract heading and body now both describe 0.3.0 (camera request, retry line, SCAN-110 to SCAN-115). PASS.
- **L-001:** no spec version or pin changed by this commit; API Contracts pins SPEC-020 0.3.0, which matches the spec. PASS.
- **L-029:** `git ls-files --others --exclude-standard` empty; `scan-watch.ts`, `scan-watch.spec.ts`, `camera-scan-heat-h1561.e2e.ts` are tracked. PASS.
- **L-030:** the e2e run rewrote 13 PNGs under `brain/07-Loop/` (H-1229-*, H-1250, H-1252, H-1266-*, H-1268-*); restored with `git checkout`. Tree clean apart from this note and the board.
- **V-009:** wikilinks added in API Contracts and the Session Log resolve. **V-011:** no Firebase or AWS import in `shared/scan/`. **V-012:** no `RGAPI-` in tracked code.
- **Report:** before and after reader calls per second given for the held card (28.3 to 0) and no-lock (26.5 to 13.2 burst; 0.96 in the rest) states, fake camera, desktop; raw JSON present at the path given; "No phone was measured" stated in the Session Log. PASS.
- **Tuning and choices vs SPEC-020 0.3.0:** `picture.otherAbove` 12, `backBelow` 6, `checks` 3, `restAfterMs` 10000, `restGapMs` 1000, `gateHz` 15 match the SCAN-100 table. `shiftPx` 3 (best of shifts up to 3 px) and `frameWaitMs` 250 are additions SCAN-100 lets a builder make and record; both are recorded in the report, API Contracts v1.81 and `scan-tuning.ts`. Same-card read after a warm-up holds again (fits SCAN-110 "for as long as the same card stays"); a card that left (0.8 s soft) in the pause then a sharp picture starts reads (SCAN-110 (b), SCAN-112 (b)); the gate in every pause is the picture check SCAN-030/SCAN-114 allow; `hold = false` is used only by `scan-decider.spec.ts` (production `scan-screen.ts` uses the default). No contradiction found: no spec-drift row.

## Failures
- **test-fail (L-027, Accept AC 61):** `camera-scan-left.e2e.ts:144` "OGN-265/298 held 20 s at spot 2 while it shakes up to 1 % of the box every 120 ms" (390, list closed). Expected list `["OGN-265/298 x1"]`; actual `["OGN-200/298 x1"]` (a wrong card at the first lock). 1 of 25 HEAD runs, 0 of 24 base runs. Row H-1563 (builder, P0).

## Notes
- Burst read rate on the desktop proxy halved (26.5 to 13.2 reads/s; worker busy 108 % to 53 %): the loop now awaits the reads and then the next camera frame (`scan-loop.ts` tick, `nextVideoFrame`), so with ~44 ms reads each worker idles up to a frame. SCAN-113 (a) says "full speed, as before"; on RJ's phone (1.3 to 1.5 s reads, 67 ms frames) the cost is estimated at about 5 %. Not filed; AC 68/69 lock times pass.
- The SCAN-028 (b) unit suite now runs with `hold = false` (the fallback path); the held path is covered by `scan-watch.spec.ts` and the e2e.
- No phone measured (Open question 33).

## Retry 1

2026-12-14 · H-1561 (retry 1) + H-1563 · FAIL · commit 0e5e7d50 (validated against SPEC-020 0.3.0; brain-only 975f21ea SPEC-020 0.3.1 landed during the run, code unchanged) · lint, build, unit (3723), 4 scan e2e files (179, AC61_ALL=1), L-027/L-020 own repeats (84 AC 61 runs), L-002, L-003, L-007, L-025, L-029, L-030, L-033, V-008, V-009, V-011, V-012, spec-drift check · 1 failure

### Checks run
- **V-008:** `npm run lint` all files pass; `npm run build` exit 0; `ng test --watch=false` 228 files, 3723 tests passed. L-002: no `NG0` code, no unhandled error.
- **e2e (E2E_PORT 4383, `AC61_ALL=1`, one worker, 28.8 min):** `camera-scan-heat-h1561`, `camera-scan-h1229`, `camera-scan-polish-h1274`, `camera-scan-left`: **179 of 179 passed** (ACs 66 to 75, 52, 57, 58, 61 all green in this batch).
- **L-027 / L-020 own repeats:** `camera-scan-left.e2e.ts -g "AC 61" --repeat-each=4` with `AC61_ALL=1` (18 shaking held-card runs over OGN-265/298, SFD-203/221, OGN-247/298 at 3 spots, list open and closed, plus the shaking swap test and both back-to-back swap tests; 84 runs, 32.5 min): **83 passed, 1 failed** (see Failures). The three swap tests passed 12 of 12 (no second count, no wrong card). Across both batches: 1 wrong card in 102 AC 61 runs on HEAD.
- **L-003 / L-007 (scripted):** all 69 `| SCAN-nnn | MUST |` IDs of SPEC-020 are named in an `it(`/`test(`/`describe(` title; none unnamed. ACs 52, 57, 58, 61, 66 to 75 each appear in test titles.
- **L-025:** API Contracts `version: 1.81` (dev 1.80); the v1.81 changelog entry now also names H-1563; v1.81 not used on `origin/dev`. PASS.
- **L-029:** no untracked files; H-1563 adds no source file. PASS. **L-033:** H-1563 changes no constant or camera request. PASS.
- **L-030:** batch 1 rewrote 13 PNGs under `brain/07-Loop/` (H-1229-*, H-1250, H-1252, H-1266-*, H-1268-*); restored with `git checkout`. Tree clean apart from this note and the board.
- **V-009:** the API Contracts and Session Log additions add no new wikilink. **V-011:** no Firebase/AWS import in `shared/scan/`. **V-012:** no `RGAPI-`.
- **Report (H-1561 Accept):** before/after reader calls per second for the held card (28.3 to 0) and no-lock (26.5 before 0.3.0; 13.2 at try 1; 19.2 after H-1563, `heat-results-after-H-1563.json`, Session Log says "about 19 to 22"), fake camera, desktop; "No phone was measured" stated. PASS.
- **Spec-drift (SCAN-020/021/022/027 vs 0.3.0):** late code reads handled as their own tick fit SCAN-021 ("one confident read locks") and SCAN-022 ("2 of the last 3 reads"); they are dropped once `dropReads` bumps the epoch, and a paused decider without a swap ignores them (`handle` returns idle). The second name read on the Otsu copy is still "on the same frame" but is a second read where 0.3.0 says "read once more"; no MUST is contradicted. SPEC-020 0.3.1 (975f21ea) already records both as built (SCAN-027 "as built, H-1563", changelog "late code reads counting"), so no spec-writer row.

### Failures
- **test-fail (L-027, H-1563 Accept, AC 61):** `camera-scan-left.e2e.ts:148` "OGN-265/298 held 20 s at spot 3 while it shakes up to 1 % of the box every 120 ms" (390, list closed), repeat 1 of my 84-run batch. Expected list `["OGN-265/298 x1"]`; actual `["OGN-200/298 x1"]` with the picker "Is this the right card?" open ("The name didn't match (name looks like Viktor, Herald of the Arcane)"). The `installScanLog` log (11 entries, kept at `C:\Users\Rayven\AppData\Local\Temp\claude\s\928088093787\scratchpad\scan-log-fail1.json`): t1840 band `GNIE65/298` (no snap); t1875 band `OGN 265/298` conf 45.7, dist 0 (right card, not confident, "reading"); t1926 **tight** `OGN * 200/298` conf 55, dist 0; t1952 band `DGNI66/208` conf 0 snaps OGN-166/298 dist 2; t1961 **tight** `OGN * 200/298` conf 55 again (frame 1930) → **lock OGN-200/298 "2 of 3"**; t2102 name check reads "Herald of the Arcane" → picker (SCAN-027 worked; SCAN-052 (a) leaves the guess on the list). So the cause is not the race H-1563 fixed: the tight crop misread 265 as 200 twice in a row with confidence 55, and 0.3.0's 2-of-3 locked it. Same symptom as try 1 (same card, wrong code), so H-1563's "never reproduced" does not hold. SPEC-020 0.3.1's SCAN-022 (agreeing reads must be of different filters) is aimed at this; whether the two tight reads count as one filter depends on which binarisation each tight read carries. Row H-1564 (builder, P0).

### Notes
- Nit, invisible: in `scan-decider.ts` the JSDoc of `checkName` ("Another card or no name, and the lock was not a confident exact code: the picker…") now sits above the new `nameConfirms` method; `checkName` has none. Fix with the next scan change.
- The fake camera's rules box moved to 82 to 91.5 % of the card's height (out of the name crop) and to rgb 160; a harness change, recorded in the Session Log.
- No phone measured (Open question 33).

## Retry 2

2026-12-15 · H-1561 (retry 2) + H-1563 (retry 1) + H-1564 (try 1) · PASS · commit 4a6f6ce9 (origin/dev 83428c18 merged in) · lint, build, unit (3799), 5 scan e2e files (190, AC61_ALL=1), 168 AC 61 repeats, real-print probe, L-001, L-002, L-003, L-007, L-019, L-020, L-027, L-029, L-030, L-033, V-008, V-009, V-011, V-012 · 0 failures

### Checks run
- **V-008:** `npm run lint` all files pass; `npm run build` exit 0; `ng test --watch=false` 233 files, 3799 tests passed. L-002: no `NG0` code, no unhandled error.
- **e2e (E2E_PORT 4397, `AC61_ALL=1`, 30.2 min):** `camera-scan-heat-h1561`, `camera-scan-filters-h1564`, `camera-scan-h1229`, `camera-scan-polish-h1274`, `camera-scan-left`: **190 of 190 passed** (ACs 24, 52, 57, 58, 61, 66 to 79). The What's new dialog did not disturb them (the seed carries `lastSeenRelease`).
- **L-027 / L-020:** `camera-scan-left -g "AC 61" --repeat-each=4`, twice: **84 of 84 and 84 of 84**. With the main batch, 189 AC 61 runs on this commit with no wrong card and no second count.
- **L-003 / L-007 (scripted):** all 69 MUST IDs of SPEC-020 are named in a test title; ACs 24, 52, 57, 58, 61 and 66 to 79 each are too. The logged sequence (tight `OGN * 200/298` at 55 twice) is replayed in `scan-watch.spec.ts`; nothing locks.
- **Pins and IDs:** SPEC-020 0.3.1 agrees in the spec, [[Spec Index]], [[Current State]], the brief, the UI Index and [[API Contracts]]; SPEC-020's own pins match the merged specs. No scan reference uses H-1500 to H-1504 any more (files, test titles, notes); the remaining live uses are dev's items.
- **L-029 / L-030 / V-011 / V-012:** no untracked file; 13 PNGs rewritten by the run restored; no Firebase or AWS import in `shared/scan/`; no `RGAPI-`.
- **Changed tests (ACs 46, 53, 62, `light` card): legitimate.** The code area of 50 real printings (Riot images from `data/cards.json`, all 6 sets, base, alt art, overnumbered, signed, special) was looked at: 50 of 50 print the code light on a darker ground. The `light` fake card is the realistic one; the dark-on-light default is not a real print. The AC 2 wait only settles the menu's close before a page load.

### Probe: real printings on the fake camera (validator's own, not committed)
- 50 real card images, shaking 1 %, real reader at its own confidence, up to 20 s each. HEAD: 46 right, 3 picker, 1 wrong variant, **0 stuck**. Dev's scan code: 46 right, 2 picker, 2 wrong variant.
- Every word forced to confidence 45: HEAD 39 right, 7 picker, 3 wrong, 1 stuck; dev 43 right, 6 picker, 1 wrong. The stuck card is `VEN-177/166` (187 right `adapt` reads, no name): row H-1566. One wrong lock was another card: `UNL-027` read as `UNL-022` by both filters, locked by 2 of 3, and the picker opened (AC 78's "the rule, not a defect").
- 10 alt-art cards, 10 runs each, own confidence: the base printing was added in 11 of 100 runs on HEAD and 11 of 100 on dev (the `a` missed). Not from this branch: row H-1567.
- An earlier pass of this probe stopped each card after 1.5 s (its picker selector matched the scan screen itself); its numbers are not used.

### Failures
- None against the Accept columns. Follow-ups filed: H-1566, H-1567 (spec-writer, P2).

### Notes
- Nit, invisible: `firstHit` in `scan-loop.ts` has two JSDoc blocks, the old one above the new one. Merge them with the next scan change.
- A confident misread still locks alone (SCAN-021); H-1565 asks RJ about it.
- No phone measured (Open question 33).
