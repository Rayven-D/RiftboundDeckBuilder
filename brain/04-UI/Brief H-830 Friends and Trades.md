---
title: Brief H-830 - Friends, friend visibility and trades (design for H-831 copy, H-832, H-833, H-834)
status: ready (2026-12-04). Behaviour comes from RJ's words in the plan; everything else is the ui-engineer's recommendation, marked "default, proposed". SPEC-018 and SPEC-019 did not exist yet when this was written; where they disagree later, the specs win.
board: H-830 (brief); design input for H-831 (the "name taken" copy only), H-832 (friends, nav, badge), H-833 (hide controls, friend view), H-834 (trades)
source: "[[Plan Friends and Trades]] (RJ's words and the defaults he approved, 2026-12-04); [[Design Direction]] (Workspace redesign); [[Redesign Option B 2026-12-04]]; [[Critique Redesign B 2026-12-04]]; [[Dialog Conventions]]; [[Collection Components]]; [[Decks Components]]; [[Brief H-708 Wishlist]]; [[Brief H-698 Card Dialog Mobile]]; [[Accounts and Sync]] SYNC-150…156; [[Physical Copies and Folders]] SPEC-015; [[Wishlist]] SPEC-016"
date: 2026-12-04
tags: [ui, brief, rj-requested, friends, trades]
---

# Brief H-830: Friends, friend visibility and trades

> **H-1420 (RJ 2026-12-13, "Bugs + all copy as proposed"):** strings in this note that changed since: the account menu identity line is the address alone; offline the menu shows only the status "Offline. Changes are saved on this device."; the sidebar has no "Workspace" eyebrow.

> **Summary.**
> - **Where it lives:** a **Friends** item in the desktop sidebar, with a count badge for what is waiting for you. On phones it is a **Friends** item in the account menu, and the badge sits on the account tab's avatar (RJ: "a Friends tab with Trades inside it. On phones it goes in the account menu. A badge shows pending requests and trades.").
> - **The Friends page** (`/friends`) has two tabs, **Friends** and **Trades**. Friends holds the requests (accept, decline, cancel), the list (View, Trade, Remove) and **Add friend** by username. Trades holds "Waiting for you", "Waiting for Ana" and History.
> - **A friend's space** (`/friends/:uid/…`) reuses the Collection, Decks and Wishlist parts read-only, under a header that names the friend and says "Read-only". Decks show "2 cards hidden". Cards keep the lock band and deck band. Wishlist tiles show "2 Owned by you" and a **Trade** button when you can send the card.
> - **Hide** is a separate control from **Lock** everywhere: a menu item on decks, a switch in the folder dialog and in the card dialog. Hidden things are tagged "Hidden" (eye-off icon plus text). They are never darkened, because darkened already means "missing" in this app.
> - **The trade screen** is a full page with **Sending** and **Receiving** columns, pickers that show how many copies of each printing can be sent, a "sends nothing" checkbox on **each** side (a trade may be fully one-sided either way, and is labelled so for both people), then **Review** and **Send**. An incoming trade shows **Decline · Counter · Accept**.
> - It uses existing tokens only. One new small component pattern: the **attention badge**. The new icons are `group`, `person_add`, `swap_horiz`, `visibility_off`, `redeem` and `refresh`.
> - **RJ's answers on §11 (2026-12-04):** every default accepted except three, now designed in: **Ask for this card**, **Copy deck list** and **Add to my decks** in a friend's space (§5.2, §5.4), a **trades notice at the top on sign-in** with a button to the Trades tab (§2.4), and Collection's **Select mode** for hiding, moving and removing many cards at once (§6.5).
> - RJ approved the follow-up defaults in §11 (22–29) too and the requirements the specs should pick up are in §12.

## 0. How to read this brief
- **RJ decided** (his words, [[Plan Friends and Trades]], 2026-12-04): usernames unique; friends need a request and an approval; everything visible by default; decks, folders and single cards can be hidden; hide and lock are independent; friends see lock state and whether a card is locked or in a deck; friends see each other's wishlists with "X Owned by you"; trades only between friends, done physically, started from the friends list or from a wishlist card you own; Sending and Receiving columns, cards from the friend's collection; a "they send nothing" checkbox makes a gift; the friend gets a badge and must approve; accept updates both collections; on deny they can counter, back and forth until someone accepts; send rule "any copy except one in a locked deck"; nav "a Friends tab with Trades inside it", on phones in the account menu, badge for pending requests and trades. RJ also approved the plan's defaults: case-insensitive usernames after NFC; received cards land in Card Inbox; sent copies come from Card Inbox first, then folders, then unlocked decks (a deck that loses a copy shows it missing); accept re-checks and fails with a message; the receiver's wishlist counts down; duplicate usernames: the earliest account keeps the name; Friends needs a username.
- **RJ decided on this brief** (chat, 2026-12-04): "i agree with all defaults except" 9, 16 and 20. His words on those:
  - 9: "we will implement an "Ask for this card" and copying a desklist"
  - 16: "when someone logs in, a notice will popup at the top to notify of active trades and have an action button to navigate to the trades tab"
  - 20: "we can bulk select cards from collection. users will toggle "Select Mode"  and a checkmark will appear at the top left of the card or left on the list. Users can then hide, move, or remove from collection all selected cards"
  - So §11 items 1–8, 10–15, 17–19 and 21 are RJ-approved defaults. The details of 9, 16 and 20 were then put to him as §11 items 22–29, and he approved them all: "yep i'm good with everything" (chat, 2026-12-04). The brief has no open design questions left.
- **One-sided trades** (RJ (chat, 2026-12-04): "a trade can always be completely one sided. it just has to be clear to both parties"): either side may send nothing. §7.3 makes it explicit with a checkbox on each side and a **One-sided** label everywhere the trade shows.
- **Everything else here is *default, proposed*:** layout, copy, icons, placement, and the states RJ didn't describe. §11 lists the choices worth his eye.
- **Seen in the running app (dev server, 2026-12-04, dark, guest test data "Small"):** Collection, card dialog, Decks list, Deck detail and its More actions menu at 1440×900; Collection, card sheet and tab bar at 390×844; Home's wishlist example tiles. Screenshots (git-ignored): `.playwright-mcp/h830-collection-1440.png`, `h830-card-dialog-1440.png`, `h830-decks-1440.png`, `h830-deck-detail-1440.png`, `h830-home-wishlist-tiles-1440.png`, `h830-collection-390.png`, `h830-card-sheet-390.png`. Measured at 390: tab bar 65 px tall, five 76 px cells. Not seen: the signed-in account menu (test data has no signed-in state), Wishlist with entries (gated for guests).
- Examples use the friend name **Ana**. In the UI it is always the friend's username, as stored (not lower-cased).

## 1. Jobs
| Job | Success |
|---|---|
| "Let me add my playgroup" | Type a username, one request; they accept from their badge |
| "Does Ana have the Ion Arc I need?" | Open Ana, Collection, search; see her copies, and whether they're locked or in a deck |
| "Ana wants cards I have" | Ana's Wishlist shows "2 Owned by you" and a Trade button |
| "Swap 2 of mine for 1 of hers" | One screen, two columns, Review, Send; she accepts; both collections update |
| "Not that, this" | Counter opens the trade with her offer already filled in |
| "Don't show my tournament deck" | Hide it; it is tagged Hidden for me and gone for friends; its lock is untouched |

## 2. Navigation and the badge

### 2.1 Desktop sidebar (from 40rem)
```
 WORKSPACE
 [▦] Decks
 [▤] Collection
 [🔖] Wishlist
 [👥] Friends                 (3)   <- attention badge, right-aligned in the 240 px item
 [🏆] Tournaments
```
- **Position:** after Wishlist, before Tournaments (*default, proposed*; Decision §11.1). The `nav` array in `app.ts` gets `{ path: '/friends', label: 'Friends', icon: 'group' }`. The sliding active pill and `routerLinkActive` work as for the other items. Every `/friends/**` route (friend space, trades) keeps Friends active.
- **Signed out:** the item still shows and `/friends` shows the shared sign-in panel, like Collection and Wishlist (*default, proposed*).
- **Expanded:** the badge sits at the item's end, vertically centred, `margin-inline-start: auto`.
- **Rail** (68 px, or 5.5rem with captions on touch screens): the badge sits on the icon's top-right corner, offset `top: -6px; right: -8px` from the 24 px icon box. The tooltip reads "Friends · 3 waiting".

### 2.2 Phones (40rem and below): account tab and account menu
RJ: "On phones it goes in the account menu." The tab bar stays at five cells (Decks · Collection · Wishlist · Events · Account).
```
 tab bar, account cell (76 px at 390)          account menu (opens upward, as today)
      ┌──────┐                                 ┌──────────────────────────────┐
      │ (R)③ │  <- badge on the avatar's        │ rj                           │
      └──────┘     top-right corner             │ Signed in as …               │
        rj         label = username (SYNC-150)  │ Synced just now              │
                                                ├──────────────────────────────┤
                                                │ 👥 Friends               (3) │ <- new group
                                                ├──────────────────────────────┤
                                                │ Sync now                     │
                                                ├──────────────────────────────┤
                                                │ Account Information · Privacy notice · What's new │
                                                ├──────────────────────────────┤
                                                │ Sign out                     │
                                                └──────────────────────────────┘
```
- **Menu item:** `<a mat-menu-item routerLink="/friends">` with the `group` icon, the label "Friends", and the attention badge at the end. It gets its own group straight after the status group, because it is the only item the badge points to. That adds a **4th divider**, which SYNC-151 must allow (§12).
- **Shown on phones only** (*default, proposed*). On desktop the sidebar already has Friends; one entry per layout. The menu is one component, so the builder hides the item with the same 40rem query the shell uses (`display: none`, so it also leaves the accessibility tree).
- **Tab badge:** on the 28 px avatar, top-right, overlapping it by 6 px. With no username the tab shows the person icon and "Account", and no badge can appear (Friends needs a username, so no one can send you a request).
- **Active state:** while the route is under `/friends`, the **account tab** shows the active pill and `aria-current="page"` (*default, proposed*; otherwise no tab would be active on these pages).

