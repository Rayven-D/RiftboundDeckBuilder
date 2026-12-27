# UI sweep: environment and test accounts

Everything runs on the **Firebase emulators** (project `demo-rift-builder`, never a real project)
and a dev server built with `--configuration emulators`, so the sweep can sign in, sync, make
friends and trade without touching production. Same setup as `npm run e2e:emulators`
([[Browser Tests]], `web/e2e/friends-two-user.emu.ts`).

## Quick way: ready-made kit and a finished build (used 2026-12-26)
Faster than the steps below, and lighter on the PC than `ng serve`. The scripts are in `kit/` beside this file.

1. **Build and servers.** Build once with `--configuration emulators` and serve the files:
   `node brain/Agents/scripts/static-server.mjs <dist>/browser 4330`. Emulators: Auth, Firestore, Functions,
   with `FUNCTIONS_DISCOVERY_TIMEOUT=60`.
2. **Accounts.** `node kit/seed.mjs <repo root> <kit copy>` makes A, B, C and **R** (real cards, some foil and
   promo), plus invented prices and stand-in cards. Passwords are made at run time and stand only in
   `accounts.json`. A and B get their test data in the app (`load-large.js`, `load-small.js`).
3. **Sign in.** `node kit/make.mjs <kit copy>` writes one `signin-<a|b|c|r>.js` per account (it also expects
   `cam.js`, the bundled `web/e2e/fake-camera.ts`). Each one clears the browser's data first.
4. **Put the kit copy in `.claude/screenshots/<sweep>/kit/`** (not in git): `browser_run_code_unsafe` only
   reads files inside the worktree. Never commit `accounts.json` or the `signin-*` files.
5. `phone.js` sets 390x844 with touch, `desktop.js` undoes it, `swipe.js` is a real finger swipe,
   `node call.mjs b acceptTrade '{"tradeId":"..."}'` acts as another account without a second browser.

Good to know:
- **Use R** for adding cards, scanning, the Set checklist and building decks: test data blocks adding, and its cards have no domains.
- Tests that read the clipboard hang the browser. Look at the notice only, and keep every wait under 10 seconds.
- Chrome and Firestore grow during a run. Restart the browser below 1.5 GB free memory, stop below 1 GB.
- After the emulators stop, the Firestore `java` can stay behind and hold port 8080. Stop it only if it is yours (start time, command line).
- `firebase emulators:export` before a break, `--import` after it: the accounts stay the same.

## Servers (started and stopped by `/ui-sweep`, never by `ui-tester`)
`.claude/launch.json` has two entries, both running from the sweep worktree
`.claude/worktrees/ui-sweep` (detached at `origin/dev`, see SKILL Step 1):
- `ui-sweep-emulators`: builds the worktree's `functions/`, starts Auth 9099, Firestore 8080, Functions 5001 (JDK 21 put first on PATH).
- `ui-sweep-web`: the worktree's `ng serve --configuration emulators --port 4330` → base URL `http://localhost:4330`.
- If the build still fetches card data from `/api` (a `web/proxy.conf.json` exists in the worktree),
  also start the `services` entry, or accounts without test data get no card data (`/api/sets` 502
  on 2026-12-09). Once card data ships as the static snapshot (ADR-0013) this is not needed.

Start both with `preview_start {name}` (emulators first; wait until
`curl -s http://127.0.0.1:9099/` answers and `preview_logs` shows "All emulators ready"). If the
ports are already taken, check `curl -s http://127.0.0.1:4400/emulators` (hub): if it is another
session's `demo-rift-builder` emulators, **reuse them and don't stop them**; otherwise wait and
retry, or ask RJ. Port 4330 busy → another sweep is running: stop and tell RJ.
Stop what you started at the end with `preview_stop`.

## Test accounts (made fresh each run)
`RUN` = a short base-36 timestamp. Usernames are at most 20 characters.

| Account | Email | Username | Data | Used for |
|---|---|---|---|---|
| A | `a-<RUN>@example.test` | `SweepA<RUN>` | **Large** test set (5,000) | the main account: every area, many items |
| B | `b-<RUN>@example.test` | `SweepB<RUN>` | **Small** test set (150) | friend of A, trades, friend pages |
| C | `c-<RUN>@example.test` | `SweepC<RUN>` | none | empty states; deleted last (Delete account and data) |
| — | signed out | — | — | gates, Home, Tournaments, Changelog, Privacy |

The longest-username case: the Shell area changes B's username to exactly 20 characters
(`SweepB` + padding) during its run and leaves it that way.

