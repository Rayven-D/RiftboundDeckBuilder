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
   O/0-style swap), otherwise when the same code reads on 2 of the last 3 reads. No name read is
   needed: the name is read right after the lock, only to add a "Name looks like X" flag. The lock
   rule is logged. Then the phone buzzes, Riot's image shows,
   the card goes on the pending list, and a countdown runs (default 3.5 s). Swap in the next card.
4. A card left in view is not added twice. A second copy of the same card is added once a read
   sees no code or another code between them, or the frame stays soft for 0.8 s (swapping cards
   does that).
5. Mark wrong matches with **Wrong** in the list, fix misses with **Add by code**.
6. **Export JSON / CSV** when done and share the file. The JSON includes what the camera reports.

## How a tick works
- The upright code band is deliberately generous: the bottom ~20% of the box plus 10% below it,
  and the left 2/3, because a real card is rarely lined up with the box. OCR reads it as sparse
  text (page mode 11) and the code is searched for anywhere in the result. The crop is upscaled so
  the code text is about 48 px tall. If one threshold polarity finds no code, the other is tried.
- Sharpness first (Laplacian variance of the band scaled to 64 px). Below the minimum (default
  15) the band is skipped as clearly blurry. Under the video: resolution, sharpness and the raw
  OCR text of the last read. Crop boxes are shown by default.
- Tracking: on a band hit, Tesseract's word boxes show where the code text is. Later ticks first
  OCR a tight crop there (pink box; 40% of the text height above and below, 15% of its length at
  each end), as a single line. After 2 tight misses in a row it reads the full band again and
  re-learns. Changing the guide size, zoom or camera resets it.
- OCR the code band in the orientation of the read in progress (else the one that last locked).
  On a miss, try one other orientation: upright, or a landscape card turned clockwise (its code
  then runs down the box's left edge, at the top) or counter-clockwise (up the right edge, at the
  bottom). The crop is turned upright before OCR. A turned read must match a landscape printing
  and an upright read a portrait one.
- After a lock, the name area of the locked frame (turned the same way) is OCR'd on the next loop
  turn, as a cross-check for the flag only.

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
distance, name threshold, portrait crop rectangles, show crops.
