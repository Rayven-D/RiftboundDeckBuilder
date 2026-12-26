---
tags: [loop, ui-sweep]
area: App shell and account
date: 2026-12-26
commit: 93b5b03f (build under test a2915d2c)
---
# UI Sweep 2026-12-26: App shell and account

## Covered
Quick sweep of the shell on Home, Decks, Collection, Wishlist and Friends: 390 x 844 (touch) first, then 1440 x 900; tab bar also at 320 and with 200 % text, sidebar also at 768 x 1024, sign-in dialog also at 390 x 664, 320 x 640 and 1366 x 500. Accounts B, R and C, and two new throwaway ones. Light theme; dark once for the tab bar, account menu and sign-in dialog (no text under 4.5:1); reduced motion once for tabs and notices. About 60 elements, about 150 scenarios. Console: nothing new; "Failed to fetch dynamically imported module" only while offline (H-2147).

**Account C is deleted.** B: one deck was hidden and shown again several times, so it may be hidden from friends now. R: as before, last seen release set back to 0.0.9. The five-minute sign-in rule was reached by moving the browser's clock, not by waiting.

## Must-checks
- **S1, phone tab bar: passed.** 390 and 320: four equal tabs plus the account, nothing scrolls. 200 % text at both: only the tabs scroll, the account stays, Friends scrolls into view on opening and on keyboard focus. **Hint that Friends is out of view at 390 with 200 %: yes, but a weak one.** Wishlist is cut in half and fades out over 20 px, so it shows that there is more; Friends itself and its red count are not visible. It meets SYNC-191 (f), so H-2136's "with no hint" is not quite right (shell-tabbar-390-200.jpg). Long username cut with an ellipsis; badge 2 whole.
- **S2, sign-in dialog: passed.** Wrong password, bad address, address in use, Create account, email link in two presses, Send again, Use a different email, Forgot password (empty and sent), Show password, offline, link opened on another device with a wrong and the right address. Large text: finding 2.
- **S3, Set a password: passed.** Escape, Back twice, swipe and backdrop do nothing. Offline both buttons are off, also for Enter. Asked again after a reload. Save and Sign out work.
- **S4, What's new on load: passed.** Shown once; closing by button, Escape, backdrop, Back and swipe each records it, no return after a reload (5 of 5). Never over another dialog: with `/decks?import=1` it comes first, Import deck after it. 0.0.10 (script rewritten in the browser): lead line, quiet title, 9 rows, all fit closed at 390 and 1440; opened, the rows scroll and the button stays.
- **S5, notices: passed.** Follows the finger, short drag goes back, long drag leaves. Starting or ending on Undo presses nothing (4 of 4). Works during the entrance and over an open sheet, which does not move.
- **S6, price switch: passed.** Off, reload, on again while offline, saved after going online; prices and Home's TCGplayer notice agree. A small gap: finding 3.
- **S7, account menu: passed.** Offline one line, Sync now and Sign out off. One unsynced change: chip, warning in Sign out, "Syncing…", connection lost and back while it is open. Username: all five error cases, change of case only, no username.
- **S8, offline and back: passed, 4 of 4.** Friends and Wishlist, each from a fresh load of `/`, at 390 and 1440 (there pressed twice while offline). Offline the page stays on Home, with "Failed to fetch dynamically imported module" in the console. Back online it does not open by itself; the next press opens it, no reload needed, console clean. Chromium only: other browsers may remember a failed load, not tested.
- **S9, Back with a menu open: failed, known kind (H-2155, H-2159).** New places, all at 390: friend's space "More for ...", guide's Deck options, full editor's row "More actions" leave the page; the menu closes. At 768 wide the account menu stays open over the page before, as at 390 and 1440.
- **S10, double press: nothing lost.** Table below.
- **S11, trades banner and badge: passed.** Hidden on `/friends` and back on Collection and Wishlist; badge 2 everywhere. View trades and Dismiss each end it until the next start, as specified.
- **S12, delete account: passed.** Wrong words keep the button off; "Delete", "DELETE" and " delete " are accepted (SYNC-095). Over 5 minutes: only Sign out is offered. After deleting: signed out, browser storage empty, sign-in as C fails, username, account and all documents gone.
- **S13, filters after a sort or search at 390:** own Collection, Wishlist, Decks: **H-2177.** The other lists:

