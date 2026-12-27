---
tags: [spec, privacy, draft, review]
id: SPEC-010-NOTICE
version: 0.16
status: approved   # 0.16 (H-2195, only the price in a card's details is a link) approved by RJ 2026-12-26 (relayed, verbatim: "A"); 0.15 (release 0.0.10, the extra cards list beside the price list) approved by RJ 2026-12-26 (relayed, verbatim: "yes use it"); 0.14 (H-1829, new-deck draft paragraph) approved by RJ 2026-12-25 (relayed by the orchestrator, verbatim: "yes that works"); 0.13 (H-1892, the picked cards) approved by RJ 2026-12-25 ("yes", relayed); 0.12 (H-1622, the price lines): RJ decided the notice mentions the setting (2026-12-22, "yes mention it in the privacy notice") and approved the exact lines 2026-12-22 (relayed, verbatim: "As written. I'll approve it soon after the fix is in"); 0.10 (H-1310, password lines) approved by RJ 2026-12-13 (release questions: "Approve"); 0.9 (H-1102, the chosen camera sentence) approved by RJ 2026-12-11 ("yep that works"); 0.8 (H-1102, camera) approved by RJ 2026-12-11 ("Approve (Recommended)"); 0.7 (H-1180, image host and Riot's General Policies line) approved by RJ 2026-12-10 ("Ok I approve all"); 0.6 / 0.6.1 (H-829, H-887, friends and trades) approved by RJ 2026-12-06; RJ approved 0.4 on 2026-11-25 (H-182, in chat: "yes, mark the privacy notice approved"), 0.5 changed one line on his word (H-725)
spec: "[[Accounts and Sync]] SYNC-101, SYNC-103, SYNC-104 (v0.17.2), SYNC-174 (v0.32.1)"
research: ["[[Privacy Notice Requirements]]", "[[Card Data & Images]]"]
board: H-152, H-181, H-182, H-200, H-208, H-249, H-829, H-887, H-1180, H-1176, H-1177, H-1214, H-1102, H-1229, H-1310, H-1622, H-1892, H-1829, H-2195
as_of: 2026-12-04
---
# Privacy Notice Draft (for RJ to approve)

> **Not legal advice.** This is a plain-language draft built from public sources gathered in
> [[Privacy Notice Requirements]] (as of 2026-11-24). It states facts about what Rift Builder does. It is not a
> legal opinion; a lawyer could settle the points marked `unverified` in that note. **Ready for RJ's final read
> (H-182):** correct anything untrue, check each **Confirm** line, then record the approval below.

