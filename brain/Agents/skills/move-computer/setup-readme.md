# Rift Builder: setting up a new computer

The code and the brain come from GitHub. This zip only holds what git does not carry:

| In the zip | Goes to | What it is |
|---|---|---|
| `claude\` | `<repo>\.claude\` | agents, `/board`, `/research-refresh`, skills, `launch.json` |
| `obsidian\` | `<repo>\.obsidian\` | Obsidian vault settings |
| `env` | `<repo>\.env` | Riot API key and other secrets |
| `claude-memory\` | `%USERPROFILE%\.claude\projects\<path-key>\memory\` | Claude's project memory |
| `scheduled-tasks\` | recreated in the Claude app | the nightly `/board` run and its schedule |

> `env` holds your Riot API key. Keep this zip on your own devices.

## 1. Download and install

| Tool | Version | How |
|---|---|---|
| **Git** | any recent | https://git-scm.com/download/win, then sign in to GitHub on first clone |
| **Node.js** | **22.18+** (24 LTS recommended; CI uses 22) | https://nodejs.org, or `winget install OpenJS.NodeJS.LTS` |
| **JDK 21** | **21+** | `winget install Microsoft.OpenJDK.21`. Needed for `npm run test:rules` (Firestore emulator). `java -version` must say 21. |
| **Firebase CLI** | 15.x | `npm install -g firebase-tools`, then `firebase login` |
| **Claude desktop app** | latest | https://claude.ai/download. Sign in to the same account; work happens in the **Code** tab. |
| **Obsidian** (optional) | any | https://obsidian.md, open `<repo>\brain` as a vault |

**Claude plugins** (playwright, design, frontend-design) are synced from your claude.ai account. If a session
says one is missing, add it from the app's plugin settings.

## 2. Clone the repo

Use a short path without spaces:

```powershell
git clone https://github.com/Rayven-D/RiftboundDeckBuilder.git C:\Projects\RiftboundDeckBuilder
cd C:\Projects\RiftboundDeckBuilder
git checkout dev
```

## 3. Unzip this file and run the restore script

Unzip anywhere **outside** the repo, then from that folder:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\restore.ps1 -ProjectPath C:\Projects\RiftboundDeckBuilder
```

It checks the tools above, copies `.claude\`, `.obsidian\`, `.env` and Claude's memory into place, points the
scheduled task prompts at the new path, and runs `npm ci` in `web\` and `services\`. Safe to run again.

Then restore the third-party skills (design-taste-frontend, the Firebase skills) from `skills-lock.json`.
Pick Claude Code if it asks which agent:

```powershell
cd C:\Projects\RiftboundDeckBuilder
npx skills install
```

## 4. Open it in Claude

Open the repo folder in the Claude desktop app (Code tab) and say:

> Read the brain and get going. Also recreate the scheduled tasks from `<unzip folder>\scheduled-tasks` (schedules are in SCHEDULES.md).

Claude starts from `brain\Current State.md` and the Handoff Board.

**Already have a clone there (the laptop)?** Skip the clone in step 2. Run `git fetch --prune`, then
`git checkout dev` and `git pull`, then step 3.

**Was a board run parked for the move?** `brain\Current State.md` then has a **"Resume here"** line, but it
may live on the run's `loop/board-<date>` branch (an open PR into `dev`), not on `dev` yet. Say:

> Read the brain, then resume the parked board run from the "Resume here" line in Current State (check the open loop/board PR if dev doesn't have it).

Claude checks out that branch in a worktree, picks up the parked items in the order listed, and keeps
pushing to the same branch and PR.

Card data (`data\cards.json`) is git-ignored. Rebuild it when needed with `npm run ingest:cards` in `services\`
(calls the Riot API with the key in `.env`), or `npm run ingest:fixture` for the offline sample.

## 5. Only one computer runs the nightly board

If the old computer keeps its scheduled `/board` task, turn one of them off so two runs don't work the same board.
