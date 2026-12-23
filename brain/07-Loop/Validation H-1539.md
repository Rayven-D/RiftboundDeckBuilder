---
tags: [loop, validation]
updated: 2026-12-22
---
# Validation H-1539

Old and new client compatibility before any deploy of the per-place marks and TCGplayer prices ([[Physical Copies and Folders]] COPY-108, COPY-109; [[Accounts and Sync]]; [[Trades]]).

2026-12-15 · H-1539 · **FAIL** (questions 1 to 4 have an observed result, 5 is listed; the old client works, but four release blockers were found) · real browser clients on the emulators, see How it was run · H-1553, H-1554, H-1555, H-1556 (P0), H-1557 (P1), H-1558 (P2)

No owned copy was lost in any run. What can be lost is a deck edit, and a folder's or deck's copies as seen on another device.

## How it was run
- **NEW** = c349872a. **OLD** = 1d37a3cd (`origin/main`, the live hosting deploy). Rules and functions deploy apart from hosting, so "old rules" and "old functions" = 1d37a3cd's is an **assumption**, not read from production. **DEV rules** = `origin/dev` c87fba1c (adds `lastSeenRelease`), reported live already.
- Two scratch clones outside the repo, each with its own `npm ci` in `web/` and `functions/`. Both real clients built with `ng build --configuration emulators`. One edit in each clone: `appVersion` set to `web-prod-1d37a3c` / `web-prod-c349872`, because production versions differ per build. A third copy, NEW2, is NEW with another `appVersion` ("the next build").
- One small server on one origin (`localhost:4330`) served OLD, NEW or NEW2 by cookie, so one browser profile could move between builds, as a hosting release or rollback does.
- Emulators `auth,firestore,functions`, project `demo-rift-builder`, JDK 21, one set at a time: first NEW functions, then OLD functions. Rules were swapped live with the emulator's `PUT /emulator/v1/projects/demo-rift-builder:securityRules`.
- Playwright 1.65.1, full Chromium, 1440 wide. Throwaway accounts, passwords made at run time. After each step the script read the account's Firestore documents as admin and the browser's `rift.*` storage, and compared per card: owned, marks, each folder, each deck, Card Inbox, plus the COPY-108 (b) invariant.
- Account documents were seeded in OLD's stored shape, then loaded by the real OLD client first.

**Fixture (A):** Gust OGN-169/298 ×10 with marks f5 p1 fp2 (runs marked "all marked": f5 p1 fp4): Folder A 3, Folder B 2, "Compat Deck" 3, Card Inbox 2. Charm ×4 (deck 2), Abandon ×3 (f1), Hextech Ray ×3 (Folder A 1), Wishlist Void Seeker want 2. **B:** Void Seeker ×3 (f1), Charm ×2, friend of A. Trades were made in the app.
**NEW's conversion, every time:** Folder A 3[f3], Folder B 2[f2], deck 3[p1], Card Inbox 2[fp2]; counts unchanged.

## Results
`n[marks]` = copies and their marks.

