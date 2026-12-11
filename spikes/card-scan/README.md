# Card scan spike (H-1102)

Throwaway prototype, **not part of the app**. A bare page that reads the printed code at the
bottom left of a Riftbound card (`OGN • 030a/298`) with the phone camera, snaps it to one of the
known printings, shows Riot's image of the match, and keeps scanning (RJ 2026-12-11: lock, add,
wait about 3 to 4 seconds, look for the next card). It logs every lock so we can measure the read
rate, wrong-match rate and time per card on ~50 real cards. See [[Adding Cards Options]] option 3.

Plain HTML + JS modules + CSS, no build step, no npm dependencies. Tesseract.js v5 (Apache-2.0)
and its English data load from jsdelivr at runtime. No Firebase SDK, no sign-in; the pending
list, settings and log live in the phone's localStorage only.

## Files
- `build-data.mjs`: makes `public/printings.json` from `data/cards.json` (code, name, type,
  variant, orientation, Riot image path for each of the printings).
- `public/index.html`, `public/css/app.css`, `public/js/app.js`: the page and the scan loop.
- `public/js/snap.js`: parse the OCR text and snap it to the nearest code (pure functions).
- `public/js/ocr.js`: guide box, crops for upright and turned cards, sharpness, crop + threshold, the Tesseract worker.
- `public/js/camera.js`: open the camera (up to 4K), lens list, continuous focus, tap to focus, zoom, manual focus, torch, capabilities readout.
- `test-snap.mjs`: sample strings through the snap logic.

## Rebuild the data (after the card snapshot changes)
```
node spikes/card-scan/build-data.mjs
node spikes/card-scan/test-snap.mjs
```

## Run locally
The camera needs a secure context; `localhost` counts.
```
npx --yes http-server spikes/card-scan/public -p 8090 -c-1
```
Open http://localhost:8090. A phone needs HTTPS, so test on the phone through the preview channel.

## Deploy to a preview channel (from the repo root)
```
firebase hosting:channel:deploy scan-spike --config spikes/card-scan/firebase.json
```
With `--config`, the Firebase CLI treats `spikes/card-scan/` as the project folder: `public`
resolves to `spikes/card-scan/public`, and the project comes from `spikes/card-scan/.firebaserc`
(`riftbound-deckbuilder`). Add `--project riftbound-deckbuilder` if you prefer to be explicit.

## Using it
1. Allow the camera. Hold the card **upright in the white box, about 20 to 30 cm away**
   (the box is 55% of the video height by default, so the card stays beyond the lens's
   minimum focus distance). Battlefields go in the same box, turned either way; no button.
2. Let it focus, or tap the video to focus there. The **Focus** bar shows the sharpness of the
   code strip; frames below the minimum are skipped without OCR.
3. It locks on one read when the code reads exactly (edit distance 0.3 or less, i.e. at most one
   O/0-style swap) **and** Tesseract is confident in those words (60 or more); otherwise when the
   same code reads on 2 of the last 3 reads. The phone buzzes, Riot's image shows, the card goes
   on the pending list, and a countdown runs (default 3.5 s). Swap in the next card.
4. Right after the lock the name is read. If it points at another card (or finds no name) and the
   code read was not a confident exact one, **"Is this the right card?"** opens: the guess first,
   then every printing of that card (base, alt-art, overnumbered, signed), every printing of other
   cards whose names matched and the runner-up codes (up to 9), **None of these** (opens Add by code) and **Skip** (adds nothing). Scanning waits while
   it is open; the pause starts after the choice.
5. **Name fallback** (round 6): once a sharp card has been in view 1.2 s without a lock, worker B
   reads the name area on 2 of 3 ticks, whatever the code band is producing. Code and name reads
   from the last 3 s are combined:
   - a code candidate (even a partial or low-confidence one) whose card name matches the name read
     locks at once (rule **code + name**), no picker;
   - a name match of 0.8 or more with no agreeing code opens the picker with every printing of
     that name. Name-only results never lock by themselves.
6. **Partial codes** (round 6): a read with a cut-short size ("SFD 203/2") or none ("SFD 203")
   and a plain number is matched against the start of the full codes (SFD-203/221), never against
   tokens and runes; only a T/R/SP-looking number ("SFD T03") goes to tokens and runes. A partial
   read never locks by itself: it needs the name to agree, or after 2.5 s (2 of the last 3 reads)
   the picker opens with that card's printings and the other close codes.