## Changelog
- **0.16 (2026-12-26, H-2195; approved by RJ 2026-12-26, chat, relayed by the Session Orchestrator, verbatim: "A", asked with this option: "Update it: the sentence would start with 'The price in a card's details is also a link to TCGplayer's website'. The rest stays the same."):** in "Who receives it", 0.12's sentence "A price is also a link to TCGplayer's website; only if you press it does your browser open TCGplayer's page, which then sees what any website sees." now starts "The price in a card's details is also a link to TCGplayer's website;"; every other word stays. Why: since H-2195 a price on a Collection tile or the scan screen is not a link ([[TCGplayer Prices]] PRICE-052). Both dates stay as they are (`/release prep` sets them).
- **0.15.1 (2026-12-26, H-2161; spelling only; *default, proposed*):** in "What we store", "labels, colours and settings" reads "labels, colors and settings". Nothing else changes; both dates stay. Builder: the built notice changes to match.
- **0.15 (2026-12-26, release 0.0.10; approved by RJ 2026-12-26, relayed by the Session Orchestrator, verbatim: "yes use it", asked "Privacy notice: ... New sentence: "Your browser also keeps a copy of a public list of extra cards and, when prices are shown, of the public price list (no personal data in either) in its local storage on this device; both stay when you sign out." A: yes, use it (my pick). B: change it, tell me how." (the gap is as relayed)):** "What your browser keeps" reads "Your browser also keeps a copy of a public list of extra cards and, when prices are shown, of the public price list (no personal data in either) in its local storage on this device; both stay when you sign out." It takes the place of 0.12's sentence about the price list: that is the spec-writer side's reading, because the new sentence covers the price list too, not RJ's words. It is now written into the first paragraph of the page text. Nothing else changes; both dates in the notice stay as they are (`/release prep` sets them).
- **0.14 (2026-12-25, H-1829; text proposed by us, approved by RJ 2026-12-25 (relayed by the orchestrator, verbatim: "yes that works")):** one new paragraph in "What your browser keeps" (in "Proposed 0.8 changes", its own paragraph after the one with the scan list sentence): the unsaved draft of a new deck in session storage ([[Deck Import]] DECK-166; [[Accounts and Sync]] SYNC-103 item 12). Nothing else changes. "Last updated" becomes the release placeholder when the builder adds it; "Effective" stays.
- **0.13 (2026-12-25, H-1892; approved by RJ 2026-12-25, relayed by the Session Orchestrator, verbatim: "yes", asked "Your Displayed Cards, yes or no: may these three lines go into the privacy notice?" with the three lines in full; [[Accounts and Sync]] SYNC-174 (f)):** three changes to the page text, nothing else. (1) "What we store" gains, after "what you chose to hide from friends (decks, folders and cards);": "- the cards you pick to show your friends (up to three);" (2) "Who can read it" gains, after "Everything is visible to your friends until you hide it.": "Your friends also see the cards you pick to show, unless you hide them or no longer have them." (3) "Delete everything": "friends, friend requests and username saved in it" becomes "friends, friend requests, the cards you picked to show and username saved in it". In the built notice since H-1892; "Last updated" holds `[set on release: date dev → main ships the next release]` until the release step dates it.
- **0.12 (2026-12-22, H-1622; RJ, chat, relayed by the coordinator session, verbatim: "yes mention it in the privacy notice", asked "Should the privacy notice mention the new 'show prices' setting, or stay as it is?"; RJ approved the exact lines below 2026-12-22, relayed by the coordinator session, verbatim: "As written. I'll approve it soon after the fix is in"; [[Accounts and Sync]] SYNC-187, [[TCGplayer Prices]] PRICE-111, PRICE-112):** three additions to the page text, nothing else changes. (1) "What we store" gains, after the trades bullet: "- your "Show TCGplayer prices" choice (on or off, nothing else), once you change it;" (2) "Who receives it" gains, after "Your friends see the parts of your data described in "Who can read it".": "Card prices come from our own database, not from TCGplayer: we copy TCGplayer's public prices there once a day, and showing them sends TCGplayer nothing about you. A price is also a link to TCGplayer's website; only if you press it does your browser open TCGplayer's page, which then sees what any website sees." (3) "What your browser keeps" gains, at the end of its first paragraph: "When prices are shown, your browser also keeps a copy of the public price list (no personal data) in its local storage on this device; it stays when you sign out." ((3) went beyond RJ's first words, because the cache of PRICE-112 survives sign-out and the paragraph lists what stays; his "As written" covers it.) "Last updated" becomes `[set on release: date dev → main ships prices]` (SYNC-101 check 2 fails the production deploy until `/release` dates it); "Effective" stays 2026-11-25.
- **0.11 (2026-12-15, H-1507; approved by RJ 2026-12-15, chat, "Yes, use both", [[Accounts and Sync]] Open question 37 (c)):** the "What we store" bullet about lock times becomes "the times you locked decks, timestamps of changes, the version of the app that last wrote your data, and the latest What's new update you've seen." Nothing else changes. "Last updated" was dated 2026-12-15 in the built notice by the release prep.
- **0.10 (2026-12-13, H-1310; approved by RJ 2026-12-13 ("Approve"), [[Accounts and Sync]] SYNC-183 (e)):** email + password sign-in (RJ, 2026-12-13: "A: email + password"). Two changes in the page text: (1) "What we store" gains, after "your email address and a user ID;": "- your password, which Google keeps for us only in a scrambled (hashed) form that no one, including us, can read;" (v0.38 wording: every account has a password, SYNC-184) (2) "Sign-in emails are sent from" becomes "Sign-in and password reset emails are sent from". Nothing else changes.
- **0.9 (2026-12-11, H-1102; approved by RJ 2026-12-11, chat, verbatim: "yep that works", asked "Do you approve adding that sentence to the privacy notice?" with the exact text shown and its place right after the chime sentence):** one sentence is added to the "What your browser keeps" block of "Proposed 0.8 changes" (heading kept), word for word: "If you choose a camera for Scan cards, that choice (the browser's ID for the camera, nothing else) is kept in your browser's local storage on this device and stays when you sign out." It follows the chime sentence ([[Camera Card Scan]] 0.2.9 SCAN-107; [[Accounts and Sync]] 0.36.2 SYNC-141 (d)). RJ's "yep that works" covers this sentence only: the chime sentence before it is still marked *default, proposed* (added after 0.8's approval). "Last updated" stays the release placeholder until `/release prep`. The builder adds the sentence to the built notice (H-1229 follow-up). The chime sentence (in the text since 0.8, added after that approval) was approved the same day: "yes that 's good".
- **0.8 (2026-12-11, H-1102; approved by RJ 2026-12-11, chat, answering "Approve the proposed privacy notice 0.8 text: a new 'Your camera' section...": "Approve (Recommended)"; the wordings are the spec-writer's text, approved as written):** the camera. RJ asked for card scanning in the Add button on 2026-12-11 ([[Camera Card Scan]], H-1102; "Let's implement it in the add your collections button"), which reads cards with the phone's camera on the device. New blocks are in **"Proposed 0.8 changes"** below: a bullet in "What we do not collect" (no pictures, no recordings, nothing uploaded), a new "Your camera" section, one sentence in "What your browser keeps", and one in "Who receives it". The blocks stay in **"Proposed 0.8 changes"** (heading kept so links work, as for 0.6 and 0.7); the builder swaps them into the page text in H-1229 ([[Accounts and Sync]] SYNC-103; [[ADR-0014 On-Device Card Scanning]] is accepted). **Added after RJ's approval of 0.8, and approved by RJ separately on 2026-12-11 ("yes that 's good"):** the last sentence of the "What your browser keeps" block, because RJ then chose a chime mute (SCAN-044) whose choice is kept in local storage. The pin of [[Accounts and Sync]] (SPEC-010) moves to 0.8 (pin-only). Facts stated: the camera is used only while the scan screen is open; pictures are read on the device; none is sent or stored; the text reader is served from our own hosting (SCAN-080, SCAN-081). The sentence that Riot has not answered the App Note question is **not** in the notice (it is not a privacy fact).
- **0.7.1 (2026-12-11, H-1214; layout only, no wording change; RJ, chat, 2026-12-11, verbatim: "yeah i hate it. i want to remove it" and "Go with idea B (layout does the separating) i like those chips too"):** the page text's date line "Effective `[…]` · Last updated `[…]`" had a `·` separator, which RJ removed everywhere in UI text. It is now two paragraphs, "Effective `[set on release: …]`" and "Last updated `[set on release: …]`", one placeholder each, no glyph between them ([[Brief No Middle Dot]] §4, B5 stacked). The notice wording is RJ-approved and unchanged (every word of 0.7 stands, so the 0.7 approval stands); only the separator and the layout change, and that **form is *default, proposed*** (the stacked form is the ui-engineer's, [[Brief No Middle Dot]] H-1213). The release step still finds and fills each `[set on release` placeholder ([[Accounts and Sync]] SYNC-101, SYNC-174 (c)). Builder: H-1215. This note's version is separate from [[Accounts and Sync]] (SPEC-010), which keeps 0.36.
- **0.7 (2026-12-10, H-1180; approved by RJ 2026-12-10, chat, verbatim: "Ok I approve all", asked about the image-host sentence, the narrowed "no other party" sentence, Riot's General Policies boilerplate in the footer and notice, the 0.0.4 What's new entry and the release date 2026-12-10; SYNC-174 (e)):** the card-image host and Riot's General Policies line ([[Riot Policy Compliance 2026-12-10]] fact 2). The blocks are in **"Proposed 0.7 changes"** below (the heading is kept so links still work), approved as written (the wordings are the spec-writer's text); the builder (H-1176, H-1177) swaps the sentences in. "Last updated" stays `[set on release: date dev → main ships friends]`.
- **Approved by RJ (2026-12-06):** "All defaults good", confirmed by selecting "Privacy notice 0.6.1". The text of 0.6 and 0.6.1 is approved as written; no wording was changed, so the version stays 0.6.1. Not yet in the built notice (builder item H-891).
- **0.6.1 (2026-12-06, H-887; approved by RJ 2026-12-06 with the rest of 0.6):** the proposed "How long we keep it" block gains
  one sentence: a finished trade stays in both histories for one year, and after an account is deleted the other person
  keeps it as "Deleted account" until then ([[Trades]] TRADE-057, TRADE-131; [[Accounts and Sync]] SYNC-174 (a) v0.28).
  Wording *default, proposed*. The "Not decided here" note is struck. Not built: the built notice has no friends text yet.