| # | Question | Setup | Observed | Verdict |
|---|---|---|---|---|
| 1a | OLD loads a converted account | NEW converted it and set `showPrices: false`; fresh OLD sign-in, NEW rules | Loads, "Synced", no error, no "newer data" block; `showPrices` and `lastSeenRelease` kept | PASS |
| 1b | OLD edits it | Paste a copy, paste a foil, move A → Inbox, Inbox → B, deck +1 Charm, delete from a folder, Remove from folder | Every write accepted. Counts right after each (Gust 10 → 11, Charm 4 → 5[f1]; delete 10 → 9). **OLD drops the place marks of what it writes:** `m` of each changed placement, the whole `copyMarks` of a changed deck. The collection's totals (f5 p1 fp2) stay | PASS for counts; lost mark **places** are accepted by COPY-109 (b) ("an older build ... is brought in line") and SPEC-015 Open question 30 (h) |
| 1c | NEW repairs after OLD | Other device or profile | Invariant true again, counts unchanged. Which copy is foil is guessed again in mark order, so a foil can show in another place than before | PASS (COPY-109) |
| 1d | OLD and NEW open at once | Two profiles, 3 rounds of 4 alternating edits | End: Gust 13[f8 p1 fp2], Charm 7, A 5, B 3, deck 3, all as expected on both; nothing pending | PASS |
| 1e | OLD comes back with offline **folder** edits made before the conversion | OLD offline moves 1 Gust A → B; NEW converts; OLD online (under and over 60 s) | OLD's move reaches the cloud, then NEW's next sync puts its converted A 3, B 2 back. Owned counts right; **the user's move is undone, no message** | **FAIL** H-1554 |
| 1f | Same, offline **deck** edit | OLD offline adds 1 Charm to the deck and saves; NEW converts; OLD online after 60 s | Deck back to Charm 2 on both devices: **the edit is gone, no message**. Control with OLD as the other device (no conversion): the edit survives (Charm 3) | **FAIL, P0** H-1554 |
| 1g | Same browser: an OLD tab stays open while the release goes live | Tab 1 OLD; tab 2 NEW converts; tab 1 moves 2 Gust A → B; tab 2 reloads | NEW writes Folder A `{c: 1, m: {f: 3}}` (more marks than copies) to its storage and the cloud. A fresh NEW device shows "Some account data couldn't be read." and **no Gust in Folder A**. A reload and Sync now of the first browser do not mend it. Also seen after a hosting rollback and roll forward in one profile. A → Card Inbox instead of A → B: clean | **FAIL, P0** H-1553 |
| 2a | OLD, NEW rules and functions: sync, sign-up, settings | Email-link sign-up, password, username change, Sync now | All work. Chromium crashed on OLD's email-link return in 2 of 2 runs (known, H-1322, fixed in NEW); after reopening, the sign-up completed | PASS |
| 2b | Trades | NEW functions; OLD-OLD, OLD-NEW, NEW-OLD: propose 9 Gust (all marked) for 1 Void Seeker, accept; propose and cancel | All three: B 9[f5 p1 fp3], A 1[fp1] in the deck, marks travel, totals right. Cancel: `cancelled`, `byProposer` (the first OLD-OLD cancel was read too early; a rerun passed). Wishlist want 2 → 1 | PASS |
| 2c | OLD has an offline move of the traded card while the friend accepts | 7 of 10 Gust traded | OLD merges and gives its normal "Some copies were no longer in your collection" notice; 3 left, 3 in the deck; NEW then finds nothing to repair | PASS |
| 3a | NEW client, 1d37a3cd rules | Existing account | Denied: **the converted deck**, `lastSeenRelease`, `showPrices`, the price read (silent, no chips). Accepted: collection, folders with `m`, account version. User sees "Some data couldn't be synced: decks (Compat Deck), account." Not a stop for the whole account: other documents sync. Every later edit of that deck is denied too, while the app says "Deck renamed." or "Deck saved." | **FAIL** H-1555 |
| 3b | NEW sign-up, 1d37a3cd rules | Email link | Denied. "You're signed in.", then **"Account deleted."**, signed out, no account document | Blocked until the rules are in |
| 3c | NEW client, DEV rules | Same | Sign-up and `lastSeenRelease` work. The converted deck and `showPrices` are denied, as 3a | **FAIL** H-1555 |
| 3d | Does it recover when NEW rules arrive? | Same page: Sync now; reload; again after 65 s | `showPrices` and `lastSeenRelease`: yes, at the next sync. **The deck: no**, after Sync now twice, a reload and 65 s. The menu reads "Synced, 1 change not synced yet". It goes through after the next edit of that deck, or by itself in the next build (NEW2) with the edits intact. This is SYNC-118 as written | **FAIL, P0** H-1555 |
| 3e | NEW client, OLD functions, NEW rules | All marked, 9 Gust traded, the giver's app closed | Counts right, but OLD `acceptTrade` leaves the deck's `copyMarks` (p1 fp2) beside 1 copy. **A fresh NEW device shows "No decks yet"** and "Some account data couldn't be read." It mends when the giver's first NEW browser opens. With the giver's app open it mends at once, with the wrong notice "Some copies were gone and were removed" | **FAIL, P0** H-1556 |
| 4a | Undo by rolling hosting back, NEW rules kept | OLD over converted data, fresh and same profile | OLD works; `m`, `copyMarks`, `showPrices`, `lastSeenRelease` stay in the cloud and `placementMarks` in the browser, all ignored by OLD. Rolling forward again in the same browser can hit 1g | Enough to run; not an undo |
| 4b | Rolling the **rules** back too | OLD client; account last written by NEW | DEV rules with `showPrices` set, or 1d37a3cd rules with `lastSeenRelease` set: OLD's account update is denied, and a fresh sign-in stops at **"Couldn't get your collection and decks."** Putting NEW rules back and Try again mends it. DEV rules with the switch never touched: works | **Never roll the rules back** H-1557 |
| 4c | Full undo for one account | Admin commit, below | Documents back to the old shape, same counts and totals; OLD works on them, also with 1d37a3cd rules. If NEW opens the account again it converts again, to the same result | Works |

