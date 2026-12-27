# Cloud Functions

Scaffold from H-836 (see [[Plan Friends and Trades]]). Callables: `ping` (H-836), `claimUsername` (H-831), the friend callables and `deleteSocialData` (H-832), the trade callables (H-880).

## Layout
- `functions/`: TypeScript, `firebase-functions` v2 (callable `onCall`), `firebase-admin`, Node 22. Own `package.json` and lockfile.
  - `src/index.ts` exports every function (`ping`, `claimUsername`), each later item in its own commented block. `src/config.ts` holds `REGION`. `src/guards.ts` holds `requireAuth(request)` (returns uid or throws `unauthenticated`) and `fail(code, message)` (typed `HttpsError`).
  - `test/*.test.ts`: Vitest, run against the emulators.
- `shared/` (repo root): pure TypeScript with no Angular or Firebase imports, used by both sides. Today: `shared/ping.ts`.
  - web: import as `@shared/ping` (path alias in `web/tsconfig.json`; `ng build` picks the files up from the import).
  - functions: import by relative path (`../../shared/ping`). `functions/tsconfig.json` has `rootDir: ".."`, so `shared/` compiles to `functions/lib/shared/` next to `lib/functions/src/`, and `main` is `lib/functions/src/index.js`. Deploy uploads `functions/` only, so the compiled copy is what runs. Do not use a path alias in functions (nothing rewrites it at runtime).
  - Tests for shared logic: add a spec on each side that imports it, or one in `functions/test/` (web `ng test` only scans `web/src`).

