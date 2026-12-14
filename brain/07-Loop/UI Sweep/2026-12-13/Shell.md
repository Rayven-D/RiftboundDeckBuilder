---
tags: [loop, ui-sweep]
area: shell
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: App shell and account

## Covered
- Routes: `/decks`, `/collection`, `/wishlist`, `/friends`, `/friends/trades`, `/decks/abc` (deep link), `/` (footer, title).
- Viewports: 1440x900 and 390x844, light (default) and dark (1440, expanded and rail), reduced motion (390, sign-in sheet).
- Accounts: A (menu, Account Information, username dialog errors, sign-in-first delete state, sign-out dialog, offline), B (20-character username `SweepBka7lrLongName2`, sidebar, tab bar and menu truncation, sign out), C (type-to-confirm delete, deleted for real), signed out (every gated panel, sign-in dialog form, sent, send again, different email).
- About 35 elements, about 75 scenarios. Probe at 1440 dark rail and 390: no overflow, no unnamed controls, no small targets (dialog buttons are 40 px tall with 48 px touch targets), no shell contrast hits, no duplicate ids.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | spec-drift | `/collection` · 1440 | Account menu sync status, offline | Signed in as A, go offline, open the account menu | Status "Offline" with "Changes are saved on this device" on the muted line (SYNC-084, SYNC-151 (3)) | Status still reads "Synced" with "8:13 PM", then "You're offline." under it. Sync now and Sign out are disabled correctly. "Synced" and "You're offline." together contradict each other | shell-menu-1440-offline.jpg |
| 2 | P2 | ux | any · 390 and 1440 | Delete dialog, field "Type delete to confirm" | Account C, Account Information > Delete account and data, type `Delete` | A phone keyboard capitalizes the first letter, so typing the word should still work (UX judgement; SYNC-095 says only "types `delete`") | `Delete` keeps **Delete account** disabled with no message (`  delete ` with spaces is accepted). The input has no `autocapitalize="off"` / `autocorrect="off"`, so on iOS and Android the first letter comes out capitalized and the user is stuck without a hint | shell-C-1440-delete.jpg |
| 3 | P3 | layout | `/decks` · 1440 and 390 | Dialog content bottom (DialogShell) | Open Account Information, the sign-in dialog (sent state) or the Delete dialog | Breathing room between the last line and the action bar's divider (Dialog Conventions) | `.app-dialog-content` has `padding-bottom: 0`; the last line ("…This can't be undone.", "For ages 16 and over. Privacy notice", "…within 5 minutes.") sits on the divider | shell-accountinfo-1440.jpg, shell-signin-1440-sent.jpg, shell-delete-1440.jpg |
| 4 | P3 | ux | `/decks` · 1440 | Account menu, Sync now | Click Sync now | Some sign that a sync ran (UX judgement; SYNC-151 (4) has no feedback rule) | Menu closes; no notice, no status change seen. The user can't tell if anything happened | shell-syncnow-1440.jpg |
| 5 | P3 | ux | `/decks` signed out · 1440 | Sign-in dialog, Send link with an invalid email | Type `notanemail`, click Send link | Say what's wrong (UX judgement; spec only fixes "disabledInteractive, no browser bubble") | Nothing happens, no message; the button only looks grey | shell-signin-1440.jpg |
| 6 | P3 | strings | gated pages signed out · both | Sign-in panel line | Open `/decks` signed out | A full sentence ending in a full stop, like every other message | "Sign in or create an account to start keeping track of your collections and decks" has no full stop and says "collections" (one collection per user). See Copy S4 | shell-decks-1440-signedout.jpg |
| 7 | P3 | ux | `/decks` signed out · 1440 | Sign-in dialog, sent state | Send a link | The sent message is the focus of the dialog (UX judgement) | The three-sentence intro stays above the sent message, so the dialog shows five paragraphs. See Copy SHELL-C1 | shell-signin-1440-sent.jpg |
| 8 | P3 | ux | `/decks/abc` signed out · 1440 | Back link "← Decks" | Open a deck URL signed out | One way back (UX judgement) | "← Decks" link sits right under the breadcrumb "Home > Decks > Deck detail", which already links to Decks. See Copy SHELL-C7 | shell-decks-abc-1440-signedout.jpg |

