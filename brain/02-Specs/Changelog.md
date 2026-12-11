---
tags: [spec]
id: SPEC-012
version: 0.1.7
status: draft
depends_on: [SPEC-010]
updated: 2026-12-11
board: H-201, H-220, H-244, H-829, H-1180, H-1211
research: []
---
# SPEC-012: Changelog ("What's new")

> **Summary.** A public page at `/changelog`, titled **What's new**, lists one entry per production release, newest first: a version (`0.0.X`), a date and a short plain-language summary (a title line plus 1 to 5 bullets). It works signed out, loads no Firebase and stores nothing. It is linked from the footer (next to "Privacy notice") and from the account menu (after "Privacy notice", before "Sign out"). Entries live in one JSON file in the repo (`web/src/app/core/changelog/changelog.json`) that RJ's release PR (`dev` into `main`) edits. The version rule is `0.0.X`, X plus 1 per production release; preview deploys get no entry. The first entry, `0.0.1` (the sign-in release), has a **null date** until release day: the page shows "Coming soon" for it, tests and preview builds pass, and a release-time script (`npm run check:changelog-release`) fails while any date is null. The privacy notice points here for announced changes (Impacts). **v0.1.5 (H-1180; v0.1.6: RJ approved 2026-12-10, "Ok I approve all"):** the file's next entry, `0.0.4` (undated, `"date": null` until release day), is pinned word for word in LOG-055: title `Friends, trades and real cards` and five bullets; RJ approved it exactly as pinned, with the release date 2026-12-10, which the release step sets (LOG-042). **v0.1.7 (H-1211):** the tab title is `What's new | Rift Builder` (no `·`; RJ's idea B, 2026-12-11; the `|` is *default, proposed*).

Requested by RJ 2026-11-25 (board H-201): "make a changelog for a simple easy to digest summary of changes released with version numbers"; "we can keep 0.0.X versions. We'll probably squash them later". Ships with the sign-in release. Build item: H-202. No game rules are used, so there is no research dependency.

## Purpose
Give players one short, readable list of what changed in each release. It is also the place the privacy notice points to for announced changes ([[Privacy Notice Draft]], SYNC-103 item 3).

## Definitions
- **Release:** a deploy of `main` to production (the live site). A preview channel deploy is not a release.
- **Release version:** the human-facing number `0.0.X` of a release. Not the same as `appVersion`.
- **`appVersion`:** the per-build machine value `web-<prod|preview>-<7 hex>` ([[Accounts and Sync]] SYNC-012). Written to the account document; never shown to users by this spec.
- **Unreleased entry:** an entry whose `date` is `null` (the placeholder, see LOG-052).

## Requirements

### A. Route, access, title
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-001 | MUST | **Route `/changelog`.** One page, public: it is never behind the sign-in gate ([[Accounts and Sync]] SYNC-009), works signed out and signed in, and works offline once the app has loaded (its text is bundled with the app, like `/privacy`, SYNC-104 a). Unknown paths such as `/changelogs` still go to Home. The normal header and footer stay. | RJ 2026-11-25; SYNC-009, SYNC-104 a |
| LOG-002 | MUST | **Titles.** Page heading (the one `<h1>`): `What's new`. Browser tab title: `What's new \| Rift Builder` (the same `<name> \| Rift Builder` pattern as the other routes; the pipe is for tab titles only, [[Brief No Middle Dot]] B1). | RJ 2026-11-25 (the title text); the `|` form follows RJ 2026-12-11, chat, "Go with idea B (layout does the separating) i like those chips too", the exact separator character is *default, proposed*; `web/src/app/app.routes.ts` pattern |
| LOG-003 | MUST | **Nothing new is loaded or kept.** The page loads no Firebase and makes no Firestore read ([[Accounts and Sync]] SYNC-002); no request beyond the app's own static files; no new storage key, cookie or analytics ([[Accounts and Sync]] SYNC-100, SYNC-104 h). The page reads nothing from the browser cache. | SYNC-002, SYNC-100 |

### B. Links
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-010 | MUST | **Footer link.** A text link `What's new` in the site footer on every page, signed in or out, placed **after** the `Privacy notice` link (SYNC-104 e) in the same footer row as the legal line above 40rem (v0.1.2: the theme switch is no longer in the footer, SPEC-010 SYNC-158). Opens `/changelog` in the **same tab**. | RJ 2026-11-25; SYNC-104 e, SYNC-158 |
| LOG-011 | MUST | **Account menu item.** A menu item `What's new` placed **after `Privacy notice` and before `Sign out`**, in the same divider group as Privacy notice (the divider before Sign out stays; the menu keeps exactly 3 dividers, SYNC-151). **v0.1.4 (H-829, H-843):** "exactly 3 dividers" holds above 40rem; at 40rem and below a signed-in user with a username also has **Friends** in its own group right after the sync status, so the phone menu has 4 dividers ([[Accounts and Sync]] 0.27 SYNC-151, [[Friends and Visibility]] FRND-002 (b)); What's new keeps its place after Privacy notice in both. It navigates to `/changelog` in the same tab and closes the menu. Stays enabled offline and during an unfinished deletion (it needs no network). | SYNC-151, SYNC-104 d |
| LOG-012 | MUST | Both links are real anchors with the exact text `What's new` (no icon-only link), keyboard reachable. They are not added to the main navigation (the desktop left sidebar since [[Accounts and Sync]] 0.26, before that the header tabs), the phone tab bar or the sign-in dialog. | SYNC-104 g |
| LOG-013 | SHOULD | **Merge note for the builder.** H-180 (Privacy notice, SYNC-104) adds its links in the same two places. Whichever build lands second only adds its own link next to the other one; the final order is footer: Privacy notice, What's new; menu: Account Information, Privacy notice, What's new, Sign out (v0.1.2: no Theme item, SPEC-010 SYNC-151 item 6). | board H-180 |

