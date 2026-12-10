---
tags: [ui, note, notices]
board: H-1057
status: decided (RJ 2026-12-09, chat, "YEAH THOSE DEFAULTS LOK GOOD"); build H-1081
updated: 2026-12-09
---
# Note H-1057: info notices and navigation

**Decided (RJ 2026-12-09, chat, verbatim: "YEAH THOSE DEFAULTS LOK GOOD"; now SYNC-087 and AC 114, SPEC-010 0.30.0):** an info notice that only answers a press on the
current page closes when the user leaves that page. Every other notice stays as it is now. Question for RJ:
[[Accounts and Sync]] Open question 26.

## What happens now

- Sweep finding 14 ([[07-Loop/UI Sweep/2026-12-09-2/Wishlist|UI Sweep 2026-12-09 Wishlist]], at 390; screenshot
  `wishlist-ready-390-notice-over-header.jpg`, not present in this worktree; this note relies on the
  finding text): "Your wishlist already has every missing card from Generated
  Open." follows to `/wishlist` (y 64 to 134) and covers the H1 and the Add cards button.
- This is what the spec asks for: an info notice stays until OK (SYNC-087), at the top, just under the header
  (SYNC-161 (a), (f)), over the page on phones ((h)). It can be closed with OK or, on phones, a swipe (SYNC-162).
- No notice code read for this note closes a snack bar on navigation (the trades sign-in banner, which is not a
  notice, closes on `/friends/trades`).

## Options

| Option | For | Against |
|---|---|---|
| 1. Leave as is | No change; OK and swipe already clear it | The message is about a page the user left and hides the new page's title and main button |
| 2. Close **every** info notice on navigation | One simple rule | Loses account and sync messages the user must see (signed out, account deleted, clock warning, lock and repair notices); swallows "Can't edit cards. This deck is locked.", which is raised as the app leaves `/edit` |
| 3. Close only **page-bound** info notices on navigation (**recommended**) | Fixes the finding; nothing important is lost; unmarked notices keep today's behaviour | Each call site has to be marked; amends SYNC-087's "stays until OK" for those |
| 4. Move the notice (for example over the app header row, Open question 23 (a)) | Page title stays readable | It still follows the user, and covers the wordmark and theme toggle; reverses part of RJ's H-671 position rule |
| 5. Push the page down, like the sign-in trades banner (SYNC-161 (g)) | Covers nothing | The page jumps when a notice opens and closes; it still follows the user; reverses H-671's floating notice for info; dialogs would need their own rule (RJ's H-971 words keep a phone dialog's layout still) |

A smaller variant for this one string: make it `success` (closes after 6 s). It still covers the new page for up
to 6 s and does nothing for the other page-bound messages.

## Which notices option 3 affects

**Close on leaving the page** (from the code, 2026-12-09):

| Where | Notice |
|---|---|
| Deck detail, Add to wishlist | nothing to add (the finding), and the blocked and unavailable reasons |
| Deck detail, Edit cards on a locked deck | "Can't edit cards. This deck is locked." (the page does not change) |
| Deck editor | ignored-tag-filter line; save refused because the deck is locked (the draft stays open) |
| Deck history | restore refused because the deck is locked |
| Lock toggle | "Can't lock. ..." |
| Wishlist, Add cards while blocked | the reason |

**Unchanged:**

- **Raised just before an automatic navigation:** opening `/decks/:id/edit` on a locked deck sends the user to
  Deck detail and then shows "Can't edit cards. This deck is locked." (DECK-123). It must not be page-bound, or
  closing on navigation would swallow it.
- **Account, sync and data events:** the sync engine's info notices (session lost, account deleted, merge and
  lock notices, clock warning), the copies migration and repair notices, partial-Undo lines, and "friend request
  gone".
- **Notices with an action:** Undo (deck deleted, which is raised as the app goes to `/decks`; wishlist, sharing,
  folder), View, Try again. Their timers and actions are untouched, including the live trade notices (10 s).
- **Success** (6 s) and **error** notices.

## Behaviour for builder, if RJ says yes

- "Leaves the page" means the **path** changes. A change of query or fragment only (filters, dialogs, tabs held
  in the query) does not close it.
- It closes only its own notice, never a newer one that replaced it.
- A page-bound result that arrives after the user has already left is not shown late over the new page, or closes
  at once.
- Closing this way performs no action and never moves focus. The text is still announced politely when it opens.
- All widths (*default, proposed*): the message is out of date at any width. The finding is at 390 only; desktop
  overlap was not checked. Alternative: phones only.

## Accept (reviewer)

390 and 1440: raise the nothing-to-add notice, open Wishlist, no notice shows and the H1 and Add cards are clear.
Staying on Deck detail it remains until OK. Open `/decks/:id/edit` on a locked deck: the lock notice shows on
Deck detail. Delete a deck: Undo still shows on `/decks`.