**Undo of one account (4c), one admin commit:** in `state/folders` remove `m` from every placement that has it, set that placement's `t` and the document's `updatedAt` to now and `syncedAt` to the server time; in every deck with `copyMarks` delete the field, set `copiesUpdatedAt` to now and `syncedAt` to the server time; in `users/{uid}` delete `showPrices` and `lastSeenRelease`. Only do it with OLD hosting live. There is no tool for it in the repo.
**Backup:** the app keeps none, and the repo configures none. Firestore itself lets you read data up to 1 hour back when point-in-time recovery is off, and 7 days when on (firebase.google.com/docs/firestore/pitr, read 2026-12-15). Whether it or scheduled backups are on in production was not checked.

## Production deploy list
**Do not start before H-1553 to H-1556 are fixed or RJ accepts them.** Merging `dev` → `main` deploys hosting by itself within minutes (`.github/workflows/firebase-hosting-deploy.yml`), and nothing else. So **steps 1 to 5 are done first, from a checkout of the exact commit that will be merged, and the merge is the last step.** The workflow stops when a changelog entry has no date or the privacy notice has its placeholder.

`sync-test` uses the production Auth and Firestore: the same order applies before NEW goes there.

| Step | Command | Why here | Roll back |
|---|---|---|---|
| 0. Safety copy | Turn on point-in-time recovery or make an export in the Google Cloud console (both cost money) | The conversion writes on each user's first load and has no undo in the app | Nothing to undo |
| 1. Indexes | `firebase deploy --only firestore:indexes --project riftbound-deckbuilder` | Additive. `trades` (`parties`, `status`) serves the open-trades queries OLD already makes; the other entry takes `decks.copyMarks` out of indexing, so it should be there before the first converted deck | Leave it |
| 2. Wait until built | Firebase console, Firestore, Indexes: all "Enabled" | Until built, only queries that need the index fail (open trades). Writes and other reads go on | |
| 3. Rules | `firebase deploy --only firestore:rules --project riftbound-deckbuilder` | Must be before hosting: 3a to 3d. OLD works with them: 1a, 1b, 2a. Google: up to 1 minute for new queries, up to 10 minutes everywhere, so **wait 10 minutes** | **Do not**: 4b. Fix forward |
| 4. Functions | `firebase deploy --only functions --project riftbound-deckbuilder` (all: `acceptTrade` changed, `syncTcgPrices` is new) | Must be before hosting: 3e. OLD trades fine with them: 2b | Not after any account has converted (3e). Fix forward. `syncTcgPrices` alone can be paused in Cloud Scheduler |
| 5. First price run | Google Cloud console, Cloud Scheduler, the `syncTcgPrices` job, "Force run"; then check `prices/tcgplayer` exists with `enabled: true` | Otherwise the first document comes on the next Monday 21:00 UTC. Seen here: a browser that finds no document remembers that for 24 h | Set `enabled: false` in `prices/tcgplayer`: prices go for everyone (PRICE-100); browsers re-read once a day |
| 6. Hosting | RJ merges `dev` → `main` (keep the `dev` branch) | Last, so no NEW client meets old rules or functions | Firebase console, Hosting, release history, Rollback. Keep rules, functions and indexes as they are. Data: 4a |
| 7. Check | One test account: converts, deck syncs, prices show, a trade works | | |

