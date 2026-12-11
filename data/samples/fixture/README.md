# Card data fixture (live shape)

`riot-contents.fixture.json` is a small cut of the **live** Riot `riftbound-content-v1` response
(`data.version` 1.5.21, saved 2026-12-08): 36 real card entries in the 6 live sets, unmodified, in the live
wrapper `{data:{game, version, lastUpdated, sets[]}, metadata}` (`brain/01-Research/Cards/Riot Content API Live Shape.md`, SPEC-001 0.5
CARD-009). Each entry is there for a SPEC-001 0.5 acceptance criterion; `generate.mjs` lists which.

The one change: `data.lastUpdated` is the fixture's own `2026-12-07T17:46:38.000000+00:00` (the live form with
microseconds and `+00:00`, SPEC-001 0.6.6 CARD-062; the live value is `...38.192749+00:00`), so the raw copy the ingest keeps in
`data/raw/` never overwrites the live one (CARD-042). Card data is Riot's and may be committed like `data/cards.json`
(ADR-0013); images are only relative `media[].url` values, never image files (CARD-005).

| Path | What it is |
|---|---|
| `riot-contents.fixture.json` | The fixture. `services/` tests read it (`services/test/helpers.ts`) |
| `generate.mjs` | Rebuilds it from a saved response: `node data/samples/fixture/generate.mjs <saved-response.json>` |
| `out/` | `npm run ingest:fixture` output (git-ignored) |

## Load it
From `services/`:

```
npm run ingest:fixture
```

This writes `data/samples/fixture/out/cards.json` (not the committed `data/cards.json`). To look at it through the
local `/api` server, run `npm run dev` with `DATA_DIR` pointing at a folder that holds it.

## History
Before H-943 (2026-12-08) this folder held an **invented** catalog (58 made-up printings, invented decks, a
collection and ban waves, made by `generate.py`) for UI work while the Riot key was pending. Those files were removed
with the move to the live shape; they are in git history. The placeholder art in `web/public/fixture-cards/` stays:
the generated test data (SPEC-013 TEST-011) still uses it.