### C. Entries
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-020 | MUST | **One entry per release**, newest first. Each shows: the **title** (an `<h2>`), a meta line `Version 0.0.X` and the release date, then the bullets as a list. | RJ 2026-11-25 |
| LOG-021 | MUST | **Date display.** A dated entry shows the date in American long form, e.g. `November 27, 2026`, inside `<time datetime="2026-11-27">`. The ISO date is parsed as a calendar date (no time zone shift: the day shown is the day in the data). An unreleased entry (LOG-052) shows the text `Coming soon` instead of a date, with no `<time>` element. | RJ 2026-11-25 (American spelling, product rule) |
| LOG-022 | MUST | **Content limits** (checked by the unit test, LOG-041): title 1 to 60 characters; 1 to 5 bullets per entry; each bullet 1 to 140 characters. Plain words a player understands, written as what the player can now do or see. No commit hashes, build ids, file or code names, and no ban, legality or meta claims (ADR-0003). Bullet and title text is plain text (never rendered as HTML). | RJ 2026-11-25 ("simple easy to digest") |
| LOG-023 | MUST | **Page copy.** Under the `<h1>`, one intro line: `What's changed in Rift Builder, newest first.` Empty state (no valid entries): `Nothing to show yet.` | this spec |
| LOG-024 | MUST | **Bad data does not break the page.** At run time an entry is **skipped** (never thrown) when it breaks **any** of: (a) a LOG-031 field rule (`version`, `date`, `title` and `bullets` have the right type and form); (b) the LOG-022 limits (title 1 to 60 characters, 1 to 5 bullets, each bullet 1 to 140 characters; a title or bullet of only whitespace counts as empty); (c) the hash guard of LOG-041 (b): no token of 7 to 40 hex characters containing a digit, **applied to the title and to every bullet**. A bare run of 7 or more digits such as `1234567` is a hash-like token, so an entry containing it is skipped (and the data test rejects it). The page runs the same per-entry check as the data test (LOG-041 b); the whole-file rules (LOG-041 a, c, d, e: unique decreasing versions, date order, one `null`) are the data test's only and are not applied at run time. The rest of the entries still show. If none is valid the empty state of LOG-023 shows. Order is the file's order (the page does not re-sort); the unit test guarantees newest first. (As built and accepted, H-202, [[Validation H-202]].) | this spec; H-220 (v0.1.1) |
| LOG-025 | MUST NOT | The page shows no play rates, win rates, tiers or any statistic ([[ADR-0003 Tournament Results Only]]), and does not show `appVersion`: it is machine-facing, hash-like, and a player gains nothing from it. | ADR-0003; this spec |

