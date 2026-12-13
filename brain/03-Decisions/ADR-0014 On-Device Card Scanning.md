---
tags: [adr, cards, dependency, privacy]
status: accepted
date: 2026-12-11
---
# ADR-0014: On-Device Card Scanning (Tesseract.js, self-hosted, lazy-loaded)

## Summary
**Accepted (RJ, 2026-12-11, chat, answering "Approve ADR-0014: add Tesseract.js (Apache-2.0) for on-phone text reading, served from our own site and downloaded only the first time someone opens Scan cards?": "Approve (Recommended)").** To read the printed code on a card with the phone camera ([[Camera Card Scan]] SPEC-020, H-1102), add **one dependency, Tesseract.js v5** (Apache-2.0), run it **in the browser**, **self-host** its worker, core and English data with the app (no CDN), and load them **only when the player opens Scan cards**. Frames never leave the device. This ADR exists because RJ approves every ADR and a new dependency needs a reason (CLAUDE.md: "Don't add dependencies without a reason").

## Context
- **RJ, 2026-12-11, chat (H-1102):** "ok that plan works for me. You'll try to read some data on the card and the bottom left numbers/card number." and, after phone testing, "It looks to be good now. Let's implement it in the add your collections button."
- The throwaway spike `spikes/card-scan/` loaded Tesseract.js v5 from jsdelivr at runtime and was accepted by RJ. The spike is the reference behaviour; its code is not shipped.
- Facts ([[Adding Cards Sources]], as of 2026-12-09): Tesseract.js is Apache-2.0 and v5's files are 54 % smaller for English; its README gives **no download size or accuracy figure** (fact 6.4). `getUserMedia` needs a secure context and a permission prompt (6.1). `BarcodeDetector` is limited (Chrome Android only; iOS Safari off by default) and detects barcodes, not printed text (6.2, 6.3).
- Policy: assets must come from the Riot API (fact 2.1); scanning is not mentioned (fact 2.2); the H-011 App Note question is approved by RJ, with no answer yet. Art fingerprints are gray (fact 2.6).
- Constraints ([[Current State]]): free; Riot data only; no analytics or tracking ([[Privacy Notice Draft]]); a cloud OCR API would cost money and send photos away ([[Adding Cards Options]] option 3).
- Measured (RJ's phone logs, 2026-12-11, Chrome Android, 4K): OCR about 1.3 to 1.5 s per read before the last speedups ([[Camera Card Scan]] Open question 1).

## Options
- **A. Tesseract.js v5, self-hosted, lazy-loaded (recommended).** An npm dependency (and its worker, WebAssembly core and `eng` language data copied into the app's hosted files). Runs on the device. No third-party request when scanning. Cost: a download of unknown size, fetched once when Scan first opens, and a dependency to keep current.
- **B. Tesseract.js from a CDN** (the spike's way). Less to host, but a third party sees the player's IP address and browser when the scanner opens, the feature breaks if the CDN does, and the privacy notice would have to name it. Rejected for the shipped app.
- **C. A cloud OCR API.** Sends the player's photos away, costs money per call, needs a key. Rejected ([[Adding Cards Options]] option 3).
- **D. Artwork recognition (image fingerprints or a model, option 3b).** Cannot tell a signed or alt-art printing from the base without the code, needs fingerprints of Riot images (gray under the policy, fact 2.6) and a large model. Rejected ([[Adding Cards Options]] §3).
- **E. Native `BarcodeDetector`.** Not applicable: it reads barcodes and QR codes, not printed text, and none was seen on the two card fronts checked (fact 1.10, card backs not checked); support is partial (6.2, 6.3).
- **F. Another OCR engine (for example ONNX Runtime Web with a model).** Not researched beyond fact 6.5 (a model must be supplied, no sizes); not compared.

## Decision (accepted)
Option **A** (RJ 2026-12-11: "Approve (Recommended)", accepting it as written):
1. **Dependency:** `tesseract.js` v5 (Apache-2.0). Version pinned. The builder checks its licence file and its own dependencies' licences and reports them.
2. **Self-hosted:** the worker script, the WebAssembly core and the English trained data are served from the app's own origin (Firebase Hosting, ADR-0004), never from a CDN; the page makes no third-party request when the scanner opens (card images load from Riot's host, as elsewhere).
3. **Lazy:** these files are not in the main bundle and are not fetched by the Collection page. They are fetched when Scan cards opens, once per browser cache.
4. **On the device only:** no frame, crop or recognised text is sent, stored or logged ([[Camera Card Scan]] SCAN-080). The privacy notice says so ([[Privacy Notice Draft]] 0.9, approved by RJ 2026-12-11, "Approve (Recommended)", and "yep that works" for the chosen-camera sentence).
5. **Size:** as built (builder 2026-12-11, *default, proposed*): about **7.0 MB on first open** (worker 124 KB, core `wasm.js` about 3.9 MB with one of two variants fetched, `eng.traineddata.gz` 2.95 MB) from `/scan-reader/<version>/`, browser-cached after that; RJ decides if it is acceptable ([[Camera Card Scan]] Open question 2).
6. **Reversible:** the scan screen and the reader are the only users; removing the dependency removes the feature and nothing else.

## Consequences
- One new runtime dependency and a one-time download for people who use Scan.
- The build must copy the reader's assets into the hosted output and serve them with long cache headers; the Content Security Policy, if the project has one, must allow the worker and WebAssembly from its own origin.
- The privacy notice changes (0.8, approved by RJ 2026-12-11, "Approve (Recommended)"); the builder swaps its blocks into the page when the feature ships.
- Matching stays on the Riot card snapshot ([[ADR-0013 Card Data Snapshot]]); no new data source.
- Riot's answer to the App Note question may change the feature ([[Camera Card Scan]] SCAN-083, Open question 12).

## Links
[[Camera Card Scan]] · [[Adding Cards Options]] · [[Adding Cards Sources]] · [[Privacy Notice Draft]] · [[Decision Log]]