### 2.3 Attention badge (new shared component, `app-attention-badge`)
- **Count** = incoming friend requests + trades waiting for you (`awaiting == me`). Outgoing requests and trades waiting for the friend don't count. It clears when you act (accept, decline, counter), not when you look (*default, proposed*, Decision §11.3).
- **Shape:** a pill, min 18 × 18 px, padding `0 5px`, `--font-size-xs` (12 px), weight 700, `tabular-nums`, line-height 18 px. It shows 1 to 9, then "9+". It renders nothing at 0 (no empty dot).
- **Colour:** fill `--color-danger`, text `--color-danger-contrast`, measured 7.65:1 (dark) and 7.07:1 (light). A 2 px ring in the colour of whatever is behind it (`--color-sidebar` in the sidebar and tab bar, `--color-surface-raised` in the menu) separates it from the teal avatar. That ring is needed: red on the teal avatar is only 1.12:1 (dark) and 1.29:1 (light) in luminance. Fill against the sidebar: 8.38 (dark), 6.24 (light); against the active pill: 6.29 / 5.89. Red is the usual "needs you" signal, and teal is already used for the avatar and the active item (Decision §11.2).
- **Never the only signal:** the number is text, and the accessible names below carry it.
- **Motion:** it appears with a 120 ms fade (`--dur-fast`, `--ease-out`). A changed number doesn't animate. Under reduced motion it just appears.
- **Accessibility:** the badge is `aria-hidden="true"`. Its meaning goes in the owner's accessible name through a visually hidden span: sidebar link "Friends, 3 waiting for you"; account tab "Account: rj, 3 waiting in Friends"; menu item "Friends, 3 waiting for you". Each name starts with the visible label (WCAG 2.5.3). There's no live announcement in the nav; the Friends page itself shows what is new.

### 2.4 Trades notice on sign-in (RJ, §11.16)
RJ: "when someone logs in, a notice will popup at the top to notify of active trades and have an action button to navigate to the trades tab".
```
            ┌──────────────────────────────────────────────────────────┐
  (top,     │ ⇄  You have 2 trades waiting for you.   [View trades] [✕] │
  centred)  └──────────────────────────────────────────────────────────┘
```
- **Where:** the app's existing notice, at the top and centred, in the place SYNC-161 gives it (`NOTICE_POSITION`, H-671; on phones over the top bar since H-1460). It is the `info` kind: no timer, polite, and it stays until the user acts (WCAG 2.2.1).
- **When:** once after a sign-in, and once per app session when the app opens already signed in, if at least one trade is **waiting for you** (`awaiting == me`) (*default, proposed*: RJ's "active trades" read as the ones you must act on, §11.22). Trades waiting for the friend don't trigger it. It isn't shown again in that session after it closes, and it doesn't show if the user is already on `/friends/trades`.
- **Copy** (*default, proposed*):
  - 1 trade: "Ana sent you a trade." For a counter-offer: "Ana sent you a counter-offer."
  - 2 or more: "You have 3 trades waiting for you."
  - Action: **View trades** (goes to `/friends/trades`, the notice closes). Close: an icon button `close`, accessible name "Dismiss".
- **Layout:** the `swap_horiz` icon (20 px, `--color-accent-text`) leads the text. Two buttons: View trades is a text button in the notice's action style; Dismiss is a 44 px icon button. Material's snack bar has one action, so this is a small custom notice body (`app-trade-notice`) opened with `openFromComponent` and the same options (*default, proposed*).
- **Phones:** same notice, full width minus the page gutter, under the safe area; the text may wrap to two lines, the buttons stay on the right.
- **Friend requests** don't get this notice (RJ named trades); the badge covers them (*default, proposed*, §11.23).
- **Focus:** the notice doesn't take focus; it's announced politely. View trades moves focus to the Trades tab's `h1` / tab.
- **Not shown:** signed out, no username, offline (no fresh count), or while the trade count is still loading (it waits for the first count, at most once).

## 3. Routes and breadcrumbs (*default, proposed*; the specs fix them)
| Route | Page | Breadcrumb (desktop) |
|---|---|---|
| `/friends` | Friends page, Friends tab | Home › Friends |
| `/friends/trades` | Friends page, Trades tab | Home › Friends › Trades |
| `/friends/:uid` | redirects to `/friends/:uid/collection` | |
| `/friends/:uid/collection` · `/decks` · `/wishlist` | friend space | Home › Friends › Ana › Collection |
| `/friends/:uid/decks/:deckId` | friend's deck detail | Home › Friends › Ana › Deck name |
| `/friends/trades/new?with=:uid[&card=:cardKey&printing=:id]` | new trade | Home › Friends › Trades › New trade |
| `/friends/trades/:tradeId` | one trade (review, read-only or history) | Home › Friends › Trades › Trade with Ana |
| `/friends/trades/:tradeId/counter` | counter-offer | Home › Friends › Trades › Counter-offer |

- The URL uses the friend's **uid**, not the username: names can change, and a uid keeps links and the browser history valid (Decision §11.4). The breadcrumb and `document.title` use the username ("Ana · Collection · Rift Builder").
- `app.ts` builds crumbs from the first segment plus the title. It needs a deeper trail here. The builder extends it to take crumbs from route data (`data: { crumbs }`) or a small resolver, so Friends › Ana › Decks › Deck name works.

## 4. Friends page (`/friends`, `/friends/trades`)

### 4.1 Layout
```
Desktop >= 64rem (content about 1130 px at 1440 with the sidebar open)
Home › Friends
Friends                                                            [👤+ Add friend]
Your username: rj  [⧉ Copy]
───────────────────────────────────────────────────────────────────────────────────
[ Friends (2) ][ Trades (1) ]                     <- tab row; counts = waiting for you
───────────────────────────────────────────────────────────────────────────────────
Requests                                                                     h2
┌─────────────────────────────────────────────────────────────────────────────────┐
│ (A) Ana         wants to be friends                       [Decline] [Accept]     │
│ (M) Mika        request sent                              [Cancel request]       │
└─────────────────────────────────────────────────────────────────────────────────┘
Your friends · 4                                                             h2
┌─────────────────────────────────────────────────────────────────────────────────┐
│ (B) Bo          ⇄ Trade waiting for you                   [View] [⇄ Trade] [⋮]   │
│ (K) Kai                                                   [View] [⇄ Trade] [⋮]   │
└─────────────────────────────────────────────────────────────────────────────────┘

Phone < 40rem (390)
Friends                                    (👤+)   <- icon-only, 44 × 44, "Add friend"
Your username: rj  [⧉]
[ Friends 2 | Trades 1 ]                            <- full-width segmented track
Requests
(A) Ana · wants to be friends
    [Decline]            [Accept]                   <- second line, two equal buttons
Your friends · 4
(B) Bo                              [⇄] [⋮]         <- row taps to View; 44 px icon buttons
    Trade waiting for you
```
- **Header band** (the shared `.page-header`, `.page-title-row`, `.page-actions`): `h1` "Friends"; **Add friend** is a filled button with `person_add` (icon-only on phones, accessible name "Add friend"). Under the title, `.page-lede`: "Your username: **rj**" with a text button **Copy** (`content_copy`, accessible name "Copy your username"; notice "Username copied."). People need your exact name to add you, so it sits where you look first (*default, proposed*).
- **Tabs:** a tab nav (`nav` with links, `aria-current="page"`), styled like the Card / List segmented track ([[Redesign Option B 2026-12-04]] §7; `--radius-control` track, `--radius-control-inner` segment). Each label takes a plain-text count of what is waiting for you, "Friends 2", which disappears at 0. The accessible name is "Friends, 2 waiting". These are routes, not a `tablist`, so Back and deep links work.
- **Rows:** one shared row look on a 14 px panel (`--radius-lg`, 1 px `--color-border`), rows `min-height: 56px`, a 1 px `--color-border` between rows, padding `--space-3 --space-4`. Avatar: a 32 px circle with the initial (first grapheme, upper-cased, as SYNC-150 b), on `--color-surface-raised` with `--color-text`. It's neutral on purpose, so a friend never looks like "you" (your avatar is teal). The name is `--font-size-md`, weight 600, one line with an ellipsis (the full name is in the row's accessible name). The secondary text is `--font-size-sm`, muted.
- **Row actions:** desktop, `.button` outlined (40 px on a mouse, 44 on touch, `--radius-control`): **View**, **Trade** (`swap_horiz`), then a 44 px `more_vert` icon button (accessible name "More for Bo") holding **Remove friend**. On phones the whole row is a link to the friend's space. Trade and ⋮ are 44 px icon buttons ("Trade with Bo", "More for Bo") and stop the row click.
- **"Trade waiting for you"** on a friend row: a chip (`swap_horiz` 14 px + text, outlined `--color-border-strong`, `--radius-sm`, `--font-size-xs`) that links to that trade. Only for trades waiting for you; trades waiting for the friend show nothing here.
- **Order:** incoming requests (newest first), then outgoing; friends A to Z (`localeCompare`, base sensitivity). No search field at first (*default, proposed*; add one when a list passes about 20, a later item).

