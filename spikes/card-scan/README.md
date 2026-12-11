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
- `public/js/ocr.js`: guide box, crop + threshold, the Tesseract worker.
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
1. Allow the camera. Hold the card inside the white box; the orange box is the code strip,
   the blue box the name area (turn on **Show crops** in Settings to see them).
2. When the same code reads on 2 ticks in a row it locks: the phone buzzes, Riot's image shows,
   the card goes on the pending list, and a countdown runs (default 3.5 s). Swap in the next card.
3. A card left in view is not added twice. A second copy of the same card is added once a read
   sees no code or another code between them (swapping cards does that).
4. Mark wrong matches with **Wrong** in the list, fix misses with **Add by code**.
5. **Export JSON / CSV** when done and share the file.

Settings: pause seconds, reads to lock, max edit distance, name threshold, crop rectangles for
portrait and landscape cards (use **Card: landscape** for Battlefields), show crops.
