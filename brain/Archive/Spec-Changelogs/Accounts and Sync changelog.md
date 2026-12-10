---
tags: [archive, changelog]
archived: true
archived_on: 2026-11-23
reason: spec changelog
superseded_by: "[[Accounts and Sync]]"
---
# Accounts and Sync changelog

## Summary change notes

Moved out of the live Summary on 2026-12-10 (the "What vX changes" blocks for v0.28 and older, in their original order).

**What v0.28 changes (H-886, H-887, 2026-12-06; catches up with [[Trades]] SPEC-019 0.1.5 section H and its "Impacts" list, as built in H-880 and H-881; no RJ decision; every choice is SPEC-019's *default, proposed*; a minor bump because the queries, the sync log and the merge rules change).** **Read counts (H-886):** a pull whose `state` or `decks` query returned a document then queries `users/{uid}/tradeReceipts` after a third cursor, `receipts`, so it costs 1 read more; **a pull with no changes stays 2 reads (3 with the account check)**; a full read always reads the receipts, so the **first sign-in into a new account is 4 reads** (was 3) and the 10-deck example at most 17 (was 16) (SYNC-040, SYNC-045, SYNC-048, SYNC-116, SYNC-120, SYNC-126 (g), ACs 3, 4, 83, 84, 87, 94). **The rest of the Impacts (H-887):** SYNC-011 and SYNC-018 (g) get the `acceptTrade` server exception (state documents `updatedAt` = S; a deck's one `update()` of `copies`, `copiesUpdatedAt` = S and `syncedAt`, its `updatedAt` unchanged); SYNC-030 names the `receipts` cursor and the device-local receipt bookkeeping (`pending`, `merged`; Data contract `StoredSyncLog`, `PullResult`, `PulledReceipt`); SYNC-041 gets the trade rebase as a new exception (stamped and **pending**, TRADE-106) and the TRADE-107 unlock; SYNC-116 says which queries are sync queries; SYNC-173 adds TRADE-131 (receipts deleted, trades anonymised); SYNC-174 (a) asks the privacy notice to say how long trades are kept and that the other party keeps an anonymised one; new section P, **SYNC-175**, collects the trade rules (server writes, receipts, rebase, flush before and `syncNow()` after, deletion). No builder item: the code already does all of this.

**What v0.27 changes (H-829, 2026-12-04; friends and unique usernames; behaviour, data and rules change, so a minor bump; [[ADR-0012 Cloud Functions and Friends]], accepted; [[Plan Friends and Trades]], approved by RJ 2026-12-04).** **RJ's words (2026-12-04, as the plan records them):** "Usernames are now unique per user."; "I am open to having cloud functions. We need cloud functions for these functionality."; "Our firebase plan is already on blaze... Functions are available." **RJ-approved defaults** (RJ: "All the proposed defaults are good and i agree with them", plan approved 2026-12-04): usernames compare case-insensitively after NFC normalization; existing duplicate usernames: the earliest account keeps the name and the others are asked to pick a new one at their next sign-in; friends features need a username. **Applied:** new section O, **SYNC-167…174**: the **username key** (SYNC-153's name, lower-cased, NFC again, `’` read as `'`) and uniqueness (SYNC-167); **`claimUsername`**, a callable with a Firestore transaction on `usernames/{key}` that releases the old name, replacing the client `update()` of SYNC-155, with the "name taken" message (SYNC-168); friends need a username, and the username is now seen by friends (SYNC-169); the **one-time migration** where the account with the earliest Firebase Auth creation time keeps a duplicate name and the others get the "Choose a new username" prompt (SYNC-170); rules: clients cannot read or write `usernames/`, cannot change `users/{uid}.username`, and write only `state/sharing` of the new paths (SYNC-171); `state/sharing` is a state document (SYNC-172, rules of use in [[Friends and Visibility]] SPEC-018); account deletion calls `deleteSocialData` (SYNC-173); the **privacy notice** must say friends can see the collection, decks and wishlist unless hidden, and RJ approves the new text before the friends features reach production (SYNC-174, [[Privacy Notice Draft]] 0.6, **needs RJ approval**). **Withdrawn or replaced, text kept:** SYNC-153's "Not unique" part, SYNC-160's client write path for `username`, SYNC-102's "never shared with other users", the "Only you can see it" lines of SYNC-152, SYNC-154 and SYNC-155, AC 74's "not unique" sentence and decision 19's "not unique". New ACs 103 to 110, decision 23, Open question 24. Every choice beyond the quoted words is ***default, proposed*** (Open question 24). Builds: H-831 (usernames), H-832 (friends), H-833 (visibility).