- **Secrets, config, APIs:** no secrets and no new environment values (grep of `functions/src`). `syncTcgPrices` needs the Cloud Scheduler API on the project; the CLI offers to turn it on. Cloud Scheduler lists `us-south1` (Dallas), the functions' region (cloud.google.com/scheduler/docs/locations, page updated 2026-12-15). Whether the API is already on was not checked.
- **Index build time:** Google says a few minutes plus the time for existing data; not measured (the emulator does not enforce indexes). It blocks only the open-trades queries. If that index is missing in production today, those queries fail today as well.
- **Before the first price run users see** no chips, no totals, no TCGplayer notice and no error (observed; also when the rules deny the read). Once the document exists, a fresh browser shows prices at once; a browser that looked before shows them 24 h after that look (observed by moving its clock 25 h).
- **Cost.** Measured: conversion = one write to `state/folders` plus one per deck that gets a mark plus the account updates; prices = one read per browser per 24 h. From the code: the price run is one write a week and 2 + 2 × (number of TCGCSV groups) web requests. Estimated: well inside the free tier (50,000 reads and 20,000 writes a day) at the current size. The Scheduler job is free within 3 jobs per billing account, else $0.10 a month (firebase.google.com/docs/functions/schedule-functions). Point-in-time recovery or an export costs extra; not estimated.

## Key steps of the scripts
```js
// choose the build for a browser profile
await context.addCookies([{ name: 'build', value: 'old' /* new | new2 */, url: 'http://localhost:4330' }]);
// swap the rules while clients are open
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-rift-builder:securityRules',
  { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }) });
// 1f: OLD opens /decks/<id>/edit, context.setOffline(true), + Charm, Save; NEW signs in on another profile;
//     wait 60 s; setOffline(false); Sync now on NEW; read users/<uid>/decks/<id>.main
// 1g: OLD tab on /collection?in=<Folder A>; cookie = new; new tab in the same context converts;
//     OLD tab: Move 2 Gust to Folder B; reload the NEW tab; read state/folders.placements['<A>|gust'];
//     then sign in on a fresh NEW profile
// 3d: rules = dev; NEW signs in; rules = new; Sync now; reload; Sync now after 65 s; read the deck; cookie = new2; reload
// 3e: emulators with OLD functions; NEW proposes 9 Gust, closes; friend accepts; NEW on a fresh profile opens /decks
// 4b: NEW converts; rules = old; OLD signs in on a fresh profile, opens /collection
```
The scratch clones and scripts were deleted after the run.

## Not tested
- Production or `sync-test`: which rules, functions and indexes are live, whether the Scheduler API or backups are on.
- Index enforcement and build time; the real `syncTcgPrices` run (it calls tcgcsv.com) and "Force run".
- Accounts in OLD's shape were seeded as documents, not built up by hand in OLD.
- Phone width; locked decks; tags; signing out while a deck is rejected (3a); what an edit of the broken placement (1g) on the second device does to it.
- Counter and decline in trades between OLD and NEW (propose, accept and cancel were run).

## Retry 1
2026-12-22 · H-1539 Retry 1 · **FAIL** (questions 1 to 4 observed again, 5 checked; the four blockers of the first run are gone, but a new one in the trade function: H-1615, P0) · real OLD and NEW browser clients on the emulators · H-1615 (P0)

No owned copy and no count of copies was lost in any run. What is lost is **foil and promo marks in a trade** (H-1615).