## Commands
- `cd functions; npm install; npm run build`
- `cd functions; npm run test:functions`: builds, then runs `firebase --config ../firebase.json emulators:exec --only functions,firestore,auth --project demo-rift-builder "npx vitest run"`. Needs Java 21 on PATH (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin` if an older Java comes first). Emulator ports are in `firebase.json` (functions 5001, firestore 8080, auth 9099).
- CI: `.github/workflows/functions-ci.yml` builds and tests on PRs into `dev`. It does not deploy.
- Deploy: `firebase deploy --only functions` (the `predeploy` in `firebase.json` builds). RJ runs this himself, in the order of "Release order" below. The production hosting workflow is unchanged and does not deploy functions. `firebase.preview.json` is hosting-only (preview channels cannot hold functions), so it is untouched.

## Region
One constant, `REGION = 'us-south1'` in `functions/src/config.ts`. Cloud Run functions supports us-south1 (Dallas, 2nd gen only), which matches the Firestore location. Source: https://firebase.google.com/docs/functions/locations (checked 2026-12-04). The web client must pass the same region to `getFunctions(app, 'us-south1')`.

## Pattern for a callable
```ts
export const ping = onCall({ region: REGION }, (request): PingReply => pingReply(requireAuth(request)));
```
Always set `region: REGION`, call `requireAuth` first, throw with `fail(code, message)`, and keep the reply type in `shared/` so the client shares it.

## Unique usernames (H-831, SPEC-010 0.27 SYNC-167…171)
- **Shared logic:** `shared/username.ts` holds the SYNC-153 check (`normalizeUsername`, `checkUsername`, `usernameLength`, `USERNAME_MAX`), the SYNC-167 key (`usernameKey`: `toLowerCase()`, U+2019 → `'`, NFC) and the callable's shapes (`ClaimUsernameRequest`, `ClaimUsernameReply`, `ClaimUsernameReason`, `CLAIM_USERNAME`, `FUNCTIONS_REGION`). `web/src/app/shared/account/username.ts` re-exports it (UI strings stay there). AC 103's key cases are `shared/username-key-cases.ts`, run by `web/.../username-key.spec.ts` and `functions/test/username-key.test.ts`.
- **`claimUsername`** (`functions/src/usernames.ts`, exported from `index.ts` in its own H-831 block): input `{ username }`, result `{ username: display }`. Errors (`HttpsError`, `details.reason`): `unauthenticated`; `invalid-argument` / `empty`, `too-long`, `not-allowed`; `failed-precondition` / `no-account`; `already-exists` / `name-taken`. One transaction reads `usernames/{key}`, `users/{uid}` and (when the old name has another key) the old index document, then sets `usernames/{key}` = `{ uid, name, claimedAt }`, deletes the old key if the caller held it, and updates `users/{uid}`: `username`, `updatedAt`, `syncedAt` (server time), `usernameReleased` removed. After it, best effort, `users/{friend}/friends/{uid}.username` for every friend (update only). The name is never logged.
- **Client:** `createFirebaseAdapters` builds `getFunctions(app, 'us-south1')` (`connectFunctionsEmulator` 127.0.0.1:5001 in development) and passes a `claimUsername` caller to `FirestoreRemoteStore`; `setUsername` returns `'ok' | 'name-taken' | RemoteErrorCode` (`claimErrorCode` maps `FunctionsError.code`). Local `ng serve` with emulators now needs the functions emulator too for Save username.
- **Migration (SYNC-170):** `functions/src/tools/username-migration.ts` (plan + apply) and the CLI `functions/src/tools/migrate-usernames.ts` (compiled with the build; not a deployed function). Earliest = smaller Auth `metadata.creationTime`, then `users/{uid}.createdAt`, then uid; an existing `usernames/{key}` claim wins; losers and names failing SYNC-153 get `username` deleted and `usernameReleased` = the old name. Each key is applied in its own transaction that re-reads the index and holders, so it is idempotent and safe beside live claims. Prints counts and released uids only.
  - **Run (RJ, never from an agent against production):** credentials first (`gcloud auth application-default login`, or `GOOGLE_APPLICATION_CREDENTIALS` = a service-account key file), then `cd functions`, `npm install`, and:
    - dry run (reads only): `npm run migrate:usernames -- --project riftbound-deckbuilder`
    - apply: `npm run migrate:usernames -- --project riftbound-deckbuilder --write`
    - `--project` has no default. With `FIRESTORE_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST` set it runs on the emulators (the tests do this via `emulators:exec`).
  - **Order (SYNC-170 (a)):** deploy `claimUsername` and the rules, run the migration, then ship the web build that calls `claimUsername`. Between the rules deploy and the new web build, the old web's Change username fails with "Couldn't save your username…" (the old client write is now denied).
- **Rules:** `firestore.rules` H-831 blocks: `usernames/{key}` closed to clients; `validAccountUpdate` accepts `username` and `usernameReleased` only unchanged (`sameField`). The v0.16 `validUsername` regex is removed (no client writes the name any more).
- **Tests:** `functions/test/claim-username.test.ts` (callable on the emulators: checks, name-taken, release, case change, friend edges, concurrent claims), `migrate-usernames.test.ts` (plan + AC 106 on the emulators, with Auth creation times set by `importUsers`), `functions/test/emulator.ts` (helpers: clear emulators, sign up, seed, call). Function test files run one at a time (`fileParallelism: false`) because they clear the shared emulators.

## Friends (H-832, SPEC-018 FRND-010…027, FRND-090; SPEC-010 SYNC-173)
- **Callables** in `functions/src/friends.ts`, exported from `index.ts` in its own H-832 block: `sendFriendRequest`, `acceptFriendRequest`, `declineFriendRequest`, `cancelFriendRequest`, `removeFriend`, `deleteSocialData`. Shapes and limits in `shared/friends.ts`; contract in [[API Contracts]] "Friends".
- Every change to requests and edges runs in one transaction; friend counts use `tx.get(query.count())` (one aggregate read). The send rate counter (`rateLimits/{uid}`) is its own small transaction before the send, so refused sends count too.
- **Trade hooks:** `functions/src/trade-hooks.ts` (H-880): `readOpenTradesBetween` + `cancelTradesInTx` run inside the `removeFriend` transaction (TRADE-130, `unfriended`); `cancelOpenTradesOf(uid)` (called by `deleteSocialData`) cancels open trades (`accountDeleted`), deletes the user's receipts and anonymises every trade naming them (TRADE-131), in batches of 400.
- **Tests:** `functions/test/friends.test.ts` (17 cases by FRND id: ACs 1 to 6, 8, 20; limits seeded with the Admin SDK). Rules and the browser listeners: `web/rules-tests/friends.test.ts`.
- **Deploy order:** `firebase deploy --only functions,firestore:rules`, then the web build. SYNC-174: no build that lets users send a request may reach production until RJ approves the privacy notice 0.6 text.

## Friend view (H-860, SPEC-018 FRND-060…066)
- **Callable** `getFriendView` in `functions/src/friend-view.ts`, exported from `index.ts` in its own H-860 block. It reads the caller's account, the edge, the friend's account and five state documents in one `getAll`, plus one `where('deletedAt', '==', null)` query on the friend's decks; then `readFriendViewInput` and `buildFriendView` from repo-root `shared/friend-view.ts`. Read-only; contract in [[API Contracts]] "Friend view".
- `plain()` turns Firestore `Timestamp`s into ms before the shared reader runs. An unreadable sharing document refuses the call (`unavailable` / `sharing-unreadable`) instead of sending anything.
- **Tests:** `functions/test/friend-view.test.ts` (16 cases by FRND id: the checks and codes, hidden decks / folders / cards never in the response body, lock state, wishlist, partial, Remove friend then `not-friends`). **AC 19 / FRND-066 (read count) is unchecked:** no test counts document reads, so the `friend-view.test.ts` titles do not name AC 19; by the code a call makes 8 + max(1, N) reads (the caller's account, the edge, the friend's account, five state documents, and the decks query: N decks, at least 1 read), one more than FRND-066's 7 + max(1, N) estimate because of the caller's username check (FRND-004).
## Trades (H-880, SPEC-019 TRADE-060…068, TRADE-090…099)
- **Callables** in `functions/src/trades.ts`, exported from `index.ts` in its own H-880 block: `proposeTrade`, `counterTrade`, `acceptTrade`, `declineTrade`, `cancelTrade`. Contract: [[API Contracts]] "Trades back end". Errors go through `refuseTrade(reason, details)` (code from `TRADE_ERROR_CODE`).
- `functions/src/trade-data.ts` reads one user's `state/*` documents and every deck in the transaction and turns them into `TradeUserData` (times in ms) for the shared plan; `ready` is false for a newer `schemaVersion`, a wrong shape, owned cards without `copiesMigratedAt`, or an unreadable `state/sharing` (propose and counter read the friend's sharing).
- **Accept** is one transaction: reads the trade, the caller's account, both edges, both users' data, then `planTradeAccept()`; on success writes both users' changed documents, both receipts and the trade; on any refusal it writes nothing. Old lock keys (not `d|…`) are ignored once copies are migrated.
- **Tests:** `functions/test/trades.test.ts` (27 cases by TRADE id, ACs 2 to 10, 15 to 18, 21, 22, on the AC example data); shared logic in `web/src/app/shared/trades/trade-plan.spec.ts`; rules and the listener in `web/rules-tests/trades.test.ts`.
- **Deploy order:** `firebase deploy --only functions,firestore` (rules, indexes and TTL), then the web build.

