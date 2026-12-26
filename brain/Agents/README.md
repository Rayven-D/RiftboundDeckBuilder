# Agents

The project's subagents, commands and project skills, tracked here because `.claude/` is not in git.
**Edit the live files in `.claude/`, then save them here.** Nothing overwrites a newer file on its own.

| When | Command |
|---|---|
| See what differs | `node brain/Agents/scripts/sync-agents.js --check` |
| After editing `.claude/` | `node brain/Agents/scripts/sync-agents.js --save` |
| New PC: add missing files | `node brain/Agents/scripts/sync-agents.js --install` |
| Take a newer version from git | `node brain/Agents/scripts/sync-agents.js --install --force` (replaces every live file that differs; run `--check` first) |

| Agent | File |
|---|---|
| Researcher | [[riftbound-researcher]] |
| Spec writer | [[spec-writer]] |
| Builder (all code: UI, business logic, services) | [[builder]] |
| UI/UX engineer (design advisor, no code) | [[ui-engineer]] |
| Validator | [[validator]] |
| UI tester (hands-on UI testing, run by `/ui-sweep`) | [[ui-tester]] |
| Brain curator (debloats and restructures the brain, writes no specs or code) | [[brain-curator]] |
| Bookkeeper (shared notes of all runs; role of a standing session) | [[bookkeeper]] |
| GitHub tester (test rounds on GitHub; role of a standing session) | [[github-tester]] |

Models and effort are in each file's frontmatter. Trial since 2026-12-24: `spec-writer` high, `brain-curator` low, the rest medium. `/board` picks the model per item.

Commands: [[board]] (`/board`), [[research-refresh]] (`/research-refresh`)

Skills (`skills/`): `validate`, `ui-sweep`, `brain-curator`, `brain-upkeep`, `release`, `move-computer`, `orchestrator`

Scripts (`scripts/`, run from here): `precheck.js` (bookkeeping check before every validation), `ledger-stats.js` (first-try pass rate per owner and model), `sync-agents.js`. `github-tests.js` (the `github-tester`'s tool: leak check, push of a `ci/*` test copy, report and logs of a round; needs `gh` signed in), with `trace-text.mjs` and `known.mjs`, which it adds to a test copy and which run inside the job. `static-server.mjs` serves a finished build for browser tests, with much less memory than `ng serve` ([[Browser Tests]]). For the orchestrator, to run in the background: `mem.js` (says when free memory gets low) and `logs.js <folder>` (new failures, ended runs and stalls in test logs). `trim-board.js` is a copy; the live one is in `.claude/scripts/`.
