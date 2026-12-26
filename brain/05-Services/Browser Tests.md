---
tags: [services, testing, playwright]
updated: 2026-12-25
---
# Browser Tests

Real-browser checks with **Playwright** (`@playwright/test` 1.65.1, exact devDependency, approved by RJ
2026-11-26). They cover what jsdom can't see in the `ng test` unit tests: layout, sticky bars, smooth
scrolling and real `storage` events between tabs. Built in H-440 / H-431.

| Test (file in `web/e2e/`) | Checks |
|---|---|
| `deck-detail-section-bar.e2e.ts` | **OWN-110** ([[Your Decks Ownership View]]): on "Generated Open" (all six zones, TEST-025), at 1440×900 and 375×812, each of the six section-bar links (then Legend again) scrolls its heading under the sticky bar (at bar bottom + 12 px, `LAND_GAP`, unless the page is at its scroll limit), focuses the heading and leaves exactly that link `aria-current="location"`; a plain page scroll moves `aria-current` to the section at the landing line. Guards the H-390 fix (checked by hand in Validation H-254 attempt 2). |
| `decks-scroll-kept.e2e.ts` | **OWN-071 / [[Decks]] §10 L11 "scroll kept"**: a `/decks` list of 27 decks scrolled halfway; a second page of the same browser context changes `rift.collection` (removes the Open deck's Legend), the browser fires a real `storage` event, the tile text changes (the recompute ran), the tile's DOM node is the same, and `scrollY` is unchanged and non-zero (Validation H-380 caveat). |

## How to run
1. Prerequisites: Node 22 (as for the rest of `web/`), `cd web; npm ci`.
2. Once per machine: `npx playwright install chromium` (goes to `%LOCALAPPDATA%\ms-playwright`; Chromium only).
3. `cd web; npm run e2e` (= `playwright test`, config `web/playwright.config.ts`).

- Playwright starts its own `ng serve --port 4310` (dev build) and stops it at the end (`reuseExistingServer: false`;
  sessions use 4200). If 4310 is busy (another worktree's run) Playwright refuses to start: wait, or run on
  another port with `E2E_PORT=4311 npm run e2e` (PowerShell: `$env:E2E_PORT=4311; npm run e2e`).
- **Sharing one server (H-1742):** with `E2E_BASE_URL=http://localhost:4310` the tests use a server that already runs. Two runs may
  then go side by side in one checkout, but only with files of **group A**, never the same file in both, each run with its own
  `--output`, on a PC with about 6 GB free. Every other file runs alone.
  - **Group A**, the 13 files without a clock, frame measuring or a fixed wait: card-tag-search, collection-places,
    decks-copy-h1422, decks-copy-h1450, footer-riot-h1187, guest-test-data, home-hero-spacing, import-export-shapes-h1163,
    import-format-line-h1149, import-marks-h1168, list-scroll-back, user-tags-filter, wishlist-no-match-h1080.
  - Decided by the Session Orchestrator on 2026-12-25 (not by RJ), after the trial in GitHub run 51875553293 (64e04a99): 408 of 408
    passed, 15 % faster together. On GitHub nothing changes. Numbers and the other groups:
    [[Proposal Splitting Browser Test Runs 2026-12-24]].
- First build takes about 20 to 40 s; the five tests about 40 s. One worker, Chromium only, no retries.
- Output: `web/test-results/` (trace of a failed test, open with `npx playwright show-trace <zip>`); git-ignored, as is `web/playwright-report/`.
- Tests are named by requirement ID. Files are `e2e/*.e2e.ts` so `ng test` (only `src/**/*.spec.ts`) and
  `npm run build` (`tsconfig.app.json`, `src/**`) never pick them up.
- **Lint and types (H-1781):** `npm run lint` covers `e2e/**/*.ts` too, and `npm run types:e2e` checks their types with
  `e2e/tsconfig.json` (the project's path settings, which Playwright reads from there as well). Both run on every PR into `dev`
  that touches `web/` or `shared/`. An object shape is an `interface`, not a `type`.
- **Fake cards (`fake-camera.ts`):** the default card prints dark on light. For the card of H-1779, Windows reads that
  in the Otsu filter only and GitHub's Linux machines in both; other codes can differ. A test that depends on which filter reads the card uses `light` (white on dark, as most
  real cards: both filters) or `pale` (white on light grey: the adaptive filter only).

## Test data and the sign-in gate (why it works this way)
- **No real Firebase, no sign-in.** The dev build points at the Auth / Firestore emulators (127.0.0.1:9099 / 8080),
  which other sessions often run on this PC. Without a Firebase user the app would mark the session lost and show
  the sign-in panel on Decks and Deck detail; against a live emulator it might even treat a fake user as deleted.
- **Gate:** `e2e/fixtures.ts` writes a sync log "signed in, first sync done" (`sessionExpected: true`, a `uid`,
  `lastFullSyncAt`). `gateState()` (`web/src/app/shared/sync/gate.ts`) decides from that log alone at the first
  frame, so the gated pages open (SYNC-009).
- **Firebase blocked:** `blockFirebase()` aborts, for the whole browser context, every request whose local path
  contains `firebase` (the Vite-prebundled `firebase_app.js`, `firebase_auth.js`, `firebase_firestore.js`), ports
  9099 / 8080, `/api`, and Google / Firebase hosts. The lazy adapter import fails, so the session restore never runs
  and the gate stays open. Expected noise: one `Failed to fetch dynamically imported module` unhandled rejection per
  page load from `SyncService.start()` (shown as `[WebServer] ... [console.error]` lines). Don't assert a clean console.
- **Cards:** SPEC-013's **Large** test set built in Node by the app's own pure code (`generateLargeSample` +
  `loadTestData` through `createBrowserStores` over a `MemoryBackend`, the same writes as Collection's "Load test
  data → Large"; [[Collection Test Data]]). The `rift.*` keys are copied into localStorage from a page on
  `/favicon.svg` (same origin, a static file, so no app code runs there). The `test-data-5000` marker makes
  `CardData` use the generated catalog, so no `services/` server or `/api` is needed. The same static page is the
  "second tab" in the L11 test.
- No app code was changed for these tests.

## Adding a test
Import `blockFirebase`, `buildSeed`, `seedStorage` (and `scrollSettled` for smooth scrolls) from `e2e/fixtures.ts`;
call `blockFirebase(context)` before the first navigation, then `seedStorage(page, seed)`, then `page.goto(...)`.
Name the test by its requirement ID.

## On the emulators: real accounts (H-834)
For flows that need real accounts and the server (friends, trades), there is a second config,
`web/playwright.emulators.config.ts`, for files named `e2e/*.emu.ts` (the plain `npm run e2e` never picks them up).
- **Run:** `cd web; npm run e2e:emulators` (JDK 21 first on PATH for the Firestore emulator). It builds `functions/`,
  starts the Auth (9099), Firestore (8080) and Functions (5001) emulators with `emulators:exec` for the project
  `demo-rift-builder` (as `test:rules` and `test:functions`; a `demo-` id never reaches a real project), runs the tests
  and stops everything. The script (`web/scripts/e2e-emulators.mjs`) sets
  `FUNCTIONS_DISCOVERY_TIMEOUT=60` itself (H-1504; a value already in the environment wins). Playwright starts `ng serve --configuration emulators --port 4320` (E2E_PORT): the dev build
  with `src/environments/environment.emulators.ts`, which only changes the project id to `demo-rift-builder`, so the
  app's Auth email link, Firestore and Functions calls match the emulators (H-865). The test reads the same file.
  Set E2E_BASE_URL to use a server already running instead (it must be built with that configuration).
  The emulator ports are shared with other sessions: if they are busy, wait.
- **Browser:** Chromium's full browser (`channel: 'chromium'`). The default headless shell crashed the page right after
  the first sign-in sync on this PC (5 of 6 runs, 2026-12-06); the full browser never did.
- **"spawn UNKNOWN" when the full browser starts (Windows, seen 2026-12-24):** if the browsers were installed from inside
  the Claude desktop app, Windows keeps the app's `%LOCALAPPDATA%` writes in a private folder, and the full Chromium
  can't be started through the normal path. For that run, set `PLAYWRIGHT_BROWSERS_PATH` to the real folder:
  `%LOCALAPPDATA%\Packages\<the Claude package>\LocalCache\Local\ms-playwright`.
- **Little memory: a finished build instead of `ng serve` (H-1845).** From `web/`, with one or more file names (with or without `.emu.ts`):
  `npm run e2e:emulators:low-memory -- new-deck-draft-h1829`.
  - **It needs** Java 21 or newer (`JAVA_HOME` first, then PATH), ports 4320 (`E2E_PORT`), 9099, 8080 and 5001 free, and 4.5 GB free
    memory, checked before the build and again before the test. If not, it says so and starts nothing further. Set
    `PLAYWRIGHT_BROWSERS_PATH` yourself where needed (see "spawn UNKNOWN" above).
  - **From another worktree:** merge `dev` first so the script is there, run `npm ci` once in `web/` and once in `functions/`, then the same
    command from that worktree's `web/`. It tests that worktree's code. All worktrees share the ports, so one run at a time.
  - **It runs** the functions build, the app build into a temp folder, `brain/Agents/scripts/static-server.mjs`, then the emulators with
    the tests (no trace), with one line per step: seconds and free memory. After 20 s in a row under 1 GB it stops. However it ends
    (Ctrl+C too), it stops what it started, deletes the build and checks the ports. Only a forced end of the script itself skips that.
  - **Exit code:** the test's; 1 = not started or a step failed; 2 = too little memory. `E2E_START_GB`, `E2E_STOP_GB` and
    `E2E_STOP_SECONDS` change the limits.
  - **Measured on the laptop** (2026-12-25, board run 11, started from a Node script, one run each): with `ng serve` this test took free memory
    from 4.78 GB down to 0.39 GB and was stopped. Against a finished build it passed: 5.06 GB down to 2.83 GB; the build itself
    5.43 GB down to 3.24 GB, in 91 s.
  - **Full run of this command** (2026-12-25, board run 14, laptop, one run, started with `E2E_START_GB=4.2` and 4.5 GB free): passed in
    187 s. Lowest free memory 2.41 GB in the app build (91 s) and 2.42 GB in the test (81 s). All ports free afterwards.
  - **Stopping for low memory, in real runs** (2026-12-26, laptop, exit code 2 each time, nothing left running, build folder gone):
    refused at the start ("build not started: 4.05 GB memory free, 9999.00 GB needed"); refused after both builds ("test not started:
    3.68 GB memory free, 3.90 GB needed", a real shortage: the app build started from 3.57 GB and got down to 1.39 GB); and stopped by
    the memory watch during the app build ("stopped: free memory was under 9999.00 GB for 25 s"). A stop by the watch with the emulators
    running has not been tried.
  - For the plain `*.e2e.ts` files (not this command) add `--named-chunks` to the build: they block Firebase by the word in its file name.
- **Page crashes are app bugs until shown otherwise (H-1322, 2026-12-14).** "Page crashed" on a 390 px email-link sign-in
  was the app: the Set a password dialog opened inside the link clean-up's route view transition (`vt-instant`), and
  Chromium's renderer died (`Target.targetCrashed` errorCode -2147483645, 0x80000003), in Playwright's Chromium and in
  Edge stable, headless and headed; not with `--disable-gpu`, and not at 1440 (Home's patterned Deck stats bar is
  painted differently there). Fix: dialogs the app opens on its own wait for `routeSettled()`
  (`shared/route-transition.ts`), as card dialogs reopened by Back already did (H-699). To investigate a crash:
  `browser.newBrowserCDPSession()` with `Target.setDiscoverTargets` gives the crash code; CSS injected with
  `page.addInitScript` (`display: none`, `visibility: hidden`) narrows down what is painted at that moment.
- **Accounts:** fresh ones each run (`a-<run>@example.test`). The test asks the app to send the email link, reads it
  from the Auth emulator (`/emulator/v1/projects/<id>/oobCodes`) and opens the app's continue URL with its `mode` and
  `oobCode`. Usernames, the Small test set, friend requests, the wishlist and the trade all go through the UI.
- **Checks on the server:** the Firestore emulator REST API with `Authorization: Bearer owner` (rules skipped) reads
  `usernames/<name>` for the uid and `users/<uid>/state/collection` (`cards[cardKey].p[copyKey]`) for the counts.
- **Cold loads of friend pages work** since H-865: the test opens A's wishlist with a deep link
  (`/friends/<uidA>/wishlist`), which checks FRND-068 on a real session restore.

| Test (file in `web/e2e/`) | Checks |
|---|---|
| `trades-two-user.emu.ts` | **SPEC-019 AC 23 / TRADE-163 (d)** ([[Trades]]): two fresh accounts become friends; A wishes for a card; B offers it from A's wishlist and asks for one of A's cards; A counters (×2); B accepts. Both cloud collections move by the right counts, A's wishlist counts down, the notices on both sides (sent, counter-offer, "Trade done", "accepted your trade" with the wishlist sentence), B's accepted trade page (Accepted, no actions, "Added to Card Inbox") and A's History. |
| `displayed-cards-h1892.emu.ts` | **SPEC-018 ACs 41, 43 to 45, 47** ([[Friends and Visibility]]): A picks two cards and saves; B sees them on A's tile in that order, the Battlefield turned; A hides the first and B sees only the second after Refresh; A removes both and B sees the Legends of A's decks. The menu and the picker at 1440 and 390. |
