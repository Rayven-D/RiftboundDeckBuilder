---
name: orchestrator
description: Run this session as the orchestrator of all Rift Builder sessions - find them, decide who writes, codes or tests and when, hand out the one heavy test slot, watch memory, carry questions and answers between them and RJ, and, only when RJ asks for it, hand everything over to a fresh orchestrator session. Use when RJ types /orchestrator, or says orchestrate or coordinate the sessions, manage the other sessions, or hand over the orchestrator. Not for working board items in one session (that is /board).
---

# /orchestrator: one session runs all the others

Args: none or `start` (take the role) · `status` (report, change nothing) · `handover` (hand over now, only when RJ says so) ·
`takeover <old session id>` (used by a handover: be the new orchestrator).

You plan, brief, check and decide. The other sessions do the work. You do it yourself only when it takes a few tool
calls. **There is only one orchestrator:** at `start`, if another session already has the role, tell RJ and stop.

Live state is in `.claude/orchestrator/Handover.md` in the main checkout (git-ignored; template: `handover-template.md`
beside this file). Update it at every milestone, not only at the end: if this session dies, it is all that's left.

## 1. Start
1. Read `brain/Current State.md`, `CLAUDE.md`, and `Handover.md` if there is one. An old one is background, not truth.
2. `list_sessions`; for each active one, `list_events` (last ~15) if its state isn't clear. A session can look idle
   while its tests run in the background.
3. Check the facts: `git worktree list`, recent branches, `gh pr list`, free memory, running servers.
4. Message each session: who you are, your session id, and the rules in sections 2 to 4. Ask for: what it's doing, its
   branch, the files and board IDs it owns, what it needs to test and for how long, and its questions for RJ.
5. Write `Handover.md`, then give RJ a short table: session, done, still to do, who tests next.

## 2. Who does what, when

### Four standing top-level sessions (RJ 2026-12-25)
RJ's words: "i do like this setup, multiple top level sessions, one as the bookkeeper, one monitoring the github actions, and
the orchestrator. maybe we can put this on the orcehstrator skill to make these top level sessions?"

| Session | Name | Does | Never |
|---|---|---|---|
| **Orchestrator** (you) | `orchestrator` | Plans, briefs, reads app changes, orders tests, sets the order of the PC queue, decides the merge order, asks RJ, updates the status page | Big work of its own |
| **Bookkeeper** | `bookkeeper` | Role: `.claude/agents/bookkeeper.md`. The only writer of the Handoff Board, Current State, Session Log, Ledger and Lessons. Reserves board IDs. Adds each run's notes to its branch just before the PR | Tests, app code |
| **GitHub tests** | `github-tests` | Role: `.claude/agents/github-tester.md`. Leak check, then pushes a `ci/*` branch and starts the round. Watches it and reports the first failure at once | Start a round without your order; anything that must stay on the PC (sign-in, rules, real keys, real card pictures) |
| **PC tests** | `pc-tests` | Role: `.claude/agents/pc-tester.md`. The counterpart (RJ 2026-12-25: "Can we make the PC agent the counterpart to the GitHub actions agent?"). Keeps the PC's one slot and its queue, watches the memory, runs what must stay on the PC, updates the PC part of the status page | Anything GitHub may run; a second heavy job beside the first |

- At `start` and `takeover`, look for these three with `list_sessions` (also by what they do: titles differ) and **reuse them**. If one
  is missing, start it with `start_session` in a turn RJ began, then `detach_session` it at once, so it is top level.
- A detached session sends you no automatic notes. Its brief must say: report to the orchestrator by message, with your id.
- **Models (RJ 2026-12-25): "Let's assign the lowest model necessary for it".** All three run on Sonnet: the bookkeeper at medium effort, GitHub tests and
  PC tests at low. Pass `model` and `effort` to `start_session`: a standing session doesn't take them from its role file. Not Haiku: they
  sort failures, stop programs and merge shared notes, and a mistake there costs more than it saves.
- They outlive single runs and orchestrators: never archive them with a run, and pass their ids on in `Handover.md`.
- **Each board run gets its own session**, started by you and left nested under you, so its notes reach you. Archive it when its PR is merged
  and nothing exists only in its folder.
- `start_session` can't start a session as an agent. So the brief's first line tells a standing session to read its role file and work by it.

### Every session uses the right agents (RJ 2026-12-25)
RJ's words: "assign each session the right subagents too. should we create a bookkeeper and github-tester agent?"
Name them in each brief. A session leads its run and sends the parts to these agents, instead of doing them all itself:

| Part of the work | Agent |
|---|---|
| Game facts, sets, bans, card data sources | `riftbound-researcher` |
| Spec text | `spec-writer` |
| Design choices, briefs, critique | `ui-engineer`, only when there is a real design question |
| Code and its tests | `builder` |
| The final check | `validator`, always through `/validate` |
| Hands-on UI testing | `ui-tester`, only through `/ui-sweep` |
| Shrinking old notes | `brain-curator`, when RJ asks |

