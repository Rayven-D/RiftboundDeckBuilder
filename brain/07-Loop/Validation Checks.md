---
tags: [loop, validation]
---
# Validation Checks

Sample cards for Collection / deck checks: [[Collection Test Data]].

Catalogue for the **validator**. Status: `active` (runs now) · `planned` (activates once its
prerequisites exist). Builders: when your work makes a planned check possible, mark it
`active` and point to the script.

| ID | Check | Scope | Status | How |
|---|---|---|---|---|
| V-001 | Every tournament decklist in `01-Research/Decklists` is legal under the current rules and ban list. Decks from before a ban are flagged, not failed. | legality, bans | planned | needs SPEC-002 + legality engine |
| V-002 | Round trip: a decklist exported as an import file and matched against itself scores 100% with nothing missing. | import, matching | planned | needs SPEC-003/005 |
| V-003 | Every card named in a decklist resolves to exactly one card in the card DB. | cards, decklists | active | `cd services; npm run check:decklists` (reads `data/cards.json` and `brain/01-Research/Decklists/*.md`, lists unresolved names per deck, exit 1 on any miss). Needs a snapshot from the **live** API (`npm run ingest:cards` on RJ's PC); the synthetic test fixture is expected to fail it. |
| V-004 | Card image URLs resolve (all new cards, plus a 5% sample of existing ones) and follow the usage terms in [[Card Data & Images]]. | images | planned | needs card pipeline |
| V-005 | Traceability: every MUST requirement in an `approved` spec has at least one test whose name contains its ID. | specs, tests | planned | grep tests for IDs |
| V-006 | Freshness: ban and meta notes have an `as_of` date within 14 days; other research within 60 days. | research | active | read frontmatter |
| V-007 | Contract conformance: UI types and mocks match [[API Contracts]]. | ui, services | planned | needs web/ + services/ |
| V-008 | Build, lint, and unit tests pass. **web/: active.** Run `npm run lint`, `npm run build`, `npm test -- --watch=false` on RJ's PC, or in a Linux copy with its own `npm ci` (RJ's `web/node_modules` has Windows binaries, so don't run it from the Linux VM). **services/: active (H-008).** `cd services; npm ci; npm run lint; npm run build; npm test` (Node ≥ 22.18; same rule: in the Linux VM use a copy outside the mount with its own `npm ci`). | code | active | npm scripts |
| V-010 | No metagame statistics in app data, API contracts, or UI (ADR-0003): play/win rates, matchups, tiers, meta scores, **and cross-deck counts or shares** (e.g. "share", "% of field", "x of Top 8", per-Legend counts) (CAT-061/063). | data, api, ui | active | grep data/, services/, web/src, [[API Contracts]] for: `win rate`, `winrate`, `play rate`, `matchup`, `tier`, `meta score`, `share`, `% of`, `of the field` |
| V-011 | Host-neutral: no Firebase or AWS SDK imports outside `services/src/adapters/` and `web/src/app/core/sync/adapters/` (the lazy-loaded SPEC-010 SYNC-130 adapter folder; nothing else in `web/`); config comes from env vars listed in `.env.example` (ADR-0001/0004). | services, web | active | `cd services; npm run lint` (ESLint `no-restricted-imports` blocks firebase/@firebase/firebase-admin/aws-sdk/@aws-sdk/@google-cloud outside `src/adapters/`), plus `grep -rnE "from ['\"](firebase\|@firebase\|firebase-admin\|aws-sdk\|@aws-sdk)" services/src web/src \| grep -vE "^(services/src/adapters/\|web/src/app/core/sync/adapters/)"` → no output; every `process.env`/`env[...]` name read in `services/src/config.ts` appears in `.env.example`. |
| V-012 | Secrets & branding: no `RGAPI-` string in tracked files or the web bundle; `.env` is gitignored; no Riot or Riftbound logo files in `web/`; the Legal notice is present in the footer. | repo, web, services | active | `git grep RGAPI-` (no matches; covers `services/` and `data/`); `git check-ignore .env`; services tests assert the key is never in URLs, errors, logs or `data/` (`npm test`, files `riot-content-client`, `config`, `ingest-pipeline`); check assets |
| V-009 | Documentation hygiene: research notes have sources, tiers, `as_of`, and `status`; specs have numbered requirements and Given/When/Then; wikilinks resolve. | all notes | active | read notes |

## Camera scan lock checks (L-027)
For changes to how the scan locks or counts cards. Use the real reader and unit cards only (an upright Battlefield never reads).
- **Shaking card:** at least 9 runs of 20 s with `__cam.held` moved up to 1 % of the box and `__cam.card` replaced every 120 ms, list open and closed, at least three cards (OGN-265/298 included).
- **Swaps:** back-to-back swaps with a shaking card. If the change depends on the reference picture, also at 390 wide with the list open and 0 to 3 rows (a choice that adds a row moves the guide box).
- **Log** every reader result (reads that lose a tick's race too, via `noteCode`) and every decision before any change to the list.
- **Lock rules changed:** also run real card images from `data/cards.json` (alt arts included) on HEAD and on the base scan code, and compare right, picker, wrong and stuck counts.
- **Read order or lock evidence changed:** also count wrong printings: at least 20 real `a` and `*` prints, each alone, 300 or more placements on the branch and on `dev`.