7. A card left in view is not added twice. A second copy of the same card is added once a read
   sees no code or another code between them, or the frame stays soft for 0.8 s (swapping cards
   does that). For name-only cards only a soft gap or another card counts.
8. Mark wrong matches with **Wrong** in the list, fix misses with **Add by code**.
9. **Export JSON / CSV** when done and share the file. The JSON includes what the camera reports,
   how often tracking worked, `stageSummary` (p50/p90 per stage: sharpness, frame grab + scale,
   binarisation and OCR per worker and job), `stages` (each tick) and `trackDrops` (why the
   tracked code spot was dropped each time).

## How a tick works
- Two Tesseract workers run side by side, each with its own canvas. Per tick:
  - worker A reads the preferred orientation (the read in progress, else the one that last
    locked): a tight crop where the code was last found, else the full band;
  - worker B takes a rotating second job: the band behind a tight read, the upright band in the
    other binarisations, the turned Battlefield bands, or (after 1.2 s without a lock, 2 ticks in
    3) the name.
  - The first hit wins. During the pause only worker A reads, to watch for the card changing.
- The bands are deliberately generous because a real card is rarely lined up with the box:
  upright, the bottom ~20% of the box plus 10% below it and the left 2/3; turned, a similar band
  along the long edge, reaching past the box. OCR reads bands as sparse text (page mode 11) and the
  code is searched for anywhere in the result.
- Crops are scaled so the code text is about 32 px tall (setting). On a 4K stream that means
  downscaling, which keeps OCR fast. Measurements are in the H-1102 report.
- Binarisation: 'otsu' (one threshold, background made white), 'flip' (the other polarity) and
  'adapt' (a local threshold: a pixel is text when it is 40 levels lighter than the mean around
  it). Otsu loses light text on light or busy art; 'adapt' read the code and name of all 18 Riot
  images tried, including every full-art one. A band keeps the binarisation that last found the
  code there until it misses; otherwise 'adapt' and 'otsu' take turns. The name read alternates too.
- Partial reads: see step 6. A read that drops the size ("RAD 167") is now a partial match to
  RAD-167/167, which can't lock without the name agreeing (the round-1 log case stays safe).
- Sharpness first (Laplacian variance of the band scaled to 64 px). Below the minimum (default
  15) the frame is skipped as clearly blurry. Under the video: resolution, sharpness and the raw
  text of the last read. Crop boxes are shown by default.
- Tracking: on a band hit, Tesseract's word boxes show where the code text is. Later ticks read a
  tight crop there first (pink box; 40% of the text height above and below, 15% of its length at
  each end), as a single line. After 1 tight miss worker A reads the band again and re-learns.
  Changing the guide size, zoom or camera resets it.
- Name area: the name banner sits at about 53–61% of the card height on Units, Spells and Gear
  and 66–73% on Legends (Riot images, OGN, SFD, RAD, UNL). Measured again in round 6 (OCR
  line boxes on Riot images): Legends 69–77% whether base, overnumbered or signed (OGN-247,
  OGN-265, OGN-299*, OGN-308, SFD-203, SFD-240, SFD-250); Units 52–62% whether base, alt-art,
  overnumbered or special (OGN-001, OGN-030a, RAD-020a, RAD-SP1). The code line is at 96–98%, left
  5–28%, on every printing where it was found. No variant moves the name, so the area is 50–80% of
  the box (was 50–77%, which clipped Legends' 77% line when the card sat a little low). Each OCR line, and each pair of lines,
  is matched against every card name.

## Camera controls (shown only when the phone offers them; built for Chrome on Android)
- Continuous autofocus is switched on where `focusMode` offers it; tap to focus uses
  `pointsOfInterest` with single-shot focus, then goes back to continuous.
- **Zoom** slider (hardware zoom), default 2× when the range allows.
- **Camera** picker (back cameras from `enumerateDevices`), remembered. On first run, if the
  browser opened an ultra-wide lens (by its label), the page switches to another back camera.
- **Manual focus** slider when `focusDistance` and manual focus are offered.
- The Debug panel shows the camera label, settings and capabilities. On iOS Safari most of these
  are missing and the controls stay hidden.

Settings: guide size, min sharpness, soft-gap time, pause seconds, reads to lock, max edit
distance, exact-lock distance and confidence, tight-miss limit, code and name text height,
name-fallback trigger and threshold, camera resolution, name threshold, crop rectangles, show
crops.