| List | Result |
|---|---|
| Friend's Collection | **not applied**, 2 of 2 (after a search, after a sort) |
| Friend's Decks | **not applied**, 3 of 3 |
| Friend's Wishlist | **not applied**, 2 of 2 |
| Guided deck, Main Deck | applied, 2 of 2 (no search typed) |
| Guided deck, Battlefields | applied, 2 of 2 (no search typed) |
| New deck, Legend | applied, 2 of 2 (after a search) |
| New deck, Runes | no such step, so no Filters sheet |
| Full deck editor, Add cards | applied, 2 of 2 (after a search) |
| Wishlist, Add cards | applied, 2 of 2 (after a search) |
| Collection, Search for a card | applied, 2 of 2 (after a search) |
| Your Displayed Cards | applied, 2 of 2 (after a search) |
| Set checklist | no Filters button |

What the second press did (S10; 130 and 250 ms unless said):

| Control | 390 (touch) | 1440 (mouse) |
|---|---|---|
| Decks, Collection, Wishlist, Friends | fine | fine (sidebar) |
| Collapse sidebar | not there | fine |
| Account button | menu closes again | not tried |
| Sync now | synced, then the deck under the menu opens | fine |
| Account Information, Sign out (menu) | dialog stays | dialog closes again |
| Privacy notice, What's new (menu) | fine | fine |
| View trades | fine | not tried (no trades waiting for R) |
| Dismiss (banner) | fine | not tried |
| Undo in a notice, no sheet open | 130 ms fine; **250 ms: undone, then the theme switches** | not tried |
| Sign in button | dialog closes again | dialog closes again |
| Sign out (question) | 250 ms: signed out, then the sign-in dialog opens | 250 ms: fine |
| Create account (dialog) | 130 ms: one account | not tried |
| Sign in (dialog) | not tried | 250 ms: fine |
| Email me a sign-in link | 250 ms: one email | not tried |
| Choose a username, Not now | 250 ms: opens Friends | not tried |
| Change username (button), Save | fine | not tried |
| Price switch | on, off, as for any switch | not tried |
| Save password | 250 ms: saved once | not tried |
| Set a new password, by email | not tried | 250 ms: two emails, the first was already sent |
| Oh, cool! | not tried | 250 ms: fine |
| Delete account and data (button) | question stays | not tried |
| Delete account (question) | 250 ms: deleted once | not tried |

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P1 | broken | Own and friends' Collection, Decks, Wishlist · 390 | Filters sheet, Show n cards (H-2177) | a) Sort or search, wait a second, then Filters, choose one, Show. b) Or Filters, Unit, Show; Filters again, Common, Show | The chosen filter is applied (SEARCH-053) | The sheet says "Show 2 cards", closes, and the filter is gone: address, chip and count stay as they were, also after a reload. **Not only the first one: every second Show is lost**, with a wait of 5 seconds too. It also hits a friend's three lists. A filter chosen at once after typing is applied; on Decks the typed text was then lost (1 of 1). X and Back drop the choice on purpose. Likely cause, from the code: the page writes its address without the router knowing it; closing the next sheet makes the router go to that address and read the old filters again. It fits that lists which keep no address (guide, Add cards, Search for a card) are fine. Default: let the router know each address the page writes, and test two filters in a row | shell-filters-390-wishlist.jpg |
| 2 | P3 | layout | all pages · 390 with 200 % text | Sign-in dialog | Large text, open Sign in | Only the middle scrolls, Close stays | The whole sheet scrolls too: two scroll bars side by side (frame 1,005 px in 758). Same kind as H-2138; here the hidden text "Opens in a new tab." sticks out below. At normal text it is fine, also at 390 x 664 and 320 x 640. Default: solve it with H-2138, in the shared dialog frame | shell-signin-390-200.jpg |
| 3 | P3 | spec-drift | Account Information, Sign out · 390 | Show TCGplayer prices, not saved yet | Offline, switch prices off, go online while the server can't be reached, open the account menu, then Sign out | "pushed later, like other pending changes" (SYNC-187 (e)), so counted in the chip and in the warning (SYNC-084, SYNC-090) | No chip and no warning: "Your data stays in your account." Signing out then would lose the choice (read from the code, not tried). Rare, and only this one setting. Default: count it as one pending change | none |
| 4 | P3 | ux | Account Information · 1440 | Set a new password | Press it twice, 250 ms apart | One email (UX judgement) | Two emails: the first was already sent when the second press came. Nothing is lost. Default: the button stays off while the first one is being sent, and for a moment after | none |

