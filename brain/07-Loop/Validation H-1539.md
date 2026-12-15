---
tags: [loop, validation]
updated: 2026-12-15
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
