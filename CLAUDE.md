# Rift Builder

A web app for Riftbound TCG players: import the cards you **physically own**, then see which
competitive ("meta") decks you can build right now, which are close, and exactly which cards
you are missing. Uses the official card images.

## The brain: `brain/` (Obsidian vault)

This folder is an Obsidian vault. `brain/` holds all project knowledge. **Read before you act,
write when you learn.**

- **Start at `brain/Current State.md`** (one screen). Then open only the notes your task needs.
- Each spec opens with a **Summary** block. Read that first, and the full spec only when you need detail.
- **`brain/Archive/` is low priority:** skip it unless the task specifically needs history. Archived notes are marked `archived: true`, may be outdated, and the live notes always win.
- Facts about the game live in `brain/01-Research/`, with sources and dates on every claim.
- Buildable requirements live in `brain/02-Specs/`. Code is built from specs, not from memory.
- Architecture choices live in `brain/03-Decisions/` as ADRs.
- Cross-agent work requests go on `brain/05-Handoffs/Handoff Board.md`.
- Each working session appends a short entry to `brain/06-Sessions/`.
- Use the templates in `brain/Templates/`. Link notes with `[[wikilinks]]`.

## The team (subagents in `.claude/agents/`)

| Agent | Owns | Writes to |
|---|---|---|
| `riftbound-researcher` | Rules, ban lists, meta, tournament results, card data & image sources | `brain/01-Research/` |
| `spec-writer` | Turns research into precise, testable specs | `brain/02-Specs/` |
| `builder` | All code, built from specs: UI (with RJ), browser business logic, services & data pipeline | `web/`, `services/`, `data/`, `brain/04-UI/`, `brain/05-Services/` |
| `ui-engineer` | UI/UX design advisor, **writes no code**: design briefs before a build, critiques and accessibility audits after, and RJ's sparring partner for UI/UX ideas. Uses every UI/UX skill and plugin and looks at the app with Playwright | `brain/04-UI/`, `builder` items on the Handoff Board |
| `validator` | Verifies every item; routes failures back | `brain/07-Loop/`, Handoff Board |
| `ui-tester` | Hands-on UI testing, **writes no code**: drives the app with Playwright at desktop and phone sizes through every element and scenario, checks specs, briefs and UX. Run only by `/ui-sweep` | `brain/07-Loop/UI Sweep/` |
| `brain-curator` | Keeping the brain lean, **writes no specs, research or code**: moves history out of live notes into `brain/Archive/`, shortens Summaries, strips provenance breadcrumbs and redundant links, archives finished validation notes and briefs, fixes links. Never changes what a note means. Run by RJ every so often, one area per run | `brain/` (moves only), `brain/Archive/` |
| `bookkeeper` | The shared notes while several runs work side by side: board, Current State, Session Log, ledger, lessons, ID ranges. **Writes no code, specs or research.** Role of a standing session | those five notes, `brain/Archive/` |
| `github-tester` | Test rounds on GitHub, on the orchestrator's order: leak check, `ci/*` copy, sorting failures. **Changes no app code.** Role of a standing session | `ci/*` branches only |
| `pc-tester` | The PC's one test slot and its queue, memory checks, the tests that must stay on the PC. **Changes no app code.** Role of a standing session | nothing in the repo |

Flow: **researcher → spec-writer → (ui-engineer brief) → builder**, with RJ in the loop on UI and on every ADR.
Only `builder` changes code. `ui-engineer` guides the UI design and files `builder` items.
`spec-writer` writes specs only, and when a spec change needs code it files a `builder` item on
the Handoff Board. Any agent can post a request to the Handoff Board.

## The closed loop

- `/board [rounds]`: works the Handoff Board (pick → build → pre-check → validate → one PR into `dev` per run); gates park the item and the run carries on. `/loop /board` reruns it on its own, and a nightly scheduled task runs `/board 5` at 02:05. Shared rules: `brain/07-Loop/Loop Protocol.md`.
- `node brain/Agents/scripts/precheck.js [H-IDs]`: the bookkeeping check (version pins, Spec Index, links, test names, altered quotes). `/validate` always runs it first; run it by hand any time. `--fix-pins` writes the live spec versions.
- `/validate <IDs>`: pre-check, then the `validator` agent, then the ledger and lessons.
- `/research-refresh [focus]`: checks for new bans, sets, events, and meta, and files board items for what changed. The weekly scheduled run is **not set up yet** (H-042).
- `validator` agent: nothing is `done` until it passes. Failures become new board items.
- `/release check|prep|after`: the `dev` → `main` checklist (readiness, dating the changelog and privacy notice, post-merge checks on `origin/dev`, the deploy and Firestore rules). Run by RJ's request only, never from `/board`; only RJ merges into `main`.
- `/ui-sweep [areas|changed] [--full]`: tests the whole UI by hand at 1440 and 390 wide (every page, element and scenario, both themes) on the emulators with throwaway accounts, writes `brain/07-Loop/UI Sweep/Sweep <date>.md` and files board rows for what it finds. Run by RJ manually, especially after a major UI change; never from `/board`.
- `/orchestrator [start|status|handover]`: makes one session run all the others: who writes, codes or tests and when, one heavy test at a time, memory, and all questions to RJ. Hands over to a fresh session only when RJ asks. Run by RJ.
- `/brain-upkeep`: keeps `brain/Current State.md` to one screen and moves history to `brain/Archive/` (moves, never deletes). Runs at the end of every `/board` run.
- Git: each `/board` run has one `loop/board-<date>` branch and one PR into `dev`; other work uses `loop/<ID>-<slug>`. A PR that only touches `brain/` is merged by `/board` itself; RJ merges the rest. Only RJ merges `dev` → `main`. Never push `dev` or `main`.
- `.claude/` is not in git. Its agents, commands and project skills are tracked in `brain/Agents/`: after editing one, run `node brain/Agents/scripts/sync-agents.js --save`.

## Ground rules

- Riftbound is new and changes fast. Never state a rule, ban, or meta fact without a source
  and an "as of" date. If unsure, mark it `status: unverified` and add it to the research queue.
- Card images: respect Riot's terms and fan-content policy. Prefer linking to or caching from a
  source that permits it, as documented in `brain/01-Research/Card Data & Images.md`.
- Keep implementations clean and straightforward. Don't add dependencies without a reason.
- Git: `.claude/` and `.obsidian/` are ignored. `brain/` **is** committed.