### 4.2 Requests
| Row | Secondary text | Actions | Result |
|---|---|---|---|
| Incoming | "wants to be friends" | **Decline** (text), **Accept** (filled) | Accept: the row moves to Your friends; notice "You and Ana are now friends." Decline: the row leaves; notice "Request declined." No confirm for either (both are easy to redo: Ana can send again, and you can remove a friend) |
| Outgoing | "request sent" | **Cancel request** (text) | the row leaves; notice "Request cancelled." |
- While a call runs, the pressed button shows the existing button progress state (`aria-disabled`, label unchanged), and the row's other buttons are `aria-disabled`.
- **Focus after a row leaves:** the same button in the next row, else the previous row, else the section `h2` (`tabindex="-1"`). The Requests section is removed when empty, so focus then goes to the "Your friends" heading.
- **Failure:** the row stays, and an inline error under it reads "Couldn't accept the request. Check your connection and try again." (or decline / cancel). If the request has already gone (Ana cancelled it), the row leaves and the notice reads "That request was cancelled."

### 4.3 Add friend dialog
`DialogShell`, **small** (28rem), `form` mode; the phone bottom sheet comes from `AppDialog` ([[Dialog Conventions]]).
```
Add friend
Username
[ ana                         ]   3 / 20
Type their exact username. Capital letters don't matter.
                                   [Cancel] [Send request]
```
- Field: `autocomplete="off"`, `autocapitalize="none"`, `spellcheck="false"`, Enter submits, with the SYNC-153 counter. It's checked with the SYNC-153 rules first, so obviously impossible names never reach the server.
- **Errors** (under the field, `--color-danger`, `aria-describedby`, the field gets `aria-invalid`; Send stays enabled and pressing it shows the error, as in SYNC-155):

| Case | Message |
|---|---|
| empty | "Enter a username." |
| not a possible username, or no account has it | "No one has that username. Check the spelling." |
| your own name | "That's your username." |
| already friends | "You're already friends with Ana." |
| you already sent one | "You already sent Ana a request." |
| Ana already sent you one | no error: the request is accepted, the dialog closes, and the notice reads "Ana had already sent you a request. You're now friends." (*default, proposed*, §11.13) |
| offline | Send is `aria-disabled`, with "You're offline." above the buttons (SYNC-081 pattern) |
| network or server failure | "Couldn't send the request. Check your connection and try again." |
- **Success:** the dialog closes, an outgoing row appears in Requests, focus goes to **Add friend**, and the notice reads "Request sent to Ana."

### 4.4 Remove friend
`ConfirmDialog`, danger, focus on the way out:
- Title "Remove Ana from your friends?"
- Body "You'll stop seeing each other's cards, decks and wishlists. Open trades between you are cancelled." (The cancelling is *default, proposed*, §12.)
- Buttons **Cancel** · **Remove friend** (filled, danger). Notice: "Ana removed from your friends." No Undo, because the friendship is gone on both sides. Ana isn't told; her row just goes.

### 4.5 Trades tab (`/friends/trades`)
```
Waiting for you                                                              h2
│ (A) Ana · Counter-offer · 2 h ago        You get 2 · You give 3      [Review]   │
│     [art][art] → ← [art][art][art]                                             │
Waiting for Ana / for others                                                  h2
│ (B) Bo · Sent Dec 3                      You get 1 · You give 1   [View] [Cancel trade] │
History                                                                      h2
│ (K) Kai · ✓ Accepted · Dec 1             You got 2 · You gave 0 (gift)           │
│ (A) Ana · ⦸ Declined · Nov 30            …                                       │
[Show older trades]
```
- **Sections:** "Waiting for you" (`awaiting == me`), "Waiting for friends" (open, `awaiting == them`), "History" (accepted, declined, cancelled; newest first, the first 20, then **Show older trades**). An empty section is left out. If all three are empty, the empty state in §9 shows.
- **Row:** avatar, the friend's name, the round ("New trade" for round 1, "Counter-offer" from round 2), and a relative time (`<time datetime>`, the full date in `title`). The summary is always from your side: "You get 2 · You give 3"; a gift to you reads "You get 2 · gift", a gift from you "You give 2 · gift". On desktop an art strip follows: up to 3 thumbnails per side (32 px wide, `--card-aspect-ratio`, lazy, `alt=""` because the summary carries the names), then "+2". There's no art strip on phones.
- **Status in History:** text plus icon, never colour alone: "Accepted" (`check_circle`, accent text), "Declined" (`block`, muted), "Cancelled" (`close`, muted).
- **Actions:** Waiting for you: **Review** (filled) opens `/friends/trades/:id`. Waiting for friends: **View** (outlined) and **Cancel trade** (text, ConfirmDialog §7.6). History: the whole row opens the read-only trade.
- The whole row is a link where there's one main action. Buttons inside stop the row click. On phones, rows stack: the name line, the summary line, then the actions.

## 5. A friend's space (read-only)

### 5.1 Header and sub-navigation (one component, `app-friend-header`)
```
← Friends
(A) Ana  [👁 Read-only]                                     [⟳] [⇄ Trade with Ana]
You see what Ana shares. Updated 2:14 PM
[ Collection ][ Decks ][ Wishlist ]
```
- `app-back-link` "Friends". `h1` is the username, with the 32 px neutral avatar before it. The **Read-only** tag comes from the deck tile's `.tag` style, with the `visibility` icon at 14 px.
- **Lede:** "You see what Ana shares." then the muted "Updated 2:14 PM". The view is fetched once per session (`getFriendView`, cached, plan risk "read cost"). **Refresh** is a 44 px icon button (`refresh`, accessible name "Refresh Ana's cards") that fetches again. While it runs, its icon spins at `--dur-slow` per turn, or holds still under reduced motion with `aria-busy` on the region.
- **Trade with Ana:** a filled button (`swap_horiz`); on phones a 44 px icon button with that name.
- **Sub-nav:** the same segmented tab-route track as §4.1: Collection · Decks · Wishlist, with no counts.
- **Making clear it's not your space:** (1) the friend's name is the `h1` and in the breadcrumb and title; (2) the Read-only tag; (3) the Friends nav item stays active, not Collection, Decks or Wishlist; (4) no edit affordances anywhere: no Move, Delete, Remove, Lock toggle, Edit cards, Add, New folder, FAB, stepper or multi-select. The colour isn't changed (no tinted page), because the tokens already carry meaning.

### 5.2 Collection (`/friends/:uid/collection`)
- It reuses the Collection page layout, with the place rail at the left from 64rem (the sheet on phones), the search and filters, and the grid of `app-collection-tile`.
- **`app-place-rail`** gets a `readOnly` input: no **New folder** row and no folder actions. Rows show Master collection, Card Inbox, In decks and Ana's **visible** folders. Hidden folders and their copies aren't sent (server-side), so they leave no trace (*default, proposed*, §11.18).
- **Tiles:** as today, with the `×N` badge, the **lock band** ("2 of this card locked in Jinx Aggro") and, in Master and In decks, the **deck band** ("2 in Jinx Aggro"). Those are RJ's "locked" and "in a deck" markers; the existing text works for a friend because it names the deck, not "your deck". Deck names in bands are only Ana's **visible** decks. Copies in hidden decks are left out of every count.
- **Count line:** "Ana has 375 copies of 50 cards" (it replaces "375 copies of 50 cards").
- **Card dialog / sheet** (`app-card-dialog`, new input `mode: 'own' | 'friend'`, default `'own'`). In friend mode:
  - Lead: "GNA-001 · 1 copy" as today; a muted line under it, "You own 2 of this card", or "You don't own this card".
  - "Ana owns 6 across all printings", with printing rows that switch the printing in place as today.
  - "Where Ana's copies are": place rows **without** Move buttons. Deck rows link to `/friends/:uid/decks/:deckId`. Locked rows keep the `lock` icon + "Locked".
  - **Ask Ana for this card** (RJ, §11.9): a filled button with `swap_horiz` in the lead block, under "You own 2 of this card". It opens a new trade with Ana, `/friends/trades/new?with=:uid&ask=:printing`, with **this printing ×1 in Receiving** and Sending empty, ready for you to add what you offer, or tick **I send nothing** to ask for it as a one-sided trade (§7.3). Accessible name "Ask Ana for Ashen Warden (GNA-001)".
    - Shown only when Ana has at least 1 copy of the shown printing she can send (not in a locked deck). If every copy is in her locked decks, the button is replaced by a muted line with the `lock` icon: "Ana's copies are all in locked decks." Switching printing in the dialog updates it.
    - On a tile there's no extra button (the tile stays one button that opens the dialog; *default, proposed*, §11.24).
    - Offline: `aria-disabled` with "You're offline."
  - Left out: Move…, Remove from folder, Delete from collection, "Decks that need this card", and the Hide switch (§6).
  - Stepping, Keywords, the ban label and art are unchanged.