## First: clear the origin's storage (every run)
The Playwright browser keeps its profile between runs. An old emulator session left in
IndexedDB makes the app show a stale account and retry a dead refresh token (400s from
`securetoken`) instead of the Sign in button (seen 2026-12-09). Before making accounts:

```js
async (page) => {
  await page.goto('http://localhost:4330/favicon.svg');
  await page.evaluate(async () => {
    localStorage.clear(); sessionStorage.clear();
    for (const db of await indexedDB.databases()) await new Promise((r) => { const q = indexedDB.deleteDatabase(db.name); q.onsuccess = q.onerror = q.onblocked = r; });
    for (const k of await caches.keys()) await caches.delete(k);
  });
  await page.context().clearCookies();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:4330/');
  return await page.getByRole('button', { name: /Account|Sign in/ }).allInnerTexts(); // expect ["Sign in"]
}
```

## Sign in (paste into `browser_run_code_unsafe`)
Signs the current page in as `EMAIL` through the app's email-link flow (with a
password layout first, as of 2026-12-25), reading the link from the Auth emulator. Replace `EMAIL`.

```js
async (page) => {
  const EMAIL = 'a-RUN@example.test';
  const AUTH = 'http://127.0.0.1:9099', PROJECT = 'demo-rift-builder';
  const codes = async () => (await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()).oobCodes.filter((c) => c.email === EMAIL);
  const had = (await codes()).length;
  await page.goto('http://localhost:4330/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email address' }).fill(EMAIL);
  const mail = dialog.getByRole('button', { name: 'Email me a sign-in link' });
  await mail.click(); // the password field goes away
  await dialog.getByLabel('Password', { exact: true }).waitFor({ state: 'detached' });
  await mail.click(); // sends the link
  let link;
  for (let i = 0; i < 40 && !link; i++) { const c = await codes(); if (c.length > had) link = c.pop().oobLink; else await page.waitForTimeout(250); }
  if (!link) throw new Error('no sign-in link from the Auth emulator');
  const sent = new URL(link), back = new URL(sent.searchParams.get('continueUrl'));
  for (const k of ['mode', 'oobCode', 'apiKey', 'lang']) { const v = sent.searchParams.get(k); if (v) back.searchParams.set(k, v); }
  await page.goto(back.toString());
  // First sign-in only: "Set a password". Made at runtime, never written down.
  const set = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Set a password' }) });
  if (await set.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
    await set.getByLabel('New password', { exact: true }).fill(['Sweep', 'pass', Date.now().toString(36)].join('-'));
    await set.getByRole('button', { name: 'Save password' }).click();
    await set.waitFor({ state: 'hidden' });
  }
  return 'signed in ' + EMAIL;
}
```

**Gotchas (2026-12-13):** the Functions emulator can time out loading on a cold start
("User code failed to load ... Timeout after 10000"), and then `claimUsername` fails with a CORS
error and the username dialog says "Couldn't save your username". Check the Functions log for
that line *before* making accounts; if it is there, restart `ui-sweep-emulators` (this wipes Auth,
so clear the browser storage again). Make the accounts one per `browser_run_code_unsafe` call:
one long call crashed the Playwright tab. A username skipped with "Not now" is set from
account menu, Account Information, Add username (the textbox is `getByRole('textbox', {name: 'Username'})`).

## First sign-in of a new account: username and test data
After the sign-in above, on a **new** account:

```js
async (page) => {
  const NAME = 'SweepARUN', SET = 'Large: 5,000 cards'; // B: 'Small: 150 cards'; C: SET = null
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Username' }).fill(NAME);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.waitFor({ state: 'hidden' });
  if (!SET) return 'username set';
  await page.getByRole('link', { name: 'Collection' }).first().click();
  await page.getByRole('button', { name: 'Load test data' }).click();
  await page.getByRole('dialog').getByText(SET).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 60000 });
  return 'loaded ' + SET;
}
```

If a label or button name has changed (the UI moved on), find the new one with
`browser_snapshot`, finish the step by hand, and note the change in the run report so this file
gets updated.

Make the accounts in the order **C, B, A** (sign out between them from the account menu), so the
run starts signed in as A. Record emails, usernames and uids (account menu, or the Firestore
emulator `usernames/<name>` doc with `Authorization: Bearer owner`) in the run report.

## Switching accounts mid-area
Sign out from the account menu (sign-out clears the device, SPEC-010): the account button is
named `Account: <username>`, the item is menuitem "Sign out", then a **"Sign out?"** dialog opens
after a short animation; click its "Sign out" button (wait for the dialog, don't test
`isVisible()` at once). Then the sign-in snippet again. The cloud data comes back with the first sync. Return to A before handing over to the
next area.