### How it was run
- **OLD** = `origin/main` fa55a9a6 (0.0.8, the live hosting deploy), with its own `firestore.rules` and functions, in a scratch worktree with its own `npm ci` (removed afterwards). **NEW** = HEAD 928e61ad. "Production rules and functions = fa55a9a6's" is still an **assumption**, not read from production. fa55a9a6's rules already have `lastSeenRelease`, so they are the first run's "DEV rules".
- Both clients built with `ng build --configuration emulators`, `appVersion` set to `web-prod-fa55a9a` / `web-prod-928e61a` (the HEAD edit was reverted at once; `git status` clean). One small server on `localhost:4330` served OLD or NEW by cookie, so one profile could move between builds.
- Emulators `auth,firestore,functions`, `demo-rift-builder`, JDK 21, `FUNCTIONS_DISCOVERY_TIMEOUT=60`: first HEAD's rules and functions, then fa55a9a6's. Rules swapped live as in the first run. Playwright, full Chromium, 1440 wide, throwaway accounts with passwords made at run time.
- Same fixture as the first run (A: Gust ×10 f5 p1 fp2, "all marked" f5 p1 fp4; Folder A 3, Folder B 2, Compat Deck 3, Card Inbox 2; Charm ×4, 2 in the deck. B: Void Seeker ×3, Charm ×2). Seeded in OLD's shape, then loaded by the real OLD client first. Moves, deck edits, friend requests, trades, accept and decline were done in each client's own UI. After each step the script read the documents as admin and checked the COPY-108 (b) invariant.