- **Empty:** "Ana hasn't shared any cards yet." (the same text whether Ana has nothing or hid everything, §9).

### 5.3 Decks (`/friends/:uid/decks`)
- It reuses the Decks list grid of **`app-deck-tile`**. The tile hard-codes `routerLink` to `/decks/:id`, so it needs a `link` input (a commands array, default `['/decks', deckId]`).
- **Ownership on the tile** is Ana's own completion from her copies, the same numbers Ana sees (*default, proposed*, §11.6). It's computed only from the visible cards.
- **Lock:** the existing `app-lock-badge` "Locked". **Hidden cards:** a new line under the ownership line, `visibility_off` 14 px + "2 cards hidden" (`--font-size-sm`, muted; "1 card hidden"). It's in the link's description (`aria-describedby`). The number counts **copies** in the deck whose card Ana hid (§12).
- **Toolbar:** search and the ownership chips (All / Ready to build / Partly / None, in Ana's terms) and Sort. The **Lock** filter stays: "is this locked" is RJ's. No Add deck button, no FAB.
- **Hidden decks** aren't listed and leave no "1 deck hidden" trace (*default, proposed*, §11.18).

### 5.4 A friend's deck (`/friends/:uid/decks/:deckId`)
- It reuses Deck detail. The header band has the back link "Ana's decks", the deck name, the format, the meta line and the ownership meter. Where the lock toggle is, a static `app-lock-badge` shows "Locked" (or nothing). There's no Edit cards and no lock toggle.
- **More actions (⋮)** (RJ, §11.9: "copying a desklist"; and 2026-12-04: "along side "copying a deck list" we should have a "add to my decks" that copies over that deck list to ours") holds two items, **Copy deck list** then **Add to my decks**.
- **Copy deck list** (`content_copy`), the same text format as your own deck's Copy deck list (`copyDeckList()`), built from the **visible** cards only. Notice: "Deck list copied." When cards are hidden: "Deck list copied. 2 hidden cards aren't in it." (`success`, 6 s). If the clipboard is refused, the existing Copy deck list failure path applies.
- **Add to my decks** (RJ; icon `library_add`): saves a copy of Ana's deck as a new deck of yours, the way **Duplicate** does for your own decks (`duplicateDeck`). The rest is *default, proposed* (§11.29):
  - **What's copied:** the deck's name, format, legend, champion, main deck, rune pool and sideboard, **visible cards only**. The copy is yours: **unlocked**, **shown to friends** (not hidden), with no version history from Ana. Your ownership view then works it out from **your** copies, like any deck of yours.
  - **Name:** "Jinx Aggro (from Ana)", cut to the deck-name limit like Duplicate's " (copy)". A name you already use is fine (decks can share names today).
  - **No confirm** (it only adds; you can delete it). The item shows progress while saving.
  - **Notice:** "Added to your decks." with the action **Open** (goes to `/decks/:newId`), `success`, the same as Duplicate's "Deck duplicated." / Open. With hidden cards: "Added to your decks. 2 hidden cards weren't copied." and the deck simply has fewer cards (its ownership and legality show it as short).
  - **Failure:** "Couldn't add the deck. Nothing was changed. Try again." (the existing save-failed wording). Offline: the item is `aria-disabled` with "You're offline." The deck limit, if one applies, uses its existing message.
  - **Signed-in rule:** your own deck is written like any other (SYNC-126 major action).
- Both actions live on the deck page only; the friend's Decks list tiles stay a plain link with no menu (*default, proposed*).
- **Hidden cards:** in the meta line after the source, `visibility_off` + "2 cards hidden by Ana" (muted). The section counts and the meter count only visible cards. The hidden card's name never shows.
- Card tiles keep the ownership fill (Ana's holdings), the ban label and the state chip. The card panel / sheet opens read-only: no per-card lock control, no Add to wishlist, no Fill with free copies. The **Missing** tab stays (it shows what Ana still needs, which helps you offer a trade).
- Deck stats stay (no meta statistics are involved: these are the deck's own counts).

### 5.5 Wishlist (`/friends/:uid/wishlist`)
```
┌──────────────┐
│     art      │   app-wishlist-tile, full colour, unchanged
└──────────────┘
Hextech Ray
Want 2
[▤ Needed for 2 decks]          <- Ana's visible decks only
[✓ 2 Owned by you]              <- new chip; only when you own at least 1
[⇄ Trade]                       <- outlined, full tile width; only when you can send at least 1
```
- **"X Owned by you"** (RJ's wording, kept as written): a chip with `check_circle` 14 px + "2 Owned by you", styled like `app-needed-for-chip` but with a 1 px `--color-accent` outline and `--color-accent-text` text (accent text on the surface: 8.69 dark, 5.47 light). The count is your copies of that card: all printings for an "Any printing" entry, that printing for a picked one. It counts every copy you own, locked or not (*default, proposed*, §12). At 0 there's no chip.
- **Trade** (new `trade` output on the tile, or projected content under it; the tile stays one button for details): outlined `.button`, `swap_horiz`, full tile width, 40 px on a mouse, 44 on touch. Accessible name "Offer Hextech Ray to Ana". Shown only when you have at least 1 sendable copy (not in a locked deck). If you own it but every copy is locked, there's no button, and a muted line under the chip reads "All in locked decks".
- **Trade pre-fill:** it opens `/friends/trades/new?with=:uid&card=…&printing=…` with that card in **Sending**, count = min(Ana's want, your sendable copies). For an Any entry the printing is the first sendable printing in the RJ-approved order (Card Inbox, folders, unlocked decks) (*default, proposed*).
- **Details** (sidebar from 64rem, centred dialog on tablets, sheet on phones; [[Brief H-708 Wishlist]] §4) take a `readOnly` input: "Ana wants 2" as text (no stepper), the printing as text (no select), "Needed for" with links to Ana's decks, and "You own 2" with the same **Trade** button. There's no Remove from wishlist.
- **Empty:** "Ana's wishlist is empty."

### 5.6 States in a friend's space
| State | What shows |
|---|---|
| Loading (first fetch) | the page's own skeleton in its real layout (tiles / deck tiles), revealed after 200 ms (`skeleton-delayed`) |
| Refreshing | the content stays; the Refresh icon is busy; "Updated …" changes when done |
| Fetch failed | inline alert (the warning style): "Couldn't load Ana's cards. Check your connection and try again." [Try again] |
| No longer friends (the call is refused) | empty state: h2 "You're no longer friends with Ana", text "You can't see Ana's cards anymore.", button **Back to Friends** |
| Offline, nothing cached | "You're offline. Ana's cards will load when you're back online." |
| Offline, cached | the cached view, with "Updated 2:14 PM · You're offline" in the lede; Trade `aria-disabled` with "You're offline." |
| Card data not loaded | the Collection card-data-unavailable state (COLL-090) |

## 6. Hide controls (your own app)

### 6.1 The rule on screen
- **Hide and Lock are separate controls with separate tags**, and neither changes the other. A deck can be **Locked** and **Hidden**, either one, or neither. Copy never says "private" and never mentions the lock next to hide.
- **The Hidden tag** (new `app-hidden-badge`, a sibling of `app-lock-badge`): `visibility_off` 14 px + "Hidden", `--font-size-sm` weight 600, `--color-text-muted`, 1 px `--color-border-strong` outline, `--radius-sm`, `min-height: 24px`. Its accessible text is "Hidden from friends" (visually hidden suffix). It's plain text with no role.
- **Hidden things are never dimmed or desaturated.** In this app darkened art means "missing" (SPEC-005), so dimming would say the wrong thing.
- **Default:** everything is shown (RJ). Hiding works without a username or any friends, so people can set it up first (*default, proposed*).
- **Feedback:** each toggle shows a notice: "Hidden from friends." / "Shown to friends." (6 s, polite, SYNC-087 style). There's no Undo, because the toggle itself undoes.

### 6.2 Decks
- **Deck detail → More actions (⋮):** a new item **Hide from friends** (`visibility_off`) / **Show to friends** (`visibility`), after Rename and before Version history (*default, proposed*; a title-row toggle next to the lock would put two look-alike icon toggles side by side, §11.8).
- **Where it shows:** Deck detail meta line `[🔒 Locked]` `[👁 Hidden]` (the Hidden tag after the lock, when hidden). Decks list tile: the Hidden tag in the `.ownership` row after `app-lock-badge`. The tile's accessible description gains "Hidden from friends".
- **Decks list filter:** none in v1 (*default, proposed*).
- **What it means for friends** (helper text in the menu item's tooltip, plus the notice): "Friends won't see this deck or the cards in it." The deck's copies also leave Ana's view of your collection (plan: "hidden deck → its copies leave the collection").

### 6.3 Folders
- **New folder / Edit folder dialog** (`folder-dialog.ts`): a second `mat-slide-toggle` under "Use cards in this folder for decks": **Hide from friends**, off by default, with the help line "Friends won't see this folder or the cards in it." Same layout as the existing switch and its help line.
- **Place rail row:** a 16 px `visibility_off` glyph after the name, beside the existing `block` glyph (both can show). The row's accessible name gains ", hidden from friends" ("Main binder, 612 copies, not used for decks, hidden from friends").
- **Card Inbox, Master collection and In decks** can't be hidden (they aren't folders; hide single cards instead; *default, proposed*, §11.19).

### 6.4 Cards
- **Collection card dialog / sheet** (own mode): a new section after "Where your copies are", `h3` "Friends", with a `mat-slide-toggle` **Hide this card from friends**. Help line: "Hides every printing of Ashen Warden 1, in your collection, decks and wishlist." (Card-level hiding: §11.7.) The sheet's section style follows H-698 S3.
- When hidden, the Hidden tag also sits in the lead block next to the printing line, so it shows without scrolling.
- **Collection tile:** a 24 px round badge top-left on the art (the `--lock-scrim` circle, white `visibility_off` 16 px), like the multi-select check. In multi-select mode the check takes that corner, so the badge hides. Tile accessible name gains ", hidden from friends". The same badge shows on every printing of the card.
- **Deck detail card tiles:** no badge (*default, proposed*: hiding is managed in Collection; the deck's own view stays uncluttered).
- **Bulk hide:** Collection's Select mode (§6.5, RJ §11.20).

### 6.5 Select mode in Collection (RJ, §11.20)
RJ: "users will toggle "Select Mode"  and a checkmark will appear at the top left of the card or left on the list. Users can then hide, move, or remove from collection all selected cards". This **extends COLL-118 / COPY-024** (today: Select in Card Inbox and folders, with Move to… only).
```
 toolbar:  [☑ Select]                         (pressed = Select mode on)

 grid tile                list row (where a list shows)
 ┌──────────┐             ┌─────────────────────────────────────┐
 │☑   art   │             │ ☑  [art] Ashen Warden · GNA-001  ×2 │
 └──────────┘             └─────────────────────────────────────┘

 selection bar (sticky, bottom of the page; above the tab bar on phones)
 3 cards selected · 7 copies     [Cancel]  [👁 Hide from friends] [Move to…] [🗑 Remove from collection]
```
- **The toggle:** the existing **Select** toolbar button (`checklist`, `aria-pressed`). RJ calls it "Select Mode": the button label stays **Select**, and while on it reads **Done** (*default, proposed*, §11.26). Escape or Cancel leaves it; leaving clears the selection.
- **The check:** on a grid tile, the existing 24 px check box at the **top left** of the art (44 px hit area). In a list row (any Collection place shown as rows), a 24 px check box at the **left** of the row, before the art. The tile's Hidden badge (§6.4) gives way to the check in Select mode. Space toggles the focused tile or row; clicking the tile toggles it instead of opening the dialog.
- **Where it's available:** every place, Master collection and In decks included (today only Card Inbox and folders) (*default, proposed*, §11.27). Which actions work depends on the place:

| Action | Card Inbox, folders | Master collection, In decks |
|---|---|---|
| **Hide from friends** / **Show to friends** | ✓ | ✓ |
| **Move to…** | ✓ (COPY-024 as today) | `aria-disabled`: "Pick Card Inbox or a folder to move cards." |
| **Remove from collection** | ✓ | `aria-disabled`: "Pick Card Inbox or a folder to remove cards." |

  Move and Remove need a clear From place, which is why COLL-118 limited Select. Hide works by card, so it works anywhere.
- **Hide from friends:** hides every selected card by name (all printings, §11.7). The button reads **Show to friends** when every selected card is already hidden, otherwise **Hide from friends** (a mix gets hidden). No confirm (it's undone the same way). Notice: "3 cards hidden from friends." / "3 cards shown to friends." Selection mode stays on, so more actions can follow.
- **Move to…:** unchanged (COPY-024). After it, selection mode ends, as today.
- **Remove from collection:** a `ConfirmDialog`, danger. Title "Remove 3 cards from your collection?" Body "7 copies will be deleted from Main binder. This can't be undone." Buttons **Cancel** · **Remove 7 copies** (danger). Focus starts on Cancel. It removes the selected printings' copies **in the current place only**, like Delete from collection (COPY-073) on each. Notice: "7 copies removed." Then selection mode ends (*default, proposed*: whether Undo is offered follows COLL-054, §11.28).
- **Selection bar on phones:** text on its own line ("3 selected · 7 copies"), then the buttons in a row: Hide and Remove become 44 px icon buttons with their full accessible names, Move to… keeps its label, Cancel stays text. The bar sits above the tab bar and the grid gets bottom padding so the last row isn't covered.
- **Accessibility:** the bar's count is `role="status"` (as today). Disabled actions use `aria-disabled` with the reason as a tooltip and `aria-describedby`, never silent `disabled`. Check boxes have the tile's name ("Select Ashen Warden, GNA-001").

## 7. Trade screen

### 7.1 Layout
```
Desktop >= 64rem
← Friends
Trade with Ana
(no lede; updated H-1423, 2026-12-13: "You hand the cards over in person. Nothing changes until Ana accepts." is removed, the Review dialog says it)
┌ Sending · 3 cards ──────────────────────┐ ┌ Receiving · 2 cards ────────────────────┐
│ [☐] I send nothing                       │ │ [☐] Ana sends nothing (a gift)           │
│ [+ Add your cards]                       │ │ [+ Add Ana's cards]                      │
│ ┌──┐ Ion Arc               [−] 2 [+] [✕] │ │                                          │
│ └──┘ OGN-012a Showcase · 2 available      │ │ ┌──┐ Storm Caller          [−] 1 [+] [✕] │
│ ┌──┐ Kiln Brawler          [−] 1 [+] [✕] │ │ └──┘ SGP-007 · 3 available              │
│ └──┘ GNA-020 · 1 comes from Jinx Aggro   │ │                                          │
└──────────────────────────────────────────┘ └──────────────────────────────────────────┘
                                                            [Cancel]  [Review trade]

Below 64rem: the columns stack (Sending, then Receiving), and a sticky action bar sits above the tab bar:
┌──────────────────────────────────────────┐
│ You give 3 · You get 2    [Review trade] │   <- 64 px, --color-surface-raised, top hairline
└──────────────────────────────────────────┘
```
- It's a **full page**, not a dialog: two lists, two pickers and a review step need the room, and the URL keeps a draft reachable with Back (*default, proposed*). The draft is kept in memory per route. Leaving with changes asks "Discard this trade?" (ConfirmDialog, **Keep editing** · **Discard**, danger), the editor's pattern (DECK-120).
- Columns: two `section`s, each an `h2` "Sending" / "Receiving" with the count in a muted suffix ("· 3 cards"). They're 14 px panels, side by side from 64rem, `grid-template-columns: 1fr 1fr`, gap `--space-5`. Below 64rem they stack.
- **The columns are always from your side.** Sending is what you give and Receiving is what you get, on a new trade, an incoming one and a counter (RJ's words for the columns).
- **Line** (`app-trade-line`): art thumbnail 40 px wide (`--card-aspect-ratio`, lazy, alt = card name), name (`--font-size-sm` 600, 2 lines max), printing label muted, and a source note (below). Then a stepper (`[−] n [+]`, 44 px buttons on touch, 36 on a mouse, accessible names "Fewer Ion Arc" / "More Ion Arc", the count in an `output`), and ✕ ("Remove Ion Arc"). The maximum is the sendable count for that printing; + is `aria-disabled` at the max with no help text (updated H-1423, 2026-12-13; it read "That's all Ana can send."; each line shows "3 available").
- **Source note under the line** (Sending only, *default, proposed*): from the RJ-approved order, which places the copies would come from. "From Card Inbox" is the quiet case. If any copy comes from a deck, the note reads "1 comes from Jinx Aggro", with the `warning` icon and `--color-warning` text, because that deck will show the card missing afterwards (RJ-approved rule).
- **Per printing:** one line per printing. Copies with no known printing read "Printing not specified".

### 7.2 Pickers ("Add your cards", "Add Ana's cards")
- They reuse `app-card-search` in **add mode** ([[Brief H-706 Search and Deck Editor]] A6): a dialog on desktop and tablet, the full-height sheet on phones. Title "Add your cards" / "Add Ana's cards". Results are **per printing**, full colour, from your collection or from Ana's visible collection.
- Each result shows the name, printing, and "2 available" (yours) or "Can send 3" (hers) (updated H-1423, 2026-12-13; was "2 of 3 can be sent" / "Ana can send 3"), plus **Add** (adds 1, keeps the picker open, polite status "Added Ion Arc."). A result already on the trade shows "On trade: 2".
- **Copies in a locked deck can't be sent** (RJ). Results show it, never hide it:
  - some locked: "1 available" with the chip "2 in locked decks" (updated H-1423, 2026-12-13; was "1 of 3 can be sent · 2 in locked decks");
  - all locked: **Add** is `aria-disabled`, the overlay reads "Locked" and the chip is the only other text, linked by `aria-describedby` (updated H-1423, 2026-12-13; the reasons "All 3 are in locked decks." / "All in Ana's locked decks." are removed). The result art stays full colour.
- The Owned filter group is off (everything listed is owned). Name search, Domain, Type and Set are on.
- Closing returns focus to the Add button that opened it.

### 7.3 One-sided trades: a "sends nothing" box on each side
RJ (chat, 2026-12-04): "a trade can always be completely one sided. it just has to be clear to both parties". RJ's earlier words: "they send nothing" makes a gift. So **either** side may be empty, and the screen makes that a deliberate choice, never an accident.
- **Two checkboxes**, one at the top of each column (`mat-checkbox`):
  - Sending: **I send nothing** (you ask Ana for cards and give nothing back).
  - Receiving: **Ana sends nothing (a gift)** (you give Ana cards for nothing).
- **Checked:** that column's list and its Add button give way to one muted line with the `redeem` icon: "You send nothing." / "Nothing" (updated H-1423, 2026-12-13; the sentence "Ana sends nothing. This is a gift." is removed). Any cards the list had are kept in memory and come back if it's unchecked (no confirm).
- **Only one can be ticked.** Ticking one while the other is ticked is `aria-disabled` with no help text (updated H-1423, 2026-12-13; it read "A trade needs cards on at least one side.").
- **Review trade** is enabled when each column has at least 1 card **or** its box is ticked. Pressing it otherwise shows, above the buttons, the message for the first empty column: "Add a card to send, or tick 'I send nothing'." / "Add a card from Ana, or tick 'Ana sends nothing'." (no silent disabled button).
- **"Clear to both parties"** (RJ): a one-sided trade carries a **One-sided** tag (the `.tag` style, `redeem` icon + text) and a plain sentence, everywhere it shows, for both people:

| Where | You send nothing (shown to you · to Ana) | Ana sends nothing (shown to you · to Ana) |
|---|---|---|
| Review dialog (§7.4), under the title | "Sending nothing back." | "A gift: nothing back." (both updated H-1423, 2026-12-13) |
| The trade page header (§7.5), next to the status | "You asked for these cards and send nothing back." · "Rj is asking for these cards and sends nothing back." | "You're giving these cards. Ana sends nothing back." · "A gift from Rj: you send nothing back." |
| Trades list row (§4.5) summary | "You give 0 · You get 2 (one-sided)" · "You give 2 · You get 0 (one-sided)" | "You give 2 · You get 0 (gift)" · "You give 0 · You get 2 (gift)" (updated H-1423, 2026-12-13: "You give" first everywhere; one chip per row) |
| Accept confirm (§7.5), first line of the body | — · "Rj sends nothing back. 2 cards leave your collection." | — · "Gift: 2 cards go to your Card Inbox." (updated H-1423, 2026-12-13) |
| The empty column on the trade page | "Nothing" with the `redeem` icon, never a blank panel | same |

  The words differ by direction on purpose: a gift to you is good news, a request with nothing back asks something of you, and both say so plainly (copy approved by RJ, chat, 2026-12-04: "yep loks good").
- **Ask for this card** (§5.2) opens a trade with Sending empty and **I send nothing unticked**, so you choose to offer something or tick the box.

### 7.4 Review and Send
`DialogShell`, **medium** (32rem); the phone sheet comes from `AppDialog`.
```
Send this trade to Ana?
You give (3)
  2 × Ion Arc · OGN-012a Showcase
  1 × Kiln Brawler · GNA-020 — comes from Jinx Aggro; that deck will be missing it
You get (2)                      (a one-sided trade drops its empty section and sentence; updated H-1423, 2026-12-13)
                                 (a one-sided trade also shows its §7.3 sentence
                                  and the One-sided tag under the title)
  1 × Storm Caller · SGP-007
Nothing changes until Ana accepts.      (updated H-1423, 2026-12-13: no Card Inbox clause)
                                                     [Back] [Send trade]
```
- **Send trade** shows the button progress state while it runs. On success, the page goes to `/friends/trades`, focus moves to the `h1`, and the notice reads "Trade sent to Ana."
- **Failure:** the dialog stays and reads "Couldn't send the trade. Check your connection and try again." If the server says a card is no longer available: "Some cards changed since you started:" plus a list, and **Back** returns to the screen with those lines marked (§7.7).

### 7.5 An incoming trade (`/friends/trades/:id`, waiting for you)
```
← Trades
Trade from Ana                                         Counter-offer · round 2 · 2 h ago
┌ Sending · 1 card ────────┐ ┌ Receiving · 2 cards ─────┐    read-only lines (no stepper, no ✕)
└──────────────────────────┘ └──────────────────────────┘
                                         [Decline] [Counter] [Accept trade]
```
- Buttons: **Decline** (outlined, danger text), **Counter** (outlined), **Accept trade** (filled, last). On phones they sit in the sticky bar: Decline and Counter on one row and Accept full width above them, so the main action is nearest the thumb.
- **Accept trade:** a ConfirmDialog (not danger; focus on Cancel):
  - Title "Accept Ana's trade?"
  - Body "3 cards leave your collection and 2 arrive in your Card Inbox." Plus a warning line for each deck that loses a copy: "Jinx Aggro will be missing 1 Kiln Brawler."
  - Buttons **Cancel** · **Accept trade**.
  - **Success:** the notice "Done. 2 cards in your Card Inbox." (updated H-1423, 2026-12-13; was "Trade done. 2 cards are in your Card Inbox."). If the wishlist counted down, the notice adds "1 card removed from your wishlist: you have it now." (updated H-1759, 2026-12-25) (the WISH-070s sentence). Then the client runs `syncNow()` and the page shows the trade in its History state.
- **Decline:** ConfirmDialog, danger. Title "Decline Ana's trade?" Body "The trade ends." (updated H-1423, 2026-12-13; it went on "Ana can send a new one, or you can counter instead."). Buttons **Cancel** · **Decline trade**. Notice: "Trade declined."
- **Counter:** opens `/friends/trades/:id/counter` (§7.6).
- **Waiting for Ana** (you sent it): the same page with the status "Waiting for Ana" and one action, **Cancel trade**. Its ConfirmDialog, danger, reads: "Cancel this trade?" / "Ana won't be able to accept it." / **Keep trade** · **Cancel trade**. Notice: "Trade cancelled."
- **Live changes** (`onSnapshot` on the trade): if Ana cancels, counters or the friendship ends while you're looking, the actions become `aria-disabled` and an alert (warning style, `role="status"`) says "Ana cancelled this trade." / "Ana sent a counter-offer." [Show it] / "You're no longer friends with Ana." Nothing changes under your pointer without that message.
- **History:** a read-only page with the status chip (§4.5) and a short list of rounds: "Round 1 · Ana offered · Dec 3", "Round 2 · You countered · Dec 3", "Accepted by Ana · Dec 4". The columns show the final round.

### 7.6 Counter-offer (`/friends/trades/:id/counter`)
- The same screen as §7.1, filled with the trade as it stands. Seen from your side, Sending is what Ana asked you for and Receiving is what Ana offered. In the stored trade the roles swap (you become the proposer); on screen nothing jumps sides, because the columns are always yours (RJ: "counter … goes back to the proposer"; the pre-fill and the viewer-relative columns are *default, proposed*).
- `h1` "Counter Ana's trade". No lede (updated H-1423, 2026-12-13; it read "Change what you send or what you get, then send it back to Ana."). Lines that changed from Ana's offer get a muted "changed" / "new" tag (text, not colour), so both people can see what moved.
- The Review title is "Send this counter-offer to Ana?" and the button is **Send counter-offer**. The notice: "Counter-offer sent to Ana."
- Each "sends nothing" box starts ticked when its column is empty in the trade as it stands. A counter may itself be one-sided either way (RJ, §7.3), with the same labels.

### 7.7 When a card is gone at accept time
RJ-approved: "Accepting re-checks availability, and fails with a message if a card is gone." Accept runs; if the re-check fails:
```
⚠ This trade can't go through anymore.
   • Ana no longer has 1 Storm Caller (SGP-007) to send.
   • You have only 1 Ion Arc (OGN-012a) you can send: 1 is now in a locked deck.
   Counter with what's left, or decline.                      [Counter] [Decline]
```
- It's an inline alert at the top of the trade (warning style, `role="alert"`, focus moves to it), plus the matching lines marked with the `warning` icon. The trade stays **waiting for you** (*default, proposed*, §12), so you can counter with what's left. Counter pre-fills with the amounts reduced to what can be sent now, and empty lines are dropped.
- Nothing has moved: the confirm dialog closes, and both collections are unchanged.
- If the trade itself has changed (Ana cancelled first), the alert reads "Ana cancelled this trade before you accepted." and no actions remain.

### 7.8 Trade entry points (RJ: "from the friends list or from a wishlist card you own")
1. The Friends list row: **Trade** opens an empty new trade with that friend.
2. A friend's wishlist tile or details: **Trade** opens it with the card in Sending (§5.5).
3. The friend space header: **Trade with Ana** (same as 1; *default, proposed*, it's the friends-list action in another place).
4. A friend's collection card: **Ask Ana for this card** opens it with that printing ×1 in Receiving (§5.2; RJ, §11.9).

## 8. Usernames (H-831 copy and SPEC-010 amendment input)
- **Change username** (SYNC-155) gains the error "That username is taken. Try another." under the field. Case-only differences of your own name are allowed ("rj" → "RJ" isn't "taken").
- The SYNC-152/154/155 line "Only you can see it." is no longer true. Proposed: "Your friends see it, and people use it to add you." In SYNC-154 the prompt text becomes "Your friends see it, and people use it to add you. You can change it any time in Account Information." (§12, RJ re-approves the privacy text in the plan anyway).
- **Lost a duplicate name** (migration; RJ-approved: the earliest account keeps it). At the next sign-in, the Choose username dialog opens with the title **Pick a new username**, the text "Someone else already uses “rj”. Pick a new username so friends can find you.", the field empty, and **Not now** · **Save**. Until a new name is saved, Friends shows the no-username state (§9). The old name's display in the account control is a spec question (§12).

> **Update H-1423, 2026-12-13 (RJ, chat: "Bugs + all copy as proposed"; the specs are the contract):** the in-text markers above are the strings this item changed. The same rows of the UI sweep Copy Review also apply to places below that are not marked one by one: friends empty list "No friends yet."; "Your username" and Copy on the Friends tab only; Remove friend text "You'll stop seeing each other's collections, decks and wishlists."; request errors "No one has that username.", "Couldn't send the request. Try again.", "{name} already asked: you're friends.", "50 requests waiting. Cancel one first."; friend header "Read-only" chip and Refresh only (no "Friend", no "As of"); a stranger or removed friend sees "You're not friends with {name}." (no name: "You're not friends."); trade totals "You give n · You get n" in every place; one chip ("Gift" or "One-sided") on a list row; History chips "Declined" / "Cancelled"; "From Card Inbox (3)" in place of "Taken from: Card Inbox 3"; the sign-in trades banner hidden on every `/friends/*` route. See [[Friends and Visibility]] 0.3.3 and [[Trades]] 0.1.20.

## 9. Empty, loading and error states (Friends page and trades)
| Where | State | What shows (deck-mark empty state, existing `app-empty-state`) |
|---|---|---|
| `/friends` | signed out | shared sign-in panel (the gate) |
| `/friends` | no username | h2 "Choose a username first", text "Friends find and add you by your username.", button **Choose username** (opens SYNC-155) |
| Friends tab | no friends, no requests | h2 "No friends yet", text "Add a friend by their username to see their cards and trade with them.", button **Add friend** |
| Trades tab | nothing at all | h2 "No trades yet" only (updated H-1423, 2026-12-13; the line "Start one from a friend in your list, or from a card on their wishlist." is removed) |
| either | loading (over 200 ms) | 3 skeleton rows in the panel (avatar circle + two bars), `skeleton-delayed` |
| either | load failed | warning alert "Couldn't load your friends. Check your connection and try again." [Try again] |
| either | offline | the last loaded list, with an alert "You're offline. Friends and trades need a connection." Every action is `aria-disabled` with "You're offline." |
| trade page | the trade doesn't exist / no access | the page's one `h1` "Trade not found" and the button **Back to Trades** (updated H-1423, 2026-12-13; the text "It may have been cancelled." and the extra `h1` "Trades" are removed) |
| trade screen | card data not loaded | the COLL-090 state; Add buttons `aria-disabled` with its reason |

## 10. Accessibility checklist (WCAG 2.1 AA)
1. **Names:** the badge text is in the owner's accessible name (§2.3), and the visible label comes first. Rows: "Ana, wants to be friends" (the row region `aria-label`), with button names that carry the friend ("Accept Ana's request", "Decline Ana's request", "Trade with Bo", "More for Bo"). Visible text "Accept" is in the name ("Accept Ana's request" contains "Accept").
2. **Not colour alone:** the badge (number), Hidden (icon + text), Locked (icon + text), trade status (icon + text), the deck-loses-a-copy warning (icon + text), the "changed" tags (text).
3. **Targets:** every action is at least 44 × 44 on touch (`.button` 44 px on coarse pointers; icon buttons 44). On a mouse the buttons are 40 px, as everywhere since Redesign B.
4. **Focus:** after a row leaves, focus moves to its neighbour (§4.2). Dialogs return focus to their opener. After Send or Accept, focus goes to the `h1` of the page you land on, or the alert (§7.7). Tab order on the trade screen: Sending (Add, lines), Receiving (gift box, Add, lines), the action bar.
5. **Status messages:** notices are polite (SYNC-087). Failure alerts are `role="alert"`. "Added Ion Arc." in pickers is a polite status. Live trade changes are `role="status"`.
6. **Steppers:** `output` for the count, `aria-disabled` + help text at the max (no silent disabled).
7. **Contrast** (measured with the WCAG formula on Redesign B tokens): badge text 7.65 / 7.07; badge fill vs sidebar 8.38 / 6.24; accent-text chip on the surface 8.69 / 5.47; muted text on the surface 6.48 / 6.40; `--color-border-strong` tag outline on the surface 3.70 / 3.55 (≥ 3:1 for a UI boundary).
8. **Reduced motion:** the badge fade, row removal and the refresh spin all rest; route changes follow the existing global block.
9. **Forced colours:** the badge gets `CanvasText` text, a `Canvas` fill and a 1 px `CanvasText` border; tags keep their borders.
10. **Language:** "1 card" / "2 cards", "1 copy" / "2 copies"; times use `<time>`.

## 11. Decisions for RJ (all *default, proposed*; RJ's words in §0 aren't reopened)
1. **Where Friends sits in the sidebar:** after Wishlist (proposed), or last after Tournaments.
2. **Badge colour:** red (`--color-danger`, proposed: the usual "needs you" signal, apart from the teal avatar) or teal.
3. **What the badge counts:** things waiting for you, which clear only when you act (proposed), or things you haven't looked at yet (needs "seen" tracking).
4. **Friend URLs use the account id** (proposed, stable when names change) or the username (readable, breaks on rename).
5. **Friends page:** two tabs, Friends | Trades (proposed), or one page with two columns on desktop.
6. **A friend's deck tiles show the friend's own completion** (proposed), or how much of it *you* could build.
7. **Hiding a card hides every printing of it** (proposed; hiding one printing while another shows still tells friends you own the card), or each printing separately.
8. **Hide a deck from the More actions menu** (proposed), or an eye toggle next to the lock in the title row.
9. **RJ decided (2026-12-04):** "Ask for this card" and copying a deck list are in (§5.2, §5.4, §7.8).
10. **The gift box wording:** "Ana sends nothing (a gift)". Ticking it empties Receiving and unticking brings the cards back (approved). **Extended by RJ (2026-12-04):** "a trade can always be completely one sided. it just has to be clear to both parties": a matching "I send nothing" box in Sending and the One-sided labels (§7.3; copy approved by RJ the same day).
11. **The trade screen is a full page with a Review dialog** (proposed); phones stack the columns with a sticky bar (proposed), rather than switching between them.
12. **"2 Owned by you"** keeps RJ's capital O as written. Sentence case would be "2 owned by you".
13. **If Ana already sent you a request** and you add her, you become friends at once (proposed).
14. **A declined request just disappears** for the sender, with no "declined" message (proposed).
15. **Your username with a Copy button** at the top of Friends (proposed).
16. **RJ decided (2026-12-04):** a notice at the top on sign-in about active trades, with a button to the Trades tab (§2.4). While the app is open, new arrivals still show only on the badge (approved default).
17. **Removing a friend cancels open trades** between you (proposed).
18. **Hidden decks and folders leave no trace** for friends, with no "1 deck hidden" line (proposed; RJ asked for "X card(s) hidden" on decks only).
19. **Card Inbox can't be hidden** as a place; hide single cards instead (proposed).
20. **RJ decided (2026-12-04):** Select mode in Collection; a check at the top left of a card or the left of a list row; hide, move or remove all selected (§6.5).
21. **On phones, Friends in the account menu gets its own group** (a 4th divider) and the account tab lights up on Friends pages (proposed).

**Raised after RJ's first answers; RJ approved all of them as proposed (chat, 2026-12-04: "yep i'm good with everything"), so 22–29 below are approved defaults:**
22. **Which trades the sign-in notice counts:** only trades waiting for you (proposed), or every open trade including ones waiting for the friend. And: once per session when the app opens signed in as well as after a sign-in (proposed), or only right after signing in.
23. **Friend requests in the sign-in notice:** no, trades only (proposed), or "You have 1 friend request and 2 trades waiting." in the same notice.
24. **Ask for this card** lives in the friend's card dialog only (proposed), or also as a small button on each tile.
25. ~~"Copying a deck list"~~ **RJ decided (2026-12-04):** both **Copy deck list** (clipboard) and **Add to my decks** (§5.4).
26. **Select mode label:** the button stays **Select** and reads **Done** while on (proposed), or is named **Select mode**.
27. **Select mode in Master collection and In decks:** available with Hide only, Move and Remove disabled with a reason (proposed), or not available there at all (as today).
28. **Remove from collection, many at once:** a confirm dialog and no Undo (proposed), or no confirm and an Undo notice like COLL-054.
29. **Add to my decks:** copies only the cards Ana shares, named "Jinx Aggro (from Ana)", unlocked and not hidden, no confirm, a notice with Open (proposed). Alternatives: open the copy straight away instead of a notice, or keep Ana's deck name as is.

## 12. For SPEC-018 / SPEC-019 (and the SPEC-010 amendment)
**SPEC-010 (accounts, H-829 / H-831)**
- SYNC-151: a **Friends** menu item, on phones only, in its own group after the status group; the rule "exactly 3 dividers" becomes 4; the badge and its accessible name.
- SYNC-150 (g): the badge on the account tab avatar; the tab's accessible name "Account: {username}, {n} waiting in Friends"; the account tab is active on `/friends/**`.
- SYNC-152, SYNC-154, SYNC-155: replace "Only you can see it." (proposed text in §8); the "name taken" error; case-only renames of your own name are allowed.
- Migration: the prompt title and text (§8); what the account control shows before a new name is picked (the old name, or "Account"); whether **Not now** is allowed (proposed: yes, and Friends stays in its no-username state).
- Privacy notice: friends see your username, and (unless hidden) your collection, decks, locks and wishlist.

**SPEC-007 My Collection / SPEC-015 Physical Copies (RJ §11.20)**
- COLL-118 / COPY-024: Select mode in every place; the check at the top left of a tile and the left of a list row; the bar's actions **Hide from friends / Show to friends**, **Move to…** and **Remove from collection**, with Move and Remove only where the From place is clear (§6.5); the Remove confirm and its count; what happens to the selection after each action.
- Bulk hide uses SPEC-018's hide model (by card, all printings).

**SPEC-018 Friends and Visibility**
- The sign-in trades notice (RJ §11.16): when it shows, what it counts, once per session, its copy and the View trades action (§2.4).
- Ask for this card (RJ §11.9): only for a printing the friend can send; opens a trade with it in Receiving.
- Copy deck list and **Add to my decks** on a friend's deck (RJ §11.9 and 2026-12-04): visible cards only, and the notice says how many were left out; Add to my decks makes a new deck of yours (unlocked, not hidden, the name rule in §5.4), checked against your own deck limits. (The deck rules themselves belong to SPEC-006 Deck Import, which owns the DECK- rules: name the copy rule there too.)
- Routes (§3) and the breadcrumb trail; the Friends sidebar position.
- Badge: what it counts (incoming requests + trades with `awaiting == me`), the "9+" cap, when it clears (on action).
- Requests: states and who sees what after decline or cancel; add-friend errors as an enumerated list (§4.3: empty, impossible or unknown, self, already friends, already requested, mutual = auto-accept); limits (max friends, max pending outgoing) and a rate limit against probing usernames.
- Remove friend: both edges go, open trades are cancelled, the other person isn't told.
- Hide model: a card hides by `cardKey` (all printings) everywhere: collection, decks (as "X card(s) hidden", counting **copies**) and wishlist; a hidden deck's copies and a hidden folder's copies leave the friend's collection; hidden decks and folders leave no trace; system places can't be hidden; hide and lock are independent (RJ); the `state/sharing` doc and its merge.
- What `getFriendView` returns: places (visible folders), tiles with lock bands and deck bands limited to visible decks, decks with lock state and the hidden-copies count, wishlist entries with "Needed for" limited to visible decks; only the username, never the email.
- "X Owned by you": which copies count (proposed: every copy you own; all printings for an Any entry, that printing for a picked one), and when the Trade button shows (at least 1 copy not in a locked deck).
- The basis of a friend's deck ownership (their copies).
- Freshness: cached per session, a Refresh action, the "Updated" time; the not-friends-anymore and offline states.
- Account deletion and renames: what the friend sees.

**SPEC-019 Trades**
- Routes; the columns are always from the viewer's side (Sending = you give).
- Send rule per printing, including copies with no known printing (`u`); counts shown in the pickers ("2 of 3 can be sent · 1 in locked decks").
- One-sided trades (RJ (chat, 2026-12-04): "a trade can always be completely one sided. it just has to be clear to both parties"): either side may be empty, never both; the proposer marks an empty side explicitly; the stored trade records which side is empty so both clients can label it (§7.3); counters may be one-sided too.
- Limits: max lines and max copies per trade; max open trades per pair.
- Review content: the source note ("comes from Jinx Aggro; that deck will be missing it"), using the RJ-approved order.
- No reservation of copies while a trade is open; the re-check at accept; the failure messages as a list (§7.7); **the trade stays waiting for you after a failed accept** (proposed), so it can be countered.
- States and who can act: pending (`awaiting`), countered (a round counter), accepted, declined, cancelled (by the proposer while it waits for the friend; by removing the friend; by deleting an account). Is there an expiry? (Proposed: none.)
- History: what's kept, how many rounds are shown, retention.
- The counter pre-fill (§7.6) and the reduced pre-fill after a failed accept.
- Concurrency: both people act at once (one wins; the other sees §7.5's live message).
- After accept: the receiver's Card Inbox, the wishlist countdown (`applyArrivals`) and its sentence in the notice, `syncNow()`, and the sender's deck showing the card missing.

## 13. Components and files (for the builder)
| Need | Reuse / change | New |
|---|---|---|
| Nav item + badge | `app.ts` `nav`, `app.html` sidebar item | `shared/attention-badge.ts` (`count` input) |
| Phone entry | `core/sync/account-menu.ts` (menu item, tab badge, active state), `account-tab.ts` | |
| Icons | `shared/icon.ts` | `group`, `person_add`, `swap_horiz`, `visibility`, `visibility_off`, `redeem`, `refresh` (Material Symbols outlined 400, the same pipeline) |
| Friends page | `.page-header`, segmented track styles, `app-empty-state`, `skeleton-delayed`, `ConfirmDialog`, `DialogShell` | `pages/friends/` (page, tabs), `app-friend-row`, `app-request-row`, `app-trade-row`, Add friend dialog |
| Friend space | `app-place-rail` (+ `readOnly`), `app-collection-tile`, `app-card-dialog` (+ `mode`), `app-deck-tile` (+ `link`, hidden-cards line), Deck detail read-only mode, `app-wishlist-tile` (+ owned chip, `trade` output), wishlist details (+ `readOnly`), `app-lock-badge`, `app-back-link` | `app-friend-header`, `app-owned-by-you-chip` |
| Hide | `folder-dialog.ts` (switch), Deck detail More actions, `card-dialog.ts` (Friends section), `app-place-row` glyph, collection tile badge | `app-hidden-badge` |
| Trade screen | `app-card-search` add mode, `DialogShell` medium, `ConfirmDialog`, `CardArt` | `pages/friends/trade/`, `app-trade-column`, `app-trade-line` |
| Breadcrumbs | `app.ts` crumb builder (route data) | |

## 14. Acceptance (reviewer and validator)
1. At 1440, the sidebar shows Friends after Wishlist with the `group` icon. With 3 waiting, a red "3" pill sits at the item's end, and the link's accessible name is "Friends, 3 waiting for you". In the rail (1024) the badge sits on the icon's corner, and the tooltip reads "Friends · 3 waiting".
2. At 390, signed in with 3 waiting: the account tab avatar has the badge with a 2 px ring in the bar colour. The menu has **Friends (3)** in its own group after the status lines. On `/friends` the account tab is the active tab. At 1440 the menu has no Friends item.
3. The badge is gone at 0 and shows "9+" at 10. Its text contrast is ≥ 4.5:1 in both themes, and its fill against the bar ≥ 3:1.
4. Add friend: each error in §4.3 shows its exact text under the field. A mutual request makes you friends with the §4.3 notice.
5. Accept, decline and cancel a request: the row leaves, the notice text matches §4.2, and focus lands per §4.2.
6. Remove friend: the ConfirmDialog has the §4.4 text, focus starts on Cancel, and Remove friend is the danger style.
7. A friend's space: the `h1` is the friend's username with the Read-only tag; the Friends nav item is active. No Move, Delete, Remove, Lock toggle, Edit cards, Add, New folder, FAB or multi-select appears anywhere (checked with the accessibility snapshot).
8. A friend deck with a hidden card shows "N cards hidden" on its tile and "N cards hidden by Ana" on its page, where N counts copies, and the hidden card's name appears nowhere in the DOM.
9. A friend's wishlist tile you own shows "2 Owned by you" (icon + text). Trade appears only with at least 1 sendable copy; with only locked copies, "All in locked decks" shows instead.
10. Hide a deck, a folder and a card: each shows the Hidden tag (icon + text) and the notice "Hidden from friends.". A hidden and locked deck shows both tags, and toggling either one leaves the other unchanged. Nothing hidden is dimmed.
11. Trade screen at 1440: two columns; locked-deck copies are listed with Add `aria-disabled` and their reason; the stepper stops at the sendable count with the help text. At 390 the columns stack and the sticky bar shows "You give N · You get M" above the tab bar without covering the last line.
12. Each "sends nothing" box empties its column with the §7.3 line, and unticking restores it; both can't be ticked at once. Review is reachable only by the §7.3 rule, and pressing it early shows the §7.3 message. A trade where you send nothing shows the One-sided tag and the §7.3 sentence in Review, on both people's trade pages, in both Trades lists and in the receiver's Accept confirm.
13. Incoming trade: Decline, Counter and Accept trade in that order; Accept's confirm names the decks that lose a copy. Counter opens pre-filled from your side.
14. A failed accept shows the §7.7 alert with one line per missing card, moves nothing, and leaves Counter and Decline available.
15. No console errors. Light and dark both checked. Reduced motion: the badge appears without a fade.
16. Sign in with 2 trades waiting for you: a notice at the top reads "You have 2 trades waiting for you." with **View trades** and Dismiss; View trades opens `/friends/trades`. It doesn't come back in that session, and doesn't show with 0 waiting.
17. A friend's card dialog shows **Ask Ana for this card** when Ana can send that printing; it opens a new trade with that printing ×1 in Receiving. With all of Ana's copies locked, the muted "Ana's copies are all in locked decks." shows instead.
18. A friend's deck: More actions → Copy deck list puts only visible cards on the clipboard; with hidden cards the notice says how many were left out.
20. A friend's deck: More actions → Add to my decks creates "Jinx Aggro (from Ana)" in your Decks with only the visible cards, unlocked and not hidden; the notice "Added to your decks." has Open, which goes to the new deck.
19. Collection Select mode: the check sits at the top left of each tile (the left of each list row). In a folder, Hide, Move to… and Remove from collection all work on the selection; Remove asks first with the copy count. In Master, Hide works and Move and Remove are `aria-disabled` with their reason.
