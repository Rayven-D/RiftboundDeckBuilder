---
tags: [research, scan, performance]
area: app-performance
status: unverified
as_of: 2026-12-14
sources:
  - url: web/src/app/shared/scan/ (scan-loop.ts, scan-jobs.ts, scan-tuning.ts, scan-reader.ts, image-ops.ts, scan-camera.ts, scan-screen.ts) at origin/dev ca096683
    tier: code
  - url: Playwright measurements, desktop Chromium headless, this PC (32 threads), 2026-12-14 (scripts and raw JSON in the session's shared notes folder, not committed)
    tier: measurement
  - url: "[[Camera Card Scan]] Open question 1 (RJ's S24+ logs 2026-12-11: OCR about 1.3 to 1.5 s per read, 4K stream)"
    tier: project
  - url: https://par.nsf.gov/servlets/purl/10358906
    tier: academic
  - url: https://arxiv.org/pdf/1705.04352
    tier: academic
  - url: https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/docs/performance.md
    tier: official
---
# Scan Heat Investigation (2026-12-14)

## Summary
> RJ asked: "Is it the constant camera being on or the dual processing". **Mostly the processing, and the camera adds to it.**
> - **Biggest cause:** the text reader (Tesseract.js on WebAssembly) runs back to back on **two workers**, with no rest between reads. On RJ's phone a read takes about 1.3 to 1.5 s, so in practice **two big CPU cores run at 100 % for the whole scan**. That includes while a card is locked and still in view, and whenever the camera sees any sharp text that never locks.
> - **Second:** the camera asks for **4K** (3840 x 2160). In the desktop proxy, a 4K preview alone cost about 6 times the CPU of 1080p, before any processing.
> - **Third:** the sharpness check grabs a crop of that 4K frame on the main thread **on every animation frame** (60 times a second, more often than the camera even delivers frames). It also does this while both workers are busy. On desktop that is 5.6 ms per grab at 4K, against 2.3 ms at 1080p.
> - The "dual processing" is not two pipelines per frame. It is two OCR workers reading different crops in parallel, plus the sharpness gate. Doubling the workers doubles the heat for, at best, a faster lock.
> - Measured on desktop Chromium with fake cameras; **phone numbers are an estimate**. Top fixes and their spec impact are under Impacts.

## How it works today (code at origin/dev ca096683, 2026-12-14)
| # | Fact | Source | As of |
|---|---|---|---|
| 1 | Camera request: rear, `width/height ideal 3840 x 2160`, **no frame-rate constraint**, no zoom; the torch is only a toggle. | `scan-tuning.ts:17`, `scan-camera.ts` `cameraConstraints()` | 2026-12-14 |
| 2 | Loop pacing: `ScanLoop.run()` ticks, then `await nextFrame()` (requestAnimationFrame, about 60/s), with no other throttle. It sleeps only while the page is hidden, while warming, while the picker is open, or with no video. | `scan-loop.ts:174`, `:190` | 2026-12-14 |
| 3 | Every tick first runs the **sharpness gate**: `drawImage` of the code band from the live video into a 64 px canvas (`willReadFrequently`), `getImageData`, then a Laplacian variance. **It runs before checking for a free worker** (`:215` before `:220`), so it also runs while both workers are busy (then `sleep(15)` + rAF). | `scan-loop.ts:215-221` | 2026-12-14 |
| 4 | When the gate passes, up to **2 OCR reads start in parallel**, one per free worker (`SCAN_TUNING.workers = 2`). Worker A reads the preferred orientation: the tracked spot (psm 7) or the whole code band (psm 11, sparse text). Worker B rotates through the other binarisations, the turned Battlefield bands and, after 1.2 s without a lock, the name area (psm 6) on 2 ticks in 3. | `scan-jobs.ts`, `scan-tuning.ts:52,99` | 2026-12-14 |
| 5 | Each read: `drawImage` (rotate + scale) into a canvas, `getImageData`, grayscale + Otsu or adaptive threshold (an integral image, pure JS on the **main thread**), `putImageData`, then `worker.recognize(canvas)`. Tesseract.js copies the canvas pixels into its worker. The crop is scaled so the code text is 32 px tall, so its size **does not depend on the camera resolution**: band about 866 x 569 px (0.49 Mpx), name about 573 x 320 px. | `scan-loop.ts` `preprocess()`, `scan-geometry.ts` `bandScale/nameScale`, `image-ops.ts` | 2026-12-14 |
| 6 | The OCR is Tesseract.js 5.1.1 in **Web Workers** (WASM, LSTM, SIMD where available): CPU only, no GPU or WebGL anywhere in the scan. | `scan-reader.ts` | 2026-12-14 |
| 7 | **States that stop the work:** page hidden (camera stopped, SCAN-017), the picker open, the camera menu open, the import review (camera stopped), Close. **States that do not:** the 3.5 s pause after a lock (worker A keeps reading: `scan-jobs.ts:44`); after the pause, a card **still in view** ("Added. Next card.", same-card) gets the full two-worker reads; the list tray open on a phone; any sharp scene that never locks (a playmat, a box, a binder page). | `scan-loop.ts:174`, `scan-screen.ts` `isHidden()`, `scan-jobs.ts:44`, `scan-decider.ts:343-366` | 2026-12-14 |
| 8 | An empty, flat or blurry view is stopped by the gate (no OCR), but the gate itself still grabs a frame 60 times a second. | `scan-loop.ts:215-218` | 2026-12-14 |

## Measurements (desktop proxy, 2026-12-14)
Setup: `ng serve` dev build, Playwright Chromium headless on a 32-thread desktop. **(A)** The app with the project's fake camera (`e2e/fake-camera.ts`: a 1920 x 1080 canvas stream at 20 fps with a synthetic card), 390 x 844 viewport, real self-hosted Tesseract. Per-page metrics: CDP `Performance.getMetrics` TaskDuration (main thread), Tesseract job round trips timed by wrapping `Worker`, and canvas calls timed by wrapping `CanvasRenderingContext2D`. **(B)** Camera only: Chromium `--use-fake-device-for-media-stream` into a bare `<video>`, CPU of that one browser's process tree. The whole-machine "Chrome CPU" figure in run A is **discarded**: it also counted other sessions' Playwright browsers running at the same time.

**(A) Scan screen, per state (about 13 to 19 s each)**
| State | OCR reads/s | Median read | Worker busy (sum of 2) | Main thread busy | Frame grabs/s (gate + crops) |
|---|---|---|---|---|---|
| Collection page, scanner closed | 0 | | 0 % | 0.8 % | 0 |
| Scanning, empty flat table (gate stops it) | 0 | | 0 % | **15 %** | 60 (124 ms/s in `drawImage`) |
| Scanning, sharp text that never locks | **26** | 44 ms | **108 %** | 30 % | 40 (+10.6 Mpx/s `getImageData`) |
| Card locked and **still held** (pause, then same-card) | **28** | 31 ms | **84 %** | **46 %** | 47 |
| List tray open, sharp text in view | 29 | 41 ms | 107 % | 30 % | 44 |
| Picker open | 0 | | 0 % | 1 % | 0 |
| Page hidden | 0 | | 0 % | 0.3 % | 0 |

No long tasks (>50 ms) on desktop in any state.

**(B) Camera only (one isolated browser, cores busy over 15 s)**
| Requested | Blank page | Preview only | Preview + sharpness-style grab every frame | Cost per grab |
|---|---|---|---|---|
| 3840 x 2160 | 0.00 | **0.64** | **1.57** | **5.6 ms** |
| 1920 x 1080 | 0.00 | 0.11 | 0.28 | 2.3 ms |
| 1280 x 720 | 0.00 | 0.06 | 0.11 | 0.9 ms |

Caveats: Chromium's fake device draws its frames in software, so (B) overstates what a phone's hardware camera pipeline (ISP) costs. It shows the scaling, not phone watts. Desktop OCR is about 30 to 45 times faster than RJ's phone (31 to 44 ms here, against 1.3 to 1.5 s in RJ's S24+ logs, [[Camera Card Scan]] Open question 1).

