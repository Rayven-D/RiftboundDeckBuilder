---
name: orchestrator
description: Run this session as the orchestrator of all Rift Builder sessions - find them, decide who writes, codes or tests and when, hand out the one heavy test slot, watch memory, carry questions and answers between them and RJ, and hand everything over to a fresh orchestrator session before this one gets too long. Use when RJ types /orchestrator, or says orchestrate or coordinate the sessions, manage the other sessions, or hand over the orchestrator. Not for working board items in one session (that is /board).
---

# /orchestrator: one session runs all the others

Args: none or `start` (take the role) · `status` (report, change nothing) · `handover` (hand over now) ·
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
- **Side by side:** research, specs, writing code, reviews, on separate branches and files.
- **One at a time (the slot):** unit runs, builds, type checks, lint, `npm ci`, dev servers, emulators, Playwright.
  Only you hand out the slot, with a clear `GO`. The session answers `DONE` with numbers and says what it stopped.
- **Camera and other timing tests run alone.** Not even a type check beside them.
- **Order in the slot (RJ 2026-12-24):** failed and new tests first, then the changed files' tests, then full runs.
- **A failure (RJ 2026-12-24):** if the fix takes more than a minute or two, the session gives the slot back and fixes
  it while the next ready session tests. Then it queues again.
- **Queue:** what unblocks the most goes first, then the shortest. Always know the next two.
- **Files:** one writer per file. Before you allow a file, check it with `git diff --name-only <base>...<branch>` on
  every active branch, and look for uncommitted changes. When two need the same file, set the merge order.
- **Board IDs:** give each session its own range. One session owns the Handoff Board, Current State, Session Log, Ledger
  and Lessons; the others send it their text.
- **New work from RJ:** give it to the session that knows the area, else start a new one. One branch and one PR per
  topic, into `dev`. Validation goes through `/validate`.

## 3. Memory
- Before each heavy job, check free RAM and free commit. A dev server needs about 3 GB, server plus browser about 4 GB.
  Under 3.5 GB of free commit, don't start one. Unit runs use 2 workers.
- During heavy jobs, run one Monitor for low memory (under 0.5 GB, or under 1 GB for 2 minutes) and one for the test log
  (new failures, a stall, the end). Re-arm both when they expire.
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
- Check before you say "done": look at the commit, the log or the page. Say what isn't tested.
- Show RJ visual work as a page or picture, and look at it yourself at 390 px first.

## 5. Never
Push `dev` or `main`; merge anything but a brain-only PR that RJ's rules allow; enable auto-merge; force-push or rebase
shared branches; deploy without RJ's OK; put secrets, card photos or RJ's email in the repo (it's public); touch RJ's own
untracked files; delete what you didn't create.

## 6. Handover to a fresh session (RJ 2026-12-24)
RJ's words: "add a self-determining handover to a fresh new orchestrator session when the current session gets too too
long. then fully handover everything to the new session and archive the session". This is RJ's standing OK for the
start and for archiving **the old orchestrator session only**.

**When** (*default, proposed*): check `get_usage` (`self`) at every milestone, and at least every 10 turns.
- **70% or more:** hand over at the next quiet point: no question open with RJ, no message half sent.
- **85% or more:** hand over now, whatever is open. Compaction starts at about 92% and loses details.
- Also when you notice you're losing track, or when RJ asks.
A running test doesn't block a handover. It belongs to its own session.

**Old session**
1. Check every line of `Handover.md` against the facts (sessions, branches, slot, queue), and fill in everything. RJ's
   decisions, open questions and promises go in word for word. Save lasting lessons to memory.
2. Start the new one with `start_session`: `initiation: "user_asked"`, `context: "fresh"`, `use_worktree: false`, your
   own model and effort, name `orchestrator`, title `Session Orchestrator <date> #<n>`. Prompt: "Run the `orchestrator`
   skill with `takeover <your session id>`. The handover note is `<full path>`." The background sums up the role and goal.
   - **If the app refuses it** (it does on turns that a session or an event started, not RJ): propose the same with
     `own_initiative`, ping RJ to start the card, and keep working until they do.
3. From now on, make no new decisions. Forward every message to the new session, unchanged.
4. Wait for its `TAKEN OVER` message, and answer its questions.
5. Then, in this order: stop your own monitors (`TaskStop`) · `detach_session` for **every** session you started, the
   new orchestrator too (**archiving also archives finished side sessions**) · unpin yourself (`set_pinned` false; a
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
5. Pin yourself if the old session was pinned.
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