## TCGplayer prices (H-1512, SPEC-021 PRICE-010…025, PRICE-110, PRICE-111)
- **Scheduled function** `syncTcgPrices` in `functions/src/price-sync.ts` (`onSchedule`, every day at 21:00 UTC, `0 21 * * *`, time zone `UTC`; daily since 2026-12-22, RJ, H-1620), linking in `functions/src/price-link.ts`, the document type in `shared/tcg-prices.ts`. Contract: [[API Contracts]] "TCGplayer prices". Since H-1763 it also writes the stand-in list `prices/standins` (`functions/src/stand-ins.ts`, types in `shared/stand-ins.ts`) in the same transaction; a fault in that step leaves the list as stored, logs an error and never stops the prices: [[API Contracts]] "Stand-in list". The hand-written lists live in `functions/src/stand-ins.ts` (H-1769): promo groups and products, special-set products and prefixes, number corrections; the special sets' names in `shared/stand-ins.ts`. A change to them reaches the list on the next functions deploy.
- **Build step:** `npm run build` = `tsc` then `node lib/functions/src/tools/price-printings.js`, which writes `lib/price-printings.json` from `data/cards.json`. Redeploy functions after a new card snapshot so the sync links the new printings.
- **Tests:** `functions/test/price-sync.test.ts` (pure, fixture JSON in `test/price-fixtures.ts`, invented ids and prices; runs without emulators: `npx vitest run test/price-sync.test.ts`), `stand-ins.test.ts` (pure, `npx vitest run test/stand-ins.test.ts`), `price-sync-firestore.test.ts` (emulator), `price-link-cache.test.ts` (AC 6 on the local git-ignored TCGCSV cache, skips without it). Rules: `web/rules-tests/prices.test.ts`. Never call tcgcsv.com from tests; never commit TCGplayer JSON (public repo).
- **Emulator:** the functions emulator ignores the schedule ("pubsub emulator does not exist"), so `test:functions` never fetches TCGCSV.
- **Deploy (RJ):** with everything else, in "Release order" below. In the 2026-12-15 release never this function and the rules alone, because `acceptTrade` changed too; the stand-in list's deploy is different, see "Deploy for the stand-in list" below. A v2 scheduled function needs the Cloud Scheduler API on the project (the CLI offers to enable it). The first run writes the document; to run it once by hand, use "Force run" on the job in Cloud Scheduler.

