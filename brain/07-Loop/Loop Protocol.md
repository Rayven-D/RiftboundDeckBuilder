---
tags: [loop, protocol]
status: active
adr: "[[ADR-0002 Closed-Loop Development]]"
---
# Loop Protocol

The loop's state is the [[Handoff Board]]. This note holds the shared rules: item statuses, picking order, owners,
gates and the git policy. The step-by-step procedure is in the `/board` command; research refreshes are in
`/research-refresh`. Tracked copies of both are in `brain/Agents/commands/`.

```mermaid
flowchart LR
  Sense[Sense<br/>researcher] --> Spec[Specify<br/>spec-writer]
  Spec --> Build[Build<br/>builder]
  Build --> Pre{Pre-check<br/>script}
  Pre -- FAIL --> Build
  Pre -- PASS --> Verify{Verify<br/>validator}
  Verify -- PASS --> Merge[PR → dev<br/>RJ merges]
  Verify -- FAIL --> Board[(Handoff Board)]
  Merge --> Board
  Board --> Pick[pick next item]
  Pick --> Sense & Spec & Build
  Board -. gate .-> RJ((RJ))
  RJ -. approves / merges dev → main .-> Board
  Refresh(["/research-refresh"]) --> Sense
```

## Board item lifecycle
`todo` → `doing` → `verify` → `done`
- On a validation failure the item returns to `todo` (attempts +1). After 3 attempts it becomes `needs-RJ`.
- `blocked`: waiting on another item or outside information (use the `depends` column).
- `needs-RJ`: a gate. The item is parked until RJ answers; the loop carries on with other items.

## Picking the next item
Status `todo`, every `depends` item `done` on `dev` or passed earlier in the same run, an agent owner (not RJ), highest priority first
(P0 > P1 > P2 > P3), then oldest ID first.

## Owners
| Owner | Agent | Typical work |
|---|---|---|
| researcher | `riftbound-researcher` | game facts, decklists, card data sources |
| spec-writer | `spec-writer` | requirements, data contracts, acceptance criteria |
| ui-engineer | `ui-engineer` | UI/UX design guidance, no code: design briefs in `brain/04-UI/` before a screen is built, critiques and accessibility audits after (looked at in a browser at 1440 / 1024 / 768 / 390); files `builder` items for every change |
| builder | `builder` | all code: `web/` screens and components, browser business logic, `services/`, data pipeline, API contracts (each finished screen goes to a `needs-RJ` review gate). Only `builder` changes code; other owners file a `builder` item |
| validator | `validator` | re-runs checks, regression sweeps |
| RJ | you | gates: ADRs, UI reviews, spec approvals, merging `dev` → `main` |

## Gates
Gates 1–4 **park** the item: it becomes `needs-RJ`, goes under "Waiting on RJ" in [[Current State]],
and the loop carries on with the next actionable item. Anything that depends on a parked item is not
actionable, so it waits too. The loop never treats a parked item as approved.
1. Any ADR with status `proposed`
2. A UI screen ready for review
3. A spec newly marked `review` that changes legality or matching behavior
4. An item that failed validation 3 times

Gate 5 is a **hard stop**: the run ends at once.

5. Anything destructive or irreversible, or anything that would touch outside services or accounts
   (deploy, Firebase, Riot API keys, paid services, any push other than a `loop/*` branch for its PR,
   except the test copies below)

## Git policy
- `main`: only RJ merges into it, from `dev`.
- `dev`: the integration branch. The loop never commits to it directly and never pushes it; it only
  fast-forwards to `origin/dev`.
- `loop/board-<YYYY-MM-DD-HHMM>`: one branch and one PR into `dev` per `/board` run, for the items and the
  bookkeeping (RJ 2026-11-29).
- `loop/<ID>-<slug>`: work outside a `/board` run, and the local WIP commit of an item that failed validation
  (no push, no PR until it passes).
- `research/refresh-<date>`: one branch and one PR per research refresh.
- **Merging:** a PR whose files are all under `brain/` is merged by the loop (`gh pr merge --merge`, RJ 2026-11-24).
  RJ merges every other PR. A merge that fails is left open for RJ.
- An item counts as `done` for other runs once its PR is merged into `dev`. An item with an open PR is never picked again.
- Commit messages start with the item ID. Never force, never rebase `dev` or `main`, never enable auto-merge.
  A failed push or `gh` call parks a `needs-RJ` item.

## Tests on GitHub
RJ, 2026-12-25: "You can always run tests on GitHub without my permission. The first priority would always be PC, but in
the event there's not enough power, you can run on GitHub". And: "use your own [discretion] when sending over to GitHub
actions. Tasks that require security or may have sensitive information will be tested locally only".
- The PC comes first. When it lacks the power, push a `ci/*` test copy of the branch; no question to RJ.
- Security work, and anything that may hold sensitive information, is tested on the PC only. Look at the diff before each copy.
- The repo is public: check the copy for secrets and private data before every push, and let only text out, no pictures or traces.
- This covers test copies only: not a permanent workflow (H-1745), not merges, not deploys.

## Round cap
Default 5 rounds per `/board` run (`/board 10` for more). A round is one group of related items.

## Scheduled runs
A nightly scheduled task (`rift-builder-nightly-board`, Claude desktop app, 02:05 local) runs
`/board 5` in this project. It runs only while the app is open (a missed run starts on the next
launch), and preflight stops it if tracked files have uncommitted changes. Only one computer should run it.

## Research refresh
On demand with `/research-refresh [focus]`, which holds the steps. The weekly scheduled run is **not set up yet** (H-042, waits for RJ).

## Keeping the brain light
At the end of every `/board` run, the orchestrator:
- updates [[Current State]] (one screen; rewrite it, don't append)
- keeps only the latest 2 Session Log entries and moves older ones to `Archive/Sessions/`
- moves every `done` row (Open table and Done section) to [[Completed Items Handoff Board]] in `Archive/Board/`, appended under the date; the live board holds open items only (RJ 2026-11-26: trim whenever possible)
- keeps the latest round in [[Validation Runs]] and moves older lines to `Archive/Validation/`
- moves a superseded note to `Archive/` with `archived: true`, `archived_on`, `reason`, `superseded_by`, and fixes live links

## Session reporting
Every run appends to the [[Session Log]]: rounds run, items done, failures, gates hit, and what comes next.