## Inventory additions
- Filters sheet · two filters in a row, a filter after a sort and after a search, on every list that keeps its filters in the address.
- Sign-in dialog · 390 with 200 % text.
- Notice with Undo · pressed twice with no sheet open (the theme button lies under it).
- Set a password · asked again after a reload.
- Friend's space, guide's Deck options, full editor's row menu · Back while open.
- Tab bar and sidebar · page pressed while offline, then again online.

## Could not test
- A server that can't be reached was made by blocking its requests: Sign out's Sync now then said "Syncing…" for over 20 seconds. How long it lasts for real was not measured.
- The chip for a deck change made while offline (only seen while online with the server blocked).
- What's new together with Set a password; autofill; a real on-screen keyboard; Safari and Firefox.
- "Some data couldn't be deleted", expired links, Google sign-in (off).
- Missing list's copy menu, import format and camera menu with Back.

## Good
- Set a password can't trap anyone: offline it says so, and both ways out work again once online.
- What's new never lies over another dialog and is quick to read as short rows.
- A swipe that starts on Undo never undoes anything.
- Sign out names the number of unsynced changes and offers to sync first.
- Deleting an account really leaves nothing behind, also not in the browser.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2177 | S1 | 1, every second filter from the phone sheet is lost (ID from the orchestrator) |
| H-2162 | S2 | 2, sign-in dialog at 200 % text: the whole sheet scrolls (goes with H-2138) |
| H-2163 | S3 | 3, price switch not counted as a pending change |
| H-2164 | S4 | 4, "Set a new password" twice sends two emails |

Rows for the board (the bookkeeper files them):

| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |
|---|---|---|---|---|---|---|---|---|---|
| H-2162 | P3 | builder | todo |  | ui-sweep 2026-12-26 | Sign-in dialog at 390 with 200 % text: the whole sheet scrolls as well as its middle, so there are two scroll bars side by side; the hidden text "Opens in a new tab." sticks out below. At normal text it is fine, also at 390 x 664 and 320 x 640. Default, proposed: solve it in the shared dialog frame, where H-2138 was the same kind of fault | At 390 with 200 % text only the middle of the sign-in dialog scrolls and Close stays in place; other dialogs look the same as before | 0 | [[07-Loop/UI Sweep/2026-12-26/Shell]] |
| H-2163 | P3 | builder | todo |  | ui-sweep 2026-12-26 | Switch "Show TCGplayer prices" off while offline, go online while the server can't be reached: the account menu shows no chip for the waiting change and Sign out gives no warning, though SYNC-187 (e) says it is pushed later like other pending changes. Signing out would then lose the choice (read from the code, not tried). Default, proposed: count it as one pending change (SYNC-084, SYNC-090) | With only this setting unsaved, the chip says "1 change not synced yet" and Sign out warns; both go once it is saved | 0 | [[07-Loop/UI Sweep/2026-12-26/Shell]] |