## Release order (H-1557; from [[Validation H-1539]], 2026-12-15)
For the release with foil and promo marks per place (H-1521, H-1559) and TCGplayer prices (H-1512, H-1513). RJ runs every step, from a checkout of **the exact commit that will be merged**. Hosting is last: merging `dev` into `main` deploys the web app by itself within minutes (`.github/workflows/firebase-hosting-deploy.yml`), and nothing else.

`sync-test` uses the production Auth and Firestore, so steps 1 to 5 also come before the new web app goes to `sync-test`.

| Step | Command or place | Check | Roll back |
|---|---|---|---|
| 0. Safety copy | Google Cloud console: turn on point-in-time recovery, or make an export (both cost money) | It is there | Nothing to undo |
| 1. Indexes | `firebase deploy --only firestore:indexes --project riftbound-deckbuilder` | | Leave them |
| 2. Wait for the indexes | Firebase console, Firestore, Indexes | All say "Enabled". Until then only the open-trades queries fail | |
| 3. Rules | `firebase deploy --only firestore:rules --project riftbound-deckbuilder` | **Wait 10 minutes** (Google: up to 10 minutes to reach everywhere) | **Never.** With the older rules, an account the new app has written (`lastSeenRelease`, `showPrices`) can fail to sign in on a fresh browser. Fix forward |
| 4. Functions | `firebase deploy --only functions --project riftbound-deckbuilder` (all of them) | The list in the console shows every function, `syncTcgPrices` included | **Not once any account has opened the new web app.** Fix forward. `syncTcgPrices` alone can be paused in Cloud Scheduler |
| 5. First price run | Google Cloud console, Cloud Scheduler, the `syncTcgPrices` job, "Force run" | Firestore has `prices/tcgplayer` with `enabled: true` | Set `enabled: false` in that document: prices go for everyone; a browser looks again after up to 24 hours |
| 6. Hosting | RJ merges `dev` into `main` (and keeps the `dev` branch) | The workflow is green | Firebase console, Hosting, release history, Rollback. **Keep the rules, functions and indexes as they are** |
| 7. One test account | Sign in on production | The account converts, its deck syncs (the menu reads "Synced", no waiting changes), prices show, a trade works | |