- **0.6 (2026-12-04, H-829; approved by RJ 2026-12-06):** friends, unique usernames and server functions
  ([[Accounts and Sync]] SYNC-174, [[Friends and Visibility]], [[ADR-0012 Cloud Functions and Friends]]). The changed
  paragraphs are in **"Proposed 0.6 changes"** below; the approved 0.5 page text above them is left as it is until RJ
  approves, then the builder swaps the paragraphs in. Every wording is *default, proposed*. The trades sentences follow
  [[Trades]] (SPEC-019, H-835, written in parallel) and must be checked against it before RJ's read.
- **0.5 (2026-11-30, H-725; RJ 2026-11-30, chat: the Delete account dialog and this line name folders and the
  wishlist):** the "Delete everything" line under "Your choices" now reads "the collection, folders, tags, decks, locks
  and wishlist". The word order is *default, proposed*; no other sentence changed, and RJ's 0.4 approval (H-182)
  covers the rest. The built page changes with its builder item.
- **0.4 (2026-11-25, H-249, RJ: "does the privacy notice have to be so detailed? we even gave way we use firestore,
  and moreso from a Dallas server" and "Yes, trim it"):** less technical detail, every required fact kept.
  (1) "Where it is stored" names only the country: the data is stored by Google Firebase in the United States; the
  transfer sentence and its safeguard wording are kept (GDPR 13(1)(f) needs the transfer and the safeguard, not the city
  or the region). (2) The recipient is "Google (Firebase), our hosting and database provider" (GDPR 13(1)(e) allows
  categories of recipients); the product names "Firebase Authentication", "Cloud Firestore" and "Firebase Hosting"
  are gone from the page text, the facts stay (sign-in IP address and user agent for a few weeks, request logs, about
  180 days for backups, nobody else receives it, nobody buys it). (3) The theme line reads "light or dark theme"
  (closes SPEC-010 Open question 15 (f)). (4) Smaller trims: "a user ID" instead of "a Firebase user ID (in Firebase
  Authentication)", "your sign-in session" instead of "your Firebase sign-in session", "its systems" instead of "its live
  and backup systems", "Sign-in IP logs" instead of "Authentication IP logs". **RJ's final read (H-182) now covers 0.4.**
  **Built page:** the H-180 file `web/src/app/core/privacy/privacy-notice.md` (no **Confirm** notes, `mailto:` and
  `/changelog` links, H-241) is changed to match by H-250.
