---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1310 H-1311 H-1314

2026-12-13 · H-1310, H-1314 (spec-writer), H-1311 (builder) ([[Accounts and Sync]] SPEC-010 0.38 section Q, SYNC-176…SYNC-186, ACs 119 to 127; [[ADR-0015 Password Sign-in]]; [[Password Sign-in with Firebase Auth]]; [[Privacy Notice Draft]] 0.10) on `loop/H-1310-password-sign-in` at 0ea07ee, against `origin/dev` · **FAIL** · checks: V-006, V-008 (lint clean; build ok; `ng test` 3 full runs: 3579/3580 then 3580/3580 twice), V-009, V-010, V-011, V-012, lessons L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020, L-025, L-026, the three Accept columns, my own emulator runs (below).

**Failures**
- runtime (H-1315): the required **Set a password** dialog (SYNC-185; Open question 34 (b): "its only other way out is Sign out") closes on the **browser Back** button (1440: `page.goBack()`, dialog count 0 after 2 s, signed in, no password) and on a **drag down of its title** at 390 (count 0 after the drag). Expected: it stays open; only Save password, Sign out or Done close it. Cause: `AppDialog` (`web/src/app/shared/app-dialog.ts`) adds `trackDialogBack` and the phone `DialogSheet` swipe to every dialog and ignores `disableClose`.
- traceability (H-1316): no test title names SYNC-182, SYNC-183 or SYNC-186 (L-007 scripted grep over `it(`/`test(`/`describe(` in `web/src` and `web/e2e`; all three are testable: the delete dialog's re-auth line for a password account, the two privacy notice lines, the password cleared on close and `type="password"` + `autocomplete`). AC 125's last clause ("A later password sign-in with that password reaches the same account") has no test: the e2e signs in with the **reset** password, never with the one saved in Set a password (my run below shows it works). AC 126 says the account "already has a username"; the e2e account has none.
- docs (H-1317): L-011 labels. SYNC-177's Source is "default, proposed" though its order is now RJ's ("Also sign in will default to user/pass, but have an option to send an email sign in link"); SYNC-186's Source is "RJ 2026-12-13; research facts" with no *default, proposed* for (b) to (f), while the Summary calls them default. Open question 34 lacks three defaults the v0.38 Summary lists (the `accounts:lookup` check, coming before Choose a username, SYNC-186's transport rules); Open question 33 lacks "no rules or Cloud Function change" and Forgot password?. The Summary's **Open:** line names neither 33 nor 34. The Spec Index SPEC-010 cell does not carry RJ's "default to user/pass" answer.
- over-claim (H-1317): [[ADR-0015 Password Sign-in]] Context quotes "username + password sign-in using Firebase Auth, alongside the existing sign-in" as RJ's words ("RJ (via the orchestrator session, 2026-12-13)"); that text is not among RJ's words.
- docs (H-1317): SYNC-181 still says "The app cannot tell whether an account has a password", which SYNC-184 (`passwordUpdatedAt`) now does; SYNC-006 still says the default `authProviders` is `['email-link']` (SYNC-176 (a) changed it); ACs 119 to 127 are not written as Given/When/Then (V-009; AC 118 is); ADR-0015 "(SYNC-179).." double stop.
- pins (H-1318): SPEC-010 went 0.36.3 → 0.38, but every consumer still pins 0.36.3: [[Camera Card Scan]], [[Collection Import]], [[Friends and Visibility]], [[Home Page]], [[Physical Copies and Folders]], [[Trades]], [[Wishlist]], [[Your Decks Ownership View]], [[Test Data]], and the [[Spec Index]] Depends-on cells of SPEC-003/005/006/007-area rows, SPEC-012, SPEC-013 and the others that cite SPEC-010 0.36.3. The Spec Index SPEC-010 cell still pins "[[Privacy Notice Draft]] 0.9" (now 0.10; L-001: SPEC-010-NOTICE pins are checked on their own).
- spec-drift (H-1319): [[Privacy Notice Draft]] 0.10's changelog lists two page-text changes, but the draft's page text is unchanged (still "Sign-in emails are sent from", no password line in "What we store"), while the built `web/src/app/core/privacy/privacy-notice.md` has both. RJ approves the draft text, so it must hold the new lines.
- docs (H-1320): [[Password Sign-in with Firebase Auth]]: facts 10, 12 and 13 cite sources that are not in the frontmatter `sources` (create custom tokens / Admin SDK reference, manage users, password hashing (scrypt), Firebase Hosting); a blank line after fact 10 ends the Facts table, so facts 11 to 13 render as plain text; fact 3 and Conflicts still say `updatePassword` on an email-link-only account is `unverified`, but it worked on the Auth emulator (H-1311 e2e AC 125, and my run below) (L-026).
- docs (H-1321): [[API Contracts]] v1.79: the changelog line is inserted inside the v1.78 entry (v1.78's last two lines now follow v1.79), and the new "Email + password" note has no `v1.79` label (L-025).

**Passed**
- `npm run lint` clean; `npm run build` ok; `ng test` run 1: 3579/3580 (dialog-history "AC 12: open pushes one same-URL entry", the known H-1313 flake; untouched file), runs 2 and 3: 3580/3580; that test alone 6 of 6 green (L-020; no `NG0` codes in any run, L-002).
- My emulator runs (JDK 21, one Playwright run at a time, scratch files removed): restored session after a reload opens Set a password again (Open question 34 (a)); a password saved there signs in by password in a new browser with no dialog after it (AC 125's last clause); AX tree of Sign in and Create account at 1440 and 390 matches SYNC-177/178 labels; Set a password at 390 has no sideways scroll (−10 px).
- Traceability: ACs 119 to 127 and SYNC-176…181, 184, 185 each named by at least one test title.
- V-010 none in the diff; V-011 Firebase imports only in `core/sync/adapters/` (`hasPassword` uses `fetch` there); V-012 no `RGAPI-` outside brain prose, `.env` ignored; wikilinks in the changed notes resolve; brain files CRLF; L-019 SPEC-010 Index row parens 39/39.
- RJ quote diff (scripted, added brain text): every quote labelled RJ matches his four phrases, except the ADR Context one above.

**Notes (not failures)**
- Pre-existing, filed H-1322: Chromium (Playwright full browser) crashes the page on repeated **390 px email-link sign-ins** in one browser: base `origin/dev` 86237f6 in a clean worktree with its own `npm ci`, 4 of 5 crashed; this branch, a password account (no dialog) 4 of 5. 1440 never crashed (5 of 5). So SYNC-184 (d) / SYNC-185's statement that opening a password form during the first sync "crashed Chromium's page" may be this older crash; the gate wait is harmless either way.
- Research note `status: verified` while facts 3 and 11 (production) are `unverified`.
- `screenshots-tmp/` (untracked, builder's screenshots) sits in the worktree root; do not commit it.
- H-1312 (RJ console steps and privacy 0.10 approval) still gates production.

## Retry 2

2026-12-13 · H-1310, H-1311, H-1314 (retry 2) and fix rows H-1315…H-1321, plus RJ's same-day layout change (SYNC-177 (b)–(e), AC 119, Open question 33 (i)) on `loop/H-1310-password-sign-in` at f91bc5b, against `origin/dev` · **FAIL** · checks: the ten Accept columns; V-006, V-008 (`ng test` 3588/3588, no `NG0`; `npm run lint` clean), V-009, V-010, V-011, V-012; lessons L-001, L-002, L-003, L-007, L-011, L-019, L-023, L-024, L-025, L-026, L-028; my own emulator run (JDK 21, one Playwright run, scratch spec removed, servers stopped).

**Failures**
- runtime (H-1323): SYNC-177 (d) "Enter in the email field does the same" (sends the link while the email link is the active way). 1440, emulators: email filled, Email me a sign-in link pressed (Password gone), Enter in Email address → after 2.5 s Password is back, no sent state, 0 `EMAIL_SIGNIN` codes. Expected: the link is sent and the sent state shows. Cause: implicit submission clicks Sign in, whose click handler calls `preventDefault()` and `usePassword()`.
- docs (H-1317 reopened): SYNC-006's row still says "default `['email-link']`" and "At launch only email link is on"; AC 1 and AC 49 still call `['email-link']` the default config. Only the data-contract sketch was fixed. Expected: SYNC-176 (a)'s `['password', 'email-link']`.
- docs (H-1324): Open question 33 has two "(i)" items; its layout item omits default clauses of SYNC-177 (d) (Enter sends on the link way, Use a different email stays on the link way with the password cleared, Create account leaves it, copy, lower order); the Spec Index SPEC-010 cell lacks RJ's layout answer (L-011).
- pins (H-1318 reopened): Spec Index SPEC-020 Depends-on cell still pins "[[Privacy Notice Draft]] 0.9" (this commit moved its SPEC-010 pin to 0.38 beside it).
- docs (H-1320 reopened): fact 9 cites "Admin SDK reference" (`updateUser`), and no `sources` URL covers it.

**Passed**
- H-1315: Set a password stayed open at 1440 after Escape, a backdrop click and Back ×3 (URL stays `/`), then Save password worked ("Password saved."); at 390 there is no sheet handle, and a mouse drag and a CDP touch drag of the title (400 px) plus Back left it open. Only `sync.service.ts` passes `disableClose` in the open config, so no other dialog changes (L-024). Unit tests named SYNC-185 cover Back and the drag.
- H-1316: test titles name SYNC-182, SYNC-183, SYNC-186; the AC 125 e2e signs in with the saved password in a fresh browser; the AC 126 account has a username (made via Auth REST + `claimUsername`). Scripted L-007 grep: every SYNC-176…186 and AC 119…127 is named in at least one test title.
- H-1319: draft page text holds both 0.10 lines word for word as built; still `review`.
- H-1321: API Contracts header `version: 1.79`, v1.78 entry whole, v1.79 separate after it, note labelled v1.79 (L-025).
- H-1317 other points: SYNC-177 and SYNC-186 sources, Open questions 33/34 contents, Summary **Open:** line, ADR-0015 Context unquoted, SYNC-181, Given/When/Then, ".." typo.
- H-1318 other points: a scripted Depends-on / `pins:` scan of every live spec (joined continuation lines) finds no SPEC-010 pin below 0.38; the hits left are history prose and superseded SPEC-008.
- H-1314: RJ's words verbatim; scripted quote diff over the added brain text: all six of RJ's phrases match exactly, including the layout quote with its double spaces.
- RJ layout as built: one row at 1440 with the link at the start and Sign in filled at the end; the active link way shows the link filled and Sign in outlined, with Password and Forgot password? gone; at 390 the two stack with Sign in on top, with no sideways scroll (−10 px). Chrome AX names (CDP full tree) of Sign in (both ways, 1440 and 390) and Set a password (1440 and 390) are as specified, with no `/\s,/` hits (L-023).

**Notes**
- The active link way is shown only by the filled style; nothing tells a screen reader that the Password field was removed (no `aria-pressed` or live text). No spec asks for it.
- Research note `status: verified` while facts 3 and 11 are `unverified` for production (as in try 1).
- `screenshots-tmp/` is still untracked in the worktree root.

## Retry 3

2026-12-13 · H-1310, H-1311 (retry 3), H-1317, H-1318, H-1320 (retry 2), H-1323, H-1324 on `loop/H-1310-password-sign-in` at 155d14f, against `origin/dev` · **FAIL** · checks: the seven Accept columns; V-008 (`ng test` 3590/3590, no `NG0`; `ng lint` clean; `npm run build` OK), V-009 (wikilinks in every changed brain note resolve), V-011, V-012; lessons L-001, L-002, L-003, L-007, L-011, L-019, L-026, L-028; my own emulator run on alternate ports (JDK 21, one Playwright run: `password-sign-in.emu.ts` 8/8 plus a scratch Enter matrix 3/3; scratch spec, port swaps and config copy removed, emulators stopped).

**Failures**
- docs (H-1317 reopened): SYNC-006 still opens "Two providers are specified: **email link** and **Google**. At launch only **email link** is on …", and its (a) still calls `['email-link']` "the launch config". Expected: no text that contradicts SYNC-176 (a) (`['password', 'email-link']` in every build).
- docs (H-1324 reopened): Open question 33 has two items labelled (j) (Forgot password? and the layout); the Summary still cites "Open question 33 (i)" for the layout, which now points at "no Firestore rules change"; the Spec Index cites the ambiguous (j). SYNC-177 Source defaults "copy" and "the order of the lower items" are still not named in Open question 33. (RJ's layout words in the Spec Index cell: exact match, scripted.)
- traceability (H-1323 reopened): the e2e that covers Enter is titled "SYNC-177 at 1440 (RJ 2026-12-13): …", not SYNC-177 (d) as the Accept asks. Behaviour passes.

**Passed**
- H-1323 behaviour, Chromium on the emulators at 1440 and 390 (L-028, Enter in each field in each mode): password way, Enter in Email address and in Password → Sign in runs (mismatch line, focus in Password, 0 `EMAIL_SIGNIN` codes); link way, Enter without '@' → nothing (no Password back, no sent state); with '@' → sent state; Use a different email → still the link way, address kept, no Password field, Enter sends again (2 codes); Create account, Enter in Password with 5 characters → stays, Enter in Email address with a valid one → account made, Choose a username. Set a password: Enter in New password with "short" → stays open; with a valid one → "Password saved.", then Choose a username.
- H-1311 (155d14f): Set a password opened after a fresh email-link sign-in in every run (AC 125, AC 126 and my scratch test F).
- H-1318: scripted scan of every live spec's Depends-on / `pins:` (joined continuation lines) and every Spec Index Depends-on cell: no SPEC-010 pin below 0.38 and no Privacy Notice Draft pin below 0.10; the hits left are history prose and superseded SPEC-008. SPEC-020's cell now pins Privacy Notice Draft 0.10.
- H-1320: `https://firebase.google.com/docs/auth/admin/manage-users` (official) in `sources`; fact 9 cites it; `as_of: 2026-12-13` (L-026).
- H-1317 other points: SYNC-006's default sentence, AC 1 and AC 49 now name `['password', 'email-link']` as the v0.37 default.

**Notes**
- The 155d14f race fix (SYNC-184 (d): only a signed-out after the gate has left it ends the wait) has no unit test; only the emulator e2e covers it, and it failed there only sometimes.
- If a user signs out before the gate has left signed-out, `ensurePassword` keeps waiting; a later sign-in could then open Set a password twice (not reproduced; edge case).
- `screenshots-tmp/` is still untracked in the worktree root.

## Retry 4

2026-12-13 · H-1310, H-1311 (retry 4), H-1317 (retry 3), H-1323, H-1324 (retry 2) on `loop/H-1310-password-sign-in` at b2fe4f9, against `origin/dev` · **FAIL** · checks: the five Accept columns; V-008 (`ng test` 3592/3592, no `NG0` or unhandled errors; `ng lint` clean; `npm run build` OK), V-009 (wikilinks in the changed notes resolve), V-011, V-012; lessons L-002, L-003, L-007, L-011, L-020, L-028; my own emulator run on alternate ports (JDK 21, one Playwright run: `password-sign-in.emu.ts` with `--repeat-each=2`, 18/18; port swaps and the config copy removed, emulators stopped).

**Failures**
- docs (H-1317 reopened): SYNC-006 still says "Turning Google on later needs only `authProviders: ['email-link', 'google']` plus enabling the provider in the Firebase console". That config turns the password provider off, against SYNC-176 (a) (`'password'` in every build) and SYNC-184 (every account has a password). Expected `['password', 'email-link', 'google']`. Retries 2 and 3 missed this sentence.

**Passed**
- H-1317 other points: SYNC-006 opens with three providers (password, email link, Google); "At the first launch only email link was on" is history; since v0.37 every build enables password and email link; (a) is "the launch config before v0.37; no build uses it since". SYNC-177 says SYNC-006 (a) and (b) describe the dialog only without `'password'`.
- H-1324: Open question 33 items (a) to (k) are each used once; the Summary and the Spec Index SPEC-010 cell cite 33 (k) for the layout; (k) now names the copy and the order of the items under the row. Scripted quote diff: all five of RJ's 2026-12-13 phrases match exactly in the spec, the Spec Index and ADR-0015.
- H-1323: the e2e "SYNC-177 (d) (H-1323): on the email link way, Enter in Email address sends the link" passed 2 of 2 (sent state, 1 `EMAIL_SIGNIN` code); unit test "SYNC-177 (d) (H-1323) …" in `sign-in-password.spec.ts`.
- H-1311: ACs 119 to 127 pass in the e2e (2 of 2 each). The new unit test "SYNC-185 (d) (H-1311 retry 3) …" fails with 260558f's `sync.service.ts` (1 failed) and passes on HEAD (2/2), checked by swapping the file and restoring it.

**Notes**
- H-1310 and H-1311 stay open only because H-1310 waits on H-1317; the build itself passes.
- The new `passwordCheck` numbering (a newer session stops a waiting check) has no unit test of its own; the new test covers the gate race only.
- In `sync.service.ts` the new `passwordCheck` field sits between `ensurePassword`'s doc comment and the method (cosmetic).
- `screenshots-tmp/` is still untracked in the worktree root.

## Retry 5

2026-12-13 · H-1317 (retry 4), H-1310, H-1311 (retry 5) on `loop/H-1310-password-sign-in` at ea5b9ee, against `origin/dev` · **PASS** · checks: H-1317 Accept column; V-009/V-011 docs checks on the changed notes; lessons L-001 (scripted grep of every `\['email-link'[^]]*\]` and `\['password'[^]]*\]` list in `brain/02-Specs`), L-011 (scripted quote diff); CRLF. Docs-only change since retry 4 (no code changed; retry 4's `ng test` 3592/3592, lint, build and the password e2e 18/18 stand).

**Passed**
- Every literal provider list in `brain/02-Specs` agrees with SYNC-176 (a) and SYNC-184: the default is `['password', 'email-link']` (SYNC-006, SYNC-176 (a), the data contract, AC 1); `['email-link']` appears only as the pre-v0.37 launch config (SYNC-006 (a), AC 1, AC 49); SYNC-006's Google line is `['password', 'email-link', 'google']` (since v0.37; `['email-link', 'google']` before); AC 1 and AC 49 mark `['email-link', 'google']` as "no password provider"; the deletion AC's Google config carries `'password'`.
- RJ quote diff (case-sensitive, exact): all five 2026-12-13 phrases are present in [[Accounts and Sync]]; the lines ea5b9ee edits quote no RJ words and change only provider lists.
- CRLF: Accounts and Sync, Handoff Board, Validator Lessons, Validator Ledger and this note have no LF-only lines.

## Sweep fixes

2026-12-13 · UI Sweep 2026-12-13 Sign-in fixes #1, #4, #5, #6, #7, #9 (f390ec2 on `loop/H-1310-password-sign-in`) · **FAIL** · checks: `sign-in-password.spec.ts` 28/28; `password-sign-in.emu.ts` 9/9 on the emulators (JDK 21); a throwaway validator e2e (deleted after) at 1440 and 390: DOM and Tab order, link-way hint, Set a password offline (L-028 close attempts), Account Information Password row; board rows; spec labels (L-011); pins (L-001); CRLF. Failures: H-1328 (new account: Sign out from Set a password opens Choose a username while signed out; pre-existing, not from f390ec2), H-1329 (SPEC-010 sweep sentences unversioned and missing from Open questions 33 (k) / 34).

**Passed**
- #5: at 390 the `.actions` DOM order is Sign in, Email me a sign-in link; Tab from Password goes Show password → Sign in → Email me a sign-in link → Forgot password?; Sign in sits above the link button (y 559 vs 607); the e2e "SYNC-177 at 390 wide" (submit above link) passes. At 1440 the order is link then Sign in, one row, Sign in on the right (x 826 vs 484), and Tab follows it. Enter in Password on the password way runs Sign in (error line, 0 `EMAIL_SIGNIN` codes) at both widths.
- #4/#6: the hint is absent on the password way; on the link way a `role="status"` line reads exactly `PASSWORD_TEXT.linkHint` and sits under the Email address field (12 px below it at both widths); Enter in Email address then sends (sent state).
- #1/#7 at 1440 and 390: going offline with Set a password open shows "You're offline." (`role="status"`), Sign out and Save password `aria-disabled="true"`; a forced click (and at 390 a tap) on Sign out, Enter and Space on the focused Sign out, a forced Save password click, Escape, a backdrop click, browser Back and (390) a drag down of the title leave the dialog open. Back online the line goes, Sign out is enabled and closes the dialog.
- #9: Password row `margin-top` 24 px (24 px gap after the Username section) at 1440 and 390; the Set a new password label's left edge equals the Password heading and line (484/484 at 1440, 24/24 at 390).
- Board: H-1325 to H-1327 have 10 cells each, IDs unique, highest H-1327, `next_id` was 1328; H-1322's raise to P2 and the sweep note are in place (the note sits in the Link column, cosmetic). [[Sign-in]] resolves to `07-Loop/UI Sweep/2026-12-13/Sign-in.md` (one file).
- Spec labels: the three new sentences (SYNC-177 tab order, SYNC-177 (d) hint, SYNC-185 (e) offline) each say *default, proposed* and quote no RJ words. L-001: SPEC-010 version not bumped (0.38), so no pin moves.
- CRLF: Accounts and Sync, Handoff Board and this note have no LF-only lines.

**Failed**
- H-1328 (`runtime`, pre-existing): emulators, a new account by email link (no username), Set a password open, press Sign out (online, no offline step) → expected: signed out, no dialog; actual: Set a password closes and **Choose a username** opens over the signed-out app with "Getting your account ready…" (5 of 5 at 390, 1 of 1 at 1440). Cause: `onAccountCreated` runs `passwordStep.then(() => promptUsername())` and `promptUsername` does not check that the user is still signed in (`web/src/app/core/sync/sync.service.ts`). The AC 126 e2e uses an account that already has a username, so it does not see this.
- H-1329 (L-011, docs): the three sentences went into SPEC-010 without a version bump or a "What v0.38.x changes" line, and Open question 33 (k) / 34 do not name the new defaults (the link-way status line, Sign in first in the tab order on phones, Sign out and Save password disabled offline with "You're offline.").

**Notes**
- The 2026-12-13 ledger lines and lessons are left to `/validate`. `screenshots-tmp/` is still untracked in the worktree root.

## Sweep fixes retry 1

2026-12-13 · H-1328, H-1329 (3be2116 on `loop/H-1310-password-sign-in`) · **FAIL** · checks: `set-password-prompt.spec.ts` 3/3 on HEAD; the new H-1328 test on f390ec2's `sync.service.ts` (swapped in, restored) fails (`expected true to be false`, a username heading opened); full `ng test` 3589/3595 then 223/223 files on the L-002 rerun (no `NG0`, no unhandled errors); `password-sign-in.emu.ts` 9/9 plus a throwaway validator e2e 5/5 (deleted after) on the emulators (JDK 21); SPEC-010 labels and Open questions (L-011); pins (L-001); CRLF. Failures: H-1328 (no emulator e2e named SYNC-185 (e) in the suite), H-1329 (no Changelog line; the Summary **Open:** line does not name 34 (j)).

**Passed**
- H-1328 unit: "H-1328 a new account that signs out from Set a password gets no Choose a username" passes on HEAD and fails on f390ec2's service, so it guards the fix.
- H-1328 emulators, throwaway e2e: a new account by email link, Set a password, **Sign out** online → Set a password closes, 4 s later no dialog, no username heading, no "Getting your account ready…", the Sign in button shows, at 390 and at 1440. An existing account with a released name and no username (SYNC-170 (g)) → Set a password → Save password → "Password saved." and **Choose a new username** opens (390); the same account pressing Sign out instead → no dialog. A new account by email link → Save password → **Choose a username** opens (390). The suite's AC 120 (Create account → Choose a username, the path where the password step is already resolved) passes, so the `stillSignedIn()` gate does not drop the prompt on a password sign-up.
- H-1329 version: SPEC-010 stays 0.38; `origin/dev` has 0.36.3, so 0.38 is unreleased and adding to it without a bump is the spec-writer's call the Accept allows. The four additions (phone tab order, link-way status line, Set a password offline, no username prompt after its Sign out) are in the "What v0.38 changes" paragraph and Open question 34 (j), each *default, proposed*, with no RJ words; SYNC-185 (e)'s new sentence says *default, proposed*. Naming the SYNC-177 additions in 34 (j) rather than 33 (k) is accepted: they were added in 0.38, and L-011 needs each default in an Open question, which holds.
- L-001: no version bump, so no pins move. CRLF: Accounts and Sync, Handoff Board, Validator Ledger and this note have no LF-only lines.

**Failed**
- H-1328 (`traceability`): Accept, second half: "the emulator e2e named SYNC-185 (e) covers Sign out on a new account (no username) and sees the signed-out app with no dialog at 1440". Expected: such a test in `web/e2e/password-sign-in.emu.ts`. Actual: 3be2116 changes no e2e file; `grep "SYNC-185 (e)" web/e2e` finds nothing (AC 126 uses an account that already has a username). The behaviour itself passed in the validator's throwaway run above.
- H-1329 (`docs`): Accept: "a changelog line for the three sentences". Expected: the `## Changelog` 0.38 entry names them (as it does for H-1317's same-version fixes). Actual: the 0.38 Changelog line is unchanged; only the Summary paragraph names them. L-011: the Summary **Open for RJ (v0.37, v0.38)** line lists the *default, proposed* parts of 34 but not the sweep additions of 34 (j).

**Notes**
- `sync.service.ts`: the new `stillSignedIn()` with its JSDoc sits between `promptUsername`'s JSDoc block and `promptUsername`, so that doc comment now sits above `stillSignedIn` (cosmetic; folded into H-1328).
- At 390, after Sign out from Set a password, the "You're signed in." notice from the sign-in is still on screen 4 s later over the signed-out page (pre-existing; not in either Accept).
- Unit flakes (L-002): the first full run had 6 failures in untouched files (`dialog-history.spec.ts` AC 12, already H-1313 / H-1258; five 5 s timeouts in `collection-page.spec.ts`, `collection-search.spec.ts`, `guest-test-data.spec.ts`, `decks-page.spec.ts`, `wishlist-page.spec.ts`); the rerun passed 223/223. Added to H-1313.

## Sweep fixes retry 2

2026-12-13 · H-1328, H-1329 (f3b7e04 on `loop/H-1310-password-sign-in`) · **PASS** · checks: `password-sign-in.emu.ts` 10/10 on the emulators (JDK 21.0.13; emulators stopped by `emulators:exec`), including the new "SYNC-185 (e) (H-1328) at 1440: a new account that signs out from Set a password ends signed out with no Choose a username" (`newPage` default 1440x900); SPEC-010 Changelog 0.38 and Summary **Open:** line against Open question 34 (j) (L-011); `stillSignedIn()` placement; wikilinks; CRLF. Failures: none.

**Passed**
- H-1328: the e2e named SYNC-185 (e) signs in a new address by email link (no username), presses Sign out in Set a password, and sees the dialog hidden, the Sign in button, and 3 s later no dialog and no username heading. It passed. Retry 1 showed the bug at 1440 on f390ec2 (1 of 1), so the test covers the failing path. `stillSignedIn()` with its JSDoc now sits above `promptUsername`'s JSDoc, and `promptUsername`'s doc is directly above its method again.
- H-1329: the `## Changelog` 0.38 entry now names the sweep of 2026-12-13 ([[Sweep 2026-12-13 Sign-in]], H-1328, H-1329; *default, proposed*, Open question 34 (j)): the phone tab order, the link way's status line, Set a password offline, no Choose a username after its Sign out. The Summary **Open for RJ (v0.37, v0.38)** line names "34 (j)'s UI-sweep additions" with the same four items. Open question 34 (j) lists the same four, *default, proposed* ("Default: as written"). L-011: no new quoted RJ words, and all three places give the same source. The wikilink resolves to `07-Loop/UI Sweep/Sweep 2026-12-13 Sign-in.md`.
- CRLF: Accounts and Sync (2019/2019), Handoff Board, Validator Ledger and this note have no LF-only lines.

**Notes**
- Not rerun: the unit suite and the other H-1328/H-1329 points that passed in retry 1 (only the retry-1 failures were checked, per the run's scope).