- **Why this order:** the older web app works with the new indexes, rules and functions; the new web app does not work fully with the older ones (a deck with marks is refused by the older rules, and the older `acceptTrade` leaves more marks than copies on a deck). Since H-1559 the new app recovers from both, but the user would see "Some data couldn't be synced" until the rules are there.
- **Without step 5** the first document comes at the next 21:00 UTC. Until then no chip, total, notice or error shows. A browser that looked and found no document looks again after 1 hour (PRICE-112, since H-1559).
- **After a hosting rollback** the older app ignores the marks (`m`, `copyMarks`) and the two new account fields. Rolling forward again in the same browser is safe since H-1559 (SYNC-190).
- **Secrets and APIs:** no secret and no new environment value. `syncTcgPrices` needs the Cloud Scheduler API (the CLI offers to turn it on); whether it is on already was not checked.
- **Costs** (estimates from the code and Google's price page, 2026-12-15): the first load of each account writes `state/folders` once plus one write per deck that gets a mark; prices cost one read per browser per 24 hours; the price run is about 33 TCGCSV requests and one write a day (daily since 2026-12-22). All well inside the free tier at the current size. The Scheduler job is free within 3 jobs per billing account. Step 0 costs extra (not estimated).

**Undo for one account** (only with the **older** hosting live; if the new app opens the account again, it converts again to the same result). There is no tool for it in the repo. One admin commit:
- `state/folders`: remove `m` from every placement that has it and set that placement's `t` to now; set the document's `updatedAt` to now and `syncedAt` to the server time.
- Every deck with `copyMarks`: delete the field, set `copiesUpdatedAt` to now and `syncedAt` to the server time.
- `users/{uid}`: delete `showPrices` and `lastSeenRelease`.

### Deploy for the stand-in list (H-1763, H-1764; checked against dev 5222a9dc, 2026-12-25)
The table above was written for the release with marks and prices. For the stand-in list its order still holds, with these differences:
- **First compare what is live with `main`:** the rules, the functions list and the source of `syncTcgPrices`. If anything differs, stop and find out why.
- **Steps 1 and 2 (indexes):** nothing to do; `firestore.indexes.json` is the same on `main` and `dev`.
- **Step 3 (rules):** as in the table. The only new access is reading `prices/standins` when signed in.
- **Step 4 (functions):** only `firebase deploy --only functions:syncTcgPrices --project riftbound-deckbuilder`. No other function changes against `main`, so this holds only when the live functions match `main`.
- **Step 5 (first run):** also check that `prices/standins` exists with `enabled: true`. To switch stand-ins off, set `enabled: false` there; browsers follow within 24 hours.
- **Before `sync-test`:** steps 3 to 5 come first here too. Until the release, today's public app shows a stand-in someone added on `sync-test` as "Printing no longer found" (read in the code, not tried); the copy stays saved.
- Each deploy needs RJ's OK, and so does the push to `sync-test`.
- **Compared before the deploy, 2026-12-25 (by the Session Orchestrator):** it matched, with one part checked only indirectly.
  - Rules: the live text was identical to `firestore.rules` on `main`; read back after the deploy, identical to dev 5222a9dc.
  - Functions: all 15 expected ones were active (2nd gen, `us-south1`, `nodejs22`). After the deploy only `syncTcgPrices` had a new version.
  - The live source of `syncTcgPrices` was **not** compared line by line. The evidence: its last deploy was 2026-12-23 04:20 UTC, two minutes after 26b210bf was committed, and its runs on 2026-12-23 and 2026-12-24 had no errors.
  - `prices/standins` didn't exist yet.
- **Status 2026-12-25:** steps 3 and 4 done from dev 5222a9dc with RJ's OK (rules 14:33 UTC, `syncTcgPrices` 14:44 UTC, after the 10 minutes' wait). No "Force run". Step 5, the first run (21:00:06 UTC; figures from the Session Orchestrator, not read again here): "syncTcgPrices written"; `prices/standins` exists with `schemaVersion: 1`, `enabled: true` and 117 entries, all with name, key and id; `prices/tcgplayer` is enabled and has the same time.
  - Stand-ins: 117 cards with 116 codes; none gone; left out: pair 26, noSet 6, serial 5. Promo: 191.
  - Prices linked: 1,394. No name match: UNL-T01 to T08, VEN-T01 to T06. Name mismatch: OGN-271 to 274/298, SFD-T01 to T03.
  - The Riot data session's own look at the run is still to come.

### Deploy of 2026-12-26 (H-1894, H-1840, H-1930)
- By the Session Orchestrator from dev 0d668820, with RJ's OK: `getFriendView`, `deleteSocialData`, `syncTcgPrices` and `acceptTrade` at 05:30 UTC, then the Firestore rules at 05:31 UTC. Indexes unchanged, no other function touched.
- Checked: all four deploys succeeded, and the three callables answer 401 signed out. Still open is what the three board rows name.

## Gotchas
- **"User code failed to load ... Timeout after 10000" on a deploy:** the PC is busy, not the code (it loads in under 1 s). Put `FUNCTIONS_DISCOVERY_TIMEOUT=60` in front of the deploy command (Git Bash). Seen 2026-12-26; it ended before the upload, so nothing had changed.
- Calling a callable over HTTP in tests: `POST http://127.0.0.1:5001/<project>/us-south1/<name>` with body `{"data": {...}}`; sign users up via the auth emulator REST `accounts:signUp` and send `Authorization: Bearer <idToken>`. Signed out gives HTTP 401 `UNAUTHENTICATED`. See `functions/test/ping.test.ts`.
- The emulator warns when the global Node differs from 22 and runs on the host Node; fine for tests.
- Call `initializeApp()` once, in `index.ts`; use `getFirestore()` from `firebase-admin/firestore` elsewhere.
- The `demo-` project id keeps the emulators offline from real services.
- The web lint rule that confines Firebase SDKs to the adapter folder does not cover `shared/`; keep it pure by hand.
