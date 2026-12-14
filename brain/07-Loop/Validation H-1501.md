---
tags: [loop, validation]
---
# Validation H-1501

2026-12-14 · H-1501 · FAIL · commit bed21286 · lint, build, unit (3714), 4 scan e2e files (179 tests, AC61_ALL=1), L-020/L-027 repeats on HEAD and base, L-001, L-003, L-007, L-025, L-029, L-030, L-032, V-008, V-009, V-011, V-012 · 1 failure

## Checks run
- **V-008:** `npm run lint` all files pass; `npm run build` exit 0; `ng test --watch=false` 228 files, 3714 tests passed. L-002: no `NG0` code, no unhandled error in the output.
- **e2e (E2E_PORT 4371, `AC61_ALL=1`, one worker, 29.1 min):** `camera-scan-heat-h1501`, `camera-scan-h1229`, `camera-scan-polish-h1274`, `camera-scan-left`: 178 passed, **1 failed** (see Failures). All 19 heat tests (ACs 66 to 75) passed; ACs 52, 57, 58 passed; AC 61 failed once.
- **L-020 / L-027 repeats:** the failing test's 6 OGN-265/298 shaking runs (3 spots, list open and closed) with `--repeat-each=4`: HEAD 24 of 24 passed; base 4b45ea42 (scan code and e2e checked out in this worktree, then restored) 24 of 24 passed. Total on HEAD: 1 wrong card in 25 runs; base 0 in 24.
- **L-003 / L-007 (scripted):** all 69 `| SCAN-nnn | MUST |` IDs of SPEC-020 0.3.0 are named in an `it(`/`test(`/`describe(` title; none unnamed. ACs 66 to 73 and 75 are named in unit and e2e titles; AC 74 only in e2e titles (its unit tests are named SCAN-114).
- **L-025:** API Contracts header `version: 1.81`, the section line and the changelog entry v1.81 agree; v1.81 is not used on `origin/dev` (1.80). PASS.
- **L-032:** scripted grep of `3840`, `2160`, `4K` in live notes: only history lines (SPEC-020 SCAN-032/107, AC 24/49 history, Open questions 1/26), the research note (as of its date) and done board rows. The contract heading and body now both describe 0.3.0 (camera request, retry line, SCAN-110 to SCAN-115). PASS.
- **L-001:** no spec version or pin changed by this commit; API Contracts pins SPEC-020 0.3.0, which matches the spec. PASS.
- **L-029:** `git ls-files --others --exclude-standard` empty; `scan-watch.ts`, `scan-watch.spec.ts`, `camera-scan-heat-h1501.e2e.ts` are tracked. PASS.
- **L-030:** the e2e run rewrote 13 PNGs under `brain/07-Loop/` (H-1229-*, H-1250, H-1252, H-1266-*, H-1268-*); restored with `git checkout`. Tree clean apart from this note and the board.
- **V-009:** wikilinks added in API Contracts and the Session Log resolve. **V-011:** no Firebase or AWS import in `shared/scan/`. **V-012:** no `RGAPI-` in tracked code.
- **Report:** before and after reader calls per second given for the held card (28.3 to 0) and no-lock (26.5 to 13.2 burst; 0.96 in the rest) states, fake camera, desktop; raw JSON present at the path given; "No phone was measured" stated in the Session Log. PASS.
- **Tuning and choices vs SPEC-020 0.3.0:** `picture.otherAbove` 12, `backBelow` 6, `checks` 3, `restAfterMs` 10000, `restGapMs` 1000, `gateHz` 15 match the SCAN-100 table. `shiftPx` 3 (best of shifts up to 3 px) and `frameWaitMs` 250 are additions SCAN-100 lets a builder make and record; both are recorded in the report, API Contracts v1.81 and `scan-tuning.ts`. Same-card read after a warm-up holds again (fits SCAN-110 "for as long as the same card stays"); a card that left (0.8 s soft) in the pause then a sharp picture starts reads (SCAN-110 (b), SCAN-112 (b)); the gate in every pause is the picture check SCAN-030/SCAN-114 allow; `hold = false` is used only by `scan-decider.spec.ts` (production `scan-screen.ts` uses the default). No contradiction found: no spec-drift row.

## Failures
- **test-fail (L-027, Accept AC 61):** `camera-scan-left.e2e.ts:144` "OGN-265/298 held 20 s at spot 2 while it shakes up to 1 % of the box every 120 ms" (390, list closed). Expected list `["OGN-265/298 x1"]`; actual `["OGN-200/298 x1"]` (a wrong card at the first lock). 1 of 25 HEAD runs, 0 of 24 base runs. Row H-1503 (builder, P0).

## Notes
- Burst read rate on the desktop proxy halved (26.5 to 13.2 reads/s; worker busy 108 % to 53 %): the loop now awaits the reads and then the next camera frame (`scan-loop.ts` tick, `nextVideoFrame`), so with ~44 ms reads each worker idles up to a frame. SCAN-113 (a) says "full speed, as before"; on RJ's phone (1.3 to 1.5 s reads, 67 ms frames) the cost is estimated at about 5 %. Not filed; AC 68/69 lock times pass.
- The SCAN-028 (b) unit suite now runs with `hold = false` (the fallback path); the held path is covered by `scan-watch.spec.ts` and the e2e.
- No phone measured (Open question 33).
