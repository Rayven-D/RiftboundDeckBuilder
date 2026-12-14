---
tags: [loop, validation]
updated: 2026-12-10
archived: true
archived_on: 2026-12-13
---
# Validation H-956 H-1131 H-1132

2026-12-10 · H-956, H-1131, H-1132 · FAIL · lessons L-001, L-007, L-011, L-016, L-019 applied; services vitest 133/133, services tsc and eslint clean, web `ng test` 3120/3120 (198 files); data and spec scans; real-browser probe on the live snapshot · failures: 3 (H-1133, H-1134, H-1135)

## Checks
- **H-1132 / AC 15 (PASS):** `data/cards.json`: `source.apiVersion` 1.5.21, `source.mediaBaseUrl` `.../riftbound/1.5.21/`, `OGN-205a/298` `art.fullUrl` = `https://map.rgpub.io/public/riftbound/1.5.21/media/en/ogn205a298card_image_mockup.png`; all 1,415 printings use `/1.5.21/`, none `/latest/`; `catalogVersion` and `fetchedAt` unchanged versus HEAD; diff otherwise only the url lines. `normalize.test.ts` AC15 test covers 1.5.21, 1.5.22, `RIOT_MEDIA_BASE_URL=https://example.test/` winning, two runs equal.
- **CARD-072 code scan (PASS):** no image `fetch()`, `getImageData`, `toDataURL`, `drawImage`, `createImageBitmap` in `web/src` (only `friend-view.service.ts` `fetch` method, not an image). **CARD-072 test traceability (FAIL, H-1135):** no test title names it.
- **L-016 browser probe (PASS):** Playwright on `ng serve`, real snapshot seed (`real-cards.ts`, temporary spec, removed): at 1440, 70 of 71 images were rgpub and all 70 loaded; at 390, 60 rgpub, 48 loaded (the rest lazy, below the fold); 63 requests to rgpub, 0 not `/1.5.21/`, 0 `/latest/`, 0 failed; 0 `/api` requests; console errors only `net::ERR_FAILED` from the blocked Firebase calls, none for rgpub and none CORS. Server on port 4390 stopped.
- **L-001 (PASS with note):** scripted scan of Depends-on and `pins:` lines: Collection Import, Deck Import, Deck Legality, My Collection, Physical Copies, Trades, Wishlist, Your Decks (frontmatter and line 87) all pin 0.6.7; Spec Index SPEC-001 0.6.7; API Contracts 1.69 cites 0.6.7. Superseded SPEC-008 pins 0.4.2 and Tournament Deck Catalog has an unversioned link (both pre-existing, not new). Prose: Deck Legality 0.8.9 "Pin SPEC-001 0.6.6 unchanged" and its Spec Index row are stale (in H-1134).
- **L-019 (PASS):** edited Depends-on lines balanced (Collection Import 14/14, Deck Import 13/13, Deck Legality 1/1, My Collection 13/13, Physical 59/59, Trades 24/24, Wishlist 64/64).
- **L-011 (PASS):** 0.6.7 states no RJ words; every clause is *default, proposed*; source facts are research facts; Open question 25 carries no RJ label; Summary 0.6.7 paragraph and the Index cell agree.
- **L-007 (FAIL):** scripted grep of the 62 MUST IDs of SPEC-001 against test titles: unnamed CARD-001, 003, 007, 023a, 027, 040, 046, 047, 051, 057, 071 (pre-existing, in the "process-only or covered by AC" set; not re-filed) and **CARD-072** (new, testable; H-1135).
- **H-1131 (FAIL, H-1134):** Open question 25 and CARD-055/072/AC 15 are correct; the Summary Images bullet still says the base is `latest/`.
- **H-956 (FAIL, H-1133):** facts in L28 and Open question 1 are sourced, dated, header facts credited to the coordinator's curl, `unverified` items listed with reasons. But frontmatter `as_of` is still 2026-12-09 and `sources:` lacks the versioned path and the header check; line 45 Images bullet still names `latest/`.
- **L-002:** no NG0 or unhandled error seen in the unit tail (green, 198 files).

## Not run
No Riot API calls were made. The 404 controls and header facts of H-956 were not re-fetched (no outbound calls to rgpub beyond the app's own image loads).

## Retry 2
2026-12-10 · H-956, H-1131, H-1132, H-1133, H-1134, H-1135 · PASS · lessons L-001, L-002, L-007, L-011, L-019 applied (L-016 probe not rerun: code unchanged since try 1); web `ng test` full run 199 files, 3122/3122, no NG0; no Riot API calls · failures: none

- **H-1135 / L-007 (PASS):** `card-image-plain-img.spec.ts` has two `it(` titles starting `CARD-072` (no canvas read, `fetch()` or `.get()` of an image address in `web/src`; card art renders the rgpub address as a plain `<img src>`). Both pass in the full run. eslint on the file: clean.
- **H-1133 (PASS):** research note frontmatter `as_of: 2026-12-10`; `sources:` now lists the versioned path `.../riftbound/1.5.21/`, the PNG and the coordinator's `curl -sSI` header facts with date; Summary and L28 and Open question 1 carry the versioned and header facts.
- **H-1134 (PASS):** Card Data Model Summary Images bullet now says `<data.version>/` (`latest/` before 0.6.7) and names CARD-072. Deck Legality 0.8.9 says "Pin SPEC-001 0.6.7 (was 0.6.6; no legality effect)"; its Spec Index row says "SPEC-001 0.6.7 (was 0.6.6". The remaining "Pin SPEC-001 0.6.6/0.6.4/0.6.3" strings are in Previous-version history only.
- **L-001 (PASS):** scripted scan (joined wrapped lines) of Depends-on and `pins:` for SPEC-001: all live consumers 0.6.7; Physical Copies' "0.5" and Shared Cards' "0.4.2" are SPEC-014 history and a superseded spec (pre-existing).
- **L-019 (PASS):** edited Depends-on lines balanced: 14/14, 13/13, 1/1, 13/13, 59/59, 24/24, 64/64.
- **L-011 (PASS):** no RJ label added to 0.6.7 text or the new notes; clauses stay *default, proposed*.
- **NOTE (no row):** `card-image-plain-img.spec.ts` lacks `/// <reference types="node" />` (the other `node:fs` specs have it). Run alone with `ng test --include=...` it fails to compile (TS2591 on `node:fs`, `node:path`, `process`); in the full run it compiles and passes. Add the reference line when next touched.