### D. Data file and validation
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-030 | MUST | **Data file** `web/src/app/core/changelog/changelog.json`: a JSON array of entries, newest first, shape below. It is imported into the app at build time (the builder enables JSON imports if the Angular config needs it; a `changelog.ts` constant with the same shape is an acceptable fallback, but then the release script of LOG-053 must read it too). Nothing is fetched at run time. | RJ 2026-11-25 ("a data file the release process updates") |
| LOG-031 | MUST | **Field rules.** `version`: exactly `0.0.X` where X is an integer of at least 1 without leading zeros (e.g. `0.0.1`, `0.0.12`). `date`: an ISO calendar date `YYYY-MM-DD` that is a real date, or `null` (LOG-052). `title`: string. `bullets`: array of strings. | this spec |
| LOG-040 | MUST | **Release version rule** (RJ 2026-11-25). Versions are `0.0.X` during early development. X goes up by exactly 1 for each production release (a deploy of `main` to live) and a release adds exactly one entry. Preview deploys get no entry and no number. Existing numbers are never reused or rewritten. RJ may later squash the `0.0.X` history into a bigger version; that is a new spec version, not a reason to change this rule now. | RJ 2026-11-25 |
| LOG-041 | MUST | **Unit test** (runs in the normal web test run, must pass on `dev` and in preview builds even while a date is null): over `changelog.json` assert (a) at least one entry; (b) every entry passes LOG-031 and LOG-022 (also: no token of 7 to 40 hex characters containing a digit, as a hash guard); (c) versions are unique and strictly **decreasing** down the file, with consecutive X (newest is the highest; the oldest is `0.0.1`, no gaps); (d) dates that are not `null` are valid and never increase going down the file (the same day twice is allowed); (e) at most one `null` date, and only in the first (newest) entry. The page's skip rule (LOG-024) has its own tests with malformed entries. | this spec |
| LOG-042 | MUST | **Release step.** In the release PR (`dev` into `main`), RJ (or an agent he asks) edits `changelog.json`: add the new entry on top with version = previous + 1, or, for `0.0.1`, set its `date`; fill every `null` date with the release day (the day the PR merges and the deploy runs); read the bullets once for plain words. Then `npm run check:changelog-release` (LOG-053) must pass before the merge. The builder of H-202 also writes this step into the repo's release notes where the deploy notes live. | RJ 2026-11-25 |
| LOG-043 | MUST | **No build embedding.** The release version is not injected into the build and not put in `appVersion`; the only link between the two is the release process. This keeps `appVersion` as SYNC-012 defines it and needs no build step. | SYNC-012; this spec |