**What v0.26 changes (Redesign B, 2026-12-04, text only here; the build is on `dev` (merged 2026-12-04, PR #172), see [[Redesign Option B 2026-12-04]]; no data, sync, rules or behaviour rule changed).** RJ's words, in chat via the orchestrator, 2026-12-04: "let's do another UI refactor, to look like a professional enterprise application with smooth animations, ease out transitions, and overall a better experience for the user."; "on desktop, i like the side panel for navigation and the breadcrumbs."; "it looks good. let's move the sign in on the desktop to the bottom of the left nav drawer, as well as the toggle for light/dark mode"; "just keep the Collapse to a simple icon button. switch the rows for signin and the collapse/theme toggle." **Applied:** new **SYNC-164** (above 40rem the nav is a left sidebar with a rail and a Collapse control; this replaces "top tabs" in SYNC-150 (h)), **SYNC-165** (above 40rem the account control and the theme toggle are at the foot of the sidebar, not in the header; this replaces the header placement in SYNC-150 and SYNC-158 (a) for desktop), **SYNC-166** (the desktop top bar is the breadcrumbs); SYNC-161 (a) notes the notice is centred on the content column; ACs 101 and 102 new, ACs 71, 79 and 82 marked superseded above 40rem; Open question 23. **Phones (40rem and below) are unchanged in function:** the header keeps the wordmark and the theme toggle, and the bottom tab bar keeps five tabs with the account as the fifth. Everything beyond the quoted words (the sizes, the order of the icon row, the rail, the auto-rail below 1280 px, the menu direction, the tooltips) is the builder's and ui-engineer's proposal, *default, proposed*, and is marked so in the requirements. **Reading rule:** wherever an older line or AC of this spec says "the header" for the Sign in button, the account control or the theme toggle, or "the tabs" for the desktop nav, read the sidebar foot and the sidebar items above 40rem.

**What v0.24.1 changes (H-769 and H-770, 2026-12-01, text only, catches up with the build; the rules are [[Your Decks Ownership View]] OWN-153 and OWN-154):** this spec's dialogs sit in the shared frame, sizes *default, proposed* until RJ confirms ([[Dialog Conventions]]); RJ's words are "yes let's centralize common components like dialogs, so stylings can be consistent". **`DialogShell`, medium, 32rem: Sign in, Account Information (it was 30rem), Delete account. `DialogShell`, small, 28rem: Sign out (its actions stack while the unsynced warning shows), Username, Finish signing in.** Sign in, Sign out and Delete account had no fixed width before. A lone Close is a text button in Account Information and Sign in; one style for a lone Close is an open question for RJ (SPEC-005 Open question 28). On phones (40rem and below) these dialogs are bottom sheets and Back and Escape close each of them (OWN-153); no requirement or AC of this spec changed.

**What v0.24 changes (H-725, RJ 2026-11-30, chat):** the **Delete account** dialog and the privacy notice's delete line name **folders and the wishlist** (SYNC-095, SYNC-103, ACs 38 and 55); Open questions 21 and 22 are resolved (a *default, proposed* tag on an item they cover now means approved by RJ); "Not in a folder" is renamed **Card Inbox** (SPEC-015 COPY-009).

**What v0.23 changes (H-719; the Wishlist follow-up, from [[Wishlist]] SPEC-016 0.1; RJ's words are in SPEC-016 and [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]]; every storage choice below is *default, proposed*, not RJ's words, and listed in Open question 22).** (1) **New document `users/{uid}/state/wishlist`** (`entries`: a map of entries, one `FieldPath` per changed entry, tombstones `{ deleted, updatedAt }`, the SYNC-015 tags pattern; SYNC-010, SYNC-021, field mapping, data contract); merged **per entry, newer `updatedAt` wins, plus the WISH-091 duplicate rule** (SYNC-041, SYNC-060, SYNC-021). (2) Rules: the known path, `schemaVersion` and an `entries` map cap of **2,000** (SYNC-111, SYNC-112, SYNC-114, SYNC-115, SYNC-119; AC 98 now allows the owner and denies the rest, new AC 99). (3) Cost: **1 write per user action, debounced**; **Add missing is not a major action**, and the Wishlist's automatic update on an import commit is saved with the import and **rides the import's own major-action sync** (SYNC-120, SYNC-126). (4) Lifecycle: the cache holds it and sign-out clears it (SYNC-141, SYNC-142, SYNC-091); **account delete removes it** (SYNC-095, SYNC-096); the import Undo snapshot keeps the wishlist entries, device-local and never synced (SYNC-019); browsing reads nothing (SYNC-145); `/wishlist` is gated like Collection (SYNC-009). (5) **Tabs (SYNC-150 (h); RJ 2026-11-28, ADR-0010 "RJ answers" part 1 item 3):** the phone bar has **five** tabs, **Decks · Collection · Wishlist · Events · Account** ("Events" is the phone label of Tournaments only); desktop tabs **Decks · Collection · Wishlist · Tournaments**. The Account tab is now the **fifth** and last (SYNC-003, SYNC-150 (g), ACs 71, 81). Pin [[Wishlist]] 0.1. Builds H-714 (sync, rules, tests) and the tab bar.

**What v0.22 changes (H-714 and H-719, the sync, data-shape and rules side of [[Physical Copies and Folders]] SPEC-015 and of the deck editor, [[Deck Import]] 0.23; RJ's rules are in SPEC-015 and ADR-0010; the storage choices below are *default, proposed*, not RJ's words).** (1) **Deck version history stays in the deck document** (a `history` field, one write per Save; worst case about 456 KB with copies, under 1 MiB), exempt from indexing; **an editor Save, a Restore, a fork and a New deck's first Save are SYNC-126 major actions** (SYNC-018, SYNC-115, SYNC-126 (a) 7 and 8; this closes the `unverified` of DECK-137 (d)). (2) **New document `users/{uid}/state/folders`** (folders, placements, `copiesMigratedAt`; SYNC-010, SYNC-020). (3) **Deck documents gain `copies` and `copiesUpdatedAt`** (and the rules know `cardsEditedAt`, `history`, `forkedFrom`, `sourceFormat: 'manual'` and `format` in `standard` / `2v2`); the deck's change time for "latest wins" is `max(updatedAt, copiesUpdatedAt)` (SYNC-018, SYNC-060). (4) **Locks are per deck again, v3**, one entry per deck under the new key `d|<deckId>` (SYNC-017); **SYNC-068 and SYNC-074 are replaced by the SPEC-015 COPY-065 repair on pull**; SYNC-070 to SYNC-073, SYNC-075 and SYNC-077 follow. (5) Major actions, write counts, the Undo snapshot, the deleted-deck window and the rules caps (SYNC-126, SYNC-127, SYNC-019, SYNC-035, SYNC-112). (6) **Slot (filled in v0.23):** the Wishlist document, see the v0.23 paragraph above. Builder: see Open question 21 and the Changelog.

**What v0.18.0 changes (H-664 and H-666, RJ 2026-11-26, in chat).** (1) **Locks are per card name** ([[Shared Cards and Lock-in]] 0.6, section I): `state/locks` holds one entry per (deck, card name) instead of one per deck (SYNC-017, SYNC-070, SYNC-073, field mapping, `LocksDoc`, sync-log shape, rules cap SYNC-112), a deck is locked when every name is (derived), and **a pull that leaves a locked name short now unlocks it with one combined notice instead of "stays locked and flagged"** (SYNC-068, SYNC-074 replaced; H-148's "is now `<n>` cards short" notice is superseded, RJ answer 3). SYNC-072 and SYNC-077 follow. (2) **Sync on a major action** (new SYNC-126; SYNC-040, SYNC-043, SYNC-121, SYNC-120, SYNC-122 amended): saving an imported deck, committing a collection import (Add or Replace) and every lock or unlock start an immediate full sync, pull then push, with no 2 s debounce and no 60 s pull skip; small edits keep the debounce. RJ: "we should sync with every major action a user does (import deck, add collection, locking/unlocking) automatically to keep things in sync." RJ's later answer (chat, same day) widens it to six actions: also Undo of an import, deck delete after its Undo window, and Add / duplicate deck; not rename or notes (v0.18.1, Open question 16 resolved). ACs 83 to 86 new; Open questions 16, 17. Builds H-665 (locks, includes SYNC-074 and the data migration) and H-667 (the sync trigger). No other behaviour changed.

**What v0.17.2 changes (H-249; privacy notice wording only, no behaviour change).** RJ, 2026-11-25: "does the privacy
notice have to be so detailed? we even gave way we use firestore, and moreso from a Dallas server"; then "Yes, trim it".
[[Privacy Notice Draft]] 0.4: the notice says the data is stored by Google Firebase **in the United States** (no city,
region or product; the transfer sentence and its safeguard stay); the recipient is "Google (Firebase), our hosting and
database provider" (no "Firebase Authentication", "Cloud Firestore", "Firebase Hosting"); the theme line is "light or
dark theme" (closes Open question 15 (f)). Applied in SYNC-103 items 4, 5, 6, 9, 10, 12 and AC 66 (checks "United States"
instead of "Dallas", and now also fails on the removed strings). All other checklist items and facts are unchanged. RJ's
final read (H-182) covers 0.4. Build: H-250 (changes `web/src/app/core/privacy/privacy-notice.md` and its checks).

**What v0.17.1 changes (H-248; wording only, no behaviour change).** The phone boundary is now worded one way everywhere:
**phone = 40rem and below** (`max-width: 40rem`, which includes exactly 640 px at the default 16 px root font size, as
built in `web/src/app/app.scss`), **desktop = above 40rem**. The old "40rem and wider", "below 40rem" and "40rem or more"
put exactly 40rem on the desktop side, which disagreed with the build; AC 71's "641 / 640" values were already right.
The header-and-tab-bar layout itself is unchanged. The same wording fix is in [[My Collection]] COLL-094, [[Your Decks Ownership View]] OWN-094 and [[Changelog]] LOG-010 and AC 2 (see the Changelog section). The `as_of` of the layout facts
is unchanged (RJ 2026-11-25).

**What v0.17.0 changes (H-244; RJ's decisions of 2026-11-25, written from [[Brief H-245 H-246 H-247]]; build items H-246
(theme toggle and phone account tab) and H-247 (footer); the FAB part is [[My Collection]] COLL-094 0.14 and
[[Your Decks Ownership View]] OWN-094 0.8, build H-245).** RJ's words, in chat via the orchestrator: (0) "the FAB should never overlap the
footer" (applied in COLL-094 and OWN-094); (1) "the footer is much too thick"; (2) "move the theme to a light/dark switch next to the sign in/account area. No more 'system'. use
only system if cached theme is not available"; (3) "on mobile let's move the signin/account to the bottom right next
to tournaments. if not signed in, use something like the person material icon, and if someone is signed in, use the
profile image we already do (letter circle thing)"; (4) the mobile theme switch goes "in the top right where account
used to be". **Applied:** SYNC-157 (values `light` / `dark` only, nothing stored = follow the OS, no System choice);
SYNC-158 (one control: a light/dark toggle in the header; the footer switch is gone); SYNC-151 (the menu's Theme group,
item 6, is withdrawn; still exactly 3 dividers); SYNC-150 (the header holds the toggle and, above 40rem, the
account control; at 40rem and below the account is the fourth bottom tab); SYNC-104 d and e (no Theme in the menu; the footer
link sits on the Riot legal line's row above 40rem); SYNC-003 (Theme out of the menu list); ACs 54, 68, 69, 71,
72, 77, 79 reworded, ACs 81 and 82 new; decision 22; Open question 15. **RJ answered the brief's four open choices the same day (2026-11-25, via the orchestrator):** (5) he accepted the toggle
icon showing the **current** theme, the account menu's **Theme group removed**, and the desktop footer with the **legal text on the
left and the links on the right**; (6) on the phone tab, signed in: "if a user is signed in, no need to have text under
the pfp, just keep the pfp and make it a little bigger to fit the sizes of the other buttons in the row" (so the signed-in tab
has **no visible label**, only the enlarged letter avatar; the 40 px size is the spec-writer's reading, see SYNC-150 g). **Not RJ's words
(the brief's design choices, marked in the requirements and listed in Open question 15):** the toggle being an icon
button rather than a sliding switch, the "Sign in" tab label, and all other sizes, tooltips and motion. **Cross-spec:** [[Changelog]]
0.1.2 (LOG-010, LOG-013, ACs 2 and 3) and the pins listed in the Changelog section below. **Open conflict (closed in 0.17.2):**
the [[Privacy Notice Draft]] line "theme choice (light, dark or system)" disagreed with SYNC-157; it now reads "light or dark theme".

**What v0.16.1 changes (H-220, applies [[Changelog]] SPEC-012 Impacts; text only).** The public `/changelog` page ("What's
new", built by H-202) joins the public routes (SYNC-009) and the menu and footer links: the account menu runs
..., Theme, Privacy notice, What's new, Sign out (SYNC-104 d, SYNC-151 item 7, ACs 68, 72), still exactly 3 dividers; the
footer row has the theme switch, then Privacy notice, then What's new (SYNC-104 e, SYNC-158, AC 69). *(v0.17.0: Theme is
no longer in the menu or the footer.)* The `/privacy` page and
its links are H-180 and are not built yet; the order above is the target. No other requirement changed.

**What v0.16 changes (H-212, RJ 2026-11-25 in chat: "stick with my allowed characters. set up our own validation";
asked what the rules should check, RJ chose "Rules check 20 too").** The **allowed set is RJ-confirmed** (Open question
14 closed, decision 21): letters and numbers of any script, the combining marks they need, spaces, `.` `_` `-` `'` `’`,
first character a letter or digit, no emoji. The **Firestore rules now enforce it themselves** (new SYNC-160): when a
request changes `username`, the rules require a string, the allowed set and **1 to 20 code points**, no variation
selector, and no leading, trailing or doubled space; the old "`size()` 1 to 80, character set client-only" backstop
(v0.15) is replaced (`size()` at most 80 stays as a cheap first bound). **Invariant:** every name the client accepts the
rules accept, and every name the rules accept the client would accept, except what rules cannot see (NFC) and Unicode
version skew (SYNC-160 (f)). **To verify before it counts as done:** that the rules' regular expression engine
supports `\p{..}` classes and counts repetitions in code points, in the emulator and in production (SYNC-160 (g)); the
fallbacks never loosen silently. Unchanged legacy names (v0.14 emoji names) still pass because the checks run only when
`username` changes; create still denies `username`. Build: board H-213.

**What v0.15.1 changes (H-200 with H-181, RJ's H-182 answers 2026-11-25; applied on top of v0.15.0).** Privacy notice wording only; no other
requirement changed. SYNC-101 (placeholder rule: no `[RJ:` blank left; the release-day date is
`[set on release: …]`; build / test check fails on `[RJ:`, a separate production-only release check fails on
`[set on release`; H-208: the check also fails on `[RJ/` and `[builder`, and the image-host blank is removed from the
draft; H-209: check 1 scans only the notice text source file for `[RJ` and `[builder`, nothing else, and the image-host
line is a manual release step under AC 70 (SYNC-103 item 9), with no automated check), SYNC-103 items 1, 2, 3, 5, 6, 9, 12, 20 (controller "Rift Builder, an independent fan project",
contact `riftbuilder.support@gmail.com`, changes in the public changelog, replies to the support inbox, Hosting request
logs, "no cookies" unverified until AC 70, age 16 with no age check), SYNC-104 f ("For ages 16 and over."), SYNC-007
condition 2 (date filled), ACs 66, 67, 70, Open question 12. [[Privacy Notice Draft]] 0.3 is ready for RJ's final read.

**What v0.15 changes (H-206, RJ 2026-11-25: "let's limit usernames to 20 characters and not include emojis").** The
username is at most **20 characters** (Unicode code points of the NFC-normalized, trimmed, space-collapsed name; was 24
graphemes and 500 UTF-16 units) and has **no emoji**. **Allowed set:** letters and numbers of any script (with the
combining marks those scripts need), spaces, and `.` `_` `-` `'` `’`; nothing else (SYNC-153); confirmed by RJ in v0.16.
The v0.15 rules backstop (`size()` at most **80**, no character check) is superseded by SYNC-160. The counter
reads `n / 20`. Storage is unchanged (`users/{uid}.username`, not the Auth `displayName`). Build: board H-207.

**What v0.14 changes (H-174, RJ 2026-11-24, [[ADR-0006 Two Imports - Collection and Decks]] "Header and import
entry points", [[Brief H-175]] "RJ decisions", gate H-178; H-179 answers).** The header's Import button is replaced
by the **account control** (SYNC-150): signed out, **Sign in**; signed in, the **username** at the top right, opening
the account menu (SYNC-151): username, "Signed in as", status, Sync now, **Account Information**, ~~**Theme**~~ (removed in v0.17.0),
Privacy notice, Sign out. There is no Settings page and no `/account` route: **Account Information** is a dialog
with the username (**Change**) and **Delete account and data** (SYNC-152). New: **username** (SYNC-153…156, rules SYNC-160; limits changed in v0.15, rules check in v0.16): 1–20
characters, no emoji, not unique, asked once after an account is created and skippable, stored in the
account document `users/{uid}.username` (data contract, rules SYNC-112, privacy SYNC-100 and SYNC-103 item 4 updated);
**theme per device** (SYNC-157, 158): ~~System (default) / Light / Dark~~ (v0.17.0: `light` or `dark`, nothing stored = follow the OS) in browser storage under the key `device-theme`,
**outside the `rift.` prefix and outside the cache**, so it survives sign-out, account deletion and another account
signing in (SYNC-141 d, SYNC-142), ~~set from the account menu and from a **footer switch** for everyone~~ (v0.17.0: set from one header toggle for everyone), never synced.
`/import` is **removed** and, like any unknown path, goes to Home (RJ's later word, H-178 decision 6; no not-found
page); each import opens in a dialog on its own page; Home's buttons link to `/collection?add=1` and `/decks?import=1`
(SYNC-159). Gate wording (SYNC-009, SYNC-006 return path, ACs 46, 52, 57) no longer names Import. ACs 71–80; open
question 13. **H-179 recorded (RJ 2026-11-24):** open question 10 answered ("don't merge `dev` → `main` until sign-in is
ready in production; no deploy guard"), open question 11 confirmed as specced (whole-account cache; view state and
printing codes stay per device), decision 18. Code changes: board H-176 (list in Impacts).

**What v0.13 changes (H-152, from [[Privacy Notice Requirements]]).** SYNC-101 is no longer `BLOCKED`: the privacy
notice is a public page at `/privacy` (SYNC-104) linked from the sign-in dialog, the account menu and the footer,
and SYNC-103 is the 24-item checklist of what it states (Auth IP and user agent, Google as processor and US
transfer, 180-day backup retention, browser storage and no cookie banner, DNT / GPC, no Riot account data and the
Riot line, age line, effective date and change notice, image host if third-party). Launch is email link only
(H-063), so the text does not name Google sign-in. The draft text is [[Privacy Notice Draft]] (`review`, not legal
advice, RJ-supplied blanks); **RJ's approval of it is the gate** for SYNC-007 condition 2. ACs 65–70. Build item
listed for `builder`.

**What v0.12 changes (H-171, RJ decision 17, ADR-0007 amendment 2).** The `signInEnabled` build flag and the
local-only mode are gone: SYNC-008 is withdrawn, SYNC-007 becomes the **production release rule** (the
account-only build is not deployed to production until Auth providers (H-063), the privacy notice (H-152) and the
Firestore rules are done), SYNC-009 (the gate) and SYNC-002 (lazy `firebase` loading) hold for every build,
SYNC-052 is withdrawn (it only existed for the local delete action, SPEC-007 COLL-074, also withdrawn). New
section **M. Browser cache, SYNC-140…SYNC-146**: what is cached (the whole collection, tags, locks and every
deck, because a full read at first sign-in already downloads them, plus the session and the public card catalog),
when it is cleared, that it is never uploaded, and that scrolling reads nothing from Firestore. Card and deck
lists scroll with no pagination (SPEC-007 COLL-093, SPEC-005 OWN-084, SPEC-004 CAT-079). Code changes: board H-172.

**What v0.8 changes (RJ decision 13).** No Combine dialog, no "Keep a copy", no signed-out data. The first
sign-in on a device clears it, then downloads the account (writes at most 1 document, SYNC-050). Sign-out,
the half-deleted branch and account deletion clear the device. Decks, Collection and "Add to your
decks" are gated behind sign-in (SYNC-009). Items marked **built H-081** were the v0.8 build work (done); the rest
is as built in H-062. (v0.8's "account-required mode" is now simply how the app works, v0.12.)

**What v0.10 changes (UI review 2026-11-24, RJ decision 15).** Sign-in dialog: with email link as the only
provider the form shows at once; a send-failure string of its own; a sent state with the address, **Send again**
and **Use a different email**; the link returns to the page sign-in started from and says "You're signed in."
once (SYNC-006). Account menu: "Signed in as {email}" (SYNC-003, allowed by SYNC-100); during an unfinished
deletion no Sync now, no pending count, and **Try deleting again** (SYNC-096). Delete dialog says up front when a
fresh sign-in is needed and offers **Sign out** (SYNC-095). Sign-out dialog: "Syncing…" and the plain line under
the warning (SYNC-090). Gate panel: one line, no heading (RJ decision 15, SYNC-009). Build items: H-140…H-145,
plus H-104, H-106, H-110, H-115, H-122 extended (all built, board `done`).

**What v0.11 changes (H-146, documents the build; RJ 2026-11-24).** No behaviour change. "Disabled" for Send link,
Send again and Use a different email means `aria-disabled="true"` with focus kept (SYNC-006); the other-device
confirm dialog's strings ("Finish signing in", "Email address", Cancel, Finish sign-in) are recorded (SYNC-006,
AC 39); new **SYNC-087** records the three notice kinds (success 6 s polite, info and error stay until OK, only
error assertive; COLL-054 Undo outside it); AC 52 says when the URL is `/import?type=deck`. RJ confirmed Open
questions 1–9 and the title "Finish signing in" ("all those look good to me", 2026-11-24).

## Moved 2026-12-10

- 0.30.0 (H-1057, H-1081, 2026-12-09; behaviour change; RJ, chat, verbatim: "YEAH THOSE DEFAULTS LOK GOOD"): Open question 26 decided (yes). SYNC-087 gains the page-bound info notice clause (closes when the path changes, all widths; account, sync, pre-navigation, action, `success` and `error` notices unchanged); new AC 114 matches H-1081's Accept. SYNC-161 unchanged. Pins moved to 0.30.0 in the consumers. Builder item: H-1081.
- 0.29.2 (H-1057, 2026-12-09; text only, no requirement changed): new Open question 26 for RJ (should a page-bound info notice close when the user leaves its page; *default, proposed*; [[Note H-1057 Info Notice on Navigation]]). Pins moved to 0.29.2 in [[Friends and Visibility]], [[Physical Copies and Folders]], [[Trades]], [[Test Data]], [[Home Page]], [[Your Decks Ownership View]] and [[Wishlist]].
- 0.29.1 (H-1015, 2026-12-09; text only, pin-only, no requirement changed, no builder item): the Depends-on pin of [[Your Decks Ownership View]] moves from v0.35.1 to v0.36.3 (the pin sat on the wrapped line, so first-line scans missed it; it was stale since 0.36). Reason: SPEC-005 0.36 to 0.36.3 were read against this spec; they change OWN-014 / OWN-014a / OWN-060 / OWN-112 (g) (Card facts format), AC 10, ACs 59 and 62 (text), OWN-117 (Show cards / Hide cards) and OWN-162 (h), and this spec cites none of them (it cites OWN-005, 006, 008, 023, 026, 039, 062, 066, 071, 084, 093, 094, 153 and 154). Consumers re-pinned to 0.29.1: [[Friends and Visibility]], [[Physical Copies and Folders]], [[Trades]], [[Wishlist]], [[Test Data]], [[Home Page]], [[Your Decks Ownership View]].
- 0.29 (H-971 and H-972, 2026-12-09; RJ 2026-12-09, chat, quotes in the Summary; behaviour change on phones): SYNC-161 gets (h), on phones (40rem and below) a notice overlays and an open dialog or sheet keeps the same box with or without it, the "make room under a notice" behaviour stays desktop only, and (c)'s "never covers the controls" is relaxed on phones (*default, proposed*, Open question 25); SYNC-162 (c) the swipe is phones only, desktop keeps OK only, gesture details in [[Brief H-972 Notice Swipe]] (*default, proposed*); AC 89 says phone; ACs 111 to 113 new; Open question 25. Builder items: H-971, H-972.
- 0.28.3 (H-935, 2026-12-06; text only, records decisions already made and the validator's L-014 drift finding in [[Validation H-900 to H-932 UI]]; no data, sync or rules change): SYNC-161 (c) says a notice shows above an open dialog (RJ, H-189 finding 9, 2026-11-25) and must never cover the dialog's controls (H-901, *default, proposed*; the placement is rebuilt under H-933, so the spec states the outcome, not pixels); new SYNC-161 (g) records the sign-in trades banner exception: [[Trades]] TRADE-110a (SPEC-019 0.1.11; RJ "Both (a)", 2026-12-06, H-916) is an in-flow banner at the top of the page content, not a notice. Pin [[Trades]] 0.1.12 (since moved to 0.1.13, pin-only, H-917; its Impacts now names SYNC-161). Builder: none new (H-933 rebuilds the placement; H-932 builds the banner).
- 0.28.2 (H-823, 2026-12-06; RJ answer 2026-12-06: "Those 3 open are good on those"; text only): SYNC-150 (h) says the `bookmark` icon is outlined, active or not: no nav icon swaps to a filled glyph on the phone tab bar or the desktop sidebar (follows [[Wishlist]] WISH-002 0.1.15). No other requirement changed (the sidebar's active "filled pill" in SYNC-164 and AC 102 is the item's background, not the icon). Pin SPEC-016 0.1.15. Builder: H-892.
- 0.28.1 (2026-12-06; RJ answers 2026-12-06; text only): SYNC-174 (a) and (b) say [[Privacy Notice Draft]] 0.6 and 0.6.1 are approved by RJ 2026-12-06 ("All defaults good", confirmed by selecting "Privacy notice 0.6.1"); the notice wording is unchanged. The built notice carries the text only after builder item H-891, so the (b) gate (no friends or trades build in production before the built notice carries it) still holds until then. No other requirement changed. Pin [[Trades]] 0.1.8. Builder: H-891.
- Pin-only fix 2026-12-06 (H-845, H-866; no version bump, no requirement change, so the 0.28 pins in other specs stand): the Depends-on line moved to current versions: [[Collection Import]] v0.19.4 (was 0.15), [[Tournament Deck Catalog]] v0.8 (was 0.7), [[Your Decks Ownership View]] v0.35.1 (was 0.10.2), [[Deck Import]] v0.27 (was 0.16.1), [[My Collection]] v0.24.1 (was 0.15), [[Trades]] v0.1.6 (was 0.1.5). Moved by version; the requirements were not re-read one by one. **What disagrees:** [[Shared Cards and Lock-in]] SPEC-008 is superseded (by SPEC-015), so its 0.4.6 pin is history and stays. The Spec Index row for this spec got the same pins.
- 0.28 (2026-12-06, H-886, H-887; queries, sync log and merge rules change, so a minor bump; no RJ decision, every choice is [[Trades]] SPEC-019's *default, proposed*, as built in H-880 and H-881, read in [[API Contracts]] "Trades back end" and "Trade receipts in the sync" and in the H-881 tests): **H-886, read counts:** SYNC-040 names the third query (`tradeReceipts` after the `receipts` cursor, only after a `state` or `decks` query returned a document, started after both); SYNC-045 the full read reads every receipt; SYNC-048 reads at most 4; SYNC-116 lists the sync queries (and names the friends and trades queries as other specs'); SYNC-120 a pull that returned a document costs 1 read more, a pull with no changes stays 2 (3 with the account check), first sign-in at most 4 + 1 per document (new account 4, was 3; the 10-deck example at most 17, was 16); SYNC-126 (g) and the major-action cost line follow; AC 3 (4 reads), AC 4 (at most 17), AC 83 (3 reads in its setup, as `sync-engine-major.spec.ts` asserts; 2 when nothing comes back), ACs 84, 87, 94 (2 reads when nothing comes back, plus the receipts query otherwise). The tests: `sync-engine-major.spec.ts` AC 83 = 3, `sync-engine-first-sign-in.spec.ts` new account = 4 and the 10-deck case ≤ 16, `sync-engine-trade-receipts.spec.ts` empty pull = 2. **H-887, the rest of SPEC-019's Impacts:** SYNC-011 and new SYNC-018 (g) the `acceptTrade` server exception (TRADE-090, TRADE-095); SYNC-030 and the Data contract the `receipts` cursor and the receipt bookkeeping (`pending`, `merged`; `PullResult.receipts`, `PulledReceipt`); SYNC-041 the trade rebase as a new exception (pending, TRADE-106) and the TRADE-107 unlock; SYNC-173 TRADE-131 (receipts deleted, trades anonymised); SYNC-174 (a) the privacy notice says how long trades are kept and that the other party keeps an anonymised one ([[Privacy Notice Draft]] 0.6.1 proposes the sentence, still needs RJ's approval); new section P, SYNC-175. Pin [[Trades]] 0.1.5. No builder item: the code already does all of this. Also [[Test Data]] 0.3.10 (Remove now 9 reads in its test).
- 0.27 (2026-12-04, H-829; behaviour, data and rules change, so a minor bump; RJ 2026-12-04 via [[Plan Friends and Trades]] and [[ADR-0012 Cloud Functions and Friends]], quotes in the Summary and decision 23): new section O, **SYNC-167** (username key, unique), **SYNC-168** (`claimUsername` transaction, old name released, "That username is taken. Try another."), **SYNC-169** (friends need a username; the name is seen by friends and request counterparts), **SYNC-170** (one-time migration: earliest Auth account keeps a duplicate, the others get the "Choose a new username" prompt, `usernameReleased`), **SYNC-171** (rules: `usernames/` closed to clients, `friendRequests/` readable by its two users, `friends/` owner-read, `state/sharing` owner-written, `username` no longer client-writable), **SYNC-172** (`state/sharing` sync), **SYNC-173** (deletion step 2b `deleteSocialData`), **SYNC-174** (privacy notice for friends, [[Privacy Notice Draft]] 0.6 needs RJ approval; no friends build in production before; what the two notice checks do and do not check); amended in place with v0.27 notes, text kept: SYNC-010, SYNC-096, SYNC-100, SYNC-102 (struck part), SYNC-103, SYNC-152, SYNC-153 ("Not unique" struck), SYNC-154, SYNC-155, SYNC-156, SYNC-160 (client write path replaced), AC 74 (last sentence struck), decision 19 ("not unique" struck), Out of scope; new ACs 103 to 110, decision 23, Open question 24. Pins: [[Friends and Visibility]] 0.1 (new), [[Trades]] (H-835, in parallel). Builder items: H-831, H-832, H-833 (already on the board). **H-837 (validation of H-829, same version):** SYNC-150 (h), SYNC-151 (phone account menu: Friends first in the third group, still 3 dividers), SYNC-164 (five sidebar items, Friends after Tournaments, badge), ACs 71, 79, 101 and 102 now agree with [[Friends and Visibility]] FRND-002 and FRND-003 (v0.27 notes, old text kept); pin [[Wishlist]] 0.1.11. **H-829, RJ's answers on [[Brief H-830 Friends and Trades]] §11 (chat, 2026-12-04, same version):** the brief's defaults RJ approved replace the H-837 placement, old text struck: Friends sits after Wishlist, before Tournaments (SYNC-150 (h), SYNC-164, ACs 79, 101, 102; §11.1); on phones Friends is its own account-menu group with **4** dividers (SYNC-151, AC 72; §11.21); the account tab shows the active look and `aria-current="page"` on `/friends/**` (SYNC-150 (h), AC 81; §11.21, `aria-current` *default, proposed*); the red badge (§11.2) and the tab's accessible name ", {n} waiting in Friends" (*default, proposed*). Pins [[Friends and Visibility]] 0.2, [[Wishlist]] 0.1.12. **H-843 (validation of H-829, same version):** AC 68 notes that its list and "exactly 3 dividers" hold above 40rem and that the phone menu has Friends in its own group and 4 dividers (old text kept); pin [[Changelog]] 0.1.4 (LOG-011 and its AC 3 say the same).
- 0.26.1 (2026-12-04, patch, text only, brain sync after the merge of PR #172; no requirement changed): the three "the build is on the branch" lines now say `dev`; the desktop-shell wording the build no longer matches was fixed in place with "v0.26.1, Redesign B" notes: SYNC-003 (Sign in action), the SYNC-009 gate-closed line (navigation and account control), SYNC-158's title (header on phones, sidebar foot above 40rem), the SYNC-152 "Shown at the top right" line (marked open, Open question 23 (b), wording not changed), the AC for the gated page with the Sign in button visible, AC 49 (clicks Sign in), the email-link AC ("sent the link from the header"), AC 73 (same "top right" line), ACs 75, 76 and 81. Open question 23 (a) to (d) are untouched.
- 0.26 (Redesign B, 2026-12-04; text only, documents the build, on `dev` since 2026-12-04, PR #172; no data, sync or rules change; RJ's quotes in the Summary): new SYNC-164 (desktop nav is a left sidebar with a rail and a remembered Collapse, key `device-sidebar`), SYNC-165 (Sign in or the account control, then a theme toggle and Collapse icon row, at the sidebar foot above 40rem), SYNC-166 (the desktop top bar is the breadcrumbs); SYNC-150 (h) says "navigation" not "top tabs"; SYNC-150 and SYNC-158 (a) point to SYNC-165 for desktop; SYNC-161 (a) notes the notice is centred on the content column above 40rem (*default, proposed*); ACs 101 and 102 new; ACs 71, 79 and 82 marked superseded above 40rem; Open question 23 (RP-05 phone notice position, the "top right" copy, auto-rail, breadcrumbs, opaque bar). Phones unchanged in function. Pins [[Test Data]] 0.3.9, [[Changelog]] 0.1.3, [[Wishlist]] 0.1.9, [[Your Decks Ownership View]] 0.35, [[Home Page]] 0.1.1. Builder item: none (the build is ahead of the spec).
- 0.25 (H-785, 2026-12-01; RJ 2026-12-01, chat, R-32; behaviour change): SYNC-150 (g) the signed-in phone account tab shows the username as a visible label under the avatar (avatar back to about 28 px, *default, proposed*); with no username the label is "Account". Nothing else changed. Impact for SPEC-017 (Home): SYNC-159 (d) still names the "Import your cards" button, which [[Home Page]] HOME-050 removes; a later text-only version of this spec should update (d). Builder item: H-789 batch or a new item (Handoff Board).
Current: **0.24.1 (H-769 and H-770, 2026-12-01; text only; RJ 2026-12-01, chat; no requirement or AC changed):** the Summary names this spec's dialogs with their shared frame and size (Sign in, Account Information and Delete account medium 32rem, Sign out, Username and Finish signing in small 28rem; Account Information was 30rem); Back, Escape and the phone sheet are SPEC-005 OWN-153, the frame and sizes OWN-154; no width in this spec was stale. Previous: **0.24 (H-725, 2026-11-30; behaviour change: dialog text; RJ 2026-11-30, chat, H-725):** SYNC-095 and SYNC-103 item 15 name folders and the wishlist (ACs 38, 55; [[Privacy Notice Draft]] 0.5); SYNC-126 / SYNC-127 note the auto-fill Undo (*default, proposed*); Open questions 21 and 22 resolved; "Not in a folder" renamed "Card Inbox". Earlier entries use the old name.

Previous: **0.23.1 (2026-11-30, H-746; text only, no behaviour change):** SYNC-018 (b) (3) records the measured worst-case history size from the H-712 build (506,395 B with 47-character names; about 521 KB with copies; under SYNC-123's 700 KB). **Previous: 0.23 (2026-11-28, H-719, the Wishlist follow-up from [[Wishlist]] SPEC-016 0.1; behaviour and data-shape change, so a minor bump; storage choices *default, proposed*, Open question 22):** new SYNC-021 and `state/wishlist` (SYNC-010, SYNC-111, SYNC-112 map cap 2,000, SYNC-114, SYNC-115, SYNC-119); per-entry merge and the WISH-091 duplicate rule (SYNC-041, SYNC-060); cost lines and "Add missing is not a major action", the automatic update riding the import's pass (SYNC-120, SYNC-126); lifecycle (SYNC-019 Undo snapshot, SYNC-046, SYNC-053 `cloudDocs`, SYNC-091, SYNC-095, SYNC-096, SYNC-141, SYNC-142, SYNC-145); gate (SYNC-009); **five phone tabs Decks · Collection · Wishlist · Events · Account and the desktop order Decks · Collection · Wishlist · Tournaments (RJ 2026-11-28; SYNC-150 (g), (h), SYNC-003, ACs 71, 81)**; field mapping and data contract (`WishlistDoc`); AC 98 replaced (allow and deny), AC 99 new; Open question 22. Pin [[Wishlist]] 0.1. **Previous: 0.22 (2026-11-28, H-714 and H-719, the sync, data-shape and rules impacts of [[Physical Copies and Folders]] SPEC-015 and the deck editor; every storage choice is *default, proposed*, Open question 21; behaviour and data-shape change, so a minor bump):** (a) **DECK-137 (d) decided:** deck version history stays in the deck document as `history` (1 write per Save, about 441 KB worst case + 15 KB copies under 1 MiB, exempt from indexing); an editor Save, a Restore, a fork and a New deck's first Save are SYNC-126 major actions ((a) 7 and 8). (b) Rules fields: `cardsEditedAt`, `history`, `forkedFrom`, `copies`, `copiesUpdatedAt`, `sourceFormat: 'manual'`, history kind `forked` with `fromName` (≤ 80), `format` in `standard` / `2v2` (SYNC-112, SYNC-018). (c) SPEC-015: new `state/folders` document (SYNC-010, new SYNC-020); deck `copies` and `copiesUpdatedAt`, change time `max(updatedAt, copiesUpdatedAt)` (SYNC-018, SYNC-060); per-deck lock v3 with key `d|<deckId>` and conversion in the migration (SYNC-017, SYNC-070, SYNC-073); **SYNC-068 and SYNC-074 replaced by the COPY-065 repair**, SYNC-072, SYNC-075, SYNC-077 aligned; major actions (9) folder delete and (10) migration; new SYNC-127 write counts; Undo snapshot (SYNC-019); deleted-deck window (SYNC-035); indexes, map caps, rules tests (SYNC-111, SYNC-112, SYNC-114, SYNC-115, SYNC-119); field mapping and data contract (`FoldersDoc`, sync log); ACs 94 to 98, ACs 12 and 13 marked; Open question 21. (d) **Wishlist slot** left in SYNC-010, SYNC-111, the field mapping and the data contract for the follow-up pass. Pins [[Physical Copies and Folders]] 0.1, [[Deck Import]] 0.23. **Previous: 0.21.1 (2026-11-27, H-241, H-186, H-161, H-184; text only, no behaviour change):** Impacts names the built notice file `web/src/app/core/privacy/privacy-notice.md` and its three differences from the draft (no Confirm notes, `mailto:` and `/changelog` links); SYNC-104 (e) / AC 69 keep "next to the Riot legal line" because RJ approved the links as built (H-243, 2026-11-25); COLL-054 and COLL-022 cites marked deferred (SPEC-007 0.13). Archive copy: [[Accounts and Sync changelog]]. **Previous: 0.21.0 (2026-11-27, H-214, H-136, H-137, H-130, H-131, H-128, H-129, H-190, H-211, H-678; one spec pass from validation notes; behaviour rules added, so a minor bump):** (H-214) SYNC-160 (c) shows the double-quoted pattern (the single-quoted form does not compile), (g) records that the four proofs pass in the emulator and the **production check is not recorded yet** (stays `unverified`), and that the H-183 `size()` probe now runs on `lastClientVersion` (also SYNC-112). (H-136) SYNC-050, SYNC-113 and the data contract: pushes write one document at a time, account first, no `batch`; first-sign-in repairs (SYNC-071, SYNC-065, SYNC-034 purge) stay outside the 1-write budget and go in the first regular push. (H-137) SYNC-007 names the build and preview deploy commands and `firebase.preview.json`; SYNC-012 records the builder's choices; SYNC-118 note: appVersion changes per build, rejected items retry on a release. (H-130) SYNC-048 and SYNC-004: a sign-in that finds `sessionExpected` false runs the first-sign-in flow (clear first); AC 90. (H-131) SYNC-009: lost session before the first sync, and no gate following other tabs (as built); AC 91. (H-128) SYNC-096 records the H-127 builder choices 1 to 5 (the Offline-status default is the spec-writer's). (H-129) SYNC-096 step 3 messages (proposed wording, not RJ-confirmed), SYNC-087 info list, AC 92. (H-190) SYNC-151 and AC 72: native `disabled` offline; AC 80 keeps the query string; AC 74 line-feed case on the pure function; SYNC-112 note. (H-211) AC 74 uses `Zoé` for `e` + U+0301. (H-678) new SYNC-163 start-up failure (status plus one `error` notice, only when a session is expected), AC 93. Builder items H-682 (SYNC-048 rule, step 3 messages); H-683 (production check record). **Previous: 0.20.1 (2026-11-26, H-680, RJ 2026-11-26, chat, revises 0.20):** SYNC-162 now reads: a notice **without an action** shows **OK** (at least 44 px); a notice **with an action** shows **only the action, no OK** (RJ: "just show the action"); on touch devices **every** notice, with or without an action, can be **swiped left or right to dismiss** (RJ); the swipe threshold (about 30 % or a flick), snap-back and reduced-motion handling are builder defaults; swiping an Undo notice does not undo (builder default). AC 89 rewritten; Open question 20 (a) closed, (b) stays open as a default. No other requirement changed. **0.20 (2026-11-26, H-679 and H-680, source: RJ 2026-11-26, chat; behaviour change, so a minor bump):** (H-679) SYNC-009 gains the **guest test data exception**: a signed-out visitor may load invented test data into memory only ([[Test Data]] 0.2, TEST-060…TEST-068); it is not the user's data, does not open the gate, writes and reads no store, cache, sync log or Firestore, and is discarded when a session for a uid becomes expected (RJ: "Signing in while test data is present will just throw away the test data"); AC 88; Open question 19 closed. (H-680) new **SYNC-162**: every notice in the app shows an **OK** dismiss button (RJ: "dismiss the notice quickly with an affirm button always"), kept beside any action, at least 44 px (closes H-149), durations unchanged; AC 89; Open question 20 (two readings for RJ). Pins [[Test Data]] 0.2, SPEC-007 0.18, SPEC-005 0.19; builds H-679, H-680. **Previous: 0.19.1 (2026-11-26, H-674, source: RJ 2026-11-26, chat, multiple choice "Approve as built"; wording only, no behaviour change):** SYNC-074 and AC 32 mark the sync notice "Locks removed after a change on another device." and its per-deck lines ("'`<deck name>`' is no longer locked: `<card names>` unlocked." / "'`<deck name>`': `<card names>` unlocked.") as RJ-approved (was SPEC-008 SHARE-091's proposed wording); pin SPEC-008 0.8 (SHARE-097 "Can't lock" notices for the other blocking reasons, H-675; notices keep SYNC-161's top position). **0.19 (2026-11-26, H-671, source: RJ 2026-11-26, chat: "Let's also display the notices at the top of the page instead of the bottom, on all formats (mobile, tablet desktop)" / "All notices, not just the deck ones. All notices will move to the top"; RJ's Undo answer, multiple choice "Yes, keep its locks"):** new **SYNC-161** (every notice in the app opens at the top, centred below the sticky header, at every width; the phone tab-bar and floating-button clearances are withdrawn; the offset is a builder default); SYNC-035 (a deleted locked deck keeps its name locks during the Undo window, nothing syncs inside it, Undo restores it locked, and the window-end pull then push carries the tombstone and the lock removals); AC 87 extended; Open question 18 (SYNC-123 and `state/locks` size, build note gap 7, not decided); pins SPEC-008 0.7, SPEC-005 0.17; builds H-667, H-671 (already built). **0.18.1 (2026-11-26, H-666, RJ's answer in chat, multiple choice):** SYNC-126 (a) lists **six** major actions: saving an imported deck, committing a collection import, **Undo of an import**, **a deck delete once its Undo window ends**, **Add to your decks / Add another copy / Duplicate**, and every lock or unlock; rename and notes keep the debounce (RJ); Open question 16 resolved (only Remove test data and Delete all stay undecided). AC 84 updated (Undo now syncs at once), **AC 87 new** (delete, duplicate). SPEC-008 0.6.1 pin; no other behaviour changed. **0.18.0 (2026-11-26, H-664 and H-666, RJ 2026-11-26, in chat):** (H-664) locks are per card name: SYNC-017 (`state/locks` entries `<deckId>|<cardKey>`, migration of the old per-deck entries, size estimate), SYNC-068 and SYNC-074 rewritten (a pull that leaves a name short unlocks it with one combined notice, no dialog; supersedes H-148's "is now n cards short"), SYNC-070, SYNC-072, SYNC-073, SYNC-075, SYNC-077, SYNC-112 (locks map cap 400 → 6000, a rules change), field mapping, `LocksDoc` and sync-log shapes, ACs 12, 13, 32, 37. (H-666) new **SYNC-126** (a major action = saving an imported deck, committing a collection import, every lock or unlock: immediate pull then push, no debounce, no 60 s skip, one queued follow-up, status reused, cost bounded), SYNC-040, SYNC-043, SYNC-120, SYNC-121, SYNC-122 amended, **ACs 83 to 86**, Open questions 16 and 17. Pins [[Shared Cards and Lock-in]] 0.6; status `draft` → `review`; builds H-665 (locks) and H-667 (sync trigger). Previous: **0.17.2 (2026-11-25, H-249, RJ: "Yes, trim it"; wording only, no behaviour change):** SYNC-103 items 4, 5, 6, 9, 10, 12 and AC 66: the notice names the country only ("United States", not Dallas, Texas or `us-south1`), the recipient as "Google (Firebase), our hosting and database provider" (no product names), and "light or dark theme"; AC 66 checks "United States", "Google (Firebase)", "request logs", "light or dark" and fails on "Dallas", "Texas", "us-south1", "Firestore", "Firebase Authentication", "Firebase Hosting", "or system"; Open question 15 (f) closed; [[Privacy Notice Draft]] 0.4; build H-250. No bump of other specs (pins only). Previous: **0.17.1 (2026-11-25, H-248; wording only, no behaviour change):** the phone boundary is worded one way: phone = **40rem and below**, desktop = **above 40rem** (SYNC-003, SYNC-104 e, SYNC-150, SYNC-158, ACs 71, 81, summary lines), matching `max-width: 40rem` in `web/src/app/app.scss`, so exactly 640 px is a phone. AC 81 now also tests 640 and 641. Same wording fix, with no version bump of their own, in [[My Collection]] COLL-094, [[Your Decks Ownership View]] OWN-094 and [[Changelog]] LOG-010 and AC 2. Previous: **0.17.0 (2026-11-25, H-244; RJ's decisions of 2026-11-25 and his answers to the four brief choices, [[Brief H-245 H-246 H-247]]; decision 22, Open question 15):** SYNC-157 (`light` / `dark` only; nothing stored, `system` or unknown = the OS, unknown removed on read; toggle stores the opposite of the effective theme), SYNC-158 (one header icon toggle replaces the footer switch and menu group), SYNC-151 (item 6 Theme withdrawn, 3 dividers confirmed), SYNC-150 (header toggle plus account control from 40rem; new (g): phone account tab, person icon + "Sign in" signed out, 40 px letter avatar alone signed in), SYNC-104 d and e, SYNC-003, summary and index lines, ACs 54, 68, 69, 71, 72, 77, 79 reworded, ACs 81 and 82 new, Impacts (H-245, H-246, H-247). Behaviour change, so a minor bump. Pins: SPEC-005 0.8, SPEC-007 0.14, [[Changelog]] 0.1.2 (also [[Shared Cards and Lock-in]], [[Test Data]], [[Spec Index]]). Previous: **0.16.1 (2026-11-25, H-220, applies [[Changelog]] SPEC-012 0.1 Impacts; text only, no behaviour of this spec changes):** SYNC-009 (public list gains `/changelog`), SYNC-104 d and e, SYNC-151 item (7) and its offline sentence, SYNC-158 (a), ACs 54, 68, 69, 72 (menu: ..., Theme, Privacy notice, What's new, Sign out, 3 dividers; footer: Privacy notice then What's new). The `/privacy` page and its links are H-180 (not built); the What's new link and page are built (H-202).
Previous: **0.16.0 (2026-11-25, H-212, RJ 2026-11-25 in chat "stick with my allowed characters. set up our own validation" and "Rules check 20 too"):** new SYNC-160 (the rules check the username: string, `size()` 1 to 80, RE2 pattern `^[\p{L}\p{Nd}][\p{L}\p{Mn}\p{Mc}\p{Nd} ._'’-]{0,19}$`, no variation selector, no trailing or doubled space, only when `username` changes, create still denies it; invariant with the client and its two stated differences, NFC and Unicode version skew; verification plan and a no-silent-loosening fallback); SYNC-112 (username part restated), SYNC-153 (allowed set RJ-confirmed; "Backstop, not a duplicate" paragraph replaced), SYNC-156 (a), data contract comment, AC 22 (full allowed and denied lists, legacy case, four proofs), AC 74 (shared verdict list), Impacts item 4, decisions 20 and 21, Open questions 13 (b) and 14 (closed). Behaviour change on the server, so a minor bump; builds H-213. **Status of the facts:** the allowed set and server enforcement are RJ's decision (confirmed); that the rules engine supports `\p{..}` and counts repetitions in code points is **`unverified`** until the SYNC-160 (g) tests and the production check are recorded. The client function, strings and counter do not change. Previous line: 0.15.0 below.
Previous: 0.15.1 (2026-11-25, H-200 and H-181, RJ's H-182 answers, H-208, H-209: privacy notice wording only, applied on top of 0.15.0; SYNC-101 placeholder rule (check 1 scans only the file holding the notice text for the case-sensitive substrings `[RJ` and `[builder`, nothing else; `[set on release` fails only the production deploy and release step), SYNC-103 items 1, 2, 3, 5, 6, 9 (the card-image host line is a manual release step, no automated check), 12, 20, SYNC-104 f, SYNC-007 condition 2, ACs 66, 67, 70, Open question 12; [[Privacy Notice Draft]] 0.3). Previous: **0.15.0 (2026-11-25, H-206, RJ 2026-11-25 "limit usernames to 20 characters and not include emojis"):** SYNC-153 (NFC, 20 code points, allowed set `^[\p{L}\p{Nd}][\p{L}\p{Mn}\p{Mc}\p{Nd} ._'’-]*$` plus no variation selectors, no emoji, new error strings and counter `n / 20`), SYNC-154 counter, SYNC-156 (a), SYNC-112 (username `size()` 1 to 80, worked worst case 20 × U+1D400 = 40 UTF-16 units = 80 UTF-8 bytes, unchanged names not re-checked, character set not checked in rules), data contract comment, ACs 22, 71, 74, 76, Impacts item 4, decision 20, Open questions 13 (b) and 14. Behaviour change, so a minor bump; builds H-207. The `size()` unit keeps its status: UTF-16 units on the emulator (verified 2026-11-25, H-183), production `unverified`. Applied independently of the privacy change (H-200, now 0.15.1).
Previous: 0.14.1 (2026-11-25, H-183: username length backstop fixed. SYNC-112 and SYNC-156: rules `size()` cap 200 -> 2000 (unit `unverified`; safe under UTF-16 units, code points and UTF-8 bytes); SYNC-153 (3): added a client cap of 500 UTF-16 units next to the 24 graphemes (a grapheme has no length bound); data contract comment, AC 22 and AC 74 worst-case emoji name (24 family emoji with skin tones: 264 code points, 456 UTF-16 units, 984 UTF-8 bytes), Impacts H-176 list, Open question 13 (b); user-facing limit unchanged at 24 graphemes; builds H-176). Previous: 0.14 (2026-11-25, H-174, RJ 2026-11-24 header decision and gate H-178, H-179 answers: new section N, SYNC-150…159 (header account control, account menu, Account Information dialog, username rules, one-time prompt, Change username and Save, username stored in `users/{uid}.username`, theme per device under `device-theme` outside the cache, theme controls in the menu and a footer switch, `/import` removed and goes to Home, `?add=1` / `?import=1`); SYNC-003 (new sign-in sentence, placement without Settings), SYNC-006 and SYNC-009 (no Import), SYNC-012, SYNC-091, SYNC-095, SYNC-100, SYNC-103 items 4 and 12, SYNC-104 d, SYNC-112 (optional `username`), SYNC-120, SYNC-141 d, SYNC-142; data contract (`AccountDoc.username`, `StoredSyncLog.username`, `RemoteStore.setUsername`, field mapping); ACs 21, 22, 38, 46, 52, 53, 54, 55, 57, 68, 70 reworded, ACs 71–80 new; decisions 18 (Open questions 10 and 11 closed) and 19; Open question 13; Impacts lists SPEC-003 0.12, SPEC-005 0.7, SPEC-006 0.9, SPEC-007 0.12 and the H-176 code changes; builds H-176). Previous: 0.13 (2026-11-25, H-152, [[Privacy Notice Requirements]]: SYNC-101 rewritten without `BLOCKED` (public `/privacy`, RJ approval gate recorded in [[Privacy Notice Draft]]), new SYNC-103 contents checklist and SYNC-104 route and links (sign-in dialog, account menu, footer; age line), ACs 65–70, decision 10 closed, open question 12 (blanks for RJ), research dependency added; no other requirement changed; builder item listed). Previous: 0.12 (2026-11-24, H-171, RJ decision 17, [[ADR-0007 Firebase Accounts and Firestore]] amendment 2: **account-only**. The `signInEnabled` flag and local-only mode are removed: SYNC-008 and SYNC-052 withdrawn, SYNC-007 is now the production release rule (no deploy of the account-only build to production until H-063, H-152 and the Firestore rules are done), SYNC-001, 002, 009, 031, 032, 048, 080, 086, 097, 101, 125 lose their mode branches. New section M, SYNC-140…146: browser cache (what: session, whole collection / tags / locks, every deck, sync log, device preferences, public catalog; when cleared: sign-out, account deletion, deleted-account sign-outs, a different account's first sign-in; never uploaded; cache first then fresh; scrolling makes no Firestore reads; the browser may drop it). ACs 31, 35, 45, 48 rewritten, 1, 3, 5, 36, 39, 46, 49 de-moded, ACs 59–64 new; decision 17, Open questions 10–11; Impacts lists SPEC-003…008 applied and the H-172 code changes; pins SPEC-003 0.11, SPEC-004 0.6, SPEC-005 0.6, SPEC-006 0.8, SPEC-007 0.11, SPEC-008 0.4.4; builds H-172). Previous: 0.11.2 (2026-11-25, H-160: Impacts for SPEC-003…SPEC-008 marked applied; no requirement changed). Previous: 0.11.1 (2026-11-25, dev-line merge: dependency pins from the nightly run (SPEC-003 0.10, SPEC-004 0.5, SPEC-005 0.5.1, SPEC-006 0.7, SPEC-007 0.10, SPEC-008 0.4.2); Impacts record what H-071 applied and what is left (H-160); no requirement changed). Previous: 0.11 (2026-11-24, H-146, documents the build; RJ 2026-11-24 "all those look good to me": Open questions 1–9 and the confirm title "Finish signing in" confirmed, decision 16; SYNC-006 "disabled" = `aria-disabled="true"` with focus kept for Send link / Send again / Use a different email, and the other-device confirm dialog strings; new SYNC-087 notice kinds (success 6 s polite, info and error stay until OK, only error assertive, missing kind = info, COLL-054 Undo outside it; sync status messages are status text, not notices); SYNC-063 clock warning is an `info` notice, as built; ACs 39, 50, 51, 52 reworded, AC 58 new; Impacts home-copy bullet per H-126; "pending build" markers now "built"; no builder item). Previous: 0.10 (2026-11-24, [[UI Review 2026-11-24]] rows H-103, H-105, H-107, H-109, H-111, H-112, H-117, H-118, H-119, H-121; RJ decision 15: signed-out panel text "Sign in or create an account to start keeping track of your collections and decks", no panel heading; single-provider sign-in form, send-failure string, sent state, return to the start page and "You're signed in." once, "Signed in as {email}", no Sync now during an unfinished deletion, delete dialog sign-in-first state, sign-out dialog "Syncing…" and explanation line; SYNC-003, 005, 006, 009, 084, 086, 090, 095, 096, 100; ACs 1, 26, 27, 38, 43, 46, 47 changed, ACs 49–57 new; build H-104, H-106, H-110, H-115, H-122, H-140…H-145). Earlier: 0.9 (2026-11-24, H-134, RJ decision 14: gated pages keep their page header above the sign-in panel; signed-out panel text "You need a free account to import cards or decks."; SYNC-009, AC 46; build H-135). Full history: [[Accounts and Sync changelog]] (archived). New entries go in the archive note.

Newest first. New changelog entries for the spec go here.

## 0.21.0 (2026-11-27, H-214, H-136, H-137, H-130, H-131, H-128, H-129, H-190, H-211, H-678)
Spec tidy-ups from validation notes; full entry in the spec's `Current:` line. SYNC-160 (c) double-quoted pattern, (g) production still `unverified` (H-683); SYNC-050/113 no `batch`, repairs outside the 1-write budget; SYNC-004/048 sign-in with `sessionExpected` false is a first sign-in (H-130); SYNC-009 gaps; SYNC-096 H-127 choices and step-3 notices (wording proposed, not RJ-confirmed); SYNC-163 start-up failure; ACs 90 to 93; AC 74 `Zoé`. Entries 0.16 to 0.20.1 are only in the spec (convention lapsed, see [[Validation H-174]] follow-up 2).

## 0.15.1 (2026-11-25, H-200, H-181, H-208, H-209; was 0.14.2 before the merge with 0.15.0)
Applied on top of 0.15.0 (patch, wording only). Later fixes folded in: H-208 removed the card-image host blank from
the draft; H-209 narrowed SYNC-101 check 1 to a scan of the file holding the notice text for the case-sensitive
substrings `[RJ` and `[builder` (markdown links and template bindings are not matched), and made the third-party image
host line a manual release step under AC 70 (SYNC-103 item 9, SYNC-007 condition 2), with no automated check.
RJ's H-182 answers applied to the privacy notice (wording only, no other requirement changed). SYNC-103: item 1
controller "Rift Builder, an independent fan project", contact `riftbuilder.support@gmail.com`, no personal name; item 2
date is the placeholder `[set on release: date dev → main ships sign-in]`; item 3 changes announced in the public
changelog (H-201), no in-app notice promised; item 5 replies go to the support inbox (H-063 sets the reply-to; was
"replies are not read", H-181 3); item 6 names Firebase Hosting request logs (H-181 2); item 9 includes them; item 12
"no cookies" unverified until the AC 70 DevTools check (H-181 1); item 20 age 16, no age check. SYNC-104 f age line "For
ages 16 and over." SYNC-101: placeholder rule, two checks: `[RJ:` fails every build (SPEC-010's existing rule, H-180),
`[set on release` fails only the production deploy and the release step, and preview / development builds show it as
written. SYNC-007 condition 2 adds "release-day date filled". ACs 66 (strings, both checks), 67 (age line), 70 (no
cookies recorded; production rule not met while the marker stands); Open question 12 reworded. [[Privacy Notice Draft]]
0.3. Spec Index pin 0.15.1.

## 0.15.0 (2026-11-25, H-206, RJ: "limit usernames to 20 characters and not include emojis")
SYNC-153: NFC, at most 20 code points, allowed set `^[\p{L}\p{Nd}][\p{L}\p{Mn}\p{Mc}\p{Nd} ._'’-]*$` with no
variation selectors and no emoji, two new error strings, counter `n / 20`; SYNC-154 counter; SYNC-156 (a); SYNC-112
username `size()` 1 to 80 (worst case 20 × U+1D400 = 40 UTF-16 units = 80 UTF-8 bytes; unchanged names not re-checked;
character set not checked in rules); data contract comment; ACs 22, 71, 74, 76; Impacts item 4; decision 20; Open
questions 13 (b) and 14 (allowed set awaits RJ). Minor bump (behaviour change); build H-207. The `size()` unit keeps its
status: UTF-16 units on the emulator (verified 2026-11-25, H-183), production `unverified`.

## 0.14.1 (2026-11-25, H-183)
Username length mismatch from [[Validation H-174]] follow-up 1: SYNC-153 allowed 24 graphemes (a worst-case name of 24
family emoji with skin tones is 264 code points, 456 UTF-16 units, 984 UTF-8 bytes) but the SYNC-112 rules backstop was
200. The rules cap is now `size()` 2000 (SYNC-112, SYNC-156, data contract); the unit `string.size()` counts is still
`unverified`, and 2000 is safe under UTF-16 units, code points and UTF-8 bytes. SYNC-153 (3) also caps a name at 500
UTF-16 units on the client (a grapheme has no length bound of its own), same error text. User-facing limit unchanged
(24 graphemes). AC 22 (2001 denied, worst-case name allowed), AC 74 (worst-case name accepted, 25 emoji and the
combining-mark name refused), Impacts H-176 list and Open question 13 (b) aligned. Spec Index pin 0.14.1.

## 0.13 (2026-11-25, H-152)
SYNC-101 rewritten from [[Privacy Notice Requirements]] (H-069): `BLOCKED: needs research` removed; public `/privacy`;
RJ approval before production (SYNC-007 condition 2) recorded in [[Privacy Notice Draft]]. New SYNC-103 (24-item
contents checklist, launch = email link only, Auth emails from `noreply@riftbound-deckbuilder.firebaseapp.com`,
contact = dedicated support inbox), SYNC-104 (route, sign-in dialog / account menu / footer links, age line, no
new data). ACs 65–70. Decision 10 closed; Open question 12 (RJ approval and blanks); note on decision 10 vs Open
question 10 kept. Account menu order after Brief H-175: Account Information, Theme, Privacy notice, Sign out.

## Impacts history (moved here from SPEC-010 "Impacts on other specs" in v0.12, H-177; all applied; the per-mode wording is superseded by v0.12)
- **v0.7 impacts, applied by H-071 (2026-11-24):** IMP-053 (0.9.1), COLL-070 (0.9), DECK-090 (0.7) and SHARE-060
  (0.4.1) read "browser by default; synced to the account when signed in"; SPEC-008's Out of scope line superseded;
  DECK-074 monotonic `updatedAt` (0.7); SPEC-007 0.9 `TagId` `t_` + 6 base-62 and `StoredTags` schemaVersion 3
  (COLL-071), COLL-074 "while signed in clears this device and signs out"; ADR-0007 "Planned layout" pointer.
- **v0.8 impacts (account required to import, RJ decision 13), applied by H-160 (2026-11-25):** wording was
  "local-only mode: browser only; account-required mode: a browser cache of the signed-in account, cleared on
  sign-out". SPEC-003: Import page and Owned Cards Import gated (IMP-053, new IMP-076; Undo snapshot cleared on
  sign-out and first sign-in). SPEC-006: deck import gated, DECK-090 as IMP-053, "Add to your decks" not offered
  while the gate is closed (new DECK-097, decision 13 h). SPEC-007: Collection page gated (new COLL-092), COLL-070
  as IMP-053, COLL-074 "not offered in account-required mode". SPEC-008: SHARE-060 as IMP-053. SPEC-004: Tournaments
  public, deck controls hidden while the gate is closed (CAT-077, new CAT-078). SPEC-005: Decks gated (new OWN-066).
  H-075: SYNC-052 / AC 31 changed (action hidden in account-required mode). H-077: no Combine, write rule SYNC-050.
  Home copy (H-126): hero note by flag, "Free" / "Free account". Current State constraints line "by mode".
- Other notes from that list still live in SPEC-010 (Firestore Data Shape reads, V-011 adapter path).

- 0.12 (2026-11-24, H-171, RJ decision 17, [[ADR-0007 Firebase Accounts and Firestore]] amendment 2, account-only;
  build H-172): **removed** the `signInEnabled` flag and local-only mode. SYNC-008 ("Two modes") and SYNC-052
  ("Delete all local data by mode") withdrawn, IDs retired. SYNC-007 rewritten from "Sign-in is gated by a build
  flag" to the **production release rule**: the account-only build is not deployed to production until H-063 (Auth
  providers), H-152 (privacy notice) and the Firestore rules (SYNC-117) are done; production keeps its current
  build and only preview channels run the new one; the preview deploy path (H-078) stays, minus the flag.
  SYNC-001 ("Accounts by mode") now "Account-only"; SYNC-002, SYNC-009 (gate always on), SYNC-031 / 032 (no
  "stamp but never push" branch), SYNC-048 ("legacy local data" → "stale local data"), SYNC-080, SYNC-086,
  SYNC-097, SYNC-101 (the notice also says what the browser keeps), SYNC-125 lose their mode wording. New
  section M **Browser cache**, SYNC-140 (cache never the record of truth, pending changes the only exception),
  SYNC-141 (what: session; the whole collection, tags, locks and every deck, justified by the existing full
  read, 2-3 reads per reopen, ≈ 95 KB typical / 640 KB heavy; sync log; device preferences; public catalog and
  images not cleared), SYNC-142 (cleared exactly on sign-out, account deletion, deleted / half-deleted account
  sign-outs, a different account's first sign-in; not on reload, offline, lost session), SYNC-143 (never
  uploaded), SYNC-144 (cache first, then fresh), SYNC-145 (scrolling and browsing make no Firestore reads;
  smooth scrolling per COLL-093 / OWN-084 / CAT-079), SYNC-146 (the browser may drop it; pending changes then
  lost, SYNC-098 residual risk). Definitions: Browser cache, Stale local data (replaces Legacy local data),
  Local stores. Design decision 1 rewritten. ACs 31 (now "No delete-all-local action"), 35 (no flag, preview
  deploy path), 45 (now "No import without an account"), 48 (first account-only build on a browser with old
  data) rewritten; ACs 1, 3, 5, 36, 39, 46, 49 de-moded; ACs 59–64 new (cache contents, cache clears, never
  uploaded, scrolling reads nothing, no local-only code left, production release rule). Decision 17 added;
  decisions 10 and 13 (c) marked superseded in part; Open questions 10 (how to hold production back) and 11
  (how much to cache) for RJ. Impacts: SPEC-003…008 applied (IMP-053/076, CAT-077/078/079, OWN-066/084/093,
  DECK-087/090/097, COLL-070/074 withdrawn/092/093, SHARE-060) plus the 7-point H-172 change list. Pins SPEC-003
  0.11, SPEC-004 0.6, SPEC-005 0.6, SPEC-006 0.8, SPEC-007 0.11, SPEC-008 0.4.4.
- 0.11.2 (2026-11-25, H-160): metadata and Impacts only, no requirement changed. The v0.8 Impacts for SPEC-003
  (0.10.1), SPEC-004 (0.5.1), SPEC-005 (0.5.2), SPEC-006 (0.7.1), SPEC-007 (0.10.1) and SPEC-008 (0.4.3) are marked
  applied. Dependency pins updated to those versions.
- 0.11.1 (2026-11-25, merge of the nightly `/board` line into the v0.11 line): metadata only. Dependency pins
  SPEC-003 0.10, SPEC-004 0.5, SPEC-005 0.5.1, SPEC-006 0.7, SPEC-007 0.10, SPEC-008 0.4.2 (SPEC-009 withdrawn).
  Impacts: the v0.7 items H-071 applied are marked applied; the v0.8 per-mode wording, COLL-074 by mode and the
  gate notes are left for H-160. The nightly line had numbered this pin update 0.6.1 (from 0.6); 0.6.1 never
  existed on the v0.7…v0.11 line. No SYNC requirement changed.

- 0.11 (2026-11-24, H-146, from [[Validation H-140 H-125 H-108]], [[Validation H-113 H-116 H-123 H-126]] and
  [[Validation H-145]]; documents the build, no behaviour change): **SYNC-006:** "disabled" for Send link, Send
  again and Use a different email means Material `disabledInteractive`: `aria-disabled="true"`, a press does
  nothing, focus stays on the button (not the native `disabled` attribute); Send link is also disabled with no '@'
  in the field and offline, as built. The other-device confirm is a dialog titled "Finish signing in" with the
  text "Confirm your email address to finish signing in.", an "Email address" field, and **Cancel** / **Finish
  sign-in**; Finish stays disabled until the trimmed value has an '@'; Enter submits; Cancel, Escape and the
  backdrop count as no address. The emulator's continue-URL behaviour (checked in H-145) replaces the
  `unverified` note; production stays `unverified`. **New SYNC-087 notice kinds** (as built in H-116): `success`
  closes after 6 s, polite ("Your account and its data were deleted.", "Your account wasn't deleted.", "You're
  signed in."); `info` stays until OK, polite; `error` stays until OK, assertive (the only assertive kind); a
  missing kind = `info`; the deleteIncomplete Try again notice is assertive; COLL-054 Undo (at least 8 s) stays
  outside the 6 s rule; the sync status messages of SYNC-033, SYNC-047, SYNC-083, SYNC-084 and SYNC-118 are
  account-menu status text, not notices, with no kind ([[Validation H-146]] F1). **SYNC-063:** the clock warning is
  an `info` notice, as built (was "the account menu shows"). **ACs:** 39 (confirm dialog strings, Finish disabled, Enter, Cancel), 50 and 51
  (`aria-disabled`, focus kept, no second request), 52 (the URL is `/import?type=deck` when the sign-in completes
  and "You're signed in." shows; the Import page may drop `?type=` afterwards) reworded; AC 58 new (notice
  kinds). **Impacts:** the Home page copy bullet now records the built rule (local-only "Free", account-required
  "Free account", by `signInEnabled`, RJ 2026-11-24, H-126). **RJ 2026-11-24** ("all those look good to me"):
  Open questions 1–9 and the confirm title confirmed, new decision 16; every "RJ to confirm" marker removed; H-083
  closed. All v0.10 "pending build" markers now read "built" (H-104, H-106, H-122, H-140…H-145). Builder items:
  none (the wording matches the build).

- 0.10 (2026-11-24, [[UI Review 2026-11-24]] spec rows H-103, H-105, H-107, H-109, H-111, H-112, H-117, H-118,
  H-119, H-121; RJ decision 15): **SYNC-006:** email link as the only provider shows the email form straight
  away (no provider button; with two providers the reveal moves focus to the field); Send link reads
  "Sending…"; own send-failure text "Couldn't send the link. Check the address and your connection, then try
  again." (SYNC-005 no longer used for it); sent state "We sent a sign-in link to {address}. Open it on this
  device to finish signing in." / "Didn't get it? Check your spam folder." with Send again (no cooldown) and Use
  a different email; the link returns to the start page (path + query) and "You're signed in." shows once.
  **SYNC-003 / SYNC-100:** "Signed in as {email}" as the account menu's first line, read from Auth, never
  stored. **SYNC-096 / SYNC-084:** during an unfinished deletion no Sync now, no pending count, menu action "Try
  deleting again". **SYNC-095:** sign-in-first state of the delete dialog (reuses the step 1 text; Sign out opens
  the Sign out dialog). **SYNC-090:** Sync now reads "Syncing…" while it runs, Cancel stays enabled, the plain
  explanation stays under the warning. **SYNC-009 / SYNC-086 (RJ decision 15):** signed-out panel line "Sign in
  or create an account to start keeping track of your collections and decks" (was "You need a free account to
  import cards or decks."); lost-session line "You've been signed out. Sign in again to continue." (was "…to see
  them."); no panel headings in any state. Data contract: `AuthService.currentEmail()`, `canReauthenticate()`,
  `sendEmailLink(email, returnTo?)`. ACs 1, 26, 27, 38, 43, 46, 47 changed; ACs 49–57 new. Decision 15 added,
  decision 14 (b) superseded. Open questions 3–9 (RJ to confirm). Build: H-104, H-106, H-110, H-115, H-122
  extended; H-140…H-145 new.

- 0.9 (2026-11-24, H-134, RJ decision 14): SYNC-009: a gated page keeps its page header (title and
  description); only the content below it is replaced by the sign-in panel. Signed-out panel text is exactly
  "You need a free account to import cards or decks." (was "...cards and decks. Tournaments are open to
  everyone."); text pending build H-135, header as built. AC 46 checks both. Summary key rules line and the
  Decisions section (new decision 14) follow. Requirement and AC counts unchanged.

- 0.8 (2026-11-24, H-080: account required to import, RJ decision 13; ADR-0007 amendment `proposed`):
  **Modes:** new SYNC-008: `signInEnabled: false` = local-only mode, unchanged; `true` = account-required mode.
  SYNC-001 rewritten by mode. **Gates:** new SYNC-009: Decks, deck detail, Collection, Import and "Add to your
  decks" show a sign-in panel when signed out; Home, Tournaments, `/styleguide` and the privacy notice are public;
  the gate is read from the sync log (open offline and during a lost session); "Getting…" state during the first
  sync. **First sign-in:** SYNC-048 clears every local store and the sync log, then full read, then download;
  cases (b) upload and (d) Combine removed; (f) clears; an interrupted flow starts over; `uploadingUid` no longer
  written. SYNC-049 becomes MUST NOT (no Combine). SYNC-050: at most 1 write (account create, or one account
  `update()` for a new build), no `state` / `decks` writes, no `batch` (H-077). SYNC-064: Combine union removed.
  **Sign-out:** SYNC-090 one choice (Sign out / Cancel) with the unsynced-changes step (Sync now, Sign out
  anyway); SYNC-091 sign-out clears the device. SYNC-004 and the linked-uid / session-expected definitions
  follow. SYNC-052: Delete all local data not offered in account-required mode. **Deletion:** SYNC-096 account
  menu Try again after reload, `deletingRemovedAny` rules (H-127), sign-out clears `deletingUid`; SYNC-097
  `deleted` and half-deleted branches clear the device (new half-deleted message); SYNC-098 residual risks
  rewritten. **Build id and deploy:** SYNC-012 `appVersion` = `web-<prod|preview>-<short commit>` (or UTC build
  time), ≤ 40 characters; SYNC-007 preview deploy path as outcomes (H-078); SYNC-118 note. **Other:** SYNC-003
  dialog text and legacy-data warning; SYNC-031/032/033 by mode and clearing is not deletion; SYNC-041, 074, 075
  drop Combine; SYNC-080 offline cache in account-required mode; SYNC-086 gate stays open, different uid clears;
  SYNC-101 notice facts; SYNC-113, SYNC-120 first-sign-in cost; SYNC-125. **ACs:** 1, 2, 3, 4, 5, 13, 20, 21,
  25, 26, 27, 28, 31, 35, 36, 40, 42, 43 rewritten; new 45–48 (local-only unchanged, gates, gate at start-up
  and offline, switching production). Decisions 5, 6 and part of 11 superseded by new decision 13. Impacts list
  for SPEC-003/004/005/006/007/008, H-071, H-075, H-077, Home copy, Current State, Firestore Data Shape.
  **Round 2 (same version, [[Validation H-080]] and RJ's follow-ups, decision 13 e–h):** (e) ADR-0007 amendment
  accepted. (f) SYNC-009 gate also needs the session not lost; SYNC-086 closes the gate during a lost session
  (data kept until sign-in; same uid resumes, different uid clears); SYNC-031 note; ACs 27, 47. (g) SYNC-003
  legacy-data warning dropped (clearing stays, silent); ACs 3, 48. (h) SYNC-009: while the gate is not open,
  Tournaments shows no Add to your decks / In your decks / Add another copy and the CAT-074 check reads no local
  store (replaces "opens the sign-in dialog"); SYNC-002 wording; AC 46; SPEC-004 and SPEC-006 impact lines.
  Validator failure 1: SYNC-081 and SYNC-090 say sign-out is disabled offline (as built), including Sign out
  anyway and Sync now in the dialog; AC 20. SYNC-012: short commit id is exactly 7 characters. Open questions:
  two unconfirmed defaults (sign out during an unfinished deletion; no offline sign-out).
  **Round 3 (same version, [[Validation H-080]] round 2):** decision 13 (b) and ADR-0007 amendment bullet (b)
  keep RJ's text and mark its "Add to your decks shows a sign-in prompt" part as replaced by (h). New sync-log
  field `sessionLostUid` (pending build, H-081): set when SYNC-086 detects a lost session; cleared by a
  successful sign-in, a restore of the linked uid that passes the account check, and every log clear. SYNC-009:
  the gate is closed while it equals the linked uid, so a reload never shows the cards; the undetected-loss
  window is stated (cards shown until the check finishes, edits allowed and kept pending). SYNC-030, SYNC-031
  ("no user change after the loss is detected"), SYNC-086, Data contract, ACs 27 and 47.

- 0.7 (2026-11-23, H-074: the spec documents the H-062 build, [[Validation H-062]] rounds 1–3; RJ decision 12):
  **Data contract:** `RemoteStore.getAccount`, `pull(..., { withAccount })`, `push()` returns a per-document
  `PushOutcome`; `PushChanges` with `account { create, createdAt, updatedAt, lastClientVersion }`, `replace` and
  `updatedAt` per state document, `purgeTags`/`purgeAssignments`, `batch`; `AuthService.restore`, `signIn(id,
  email?)`, `sendEmailLink`, `isEmailLinkReturn`, `needsRecentSignIn`, `reauthenticate` → `'ok' | 'cancelled' |
  'needs-sign-in'`; `RemoteErrorCode` incl. `'unconfirmed'`; `StoredSyncLog` fields `cloudDocs`,
  `pending.collectionReplace`, `locks[id].h`, `deckTombstones[id].createdAt` / `.wasPending`, `deckCreated`,
  `lastBuild`, `uploadingUid`, `deletingUid`; `SyncStatus` carries `pendingCount`. SYNC-030 lists the new log
  fields. **SYNC-002:** three load triggers (starting a sign-in, an expected session, an email sign-in link in
  the URL); opening the dialog loads nothing (AC 1 updated). **SYNC-006:** email-link flow as built; a link opened
  on another device asks "Confirm your email address to finish signing in." **SYNC-003:** interim placement:
  Delete account and data in the account menu until Settings exists. **SYNC-007:** preview vs production builds;
  `firebase.json` predeploy rebuilds production, so no deploy path ships the preview build (gap; AC 35 updated).
  **SYNC-012 / SYNC-118:** "build changed" is device-local (`lastBuild`); the account is updated at most once per
  build change and only if `lastClientVersion` differs; `appVersion` is a fixed string today. **SYNC-048 /
  SYNC-050 / SYNC-113:** first-sign-in writes in batches of at most 10, account creation first; this device's own
  partial upload (`uploadingUid`) resumes as case (b). **SYNC-053:** create detection via `cloudDocs`.
  **SYNC-080:** an `'unconfirmed'` write (20 s) stays pending and is checked by a pull about 60 s later.
  **SYNC-084:** singular "1 change not synced yet". **SYNC-096:** email-link re-auth = sign in again (exact
  message); Google popup cancel "Your account wasn't deleted."; Try again; `deletingUid` stops all sync until the
  deletion completes; **RJ decision 12:** Cancel deletion only when the deletion removed nothing, then only Try
  again (or Remove from this device); pending build H-127 (`deletingRemovedAny`, `deleteAll` `removedAny`).
  **SYNC-097:** Auth emulator codes recorded (`auth/user-token-expired`, `auth/invalid-refresh-token`), mapping
  listed, production still `unverified`; the half-deleted sign-out clears `uploadingUid` (H-075). **SYNC-111 /
  SYNC-112:** owner-only `list`, id checks on every operation, account `createdAt` immutable, `duplicatedFrom` ≤ 36.
  **SYNC-114:** Java 21 for `npm run test:rules` (Android Studio JBR via `JAVA_HOME`). New ACs 39–44 (email-link
  return, resumed upload, unconfirmed write, device-local build, unfinished deletion and Cancel deletion, Auth
  codes); ACs 1, 3, 22, 29, 35 updated. Still 89 requirements (81 MUST, 3 SHOULD, 5 MUST NOT); 44 ACs.

- 0.6 (2026-11-23, RJ: "i did email. update the specs to work in google later but stick with email for now"):
  SYNC-006 and RJ decision 1: email link is the only launch provider; Google stays specified but off; enabled
  providers come from build config `authProviders` (default `['email-link']`), so adding `'google'` needs only
  the config change plus enabling it in the console. SYNC-003 points to it. SYNC-096 step 1: with email link,
  re-authentication means signing in again with a fresh link ("To delete your account, sign out, sign in again,
  then choose Delete account and data within 5 minutes."), nothing deleted; the Google popup applies only when
  Google is enabled. `AuthService.providers()` / `reauthenticate()` comments updated (`'needs-sign-in'`). AC 1
  shows exactly the enabled providers (default: only "Sign in with an email link"); AC 38 adds the stale
  email-link case. Still 89 requirements (81 MUST, 3 SHOULD, 5 MUST NOT); 38 ACs.

- 0.5 (2026-11-23, RJ's answers to the 11 open questions): "Open questions for RJ" replaced by **Decisions
  (RJ, 2026-11-23)**, quoting each answer. SYNC-006: providers Google and email link ("Continue with Google",
  "Sign in with an email link"). SYNC-071/072/074/049/090 cite RJ decisions 4/3/2/5/6 (defaults confirmed). New
  **SYNC-077**: every deck status (ownership group, lock badge incl. "cards short", fill and labels, shared
  indicator, Lock in reason) is identical on every signed-in device once synced; statuses are computed only from
  synced data plus the catalog, never stored; view state, saved views, printing-code memory, import Undo snapshot
  and sync log never affect them (so none needs syncing); listed per-device exceptions are always visible
  (pending, rejected, unreadable, newer schema, invalid item, different `catalogVersion`). SYNC-095/096: no
  keep-a-copy option; deleting the account always clears this device; type `delete` kept. SYNC-097 half-deleted
  branch: sign out, write nothing, keep local data as signed-out data, clear linked uid; Upload path removed (also
  from SYNC-048 f); SYNC-004 and SYNC-098 residual risks updated. SYNC-034/083 cite decision 9 (accepted for now,
  may be revisited). SYNC-101 cites H-069 and decision 10. ACs 1, 28, 36 updated; new ACs 37 (same status on two
  devices) and 38 (delete without keep-a-copy). 89 requirements (81 MUST, 3 SHOULD, 5 MUST NOT); 38 ACs; no open
  questions for RJ.

- 0.4 (2026-11-23, H-061 validator round 3, [[Validation H-061]]):
  **(1)** SYNC-041: tag assignment lists the merge rewrites (ids moved by SYNC-065, ids removed by SYNC-066,
  SYNC-064 Combine unions) are stamped `max(now, pulled t + 1)` and pending, like the SYNC-065/071 tombstones, so
  other devices receive them; AC 5 and AC 14 now check the other device's lists after its next pull.
  **(2)** SYNC-053: a denied create or a not-found `update()` repeats the account check once; account document
  missing → SYNC-097, present → SYNC-118 (rejected, not retried), so no retry loop; defines when a write is a
  create (no `knownDecks` entry and never written by this device; for `state`, not returned by the last full
  read and never written). AC 29 now has an existing-deck (update) case and a new-deck (create) case.
  Non-blocking: SYNC-097 lists the denied-create signal; SYNC-098 adds the Upload-vs-deletion-retry race to the
  residual risks; SYNC-030 lists `h` hashes, `recordUpdatedAt`, `knownDecks` and `rejected`. Still 88
  requirements (80 MUST, 3 SHOULD, 5 MUST NOT); 36 ACs; 11 open questions.

- 0.3 (2026-11-23, H-061 validator round 2, [[Validation H-061]]):
  **(1)** SYNC-041: saves made by the sync engine (merge, SYNC-044 deletions) are exempt from SYNC-031
  stamping, keep the pulled `t` / `updatedAt` / `deletedAt`, are not pending (except SYNC-042 local winners and
  the tombstones SYNC-065/071 create), and update `recordUpdatedAt`, item hashes and `knownDecks` in the same
  save; SYNC-031 now applies to user saves only; new AC 34 (nothing pending after a pull, reload pushes
  nothing). **(2)** SYNC-113 counts ≤ 1 billed read per created document and marks `existsAfter()` same-batch
  billing, repeated-lookup billing and the per-request lookup limit `unverified`; SYNC-120 and AC 3 now count
  them (first sign-in ≤ 3 + 3 + N reads, ≤ 16 for 10 decks; new deck ≤ 1 extra read); Impacts note the
  Firestore Data Shape read estimates (3 per reopen) are stale. **(3)** AC 33 rewritten (199 live + 201
  tombstones, create a tag, oldest tombstone dropped, map stays 400). **(4)** AC 28: each scenario has its own
  When. Non-blocking: SYNC-053 sends `update()` not-found and denied creates to the account check, not SYNC-118;
  SYNC-032 reconcile stamps only items whose per-item value hash changed (`h` in the sync log); SYNC-048 edge
  cases (e) account document with no data (no `set()` over it) and (f) leftovers without an account document
  (never imported, half-deleted branch, Upload deletes them first; SYNC-097 matches); SYNC-007 notes preview URLs
  are public (obscurity, not access control); new ACs 35 (build flag) and 36 (edge cases). Still 88
  requirements (80 MUST, 3 SHOULD, 5 MUST NOT); 36 ACs; 11 open questions.

- 0.2 (2026-11-23, H-061 validator fixes, [[Validation H-061]]):
  **(1)** SYNC-031: deck `updatedAt = max(now, previous + 1 ms)` on save and `deletedAt = max(now, updatedAt +
  1 ms)` on delete; Impacts list SPEC-006 DECK-074; new AC 24 (lagging clock). **(2)** AC 6 second scenario
  rewritten so the sequence is possible and converges (cloud briefly holds the older value). **(3)** SYNC-004 /
  048 / 049: the linked uid and `lastFullSyncAt` are written only when the first sync completes; Cancel writes
  neither; new AC 25. **(4)** New `sessionExpected` flag (cleared by every sign-out, Cancel, deletion) decides
  whether `firebase` loads at start-up (SYNC-002/004/091); SYNC-086 applies only while a session is expected;
  new ACs 26, 27. **(5)** Account document is the "account exists" marker (design decision 8): created only by
  the first-sign-in flow, deleted first (SYNC-096); new SYNC-053 (account check before any write, not-found on
  `update()` triggers it); SYNC-097 names the signals and `AuthService.checkAccount()` results (provider error
  mapping `unverified`, confirm in H-062), half-deleted case pauses sync; SYNC-113 allows `existsAfter()` on
  creates only; SYNC-098 states the residual risk; new AC 28. **(6)** SYNC-112: `importRemovedLines` has no cap
  (SPEC-006 sets none; 1 MiB bounds it); `format` / `sourceFormat` checked against SPEC-002 `FormatId` /
  SPEC-006 `DeckSourceFormat`; `catalogVersion` and `lastClientVersion` caps sourced as design caps (CARD-068
  example); new SYNC-118 (rejected writes stay pending, reported, not retried until changed); new AC 29.
  Non-blocking: design decision 7 + SYNC-119 (map caps, early tombstone drop; AC 33); SYNC-032 reconcile on load;
  SYNC-043 pre-push window limitation; SYNC-040/120 read counts (3 at start-up, 2 later); `AuthService`
  `reauthenticate()`; mapping rows for `schemaVersion`/`updatedAt`, tombstone fields; SYNC-018 `set()` without
  merge; Summary ranges; AC 16 and AC 18 wording; new ACs 30–32 (SYNC-047, 052, 073); new SYNC-007 build flag
  `signInEnabled` gates sign-in until the privacy notice is approved. Open question 11 added (half-deleted
  account). 88 requirements (80 MUST, 3 SHOULD, 5 MUST NOT), 33 ACs, 11 open questions.

- 0.1 (2026-11-23, H-061): first draft from [[ADR-0007 Firebase Accounts and Firestore]] and
  [[Firestore Data Shape]]. Optional sign-in (signed out loads no Firebase); layout `users/{uid}`,
  `state/collection` (`cards` map `cardKey` → `{q, t, p}`, `FieldPath` per card, `q: 0` tombstone),
  `state/tags` (map by 8-character `TagId`, assignments `{a, t}`), `state/locks` (`{lockedAt | null,
  updatedAt}`), `decks/{deckId}` (UserDeck + `deletedAt` tombstone); `schemaVersion` / `updatedAt` /
  `syncedAt` on every document. Device-local sync log for stamps, tombstones (30 days), pending items and
  cursors, so SPEC-003/006/007/008 record shapes stay as they are (except short tag ids, `StoredTags` v3).
  Pull / merge / push flows, first sign-in Combine dialog, latest change wins per item with monotonic stamps
  and cloud-wins ties, locks across devices (deletion drops the lock, edited-while-locked stays locked, short
  after merge stays locked and flagged), offline and status, sign-out keep or remove, delete account and data,
  privacy (privacy-notice legal content blocked on research), owner-only rules with field validation and
  emulator tests, index exemptions, free-tier cost limits, adapters behind interfaces. 84 requirements
  (SYNC-001…131: 76 MUST, 3 SHOULD, 5 MUST NOT), 23 ACs, 10 open questions for RJ.

### Original wording 2026-12-10 (Depends-on pins, version trail of each pin)

**Depends on:** [[Collection Import]] v0.23.1 (pin-only, H-1118: AC 33 text only; 0.23: pin-only, H-947: IMP-064 / IMP-055 prefixed printing codes, not cited here; 0.22: pin-only, H-1105: IMP-060 now says the places that SYNC-159 lists open the Add menu, not the dialog, so SYNC-159 (c)'s "opens the import dialog" reads "opens the Add menu" until this spec's next edit, My Collection COLL-132; 0.21.6: pin-only, H-1012: Depends-on pin only; 0.21.5: H-988; 0.21.4: H-987; 0.21.3: H-986; 0.21.2: H-964: source labels only; 0.21.1: H-962; 0.21: H-958: the import commit may now also write filled decks and the folders record in the same action, IMP-081, SPEC-015 COPY-067 and COPY-105; no SYNC requirement was changed or re-read in detail for it (spec-writer note: Replace's IMP-050b step already writes collection, placements and unlocks as one change, so the one-write pattern exists); whether the fill is a SYNC-126 major action is SPEC-010's to say, *default, proposed*: yes, with the commit it belongs to; 0.20.1: pin-only, H-944; 0.20: H-898; 0.19.4: H-845; was v0.15, H-197; v0.14.1 pin: H-501), [[Tournament Deck Catalog]] v0.8 (pin-only, H-845; was v0.7), [[Your Decks Ownership View]]
v0.38.3 (pin-only, H-1113: OWN-164 and AC 93, chip by record type, not cited here; 0.38.2: H-1069: AC 68 text only, not cited here; 0.38.1: pin-only, H-1403: OWN-164 ribbon place, not cited here; 0.38: pin-only, H-1400: OWN-164, the Deck detail ribbon, not cited here; v0.37: pin-only, H-1300: OWN-163 phone sheet height, not cited here; v0.36.3: pin-only, H-1015: 0.36 to 0.36.3 read against this spec, none of the SYNC ids or the OWN ids cited here changed: 0.36 adds OWN-014a Card facts and rewords OWN-014, OWN-060, OWN-112 (g) and AC 10, 0.36.1 merges 0.35.2 (ACs 59 and 62 text) and 0.36, 0.36.2 records "Show cards" / "Hide cards" in OWN-117, 0.36.3 adds OWN-162 (h), the click before a fade's view change; this spec cites OWN-005, 006, 008, 023, 026, 039, 062, 066, 071, 084, 093, 094, 153 and 154 only; 0.35.1: H-845; was v0.10.2), [[Deck Import]] v0.29 (pin-only, H-1300: DECK-103 tall sheet; v0.28.2: PR #183 merge of dev: H-1200's `×N` badge place; was v0.28.1) (pin-only, H-484: DECK-107 (f) text; 0.28: H-979 in the combined PR; v0.27: H-845; was v0.16.1, H-600; v0.16 pin: H-197; v0.15 pin: H-483; v0.14.1 pin: H-454; v0.13 pin: H-479; v0.12 pin: H-342), [[My Collection]] v0.33 (pin-only, H-1137: COLL-118 Select mode Move / Remove reach, not cited here; 0.32.1: H-1121; 0.32: H-1113: COLL-135 (k), chip by record type; 0.31.1: H-1403: COLL-135 ribbon place; 0.31: pin-only, H-1400, H-1402: COLL-135 variant ribbon and COLL-115 no deck band on Collection tiles, neither cited here; 0.30: pin-only, H-1105: COLL-131 to COLL-134, the Add menu; nothing cited here changed; 0.29: pin-only, H-1300: COLL-094 (k), COLL-114; 0.28.3: PR #183 merge of dev: H-1200's `×N` badge place; was v0.28.2) (pin-only, H-1036: tag-dialog placement and texts; 0.28.1, H-1028, is text only: COLL-126…130 the Collection tag editor writes `StoredTags` through the existing `TagStore` and sync (SYNC-013, SYNC-015, unchanged); 0.27: H-1021: COLL-044 tag filter, no change here; 0.26.3, H-1003: COLL-111 b group list only; 0.26.2 pin-only, H-1005; 0.26.1: H-992, H-996: COLL-108 (a), COLL-004 text; 0.26: H-979 in the combined PR; v0.24.1: H-845; was v0.15, H-197; v0.14.1 pin-only), [[Shared Cards and Lock-in]] v0.4.6 (**disagrees: SPEC-008 is superseded since 2026-11-28 by [[Physical Copies and Folders]] SPEC-015 v0.3, whose per-deck locks and `state/folders` this spec already follows (v0.22); the 0.4.6 pin is history, kept as is, H-845**; pins pin-only, H-252; SPEC-005 v0.10 and SPEC-006 v0.11.1 pins pin-only, H-320; SPEC-005 v0.10.1 and SPEC-008 v0.4.6 pins pin-only, H-256; SPEC-005 v0.10.2 pin-only, H-330), [[Trades]] v0.1.13 (pin-only, H-917: TRADE-011, -012, -018 picker and line wording only, none cited here; 0.1.12: pin-only, H-935: only the Impacts list; v0.1.9: pin-only, H-896: only Open question 13; v0.1.8: H-890; v0.1.6 pin-only, H-866: 0.1.6 changes only the pickers' filters in TRADE-011 and TRADE-012, not cited here; v0.1.5 for v0.28, H-886, H-887: section H and the accept writes) (SPEC-009 [[Runes Assumed Owned]]
is withdrawn since 2026-11-24: runes are cards, so nothing here treats them differently). **Consumers:** H-062 (built v0.7), H-081 (sign-in gate, built as "account-required mode"), H-127 (Cancel deletion), H-077
(first-sign-in writes), H-078 (build id and preview deploy), v0.10 UI items H-104, H-106, H-110, H-115, H-122 and
H-140…H-145, H-172 (builds v0.12: removes local-only mode, adds the browser cache rules), H-173 (scrolling brief), H-176 (builds v0.14: header, username, theme, FABs, no `/import`), [[ADR-0007 Firebase Accounts and Firestore]].

(second pass)

**Depends on:** [[Collection Import]] v0.23.1, [[Tournament Deck Catalog]] v0.8, [[Your Decks Ownership View]]
v0.38.3 (pin-only, H-1113: OWN-164 and AC 93, chip by record type, not cited here; 0.38.2: H-1069: AC 68 text only, not cited here; 0.38.1: pin-only, H-1403: OWN-164 ribbon place, not cited here; 0.38: pin-only, H-1400: OWN-164, the Deck detail ribbon, not cited here; v0.37: pin-only, H-1300: OWN-163 phone sheet height, not cited here; v0.36.3: pin-only, H-1015: 0.36 to 0.36.3 read against this spec, none of the SYNC ids or the OWN ids cited here changed: 0.36 adds OWN-014a Card facts and rewords OWN-014, OWN-060, OWN-112 (g) and AC 10, 0.36.1 merges 0.35.2 (ACs 59 and 62 text) and 0.36, 0.36.2 records "Show cards" / "Hide cards" in OWN-117, 0.36.3 adds OWN-162 (h), the click before a fade's view change; this spec cites OWN-005, 006, 008, 023, 026, 039, 062, 066, 071, 084, 093, 094, 153 and 154 only; 0.35.1: H-845; was v0.10.2), [[Deck Import]] v0.29 (pin-only, H-484: DECK-107 (f) text; 0.28: H-979 in the combined PR; v0.27: H-845; was v0.16.1, H-600; v0.16 pin: H-197; v0.15 pin: H-483; v0.14.1 pin: H-454; v0.13 pin: H-479; v0.12 pin: H-342), [[My Collection]] v0.33 (pin-only, H-1036: tag-dialog placement and texts; 0.28.1, H-1028, is text only: COLL-126…130 the Collection tag editor writes `StoredTags` through the existing `TagStore` and sync (SYNC-013, SYNC-015, unchanged); 0.27: H-1021: COLL-044 tag filter, no change here; 0.26.3, H-1003: COLL-111 b group list only; 0.26.2 pin-only, H-1005; 0.26.1: H-992, H-996: COLL-108 (a), COLL-004 text; 0.26: H-979 in the combined PR; v0.24.1: H-845; was v0.15, H-197; v0.14.1 pin-only), [[Shared Cards and Lock-in]] v0.4.6 (**disagrees: SPEC-008 is superseded since 2026-11-28 by [[Physical Copies and Folders]] SPEC-015 v0.3, whose per-deck locks and `state/folders` this spec already follows (v0.22); the 0.4.6 pin is history, kept as is, H-845**; pins pin-only, H-252; SPEC-005 v0.10 and SPEC-006 v0.11.1 pins pin-only, H-320; SPEC-005 v0.10.1 and SPEC-008 v0.4.6 pins pin-only, H-256; SPEC-005 v0.10.2 pin-only, H-330), [[Trades]] v0.1.13 (SPEC-009 [[Runes Assumed Owned]]
is withdrawn since 2026-11-24: runes are cards, so nothing here treats them differently). **Consumers:** H-062 (built v0.7), H-081 (sign-in gate, built as "account-required mode"), H-127 (Cancel deletion), H-077
(first-sign-in writes), H-078 (build id and preview deploy), v0.10 UI items H-104, H-106, H-110, H-115, H-122 and
H-140…H-145, H-172 (builds v0.12: removes local-only mode, adds the browser cache rules), H-173 (scrolling brief), H-176 (builds v0.14: header, username, theme, FABs, no `/import`), [[ADR-0007 Firebase Accounts and Firestore]].