## What this means on a mid-range phone (estimate, inferred)
- **OCR:** reads take about 1.3 to 1.5 s on an S24+ (a flagship), more on a mid-range phone, so the loop is never short of work. Both workers are busy almost 100 % of the time: **two CPU cores pinned for the whole scan**, and one or two during the pause and the same-card watch. Sustained multi-core WASM load is the classic way to hit thermal throttling within a few minutes, and throttling makes each read slower, which feels like the scanner getting worse. *Inferred from the code and the timings, not measured on a phone.*
- **Main-thread pixel work:** the preprocessing (grayscale, adaptive threshold, about 0.5 Mpx per read) is fast on desktop. On a phone it is perhaps 10 to 30 ms per read, which is small next to the OCR.
- **Camera at 4K:** sensor and ISP power generally scale with the pixels read out (NSF paper, a 960p → 480p drop cut system energy per frame by 70 % in a robotics setup; arXiv 1705.04352: sensor and ISP power are of the same order). A 4K stream also means 8.3 Mpx frames composited into the `<video>` and sampled by every `drawImage`. *Direction only; no published phone measurement isolates 4K against 1080p preview (searched 2026-12-14).*
- **The gate:** 60 grabs/s from a 4K frame, many of them repeats of the same camera frame (the camera delivers 30 fps or fewer). On a phone each grab is plausibly 10 to 20 ms of GPU-to-CPU readback, which alone could keep a third to all of a core busy. *Estimate: 5.6 ms desktop × an assumed 2 to 4 times slower phone.*