### E. First entry and the date placeholder
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-050 | MUST | **First entry `0.0.1`**, the sign-in release, in the file at the start of H-202, exactly: title `Accounts are here`; bullets (1) `Create a free account with just your email. We send you a sign-in link, no password needed.` (2) `Your collection and decks are saved to your account, so they follow you to every device.` (3) `Pick a username and choose a light or dark theme.` (4) `Read how your data is handled in the new Privacy notice.` (5) `New: this What's new page.` (the strings may be corrected for spelling only; RJ reviews the wording on release day, LOG-060). | RJ 2026-11-25 (sign-in release); [[Current State]] (accounts, sync, username, theme, `/privacy`) |
| LOG-051 | SHOULD | If other visible changes ride in the same release (for example the simplified Collection page, SPEC-007), RJ adds bullets on release day, within the LOG-022 limits (max 5; merge or drop the weakest). The spec does not list them because what ships is decided at release time. | this spec |
| LOG-052 | MUST | **Date placeholder.** While the release day is unknown, the entry's `date` is **`null`** (like the privacy notice's effective date `[set on release: date dev → main ships sign-in]`, [[Privacy Notice Draft]]). The page shows `Coming soon` for it (LOG-021), so `dev` and preview channels look right and nothing is invented. | RJ 2026-11-25; Privacy Notice Draft |
| LOG-053 | MUST | **Release check.** A script `web/scripts/check-changelog-release.mjs`, run with `npm --prefix web run check:changelog-release`, reads `changelog.json` and **exits non-zero with the message `Changelog has an undated entry: set its date before releasing.`** if any entry's `date` is `null`; it also exits non-zero if the file is not valid JSON or is not an array (v0.1.1, as built: the messages are `Changelog is not valid JSON.` and `Changelog is not a JSON array.`; the exact wording is the builder's, only the non-zero exit is required). It exits 0 otherwise. It is **not** part of the web test run, lint or the preview build, so `dev`, preview deploys and tests pass with the placeholder. SHOULD: the builder also adds it as a step before the build in the GitHub Actions deploy of `main` (`.github/workflows/firebase-hosting-deploy.yml`), so a production deploy cannot go out with a null date; the builder says in the board note whether it did. This mirrors the privacy notice's `[RJ:` check (SYNC-104, AC 66), but as a release-time check. | AC 66 pattern; this spec |
| LOG-054 | MUST | The check ignores `null` only in the sense above; a date that is present but not valid fails the unit test (LOG-041), not this script. | this spec |
| LOG-055 | MUST | **Entry `0.0.4`** (v0.1.5, H-1180), added on top of `0.0.3` in `changelog.json` with `"date": null` (LOG-052, LOG-042: RJ fills the date on release day; `check:changelog-release` fails until he does, LOG-053), exactly: title `Friends, trades and real cards`; bullets (1) `Add friends by username, choose what they can see, and trade cards with them. Usernames are now unique.` (2) `Real card data and pictures, and an Add menu to paste a list, import a file or search for cards.` (3) `Import collection exports from riftbound.gg, RiftMana and Piltover Archive, and decks from deck codes.` (4) `Tag many cards at once, and use Select mode to move or remove copies.` (5) `The privacy notice now covers friends and trades and names the server that sends the card pictures.` The strings may be corrected for spelling only. | RJ approved 2026-12-10 ("Ok I approve all"; the text is the spec-writer's, house style of 0.0.1 to 0.0.3, LOG-022 limits, content from [[Current State]] and the specs' Summaries as built on `dev` since 2026-12-01) |
| LOG-056 | MUST | **What `0.0.4` leaves out.** It does not mention anything a user cannot see yet (foil and promo marks, [[Collection Import]] IMP-083: "Not display for it yet", RJ 2026-12-10), the Wishlist (already in `0.0.3`), or any ban, legality or meta claim (LOG-022). Bullet 5 follows the privacy notice text of [[Accounts and Sync]] 0.32.1 / [[Privacy Notice Draft]] 0.7, which RJ approved. | RJ approved 2026-12-10 ("Ok I approve all"); the quoted words "Not display for it yet" are RJ's of 2026-12-10, the rest is this spec |

