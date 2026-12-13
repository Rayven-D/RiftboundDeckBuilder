# services/: Riftbound Deck Builder API and card pipeline

TypeScript (strict, ESM) on Node's built-in `http` module. No runtime dependencies; dev
dependencies are only TypeScript, `@types/node`, Vitest, ESLint and typescript-eslint.
Built from SPEC-001 0.5 (`brain/02-Specs/Card Data Model.md`, the live Riot payload); the UI contract is
`brain/05-Services/API Contracts.md`.

## Requirements
- **Node 22.18 or newer** (`node -v`). The scripts run the `.ts` sources directly with Node's
  built-in type stripping, and read `.env` with `--env-file-if-exists`. No `tsx`/`ts-node`.

## Run it on Windows (PowerShell)
```powershell
cd services
npm install
npm run ingest:cards      # calls the Riot API with RIOT_API_KEY from ..\.env
npm run dev               # API on http://localhost:3000/api (restarts on file changes)
```
Then open `http://localhost:3000/api/health`. The web app does **not** call this API: it reads the
committed snapshot `data/cards.json` as a lazy chunk of its build (ADR-0013), so the server is for local
use and tests only and is not hosted. The ingest rewrites `data/cards.json` (a tracked file): commit it
only after a live ingest. `npm run ingest:fixture` writes to `data/samples/fixture/out/` instead, so it never
touches the committed snapshot. The Angular dev server no longer proxies `/api` (removed in H-949). CORS still
allows `http://localhost:4200` when `NODE_ENV` is `development` (the default), for direct calls.

### How the config finds `.env`
Every script runs `node --env-file-if-exists=../.env ...`. npm always runs scripts from
`services/`, so `../.env` is the **project-root** `.env` (the one next to `CLAUDE.md`). If it is
missing, Node prints a notice and continues. Variables already set in the shell win over `.env`.
All settings are environment variables (see the root `.env.example`):

| Variable | Default | Used by |
|---|---|---|
| `RIOT_API_KEY` | none | `ingest:cards` only. Sent only as the `X-Riot-Token` header; never logged, returned, or written to disk. |
| `RIOT_REGION` | `AMERICAS` | `AMERICAS`, `ASIA` or `EUROPE` (any case) |
| `PORT` | `3000` | API server |
| `DATA_DIR` | `<project>/data` | snapshot folder (a relative path is resolved from `services/`) |
| `RIOT_MEDIA_BASE_URL` | `https://map.rgpub.io/public/riftbound/<data.version>/` (e.g. `1.5.21`) | base address of Riot's relative `media[].url` (SPEC-001 CARD-055; host confirmed by RJ 2026-12-09). Unset = the default. Another value overrides it; an explicit empty value (`RIOT_MEDIA_BASE_URL=`) writes every image URL as `null` (the app shows its placeholder). The join always uses exactly one `/`. The shown image is `card_image_mockup`, the full card face (`art.fullUrl`, `art.thumbnailUrl`); `illustration` is kept as `art.illustrationUrl` (art only, `null` when absent). Images are linked, never downloaded (CARD-005). |
| `NODE_ENV` | `development` | enables CORS for `http://localhost:4200` |

Development keys expire every 24 hours. A `401`/`403` from the ingest means: regenerate the key
in the Riot Developer Portal and update `.env`.

## Scripts
| Script | What it does |
|---|---|
| `npm run dev` | API server from `src/` with `--watch` |
| `npm run build` / `npm start` | compile to `dist/` / run the compiled server |
| `npm test` | Vitest unit and HTTP tests (no network; the Riot API is stubbed) |
| `npm run lint` | ESLint (incl. the V-011 host-SDK import rule) + `tsc --noEmit` |
| `npm run ingest:cards` | build `data/cards.json` (options below) |
| `npm run ingest:fixture` | ingest the live-shape fixture `data/samples/fixture/riot-contents.fixture.json` into `data/samples/fixture/out/` |
| `npm run check:decklists` | V-003: every card in `brain/01-Research/Decklists/*.md` resolves in the snapshot |

### `ingest:cards` options
```text
npm run ingest:cards -- --from <raw.json>    # read a saved response instead of calling the API (no key needed)
npm run ingest:cards -- --data-dir <dir>     # another data folder (variant-rules.json, raw/, output)
npm run ingest:cards -- --out <dir>          # write cards.json + report there; rules and raw/ stay in the data folder
npm run ingest:cards -- --region EUROPE
npm run ingest:cards -- --rederive           # re-apply data/variant-rules.json and RIOT_MEDIA_BASE_URL to the stored raw file (no API call)
```
Input: the live wrapper `{data: {game, version, lastUpdated, sets[]}, metadata}` (CARD-009). The old flat
`{sets: [...]}` shape fails on `data.sets`.

Output (SPEC-001 0.5):
- `data/cards.json`: the `CardSnapshot`, `schemaVersion` `'0.3'` (deterministic: sorted, fixed key order, so it diffs cleanly).
  First live run (2026-12-08, `data.version` 1.5.21): 6 sets, 1,108 cards, 1,415 printings.
- `data/cards.report.json`: the `IngestionReport` (new sets, added/removed printings, unmapped types,
  source overrides (type or domain taken from `altText` / `colors` instead of Riot's blank or wrong list),
  new properties, field conflicts, collector collisions, public-code / set-id mismatches, champion-tag
  problems, counts per variant kind, null counts).
- `data/raw/riot-contents-<lastUpdated>.json`: the unmodified API response (`:` replaced by `-` for
  Windows). `data/raw/` is gitignored. A response that fails validation is kept as
  `riot-contents-failed-<time>.json` for debugging.
- `data/variant-rules.json` (committed) is rule list v1 of CARD-045, matched on Riot `recordType` and the set
  size. Without the file every printing has `variant.kind: "unknown"` and `variantRulesVersion` is `"0"`.

A failed run (bad JSON, no `data.sets` / `data.lastUpdated`, a card without `id`/`name`/`setId`, an id that
does not start with its set code, duplicate ids, name-key collisions) exits with code 1 and leaves the previous `cards.json` and report unchanged
(files are written to a temp file, then renamed).

## Layout
```text
src/domain/     pure logic: nameKey, collectorKey, printingSortKey, category mapping,
                raw → snapshot normalization, lookups, the SnapshotStore/ContentSource ports
src/adapters/   FileSnapshotStore (local JSON, atomic writes), RiotContentClient (fetch + X-Riot-Token)
src/http/       read-only API server and routes
src/cli/        ingest-cards.ts, check-decklists.ts
src/config.ts   env-var config; the key is wrapped so it can't be printed by accident
test/           Vitest tests named after SPEC-001 requirement IDs and ACs, on the live-shape fixture
                data/samples/fixture/riot-contents.fixture.json (real entries, see its README)
```
Host-neutral (ADR-0001/0004): no Firebase or AWS SDK outside `src/adapters/`; ESLint enforces it.

## Not verified yet
The mapping follows the live payload (`brain/01-Research/Cards/Riot Content API Live Shape.md`). Still open in SPEC-001 0.5:
preview flags and set release status (always
`null`), the SAMPLE marker (CARD-044), and the *default, proposed* rules for card identity, canonical
names, Legend lookup, `championTag`, domains and power pips (SPEC-001 Open questions 18-22).