## Copy
| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| S3 | Sidebar eyebrow, all signed-in and signed-out pages, 1440 | "WORKSPACE" | Remove (confirmed: it labels four obvious nav items) | S3 |
| S4 | Sign-in panel, `/decks` `/collection` `/wishlist` `/friends` `/friends/trades` `/decks/:id` signed out, both widths | "Sign in or create an account to start keeping track of your collections and decks" | "Sign in to track your collection and decks." (confirmed; the same line shows on all six gated routes) | S4 |
| S6 | Sign-in dialog intro, both widths (4 lines on the phone sheet) | "Sign in to import your cards and decks. They're saved to your account, so you'll see them on any device you sign in on. New here? Signing in with your email creates your account." | "We'll email you a sign-in link. New here? That creates your account." (confirmed) | S6 |
| SHELL-C1 | Sign-in dialog, sent state, both widths | The S6 intro stays above "We sent a sign-in link to {email}. Open it on this device to finish signing in." | Hide the intro once the link is sent | new |
| S7 | Sign-in dialog, sent state | "We sent a sign-in link to {email}. Open it on this device to finish signing in." / "Didn't get it? Check your spam folder." | "We sent a link to {email}. Open it on this device." / "Not there? Check spam." (confirmed) | S7 |
| S7b | Sign-in dialog after Send again (visible and in the polite live region) | "We sent a new sign-in link to {email}. Open it on this device to finish signing in." | "We sent a new link to {email}." | S7 (adds the Send again variant) |
| S8 | Sign-in dialog fine print | "For ages 16 and over. Privacy notice" | Keep (required) | S8 |
| S10 | Sign out dialog, 1440 | "Your collection and decks stay in your account and are removed from this device. Sign in again to get them back." | "Your data stays in your account. Sign in to get it back." (confirmed) | S10 |
| SHELL-C2 | Account menu, 1440 and 390 | "Signed in as a-ka7lr@example.test" | "a-ka7lr@example.test" (the line under the username already reads as the account) | new |
| SHELL-C3 | Account menu offline, 1440 | "Synced" / "8:13 PM" / "You're offline." (and per spec it would be "Offline" / "Changes are saved on this device" / "You're offline.") | One line: "Offline. Changes are saved on this device." and drop "You're offline." from the menu | S15 (adds the duplicate) |
| S11 | Account Information, both widths | "Deletes your account and everything saved in it, on every device. This can't be undone." | Remove (the Delete dialog opens on top and says it again; both are visible at once, see shell-delete-1440.jpg) | S11 |
| SHELL-C4 | Account Information + Username dialog stacked, both widths | "Your friends see this name." shown in both dialogs at the same time | Keep it in Account Information only; Remove from the username dialog | S13 (adds the on-screen duplicate) |
| S12 | Delete dialog, both widths | "This deletes your account and the collection, folders, tags, decks, locks, wishlist and friends saved in it, including the copy on this device and on every other device that syncs it. This can't be undone." | "Deletes your account and all its data on every device. This can't be undone." (confirmed; keep "can't be undone") | S12 |
| SHELL-C5 | Delete dialog, sign-in-first state (sign-in older than 5 min), 1440 | S12 paragraph plus "To delete your account, sign out, sign in again, then choose Delete account and data within 5 minutes." | Keep only: "For your safety, sign out and sign in again, then delete within 5 minutes." (the S12 consequence line can go here since no delete button is shown) | new (S16 covers the notice form) |
| SHELL-C6 | Delete dialog field label | "Type delete to confirm" | Keep | new (checked) |
| S13 | Username dialog, Change username | "Your friends see this name." | Remove (see SHELL-C4); the "Choose a username" prompt variant was not seen | S13 |
| S14 | Username errors | "Use letters, numbers, spaces and . _ - ' only. No emoji." / "That username is taken. Try another." / "Enter a username." / "Use 20 characters or fewer." | "Letters, numbers, spaces and . _ - ' only." / Keep / Keep / Keep (confirmed) | S14 |
| SHELL-C7 | `/decks/:id` signed out, 1440 | "← Decks" back link + "Deck detail" + "Which cards you own and which you're missing." above the sign-in panel | Remove the back link above 40rem (breadcrumb has it) and the lede | E1 (adds the back link) |
| SHELL-C8 | `/decks`, `/collection` signed out | Page ledes "Decks you want to build. Cards you own are shown in full color." / "Every card you own." above the sign-in panel | Remove (as D1/C1); signed out the "shown in full color" line describes nothing on screen | D1, C1 |
| S1 | Footer on Home | Two Riot paragraphs (both say Riot doesn't endorse the project) | Keep (legal) | S1 |
| S2 | Footer off Home | "Not endorsed by Riot Games." | Keep | S2 |
| S21 | Browser tab on Home | "Rift Builder: import your Riftbound cards and see what you can build" | "Rift Builder" (confirmed) | S21 |
| SHELL-C9 | Notices seen | "You're signed in." / "Username saved." / "Your account and its data were deleted." | Keep (short) | S16 (the deleted line is already short; keep it rather than merge) |

## Inventory additions
- Delete dialog · "Type delete to confirm" field · case (`Delete` rejected, spaces accepted), phone autocapitalize, no hint while disabled
- Delete dialog · sign-in-first state · reached on A whenever the sign-in is older than 5 minutes (Cancel + Sign out)
- Sign-in dialog · Send again · polite live region carries "We sent a new sign-in link to {email}…"; "Use a different email" keeps the typed address
- Deck detail signed out · "← Decks" back link under the breadcrumb · desktop duplicate
- Account menu offline · status line next to "You're offline." · the two must agree
- Sign out (plain) · after confirming, no notice; focus lands on `main` · check against SYNC-090

## Could not test
- Sync error, paused, "Syncing…" and pending-chip states, session-lost and first-sync panel lines, failed first sync: needed a forced Firestore failure the emulators don't give on demand.
- Trade banner and Friends badge counts (1, 9+): no waiting trades or requests were set up for A in this pass.
- "Finish signing in" dialog (link opened on another device), spent/expired link notice.
- Notice swipe-to-dismiss (needs touch), notices with Undo / two actions (other areas).
- Unfinished deletion ("Try deleting again" / "Cancel deletion").
- Username "Choose a username" prompt and "no longer available" variants (no new account without a username in this pass).

## Good
- Focus returns correctly everywhere tried: username Cancel to "Change username", Account Information Escape to the account trigger, sign-in Escape to the Sign in button.
- Username validation strings match SYNC-153 to 155 exactly; the Change dialog selects the current name; the counter counts the emoji as one.
- Phone dialogs are bottom sheets with 48 px touch targets; reduced motion stops the sheet animation.
- "Username saved." shows above the open Account Information dialog without covering its controls (SYNC-161).
- Long 20-character username truncates cleanly in the sidebar and the tab bar, and the full name is in the accessible name and wraps in the menu.