### F. Accessibility and layout
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-070 | MUST | **Semantics.** One `<h1>` (`What's new`); each entry title is an `<h2>`; the entries are a list (`<ol>` or `<ul>`, newest first) and each entry's bullets are a nested `<ul>`; dates in `<time datetime="YYYY-MM-DD">`; the version is plain text (`Version 0.0.1`). Heading order has no gaps. Normal landmarks (`main`, with the skip link target). | this spec |
| LOG-071 | MUST | **Responsive.** One column, readable line length (about 65 characters at desktop width, centred in the content width like `/privacy`; as built, a `65ch` centred column, and H-180 builds `/privacy` with the same column so the two text pages line up, per [[Critique H-202 Changelog]] #4), no horizontal scroll at 320 px width; text wraps, nothing is cut off; the footer links wrap onto a second line if needed; each footer and menu link is at least 44 px tall to tap. Colours and focus ring follow the app theme (light and dark). | SYNC-158 (44 px), design rules |
| LOG-072 | SHOULD | Entries are visually separated by space and a thin rule, with the title larger than the meta line; no images, icons or animation beyond the app's route transition. | this spec |

### G. Release rule and confirmation
| ID | Level | Requirement | Source |
|---|---|---|---|
| LOG-060 | MUST | **Ships with the sign-in release.** The page and `0.0.1` are on `dev` before the `dev` into `main` merge. On release day RJ reads the `0.0.1` text and the date is filled (LOG-042). Nothing in this spec deploys anything; production stays held by [[Accounts and Sync]] SYNC-007. | RJ 2026-11-25 |

## Data contract
```ts
// web/src/app/core/changelog/changelog.json  (array, newest first)
interface ChangelogEntry {
  version: string;        // "0.0.X", X >= 1, no leading zeros (LOG-031, LOG-040)
  date: string | null;    // "YYYY-MM-DD" calendar date, or null = unreleased placeholder (LOG-052)
  title: string;          // 1..60 chars
  bullets: string[];      // 1..5 items, each 1..140 chars, plain words
}
```
Example first file content: `[ { "version": "0.0.1", "date": null, "title": "Accounts are here", "bullets": [ ...LOG-050 ] } ]`.

## Acceptance criteria
1. **Public route** (LOG-001, LOG-002, LOG-003)
   **Given** a signed-out visitor with empty browser storage **When** they open `/changelog` directly **Then** the tab title is `What's new | Rift Builder`, the one `<h1>` reads `What's new`, the intro line shows, no sign-in panel appears, no request goes to Firebase or any host other than the app's own, and no cookie or storage key is added. **Given** instead RJ is signed in, or the browser is offline after the app loaded **When** he opens `/changelog` **Then** the same page shows. **Given** `/changelogs` **Then** the app goes to Home.
2. **Footer link** (LOG-010, LOG-012)
   **Given** any page, signed in or out, desktop and phone **When** RJ scrolls to the footer **Then** `Privacy notice` and then `What's new` links show in the same footer row as the Riot legal line above 40rem (once H-180 is built; before that, `What's new` alone), with no theme control in the footer (v0.1.2), the Riot legal line is unchanged, and choosing `What's new` opens `/changelog` in the same tab.
3. **Account menu item** (LOG-011) *(v0.1.4, H-829: the list and "exactly 3 dividers" below hold above 40rem; at 40rem and below the menu also has **Friends** in its own group after the sync status and exactly 4 dividers, [[Accounts and Sync]] AC 72, [[Friends and Visibility]] AC 7; old text kept)*
   **Given** signed in as `uA` **When** RJ opens the account menu **Then** the items run: username, Signed in as, sync status, Sync now, Account Information, Privacy notice, **What's new**, Sign out (v0.1.2: no Theme item), with exactly 3 dividers; **When** he chooses `What's new` **Then** `/changelog` opens in the same tab and the menu closes. **Given** offline, or an unfinished deletion **Then** the item is still there and enabled.
4. **Entry layout and dates** (LOG-020, LOG-021, LOG-070)
   **Given** the test data `[ {version "0.0.3", date "2026-12-04", title "Faster Collection", bullets ["Pages open faster."]}, {version "0.0.2", date "2026-11-28", ...} ]` **When** the page renders **Then** 0.0.3 comes first, its `<h2>` is `Faster Collection`, its meta line reads `Version 0.0.3` and `December 4, 2026` inside `<time datetime="2026-12-04">`, and its bullets are a `<ul>`. **Given** `date` `null` **Then** the entry shows `Coming soon` and no `<time>` element.
5. **Bad data** (LOG-024)
   **Given** the test data has one entry with `bullets: []`, one with `version: "1.0.0"` and one valid **When** the page renders **Then** only the valid entry shows and nothing throws. The same skip applies to an entry with 6 bullets, a 61-character title, or a title or bullet containing `a1b2c3d4e5` or `1234567` (LOG-024). **Given** an empty array **Then** `Nothing to show yet.` shows.
6. **First entry** (LOG-050, LOG-052)
   **Given** the file as H-202 ships it **When** the page renders **Then** the only entry is `Version 0.0.1`, `Coming soon`, the title `Accounts are here` and the 5 bullets of LOG-050.
7. **Data validation test** (LOG-031, LOG-022, LOG-041)
   **Given** `changelog.json` **When** the unit test runs **Then** it passes with the `null` date in `0.0.1`. **Given** a copy with versions `0.0.2, 0.0.2` or `0.0.1, 0.0.2` or `0.0.3, 0.0.1` (gap), a date `2026-02-30`, a 6-bullet entry, a 61-character title, a bullet containing `a1b2c3d4e5`, or a `null` date on a non-first entry **Then** the test helper reports each of them as an error.
8. **Release check** (LOG-053, LOG-054)
   **Given** `changelog.json` has `"date": null` **When** `npm --prefix web run check:changelog-release` runs **Then** it exits non-zero with `Changelog has an undated entry: set its date before releasing.`; the web tests, lint and `ng build --configuration preview` still pass. **Given** every date is filled **Then** the script exits 0.
9. **Versioning and release step** (LOG-040, LOG-042, LOG-043)
   **Given** the second production release **When** RJ prepares the release PR **Then** the new top entry is `0.0.2` with its date, `0.0.1` stays unchanged below it, no entry exists for any preview deploy, and `appVersion` still has the form `web-prod-<7 hex>` (not changed by this spec).
10. **Phone width and accessibility** (LOG-070, LOG-071)
    **Given** a 320 px wide viewport and 3 entries **When** the page is open **Then** there is no horizontal scroll, the heading order is h1, h2, h2, h2, the footer and menu links are at least 44 px tall, and the page is usable by keyboard only in light and dark themes.

11. **Entry 0.0.4** (LOG-055, LOG-056, LOG-041, LOG-053) *(v0.1.5, H-1180; RJ approved 2026-12-10, "Ok I approve all")*
    **Given** `changelog.json` after the builder item for H-1180's text **When** the page renders **Then** the first entry is `Version 0.0.4`, `Coming soon` (no `<time>`), the `<h2>` `Friends, trades and real cards` and the 5 bullets of LOG-055 word for word, and `Version 0.0.3` (December 1, 2026) is second and unchanged. **When** the data unit test runs **Then** it passes (versions `0.0.4, 0.0.3, 0.0.2, 0.0.1` consecutive, one `null` date and only in the first entry, the title is 30 characters and each bullet at most 140, no hash-like token). **When** `npm --prefix web run check:changelog-release` runs **Then** it exits non-zero with the LOG-053 message until RJ sets the date. **Given** the text of the entry **Then** none of "foil", "promo", "Wishlist", "banned", "legal" appears in it.

## Out of scope
- Showing `appVersion`, a build id or commit info anywhere.
- A feed (RSS), email notices, "new" badges or in-app pop-ups when a release ships. (The privacy notice's "material change shows a notice in the app", SYNC-103 item 3, is a separate mechanism owned by SPEC-010.)
- Filtering, search, per-entry links or per-entry pages.
- Squashing the `0.0.X` history (RJ: later).
- Entries for preview deploys or for dev-only work.

## Impacts (other notes and specs that must match; this spec edits none of them)
**Applied 2026-11-25 (H-220):** the SPEC-010 items below (SYNC-009, SYNC-104 d and e, SYNC-151 item 7, SYNC-158, ACs 54, 68, 69, 72) are in [[Accounts and Sync]] 0.16.1 (0.17.0, H-244, removes Theme from the menu and the footer; LOG-010, LOG-013 and ACs 2 and 3 follow in this spec's 0.1.2). The first item (Privacy Notice Draft / SYNC-103 item 3) is H-200's and already in SPEC-010 0.15.1.
- **[[Privacy Notice Draft]] / SPEC-010 SYNC-103 item 3 (H-200):** the changes-announcement line should call it "the public changelog (the What's new page)" and link the text `What's new` to `/changelog` once the route exists (until then, no link). SPEC-012 changes no privacy fact: no new data is collected (LOG-003).
- **SPEC-010 0.14.x SYNC-104 d and SYNC-151 (menu order) and SYNC-104 e (footer):** the menu gains `What's new` after `Privacy notice`; SYNC-151 item (7) and AC 68's order list, and the footer wording, need a one-line mention. The code is built from this spec (H-202); the SPEC-010 text catch-up is a spec-writer follow-up after H-200 and H-206 land (to avoid clashing edits). The divider count (3) is unchanged.
- **SPEC-010 SYNC-009:** add `/changelog` to the public, never-gated list (it already includes "the privacy notice"); same follow-up.
- **SPEC-010 SYNC-012:** unchanged (`appVersion` stays per build); LOG-043.

## Open questions / BLOCKED
No `BLOCKED` items. For RJ (defaults apply if no answer):
1. **Wording of the `0.0.1` entry (LOG-050).** Default: the five bullets as written. Uncertain: whether the release should also mention other visible changes that ride along (LOG-051); the text is read by RJ on release day.
2. **Release-time check in the GitHub Actions deploy (LOG-053).** Default: yes (SHOULD), so production cannot ship with an undated entry. Say no if you would rather rely on the release checklist.
3. **Page shows no build id (LOG-025).** Default: not shown. Say so if you want a small "Build `web-prod-…`" line for support.
4. **Closed (v0.1.6, RJ 2026-12-10, chat, verbatim: "Ok I approve all"; asked about the 0.0.4 What's new entry exactly as pinned here and the release date 2026-12-10).** Wording of the `0.0.4` entry (LOG-055, LOG-056; v0.1.5, H-1180), approved as written. Title `Friends, trades and real cards`, five bullets, the real-card bullet without the word "official", the import bullet naming riftbound.gg, RiftMana and Piltover Archive, the Wishlist and foil and promo left out, and a fifth bullet about the privacy notice (RJ approved the 0.7 text too, [[Accounts and Sync]] Open question 28, so bullet 5 stays). The release step sets the date 2026-12-10 (LOG-042).

## Changelog
- 0.1.7 (H-1211, 2026-12-11, text only; RJ, chat, 2026-12-11, verbatim: "yeah i hate it. i want to remove it" and "Go with idea B (layout does the separating) i like those chips too"): LOG-002 and AC 1 tab title `What's new · Rift Builder` becomes `What's new | Rift Builder` (the `|` is *default, proposed*; [[Brief No Middle Dot]] B1). Nothing else changed. Builder row H-1212.
- 0.1.6 (H-1180, 2026-12-10, text only, no requirement changed; RJ, chat, 2026-12-10, verbatim: "Ok I approve all"): LOG-055 and LOG-056 and AC 11 now read "RJ approved 2026-12-10"; Open question 4 closed; release date 2026-12-10 recorded (LOG-042). Pin SPEC-010 0.32.1. Builder: none new.
- 0.1.5 (H-1180, 2026-12-10, text only; was *default, proposed*, approved in 0.1.6): LOG-055 pins the `0.0.4` entry (title and five bullets, `"date": null`) and LOG-056 what it leaves out; AC 11; Open question 4. Pin SPEC-010 0.32 (was 0.29.2 in the last pin-only line; the SYNC ids this spec cites, SYNC-009, SYNC-012, SYNC-100, SYNC-104, SYNC-151, SYNC-158, are unchanged by 0.30 to 0.32 except SYNC-104 (e), which gains Riot's footer line: LOG-010 says only where the links sit, which is unchanged). Builder: H-1180's builder row (the `changelog.json` entry).
- Pin-only fix 2026-12-09 (H-1084; no version bump, no requirement change): pin SPEC-010 0.29.2 (was 0.28.3). 0.29 (SYNC-161 (h), SYNC-162 (c), ACs 89 and 111 to 113), 0.29.1 (its own pin) and 0.29.2 (Open question 26) touch no id this spec cites.
- Pin-only fix 2026-12-06 (H-937; no version bump, no requirement change): pin SPEC-010 0.28.3 (was 0.27). The changes since 0.27 (0.28 trade sync, 0.28.1 privacy approval, 0.28.2 nav icon, 0.28.3 SYNC-161) touch no id this spec cites (SYNC-151, SYNC-158, SYNC-104). The Spec Index row already said 0.28.3.
- 0.1.4 (H-829 / H-843, 2026-12-04, patch, text only; follows [[Accounts and Sync]] 0.27 and [[Friends and Visibility]] 0.2, RJ-approved H-830 brief §11.21): LOG-011 and AC 3 note that the phone account menu has **Friends** in its own group and 4 dividers; above 40rem the menu and its 3 dividers are unchanged; What's new keeps its place. Pin SPEC-010 0.27 (was 0.26). No requirement added or removed; no builder item.
- 0.1 (2026-11-25, H-201): draft from RJ's request; route `/changelog`, "What's new" links, JSON data file, `0.0.X` rule, null-date placeholder with a release-time check, first entry `0.0.1`. Build item: H-202.
- 0.1.3 (Redesign B, 2026-12-04, patch, text only; follows [[Accounts and Sync]] 0.26; RJ's words 2026-12-04: "let's move the sign in on the desktop to the bottom of the left nav drawer, as well as the toggle for light/dark mode"): LOG-011's **account menu** is the same menu, now opened from the account control at the **foot of the left sidebar** above 40rem (SYNC-165; the trigger is no longer in the header) and from the fifth phone tab at 40rem and below (unchanged); the menu opens upward from the trigger on desktop. The item, its place after Privacy notice, the three dividers and its offline and deletion behaviour are unchanged. LOG-012 says "main navigation" for the desktop sidebar instead of "main tabs". The footer links (LOG-010) are unchanged. Pin SPEC-010 0.26. No requirement added or removed; no builder item.
- 0.1.2 (2026-11-25, H-244, patch, text only): follows [[Accounts and Sync]] 0.17.0 (RJ 2026-11-25: theme toggle moves to the header, no Theme in the menu or footer). LOG-010 and AC 2 (footer row has the legal line, no theme switch), LOG-013 and AC 3 (menu without Theme). Pin SPEC-010 0.17.0 (0.17.1, H-248, rewords the boundary only: LOG-010 and AC 2 now say "above 40rem"; no version bump). No requirement is added or removed; the `What's new` links are unchanged.
- 0.1.1 (2026-11-25, H-220, patch, text only): LOG-024 now names the run-time skip check exactly as built and accepted in H-202 (LOG-031 field rules, LOG-022 limits, hash guard on titles and bullets, a bare 7+ digit run counts as a hash), so it agrees with AC 5 (which gains the other skip cases); LOG-053 records the release-script messages for invalid JSON and not-an-array; LOG-071 notes the shared 65ch column with `/privacy`; Impacts marked applied (SPEC-010 0.16.1). No requirement is added or removed.