- **0.3 (2026-11-25, H-200 and H-181):** RJ's H-182 answers applied: controller "Rift Builder, an independent fan
  project", contact `riftbuilder.support@gmail.com`, no personal name; age line 16 with no age check; changes
  announced in the public changelog (What's new) page; the three **Confirm** wordings kept; the date left as
  `[set on release: …]`. H-181 wording fixes: "no cookies" is marked **Confirm** until the DevTools check (AC 70);
  Firebase Hosting request logs named in "What we do not collect" and "Who receives it"; sign-in email replies go to
  the support inbox (H-063 sets the template's reply-to), not "are not read". The table of RJ-supplied blanks is
  removed: none is left except the release-day date. **H-208 fix:** the image-host blank (a bracketed RJ/builder marker with its
  "Keep only while…" note) is removed from "Who receives it", so no blank can ship; a rule in SYNC-103 item 9 requires
  the host line to be added before any build loads card images from a third-party host. The only marker left in the
  page text is `[set on release: …]`. **H-209:** the build check scans only the file holding the notice text for the
  case-sensitive substrings `[RJ` and `[builder` (markdown links and template bindings are not matched); the
  image-host line is a manual release step under AC 70, with no automated check.
- **Note, no version bump (2026-11-27, H-241, H-184):** the built page text
  (`web/src/app/core/privacy/privacy-notice.md`) differs from this draft in three recorded ways: it drops the
  **Confirm** notes (remove them when approving, see the Confirm list below), it turns the contact address into a
  `mailto:` link, and it links "Changes" to `/changelog`. RJ approved 0.4 (H-182) and the built `/privacy` links
  (H-243) on 2026-11-25; no sentence of the notice changed.
- 0.2 (2026-11-25, H-174, H-184): username and `device-theme` lines added; the notice was then re-read and approved
  by RJ at 0.4 (H-182), so the 0.1 to 0.2 change is covered by that approval.
- 0.1 (2026-11-25, H-152): first draft.

## Approval gate (SYNC-007 condition 2)
| Item | State |
|---|---|
| Text approved by RJ | **approved 2026-11-25** (version 0.4; RJ in chat: "yes, mark the privacy notice approved"; recorded by the orchestrator at his request, H-182) |
| **0.6 friends text (H-829)** | **approved by RJ 2026-12-06** (0.6 and 0.6.1: "All defaults good", confirmed by selecting "Privacy notice 0.6.1"); the built notice does not carry it yet (builder item H-891). No build that lets users send friend requests, view friends or trade goes to production before RJ approves it and the built notice carries it (SPEC-010 SYNC-174). No script checks this approval: `check:privacy-release` only fails while `[set on release` is in the built notice file, and the build check only fails on `[RJ` or `[builder` |
| **0.7 text (H-1180)** | **approved by RJ 2026-12-10** ("Ok I approve all"): the `map.rgpub.io` sentence in "Who receives it", the narrower closing sentence in "Do Not Track and Global Privacy Control", and Riot's General Policies line in "Who we are" (and the footer). The gate of SPEC-010 SYNC-174 (e) is passed; the built notice still carries the release-date placeholder until the release step; no script checks the approval |
| RJ-supplied blanks | **none left** (H-182 answers applied, 0.3); the page text has no image-host blank either (H-208): that line is added only if a build loads card images from a third-party host (SYNC-103 item 9, release condition below) |
| Card-image host line | **0.7 (H-1180): proposed in "Proposed 0.7 changes", names `map.rgpub.io`, approved by RJ 2026-12-10; still a manual release step, no automated check (AC 70).** Before 0.7: **not in the text; a manual release step, no automated check** (AC 70, SYNC-103 item 9). If any card image is loaded from a host other than Rift Builder's own hosting, the notice must name that host (see "Not in this text on purpose") and RJ re-approves before that build ships; the source is undecided until H-020 |
| **0.12 price lines (H-1622)** | RJ decided to mention the setting (2026-12-22, "yes mention it in the privacy notice"); RJ approved the exact lines (changelog 0.12) as built, 2026-12-22 (relayed, verbatim: "As written. I'll approve it soon after the fix is in") |
| **0.14 new-deck draft paragraph (H-1829)** | **approved by RJ 2026-12-25 (relayed by the orchestrator, verbatim: "yes that works")**, asked "Is this privacy sentence OK? Answer yes or no." with the full text and its place |
| **0.16 price link (H-2195)** | **approved by RJ 2026-12-26 (relayed, verbatim: "A")**; the exact words are in changelog 0.16 |
| Release-day date | `[set on release: date dev → main ships sign-in]` stays until the release step replaces it with the real date (effective and last-updated) |
| Built page matches this text | yes: `/privacy` built in H-180, text updated to 0.4 in H-250 (AC 66 checks pass) |

Production does not get the account-only build until this is approved, the release-day date is filled (a check
fails the production deploy while `[set on release` remains, SYNC-101), H-063 (Auth providers, reply-to) and the
Firestore rules deploy are done. The changelog page (H-201, H-202) must be live before this text is, because "Changes"
points to it.

**Confirm** lines for RJ (kept as drafted; remove the word "Confirm" from the page text when approving, the built page
shows no **Confirm** markers):
1. the operator can open the database console (Who can read it);
2. the legal-basis sentence (Legal basis);
3. "answered within one month" (Your rights);
4. "Rift Builder sets no cookies": **checked 2026-11-25** (H-240, AC 70 signed-in leg on the sync-test preview: no
   cookies) (What your browser keeps);
5. the request-log sentences (What we do not collect, Who receives it): no research row states what the host logs or
   for how long, so the text says only that Google "may keep standard request logs".

## Proposed page text
Route `/privacy`, heading "Privacy notice". Plain headings and paragraphs.

---

**Privacy notice**
Effective `[set on release: date dev → main ships sign-in]`

Last updated `[set on release: date dev → main ships sign-in]`

### Who we are
Rift Builder, an independent fan project, is responsible for your data. It is free and non-commercial, and based in
the United States. Contact: `riftbuilder.support@gmail.com`. Rift Builder is not affiliated with Riot Games. *Rift
Builder was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does
not endorse or sponsor this project.*

### What we store
You can use Home and Tournaments without an account; Rift Builder stores nothing in the cloud for that. To import
cards or decks you create an account with your email address. We store:
- your email address and a user ID;
- your password, which Google keeps for us only in a scrambled (hashed) form that no one, including us, can read;
- your username, the display name you choose (it is shown only to you, at the top of the page; you can leave it out);
- your collection: card identifiers, counts and printing identifiers;
- your tags: labels, colors and settings;
- your decks: names, where each came from, notes and card lists;
- the times you locked decks, timestamps of changes, the version of the app that last wrote your data, and the latest What's new update you've seen.

Your username, tag labels, deck names and notes are free text that you control. Please do not put personal
information in them.

### What Google collects for us
Our hosting and database provider is Google (Firebase). When you sign in, Google also keeps the IP address and user
agent of the sign-in requests, for a few weeks, to keep accounts secure and stop abuse. Sign-in and password reset emails are sent from `noreply@riftbound-deckbuilder.firebaseapp.com`; if you reply to one,
the reply goes to `riftbuilder.support@gmail.com`.

### What we do not collect
- No analytics, advertising or tracking tools.
- No Riot account, Riot login or Riot account data. Rift Builder does not use Riot Sign On.
- No payment information.
- No account data about you when you only visit Home or Tournaments. Google, which hosts our pages, may keep standard
  request logs, which can include your IP address, for any visit, as any web host does. **Confirm:** the research
  notes do not say what the host logs or for how long.

### Why we use it
To run your account, keep your collection, tags, decks and locks in sync across your devices, keep the service
secure, and delete your data when you ask. We do not use it for marketing and we do not sell or share it.

### Legal basis (for people in the EU and UK)
We use your data to give you the service you ask for, and, for security logs, because keeping the service safe is in
our legitimate interest. We do not rely on consent. **Confirm:** this wording is a judgement call (research note
fact 2).

### Who receives it
Google (Firebase), our hosting and database provider, handles the data for us, including the request logs above. No one
else receives it, and no one buys it.

### Where it is stored
Your data is stored by Google Firebase in the United States. If you are outside the US, your data is transferred to
the US; Google protects such transfers with the mechanisms it offers (the EU-US Data Privacy Framework or standard
contractual clauses).

### Who can read it
Only you, signed in, can read your data through the app, and we do not look at anyone's collection or decks.
**Confirm:** the project owner can technically open the database as an administrator; we only do so to fix a problem
or when you ask.

### What your browser keeps
While you are signed in, your browser keeps a copy of your account's data (so pages load quickly and work offline),
your view settings, the email address you typed while signing in by email link (removed when sign-in finishes), and
your sign-in session, all in the browser's own storage on your device. Your browser also remembers your light or dark
theme on that device; it is not part of your account, so signing out or deleting your
account does not clear it. Your browser also keeps a copy of a public list of extra cards and, when prices are shown, of the public price list (no personal data in either) in its local storage on this device; both stay when you sign out. Rift Builder sets no cookies. *(Checked 2026-11-25, H-240: signed in on the sync-test
preview, no cookies.)* We keep only what the features you asked for need, so there
is no cookie banner. Signing out or deleting your account clears the copy of your account's data from the device.

### Do Not Track and Global Privacy Control
We do not track you across websites or over time, and we do not sell or share your data, so there is nothing to opt
out of. Do Not Track and Global Privacy Control signals therefore change nothing. No other party tracks you on this
site through us.

### How long we keep it
Until you delete your account. When you sign out, the copy on your device is cleared. After you delete your account,
Google removes the data from its systems within about 180 days. Sign-in IP logs are kept for a few weeks.

### Your choices
- Change what you store in the app at any time.
- Delete everything: open the account menu, choose **Account Information**, then **Delete account and data**. This
  deletes your account and the collection, folders, tags, decks, locks and wishlist saved in it, on every device.
- For anything else, write to `riftbuilder.support@gmail.com`.

### Your rights (people in the EU and UK)
You can ask for access to your data, correction, erasure, restriction, to object to our use of it, and a portable
copy. Write to `riftbuilder.support@gmail.com`; we aim to answer within one month. **Confirm.** You can also complain
to your local data protection authority.

### Is giving us data required?
An email address is needed only to make an account. Without an account you can still use Home and Tournaments.

### No automated decisions
We do not make automated decisions or profile you.

### Children
Rift Builder is not for anyone under 16. We do not check ages, and we do not knowingly collect data from people under
16. If we learn that someone under 16 has an account, we delete the account and its data.

### Security
Data travels over HTTPS and is encrypted at rest by Google. If a breach affects you and the law requires it, we will
tell you.

### Changes
When this notice changes, we update the date at the top and describe the change in our public changelog (the What's
new page).

### Contact
`riftbuilder.support@gmail.com`

---

## Proposed 0.6 changes (H-829, friends; approved by RJ 2026-12-06)
Each block replaces or adds to the named section of the page text above. Unchanged sections are not repeated. No Google
product is named (SYNC-103 v0.17.2; AC 66). When the builder applies it, "Last updated" becomes
`[set on release: date dev → main ships friends]` (SYNC-174 (c)); "Effective" stays.

**What we store**, replace the username bullet and add four bullets after the decks bullet:
- your username, the name you choose. Each username belongs to one account. Your friends see it, and so does anyone
  you send a friend request to or who sends you one;
- your friends list and your friend requests (who you asked, and who asked you);
- what you chose to hide from friends (decks, folders and cards);
- trades you propose, receive, accept or decline with a friend: the cards in them and their status.

**Why we use it**, replace the first sentence:
To run your account, keep your collection, tags, decks and locks in sync across your devices, show your collection,
decks and wishlist to the friends you accept, carry out the trades you and a friend agree to, keep the service secure,
and delete your data when you ask. We do not use it for marketing and we do not sell it.

**Who receives it**, replace the paragraph:
Google (Firebase), our hosting and database provider, handles the data for us, including the request logs above. Some
features (usernames, friends, what your friends can see, and trades) run on Google's servers for us; they read and
write your data only to do what you or your friend asked. Your friends see the parts of your data described in "Who
can read it". No one else receives it, and no one buys it.

**Who can read it**, replace the paragraph:
You can read all of your data through the app. **Your friends can see your collection, your decks (with which copies
each deck holds and whether it is locked), your folders and your wishlist, except the decks, folders and cards you hide.**
Everything is visible to your friends until you hide it. Friends never see your email address, your tags, your deck
notes or your deck history. People who are not your friends see none of your collection, decks or wishlist; someone who
types your exact username can send you a friend request, and you decide whether to accept it. We do not look at anyone's
collection or decks. The project owner can technically open the database as an administrator; we only do so to fix a
problem or when you ask.

**Do Not Track and Global Privacy Control**, replace the first sentence:
We do not track you across websites or over time, and we do not sell your data or share it, other than showing it to
the friends you accept, so there is nothing to opt out of.

**How long we keep it**, add:
A friendship ends when either of you removes the other or deletes their account; then neither sees the other's data.
A finished trade stays in your trade history and your friend's for one year after it ends, then it is deleted. If one of
you deletes their account, the other keeps the trade in their history, shown as "Deleted account" without your username,
until that year is over. (v0.6.1, H-887, *default, proposed*: follows [[Trades]] TRADE-057 and TRADE-131, which are
themselves *default, proposed*, Open questions 2 and 3; approved by RJ 2026-12-06 with the rest of 0.6.)

**Your choices**, replace the list:
- Change what you store in the app at any time.
- Hide decks, folders or single cards from your friends, and remove a friend, at any time.
- Delete everything: open the account menu, choose **Account Information**, then **Delete account and data**. This
  deletes your account and the collection, folders, tags, decks, locks, wishlist, friends, friend requests and username
  saved in it, on every device, and cancels your open trades.
- For anything else, write to `riftbuilder.support@gmail.com`.

~~**Not decided here, check with [[Trades]] (SPEC-019) before RJ's read:** whether a finished trade stays in the other
friend's trade history after one of you deletes the account; if it does, "How long we keep it" needs one sentence saying so.~~
**v0.6.1 (H-887):** checked against [[Trades]] 0.1.5: it does stay (TRADE-131, anonymised, until TRADE-057's 365 days), so
"How long we keep it" above now has that sentence ([[Accounts and Sync]] SYNC-174 (a) v0.28).

## Proposed 0.7 changes (H-1180; heading kept for links; approved by RJ 2026-12-10, "Ok I approve all")
Each block replaces or adds to the named section. No Google product is named. The footer carries the same General Policies line (SPEC-010 SYNC-104 (e)).

**Who we are**, add after the last sentence (Riot's General Policies line, from https://developer.riotgames.com/policies/general, read 2026-12-10, with `Rift Builder` for "[Your product]"):
Rift Builder isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

**Who receives it**, add before the closing sentence "No one else receives it, and no one buys it.":
Card pictures are loaded straight from Riot Games' picture server, map.rgpub.io, not from us. When your browser fetches them, that server sees your IP address and your browser's user agent, as any web server does.

**Do Not Track and Global Privacy Control**, replace the last sentence ("No other party tracks you on this site through us."):
No other party tracks you on this site through us. Riot's picture server only sees what any web server sees when it sends you the pictures (see "Who receives it").

## Proposed 0.8 changes (H-1102, camera; heading kept for links; approved by RJ 2026-12-11, "Approve (Recommended)")
Each block replaces or adds to the named section. No Google product is named. They apply only when the builder ships Scan cards (H-1229); the footer needs no change. **The text shown to people contains no spec IDs** (SCAN-063 and SCAN-044 are the sources of the last two sentences, not part of the page text; 0.8 text clarification, no version change, H-1229, *default, proposed*, builder 2026-12-11). "Last updated" stays the release placeholder until `/release prep` dates it, as for earlier versions.

**What we do not collect**, add a bullet:
- No pictures or recordings. If you use Scan cards, your phone's or computer's camera is read on your device, only while the scan screen is open. The pictures, and the text read from them, are never sent to us or to anyone else and are never saved.

**Your camera** (new section, after "What we do not collect"):
Scan cards asks your browser for permission to use your camera, and only when you open it. While the scan screen is open, Rift Builder looks at the camera's pictures on your device to read the number printed on each card and match it to a card in our card list. Nothing from the camera is uploaded, saved or shared: the pictures and the text read from them exist only in your browser while you scan and are gone when you close the screen. What is kept is what you choose to add: the cards on your list, once you press Add. The text-reading tool runs from our own pages, not from another company's server, so using Scan cards sends no information to anyone but us and, for card pictures, Riot Games (see "Who receives it"). You can stop the camera at any time by closing the scan screen, and you can turn the permission off in your browser's settings. If you don't use Scan cards, the camera is never used.

**What your browser keeps**, add a sentence at the end:
While you scan, your list of scanned cards (card identifiers and counts only) is also kept in your browser's session storage, so a reload doesn't lose it; it is removed when you add, discard, sign out or close the tab. If you turn the Scan cards chime off, that choice (on or off, nothing else) is kept in your browser's local storage on this device and stays when you sign out. *[The chime sentence was added after RJ approved 0.8; approved by RJ 2026-12-11, chat, asked "Do you approve this chime sentence for the privacy notice?" with the exact text shown: "yes that 's good".]* If you choose a camera for Scan cards, that choice (the browser's ID for the camera, nothing else) is kept in your browser's local storage on this device and stays when you sign out. *[Approved by RJ 2026-12-11, 0.9: "yep that works".]*

While you make a new deck, your unsaved deck (its card identifiers, counts and name) is kept in your browser's session storage, so a reload doesn't lose it; it is removed when you save, discard, sign out or close the tab. *[0.14, H-1829: approved by RJ 2026-12-25 (relayed by the orchestrator, verbatim: "yes that works").]*

**Who receives it**, add before the closing sentence "No one else receives it, and no one buys it.":
Scan cards sends nobody any camera picture; the text-reading tool is loaded from Rift Builder's own pages.

## Sign-in dialog age line (SYNC-104 f)
"For ages 16 and over." and the link "Privacy notice" under the form.

## Not in this text on purpose
- ~~A line naming the card-image host (H-208).~~ **Superseded in 0.7 (H-1180): the host is `map.rgpub.io` and the line is in "Proposed 0.7 changes" (approved).** The original reasoning, kept: the image source was undecided until H-020, and
  [[Card Data & Images]] only says images are hotlinked from Riot's CDN for prototyping, with no final choice. If a
  build loads card images from a host other than Rift Builder's own hosting, add a sentence to "Who receives it" before
  that build ships, naming the real host and saying that when your browser fetches the pictures that host sees your IP
  address and browser user agent, as any web server does; RJ re-approves (SYNC-103 item 9). It is written with the
  real host name, never with a blank marker.
- The data-center city or region, and the product names Firebase Authentication, Cloud Firestore and Firebase
  Hosting (RJ, 2026-11-25, H-249): the notice states only the country and names Google (Firebase) as the provider.
  Neither is required by the sources read (research facts 16, 17; GDPR 13(1)(e), (f)).
- Google sign-in: not offered at launch (H-063, email link only). Adding it changes this notice (SYNC-103 item 24).
- A postal address (not required by the sources read, research fact 23).
- Cookie banner text (none needed, research facts 24 to 26; check DevTools before launch, AC 70).
- An in-app notice of privacy changes on sign-in: RJ has not decided it (H-182 answer 5); the changelog is the only
  announcement promised.

## Open points for RJ (research, unverified)
GDPR applicability, COPPA 2025 changes, whether Google's data processing terms cover a free Spark project, and the
Firebase "business use" wording are `unverified` in [[Privacy Notice Requirements]]. This draft states facts and
hedges nothing as law. The age line 16 is RJ's choice (H-182); it is not an age check and not a legal finding.