### Results
| # | Setup | Observed | Verdict |
|---|---|---|---|
| 1a | NEW converts (A 3[f3], B 2[f2], deck 3[p1]) and sets `showPrices: false`; fresh OLD signs in | "Synced", no error, no "newer data" block; `showPrices` and `lastSeenRelease` kept | PASS |
| 1b | OLD: move 1 A → Card Inbox, deck +1 Charm and Save, move 1 B → A | All accepted, counts right (Gust 10, Charm in deck 3); OLD drops `m` of the placements it writes and the deck's `copyMarks`; totals f5 p1 fp2 kept | PASS (as COPY-109 (b)) |
| 1c | NEW opens again | Invariant true, counts unchanged; marks placed again by mark order | PASS |
| 1d | OLD and NEW open, alternating moves and a deck edit | End: A 2[f2], B 1[f1], deck Charm 4; both rails "Folder A 2, Folder B 1"; all "Synced" | PASS |
| 1e | OLD offline moves 1 A → B; NEW converts; OLD online after 61 s | Cloud and all three devices (fresh one too): **A 2[f2], B 3[f3]**; the move stays | **PASS** (was FAIL) |
| 1f | OLD offline adds 1 Charm to the deck, Save; NEW converts; OLD online after 61 s | Deck Charm **3** in the cloud and in both browsers, `copyMarks` p1 back | **PASS** (was FAIL, P0) |
| 1g | One browser: OLD tab, NEW tab converts, OLD tab moves 2 A → B, NEW tab reloads | A **1[f1]**, B 4[f4] in storage and cloud; fresh NEW device shows Folder A 1, Folder B 4, no "couldn't be read" | **PASS** (was FAIL, P0) |
| 1g rollback | NEW converts; same profile to OLD (hosting rollback), move 2 A → B, Sync; back to NEW | OLD loads cleanly; then A 1[f1], B 4[f4]; fresh device right | **PASS** |
| 2a | OLD with HEAD rules and functions | Sign-in, Sync now, moves, deck saves, friend requests all work (1a, 1b, 2b). Email-link sign-up in OLD not rerun | PASS |
| 2b | HEAD functions, "all marked" giver, 9 Gust for 1 Void Seeker, accepted | **Giver not converted (OLD proposes, NEW accepts): giver's card written `{q: 1, m: {f: 5, p: 1, fp: 2}}`, receiver `{q: 9, m: {fp: 2}}`; the next load drops the impossible marks, so 10 marks end as 2.** Giver converted (NEW → OLD, NEW → NEW): B 9[f5 p1 fp3], A 1[fp1], deck 1[fp1], right. Copies right in all (1 and 9; Void Seeker 1 and 2). Same unconverted trade with the **fa55a9a6** `acceptTrade`: B 9[f5 p1 fp3], A 1[fp1], right | **FAIL, P0** H-1615 |
| 2b decline | NEW proposes, OLD declines | `declined`, nothing moves | PASS |
| 2c | Offline move of the traded card | Not rerun (time; passed in the first run, the trade function is being fixed) | not tested |
| 3a | NEW client, fa55a9a6 rules | Folders with `m` accepted; the converted deck denied, "Some data couldn't be synced: decks (Compat Deck). 1 change not synced yet"; a deck edit waits too, nothing lost. The `showPrices` switch: not written, and the status does not mention it (it went through once the rules allowed it) | as expected before step 3 |
| 3b | NEW sign-up by email link, fa55a9a6 rules | Works: account document with `lastSeenRelease`, username, "Synced" | **PASS** (was blocked: production rules now have `lastSeenRelease`) |
| 3c | Same as 3a (fa55a9a6 rules = the first run's DEV rules) | As 3a | as 3a |
| 3d | HEAD rules arrive; one Sync now | "Synced", deck goes through with `copyMarks` p1 **and** the deck edit (Charm 3); `showPrices` false arrives too. Reload variant: goes through on the next load | **PASS** (was FAIL, P0) |
| 3e | fa55a9a6 `acceptTrade`, HEAD rules; NEW converted giver proposes 9 Gust, closes; friend accepts | The old function leaves deck `copyMarks` p1 fp2 beside 1 copy; a fresh NEW device shows the deck, no "couldn't be read", and after one sync the deck is 1[fp1], invariant true | **PASS** (was FAIL, P0) |
| 4a | Hosting rollback over converted data | OLD loads and edits cleanly, fresh (1a) and same profile (1g rollback); rolling forward again in the same browser is clean now | Enough to run; not an undo |
| 4b | fa55a9a6 rules back, account has `showPrices` | Fresh OLD sign-in: **"Couldn't load your account. Try again."**, status "Some data couldn't be synced: account." HEAD rules back + Try again: loads | **Never roll the rules back** (unchanged) |
| 4c | Admin undo of one account (below), then OLD under fa55a9a6 rules, then NEW | OLD: "Synced", a move works; NEW opens it again and converts to the same places (A 2[f2], B 3[f3], deck p1); invariant true | Works |

**(4) Can COPY-109 be undone for an account?** Yes, by one admin commit while OLD hosting is live (observed again): remove `m` from every placement and set its `t` and the document's `updatedAt` to now, `syncedAt` to server time; delete each deck's `copyMarks`, set `copiesUpdatedAt` to now; delete `showPrices` from `users/{uid}` (keep `lastSeenRelease`, which fa55a9a6's rules accept). Counts and card totals are kept. If the new app opens the account again it converts it again. No tool for it in the repo. Rolling the rules back is not an undo (4b).

### Production deploy list, checked for HEAD against fa55a9a6
The order in [[Cloud Functions]] "Release order" is still right. Changes since the first run:
- **Blocked by H-1615.** Step 4 deploys the new `acceptTrade` before hosting, so every trade by an account the new app has not opened yet loses marks. Fix it first.
- **Rules (step 3):** the diff only adds: `showPrices` (optional bool) in `validAccountUpdate`, **with `lastSeenRelease` kept beside it**; `copyMarks` on decks (a map of 1 to 150 entries, only with `copies`); `prices/tcgplayer` get for anyone, no writes. Create rules unchanged. Still before hosting (3a); never rolled back (4b).
- **Indexes (steps 1, 2):** the only change against fa55a9a6 is the `decks.copyMarks` field override (no indexing). The `trades` index is already in fa55a9a6's file, so "until then only the open-trades queries fail" applies only if production never got it. Still before hosting; short wait.
- **Functions (step 4):** all of them: `acceptTrade` changed (`trade-data.ts`, `trades.ts`) and `syncTcgPrices` is new (scheduled `0 21 * * 1` UTC, us-south1, 512 MiB, 300 s, calls tcgcsv.com). `npm run build` also writes `lib/price-printings.json` from `data/cards.json`; the `predeploy` runs it. Never roll back functions after an account converted.
- **First price run (step 5):** still needed, or no prices until the next Monday 21:00 UTC. A browser that found no document now looks again after 1 hour (PRICE-112 0.2.3), no longer 24 hours.
- **Hosting (step 6):** last, by RJ's merge; the workflow still deploys hosting only and stops on an undated changelog or the privacy placeholder.
- **Secrets and config:** none (no `defineSecret`, `defineString` or `process.env` in `functions/src`). Cloud Scheduler API needed for `syncTcgPrices`.
- **Cost:** as in the first run. The relabel pull before a relabel push (SYNC-189) adds one read per such push, on first load only.

### Key steps
As the first run (cookie per build, rules swapped live), plus: 1e and 1f wait 61 s offline; 1g uses two tabs of one context; 2b proposes at `/friends/trades/new?with=<uid>&card=void%20seeker&ask=OGN-024/298`, adds 9 Gust in "Add your cards", Review trade, Send trade, and the friend accepts at `/friends/trades/<id>`; 3e and the fa55a9a6 trade ran on emulators started from the fa55a9a6 worktree. The script was deleted with the worktree.

### Not tested
- Production or `sync-test`: which rules, functions and indexes are live; the Scheduler API; backups.
- 2c; a trade cancel (my script failed to send the second trade; cancel moves no copies); counter; email-link sign-up in OLD; phone width; locked decks; tags.
- The real `syncTcgPrices` run and "Force run" (the emulator has no tcgcsv.com run here).
- 2b with a giver whose places an older client rewrote after a conversion (1b shape): likely the same as H-1615, not run.

**Lessons used:** L-030 (no PNG changed; the HEAD environment edit reverted). Others not in scope (no spec, UI or test-code change).

## Retry 2
2026-12-22 · H-1539 try 3 · **PASS** (2b with an unconverted giver now right; 2a spot-checked, 2c, cancel, counter, OLD email-link sign-up and phone width run; (1), (3), (4) stand from Retry 1, the code changed only in `shared/trade-plan.ts`; (5) checked) · real OLD and NEW browser clients on the emulators · none

No owned copy, count or mark was lost in any run, and no sync was blocked.

### How it was run
- **OLD** = `origin/main` fa55a9a6 (fetched again: still the live hosting commit), in a scratch worktree with its own `npm ci`. **NEW** = 62935672 plus the uncommitted H-1615 change (patch applied in a second scratch worktree with its own `npm ci`; `shared/trade-plan.ts` byte-identical to the branch). `appVersion` set to `web-prod-fa55a9a` / `web-prod-6293567` in the scratch copies only; the branch's worktree was never edited. Both built with `ng build --configuration emulators`, served by cookie on `localhost:4330` as in Retry 1. Both scratch worktrees removed afterwards.
- Emulators `auth,firestore,functions`, `demo-rift-builder`, JDK 21, `FUNCTIONS_DISCOVERY_TIMEOUT=60`, with the branch's `firestore.rules` and functions (built from the working tree, so with the fix). Production rules and functions = fa55a9a6's is still an assumption.
- Playwright, full Chromium, 1440 wide (390 where said), throwaway accounts with passwords made at run time. Fixture as Retry 1, "all marked": giver Gust ×10 f5 p1 fp4, Folder A 3, Folder B 2, Compat Deck 3, Card Inbox 2, no mark per place; Charm 4 (2 in the deck). Receiver Void Seeker ×3 (f1), Charm 2. Trades proposed, countered, cancelled and accepted in each client's own UI; after each step a script read both accounts as admin and checked that no card, placement or deck holds more marks than copies.

### Results
| # | Setup | Observed | Verdict |
|---|---|---|---|
| 2b unconverted | OLD giver (never opened NEW) proposes 9 Gust for 1 Void Seeker; NEW receiver accepts | Giver `{q: 1, m: {fp: 1}}`, deck 1, folders 0; receiver `{q: 9, m: {f: 5, p: 1, fp: 3}}`; Void Seeker 1 and 2[f1]. No overflow. Giver's OLD: "Synced", unchanged. Giver opens NEW (fresh device): deck `copyMarks` fp 1, "Synced", nothing unreadable; receiver's NEW "Synced" | **PASS** (was FAIL, P0; = fa55a9a6's result in Retry 1) |
| 2b unconverted, OLD-OLD, 390 | Same; the receiver accepts in OLD at 390 x 844 (both clients 390 after the proposal) | Same result; both OLD clients "Synced", nothing unreadable | PASS |
| 2b converted | NEW converts (A 3[f3], B 2[f2], deck 3[p1 fp2]), proposes in NEW; OLD accepts | B 9[f5 p1 fp3], A 1[fp1] in the deck; NEW and OLD "Synced" | PASS |
| 2b half placed | NEW converts; OLD moves 1 A → Inbox and 1 B → Inbox (drops both folders' `m`); OLD proposes 9; NEW accepts | B 9[f5 p1 fp3], A 1[fp1], deck `copyMarks` fp 1; no overflow; NEW "Synced" | PASS (Retry 1's "not run" shape) |
| 2a spot check | OLD with HEAD rules and functions: sign-in, Sync now, a move A → Card Inbox, a friend request accepted in NEW | "Synced" each time; Folder A 3 → 2, Gust still 10 [f5 p1 fp4]; the friendship exists | PASS |
| 2a email-link sign-up in OLD | Fresh email, OLD client, HEAD rules | No crash; Set a password, username saved, "Synced" | PASS (not rerun in Retry 1) |
| 2c | OLD giver proposes 7; goes offline and moves 1 B → Card Inbox ("Moved 1 Gust to Card Inbox."); NEW receiver accepts; giver back online | Cloud while offline: giver 3[fp3] all in the deck, receiver 7[f5 p1 fp1]. Online: "… accepted your trade." (the first run's "Some copies were no longer in your collection" notice did not show in 6 s of sampling), "Synced", nothing changed; NEW then places fp3 in the deck. No overflow, 10 − 7 = 3 | PASS |
| Cancel | Giver proposes 9 and cancels from Waiting for friends, once in OLD, once in NEW | Both `cancelled`, `byProposer`, "Trade cancelled."; no copy moved (only NEW's conversion relabelled the places) | PASS |
| Counter | OLD proposes 9; NEW counters adding 1 Charm ("Counter-offer sent"); OLD accepts | Gust B 9[f5 p1 fp3], A 1[fp1]; Charm A 5, B 1; no overflow; NEW places fp 1 in the deck | PASS |
| (1), (3), (4) | Not rerun | The only code change since Retry 1 is `shared/trade-plan.ts` (trades): `git diff 928e61ad` shows no change to rules, indexes, other functions, the web app or `firebase.json`. Retry 1's results stand (1a to 1g, 3a to 3e, 4a to 4c) | as Retry 1 |

**(5) Deploy list:** [[Cloud Functions]] "Release order" is still right: steps 0 to 7 unchanged; step 4 deploys all functions, which now carries the fixed `acceptTrade` (the H-1615 blocker of Retry 1 is gone). No rules, index, config or secret change since Retry 1 (`git diff 928e61ad` and the working tree: only `shared/trade-plan.ts`).

### Not tested
- Production and `sync-test` (what is live, the Scheduler API, backups); the real `syncTcgPrices` run.
- The fa55a9a6 `acceptTrade` was not run again (Retry 1 observed B 9[f5 p1 fp3], A 1[fp1]; this run matches it).
- Decline (passed in Retry 1, unchanged code path); locked decks; tags; NEW at 390 (only OLD at 390).

**Lessons used:** L-030 (PNGs the full e2e run rewrote restored; no tracked file left changed by this run). L-020 (load flakes of the full run rerun alone; see [[Validation H-1615]]).