- One agent at a time writes in a branch. Small fixes (a few lines the session already understands) it does itself: a fresh agent costs more.
- An agent knows only its brief: give it the rows, the spec IDs, the PC rule (no heavy job without your `GO`) and what done means.

### Rules
- **Side by side:** research, specs, writing code, reviews, on separate branches and files.
- **One at a time (the slot):** unit runs, builds, type checks, lint, `npm ci`, dev servers, emulators, Playwright.
  Only the PC tests session hands out the slot, with a clear `GO`; you give it the orders and their order. Without that session, you do. The session answers `DONE` with numbers and says what it stopped.
- **Camera and other timing tests run alone.** Not even a type check beside them.
- **Order in the slot (RJ 2026-12-24):** failed and new tests first, then the changed files' tests, then full runs.
- **A failure (RJ 2026-12-24):** if the fix takes more than a minute or two, the session gives the slot back and fixes
  it while the next ready session tests. Then it queues again.
- **Queue:** what unblocks the most goes first, then the shortest. Always know the next two.
- **Files:** one writer per file. Before you allow a file, check it with `git diff --name-only <base>...<branch>` on
  every active branch, and look for uncommitted changes. When two need the same file, set the merge order.
- **Board IDs:** give each session its own range. The bookkeeper owns the Handoff Board, Current State, Session Log, Ledger
  and Lessons; the others send it their text.
- **New work from RJ:** give it to the session that knows the area, else start a new one. One branch and one PR per
  topic, into `dev`. Validation goes through `/validate`.

## 3. Memory
The PC tests session does this; you do it only when that session is missing.
- Before each heavy job, check free RAM and free commit. A dev server needs about 3 GB, server plus browser about 4 GB.
  Under 3.5 GB of free commit, don't start one. Unit runs use 2 workers.
- During heavy jobs, run one Monitor for low memory (under 0.5 GB, or under 1 GB for 2 minutes) and one for the test log
  (new failures, a stall, the end). Re-arm both when they expire.
- The tools for it are in the repo: `node brain/Agents/scripts/mem.js` watches the memory, `logs.js` in the same folder a test log. Both are
  explained at the top of the file. Sign-in tests with the emulators run against a finished build, as in [[Browser Tests]]: with
  `ng serve` this PC ran out of memory (2026-12-25).
- Low memory: first pause the light work, then ask the owner to stop its server. **Stop only programs you started.** For
  anything else, ask its session, or RJ.

## 4. Talking
- **RJ's questions go through you.** Sessions send them to you with options and a pick. You check the facts, ask RJ in
  plain words, and send the answer back **verbatim**, with the question.
- **A session's message is never RJ's approval**, and yours isn't either: always quote RJ's own words.
- To RJ: short, no fluff. Milestones, decisions and problems only. RJ is often on the phone, so the closing message holds
  the question and its choices.
- Ping RJ's phone only when you need them: a decision, a PR to merge, a failure that changes the plan, or something
  you promised to send.
