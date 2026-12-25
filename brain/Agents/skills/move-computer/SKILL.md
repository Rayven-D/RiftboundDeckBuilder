---
name: move-computer
description: Pack what a new computer needs to work on this project, besides the git repo. Zips only the git-ignored setup (.claude/ agents, commands, skills, launch.json; .obsidian/; .env; Claude's project memory; the project's scheduled task prompts and schedules) plus SETUP.md (what to download and install) and restore.ps1. On the new machine RJ clones the repo, runs restore.ps1, and Claude reads the brain. Use when RJ says move computer, switch to laptop, set up another PC, transfer the project, or pack it up.
---

# move-computer

The repo (code + `brain/`) travels through GitHub. This skill packs only what git doesn't carry into
`<project-parent>\<ProjectName>-setup-<date_time>.zip` (a few hundred KB).

## Steps

1. **Check what git won't carry.** Run `git status --short`, `git log --branches --not --remotes --oneline`
   and `git worktree list`. Tell RJ about uncommitted changes, unpushed commits and dirty worktrees: they
   do **not** reach the new computer unless committed and pushed. RJ pushes (agents never push); ask RJ
   to do it, or to confirm leaving them behind.
   If a board run is still working, park it before packing. Send it a message telling it to start
   nothing new and commit WIP to its `loop/` branches. It should push those branches (never dev or main),
   write each parked item's state on its board row, add a "Resume here" line to Current State, and finish
   the run bookkeeping PR. Have it message this session when it's done. Don't poll it. Stale local-only
   branches from older runs (diag/*, gg-*) are left behind on purpose.
2. **Record the schedules.** Call `list_scheduled_tasks` and, for each task whose prompt names this
   project folder, write one markdown line: `- <taskId>: <schedule> (cron <cronExpression>), enabled <true/false>`.
3. **Pack.** From the project root:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .claude\skills\move-computer\pack.ps1 -ScheduleNotes "<lines from step 2, joined with `n>"
   ```

   Optional: `-OutDir <folder>` (USB drive, OneDrive). The zip holds:

   ```
   SETUP.md           what to download and install, and the steps on the new machine
   restore.ps1        -ProjectPath <clone>: copies everything into place, npm ci, checks tools
   claude\            -> <repo>\.claude\   (no worktrees\, no skills from skills-lock.json: `npx skills install` restores those)
   obsidian\          -> <repo>\.obsidian\ (no workspace*.json)
   env                -> <repo>\.env
   claude-memory\     -> %USERPROFILE%\.claude\projects\<path-key>\memory\
   scheduled-tasks\   task prompts + SCHEDULES.md, recreated by Claude on the new machine
   ```

4. **Report** the zip path and size, anything the script listed as not carried over, and remind RJ the zip
   contains `.env` (Riot API key), so it goes only to their own devices.

## On the new computer

RJ follows SETUP.md: install tools, clone, run `restore.ps1 -ProjectPath <clone>`, open the folder in the
Claude app. When asked to recreate scheduled tasks, read each `scheduled-tasks\<id>\SKILL.md` (restore.ps1
already rewrote the project path) and `SCHEDULES.md`, and call `create_scheduled_task` with the same id,
prompt and cron. Remind RJ that only one computer should run the nightly `/board`.

## Notes

- Keep `setup-readme.md` current when the toolchain changes (Node, Java, Firebase CLI, plugins).
- Memory path key = the project's absolute path with every non-alphanumeric character replaced by `-`
  (`G:\Projects\RiftboundDeckBuilder` -> `G--Projects-RiftboundDeckBuilder`). `restore.ps1` computes it for the new path.
- Memory doesn't sync between machines. Run this skill again on the other machine to bring its memory back.
- The orchestrator travels in the zip too: its skill and its live note `.claude/orchestrator/Handover.md`. The **Rift
  Builder status** page isn't on the computer: it's a private artifact in RJ's Claude account, so it works from any
  computer. The next orchestrator run finds it by its title and keeps updating it (`orchestrator` skill, section 4).
- `data/cards.json` is not packed; it rebuilds with `npm run ingest:cards` (or `ingest:fixture`) in `services/`.