## Answer to RJ, ranked by likely heat
1. **Processing: continuous two-worker OCR** (Tesseract WASM), including while a card is locked and still held, and on any sharp scene that never locks. Likely well over half of the heat.
2. **Camera at 4K, uncapped frame rate.** About 6 times the preview cost of 1080p in the proxy, plus every grab costs more.
3. **The 60 Hz sharpness gate on the main thread**, which also runs while both workers are busy. Most of these grabs are wasted.
4. Small: preprocessing and `getImageData` copies (about 13 ms/s on desktop), the countdown timer, and the UI.

So: it is not the camera merely being on. It is the reader that never rests, made worse by the 4K stream and the per-frame grab. Picker open, page hidden, review and Close already stop everything.

## Proposed fixes, ranked (for spec-writer and builder; nothing changed here)
| # | Fix | Expected effect | Risk to accuracy or speed | Spec change? |
|---|---|---|---|---|
| 1 | **Stop OCR while a card is locked or still in view.** During the pause and the same-card watch, detect "card left" with the cheap 64 px band check (a sharpness or frame-difference change), not with OCR reads. | Removes most OCR during the 3.5 s pause and while a card sits in the box; the desktop proxy did 28 reads/s in that state. | Card-gone detection changes (SCAN-028's `goneReads` rule is read-based); a misread repeat guard (H-1271, H-1276) needs re-checking. | **Yes**: SCAN-028, SCAN-030 ("a light watch") |
| 2 | **Cap the OCR rate**: one worker on phones (or `hardwareConcurrency`-based), or a minimum gap between reads (for example at most 2 to 4 reads/s in total), and back off further (for example 1 read/s) after about 10 s with no lock. | Halves the pinned cores, or more; the biggest steady-state win. | Slower first lock, mainly for name-fallback and Battlefield cards (worker B carries those). Needs timing on RJ's phone (Open question 1 has no target yet). | **Yes**: SCAN-032 (two workers), SCAN-100 tuning values |
| 3 | **Fix the gate's pacing**: check for a free worker before `sharpnessOf`, and pace the gate on `requestVideoFrameCallback` (once per new camera frame) or at most 10 to 15 times a second. | Removes about 45 to 60 wasted 4K grabs a second on the main thread. | None expected: the gate only decides whether to read. | No (implementation detail under SCAN-029) |
| 4 | **Cap the frame rate** (`frameRate: { ideal: 15, max: 30 }`), and **try 2560 x 1440** instead of 4K on RJ's phone. | Less sensor and ISP work and lighter frames. Resolution is the bigger lever (6 times in the proxy). | Frame rate: low risk (OCR needs a few frames a second; the preview looks a bit less smooth). Resolution: at 1440p the code text is about 14 px tall in the stream against 21 px at 4K; it is upscaled to 32 px, so small light codes may misread more. Must be tested on cards; 1080p (about 11 px) is likely too low. | **Yes**: SCAN-032 ("up to 3840 x 2160"); the frame-rate cap is new scan behaviour |
| 5 | **Pause after inactivity**: no lock for, say, 30 to 60 s → stop the reader (and optionally the camera) and show "Tap to keep scanning". | Stops a forgotten scanner from cooking the phone. | One extra tap after a long gap. | **Yes**: new requirement and strings (SCAN-0xx), ui-engineer view |
| 6 | Reuse buffers: keep the gray and integral arrays and one `ImageData` per slot instead of allocating per read; skip `putImageData` and hand Tesseract the binarised pixels directly. | Small: less GC churn and a few ms per read on a phone. | None. | No |
| 7 | GPU or WebGL for preprocessing. | Little: preprocessing is not the hot part, and Tesseract cannot use the GPU. | Complexity. | Not recommended |

**RJ's words (2026-12-14, chat, verbatim):** "We can probably cut down on a lot of it right? Lower resolution, maybe even 15 frames or the lowest frame rate and fixing the cores issues", then "Let's do 1440. But frame rate 15  should be good, no?" Read as: camera request 2560 x 1440 (fix 4), a 15 fps frame rate, and the core fixes (1 to 3); taken as RJ's direction, with the exact values and rules *default, proposed* until spec-writer writes them into SPEC-020. 15 fps rather than the lowest: the reader needs only a few frames a second, and below about 15 the preview gets choppy and harder to aim (*default, proposed*).

**Top 3 by heat saved for the risk:** 3 (no risk, no spec change), then 1, then 2 (with 4 as the follow-up test on RJ's phone).

## The lag after the countdown (code read 2026-12-14, timings estimated)
RJ, 2026-12-14: "I also notice a small lag between the tmer ending and it scanning a card again. Could we speed up that time?" Three causes in the code:
1. **Reads during the pause do not count towards the next lock.** `ScanDecider.noteCode` and `noteName` ignore reads unless the phase is `scanning`, `handle()` returns `paused` before it keeps a read, and `endPauseIfDue` clears the evidence (`scan-decider.ts:262-266`). So a card swapped in during the countdown starts from zero when the countdown ends.
2. **A swapped card still counts as "the last card in view"** until 3 code reads over at least 0.8 s miss its code (`goneReads`, `goneMs`). During the pause only one worker reads (`scan-jobs.ts:44`), about 2 reads in 3.5 s on RJ's phone, so that may not be met in time. Until then the new card needs **2 sure reads in a row** instead of 1 (`lockRule`, `scan-decider.ts:457-462`).
3. **Read time:** 1.3 to 1.5 s per read on RJ's S24+ ([[Camera Card Scan]] Open question 1), so 1 or 2 extra reads add about 1.5 to 3 s after the countdown. *Estimate from the code and those timings, not measured on the phone.*
**Proposed fix (fits the heat fix):** the cheap picture check sees the swap within a frame or two. Both workers then read the new card during the countdown, those reads count, and the lock fires the moment the countdown ends. The 3.5 s pause stays. Filed as H-1560 (spec-writer).

## Conflicts / uncertainties
- No phone was measured; the phone figures are inferred from RJ's 2026-12-11 read times and the desktop proxy. A real check: RJ scans for 5 minutes before and after a fix, with Chrome remote debugging (`chrome://inspect` → Performance), noting read times and whether the phone throttles.
- The fake camera's synthetic card is not a real card under real light; read counts per second depend on the scene.
- The proxy's whole-machine CPU numbers in run A were polluted by other browsers and are not used.

## Impacts
- [[Camera Card Scan]] (SPEC-020): SCAN-028, SCAN-030, SCAN-032, SCAN-100 and a possible new inactivity rule (fixes 1, 2, 4, 5). Fix 3 and fix 6 fit inside the current spec.
- [[ADR-0014 On-Device Card Scanning]]: unchanged (on-device Tesseract stays); only how often it runs changes.