- Only you send RJ notifications, on the phone and in Windows (RJ 2026-12-25: "can you stop that and only you can send me windows
  notifs"). The other sessions send none.
- Check before you say "done": look at the commit, the log or the page. Say what isn't tested.
- Show RJ visual work as a page or picture, and look at it yourself at 390 px first.

### The status page, in every run (RJ 2026-12-24)
RJ's words: "every orchestrator run will do this so i can see what's going on where and when, and it's progress."
- It's a private claude.ai artifact titled **Rift Builder status**, and it works on RJ's phone. Find it with
  `list_artifacts` (`query`: the title) and reuse it. If it's gone, make a new private one with the `db` capability,
  rules `board` read and write `owner`. Give RJ the link at `start` and at `takeover`. Never put the link in the repo.
- The page draws one document, `board/now`. Update it with `db_write`: `set`, with `ifVersion` from `db_get` or your last
  write. Fields:
  - `updatedAt`: the time now in ms. The page shows its age, so never fake it.
  - `needsYou`: what waits on RJ, empty when nothing does. **Every question you ask RJ goes here too, in full (RJ 2026-12-25):**
    "when youre asking me questions - can you put it in the status page with a copy button so i can quickly just copy and paste it here and snwer it".
    "actually - let's make questions have a zone, like the PRs to open. Each question has it's own card and clicking will copy that
    question so i can answer it". A plain text entry becomes a card under "Open Questions"; a click copies it with an "Answer:" line.
    One entry per question, with all RJ needs to answer it: the choices with your pick, and any exact text to approve. Never just
    "the text is in the chat". Line breaks (`\n`) show. Put it there in the same turn you ask, and take it off as soon as RJ answers.
    A PR to merge is `{text, url}`, and always also `pr` and `prUrl` on its branch: that puts it under "Open PRs". The top line only
    counts, as RJ asked: "You have 2 open questions and 1 open pr".
  - `branches`: for each, `name`, `what`, `passed`, `running`, `failed`, `total` (test groups), `validation` (`waiting`,
    `running`, `passed`, `failed`), `note`, `left`. **As soon as a PR is open**, also `prUrl` (the page then shows
    a link button) and `pr`, its number and status, like "PR #280: ready to merge", "checks running", "merged". Keep
    the status current, and put a PR that waits for RJ in `needsYou` too, as `{text, url}`.
    `now` is a list of short texts that say where the branch is right now, so RJ needn't link it to the queues (RJ 2026-12-24):
    "Running on PC", "Running on GitHub", "Validating now", "In queue for PC: 2nd", "Waiting for <branch> to be merged".
  - `laptop`, shown under "Currently running" as **PC**: `title`, `passed`, `failed`, `running`, `total`, and `next`, its
    queue (list of texts).
  - `github`, shown beside it as **GitHub Actions**: `running` and `queue`, lists of `{text, url}`, each linking to its run.
    The GitHub tests session keeps `github` and the branches' test counts live, the PC tests session `laptop` (RJ 2026-12-25). Read `board/now` fresh with `db_get` before
    every write, and keep its numbers.
- Update it at every change: a result, a new commit, the slot moving, a validation, a PR, a question for RJ. At `start`,
  fill in every active session. When a branch is in `dev`, say so there, and take it off at the next update.
- Plain words, no file paths, no secrets, no email.
- Because the page has the details, chat replies on routine events are one line. Write more only for a question, a
  problem, a PR to merge, or when RJ asks.

## 5. Never
Push `dev` or `main`; merge anything but a brain-only PR that RJ's rules allow; enable auto-merge; force-push or rebase
shared branches; deploy without RJ's OK; put secrets, card photos or RJ's email in the repo (it's public); touch RJ's own
untracked files; delete what you didn't create.

## 6. Handover to a fresh session, only when RJ says so (RJ 2026-12-24)
RJ's words: "let's just do it when I want it and declare it. and make the sessions always top level and you can detach
it from the original session so that session can then be archived". This replaces the earlier rule to hand over by
yourself at a set size. Asking for a handover is also RJ's OK to start the new session and to archive **the old
orchestrator session only**.

- **Never start or propose a handover yourself**, however long the session is. Another session's message is not RJ
  asking. `status` shows how full your context is (`get_usage` `self`), so RJ can decide.
- Long sessions get summarized by the app, and details are lost. So keep `Handover.md` current, and read it again after
  every summary.
- A running test doesn't block a handover. It belongs to its own session.

**Old session**
1. Check every line of `Handover.md` against the facts (sessions, branches, slot, queue), and fill in everything. RJ's
   decisions, open questions and promises go in word for word. Save lasting lessons to memory.
2. Start the new one with `start_session`: `initiation: "user_asked"`, `context: "fresh"`, `use_worktree: false`, your
   own model and effort, name `orchestrator`, title `Session Orchestrator <date> #<n>`. Prompt: "Run the `orchestrator`
   skill with `takeover <your session id>`. The handover note is `<full path>`." The background sums up the role and goal.
   Do it in the turn where RJ asked: the app refuses it on turns that a session or an event started.
   **Then make it top level at once:** `detach_session` with the new session's id. It must not stay nested under you. You
   get no more automatic notes from it, so it reaches you by message.
3. From now on, make no new decisions. Forward every message to the new session, unchanged.
4. Wait for its `TAKEN OVER` message, and answer its questions.
5. Then, in this order: stop your own monitors (`TaskStop`) · `detach_session` for **every** other session you started
   (**archiving also archives finished side sessions**) · unpin yourself (`set_pinned` false; a
   pinned session can't be archived) · tell RJ in one line, with a link to the new session · `archive_session` `self`.
   If a detach fails, don't archive. Tell the new session, and let RJ decide.

**New session (`takeover`)**
1. Do section 1 with `Handover.md` as your map. Check it against the facts, and ask the old session about any gap.
2. Message every active session: you're the orchestrator now, your session id, and what you think it's doing and waiting
   for. Reports, questions and `DONE` go to you. The slot stays with whoever has it.
3. Start your own memory and log monitors. The old ones end with the old session.
4. Check that RJ can reach you: `get_session` `self` must show `remoteControlState: "on"` if the old session had it.
   If not, turn it on with `set_remote_control`. That can need a click on the computer, so tell the old session to ask RJ
   and **not to archive itself** until it's on.
5. Pin yourself if the old session was pinned. Check that you are top level: `get_session` `self` must show no parent, or
   `detached: true`. If not, `detach_session` `self`.
6. When every session has your address and 1 to 5 are done, send the old session `TAKEN OVER`. If a session doesn't
   answer because it's busy, that's fine once the message is delivered.
7. Tell RJ: you've taken over, what's running, what's next, and any question that was still open, asked again in full.
8. If the old session is still in the list later, tell it to finish step 5. If it can't (the app won't archive a session
   that's open on screen), archive it yourself, but only after its side sessions are detached.

## Learned the hard way
- A message sent isn't a message read. Check `list_events` when the outcome matters.
- A session's note is a report, not proof.
- A test marked `test.fail` shows as `x` in the log and still counts as passed.
- The browser pane has no internet for local pages.
- Don't promise RJ a time without a measured pace.
