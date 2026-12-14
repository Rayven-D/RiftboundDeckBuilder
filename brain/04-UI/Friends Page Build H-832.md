---
tags: [ui, build, friends]
board: H-832
date: 2026-12-05
specs: ["[[Friends and Visibility]]", "[[Accounts and Sync]]"]
brief: "[[Brief H-830 Friends and Trades]]"
---
# Friends page build (H-832)

Built from SPEC-018 0.2 and the H-830 brief §2 and §3 (§4 for the page). Needs RJ's review (`needs-RJ`).

## What is where
- **Sidebar:** Friends (`group`) after Wishlist; the attention badge (`shared/attention-badge.ts`, red pill, 2 px ring in `--badge-ring`) at the item's end, on the icon's corner in the rail; the link's name gains ", N waiting for you"; the rail tooltip reads "Friends · N waiting".
- **Phones:** no new tab. The account menu gets Friends in its own group after the status lines (4 dividers), only while the 40rem query matches and the gate is open; the badge sits on the account tab's avatar, the tab is named "Account: {name}, N waiting in Friends", and on `/friends/**` the tab has the active look and `aria-current="page"`.
- **Page** (`pages/friends/`): header with **Add friend** (icon-only on phones), "Your username: **name**" with **Copy** (on the Friends tab only since H-1423, 2026-12-13; [[Friends and Visibility]] 0.2.7); tab links Friends | Trades (segmented track look, counts as plain text, `aria-current`); Requests (incoming Decline / Accept, outgoing "Waiting for {name}" / Cancel request); Friends list sorted by name with ⋮ → Remove friend; skeleton while loading; inline row errors; focus moves to the neighbour row when one leaves.
- **No username:** only "Choose a username so friends can find you." and **Add username** (SYNC-155 dialog in add mode).

## Choices to confirm (default, proposed)
1. Spec strings where spec and brief differ (SPEC-018 OQ 15): Remove dialog "Remove {name}?" … **Remove**; no notice after Decline or Cancel request; the list heading is "Friends" (brief: "Your friends · N").
2. View and Trade on friend rows are hidden until the friend pages (H-860) and trades (H-834) exist; flags `FRIEND_PAGES_BUILT` / `TRADES_BUILT` in `friends-page.ts`.
3. Trades tab shows the brief §9 empty state until H-834.
4. No live-browser review yet: check light and dark, 390 and 1440, the rail badge position and the phone avatar badge.
